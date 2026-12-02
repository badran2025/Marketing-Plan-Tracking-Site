import { NextResponse } from "next/server";
import { getCurrentUser, type SessionUser } from "./auth";
import { ensureSeeded } from "@/db/seed";

export async function requireUser(): Promise<{ user: SessionUser } | { res: NextResponse }> {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (!user) return { res: NextResponse.json({ error: "غير مصرح، سجّل الدخول" }, { status: 401 }) };
  return { user };
}

export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
