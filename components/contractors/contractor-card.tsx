// components/contractors/contractor-card.tsx
import {
  Briefcase,
  Building2,
  DollarSign,
  HardHat,
  Mail,
  MousePointerClick,
  Phone,
  X,
} from "lucide-react";

import type { UserContractor } from "@/lib/actions/contractor-actions";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";

type ContractorCardProps = {
  contractor: UserContractor | null;
  onClose?: () => void;
};

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function ContractorCard({ contractor, onClose }: ContractorCardProps) {
  if (!contractor) {
    return (
      <section className="flex shrink-0 items-center gap-3.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-4 sm:px-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
          <MousePointerClick className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            No contractor selected
          </p>
          <p className="truncate text-xs text-slate-500">
            Select a contractor below to view their trade, rate, contact info,
            and assigned jobs.
          </p>
        </div>
      </section>
    );
  }

  const telHref = contractor.phone
    ? `tel:${contractor.phone.replace(/[^\d+]/g, "")}`
    : undefined;

  return (
    <section className="shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="max-h-56 overflow-y-auto p-4 sm:p-5 md:max-h-52">
        {/* Top row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-orange-50 text-sm font-bold text-orange-700">
              {initialsOf(contractor.name) || "?"}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-bold text-slate-900">
                  <Link
                    href={`contractors/${contractor.id}`}
                    className="decoration-1 decoration-primary underline hover:text-primary duration-150"
                  >
                    {contractor.name}
                  </Link>
                </h2>

                {contractor.trade && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700">
                    <HardHat className="size-3" />
                    {contractor.trade}
                  </span>
                )}
                {contractor.hourlyRate != null && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                    <DollarSign className="size-3" />
                    {contractor.hourlyRate.toFixed(0)}/hr
                  </span>
                )}
              </div>
              {contractor.company && (
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                  <Building2 className="size-3.5 shrink-0 text-slate-400" />
                  {contractor.company}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {telHref && (
              <a
                href={telHref}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-700"
              >
                <Phone className="size-3.5" />
                <span>Call</span>
              </a>
            )}
            {contractor.email && (
              <a
                href={`mailto:${contractor.email}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Mail className="size-3.5" />
                <span>Email</span>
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

        {/* Contact strip */}
        {(contractor.phone || contractor.email) && (
          <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-slate-100 pt-3 text-sm text-slate-600">
            {contractor.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="size-3.5 text-blue-600" />
                {contractor.phone}
              </span>
            )}
            {contractor.email && (
              <span className="inline-flex items-center gap-1.5 break-all">
                <Mail className="size-3.5 text-violet-600" />
                {contractor.email}
              </span>
            )}
          </div>
        )}

        {/* Notes */}
        {contractor.notes && (
          <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
            {contractor.notes}
          </p>
        )}

        {/* Assigned jobs */}
        {contractor.assignments.length > 0 && (
          <div className="mt-3.5 border-t border-slate-100 pt-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Briefcase className="size-3.5 text-slate-400" />
              Assigned Jobs
            </p>
            <div className="flex flex-wrap gap-2">
              {contractor.assignments.map(({ id, job }) => (
                <div
                  key={id}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs"
                >
                  <span className="font-medium text-slate-900">
                    {job.title}
                  </span>
                  <StatusBadge status={job.status} />
                  {job.city && (
                    <span className="text-slate-400">· {job.city}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
