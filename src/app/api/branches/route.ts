import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { branches } from "@/db/schema";
import { requireUser } from "@/lib/api";

export async function GET() {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const db = await getDb();
  return NextResponse.json({ branches: await db.select().from(branches).where(eq(branches.isArchived, false)).orderBy(asc(branches.id)) });
}
