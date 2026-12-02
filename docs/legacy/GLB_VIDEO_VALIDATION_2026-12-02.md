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

