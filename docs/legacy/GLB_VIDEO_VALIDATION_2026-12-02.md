# سجل التحقق وإعادة بناء APK — شخصية GLB داخل الفيديو

- التاريخ: 2026-12-02
- المستودع: `WolfCodeS-sigma/affiliate-marketing-android-legacy`
- الفرع الأساسي المفحوص: `main`
- Commit المصدر: `515a70d34f50535beb453bc2d95d0ce58b9ef6f7`
- PR الدمج: #3 — https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/pull/3
- النطاق: النسخة القديمة فقط.

## 1. الهدف

إعادة بناء Debug APK من مصدر main بعد دمج الشخصية المتحركة GLB، ثم التحقق من بقاء الشخصية الكرتونية القديمة، وتجهيز اختبارات فيديو على جهاز Android. لا يُعتبر فحص المصدر بديلاً عن Build أو اختبار الجهاز.

## 2. ثوابت يجب عدم كسرها

- اسم التطبيق: `مسوّق شامل | Full-Stack Marketer`.
- Android applicationId: `com.wolfcodes.fullstackmarketer`.
- لا تغيير في التوقيع أو هوية الحزمة.
- لا حذف أو استبدال للشخصية الكرتونية الحالية.
- ملفات GLB الأصلية تبقى كما هي:
  - `assets/characters/Avatar_T_Pose.glb`
  - `assets/characters/Avatar_with_Animation.glb`
- لا تُعرض صور مرجعية ثابتة بدلاً من النموذج، ولا يعاد توليد ملفات GLB.
- لا تعديل على المستودع الحديث.

## 3. فحص المصدر قبل البناء

| الفحص | النتيجة |
|---|---|
| خيار الشخصية الكرتونية | موجود في `o-character` بالقيمة `cartoon` |
| خيار شخصية WOLF CODE S 3D | موجود بالقيمة `wolf3d` |
| مفتاح إظهار الشخصية | محفوظ عبر `l-mascot` |
| موضع يمين/يسار | محفوظ عبر `l-mside` |
| مسار رسم الكرتون | استدعاء `drawMascot` ما زال موجوداً كمسار بديل |
| مسار GLB | `WolfGlbVideoRenderer.create` موجود |
| تحديث الحركة | `renderAt(t)` يضبط AnimationMixer حسب زمن الإطار |
| التركيب في الفيديو | Canvas يرسم عارض GLB قبل التسجيل |
| تنظيف العارض | `dispose()` في النجاح والفشل |
| نسخ GLB للبناء | سكربت البناء ينسخ ملفي GLB إلى أصول `www` |
| الاعتماد | `three ^0.180.0` موجود في package.json |

النتيجة: الدمج موجود في مصدر main. هذه ليست نتيجة Build أو اختبار تشغيل.

## 4. فحص حالة CI السابقة

- استعلام Workflow Runs لحدث push على Commit الدمج أعاد قائمة فارغة.
- استعلام Pull Request Runs لCommit الدمج وCommit رأس PR #3 أعاد قائمة فارغة.
- Combined commit status أعاد قائمة فارغة.
- لذلك لا توجد نتيجة CI يمكن الاستناد إليها حالياً. لا تصنف الحالة نجاحاً ولا فشلاً.

## 5. إعادة البناء المطلوبة

Workflow: `.github/workflows/build-apk.yml`

المتوقع تنفيذه:
1. Node.js 22.
2. Java 21.
3. `npm install --no-audit --no-fund`.
4. `npm run build:android`.
5. `./gradlew --no-daemon --stacktrace assembleDebug`.
6. التحقق من `applicationId=com.wolfcodes.fullstackmarketer` واسم المشغّل.
7. رفع Artifact باسم `affiliate-marketing-debug-apk`.

لا تسجل BUILD_VERIFIED قبل ظهور Run ناجح وArtifact قابل للتنزيل. يجب تسجيل Run ID ورقم التشغيل وCommit SHA وArtifact ID والحجم وSHA-256 إن توفر.

## 6. مصفوفة اختبار الجهاز

الجهاز المستهدف: Realme 7 / Android 12 / API 31.

| ID | الإجراء | معيار النجاح | الحالة |
|---|---|---|---|
| GLB-VID-02 | إنشاء فيديو بالشخصية الكرتونية | تظهر الشخصية القديمة كما كانت، دون انهيار أو فقد عناصر | OPEN |
| GLB-VID-03 | إنشاء فيديو بشخصية 3D | تظهر الشخصية في ملف الفيديو النهائي | OPEN |
| GLB-VID-04 | فحص الحركة | اختلاف وضع الشخصية بين بداية ووسط ونهاية الفيديو | OPEN |
| GLB-VID-05 | تغيير الموضع | تظهر الشخصية في الجهة المختارة | OPEN |
| GLB-VID-06 | إيقاف إظهار الشخصية | لا تظهر أي شخصية ولا يفشل التصدير | OPEN |
| GLB-VID-07 | حفظ ومشاركة MP4 | الملف قابل للتشغيل، والصوت والمدة متوافقان | OPEN |
| GLB-VID-08 | اختبار الجهاز | لا انهيار أو نفاد ذاكرة، والتصدير والحفظ والمشاركة مستقرة | OPEN |
| GLB-VID-09 | تصدير متتالٍ | يمكن إنشاء فيديو ثانٍ بعد الأول دون تعليق أو تسرب ظاهر | OPEN |

