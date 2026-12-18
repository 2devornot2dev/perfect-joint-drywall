import { getBillyBootstrap } from "@/lib/actions/billy-actions";
import { BillyChat } from "@/components/billy/billy-chat";

export default async function BillyAdminPage() {
  const data = await getBillyBootstrap();
  return <BillyChat initialData={data} />;
}