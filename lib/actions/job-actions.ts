// lib/actions/job-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const JOB_STATUSES = [
  "LEAD",
  "QUOTED",
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;

export type JobStatusValue = (typeof JOB_STATUSES)[number];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const optionalDateStr = z.preprocess(
  (v) => {
    if (typeof v !== "string") return "";
    const trimmed = v.trim();
    return trimmed.toUpperCase() === "TBD" ? "" : trimmed;
  },
  z.string().refine((v) => {
    if (!v) return true;
    if (!DATE_RE.test(v)) return false;
    const d = new Date(`${v}T12:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
  }, "Enter a valid date"),
);

export async function getAllJobs() {
  const rows = await prisma.job.findMany({
    include: {
      client: {
        select: {
          id: true,
          name: true,
          company: true,
          phone: true,
          email: true,
        },
      },
      assignments: {
        select: {
          id: true,
          contractorId: true,
          contractor: {
            select: {
              id: true,
              name: true,
              trade: true,
            },
          },
        },
      },
      _count: {
        select: { quotes: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Convert Prisma Decimals → plain numbers for Client Components
  return rows.map((job) => ({
    ...job,
    quotedPrice: job.quotedPrice ? Number(job.quotedPrice) : null,
    finalPrice: job.finalPrice ? Number(job.finalPrice) : null,
  }));
}

export type UserJobs = Awaited<ReturnType<typeof getAllJobs>>;
export type UserJob = UserJobs[number];

/** Lightweight lists for the New Job dialog (clients + crew). */
export async function getJobFormOptions() {
  const [clients, contractors] = await Promise.all([
    prisma.client.findMany({
      select: {
        id: true,
        name: true,
        company: true,
        address: true,
        city: true,
        province: true,
        postalCode: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.contractor.findMany({
      select: {
        id: true,
        name: true,
        company: true,
        trade: true,
      },
      orderBy: { name: "asc" },
    }),
  ]);

  return { clients, contractors };
}

export type JobFormOptions = Awaited<ReturnType<typeof getJobFormOptions>>;

const createJobSchema = z
  .object({
    title: z.string().trim().min(1, "Job title is required").max(160),
    clientId: z.string().trim().min(1, "Select a client"),
    status: z.enum(JOB_STATUSES).default("LEAD"),
    address: z.string().trim().max(200).optional(),
    city: z.string().trim().max(100).optional(),
    province: z.string().trim().max(50).optional(),
    postalCode: z.string().trim().max(20).optional(),
    startDate: optionalDateStr,
    endDate: optionalDateStr,
    quotedPrice: z
      .string()
      .trim()
      .optional()
      .refine(
        (v) => !v || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) <= 10_000_000),
        "Enter a valid amount",
      ),
    description: z.string().trim().max(4000).optional(),
    contractorIds: z.array(z.string()).default([]),
  })
  .refine(
    (d) => !d.startDate || !d.endDate || d.endDate >= d.startDate,
    {
      message: "End date must be on or after start date",
      path: ["endDate"],
    },
  );

export type CreateJobResult =
  | { status: "ok"; id: string }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export async function createJob(formData: FormData): Promise<CreateJobResult> {
  const raw = {
    title: String(formData.get("title") ?? ""),
    clientId: String(formData.get("clientId") ?? ""),
    status: String(formData.get("status") || "LEAD"),
    address: String(formData.get("address") ?? ""),
    city: String(formData.get("city") ?? ""),
    province: String(formData.get("province") ?? ""),
    postalCode: String(formData.get("postalCode") ?? ""),
    startDate: String(formData.get("startDate") ?? ""),
    endDate: String(formData.get("endDate") ?? ""),
    quotedPrice: String(formData.get("quotedPrice") ?? ""),
    description: String(formData.get("description") ?? ""),
    contractorIds: [
      ...new Set(
        formData
          .getAll("contractorIds")
          .filter((v): v is string => typeof v === "string" && v.length > 0),
      ),
    ],
  };

  const parsed = createJobSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      (fieldErrors[k] ??= []).push(issue.message);
    }
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors,
    };
  }

  const d = parsed.data;
  const hasAddress = Boolean(d.address || d.city || d.postalCode);

  try {
    const created = await prisma.job.create({
      data: {
        title: d.title,
        clientId: d.clientId,
        status: d.status,
        address: hasAddress ? (d.address ?? "") : "",
        city: hasAddress ? (d.city ?? "") : "",
        province: hasAddress ? (d.province || "ON") : "",
        postalCode: d.postalCode ? d.postalCode.toUpperCase() : null,
        startDate: d.startDate ? new Date(`${d.startDate}T12:00:00Z`) : null,
        endDate: d.endDate ? new Date(`${d.endDate}T12:00:00Z`) : null,
        quotedPrice: d.quotedPrice ? Number(d.quotedPrice) : null,
        description: d.description || null,
        assignments:
          d.contractorIds.length > 0
            ? {
                create: d.contractorIds.map((contractorId) => ({
                  contractorId,
                })),
              }
            : undefined,
      },
      select: { id: true },
    });

    revalidatePath("/admin/jobs");
    revalidatePath("/admin/clients");
    revalidatePath("/admin/contractors");
    return { status: "ok", id: created.id };
  } catch (err) {
    console.error("createJob failed", err);
    return { status: "error", message: "Failed to create job." };
  }
}

export async function updateJobStatus(jobId: string, status: JobStatusValue) {
  if (!JOB_STATUSES.includes(status)) {
    return { status: "error" as const, message: "Invalid status." };
  }

  try {
    await prisma.job.update({
      where: { id: jobId },
      data: { status },
    });
    revalidatePath("/admin/jobs");
    revalidatePath("/admin/clients");
    revalidatePath("/admin/contractors");
    return { status: "ok" as const };
  } catch (err) {
    console.error("updateJobStatus failed", err);
    return { status: "error" as const, message: "Failed to update status." };
  }
}

export async function getJobById(jobId: string) {
  const job = await prisma.job.findUnique({
    where: { id: jobId },
    include: {
      client: {
        select: {
          id: true,
          name: true,
          company: true,
          email: true,
          phone: true,
          address: true,
          city: true,
          province: true,
          postalCode: true,
          notes: true,
        },
      },
      assignments: {
        include: {
          contractor: {
            select: {
              id: true,
              name: true,
              company: true,
              trade: true,
              phone: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      quotes: {
        select: {
          id: true,
          number: true,
          version: true,
          status: true,
          title: true,
          subtotal: true,
          taxAmount: true,
          total: true,
          validUntil: true,
          sentAt: true,
          respondedAt: true,
          createdAt: true,
        },
        orderBy: [{ version: "desc" }, { createdAt: "desc" }],
      },
    },
  });

  if (!job) return null;

  // Convert Prisma Decimals → plain numbers for Client Components
  return {
    ...job,
    quotedPrice: job.quotedPrice ? Number(job.quotedPrice) : null,
    finalPrice: job.finalPrice ? Number(job.finalPrice) : null,
    quotes: job.quotes.map((q) => ({
      ...q,
      subtotal: Number(q.subtotal),
      taxAmount: q.taxAmount ? Number(q.taxAmount) : null,
      total: Number(q.total),
    })),
  };
}

export type SingleJob = NonNullable<Awaited<ReturnType<typeof getJobById>>>;