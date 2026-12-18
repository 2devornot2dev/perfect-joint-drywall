// components/clients/client-card.tsx
import {
  Briefcase,
  Building2,
  Mail,
  MapPin,
  MousePointerClick,
  Phone,
  X,
} from "lucide-react";

import type { UserClient } from "@/lib/actions/client-actions";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";

type ClientCardProps = {
  client: UserClient | null;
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

export function ClientCard({ client, onClose }: ClientCardProps) {
  if (!client) {
    return (
      <section className="flex shrink-0 items-center gap-3.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-4 sm:px-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          <MousePointerClick className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            No client selected
          </p>
          <p className="truncate text-xs text-slate-500">
            Select a client from the list below to preview their contact info,
            address, and jobs.
          </p>
        </div>
      </section>
    );
  }

  const addressLine = [
    client.address,
    client.city,
    client.province,
    client.postalCode,
  ]
    .filter(Boolean)
    .join(", ");

  const quoteCount = client.jobs.reduce((acc, j) => acc + j._count.quotes, 0);
  const telHref = client.phone
    ? `tel:${client.phone.replace(/[^\d+]/g, "")}`
    : undefined;

  return (
    <section className="shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="max-h-56 overflow-y-auto p-4 sm:p-5 md:max-h-52">
        {/* Top row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-teal-50 text-sm font-bold text-teal-700">
              {initialsOf(client.name) || "?"}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-bold text-slate-900">
                  {client.name}
                </h2>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                  {client.jobs.length}{" "}
                  {client.jobs.length === 1 ? "job" : "jobs"}
                </span>
                <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700">
                  {quoteCount} {quoteCount === 1 ? "quote" : "quotes"}
                </span>
              </div>
              {client.company && (
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                  <Building2 className="size-3.5 shrink-0 text-slate-400" />
                  {client.company}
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
            {client.email && (
              <a
                href={`mailto:${client.email}`}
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

        {/* Contact & address inline strip */}
        {(client.phone || client.email || addressLine) && (
          <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-slate-100 pt-3 text-sm text-slate-600">
            {client.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="size-3.5 text-blue-600" />
                {client.phone}
              </span>
            )}
            {client.email && (
              <span className="inline-flex items-center gap-1.5 break-all">
                <Mail className="size-3.5 text-violet-600" />
                {client.email}
              </span>
            )}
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
          </div>
        )}

        {/* Notes */}
        {client.notes && (
          <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
            {client.notes}
          </p>
        )}

        {/* Jobs strip */}
        {client.jobs.length > 0 && (
          <div className="mt-3.5 border-t border-slate-100 pt-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Briefcase className="size-3.5 text-slate-400" />
              Jobs
            </p>
            <div className="flex flex-wrap gap-2">
              {client.jobs.map((job) => (
                <div
                  key={job.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs"
                >
                  <span className="font-medium text-slate-900">
                    {job.title}
                  </span>
                  <StatusBadge status={job.status} />
                  {job._count.quotes > 0 && (
                    <span className="text-slate-400">
                      · {job._count.quotes}{" "}
                      {job._count.quotes === 1 ? "quote" : "quotes"}
                    </span>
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