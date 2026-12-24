# بنية تطبيق «مسوّق شامل» (WOLF CODE S)

مستند واحد يشرح إزاي التطبيق مبني: الملفات، خط البناء، الجسر بين الويب وأندرويد، ومسار الرندر.
مكتوب من الكود نفسه (٦ ديسمبر ٢٠٢٦، main). آخر مراجعة: ١٨ ديسمبر ٢٠٢٦، بعد دفعة بنود ٢٦٦–٢٧٠. المستند مش بيوصف أي حاجة مش موجودة في المستودع.

## نظرة عامة

تطبيق أندرويد مبني بـ**Capacitor**: واجهة ويب واحدة بتشتغل جوه WebView، ومفيش سيرفر ولا باك إند.
كل حاجة بتحصل على الجهاز: توليد النص، تركيب الصور، رسم الفيديو، وتسجيل الصوت.

## الملفات الأساسية

| الملف | إيه فيه |
| --- | --- |
| `MASTER_APP.html` | المصدر الوحيد للتطبيق: HTML + CSS + JavaScript في ملف واحد. أي تعديل في الواجهة أو المنطق بيحصل هنا. |
| `src/secure-bridge.js` | الجسر: بيسجّل الـPlugins الأصلية الأربعة على `window` (WolfSecureStore، WolfMediaSaver، WolfNativeTts، WolfImageConvert) وبيعرّف `WolfNativePlatform`. |
| `src/wolf-compare.js` | جسر قراءة صفحات المنتج من جهاز المستخدم: طلب واحد عبر CapacitorHttp على أندرويد، ولفّه بـ`readFollowingRedirects`، وتسليم النص للمحرك النقي. |
| `src/wolf-compare-core.js` | محرك المقارنة النقي (بدون DOM): تتبّع تحويلات 301/302/303/307/308، استخراج ASIN ومعرّف العرض، قراءة المواصفات والتقييمات، والتقييم المرجّح. |
| `src/runtime-enhancements.js` | ملف التحسينات: بيبني كـbundle وبيلحق على دوال التطبيق بعد تحميلها. |
| `src/wolf-bidi.js` | ترتيب النص المختلط (عربي + أرقام + لاتيني) قبل الرسم على الكانفس. |
| `src/wolf-photo-character.js` | الشخصية الصورية Σ.W.C (مجموعتين صور: شمال ويمين). |
| `native/android/...` | الـPlugins الأصلية: تخزين الأسرار في Keystore، حفظ الوسائط، الـTTS الأصلي، وفك ترميز الصور (`WolfImageConvertPlugin`: avif/HEIF → PNG لما الويب فيو يرفضها). |
| `scripts/build-web.mjs` | بناء `www/` من المصدر + فحص إن الأجزاء الأساسية موجودة. |
| `scripts/prepare-android.mjs` | تجهيز مشروع أندرويد (cap add/sync، نسخ الـPlugins، أيقونات بـsharp). |
| `assets/` | الشخصيات (GLB ومجموعات صور)، الخطوط، الأصوات CC0، الإيموجي، والمراجع. |
| `www/` | **مولّد، مش بيتحفظ في المستودع.** |

## خط البناء

1. `npm run build:web`:
   - بينسخ `MASTER_APP.html` لـ`www/index.html`.
   - بيفشل فورًا لو أي جزء أساسي ناقص (سكربتات الجسر، `planShots`، `renderFrame`، `buildSoundtrack`، `SND_LIB`، `WolfSecureStore` …).
   - بينسخ الشخصية والخطوط والأصوات والإيموجي لـ`www/assets`.
   - بيبني `secure-bridge.js` و`runtime-enhancements.js` و`wolf-bidi.js` بـesbuild.
2. `npm run prepare:android`: بيجهّز مشروع أندرويد (`cap add android` لو مش موجود)، بينسخ ملفات الـPlugins، وبيولّد الأيقونات.
3. `npm run android:debug`: `gradlew assembleDebug` بيطلع APK للتجربة.

الـCI (`.github/workflows/build-apk.yml`) بيشغّل تلات جوبات: بناء Debug APK (فيه خطوة تشغيل الاختبارات)، بناء Release APK موقّع (بيشتغل على push لـ`main` بس)، واختبار محاكي (تثبيت + تشغيل).

## الجسر بين الويب وأندرويد

`src/secure-bridge.js` بيسجّل أربع Plugins:

