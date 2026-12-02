import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { getDb } from "@/db";
import { taskTemplates } from "@/db/schema";
import { requireUser } from "@/lib/api";

export async function GET() {
  const a = await requireUser();
  if ("res" in a) return a.res;
  const db = await getDb();
  return NextResponse.json({ templates: await db.select().from(taskTemplates).orderBy(asc(taskTemplates.sortOrder)) });
}
