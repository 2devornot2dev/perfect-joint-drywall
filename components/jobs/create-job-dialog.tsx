// components/jobs/create-job-dialog.tsx
"use client";

import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";

import { createJob, type JobFormOptions } from "@/lib/actions/job-actions";
import { AddressSearch } from "@/components/quotes/address-search";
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type CreateJobDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: JobFormOptions["clients"];
  contractors: JobFormOptions["contractors"];
  onCreated?: (id: string) => void;
};

const SELECT_CLASSES =
  "flex h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 py-1 text-base shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:h-9 sm:text-sm";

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

  const [clientId, setClientId] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("ON");
  const [postalCode, setPostalCode] = useState("");
  const [selectedCrew, setSelectedCrew] = useState<string[]>([]);

  const resetForm = () => {
    formRef.current?.reset();
    setClientId("");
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

  const handleClientChange = (id: string) => {
    setClientId(id);
    // Auto-fill site from client's address if address fields are still empty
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

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 max-sm:top-auto max-sm:right-0 max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-2xl max-sm:rounded-b-none sm:max-h-[85dvh] sm:max-w-xl">
        <DialogHeader className="shrink-0 border-b px-4 pt-5 pb-3 text-left sm:px-6">
          <DialogTitle>New job</DialogTitle>
          <DialogDescription>
            Create a job for an existing client and optionally assign crew.
          </DialogDescription>
        </DialogHeader>

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          {selectedCrew.map((id) => (
            <input key={id} type="hidden" name="contractorIds" value={id} />
          ))}

          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:space-y-4 sm:px-6">
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="job-title">Job title *</Label>
              <Input
                id="job-title"
                name="title"
                required
                autoCapitalize="sentences"
                enterKeyHint="next"
                placeholder="e.g. Basement Framing & Drywall"
                className="h-11 text-base sm:h-9 sm:text-sm"
              />
              {fieldErrors.title?.[0] && (
                <p className="text-xs text-destructive">
                  {fieldErrors.title[0]}
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="job-client">Client *</Label>
                <select
                  id="job-client"
                  name="clientId"
                  required
                  value={clientId}
                  onChange={(e) => handleClientChange(e.target.value)}
                  className={SELECT_CLASSES}
                >
                  <option value="" disabled>
                    Select client…
                  </option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.company ? ` (${c.company})` : ""}
                    </option>
                  ))}
                </select>
                {clients.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Add a client first before creating a job.
                  </p>
                )}
                {fieldErrors.clientId?.[0] && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.clientId[0]}
                  </p>
                )}
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="job-status">Status</Label>
                <select
                  id="job-status"
                  name="status"
                  defaultValue="LEAD"
                  className={SELECT_CLASSES}
                >
                  <option value="LEAD">Lead</option>
                  <option value="QUOTED">Quoted</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              <div className="col-span-2 space-y-1.5 sm:col-span-1">
                <Label htmlFor="job-price">Quoted price ($)</Label>
                <Input
                  id="job-price"
                  name="quotedPrice"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  placeholder="8500"
                  enterKeyHint="next"
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
                {fieldErrors.quotedPrice?.[0] && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.quotedPrice[0]}
                  </p>
                )}
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="job-start">Start date</Label>
                <Input
                  id="job-start"
                  name="startDate"
                  type="date"
                  className="h-11 w-full min-w-0 text-base sm:h-9 sm:text-sm"
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="job-end">End date</Label>
                <Input
                  id="job-end"
                  name="endDate"
                  type="date"
                  className="h-11 w-full min-w-0 text-base sm:h-9 sm:text-sm"
                />
              </div>
            </div>

            {/* Google Places lookup */}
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

            <div className="space-y-1.5">
              <Label htmlFor="job-address">Job site address</Label>
              <Input
                id="job-address"
                name="address"
                autoComplete="street-address"
                enterKeyHint="next"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="h-11 text-base sm:h-9 sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              <div className="col-span-2 space-y-1.5 sm:col-span-1">
                <Label htmlFor="job-city">City</Label>
                <Input
                  id="job-city"
                  name="city"
                  autoComplete="address-level2"
                  enterKeyHint="next"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="job-province">Province</Label>
                <Input
                  id="job-province"
                  name="province"
                  autoComplete="address-level1"
                  autoCapitalize="characters"
                  enterKeyHint="next"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="job-postalCode">Postal code</Label>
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
                  onChange={(e) => setPostalCode(e.target.value.toUpperCase())}
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
              </div>
            </div>

            {/* Optional crew chips */}
            {contractors.length > 0 && (
              <div className="space-y-2">
                <Label>
                  Assign crew{" "}
                  <span className="font-normal text-muted-foreground">
                    {selectedCrew.length > 0
                      ? `(${selectedCrew.length} selected)`
                      : "(optional)"}
                  </span>
                </Label>
                <div className="flex flex-wrap gap-2">
                  {contractors.map((c) => {
                    const active = selectedCrew.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleCrew(c.id)}
                        className={cn(
                          "min-h-10 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors sm:min-h-0 sm:py-1.5",
                          active
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                        )}
                      >
                        {c.name}
                        {c.trade ? ` · ${c.trade}` : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="job-description">Scope / description</Label>
              <Textarea
                id="job-description"
                name="description"
                rows={3}
                placeholder="Ceiling height, finish level, materials, special notes…"
                className="text-base sm:text-sm"
              />
            </div>
          </div>

         <DialogFooter className="m-0 shrink-0 flex-row gap-2 rounded-none border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:justify-end sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
              className="h-11 flex-1 sm:h-9 sm:flex-none"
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