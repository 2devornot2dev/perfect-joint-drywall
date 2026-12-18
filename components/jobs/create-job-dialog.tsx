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
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>New job</DialogTitle>
          <DialogDescription>
            Create a job for an existing client and optionally assign crew.
          </DialogDescription>
        </DialogHeader>

        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          {selectedCrew.map((id) => (
            <input key={id} type="hidden" name="contractorIds" value={id} />
          ))}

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
              placeholder="e.g. Basement Framing & Drywall"
            />
            {fieldErrors.title?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="job-client">Client *</Label>
              <select
                id="job-client"
                name="clientId"
                required
                value={clientId}
                onChange={(e) => handleClientChange(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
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
              {fieldErrors.clientId?.[0] && (
                <p className="text-xs text-destructive">
                  {fieldErrors.clientId[0]}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="job-status">Status</Label>
              <select
                id="job-status"
                name="status"
                defaultValue="LEAD"
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <option value="LEAD">Lead</option>
                <option value="QUOTED">Quoted</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="job-price">Quoted price ($)</Label>
              <Input
                id="job-price"
                name="quotedPrice"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="8500"
              />
              {fieldErrors.quotedPrice?.[0] && (
                <p className="text-xs text-destructive">
                  {fieldErrors.quotedPrice[0]}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-start">Start date</Label>
              <Input id="job-start" name="startDate" type="date" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-end">End date</Label>
              <Input id="job-end" name="endDate" type="date" />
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
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="job-city">City</Label>
              <Input
                id="job-city"
                name="city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-province">Province</Label>
              <Input
                id="job-province"
                name="province"
                value={province}
                onChange={(e) => setProvince(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-postalCode">Postal code</Label>
              <Input
                id="job-postalCode"
                name="postalCode"
                placeholder="A1A 1A1"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value.toUpperCase())}
              />
            </div>
          </div>

          {/* Optional crew chips */}
          {contractors.length > 0 && (
            <div className="space-y-2">
              <Label>Assign crew (optional)</Label>
              <div className="flex flex-wrap gap-2">
                {contractors.map((c) => {
                  const active = selectedCrew.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleCrew(c.id)}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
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
            />
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || clients.length === 0}>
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