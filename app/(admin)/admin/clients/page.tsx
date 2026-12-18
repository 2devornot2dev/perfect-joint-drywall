// app/admin/clients/page.tsx
import { getAllClients } from "@/lib/actions/client-actions";
import { ClientWrapper } from "@/components/clients/clients-wrapper";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const clients = await getAllClients();
  return <ClientWrapper clients={clients} />;
}