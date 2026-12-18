// components/clients/single-client-page.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Building2,
  Calendar,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  ImageIcon,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ReceiptText,
  StickyNote,
  User,
} from "lucide-react";

import type { SingleClient } from "@/lib/actions/client-actions";
import { cn } from "@/lib/utils";
import {
  DetailCard,
  DetailHeader,
  DetailKpi,
  DetailPage,
} from "@/components/admin/detail-ui";
import { Button } from "@/components/ui/button";

type TabId = "jobs" | "quotes";

const JOB_STATUS_META: Record<string, { label: string; badge: string }> = {
  LEAD: {
    label: "Lead",
    badge: "border-slate-300 bg-slate-100 text-slate-800",
  },
  QUOTED: {
    label: "Quoted",
    badge: "border-blue-300 bg-blue-50 text-blue-800",
  },
  SCHEDULED: {
    label: "Scheduled",
    badge: "border-indigo-300 bg-indigo-50 text-indigo-800",
  },
  IN_PROGRESS: {
    label: "In Progress",
    badge: "border-amber-300 bg-amber-50 text-amber-900",
  },
  COMPLETED: {
    label: "Completed",
    badge: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
  CANCELLED: {
    label: "Cancelled",
    badge: "border-rose-300 bg-rose-50 text-rose-800",
  },
};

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

export function SingleClientPage({ client }: { client: SingleClient }) {
  const [activeTab, setActiveTab] = useState<TabId>("jobs");
  const [copied, setCopied] = useState(false);

  const streetLine = client.address?.trim();
  const cityLine = [client.city, client.province, client.postalCode]
    .filter(Boolean)
    .join(", ");
  const fullAddress = [streetLine, cityLine].filter(Boolean).join(", ");
  const hasAddress = Boolean(fullAddress);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;

  const phone = client.phone?.trim() || null;
  const email = client.email?.trim() || null;

  const stats = useMemo(() => {
    const activeJobs = client.jobs.filter((j) =>
      ["LEAD", "QUOTED", "SCHEDULED", "IN_PROGRESS"].includes(j.status),
    ).length;
    const completedJobs = client.jobs.filter(
      (j) => j.status === "COMPLETED",
    ).length;

    const allQuotes = client.jobs.flatMap((j) =>
      j.quotes.map((q) => ({ ...q, jobId: j.id, jobTitle: j.title })),
    );

    const openQuotes = allQuotes.filter(
      (q) => q.status === "DRAFT" || q.status === "SENT",
    );

    const totalValue = client.jobs.reduce((sum, j) => {
      if (j.status === "CANCELLED") return sum;
      const accepted = j.quotes.find((q) => q.status === "ACCEPTED");
      return sum + (j.finalPrice ?? accepted?.total ?? j.quotedPrice ?? 0);
    }, 0);

    return {
      activeJobs,
      completedJobs,
      allQuotes,
      openQuotesCount: openQuotes.length,
      openQuotesTotal: openQuotes.reduce((s, q) => s + q.total, 0),
      totalValue,
    };
  }, [client.jobs]);

  const handleCopyAddress = async () => {
    if (!fullAddress) return;
    await navigator.clipboard.writeText(fullAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <DetailPage>
      {/* Shared compact header */}
      <DetailHeader
        backHref="/admin/clients"
        backLabel="Clients"
        context={client.company || undefined}
        badge={
          <span className="inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
            {client.jobs.length} {client.jobs.length === 1 ? "job" : "jobs"}
          </span>
        }
        title={client.name}
        subtitle={
          hasAddress ? (
            <>
              <MapPin className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">{fullAddress}</span>
            </>
          ) : client.company ? (
            <>
              <Building2 className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">{client.company}</span>
            </>
          ) : undefined
        }
        actions={
          (phone || email || hasAddress) && (
            <>
              {phone && (
                <>
                  <Button
                    nativeButton={false}
                    variant="outline"
                    render={<a href={`tel:${cleanTel(phone)}`} />}
                    className="h-10 border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:border-slate-400 hover:bg-slate-50 sm:h-9"
                  >
                    <Phone className="size-3.5 text-primary" />
                    Call
                  </Button>
                  <Button
                    nativeButton={false}
                    variant="outline"
                    render={<a href={`sms:${cleanTel(phone)}`} />}
                    className="h-10 border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:border-slate-400 hover:bg-slate-50 sm:h-9"
                  >
                    <MessageSquare className="size-3.5 text-primary" />
                    Text
                  </Button>
                </>
              )}
              {email && (
                <Button
                  nativeButton={false}
                  variant="outline"
                  render={<a href={`mailto:${email}`} />}
                  className="h-10 border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:border-slate-400 hover:bg-slate-50 sm:h-9"
                >
                  <Mail className="size-3.5 text-primary" />
                  Email
                </Button>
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
                  className="h-10 text-xs font-semibold shadow-xs sm:h-9"
                >
                  <MapPin className="size-3.5" />
                  Directions
                </Button>
              )}
            </>
          )
        }
      />

      {/* Compact KPI strip */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <DetailKpi
          label="Total value"
          value={stats.totalValue > 0 ? fmtMoney(stats.totalValue) : "TBD"}
          highlight
        />
        <DetailKpi
          label="Jobs"
          value={client.jobs.length}
          sub={`${stats.activeJobs} active`}
        />
        <DetailKpi
          label="Open quotes"
          value={stats.openQuotesCount}
          sub={
            stats.openQuotesTotal > 0
              ? fmtMoney(stats.openQuotesTotal)
              : undefined
          }
        />
        <DetailKpi label="Completed" value={stats.completedJobs} />
      </section>

      {/* Main 2-column grid */}
      <div className="grid gap-3.5 sm:gap-4 lg:grid-cols-3">
        {/* Primary column with Tabs */}
        <div className="space-y-3 lg:col-span-2">
          <div
            role="tablist"
            aria-label="Client sections"
            className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
          >
            {(
              [
                {
                  id: "jobs",
                  label: "Jobs",
                  icon: Briefcase,
                  count: client.jobs.length,
                },
                {
                  id: "quotes",
                  label: "Quotes",
                  icon: ReceiptText,
                  count: stats.allQuotes.length,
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
                    "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors sm:min-h-9 sm:text-sm",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {tab.label}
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

          {/* Tab: Jobs */}
          {activeTab === "jobs" && (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {client.jobs.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    No jobs for this client yet
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Create a job from the Jobs page and attach it to{" "}
                    {client.name}.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {client.jobs.map((job) => {
                    const meta =
                      JOB_STATUS_META[job.status] ?? JOB_STATUS_META.LEAD;
                    const scopeTotal = job.scopes.length;
                    const scopeDone = job.scopes.filter(
                      (s) => s.status === "DONE",
                    ).length;
                    const scopePct =
                      scopeTotal > 0
                        ? Math.round((scopeDone / scopeTotal) * 100)
                        : 0;
                    const crewNames = job.assignments
                      .map((a) => a.contractor.company?.trim() || a.contractor.name)
                      .join(", ");
                    const price = job.finalPrice ?? job.quotedPrice;

                    return (
                      <li key={job.id}>
                        <Link
                          href={`/admin/jobs/${job.id}`}
                          className="group flex items-start justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:px-5"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                                  meta.badge,
                                )}
                              >
                                {meta.label}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                                <Calendar className="size-3 text-slate-400" />
                                {fmtSchedule(job.startDate, job.endDate)}
                              </span>
                              {job._count.photos > 0 && (
                                <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                                  <ImageIcon className="size-3 text-slate-400" />
                                  {job._count.photos}
                                </span>
                              )}
                            </div>

                            <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-primary">
                              {job.title}
                            </p>

                            {(job.address || job.city || crewNames) && (
                              <p className="truncate text-xs text-slate-600">
                                {[job.address, job.city]
                                  .filter(Boolean)
                                  .join(", ")}
                                {crewNames &&
                                  `${job.address || job.city ? " · " : ""}${crewNames}`}
                              </p>
                            )}

                            {scopeTotal > 0 && (
                              <div className="flex items-center gap-2 pt-0.5">
                                <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className="h-full rounded-full bg-primary"
                                    style={{ width: `${scopePct}%` }}
                                  />
                                </div>
                                <span className="text-[11px] font-medium text-slate-600">
                                  {scopeDone}/{scopeTotal} done
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2 self-center">
                            <span className="text-sm font-bold text-slate-900">
                              {fmtMoney(price)}
                            </span>
                            <ChevronRight className="size-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {/* Tab: Quotes */}
          {activeTab === "quotes" && (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {stats.allQuotes.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    No quotes yet
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Quotes attached to this client&apos;s jobs will appear here.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-200">
                  {stats.allQuotes.map((q) => (
                    <li key={q.id}>
                      <Link
                        href={`/admin/jobs/${q.jobId}`}
                        className="group flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-5"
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
                          <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-primary">
                            {q.title}
                          </p>
                          <p className="truncate text-xs text-slate-600">
                            {q.jobTitle}
                            {q.validUntil &&
                              ` · Valid until ${fmtDate(q.validUntil, true)}`}
                          </p>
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
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        {/* Sidebar column */}
        <div className="space-y-3.5">
          <DetailCard title="Contact" icon={User}>
            <div className="space-y-2.5">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {client.name}
                </p>
                {client.company && (
                  <p className="text-xs font-medium text-slate-600">
                    {client.company}
                  </p>
                )}
              </div>

              {phone || email ? (
                <div className="space-y-1.5">
                  {phone && (
                    <a
                      href={`tel:${cleanTel(phone)}`}
                      className="flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                    >
                      <Phone className="size-3.5 shrink-0 text-primary" />
                      {phone}
                    </a>
                  )}
                  {email && (
                    <a
                      href={`mailto:${email}`}
                      className="flex min-h-9 items-center gap-2 break-all rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                    >
                      <Mail className="size-3.5 shrink-0 text-primary" />
                      {email}
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  No phone or email saved yet.
                </p>
              )}
            </div>
          </DetailCard>

          <DetailCard title="Address" icon={MapPin}>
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
              <p className="text-xs text-slate-600">No address saved yet.</p>
            )}
          </DetailCard>

          <DetailCard title="Notes" icon={StickyNote}>
            {client.notes?.trim() ? (
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                {client.notes}
              </p>
            ) : (
              <p className="text-xs text-slate-600">
                No notes yet — gate codes, billing preferences, or best time to
                call go here.
              </p>
            )}
          </DetailCard>

          <p className="px-1 text-[11px] font-medium text-slate-500">
            Added {fmtDate(client.createdAt)} · Updated{" "}
            {fmtDate(client.updatedAt)}
          </p>
        </div>
      </div>
    </DetailPage>
  );
}