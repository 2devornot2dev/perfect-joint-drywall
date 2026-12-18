// components/admin/stat-card.tsx
import * as React from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  blue: { bg: "bg-blue-50", text: "text-blue-600" },
  orange: { bg: "bg-orange-50", text: "text-orange-600" },
  amber: { bg: "bg-amber-50", text: "text-amber-600" },
  violet: { bg: "bg-violet-50", text: "text-violet-600" },
  emerald: { bg: "bg-emerald-50", text: "text-emerald-600" },
  teal: { bg: "bg-teal-50", text: "text-teal-600" },
  slate: { bg: "bg-slate-100", text: "text-slate-600" },
} as const;

export type StatTone = keyof typeof TONES;

type StatCardProps = {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  tone?: StatTone;
  change?: string;
  description?: string;
  className?: string;
};

export function StatCard({
  label,
  value,
  icon,
  tone = "slate",
  change,
  description,
  className,
}: StatCardProps) {
  const { bg, text } = TONES[tone];

  return (
    <div
      className={cn(
        "min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-medium text-slate-500 sm:text-sm">
          {label}
        </p>
        <div className={cn("shrink-0 rounded-lg p-1.5 sm:p-2", bg, text)}>
          {icon}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-2 gap-y-1 sm:mt-4">
        <p className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          {value}
        </p>
        {change && (
          <span className="mb-0.5 flex items-center gap-0.5 text-xs font-semibold text-emerald-600">
            <ArrowUpRight className="size-3.5" />
            {change}
          </span>
        )}
      </div>

      {description && (
        <p className="mt-1.5 truncate text-xs text-slate-400">{description}</p>
      )}
    </div>
  );
}