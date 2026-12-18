// components/contractors/create-contractor-dialog.tsx
"use client";

import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";

import { createContractor } from "@/lib/actions/contractor-actions";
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

const TRADE_SUGGESTIONS = [
  "Drywall Hanging",
  "Taping & Mudding",
  "Framing",
  "Level 5 / Skim Coat",
  "Insulation",
  "General Carpentry",
];

type CreateContractorDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (id: string) => void;
};

export function CreateContractorDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateContractorDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  const resetForm = () => {
    formRef.current?.reset();
    setError(null);
    setFieldErrors({});
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) resetForm();
    onOpenChange(next);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(null);
    setFieldErrors({});

    const res = await createContractor(new FormData(e.currentTarget));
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
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New contractor</DialogTitle>
          <DialogDescription>
            Add a crew member or subcontractor so you can assign them to jobs.
          </DialogDescription>
        </DialogHeader>

        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contractor-name">Name *</Label>
              <Input id="contractor-name" name="name" required />
              {fieldErrors.name?.[0] && (
                <p className="text-xs text-destructive">{fieldErrors.name[0]}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contractor-company">Company</Label>
              <Input id="contractor-company" name="company" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contractor-trade">Trade</Label>
              <Input
                id="contractor-trade"
                name="trade"
                list="trade-suggestions"
                placeholder="e.g. Taping & Mudding"
              />
              <datalist id="trade-suggestions">
                {TRADE_SUGGESTIONS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contractor-rate">Hourly rate ($/hr)</Label>
              <Input
                id="contractor-rate"
                name="hourlyRate"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="45.00"
              />
              {fieldErrors.hourlyRate?.[0] && (
                <p className="text-xs text-destructive">
                  {fieldErrors.hourlyRate[0]}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contractor-phone">Phone</Label>
              <Input
                id="contractor-phone"
                name="phone"
                type="tel"
                placeholder="(416) 555-1234"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contractor-email">Email</Label>
              <Input id="contractor-email" name="email" type="email" />
              {fieldErrors.email?.[0] && (
                <p className="text-xs text-destructive">
                  {fieldErrors.email[0]}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="contractor-notes">Notes</Label>
            <Textarea
              id="contractor-notes"
              name="notes"
              rows={3}
              placeholder="WSIB, tools, availability, reliability notes…"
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
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save contractor"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}