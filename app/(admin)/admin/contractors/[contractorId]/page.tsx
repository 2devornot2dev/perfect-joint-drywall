import { notFound } from "next/navigation";

import { getContractorById } from "@/lib/actions/contractor-actions";
import { SingleContractorPage } from "@/components/contractors/single-contractor-page";

interface Params {
  params: Promise<{
    contractorId: string;
  }>;
}

export default async function AdminDynamicContractor({ params }: Params) {
  const { contractorId } = await params;
  const contractor = await getContractorById(contractorId);
  console.log("[contractor page]", { contractorId, found: Boolean(contractor) });

  if (!contractor) notFound();

  return <SingleContractorPage contractor={contractor} />;
}