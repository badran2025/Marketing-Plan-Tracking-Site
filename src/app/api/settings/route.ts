import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { settings } from "@/db/schema";
import { fail, requireUser } from "@/lib/api";
import { audit } from "@/lib/audit";

export async function GET() {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const db = await getDb();
  return NextResponse.json({ settings: await db.select().from(settings) });
}

const schema = z.object({ key: z.string().min(1), value: z.number().nonnegative().nullable() });

export async function PUT(req: Request) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  if (a.user.role !== "system_admin") return fail("الإعدادات لمدير النظام فقط", 403);
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("بيانات غير صحيحة");
  const db = await getDb();
  const [old] = await db.select().from(settings).where(eq(settings.key, p.data.key)).limit(1);
  if (!old) return fail("الإعداد غير موجود", 404);
  await db.update(settings).set({ value: p.data.value, updatedAt: new Date() }).where(eq(settings.key, p.data.key));
  await audit({ actorUserId: a.user.id, entityType: "setting", entityId: p.data.key, action: "update", oldValue: old.value, newValue: p.data.value });
  return NextResponse.json({ ok: true });
}