- `WolfSecureStore`: تخزين وقراءة المفاتيح مشفّرة في Android Keystore. مفيش أي مفتاح مكتوب في الكود، ولا مفاتيح في المستودع.
- `WolfMediaSaver`: حفظ الفيديو/الصور في معرض الجهاز، و`share({uri,mimeType})` بيفتح نافذة مشاركة أندرويد (`ACTION_SEND` + `createChooser` + إذن قراءة للـURI). زر «مشاركة مباشرة» في نتيجة التصدير بيمر على `window.shareFile` (نسخة `src/runtime-enhancements.js`)، اللي بتحفظ MP4 في المعرض الأول لو لسه محفوظش وبعدها بتفتح الشيت.
- `WolfNativeTts`: التعليق الصوتي بمحرك النظام.
- `WolfImageConvert`: فك ترميز الصور الحديثة (avif/HEIF) على أندرويد وتحويلها PNG لما الويب فيو يرفضها (بند ٢٥٢).

في المتصفح (من غير أندرويد) الكائنات دي مش موجودة، والتطبيق بيرجع لمسارات الويب.

## مسار الرندر

0. **مراحل الصور:** `itemStageOf(it)` هو المرجع الوحيد لمرحلة الصورة (`null` = تلقائي، وإلا ٠..٤)، ومستخدم في `assignStages` و`isHookImage` و`isProductItem` و`imgHasProblem` و`pickStageImage`. تغيير المرحلة من الاستوديو بيمشي على `setImageStage(i,v)` اللي بيكتب `stage` رقمي + `role` مطابق + يحفظ فوراً (`scheduleImagePersistence(0)`). `Number(it.stage)` ممنوع في أي مكان جديد لأن `Number('')=0`.
0. **نصيب المنتج:** `ensureProductShare(edges,stages,total)` + `PRODUCT_SHARE_MIN=.60` بيخلّوا مرحلة «المنتج» ٦٠٪ على الأقل من مدة الفيديو، مع حد أدنى لقطة لكل صورة في باقي المراحل والحفاظ على ظهور المنتج قبل `PRODUCT_BY=5` ثانية.
0. **سلال الصور والصفوف:** `it.offer` مفتاح العرض لكل صورة، و`offerBaskets()`/`offerImages()`/`setImageOffer()` بيديروا السلال. وضع العرض `rows` (في `IMG_SHAPES`) بيرسم صف لكل عرض من `M.rows` عبر `drawRows`/`drawRowBadge`/`rowItemAt`: صفّان متساويان لمنتجين وتلاتة لتلات، خط فاصل، وشارة اسم + توصية مختصرة. `setCmpProfile` بيختار `rows` في التوصية المشروطة و`split` في المقارنة العادية.
1. `planShots` بيقسّم النص لمراحل ولقطات (بحد أدنى وأقصى لمدة اللقطة، وافتتاحية أقصر).
2. `cutStage` بيحدد قطع اللقطات داخل كل مرحلة.
3. `renderFrame` بيرسم كل إطار على كانفس ١٠٨٠×١٩٢٠: الصور، النص المتحرك، الشخصية، والاستيكرات.
4. `buildSoundtrack` بيبني الصوت بـWeb Audio: التعليق الصوتي + مؤثرات CC0 من `assets/sfx` + درون مولّد.
5. `MediaRecorder` بيسجل الإطارات والصوت في ملف فيديو.

النص العربي بيمر على `WOLF_BIDI` قبل الرسم عشان الأرقام واللاتيني المخلوط ما يتقلبوش.

## توقيت النص على ساعة الصوت (٢١ ديسمبر ٢٠٢٦)

