// components/jobs/job-scopes.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Circle,
  Clock,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";

import {
  addJobScopes,
  deleteJobScope,
  updateJobScopeNotes,
  updateJobScopeStatus,
  type JobScopeItem,
  type JobScopeStatusValue,
} from "@/lib/actions/scope-actions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const DEFAULT_SCOPES = [
  "Framing",
  "Insulation",
  "Vapor Barrier",
  "Hang / Board",
  "Corner Bead",
  "Taping",
  "Mudding",
  "Sanding",
  "Level 5 / Skim",
  "Patch / Repair",
  "Texture",
  "Ceiling",
  "Bulkhead",
  "Cleanup",
] as const;

const QUICK_BUNDLES: { label: string; items: string[] }[] = [
  {
    label: "Hang → Sand",
    items: ["Hang / Board", "Taping", "Mudding", "Sanding", "Cleanup"],
  },
  {
    label: "Full Basement",
    items: [
      "Framing",
      "Insulation",
      "Hang / Board",
      "Corner Bead",
      "Taping",
      "Mudding",
      "Sanding",
      "Cleanup",
    ],
  },
  {
    label: "Patch / Repair",
    items: ["Patch / Repair", "Taping", "Mudding", "Sanding", "Cleanup"],
  },
];

const NEXT_STATUS: Record<JobScopeStatusValue, JobScopeStatusValue> = {
  TODO: "IN_PROGRESS",
  IN_PROGRESS: "DONE",
  DONE: "TODO",
};

const STATUS_META: Record<
  JobScopeStatusValue,
  { label: string; pill: string; icon: React.ComponentType<{ className?: string }> }
> = {
  TODO: {
    label: "To do",
    pill: "border-slate-300 bg-white text-slate-600 hover:border-slate-400",
    icon: Circle,
  },
  IN_PROGRESS: {
    label: "Working",
    pill: "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100",
    icon: Clock,
  },
  DONE: {
    label: "Done",
    pill: "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
    icon: Check,
  },
};

