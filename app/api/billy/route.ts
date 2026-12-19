// app/api/billy/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

const DEFAULT_BASE_URL = "https://api-cdn.deploy.com/api/v1";
const DEFAULT_MODEL = "zai-org/glm-5.3-flash";

const JOB_STATUSES = [
  "LEAD",
  "QUOTED",
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;

const SCOPE_STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;

const requestSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  threadId: z.string().trim().min(1).optional(),
});

const aiResponseSchema = z.object({
  intent: z.enum([
    "create_job",
    "create_client",
    "find_jobs",
    "update_scope_status",
    "update_job_status",
    "chat",
  ]),
  reply: z.string(),
  jobDraft: z
    .object({
      clientId: z.string().nullable().optional(),
      title: z.string().nullable().optional(),
      quotedPrice: z.string().nullable().optional(),
      startDate: z.string().nullable().optional(),
      scopes: z.array(z.string()).optional(),
      contractorIds: z.array(z.string()).optional(),
    })
    .optional(),
  clientDraft: z
    .object({
      name: z.string().nullable().optional(),
      phone: z.string().nullable().optional(),
      email: z.string().nullable().optional(),
    })
    .optional(),
  scopeUpdate: z
    .object({
      scopeId: z.string(),
      status: z.enum(SCOPE_STATUSES),
    })
    .optional(),
  jobStatusUpdate: z
    .object({
      status: z.enum(JOB_STATUSES),
    })
    .optional(),
  searchQuery: z.string().nullable().optional(),
});

function extractJson(text: string): unknown {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  return JSON.parse(cleaned.slice(start, end + 1));
}

