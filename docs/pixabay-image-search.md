# ============================================================
# تحذير: هذا الملف خاص بـ Pixabay فقط
# PIXABAY-ONLY — DO NOT GENERALIZE
# ============================================================
# القواعد اللي تحت مبنية على اختبار فعلي لـ Pixabay API بس.
# سلوك البحث بالجذر (stemming) والمطابقة على الوسوم (tags) ده خاص بـ Pixabay،
# ومينفعش يتنقل ولا يتطبّق على أي مصدر صور تاني:
#   - Google Images / Bing Images
#   - Unsplash / Pexels / Openverse
#   - توليد صور بالذكاء الاصطناعي (Gemini, Imagen, Pollinations, ...)
# أي مصدر تاني محتاج اختبار جديد من الصفر قبل ما نبني له قواعد.
#
# These rules are validated ONLY against the Pixabay API.
# Do not apply them to any other image source without fresh testing.
# ============================================================

# منهج البحث في Pixabay (مبني على التوثيق الرسمي + اختبارات فعلية 5 ديسمبر 2026)

## ١. إزاي الموقع بيدور (ملاحظات مختبرة، مش من التوثيق)
- التوثيق ما بيقولش على أنهي حقول بيطابق. الرد بيرجع tags وname وheading وdescription، بس اللي ظاهر عملياً إن المطابقة على الوسوم أساساً.
- الكلمة المفردة صارمة: mattress = ١١ نتيجة بس. الكلمتين: النتائج بتتوسع (OR/stemming)، فـ "mattress stain" رجع ٨٦٥ نتيجة ولا واحدة فيها الكلمتين مع بعض في الوسوم.
- الترتيب مهم: "rusty faucet" = ٩٨٧ نتيجة لكن "faucet rusty" = ٦٣٦٢.
- علامات التنصيص "..." بتعمل مطابقة عبارة حرفية ("rusty faucet" = ٢ نتيجة بس). علامة - (استبعاد) وOR ما اشتغلوش.
- stem: stained = زجاج ملون (stained glass)، clogged = قباقيب هولندية، mold = molding/قوالب، moldy = صفر، mildew = ٢. البريطاني mould أحسن (٦٨) بس برضه قوالب خبز.

## ٢. الباراميترز (حرفياً من التوثيق)
q (حتى ١٠٠ حرف)، lang (cs,da,de,en,es,fr,id,it,hu,nl,no,pl,pt,ro,sk,fi,sv,tr,vi,th,bg,ru,el,ja,ko,zh)، id، image_type (all|photo|illustration|vector)، orientation (all|horizontal|vertical)، category (backgrounds,fashion,nature,science,education,feelings,health,people,religion,places,animals,industry,computer,food,sports,transportation,travel,buildings,business,music)، min_width (int، افتراضي 0)، min_height، colors (grayscale,transparent,red,orange,yellow,green,turquoise,blue,lilac,pink,white,gray,black,brown)، editors_choice، safesearch، order (popular|latest، افتراضي popular)، page (افتراضي 1)، per_page (٣ إلى ٢٠٠، افتراضي ٢٠)، callback، pretty.
- الحدود: ١٠٠ طلب/٦٠ ثانية للمفتاح. totalHits مكتوب إنه أقصى ٥٠٠ للاستعلام. تخزين النتائج ٢٤ ساعة إجباري. ممنوع الاستعلام الآلي الكثيف والتنزيل الجماعي. ممنوع hotlink دائم، لازم التنزيل.
- webformatURL صالح ٢٤ ساعة. largeImageURL أقصى ١٢٨٠ للضلع الأطول. fullHDURL (١٩٢٠) فقط للحساب المعتمد بـ full API access.
- الرد فيه كمان isAiGenerated وnoAiTraining وisLowQuality وisGRated وdescription: ممكن نفلتر بيهم من جهة التطبيق.

## ٣. فلتر الأبعاد
- min_width / min_height موجودين فعلاً، بيقيسوا الأصل (imageWidth)، مش اللي بيتنزل (largeImageURL).
- اختبار rusty faucet عمودي: بدونه ٣ من ٥٠٠ نتيجة أقل من ١٠٨٠ في الأصل. بعده أقل عرض أصل ١٢٣٠. ٤ نتائج ظهرت في المفلتر ما كانتش في أول ٥٠٠ للغير مفلتر، يعني الفلتر بيتطبق قبل قص الـ٥٠٠.
- مهم: حتى مع min_width=1080 الصورة المنزّلة من largeImageURL عرضها ٦٥٤-١٠٧٩ (طولية)، لأنها بتتصغر لـ١٢٨٠ طول. الأصل ١٠٨٠+ بس من الصفحة اليدوية أو full API access.

