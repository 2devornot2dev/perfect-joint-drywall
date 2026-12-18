// lib/aws/s3.ts
import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { getS3Bucket, getS3Client } from "@/lib/aws";

export const ALLOWED_IMAGE_MIME_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
} as const;

export type AllowedImageMimeType = keyof typeof ALLOWED_IMAGE_MIME_TYPES;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export function isAllowedImageMimeType(
  mimeType: string,
): mimeType is AllowedImageMimeType {
  return mimeType in ALLOWED_IMAGE_MIME_TYPES;
}

export function buildJobPhotoKey(
  jobId: string,
  mimeType: AllowedImageMimeType,
): string {
  const ext = ALLOWED_IMAGE_MIME_TYPES[mimeType];
  return `jobs/${jobId}/${randomUUID()}.${ext}`;
}

export async function createPresignedUploadUrl(params: {
  key: string;
  contentType: AllowedImageMimeType;
  contentLength: number;
  expiresIn?: number;
}): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: getS3Bucket(),
    Key: params.key,
    ContentType: params.contentType,
    ContentLength: params.contentLength,
  });

  return getSignedUrl(getS3Client(), command, {
    expiresIn: params.expiresIn ?? 300, // 5 min
  });
}

export async function createPresignedViewUrl(
  key: string,
  expiresIn = 3600, // 1 hour
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: getS3Bucket(),
    Key: key,
  });

  return getSignedUrl(getS3Client(), command, { expiresIn });
}

export async function headS3Object(key: string) {
  const command = new HeadObjectCommand({
    Bucket: getS3Bucket(),
    Key: key,
  });

  return getS3Client().send(command);
}

export async function deleteS3Object(key: string): Promise<void> {
  const command = new DeleteObjectCommand({
    Bucket: getS3Bucket(),
    Key: key,
  });

  await getS3Client().send(command);
}