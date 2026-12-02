import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";

export async function recordAuditLog(params: {
  actorUserId: number | null;
  entityType: string;
  entityId: string | number;
  action: string;
  oldValue?: unknown;
  newValue?: unknown;
}) {
  const db = await getDb();
  await db.insert(auditLogs).values({
    actorUserId: params.actorUserId,
    entityType: params.entityType,
    entityId: String(params.entityId),
    action: params.action,
    oldValue: params.oldValue ?? null,
    newValue: params.newValue ?? null,
  });
}
