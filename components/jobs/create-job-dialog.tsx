// components/jobs/create-job-dialog.tsx
"use client";

import { useMemo, useRef, useState } from "react";
import { Calendar, ChevronDown, Loader2 } from "lucide-react";

import { createJob, type JobFormOptions } from "@/lib/actions/job-actions";
import { cn } from "@/lib/utils";
import { AddressSearch } from "@/components/quotes/address-search";
import { Field, ctl, triggerCtl } from "@/components/quotes/quote-form-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const JOB_STATUSES = [
  { value: "LEAD", label: "Lead" },
  { value: "QUOTED", label: "Quoted" },
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "COMPLETED", label: "Completed" },
];

const inputClass = cn(
  ctl,
  "border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 shadow-xs",
);

const selectTriggerClass = cn(
  triggerCtl,
  "w-full border-slate-300 bg-white text-slate-900 shadow-xs",
);

// Local YYYY-MM-DD (avoids UTC shift in Eastern time)
function toLocalDateStr(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(baseStr: string | null, days: number) {
  // Noon local avoids DST midnight edge cases
  const base = baseStr ? new Date(`${baseStr}T12:00:00`) : new Date();
  base.setDate(base.getDate() + days);
  return toLocalDateStr(base);
}

function formatShortDate(dateStr: string) {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
  });
}

function QuickPill({
  active,
  disabled,
  onClick,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-8",
        active
          ? "border-slate-900 bg-slate-900 text-white shadow-xs"
          : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900",
      )}
    >
      {children}
    </button>
  );
}

type CreateJobDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: JobFormOptions["clients"];
  contractors: JobFormOptions["contractors"];
  onCreated?: (id: string) => void;
};

