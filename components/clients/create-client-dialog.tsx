// components/clients/create-client-dialog.tsx
"use client";

import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";

import { createClient } from "@/lib/actions/client-actions";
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

type CreateClientDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (id: string) => void;
};

export function CreateClientDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateClientDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  // Controlled address fields so Google Places can fill them
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("ON");
  const [postalCode, setPostalCode] = useState("");

  const resetForm = () => {
    formRef.current?.reset();
    setAddress("");
    setCity("");
    setProvince("ON");
    setPostalCode("");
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

    const res = await createClient(new FormData(e.currentTarget));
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
      <DialogContent
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 max-sm:top-auto max-sm:right-0 max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-2xl max-sm:rounded-b-none sm:max-h-[85dvh] sm:max-w-lg"
      >
        <DialogHeader className="shrink-0 border-b px-4 pt-5 pb-3 text-left sm:px-6">
          <DialogTitle>New client</DialogTitle>
          <DialogDescription>
            Add a client to your directory so you can attach jobs and quotes.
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
                <Label htmlFor="client-name">Name *</Label>
                <Input
                  id="client-name"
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
                <Label htmlFor="client-company">Company</Label>
                <Input
                  id="client-company"
                  name="company"
                  autoComplete="organization"
                  enterKeyHint="next"
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="client-email">Email</Label>
                <Input
                  id="client-email"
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
              <div className="space-y-1.5">
                <Label htmlFor="client-phone">Phone</Label>
                <Input
                  id="client-phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="(416) 555-1234"
                  enterKeyHint="next"
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
              </div>
            </div>

            {/* Google Places lookup — mounts only when dialog is open */}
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
              <Label htmlFor="client-address">Street address</Label>
              <Input
                id="client-address"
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
                <Label htmlFor="client-city">City</Label>
                <Input
                  id="client-city"
                  name="city"
                  autoComplete="address-level2"
                  enterKeyHint="next"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-11 text-base sm:h-9 sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="client-province">Province</Label>
                <Input
                  id="client-province"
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
                <Label htmlFor="client-postalCode">Postal code</Label>
                <Input
                  id="client-postalCode"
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

            <div className="space-y-1.5">
              <Label htmlFor="client-notes">Notes</Label>
              <Textarea
                id="client-notes"
                name="notes"
                rows={3}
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
                "Save client"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}