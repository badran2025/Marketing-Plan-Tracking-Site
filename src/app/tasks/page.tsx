import { Page } from "@/lib/page";
import { TaskTable } from "@/components/TaskTable";

export const dynamic = "force-dynamic";
export default async function Tasks({ searchParams }: { searchParams: Promise<{ open?: string; code?: string }> }) {
  const sp = await searchParams;
  return (
    <Page>
      {() => (
        <>
          <h1 className="mb-3 text-lg font-bold">مهامي</h1>
          <TaskTable key={sp.code ?? ""} baseQuery={sp.code ? `code=${encodeURIComponent(sp.code)}` : ""} defaultScope={sp.code ? "all" : "today"} openId={sp.open ? Number(sp.open) : undefined} />
        </>
      )}
    </Page>
  );
}
