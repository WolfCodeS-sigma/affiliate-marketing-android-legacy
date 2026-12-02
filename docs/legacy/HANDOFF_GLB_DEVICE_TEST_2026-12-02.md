# تسليم متابعة اختبار شخصية GLB — 2026-12-02

هذا الملف هو نقطة الاستئناف للمحادثة التالية. النطاق هو المستودع القديم فقط.

## تعريف المشروع والمستودع

- المشروع: WOLF CODE S — النسخة القديمة من تطبيق التسويق بالعمولة.
- المستودع الوحيد لهذه المهمة: `WolfCodeS-sigma/affiliate-marketing-android-legacy`.
- المستودع الحديث `WolfCodeS-sigma/affiliate-marketing-android` خارج نطاق هذه المهمة تماماً.
- الجهاز المستهدف: Realme 7 / Android 12 / API 31.
- المستخدم أكد نجاح تثبيت APK الاختبار الجانبي على الهاتف بتاريخ 2026-12-02.

## حالة الفروع وPRs عند التسليم

| العنصر | الحالة |
|---|---|
| `main` | SHA `515a70d34f50535beb453bc2d95d0ce58b9ef6f7` — لم يتغير أثناء تسجيل هذه المرحلة |
| فرع التوثيق `legacy/verify-glb-video-build-2026-12-02` | SHA `d31a55fe78dbbdc3aeb7825975a0c412ebd6e624` |
| فرع حزمة الاختبار `legacy/glb-device-test-package-2026-12-02` | SHA `82f04d2ed9bf4761dd80cf66f1d1c86b70768274` |
| PR #4 | OPEN، غير مدموج، توثيق فقط، head = `d31a55fe78dbbdc3aeb7825975a0c412ebd6e624` |
| PR #5 | OPEN + DRAFT، غير مدموج، اختبار فقط، head = `82f04d2ed9bf4761dd80cf66f1d1c86b70768274` |

روابط:
- PR #4: https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/pull/4
- PR #5: https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/pull/5
- PR #5 موسوم TEST ONLY — DO NOT MERGE. لا تدمجه إلى main.

## عمليات البناء

### Run #36 — بناء main بعد دمج GLB
- الرابط: https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/actions/runs/46930446841
- Commit: `515a70d34f50535beb453bc2d95d0ce58b9ef6f7`.
- النتيجة: SUCCESS.
- applicationId: `com.wolfcodes.fullstackmarketer`.
- APK احتوى ملفي GLB ومسار cartoon.
- لا تثبّت هذا APK فوق النسخة الحالية بسبب اختلاف شهادة Debug المؤقتة.

### Run #40 — إعادة تشغيل خاطئة على main
- الرابط: https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/actions/runs/46933270519
- اختير `main` بدلاً من فرع الاختبار.
- البناء نجح لكنه أنتج الحزمة الأساسية `com.wolfcodes.fullstackmarketer`، وليس الحزمة الجانبية. لا تستخدمه كتطبيق اختبار موازٍ.

### Run #41 — البناء الجانبي الصحيح
- الرابط: https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/actions/runs/46934447437
- Run ID: `46934447437`.
- Branch: `legacy/glb-device-test-package-2026-12-02`.
- Commit المصدر: `4e3efb30c13a3d9ecf054e2e8bbed128623cb588`.
- Event: `workflow_dispatch`.
- Conclusion: SUCCESS.
- Gradle: `BUILD SUCCESSFUL in 1m 13s`.
- CI أكد applicationId: `com.wolfcodes.fullstackmarketer.glbtest`.
- CI أكد اسم المشغّل: `مسوّق شامل | اختبار GLB`.
- Artifact: `affiliate-marketing-glb-device-test-apk`.
- Artifact ID: `15635502075`.
- Artifact SHA-256: `53cc066da9e3d7ec41bb831047b1e539334b644fc75fcc26447ce766f701b1f6`.
- انتهاء Artifact: 2026-12-16 17:46:38 UTC.
- APK filename: `app-debug.apk`.
- APK size: `25,223,024` bytes.
- APK SHA-256: `8087dae4febcaa1bb3be33a41c7d9599b19374c9e83d54cb2b3de27c3130e455`.
- فحص APK أكد وجود:
  - `Avatar_with_Animation.glb`
  - `Avatar_T_Pose.glb`
  - خيار `cartoon`
  - خيار `wolf3d`
  - `drawMascot`
  - `WolfGlbVideoRenderer`

