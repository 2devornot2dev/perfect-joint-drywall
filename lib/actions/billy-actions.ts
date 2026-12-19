// lib/actions/billy-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const BILLY_ROLES = ["USER", "ASSISTANT", "SYSTEM"] as const;
export type BillyRoleValue = (typeof BILLY_ROLES)[number];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toNullableJson(
  value: unknown,
): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

function makeThreadTitle(raw: string): string {
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New chat";
  return cleaned.length > 48 ? `${cleaned.slice(0, 48).trimEnd()}…` : cleaned;
}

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

// ---------------------------------------------------------------------------
// Thread & message actions
// ---------------------------------------------------------------------------

export async function listBillyThreads() {
  const rows = await prisma.billyThread.findMany({
    select: {
      id: true,
      title: true,
      channel: true,
      jobId: true,
      clientId: true,
      lastMessageAt: true,
      createdAt: true,
      job: {
        select: { id: true, title: true, status: true },
      },
      client: {
        select: { id: true, name: true, company: true },
      },
      _count: {
        select: { messages: true },
      },
    },
    orderBy: { lastMessageAt: "desc" },
    take: 50,
  });

  return rows;
}

export type BillyThreadSummary = Awaited<
  ReturnType<typeof listBillyThreads>
>[number];

export async function getBillyThread(threadId: string) {
  const thread = await prisma.billyThread.findUnique({
    where: { id: threadId },
    include: {
      client: {
        select: { id: true, name: true, company: true, phone: true, email: true },
      },
      job: {
        include: {
          client: {
            select: { id: true, name: true, company: true },
          },
          scopes: {
            select: { id: true, name: true, status: true, sortOrder: true },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          },
          assignments: {
            select: {
              id: true,
              contractor: {
                select: { id: true, name: true, company: true },
              },
            },
          },
        },
      },
      messages: {
        select: {
          id: true,
          role: true,
          content: true,
          cardJson: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!thread) return null;

  return {
    ...thread,
    job: thread.job
      ? {
          ...thread.job,
          quotedPrice: thread.job.quotedPrice
            ? Number(thread.job.quotedPrice)
            : null,
          finalPrice: thread.job.finalPrice
            ? Number(thread.job.finalPrice)
            : null,
        }
      : null,
  };
}

export type BillyThreadDetail = NonNullable<
  Awaited<ReturnType<typeof getBillyThread>>
>;

/** Find an existing WEB thread for a job or client (1-thread-per-job default). */
export async function findWebThreadForContext(input: {
  jobId?: string;
  clientId?: string;
}) {
  if (input.jobId) {
    return prisma.billyThread.findFirst({
      where: { jobId: input.jobId, channel: "WEB" },
      select: { id: true },
      orderBy: { lastMessageAt: "desc" },
    });
  }
  if (input.clientId) {
    return prisma.billyThread.findFirst({
      where: { clientId: input.clientId, jobId: null, channel: "WEB" },
      select: { id: true },
      orderBy: { lastMessageAt: "desc" },
    });
  }
  return null;
}

const createThreadSchema = z.object({
  title: z.string().trim().max(120).optional(),
  jobId: z.string().trim().min(1).optional(),
  clientId: z.string().trim().min(1).optional(),
  userId: z.string().trim().min(1).optional(),
  activeFlowJson: z.unknown().optional(),
});

/** Create a thread lazily when the first message is actually sent. */
export async function createBillyThread(input: {
  title?: string;
  jobId?: string;
  clientId?: string;
  userId?: string;
  activeFlowJson?: unknown;
}) {
  const parsed = createThreadSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error" as const, message: "Invalid thread details." };
  }

  const d = parsed.data;
  let resolvedClientId = d.clientId ?? null;
  let resolvedTitle = d.title ? makeThreadTitle(d.title) : null;

  try {
    if (d.jobId) {
      const job = await prisma.job.findUnique({
        where: { id: d.jobId },
        select: { id: true, title: true, clientId: true },
      });
      if (!job) {
        return { status: "error" as const, message: "Job not found." };
      }
      resolvedClientId = resolvedClientId ?? job.clientId;
      resolvedTitle = resolvedTitle ?? makeThreadTitle(job.title);
    } else if (resolvedClientId) {
      const client = await prisma.client.findUnique({
        where: { id: resolvedClientId },
        select: { id: true, name: true, company: true },
      });
      if (!client) {
        return { status: "error" as const, message: "Client not found." };
      }
      resolvedTitle =
        resolvedTitle ?? makeThreadTitle(client.company?.trim() || client.name);
    }

    const thread = await prisma.billyThread.create({
      data: {
        title: resolvedTitle ?? "New chat",
        channel: "WEB",
        jobId: d.jobId ?? null,
        clientId: resolvedClientId,
        userId: d.userId ?? null,
        activeFlowJson: toNullableJson(d.activeFlowJson),
        lastMessageAt: new Date(),
      },
      select: {
        id: true,
        title: true,
        channel: true,
        jobId: true,
        clientId: true,
        lastMessageAt: true,
        createdAt: true,
        job: { select: { id: true, title: true, status: true } },
        client: { select: { id: true, name: true, company: true } },
        _count: { select: { messages: true } },
      },
    });

    revalidatePath("/admin/billy");
    return { status: "ok" as const, thread };
  } catch (err) {
    console.error("createBillyThread failed", err);
    return { status: "error" as const, message: "Failed to create chat." };
  }
}

const appendMessageSchema = z.object({
  threadId: z.string().trim().min(1),
  role: z.enum(BILLY_ROLES),
  content: z.string().trim().min(1).max(8000),
  cardJson: z.unknown().optional(),
  activeFlowJson: z.unknown().optional(),
});

/** Save a message and bump the thread's lastMessageAt atomically. */
export async function appendBillyMessage(input: {
  threadId: string;
  role: BillyRoleValue;
  content: string;
  cardJson?: unknown;
  activeFlowJson?: unknown;
}) {
  const parsed = appendMessageSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error" as const, message: "Invalid message." };
  }

  const d = parsed.data;
  const now = new Date();

  try {
    const [message] = await prisma.$transaction([
      prisma.billyMessage.create({
        data: {
          threadId: d.threadId,
          role: d.role,
          content: d.content,
          cardJson: toNullableJson(d.cardJson),
        },
        select: {
          id: true,
          role: true,
          content: true,
          cardJson: true,
          createdAt: true,
        },
      }),
      prisma.billyThread.update({
        where: { id: d.threadId },
        data: {
          lastMessageAt: now,
          ...(d.activeFlowJson !== undefined
            ? { activeFlowJson: toNullableJson(d.activeFlowJson) }
            : {}),
        },
      }),
    ]);

    return { status: "ok" as const, message };
  } catch (err) {
    console.error("appendBillyMessage failed", err);
    return { status: "error" as const, message: "Failed to save message." };
  }
}

/** Update or clear a thread's active wizard state (e.g. step changes / cancel). */
export async function updateBillyThreadFlow(input: {
  threadId: string;
  activeFlowJson: unknown | null;
}) {
  try {
    await prisma.billyThread.update({
      where: { id: input.threadId },
      data: {
        activeFlowJson: toNullableJson(input.activeFlowJson),
      },
    });
    return { status: "ok" as const };
  } catch (err) {
    console.error("updateBillyThreadFlow failed", err);
    return { status: "error" as const, message: "Failed to update flow." };
  }
}

export async function renameBillyThread(input: {
  threadId: string;
  title: string;
}) {
  const title = makeThreadTitle(input.title);
  try {
    await prisma.billyThread.update({
      where: { id: input.threadId },
      data: { title },
    });
    revalidatePath("/admin/billy");
    return { status: "ok" as const, title };
  } catch (err) {
    console.error("renameBillyThread failed", err);
    return { status: "error" as const, message: "Failed to rename chat." };
  }
}

export async function deleteBillyThread(threadId: string) {
  try {
    await prisma.billyThread.delete({ where: { id: threadId } });
    revalidatePath("/admin/billy");
    return { status: "ok" as const };
  } catch (err) {
    console.error("deleteBillyThread failed", err);
    return { status: "error" as const, message: "Failed to delete chat." };
  }
}

// ---------------------------------------------------------------------------
// Existing Billy tool actions (Job / Client / Search)
// ---------------------------------------------------------------------------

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