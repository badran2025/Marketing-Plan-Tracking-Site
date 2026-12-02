import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST() {
  const user = await getCurrentUser();
  if (user) {
    await recordAuditLog({
      actorUserId: user.id,
      entityType: "auth",
      entityId: user.id,
      action: "logout",
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
