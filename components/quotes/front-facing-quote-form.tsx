// components/quotes/front-facing-quote-form.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";

import { saveQuotePreview } from "@/lib/actions/upstash-actions";
import {
  contactSchema,
  parseQuoteFormData,
  quoteSchema,
  toFieldErrors,
  type QuoteInput,
} from "@/lib/schemas/quote-schema";
import { cn } from "@/lib/utils";

import { Logo } from "@/components/misc/logo";
import { Button } from "@/components/ui/button";

import { JobInfoStep } from "./job-info-step";
import { type Errors } from "./quote-form-ui";
import { UserInfoStep } from "./user-info-step";

const CONTACT_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "companyName",
];
const ADDRESS_FIELDS = ["address", "city", "province", "postalCode"];
const MORE_FIELDS = [
  "projectType",
  "approxSqFt",
  "ceilingHeight",
  "materials",
  "framingDetails",
  "details",
];
const FIELD_NAMES = Object.keys(quoteSchema.shape);

const firstMessages = (fe: Record<string, string[] | undefined>): Errors =>
  Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v?.[0]]));

function StepProgress({
  step,
  compact = false,
}: {
  step: 1 | 2;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "space-y-1.5" : "space-y-2"}>
      <div
        className={cn(
          "flex items-center justify-between font-medium text-muted-foreground",
          compact ? "text-[11px]" : "text-xs",
        )}
      >
        <span>Step {step} of 2</span>
        <span>{step === 1 ? "Your info" : "The job"}</span>
      </div>
      <div
        className="flex gap-2"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={2}
        aria-valuenow={step}
      >
        {[1, 2].map((n) => (
          <div
            key={n}
            className={cn(
              "flex-1 overflow-hidden rounded-full bg-muted",
              compact ? "h-1" : "h-1.5",
            )}
          >
            <div
              className={cn(
                "h-full rounded-full bg-primary transition-all duration-500 ease-out",
                step >= n ? "w-full" : "w-0",
              )}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

type FrontFacingQuoteFormProps = {
  previewId: string;
  initialData?: QuoteInput;
};

export function FrontFacingQuoteForm({
  previewId,
  initialData,
}: FrontFacingQuoteFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [preparing, setPreparing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [focusTick, setFocusTick] = useState(0);

  const [addressOpen, setAddressOpen] = useState(
    Boolean(
      initialData?.address || initialData?.city || initialData?.postalCode,
    ),
  );
  const [moreOpen, setMoreOpen] = useState(
    Boolean(
      initialData?.projectType ||
        initialData?.approxSqFt ||
        initialData?.ceilingHeight ||
        initialData?.framingDetails ||
        initialData?.details,
    ),
  );

  // Controlled values (hydrated from Redis when returning to edit)
  const [phone, setPhone] = useState(initialData?.phone ?? "");
  const [address, setAddress] = useState(initialData?.address ?? "");
  const [city, setCity] = useState(initialData?.city ?? "");
  const [province, setProvince] = useState(initialData?.province || "ON");
  const [postalCode, setPostalCode] = useState(initialData?.postalCode ?? "");
  const [workTypes, setWorkTypes] = useState<string[]>(
    initialData?.workTypes ?? [],
  );
  const [budget, setBudget] = useState<string | null>(
    initialData?.budget ?? null,
  );
  const [timeline, setTimeline] = useState<string>(
    initialData?.timeline || "FLEXIBLE",
  );
  const [drywallFinish, setDrywallFinish] = useState<string | null>(
    initialData?.drywallFinish || "UNSURE",
  );
  const [projectType, setProjectType] = useState<string | null>(
    initialData?.projectType || null,
  );
  const [materials, setMaterials] = useState<string | null>(
    initialData?.materials || "UNSURE",
  );

  const defaults: Record<string, string> = {
    firstName: initialData?.firstName ?? "",
    lastName: initialData?.lastName ?? "",
    email: initialData?.email ?? "",
    companyName: initialData?.companyName ?? "",
    approxSqFt: initialData?.approxSqFt ?? "",
    ceilingHeight: initialData?.ceilingHeight ?? "",
    framingDetails: initialData?.framingDetails ?? "",
    details: initialData?.details ?? "",
  };

  // ── Move focus / scroll to the first invalid control
  useEffect(() => {
    if (!focusTick) return;
    const raf = requestAnimationFrame(() => {
      const el = formRef.current?.querySelector<HTMLElement>(
        '[aria-invalid="true"]',
      );
      if (!el) return;
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      if (el.matches("input, textarea, button")) {
        el.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [focusTick]);

  // ── Validation helpers
  const collect = (overrides: Record<string, unknown> = {}) => ({
    ...parseQuoteFormData(new FormData(formRef.current!)),
    workTypes,
    budget: budget ?? "",
    ...overrides,
  });

  const validateField = (name: string, overrides?: Record<string, unknown>) => {
    const res = quoteSchema.safeParse(collect(overrides));
    const msg = res.success ? undefined : toFieldErrors(res.error)[name]?.[0];
    setErrors((p) => (p[name] === msg ? p : { ...p, [name]: msg }));
  };

  const scrollToTop = () =>
    requestAnimationFrame(() =>
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );

  const goNext = () => {
    const res = contactSchema.safeParse(collect());
    const msgs = res.success ? {} : firstMessages(toFieldErrors(res.error));
    setErrors((p) => ({
      ...p,
      ...Object.fromEntries(CONTACT_FIELDS.map((f) => [f, msgs[f]])),
    }));
    if (!res.success) {
      setFocusTick((t) => t + 1);
      return;
    }
    setStep(2);
    scrollToTop();
  };

  const goBack = () => {
    setStep(1);
    scrollToTop();
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (preparing) return;

    if (step === 1) {
      goNext();
      return;
    }

    const res = quoteSchema.safeParse(collect());
    if (!res.success) {
      const msgs = firstMessages(toFieldErrors(res.error));
      setErrors(msgs);
      if (CONTACT_FIELDS.some((f) => msgs[f])) setStep(1);
      if (ADDRESS_FIELDS.some((f) => msgs[f])) setAddressOpen(true);
      if (MORE_FIELDS.some((f) => msgs[f])) setMoreOpen(true);
      setFocusTick((t) => t + 1);
      return;
    }

    setServerError(null);
    setPreparing(true);

    const formData = new FormData(formRef.current!);
    const [result] = await Promise.all([
      saveQuotePreview(previewId, formData),
      new Promise((r) => setTimeout(r, 2500)),
    ]);

    if (result.status === "error") {
      setPreparing(false);
      setServerError(result.message);
      if (result.fieldErrors) {
        const msgs = firstMessages(result.fieldErrors);
        setErrors(msgs);
        if (CONTACT_FIELDS.some((f) => msgs[f])) setStep(1);
        if (ADDRESS_FIELDS.some((f) => msgs[f])) setAddressOpen(true);
        if (MORE_FIELDS.some((f) => msgs[f])) setMoreOpen(true);
        setFocusTick((t) => t + 1);
      }
      return;
    }

    // Keep spinner up while Next.js navigates to the preview page
    router.push(`/quote/t/${result.previewId}`);
  };

  // Validate a field when it loses focus; once it has an error, re-validate live.
  const nameOf = (t: EventTarget) => {
    const n = (t as HTMLInputElement).name;
    return n && FIELD_NAMES.includes(n) ? n : null;
  };
  const onBlur = (e: React.FocusEvent<HTMLFormElement>) => {
    const n = nameOf(e.target);
    if (n) validateField(n);
  };
  const onChange = (e: React.ChangeEvent<HTMLFormElement>) => {
    const n = nameOf(e.target);
    if (n && errors[n]) validateField(n);
  };

  const toggleWork = (value: string) => {
    const next = workTypes.includes(value)
      ? workTypes.filter((x) => x !== value)
      : [...workTypes, value];
    setWorkTypes(next);
    if (errors.workTypes) validateField("workTypes", { workTypes: next });
  };

  const pickBudget = (value: string) => {
    setBudget(value);
    if (errors.budget) validateField("budget", { budget: value });
  };

  return (
    <>
      {preparing && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background/90 px-6 text-center backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Loader2 className="size-7 animate-spin" />
          </div>
          <div className="space-y-1">
            <p className="text-lg font-semibold">
              Putting your quote together…
            </p>
            <p className="text-sm text-muted-foreground">
              Reviewing your project details
            </p>
          </div>
        </div>
      )}

      <form
        ref={formRef}
        onSubmit={onSubmit}
        onBlur={onBlur}
        onChange={onChange}
        // Extra bottom padding on mobile so users can scroll cleanly past the fixed bottom bar
        className="scroll-mt-4 space-y-6 pb-36 md:pb-6"
        noValidate
      >
        {/* Honeypot: hidden from humans */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          className="hidden"
        />

        {/* Values from custom controls (chips / cards) */}
        {workTypes.map((w) => (
          <input key={w} type="hidden" name="workTypes" value={w} />
        ))}
        <input type="hidden" name="budget" value={budget ?? ""} />
        <input type="hidden" name="timeline" value={timeline} />

        {/* ── Header (progress bar shows at top on desktop, moves to bottom dock on mobile) */}
        <header className="space-y-4">
          <Logo variant="noBg" size="md" circular priority className="mx-auto" />
          <div className="hidden md:block">
            <StepProgress step={step} />
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              {step === 1
                ? "Let\u2019s start with you"
                : "Tell us about the job"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {step === 1
                ? "So we know who to send your quote to."
                : "A few quick taps and you\u2019re done."}
            </p>
          </div>
        </header>

        {serverError && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
          >
            {serverError}
          </p>
        )}

        <UserInfoStep
          visible={step === 1}
          defaults={defaults}
          errors={errors}
          phone={phone}
          onPhoneChange={setPhone}
        />

        <JobInfoStep
          visible={step === 2}
          defaults={defaults}
          errors={errors}
          workTypes={workTypes}
          onToggleWork={toggleWork}
          budget={budget}
          onPickBudget={pickBudget}
          timeline={timeline}
          onTimelineChange={setTimeline}
          drywallFinish={drywallFinish}
          onDrywallFinishChange={setDrywallFinish}
          projectType={projectType}
          onProjectTypeChange={setProjectType}
          materials={materials}
          onMaterialsChange={setMaterials}
          addressOpen={addressOpen}
          onToggleAddress={() => setAddressOpen((o) => !o)}
          address={address}
          onAddressChange={setAddress}
          city={city}
          onCityChange={setCity}
          province={province}
          onProvinceChange={setProvince}
          postalCode={postalCode}
          onPostalCodeChange={setPostalCode}
          moreOpen={moreOpen}
          onToggleMore={() => setMoreOpen((o) => !o)}
        />

        {/* ── Bottom dock: fixed with compact progress bar on mobile, sticky on desktop */}
        <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/90 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur supports-[backdrop-filter]:bg-background/75 md:sticky md:inset-x-auto md:bottom-0 md:-mx-4 md:pt-3">
          <div className="mx-auto max-w-2xl space-y-2.5 md:max-w-none md:space-y-0">
            <div className="md:hidden">
              <StepProgress step={step} compact />
            </div>

            <div className="flex gap-3">
              {step === 2 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={goBack}
                  disabled={preparing}
                  className="inline-flex h-12 items-center gap-2 px-4 text-base"
                >
                  <ArrowLeft className="size-4 shrink-0" />
                  <span>Back</span>
                </Button>
              )}
              {/* key remounts the button so a double-tap on "Continue" can't submit */}
              <Button
                key={step}
                type="submit"
                disabled={preparing}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 text-base"
              >
                {step === 1 ? (
                  <>
                    <span>Continue</span>
                    <ArrowRight className="size-4 shrink-0" />
                  </>
                ) : preparing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Preparing…</span>
                  </>
                ) : (
                  "Preview quote"
                )}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </>
  );
}