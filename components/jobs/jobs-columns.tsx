// components/jobs/jobs-columns.tsx
"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { UserJob } from "@/lib/actions/job-actions";
import { DataTableColumnHeader } from "@/components/admin/data-table/data-table-column-header";
import type { AdminTableFeatures } from "@/components/admin/data-table/data-table-features";
import { StatusBadge } from "@/components/admin/status-badge";

const money = (n: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  }).format(n);

export const jobsColumns: ColumnDef<AdminTableFeatures, UserJob, any>[] = [
  {
    accessorKey: "title",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Job" />
    ),
    cell: ({ row }) => {
      const j = row.original;
      const loc = [j.address, j.city].filter(Boolean).join(", ");
      return (
        <div className="min-w-[180px]">
          <p className="font-medium leading-snug text-slate-900">{j.title}</p>
          {loc && <p className="mt-0.5 text-xs text-slate-400">{loc}</p>}
        </div>
      );
    },
  },
  {
    id: "clientName",
    accessorFn: (row) => `${row.client.name} ${row.client.company ?? ""}`,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Client" />
    ),
    cell: ({ row }) => {
      const c = row.original.client;
      return (
        <div className="min-w-[130px]">
          <p className="text-sm text-slate-700">{c.name}</p>
          {c.company && (
            <p className="text-xs text-slate-400">{c.company}</p>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "status",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Status" />
    ),
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    id: "crewCount",
    accessorFn: (row) => row.assignments.length,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Crew" />
    ),
    cell: ({ row }) => {
      const crew = row.original.assignments;
      if (crew.length === 0) {
        return <span className="text-xs text-slate-400">Unassigned</span>;
      }
      return (
        <span className="text-xs font-medium text-slate-700">
          {crew.length} {crew.length === 1 ? "contractor" : "contractors"}
        </span>
      );
    },
  },
  {
    id: "amount",
    accessorFn: (row) => row.finalPrice ?? row.quotedPrice ?? 0,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Amount" />
    ),
    cell: ({ row }) => {
      const amt = row.original.finalPrice ?? row.original.quotedPrice;
      return amt != null ? (
        <span className="font-semibold text-slate-900">{money(amt)}</span>
      ) : (
        <span className="text-xs text-slate-400">—</span>
      );
    },
  },
  {
    accessorKey: "startDate",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Start" />
    ),
    cell: ({ row }) =>
      row.original.startDate ? (
        <span className="whitespace-nowrap text-xs text-slate-600">
          {new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" }).format(
            new Date(row.original.startDate),
          )}
        </span>
      ) : (
        <span className="text-xs text-slate-400">TBD</span>
      ),
  },
];