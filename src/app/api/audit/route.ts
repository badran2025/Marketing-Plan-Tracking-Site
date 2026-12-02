import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { fail, requireUser } from "@/lib/api";

export async function GET() {
  const a = await requireUser();
  if ("res" in a) return a.res;
  if (a.user.role !== "system_admin" && a.user.role !== "admin_manager") return fail("لا تملك الصلاحية", 403);
  const db = await getDb();
  const rows = await db
    .select({ id: auditLogs.id, entityType: auditLogs.entityType, entityId: auditLogs.entityId, action: auditLogs.action, oldValue: auditLogs.oldValue, newValue: auditLogs.newValue, at: auditLogs.createdAt, by: users.nameAr })
    .from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorUserId)).orderBy(desc(auditLogs.createdAt)).limit(200);
  return NextResponse.json({ logs: rows });
}