export function CreateJobDialog({
  open,
  onOpenChange,
  clients,
  contractors,
  onCreated,
}: CreateJobDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  const [clientId, setClientId] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("LEAD");

  // Schedule: "" = TBD
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  // Progressive disclosure (matching job-info-step.tsx)
  const [addressOpen, setAddressOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);

  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("ON");
  const [postalCode, setPostalCode] = useState("");
  const [selectedCrew, setSelectedCrew] = useState<string[]>([]);

  const today = useMemo(() => toLocalDateStr(new Date()), []);
  const tomorrow = useMemo(() => addDays(null, 1), []);

  const clientItems = useMemo(
    () =>
      clients.map((c) => ({
        value: c.id,
        label: c.company ? `${c.name} (${c.company})` : c.name,
      })),
    [clients],
  );

  const resetForm = () => {
    formRef.current?.reset();
    setClientId(null);
    setStatus("LEAD");
    setStartDate("");
    setEndDate("");
    setShowStartPicker(false);
    setShowEndPicker(false);
    setAddressOpen(false);
    setNotesOpen(false);
    setAddress("");
    setCity("");
    setProvince("ON");
    setPostalCode("");
    setSelectedCrew([]);
    setError(null);
    setFieldErrors({});
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) resetForm();
    onOpenChange(next);
  };

  const handleClientChange = (id: string | null) => {
    setClientId(id);
    if (!id) return;
    const client = clients.find((c) => c.id === id);
    if (client && !address && !city) {
      setAddress(client.address ?? "");
      setCity(client.city ?? "");
      setProvince(client.province || "ON");
      setPostalCode(client.postalCode ?? "");
    }
  };

  const toggleCrew = (id: string) => {
    setSelectedCrew((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    const res = await createJob(new FormData(e.currentTarget));
    setSubmitting(false);

    if (res.status === "error") {
      setError(res.message);
      setFieldErrors(res.fieldErrors ?? {});
      return;
    }

    resetForm();
    onOpenChange(false);
    onCreated?.(res.id);
  };

  const addressSummary = [address, city].filter(Boolean).join(", ");

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden bg-slate-50 p-0 max-sm:top-auto max-sm:right-0 max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-2xl max-sm:rounded-b-none sm:max-h-[85dvh] sm:max-w-xl">
        <DialogHeader className="shrink-0 border-b border-slate-200 bg-white px-4 pt-5 pb-3.5 text-left sm:px-6">
          <DialogTitle className="text-slate-900">New job</DialogTitle>
          <DialogDescription className="text-slate-600">
            Create a job for an existing client and optionally assign crew.
          </DialogDescription>
        </DialogHeader>

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          {/* Hidden values so FormData always receives TBD ("") and crew IDs */}
          <input type="hidden" name="startDate" value={startDate} />
          <input type="hidden" name="endDate" value={endDate} />
          {!addressOpen && (
            <>
              <input type="hidden" name="address" value={address} />
              <input type="hidden" name="city" value={city} />
              <input type="hidden" name="province" value={province} />
              <input type="hidden" name="postalCode" value={postalCode} />
            </>
          )}
          {selectedCrew.map((id) => (
            <input key={id} type="hidden" name="contractorIds" value={id} />
          ))}

          <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:space-y-5 sm:px-6 sm:py-5">
            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            <Field
              name="job-title"
              title="Job title *"
              error={fieldErrors.title?.[0]}
            >
              <Input
                id="job-title"
                name="title"
                required
                autoCapitalize="sentences"
                enterKeyHint="next"
                placeholder="e.g. Basement Framing & Drywall"
                className={inputClass}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                name="job-client"
                title="Client *"
                error={fieldErrors.clientId?.[0]}
              >
                <Select
                  name="clientId"
                  items={clientItems}
                  value={clientId}
                  onValueChange={handleClientChange}
                >
                  <SelectTrigger id="job-client" className={selectTriggerClass}>
                    <SelectValue placeholder="Select client…" />
                  </SelectTrigger>
                  <SelectContent>
                    {clientItems.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {clients.length === 0 && (
                  <p className="text-xs text-slate-500">
                    Add a client first before creating a job.
                  </p>
                )}
              </Field>

              <Field name="job-status" title="Status">
                <Select
                  name="status"
                  items={JOB_STATUSES}
                  value={status}
                  onValueChange={(v) => v && setStatus(v)}
                >
                  <SelectTrigger id="job-status" className={selectTriggerClass}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {JOB_STATUSES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field
              name="job-price"
              title="Quoted price ($)"
              optional
              error={fieldErrors.quotedPrice?.[0]}
            >
              <Input
                id="job-price"
                name="quotedPrice"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="Leave blank if TBD"
                enterKeyHint="next"
                className={inputClass}
              />
            </Field>

            {/* Quick Start / End schedule buttons */}
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium text-slate-900">
                    Start date
                  </Label>
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-xs font-medium",
                      startDate
                        ? "bg-slate-100 text-slate-800"
                        : "bg-slate-100 text-slate-500",
                    )}
                  >
                    {startDate ? formatShortDate(startDate) : "TBD"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <QuickPill
                    active={!startDate && !showStartPicker}
                    onClick={() => {
                      setStartDate("");
                      setShowStartPicker(false);
                    }}
                  >
                    TBD
                  </QuickPill>
                  <QuickPill
                    active={startDate === today}
                    onClick={() => {
                      setStartDate(today);
                      setShowStartPicker(false);
                    }}
                  >
                    Today
                  </QuickPill>
                  <QuickPill
                    active={startDate === tomorrow}
                    onClick={() => {
                      setStartDate(tomorrow);
                      setShowStartPicker(false);
                    }}
                  >
                    Tomorrow
                  </QuickPill>
                  <QuickPill
                    active={
                      showStartPicker ||
                      (!!startDate &&
                        startDate !== today &&
                        startDate !== tomorrow)
                    }
                    onClick={() => setShowStartPicker((v) => !v)}
                  >
                    <Calendar className="size-3.5" />
                    Pick date
                  </QuickPill>
                </div>
                {showStartPicker && (
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      const next = e.target.value;
                      setStartDate(next);
                      if (endDate && next && endDate < next) setEndDate(next);
                    }}
                    className={cn(inputClass, "mt-2 w-full min-w-0")}
                  />
                )}
                {fieldErrors.startDate?.[0] && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.startDate[0]}
                  </p>
                )}
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-3.5">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium text-slate-900">
                    End date
                  </Label>
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-xs font-medium",
                      endDate
                        ? "bg-slate-100 text-slate-800"
                        : "bg-slate-100 text-slate-500",
                    )}
                  >
                    {endDate ? formatShortDate(endDate) : "TBD"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <QuickPill
                    active={!endDate && !showEndPicker}
                    onClick={() => {
                      setEndDate("");
                      setShowEndPicker(false);
                    }}
                  >
                    TBD
                  </QuickPill>
                  <QuickPill
                    disabled={!startDate}
                    active={!!startDate && endDate === startDate}
                    onClick={() => {
                      setEndDate(startDate);
                      setShowEndPicker(false);
                    }}
                  >
                    Same day
                  </QuickPill>
                  <QuickPill
                    disabled={!startDate}
                    active={!!startDate && endDate === addDays(startDate, 3)}
                    onClick={() => {
                      setEndDate(addDays(startDate, 3));
                      setShowEndPicker(false);
                    }}
                  >
                    +3 days
                  </QuickPill>
                  <QuickPill
                    disabled={!startDate}
                    active={!!startDate && endDate === addDays(startDate, 7)}
                    onClick={() => {
                      setEndDate(addDays(startDate, 7));
                      setShowEndPicker(false);
                    }}
                  >
                    +1 week
                  </QuickPill>
                  <QuickPill
                    active={showEndPicker}
                    onClick={() => setShowEndPicker((v) => !v)}
                  >
                    <Calendar className="size-3.5" />
                    Pick date
                  </QuickPill>
                </div>
                {showEndPicker && (
                  <Input
                    type="date"
                    min={startDate || undefined}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className={cn(inputClass, "mt-2 w-full min-w-0")}
                  />
                )}
                {fieldErrors.endDate?.[0] && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.endDate[0]}
                  </p>
                )}
              </div>
            </div>

            {/* Assign crew — always visible when contractors exist, GC company name only */}
            {contractors.length > 0 && (
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium text-slate-900">
                    Assign crew
                  </Label>
                  <span className="text-xs text-slate-500">
                    {selectedCrew.length > 0
                      ? `${selectedCrew.length} selected`
                      : "Optional"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {contractors.map((c) => {
                    const active = selectedCrew.includes(c.id);
                    const label = c.company?.trim() || c.name;
                    return (
                      <QuickPill
                        key={c.id}
                        active={active}
                        onClick={() => toggleCrew(c.id)}
                      >
                        {label}
                      </QuickPill>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Job site address — same toggle pattern as job-info-step.tsx */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                {addressOpen ? (
                  <>
                    <p className="text-sm font-medium text-slate-900">
                      Job site
                      <span className="font-normal text-slate-500">
                        {" "}
                        · optional
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setAddressOpen(false)}
                      aria-expanded={addressOpen}
                      className="rounded-sm text-xs font-medium text-slate-600 underline underline-offset-4 outline-none hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      Hide address
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddressOpen(true)}
                    aria-expanded={addressOpen}
                    className="rounded-sm text-left text-xs font-medium text-slate-600 underline underline-offset-4 outline-none hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    {addressSummary
                      ? `Job site: ${addressSummary} · Edit`
                      : "+ Add job site address (optional)"}
                  </button>
                )}
              </div>

              {addressOpen && (
                <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs animate-in fade-in duration-200 sm:p-4">
                  {open && (
                    <AddressSearch
                      onSelect={(a) => {
                        setAddress(a.street);
                        setCity(a.city);
                        setProvince(a.province || "ON");
                        setPostalCode(a.postalCode.toUpperCase());
                      }}
                    />
                  )}

                  <Field name="job-address" title="Street address">
                    <Input
                      id="job-address"
                      name="address"
                      autoComplete="street-address"
                      enterKeyHint="next"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className={inputClass}
                    />
                  </Field>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                    <div className="col-span-2 sm:col-span-1">
                      <Field name="job-city" title="City">
                        <Input
                          id="job-city"
                          name="city"
                          autoComplete="address-level2"
                          enterKeyHint="next"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className={inputClass}
                        />
                      </Field>
                    </div>
                    <Field name="job-province" title="Province">
                      <Input
                        id="job-province"
                        name="province"
                        autoComplete="address-level1"
                        autoCapitalize="characters"
                        enterKeyHint="next"
                        value={province}
                        onChange={(e) => setProvince(e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                    <Field name="job-postalCode" title="Postal code">
                      <Input
                        id="job-postalCode"
                        name="postalCode"
                        placeholder="A1A 1A1"
                        autoComplete="postal-code"
                        autoCapitalize="characters"
                        autoCorrect="off"
                        spellCheck={false}
                        enterKeyHint="next"
                        value={postalCode}
                        onChange={(e) =>
                          setPostalCode(e.target.value.toUpperCase())
                        }
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </div>
              )}
            </div>

            {/* Scope / description — collapsible card matching job-info-step.tsx */}
            {/* <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
              <button
                type="button"
                onClick={() => setNotesOpen((v) => !v)}
                aria-expanded={notesOpen}
                className="flex min-h-12 w-full items-center justify-between rounded-xl px-4 text-sm font-medium text-slate-900 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span>
                  Scope / description
                  <span className="font-normal text-slate-500">
                    {" "}
                    · optional
                  </span>
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 text-slate-500 transition-transform duration-200",
                    notesOpen && "rotate-180",
                  )}
                />
              </button>

              <div
                className={cn(
                  "border-t border-slate-200 p-4",
                  !notesOpen && "hidden",
                )}
              >
                <Textarea
                  id="job-description"
                  name="description"
                  rows={3}
                  placeholder="Ceiling height, finish level, materials, special notes…"
                  className="border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 shadow-xs sm:text-sm"
                />
              </div>
            </div> */}
          </div>

          <DialogFooter className="m-0 shrink-0 flex-row gap-2 rounded-none border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_-6px_rgba(15,23,42,0.08)] sm:justify-end sm:px-6 sm:py-4 sm:shadow-none">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
              className="h-11 flex-1 border-slate-300 bg-white text-slate-900 hover:bg-slate-50 sm:h-9 sm:flex-none"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || clients.length === 0}
              className="h-11 flex-1 sm:h-9 sm:flex-none"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Create job"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}