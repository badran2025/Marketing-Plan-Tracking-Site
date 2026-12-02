import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { generateInstances } from "@/db/seed";
import { fail, requireUser } from "@/lib/api";
import { audit } from "@/lib/audit";

export async function POST() {
  const a = await requireUser();
  if ("res" in a) return a.res;
  if (a.user.role !== "system_admin") return fail("لمدير النظام فقط", 403);
  const n = await generateInstances(await getDb());
  await audit({ actorUserId: a.user.id, entityType: "system", entityId: "instances", action: "generate", newValue: { created: n } });
  return NextResponse.json({ created: n });
}
