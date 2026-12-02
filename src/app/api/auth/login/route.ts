import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { createSession } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fail } from "@/lib/api";

const schema = z.object({ username: z.string().min(1), password: z.string().min(1) });

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("بيانات الدخول غير مكتملة");
  await ensureSeeded();
  const db = await getDb();
  const [u] = await db.select().from(users).where(eq(users.username, parsed.data.username.trim().toLowerCase())).limit(1);
  if (!u || !u.isActive || !(await bcrypt.compare(parsed.data.password, u.passwordHash))) return fail("اسم المستخدم أو كلمة المرور غير صحيحة", 401);
  await createSession(u.id);
  await audit({ actorUserId: u.id, entityType: "auth", entityId: u.id, action: "login" });
  return NextResponse.json({ ok: true });
}
