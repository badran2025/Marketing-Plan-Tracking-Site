import { notFound, redirect } from "next/navigation";
import { Page } from "@/lib/page";
import { ROLE_TABS } from "@/lib/constants";
import { isSeeAll } from "@/lib/auth";
import { RoleTab } from "@/components/RoleTab";

export const dynamic = "force-dynamic";
export default async function RolePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tab = ROLE_TABS.find((t) => t.slug === slug);
  if (!tab) notFound();
  return (
    <Page>
      {(u) => {
        if (!isSeeAll(u) && u.role !== tab.role) redirect("/");
        return <RoleTab role={tab.role} />;
      }}
    </Page>
  );
}
