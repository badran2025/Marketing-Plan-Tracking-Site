import bcrypt from "bcryptjs";
import { getDb } from "./index";
import {
  branches,
  settings,
  tasks,
  users,
  weeklyDeliverables,
  type ApprovalLevel,
  type GoogleProfileStatus,
  type UserRole,
} from "./schema";
import { sql } from "drizzle-orm";

const SEED_BRANCHES: Array<{
  slug: string;
  nameAr: string;
  nameEn: string;
  googleStatus: GoogleProfileStatus;
  descriptionAr?: string;
}> = [
  { slug: "nozha", nameAr: "النزهة", nameEn: "Al-Nozha", googleStatus: "active" },
  { slug: "dhahrat-laban", nameAr: "ظهرة لبن", nameEn: "Dhahrat Laban", googleStatus: "unverified" },
  { slug: "taawun", nameAr: "التعاون", nameEn: "Al-Taawun", googleStatus: "active" },
  { slug: "yasmin", nameAr: "الياسمين", nameEn: "Al-Yasmin", googleStatus: "active" },
  { slug: "wurud", nameAr: "الورود", nameEn: "Al-Wurud", googleStatus: "unverified" },
  { slug: "arid", nameAr: "العارض", nameEn: "Al-Arid", googleStatus: "active" },
  { slug: "rimal-najjari", nameAr: "الرمال (النجاري)", nameEn: "Al-Rimal (Al-Najjari)", googleStatus: "unverified" },
  { slug: "rimal-mbs", nameAr: "الرمال (محمد بن سلمان)", nameEn: "Al-Rimal (MBS)", googleStatus: "suspended" },
  { slug: "rawdah-jeddah", nameAr: "الروضة - جدة", nameEn: "Al-Rawdah - Jeddah", googleStatus: "unverified" },
  { slug: "dammam", nameAr: "الدمام", nameEn: "Dammam", googleStatus: "suspended" },
];

const SEED_USERS: Array<{
  username: string;
  nameAr: string;
  role: UserRole;
  canApprove: boolean;
  approvalLevel: ApprovalLevel;
  deliveryCode?: string;
  branchSlug?: string;
}> = [
  { username: "sysadmin", nameAr: "مدير النظام", role: "system_admin", canApprove: true, approvalLevel: "both" },
  { username: "admin_mgr", nameAr: "المدير الإداري (المعتمد النهائي)", role: "admin_manager", canApprove: true, approvalLevel: "final" },
  { username: "marketing_mgr", nameAr: "مدير التسويق (المعتمد الأولي)", role: "marketing_manager", canApprove: true, approvalLevel: "initial" },
  { username: "approver", nameAr: "المعتمد المعين", role: "approver", canApprove: true, approvalLevel: "final" },
  { username: "ops_mgr", nameAr: "مدير التشغيل", role: "operations_manager", canApprove: false, approvalLevel: "none" },
  { username: "branch_mgr_nozha", nameAr: "مدير فرع النزهة", role: "branch_manager", canApprove: false, approvalLevel: "none", branchSlug: "nozha" },
  { username: "staff_nozha", nameAr: "موظف فرع النزهة", role: "branch_staff", canApprove: false, approvalLevel: "none", branchSlug: "nozha" },
  { username: "delivery_01", nameAr: "مندوب توصيل 01", role: "delivery_staff", canApprove: false, approvalLevel: "none", deliveryCode: "DEL-01" },
  { username: "cs_lead", nameAr: "خدمة العملاء", role: "customer_service", canApprove: false, approvalLevel: "none" },
  { username: "social_spec", nameAr: "السوشيال ميديا سبيشاليست", role: "social_media", canApprove: false, approvalLevel: "none" },
  { username: "media_buyer", nameAr: "الميديا بايرز", role: "media_buyer", canApprove: false, approvalLevel: "none" },
];

