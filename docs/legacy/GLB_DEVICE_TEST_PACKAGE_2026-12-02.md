# حزمة اختبار GLB الجانبية — 2026-12-02

## الغرض

إنشاء APK مؤقت لاختبار الشخصية الكرتونية وشخصية WOLF CODE S ثلاثية الأبعاد على الهاتف، مع الاحتفاظ بالتطبيق الحالي وبياناته.

## سبب الحزمة الجانبية

- APK main Run #36 يستخدم Debug signing مؤقتاً لأن أسرار التوقيع الثابتة غير مضبوطة.
- بصمة شهادة APK Run #36 تختلف عن Run #25 وRun #28.
- تثبيت APK Run #36 فوق نسخة سابقة قد يفشل بسبب اختلاف التوقيع، وإلغاء تثبيت التطبيق الحالي قد يزيل بياناته.
- لذلك لا يُطلب من المستخدم إزالة التطبيق الحالي أو تثبيت APK main فوقه.

## هوية APK الاختبار

- applicationId المؤقت: `com.wolfcodes.fullstackmarketer.glbtest`.
- اسم المشغّل: `مسوّق شامل | اختبار GLB`.
- معرّف التطبيق الأساسي في `capacitor.config.json` وmain يبقى `com.wolfcodes.fullstackmarketer`.
- suffix يضاف إلى Debug buildType داخل Gradle بعد توليد مشروع Android في GitHub Actions فقط.
- لا يتم تعديل `scripts/prepare-android.mjs` أو `capacitor.config.json` أو ملفات التطبيق.
- اسم Artifact: `affiliate-marketing-glb-device-test-apk`.

## نطاق التغيير

- فرع اختبار منفصل: `legacy/glb-device-test-package-2026-12-02`.
- التعديل الوحيد على مسار البناء: إضافة `applicationIdSuffix ".glbtest"` إلى Debug buildType، وتغيير اسم الحزمة الظاهر لتمييز تطبيق الاختبار، وتحديث فحص الهوية واسم Artifact.
- لا يتم دمج هذا الفرع إلى main.
- لا يتغير التطبيق الأساسي أو ملفاته أو توقيعه أو بياناته.

## التحقق المطلوب بعد البناء

1. نجاح GitHub Actions.
2. التحقق من `applicationId=com.wolfcodes.fullstackmarketer.glbtest`.
3. التحقق من اسم المشغّل `مسوّق شامل | اختبار GLB`.
4. التأكد من وجود ملفي GLB داخل APK.
5. تثبيت APK الجانبي بجوار التطبيق الحالي دون إزالة التطبيق الحالي.
6. اختبار فيديو بالشخصية الكرتونية ثم فيديو بشخصية GLB، ثم بقية اختبارات GLB-VID-02 إلى GLB-VID-09.

## حدود التوقيع

هذه الحزمة اختبارية وليست إصداراً إنتاجياً. ما دام Debug signing مؤقتاً، لا يُفترض أن APK لاحقاً يمكنه تحديث هذه النسخة الاختبارية دون تعارض توقيع. لا تحذف النسخة الاختبارية أو التطبيق الأصلي قبل حفظ أي بيانات مهمة.


## تشغيل GitHub Actions

- تم إنشاء PR #5 كطلب اختبار فقط، ولا يجب دمجه إلى main.
- لم يظهر Workflow Run جديد بعد إنشاء PR #5 أو تحويله إلى Ready for review.
- Workflow `.github/workflows/build-apk.yml` يدعم `workflow_dispatch`.
- يلزم تشغيله يدوياً من GitHub Actions على الفرع `legacy/glb-device-test-package-2026-12-02`:
  1. افتح صفحة Actions في المستودع.
  2. اختر Build Android Debug APK.
  3. اضغط Run workflow.
  4. اختر الفرع `legacy/glb-device-test-package-2026-12-02`.
  5. اضغط Run workflow مرة أخرى.
- بعد اكتمال التشغيل، يجب التحقق من package ID والاسم وArtifact قبل تنزيل APK.
- الحالة الحالية: BUILD NOT STARTED for isolated package. لا يوجد APK جانبي بعد.


## نتيجة البناء والتثبيت — 2026-12-02

### Workflow Run #41

- الرابط: https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/actions/runs/46934447437
- Run ID: `46934447437`، رقم التشغيل: `41`.
- Branch: `legacy/glb-device-test-package-2026-12-02`.
- Commit: `4e3efb30c13a3d9ecf054e2e8bbed128623cb588`.
- Event: `workflow_dispatch`.
- Conclusion: `success`.
- Build: `BUILD SUCCESSFUL in 1m 13s`.
- تحقق التطبيق: `com.wolfcodes.fullstackmarketer.glbtest` — PASS.
- اسم المشغّل: `مسوّق شامل | اختبار GLB` — PASS.
- Artifact: `affiliate-marketing-glb-device-test-apk`، ID `15635502075`.
- Artifact SHA-256: `53cc066da9e3d7ec41bb831047b1e539334b644fc75fcc26447ce766f701b1f6`.
- APK size: `25,223,024` bytes.
- APK SHA-256: `8087dae4febcaa1bb3be33a41c7d9599b19374c9e83d54cb2b3de27c3130e455`.
- فحص APK أكد وجود ملفي GLB، وخياري cartoon وwolf3d، ومسار drawMascot وWolfGlbVideoRenderer.

### تثبيت الهاتف

- في 2026-12-02 أكد المستخدم أن عملية تثبيت APK الاختبار الجانبي نجحت.
- الحالة: `INSTALLED — USER CONFIRMED`.
- هذا يؤكد نجاح التثبيت فقط، ولا يثبت بعد فتح التطبيق أو نجاح إنتاج فيديو أو تشغيل الحركة داخل MP4.
- لا يزال التطبيق الأصلي محفوظاً؛ لا تحذفه.

### ما لم يُختبر بعد

- فتح التطبيق والتنقل إلى أداة الفيديو.
- إنشاء فيديو بالشخصية الكرتونية والتأكد من استمرار عملها.
- إنشاء فيديو بشخصية GLB الجديدة.
- التحقق من حركة GLB داخل الفيديو النهائي.
- اختبار الموضع وإظهار/إخفاء الشخصية.
- اختبار MP4 والصوت والمدة والمشاركة.
- اختبار التصدير المتكرر والاستقرار على Realme 7 / Android 12.

### تعليمات الاستمرار

- ابدأ باختبار الكرتون أولاً كخط أساس، ثم اختبر GLB.
- سجّل كل نتيجة مستقلة مع صورة أو فيديو إن أمكن.
- لا تدمج PR #5 إلى main؛ يبقى TEST ONLY.
- لا تفترض أن APK مستقبلي سيحدّث هذه النسخة الاختبارية، لأن Debug signing مؤقت وقد تتغير شهادة التوقيع بين عمليات البناء.
