import { Page } from "@/lib/page";
import { Dashboard } from "@/components/Dashboard";

export const dynamic = "force-dynamic";
export default function Home() {
  return <Page>{(u) => <Dashboard name={u.nameAr} />}</Page>;
}
