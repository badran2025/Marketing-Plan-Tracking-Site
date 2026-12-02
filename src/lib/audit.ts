import { getDb } from "@/db";
import { auditLogs, notifications } from "@/db/schema";

export async function audit(p: { actorUserId: number | null; entityType: string; entityId: string | number; action: string; oldValue?: unknown; newValue?: unknown }) {
  const db = await getDb();
  await db.insert(auditLogs).values({ actorUserId: p.actorUserId, entityType: p.entityType, entityId: String(p.entityId), action: p.action, oldValue: p.oldValue ?? null, newValue: p.newValue ?? null });
}

export async function notify(userId: number | null | undefined, titleAr: string, bodyAr = "", link = "/") {
  if (!userId) return;
  const db = await getDb();
  await db.insert(notifications).values({ userId, titleAr, bodyAr, link });
}
