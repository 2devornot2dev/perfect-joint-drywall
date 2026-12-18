// app/[previewId]/page.tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";

import {
  BUDGETS,
  DRYWALL_FINISHES,
  MATERIALS,
  PROJECT_TYPES,
  TIMELINES,
  WORK_TYPES,
} from "@/lib/schemas/quote-schema";
import { getQuotePreview, isValidPreviewId } from "@/lib/upstash";
import { Button } from "@/components/ui/button";
import { QuotePreviewActions } from "@/components/quotes/quote-preview-actions";
import { Logo } from "@/components/misc/logo";



export const dynamic = "force-dynamic";

const QUOTE_FORM_PATH = "/quote/t"; // change to "/" if your form is on the home page

function labelOf(
  list: readonly { value: string; label: string }[],
  value?: string,
) {
  if (!value) return undefined;
  return list.find((o) => o.value === value)?.label ?? value;
}

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-4 py-2.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

export default async function QuotePreviewPage({
  params,
}: {
  params: Promise<{ previewId: string }>;
}) {
  const { previewId } = await params;

  // Reject random non-ID root URLs cleanly
  if (!isValidPreviewId(previewId)) {
    notFound();
  }

  const record = await getQuotePreview(previewId);

  if (!record || !record.data) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-semibold">This preview has expired</h1>
        <p className="text-sm text-muted-foreground">
          Quote previews are saved for 24 hours. Start a fresh request and
          we&apos;ll get right back to you.
        </p>
        <Button  className="h-11 px-6">
          <Link href={QUOTE_FORM_PATH}>Start a new quote</Link>
        </Button>
      </main>
    );
  }

  const d = record.data;
  const addressLine = [d.address, d.city, d.province, d.postalCode]
    .filter(Boolean)
    .join(", ");

  if (record.status === "submitted") {
    return (
      <main className="mx-auto max-w-lg px-4 py-14">
        <div className="rounded-2xl border bg-card p-8 text-center animate-in fade-in zoom-in-95 duration-300">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-green-100 text-green-700">
            <Check className="size-7" strokeWidth={2.5} />
          </div>
          <h1 className="text-xl font-semibold">
            Thanks, {d.firstName} — we got your request!
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            We&apos;ll review your project details and reach out to{" "}
            <span className="font-medium text-foreground">{d.email}</span>{" "}
            shortly.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-8 pb-32 md:pb-12">
      <header className="space-y-1">
        <Logo variant="noBg" size="md" circular priority className="mx-auto" />
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Quote preview
        </p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Does everything look right?
        </h1>
        <p className="text-sm text-muted-foreground">
          Review your details below, or go back to make quick edits before
          sending.
        </p>
      </header>

      <section className="rounded-2xl border bg-card p-5">
        <h2 className="mb-2 text-sm font-semibold">Your info</h2>
        <div className="divide-y">
          <Row label="Name" value={`${d.firstName} ${d.lastName}`} />
          <Row label="Email" value={d.email} />
          <Row label="Phone" value={d.phone} />
          <Row label="Company" value={d.companyName} />
        </div>
      </section>

      <section className="rounded-2xl border bg-card p-5">
        <h2 className="mb-2 text-sm font-semibold">Project details</h2>
        <div className="divide-y">
          <Row
            label="Work needed"
            value={d.workTypes.map((w) => labelOf(WORK_TYPES, w)).join(", ")}
          />
          {d.workTypes.includes("DRYWALL") && (
            <Row
              label="Drywall finish"
              value={labelOf(DRYWALL_FINISHES, d.drywallFinish)}
            />
          )}
          <Row label="Budget" value={labelOf(BUDGETS, d.budget)} />
          <Row label="Timeline" value={labelOf(TIMELINES, d.timeline)} />
          <Row label="Job site" value={addressLine} />
          <Row
            label="Project type"
            value={labelOf(PROJECT_TYPES, d.projectType)}
          />
          <Row
            label="Approx. size"
            value={d.approxSqFt ? `${d.approxSqFt} sq ft` : undefined}
          />
          <Row label="Ceiling height" value={d.ceilingHeight} />
          <Row label="Materials" value={labelOf(MATERIALS, d.materials)} />
        </div>

        {d.workTypes.includes("FRAMING") && d.framingDetails && (
          <div className="mt-4 border-t pt-3 text-sm">
            <p className="text-muted-foreground">Framing details</p>
            <p className="mt-1 whitespace-pre-wrap">{d.framingDetails}</p>
          </div>
        )}

        {d.details && (
          <div className="mt-4 border-t pt-3 text-sm">
            <p className="text-muted-foreground">Additional notes</p>
            <p className="mt-1 whitespace-pre-wrap">{d.details}</p>
          </div>
        )}
      </section>

      <QuotePreviewActions
        previewId={previewId}
        editHref={`${QUOTE_FORM_PATH}?previewId=${previewId}`}
      />
    </main>
  );
}