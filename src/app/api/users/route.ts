import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { ROLES, users } from "@/db/schema";
import { fail, requireUser } from "@/lib/api";
import { audit } from "@/lib/audit";

const pub = { id: users.id, username: users.username, nameAr: users.nameAr, phone: users.phone, role: users.role, branchId: users.branchId, deliveryCode: users.deliveryCode, isActive: users.isActive };

export async function GET() {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const db = await getDb();
  return NextResponse.json({ users: await db.select(pub).from(users).orderBy(asc(users.id)) });
}

const create = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_.]{3,30}$/, "اسم المستخدم حروف إنجليزية وأرقام فقط (3-30)"),
  nameAr: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(20).optional(),
  password: z.string().min(6).max(100),
  role: z.enum(ROLES),
  branchId: z.number().int().nullable().optional(),
  deliveryCode: z.string().trim().max(30).optional(),
});

export async function POST(req: Request) {
  const a = await requireUser();
  if ("res" in a) return a.res;
  if (a.user.role !== "system_admin") return fail("إضافة المستخدمين لمدير النظام فقط", 403);
  const parsed = create.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "بيانات غير صحيحة");
  const db = await getDb();
  const { password, ...rest } = parsed.data;
  try {
    const [row] = await db.insert(users).values({ ...rest, passwordHash: await bcrypt.hash(password, 10) }).returning(pub);
    await audit({ actorUserId: a.user.id, entityType: "user", entityId: row.id, action: "create", newValue: { username: row.username, role: row.role } });
    return NextResponse.json({ user: row });
  } catch {
    return fail("اسم المستخدم مستخدم من قبل");
  }
}
