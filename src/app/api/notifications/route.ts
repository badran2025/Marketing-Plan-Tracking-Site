import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { requireUser } from "@/lib/api";

export async function GET() {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const db = await getDb();
  const rows = await db.select().from(notifications).where(eq(notifications.userId, a.user.id)).orderBy(desc(notifications.createdAt)).limit(50);
  return NextResponse.json({ notifications: rows, unread: rows.filter((r) => !r.isRead).length });
}

export async function POST() {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const db = await getDb();
  await db.update(notifications).set({ isRead: true }).where(and(eq(notifications.userId, a.user.id), eq(notifications.isRead, false)));
  return NextResponse.json({ ok: true });
}
