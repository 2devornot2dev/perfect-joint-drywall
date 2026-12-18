// lib/actions/upstash-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { EMAIL_TO, sendEmail } from "@/lib/resend";
import QuoteRequestEmail, {
  QuoteLeadEmail,
} from "@/lib/emails/template/quote-request-email";
import {
  BUDGETS,
  DRYWALL_FINISHES,
  MATERIALS,
  PROJECT_TYPES,
  TIMELINES,
  WORK_TYPES,
  parseQuoteFormData,
  quoteSchema,
  toFieldErrors,
  type QuoteInput,
} from "@/lib/schemas/quote-schema";
import {
  QUOTE_TTL,
  createPreviewId,
  getQuotePreview,
  isValidPreviewId,
  savePreviewRecord,
} from "@/lib/upstash";

export type SavePreviewResult =
  | { status: "ok"; previewId: string }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export type ConfirmQuoteResult =
  | {
      status: "submitted";
      jobId?: string;
      summary: { name: string; work: string; budget: string };
    }
  | { status: "expired"; message: string }
  | { status: "error"; message: string };

function labelOf(
  list: readonly { value: string; label: string }[],
  value?: string,
) {
  if (!value) return undefined;
  return list.find((item) => item.value === value)?.label ?? value;
}

function formatQuoteScope(input: QuoteInput): string {
  const lines: string[] = [];

  if (input.companyName) lines.push(`Company: ${input.companyName}`);
  lines.push(
    `Work: ${input.workTypes.map((w) => labelOf(WORK_TYPES, w)).join(", ")}`,
  );
  if (input.workTypes.includes("DRYWALL") && input.drywallFinish) {
    lines.push(
      `Drywall finish: ${labelOf(DRYWALL_FINISHES, input.drywallFinish)}`,
    );
  }
  lines.push(`Budget: ${labelOf(BUDGETS, input.budget)}`);
  if (input.timeline) {
    lines.push(`Timeline: ${labelOf(TIMELINES, input.timeline)}`);
  }
  if (input.projectType) {
    lines.push(`Project type: ${labelOf(PROJECT_TYPES, input.projectType)}`);
  }
  if (input.approxSqFt) {
    lines.push(`Approx. size: ${input.approxSqFt} sq ft`);
  }
  if (input.ceilingHeight) {
    lines.push(`Ceiling height: ${input.ceilingHeight}`);
  }
  if (input.materials) {
    lines.push(`Materials: ${labelOf(MATERIALS, input.materials)}`);
  }
  if (input.workTypes.includes("FRAMING") && input.framingDetails) {
    lines.push(`\nFraming details:\n${input.framingDetails}`);
  }
  if (input.details) {
    lines.push(`\nAdditional details:\n${input.details}`);
  }

  return lines.join("\n");
}

/**
 * Step 1 → Redis (24h TTL).
 * Keeps the same previewId across edits; mints a fresh ID if the old one
 * was already submitted or invalid.
 */
export async function saveQuotePreview(
  previewId: string,
  formData: FormData,
): Promise<SavePreviewResult> {
  // Honeypot: quietly return without writing to Redis
  if (formData.get("website")) {
    return { status: "ok", previewId };
  }

  const raw = parseQuoteFormData(formData);
  const parsed = quoteSchema.safeParse(raw);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  const existing = isValidPreviewId(previewId)
    ? await getQuotePreview(previewId)
    : null;

  // Don't overwrite an already-submitted quote; start a new ID instead
  const targetId =
    existing && existing.status === "submitted"
      ? createPreviewId()
      : isValidPreviewId(previewId)
        ? previewId
        : createPreviewId();

  const now = new Date().toISOString();

  try {
    await savePreviewRecord(
      {
        id: targetId,
        status: "preview",
        data: parsed.data,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      },
      QUOTE_TTL.PREVIEW, // 24h
    );
  } catch (err) {
    console.error("saveQuotePreview failed", err);
    return {
      status: "error",
      message: "Couldn't generate your preview. Please try again.",
    };
  }

  return { status: "ok", previewId: targetId };
}

/**
 * Step 2 → Prisma + Redis (48h TTL) + Resend emails.
 * Idempotent: if already submitted, skips Prisma & emails and returns success.
 */
export async function confirmQuoteSubmission(
  previewId: string,
): Promise<ConfirmQuoteResult> {
  const record = await getQuotePreview(previewId);

  if (!record || !record.data) {
    return {
      status: "expired",
      message: "This quote preview has expired. Please start a new request.",
    };
  }

  const input = record.data;
  const workLabel = input.workTypes
    .map((w) => labelOf(WORK_TYPES, w))
    .join(" + ");

  const summary = {
    name: input.firstName,
    work: workLabel,
    budget: labelOf(BUDGETS, input.budget) ?? "",
  };

  // Already submitted — prevent duplicate jobs & emails on double-click/refresh
  if (record.status === "submitted") {
    return { status: "submitted", jobId: record.jobId, summary };
  }

  const email = input.email.toLowerCase();
  const hasSite = Boolean(input.address || input.city || input.postalCode);
  const site = {
    address: hasSite ? (input.address ?? "") : "",
    city: hasSite ? (input.city ?? "") : "",
    province: hasSite ? (input.province ?? "ON") : "",
    postalCode: hasSite ? (input.postalCode?.toUpperCase() ?? "") : "",
  };

  try {
    const job = await prisma.$transaction(async (tx) => {
      const name = `${input.firstName} ${input.lastName}`;

      const existingClient = await tx.client.findFirst({
        where: { email },
        select: { id: true },
      });

      const clientId =
        existingClient?.id ??
        (
          await tx.client.create({
            data: {
              name,
              email,
              phone: input.phone,
              company: input.companyName || null,
              ...site,
            },
            select: { id: true },
          })
        ).id;

      const titleSuffix = site.address || site.city || name;

      return tx.job.create({
        data: {
          title: `${workLabel} – ${titleSuffix}`,
          description: formatQuoteScope(input),
          status: "LEAD",
          ...site,
          clientId,
        },
        select: { id: true },
      });
    });

    const now = new Date().toISOString();
    await savePreviewRecord(
      {
        ...record,
        status: "submitted",
        jobId: String(job.id),
        updatedAt: now,
        submittedAt: now,
      },
      QUOTE_TTL.SUBMITTED, // 48h
    );

    const submittedAt = new Intl.DateTimeFormat("en-CA", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "America/Toronto",
    }).format(new Date());

    await Promise.allSettled([
      // Confirmation copy to the client / GC
      sendEmail({
        to: email,
        subject: "We got your quote request — Perfect Joint Drywall",
        template: QuoteRequestEmail({ data: input, submittedAt }),
      }),
      // Lead alert to you
      sendEmail({
        to: EMAIL_TO,
        replyTo: email,
        subject: `New quote request: ${workLabel} (${summary.budget}) — ${input.firstName} ${input.lastName}`,
        template: QuoteLeadEmail({ data: input, submittedAt }),
      }),
    ]);

    revalidatePath(`/quote/t/${previewId}`);
    revalidatePath("/admin/jobs");
    revalidatePath("/admin/clients");

    return { status: "submitted", jobId: String(job.id), summary };
  } catch (err) {
    console.error("confirmQuoteSubmission failed", err);
    return {
      status: "error",
      message: "Something went wrong submitting your request. Please try again.",
    };
  }
}