## 7. طريقة توثيق نتيجة كل اختبار

لكل اختبار يسجل:
- ID ووقت الاختبار.
- إصدار APK / Run ID / Commit SHA.
- الإجراء الذي تم تنفيذه.
- النتيجة الفعلية: PASS / FAIL / NOT RUN.
- رسالة الخطأ حرفياً إن وجدت.
- صورة شاشة أو فيديو قصير إن توفر.
- هل الاختبار على GitHub Actions أم على الجهاز الحقيقي.

لا يُسجل اختبار الهاتف PASS اعتماداً على نجاح GitHub Actions أو مراجعة الكود.

## 8. الحالة عند إنشاء هذا السجل

- فحص المصدر: PASS.
- حالة PR #3: MERGED.
- Build بعد دمج GLB: NOT VERIFIED.
- Artifact حديث بعد دمج GLB: NOT AVAILABLE وقت الفحص.
- اختبار فيديو كرتوني: NOT RUN.
- اختبار فيديو GLB: NOT RUN.
- اختبار Realme 7: NOT RUN.



## 9. نتيجة إعادة بناء main وفحص APK — 2026-12-02

### 9.1 مصدر البناء ونتيجته

- Workflow Run #36: https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/actions/runs/46930446841
- Run ID: `46930446841`.
- Branch: `main`.
- Commit: `515a70d34f50535beb453bc2d95d0ce58b9ef6f7`.
- Event: `push`.
- Status/conclusion: `completed / success`.
- جميع الخطوات من checkout حتى رفع Artifact اكتملت بنجاح.
- Gradle output: `BUILD SUCCESSFUL in 1m 38s`.
- هوية الحزمة: `com.wolfcodes.fullstackmarketer` — PASS.
- اسم المشغّل: `مسوّق شامل | Full-Stack Marketer` — PASS.

### 9.2 بيانات Artifact وAPK

- Artifact name: `affiliate-marketing-debug-apk`.
- Artifact ID: `15634691291`.
- Artifact archive size: `24,763,025` bytes.
- Artifact expiry: 2026-12-16 17:01:35 UTC.
- Artifact SHA-256: `fe2b81f5582c5624636aa0cd3d853cd83849a1f5cd519f4bc5bedb728f7af082`.
- Extracted APK filename: `app-debug.apk`.
- APK size: `25,222,968` bytes.
- APK SHA-256: `e6aa4bd5570f0a12fb79904af7d7ab2c540a57fddfd2b18f1bb1eb8c62950c2e`.

### 9.3 فحص الحزمة بعد تنزيلها

- الأرشيف يحتوي ملفاً واحداً: `app-debug.apk`.
- داخل APK:
  - `assets/public/assets/characters/Avatar_with_Animation.glb` موجود، حجمه `14,591,704` bytes.
  - `assets/public/assets/characters/Avatar_T_Pose.glb` موجود، حجمه `14,149,128` bytes.
  - `assets/public/index.html` يحتوي خيار `cartoon` وخيار `wolf3d`، ومراجع `drawMascot` و`l-mascot` و`l-mside`.
  - `assets/public/runtime-enhancements.js` يحتوي عارض GLB المجمّع ومراجع ملفات GLB.
- هذا يثبت تضمين ملفات الشخصية ومسارات الاختيار/الرسم في APK، ولا يثبت وحده ظهورها في فيديو فعلي.

### 9.4 ملاحظة حول Run #39

- Run #39 ناجح لكنه ليس بناء main؛ مصدره Commit `a8cfc10ffeff4aac627b2ac77dcd807ddfb0a0f2` على فرع `legacy/integrate-glb-avatar-2026-12-02`.
- المقارنة مع main: الفرع diverged، متقدم 10 commits ومتأخر commit واحد.
- يتضمن الفرع تعديلاً إضافياً يمنع تحميل GLB عندما تكون الشخصية مخفية. لم يُنقل هذا التعديل إلى main ضمن هذه المهمة.
- المرجع الصحيح لبناء main هو Run #36 وليس Run #39.

### 9.5 الحالة المحدثة

