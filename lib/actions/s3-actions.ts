// lib/actions/s3-action.ts
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  buildJobPhotoKey,
  createPresignedUploadUrl,
  createPresignedViewUrl,
  deleteS3Object,
  headS3Object,
  isAllowedImageMimeType,
  MAX_IMAGE_BYTES,
  type AllowedImageMimeType,
} from "@/lib/aws/s3";
import { prisma } from "@/lib/prisma";

const PHOTO_STAGES = ["BEFORE", "PROGRESS", "ISSUE", "AFTER"] as const;
export type PhotoStageValue = (typeof PHOTO_STAGES)[number];

const requestUploadSchema = z.object({
  jobId: z.string().trim().min(1),
  mimeType: z
    .string()
    .trim()
    .toLowerCase()
    .refine(isAllowedImageMimeType, "Unsupported image type"),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(MAX_IMAGE_BYTES, "Image must be 10 MB or smaller"),
});

const confirmUploadSchema = z.object({
  jobId: z.string().trim().min(1),
  key: z.string().trim().min(1),
  mimeType: z
    .string()
    .trim()
    .toLowerCase()
    .refine(isAllowedImageMimeType, "Unsupported image type"),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(MAX_IMAGE_BYTES, "Image must be 10 MB or smaller"),
  stage: z.enum(PHOTO_STAGES).default("PROGRESS"),
  caption: z.string().trim().max(300).optional(),
  isPortfolio: z.boolean().default(false),
});

const updatePhotoSchema = z.object({
  photoId: z.string().trim().min(1),
  stage: z.enum(PHOTO_STAGES).optional(),
  caption: z.string().trim().max(300).nullable().optional(),
  isPortfolio: z.boolean().optional(),
});

export type JobPhotoItem = {
  id: string;
  jobId: string;
  key: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  stage: PhotoStageValue;
  caption: string | null;
  isPortfolio: boolean;
  createdAt: Date;
};

/** Step 1: Mint a short-lived presigned PUT URL so the browser uploads straight to S3. */
export async function requestJobPhotoUpload(input: {
  jobId: string;
  mimeType: string;
  sizeBytes: number;
}) {
  const parsed = requestUploadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error" as const,
      message: parsed.error.issues[0]?.message ?? "Invalid upload request.",
    };
  }

  const { jobId, mimeType, sizeBytes } = parsed.data;

  try {
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      select: { id: true },
    });
    if (!job) {
      return { status: "error" as const, message: "Job not found." };
    }

    const key = buildJobPhotoKey(jobId, mimeType as AllowedImageMimeType);
    const uploadUrl = await createPresignedUploadUrl({
      key,
      contentType: mimeType as AllowedImageMimeType,
      contentLength: sizeBytes,
    });

    return { status: "ok" as const, key, uploadUrl };
  } catch (err) {
    console.error("requestJobPhotoUpload failed", err);
    return { status: "error" as const, message: "Could not start upload." };
  }
}

/** Step 2: After browser PUT succeeds, verify in S3 and save the JobPhoto row. */
export async function confirmJobPhotoUpload(input: {
  jobId: string;
  key: string;
  mimeType: string;
  sizeBytes: number;
  stage?: PhotoStageValue;
  caption?: string;
  isPortfolio?: boolean;
}) {
  const parsed = confirmUploadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error" as const,
      message: parsed.error.issues[0]?.message ?? "Invalid photo details.",
    };
  }

  const { jobId, key, mimeType, sizeBytes, stage, caption, isPortfolio } =
    parsed.data;

  // Prevent associating an arbitrary S3 key with a different job
  if (!key.startsWith(`jobs/${jobId}/`)) {
    return { status: "error" as const, message: "Invalid photo key." };
  }

  try {
    const head = await headS3Object(key);
    const verifiedSize = head.ContentLength ?? sizeBytes;
    const verifiedMime = head.ContentType ?? mimeType;

    const photo = await prisma.jobPhoto.create({
      data: {
        jobId,
        key,
        mimeType: verifiedMime,
        sizeBytes: verifiedSize,
        stage,
        caption: caption || null,
        isPortfolio,
      },
      select: {
        id: true,
        jobId: true,
        key: true,
        mimeType: true,
        sizeBytes: true,
        stage: true,
        caption: true,
        isPortfolio: true,
        createdAt: true,
      },
    });

    const url = await createPresignedViewUrl(photo.key);
    revalidatePath(`/admin/jobs/${jobId}`);

    return {
      status: "ok" as const,
      photo: { ...photo, url } satisfies JobPhotoItem,
    };
  } catch (err) {
    console.error("confirmJobPhotoUpload failed", err);
    return { status: "error" as const, message: "Could not save photo." };
  }
}

/** Fetch all photos for a job with fresh presigned GET URLs. */
export async function getJobPhotos(jobId: string): Promise<JobPhotoItem[]> {
  const rows = await prisma.jobPhoto.findMany({
    where: { jobId },
    select: {
      id: true,
      jobId: true,
      key: true,
      mimeType: true,
      sizeBytes: true,
      stage: true,
      caption: true,
      isPortfolio: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      url: await createPresignedViewUrl(row.key),
    })),
  );
}

/** Update a photo's stage tag, caption, or portfolio flag. */
export async function updateJobPhoto(input: {
  photoId: string;
  stage?: PhotoStageValue;
  caption?: string | null;
  isPortfolio?: boolean;
}) {
  const parsed = updatePhotoSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error" as const, message: "Invalid update." };
  }

  const { photoId, stage, caption, isPortfolio } = parsed.data;

  try {
    const updated = await prisma.jobPhoto.update({
      where: { id: photoId },
      data: {
        ...(stage !== undefined ? { stage } : {}),
        ...(caption !== undefined ? { caption: caption || null } : {}),
        ...(isPortfolio !== undefined ? { isPortfolio } : {}),
      },
      select: { id: true, jobId: true, stage: true, caption: true, isPortfolio: true },
    });

    revalidatePath(`/admin/jobs/${updated.jobId}`);
    return { status: "ok" as const, photo: updated };
  } catch (err) {
    console.error("updateJobPhoto failed", err);
    return { status: "error" as const, message: "Failed to update photo." };
  }
}

/** Delete photo from both S3 and Postgres. */
export async function deleteJobPhoto(photoId: string) {
  try {
    const photo = await prisma.jobPhoto.findUnique({
      where: { id: photoId },
      select: { id: true, jobId: true, key: true },
    });

    if (!photo) {
      return { status: "error" as const, message: "Photo not found." };
    }

    await deleteS3Object(photo.key);
    await prisma.jobPhoto.delete({ where: { id: photo.id } });

    revalidatePath(`/admin/jobs/${photo.jobId}`);
    return { status: "ok" as const };
  } catch (err) {
    console.error("deleteJobPhoto failed", err);
    return { status: "error" as const, message: "Failed to delete photo." };
  }
}