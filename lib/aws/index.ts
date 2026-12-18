// lib/aws/index.ts
import { S3Client } from "@aws-sdk/client-s3";

const globalForAws = globalThis as unknown as {
  s3Client: S3Client | undefined;
};

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getS3Bucket(): string {
  return getRequiredEnv("AWS_S3_BUCKET");
}

export function getS3Client(): S3Client {
  if (!globalForAws.s3Client) {
    globalForAws.s3Client = new S3Client({
      region: getRequiredEnv("AWS_REGION"),
      credentials: {
        accessKeyId: getRequiredEnv("AWS_ACCESS_KEY_ID"),
        secretAccessKey: getRequiredEnv("AWS_SECRET_ACCESS_KEY"),
      },
      // Prevents AWS SDK v3.729+ from injecting CRC32 checksum params
      // that break browser presigned PUT uploads with 403 SignatureDoesNotMatch
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return globalForAws.s3Client;
}