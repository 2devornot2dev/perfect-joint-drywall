// lib/actions/client-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export async function getAllClients() {
  return prisma.client.findMany({
    include: {
      jobs: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          status: true,
          address: true,
          city: true,
          createdAt: true,
          _count: {
            select: { quotes: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export type UserClients = Awaited<ReturnType<typeof getAllClients>>;
export type UserClient = UserClients[number];

const createClientSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || z.email().safeParse(v).success, "Enter a valid email"),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(120).optional(),
  address: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  province: z.string().trim().max(50).optional(),
  postalCode: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export type CreateClientResult =
  | { status: "ok"; id: string }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export async function createClient(
  formData: FormData,
): Promise<CreateClientResult> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    company: String(formData.get("company") ?? ""),
    address: String(formData.get("address") ?? ""),
    city: String(formData.get("city") ?? ""),
    province: String(formData.get("province") ?? ""),
    postalCode: String(formData.get("postalCode") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  };

  const parsed = createClientSchema.safeParse(raw);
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
    const created = await prisma.client.create({
      data: {
        name: d.name,
        email: d.email ? d.email.toLowerCase() : null,
        phone: opt(d.phone),
        company: opt(d.company),
        address: opt(d.address),
        city: opt(d.city),
        province: opt(d.province),
        postalCode: d.postalCode ? d.postalCode.toUpperCase() : null,
        notes: opt(d.notes),
      },
      select: { id: true },
    });

    revalidatePath("/admin/clients");
    return { status: "ok", id: created.id };
  } catch (err) {
    console.error("createClient failed", err);
    return { status: "error", message: "Failed to create client." };
  }
}

export async function deleteClient(id: string) {
  try {
    const jobCount = await prisma.job.count({ where: { clientId: id } });
    if (jobCount > 0) {
      return {
        status: "error" as const,
        message: "Remove or reassign this client's jobs before deleting.",
      };
    }
    await prisma.client.delete({ where: { id } });
    revalidatePath("/admin/clients");
    return { status: "ok" as const };
  } catch (err) {
    console.error("deleteClient failed", err);
    return { status: "error" as const, message: "Failed to delete client." };
  }
}

export async function getClientById(id: string) {
  const client = await prisma.client.findUnique({
    where: { id },
    include: {
      jobs: {
        include: {
          _count: {
            select: { photos: true },
          },
          scopes: {
            select: { status: true },
          },
          assignments: {
            select: {
              id: true,
              contractor: {
                select: {
                  id: true,
                  name: true,
                  company: true,
                },
              },
            },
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
              createdAt: true,
            },
            orderBy: [{ version: "desc" }, { createdAt: "desc" }],
          },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!client) return null;

  // Convert Prisma Decimals → plain numbers for Client Components
  return {
    ...client,
    jobs: client.jobs.map((job) => ({
      ...job,
      quotedPrice: job.quotedPrice ? Number(job.quotedPrice) : null,
      finalPrice: job.finalPrice ? Number(job.finalPrice) : null,
      quotes: job.quotes.map((q) => ({
        ...q,
        subtotal: Number(q.subtotal),
        taxAmount: q.taxAmount ? Number(q.taxAmount) : null,
        total: Number(q.total),
      })),
    })),
  };
}

export type SingleClient = NonNullable<
  Awaited<ReturnType<typeof getClientById>>
>;