- **المرجع هو الصوت، مش عدد الفريمات.** `vModel` بيطلع `bounds` من بدايات مقاطع التعليق الحقيقية (`voice.scenes[i].start`)، و`getModel` بيبني `cues` بـ`captionPlan(sceneArr,ttsArr,m.bounds,m.total,voice,captionFitter())`.
- **توقيت حقيقي لما يكون متاح:** `WolfNativeTts.synthesizeScenes` بيرجّع `ranges` من `onRangeStart` (بداية/نهاية الحرف + زمن الإطار). `wordTimesFromRanges` بيحوّلها لتوقيت كل كلمة، و`cueWindowsFromWords` بيطلع منه بداية ونهاية كل سطر شرح. لو عدد كلمات نص النطق مختلف عن نص العرض، التوقيت ده مابيتستخدمش.
- **توزيع موزون بديل:** `speechWeight` = وزن حروف الكلمة (حروف + حروف مد + حركات) + وزن وقفة لعلامة الترقيم (`PAUSE_WEIGHT`: `،` .35، `.`/`؟`/`!` .6، `:` .3، `؛` .4)، و`captionWindows` بيوزّع مدة المشهد الصوتي على السطور بأوزانها بدل القسمة على عدد الكلمات.
- **renderFrame:** بيختار المشهد الصوتي `aSc` من `M.bounds` (مش من اللقطة)، والنص من `M.cues[aSc]`، والفهرس بالزمن المطلق `t`. الصورة بتفضل بتتبع اللقطات (`stageSegments`/`stageAt`) زي ما هي.
- **الكلمة الكبيرة:** `bigWordPlanForScene` بيستخدم نفس النوافذ، فالتبديل بيحصل على حد سطر شرح حقيقي بعد نص مدة المشهد.
- **مسار MediaRecorder:** الزمن بيتقرا من `AudioContext.currentTime` (`audioT0` عند بداية التشغيل) مش من `performance.now()`، فأي تعطّل في الرسم بيأخّر الفريم وما بيخليش الصورة تتأخر عن الصوت. مسار WebCodecs أصلاً بيرندر الفريم `i` عند `i/24` بنفس زمن عيّنات الصوت.
- **السرعة:** `voiceAtSpeed` بيقسم `scenes.start/end` **و`ranges.time`** على معامل السرعة، وإلا التوقيت الحقيقي ما يطابقش الصوت المسرّع.

## سحب صور المنتج (استخراج + تنزيل)

- **الاستخراج** (`imageUrlsFromHtml` في `src/wolf-compare-core.js`): `data-a-dynamic-image`، `colorImages` (hiRes/large/mainUrl)، `imageGalleryData` (mainUrl)، `altImages`، `landingImage` + `data-old-hires`، `og:image`، `<img src>` اللي فيها `/images/I/`، `data-src`/`data-lazy-src`/`data-original`/`srcset`، وروابط CDN المباشرة لـ`f.nooncdn.com` و`*.jumia.is`. الروابط النسبية `//host/...` بتتظبط لـ`https://` (`normalizeImageUrl`)، واللاحقات بتتقرا للنسخة الكبيرة (`hiResImageUrl`)، والنتيجة بتتفلتر بـ`looksLikeImageUrl` (صور بس، مفيش أيقونات/SVG/data:).
- **التنزيل على أندرويد** (`downloadImage` في `src/wolf-compare.js`): طلب على `CapacitorHttp` (`responseType: 'blob'`) مع `Referer` = أصل صفحة المنتج من غير www (`storeReferer`، مثال أمازون مصر: `https://amazon.eg`)، تتبّع تحويلة الصورة لو رجّع 3xx بـ`Location` (حد أقصى خطوتين)، ومحاولة تانية واحدة على الحالات العابرة (`isTransientImageStatus`: 0/408/425/429/5xx) بفاصل 350 مللي. الرد بيرجع `{ok,status,attempts,base64,mimeType,bytes,error}`.
- **الوصل في التطبيق** (`offerPullImages`): على أندرويد بيمشي على `downloadImage` ويبني `File` من base64، وفي المتصفح بيفضل `fetch`. كل صورة تفشل بتتسجل في السجل بـ`image-scrape` مع دومين الصورة والسبب (`HTTP 403` مثلاً)، و`readUrl` بيسجل `0 matches in HTML` بحجم الصفحة لو الاستخراج رجع فاضي.

## حفظ صور المنتج في معرض الهاتف (٢١ ديسمبر ٢٠٢٦)