- Source inspection: PASS.
- GLB-VID-01 / main APK build: PASS — `BUILD_VERIFIED`.
- APK contents / both GLB assets and cartoon route: PASS.
- GLB-VID-02 cartoon video on device: NOT RUN.
- GLB-VID-03 3D video on device: NOT RUN.
- GLB-VID-04 animation playback in final video: NOT RUN.
- GLB-VID-05 position: NOT RUN.
- GLB-VID-06 hide/show: NOT RUN.
- GLB-VID-07 MP4/audio/duration: NOT RUN.
- GLB-VID-08 Realme 7 / Android 12: NOT RUN.
- GLB-VID-09 consecutive exports / cleanup: NOT RUN.

لا تُعلن اختبارات الجهاز ناجحة قبل استلام نتائج فعلية من الهاتف.


## 10. حماية بيانات التطبيق عند التثبيت

- Run #36 استخدم مفتاح Debug مؤقتاً لأن أسرار التوقيع الثابتة غير مضبوطة.
- SHA-256 لشهادة APK Signing Block v2:
  - Run #25: `c9ca273b5a1cfe800fdd45b03d6a503f026fb484c3f24688b26f58c9465b4d04`.
  - Run #28: `6979fd20087774ba275e97c44384e49a1d6dd76e50ef8b5b30a03b1a036f2e83`.
  - Run #36: `6180cef5730cec2a3902f27de593a3948a7a16582b1f4abe3c3996c38e2314a8`.
- الشهادات مختلفة. لا تثبّت APK Run #36 فوق نسخة سابقة من التطبيق، ولا تحذف التطبيق المثبت لمجرد إتمام الاختبار.
- الحل المؤقت المعتمد للاختبار: بناء APK جانبي بمعرّف `com.wolfcodes.fullstackmarketer.glbtest`، مع إبقاء التطبيق الأساسي `com.wolfcodes.fullstackmarketer` دون تعديل في main.
- الحزمة الجانبية للاختبار فقط وليست إصداراً إنتاجياً أو بديلاً عن التطبيق الأساسي.


## 11. مسار اختبار الجهاز الجانبي

- بسبب اختلاف شهادة التوقيع، تم إنشاء PR #5 للاختبار فقط:
  https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/pull/5
- فرع الاختبار: `legacy/glb-device-test-package-2026-12-02`.
- معرّف الحزمة المؤقت: `com.wolfcodes.fullstackmarketer.glbtest`.
- اسم المشغّل: `مسوّق شامل | اختبار GLB`.
- لم يبدأ Workflow تلقائياً بعد إنشاء PR #5؛ لم يظهر Run جديد في Actions عند آخر تحقق.
- يجب تشغيل Workflow يدوياً من Actions > Build Android Debug APK، واختيار فرع الاختبار، ثم Run workflow.
- PR #5 اختبار فقط ولا يجب دمجه إلى main.
- حتى نجاح هذا التشغيل لا يوجد APK جانبي قابل للتثبيت. لا تحذف التطبيق الحالي.


## 12. تشغيل إضافي من المستخدم — Run #40 — 2026-12-02

- Workflow Run #40: https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/actions/runs/46933270519
- Run ID: `46933270519`.
- Event: `workflow_dispatch`.
- Branch المختار فعلياً: `main` (وليس فرع الاختبار الجانبي).
- Commit: `515a70d34f50535beb453bc2d95d0ce58b9ef6f7`.
- Status/conclusion: `completed / success`.
- Artifact: `affiliate-marketing-debug-apk`, ID `15636121701`, الحجم `24,763,024` bytes، والانتهاء 2026-12-16 17:28:10 UTC.
- سجل CI أكد: `BUILD SUCCESSFUL in 1m 50s` و`applicationId=com.wolfcodes.fullstackmarketer`.
- APK تم تنزيله وفحصه: الحجم `25,222,968` bytes، SHA-256 `b0a1fd9293bb53261bb05236811c905cbdf91a5bd71f7c7aa2903e317b3ddb92`.
- الفحص البنيوي أكد وجود ملفي GLB وخيارات `cartoon` و`wolf3d` ومسار `drawMascot` داخل APK.
- **تنبيه حاسم:** هذا ليس APK الاختبار الجانبي؛ لا يحتوي هذا التشغيل على إثبات لمعرّف `com.wolfcodes.fullstackmarketer.glbtest`. لا تستخدمه لتثبيت التطبيق جنباً إلى جنب ولا تثبته فوق النسخة الحالية بسبب اختلاف شهادات التوقيع المؤقتة.
- الإجراء التالي: إعادة تشغيل workflow مع اختيار الفرع حرفياً `legacy/glb-device-test-package-2026-12-02` من قائمة Branch، ثم التحقق من Run جديد وArtifact باسم `affiliate-marketing-glb-device-test-apk` ومعرّف `com.wolfcodes.fullstackmarketer.glbtest`.
- حالة اختبار الجهاز ما زالت `NOT RUN`.


