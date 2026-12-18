interface Params {
  params: Promise<{
    jobId: string;
  }>;
}

export default async function AdminDynamicJob({ params }: Params) {
  const { jobId } = await params;
  return (
    <main>
      <div>Job ID: {jobId}</div>
    </main>
  );
}
