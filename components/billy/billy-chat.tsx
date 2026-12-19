// components/billy/billy-chat.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  Bot,
  Briefcase,
  Check,
  ExternalLink,
  HardHat,
  Loader2,
  MessageSquare,
  PanelLeft,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
  UserPlus,
  Wrench,
  X,
} from "lucide-react";

import {
  appendBillyMessage,
  billyCreateClient,
  billyCreateJob,
  billyFindJobs,
  createBillyThread,
  deleteBillyThread,
  updateBillyThreadFlow,
  type BillyBootstrap,
  type BillyThreadDetail,
  type BillyThreadSummary,
} from "@/lib/actions/billy-actions";
import { updateJobStatus, type JobStatusValue } from "@/lib/actions/job-actions";
import {
  updateJobScopeStatus,
  type JobScopeStatusValue,
} from "@/lib/actions/scope-actions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const COMMANDS = [
  { cmd: "/newjob", label: "New job", desc: "Guided job + scope creator", icon: Wrench },
  { cmd: "/newclient", label: "New client", desc: "Quickly add a client", icon: UserPlus },
  { cmd: "/jobs", label: "Find jobs", desc: "Search or list recent jobs", icon: Search },
  { cmd: "/help", label: "Help", desc: "See shortcuts & tips", icon: Sparkles },
] as const;

const SCOPE_PRESETS = [
  "Framing",
  "Insulation",
  "Hang / Board",
  "Corner Bead",
  "Taping",
  "Mudding",
  "Sanding",
  "Level 5 / Skim",
  "Patch / Repair",
  "Cleanup",
] as const;

const SCOPE_BUNDLES: { label: string; items: string[] }[] = [
  { label: "Hang → Sand", items: ["Hang / Board", "Taping", "Mudding", "Sanding", "Cleanup"] },
  {
    label: "Full Basement",
    items: ["Framing", "Insulation", "Hang / Board", "Corner Bead", "Taping", "Mudding", "Sanding", "Cleanup"],
  },
  { label: "Patch / Repair", items: ["Patch / Repair", "Taping", "Mudding", "Sanding", "Cleanup"] },
];

const TITLE_SUGGESTIONS = [
  "Basement Drywall",
  "Patch & Repair",
  "Garage Type X",
  "Ceiling Repair",
];

type JobDraft = {
  clientId?: string;
  title?: string;
  quotedPrice?: string;
  startDate?: string;
  scopes: string[];
  contractorIds: string[];
};

type ClientDraft = {
  name?: string;
  phone?: string;
  email?: string;
};

type ActiveFlow =
  | {
      type: "newjob";
      step: "client" | "title" | "price" | "date" | "scope" | "crew" | "confirm";
      draft: JobDraft;
    }
  | {
      type: "newclient";
      step: "name" | "phone" | "email" | "confirm";
      draft: ClientDraft;
    }
  | null;

type MessageCard =
  | {
      kind: "job_created";
      title: string;
      clientLabel: string;
      scopeCount: number;
      crewCount: number;
      url: string;
    }
  | {
      kind: "client_created";
      name: string;
      url: string;
    }
  | {
      kind: "job_list";
      items: {
        id: string;
        title: string;
        status: string;
        clientLabel: string;
        url: string;
      }[];
    };

type ChatMessage = {
  id: string;
  role: "billy" | "user";
  text: string;
  time: string;
  card?: MessageCard;
};

type PendingContext = {
  job?: { id: string; title: string; clientId: string; clientLabel: string };
  client?: { id: string; label: string };
};

function fmtTime(date: Date | string) {
  return new Date(date).toLocaleTimeString("en-CA", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function fmtRelative(date: Date | string) {
  const diffMin = Math.floor((Date.now() - new Date(date).getTime()) / 60_000);
  if (diffMin < 1) return "now";
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return new Date(date).toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
  });
}

function localDateStr(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return localDateStr(d);
}

function makeMsg(
  role: "billy" | "user",
  text: string,
  card?: MessageCard,
): ChatMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    role,
    text,
    time: fmtTime(new Date()),
    card,
  };
}

function nextJobStep(
  draft: JobDraft,
  hasContractors: boolean,
): Exclude<ActiveFlow, null | { type: "newclient" }>["step"] {
  if (!draft.clientId) return "client";
  if (!draft.title) return "title";
  if (draft.quotedPrice === undefined) return "price";
  if (draft.startDate === undefined) return "date";
  if (draft.scopes.length === 0) return "scope";
  if (hasContractors && draft.contractorIds.length === 0) return "crew";
  return "confirm";
}

