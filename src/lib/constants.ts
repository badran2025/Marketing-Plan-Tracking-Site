import type { GoogleProfileStatus, TaskStatus, UserRole } from "@/db/schema";

export const PLAN_START_DATE = "2026-12-02";
export const PLAN_END_DATE = "2026-12-31";
export const RANKING_SUNDAYS = [
  "2026-12-06",
  "2026-12-13",
  "2026-12-20",
  "2026-12-27",
] as const;

export const ROLE_LABELS_AR: Record<UserRole, string> = {
  admin_manager: "المدير الإداري",
  operations_manager: "مدير التشغيل",
  branch_manager: "مديرين الفروع",
  branch_staff: "العاملين في الفروع",
  delivery_staff: "عاملين التوصيل",
  customer_service: "خدمة العملاء",
  marketing_manager: "الماركتنج مانجر",
  social_media: "السوشيال ميديا سبيشاليست",
  media_buyer: "الميديا بايرز",
  approver: "المعتمد",
  system_admin: "مدير النظام",
};

export const ROLE_LABELS_EN: Record<UserRole, string> = {
  admin_manager: "Administrative Manager",
  operations_manager: "Operations Manager",
  branch_manager: "Branch Managers",
  branch_staff: "Branch Staff",
  delivery_staff: "Delivery Staff",
  customer_service: "Customer Service",
  marketing_manager: "Marketing Manager",
  social_media: "Social Media Specialist",
  media_buyer: "Media Buyers",
  approver: "Approver",
  system_admin: "System Admin",
};

export const ROLE_SLUGS: Record<string, UserRole> = {
  "admin-manager": "admin_manager",
  "operations-manager": "operations_manager",
  "branch-managers": "branch_manager",
  "branch-staff": "branch_staff",
  "delivery-staff": "delivery_staff",
  "customer-service": "customer_service",
  "marketing-manager": "marketing_manager",
  "social-media": "social_media",
  "media-buyers": "media_buyer",
};

export const STATUS_LABELS_AR: Record<TaskStatus | "overdue", string> = {
  not_started: "لم تبدأ",
  in_progress: "قيد التنفيذ",
  submitted: "تم التسليم",
  under_review: "تحت المراجعة",
  initial_approved: "اعتماد أولي (التسويق)",
  approved_closed: "معتمدة ومغلقة",
  returned_for_correction: "مرتجعة للتعديل",
  blocked: "متوقفة (عائق)",
  overdue: "متأخرة",
};

export const STATUS_COLORS: Record<TaskStatus | "overdue", string> = {
  not_started: "bg-slate-100 text-slate-700 border-slate-200",
  in_progress: "bg-sky-100 text-sky-800 border-sky-200",
  submitted: "bg-amber-100 text-amber-800 border-amber-200",
  under_review: "bg-indigo-100 text-indigo-800 border-indigo-200",
  initial_approved: "bg-teal-100 text-teal-800 border-teal-200",
  approved_closed: "bg-emerald-100 text-emerald-800 border-emerald-200",
  returned_for_correction: "bg-orange-100 text-orange-800 border-orange-200",
  blocked: "bg-rose-100 text-rose-800 border-rose-200",
  overdue: "bg-red-100 text-red-800 border-red-300",
};

export const GOOGLE_STATUS_LABELS_AR: Record<GoogleProfileStatus, string> = {
  active: "نشط",
  suspended: "موقوف على جوجل",
  unverified: "غير موثق",
  verified_unified: "موثق باسم موحد",
};

export const GOOGLE_STATUS_COLORS: Record<GoogleProfileStatus, string> = {
  active: "bg-emerald-100 text-emerald-800",
  verified_unified: "bg-teal-100 text-teal-800",
  unverified: "bg-amber-100 text-amber-800",
  suspended: "bg-red-100 text-red-800",
};

export function getTodayRiyadh(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function formatArabicGregorianDate(dateStr: string): string {
  if (!dateStr) return "-";
  const date = new Date(`${dateStr}T12:00:00+03:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
    timeZone: "Asia/Riyadh",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}