- **الغرض:** صور المنتج المسحوبة من رابط المتجر بتتحفظ في معرض الهاتف لبناء كاروسيل فيسبوك.
- **الواجهة:** زر «حفظ الصور في الهاتف (للكاروسيل)» + عدّاد «الصور المسحوبة: N» تحت زر «جلب البيانات والصور» في الوضع الفردي (`#single-gallery-save` / `#single-gallery-count`)، ونفس الزوج في كل كارت مقارنة (`data-card-gallery` / `data-card-gallery-count`).
- **الوضع الفردي (21b):** `gallerySingleImages()` = كل صور `IMGS` — صور الاستوديو هي مصدر واحد للفيديو ولحفظ الكاروسيل، والعدّاد والزر بيقروا منها مباشرة.
- **مفاتيح السلة (المقارنة):** `GALLERY_BASKET` بيحفظ مفاتيح العرض (`c.key`/`c.keyResolved` للكارت) بعد كل قراءة، و`galleryBasketImages(keys)` بيجمع صور `IMGS` اللي `it.offer` أو `it.offerAlt` بتطابقهم.
- **الوسم:** `addFiles` بترجّع `{added,dupes,bad,count}` بعد ما الدفعة كلها تخلص، و`tagOfferImages(items,keys)` بتوسم الصور اللي اتضافت فعلاً — مش أول صورة بس (ده كان سبب عدّاد «١ صورة» مع دفعة ٦ صور).
- **الحفظ:** `saveImagesToGallery(keys,label)` بتحوّل كانفس كل صورة لـJPEG (جودة .92) وتبعتها في نداء منفصل على `WolfMediaSaver.saveImage({fileName,mimeType,base64})` مع `yieldToUi()` بين الصور (مفيش بلوك للواجهة). الرسالة النهائية: «تم حفظ N صورة في معرض الهاتف بنجاح»، وفشل صورة واحدة ما يوقفش الباقي وبيتسجل في السجل بـctx `image-gallery`.
- **البلجن:** `saveImage` في `WolfMediaSaverPlugin` بيكتب في `MediaStore.Images` تحت `Pictures/WolfCodeS` بـ`IS_PENDING=1` ثم بينشر (`IS_PENDING=0`)، بيتأكد إن حجم اللي اتكتب = حجم MediaStore، وبيمسح الصورة الناقصة لو حصل خطأ. سقف الحمولة `MAX_IMAGE_BASE64` = ٨ ميجا Base64، والصيغ المسموحة JPEG/PNG/WebP.

## مسار طلبات Gemini

- `gem()` بيبني سلسلة: النموذج المختار في الإعدادات الأول، وبعده `GEM_FALLBACK_MODELS` (سلسلة بحد أقصى ٣ موديلات).
- مهلة المحاولة على النموذج الأساسي `GEM_PRIMARY_TIMEOUT_MS=30000` (٣٠ ثانية، بطلب المستخدم ٢٤ ديسمبر ٢٠٢٦ — كانت ١٨ ثانية بعد لوج ١٨ ديسمبر)، والموديلات البديلة على `GEM_REQUEST_TIMEOUT_MS=90000`. المهلة بتتمرر لكل محاولة عبر `gemOnce(...,timeoutMs)`، والتحويل للنموذج البديل فوري وصامت للمستخدم.
- على رد 503 على النموذج الأساسي: إعادة سريعة واحدة (`GEM_FAST_ATTEMPTS=1`) بتباعد أسّي يبدأ من `GEM_FAST_RETRY_MS=1500`، وبعدها تحويل فوري للنموذج البديل من غير انتظار إضافي. لو التحويل وصل لنموذج بديل، الطلب بيكمل عليه من غير ما يرجّع المستخدم للإعدادات.
- كل الطلبات بتعدي على طابور واحد (`gemQueue`) بفاصل أدنى `GEM_MIN_GAP_MS`، وبسقف للمكالمة `GEM_CALL_BUDGET_MS=120000` وسقف للعملية الواحدة `GEM_OP_BUDGET_MS=150000`.
- التحويل بين الموديلات بيتسجّل **بعد** نتيجة السلسلة: نجاح = `warn` بـctx `gemini-fallback` (ومش بيتحسب في عدّاد الأخطاء في `logEvent`)، فشل = `error`، و`friendly()` بيطلّع تلميح مفهوم للحالتين بدل «خطأ غير متوقع. انسخ السجل وأرسله للمستشار الذكي».

## تقسيم العمل الثقيل في الواجهة

- `addFiles` بيعالج كل صورة على خطوات منفصلة بينها `yieldToUi()` (setTimeout 0)، والمعالجة الثقيلة نفسها بقت برّه الخيط الرئيسي: `prepareImageFile(f,label)` بتبعت الملف لـworker (`wolfImageWorker`) بـ`OffscreenCanvas` بيعمل فك الترميز + التصغير لأقصى ضلع `IMG_MAX_SIDE=1280` + ضغط JPEG بجودة `IMG_JPEG_Q=0.82` + الهاش + المصغّرة + قياس الجودة، و`addFiles` بيستلم كانفس جاهزة وبلوب مضغوط (`it.blob`) وبيعمل `addCanvas(c,role,pos,thumb)` ورسمة واحدة بس على الـmain thread. لو المتصفح مش داعم للـworker/OffscreenCanvas بيرجع للمسار المجزّأ (`decodeImageToCanvas` + `thumbOf` + `qualityOf`). مقارنة التكرار بتتقسم كل ٤ صور موجودة، وصور PNG/WebP اللي فيها شفافية بتفضل PNG عشان تفريغ الخلفية ما يكسرش.
- **تنظيف الذاكرة:** كل `object URL` لصورة بيتسجّل في `IMG_OBJ_URLS` عبر `newImgUrl` وبيتفك بـ`revokeImgUrls()` عند حذف صورة (`releaseImgItem`) أو مسح الكل أو تصفير الحملة، فالـWebView ما بيمسكش بلوبات ميتة.
- `renderImgs` بيبني قائمة الصور على دفعات ٤ صور بـ`thumbHTML(it,i,total)`، مع حارس جيل `imgsRenderGen` بيمنع رسم قديم إنه يكتب فوق أحدث قائمة.
- القاعدة: أي حلقة على صور أو ملفات على الـmain thread لازم تسيب الواجهة تتنفس، وإلا هتطلع مهام longtask (سجل `slow/ui`).

