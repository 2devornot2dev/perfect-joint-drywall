// lib/actions/scope-actions.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

const SCOPE_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export type JobScopeStatusValue = (typeof SCOPE_STATUSES)[number];

export type JobScopeItem = {
  id: string;
  jobId: string;
  name: string;
  status: JobScopeStatusValue;
  sortOrder: number;
  notes: string | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const addScopesSchema = z.object({
  jobId: z.string().trim().min(1),
  names: z
    .array(z.string().trim().min(1).max(120))
    .min(1, "Pick or enter at least one scope item")
    .max(30),
});

const updateStatusSchema = z.object({
  scopeId: z.string().trim().min(1),
  status: z.enum(SCOPE_STATUSES),
});

const updateNotesSchema = z.object({
  scopeId: z.string().trim().min(1),
  notes: z.string().trim().max(500).nullable(),
});

export async function getJobScopes(jobId: string): Promise<JobScopeItem[]> {
  return prisma.jobScope.findMany({
    where: { jobId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

/** Add one or more scope items at once (skips duplicates case-insensitively). */
export async function addJobScopes(input: {
  jobId: string;
  names: string[];
}) {
  const parsed = addScopesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error" as const,
      message: parsed.error.issues[0]?.message ?? "Invalid scope items.",
    };
  }

  const { jobId } = parsed.data;
  const uniqueNames = [
    ...new Map(
      parsed.data.names.map((n) => [n.toLowerCase(), n]),
    ).values(),
  ];

  try {
    const existing = await prisma.jobScope.findMany({
      where: { jobId },
      select: { name: true, sortOrder: true },
    });

    const existingSet = new Set(existing.map((s) => s.name.toLowerCase()));
    const toCreate = uniqueNames.filter(
      (n) => !existingSet.has(n.toLowerCase()),
    );

    if (toCreate.length === 0) {
      return {
        status: "ok" as const,
        scopes: await getJobScopes(jobId),
      };
    }

    const startOrder =
      existing.reduce((max, s) => Math.max(max, s.sortOrder), -1) + 1;

    await prisma.jobScope.createMany({
      data: toCreate.map((name, i) => ({
        jobId,
        name,
        sortOrder: startOrder + i,
      })),
    });

    const scopes = await getJobScopes(jobId);
    revalidatePath(`/admin/jobs/${jobId}`);
    return { status: "ok" as const, scopes };
  } catch (err) {
    console.error("addJobScopes failed", err);
    return { status: "error" as const, message: "Could not add scope items." };
  }
}

export async function updateJobScopeStatus(input: {
  scopeId: string;
  status: JobScopeStatusValue;
}) {
  const parsed = updateStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error" as const, message: "Invalid status." };
  }

  const { scopeId, status } = parsed.data;

  try {
    const updated = await prisma.jobScope.update({
      where: { id: scopeId },
      data: {
        status,
        completedAt: status === "DONE" ? new Date() : null,
      },
    });

    revalidatePath(`/admin/jobs/${updated.jobId}`);
    return { status: "ok" as const, scope: updated };
  } catch (err) {
    console.error("updateJobScopeStatus failed", err);
    return { status: "error" as const, message: "Could not update status." };
  }
}

export async function updateJobScopeNotes(input: {
  scopeId: string;
  notes: string | null;
}) {
  const parsed = updateNotesSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error" as const, message: "Invalid note." };
  }

  const { scopeId, notes } = parsed.data;

  try {
    const updated = await prisma.jobScope.update({
      where: { id: scopeId },
      data: { notes: notes || null },
    });

    revalidatePath(`/admin/jobs/${updated.jobId}`);
    return { status: "ok" as const, scope: updated };
  } catch (err) {
    console.error("updateJobScopeNotes failed", err);
    return { status: "error" as const, message: "Could not save note." };
  }
}

export async function deleteJobScope(scopeId: string) {
  try {
    const deleted = await prisma.jobScope.delete({
      where: { id: scopeId },
      select: { id: true, jobId: true },
    });

    revalidatePath(`/admin/jobs/${deleted.jobId}`);
    return { status: "ok" as const };
  } catch (err) {
    console.error("deleteJobScope failed", err);
    return { status: "error" as const, message: "Could not remove scope item." };
  }
}