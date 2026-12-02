import { Page } from "@/lib/page";
import { BranchesClient } from "@/components/BranchesClient";

export const dynamic = "force-dynamic";
export default function Branches() {
  return <Page>{(u) => <BranchesClient canEdit={["system_admin", "admin_manager", "marketing_manager", "operations_manager"].includes(u.role)} />}</Page>;
}