export async function POST(req: Request) {
  const apiKey = process.env.DEPLOY_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({
      intent: "chat",
      reply:
        "Free-text AI isn't hooked up yet (missing DEPLOY_API_KEY). Use /newjob, /newclient, or /jobs below — those work right now!",
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsedReq = requestSchema.safeParse(body);
  if (!parsedReq.success) {
    return NextResponse.json({ error: "Invalid message" }, { status: 400 });
  }

  const { message, threadId } = parsedReq.data;

  const [clients, contractors, thread] = await Promise.all([
    prisma.client.findMany({
      select: { id: true, name: true, company: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
    prisma.contractor.findMany({
      select: { id: true, name: true, company: true },
      orderBy: { name: "asc" },
      take: 50,
    }),
    threadId
      ? prisma.billyThread.findUnique({
          where: { id: threadId },
          include: {
            client: {
              select: { id: true, name: true, company: true, phone: true, email: true },
            },
            job: {
              include: {
                client: { select: { id: true, name: true, company: true } },
                scopes: {
                  select: { id: true, name: true, status: true },
                  orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
                },
                assignments: {
                  select: {
                    contractor: { select: { id: true, name: true, company: true } },
                  },
                },
              },
            },
            messages: {
              select: { role: true, content: true },
              orderBy: { createdAt: "desc" },
              take: 12,
            },
          },
        })
      : Promise.resolve(null),
  ]);

  const todayToronto = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
  }).format(new Date());

  const contextLines: string[] = [];
  if (thread?.job) {
    const j = thread.job;
    const price =
      j.finalPrice !== null
        ? `$${Number(j.finalPrice)}`
        : j.quotedPrice !== null
          ? `$${Number(j.quotedPrice)} (quoted)`
          : "TBD";
    const start = j.startDate ? j.startDate.toISOString().slice(0, 10) : "TBD";
    const crew =
      j.assignments
        .map((a) => a.contractor.company || a.contractor.name)
        .join(", ") || "(none)";
    const scopeList =
      j.scopes
        .map((s) => `  - ${s.id}: ${s.name} [${s.status}]`)
        .join("\n") || "  (none)";

    contextLines.push(
      `ACTIVE JOB CONTEXT (user is inside this job's thread):`,
      `- Job ID: ${j.id}`,
      `- Title: ${j.title}`,
      `- Client: ${j.client.company || j.client.name}`,
      `- Status: ${j.status}`,
      `- Price: ${price}`,
      `- Start date: ${start}`,
      `- Location: ${[j.address, j.city, j.province].filter(Boolean).join(", ") || "TBD"}`,
      `- Crew: ${crew}`,
      `- Notes: ${j.description || "(none)"}`,
      `- Scopes (use exact id for update_scope_status):\n${scopeList}`,
    );
  } else if (thread?.client) {
    const c = thread.client;
    contextLines.push(
      `ACTIVE CLIENT CONTEXT (user is inside this client's thread):`,
      `- Client ID: ${c.id}`,
      `- Name: ${c.name}${c.company ? ` (${c.company})` : ""}`,
      `- Phone: ${c.phone || "—"}`,
      `- Email: ${c.email || "—"}`,
    );
  }

  const systemPrompt = `You are Billy, a fast, practical assistant for Perfect Joint Drywall (Ontario).
Today's date is ${todayToronto}.

${contextLines.length > 0 ? `${contextLines.join("\n")}\n` : ""}Available clients (use exact id only):
${clients.map((c) => `- ${c.id}: ${c.name}${c.company ? ` (${c.company})` : ""}`).join("\n") || "(none)"}

Available contractors (use exact id only):
${contractors.map((c) => `- ${c.id}: ${c.company || c.name}`).join("\n") || "(none)"}

Known drywall scope names (prefer these when matching):
Framing, Insulation, Vapor Barrier, Hang / Board, Corner Bead, Taping, Mudding, Sanding, Level 5 / Skim, Patch / Repair, Texture, Ceiling, Bulkhead, Cleanup.

Respond with ONLY valid JSON matching this schema (no markdown, no extra text):
{
  "intent": "create_job" | "create_client" | "find_jobs" | "update_scope_status" | "update_job_status" | "chat",
  "reply": "1-2 short friendly sentences",
  "jobDraft": {
    "clientId": string | null,
    "title": string | null,
    "quotedPrice": string digits only (e.g. "4500") | null,
    "startDate": "YYYY-MM-DD" | null,
    "scopes": string[],
    "contractorIds": string[]
  },
  "clientDraft": {
    "name": string | null,
    "phone": string | null,
    "email": string | null
  },
  "scopeUpdate": {
    "scopeId": string,
    "status": "TODO" | "IN_PROGRESS" | "DONE"
  },
  "jobStatusUpdate": {
    "status": "LEAD" | "QUOTED" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"
  },
  "searchQuery": string | null
}

Rules:
- Only use IDs that appear verbatim in the lists above. Otherwise null / [].
- Never invent prices, dates, or facts not shown in the active context.
- Only use update_scope_status / update_job_status when ACTIVE JOB CONTEXT is present.
- If inside a client thread and user says "new job", prefill jobDraft.clientId with the active Client ID.
- If user asks what's left or summarizes the active job, answer accurately from ACTIVE JOB CONTEXT with intent="chat".
- Otherwise keep replies brief and mention /newjob, /newclient, or /jobs when helpful.`;

  const historyMessages = thread?.messages
    ? [...thread.messages]
        .reverse()
        .filter((m) => m.role === "USER" || m.role === "ASSISTANT")
        .map((m) => ({
          role: m.role === "USER" ? ("user" as const) : ("assistant" as const),
          content: m.content,
        }))
    : [];

  // Avoid duplicating the just-saved user message at the tail of history
  const lastHistory = historyMessages[historyMessages.length - 1];
  const conversation =
    lastHistory?.role === "user" && lastHistory.content === message
      ? historyMessages
      : [...historyMessages, { role: "user" as const, content: message }];

  const baseUrl = (
    process.env.DEPLOY_BASE_URL?.trim() || DEFAULT_BASE_URL
  ).replace(/\/+$/, "");
  const model = process.env.DEPLOY_MODEL?.trim() || DEFAULT_MODEL;
  const reasoningEffort = process.env.DEPLOY_REASONING_EFFORT?.trim() || "low";

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        reasoning_effort: reasoningEffort,
        max_tokens: 2048,
        messages: [{ role: "system", content: systemPrompt }, ...conversation],
      }),
    });

    if (!res.ok) {
      console.error("Deploy API error:", res.status, await res.text());
      return NextResponse.json({
        intent: "chat",
        reply:
          "Billy couldn't reach the AI right now — try /newjob, /newclient, or /jobs instead.",
      });
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content ?? "";

    const rawJson = extractJson(content);
    const parsedAi = aiResponseSchema.safeParse(rawJson);

    if (!parsedAi.success) {
      return NextResponse.json({
        intent: "chat",
        reply:
          content.trim() ||
          "Got it! Try /newjob, /newclient, or /jobs to jump right in.",
      });
    }

    // Validate all IDs server-side against real DB rows
    const validClientIds = new Set(clients.map((c) => c.id));
    const validContractorIds = new Set(contractors.map((c) => c.id));
    const validScopeIds = new Set(thread?.job?.scopes.map((s) => s.id) ?? []);
    const out = parsedAi.data;

    if (out.jobDraft) {
      out.jobDraft.clientId =
        out.jobDraft.clientId && validClientIds.has(out.jobDraft.clientId)
          ? out.jobDraft.clientId
          : null;
      out.jobDraft.contractorIds = (out.jobDraft.contractorIds ?? []).filter(
        (id) => validContractorIds.has(id),
      );
    }

    if (out.intent === "update_scope_status") {
      if (!thread?.job || !out.scopeUpdate || !validScopeIds.has(out.scopeUpdate.scopeId)) {
        out.intent = "chat";
        out.scopeUpdate = undefined;
      }
    }

    if (out.intent === "update_job_status" && (!thread?.job || !out.jobStatusUpdate)) {
      out.intent = "chat";
      out.jobStatusUpdate = undefined;
    }

    return NextResponse.json(out);
  } catch (err) {
    console.error("Billy route failed:", err);
    return NextResponse.json({
      intent: "chat",
      reply:
        "Something went sideways reaching Billy AI. Use /newjob or /jobs for instant actions.",
    });
  }
}