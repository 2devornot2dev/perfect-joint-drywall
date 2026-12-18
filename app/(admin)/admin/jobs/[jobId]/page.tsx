import { notFound } from "next/navigation";

import { getJobById } from "@/lib/actions/job-actions";
import { getJobPhotos } from "@/lib/actions/s3-actions";
import { getJobScopes } from "@/lib/actions/scope-actions";
import { SingleJobPage } from "@/components/jobs/single-job-page";

interface Params {
  params: Promise<{
    jobId: string;
  }>;
}

export default async function AdminDynamicJob({ params }: Params) {
  const { jobId } = await params;
  const [job, photos, scopes] = await Promise.all([
    getJobById(jobId),
    getJobPhotos(jobId),
    getJobScopes(jobId),
  ]);

  if (!job) notFound();

  return (
    <SingleJobPage
      job={job}
      initialPhotos={photos}
      initialScopes={scopes}
    />
  );
}