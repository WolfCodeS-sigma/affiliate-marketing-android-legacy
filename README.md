# مسوّق شامل | Full-Stack Marketer — صيانة النسخة القديمة

هذا المستودع مخصص حصرياً لصيانة النسخة القديمة من تطبيق Android **مسوّق شامل | Full-Stack Marketer**. لا تُخلط ملفاته أو قراراته مع المشروع الحديث في مستودع `affiliate-marketing-android` أو أي تطبيق آخر.

## هوية التطبيق

- اسم التطبيق الظاهر: `مسوّق شامل | Full-Stack Marketer`
- Android `applicationId`: `com.wolfcodes.fullstackmarketer`
- معرّف التطبيق السابق: `com.wolfcodes.affiliatemarketing`
- التغليف: Capacitor 8
- إصدار الحزمة المصدرية: `1.0.0`
- ملفات المصدر الأساسية: `MASTER_APP.html` و`src/` و`native/android/` و`scripts/` و`assets/`

## التثبيت بجانب التطبيق السابق

تم تغيير `applicationId` إلى `com.wolfcodes.fullstackmarketer` حتى يُعامل Android هذه النسخة كتطبيق مستقل عن التطبيق القديم ذي المعرّف `com.wolfcodes.affiliatemarketing`. تغيير المعرّف يتيح التثبيت المتوازي، لكنه لا يثبت وحده نجاح التثبيت أو عزل البيانات على الهاتف؛ يجب توثيق اختبار الجهاز.

## البناء وتنزيل APK

يتولى GitHub Actions عند تحديث فرع `main` إنشاء Debug APK وRelease APK موقّع واختبار محاكي (تثبيت + تشغيل). ملف الـDebug يُنشر كـ Actions Artifact باسم `affiliate-marketing-debug-apk`، والـRelease الموقّع باسم `affiliate-marketing-release-apk` (بيتبني على push لـ`main` بس). ويمكن تشغيل سير البناء يدوياً عبر `workflow_dispatch`. راجع `REFERENCE_APK.md` لأرقام البناء وروابطها وبصماتها.

أوامر البناء الموثقة:

```bash
npm install --no-audit --no-fund
npm run build:android
cd android
./gradlew --no-daemon assembleDebug
```

ملفات `www/` ومنصة `android/` تُولَّد أثناء البناء؛ لا تُعامل كمصادر مستقلة ولا تُعدّل يدوياً.

## قاعدة التحقق

نجاح GitHub Actions يثبت نجاح البناء وفحوص سير العمل فقط، ولا يثبت نجاح التثبيت أو إصلاح كل وظيفة على الهاتف. لا يُنقل أي بند إلى «VERIFIED» قبل إعادة اختباره وتوثيق النتيجة على جهاز Android.

## الأمان

لا ترفع مفاتيح API أو كلمات المرور أو ملفات Keystore أو سجلات تحتوي على أسرار. استخدم GitHub Actions Secrets عند الحاجة إلى أسرار التوقيع.
