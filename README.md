# Fish — HabitTrack + SmartNotes + FitQuest

تطبيق ويب مستقل عن LevelUp يجمع ثلاث مساحات في واجهة واحدة:
- **HabitTrack:** إضافة عادات يومية وتسجيل إكمالها.
- **SmartNotes:** إنشاء الملاحظات وتعديلها والبحث فيها وتصنيفها.
- **FitQuest:** تحديات نشاط آمنة وسجل للأنشطة.
- **إعدادات:** الدولة، الاسم الظاهر، الوضع الداكن/الفاتح، الإشعارات.
- **تسجيل الدخول:** يوجد وضع تجريبي محلي، مع تجهيز ربط Supabase Auth.

## تشغيل سريع
1. فك ضغط الملف.
2. افتح `index.html` في متصفح حديث، أو شغّل مجلد المشروع باستخدام Live Server في VS Code.
3. جرّب الأقسام الثلاثة. النسخة الافتراضية تحفظ بياناتها محليًا في المتصفح، وليست مزامنة سحابية.

## تفعيل حسابات حقيقية باستخدام Supabase
1. أنشئ مشروع Supabase **مستقلًا عن مشروع LevelUp**.
2. من إعدادات API انسخ Project URL وPublishable/anon key.
3. افتح `app.js` وضع القيمتين في `SUPABASE_URL` و`SUPABASE_ANON_KEY`.
4. من Authentication فعّل Email provider واضبط إعدادات تأكيد البريد حسب اختيارك.
5. ارفع الموقع على استضافة تدعم HTTPS، وأضف رابط الموقع إلى Authentication → URL Configuration.
6. لا تستخدم `service_role` أو أي مفتاح سري في ملفات المتصفح.

**مهم:** ربط تسجيل الدخول بـ Supabase مفعّل بعد إدخال الإعدادات، لكن بيانات العادات والملاحظات والأنشطة في هذه النسخة تظل محلية في المتصفح. يلزم إضافة جداول وسياسات RLS ومزامنة CRUD إذا أردت حفظ البيانات في السحابة لكل مستخدم.

## النشر
يمكن نشر الملفات على GitHub Pages. استخدم رابط HTTPS المنشور لتجربة إشعارات المتصفح؛ دعم الإشعارات يختلف حسب المتصفح والجهاز. بعض ميزات الإشعارات لا تعمل عند فتح الملف مباشرة عبر `file://`.

## ملاحظات
- المشروع لا يقرأ موقعك الجغرافي؛ الدولة يتم اختيارها يدويًا من الإعدادات.
- لا يوجد اشتراك مدفوع أو نظام دفع في هذه النسخة.
- التحديات الرياضية اقتراحات عامة، وليست نصيحة طبية.

## إذا كانت الأزرار لا تستجيب
1. لا تنقل `index.html` وحده؛ يجب أن يكون `index.html` و`styles.css` و`app.js` في المجلد نفسه.
2. فك ضغط مجلد `Fish` كاملًا، ثم افتحه في VS Code.
3. ثبّت إضافة **Live Server** إن لم تكن موجودة، واضغط بزر الفأرة الأيمن على `index.html` ثم **Open with Live Server**.
4. إذا استمرت المشكلة، افتح أدوات المطور بـ `F12` ثم تبويب **Console**، وانسخ أول رسالة حمراء.
5. إذا ظهرت مشكلة تحميل مكتبة Supabase من الإنترنت، يظل وضع الموقع التجريبي المحلي متاحًا؛ الحساب الحقيقي فقط يحتاج المكتبة وإعدادات Supabase.


## Fish additions (step counter, nutrition, feedback)
- The FitQuest step counter estimates movement from DeviceMotion where supported, and provides manual step entry as a fallback. Sensor accuracy varies by device/browser; HTTPS or localhost is recommended.
- Nutrition includes 1,000 generated meal ideas, search/category filters, paging, and CRUD for user-created suggestions. Generated suggestions are general ideas, not medical advice. Custom suggestions are stored in localStorage.
- The feedback survey stores answers locally by default. To collect feedback centrally, configure Supabase and run the optional `fish_feedback` table SQL at the end of `supabase-schema.sql`.
- Fish branding uses a gold F logo and a black/gold palette. Existing local storage keys are preserved to reduce disruption to existing local data.


## Advanced profile and localization settings (1.6.0)
- Profile picture picker accepts image files up to 2 MB and resizes/compresses them before saving in local settings on this device.
- Country selector is populated with localized country/region names using the browser's Intl.DisplayNames data.
- Language selector contains a broad list of language choices; selecting a language is saved, but complete automatic translation of every interface string requires translation dictionaries and is not implied by this selector alone.
- Advanced mode adds accent palette, compact/comfortable density, and reduced-motion preferences.
