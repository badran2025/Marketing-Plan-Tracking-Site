import { z } from "zod";
import { PLAN_END_DATE, PLAN_START_DATE } from "./constants";
import { GOOGLE_PROFILE_STATUSES, ROLES, TASK_STATUSES } from "@/db/schema";

export const saudiMobileSchema = z
  .string()
  .trim()
  .regex(/^(05\d{8}|9665\d{8}|\+9665\d{8})$/, "رقم الجوال يجب أن يكون سعودياً صحيحاً (مثال: 05XXXXXXXX)");

export const planDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "صيغة التاريخ غير صحيحة")
  .refine((d) => d >= PLAN_START_DATE && d <= PLAN_END_DATE, {
    message: `التاريخ يجب أن يكون ضمن فترة الخطة (${PLAN_START_DATE} إلى ${PLAN_END_DATE})`,
  });

export const taskTransitionSchema = z.object({
  toStatus: z.enum(TASK_STATUSES),
  comment: z.string().max(1000).optional(),
  evidenceUrl: z.string().max(500).optional(),
  evidenceNotes: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
});

export const branchUpdateSchema = z.object({
  workingStatus: z.string().min(1).max(50).optional(),
  workingHours: z.string().max(200).optional(),
  googleStatus: z.enum(GOOGLE_PROFILE_STATUSES).optional(),
  googleCaseStatus: z.string().max(200).optional(),
  googleLastContact: z.string().max(50).optional(),
  whatsappNumber: z.string().max(30).optional(),
  descriptionAr: z.string().max(1000).optional(),
  deliveryRange: z.string().max(300).optional(),
  sallaTrackingLink: z.string().max(500).optional(),
  googleReviewLink: z.string().max(500).optional(),
  weeklyTarget: z.number().int().min(1).max(500).optional(),
  dailyBudgetSar: z.number().int().min(0).max(100000).optional(),
  nfcCardsDelivered: z.boolean().optional(),
  nfcCardsPlaced: z.boolean().optional(),
});

export const createUserSchema = z.object({
  username: z.string().min(3).max(50),
  nameAr: z.string().min(2).max(100),
  email: z.string().email().or(z.literal("")).optional(),
  phone: z.string().max(30).optional(),
  password: z.string().min(6).max(100),
  role: z.enum(ROLES),
  branchId: z.number().int().nullable().optional(),
  deliveryCode: z.string().max(30).optional(),
  canApprove: z.boolean().default(false),
  approvalLevel: z.enum(["none", "initial", "final", "both"]).default("none"),
});
