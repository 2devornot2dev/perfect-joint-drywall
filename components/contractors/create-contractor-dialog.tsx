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
  const [trade, setTrade] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  const resetForm = () => {
    formRef.current?.reset();
    setTrade("");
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
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 max-sm:top-auto max-sm:right-0 max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-2xl max-sm:rounded-b-none sm:max-h-[85dvh] sm:max-w-lg">
        <DialogHeader className="shrink-0 border-b px-4 pt-5 pb-3 text-left sm:px-6">
          <DialogTitle>New contractor</DialogTitle>
          <DialogDescription>
            Add a crew member or subcontractor so you can assign them to jobs.
          </DialogDescription>
        </DialogHeader>

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:space-y-4 sm:px-6">
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="contractor-name">Name *</Label>
                <Input
                  id="contractor-name"
                  name="name"
                  required
                  autoComplete="name"
                  autoCapitalize="words"
                  enterKeyHint="next"
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
                {fieldErrors.name?.[0] && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.name[0]}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contractor-company">Company</Label>
                <Input
                  id="contractor-company"
                  name="company"
                  autoComplete="organization"
                  enterKeyHint="next"
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contractor-trade">Trade</Label>
              <Input
                id="contractor-trade"
                name="trade"
                value={trade}
                onChange={(e) => setTrade(e.target.value)}
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="next"
                placeholder="e.g. Taping & Mudding"
                className="h-11 text-base sm:h-9 sm:text-sm"
              />
              {/* Horizontally scrollable on mobile, wraps cleanly on desktop */}
              <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pt-1 pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
                {TRADE_SUGGESTIONS.map((t) => {
                  const active = trade === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTrade(active ? "" : t)}
                      className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-muted/50 text-foreground hover:bg-muted"
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="contractor-phone">Phone</Label>
                <Input
                  id="contractor-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="(416) 555-1234"
                  enterKeyHint="next"
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contractor-email">Email</Label>
                <Input
                  id="contractor-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
                {fieldErrors.email?.[0] && (
                  <p className="text-xs text-destructive">
                    {fieldErrors.email[0]}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5 sm:max-w-[calc(50%-0.5rem)]">
              <Label htmlFor="contractor-rate">Hourly rate ($/hr)</Label>
              <Input
                id="contractor-rate"
                name="hourlyRate"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                placeholder="45.00"
                enterKeyHint="next"
                className="h-11 text-base sm:h-9 sm:text-sm"
              />
              {fieldErrors.hourlyRate?.[0] && (
                <p className="text-xs text-destructive">
                  {fieldErrors.hourlyRate[0]}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="contractor-notes">Notes</Label>
              <Textarea
                id="contractor-notes"
                name="notes"
                rows={3}
                placeholder="WSIB, tools, availability, reliability notes…"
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
              disabled={submitting}
              className="h-11 flex-1 sm:h-9 sm:flex-none"
            >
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