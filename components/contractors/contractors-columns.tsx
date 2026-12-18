// components/contractors/contractors-columns.tsx
"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { UserContractor } from "@/lib/actions/contractor-actions";
import { DataTableColumnHeader } from "@/components/admin/data-table/data-table-column-header";
import type { AdminTableFeatures } from "@/components/admin/data-table/data-table-features";
import { Badge } from "@/components/ui/badge";

const isActiveJob = (status: string) =>
  status !== "COMPLETED" && status !== "CANCELLED";

export const contractorsColumns: ColumnDef<
  AdminTableFeatures,
  UserContractor,
  any
>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Contractor" />
    ),
    cell: ({ row }) => {
      const c = row.original;
      return (
        <div className="min-w-[140px]">
          <p className="font-medium leading-snug text-slate-900">{c.name}</p>
          {c.company && (
            <p className="text-xs text-slate-500">{c.company}</p>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "trade",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Trade" />
    ),
    cell: ({ row }) =>
      row.original.trade ? (
        <span className="inline-flex rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700">
          {row.original.trade}
        </span>
      ) : (
        <span className="text-xs text-slate-400">—</span>
      ),
  },
  {
    accessorKey: "email",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Contact" />
    ),
    cell: ({ row }) => {
      const c = row.original;
      return (
        <div className="space-y-0.5 text-sm">
          {c.phone && <p className="text-slate-700">{c.phone}</p>}
          {c.email && <p className="text-xs text-slate-500">{c.email}</p>}
          {!c.phone && !c.email && (
            <span className="text-xs text-slate-400">—</span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "hourlyRate",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Rate" />
    ),
    cell: ({ row }) =>
      row.original.hourlyRate != null ? (
        <span className="font-medium text-slate-900">
          ${row.original.hourlyRate.toFixed(0)}/hr
        </span>
      ) : (
        <span className="text-xs text-slate-400">—</span>
      ),
  },
  {
    id: "activeAssignments",
    accessorFn: (row) =>
      row.assignments.filter((a) => isActiveJob(a.job.status)).length,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Active Jobs" />
    ),
    cell: ({ row }) => {
      const active = row.original.assignments.filter((a) =>
        isActiveJob(a.job.status),
      ).length;
      return active > 0 ? (
        <Badge variant="secondary">
          {active} {active === 1 ? "job" : "jobs"}
        </Badge>
      ) : (
        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
          Available
        </span>
      );
    },
  },
];