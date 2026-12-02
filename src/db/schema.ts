import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";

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
  "approver",
  "system_admin",
] as const;

export type UserRole = (typeof ROLES)[number];

export const TASK_STATUSES = [
  "not_started",
  "in_progress",
  "submitted",
  "under_review",
  "initial_approved",
  "approved_closed",
  "returned_for_correction",
  "blocked",
] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const GOOGLE_PROFILE_STATUSES = [
  "active",
  "suspended",
  "unverified",
  "verified_unified",
] as const;

export type GoogleProfileStatus = (typeof GOOGLE_PROFILE_STATUSES)[number];

export const APPROVAL_LEVELS = ["none", "initial", "final", "both"] as const;
export type ApprovalLevel = (typeof APPROVAL_LEVELS)[number];

export const branches = pgTable("branches", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  workingStatus: text("working_status").notNull().default("operating"),
  workingHours: text("working_hours").default(""),
  googleStatus: text("google_status").notNull().default("active"),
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
  nfcCardsDelivered: boolean("nfc_cards_delivered").notNull().default(false),
  nfcCardsPlaced: boolean("nfc_cards_placed").notNull().default(false),
  nfcPhotoUrl: text("nfc_photo_url").default(""),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  nameAr: text("name_ar").notNull(),
  email: text("email").default(""),
  phone: text("phone").default(""),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().$type<UserRole>(),
  branchId: integer("branch_id").references(() => branches.id),
  deliveryCode: text("delivery_code").default(""),
  canApprove: boolean("can_approve").notNull().default(false),
  approvalLevel: text("approval_level").notNull().default("none").$type<ApprovalLevel>(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  role: text("role").notNull().$type<UserRole>(),
  titleAr: text("title_ar").notNull(),
  descriptionAr: text("description_ar").notNull().default(""),
  ownerUserId: integer("owner_user_id").references(() => users.id),
  branchId: integer("branch_id").references(() => branches.id),
  followerRole: text("follower_role").notNull().$type<UserRole>(),
  dueDate: text("due_date").notNull(), // YYYY-MM-DD in Asia/Riyadh
  recurrenceRule: text("recurrence_rule").notNull().default("once"), // once | daily | weekly_sunday | week_1 | continuous | on_event
  slaText: text("sla_text").notNull().default(""),
  deliveryFormat: text("delivery_format").notNull().default("تأكيد في النظام + مرفق"),
  evidenceUrl: text("evidence_url").default(""),
  evidenceNotes: text("evidence_notes").default(""),
  notes: text("notes").default(""),
  status: text("status").notNull().default("not_started").$type<TaskStatus>(),
  blockedReason: text("blocked_reason").default(""),
  submittedBy: integer("submitted_by").references(() => users.id),
  submittedAt: timestamp("submitted_at"),
  initialApprovedBy: integer("initial_approved_by").references(() => users.id),
  initialApprovedAt: timestamp("initial_approved_at"),
  approvedBy: integer("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  returnComment: text("return_comment").default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const taskHistory = pgTable("task_history", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id")
    .notNull()
    .references(() => tasks.id),
  actorUserId: integer("actor_user_id").references(() => users.id),
  fromStatus: text("from_status").notNull(),
  toStatus: text("to_status").notNull(),
  comment: text("comment").default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const taskAttachments = pgTable("task_attachments", {
  id: serial("id").primaryKey(),
  taskId: integer("task_id")
    .notNull()
    .references(() => tasks.id),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  dataBase64: text("data_base64").notNull(),
  uploadedBy: integer("uploaded_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const weeklyDeliverables = pgTable("weekly_deliverables", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  role: text("role").notNull().$type<UserRole>(),
  toRole: text("to_role").notNull().$type<UserRole>().default("admin_manager"),
  titleAr: text("title_ar").notNull(),
  weekNumber: integer("week_number").notNull(), // 1..4 (Sundays) + 5 (Thu 31 Dec final)
  dueDate: text("due_date").notNull(),
  status: text("status").notNull().default("not_started").$type<TaskStatus>(),
  payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
  attachmentUrl: text("attachment_url").default(""),
  notes: text("notes").default(""),
  submittedBy: integer("submitted_by").references(() => users.id),
  submittedAt: timestamp("submitted_at"),
  initialApprovedBy: integer("initial_approved_by").references(() => users.id),
  initialApprovedAt: timestamp("initial_approved_at"),
  approvedBy: integer("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at"),
  returnComment: text("return_comment").default(""),
  isArchived: boolean("is_archived").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  descriptionAr: text("description_ar").default(""),
  updatedBy: integer("updated_by").references(() => users.id),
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
  targetRole: text("target_role").$type<UserRole>(),
  titleAr: text("title_ar").notNull(),
  bodyAr: text("body_ar").notNull(),
  link: text("link").default("/"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
