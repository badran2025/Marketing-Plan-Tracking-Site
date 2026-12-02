# نظام متابعة خطة تحسين التقييمات والظهور على جوجل - مغسلة كلين (Kleen Laundry)

نظام تنفيذ ومتابعة واعتماد لخطة شهر ديسمبر 2026 (من **الأربعاء 2 ديسمبر** إلى **الخميس 31 ديسمبر 2026**).

## التشغيل المحلي (Local Setup)

1. تثبيت الحزم:
   ```bash
   npm install
   ```
2. اختياري: انسخ `.env.example` إلى `.env` وأضف `DATABASE_URL` الخاص بـ Neon Postgres (في حال عدم وجود `DATABASE_URL` يعمل النظام محلياً تلقائياً عبر PGlite في مجلد `./data/pglite`).
3. تشغيل السيرفر المحلي:
   ```bash
   npm run dev
   ```
4. تشغيل الاختبارات:
   ```bash
   npm test
   ```

## الحسابات الافتراضية (كلمة المرور: `kleen2026`)
- `sysadmin` — مدير النظام (صلاحيات كاملة)
- `admin_mgr` — المدير الإداري (الاعتماد النهائي)
- `marketing_mgr` — الماركتنج مانجر (الاعتماد الأولي)
- `ops_mgr`, `branch_mgr_nozha`, `staff_nozha`, `delivery_01`, `cs_lead`, `social_spec`, `media_buyer`

## النشر على Netlify + Neon
- اربط الريبو على Netlify (يستخدم `netlify.toml` و`@netlify/plugin-nextjs`).
- أضف متغيرات البيئة في Netlify: `DATABASE_URL` و `AUTH_SECRET`.
