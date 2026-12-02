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
  // v2: a task that runs across branches is ONE task with a per-branch breakdown; drop the untouched per-branch copies made by v1
  await db.execute(sql`delete from task_history where instance_id in (select id from task_instances where branch_id is not null and status = 'not_started' and note = '' and link_values = '{}'::jsonb and form_data = '{}'::jsonb)`);
  await db.execute(sql`delete from task_instances where branch_id is not null and status = 'not_started' and note = '' and link_values = '{}'::jsonb and form_data = '{}'::jsonb`);
  const [tpls, allUsers] = await Promise.all([
    db.select().from(taskTemplates).where(eq(taskTemplates.isActive, true)),
    db.select().from(users).where(eq(users.isActive, true)),
  ]);
  const byRole = (role: UserRole) => allUsers.find((u) => u.role === role) ?? null;

  const rows: (typeof taskInstances.$inferInsert)[] = [];
  for (const t of tpls) {
    const dates = dueDatesFor(t);
    for (const date of dates) {
      const owner = t.defaultOwnerUserId ?? byRole(t.role)?.id ?? null;
      const approver = t.defaultApproverUserId ?? byRole(t.followerRole)?.id ?? null;
      rows.push({ templateId: t.id, branchId: null, dueDate: date, ownerUserId: owner, approverUserId: approver });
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

const DATA_VERSION = 2;
let seededOnce = false;

/** Runs the idempotent seed once per server instance, and again whenever the data version bumps. */
export async function ensureSeeded() {
  if (seededOnce) return;
  const db = await getDb();
  const [row] = await db.select().from(settings).where(eq(settings.key, "data_version")).limit(1);
  if (!row || Number(row.value) < DATA_VERSION) {
    await runSeed();
    await db.insert(settings).values({ key: "data_version", value: DATA_VERSION, descriptionAr: "إصدار بيانات النظام (لا تعدله)" }).onConflictDoUpdate({ target: settings.key, set: { value: DATA_VERSION } });
  }
  seededOnce = true;
}

// `npm run db:seed`
if (process.argv[1]?.endsWith("seed.ts")) {
  runSeed().then((n) => {
    console.log(`seed done, ${n} new task instances`);
    process.exit(0);
  });
}
