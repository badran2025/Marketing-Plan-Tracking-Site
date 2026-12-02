import { Page } from "@/lib/page";
import { WeeklyMatrix } from "@/components/WeeklyMatrix";

export const dynamic = "force-dynamic";
export default function Weekly() {
  return <Page>{() => <WeeklyMatrix />}</Page>;
}