## مسار التوليد: البرومبت والفلاتر

- `buildPrompt` هو المُنشئ الوحيد لنص البرومبت. بيرتّب: إرشاد الوضع → قواعد ملف الوضع (`profileGuidance`) → إرشاد الرابط → قاعدة استجداء التفاعل → الموسم → نوع المنتج → المنصة → الطول → SEO → الهوكات → `insBlock` → `tplBlock` → `hardRules` → قائمة المخرجات المطلوبة.
- **وضع التوصية المشروطة (`compare_conditional`) مقارنة حقيقية:** `analyze()` بيحسب `condRun` من `MODE_PROFILES[modeProfileCompare].reply==='offers'`، و`pickedOffer` بيفضل `null` في الوضع ده (مفيش اختيار إجباري من الجدول). `cmpCondInfo()` بيبني بيانات كل عرض مقروء (حتى `CMP_COND_MAX=4`): المتجر والعنوان والسعر والتقييم وعدد التقييمات وعدد المواصفات وأول ٨ مواصفات وتنبيهات الصفحة، وبتبعت لـ`buildPrompt` في المعامل `condInfo`. جوه `buildPrompt` الـ`condMode` بيمنع حقن `pickedText`/`specsText` وبيحقن بلوك العروض بدلهم، وسطر الخامة (`materialLine`) بياخد مواصفات كل العروض من `condInfo.specs`.
- **جدول المقارنة في الوضع المشروط:** `cmpRender` بيحسب `condCmp`، وبيوقف تظليل صف الفائز وإعلان «الأعلى درجة»، وما بيحطش علامة تلقائية على الفائز في الـradio — عشان الجدول ما يناقضش قاعدة «مفيش فائز مطلق».
- **سطور الفئات:** `splitReason(text, options)` بيرجع `{reason, cats}`. الافتراضي (`compare_full`): أول سطر سبب الاختيار والباقي فئات. وفي الوضع المشروط بينده بـ`{allLines:true}` فكل السطور بترجع في `cats` والسطر الأول ما بيضيعش.
- **الهاشتاجات — عدد لكل مسار:** `HASH_TAGS_AFF=7` و`HASH_TAGS_GENERAL=5` و`HASH_TAGS_FURN=3`، والحساب كله في دالة واحدة `hashTagCount(ptp)` (أفلييت ٧ / عام وخدمة ٥ / مفروشات ٣، وأي نوع غير معروف بيرجع ٥). `buildPrompt` و`tplBlock` و`analyze()` (حد التلميع) وخطة الأسبوع كلهم بينادوا الدالة دي، ومفيش مكان بيختار بين رقمين ثابتين. `AFF_BASE_TAGS` هي الخمسة الثابتة (`#حلول_ذكية` `#تنظيم_البيت` `#أدوات_عملية` `#تنظيم_المطبخ` `#أدوات_المطبخ`) وبتتحقن في مسار الأفلييت بس. `ensureAffBaseTags(text, max, seeds)` بتشيل أي هاشتاج من متن الكابشن، وبتعيد بناء آخر سطر: الخمسة الثابتة + هاشتاجات الموديل + إكمال من كلمات اسم المنتج/عناوين العروض لحد العدد بالظبط (من غير اختراع وسوم)، وبتتنفذ في مسار الأفلييت بس. ونص البند ٢ في `HARD_RULES` بيتبدّل بـ`HASH_RULE_TEXT` حسب عدد المسار (سبعة / خمسة / ثلاثة في المفروشات) عبر `hardRules(tagN)`.
- **فلتر السعر:** `capNoPrice` في `analyze()` بيشغّل `polishText(t,{noPrice:true})` اللي بيشيل أي جملة فيها `PRICE_RE` من كابشنات الأفلييت الأربعة. `TPL_PLAT` مبقى فيه أي وعد بظهور السعر في الكابشن، وقاعدة السعر بقت في `TPL_PLAT_PRICE` حسب نوع المنتج (أفلييت: ممنوع رقم جامد / عام وخدمة: السعر المدخل زي ما هو).
- **التعليق الأول عند غياب الرابط:** `pinHasLink` في `buildPrompt` بيختار بين سطر «افتح الردود» (لما فيه رابط نشر أو رابط أفلييت لعرض في الوضع المشروط) وسطر المنع (مفيش أي إشارة للردود ولا للرابط).
- **سطور التنبيه:** البوابة الوحيدة `noticesForRun(mode,noPrice,notReturnable)` → `appNoticeLines(noPrice,notReturnable)` → `WOLF_COMPARE.pickNotices(notices, prev, {notReturnable})`. `NOTICE_GROUPS` = الخمس مجموعات (قرار ٢٠ ديسمبر ٢٠٢٦ + تصحيحه): سطر **واحد** بس لكل كابشن بيتسحب عشوائياً من البنك كله — المجموعة بتتسحب بالتساوي مع تجنّب آخر مجموعتين (`NOTICE_RECENT_GROUPS`) والسطر مع تجنّب آخر ١٠ (`NOTICE_RECENT`)، و`rng` قابل للحقن في التست. لما العرض غير قابل للاسترجاع البنك بيبقى `noreturn` بس. مجموعة `noreturn` (٢٥٦ جملة في `assets/compare/notices.json`) بتدخل لما العرض غير قابل للاسترجاع. `cmpNotReturnable(picked,cond)` بتحدد الحالة: العرض المختار في `compare_full`، أو كل العروض المقروءة في الوضع المشروط (السطر العام بيدخل بس لو كلها غير قابلة للاسترجاع).
- **الرد على التعليق وروابط الأفلييت:** كل عرض في المقارنة له رابط أفلييت مختصر بيتحفظ بمفتاح (المتجر + رابط الصفحة) في `AFF_LINK_STORE` عبر `saveOfferAffLink`/`restoreOfferAffLinks`، وبيترجع في `cmpRun` بعد القراءة وقبل الرسم فإعادة المقارنة ما بتمسحش شغل المستخدم. الرد بيتولد من `cmpReplyOffers()` (اسم + عنوان + سعر + رابط مختصر) و`affiliateOffersReplyText` بتحط سطر لكل عرض + الإفصاح، والردود المقترحة بتاخد `replyLink=link||cmpFirstAffLink()` مش رابط التحليل.
- **الصوت:** مفيش قص للتعليق الصوتي في أي وضع (اتشال `trimBufferTail`)، ومدة الفيديو = الصوت كامل + `TAIL=.3` صمت ختامي للحلقة. السرعة اليدوية هي الأساس، والضبط التلقائي للمدة المستهدفة بيتحرك في `SPEED_FIT_MIN=.8`..`SPEED_FIT_MAX=1.7` فقط عبر التمديد الزمني `stretchBuffer` (طبقة محفوظة)، و`speedFitNotice` بيطلّع إشعار بالسرعة النهائية مرة واحدة لكل ضبط.
- **وجهات `intent://`:** `intentFallbackTarget`/`httpTarget` في `wolf-compare-core.js` بيحوّلوا `Location` بـintent (أمازون على أندرويد) لرابط http(s) قبل أي طلب؛ `readFollowingRedirects` و`followSoftRedirects` و`fetchPage` كلهم بيمروا عليه، وأي بروتوكول غير مدعوم بيرجع سبب واضح بدل استثناء.
- **مسار صور واحد:** `offerPullImages(urls,keys)` هو المسار الوحيد لتنزيل صور عرض (كارت المقارنة والمنتج الفردي)، بيوسم الصور بالمفتاحين (`offer` + `offerAlt`) و`offerBaskets` بيطابق أي منهما.
- **المتصفح الجوه:** `inAppBrowserPlugin`/`openExternalInApp` + معالج كليك عام على `a[href]` + `window.open` ملفوفة؛ الاستثناء `data-external="1"`.
- **مدة المشاركة:** `probeVideoDurationMs` بيقيس الملف قبل الحفظ، والاحتياطي `V.totalMs`، وفرق المدة بعد الحفظ `warn` مش فشل.
- **أوضاع المقارنة التلاتة:** `compare_full` (صفقة واحدة)، `compare_conditional` (توصية لكل استخدام)، و`compare_open` (مقارنة بصرية مفتوحة محايدة). `offersMode` في `buildPrompt` بيغطي الوضعين الأخيرين، و`openMode` بيختار `openRecLine` بدل `condRecLine`، و`modeRecLine` هي اللي بتتحقن في البرومبت. `setCmpProfile` بيحوّل الشكل لـ`rows` في الوضعين.
- **كروت المقارنة (٢–٤):** `CMP_CARDS` + `cmpCardsRender`/`cmpCardsSync`/`cmpCardAdd`/`cmpCardRemove`/`cmpCardFetch`، والكروت بتكتب نفسها في `#in-offers` (المصدر الوحيد للمحرك)، و`cmpCardFetch` بينادي `WOLF_COMPARE.readProduct` اللي بيرجّع العرض + `images`.
- **سحب بيانات وصور الأفلييت:** `isAmazonShortUrl` بيعرف `link.amazon.*`/`amzn.*`/`a.co`، و`readFollowingRedirects` (هيدرز 3xx، سقف ٨) + `followSoftRedirects` (meta/JS) في الجسر، و`DESKTOP_UA` لكل الطلبات، و`imageUrlsFromHtml` بتسحب من data-a-dynamic-image/colorImages/landingImage/og:image والمصغّرات بترقيتها.
- **عدّادات النظام الداخلية:** `cmpCondOffersText` مابيبعتش `عدد المواصفات المقروءة` ولا عدد صور العرض للموديل (المواصفات نفسها وربط كل عرض بصوره لسه بيتغذوا)، و`SYS_COUNTER_RE` + `stripSysCounters` بيشيلوا أي جملة فيها النمط `[أرقام] مواصفات/مواصفة مقروءة` من الكابشنات الأربعة والتعليقات الأربعة.
- **التعليق الأول في وضع المقارنة:** `isComparePin` في `buildPrompt` بيفرض نقاط مرقمة، سطر لكل عرض باسمه وحالة استخدامه، ومن غير أي رابط؛ و`cmpPinSummary`/`cmpPinOffers` بيضمنوا الشكل بعد التوليد (بيشيلوا القالب المبهم، وبيبنيوا السطر الناقص من اسم العرض وشارته، وبيرقّموا النقاط، وبيختموا بدعوة فتح الردود لو فيه رابط).
- **التوصية المشروطة بالاسم:** `condRecLine` في `buildPrompt` بيتضاف في `compare_conditional` بس، وبيفرض إن `scene1..scene5` و`tts1..tts5` والكابشنات الأربعة و`fb_pinned` يذكروا كل عرض بالاسم مع «مين يشتري ده وليه». و`cmpCondInfo().images` بيبعت عدد صور كل عرض من سلال الصور.
- **خاتمة واحدة في الكابشن:** `stripDupClosing` + `splitSentences` + `isDupClosingSentence` بيشيلوا أي جملة بتذكر السعر أو الخصم مع التعليقات ويسيبوا «التفاصيل في التعليقات» بس. الفلتر متوصّل في `Pcap` على الكابشنات الأربعة قبل `fixCapLength`، وقاعدة صارمة رقم ٩ في `HARD_RULES`، وقاعدتي السعر (`buildPrompt` + `TPL_PLAT_PRICE.affiliate`) مبقوش يأمروا بجملة السعر في التعليقات.

