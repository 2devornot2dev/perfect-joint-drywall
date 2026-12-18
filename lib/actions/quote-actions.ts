// lib/actions/quote-actions.ts
"use server";

import { prisma } from "@/lib/prisma"; // adjust to wherever your PrismaClient lives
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

export type QuoteRequestState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Echoed back so the form can repopulate after a failed submit. */
  values?: Record<string, string | string[]>;
};

function labelOf(
  list: readonly { value: string; label: string }[],
  value?: string,
) {
  if (!value) return undefined;
  return list.find((item) => item.value === value)?.label ?? value;
}

function formatScope(input: QuoteInput): string {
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

export async function submitQuoteRequest(
  _prev: QuoteRequestState,
  formData: FormData,
): Promise<QuoteRequestState> {
  // Honeypot: pretend success so bots don't retry
  if (formData.get("website")) {
    return { status: "success" };
  }

  const raw = parseQuoteFormData(formData);
  const parsed = quoteSchema.safeParse(raw);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error),
      values: raw,
    };
  }

  const input = parsed.data;
  const email = input.email.toLowerCase();

  // Form defaults province to "ON" even if the optional job site is left blank
  const hasSite = Boolean(input.address || input.city || input.postalCode);
  const site = {
    address: hasSite ? (input.address ?? "") : "",
    city: hasSite ? (input.city ?? "") : "",
    province: hasSite ? (input.province ?? "ON") : "",
    postalCode: hasSite ? (input.postalCode?.toUpperCase() ?? "") : "",
  };

  try {
    await prisma.$transaction(async (tx) => {
      const name = `${input.firstName} ${input.lastName}`;

      // Reuse an existing client with the same email so repeat requests
      // don't create duplicates.
      const existing = await tx.client.findFirst({
        where: { email },
        select: { id: true },
      });

      const clientId =
        existing?.id ??
        (
          await tx.client.create({
            data: {
              name,
              email,
              phone: input.phone,
              // If your Client model has a companyName column, uncomment:
              // companyName: input.companyName || null,
              ...site,
            },
            select: { id: true },
          })
        ).id;

      const workLabel = input.workTypes
        .map((w) => labelOf(WORK_TYPES, w))
        .join(" + ");
      const titleSuffix = site.address || site.city || name;

      await tx.job.create({
        data: {
          title: `${workLabel} – ${titleSuffix}`,
          description: formatScope(input),
          status: "LEAD",
          ...site,
          clientId,
        },
      });
    });
  } catch (err) {
    console.error("submitQuoteRequest failed", err);
    return {
      status: "error",
      message: "Something went wrong on our end. Please try again.",
      values: raw,
    };
  }

  // TODO: notify yourself (email / SMS) that a new lead came in.
  return { status: "success" };
}