## ٤. الترقيم
- per_page يوصل ٢٠٠. في الاختبار page=6 بـper_page=100 رجّع ١٠٠ نتيجة رغم totalHits=500، يعني الحد الفعلي أعلى من ٥٠٠ في الاختبار ده (مش مضمون، مخالف للتوثيق).

## ٥. قاموس الوسوم (أول ١٠٠ نتيجة عمودية لكل مفهوم)
- bed (٩٣٤): bed 53، bedroom 47، woman 44، model 30، room 22، pillow 14. (ربع النتائج بنات/لانجري، لازم فلترة.)
- mattress (١١): bed 7، mattress 3، bedroom، hospital، mites. مفيش مرتبة متسخة.
- mattress stain: texture، wallpaper، background، abstract، church، grunge 10، ink، stained glass 8. مفيش وسم mattress.
- mold (٦٩): nature، architecture، building، molding 8، food، painting. مفيش عفن بيتي.
- mildew (٢): mould، wall، green، grape (عنب). 
- water damage (١٤٧٠٩): nature 47، broken 23، damage 14، destruction 11، crack 9، disaster 7. كوارث طبيعة مش سقف.
- ceiling stain: architecture 70، church 55، cathedral 36، ceiling 16.
- carpet stain: texture، wallpaper، carpet 12، ink، watercolor.
- broken drawer (٣٧٣): old 25، broken 21، furniture 15، vintage 14، coffee grinder، abandoned.
- clogged drain (٥٦): clogs 14 (قباقيب)، shoes 12، drain 4، sink 4.
- leaking pipe (٤٩٥): water 26، metal 20، pipe 20، tap 11، plumbing 8، organ 13 (أورغ).
- cracked wall (٨٧٦٢): wall 51، old 39، texture 37، weathered 20، decay 16، crack(s) 12، grunge 12، plaster 10.
- rusty faucet (٩٨٧): tap 24، faucet 21، sink 13، rust 13، rusty 10، water tap 15.
- الصفات منفردة: dirty (٢١٤): dirty 33، texture، portrait، man (وجوه متسخة) ... stained: كلها زجاج ملون. moldy: صفر. clogged: قباقيب. broken (٣٠١): broken 40، abandoned 14، glass 10، damage 6.
- الحالات اللي موجودة كوسم فعلي: dirty، grunge، rust/rusty، crack/cracks/cracked، decay، weathered، damaged، broken، abandoned، destroyed، unsanitary، dingy، dusty، dripping/leaking tap.
- الحالات اللي مش موجودة: stained (غير زجاج)، moldy/mold بيتي، clogged، mattress stain، water damage بيتي، ceiling stain.

## ٦. منهج بناء استعلام لحالة
١) ابدأ بالاسم الملموس + الحالة اللي موجودة كوسم: [شيء] + [dirty|rust|cracked|broken|abandoned|grunge]: مثال: "dirty bathroom"، "rusty faucet"، "leaking tap"، "cracked plaster"، "broken chair".
٢) استخدم image_type=photo&orientation=vertical&min_width=1080&per_page=50.
٣) ألغي كلمات الوصف الطويل ("on", "stain"، "damage"): بتجيب مطابقات خاطئة.
٤) افلتر الرد: isAiGenerated=false، وراجع tags: لازم يحتوي اسم الشيء (مثلاً "faucet|tap") وكلمة حالة (rust|dirty|crack|broken|drip). لو ٠ من أول ٣٠ نتيجة فيها الاتنين، الحالة مش موجودة.
٥) جرب مرادفات: tap/faucet، mould/mold، grunge/dirty، damaged/broken، crack/cracked، unsanitary/dirty.
٦) قاعدة "مش موجودة على Pixabay": لو الكلمة الأساسية ٠–٥٠ نتيجة، أو أول ٣٠ نتيجة مفيهاش وسم الشيء + وسم الحالة، بعد ٣ صياغات مختلفة. وقتها: مصدر تاني أو توليد.
٧) خزّن النتائج ٢٤ ساعة، نزّل الصورة قبل الاستخدام.
