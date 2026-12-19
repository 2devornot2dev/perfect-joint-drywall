// app/api/billy/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";

const DEFAULT_BASE_URL = "https://api-cdn.deploy.com/api/v1";
const DEFAULT_MODEL = "zai-org/glm-5.3-flash";

const requestSchema = z.object({
  message: z.string().trim().min(1).max(1000),
});

const aiResponseSchema = z.object({
  intent: z.enum(["create_job", "create_client", "find_jobs", "chat"]),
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

  const [clients, contractors] = await Promise.all([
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
  ]);

  const todayToronto = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
  }).format(new Date());

  const systemPrompt = `You are Billy, a fast, practical Telegram-style assistant for Perfect Joint Drywall (Ontario).
Today's date is ${todayToronto}.

Available clients (use exact id only):
${clients.map((c) => `- ${c.id}: ${c.name}${c.company ? ` (${c.company})` : ""}`).join("\n") || "(none)"}

Available contractors (use exact id only):
${contractors.map((c) => `- ${c.id}: ${c.company || c.name}`).join("\n") || "(none)"}

Known drywall scope names (prefer these when matching):
Framing, Insulation, Vapor Barrier, Hang / Board, Corner Bead, Taping, Mudding, Sanding, Level 5 / Skim, Patch / Repair, Texture, Ceiling, Bulkhead, Cleanup.

Respond with ONLY valid JSON matching this schema (no markdown, no extra text):
{
  "intent": "create_job" | "create_client" | "find_jobs" | "chat",
  "reply": "1 short friendly sentence",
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
  "searchQuery": string | null
}

Rules:
- Only use clientId/contractorIds that appear in the lists above. Otherwise null / [].
- Never invent prices or dates.
- If the user wants to look up jobs, set intent="find_jobs" and searchQuery.
- If the user wants to add a job, set intent="create_job" and fill whatever fields you can extract.
- If the user wants to add a client, set intent="create_client" and fill clientDraft.
- Otherwise set intent="chat" and answer briefly (mention /newjob, /newclient, or /jobs when helpful).`;

  const baseUrl = (process.env.DEPLOY_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const model = process.env.DEPLOY_MODEL?.trim() || DEFAULT_MODEL;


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
        max_tokens: 2048, // leaves room for reasoning_content on reasoning models
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: parsedReq.data.message },
        ],
        reasoning_effort: process.env.DEPLOY_REASONING_EFFORT?.trim() || "low",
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

    // Filter out any hallucinated IDs server-side
    const validClientIds = new Set(clients.map((c) => c.id));
    const validContractorIds = new Set(contractors.map((c) => c.id));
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