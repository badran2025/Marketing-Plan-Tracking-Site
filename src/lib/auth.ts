import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { users, type ApprovalLevel, type UserRole } from "@/db/schema";
import { eq } from "drizzle-orm";

const COOKIE_NAME = "kleen_session";

function getSecretKey() {
  const secret = process.env.AUTH_SECRET || "kleen-dev-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export interface SessionUser {
  id: number;
  username: string;
  nameAr: string;
  email: string;
  phone: string;
  role: UserRole;
  branchId: number | null;
  deliveryCode: string;
  canApprove: boolean;
  approvalLevel: ApprovalLevel;
}

export async function createSessionToken(userId: number): Promise<string> {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecretKey());
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, getSecretKey());
    const userId = Number(payload.userId);
    if (!userId) return null;

    const db = await getDb();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const user = rows[0];
    if (!user || !user.isActive) return null;

    return {
      id: user.id,
      username: user.username,
      nameAr: user.nameAr,
      email: user.email || "",
      phone: user.phone || "",
      role: user.role,
      branchId: user.branchId ?? null,
      deliveryCode: user.deliveryCode || "",
      canApprove: user.canApprove,
      approvalLevel: user.approvalLevel,
    };
  } catch {
    return null;
  }
}
