// components/jobs/job-card.tsx
import {
  BriefcaseBusiness,
  CalendarDays,
  FileText,
  HardHat,
  MapPin,
  MousePointerClick,
  Phone,
  User,
  X,
} from "lucide-react";

import type { JobStatusValue, UserJob } from "@/lib/actions/job-actions";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";

const STATUS_OPTIONS: { value: JobStatusValue; label: string }[] = [
  { value: "LEAD", label: "Lead" },
  { value: "QUOTED", label: "Quoted" },
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

type JobCardProps = {
  job: UserJob | null;
  updatingStatus?: boolean;
  onStatusChange?: (status: JobStatusValue) => void;
  onClose?: () => void;
};

const fmtDate = (d: Date | string) =>
  new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" }).format(new Date(d));

const fmtMoney = (n: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  }).format(n);

export function JobCard({
  job,
  updatingStatus = false,
  onStatusChange,
  onClose,
}: JobCardProps) {
  if (!job) {
    return (
      <section className="flex shrink-0 items-center gap-3.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-4 sm:px-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
          <MousePointerClick className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            No job selected
          </p>
          <p className="truncate text-xs text-slate-500">
            Select a job from the list below to inspect scope, schedule, crew,
            and update its status.
          </p>
        </div>
      </section>
    );
  }

  const addressLine = [job.address, job.city, job.province, job.postalCode]
    .filter(Boolean)
    .join(", ");

  const amount = job.finalPrice ?? job.quotedPrice;
  const telHref = job.client.phone
    ? `tel:${job.client.phone.replace(/[^\d+]/g, "")}`
    : undefined;

  return (
    <section className="shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="max-h-60 overflow-y-auto p-4 sm:p-5 md:max-h-56">
        {/* Top row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <BriefcaseBusiness className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-bold text-slate-900">
                  <Link
                  href={`jobs/${job.id}`}
                  className="decoration-1 decoration-primary underline hover:text-primary duration-150"
                  >
                  {job.title}
                  </Link>
                </h2>
                <StatusBadge status={job.status} />
                {amount != null && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    {fmtMoney(amount)}
                  </span>
                )}
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                <User className="size-3.5 shrink-0 text-slate-400" />
                <span>{job.client.name}</span>
                {job.client.company && <span>· {job.client.company}</span>}
              </p>
            </div>
          </div>

          {/* Actions: status dropdown + call client + close */}
          <div className="flex items-center gap-2">
            {onStatusChange && (
              <select
                aria-label="Update job status"
                value={job.status}
                disabled={updatingStatus}
                onChange={(e) =>
                  onStatusChange(e.target.value as JobStatusValue)
                }
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 outline-none focus:ring-2 focus:ring-slate-300 disabled:opacity-50"
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}

            {telHref && (
              <a
                href={telHref}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-700"
              >
                <Phone className="size-3.5" />
                <span>Call Client</span>
              </a>
            )}

            {onClose && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9 shrink-0 text-slate-400 hover:text-slate-700"
                onClick={onClose}
                aria-label="Clear selection"
              >
                <X className="size-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Meta strip */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
          {addressLine && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressLine)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-slate-900 hover:underline"
            >
              <MapPin className="size-3.5 shrink-0 text-emerald-600" />
              {addressLine}
            </a>
          )}
          {job.startDate && (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-3.5 text-amber-600" />
              {fmtDate(job.startDate)}
              {job.endDate ? ` – ${fmtDate(job.endDate)}` : ""}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <FileText className="size-3.5 text-blue-600" />
            {job._count.quotes} {job._count.quotes === 1 ? "quote" : "quotes"}
          </span>
        </div>

        {/* Scope / Description */}
        {job.description && (
          <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
            {job.description}
          </p>
        )}

        {/* Assigned Crew */}
        {job.assignments.length > 0 && (
          <div className="mt-3.5 border-t border-slate-100 pt-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <HardHat className="size-3.5 text-orange-600" />
              Assigned Crew
            </p>
            <div className="flex flex-wrap gap-2">
              {job.assignments.map(({ id, contractor }) => (
                <span
                  key={id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs"
                >
                  <span className="font-medium text-slate-900">
                    {contractor.name}
                  </span>
                  {contractor.trade && (
                    <span className="text-slate-400">· {contractor.trade}</span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}