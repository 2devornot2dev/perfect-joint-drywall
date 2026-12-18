// components/quotes/job-info-step.tsx
"use client";

import { ChevronDown } from "lucide-react";

import {
  BUDGETS,
  DRYWALL_FINISHES,
  MATERIALS,
  PROJECT_TYPES,
  TIMELINES,
  WORK_TYPES,
} from "@/lib/schemas/quote-schema";
import { cn } from "@/lib/utils";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { AddressSearch } from "./address-search";
import {
  Chip,
  Field,
  Group,
  WorkCard,
  ctl,
  triggerCtl,
  type Errors,
} from "./quote-form-ui";

type JobInfoStepProps = {
  visible: boolean;
  defaults: Record<string, string>;
  errors: Errors;

  workTypes: string[];
  onToggleWork: (value: string) => void;

  budget: string | null;
  onPickBudget: (value: string) => void;

  timeline: string;
  onTimelineChange: (value: string) => void;

  drywallFinish: string | null;
  onDrywallFinishChange: (value: string | null) => void;

  projectType: string | null;
  onProjectTypeChange: (value: string | null) => void;

  materials: string | null;
  onMaterialsChange: (value: string | null) => void;

  addressOpen: boolean;
  onToggleAddress: () => void;
  address: string;
  onAddressChange: (value: string) => void;
  city: string;
  onCityChange: (value: string) => void;
  province: string;
  onProvinceChange: (value: string) => void;
  postalCode: string;
  onPostalCodeChange: (value: string) => void;

  moreOpen: boolean;
  onToggleMore: () => void;
};

