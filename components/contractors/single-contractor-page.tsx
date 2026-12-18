// components/contractors/single-contractor-page.tsx
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  HardHat,
  ImageIcon,
  Mail,
  MessageSquare,
  Phone,
  ShieldCheck,
  StickyNote,
  User,
  Wrench,
} from "lucide-react";

import type { SingleContractor } from "@/lib/actions/contractor-actions";
import { cn } from "@/lib/utils";
import {
  DetailCard,
  DetailHeader,
  DetailKpi,
  DetailPage,
} from "@/components/admin/detail-ui";
import { Button } from "@/components/ui/button";

type JobTab = "active" | "completed" | "all";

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

const ACTIVE_STATUSES = new Set(["LEAD", "QUOTED", "SCHEDULED", "IN_PROGRESS"]);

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

export function SingleContractorPage({
  contractor,
}: {
  contractor: SingleContractor;
}) {
  const displayName = contractor.company?.trim() || contractor.name;
  const showContactPerson =
    Boolean(contractor.company?.trim()) &&
    contractor.company!.trim().toLowerCase() !==
      contractor.name.trim().toLowerCase();

  const phone = contractor.phone?.trim() || null;
  const email = contractor.email?.trim() || null;

  const stats = useMemo(() => {
    const jobs = contractor.assignments.map((a) => a.job);
    const activeJobs = jobs.filter((j) => ACTIVE_STATUSES.has(j.status));
    const completedJobs = jobs.filter((j) => j.status === "COMPLETED");

    let activeScopeTotal = 0;
    let activeScopeDone = 0;
    for (const j of activeJobs) {
      activeScopeTotal += j.scopes.length;
      activeScopeDone += j.scopes.filter((s) => s.status === "DONE").length;
    }

    return {
      jobs,
      activeJobs,
      completedJobs,
      activeScopeTotal,
      activeScopeDone,
      openScopes: activeScopeTotal - activeScopeDone,
    };
  }, [contractor.assignments]);

  const [tab, setTab] = useState<JobTab>(() =>
    stats.activeJobs.length > 0 ? "active" : "all",
  );

  const visibleJobs = useMemo(() => {
    if (tab === "active") return stats.activeJobs;
    if (tab === "completed") return stats.completedJobs;
    return stats.jobs;
  }, [tab, stats]);

  return (
    <DetailPage>
      {/* Shared compact header */}
      <DetailHeader
        backHref="/admin/contractors"
        backLabel="Contractors"
        context={contractor.trade || undefined}
        badge={
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold",
              contractor.userId
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-primary/25 bg-primary/10 text-primary",
            )}
          >
            {contractor.userId ? "Portal linked" : `${stats.jobs.length} ${stats.jobs.length === 1 ? "job" : "jobs"}`}
          </span>
        }
        title={displayName}
        subtitle={
          showContactPerson ? (
            <>
              <User className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">{contractor.name}</span>
              {contractor.trade && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="truncate">{contractor.trade}</span>
                </>
              )}
            </>
          ) : contractor.trade ? (
            <>
              <Wrench className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">{contractor.trade}</span>
            </>
          ) : undefined
        }
        actions={
          (phone || email) && (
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
                  render={<a href={`mailto:${email}`} />}
                  className={cn(
                    "h-10 text-xs font-semibold shadow-xs sm:h-9",
                    phone && "col-span-2 sm:col-span-1",
                  )}
                >
                  <Mail className="size-3.5" />
                  Email
                </Button>
              )}
            </>
          )
        }
      />

      {/* Compact KPI strip */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <DetailKpi
          label="Hourly rate"
          value={
            contractor.hourlyRate !== null
              ? `${fmtMoney(contractor.hourlyRate)}/hr`
              : "TBD"
          }
          highlight
        />
        <DetailKpi
          label="Assigned jobs"
          value={stats.jobs.length}
          sub={`${stats.activeJobs.length} active`}
        />
        <DetailKpi
          label="Open steps"
          value={stats.activeScopeTotal > 0 ? stats.openScopes : "—"}
          sub={
            stats.activeScopeTotal > 0
              ? `${stats.activeScopeDone}/${stats.activeScopeTotal} done`
              : undefined
          }
        />
        <DetailKpi label="Completed" value={stats.completedJobs.length} />
      </section>

      {/* Main 2-column grid */}
      <div className="grid gap-3.5 sm:gap-4 lg:grid-cols-3">
        {/* Assigned jobs list */}
        <div className="space-y-3 lg:col-span-2">
          <div
            role="tablist"
            aria-label="Assigned job filters"
            className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
          >
            {(
              [
                {
                  id: "active",
                  label: "Active",
                  icon: Briefcase,
                  count: stats.activeJobs.length,
                },
                {
                  id: "completed",
                  label: "Completed",
                  icon: CheckCircle2,
                  count: stats.completedJobs.length,
                },
                {
                  id: "all",
                  label: "All",
                  icon: HardHat,
                  count: stats.jobs.length,
                },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors sm:min-h-9 sm:text-sm",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {item.label}
                  {item.count > 0 && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold",
                        active
                          ? "bg-white/20 text-white"
                          : "bg-slate-200/80 text-slate-700",
                      )}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {visibleJobs.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  {stats.jobs.length === 0
                    ? "No jobs assigned yet"
                    : `No ${tab} jobs`}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {stats.jobs.length === 0
                    ? `Assign ${displayName} to a job and it will show up here.`
                    : "Switch tabs to see other assigned jobs."}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {visibleJobs.map((job) => {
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
                  const clientLabel =
                    job.client.company?.trim() || job.client.name;
                  const location = [job.address, job.city]
                    .filter(Boolean)
                    .join(", ");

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

                          <p className="truncate text-xs text-slate-600">
                            {clientLabel}
                            {location && ` · ${location}`}
                          </p>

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
                            {fmtMoney(job.finalPrice ?? job.quotedPrice)}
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
        </div>

        {/* Sidebar column */}
        <div className="space-y-3.5">
          <DetailCard title="Contact" icon={User}>
            <div className="space-y-2.5">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {displayName}
                </p>
                {showContactPerson && (
                  <p className="flex items-center gap-1 text-xs font-medium text-slate-600">
                    <Building2 className="size-3 text-slate-400" />
                    {contractor.name}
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

          <DetailCard title="Details" icon={ShieldCheck}>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-500">Trade</dt>
                <dd className="truncate text-right font-semibold text-slate-900">
                  {contractor.trade || "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                <dt className="text-slate-500">Hourly rate</dt>
                <dd className="font-semibold text-slate-900">
                  {contractor.hourlyRate !== null
                    ? `${fmtMoney(contractor.hourlyRate)}/hr`
                    : "TBD"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                <dt className="text-slate-500">Portal login</dt>
                <dd
                  className={cn(
                    "font-semibold",
                    contractor.userId ? "text-emerald-700" : "text-slate-500",
                  )}
                >
                  {contractor.userId ? "Linked" : "Not linked"}
                </dd>
              </div>
            </dl>
          </DetailCard>

          <DetailCard title="Notes" icon={StickyNote}>
            {contractor.notes?.trim() ? (
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                {contractor.notes}
              </p>
            ) : (
              <p className="text-xs text-slate-600">
                No notes yet — WSIB, tools, availability, and reliability notes
                go here.
              </p>
            )}
          </DetailCard>

          <p className="px-1 text-[11px] font-medium text-slate-500">
            Added {fmtDate(contractor.createdAt)} · Updated{" "}
            {fmtDate(contractor.updatedAt)}
          </p>
        </div>
      </div>
    </DetailPage>
  );
}