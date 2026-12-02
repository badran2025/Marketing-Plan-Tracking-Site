import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { taskAttachments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "غير مصرح" }, { status: 401 });

  const { id } = await context.params;
  const attachmentId = Number(id);
  if (!attachmentId) return NextResponse.json({ error: "معرف غير صالح" }, { status: 400 });

  const db = await getDb();
  const [att] = await db
    .select()
    .from(taskAttachments)
    .where(eq(taskAttachments.id, attachmentId))
    .limit(1);

  if (!att) return NextResponse.json({ error: "الملف غير موجود" }, { status: 404 });

  const buffer = Buffer.from(att.dataBase64, "base64");
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": att.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(att.fileName)}"`,
    },
  });
}
