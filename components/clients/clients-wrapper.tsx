// components/clients/clients-wrapper.tsx
"use client";

import { useState } from "react";
import {
  BriefcaseBusiness,
  FileText,
  MapPin,
  Plus,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";

import type { UserClients } from "@/lib/actions/client-actions";
import { DataTable } from "@/components/admin/data-table/data-table";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { ClientCard } from "./client-card";
import { clientsColumns } from "./clients-columns";
import { CreateClientDialog } from "./create-client-dialog";

interface ClientProps {
  clients: UserClients;
}

export function ClientWrapper({ clients }: ClientProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const selectedClient = clients.find((c) => c.id === selectedId) ?? null;

  const allJobs = clients.flatMap((c) => c.jobs);
  const openLeads = allJobs.filter((j) => j.status === "LEAD").length;
  const activeJobs = allJobs.filter(
    (j) => j.status !== "COMPLETED" && j.status !== "CANCELLED",
  ).length;
  const totalQuotes = allJobs.reduce((sum, j) => sum + j._count.quotes, 0);

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-4 overflow-hidden p-3 sm:gap-5 sm:p-5 lg:p-7">
      <PageHeader
        title="Clients"
        description="Manage homeowners, builders, and their jobs."
        icon={<Users className="size-5" />}
        iconClassName="bg-blue-50 text-blue-600"
        badge={
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {clients.length} total
          </span>
        }
        className="shrink-0"
        action={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="flex shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700"
          >
            <Plus className="size-4" />
            New Client
          </button>
        }
      />

      {/* Same 4-color KPI card system as Dashboard */}
      <div className="grid shrink-0 grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Total Clients"
          value={clients.length}
          description="In your directory"
          tone="blue"
          icon={<Users className="size-4 sm:size-5" />}
        />
        <StatCard
          label="Open Leads"
          value={openLeads}
          description="Awaiting quote or follow-up"
          tone="orange"
          icon={<Sparkles className="size-4 sm:size-5" />}
        />
        <StatCard
          label="Active Jobs"
          value={activeJobs}
          description="Currently open projects"
          tone="violet"
          icon={<BriefcaseBusiness className="size-4 sm:size-5" />}
        />
        <StatCard
          label="Quotes"
          value={totalQuotes}
          description="Attached across jobs"
          tone="emerald"
          icon={<FileText className="size-4 sm:size-5" />}
        />
      </div>

      {/* Selected client spotlight */}
      <ClientCard
        client={selectedClient}
        onClose={selectedClient ? () => setSelectedId(null) : undefined}
      />

      {/* Full-width table filling remaining height */}
      <DataTable
        className="min-h-0 flex-1"
        columns={clientsColumns}
        data={clients}
        getRowId={(row) => row.id}
        selectedRowId={selectedId}
        onRowClick={(client) =>
          setSelectedId((prev) => (prev === client.id ? null : client.id))
        }
        searchPlaceholder="Search name, company, email, city…"
        renderMobileRow={(c) => {
          const loc = [c.city, c.province].filter(Boolean).join(", ");
          return (
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {c.name}
                  </p>
                  {c.company && (
                    <p className="truncate text-xs text-slate-500">
                      {c.company}
                    </p>
                  )}
                </div>
                <Badge
                  variant={c.jobs.length > 0 ? "secondary" : "outline"}
                  className="shrink-0 text-[11px]"
                >
                  {c.jobs.length} {c.jobs.length === 1 ? "job" : "jobs"}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                {c.phone && <span>{c.phone}</span>}
                {c.email && <span className="truncate">{c.email}</span>}
                {loc && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3 text-emerald-600" />
                    {loc}
                  </span>
                )}
              </div>
            </div>
          );
        }}
        emptyState={
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <UserPlus className="size-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              No clients yet
            </h3>
            <p className="mt-1 max-w-xs text-xs text-slate-500">
              Clients appear here automatically when someone submits a quote
              request, or you can add one manually.
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => setCreateOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-white hover:bg-slate-700"
            >
              <Plus className="size-4" />
              <span>Add your first client</span>
            </Button>
          </div>
        }
      />

      <CreateClientDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(id) => setSelectedId(id)}
      />
    </div>
  );
}