const SEED_TASKS: Array<{
  code: string;
  role: UserRole;
  titleAr: string;
  descriptionAr: string;
  followerRole: UserRole;
  dueDate: string;
  recurrenceRule: string;
  slaText: string;
  deliveryFormat: string;
  sortOrder: number;
}> = [
  // 5.1 Administrative Manager
  { code: "AM-01", role: "admin_manager", titleAr: "تعميم القرار الإداري على كل الفروع والفرق", descriptionAr: "تعميم القرار الإداري وتسليم كل فريق ملف دوره.", followerRole: "approver", dueDate: "2026-12-02", recurrenceRule: "once", slaText: "الأربعاء 2 ديسمبر", deliveryFormat: "ملف التعميم + تأكيد الاستلام", sortOrder: 1 },
  { code: "AM-02", role: "admin_manager", titleAr: "متابعة يومية لكل فريق: ما أُنجز وما تأخر", descriptionAr: "متابعة كل فريق: خلّص إيه واتأخر في إيه.", followerRole: "approver", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "كل يوم", deliveryFormat: "ملخص متابعة يومي", sortOrder: 2 },
  { code: "AM-03", role: "admin_manager", titleAr: "استلام أرقام كل الفرق كل أحد", descriptionAr: "تقييمات كل فرع، شيت المكافآت، نتائج الحملات، حالة البروفايلات، وأكواد عاملين التوصيل.", followerRole: "approver", dueDate: "2026-12-06", recurrenceRule: "weekly_sunday", slaText: "كل أحد", deliveryFormat: "تقارير الفرق الأسبوعية", sortOrder: 3 },
  { code: "AM-04", role: "admin_manager", titleAr: "ترتيب الفروع وعاملين التوصيل وإعلان الفائزين", descriptionAr: "ترتيب الفروع وعاملين التوصيل حسب النتائج، وإعلان الترتيب والفائزين أيام 6 و13 و20 و27 ديسمبر.", followerRole: "approver", dueDate: "2026-12-06", recurrenceRule: "weekly_sunday", slaText: "كل أحد: 6 و13 و20 و27 ديسمبر", deliveryFormat: "جدول الترتيب المعتمد", sortOrder: 4 },
  { code: "AM-05", role: "admin_manager", titleAr: "اعتماد صرف جوائز مديرين الفروع وبونص التوصيل", descriptionAr: "اعتماد الصرف الأسبوعي بعد الترتيب.", followerRole: "approver", dueDate: "2026-12-07", recurrenceRule: "weekly_sunday", slaText: "كل أسبوع بعد الترتيب", deliveryFormat: "كشف الصرف المعتمد", sortOrder: 5 },
  { code: "AM-06", role: "admin_manager", titleAr: "رفع أي فرع أو فريق غير ملتزم للإدارة", descriptionAr: "تصعيد فوري في نفس اليوم لأي عدم التزام.", followerRole: "approver", dueDate: "2026-12-31", recurrenceRule: "on_event", slaText: "في نفس اليوم", deliveryFormat: "تذكرة تصعيد", sortOrder: 6 },
  { code: "AM-07", role: "admin_manager", titleAr: "التقرير الختامي بنتائج الشهر والتوصية", descriptionAr: "تقرير ختامي بنتائج الشهر وتوصية بالاستمرار أو التعديل.", followerRole: "approver", dueDate: "2026-12-31", recurrenceRule: "once", slaText: "الخميس 31 ديسمبر", deliveryFormat: "تقرير PDF/Excel معتمد", sortOrder: 7 },

  // 5.2 Operations Manager
  { code: "OM-01", role: "operations_manager", titleAr: "حل الشكاوى المتكررة من أساسها", descriptionAr: "نقص القطع، التلف، التأخير، وريحة ونظافة الغسيل (مثلاً مراجعة القطع مع العميل عند الاستلام والتسليم).", followerRole: "admin_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خطة الحل الأسبوع الأول + متابعة طول الشهر", deliveryFormat: "خطة عمل + تقرير حلول", sortOrder: 1 },
  { code: "OM-02", role: "operations_manager", titleAr: "توزيع كروت NFC على كل الفروع", descriptionAr: "توزيع كروت NFC والتأكد من وصولها لجميع الفروع.", followerRole: "admin_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خلال الأسبوع الأول", deliveryFormat: "جدول تسليم الكروت لكل فرع", sortOrder: 2 },
  { code: "OM-03", role: "operations_manager", titleAr: "توزيع البروشورات المطبوعة على عاملين التوصيل", descriptionAr: "كل عامل توصيل يستلم بروشورات بكوده الخاص.", followerRole: "admin_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خلال الأسبوع الأول", deliveryFormat: "سجل الكميات والأكواد", sortOrder: 3 },
  { code: "OM-04", role: "operations_manager", titleAr: "تأكيد بيانات الفروع للماركتنج مانجر", descriptionAr: "المواعيد، الفروع الشغالة فعلاً، فرعين الرمال، والفروع الموقوفة على جوجل.", followerRole: "admin_manager", dueDate: "2026-12-03", recurrenceRule: "once", slaText: "أول يومين", deliveryFormat: "ملف بيانات الفروع المؤكد", sortOrder: 4 },
  { code: "OM-05", role: "operations_manager", titleAr: "متابعة التزام مديرين الفروع بالكروت وطلب التقييم", descriptionAr: "متابعة يومية لالتزام مديرين الفروع.", followerRole: "admin_manager", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "كل يوم", deliveryFormat: "تقرير التزام يومي", sortOrder: 5 },
  { code: "OM-06", role: "operations_manager", titleAr: "حل أي شكوى محولة من خدمة العملاء والرد عليها", descriptionAr: "معالجة الشكاوى المحولة والرد خلال 24 ساعة.", followerRole: "admin_manager", dueDate: "2026-12-31", recurrenceRule: "on_event", slaText: "خلال 24 ساعة", deliveryFormat: "تحديث حالة الشكوى", sortOrder: 6 },

  // 5.3 Branch Managers
  { code: "BM-01", role: "branch_manager", titleAr: "وضع كروت NFC على كاونتر الاستلام والتسليم وعند المدخل", descriptionAr: "تثبيت الكروت فور وصولها مع صورة إثبات.", followerRole: "operations_manager", dueDate: "2026-12-06", recurrenceRule: "once", slaText: "أول يوم توصل فيه الكروت", deliveryFormat: "تأكيد + صورة إثبات", sortOrder: 1 },
  { code: "BM-02", role: "branch_manager", titleAr: "إلزام كل العاملين بطلب التقييم من كل عميل ومتابعتهم", descriptionAr: "إشراف يومي على جميع الموظفين.", followerRole: "operations_manager", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "كل يوم", deliveryFormat: "متابعة يومية", sortOrder: 2 },
  { code: "BM-03", role: "branch_manager", titleAr: "مراجعة شيت المكافآت والتأكد إن كل مكافأة قصادها تقييم مكتوب", descriptionAr: "مطابقة يومية لشيت المكافآت.", followerRole: "operations_manager", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "كل يوم", deliveryFormat: "مراجعة الشيت", sortOrder: 3 },
  { code: "BM-04", role: "branch_manager", titleAr: "تحقيق تارجت الفرع الأسبوعي (10 تقييمات مكتوبة)", descriptionAr: "الوصول لتارجت التقييمات المكتوبة أسبوعياً.", followerRole: "operations_manager", dueDate: "2026-12-06", recurrenceRule: "weekly_sunday", slaText: "كل أسبوع", deliveryFormat: "عداد التقييمات الأسبوعي", sortOrder: 4 },
  { code: "BM-05", role: "branch_manager", titleAr: "حل شكوى العميل في الفرع قبل ما يمشي وإبلاغ التشغيل بالمتكررة", descriptionAr: "احتواء الشكاوى فوراً في الفرع.", followerRole: "operations_manager", dueDate: "2026-12-31", recurrenceRule: "on_event", slaText: "في وقتها", deliveryFormat: "سجل الشكاوى", sortOrder: 5 },
  { code: "BM-06", role: "branch_manager", titleAr: "تسهيل تصوير الفرع للسوشيال ميديا", descriptionAr: "الواجهة، الداخل، والفريق.", followerRole: "operations_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خلال الأسبوع الأول", deliveryFormat: "تأكيد إتمام التصوير", sortOrder: 6 },
  { code: "BM-07", role: "branch_manager", titleAr: "تسليم شيت المكافآت لخدمة العملاء للمطابقة", descriptionAr: "تسليم الشيت كل أحد للمطابقة.", followerRole: "operations_manager", dueDate: "2026-12-06", recurrenceRule: "weekly_sunday", slaText: "كل أحد", deliveryFormat: "شيت المكافآت", sortOrder: 7 },

  // 5.4 Branch Staff
  { code: "BS-01", role: "branch_staff", titleAr: "طلب التقييم من كل عميل عند الاستلام أو التسليم", descriptionAr: "لا استثناء لأي عميل.", followerRole: "branch_manager", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "مع كل عميل", deliveryFormat: "سجل التقييمات", sortOrder: 1 },
  { code: "BS-02", role: "branch_staff", titleAr: "شرح الخطوات للعميل (NFC أو QR) وكتابة تقييم بكلام", descriptionAr: "توضيح أن التقييم يجب أن يكون مكتوباً وليس نجوماً فقط.", followerRole: "branch_manager", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "مع كل عميل", deliveryFormat: "التزام يومي", sortOrder: 2 },
  { code: "BS-03", role: "branch_staff", titleAr: "التأكد إن التقييم مكتوب بكلام ثم تطبيق المكافأة", descriptionAr: "كود خصم 25 ريال أو غسلة مجانية بحد أقصى 20 ريال مرة واحدة للعميل.", followerRole: "branch_manager", dueDate: "2026-12-31", recurrenceRule: "on_event", slaText: "مع كل تقييم", deliveryFormat: "تطبيق المكافأة", sortOrder: 3 },
  { code: "BS-04", role: "branch_staff", titleAr: "تسجيل المكافأة في الشيت (الاسم، الجوال، التاريخ، نوع المكافأة)", descriptionAr: "التسجيل الفوري في نموذج المكافآت.", followerRole: "branch_manager", dueDate: "2026-12-31", recurrenceRule: "on_event", slaText: "مع كل تقييم", deliveryFormat: "نموذج سجل المكافآت", sortOrder: 4 },
  { code: "BS-05", role: "branch_staff", titleAr: "إبلاغ مدير الفرع بأي شكوى من العميل", descriptionAr: "إبلاغ فوري لمدير الفرع.", followerRole: "branch_manager", dueDate: "2026-12-31", recurrenceRule: "on_event", slaText: "في وقتها", deliveryFormat: "بلاغ فوري", sortOrder: 5 },

  // 5.5 Delivery Staff
  { code: "DS-01", role: "delivery_staff", titleAr: "تسليم بروشور للعميل وقت توصيل الأوردر", descriptionAr: "تسليم البروشور مع كل طلب.", followerRole: "operations_manager", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "مع كل أوردر", deliveryFormat: "سجل التوزيع", sortOrder: 1 },
  { code: "DS-02", role: "delivery_staff", titleAr: "توزيع البروشورات التي تحمل كود عامل التوصيل فقط", descriptionAr: "لضمان احتساب العملاء القادمين بكوده.", followerRole: "operations_manager", dueDate: "2026-12-31", recurrenceRule: "continuous", slaText: "طول الشهر", deliveryFormat: "تتبع الكود", sortOrder: 2 },
  { code: "DS-03", role: "delivery_staff", titleAr: "توصيل الأوردر في موعده", descriptionAr: "الالتزام بمواعيد التوصيل.", followerRole: "operations_manager", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "مع كل أوردر", deliveryFormat: "نسبة الالتزام", sortOrder: 3 },
  { code: "DS-04", role: "delivery_staff", titleAr: "إبلاغ خدمة العملاء بأي شكوى يقولها العميل وقت التسليم", descriptionAr: "رفع الشكوى فورياً.", followerRole: "operations_manager", dueDate: "2026-12-31", recurrenceRule: "on_event", slaText: "في وقتها", deliveryFormat: "بلاغ لخدمة العملاء", sortOrder: 4 },

  // 5.6 Customer Service
  { code: "CS-01", role: "customer_service", titleAr: "الرد على 87 تقييم من آخر 90 يوم (أولهم 61 سلبي)", descriptionAr: "تصفية التقييمات السابقة التي لم يُرد عليها.", followerRole: "admin_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خلال الأسبوع الأول", deliveryFormat: "عداد الإنجاز (87 / 61)", sortOrder: 1 },
  { code: "CS-02", role: "customer_service", titleAr: "الرد على كل تقييم جديد باسم الفرع", descriptionAr: "رد مخصص بدون نسخ نفس الرد على الكل.", followerRole: "admin_manager", dueDate: "2026-12-31", recurrenceRule: "on_event", slaText: "خلال 48 ساعة", deliveryFormat: "سجل الردود", sortOrder: 2 },
  { code: "CS-03", role: "customer_service", titleAr: "التواصل واتساب مع صاحب التقييم السلبي وتحويل شكواه للتشغيل", descriptionAr: "متابعة الشكوى حتى الإغلاق.", followerRole: "admin_manager", dueDate: "2026-12-31", recurrenceRule: "on_event", slaText: "خلال 24 ساعة من التقييم", deliveryFormat: "تذكرة شكوى + SLA", sortOrder: 3 },
  { code: "CS-04", role: "customer_service", titleAr: "إصدار كود الـ 25 ريال بعد التأكد من التقييم المكتوب", descriptionAr: "تأكيد وإصدار الكود في نفس اليوم.", followerRole: "admin_manager", dueDate: "2026-12-31", recurrenceRule: "on_event", slaText: "في نفس اليوم", deliveryFormat: "تحديث شيت المكافآت", sortOrder: 4 },
  { code: "CS-05", role: "customer_service", titleAr: "تسجيل كل عميل ألغى الاشتراك بسبب التقييمات", descriptionAr: "الاسم، الفرع، التاريخ، السبب.", followerRole: "admin_manager", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "كل يوم", deliveryFormat: "سجل الإلغاءات", sortOrder: 5 },
  { code: "CS-06", role: "customer_service", titleAr: "عدّ التقييمات المكتوبة لكل فرع ومطابقتها بشيت المكافآت", descriptionAr: "المطابقة الأسبوعية كل أحد.", followerRole: "admin_manager", dueDate: "2026-12-06", recurrenceRule: "weekly_sunday", slaText: "كل أحد", deliveryFormat: "تقرير المطابقة الأسبوعي", sortOrder: 6 },

  // 5.7 Marketing Manager
  { code: "MM-01", role: "marketing_manager", titleAr: "رفع الصور والتصميمات الجديدة على بروفايل كل فرع", descriptionAr: "الرفع فور الاستلام من السوشيال ميديا.", followerRole: "admin_manager", dueDate: "2026-12-08", recurrenceRule: "on_event", slaText: "أول ما تتسلم من السوشيال ميديا", deliveryFormat: "تأكيد الرفع لكل فرع", sortOrder: 1 },
  { code: "MM-02", role: "marketing_manager", titleAr: "تحديث البروفايلات (التصنيف، الوصف العربي، المواعيد، الخصائص)", descriptionAr: "توحيد التصنيف والوصف العربي وخصائص التوصيل والاستلام.", followerRole: "admin_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خلال الأسبوع الأول", deliveryFormat: "جدول البروفايلات", sortOrder: 2 },
  { code: "MM-03", role: "marketing_manager", titleAr: "استكمال الداتا الناقصة (الوصف، الواتساب، السوشيال، نطاق التوصيل)", descriptionAr: "ظهرة لبن والدمام (الوصف)، الرمال النجاري (واتساب)، 5 فروع (السوشيال).", followerRole: "admin_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خلال الأسبوع الأول", deliveryFormat: "تحديث بيانات الفروع", sortOrder: 3 },
  { code: "MM-04", role: "marketing_manager", titleAr: "روابط سلة: رابط تتبع لكل فرع وصور الاشتراكات برابط الشراء", descriptionAr: "توليد روابط UTM لكل فرع.", followerRole: "admin_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خلال الأسبوع الأول", deliveryFormat: "روابط UTM موثقة", sortOrder: 4 },
  { code: "MM-05", role: "marketing_manager", titleAr: "مراجعة تحديثات جوجل (9 فروع) وتوثيق 4 فروع واستئناف الفرعين الموقوفين", descriptionAr: "متابعة حالات جوجل حتى الرد.", followerRole: "admin_manager", dueDate: "2026-12-31", recurrenceRule: "continuous", slaText: "تبدأ الأسبوع الأول وتتابع لحد رد جوجل", deliveryFormat: "سجل حالات جوجل", sortOrder: 5 },
  { code: "MM-06", role: "marketing_manager", titleAr: "تجهيز روابط تقييم الفروع وإرسالها لمدير التشغيل", descriptionAr: "قبل توزيع كروت NFC.", followerRole: "admin_manager", dueDate: "2026-12-05", recurrenceRule: "once", slaText: "قبل توزيع الكروت", deliveryFormat: "روابط التقييم", sortOrder: 6 },
  { code: "MM-07", role: "marketing_manager", titleAr: "متابعة السوشيال ميديا سبيشاليست والميديا بايرز", descriptionAr: "متابعة يومية لتنفيذ المواد والحملات.", followerRole: "admin_manager", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "كل يوم", deliveryFormat: "تقرير متابعة", sortOrder: 7 },

  // 5.8 Social Media Specialist
  { code: "SM-01", role: "social_media", titleAr: "صور جديدة لكل فرع: الواجهة، الداخل، والفريق", descriptionAr: "تصوير جميع الفروع العشرة.", followerRole: "marketing_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خلال الأسبوع الأول", deliveryFormat: "مجلد الصور لكل فرع", sortOrder: 1 },
  { code: "SM-02", role: "social_media", titleAr: "تصميمات الاشتراكات (الباقات) بالأسعار لكل الفروع", descriptionAr: "تصميمات جاهزة للرفع على جوجل.", followerRole: "marketing_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خلال الأسبوع الأول", deliveryFormat: "ملفات التصميم", sortOrder: 2 },
  { code: "SM-03", role: "social_media", titleAr: "تصميم ستاند كروت NFC وستيكر كود عامل التوصيل", descriptionAr: "تسليم التصميمات قبل الطباعة والتوزيع.", followerRole: "marketing_manager", dueDate: "2026-12-05", recurrenceRule: "once", slaText: "قبل توزيع الكروت والبروشورات", deliveryFormat: "ملفات الطباعة", sortOrder: 3 },
  { code: "SM-04", role: "social_media", titleAr: "صور وتصميمات لحملات الميديا بايرز", descriptionAr: "تجهيز المواد الإعلانية قبل الإطلاق.", followerRole: "marketing_manager", dueDate: "2026-12-06", recurrenceRule: "once", slaText: "قبل إطلاق الحملات", deliveryFormat: "حزمة الإعلانات", sortOrder: 4 },
  { code: "SM-05", role: "social_media", titleAr: "بوست عرض لكل فرع على جوجل: التصميم والنص", descriptionAr: "بوست أسبوعي لكل فرع.", followerRole: "marketing_manager", dueDate: "2026-12-06", recurrenceRule: "weekly_sunday", slaText: "كل أسبوع", deliveryFormat: "التصميم + النص", sortOrder: 5 },

  // 5.9 Media Buyers
  { code: "MB-01", role: "media_buyer", titleAr: "ربط حساب Google Ads بحساب Business Profile", descriptionAr: "الربط التقني خلال أول يومين.", followerRole: "marketing_manager", dueDate: "2026-12-03", recurrenceRule: "once", slaText: "أول يومين", deliveryFormat: "تأكيد الربط + لقطة شاشة", sortOrder: 1 },
  { code: "MB-02", role: "media_buyer", titleAr: "حملة Performance Max منفصلة لكل فرع", descriptionAr: "بميزانيتها ونطاقها حوالين الفرع (للفروع النشطة والموثقة).", followerRole: "marketing_manager", dueDate: "2026-12-08", recurrenceRule: "week_1", slaText: "خلال الأسبوع الأول", deliveryFormat: "روابط/حالة الحملات", sortOrder: 2 },
  { code: "MB-03", role: "media_buyer", titleAr: "استخدام رابط سلة بتتبع الفرع في كل حملة", descriptionAr: "ربط UTM الصحيح عند الإطلاق.", followerRole: "marketing_manager", dueDate: "2026-12-08", recurrenceRule: "once", slaText: "مع الإطلاق", deliveryFormat: "تأكيد الروابط", sortOrder: 3 },
  { code: "MB-04", role: "media_buyer", titleAr: "متابعة النتائج ونقل الميزانية للفروع التي تحقق نتائج", descriptionAr: "تحسين يومي للميزانيات.", followerRole: "marketing_manager", dueDate: "2026-12-31", recurrenceRule: "daily", slaText: "كل يوم", deliveryFormat: "تقرير الأداء الأسبوعي", sortOrder: 4 },
];

