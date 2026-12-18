// app/(admin)/admin/jobs/page.tsx
import { getAllJobs, getJobFormOptions } from "@/lib/actions/job-actions";
import { JobsWrapper } from "@/components/jobs/jobs-wrapper";

export const dynamic = "force-dynamic";

export default async function AdminJobsPage() {
  const [jobs, { clients, contractors }] = await Promise.all([
    getAllJobs(),
    getJobFormOptions(),
  ]);

  return (
    <JobsWrapper jobs={jobs} clients={clients} contractors={contractors} />
  );
}