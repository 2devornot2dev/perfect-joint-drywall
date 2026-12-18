// lib/upstash.ts
import { randomBytes } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { QuoteInput } from "@/lib/schemas/quote-schema";

export const redis = Redis.fromEnv();

export const QUOTE_TTL = {
  DRAFT: 60 * 60, // 1 hour
  PREVIEW: 60 * 60 * 24, // 24 hours
  SUBMITTED: 60 * 60 * 48, // 48 hours
} as const;

export type QuotePreviewStatus = "draft" | "preview" | "submitted";

export type QuotePreviewRecord = {
  id: string;
  status: QuotePreviewStatus;
  data: QuoteInput | null;
  jobId?: string;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
};

const PREVIEW_ID_RE = /^[A-Za-z0-9_-]{8,32}$/;

export const previewKey = (id: string) => `quote:preview:${id}`;

export function createPreviewId(): string {
  // 12-char URL-safe random ID (72 bits of entropy — short & unguessable)
  return randomBytes(9).toString("base64url");
}

export function isValidPreviewId(id: string): boolean {
  return PREVIEW_ID_RE.test(id);
}

export async function getQuotePreview(
  id: string,
): Promise<QuotePreviewRecord | null> {
  if (!isValidPreviewId(id)) return null;
  return redis.get<QuotePreviewRecord>(previewKey(id));
}

/** Called on initial form page load (1h TTL). */
export async function initDraftPreview(): Promise<QuotePreviewRecord> {
  const now = new Date().toISOString();
  const record: QuotePreviewRecord = {
    id: createPreviewId(),
    status: "draft",
    data: null,
    createdAt: now,
    updatedAt: now,
  };
  await redis.set(previewKey(record.id), record, { ex: QUOTE_TTL.DRAFT });
  return record;
}

export async function savePreviewRecord(
  record: QuotePreviewRecord,
  ttl: number,
): Promise<void> {
  await redis.set(previewKey(record.id), record, { ex: ttl });
}