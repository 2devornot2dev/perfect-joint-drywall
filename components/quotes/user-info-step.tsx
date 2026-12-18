// components/quotes/user-info-step.tsx
"use client";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Field, ctl, type Errors } from "./quote-form-ui";

function formatPhone(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("1")) d = d.slice(1);
  d = d.slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

type UserInfoStepProps = {
  visible: boolean;
  defaults: Record<string, string>;
  errors: Errors;
  phone: string;
  onPhoneChange: (value: string) => void;
};

export function UserInfoStep({
  visible,
  defaults,
  errors,
  phone,
  onPhoneChange,
}: UserInfoStepProps) {
  return (
    <section
      className={cn(
        "space-y-5 animate-in fade-in slide-in-from-left-4 duration-300",
        !visible && "hidden",
      )}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Field name="firstName" title="First name" error={errors.firstName}>
          <Input
            id="firstName"
            name="firstName"
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="next"
            defaultValue={defaults.firstName}
            aria-invalid={!!errors.firstName}
            className={ctl}
          />
        </Field>
        <Field name="lastName" title="Last name" error={errors.lastName}>
          <Input
            id="lastName"
            name="lastName"
            autoComplete="family-name"
            autoCapitalize="words"
            enterKeyHint="next"
            defaultValue={defaults.lastName}
            aria-invalid={!!errors.lastName}
            className={ctl}
          />
        </Field>
      </div>

      <Field name="email" title="Email" error={errors.email}>
        <Input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          placeholder="name@example.com"
          defaultValue={defaults.email}
          aria-invalid={!!errors.email}
          className={ctl}
        />
      </Field>

      <Field name="phone" title="Phone" error={errors.phone}>
        <Input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          enterKeyHint="next"
          placeholder="(416) 555-1234"
          value={phone}
          onChange={(e) => onPhoneChange(formatPhone(e.target.value))}
          aria-invalid={!!errors.phone}
          className={ctl}
        />
      </Field>

      <Field
        name="companyName"
        title="Company"
        optional
        error={errors.companyName}
      >
        <Input
          id="companyName"
          name="companyName"
          autoComplete="organization"
          autoCapitalize="words"
          enterKeyHint="done"
          defaultValue={defaults.companyName}
          aria-invalid={!!errors.companyName}
          className={ctl}
        />
      </Field>
    </section>
  );
}