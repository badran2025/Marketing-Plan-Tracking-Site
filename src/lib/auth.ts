import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users, type UserRole } from "@/db/schema";

const COOKIE = "kleen_session";
const key = () => new TextEncoder().encode(process.env.AUTH_SECRET || "kleen-dev-secret-change-in-production-32chars");

export interface SessionUser {
  id: number;
  username: string;
  nameAr: string;
  role: UserRole;
  branchId: number | null;
}

export async function createSession(userId: number) {
  const token = await new SignJWT({ userId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("30d").sign(key());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const token = (await cookies()).get(COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, key());
    const db = await getDb();
    const [u] = await db.select().from(users).where(eq(users.id, Number(payload.userId))).limit(1);
    if (!u || !u.isActive) return null;
    return { id: u.id, username: u.username, nameAr: u.nameAr, role: u.role, branchId: u.branchId ?? null };
  } catch {
    return null;
  }
}

/** roles that see everything */
export const isSeeAll = (u: { role: UserRole }) => u.role === "system_admin" || u.role === "admin_manager";
