// components/jobs/single-job-page.tsx
"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Check,
  ClipboardList,
  Copy,
  ExternalLink,
  HardHat,
  ImageIcon,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ReceiptText,
  User,
} from "lucide-react";

import {
  updateJobStatus,
  type JobStatusValue,
  type SingleJob,
} from "@/lib/actions/job-actions";
import type { JobPhotoItem } from "@/lib/actions/s3-actions";
import type { JobScopeItem } from "@/lib/actions/scope-actions";
import { cn } from "@/lib/utils";
import { JobPhotos } from "@/components/jobs/job-photos";
import { JobScopes } from "@/components/jobs/job-scopes";
import { Button } from "@/components/ui/button";

type TabId = "scope" | "photos" | "quotes";

const STATUS_OPTIONS: {
  value: JobStatusValue;
  label: string;
  badge: string;
}[] = [
  {
    value: "LEAD",
    label: "Lead",
    badge: "border-slate-300 bg-slate-100 text-slate-800",
  },
  {
    value: "QUOTED",
    label: "Quoted",
    badge: "border-blue-300 bg-blue-50 text-blue-800",
  },
  {
    value: "SCHEDULED",
    label: "Scheduled",
    badge: "border-indigo-300 bg-indigo-50 text-indigo-800",
  },
  {
    value: "IN_PROGRESS",
    label: "In Progress",
    badge: "border-amber-300 bg-amber-50 text-amber-900",
  },
  {
    value: "COMPLETED",
    label: "Completed",
    badge: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
  {
    value: "CANCELLED",
    label: "Cancelled",
    badge: "border-rose-300 bg-rose-50 text-rose-800",
  },
];

const QUOTE_STATUS_BADGE: Record<string, string> = {
  DRAFT: "border-slate-300 bg-slate-100 text-slate-800",
  SENT: "border-blue-300 bg-blue-50 text-blue-800",
  ACCEPTED: "border-emerald-300 bg-emerald-50 text-emerald-800",
  DECLINED: "border-rose-300 bg-rose-50 text-rose-800",
  EXPIRED: "border-amber-300 bg-amber-50 text-amber-900",
};

function fmtMoney(value: number | null) {
  if (value === null) return "TBD";
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

function fmtDate(date: Date | string | null, utc = false) {
  if (!date) return null;
  return new Date(date).toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(utc ? { timeZone: "UTC" } : {}),
  });
}

function fmtSchedule(start: Date | string | null, end: Date | string | null) {
  const s = fmtDate(start, true);
  const e = fmtDate(end, true);
  if (!s && !e) return "TBD";
  if (s && !e) return `Starts ${s}`;
  if (!s && e) return `Due ${e}`;
  return s === e ? s : `${s} – ${e}`;
}

