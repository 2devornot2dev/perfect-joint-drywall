// components/quotes/quote-form-ui.tsx
"use client";

import { AlertCircle, Check } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type Errors = Record<string, string | undefined>;

// 16px text on mobile prevents iOS Safari's zoom-on-focus; tall tap targets.
export const ctl = "h-12 text-base md:h-10 md:text-sm";
export const triggerCtl =
  "w-full h-12 text-base data-[size=default]:h-12 md:h-10 md:text-sm md:data-[size=default]:h-10";

export function ErrorText({ id, error }: { id?: string; error?: string }) {
  if (!error) return null;
  return (
    <p
      id={id}
      role="alert"
      className="flex items-center gap-1.5 text-[13px] text-destructive animate-in fade-in slide-in-from-top-1 duration-200"
    >
      <AlertCircle className="size-3.5 shrink-0" />
      {error}
    </p>
  );
}

export function Field({
  name,
  title,
  optional,
  error,
  hint,
  children,
}: {
  name: string;
  title: string;
  optional?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name} className="text-sm font-medium">
        {title}
        {optional && (
          <span className="font-normal text-muted-foreground"> · optional</span>
        )}
      </Label>
      {children}
      {hint && !error && (
        <p className="text-[13px] text-muted-foreground">{hint}</p>
      )}
      <ErrorText id={`${name}-error`} error={error} />
    </div>
  );
}

export function Group({
  title,
  hint,
  error,
  invalid,
  children,
}: {
  title: string;
  hint?: string;
  error?: string;
  invalid?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className="space-y-2.5"
      role="group"
      aria-label={title}
      aria-invalid={invalid}
    >
      <p className="text-sm font-medium">{title}</p>
      {children}
      {hint && !error && (
        <p className="text-[13px] text-muted-foreground">{hint}</p>
      )}
      <ErrorText error={error} />
    </div>
  );
}

export function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex min-h-12 items-center justify-center rounded-xl border px-3 py-2.5 text-center text-sm font-medium",
        "transition-all duration-150 active:scale-[0.97] outline-none",
        "focus-visible:ring-3 focus-visible:ring-ring/50",
        selected
          ? "border-primary bg-primary/5 text-foreground ring-1 ring-primary"
          : "border-input bg-background text-foreground/80 hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

export function WorkCard({
  selected,
  title,
  hint,
  onClick,
}: {
  selected: boolean;
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "relative flex min-h-24 flex-col items-start justify-end gap-0.5 rounded-xl border p-4 text-left",
        "transition-all duration-150 active:scale-[0.97] outline-none",
        "focus-visible:ring-3 focus-visible:ring-ring/50",
        selected
          ? "border-primary bg-primary/5 ring-1 ring-primary"
          : "border-input bg-background hover:bg-muted",
      )}
    >
      <span
        className={cn(
          "absolute right-3 top-3 flex size-5 items-center justify-center rounded-full border transition-all",
          selected
            ? "border-primary bg-primary text-primary-foreground"
            : "border-input",
        )}
      >
        <Check
          className={cn(
            "size-3 transition-opacity",
            selected ? "opacity-100" : "opacity-0",
          )}
          strokeWidth={3}
        />
      </span>
      <span className="text-base font-semibold">{title}</span>
      <span className="text-[13px] leading-snug text-muted-foreground">
        {hint}
      </span>
    </button>
  );
}