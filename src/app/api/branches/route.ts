import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { branches } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const db = await getDb();
  const rows = await db
    .select()
    .from(branches)
    .where(eq(branches.isArchived, false))
    .orderBy(asc(branches.id));

  return NextResponse.json({ branches: rows });
}