function cleanTel(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

function SideCard({
  title,
  icon: Icon,
  meta,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  meta?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Icon className="size-3.5" />
          </span>
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        </div>
        {meta}
      </div>
      <div className="p-3.5 sm:p-4">{children}</div>
    </section>
  );
}

export function SingleJobPage({
  job,
  initialPhotos,
  initialScopes,
}: {
  job: SingleJob;
  initialPhotos: JobPhotoItem[];
  initialScopes: JobScopeItem[];
}) {
  const [status, setStatus] = useState<JobStatusValue>(job.status);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [scopes, setScopes] = useState<JobScopeItem[]>(initialScopes);
  const [activeTab, setActiveTab] = useState<TabId>("scope");
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  const statusMeta =
    STATUS_OPTIONS.find((s) => s.value === status) ?? STATUS_OPTIONS[0];

  const streetLine = job.address?.trim();
  const cityLine = [job.city, job.province, job.postalCode]
    .filter(Boolean)
    .join(", ");
  const fullAddress = [streetLine, cityLine].filter(Boolean).join(", ");
  const hasAddress = Boolean(fullAddress);

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;
  const clientPhone = job.client.phone?.trim() || null;
  const acceptedQuote = job.quotes.find((q) => q.status === "ACCEPTED");
  const doneScopeCount = scopes.filter((s) => s.status === "DONE").length;

  const handleStatusChange = (next: JobStatusValue) => {
    const prev = status;
    setStatus(next);
    setStatusError(null);

    startTransition(async () => {
      const res = await updateJobStatus(job.id, next);
      if (res.status === "error") {
        setStatus(prev);
        setStatusError(res.message);
      }
    });
  };

  const handleCopyAddress = async () => {
    if (!fullAddress) return;
    await navigator.clipboard.writeText(fullAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <main className="min-h-[calc(100dvh-4rem)] bg-slate-100 px-3.5 py-3 pb-10 sm:px-5 sm:py-4">
      <div className="mx-auto max-w-6xl space-y-3.5">
        {/* Compact header card (back link + title + quick actions + status all in one) */}
        <header className="overflow-hidden rounded-xl border border-slate-200 border-t-4 border-t-primary bg-white px-4 py-3 shadow-sm sm:px-5 sm:py-3.5">
          {/* Top micro row: back link + status badge + client */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link
                href="/admin/jobs"
                className="inline-flex items-center gap-1 font-semibold text-slate-600 transition-colors hover:text-primary"
              >
                <ArrowLeft className="size-3.5" />
                Jobs
              </Link>
              <span className="text-slate-300">/</span>
              <span className="font-medium text-slate-700">
                {job.client.company || job.client.name}
              </span>
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                  statusMeta.badge,
                )}
              >
                {statusMeta.label}
              </span>
            </div>

            {isPending && (
              <Loader2 className="size-3.5 animate-spin text-primary" />
            )}
          </div>

          {/* Main title row + inline desktop actions */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                {job.title}
              </h1>
              {hasAddress && (
                <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-600 sm:text-sm">
                  <MapPin className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate">{fullAddress}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
              {clientPhone && (
                <>
                  <Button
                    nativeButton={false}
                    variant="outline"
                    render={<a href={`tel:${cleanTel(clientPhone)}`} />}
                    className="h-10 flex-1 border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:border-slate-400 hover:bg-slate-50 sm:h-9 sm:flex-none"
                  >
                    <Phone className="size-3.5 text-primary" />
                    Call
                  </Button>
                  <Button
                    nativeButton={false}
                    variant="outline"
                    render={<a href={`sms:${cleanTel(clientPhone)}`} />}
                    className="h-10 flex-1 border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:border-slate-400 hover:bg-slate-50 sm:h-9 sm:flex-none"
                  >
                    <MessageSquare className="size-3.5 text-primary" />
                    Text
                  </Button>
                </>
              )}
              {hasAddress && (
                <Button
                  nativeButton={false}
                  render={
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  }
                  className="h-10 flex-1 text-xs font-semibold shadow-xs sm:h-9 sm:flex-none"
                >
                  <MapPin className="size-3.5" />
                  Directions
                </Button>
              )}

              <select
                id="single-job-status"
                aria-label="Job status"
                value={status}
                disabled={isPending}
                onChange={(e) =>
                  handleStatusChange(e.target.value as JobStatusValue)
                }
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 text-base font-semibold text-slate-900 shadow-xs outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 disabled:opacity-60 sm:h-9 sm:w-40 sm:text-xs"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {statusError && (
            <p className="mt-2 text-xs font-medium text-destructive">
              {statusError}
            </p>
          )}
        </header>

        {/* Compact KPI strip */}
        <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          <div className="rounded-xl border border-primary/30 bg-primary/[0.06] px-3.5 py-2.5 shadow-sm">
            <p className="text-[11px] font-semibold text-primary">
              Quoted price
            </p>
            <p className="mt-0.5 text-base font-bold text-slate-900 sm:text-lg">
              {fmtMoney(job.quotedPrice)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
            <p className="text-[11px] font-semibold text-slate-600">
              Final price
            </p>
            <p className="mt-0.5 text-base font-bold text-slate-900 sm:text-lg">
              {job.finalPrice !== null ? fmtMoney(job.finalPrice) : "—"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
            <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-600">
              <Calendar className="size-3 text-primary" />
              Schedule
            </p>
            <p className="mt-0.5 truncate text-sm font-bold text-slate-900 sm:text-base">
              {fmtSchedule(job.startDate, job.endDate)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
            <p className="text-[11px] font-semibold text-slate-600">Scope</p>
            <p className="mt-0.5 text-sm font-bold text-slate-900 sm:text-base">
              {scopes.length === 0
                ? "Not set"
                : `${doneScopeCount}/${scopes.length} done`}
            </p>
          </div>
        </section>

        {/* Main 2-column grid */}
        <div className="grid gap-3.5 sm:gap-4 lg:grid-cols-3">
          {/* Primary column with Tabs */}
          <div className="space-y-3 lg:col-span-2">
            {/* Tab bar */}
            <div
              role="tablist"
              aria-label="Job sections"
              className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
            >
              {(
                [
                  {
                    id: "scope",
                    label: "Scope & notes",
                    shortLabel: "Scope",
                    icon: ClipboardList,
                    count: scopes.length,
                  },
                  {
                    id: "photos",
                    label: "Photos",
                    shortLabel: "Photos",
                    icon: ImageIcon,
                    count: initialPhotos.length,
                  },
                  {
                    id: "quotes",
                    label: "Quotes",
                    shortLabel: "Quotes",
                    icon: ReceiptText,
                    count: job.quotes.length,
                  },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors sm:min-h-9 sm:text-sm",
                      active
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="sm:hidden">{tab.shortLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                    {tab.count > 0 && (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold",
                          active
                            ? "bg-white/20 text-white"
                            : "bg-slate-200/80 text-slate-700",
                        )}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Tab: Scope & notes */}
            <div className={cn(activeTab !== "scope" && "hidden")}>
              <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <JobScopes
                  jobId={job.id}
                  scopes={scopes}
                  onScopesChange={setScopes}
                />

                <div className="space-y-2 border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Job notes
                  </h3>
                  {job.description?.trim() ? (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                      {job.description}
                    </p>
                  ) : (
                    <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                      No extra notes yet — ceiling height, board type (green /
                      Type X), finish level (Level 4 or 5), and parking/access
                      info go here.
                    </p>
                  )}
                </div>
              </section>
            </div>

            {/* Tab: Photos (kept mounted so active uploads never abort) */}
            <div className={cn(activeTab !== "photos" && "hidden")}>
              <JobPhotos
                jobId={job.id}
                jobStatus={status}
                initialPhotos={initialPhotos}
              />
            </div>

            {/* Tab: Quotes */}
            <div className={cn(activeTab !== "quotes" && "hidden")}>
              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-2.5 sm:px-5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <ReceiptText className="size-3.5" />
                    </span>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Quotes
                    </h2>
                  </div>
                  {acceptedQuote && (
                    <span className="text-xs font-semibold text-emerald-700">
                      {fmtMoney(acceptedQuote.total)} accepted
                    </span>
                  )}
                </div>
                <div className="p-4 sm:p-5">
                  {job.quotes.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3.5 py-3 text-sm text-slate-600">
                      No quotes linked to this job yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-200">
                      {job.quotes.map((q) => (
                        <li
                          key={q.id}
                          className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-xs font-semibold text-primary">
                                Q-{q.number}
                              </span>
                              <span className="text-xs font-medium text-slate-600">
                                v{q.version}
                              </span>
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                                  QUOTE_STATUS_BADGE[q.status] ??
                                    "border-slate-300 bg-slate-100 text-slate-800",
                                )}
                              >
                                {q.status}
                              </span>
                            </div>
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {q.title}
                            </p>
                            {q.validUntil && (
                              <p className="text-xs text-slate-600">
                                Valid until {fmtDate(q.validUntil, true)}
                              </p>
                            )}
                          </div>
                          <div className="shrink-0 sm:text-right">
                            <p className="text-sm font-bold text-slate-900">
                              {fmtMoney(q.total)}
                            </p>
                            {q.taxAmount !== null && (
                              <p className="text-xs text-slate-600">
                                incl. {fmtMoney(q.taxAmount)} HST
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>
          </div>

          {/* Sidebar column */}
          <div className="space-y-3.5">
            <SideCard title="Client" icon={User}>
              <div className="space-y-2.5">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {job.client.name}
                  </p>
                  {job.client.company && (
                    <p className="text-xs font-medium text-slate-600">
                      {job.client.company}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 text-sm">
                  {job.client.phone && (
                    <a
                      href={`tel:${cleanTel(job.client.phone)}`}
                      className="flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                    >
                      <Phone className="size-3.5 shrink-0 text-primary" />
                      {job.client.phone}
                    </a>
                  )}
                  {job.client.email && (
                    <a
                      href={`mailto:${job.client.email}`}
                      className="flex min-h-9 items-center gap-2 break-all rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                    >
                      <Mail className="size-3.5 shrink-0 text-primary" />
                      {job.client.email}
                    </a>
                  )}
                </div>

                {job.client.notes && (
                  <p className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700">
                    {job.client.notes}
                  </p>
                )}
              </div>
            </SideCard>

            <SideCard title="Job site" icon={MapPin}>
              {hasAddress ? (
                <div className="space-y-2.5">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700">
                    {streetLine && (
                      <p className="text-sm font-semibold text-slate-900">
                        {streetLine}
                      </p>
                    )}
                    {cityLine && <p className="mt-0.5">{cityLine}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCopyAddress}
                      className="h-9 border-slate-300 bg-white text-xs font-medium text-slate-900 hover:border-slate-400 hover:bg-slate-50"
                    >
                      {copied ? (
                        <>
                          <Check className="size-3.5 text-primary" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5 text-primary" />
                          Copy
                        </>
                      )}
                    </Button>
                    <Button
                      nativeButton={false}
                      variant="outline"
                      render={
                        <a
                          href={mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        />
                      }
                      className="h-9 border-slate-300 bg-white text-xs font-medium text-slate-900 hover:border-slate-400 hover:bg-slate-50"
                    >
                      <ExternalLink className="size-3.5 text-primary" />
                      Map
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  No job site address set yet.
                </p>
              )}
            </SideCard>

            <SideCard
              title="Assigned crew"
              icon={HardHat}
              meta={
                <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  {job.assignments.length}
                </span>
              }
            >
              {job.assignments.length === 0 ? (
                <p className="text-xs text-slate-600">No crew assigned yet.</p>
              ) : (
                <ul className="space-y-2">
                  {job.assignments.map(({ id, contractor }) => {
                    const label =
                      contractor.company?.trim() || contractor.name;
                    return (
                      <li
                        key={id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                      >
                        <span className="truncate text-xs font-semibold text-slate-900 sm:text-sm">
                          {label}
                        </span>
                        {contractor.phone && (
                          <a
                            href={`tel:${cleanTel(contractor.phone)}`}
                            aria-label={`Call ${label}`}
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-white text-primary shadow-xs transition-colors hover:bg-primary hover:text-primary-foreground"
                          >
                            <Phone className="size-3.5" />
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </SideCard>

            <p className="px-1 text-[11px] font-medium text-slate-500">
              Created {fmtDate(job.createdAt)} · Updated{" "}
              {fmtDate(job.updatedAt)}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}