const DELIVERABLE_TEMPLATES: Array<{
  key: string;
  role: UserRole;
  titleAr: string;
}> = [
  { key: "CS-WK", role: "customer_service", titleAr: "تقرير خدمة العملاء: التقييمات، نسبة الرد، أهم الشكاوى، ومطابقة المكافآت" },
  { key: "MB-WK", role: "media_buyer", titleAr: "تقرير الميديا بايرز: المصروف، الاتجاهات والاتصالات، طلبات سلة، التكلفة لكل طلب" },
  { key: "MM-WK", role: "marketing_manager", titleAr: "تقرير الماركتنج مانجر: حالة البروفايلات، وزيارات وطلبات سلة من جوجل" },
  { key: "OM-WK", role: "operations_manager", titleAr: "تقرير مدير التشغيل: الشكاوى المتكررة لكل فرع وما تم حله" },
  { key: "SM-WK", role: "social_media", titleAr: "تقرير السوشيال ميديا: المواد المسلمة والمتبقية" },
  { key: "BM-WK", role: "branch_manager", titleAr: "شيت مكافآت الفروع المسلم لخدمة العملاء للمطابقة" },
  { key: "DS-WK", role: "delivery_staff", titleAr: "إحصائية العملاء القادمين بأكواد عاملين التوصيل" },
  { key: "AM-WK", role: "admin_manager", titleAr: "ترتيب الفروع وعاملين التوصيل وإعلان الفائزين واعتماد الصرف" },
];

