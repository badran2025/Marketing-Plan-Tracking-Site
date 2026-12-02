import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { runSeed } from "@/db/seed";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "بيانات الدخول غير مكتملة" }, { status: 400 });
    }

    const db = await getDb();
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
    if (count === 0) {
      await runSeed();
    }

    const rows = await db
      .select()
      .from(users)
      .where(eq(users.username, parsed.data.username.trim()))
      .limit(1);

    const user = rows[0];
    if (!user || !user.isActive) {
      return NextResponse.json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" }, { status: 401 });
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" }, { status: 401 });
    }

    const token = await createSessionToken(user.id);
    await setSessionCookie(token);

    await recordAuditLog({
      actorUserId: user.id,
      entityType: "auth",
      entityId: user.id,
      action: "login",
      newValue: { username: user.username, role: user.role },
    });

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        nameAr: user.nameAr,
        role: user.role,
        canApprove: user.canApprove,
        approvalLevel: user.approvalLevel,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "حدث خطأ أثناء تسجيل الدخول" }, { status: 500 });
  }
}
