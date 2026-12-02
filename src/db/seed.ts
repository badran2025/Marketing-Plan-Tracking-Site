import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { getDb, type Db } from "./index";
import { branches, settings, taskInstances, taskTemplates, users, type UserRole } from "./schema";
import { TEMPLATES } from "./templates";
import { dueDatesFor } from "@/lib/schedule";

const BRANCHES = [
  { slug: "nozha", nameAr: "النزهة", nameEn: "Al-Nozha" },
  { slug: "dhahrat-laban", nameAr: "ظهرة لبن", nameEn: "Dhahrat Laban" },
  { slug: "taawun", nameAr: "التعاون", nameEn: "Al-Taawun" },
  { slug: "yasmin", nameAr: "الياسمين", nameEn: "Al-Yasmin" },
  { slug: "wurud", nameAr: "الورود", nameEn: "Al-Wurud" },
  { slug: "arid", nameAr: "العارض", nameEn: "Al-Arid" },
  { slug: "rimal-najjari", nameAr: "الرمال (النجاري)", nameEn: "Al-Rimal (Al-Najjari)" },
  { slug: "rimal-mbs", nameAr: "الرمال (محمد بن سلمان)", nameEn: "Al-Rimal (MBS)" },
  { slug: "rawdah-jeddah", nameAr: "الروضة - جدة", nameEn: "Al-Rawdah - Jeddah" },
  { slug: "dammam", nameAr: "الدمام", nameEn: "Dammam" },
];

const USERS: { username: string; nameAr: string; role: UserRole }[] = [
  { username: "sysadmin", nameAr: "مدير النظام", role: "system_admin" },
  { username: "sameh", nameAr: "أ. سميح حسين", role: "admin_manager" },
  { username: "hamza", nameAr: "أ. حمزة", role: "operations_manager" },
  { username: "amal", nameAr: "أ. أمل", role: "customer_service" },
  { username: "mohamed", nameAr: "أ. محمد", role: "marketing_manager" },
  { username: "social", nameAr: "السوشيال ميديا سبيشاليست", role: "social_media" },
  { username: "buyer", nameAr: "الميديا بايرز", role: "media_buyer" },
  { username: "branch_mgr", nameAr: "حساب مدير فرع (للتجربة)", role: "branch_manager" },
  { username: "staff", nameAr: "حساب موظف فرع (للتجربة)", role: "branch_staff" },
  { username: "delivery", nameAr: "حساب عامل توصيل (للتجربة)", role: "delivery_staff" },
];

const SETTINGS = [
  { key: "branch_weekly_target", value: 10, descriptionAr: "تارجت التقييمات المكتوبة الأسبوعي لكل فرع (مقترح)" },
  { key: "branch_prize_per_week", value: null, descriptionAr: "قيمة جائزة مدير الفرع الأسبوعية (تحددها الإدارة)" },
  { key: "delivery_weekly_target", value: null, descriptionAr: "تارجت عميل/أسبوع لكل عامل توصيل (تحدده الإدارة)" },
  { key: "delivery_bonus_per_customer", value: null, descriptionAr: "بونص عن كل عميل بكود عامل التوصيل (تحدده الإدارة)" },
  { key: "media_daily_budget_per_branch", value: null, descriptionAr: "الميزانية اليومية لكل فرع للميديا بايرز (تحددها الإدارة)" },
  { key: "reward_code_value_sar", value: 25, descriptionAr: "قيمة كود خصم الباقات للعميل" },
  { key: "reward_free_wash_cap_sar", value: 20, descriptionAr: "سقف الغسلة المجانية للعميل" },
];

