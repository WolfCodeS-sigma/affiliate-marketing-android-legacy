# بصمة ومرجع ملفات APK — مسوّق شامل | Full-Stack Marketer

## هوية النسخة الحالية

- اسم التطبيق الظاهر: `مسوّق شامل | Full-Stack Marketer`
- Android `applicationId`: `com.wolfcodes.fullstackmarketer`
- معرّف التطبيق السابق: `com.wolfcodes.affiliatemarketing`
- شرط التثبيت المتوازي: اختلاف `applicationId` يمنع Android من اعتبار النسخة الجديدة تحديثاً للتطبيق السابق. هذا لا يغني عن اختبار التثبيت الفعلي وعزل البيانات على الهاتف.

## APK المرشح لاختبار التثبيت المتوازي — Run #25

- المستودع: `WolfCodeS-sigma/affiliate-marketing-android-legacy`
- الفرع: `legacy/studio-character-001-preview`
- Commit: `24dbd3632cd7b629b6f099cec4cb5eb825c46f6d`
- GitHub Actions Run: [#25](https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/actions/runs/46682181800)
- Artifact ID: `15505707657`
- اسم الملف داخل ZIP: `app-debug.apk`
- حجم APK: `7,554,502` بايت
- SHA-256 للـ APK المستخرج: `f8c586c95eaeede03da72ac3ff5a74ada63b35aba93e3c514a0c647b7c701795`
- SHA-256 لأرشيف Artifact وفق GitHub: `3814205bf86e287960468bdf229d5eacee9d7da771bdcb49a951c89a41eeb743`
- حالة البناء وفحص هوية الحزمة: Success؛ تحقق سير العمل من `applicationId` واسم المشغّل.

## أحدث APK قبل دمج طلب التغيير — Run #28

- الفرع: `legacy/studio-character-001-preview`
- Commit: `32d4c65ce0623082a36cad3e7918290936b86436`
- GitHub Actions Run: [#28](https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/actions/runs/46719007525)
- Artifact ID: `15525812338`
- اسم الملف داخل ZIP: `app-debug.apk`
- حجم APK: `7,554,502` بايت
- SHA-256 للـ APK المستخرج: `2ab963673a34b756b0358bda755bb1094545c5515ae4f20ecaee46732cd9da9f`
- SHA-256 لأرشيف Artifact وفق GitHub: `1c05e960446ef8ad8233dbbf00edeab54a7a06ede08ffa827f4a8d042f348766`
- حالة البناء: Success.
- هذا APK يختلف بايتياً عن Run #25، وهو مبني من تغييرات أحدث.

## مرجع APK التطبيق السابق

- اسم الملف المرفوع: `app-debug(1).apk`
- تاريخ الرفع: 2026-12-01 07:30:33 UTC
- الحجم: `7,540,747` بايت
- SHA-256: `f5a1fb20eef1d9f673c3bd92261f79059796efbfaec1bf9760562c66b5983e0a`
- Android `applicationId`: `com.wolfcodes.affiliatemarketing`
- الاسم السابق: `مساعد التسويق`

## مكان حفظ ملفات APK وحدود الاحتفاظ

ملفات APK أعلاه موجودة في GitHub Actions Artifacts التابعة لهذا المستودع، وليست ملفات ثنائية ملتزمة داخل Git. مدة الاحتفاظ المحددة لهذه الـ Artifacts هي 14 يوماً من تاريخ كل بناء؛ لذلك قد تنتهي صلاحية روابط التنزيل. لا يحتوي هذا المستودع حالياً على نسخة APK ثنائية دائمة داخل شجرة Git. لا تخلط بين أرشيف Artifact المضغوط وملف APK الموجود بداخله.

## حالة اختبار الهاتف

نجاح بناء Run #25 وRun #28 وفحص هوية الحزمة لا يثبت أن المستخدم ثبّت التطبيقين جنباً إلى جنب أو أن بياناتهما معزولة. يظل اختبار التثبيت الفعلي على جهاز Android وتوثيق نتيجته مطلوباً.


## أحدث APK بعد دمج شخصية GLB في main — Run #36

- الفرع: `main`
- Commit: `515a70d34f50535beb453bc2d95d0ce58b9ef6f7`
- GitHub Actions Run #36: https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/actions/runs/46930446841
- Run ID: `46930446841`
- النتيجة: SUCCESS.
- تم بناء Debug APK وفحص هوية الحزمة واسم المشغّل بنجاح.
- Artifact name: `affiliate-marketing-debug-apk`
- Artifact ID: `15634691291`
- Artifact size: `24,763,025` bytes
- Artifact SHA-256: `fe2b81f5582c5624636aa0cd3d853cd83849a1f5cd519f4bc5bedb728f7af082`
- APK filename: `app-debug.apk`
- APK size: `25,222,968` bytes
- APK SHA-256: `e6aa4bd5570f0a12fb79904af7d7ab2c540a57fddfd2b18f1bb1eb8c62950c2e`
- تم فحص APK بعد تنزيله والتأكد من وجود ملفي GLB الأصليين، وخيارات cartoon / wolf3d، ومسار رسم الشخصية الكرتونية.
- مدة الاحتفاظ بالـArtifact حتى 2026-12-16 17:01:35 UTC.
- الحالة: `BUILD_VERIFIED`؛ اختبار الجهاز ما زال مطلوباً.


## تنبيه توقيع APK — 2026-12-02

بناء Run #36 استخدم مفتاح Debug مؤقتاً لأن أسرار التوقيع الثابتة غير مضبوطة. تم فحص شهادة APK Signing Block v2 وتبين اختلاف بصمتها عن شهادتي Run #25 وRun #28 المرجعيتين. لذلك لا يُنصح بتثبيت APK الجديد كتحديث فوق النسخ السابقة، ولا بإلغاء تثبيت النسخة الحالية. سيتم توفير APK اختبار جانبي بمعرّف مؤقت `com.wolfcodes.fullstackmarketer.glbtest` حتى يمكن اختبار الميزات مع الاحتفاظ بالتطبيق الحالي وبياناته. معرّف الحزمة الأساسي في main يظل `com.wolfcodes.fullstackmarketer`.
