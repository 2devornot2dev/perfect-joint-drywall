// components/contractors/contractors-wrapper.tsx
"use client";

import { useState } from "react";
import {
  BriefcaseBusiness,
  CheckCircle2,
  DollarSign,
  HardHat,
  Plus,
} from "lucide-react";

import type { UserContractors } from "@/lib/actions/contractor-actions";
import { DataTable } from "@/components/admin/data-table/data-table";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { Button } from "@/components/ui/button";

import { ContractorCard } from "./contractor-card";
import { contractorsColumns } from "./contractors-columns";
import { CreateContractorDialog } from "./create-contractor-dialog";

interface ContractorsProps {
  contractors: UserContractors;
}

const isActiveJob = (status: string) =>
  status !== "COMPLETED" && status !== "CANCELLED";

export function ContractorsWrapper({ contractors }: ContractorsProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const selectedContractor =
    contractors.find((c) => c.id === selectedId) ?? null;

  const assignedCount = contractors.filter((c) =>
    c.assignments.some((a) => isActiveJob(a.job.status)),
  ).length;
  const availableCount = contractors.length - assignedCount;

  const rates = contractors
    .map((c) => c.hourlyRate)
    .filter((r): r is number => r != null);
  const avgRate =
    rates.length > 0
      ? `$${Math.round(rates.reduce((a, b) => a + b, 0) / rates.length)}/hr`
      : "—";

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-4 overflow-hidden p-3 sm:gap-5 sm:p-5 lg:p-7">
      <PageHeader
        title="Contractors"
        description="Manage your drywallers, framers, and subcontractors."
        icon={<HardHat className="size-5" />}
        iconClassName="bg-orange-50 text-orange-600"
        badge={
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {contractors.length} total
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
            New Contractor
          </button>
        }
      />

      {/* KPI cards */}
      <div className="grid shrink-0 grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Total Contractors"
          value={contractors.length}
          description="In your crew roster"
          tone="orange"
          icon={<HardHat className="size-4 sm:size-5" />}
        />
        <StatCard
          label="On Active Jobs"
          value={assignedCount}
          description="Currently assigned"
          tone="blue"
          icon={<BriefcaseBusiness className="size-4 sm:size-5" />}
        />
        <StatCard
          label="Available"
          value={availableCount}
          description="Ready to schedule"
          tone="emerald"
          icon={<CheckCircle2 className="size-4 sm:size-5" />}
        />
        <StatCard
          label="Avg. Rate"
          value={avgRate}
          description={
            rates.length > 0
              ? `Across ${rates.length} with rates`
              : "No rates added yet"
          }
          tone="violet"
          icon={<DollarSign className="size-4 sm:size-5" />}
        />
      </div>

      {/* Selected contractor spotlight */}
      <ContractorCard
        contractor={selectedContractor}
        onClose={selectedContractor ? () => setSelectedId(null) : undefined}
      />

      {/* Full-width scrolling table */}
      <DataTable
        className="min-h-0 flex-1"
        columns={contractorsColumns}
        data={contractors}
        getRowId={(row) => row.id}
        selectedRowId={selectedId}
        onRowClick={(c) =>
          setSelectedId((prev) => (prev === c.id ? null : c.id))
        }
        searchPlaceholder="Search name, trade, company, phone…"
        renderMobileRow={(c) => {
          const active = c.assignments.filter((a) =>
            isActiveJob(a.job.status),
          ).length;
          return (
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {c.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {[c.trade, c.company].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
                {c.hourlyRate != null && (
                  <span className="shrink-0 text-xs font-semibold text-slate-900">
                    ${c.hourlyRate.toFixed(0)}/hr
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>{c.phone || c.email || "No contact info"}</span>
                {active > 0 ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    {active} active {active === 1 ? "job" : "jobs"}
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    Available
                  </span>
                )}
              </div>
            </div>
          );
        }}
        emptyState={
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <HardHat className="size-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              No contractors yet
            </h3>
            <p className="mt-1 max-w-xs text-xs text-slate-500">
              Add your drywallers, tapers, and framers here so you can assign
              them to jobs and track rates.
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => setCreateOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-white hover:bg-slate-700"
            >
              <Plus className="size-4" />
              <span>Add your first contractor</span>
            </Button>
          </div>
        }
      />

      <CreateContractorDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(id) => setSelectedId(id)}
      />
    </div>
  );
}