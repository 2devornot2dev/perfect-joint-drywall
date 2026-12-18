// app/quote/page.tsx (adjust to your form's route)
import { FrontFacingQuoteForm } from "@/components/quotes/front-facing-quote-form";
import { getQuotePreview, initDraftPreview } from "@/lib/upstash";

export const dynamic = "force-dynamic";

export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<{ previewId?: string }>;
}) {
  const { previewId: requestedId } = await searchParams;

  // Reuse existing editable preview if they came back to edit, else create 1h draft
  const existing = requestedId ? await getQuotePreview(requestedId) : null;
  const record =
    existing && existing.status !== "submitted"
      ? existing
      : await initDraftPreview();

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <FrontFacingQuoteForm
        previewId={record.id}
        initialData={record.data ?? undefined}
      />
    </main>
  );
}