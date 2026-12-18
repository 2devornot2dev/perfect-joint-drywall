// lib/actions/billy-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

export async function getBillyBootstrap() {
  const [clients, contractors, recentJobs] = await Promise.all([
    prisma.client.findMany({
      select: { id: true, name: true, company: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
    prisma.contractor.findMany({
      select: { id: true, name: true, company: true, trade: true },
      orderBy: { name: "asc" },
      take: 50,
    }),
    prisma.job.findMany({
      select: {
        id: true,
        title: true,
        status: true,
        city: true,
        client: { select: { name: true, company: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
  ]);

  return { clients, contractors, recentJobs };
}

export type BillyBootstrap = Awaited<ReturnType<typeof getBillyBootstrap>>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const createJobSchema = z.object({
  title: z.string().trim().min(1, "Job title is required").max(160),
  clientId: z.string().trim().min(1, "Client is required"),
  quotedPrice: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) <= 10_000_000),
      "Enter a valid amount",
    ),
  startDate: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || DATE_RE.test(v), "Invalid date"),
  scopes: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
  contractorIds: z.array(z.string().trim().min(1)).max(20).default([]),
});

export async function billyCreateJob(input: {
  title: string;
  clientId: string;
  quotedPrice?: string;
  startDate?: string;
  scopes?: string[];
  contractorIds?: string[];
}) {
  const parsed = createJobSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error" as const,
      message: parsed.error.issues[0]?.message ?? "Invalid job details.",
    };
  }

  const d = parsed.data;
  const uniqueScopes = [
    ...new Map(d.scopes.map((s) => [s.toLowerCase(), s])).values(),
  ];
  const uniqueContractors = [...new Set(d.contractorIds)];

  try {
    const client = await prisma.client.findUnique({
      where: { id: d.clientId },
      select: {
        id: true,
        name: true,
        company: true,
        address: true,
        city: true,
        province: true,
        postalCode: true,
      },
    });
    if (!client) {
      return { status: "error" as const, message: "Client not found." };
    }

    const created = await prisma.job.create({
      data: {
        title: d.title,
        clientId: client.id,
        status: "LEAD",
        address: client.address ?? "",
        city: client.city ?? "",
        province: client.province || (client.city ? "ON" : ""),
        postalCode: client.postalCode ?? null,
        quotedPrice: d.quotedPrice ? Number(d.quotedPrice) : null,
        startDate: d.startDate ? new Date(`${d.startDate}T12:00:00Z`) : null,
        scopes:
          uniqueScopes.length > 0
            ? {
                create: uniqueScopes.map((name, i) => ({
                  name,
                  sortOrder: i,
                })),
              }
            : undefined,
        assignments:
          uniqueContractors.length > 0
            ? {
                create: uniqueContractors.map((contractorId) => ({
                  contractorId,
                })),
              }
            : undefined,
      },
      select: { id: true, title: true },
    });

    revalidatePath("/admin/jobs");
    revalidatePath("/admin/clients");
    revalidatePath("/admin/contractors");

    return {
      status: "ok" as const,
      job: {
        id: created.id,
        title: created.title,
        clientLabel: client.company?.trim() || client.name,
        scopeCount: uniqueScopes.length,
        crewCount: uniqueContractors.length,
        url: `/admin/jobs/${created.id}`,
      },
    };
  } catch (err) {
    console.error("billyCreateJob failed", err);
    return { status: "error" as const, message: "Failed to create job." };
  }
}

const createClientSchema = z.object({
  name: z.string().trim().min(1, "Client name is required").max(120),
  phone: z.string().trim().max(40).optional(),
  email: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || z.string().email().safeParse(v).success,
      "Enter a valid email",
    ),
});

export async function billyCreateClient(input: {
  name: string;
  phone?: string;
  email?: string;
}) {
  const parsed = createClientSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error" as const,
      message: parsed.error.issues[0]?.message ?? "Invalid client details.",
    };
  }

  const d = parsed.data;

  try {
    const client = await prisma.client.create({
      data: {
        name: d.name,
        phone: d.phone || null,
        email: d.email || null,
      },
      select: { id: true, name: true, company: true },
    });

    revalidatePath("/admin/clients");
    return {
      status: "ok" as const,
      client: {
        ...client,
        url: `/admin/clients/${client.id}`,
      },
    };
  } catch (err) {
    console.error("billyCreateClient failed", err);
    return { status: "error" as const, message: "Failed to create client." };
  }
}

export async function billyFindJobs(query: string) {
  const q = query.trim();

  const rows = await prisma.job.findMany({
    where: q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { city: { contains: q, mode: "insensitive" } },
            { client: { name: { contains: q, mode: "insensitive" } } },
            { client: { company: { contains: q, mode: "insensitive" } } },
          ],
        }
      : undefined,
    select: {
      id: true,
      title: true,
      status: true,
      city: true,
      client: { select: { name: true, company: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  return rows.map((j) => ({
    id: j.id,
    title: j.title,
    status: j.status,
    city: j.city,
    clientLabel: j.client.company?.trim() || j.client.name,
    url: `/admin/jobs/${j.id}`,
  }));
}