## 13. بناء حزمة الاختبار الجانبية وتأكيد التثبيت — 2026-12-02

### 13.1 GitHub Actions Run #41

- الرابط: https://github.com/WolfCodeS-sigma/affiliate-marketing-android-legacy/actions/runs/46934447437
- Run ID: `46934447437`، رقم التشغيل: `41`.
- المستودع: `WolfCodeS-sigma/affiliate-marketing-android-legacy`.
- الفرع: `legacy/glb-device-test-package-2026-12-02`.
- Commit: `4e3efb30c13a3d9ecf054e2e8bbed128623cb588`.
- الحدث: `workflow_dispatch`.
- النتيجة: `completed / success`.
- Gradle: `BUILD SUCCESSFUL in 1m 13s`.
- خطوة تطبيق suffix: PASS — أضيف `.glbtest` إلى Debug applicationId بعد توليد Android.
- تحقق الهوية: PASS — `applicationId=com.wolfcodes.fullstackmarketer.glbtest`.
- اسم المشغّل: PASS — `مسوّق شامل | اختبار GLB`.
- جميع خطوات job وعددها 15 بما فيها بناء APK والتحقق ورفع Artifact نجحت.

### 13.2 Artifact وAPK

- Artifact: `affiliate-marketing-glb-device-test-apk`.
- Artifact ID: `15635502075`.
- الحجم: `24,763,061` bytes.
- SHA-256 للأرشيف: `53cc066da9e3d7ec41bb831047b1e539334b644fc75fcc26447ce766f701b1f6`.
- انتهاء صلاحية Artifact: 2026-12-16 17:46:38 UTC.
- اسم APK داخل الأرشيف: `app-debug.apk`.
- حجم APK: `25,223,024` bytes.
- SHA-256 للـ APK: `8087dae4febcaa1bb3be33a41c7d9599b19374c9e83d54cb2b3de27c3130e455`.
- فحص ZIP الداخلي: PASS — ملفا `Avatar_with_Animation.glb` و`Avatar_T_Pose.glb` موجودان.
- فحص الواجهة المجمعة: PASS — خيارا `cartoon` و`wolf3d` ومرجع `drawMascot` موجودة.
- فحص Runtime: PASS — `WolfGlbVideoRenderer` موجود.

### 13.3 تأكيد المستخدم للتثبيت

- أفاد المستخدم صراحة: «نجحت عملية التثبيت».
- نسجل ذلك كـ `DEVICE_INSTALLATION = PASS (USER CONFIRMED)` للحزمة الجانبية Run #41.
- لا يعني هذا التأكيد أن التطبيق فُتح أو أن تصدير فيديو نجح؛ لم نستلم حتى الآن نتائج تلك الاختبارات.
- التطبيق الأصلي لم يُطلب من المستخدم حذفه، وحزمة الاختبار صُممت لتثبيت مستقل بمعرّف `.glbtest`.

### 13.4 الحالة بعد التثبيت

- GLB-VID-01 / main APK build: PASS.
- GLB-VID-01B / isolated test APK build and package verification: PASS.
- GLB-VID-INSTALL / isolated package installation: PASS (user-confirmed).
- GLB-VID-02 / cartoon video on device: NOT RUN.
- GLB-VID-03 / 3D video on device: NOT RUN.
- GLB-VID-04 / animation in final video: NOT RUN.
- GLB-VID-05 / position: NOT RUN.
- GLB-VID-06 / hide/show: NOT RUN.
- GLB-VID-07 / MP4, audio, duration and share: NOT RUN.
- GLB-VID-08 / Realme 7 Android 12 runtime stability: NOT RUN (installation alone is not runtime verification).
- GLB-VID-09 / consecutive exports and cleanup: NOT RUN.

### 13.5 نقاط الاستئناف للمحادثة التالية

1. ابدأ باختبار فيديو واحد بالشخصية الكرتونية القديمة، وتأكد أن التصدير والحفظ يعملان كما كانا.
2. اختبر فيديو ثانياً بشخصية WOLF CODE S ثلاثية الأبعاد.
3. افحص الحركة داخل ملف الفيديو النهائي، لا تكتفِ بالمعاينة داخل التطبيق.
4. اختبر الموضع وإظهار/إخفاء الشخصية.
5. اختبر MP4 والصوت والمدة والمشاركة.
6. نفّذ تصديرين متتاليين لمراقبة الاستقرار والتنظيف.
7. سجّل نتيجة كل اختبار PASS/FAIL مع وصف الخطأ أو صورة عند الحاجة.

لا تدمج PR #5؛ يظل آلية بناء جانبية للاختبار فقط. لا تزل التطبيق الأصلي أو حزمة الاختبار قبل حفظ البيانات التي قد تكون مهمة.
