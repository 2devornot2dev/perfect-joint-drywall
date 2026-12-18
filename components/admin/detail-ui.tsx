// components/admin/detail-ui.tsx
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { cn } from "@/lib/utils";

export function DetailPage({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main
      className={cn(
        "min-h-[calc(100dvh-4rem)] bg-slate-100 px-3.5 py-3 pb-10 sm:px-5 sm:py-4",
        className,
      )}
    >
      <div className="mx-auto max-w-6xl space-y-3.5">{children}</div>
    </main>
  );
}

export function DetailHeader({
  backHref,
  backLabel,
  context,
  badge,
  title,
  subtitle,
  metaRight,
  actions,
  error,
}: {
  backHref: string;
  backLabel: string;
  context?: React.ReactNode;
  badge?: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  metaRight?: React.ReactNode;
  actions?: React.ReactNode;
  error?: string | null;
}) {
  return (
    <header className="overflow-hidden rounded-xl border border-slate-200 border-t-4 border-t-primary bg-white px-4 py-3 shadow-sm sm:px-5 sm:py-3.5">
      {/* Top micro breadcrumb row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1 font-semibold text-slate-600 transition-colors hover:text-primary"
          >
            <ArrowLeft className="size-3.5" />
            {backLabel}
          </Link>
          {context && (
            <>
              <span className="text-slate-300">/</span>
              <span className="font-medium text-slate-700">{context}</span>
            </>
          )}
          {badge}
        </div>
        {metaRight}
      </div>

      {/* Title + actions row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            {title}
          </h1>
          {subtitle && (
            <div className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-600 sm:text-sm">
              {subtitle}
            </div>
          )}
        </div>

        {actions && (
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center lg:shrink-0">
            {actions}
          </div>
        )}
      </div>

      {error && (
        <p className="mt-2 text-xs font-medium text-destructive">{error}</p>
      )}
    </header>
  );
}

export function DetailKpi({
  label,
  value,
  sub,
  icon: Icon,
  highlight = false,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border px-3.5 py-2.5 shadow-sm",
        highlight
          ? "border-primary/30 bg-primary/[0.06]"
          : "border-slate-200 bg-white",
      )}
    >
      <p
        className={cn(
          "flex items-center gap-1 text-[11px] font-semibold",
          highlight ? "text-primary" : "text-slate-600",
        )}
      >
        {Icon && <Icon className="size-3 text-primary" />}
        {label}
      </p>
      <p className="mt-0.5 truncate text-base font-bold text-slate-900 sm:text-lg">
        {value}
      </p>
      {sub && (
        <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
          {sub}
        </p>
      )}
    </div>
  );
}

export function DetailCard({
  title,
  icon: Icon,
  meta,
  children,
  className,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  meta?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm",
        className,
      )}
    >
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