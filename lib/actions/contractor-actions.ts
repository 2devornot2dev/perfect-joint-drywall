// lib/actions/contractor-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export async function getAllContractors() {
  const rows = await prisma.contractor.findMany({
    include: {
      assignments: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          job: {
            select: {
              id: true,
              title: true,
              status: true,
              city: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Convert Prisma Decimal → plain number for Client Components
  return rows.map((c) => ({
    ...c,
    hourlyRate: c.hourlyRate ? Number(c.hourlyRate) : null,
  }));
}

export type UserContractors = Awaited<ReturnType<typeof getAllContractors>>;
export type UserContractor = UserContractors[number];

const createContractorSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email"),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(120).optional(),
  trade: z.string().trim().max(80).optional(),
  hourlyRate: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) <= 10_000),
      "Enter a valid hourly rate",
    ),
  notes: z.string().trim().max(2000).optional(),
});

export type CreateContractorResult =
  | { status: "ok"; id: string }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export async function createContractor(
  formData: FormData,
): Promise<CreateContractorResult> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    company: String(formData.get("company") ?? ""),
    trade: String(formData.get("trade") ?? ""),
    hourlyRate: String(formData.get("hourlyRate") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  };

  const parsed = createContractorSchema.safeParse(raw);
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
  const opt = (v?: string) => (v && v.length > 0 ? v : null);

  try {
    const created = await prisma.contractor.create({
      data: {
        name: d.name,
        email: d.email ? d.email.toLowerCase() : null,
        phone: opt(d.phone),
        company: opt(d.company),
        trade: opt(d.trade),
        hourlyRate: d.hourlyRate ? Number(d.hourlyRate) : null,
        notes: opt(d.notes),
      },
      select: { id: true },
    });

    revalidatePath("/admin/contractors");
    return { status: "ok", id: created.id };
  } catch (err) {
    console.error("createContractor failed", err);
    return { status: "error", message: "Failed to create contractor." };
  }
}

export async function deleteContractor(id: string) {
  try {
    const count = await prisma.jobAssignment.count({
      where: { contractorId: id },
    });
    if (count > 0) {
      return {
        status: "error" as const,
        message: "Unassign this contractor from active jobs before deleting.",
      };
    }
    await prisma.contractor.delete({ where: { id } });
    revalidatePath("/admin/contractors");
    return { status: "ok" as const };
  } catch (err) {
    console.error("deleteContractor failed", err);
    return { status: "error" as const, message: "Failed to delete contractor." };
  }
}

export async function getContractorById(id: string) {
  const contractor = await prisma.contractor.findUnique({
    where: { id },
    include: {
      assignments: {
        include: {
          job: {
            include: {
              client: {
                select: {
                  id: true,
                  name: true,
                  company: true,
                },
              },
              scopes: {
                select: {
                  status: true,
                },
              },
              _count: {
                select: {
                  photos: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!contractor) return null;

  // Convert Prisma Decimals → plain numbers for Client Components
  return {
    ...contractor,
    hourlyRate: contractor.hourlyRate ? Number(contractor.hourlyRate) : null,
    assignments: contractor.assignments.map((a) => ({
      ...a,
      job: {
        ...a.job,
        quotedPrice: a.job.quotedPrice ? Number(a.job.quotedPrice) : null,
        finalPrice: a.job.finalPrice ? Number(a.job.finalPrice) : null,
      },
    })),
  };
}

export type SingleContractor = NonNullable<
  Awaited<ReturnType<typeof getContractorById>>
>;