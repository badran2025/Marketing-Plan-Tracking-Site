import { pgTable, serial, text, integer, boolean, timestamp, jsonb, unique } from "drizzle-orm/pg-core";

export const ROLES = [
  "admin_manager",
  "operations_manager",
  "branch_manager",
  "branch_staff",
  "delivery_staff",
  "customer_service",
  "marketing_manager",
  "social_media",
  "media_buyer",
  "system_admin",
] as const;
export type UserRole = (typeof ROLES)[number];

export const TASK_STATUSES = [
  "not_started",
  "in_progress",
  "submitted",
  "approved",
  "returned",
  "blocked",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const GOOGLE_PROFILE_STATUSES = ["unknown", "active", "suspended", "unverified", "verified_unified"] as const;
export type GoogleProfileStatus = (typeof GOOGLE_PROFILE_STATUSES)[number];

/** how a template repeats */
export const RECURRENCES = ["once", "daily", "weekly_sunday", "weekly_saturday", "monday_after_sunday", "event"] as const;
export type Recurrence = (typeof RECURRENCES)[number];

export type FieldDef = {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "select" | "date" | "checkbox";
  options?: string[];
  required?: boolean;
  hint?: string;
};
export type LinkDef = { key: string; label: string; hint?: string; required?: boolean };

export const branches = pgTable("branches", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  workingStatus: text("working_status").notNull().default("operating"),
  workingHours: text("working_hours").default(""),
  googleStatus: text("google_status").notNull().default("unknown").$type<GoogleProfileStatus>(),
  googleCaseStatus: text("google_case_status").default(""),
  googleLastContact: text("google_last_contact").default(""),
  whatsappNumber: text("whatsapp_number").default(""),
  descriptionAr: text("description_ar").default(""),
  socialLinks: jsonb("social_links").$type<Record<string, string>>().default({}),
  deliveryRange: text("delivery_range").default(""),
  sallaTrackingLink: text("salla_tracking_link").default(""),
  googleReviewLink: text("google_review_link").default(""),
  weeklyTarget: integer("weekly_target").notNull().default(10),
  dailyBudgetSar: integer("daily_budget_sar").default(0),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  phone: text("phone").default(""),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().$type<UserRole>(),
  branchId: integer("branch_id").references(() => branches.id),
  deliveryCode: text("delivery_code").default(""),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/** Definition of a task: what exactly is required, what is delivered, to whom, how, how often. */
export const taskTemplates = pgTable("task_templates", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  role: text("role").notNull().$type<UserRole>(),
  titleAr: text("title_ar").notNull(),
  requirementAr: text("requirement_ar").notNull().default(""), // المطلوب بالظبط
  deliverableAr: text("deliverable_ar").notNull().default(""), // اللي هيتسلم
  toRole: text("to_role").$type<UserRole>(), // يتسلم لمين
  followerRole: text("follower_role").notNull().$type<UserRole>(),
  recurrence: text("recurrence").notNull().default("once").$type<Recurrence>(),
  isWeeklyReport: boolean("is_weekly_report").notNull().default(false),
  dueDate: text("due_date"), // for once
  startDate: text("start_date"),
  endDate: text("end_date"),
  perBranch: boolean("per_branch").notNull().default(false),
  branchSlugs: jsonb("branch_slugs").$type<string[]>().default([]), // restrict per-branch tasks
  slaText: text("sla_text").default(""),
  acceptanceAr: text("acceptance_ar").default(""),
  links: jsonb("links").$type<LinkDef[]>().default([]), // الملفات/الروابط المطلوبة
  fields: jsonb("fields").$type<FieldDef[]>().default([]), // بيانات تُدخل في النظام
  dependsOn: text("depends_on").default(""),
  defaultOwnerUserId: integer("default_owner_user_id").references(() => users.id),
  defaultApproverUserId: integer("default_approver_user_id").references(() => users.id),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/** One occurrence of a template (a day, a Sunday, a branch...). */
export const taskInstances = pgTable(
  "task_instances",
  {
    id: serial("id").primaryKey(),
    templateId: integer("template_id").notNull().references(() => taskTemplates.id),
    branchId: integer("branch_id").references(() => branches.id),
    dueDate: text("due_date").notNull(),
    ownerUserId: integer("owner_user_id").references(() => users.id),
    approverUserId: integer("approver_user_id").references(() => users.id),
    status: text("status").notNull().default("not_started").$type<TaskStatus>(),
    linkValues: jsonb("link_values").$type<Record<string, string>>().default({}),
    formData: jsonb("form_data").$type<Record<string, unknown>>().default({}),
    /** per-branch breakdown for tasks that run across branches: { [branchId]: { [linkKey|fieldKey]: value } } */
    branchData: jsonb("branch_data").$type<Record<string, Record<string, unknown>>>().default({}),
    note: text("note").default(""),
    blockedReason: text("blocked_reason").default(""),
    returnComment: text("return_comment").default(""),
    submittedBy: integer("submitted_by").references(() => users.id),
    submittedAt: timestamp("submitted_at"),
    approvedBy: integer("approved_by").references(() => users.id),
    approvedAt: timestamp("approved_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [unique("task_instances_unique").on(t.templateId, t.dueDate, t.branchId)]
);

export const taskHistory = pgTable("task_history", {
  id: serial("id").primaryKey(),
  instanceId: integer("instance_id").notNull().references(() => taskInstances.id),
  actorUserId: integer("actor_user_id").references(() => users.id),
  fromStatus: text("from_status").notNull(),
  toStatus: text("to_status").notNull(),
  comment: text("comment").default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<number | null>(),
  descriptionAr: text("description_ar").default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  actorUserId: integer("actor_user_id").references(() => users.id),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  action: text("action").notNull(),
  oldValue: jsonb("old_value"),
  newValue: jsonb("new_value"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  titleAr: text("title_ar").notNull(),
  bodyAr: text("body_ar").notNull().default(""),
  link: text("link").default("/"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
