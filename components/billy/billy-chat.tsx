// components/billy/billy-chat.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Check,
  ExternalLink,
  HardHat,
  Loader2,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  UserPlus,
  Wrench,
  X,
} from "lucide-react";

import {
  billyCreateClient,
  billyCreateJob,
  billyFindJobs,
  type BillyBootstrap,
} from "@/lib/actions/billy-actions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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

type ChatMessage = {
  id: string;
  role: "billy" | "user";
  text: string;
  time: string;
  card?:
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
};

function nowTime() {
  return new Date().toLocaleTimeString("en-CA", {
    hour: "numeric",
    minute: "2-digit",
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
  card?: ChatMessage["card"],
): ChatMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    role,
    text,
    time: nowTime(),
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

export function BillyChat({ initialData }: { initialData: BillyBootstrap }) {
  const [clients, setClients] = useState(initialData.clients);
  const contractors = initialData.contractors;

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    makeMsg(
      "billy",
      "Hey! I'm Billy. Type a message in plain English or tap a shortcut below — /newjob gets a job live in seconds.",
    ),
  ]);
  const [input, setInput] = useState("");
  const [flow, setFlow] = useState<ActiveFlow>(null);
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

  const pushBilly = (text: string, card?: ChatMessage["card"]) =>
    setMessages((prev) => [...prev, makeMsg("billy", text, card)]);

  const pushUser = (text: string) =>
    setMessages((prev) => [...prev, makeMsg("user", text)]);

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
      clientId: prefill?.clientId,
      title: prefill?.title,
      quotedPrice: prefill?.quotedPrice,
      startDate: prefill?.startDate,
      scopes: prefill?.scopes ?? [],
      contractorIds: prefill?.contractorIds ?? [],
    };
    const step = nextJobStep(draft, contractors.length > 0);
    setFlow({ type: "newjob", step, draft });
    pushBilly(promptForJobStep(step));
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
    setFlow({ type: "newclient", step, draft });
    pushBilly(
      step === "name"
        ? "What's the client's name?"
        : step === "phone"
          ? "Phone number? (or tap Skip)"
          : step === "email"
            ? "Email address? (or tap Skip)"
            : "Looks good — hit Create client to save.",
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
      );
      return;
    }

    pushBilly(
      query ? `Found ${items.length} matching job(s):` : "Your latest jobs:",
      { kind: "job_list", items },
    );
  };

  const runCommand = async (raw: string) => {
    const parts = raw.trim().split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(" ");

    setFlow(null);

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
      await runFindJobs(arg);
      return;
    }

    if (cmd === "/help") {
      pushBilly(
        "Shortcuts:\n• /newjob — guided job + scope creator\n• /newclient — add a client\n• /jobs [search] — find recent jobs\n\nOr just type normally, like: \"basement drywall for Bob tomorrow, 4500, hang tape mud sand\".",
      );
      return;
    }

    pushBilly(`Unknown command "${cmd}". Try /newjob, /newclient, /jobs, or /help.`);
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
    pushBilly("Done! Job is live.", {
      kind: "job_created",
      ...res.job,
    });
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
      [...prev, { id: res.client.id, name: res.client.name, company: res.client.company }].sort(
        (a, b) => a.name.localeCompare(b.name),
      ),
    );
    setFlow(null);
    pushBilly("Client added!", {
      kind: "client_created",
      name: res.client.name,
      url: res.client.url,
    });
  };

  const handleSend = async (rawOverride?: string) => {
    const text = (rawOverride ?? input).trim();
    if (!text || busy) return;

    setInput("");
    pushUser(text);

    // 1. Slash command always wins
    if (text.startsWith("/")) {
      await runCommand(text);
      return;
    }

    // 2. If inside a guided flow, consume text as the current step
    if (flow?.type === "newjob") {
      const { step, draft } = flow;

      if (step === "title") {
        const next = { ...draft, title: text };
        setFlow({ type: "newjob", step: "price", draft: next });
        pushBilly(promptForJobStep("price"));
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
        const next = { ...draft, quotedPrice: cleaned };
        setFlow({ type: "newjob", step: "date", draft: next });
        pushBilly(promptForJobStep("date"));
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
        const next = { ...draft, startDate: resolved };
        setFlow({ type: "newjob", step: "scope", draft: next });
        pushBilly(promptForJobStep("scope"));
        return;
      }

      if (step === "scope") {
        const items = text
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const nextScopes = [...new Set([...draft.scopes, ...items])];
        setFlow({
          type: "newjob",
          step: "scope",
          draft: { ...draft, scopes: nextScopes },
        });
        pushBilly(`Added ${items.join(", ")}. Add more or tap Continue.`);
        return;
      }
    }

    if (flow?.type === "newclient") {
      const { step, draft } = flow;
      if (step === "name") {
        setFlow({ type: "newclient", step: "phone", draft: { ...draft, name: text } });
        pushBilly("Phone number? (or tap Skip)");
        return;
      }
      if (step === "phone") {
        const phone = text.toLowerCase() === "skip" ? "" : text;
        setFlow({ type: "newclient", step: "email", draft: { ...draft, phone } });
        pushBilly("Email address? (or tap Skip)");
        return;
      }
      if (step === "email") {
        const email = text.toLowerCase() === "skip" ? "" : text;
        setFlow({ type: "newclient", step: "confirm", draft: { ...draft, email } });
        pushBilly("Looks good — hit Create client to save.");
        return;
      }
    }

    // 3. Free-text → Deploy AI route
    setBusy(true);
    try {
      const res = await fetch("/api/billy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json();
      setBusy(false);

      if (data.intent === "find_jobs") {
        await runFindJobs(data.searchQuery ?? "");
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

  const resetChat = () => {
    setFlow(null);
    setInput("");
    setMessages([
      makeMsg(
        "billy",
        "Fresh chat! Tap /newjob, /newclient, or /jobs — or just tell me what you need.",
      ),
    ]);
  };

  return (
    <main className="flex h-[calc(100dvh-4rem)] flex-col bg-slate-100 p-2.5 sm:p-4">
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 border-t-4 border-t-primary bg-white shadow-sm">
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs">
              <Bot className="size-5" />
            </span>
            <div>
              <h1 className="text-sm font-bold text-slate-900 sm:text-base">
                Billy AI
              </h1>
              <p className="text-[11px] font-medium text-emerald-700">
                Online · slash commands + AI ready
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={resetChat}
            className="h-8 gap-1.5 border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="size-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </Button>
        </header>

        {/* Message stream */}
        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-slate-100/70 px-3 py-4 sm:px-5">
          {messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "flex flex-col gap-1",
                m.role === "user" ? "items-end" : "items-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap shadow-xs sm:max-w-[78%]",
                  m.role === "user"
                    ? "rounded-br-sm bg-primary text-primary-foreground"
                    : "rounded-bl-sm border border-slate-200 bg-white text-slate-900",
                )}
              >
                {m.text}
              </div>

              {/* Result cards */}
              {m.card?.kind === "job_created" && (
                <div className="w-full max-w-[88%] rounded-xl border border-primary/30 bg-white p-3.5 shadow-sm sm:max-w-[78%]">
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
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href={m.card.url}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90"
                    >
                      Open job
                      <ExternalLink className="size-3.5" />
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => startNewJob()}
                      className="h-9 border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      + Another job
                    </Button>
                  </div>
                </div>
              )}

              {m.card?.kind === "client_created" && (
                <div className="w-full max-w-[88%] rounded-xl border border-primary/30 bg-white p-3.5 shadow-sm sm:max-w-[78%]">
                  <p className="text-[11px] font-semibold tracking-wide text-primary uppercase">
                    Client added
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {m.card.name}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href={m.card.url}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90"
                    >
                      Open client
                      <ExternalLink className="size-3.5" />
                    </Link>
                  </div>
                </div>
              )}

              {m.card?.kind === "job_list" && (
                <div className="w-full max-w-[88%] divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm sm:max-w-[78%]">
                  {m.card.items.map((j) => (
                    <Link
                      key={j.id}
                      href={j.url}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {j.title}
                        </p>
                        <p className="truncate text-[11px] text-slate-600">
                          {j.clientLabel} · {j.status.replace("_", " ")}
                        </p>
                      </div>
                      <ExternalLink className="size-3.5 shrink-0 text-primary" />
                    </Link>
                  ))}
                </div>
              )}

              <span className="px-1 text-[10px] font-medium text-slate-500">
                {m.time}
              </span>
            </div>
          ))}

          {/* Interactive inline controls for active flow */}
          {flow?.type === "newjob" && !busy && (
            <div className="max-w-[94%] rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:max-w-[85%]">
              {flow.step === "client" && (
                <div className="flex flex-wrap gap-1.5">
                  {clients.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        const label = c.company?.trim() || c.name;
                        pushUser(label);
                        const next = { ...flow.draft, clientId: c.id };
                        const nextStep = nextJobStep(next, contractors.length > 0);
                        setFlow({ type: "newjob", step: nextStep, draft: next });
                        pushBilly(promptForJobStep(nextStep));
                      }}
                      className="min-h-9 rounded-full border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:border-primary hover:bg-primary/5 hover:text-primary"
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
                      className="min-h-9 rounded-full border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:border-primary hover:bg-primary/5 hover:text-primary"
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
                      className="min-h-9 rounded-full border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:border-primary hover:bg-primary/5 hover:text-primary"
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
                        const next = {
                          ...flow.draft,
                          startDate: d.value === "TBD" ? "" : d.value,
                        };
                        setFlow({ type: "newjob", step: "scope", draft: next });
                        pushBilly(promptForJobStep("scope"));
                      }}
                      className="min-h-9 rounded-full border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:border-primary hover:bg-primary/5 hover:text-primary"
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
                          setFlow({
                            ...flow,
                            draft: {
                              ...flow.draft,
                              scopes: [...new Set([...flow.draft.scopes, ...b.items])],
                            },
                          })
                        }
                        className="rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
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
                            setFlow({
                              ...flow,
                              draft: { ...flow.draft, scopes: nextScopes },
                            });
                          }}
                          className={cn(
                            "min-h-8 rounded-full border px-3 text-xs font-semibold transition-colors",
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
                  <div className="flex justify-end gap-2 border-t border-slate-200 pt-2.5">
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
                        setFlow({ ...flow, step: nextStep });
                        pushBilly(promptForJobStep(nextStep));
                      }}
                      className="h-9 text-xs font-semibold"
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
                            setFlow({
                              ...flow,
                              draft: { ...flow.draft, contractorIds: nextIds },
                            });
                          }}
                          className={cn(
                            "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold",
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
                  <div className="flex justify-end gap-2 border-t border-slate-200 pt-2.5">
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
                        setFlow({ ...flow, step: "confirm" });
                        pushBilly(promptForJobStep("confirm"));
                      }}
                      className="h-9 text-xs font-semibold"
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
                  <div className="flex gap-2 border-t border-slate-200 pt-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setFlow(null);
                        pushBilly("Cancelled — nothing was saved.");
                      }}
                      className="h-10 flex-1 border-slate-300 bg-white text-xs font-semibold text-slate-900 sm:h-9"
                    >
                      <X className="size-3.5" />
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onClick={() => confirmCreateJob(flow.draft)}
                      className="h-10 flex-1 text-xs font-semibold sm:h-9"
                    >
                      <Check className="size-3.5" />
                      Create job
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {flow?.type === "newclient" && !busy && (
            <div className="max-w-[94%] rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:max-w-[85%]">
              {(flow.step === "phone" || flow.step === "email") && (
                <button
                  type="button"
                  onClick={() => handleSend("skip")}
                  className="min-h-9 rounded-full border border-slate-300 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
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
                  <div className="flex gap-2 border-t border-slate-200 pt-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setFlow(null);
                        pushBilly("Cancelled.");
                      }}
                      className="h-10 flex-1 border-slate-300 bg-white text-xs font-semibold text-slate-900 sm:h-9"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onClick={() => confirmCreateClient(flow.draft)}
                      className="h-10 flex-1 text-xs font-semibold sm:h-9"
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
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Loader2 className="size-3.5 animate-spin text-primary" />
              Billy is thinking…
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Composer */}
        <div className="shrink-0 border-t border-slate-200 bg-white p-2.5 sm:p-3">
          {/* Slash autocomplete menu */}
          {slashSuggestions.length > 0 && (
            <div className="mb-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {slashSuggestions.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.cmd}
                    type="button"
                    onClick={() => handleSend(item.cmd)}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs hover:bg-slate-50"
                  >
                    <span className="inline-flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Icon className="size-3.5" />
                    </span>
                    <span className="font-mono font-semibold text-slate-900">
                      {item.cmd}
                    </span>
                    <span className="truncate text-slate-500">{item.desc}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Always-handy Telegram shortcut pills */}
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
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-primary hover:bg-primary/5 hover:text-primary disabled:opacity-50"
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
              handleSend();
            }}
            className="flex gap-2"
          >
            <Input
              ref={inputRef}
              value={input}
              disabled={busy}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Type / for shortcuts or "basement drywall for Bob, 4500…"'
              className="h-11 flex-1 border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 focus-visible:border-primary focus-visible:ring-primary/25 sm:h-10 sm:text-sm"
            />
            <Button
              type="submit"
              disabled={busy || !input.trim()}
              className="h-11 shrink-0 px-3.5 sm:h-10"
            >
              <Send className="size-4" />
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}