function promptForJobStep(step: string) {
  switch (step) {
    case "client":
      return "Who's this job for? Tap a client below.";
    case "title":
      return "What's the job title? Type it or tap a quick one.";
    case "price":
      return "Quoted price ($)? Type an amount or tap TBD.";
    case "date":
      return "Start date? Tap a shortcut or type YYYY-MM-DD.";
    case "scope":
      return "What's the scope? Tap a bundle or pick steps, then hit Continue.";
    case "crew":
      return "Assign crew? Tap company names or skip.";
    case "confirm":
      return "Ready to create this job — double-check and hit Create job.";
    default:
      return "What's next?";
  }
}

export function BillyChat({
  initialData,
  initialThreads,
  initialThread,
  pendingContext,
}: {
  initialData: BillyBootstrap;
  initialThreads: BillyThreadSummary[];
  initialThread: BillyThreadDetail | null;
  pendingContext?: PendingContext;
}) {
  const router = useRouter();
  const [clients, setClients] = useState(initialData.clients);
  const contractors = initialData.contractors;

  const [threads, setThreads] = useState<BillyThreadSummary[]>(initialThreads);
  const [threadId, setThreadId] = useState<string | null>(
    initialThread?.id ?? null,
  );
  const threadIdRef = useRef<string | null>(initialThread?.id ?? null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const contextJob = initialThread?.job
    ? {
        id: initialThread.job.id,
        title: initialThread.job.title,
        clientId: initialThread.job.clientId,
        clientLabel:
          initialThread.job.client.company?.trim() ||
          initialThread.job.client.name,
      }
    : pendingContext?.job ?? null;

  const contextClient = !contextJob
    ? initialThread?.client
      ? {
          id: initialThread.client.id,
          label:
            initialThread.client.company?.trim() || initialThread.client.name,
        }
      : pendingContext?.client ?? null
    : null;

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (initialThread && initialThread.messages.length > 0) {
      return initialThread.messages.map((m) => ({
        id: m.id,
        role: m.role === "USER" ? "user" : "billy",
        text: m.content,
        time: fmtTime(m.createdAt),
        card: (m.cardJson as MessageCard | null) ?? undefined,
      }));
    }

    if (contextJob) {
      return [
        makeMsg(
          "billy",
          `We're inside "${contextJob.title}" (${contextJob.clientLabel}). Ask what's left, say "mark taping done", or update the status.`,
        ),
      ];
    }

    if (contextClient) {
      return [
        makeMsg(
          "billy",
          `We're inside ${contextClient.label}'s chat. Type /newjob to start a job for them, or ask me anything.`,
        ),
      ];
    }

    return [
      makeMsg(
        "billy",
        "Hey! I'm Billy. Type a message in plain English or tap a shortcut below — /newjob gets a job live in seconds.",
      ),
    ];
  });

  const [flow, setFlow] = useState<ActiveFlow>(
    () => (initialThread?.activeFlowJson as ActiveFlow) ?? null,
  );
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, flow, busy]);

  const slashSuggestions = useMemo(() => {
    if (!input.startsWith("/")) return [];
    const q = input.toLowerCase();
    return COMMANDS.filter((c) => c.cmd.startsWith(q));
  }, [input]);

  // Create thread lazily on the first real message
  const ensureThread = async (firstText: string): Promise<string | null> => {
    if (threadIdRef.current) return threadIdRef.current;

    const defaultTitle = contextJob
      ? contextJob.title
      : contextClient
        ? contextClient.label
        : firstText;

    const res = await createBillyThread({
      title: defaultTitle,
      jobId: contextJob?.id,
      clientId: contextJob?.clientId ?? contextClient?.id,
    });

    if (res.status === "error") return null;

    threadIdRef.current = res.thread.id;
    setThreadId(res.thread.id);
    setThreads((prev) => [
      res.thread,
      ...prev.filter((t) => t.id !== res.thread.id),
    ]);

    // Sync URL silently without remounting this component mid-send
    window.history.replaceState(null, "", `/admin/billy?thread=${res.thread.id}`);
    return res.thread.id;
  };

  const bumpThreadInSidebar = (id: string) => {
    const now = new Date();
    setThreads((prev) =>
      [...prev]
        .map((t) =>
          t.id === id
            ? {
                ...t,
                lastMessageAt: now,
                _count: { messages: t._count.messages + 1 },
              }
            : t,
        )
        .sort(
          (a, b) =>
            new Date(b.lastMessageAt).getTime() -
            new Date(a.lastMessageAt).getTime(),
        ),
    );
  };

  const pushUser = (text: string, tid?: string | null) => {
    setMessages((prev) => [...prev, makeMsg("user", text)]);
    const target = tid ?? threadIdRef.current;
    if (target) {
      bumpThreadInSidebar(target);
      void appendBillyMessage({ threadId: target, role: "USER", content: text });
    }
  };

  const pushBilly = (
    text: string,
    card?: MessageCard,
    nextFlow?: ActiveFlow,
  ) => {
    setMessages((prev) => [...prev, makeMsg("billy", text, card)]);
    const target = threadIdRef.current;
    if (target) {
      bumpThreadInSidebar(target);
      void appendBillyMessage({
        threadId: target,
        role: "ASSISTANT",
        content: text,
        cardJson: card ?? null,
        activeFlowJson: nextFlow !== undefined ? nextFlow : undefined,
      });
    }
  };

  const syncFlow = (next: ActiveFlow) => {
    setFlow(next);
    if (threadIdRef.current) {
      void updateBillyThreadFlow({
        threadId: threadIdRef.current,
        activeFlowJson: next,
      });
    }
  };

  const clientLabelById = (id?: string) => {
    const c = clients.find((x) => x.id === id);
    return c ? c.company?.trim() || c.name : "Unknown client";
  };

  const contractorLabelById = (id: string) => {
    const c = contractors.find((x) => x.id === id);
    return c ? c.company?.trim() || c.name : id;
  };

  const startNewJob = (prefill?: Partial<JobDraft>) => {
    const draft: JobDraft = {
      clientId: prefill?.clientId ?? contextClient?.id ?? contextJob?.clientId,
      title: prefill?.title,
      quotedPrice: prefill?.quotedPrice,
      startDate: prefill?.startDate,
      scopes: prefill?.scopes ?? [],
      contractorIds: prefill?.contractorIds ?? [],
    };
    const step = nextJobStep(draft, contractors.length > 0);
    const nextFlow: ActiveFlow = { type: "newjob", step, draft };
    setFlow(nextFlow);
    pushBilly(promptForJobStep(step), undefined, nextFlow);
  };

  const startNewClient = (prefill?: Partial<ClientDraft>) => {
    const draft: ClientDraft = {
      name: prefill?.name,
      phone: prefill?.phone,
      email: prefill?.email,
    };
    const step = !draft.name
      ? "name"
      : draft.phone === undefined
        ? "phone"
        : draft.email === undefined
          ? "email"
          : "confirm";
    const nextFlow: ActiveFlow = { type: "newclient", step, draft };
    setFlow(nextFlow);
    pushBilly(
      step === "name"
        ? "What's the client's name?"
        : step === "phone"
          ? "Phone number? (or tap Skip)"
          : step === "email"
            ? "Email address? (or tap Skip)"
            : "Looks good — hit Create client to save.",
      undefined,
      nextFlow,
    );
  };

  const runFindJobs = async (query: string) => {
    setBusy(true);
    const items = await billyFindJobs(query);
    setBusy(false);

    if (items.length === 0) {
      pushBilly(
        query
          ? `No jobs matched "${query}".`
          : "No jobs yet — tap /newjob to create your first one.",
        undefined,
        null,
      );
      return;
    }

    pushBilly(
      query ? `Found ${items.length} matching job(s):` : "Your latest jobs:",
      { kind: "job_list", items },
      null,
    );
  };

  const runCommand = async (raw: string) => {
    const parts = raw.trim().split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(" ");

    if (cmd === "/newjob" || cmd === "/createjob" || cmd === "/job") {
      if (clients.length === 0) {
        pushBilly("You don't have any clients yet — let's add one first!");
        startNewClient();
        return;
      }
      startNewJob();
      return;
    }

    if (cmd === "/newclient" || cmd === "/client") {
      startNewClient();
      return;
    }

    if (cmd === "/jobs" || cmd === "/findjob" || cmd === "/search") {
      setFlow(null);
      await runFindJobs(arg);
      return;
    }

    if (cmd === "/help") {
      syncFlow(null);
      pushBilly(
        "Shortcuts:\n• /newjob — guided job + scope creator\n• /newclient — add a client\n• /jobs [search] — find recent jobs\n\nOr type normally — inside a job thread you can say \"mark taping done\" or \"move status to scheduled\".",
        undefined,
        null,
      );
      return;
    }

    syncFlow(null);
    pushBilly(
      `Unknown command "${cmd}". Try /newjob, /newclient, /jobs, or /help.`,
      undefined,
      null,
    );
  };

  const confirmCreateJob = async (draft: JobDraft) => {
    if (!draft.clientId || !draft.title) return;
    setBusy(true);
    const res = await billyCreateJob({
      title: draft.title,
      clientId: draft.clientId,
      quotedPrice: draft.quotedPrice || "",
      startDate: draft.startDate || "",
      scopes: draft.scopes,
      contractorIds: draft.contractorIds,
    });
    setBusy(false);

    if (res.status === "error") {
      pushBilly(`Couldn't save that job: ${res.message}`);
      return;
    }

    setFlow(null);
    pushBilly(
      "Done! Job is live.",
      { kind: "job_created", ...res.job },
      null,
    );
  };

  const confirmCreateClient = async (draft: ClientDraft) => {
    if (!draft.name) return;
    setBusy(true);
    const res = await billyCreateClient({
      name: draft.name,
      phone: draft.phone || "",
      email: draft.email || "",
    });
    setBusy(false);

    if (res.status === "error") {
      pushBilly(`Couldn't save that client: ${res.message}`);
      return;
    }

    setClients((prev) =>
      [
        ...prev,
        { id: res.client.id, name: res.client.name, company: res.client.company },
      ].sort((a, b) => a.name.localeCompare(b.name)),
    );
    setFlow(null);
    pushBilly(
      "Client added!",
      { kind: "client_created", name: res.client.name, url: res.client.url },
      null,
    );
  };

  const handleSend = async (rawOverride?: string) => {
    const text = (rawOverride ?? input).trim();
    if (!text || busy) return;

    setInput("");
    setBusy(true);
    const activeId = await ensureThread(text);
    setBusy(false);

    pushUser(text, activeId);

    // 1. Slash command always wins
    if (text.startsWith("/")) {
      await runCommand(text);
      return;
    }

    // 2. Active guided wizard step
    if (flow?.type === "newjob") {
      const { step, draft } = flow;

      if (step === "title") {
        const next: ActiveFlow = {
          type: "newjob",
          step: "price",
          draft: { ...draft, title: text },
        };
        setFlow(next);
        pushBilly(promptForJobStep("price"), undefined, next);
        return;
      }

      if (step === "price") {
        const cleaned =
          text.toLowerCase() === "tbd" || text.toLowerCase() === "skip"
            ? ""
            : text.replace(/[$,\s]/g, "");
        if (cleaned && !/^\d+(\.\d{1,2})?$/.test(cleaned)) {
          pushBilly("Enter a number like 4500, or tap TBD.");
          return;
        }
        const next: ActiveFlow = {
          type: "newjob",
          step: "date",
          draft: { ...draft, quotedPrice: cleaned },
        };
        setFlow(next);
        pushBilly(promptForJobStep("date"), undefined, next);
        return;
      }

      if (step === "date") {
        const lower = text.toLowerCase();
        const resolved =
          lower === "tbd" || lower === "skip"
            ? ""
            : lower === "today"
              ? localDateStr(new Date())
              : lower === "tomorrow"
                ? addDays(1)
                : /^\d{4}-\d{2}-\d{2}$/.test(text)
                  ? text
                  : null;
        if (resolved === null) {
          pushBilly("Tap a date button below or type YYYY-MM-DD (or TBD).");
          return;
        }
        const next: ActiveFlow = {
          type: "newjob",
          step: "scope",
          draft: { ...draft, startDate: resolved },
        };
        setFlow(next);
        pushBilly(promptForJobStep("scope"), undefined, next);
        return;
      }

      if (step === "scope") {
        const items = text
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const nextScopes = [...new Set([...draft.scopes, ...items])];
        const next: ActiveFlow = {
          type: "newjob",
          step: "scope",
          draft: { ...draft, scopes: nextScopes },
        };
        setFlow(next);
        pushBilly(
          `Added ${items.join(", ")}. Add more or tap Continue.`,
          undefined,
          next,
        );
        return;
      }
    }

    if (flow?.type === "newclient") {
      const { step, draft } = flow;
      if (step === "name") {
        const next: ActiveFlow = {
          type: "newclient",
          step: "phone",
          draft: { ...draft, name: text },
        };
        setFlow(next);
        pushBilly("Phone number? (or tap Skip)", undefined, next);
        return;
      }
      if (step === "phone") {
        const phone = text.toLowerCase() === "skip" ? "" : text;
        const next: ActiveFlow = {
          type: "newclient",
          step: "email",
          draft: { ...draft, phone },
        };
        setFlow(next);
        pushBilly("Email address? (or tap Skip)", undefined, next);
        return;
      }
      if (step === "email") {
        const email = text.toLowerCase() === "skip" ? "" : text;
        const next: ActiveFlow = {
          type: "newclient",
          step: "confirm",
          draft: { ...draft, email },
        };
        setFlow(next);
        pushBilly("Looks good — hit Create client to save.", undefined, next);
        return;
      }
    }

    // 3. Free-text → Deploy AI route (thread-aware!)
    setBusy(true);
    try {
      const res = await fetch("/api/billy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          threadId: activeId ?? undefined,
        }),
      });
      const data = await res.json();
      setBusy(false);

      if (data.intent === "find_jobs") {
        await runFindJobs(data.searchQuery ?? "");
        return;
      }

      if (data.intent === "update_scope_status" && data.scopeUpdate) {
        const resUpdate = await updateJobScopeStatus({
          scopeId: data.scopeUpdate.scopeId,
          status: data.scopeUpdate.status as JobScopeStatusValue,
        });
        pushBilly(
          resUpdate.status === "ok"
            ? data.reply || "Updated that scope step!"
            : `Couldn't update scope: ${resUpdate.message}`,
        );
        return;
      }

      if (data.intent === "update_job_status" && data.jobStatusUpdate && contextJob) {
        const resStatus = await updateJobStatus(
          contextJob.id,
          data.jobStatusUpdate.status as JobStatusValue,
        );
        pushBilly(
          resStatus.status === "ok"
            ? data.reply || "Updated job status!"
            : `Couldn't update status: ${resStatus.message}`,
        );
        return;
      }

      if (data.intent === "create_job" && data.jobDraft) {
        pushBilly(data.reply || "Got it — let's finish the job details.");
        const d = data.jobDraft;
        startNewJob({
          clientId: d.clientId ?? undefined,
          title: d.title ?? undefined,
          quotedPrice: d.quotedPrice ?? undefined,
          startDate: d.startDate ?? undefined,
          scopes: Array.isArray(d.scopes) ? d.scopes : [],
          contractorIds: Array.isArray(d.contractorIds) ? d.contractorIds : [],
        });
        return;
      }

      if (data.intent === "create_client" && data.clientDraft) {
        pushBilly(data.reply || "Sure — let's add that client.");
        const c = data.clientDraft;
        startNewClient({
          name: c.name ?? undefined,
          phone: c.phone ?? undefined,
          email: c.email ?? undefined,
        });
        return;
      }

      pushBilly(
        data.reply || "Try /newjob, /newclient, or /jobs to get started!",
      );
    } catch {
      setBusy(false);
      pushBilly("Couldn't reach Billy right now. Try /newjob or /jobs.");
    }
  };

  const handleDeleteThread = async (id: string) => {
    setDeletingId(id);
    const res = await deleteBillyThread(id);
    setDeletingId(null);
    if (res.status === "error") return;

    setThreads((prev) => prev.filter((t) => t.id !== id));
    if (threadId === id) {
      router.push("/admin/billy");
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-50/80">
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-3">
        <span className="px-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
          Chats
        </span>
        <button
          type="button"
          aria-label="Close chats"
          onClick={() => setDrawerOpen(false)}
          className="inline-flex size-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 lg:hidden"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="px-2.5 pb-2.5">
        <Link
          href="/admin/billy"
          onClick={() => setDrawerOpen(false)}
          className="flex h-9 w-full items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:border-primary/40 hover:text-primary"
        >
          <Plus className="size-3.5 text-primary" />
          New chat
        </Link>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {threads.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-slate-400">
            No saved chats yet
          </p>
        ) : (
          <ul className="space-y-0.5">
            {threads.map((t) => {
              const active = t.id === threadId;
              const isJob = Boolean(t.jobId);
              const isClient = !isJob && Boolean(t.clientId);
              return (
                <li key={t.id} className="group relative">
                  <Link
                    href={`/admin/billy?thread=${t.id}`}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-start gap-2 rounded-lg px-2.5 py-2 pr-8 text-left transition-colors",
                      active
                        ? "bg-primary/10 text-primary"
                        : "text-slate-700 hover:bg-slate-200/60 hover:text-slate-900",
                    )}
                  >
                    <span className="mt-0.5 shrink-0">
                      {isJob ? (
                        <Briefcase className="size-3.5" />
                      ) : isClient ? (
                        <User className="size-3.5" />
                      ) : (
                        <MessageSquare className="size-3.5 opacity-70" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold leading-snug">
                        {t.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-500">
                        <span>
                          {isJob ? "Job" : isClient ? "Client" : "General"}
                        </span>
                        <span>·</span>
                        <span>{fmtRelative(t.lastMessageAt)}</span>
                      </p>
                    </div>
                  </Link>

                  <button
                    type="button"
                    aria-label={`Delete chat ${t.title}`}
                    disabled={deletingId === t.id}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      void handleDeleteThread(t.id);
                    }}
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 inline-flex size-6 items-center justify-center rounded-md text-slate-400 opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 focus-visible:opacity-100 group-hover:opacity-100 max-lg:opacity-100 disabled:opacity-50"
                  >
                    {deletingId === t.id ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <Trash2 className="size-3" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );

  return (
    <main className="flex h-[calc(100dvh-3.5rem)] min-h-0 overflow-hidden bg-white md:h-[calc(100dvh-1rem)] md:rounded-xl">
      {/* Desktop chats sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Chats"
        >
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[82vw] border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Right chat column */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
        {/* Flush minimal header */}
        <header className="shrink-0 px-3 pt-3 pb-2 sm:px-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                aria-label="Open chats"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              >
                <PanelLeft className="size-4" />
              </button>

              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Bot className="size-4" />
              </span>
              <h1 className="text-sm font-semibold text-slate-900">Billy AI</h1>

              {contextJob ? (
                <Link
                  href={`/admin/jobs/${contextJob.id}`}
                  className="inline-flex min-w-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/15"
                >
                  <Briefcase className="size-3 shrink-0" />
                  <span className="truncate">{contextJob.title}</span>
                  <ExternalLink className="size-2.5 shrink-0" />
                </Link>
              ) : contextClient ? (
                <Link
                  href={`/admin/clients/${contextClient.id}`}
                  className="inline-flex min-w-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/15"
                >
                  <User className="size-3 shrink-0" />
                  <span className="truncate">{contextClient.label}</span>
                  <ExternalLink className="size-2.5 shrink-0" />
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  Online
                </span>
              )}
            </div>

            <Link
              href="/admin/billy"
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <Plus className="size-3.5" />
              <span className="hidden sm:inline">New chat</span>
            </Link>
          </div>
        </header>

        {/* ONLY this section scrolls */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  "flex flex-col gap-1.5",
                  m.role === "user" ? "items-end" : "items-start",
                )}
              >
                {m.role === "user" ? (
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-primary-foreground sm:max-w-[75%]">
                    {m.text}
                  </div>
                ) : (
                  <div className="flex max-w-[92%] items-start gap-2.5 sm:max-w-[82%]">
                    <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-primary">
                      <Bot className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1 pt-0.5 text-[15px] leading-relaxed whitespace-pre-wrap text-slate-900 sm:text-sm">
                      {m.text}
                    </div>
                  </div>
                )}

                {m.card?.kind === "job_created" && (
                  <div className="ml-9 w-[calc(100%-2.25rem)] max-w-md rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <p className="text-[11px] font-semibold tracking-wide text-primary uppercase">
                      Job created
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {m.card.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {m.card.clientLabel}
                      {m.card.scopeCount > 0 && ` · ${m.card.scopeCount} scope steps`}
                      {m.card.crewCount > 0 && ` · ${m.card.crewCount} crew`}
                    </p>
                    <div className="mt-3 flex gap-2">
                      <Link
                        href={m.card.url}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 sm:flex-none"
                      >
                        Open job
                        <ExternalLink className="size-3.5" />
                      </Link>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => startNewJob()}
                        className="h-9 flex-1 rounded-xl border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 sm:flex-none"
                      >
                        + Another job
                      </Button>
                    </div>
                  </div>
                )}

                {m.card?.kind === "client_created" && (
                  <div className="ml-9 w-[calc(100%-2.25rem)] max-w-md rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <p className="text-[11px] font-semibold tracking-wide text-primary uppercase">
                      Client added
                    </p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {m.card.name}
                    </p>
                    <div className="mt-3">
                      <Link
                        href={m.card.url}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                      >
                        Open client
                        <ExternalLink className="size-3.5" />
                      </Link>
                    </div>
                  </div>
                )}

                {m.card?.kind === "job_list" && (
                  <div className="ml-9 w-[calc(100%-2.25rem)] max-w-md divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    {m.card.items.map((j) => (
                      <Link
                        key={j.id}
                        href={j.url}
                        className="flex min-h-12 items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {j.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {j.clientLabel} · {j.status.replace("_", " ")}
                          </p>
                        </div>
                        <ExternalLink className="size-3.5 shrink-0 text-primary" />
                      </Link>
                    ))}
                  </div>
                )}

                <span
                  className={cn(
                    "text-[10px] text-slate-400",
                    m.role === "billy" ? "ml-9" : "pr-1",
                  )}
                >
                  {m.time}
                </span>
              </div>
            ))}

            {/* Inline controls for /newjob */}
            {flow?.type === "newjob" && !busy && (
              <div className="ml-9 w-[calc(100%-2.25rem)] max-w-lg rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                {flow.step === "client" && (
                  <div className="flex flex-wrap gap-1.5">
                    {clients.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          const label = c.company?.trim() || c.name;
                          pushUser(label);
                          const nextDraft = { ...flow.draft, clientId: c.id };
                          const nextStep = nextJobStep(
                            nextDraft,
                            contractors.length > 0,
                          );
                          const nextFlow: ActiveFlow = {
                            type: "newjob",
                            step: nextStep,
                            draft: nextDraft,
                          };
                          setFlow(nextFlow);
                          pushBilly(promptForJobStep(nextStep), undefined, nextFlow);
                        }}
                        className="min-h-9 rounded-full border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:border-primary hover:bg-primary/5 hover:text-primary"
                      >
                        {c.company?.trim() || c.name}
                      </button>
                    ))}
                  </div>
                )}

                {flow.step === "title" && (
                  <div className="flex flex-wrap gap-1.5">
                    {TITLE_SUGGESTIONS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleSend(t)}
                        className="min-h-9 rounded-full border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:border-primary hover:bg-primary/5 hover:text-primary"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}

                {flow.step === "price" && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSend("TBD")}
                      className="min-h-9 rounded-full border border-primary/30 bg-primary/5 px-3.5 text-xs font-semibold text-primary hover:bg-primary/10"
                    >
                      TBD
                    </button>
                    {["1500", "3500", "5000", "8500"].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handleSend(p)}
                        className="min-h-9 rounded-full border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:border-primary hover:bg-primary/5 hover:text-primary"
                      >
                        ${Number(p).toLocaleString()}
                      </button>
                    ))}
                  </div>
                )}

                {flow.step === "date" && (
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "TBD", value: "TBD" },
                      { label: "Today", value: localDateStr(new Date()) },
                      { label: "Tomorrow", value: addDays(1) },
                      { label: "Next week", value: addDays(7) },
                    ].map((d) => (
                      <button
                        key={d.label}
                        type="button"
                        onClick={() => {
                          pushUser(d.label);
                          const nextFlow: ActiveFlow = {
                            type: "newjob",
                            step: "scope",
                            draft: {
                              ...flow.draft,
                              startDate: d.value === "TBD" ? "" : d.value,
                            },
                          };
                          setFlow(nextFlow);
                          pushBilly(promptForJobStep("scope"), undefined, nextFlow);
                        }}
                        className="min-h-9 rounded-full border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:border-primary hover:bg-primary/5 hover:text-primary"
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                )}

                {flow.step === "scope" && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {SCOPE_BUNDLES.map((b) => (
                        <button
                          key={b.label}
                          type="button"
                          onClick={() =>
                            syncFlow({
                              ...flow,
                              draft: {
                                ...flow.draft,
                                scopes: [
                                  ...new Set([...flow.draft.scopes, ...b.items]),
                                ],
                              },
                            })
                          }
                          className="min-h-8 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
                        >
                          + {b.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SCOPE_PRESETS.map((s) => {
                        const active = flow.draft.scopes.includes(s);
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => {
                              const nextScopes = active
                                ? flow.draft.scopes.filter((x) => x !== s)
                                : [...flow.draft.scopes, s];
                              syncFlow({
                                ...flow,
                                draft: { ...flow.draft, scopes: nextScopes },
                              });
                            }}
                            className={cn(
                              "min-h-9 rounded-full border px-3 text-xs font-medium transition-colors sm:min-h-8",
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100",
                            )}
                          >
                            {s}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-end pt-1">
                      <Button
                        type="button"
                        onClick={() => {
                          pushUser(
                            flow.draft.scopes.length > 0
                              ? flow.draft.scopes.join(", ")
                              : "Skip scope",
                          );
                          const nextStep =
                            contractors.length > 0 ? "crew" : "confirm";
                          const nextFlow: ActiveFlow = { ...flow, step: nextStep };
                          setFlow(nextFlow);
                          pushBilly(promptForJobStep(nextStep), undefined, nextFlow);
                        }}
                        className="h-9 rounded-xl text-xs font-semibold"
                      >
                        {flow.draft.scopes.length > 0
                          ? `Continue (${flow.draft.scopes.length})`
                          : "Skip"}
                      </Button>
                    </div>
                  </div>
                )}

                {flow.step === "crew" && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {contractors.map((c) => {
                        const label = c.company?.trim() || c.name;
                        const active = flow.draft.contractorIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              const nextIds = active
                                ? flow.draft.contractorIds.filter((x) => x !== c.id)
                                : [...flow.draft.contractorIds, c.id];
                              syncFlow({
                                ...flow,
                                draft: { ...flow.draft, contractorIds: nextIds },
                              });
                            }}
                            className={cn(
                              "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium",
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100",
                            )}
                          >
                            <HardHat className="size-3.5" />
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-end pt-1">
                      <Button
                        type="button"
                        onClick={() => {
                          pushUser(
                            flow.draft.contractorIds.length > 0
                              ? flow.draft.contractorIds
                                  .map(contractorLabelById)
                                  .join(", ")
                              : "Skip crew",
                          );
                          const nextFlow: ActiveFlow = { ...flow, step: "confirm" };
                          setFlow(nextFlow);
                          pushBilly(promptForJobStep("confirm"), undefined, nextFlow);
                        }}
                        className="h-9 rounded-xl text-xs font-semibold"
                      >
                        {flow.draft.contractorIds.length > 0 ? "Continue" : "Skip"}
                      </Button>
                    </div>
                  </div>
                )}

                {flow.step === "confirm" && (
                  <div className="space-y-3">
                    <dl className="space-y-1.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Client</dt>
                        <dd className="font-semibold text-slate-900">
                          {clientLabelById(flow.draft.clientId)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Title</dt>
                        <dd className="font-semibold text-slate-900">
                          {flow.draft.title}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Quoted price</dt>
                        <dd className="font-semibold text-slate-900">
                          {flow.draft.quotedPrice
                            ? `$${Number(flow.draft.quotedPrice).toLocaleString()}`
                            : "TBD"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Start date</dt>
                        <dd className="font-semibold text-slate-900">
                          {flow.draft.startDate || "TBD"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Scope</dt>
                        <dd className="text-right font-semibold text-slate-900">
                          {flow.draft.scopes.length > 0
                            ? flow.draft.scopes.join(", ")
                            : "None yet"}
                        </dd>
                      </div>
                      {flow.draft.contractorIds.length > 0 && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-slate-500">Crew</dt>
                          <dd className="text-right font-semibold text-slate-900">
                            {flow.draft.contractorIds
                              .map(contractorLabelById)
                              .join(", ")}
                          </dd>
                        </div>
                      )}
                    </dl>
                    <div className="flex gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setFlow(null);
                          pushBilly(
                            "Cancelled — nothing was saved.",
                            undefined,
                            null,
                          );
                        }}
                        className="h-9 flex-1 rounded-xl border-slate-300 bg-white text-xs font-semibold text-slate-900"
                      >
                        <X className="size-3.5" />
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        onClick={() => confirmCreateJob(flow.draft)}
                        className="h-9 flex-1 rounded-xl text-xs font-semibold"
                      >
                        <Check className="size-3.5" />
                        Create job
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Inline controls for /newclient */}
            {flow?.type === "newclient" && flow.step !== "name" && !busy && (
              <div className="ml-9 w-[calc(100%-2.25rem)] max-w-md rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                {(flow.step === "phone" || flow.step === "email") && (
                  <button
                    type="button"
                    onClick={() => handleSend("skip")}
                    className="min-h-9 rounded-full border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Skip
                  </button>
                )}
                {flow.step === "confirm" && (
                  <div className="space-y-3">
                    <dl className="space-y-1.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Name</dt>
                        <dd className="font-semibold text-slate-900">
                          {flow.draft.name}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Phone</dt>
                        <dd className="font-semibold text-slate-900">
                          {flow.draft.phone || "—"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Email</dt>
                        <dd className="font-semibold text-slate-900">
                          {flow.draft.email || "—"}
                        </dd>
                      </div>
                    </dl>
                    <div className="flex gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setFlow(null);
                          pushBilly("Cancelled.", undefined, null);
                        }}
                        className="h-9 flex-1 rounded-xl border-slate-300 bg-white text-xs font-semibold text-slate-900"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        onClick={() => confirmCreateClient(flow.draft)}
                        className="h-9 flex-1 rounded-xl text-xs font-semibold"
                      >
                        <Check className="size-3.5" />
                        Create client
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {busy && (
              <div className="ml-9 flex items-center gap-2 text-xs font-medium text-slate-500">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                Billy is thinking…
              </div>
            )}

            <div ref={endRef} />
          </div>
        </div>

        {/* Floating pill composer */}
        <div className="shrink-0 bg-white px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
          <div className="mx-auto w-full max-w-3xl">
            {slashSuggestions.length > 0 && (
              <div className="mb-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-900/5">
                {slashSuggestions.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.cmd}
                      type="button"
                      onClick={() => handleSend(item.cmd)}
                      className="flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs hover:bg-slate-50 sm:min-h-0"
                    >
                      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Icon className="size-3.5" />
                      </span>
                      <span className="font-mono font-semibold text-slate-900">
                        {item.cmd}
                      </span>
                      <span className="truncate text-slate-500">
                        {item.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {!input.startsWith("/") && (
              <div className="mb-2 flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {COMMANDS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.cmd}
                      type="button"
                      disabled={busy}
                      onClick={() => handleSend(item.cmd)}
                      className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-50"
                    >
                      <Icon className="size-3 text-primary" />
                      {item.cmd}
                    </button>
                  );
                })}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
              className="flex items-center gap-2 rounded-2xl border border-slate-300 bg-white p-1.5 pl-4 shadow-sm transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15"
            >
              <input
                ref={inputRef}
                value={input}
                disabled={busy}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Message Billy or type /…"
                className="h-9 min-w-0 flex-1 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400 disabled:opacity-50 sm:text-sm"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Send message"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:bg-slate-200 disabled:text-slate-400"
              >
                <ArrowUp className="size-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}