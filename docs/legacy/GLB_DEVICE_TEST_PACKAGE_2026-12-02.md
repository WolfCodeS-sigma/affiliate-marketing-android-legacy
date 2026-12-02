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