export function JobScopes({
  jobId,
  scopes,
  onScopesChange,
}: {
  jobId: string;
  scopes: JobScopeItem[];
  onScopesChange: (next: JobScopeItem[]) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [customInput, setCustomInput] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const existingLower = useMemo(
    () => new Set(scopes.map((s) => s.name.toLowerCase())),
    [scopes],
  );

  const doneCount = useMemo(
    () => scopes.filter((s) => s.status === "DONE").length,
    [scopes],
  );
  const progressPct =
    scopes.length > 0 ? Math.round((doneCount / scopes.length) * 100) : 0;

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const openModal = () => {
    setPicked([]);
    setCustomInput("");
    setError(null);
    setModalOpen(true);
  };

  const togglePick = (name: string) => {
    setPicked((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name],
    );
  };

  const addCustomToPicked = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    if (
      existingLower.has(trimmed.toLowerCase()) ||
      picked.some((p) => p.toLowerCase() === trimmed.toLowerCase())
    ) {
      setCustomInput("");
      return;
    }
    setPicked((prev) => [...prev, trimmed]);
    setCustomInput("");
  };

  const applyBundle = async (items: string[]) => {
    setAdding(true);
    setError(null);
    const res = await addJobScopes({ jobId, names: items });
    setAdding(false);

    if (res.status === "error") {
      setError(res.message);
      return;
    }
    onScopesChange(res.scopes);
    setModalOpen(false);
  };

  const handleAddSelected = async () => {
    const pendingCustom = customInput.trim();
    const names = [
      ...picked,
      ...(pendingCustom && !existingLower.has(pendingCustom.toLowerCase())
        ? [pendingCustom]
        : []),
    ];

    if (names.length === 0) {
      setError("Pick at least one item or type a custom scope.");
      return;
    }

    setAdding(true);
    setError(null);
    const res = await addJobScopes({ jobId, names });
    setAdding(false);

    if (res.status === "error") {
      setError(res.message);
      return;
    }

    onScopesChange(res.scopes);
    setModalOpen(false);
  };

  const handleCycleStatus = async (scope: JobScopeItem) => {
    const nextStatus = NEXT_STATUS[scope.status];
    const prev = scopes;

    onScopesChange(
      scopes.map((s) =>
        s.id === scope.id
          ? {
              ...s,
              status: nextStatus,
              completedAt: nextStatus === "DONE" ? new Date() : null,
            }
          : s,
      ),
    );
    setBusyId(scope.id);

    const res = await updateJobScopeStatus({
      scopeId: scope.id,
      status: nextStatus,
    });
    setBusyId(null);

    if (res.status === "error") {
      onScopesChange(prev);
      setError(res.message);
    }
  };

  const handleSaveNote = async (scopeId: string) => {
    setBusyId(scopeId);
    const res = await updateJobScopeNotes({
      scopeId,
      notes: noteDraft.trim() || null,
    });
    setBusyId(null);

    if (res.status === "error") {
      setError(res.message);
      return;
    }

    onScopesChange(
      scopes.map((s) =>
        s.id === scopeId ? { ...s, notes: res.scope.notes } : s,
      ),
    );
    setEditingNoteId(null);
  };

  const handleDelete = async (scopeId: string) => {
    setBusyId(scopeId);
    const res = await deleteJobScope(scopeId);
    setBusyId(null);

    if (res.status === "error") {
      setError(res.message);
      return;
    }

    onScopesChange(scopes.filter((s) => s.id !== scopeId));
  };

  // Extra custom items typed in modal (not in DEFAULT_SCOPES)
  const customPicked = picked.filter(
    (name) => !(DEFAULT_SCOPES as readonly string[]).includes(name),
  );

  return (
    <div className="space-y-3">
      {/* Header + Add button */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">
            Work scope
            {scopes.length > 0 && (
              <span className="ml-2 text-xs font-medium text-slate-500">
                {doneCount}/{scopes.length} done ({progressPct}%)
              </span>
            )}
          </p>
        </div>
        <Button
          type="button"
          onClick={openModal}
          className="h-9 shrink-0 gap-1.5 px-3 text-xs font-semibold shadow-xs sm:h-8"
        >
          <Plus className="size-3.5" />
          Add scope
        </Button>
      </div>

      {/* Progress bar */}
      {scopes.length > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {error && !modalOpen && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
        >
          {error}
        </p>
      )}

      {/* Empty state with 1-tap bundles */}
      {scopes.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5 sm:p-4">
          <p className="text-xs font-medium text-slate-600">
            No scope items yet. Tap a starter bundle or add individual steps:
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_BUNDLES.map((bundle) => (
              <button
                key={bundle.label}
                type="button"
                disabled={adding}
                onClick={() => applyBundle(bundle.items)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary disabled:opacity-50 sm:min-h-8"
              >
                <Plus className="size-3.5 text-primary" />
                {bundle.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        /* Compact mini scope list */
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {scopes.map((scope) => {
            const meta = STATUS_META[scope.status];
            const StatusIcon = meta.icon;
            const isBusy = busyId === scope.id;
            const isEditing = editingNoteId === scope.id;

            return (
              <li
                key={scope.id}
                className={cn(
                  "px-3 py-2.5 transition-colors",
                  scope.status === "DONE" && "bg-slate-50/70",
                  scope.status === "IN_PROGRESS" && "bg-amber-50/40",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleCycleStatus(scope)}
                      title={`Tap to mark as ${STATUS_META[NEXT_STATUS[scope.status]].label}`}
                      className={cn(
                        "inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold transition-colors disabled:opacity-50",
                        meta.pill,
                      )}
                    >
                      {isBusy ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <StatusIcon className="size-3" />
                      )}
                      <span className="hidden sm:inline">{meta.label}</span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "truncate text-sm font-semibold",
                          scope.status === "DONE"
                            ? "text-slate-500 line-through"
                            : "text-slate-900",
                        )}
                      >
                        {scope.name}
                      </p>
                      {scope.notes && !isEditing && (
                        <p className="truncate text-xs text-slate-600">
                          {scope.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit note for ${scope.name}`}
                      onClick={() => {
                        setEditingNoteId(isEditing ? null : scope.id);
                        setNoteDraft(scope.notes ?? "");
                      }}
                      className="inline-flex size-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${scope.name}`}
                      disabled={isBusy}
                      onClick={() => handleDelete(scope.id)}
                      className="inline-flex size-8 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="mt-2 flex gap-2">
                    <Input
                      autoFocus
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      maxLength={500}
                      placeholder="Short note (e.g. Green board in bath)"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSaveNote(scope.id);
                        }
                      }}
                      className="h-9 border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 sm:h-8 sm:text-xs"
                    />
                    <Button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSaveNote(scope.id)}
                      className="h-9 shrink-0 px-3 text-xs sm:h-8"
                    >
                      Save
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Quick-add Scope modal (bottom sheet on mobile, centered on desktop) */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add scope items"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-slate-50 shadow-xl sm:max-w-md sm:rounded-xl">
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-3.5 sm:px-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Add scope items
                </h3>
                <p className="text-xs text-slate-600">
                  Tap steps to add to this job, or type a custom one.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setModalOpen(false)}
                className="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
                >
                  {error}
                </p>
              )}

              {/* Quick bundles */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Quick bundles
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_BUNDLES.map((bundle) => (
                    <button
                      key={bundle.label}
                      type="button"
                      disabled={adding}
                      onClick={() => {
                        const addable = bundle.items.filter(
                          (item) => !existingLower.has(item.toLowerCase()),
                        );
                        setPicked((prev) => [...new Set([...prev, ...addable])]);
                      }}
                      className="rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"
                    >
                      + {bundle.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Preset drywall chips */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Drywall steps
                </p>
                <div className="flex flex-wrap gap-2">
                  {DEFAULT_SCOPES.map((name) => {
                    const alreadyAdded = existingLower.has(name.toLowerCase());
                    const active = picked.includes(name);
                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={alreadyAdded}
                        aria-pressed={active}
                        onClick={() => togglePick(name)}
                        className={cn(
                          "inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-semibold transition-colors sm:min-h-8",
                          alreadyAdded
                            ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                            : active
                              ? "border-primary bg-primary text-primary-foreground shadow-xs"
                              : "border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-100",
                        )}
                      >
                        {alreadyAdded && <Check className="size-3" />}
                        {name}
                      </button>
                    );
                  })}

                  {customPicked.map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed
                      onClick={() => togglePick(name)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-full border border-primary bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-xs sm:min-h-8"
                    >
                      {name}
                      <X className="size-3" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom scope input */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Custom item
                </p>
                <div className="flex gap-2">
                  <Input
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    maxLength={120}
                    placeholder="e.g. Garage Type X firewall"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomToPicked();
                      }
                    }}
                    className="h-10 border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 sm:h-9 sm:text-sm"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addCustomToPicked}
                    className="h-10 shrink-0 border-slate-300 bg-white text-slate-900 hover:bg-slate-100 sm:h-9"
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 gap-2 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:justify-end sm:px-5 sm:py-3.5">
              <Button
                type="button"
                variant="outline"
                disabled={adding}
                onClick={() => setModalOpen(false)}
                className="h-11 flex-1 border-slate-300 bg-white text-slate-900 hover:bg-slate-50 sm:h-9 sm:flex-none"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={adding || (picked.length === 0 && !customInput.trim())}
                onClick={handleAddSelected}
                className="h-11 flex-1 font-semibold sm:h-9 sm:flex-none"
              >
                {adding ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Adding…
                  </>
                ) : picked.length > 0 ? (
                  `Add ${picked.length} ${picked.length === 1 ? "item" : "items"}`
                ) : (
                  "Add item"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}