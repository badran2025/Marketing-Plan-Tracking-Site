import { Page } from "@/lib/page";
import { TaskBoard } from "@/components/TaskBoard";

export const dynamic = "force-dynamic";
export default async function Tasks({ searchParams }: { searchParams: Promise<{ code?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  if (sp.code) qs.set("code", sp.code);
  if (sp.from) qs.set("from", sp.from);
  if (sp.to) qs.set("to", sp.to);
  return (
    <Page>
      {() => (
        <>
          <h1 className="mb-3 text-lg font-bold">كل المهام المتاحة لك</h1>
          <TaskBoard key={qs.toString()} query={qs.toString()} grouped={false} defaultScope={sp.code ? "all" : "now"} />
        </>
      )}
    </Page>
  );
}