## نتيجة الهاتف

- المستخدم قال صراحة: «نجحت عملية التثبيت».
- سجّلنا: `DEVICE_INSTALLATION = PASS (USER CONFIRMED)`.
- هذه النتيجة تخص نجاح تثبيت الحزمة الجانبية، ولا تعني أن التطبيق فُتح أو أن الفيديوهات تم تصديرها بنجاح.
- لا تحذف التطبيق الأصلي.
- لا تفترض أن APK اختبار مستقبلي سيحدّث هذه النسخة، لأن Debug signing مؤقت وقد تختلف الشهادة بين عمليات البناء.

## اختبارات ما زالت مفتوحة

| ID | الاختبار | الحالة |
|---|---|---|
| GLB-VID-02 | إنتاج فيديو بالشخصية الكرتونية القديمة | NOT RUN |
| GLB-VID-03 | إنتاج فيديو بشخصية GLB الجديدة | NOT RUN |
| GLB-VID-04 | التأكد من الحركة داخل ملف الفيديو النهائي | NOT RUN |
| GLB-VID-05 | التحقق من موضع الشخصية | NOT RUN |
| GLB-VID-06 | إخفاء/إظهار الشخصية | NOT RUN |
| GLB-VID-07 | MP4 والصوت والمدة والمشاركة | NOT RUN |
| GLB-VID-08 | استقرار التطبيق على Realme 7 / Android 12 | NOT RUN؛ التثبيت وحده لا يثبت الاستقرار |
| GLB-VID-09 | تصدير فيديوهات متتالية والتنظيف | NOT RUN |

## الخطوة التالية في المحادثة الجديدة

1. لا تعِد البناء ولا تغيّر ملفات التطبيق قبل تنفيذ اختبارات الهاتف.
2. اطلب من المستخدم فتح التطبيق الجانبي الذي اسمه `مسوّق شامل | اختبار GLB`.
3. ابدأ باختبار فيديو واحد بالشخصية الكرتونية القديمة؛ هذه خطوة خط الأساس للتأكد من عدم كسر المسار القديم.
4. بعد تسجيل نتيجته، اختبر فيديو بالشخصية الجديدة GLB.
5. افحص الحركة داخل ملف MP4 النهائي، وليس المعاينة فقط.
6. تابع اختبارات الموضع، الإظهار/الإخفاء، الصوت والمدة والمشاركة، ثم التصدير المتكرر.
7. بعد كل نتيجة، حدّث سجل `GLB_VIDEO_VALIDATION_2026-12-02.md` وخريطة `LEGACY_ROADMAP.md` على فرع التوثيق، مع عدم حذف النتائج السابقة.

## ملفات التوثيق الأساسية

- سجل التحقق الكامل: `docs/legacy/GLB_VIDEO_VALIDATION_2026-12-02.md`.
- خريطة الطريق التراكمية: `docs/legacy/LEGACY_ROADMAP.md`.
- وصف الحزمة الجانبية: `docs/legacy/GLB_DEVICE_TEST_PACKAGE_2026-12-02.md` على فرع الاختبار.
- هذا التسليم: `docs/legacy/HANDOFF_GLB_DEVICE_TEST_2026-12-02.md`.

## حدود ما تم فعله

- تم التحقق من GitHub Actions والـ Artifact وسجلات CI.
- تم تنزيل APK وفحص محتوياته بنيوياً.
- تم تسجيل تأكيد المستخدم لنجاح التثبيت.
- لم يتم الوصول إلى الهاتف للتحكم به أو تشغيل التطبيق أو إنشاء فيديو؛ اختبارات التشغيل الفعلية تنتظر نتائج المستخدم.
- لم يتم تغيير ملفات التطبيق أو Gradle في main خلال تسجيل هذه المرحلة.
