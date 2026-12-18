// lib/schemas/quote.ts

import { z } from "zod";

export const WORK_TYPES = [
  { value: "FRAMING", label: "Framing", hint: "Walls, bulkheads, structure" },
  { value: "DRYWALL", label: "Drywall", hint: "Hang, tape, mud & finish" },
] as const;

export const BUDGETS = [
  { value: "UNDER_1000", label: "Under $1,000" },
  { value: "1000_2500", label: "$1,000 – $2,500" },
  { value: "2500_5000", label: "$2,500 – $5,000" },
  { value: "5000_15000", label: "$5,000 – $15,000" },
  { value: "15000_30000", label: "$15,000 – $30,000" },
  { value: "30000_PLUS", label: "$30,000+" },
] as const;

export const TIMELINES = [
  { value: "ASAP", label: "ASAP" },
  { value: "1_MONTH", label: "Within a month" },
  { value: "1_3_MONTHS", label: "1–3 months" },
  { value: "FLEXIBLE", label: "Flexible" },
] as const;

export const PROJECT_TYPES = [
  { value: "NEW_BUILD", label: "New build" },
  { value: "ADDITION", label: "Addition" },
  { value: "BASEMENT", label: "Basement" },
  { value: "RENOVATION", label: "Renovation" },
  { value: "REPAIR", label: "Repair / patch work" },
] as const;

export const DRYWALL_FINISHES = [
  { value: "UNSURE", label: "Not sure" },
  { value: "HANG_ONLY", label: "Hang only" },
  { value: "HANG_AND_TAPE", label: "Hang, tape & mud" },
  { value: "READY_TO_PAINT", label: "Ready to paint (full finish)" },
] as const;

export const MATERIALS = [
  { value: "UNSURE", label: "Not sure" },
  { value: "CLIENT", label: "I'll supply materials" },
  { value: "CONTRACTOR", label: "Contractor supplies materials" },
] as const;

const values = (list: readonly { value: string }[]) => list.map((o) => o.value);

const isValidPhone = (s: string) => {
  const d = s.replace(/\D/g, "");
  return d.length === 10 || (d.length === 11 && d.startsWith("1"));
};

const optionalOneOf = (list: readonly { value: string }[]) =>
  z
    .string()
    .optional()
    .refine((v) => !v || values(list).includes(v), "Invalid selection");

// ── Step 1 ────────────────────────────────────────────────
export const contactSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "Enter your first name")
    .max(60, "That's a bit long"),
  lastName: z
    .string()
    .trim()
    .min(1, "Enter your last name")
    .max(60, "That's a bit long"),
  email: z
    .string()
    .trim()
    .min(1, "Enter your email")
    .email("Enter a valid email, like name@example.com"),
  phone: z
    .string()
    .trim()
    .min(1, "Enter your phone number")
    .refine(isValidPhone, "Enter a 10-digit phone number"),
  companyName: z.string().trim().max(100, "That's a bit long").optional(),
});

// ── Step 2 ────────────────────────────────────────────────
export const jobSchema = z.object({
  workTypes: z
    .array(z.string())
    .min(1, "Choose framing, drywall, or both")
    .refine(
      (a) => a.every((x) => values(WORK_TYPES).includes(x)),
      "Invalid selection",
    ),
  budget: z
    .string()
    .min(1, "Select a budget range")
    .refine((v) => values(BUDGETS).includes(v), "Select a budget range"),

  // Everything below is optional / has a default
  timeline: optionalOneOf(TIMELINES),
  drywallFinish: optionalOneOf(DRYWALL_FINISHES),
  materials: optionalOneOf(MATERIALS),
  projectType: optionalOneOf(PROJECT_TYPES),
  approxSqFt: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || (/^\d+$/.test(v) && Number(v) <= 1_000_000),
      "Enter a whole number",
    ),
  ceilingHeight: z.string().trim().max(60, "Too long").optional(),
  framingDetails: z.string().trim().max(1000, "Max 1,000 characters").optional(),
  details: z.string().trim().max(2000, "Max 2,000 characters").optional(),

  address: z.string().trim().max(200, "Too long").optional(),
  city: z.string().trim().max(100, "Too long").optional(),
  province: z.string().trim().max(50, "Too long").optional(),
  postalCode: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(v),
      "Use the format A1A 1A1",
    ),
});

export const quoteSchema = z.object({
  ...contactSchema.shape,
  ...jobSchema.shape,
});

export type QuoteInput = z.infer<typeof quoteSchema>;

// ── Helpers ───────────────────────────────────────────────
const STRING_KEYS = [
  "firstName",
  "lastName",
  "email",
  "phone",
  "companyName",
  "budget",
  "timeline",
  "drywallFinish",
  "materials",
  "projectType",
  "approxSqFt",
  "ceilingHeight",
  "framingDetails",
  "details",
  "address",
  "city",
  "province",
  "postalCode",
] as const;

/** FormData → plain object the schema understands (workTypes is multi-value). */
export function parseQuoteFormData(fd: FormData) {
  const out: Record<string, string | string[]> = {};
  for (const k of STRING_KEYS) {
    const v = fd.get(k);
    out[k] = typeof v === "string" ? v : "";
  }
  out.workTypes = fd
    .getAll("workTypes")
    .filter((x): x is string => typeof x === "string");
  return out;
}

/** ZodError → { field: [messages] }, matching QuoteRequestState["fieldErrors"]. */
export function toFieldErrors(error: z.ZodError) {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (out[key] ??= []).includes(issue.message) || out[key].push(issue.message);
  }
  return out;
}