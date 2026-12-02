import { Page } from "@/lib/page";
import { TaskBoard } from "@/components/TaskBoard";

export const dynamic = "force-dynamic";
export default function Approvals() {
  return (
    <Page>
      {(u) => (
        <>
          <h1 className="mb-1 text-lg font-bold">مركز الاعتماد</h1>
          <p className="mb-3 text-xs text-slate-500">المهام المسلَّمة بانتظار الاعتماد. يعتمد أو يرجع فقط المعتمد المحدد في كل مهمة. كل التفاصيل ظاهرة، اعتمد من نفس الصف.</p>
          <TaskBoard key="appr" query={`status=submitted${u.role === "system_admin" ? "" : `&approver=${u.id}`}`} grouped={false} defaultScope="all" />
        </>
      )}
    </Page>
  );
}
