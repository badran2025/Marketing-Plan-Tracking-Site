import type { TaskStatus, UserRole, GoogleProfileStatus } from "@/db/schema";

export const PLAN_START = "2026-12-02";
export const PLAN_END = "2026-12-31";
/** counting window of week 1 starts 29 Nov (a Sunday); editable later via settings */
export const COUNT_WINDOW_START = "2026-11-29";
export const RANKING_SUNDAYS = ["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"] as const;
export const FINAL_REPORT_DATE = "2026-12-31";

export const ROLE_LABELS: Record<UserRole, string> = {
  admin_manager: "المدير الإداري",
  operations_manager: "مدير التشغيل",
  branch_manager: "مديرين الفروع",
  branch_staff: "العاملين في الفروع",
  delivery_staff: "عاملين التوصيل",
  customer_service: "خدمة العملاء",
  marketing_manager: "الماركتنج مانجر",
  social_media: "السوشيال ميديا سبيشاليست",
  media_buyer: "الميديا بايرز",
  system_admin: "مدير النظام",
};

/** URL slug for each role tab, in the build order agreed with the owner */
export const ROLE_TABS: { slug: string; role: UserRole }[] = [
  { slug: "admin-manager", role: "admin_manager" },
  { slug: "operations", role: "operations_manager" },
  { slug: "branch-managers", role: "branch_manager" },
  { slug: "branch-staff", role: "branch_staff" },
  { slug: "delivery", role: "delivery_staff" },
  { slug: "customer-service", role: "customer_service" },
  { slug: "marketing", role: "marketing_manager" },
  { slug: "social-media", role: "social_media" },
  { slug: "media-buyers", role: "media_buyer" },
];

export const ROLE_GOALS: Record<string, { goal: string; supervisor: string }> = {
  admin_manager: { goal: "متابعة كل الفرق في الخطة، واستلام النتائج منهم وترتيبها كل أحد.", supervisor: "التقرير للإدارة" },
  operations_manager: { goal: "حل أسباب الشكاوى اللي نزّلت التقييم، والتأكد إن الكروت والبروشورات توصل كل فرع وكل عامل توصيل.", supervisor: "المدير الإداري" },
  branch_manager: { goal: "كل عميل في الفرع يُطلب منه تقييم مكتوب، والفرع يحقق التارجت كل أسبوع.", supervisor: "مدير التشغيل" },
  branch_staff: { goal: "طلب التقييم من كل عميل، من غير استثناء.", supervisor: "مدير الفرع" },
  delivery_staff: { goal: "توزيع البروشورات المطبوعة مع كل أوردر، وبونص على كل عميل ييجي منها.", supervisor: "مدير التشغيل" },
  customer_service: { goal: "الرد على كل تقييم، ومتابعة كل عميل زعلان لحد ما مشكلته تتحل.", supervisor: "المدير الإداري" },
  marketing_manager: { goal: "بروفايلات الفروع على جوجل: رفع الصور، تحديث البروفايلات، استكمال الداتا الناقصة، وروابط سلة.", supervisor: "المدير الإداري" },
  social_media: { goal: "تجهيز كل الصور والتصميمات الجديدة للفروع وتسليمها للماركتنج مانجر.", supervisor: "الماركتنج مانجر" },
  media_buyer: { goal: "حملة Performance Max لكل فرع لوحده، عشان الفروع تظهر على جوجل ماب لحد ما التقييم يتحسن.", supervisor: "الماركتنج مانجر" },
};

export const STATUS_LABELS: Record<TaskStatus | "overdue", string> = {
  not_started: "لم تبدأ",
  in_progress: "قيد التنفيذ",
  submitted: "بانتظار الاعتماد",
  approved: "معتمدة ومغلقة",
  returned: "مرتجعة للتعديل",
  blocked: "متوقفة",
  overdue: "متأخرة",
};

export const STATUS_COLORS: Record<TaskStatus | "overdue", string> = {
  not_started: "bg-slate-100 text-slate-700 border-slate-200",
  in_progress: "bg-sky-100 text-sky-800 border-sky-200",
  submitted: "bg-amber-100 text-amber-800 border-amber-200",
  approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
  returned: "bg-orange-100 text-orange-800 border-orange-200",
  blocked: "bg-rose-100 text-rose-800 border-rose-200",
  overdue: "bg-red-100 text-red-800 border-red-300",
};

export const GOOGLE_STATUS_LABELS: Record<GoogleProfileStatus, string> = {
  unknown: "غير محدد",
  active: "نشط",
  suspended: "موقوف على جوجل",
  unverified: "غير موثق",
  verified_unified: "موثق باسم موحد",
};

export const RECURRENCE_LABELS: Record<string, string> = {
  once: "مرة واحدة",
  daily: "يوميًا",
  weekly_sunday: "كل أحد",
  weekly_saturday: "كل سبت",
  monday_after_sunday: "كل اثنين بعد الترتيب",
  event: "عند حدوث الحالة",
};
