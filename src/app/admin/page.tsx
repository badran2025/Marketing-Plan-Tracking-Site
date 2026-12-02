import { redirect } from "next/navigation";
import { Page } from "@/lib/page";
import { AdminClient } from "@/components/AdminClient";

export const dynamic = "force-dynamic";
export default function Admin() {
  return (
    <Page>
      {(u) => {
        if (u.role !== "system_admin" && u.role !== "admin_manager") redirect("/");
        return <AdminClient isSysAdmin={u.role === "system_admin"} />;
      }}
    </Page>
  );
}
