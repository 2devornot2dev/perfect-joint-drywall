// components/jobs/jobs-wrapper.tsx
"use client";

import { useState, useTransition } from "react";
import {
  BriefcaseBusiness,
  CheckCircle2,
  DollarSign,
  MapPin,
  Plus,
  Sparkles,
} from "lucide-react";

import {
  updateJobStatus,
  type JobFormOptions,
  type JobStatusValue,
  type UserJobs,
} from "@/lib/actions/job-actions";
import { DataTable } from "@/components/admin/data-table/data-table";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { CreateJobDialog } from "./create-job-dialog";
import { JobCard } from "./job-card";
import { jobsColumns } from "./jobs-columns";

const STATUS_FILTERS: { value: "ALL" | JobStatusValue; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "LEAD", label: "Leads" },
  { value: "QUOTED", label: "Quoted" },
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "COMPLETED", label: "Completed" },
];

const fmtMoney = (n: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  }).format(n);

interface JobsProps {
  jobs: UserJobs;
  clients: JobFormOptions["clients"];
  contractors: JobFormOptions["contractors"];
}

export function JobsWrapper({ jobs, clients, contractors }: JobsProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"ALL" | JobStatusValue>(
    "ALL",
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const filteredJobs =
    statusFilter === "ALL"
      ? jobs
      : jobs.filter((j) => j.status === statusFilter);

  const selectedJob = jobs.find((j) => j.id === selectedId) ?? null;

  const leadCount = jobs.filter((j) => j.status === "LEAD").length;
  const activeCount = jobs.filter(
    (j) =>
      j.status === "QUOTED" ||
      j.status === "SCHEDULED" ||
      j.status === "IN_PROGRESS",
  ).length;
  const completedCount = jobs.filter((j) => j.status === "COMPLETED").length;
  const pipelineValue = jobs
    .filter((j) => j.status !== "CANCELLED")
    .reduce((sum, j) => sum + (j.finalPrice ?? j.quotedPrice ?? 0), 0);

  const handleStatusChange = (nextStatus: JobStatusValue) => {
    if (!selectedJob) return;
    startTransition(async () => {
      await updateJobStatus(selectedJob.id, nextStatus);
    });
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-4 overflow-hidden p-3 sm:gap-5 sm:p-5 lg:p-7">
      <PageHeader
        title="Jobs"
        description="Track leads, scheduled work, crew assignments, and quotes."
        icon={<BriefcaseBusiness className="size-5" />}
        iconClassName="bg-violet-50 text-violet-600"
        badge={
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {jobs.length} total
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
            New Job
          </button>
        }
      />

      {/* KPI cards */}
      <div className="grid shrink-0 grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Open Leads"
          value={leadCount}
          description="New incoming requests"
          tone="orange"
          icon={<Sparkles className="size-4 sm:size-5" />}
        />
        <StatCard
          label="Active Jobs"
          value={activeCount}
          description="Quoted, scheduled & active"
          tone="violet"
          icon={<BriefcaseBusiness className="size-4 sm:size-5" />}
        />
        <StatCard
          label="Completed"
          value={completedCount}
          description="Finished projects"
          tone="emerald"
          icon={<CheckCircle2 className="size-4 sm:size-5" />}
        />
        <StatCard
          label="Pipeline Value"
          value={fmtMoney(pipelineValue)}
          description="Quoted & final totals"
          tone="blue"
          icon={<DollarSign className="size-4 sm:size-5" />}
        />
      </div>

      {/* Selected job spotlight */}
      <JobCard
        job={selectedJob}
        updatingStatus={isPending}
        onStatusChange={selectedJob ? handleStatusChange : undefined}
        onClose={selectedJob ? () => setSelectedId(null) : undefined}
      />

      {/* Full-width scrolling table with status filter pills */}
      <DataTable
        className="min-h-0 flex-1"
        columns={jobsColumns}
        data={filteredJobs}
        getRowId={(row) => row.id}
        selectedRowId={selectedId}
        onRowClick={(job) =>
          setSelectedId((prev) => (prev === job.id ? null : job.id))
        }
        searchPlaceholder="Search job title, client, city…"
        toolbarRight={
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setStatusFilter(f.value)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                  statusFilter === f.value
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
        renderMobileRow={(j) => {
          const amt = j.finalPrice ?? j.quotedPrice;
          const loc = [j.address, j.city].filter(Boolean).join(", ");
          return (
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {j.title}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {j.client.name}
                    {j.client.company ? ` · ${j.client.company}` : ""}
                  </p>
                </div>
                <StatusBadge status={j.status} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 truncate">
                  {loc ? (
                    <>
                      <MapPin className="size-3 shrink-0 text-emerald-600" />
                      <span className="truncate">{loc}</span>
                    </>
                  ) : (
                    "No site address"
                  )}
                </span>
                {amt != null && (
                  <span className="font-semibold text-slate-900">
                    {fmtMoney(amt)}
                  </span>
                )}
              </div>
            </div>
          );
        }}
        emptyState={
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
              <BriefcaseBusiness className="size-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              {statusFilter === "ALL"
                ? "No jobs yet"
                : `No ${statusFilter.toLowerCase().replace("_", " ")} jobs`}
            </h3>
            <p className="mt-1 max-w-xs text-xs text-slate-500">
              {statusFilter === "ALL"
                ? "Jobs are created automatically from incoming quote requests, or you can create one manually."
                : "Try switching back to All to see your other jobs."}
            </p>
            {statusFilter === "ALL" && (
              <Button
                type="button"
                size="sm"
                onClick={() => setCreateOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-white hover:bg-slate-700"
              >
                <Plus className="size-4" />
                <span>Create your first job</span>
              </Button>
            )}
          </div>
        }
      />

      <CreateJobDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        clients={clients}
        contractors={contractors}
        onCreated={(id) => setSelectedId(id)}
      />
    </div>
  );
}