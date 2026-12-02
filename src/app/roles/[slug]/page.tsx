import { notFound, redirect } from "next/navigation";
import { Page } from "@/lib/page";
import { GROUP_HEAD, ROLE_GROUPS } from "@/lib/constants";
import { isSeeAll } from "@/lib/auth";
import { GroupTab } from "@/components/GroupTab";

export const dynamic = "force-dynamic";
export default async function RolePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const group = ROLE_GROUPS.find((g) => g.slug === slug);
  if (!group) notFound();
  return (
    <Page>
      {(u) => {
        const head = GROUP_HEAD[group.slug] === u.role;
        const roles = isSeeAll(u) || head ? group.roles : group.roles.filter((r) => r === u.role);
        if (!roles.length) redirect("/");
        return <GroupTab title={group.title} roles={roles} />;
      }}
    </Page>
  );
}