## الشخصيات

- شخصية ثلاثية الأبعاد: ملف GLB في `assets/characters`، ووضعياتها مكتوبة كود في `src/runtime-enhancements.js`.
- شخصية Σ.W.C الصورية: مجموعتا صور (شمال ويمين) في `assets/characters`، وسكربتها `src/wolf-photo-character.js`.
- الشخصية الكرتونية: ستيكر في مكتبة الصور.

## البنوك الموحّدة (banks.json) — ٢١ ديسمبر ٢٠٢٦

- `assets/instructions/banks.json` (نسخة ١) مرآة للبنوك الثابتة: `ins` (التعليمات العامة والأفلييت والمفروشات)، `hooks` (٥ شرائح مفروشات + `aff` + `cmp`)، `slots` (خانات الوصف)، `hashtags` (الوسوم الثابتة وعددها)، `deposit` (قالب العربون والشحن). سكربت البناء بينسخه لـ`www/assets/instructions/banks.json` وبيوقف البناء لو ناقص أو تالف.
- التحميل: `banksLoad()` عند تشغيل التطبيق (`await loadSettings();await banksLoad();resInit();`). لو الملف مش موجود أو مش قارئ أو ناقص، `BANKS=null` و`BANKS_STATUS='code'` وبيسجل `warn` في السجل — التطبيق بيكمل ببنوك الكود عادي.
- الفاليديشن `banksValid(d)`: النسخة، وجود مجموعات التعليمات والهوكات والخانات وقالب العربون، ووجود القواعد المقفولة بنصها (منع السعر في المفروشات، العربون، التواصل، النبرة الاستشارية، بند الهاشتاجات)، وعدد الوسوم الثابتة، وإن كل هوك معاه كلمة كبيرة. أي واحدة تفشل → الملف كله بيترمي.
- التطبيق: `banksApply(d)` بيكتب فوق نفس الثوابت اللي الكود بيقرأ منها (`INS_GENERAL`/`INS_AFFILIATE`/`INS_FURNITURE`، `AFF_HOOKS`/`CMP_HOOKS`/`FURN_HOOKS[seg]`، `TPL_SLOTS`، `AFF_BASE_TAGS`، `FURNITURE_DEPOSIT_TEMPLATES`) — مفيش مسار توليد جديد. `bankGet(name)` للقراءة المباشرة.
- أعداد الهاشتاجات (٧/٥/٣) وحدود السرعة والكلمة الكبيرة **مش** بتتقرأ من الملف: مكانها الثوابت في الكود، و`banksValid` بيرفض أي ملف بيحاول يغيّر عدد الوسوم الثابتة.
- اختبار `tests/banks-json-dec22.test.mjs` بيفرض التطابق التام بين الملف والكود (نص بنص) وبيفحص حالات الملف التالف.

