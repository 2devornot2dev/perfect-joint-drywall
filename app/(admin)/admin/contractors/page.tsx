import { ContractorsWrapper } from "@/components/contractors/contractors-wrapper"
import { getAllContractors } from "@/lib/actions/contractor-actions"



export default async function AdminContractorsPage() {

    const contractors = await getAllContractors()

    return <ContractorsWrapper contractors={contractors} />
}