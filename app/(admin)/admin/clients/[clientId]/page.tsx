import { notFound } from "next/navigation";

import { getClientById } from "@/lib/actions/client-actions";
import { SingleClientPage } from "@/components/clients/single-client-page";

interface Params {
  params: Promise<{
    clientId: string;
  }>;
}

export default async function AdminDynamicClient({ params }: Params) {
  const { clientId } = await params;
  const client = await getClientById(clientId);

  if (!client) notFound();

  return <SingleClientPage client={client} />;
}