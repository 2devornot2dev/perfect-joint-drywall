// components/quotes/quote-preview-actions.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { confirmQuoteSubmission } from "@/lib/actions/upstash-actions";
import { Button } from "@/components/ui/button";

export function QuotePreviewActions({
  previewId,
  editHref,
}: {
  previewId: string;
  editHref: string;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);

    const res = await confirmQuoteSubmission(previewId);

    if (res.status !== "submitted") {
      setError(res.message);
      setSubmitting(false);
      return;
    }

    const qs = new URLSearchParams({
      name: res.summary.name,
      work: res.summary.work,
      budget: res.summary.budget,
    });
    router.push(`/quote/t/thank-you?${qs.toString()}`);
  };

  return (
    <div className="space-y-3">
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto flex max-w-2xl gap-3">
          <Button
            variant="outline"
            disabled={submitting}
            className="h-12 w-auto px-4 text-base"
          >
            <Link href={editHref} className="flex items-center gap-2">
              <ArrowLeft className="size-4 shrink-0" />
              <span>Edit</span>
            </Link>
          </Button>

          <Button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 text-base"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Submitting…</span>
              </>
            ) : (
              "Submit quote request"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}