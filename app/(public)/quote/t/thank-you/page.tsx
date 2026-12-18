// app/quote/t/thank-you/page.tsx
import Link from "next/link";
import { Check, Mail } from "lucide-react";

import { Logo } from "@/components/misc/logo";
import { Button } from "@/components/ui/button";

type ThankYouSearchParams = {
  name?: string | string[];
  work?: string | string[];
  budget?: string | string[];
};

const pick = (v?: string | string[], max = 80) =>
  (Array.isArray(v) ? v[0] : v)?.trim().slice(0, max) || undefined;

export default async function QuoteRequestThankYouPage({
  searchParams,
}: {
  searchParams: Promise<ThankYouSearchParams>;
}) {
  const sp = await searchParams;
  const name = pick(sp.name, 60);
  const work = pick(sp.work, 80);
  const budget = pick(sp.budget, 60);

  return (
    <main className="mx-auto flex min-h-[80dvh] max-w-lg flex-col justify-center px-4 py-12">
      <div className="space-y-6">
        <Logo variant="noBg" size="md" circular priority className="mx-auto" />

        <div className="space-y-6 rounded-2xl border bg-card p-6 text-center sm:p-8 animate-in fade-in zoom-in-95 duration-300">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-green-100 text-green-700">
            <Check className="size-6" strokeWidth={2.5} />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              {name ? `Thanks, ${name} — we got it!` : "Thanks — we got it!"}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Someone from our crew will look over your project and reach out in
              under 24 hours — usually much sooner.
            </p>
          </div>

          {(work || budget) && (
            <div className="divide-y rounded-xl border bg-muted/30 px-4 text-left text-sm">
              {work && (
                <div className="flex justify-between gap-4 py-2.5">
                  <span className="text-muted-foreground">Project</span>
                  <span className="text-right font-medium">{work}</span>
                </div>
              )}
              {budget && (
                <div className="flex justify-between gap-4 py-2.5">
                  <span className="text-muted-foreground">Budget</span>
                  <span className="text-right font-medium">{budget}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-xl bg-muted/50 p-3.5 text-left text-xs leading-relaxed text-muted-foreground">
            <Mail className="mt-0.5 size-4 shrink-0 text-foreground/70" />
            <p>
              Keep an eye on your inbox — we&apos;re sending over an email with
              a copy of your quote request for your records.
            </p>
          </div>

          <div className="pt-1">
            <Button variant="outline" className="h-11 px-6">
              <Link href="/">Back to home</Link>
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}