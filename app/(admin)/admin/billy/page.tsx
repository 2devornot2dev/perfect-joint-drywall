// app/(admin)/admin/billy/page.tsx
import { redirect } from "next/navigation";

import {
  findWebThreadForContext,
  getBillyBootstrap,
  getBillyThread,
  listBillyThreads,
} from "@/lib/actions/billy-actions";
import { prisma } from "@/lib/prisma";
import { BillyChat } from "@/components/billy/billy-chat";

interface Props {
  searchParams: Promise<{
    thread?: string;
    jobId?: string;
    clientId?: string;
  }>;
}

export default async function BillyAdminPage({ searchParams }: Props) {
  const { thread: threadParam, jobId, clientId } = await searchParams;

  // If jumping in from a Job or Client page, reuse its existing WEB thread (1 per job)
  if (!threadParam && (jobId || clientId)) {
    const existing = await findWebThreadForContext({ jobId, clientId });
    if (existing) {
      redirect(`/admin/billy?thread=${existing.id}`);
    }
  }

  const [data, threads, activeThread, pendingJob, pendingClient] =
    await Promise.all([
      getBillyBootstrap(),
      listBillyThreads(),
      threadParam ? getBillyThread(threadParam) : Promise.resolve(null),
      !threadParam && jobId
        ? prisma.job.findUnique({
            where: { id: jobId },
            select: {
              id: true,
              title: true,
              clientId: true,
              client: { select: { name: true, company: true } },
            },
          })
        : Promise.resolve(null),
      !threadParam && !jobId && clientId
        ? prisma.client.findUnique({
            where: { id: clientId },
            select: { id: true, name: true, company: true },
          })
        : Promise.resolve(null),
    ]);

  const pendingContext = pendingJob
    ? {
        job: {
          id: pendingJob.id,
          title: pendingJob.title,
          clientId: pendingJob.clientId,
          clientLabel:
            pendingJob.client.company?.trim() || pendingJob.client.name,
        },
      }
    : pendingClient
      ? {
          client: {
            id: pendingClient.id,
            label: pendingClient.company?.trim() || pendingClient.name,
          },
        }
      : undefined;

  const remountKey =
    activeThread?.id ??
    (pendingJob ? `job-${pendingJob.id}` : pendingClient ? `client-${pendingClient.id}` : "new");

  return (
    <BillyChat
      key={remountKey}
      initialData={data}
      initialThreads={threads}
      initialThread={activeThread}
      pendingContext={pendingContext}
    />
  );
}