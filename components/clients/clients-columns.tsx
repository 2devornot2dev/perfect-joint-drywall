// components/clients/clients-columns.tsx
"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { UserClient } from "@/lib/actions/client-actions";
import { Badge } from "@/components/ui/badge";
import { DataTableColumnHeader } from "@/components/admin/data-table/data-table-column-header";
import type { AdminTableFeatures } from "@/components/admin/data-table/data-table-features";

export const clientsColumns: ColumnDef<AdminTableFeatures, UserClient, any>[] = [
  
  {
    accessorKey: "name",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Client" />
    ),
    cell: ({ row }) => {
      const c = row.original;
      return (
        <div className="min-w-[140px]">
          <p className="font-medium leading-snug">{c.name}</p>
          {c.company && (
            <p className="text-xs text-muted-foreground">{c.company}</p>
          )}
        </div>
      );
    },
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
          {c.phone && <p>{c.phone}</p>}
          {c.email && (
            <p className="text-xs text-muted-foreground">{c.email}</p>
          )}
          {!c.phone && !c.email && (
            <span className="text-xs text-muted-foreground">—</span>
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "city",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Location" />
    ),
    cell: ({ row }) => {
      const c = row.original;
      const loc = [c.city, c.province].filter(Boolean).join(", ");
      return (
        <span className="text-sm text-muted-foreground">{loc || "—"}</span>
      );
    },
  },
  {
    id: "jobsCount",
    accessorFn: (row) => row.jobs.length,
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Jobs" />
    ),
    cell: ({ row }) => {
      const count = row.original.jobs.length;
      return (
        <Badge variant={count > 0 ? "secondary" : "outline"}>
          {count} {count === 1 ? "job" : "jobs"}
        </Badge>
      );
    },
  },
  {
    accessorKey: "createdAt",
    header: ({ column }) => (
      <DataTableColumnHeader column={column} title="Added" />
    ),
    cell: ({ row }) => (
      <span className="text-xs text-muted-foreground">
        {new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" }).format(
          new Date(row.original.createdAt),
        )}
      </span>
    ),
  },
];