export function JobInfoStep({
  visible,
  defaults,
  errors,
  workTypes,
  onToggleWork,
  budget,
  onPickBudget,
  timeline,
  onTimelineChange,
  drywallFinish,
  onDrywallFinishChange,
  projectType,
  onProjectTypeChange,
  materials,
  onMaterialsChange,
  addressOpen,
  onToggleAddress,
  address,
  onAddressChange,
  city,
  onCityChange,
  province,
  onProvinceChange,
  postalCode,
  onPostalCodeChange,
  moreOpen,
  onToggleMore,
}: JobInfoStepProps) {
  const showDrywall = workTypes.includes("DRYWALL");
  const showFraming = workTypes.includes("FRAMING");

  return (
    <section
      className={cn(
        "space-y-7 animate-in fade-in slide-in-from-right-4 duration-300",
        !visible && "hidden",
      )}
    >
      <Group
        title="What do you need?"
        hint="Pick one or both."
        error={errors.workTypes}
        invalid={!!errors.workTypes}
      >
        <div className="grid grid-cols-2 gap-3">
          {WORK_TYPES.map((w) => (
            <WorkCard
              key={w.value}
              title={w.label}
              hint={w.hint}
              selected={workTypes.includes(w.value)}
              onClick={() => onToggleWork(w.value)}
            />
          ))}
        </div>
      </Group>

      {showDrywall && (
        <Field name="drywallFinish" title="Drywall finish level" optional>
          <Select
            name="drywallFinish"
            items={
              DRYWALL_FINISHES as unknown as { value: string; label: string }[]
            }
            value={drywallFinish}
            onValueChange={onDrywallFinishChange}
          >
            <SelectTrigger id="drywallFinish" className={triggerCtl}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DRYWALL_FINISHES.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      )}

      <Group
        title="Budget"
        hint="Pick the closest range. It helps us quote accurately."
        error={errors.budget}
        invalid={!!errors.budget}
      >
        <div className="grid grid-cols-2 gap-3">
          {BUDGETS.map((b) => (
            <Chip
              key={b.value}
              selected={budget === b.value}
              onClick={() => onPickBudget(b.value)}
            >
              {b.label}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title="Timeline">
        <div className="grid grid-cols-2 gap-3">
          {TIMELINES.map((t) => (
            <Chip
              key={t.value}
              selected={timeline === t.value}
              onClick={() => onTimelineChange(t.value)}
            >
              {t.label}
            </Chip>
          ))}
        </div>
      </Group>

      {/* Job site address — hidden behind a small underlined link until needed */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          {addressOpen ? (
            <>
              <p className="text-sm font-medium">
                Job site
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · optional
                </span>
              </p>
              <button
                type="button"
                onClick={onToggleAddress}
                aria-expanded={addressOpen}
                aria-controls="job-site-fields"
                className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-sm"
              >
                Hide address
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onToggleAddress}
              aria-expanded={addressOpen}
              aria-controls="job-site-fields"
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-sm"
            >
              + Add job site address (optional)
            </button>
          )}
        </div>

        <div
          id="job-site-fields"
          className={cn(
            "space-y-4 animate-in fade-in duration-200",
            !addressOpen && "hidden",
          )}
        >
          {/* Only mount Places autocomplete once the user opens this section */}
          {addressOpen && (
            <AddressSearch
              onSelect={(a) => {
                onAddressChange(a.street);
                onCityChange(a.city);
                onProvinceChange(a.province || "ON");
                onPostalCodeChange(a.postalCode.toUpperCase());
              }}
            />
          )}

          <Field name="address" title="Street address" error={errors.address}>
            <Input
              id="address"
              name="address"
              autoComplete="address-line1"
              enterKeyHint="next"
              value={address}
              onChange={(e) => onAddressChange(e.target.value)}
              aria-invalid={!!errors.address}
              className={ctl}
            />
          </Field>
          <Field name="city" title="City" error={errors.city}>
            <Input
              id="city"
              name="city"
              autoComplete="address-level2"
              enterKeyHint="next"
              value={city}
              onChange={(e) => onCityChange(e.target.value)}
              aria-invalid={!!errors.city}
              className={ctl}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field name="province" title="Province" error={errors.province}>
              <Input
                id="province"
                name="province"
                autoComplete="address-level1"
                enterKeyHint="next"
                value={province}
                onChange={(e) => onProvinceChange(e.target.value)}
                aria-invalid={!!errors.province}
                className={ctl}
              />
            </Field>
            <Field
              name="postalCode"
              title="Postal code"
              error={errors.postalCode}
            >
              <Input
                id="postalCode"
                name="postalCode"
                autoComplete="postal-code"
                autoCapitalize="characters"
                enterKeyHint="done"
                placeholder="A1A 1A1"
                value={postalCode}
                onChange={(e) =>
                  onPostalCodeChange(e.target.value.toUpperCase())
                }
                aria-invalid={!!errors.postalCode}
                className={ctl}
              />
            </Field>
          </div>
        </div>
      </div>

      {/* More details (optional) */}
      <div className="rounded-xl border">
        <button
          type="button"
          onClick={onToggleMore}
          aria-expanded={moreOpen}
          aria-controls="more-details"
          className="flex min-h-12 w-full items-center justify-between rounded-xl px-4 text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span>
            Add more details
            <span className="font-normal text-muted-foreground">
              {" "}
              · optional
            </span>
          </span>
          <ChevronDown
            className={cn(
              "size-4 text-muted-foreground transition-transform duration-200",
              moreOpen && "rotate-180",
            )}
          />
        </button>

        <div
          id="more-details"
          className={cn("space-y-5 border-t p-4", !moreOpen && "hidden")}
        >
          <Field name="projectType" title="Project type" optional>
            <Select
              name="projectType"
              items={
                PROJECT_TYPES as unknown as { value: string; label: string }[]
              }
              value={projectType}
              onValueChange={onProjectTypeChange}
            >
              <SelectTrigger id="projectType" className={triggerCtl}>
                <SelectValue placeholder="Select…" />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_TYPES.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field
              name="approxSqFt"
              title="Size (sq ft)"
              optional
              error={errors.approxSqFt}
            >
              <Input
                id="approxSqFt"
                name="approxSqFt"
                type="number"
                inputMode="numeric"
                min={0}
                enterKeyHint="next"
                defaultValue={defaults.approxSqFt}
                aria-invalid={!!errors.approxSqFt}
                className={ctl}
              />
            </Field>
            <Field
              name="ceilingHeight"
              title="Ceiling height"
              optional
              error={errors.ceilingHeight}
            >
              <Input
                id="ceilingHeight"
                name="ceilingHeight"
                placeholder="e.g. 9 ft"
                enterKeyHint="next"
                defaultValue={defaults.ceilingHeight}
                aria-invalid={!!errors.ceilingHeight}
                className={ctl}
              />
            </Field>
          </div>

          <Field name="materials" title="Materials" optional>
            <Select
              name="materials"
              items={MATERIALS as unknown as { value: string; label: string }[]}
              value={materials}
              onValueChange={onMaterialsChange}
            >
              <SelectTrigger id="materials" className={triggerCtl}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MATERIALS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          {showFraming && (
            <Field
              name="framingDetails"
              title="Framing details"
              optional
              error={errors.framingDetails}
            >
              <Textarea
                id="framingDetails"
                name="framingDetails"
                rows={3}
                placeholder="e.g. basement walls, 2 bedrooms, bulkheads, load-bearing wall removal"
                defaultValue={defaults.framingDetails}
                aria-invalid={!!errors.framingDetails}
              />
            </Field>
          )}

          <Field
            name="details"
            title="Anything else we should know?"
            optional
            error={errors.details}
          >
            <Textarea
              id="details"
              name="details"
              rows={4}
              defaultValue={defaults.details}
              aria-invalid={!!errors.details}
            />
          </Field>
        </div>
      </div>
    </section>
  );
}