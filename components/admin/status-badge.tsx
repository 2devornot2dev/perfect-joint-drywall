// components/admin/status-badge.tsx
import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  IN_PROGRESS: "bg-blue-50 text-blue-700",
  SCHEDULED: "bg-amber-50 text-amber-700",
  COMPLETED: "bg-green-50 text-green-700",
  QUOTED: "bg-violet-50 text-violet-700",
  LEAD: "bg-slate-100 text-slate-700",
  CANCELLED: "bg-red-50 text-red-700",
  DRAFT: "bg-slate-100 text-slate-700",
  SENT: "bg-blue-50 text-blue-700",
  ACCEPTED: "bg-green-50 text-green-700",
  DECLINED: "bg-red-50 text-red-700",
  EXPIRED: "bg-amber-50 text-amber-700",
};

const LABELS: Record<string, string> = {
  IN_PROGRESS: "In Progress",
  SCHEDULED: "Scheduled",
  COMPLETED: "Completed",
  QUOTED: "Quoted",
  LEAD: "Lead",
  CANCELLED: "Cancelled",
  DRAFT: "Draft",
  SENT: "Sent",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  EXPIRED: "Expired",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        STYLES[status] ?? "bg-slate-100 text-slate-600",
        className,
      )}
    >
      {LABELS[status] ?? status}
    </span>
  );
}