const SUNDAYS = [
  { week: 1, date: "2026-12-06" },
  { week: 2, date: "2026-12-13" },
  { week: 3, date: "2026-12-20" },
  { week: 4, date: "2026-12-27" },
];

export async function runSeed() {
  const db = await getDb();

  // 1. Seed branches (idempotent via onConflictDoNothing)
  for (const b of SEED_BRANCHES) {
    await db
      .insert(branches)
      .values({
        slug: b.slug,
        nameAr: b.nameAr,
        nameEn: b.nameEn,
        googleStatus: b.googleStatus,
        sallaTrackingLink: `https://shop.kleen.sa/?utm_source=google&utm_medium=gbp&utm_campaign=${b.slug}`,
        weeklyTarget: 10,
      })
      .onConflictDoNothing({ target: branches.slug });
  }

  const allBranches = await db.select().from(branches);
  const branchBySlug = new Map(allBranches.map((b) => [b.slug, b.id]));

  // 2. Seed users
  const defaultHash = await bcrypt.hash("kleen2026", 10);
  for (const u of SEED_USERS) {
    await db
      .insert(users)
      .values({
        username: u.username,
        nameAr: u.nameAr,
        passwordHash: defaultHash,
        role: u.role,
        canApprove: u.canApprove,
        approvalLevel: u.approvalLevel,
        deliveryCode: u.deliveryCode || "",
        branchId: u.branchSlug ? branchBySlug.get(u.branchSlug) ?? null : null,
      })
      .onConflictDoNothing({ target: users.username });
  }

  // 3. Seed tasks
  for (const t of SEED_TASKS) {
    await db
      .insert(tasks)
      .values({
        code: t.code,
        role: t.role,
        titleAr: t.titleAr,
        descriptionAr: t.descriptionAr,
        followerRole: t.followerRole,
        dueDate: t.dueDate,
        recurrenceRule: t.recurrenceRule,
        slaText: t.slaText,
        deliveryFormat: t.deliveryFormat,
        sortOrder: t.sortOrder,
      })
      .onConflictDoNothing({ target: tasks.code });
  }

  // 4. Seed weekly deliverables (4 Sundays + Final 31 Dec)
  for (const s of SUNDAYS) {
    for (const tpl of DELIVERABLE_TEMPLATES) {
      const code = `${tpl.key}-W${s.week}`;
      await db
        .insert(weeklyDeliverables)
        .values({
          code,
          role: tpl.role,
          toRole: "admin_manager",
          titleAr: tpl.titleAr,
          weekNumber: s.week,
          dueDate: s.date,
        })
        .onConflictDoNothing({ target: weeklyDeliverables.code });
    }
  }

  await db
    .insert(weeklyDeliverables)
    .values({
      code: "FINAL-REPORT-DEC31",
      role: "admin_manager",
      toRole: "approver",
      titleAr: "التقرير الختامي للشهر (2 - 31 ديسمبر) والتوصية بالاستمرار أو التعديل",
      weekNumber: 5,
      dueDate: "2026-12-31",
    })
    .onConflictDoNothing({ target: weeklyDeliverables.code });

  // 5. Seed settings
  const defaultSettings: Array<{ key: string; value: unknown; descriptionAr: string }> = [
    {
      key: "week_windows",
      descriptionAr: "نوافذ الأسابيع الأربعة لعدّ التقييمات قبل ترتيب كل أحد",
      value: [
        { week: 1, label: "الأسبوع الأول", start: "2026-12-02", end: "2026-12-06", rankingDate: "2026-12-06" },
        { week: 2, label: "الأسبوع الثاني", start: "2026-12-07", end: "2026-12-13", rankingDate: "2026-12-13" },
        { week: 3, label: "الأسبوع الثالث", start: "2026-12-14", end: "2026-12-20", rankingDate: "2026-12-20" },
        { week: 4, label: "الأسبوع الرابع", start: "2026-12-21", end: "2026-12-27", rankingDate: "2026-12-27" },
        { week: 5, label: "الفترة الختامية", start: "2026-12-28", end: "2026-12-31", rankingDate: "2026-12-31" },
      ],
    },
    {
      key: "incentives_config",
      descriptionAr: "قيم الجوائز والبونص والميزانيات المحددة من الإدارة (بالريال)",
      value: {
        branchWeeklyTargetDefault: 10,
        branchTop5Prizes: { rank1: null, rank2: null, rank3: null, rank4: null, rank5: null },
        deliveryBonusPerCustomerSar: null,
        deliveryWeeklyTargetCustomers: null,
        sundayCutoffTime: "23:59",
      },
    },
    {
      key: "approval_config",
      descriptionAr: "إعدادات سلسلة الاعتماد (اعتماد أولي من مدير التسويق + نهائي من المدير الإداري)",
      value: {
        requireInitialApproval: true,
        initialApproverRole: "marketing_manager",
        finalApproverRole: "admin_manager",
      },
    },
    {
      key: "notification_config",
      descriptionAr: "إعدادات الإشعارات المجانية (داخل النظام + روابط واتساب/إيميل)",
      value: {
        inAppEnabled: true,
        whatsappQuickLinkEnabled: true,
        emailEnabled: true,
      },
    },
  ];

  for (const s of defaultSettings) {
    await db
      .insert(settings)
      .values({
        key: s.key,
        value: s.value,
        descriptionAr: s.descriptionAr,
      })
      .onConflictDoNothing({ target: settings.key });
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tasks);

  return { branchesCount: allBranches.length, tasksCount: count };
}

// Allow running via `npm run db:seed`
if (require.main === module) {
  runSeed()
    .then((res) => {
      console.log("Seed completed:", res);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