### بنوك الاقتراح الموسمي (٢١ ديسمبر ٢٠٢٦)

- الاقتراحات المقبولة بتتحفظ في `aff_research` تحت ٦ بنوك: `ins_general` و`ins_affiliate` و`ins_furniture` (بنود تعليمات) و`furn_hooks` و`aff_hooks` و`cmp_hooks` (بنوك هوكات). الأسماء القديمة (`general`/`affiliate`/`furniture`) بتتحوّل في `resLoad` مرة واحدة (`RS_LEGACY`).
- `furn_hooks` إضافة بس (٥ شرائح، فمفيش رقم بند واحد يصلح للتعديل)، و`aff_hooks`/`cmp_hooks` بتقبل إضافة وتعديل وحذف برقم الهوك (`rsBankItemCount`).
- كل اقتراح هوك لازم معاه `word` (الكلمة الكبيرة) و`rsNormalize` بيرفض اللي من غيرها.
- الصلاحية الموسمية: `season_name` + `from_date` + `to_date` (YYYY-MM-DD). `rsActiveNow` بتستثني اللي لسه ما بدأش واللي خلص، و`rsBankOverrides`/`withHookOverrides`/`resOverlay` بيقروا النشط بس — يعني الاقتراح الموسمي بيرجع للبنك الدائم لوحده بعد تاريخ النهاية من غير أي تدخل.
- `resOverlay` بيدخل البرومبت من `ins_*` النشطة بس، و`hookBankFor` بيطبّق هوكات `*_hooks` النشطة على بنك الشريحة المختارة.
- توزيع الاقتراحات مفروض في `resPrompt`: من ٢ لـ ٣ على بنود التعليمات ومن ٤ لـ ٥ هوكات موسمية (`add`) على `furn_hooks`/`aff_hooks`/`cmp_hooks`. `rsSeasonHint(d)` بتحقن اسم الموسم النشط وتوابعه من `EG_SEASON_TABLE` في البرومبت عشان الاقتراح الموسمي ياخد تواريخ حقيقية، و`rsNormalize` بيفصل «نص الهوك | BigWord: كلمة» لو الموديل رجّعها في حقل واحد.

## قواعد ثابتة لأي تعديل

- التعديل في `MASTER_APP.html` أو `src/`، مش في `www/`.
- `www/` مولّد ومش بيتحفظ؛ سكربت البناء هو اللي بيطلعه.
- أي جزء أساسي بيتشال من المصدر بيوقف البناء بدل ما يطلع نسخة مكسورة.
- المفاتيح والأسرار مش بتتكتب في الكود: مكانها Android Keystore عبر `WolfSecureStore`.
- ملفات الأبحاث المذكورة في خريطة الطريق مش موجودة في المستودع (مسجّل في بند 143).