export async function seedBase(db: Db) {
  const pw = await bcrypt.hash(process.env.SEED_PASSWORD || "kleen2026", 10);
  for (const b of BRANCHES) {
    await db
      .insert(branches)
      .values({ ...b, sallaTrackingLink: `shop.kleen.sa/?utm_source=google&utm_medium=gbp&utm_campaign=${b.slug}` })
      .onConflictDoNothing();
  }
  // the owner gave the example slug for Nozha as `nozha`; other slugs follow the same pattern
  await db.update(branches).set({ sallaTrackingLink: "shop.kleen.sa/?utm_source=google&utm_medium=gbp&utm_campaign=nozha" }).where(eq(branches.slug, "nozha"));
  for (const u of USERS) {
    await db.insert(users).values({ ...u, passwordHash: pw }).onConflictDoNothing();
  }
  for (const s of SETTINGS) {
    await db.insert(settings).values(s).onConflictDoNothing();
  }
}

export async function seedTemplates(db: Db) {
  let order = 0;
  for (const t of TEMPLATES) {
    order += 1;
    const content = {
      role: t.role,
      titleAr: t.titleAr,
      requirementAr: t.requirementAr,
      deliverableAr: t.deliverableAr,
      toRole: t.toRole ?? null,
      followerRole: t.followerRole,
      recurrence: t.recurrence,
      isWeeklyReport: t.weeklyReport ?? false,
      dueDate: t.dueDate ?? null,
      startDate: t.startDate ?? null,
      endDate: t.endDate ?? null,
      perBranch: t.perBranch ?? false,
      branchSlugs: t.branchSlugs ?? [],
      slaText: t.slaText ?? "",
      acceptanceAr: t.acceptanceAr ?? "",
      links: t.links ?? [],
      fields: t.fields ?? [],
      dependsOn: t.dependsOn ?? "",
      sortOrder: order,
    };
    await db
      .insert(taskTemplates)
      .values({ code: t.code, ...content })
      .onConflictDoUpdate({ target: taskTemplates.code, set: { ...content, updatedAt: new Date() } });
  }
}

/** Create every missing instance (idempotent). Never touches instances that already exist. */
export async function generateInstances(db: Db): Promise<number> {
  const [tpls, allBranches, allUsers] = await Promise.all([
    db.select().from(taskTemplates).where(eq(taskTemplates.isActive, true)),
    db.select().from(branches).where(eq(branches.isArchived, false)),
    db.select().from(users).where(eq(users.isActive, true)),
  ]);
  const byRole = (role: UserRole, branchId?: number | null) =>
    allUsers.find((u) => u.role === role && (branchId == null || u.branchId === branchId)) ?? allUsers.find((u) => u.role === role) ?? null;

  const rows: (typeof taskInstances.$inferInsert)[] = [];
  for (const t of tpls) {
    const dates = dueDatesFor(t);
    const targets = t.perBranch ? allBranches.filter((b) => !t.branchSlugs?.length || t.branchSlugs.includes(b.slug)) : [null];
    for (const date of dates) {
      for (const b of targets) {
        const owner = t.defaultOwnerUserId ?? (t.role === "branch_manager" && b ? allUsers.find((u) => u.role === "branch_manager" && u.branchId === b.id)?.id ?? null : byRole(t.role)?.id ?? null);
        const approver = t.defaultApproverUserId ?? byRole(t.followerRole)?.id ?? null;
        rows.push({ templateId: t.id, branchId: b?.id ?? null, dueDate: date, ownerUserId: owner, approverUserId: approver });
      }
    }
  }
  let inserted = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const res = await db.insert(taskInstances).values(rows.slice(i, i + 200)).onConflictDoNothing().returning({ id: taskInstances.id });
    inserted += res.length;
  }
  return inserted;
}

export async function runSeed() {
  const db = await getDb();
  await seedBase(db);
  await seedTemplates(db);
  const n = await generateInstances(db);
  return n;
}

export async function ensureSeeded() {
  const db = await getDb();
  const [{ c }] = await db.select({ c: sql<number>`count(*)::int` }).from(taskInstances);
  if (c === 0) await runSeed();
}

// `npm run db:seed`
if (process.argv[1]?.endsWith("seed.ts")) {
  runSeed().then((n) => {
    console.log(`seed done, ${n} new task instances`);
    process.exit(0);
  });
}
