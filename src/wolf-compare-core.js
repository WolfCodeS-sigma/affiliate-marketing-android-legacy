/* ============================================================================
   محرك مقارنة العروض — WOLF CODE S
   ملف نقي: مفيش أي اعتماد على الشبكة أو على الصفحة (DOM).
   بيقرا صفحة المنتج بثلاث طبقات: البيانات المنظمة (JSON-LD)، وبعدها قاعدة
   مكتوبة لكل متجر، وبعدها «غير مقروء». أي حقل متقريش بيتسجل «غير مقروء»
   وميتحسبش صفر وميتخمنش.
   ============================================================================ */

export const UNREAD = 'غير مقروء';

export const STORE_NAMES = {
  amazon: 'أمازون مصر',
  jumia: 'جوميا',
  noon: 'نون',
  unknown: 'متجر غير معروف'
};

/* ---------- أدوات نصية ---------- */

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toLatinDigits(input) {
  return String(input == null ? '' : input).replace(/[٠-٩۰-۹]/g, function (ch) {
    const i = AR_DIGITS.indexOf(ch);
    if (i >= 0) return String(i);
    return String(FA_DIGITS.indexOf(ch));
  });
}

export function cleanText(input) {
  return String(input == null ? '' : input)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseNumber(input) {
  const raw = toLatinDigits(cleanText(input)).replace(/[\u066c\u060c,٬\s]/g, '');
  const m = raw.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

/* تطبيع أسماء المواصفات: شيل التشكيل والتطويل، وتوحيد الألف والهاء والياء */
export function normalizeName(input) {
  return cleanText(input)
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06ffa-z0-9]+/g, ' ')
    .trim();
}

export function normalizeValue(input) {
  return cleanText(input)
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ---------- قاموس المواصفات ---------- */

/* الأنواع: measure = رقم + وحدة، enum = قيمة من قائمة ثابتة.
   مفيش نوع تالت: قيمة مبهمة زي «ممتاز» أو «جودة عالية» مش مواصفة. */

const UNITS = [
  'سم', 'مم', 'ملم', 'متر', 'م', 'مل', 'لتر', 'كجم', 'كيلو', 'كيلوجرام', 'جرام', 'جم', 'جرامات',
  'واط', 'كيلوواط', 'فولت', 'امبير', 'أمبير', 'ملليامبير', 'ملي امبير', 'ساعه', 'ساعات', 'دقيقه', 'دقايق',
  'يوم', 'ايام', 'شهر', 'شهور', 'سنه', 'سنين', 'بوصه', 'انش', 'جيجا', 'ميجا', 'تيرابايت', 'جيجابايت',
  'ميجابايت', 'ميجابكسل', 'هرتز', 'كيلوهرتز', 'جيجاهرتز', 'ديسيبل', 'لفه', 'قطعه', 'قطع', 'حزمه',
  'درجه', 'نسبه', 'بالميه', '٪', '%', 'كيلوباسكال', 'بار', 'لتر/دقيقه', 'واط/ساعه', 'امبير/ساعه',
  /* وحدات لاتينية: مواقع زي نون بتكتب المواصفة بالإنجليزي («6.2 L»، «1700 W»، «30.8 cm»).
     حرف واحد (l، g، w، v) آمن لأن hasUnit بيطلب حدّ كلمة حوالين الوحدة.
     'a' (أمبير) مقصود إنها مش موجودة: بتتلخبط مع «grade a» وأمثالها. */
  'cm', 'mm', 'ml', 'l', 'kg', 'g', 'w', 'kw', 'v', 'ah', 'mah', 'wh', 'hz', 'khz', 'ghz',
  'tb', 'gb', 'mb', 'mp', 'px', 'in', 'inch', 'ft', 'oz', 'lb', 'pcs', 'rpm', 'db', 'btu', 'psi'
].map(normalizeValue);

const UNITLESS_SPECS = new Set([
  'عدد القطع', 'عدد الأفراد', 'عدد الأوضاع', 'عدد السرعات', 'عدد المنافذ', 'عدد الشفرات'
]);

const MATERIAL_VALUES = [
  'قطن', 'ميكروفايبر', 'ميكروفايبر', 'بوليستر', 'ساتان', 'كتان', 'صوف', 'حرير', 'جلد', 'جلد طبيعي',
  'بلاستيك', 'معدن', 'ستانلس', 'ستانلس ستيل', 'الومنيوم', 'حديد', 'خشب', 'زجاج', 'سيليكون', 'مطاط',
  'سيراميك', 'نايلون', 'اكريليك', 'بامبو', 'فوم', 'اسفنج',
  'cotton', 'microfiber', 'polyester', 'satin', 'linen', 'wool', 'silk', 'leather', 'genuine leather',
  'plastic', 'metal', 'stainless steel', 'stainless', 'aluminium', 'aluminum', 'iron', 'wood', 'glass',
  'silicone', 'rubber', 'ceramic', 'nylon', 'acrylic', 'bamboo', 'foam', 'sponge'
].map(normalizeValue);

const COLOR_VALUES = [
  'اسود', 'ابيض', 'رمادي', 'فضي', 'سيلفر', 'ذهبي', 'بني', 'بيج', 'احمر', 'ازرق', 'اخضر', 'اصفر',
  'وردي', 'بنفسجي', 'برتقالي', 'تركواز', 'كحلي', 'موف', 'كريمي', 'متعدد', 'ملون', 'شفاف',
  'black', 'white', 'grey', 'gray', 'silver', 'gold', 'brown', 'beige', 'red', 'blue', 'green',
  'yellow', 'pink', 'purple', 'orange', 'turquoise', 'navy', 'cream', 'multicolor', 'multicolour',
  'transparent', 'clear'
].map(normalizeValue);

const CONNECT_VALUES = [
  'بلوتوث', 'واي فاي', 'wifi', 'wi-fi', 'usb', 'usb-c', 'type-c', 'micro usb', 'hdmi', 'aux',
  'nfc', 'لا سلكي', 'سلكي', 'راديو', '4g', '5g', '3g', 'lte', 'اتش دي ام اي'
].map(normalizeValue);

const PORT_VALUES = [
  'usb', 'usb-c', 'type-c', 'micro usb', 'hdmi', 'aux', 'jack 3.5', 'جاك 3.5', 'lightning',
  'sd', 'micro sd', 'شاحن', 'بلوتوث'
].map(normalizeValue);

const WASH_VALUES = [
  'غسيل بالماكينه', 'غسيل يدوي', 'كي', 'ممنوع الكلور', 'تنظيف جاف', 'قابل للغسيل', 'غير قابل للغسيل'
].map(normalizeValue);

const INSTALL_VALUES = ['بدون تركيب', 'تركيب مطلوب', 'تركيب مجاني', 'يحتاج تركيب'].map(normalizeValue);
const PRICING_VALUES = ['بالزياره', 'بالمتر', 'بالقطعه', 'بالساعه', 'اقل سعر', 'سعر ثابت', 'بالمشروع'].map(normalizeValue);
const RESOLUTION_VALUES = ['full hd', 'hd', '4k', '8k', '1080p', '720p', '2k', 'qhd'].map(normalizeValue);

function def(name, kind, list, aliases) {
  return { name: name, kind: kind, list: list || null, aliases: (aliases || []).map(normalizeName) };
}

const BASE_SPECS = [
  def('الوزن', 'measure', null, ['weight', 'الوزن الصافي', 'وزن المنتج', 'item weight']),
  def('الأبعاد', 'measure', null, ['dimensions', 'ابعاد المنتج', 'product dimensions', 'المقاسات']),
  def('الطول', 'measure', null, ['length', 'طول المنتج', 'product length', 'item length']),
  def('العرض', 'measure', null, ['width', 'عرض المنتج', 'product width', 'item width']),
  def('الارتفاع', 'measure', null, ['height', 'ارتفاع المنتج', 'product height', 'item height']),
  def('الحجم', 'measure', null, ['size', 'حجم المنتج']),
  def('السعة', 'measure', null, ['capacity', 'الحجم بالسعه', 'السعه اللتريه']),
  def('سعة البطارية', 'measure', null, ['battery capacity', 'البطاريه', 'battery']),
  def('القدرة', 'measure', null, ['power', 'القوه', 'wattage']),
  def('مدة التشغيل', 'measure', null, ['battery life', 'وقت التشغيل', 'مده البطاريه', 'runtime']),
  def('زمن الشحن', 'measure', null, ['charging time', 'وقت الشحن']),
  def('المادة', 'enum', MATERIAL_VALUES, ['material', 'الخامه', 'خامه المنتج', 'الخامه الرئيسيه', 'main material', 'primary material']),
  def('اللون', 'enum', COLOR_VALUES, ['color', 'colour', 'لون المنتج']),
  def('الاتصال', 'enum', CONNECT_VALUES, ['connectivity', 'نوع الاتصال', 'wireless type']),
  def('المنفذ', 'enum', PORT_VALUES, ['port', 'ports', 'نوع المنفذ']),
  def('البلوتوث', 'enum', CONNECT_VALUES, ['bluetooth', 'اصدار البلوتوث']),
  def('الشاشة', 'measure', null, ['screen size', 'حجم الشاشه', 'display size']),
  def('الدقة', 'enum', RESOLUTION_VALUES, ['resolution', 'دقه الشاشه']),
  def('الكاميرا', 'measure', null, ['camera', 'دقه الكاميرا']),
  def('التردد', 'measure', null, ['frequency', 'الترددات']),
  def('الضمان', 'measure', null, ['warranty', 'مده الضمان', 'الضمان', 'warranty period']),
  def('عدد القطع', 'measure', null, ['عدد القطع', 'number of pieces', 'عدد العدد', 'عدد الوحدات']),
  def('عدد المنافذ', 'measure', null, ['number of ports', 'عدد المخارج']),
  def('عدد السرعات', 'measure', null, ['number of speeds', 'عدد درجات السرعه']),
  def('التوافق', 'enum', null, ['compatibility', 'متوافق مع']),
  def('التركيب', 'enum', INSTALL_VALUES, ['installation', 'installation type', 'mounting']),
  def('الاستهلاك', 'enum', ['كهرباء', 'غاز', 'يدوي', 'electric', 'gas', 'manual'].map(normalizeValue), ['energy used', 'energy source', 'power source']),
  def('آمن في غسالة الأطباق', 'enum', ['نعم', 'لا', 'yes', 'no'].map(normalizeValue), ['dishwasher safe']),
  def('حرارة قابلة للتعديل', 'enum', ['نعم', 'لا', 'yes', 'no'].map(normalizeValue), ['adjustable temperature'])
];

const FURNITURE_SPECS = [
  def('المقاس', 'measure', null, ['size', 'المقاسات', 'مقاس المنتج']),
  def('العرض', 'measure', null, ['width', 'عرض المنتج', 'product width', 'item width']),
  def('الطول', 'measure', null, ['length', 'طول المنتج', 'product length', 'item length']),
  def('الارتفاع', 'measure', null, ['height', 'ارتفاع المنتج', 'product height', 'item height']),
  def('الوزن', 'measure', null, ['weight', 'وزن المنتج']),
  def('الجرام', 'measure', null, ['gram', 'الوزن بالجرام', 'جرام المتر']),
  def('الخامة', 'enum', MATERIAL_VALUES, ['material', 'الماده', 'نوع الخامه']),
  def('الكثافة', 'measure', null, ['density', 'كثافه الخامه']),
  def('عدد القطع', 'measure', null, ['number of pieces', 'عدد القطع', 'عدد الوحدات']),
  def('اللون', 'enum', COLOR_VALUES, ['color', 'colour']),
  def('الغسيل', 'enum', WASH_VALUES, ['wash', 'طريقه الغسيل', 'العنايه']),
  def('البطانة', 'enum', MATERIAL_VALUES, ['lining', 'نوع البطانه']),
  def('التركيب', 'enum', INSTALL_VALUES, ['installation', 'هل يحتاج تركيب']),
  def('الضمان', 'measure', null, ['warranty', 'مده الضمان'])
];

const SERVICE_SPECS = [
  def('المدة', 'measure', null, ['duration', 'مده التنفيذ', 'مده الخدمه']),
  def('طريقة التسعير', 'enum', PRICING_VALUES, ['pricing', 'طريقه الحساب', 'التسعير']),
  def('عدد الأفراد', 'measure', null, ['team size', 'عدد العمال']),
  def('الشروط', 'enum', null, ['terms', 'شروط الخدمه'])
];

export const SPEC_DICT = {
  general: BASE_SPECS,
  affiliate: BASE_SPECS,
  furniture: FURNITURE_SPECS,
  service: SERVICE_SPECS
};

export function specDictionary(type) {
  return SPEC_DICT[type] || SPEC_DICT.general;
}

function findSpecDef(name, type) {
  const n = normalizeName(name);
  if (!n) return null;
  const dict = specDictionary(type);
  for (const item of dict) {
    if (normalizeName(item.name) === n) return item;
    for (const alias of item.aliases) if (alias === n) return item;
  }
  return null;
}

function hasUnit(value) {
  const v = normalizeValue(value);
  if (!/[0-9]/.test(v)) return false;
  for (const unit of UNITS) {
    if (!unit) continue;
    if (new RegExp('(^|[^\\u0600-\\u06ffa-z])' + unit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\u0600-\\u06ffa-z])').test(v)) return true;
  }
  return /[0-9]\s*(?:×|x)\s*[0-9]/.test(v) && /(سم|مم|ملم|متر|بوصه|انش)/.test(v);
}


/* عد المواصفات: من جدول المواصفات بس، والمتكرر بيتعد مرة واحدة، ومفيش سقف. */
const EMPTY_VALUES = new Set(['n a', 'na', 'n/a', '-', '--', '—', 'لا يوجد', 'غير محدد', 'غير متاح', 'none', 'null', 'nil', 'unknown']);

/* الرفض بالأسماء (قرار المستخدم ٧ ديسمبر ١:٠٥ ص): أكواد المنتج + نوع المتجر/نوع البائع
   + محتويات العبوة. دي مش صفات منتج، والباقي كله بيتحسب مواصفة لو ليه قيمة. */
const CODE_NAMES = [
  'sku', 'gtin', 'gtin barcode', 'barcode', 'ean', 'upc', 'product code',
  'الباركود', 'كود المنتج', 'رمز المنتج', 'الموديل', 'موديل المنتج', 'رقم الموديل',
  'نوع المتجر', 'store type', 'نوع البائع', 'seller type',
  "what's in the box", 'whats in the box', 'package contents', 'box contents', 'محتويات العبوه', 'محتويات العبوة'
].map(normalizeName);

/* كلام مش مواصفة: كلمة تقييم عامة من غير رقم ولا وحدة */
const VAGUE_VALUES = new Set([
  'ممتاز', 'ممتازه', 'ممتازة', 'جيد', 'جيده', 'جيدة', 'جيد جدا', 'جيده جدا', 'عالي', 'عاليه', 'عالية',
  'عالي الجوده', 'جوده عاليه', 'رائع', 'رائعه', 'مميز', 'مميزه', 'جميل', 'جميله', 'جميل جدا', 'حلو', 'احترافي',
  'excellent', 'good', 'very good', 'high quality', 'premium', 'best', 'great', 'nice', 'perfect', 'standard', 'normal'
]);

function rejectReason(name, value) {
  const n = normalizeName(name);
  const v = normalizeValue(value);
  if (!n || !v) return 'empty';
  if (CODE_NAMES.indexOf(n) >= 0) return 'not-a-spec';
  const vk = v.replace(/[-_.]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (EMPTY_VALUES.has(v) || EMPTY_VALUES.has(vk)) return 'empty';
  if (VAGUE_VALUES.has(v) || VAGUE_VALUES.has(vk)) return 'vague';
  /* كود: حروف كابيتال وأرقام من غير مسافات، زي BR903EA33G7B3NAFAMZ. الفحص على القيمة الأصلية
     لأن normalizeValue بتحوّل الحروف لصغيرة. */
  const raw = String(value == null ? '' : value).trim();
  if (raw.length >= 6 && !/\s/.test(raw) && /^[A-Za-z0-9._\/-]+$/.test(raw) && /[0-9]/.test(raw) && /[A-Za-z]/.test(raw) && raw === raw.toUpperCase()) return 'code';
  /* قاعدة الطول اتشالت بقرار المستخدم ٧ ديسمبر ١٢:٤٨ ص: القيمة الطويلة بتتقبل كمواصفة عادية */
  return null;
}

export function countSpecs(rows, type) {
  const seen = new Set();
  const matched = [];
  const rejected = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row) continue;
    const name = cleanText(row.name);
    const value = cleanText(row.value);
    if (!name || !value) continue;
    /* القاعدة: أي صف قيمته محددة بيتحسب، من غير شرط إن اسمه في القاموس.
       القاموس بقى لتصنيف نوع المنتج بس. */
    const why = rejectReason(name, value);
    if (why) { rejected.push({ name: name, value: value, why: why }); continue; }
    const specDef = findSpecDef(name, type);
    const key = normalizeName(specDef ? specDef.name : name);
    if (seen.has(key)) { rejected.push({ name: name, value: value, why: 'duplicate' }); continue; }
    seen.add(key);
    matched.push({ name: specDef ? specDef.name : name, value: value });
  }
  return { count: matched.length, matched: matched, rejected: rejected };
}

/* ---------- قراءة البيانات المنظمة (JSON-LD) ---------- */

export function extractJsonLd(html) {
  const out = [];
  const source = String(html || '');
  const re = /<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(source))) {
    const body = m[1].trim();
    if (!body) continue;
    try { out.push(JSON.parse(body)); continue; } catch (e) { /* بعض الصفحات بتحط أكتر من كائن في نفس البلوك */ }
    try { out.push(JSON.parse(body.replace(/,\s*([}\]])/g, '$1'))); } catch (e) { /* تجاهل البلوك غير الصالح */ }
  }
  return out;
}

function walkNodes(node, visit, depth) {
  if (!node || depth > 8) return;
  if (Array.isArray(node)) { for (const item of node) walkNodes(item, visit, depth + 1); return; }
  if (typeof node !== 'object') return;
  visit(node);
  if (node['@graph']) walkNodes(node['@graph'], visit, depth + 1);
  if (node.itemListElement) walkNodes(node.itemListElement, visit, depth + 1);
  if (node.item) walkNodes(node.item, visit, depth + 1);
}

function typeHas(node, name) {
  const t = node && node['@type'];
  if (!t) return false;
  const list = Array.isArray(t) ? t : [t];
  return list.some(function (x) { return String(x).toLowerCase() === name; });
}

function firstOfferNode(offers) {
  if (!offers) return null;
  const list = Array.isArray(offers) ? offers : [offers];
  let best = null;
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    let price = null;
    if (raw.price != null) price = parseNumber(raw.price);
    else if (raw.lowPrice != null) price = parseNumber(raw.lowPrice);
    else if (raw.priceSpecification && raw.priceSpecification.price != null) price = parseNumber(raw.priceSpecification.price);
    if (price == null) continue;
    if (!best || price < best.price) best = { price: price, currency: raw.priceCurrency || null, availability: raw.availability || null };
  }
  return best;
}

export function fromJsonLd(blocks) {
  const result = { title: null, price: null, currency: null, rating: null, reviews: null, specs: [] };
  for (const block of Array.isArray(blocks) ? blocks : []) {
    walkNodes(block, function (node) {
      if (!typeHas(node, 'product')) return;
      if (!result.title && node.name) result.title = cleanText(node.name);
      const offer = firstOfferNode(node.offers);
      if (offer && result.price == null) { result.price = offer.price; result.currency = offer.currency; }
      const ar = node.aggregateRating;
      if (ar && typeof ar === 'object') {
        if (result.rating == null && ar.ratingValue != null) result.rating = parseNumber(ar.ratingValue);
        if (result.reviews == null) {
          const rv = ar.reviewCount != null ? ar.reviewCount : ar.ratingCount;
          if (rv != null) result.reviews = parseNumber(rv);
        }
      }
      const props = node.additionalProperty;
      if (Array.isArray(props)) {
        for (const p of props) {
          if (!p || typeof p !== 'object') continue;
          const name = p.name || (p.propertyID ? String(p.propertyID) : '');
          const value = p.value != null ? String(p.value) : (p.unitText ? String(p.unitText) : '');
          if (name && value) result.specs.push({ name: name, value: value });
        }
      }
    }, 0);
    if (result.price != null && result.title) break;
  }
  return result;
}

/* ---------- قواعد المتاجر ---------- */

function matchFirst(source, patterns) {
  for (const re of patterns) {
    const m = source.match(re);
    if (m) {
      const value = cleanText(m[1] != null ? m[1] : m[0]);
      if (value) return value;
    }
  }
  return null;
}

function rowsFromPairs(pairs) {
  const rows = [];
  for (const pair of pairs) {
    const name = cleanText(pair[0]);
    const value = cleanText(pair[1]);
    if (name && value) rows.push({ name: name, value: value });
  }
  return rows;
}

function tableRows(source, thClass, tdClass) {
  const rows = [];
  const re = new RegExp('<th[^>]*class="[^"]*' + thClass + '[^"]*"[^>]*>([\\s\\S]*?)<\\/th>\\s*<td[^>]*class="[^"]*' + tdClass + '[^"]*"[^>]*>([\\s\\S]*?)<\\/td>', 'gi');
  let m;
  while ((m = re.exec(source))) rows.push([m[1], m[2]]);
  return rows;
}

function bulletRows(source) {
  const rows = [];
  const re = /<span class="a-text-bold"[^>]*>([\s\S]*?)<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>/gi;
  let m;
  while ((m = re.exec(source))) rows.push([String(m[1]).replace(/[:\u200e\u200f]\s*$/, ''), m[2]]);
  return rows;
}

/* أمازون: الصفحة المحظورة (كابتشا/تحقق) حالة مستقلة. علاماتها معروفة، ومفيش فيها أي علامة منتج.
   الرد المحظور اللي اتقاس ٤٤١١ بايت ومفيهوش productTitle ولا bylineInfo. */
function amazonPageBlocked(html) {
  if (/validateCaptcha|Enter the characters you see|api-services-support@amazon|أدخل الأحرف التي تراها/i.test(html)) return true;
  return !/id="productTitle"|id="bylineInfo"|id="acrCustomerReviewText"|id="dp"|class="a-offscreen"/i.test(html);
}
function amazonBylineText(html) {
  const m = html.match(/id="bylineInfo"[^>]*>([\s\S]{0,400}?)<\/a>/i)
    || html.match(/id="bylineInfo"[^>]*>([\s\S]{0,400}?)<\/(?:span|div|h1|p)>/i)
    || html.match(/id="bylineInfo"[^>]*>([^<]{2,120})</i);
  if (!m) return '';
  return cleanText(String(m[1])).replace(/[\u200e\u200f\u061c]/g, '').trim();
}
function amazonSellerText(html) {
  const zone = html.match(/id="merchant-info"[\s\S]{0,600}?<\/div>/i);
  const scopes = zone ? [zone[0], html] : [html];
  for (const scope of scopes) {
    const m = scope.match(/(?:Sold by|يُباع بواسطة|يباع من|يُباع من)\s*(?:<[^>]*>\s*)*([^<>]{2,80})/i);
    if (m) {
      const value = cleanText(m[1]).replace(/[\u200e\u200f\u061c]/g, '').trim();
      if (value) return value;
    }
  }
  return null;
}

/* ---------- عدد التقييمات على أمازون (قرار المستخدم ١٦ ديسمبر ٢٠٢٦) ----------
   المصدر: #acrCustomerReviewText أو [data-hook="total-review-count"]، وكلاهما جوه #dp-container
   أو #centerCol حصراً. #sp_detail (منتجات مماثلة) و#similarities_feature_div (مقارنات) بيتشالوا
   من المنطقة قبل البحث، لأن أعدادهم بتخص منتجات تانية. والاحتياطي النصي: رقم بين قوسين بعد
   «من 5 نجوم» أو «out of 5 stars». */
function amazonReviewZone(html) {
  const source = String(html || '');
  let start = -1;
  ['id="dp-container"', 'id="centerCol"'].forEach(function (marker) {
    const i = source.search(new RegExp(marker, 'i'));
    if (i >= 0 && (start < 0 || i < start)) start = i;
  });
  /* صفحة كاملة: المنطقة بتبدأ من #dp-container أو #centerCol. صفحة مش كاملة (مفيش أي منهم):
     بنقرا من الصفحة كلها زي الأول، وبرضه بنستبعد بلوكات المنتجات التانية. */
  let zone = start >= 0 ? source.slice(start) : source;
  const cut = /id="sp_detail"|id="similarities_feature_div"/i.exec(zone);
  if (cut) zone = zone.slice(0, cut.index);
  return zone;
}
function reviewDigits(raw) {
  if (raw == null) return null;
  const digits = toLatinDigits(String(raw)).replace(/[^0-9]/g, '');
  return digits ? Number(digits) : null;
}
export function amazonReviewsCount(html) {
  const zone = amazonReviewZone(html);
  if (!zone) return null;
  const pick = function (re) {
    const m = re.exec(zone);
    return m ? reviewDigits(m[1]) : null;
  };
  const direct = pick(/id="acrCustomerReviewText"[^>]*>([\s\S]{0,60}?)</i)
    || pick(/data-hook="total-review-count"[^>]*>([\s\S]{0,60}?)</i);
  if (direct != null) return direct;
  const arabic = pick(/من\s*5\s*نجوم\s*\(?\s*([\d,\u066c\u060c]+)/i);
  if (arabic != null) return arabic;
  return pick(/out of 5 stars\s*\(?\s*([\d,]+)/i);
}

const AMAZON = {
  title: [/<span[^>]+id="title"[^>]*>([\s\S]*?)<\/span>/i, /<title[^>]*>([\s\S]*?)<\/title>/i],
  price: [/class="a-offscreen">\s*([^<]*?[0-9][^<]*?)</i],
  rating: [/([0-9]+(?:[.,][0-9]+)?)\s*من\s*5\s*نجوم/i, /([0-9]+(?:[.,][0-9]+)?)\s*out of 5 stars/i],
  /* عدد التقييمات: من مكانه المضمون جوه صفحة المنتج بس (قرار المستخدم ١٦ ديسمبر ٢٠٢٦) */
  reviews: function (source) { return amazonReviewsCount(source); },
  specRows: function (source) {
    return rowsFromPairs(tableRows(source, 'prodDetSectionEntry', 'prodDetAttrValue').concat(bulletRows(source)));
  },
  shipping: function () {
    /* شارة الشحن على أمازون مش مؤكدة، فمفيش تخمين: غير مقروء */
    return { state: 'unread' };
  },
  /* حالة المتجر على أمازون: من #bylineInfo ومن البائع. الحدود دي مبنية على اختبار حقيقي على Amazon.eg (٨ ديسمبر):
     - «Visit the <X> Store» = فيه متجر ماركة، واسمه X. «Brand: <X>» = مفيش متجر ماركة.
     - البائع من «Sold by» أو «يُباع بواسطة» أو «يباع من»، وجوه merchant-info الأول.
     - رسمي بس لو فيه متجر ماركة والبائع أمازون نفسه أو متجر الماركة. غير كده سوق مفتوح.
     - الصفحة المحظورة (كابتشا/تحقق) ليها حالة مستقلة «blocked»، مش «غير معروف». */
  storeInfo: function (source) {
    const html = String(source || '');
    if (amazonPageBlocked(html)) {
      return { storeType: null, official: 'blocked', seller: null, officialBy: null, brandStore: null, brand: null };
    }
    const info = { storeType: null, official: 'unknown', seller: amazonSellerText(html), officialBy: null, brandStore: null, brand: null };
    const by = amazonBylineText(html);
    const visit = by.match(/^(?:visit the\s+(.+?)\s+store|قم بزيارة متجر\s+(.+))$/i);
    const brand = by.match(/^(?:brand\s*:\s*(.+)|العلامة التجارية\s*:?\s*(.+))$/i);
    if (visit) info.brandStore = cleanText(visit[1] || visit[2] || '') || null;
    else if (brand) info.brand = cleanText(brand[1] || brand[2] || '') || null;
    const sellerIsAmazon = !!info.seller && /amazon|أمازون/i.test(info.seller);
    const flat = function (x) { return String(x || '').toLowerCase().replace(/\s+/g, ''); };
    const sellerIsBrandStore = !!(info.brandStore && info.seller && flat(info.seller) === flat(info.brandStore));
    if (info.brandStore && (sellerIsAmazon || sellerIsBrandStore)) {
      info.official = 'official';
      info.officialBy = sellerIsAmazon ? 'seller-amazon' : 'brand-store';
    } else if (info.brandStore || info.brand || info.seller) {
      info.official = 'marketplace';
      info.officialBy = info.brandStore ? 'brand-store' : (info.brand ? 'brand-line' : 'seller');
    }
    return info;
  },
  /* ماركب بادج الإرجاع على أمازون مش متحقق منه، ومفيش مطابقة نص في الصفحة كلها، فمفيش تخمين: مش متوسّم */
  returnBadge: function () { return false; },
  seller: null
};

/* البادج لازم يكون بره article.prd: كروت «منتجات ذات صلة» و«مزيد من المنتجات من نفس البائع»
   بتحت article.prd، وبادجاتها بادجات خصم مش بادجات إرجاع. */
function insideArticle(source, pos) {
  const open = source.lastIndexOf('<article', pos);
  if (open < 0) return false;
  const close = source.lastIndexOf('</article>', pos);
  return open > close;
}

const JUMIA = {
  title: [/<h1[^>]*class="[^"]*-name[^"]*"[^>]*>([\s\S]*?)<\/h1>/i, /<h1[^>]*>([\s\S]*?)<\/h1>/i, /<title[^>]*>([\s\S]*?)<\/title>/i],
  price: [/class="[^"]*-price[^"]*"[^>]*>([\s\S]{0,120}?)<\/(?:span|div)>/i, /"price"\s*:\s*"?([0-9][0-9.,]*)"?/i],
  rating: [/"ratingValue"\s*:\s*"?([0-9][0-9.,]*)"?/i, /class="[^"]*-stars[^"]*"[^>]*title="([0-9.,]+)"/i],
  reviews: [/"reviewCount"\s*:\s*"?([0-9][0-9.,]*)"?/i, /"ratingCount"\s*:\s*"?([0-9][0-9.,]*)"?/i],
  specRows: function (source) {
    const rows = [];
    /* الماركب الحقيقي في جوميا (اتأكدنا منه على صفحة منتج حقيقية):
       <ul><li><span class="-b">الخامه الرئيسية</span>: Plastic</li></ul>
       يعني الاسم في span والقيمة نص عادي بعد النقطتين، مش span تاني. */
    const li = /<li[^>]*>\s*<span[^>]*class="[^"]*-b[^"]*"[^>]*>([\s\S]*?)<\/span>\s*:?\s*([\s\S]*?)<\/li>/gi;
    let m;
    while ((m = li.exec(source))) {
      const name = cleanText(m[1]);
      const value = cleanText(m[2]);
      if (name && value && !/[<>]/.test(value)) rows.push([name, value]);
    }
    const re = /<li[^>]*class="[^"]*-attr[^"]*"[^>]*>([\s\S]*?)<\/li>/gi;
    while ((m = re.exec(source))) {
      const cell = m[1];
      const kv = cell.match(/<span[^>]*>([\s\S]*?)<\/span>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i);
      if (kv) rows.push([kv[1], kv[2]]);
    }
    /* tableRows بترجع أزواج [اسم، قيمة] أصلاً، فrowsFromPairs تاني كانت بتلفّ الزوج جوه زوج
       وترجع [] — يعني صفوف th/td.-markup كانت بتضيع بصمت. الزوجين بيتجمعوا وبعدين يتحوّلوا مرة واحدة. */
    const table = tableRows(source, '-markup', '-markup');
    return rowsFromPairs(rows.concat(table));
  },
  shipping: function (source) {
    /* isShopExpress جوه بيانات الصفحة، والغياب معناه «لأ» */
    const m = source.match(/"isShopExpress"\s*:\s*(true|false)/i);
    if (m) return { state: String(m[1]).toLowerCase() === 'true' ? 'store' : 'external' };
    return { state: 'external' };
  },
  /* حالة المتجر على جوميا: الحكم من بائع الصفحة نفسها، مش من اسم المنتج ولا من تخمين.
     ١) بائع «جوميا» نفسه (كارت section.card اللي فيه h2 «بيانات البائع»، والاسم في p.-m.-pbm)
        = متجر رسمي. الهيدر بتاع بائع تالت لينك /ar/<store-slug>/، والهيدر بتاع جوميا div.
     ٢) صف «نوع المتجر = Jumia Mall» دليل إضافي للرسمي، وغيابه مش معناه إنه مش رسمي.
     كلمة «Marketplace» بعد اسم المتجر جزء من الاسم، مش بادج. */
  storeInfo: function (source, rows) {
    const info = { storeType: null, official: 'unknown', seller: null, officialBy: null };
    for (const row of (Array.isArray(rows) ? rows : [])) {
      if (row && /نوع\s+المتجر|store\s*type/i.test(String(row.name || ''))) info.storeType = cleanText(row.value);
    }
    let cardName = null;
    let cardHeaderIsStoreLink = false;
    const at = source.search(/بيانات\s+البائع/);
    if (at >= 0) {
      const block = source.slice(at, at + 4000);
      const nameM = block.match(/<p[^>]*class="[^"]*-pbm[^"]*"[^>]*>([\s\S]{2,120}?)<\/p>/i);
      cardName = nameM ? cleanText(nameM[1].replace(/<[^>]*>/g, ' ')) : null;
      const before = source.slice(Math.max(0, at - 400), at);
      cardHeaderIsStoreLink = /<a[^>]+href="[^"]*\/ar\/[^"\/]+\/?"[^>]*>[\s\S]{0,200}$/i.test(before);
    }
    const named = source.match(/-store-\d+\/"[\s\S]{0,200}?<span[^>]*>([^<]{2,60})<\/span>/i);
    info.seller = cardName || cleanText((named && named[1]) || '') || null;

    const sellerIsStore = !!(info.seller && /^(جوميا|jumia)$/i.test(info.seller));
    const mallRow = !!(info.storeType && /mall|مول/i.test(info.storeType));
    if (sellerIsStore) { info.official = 'official'; info.officialBy = 'seller'; }
    else if (mallRow) { info.official = 'official'; info.officialBy = 'storeType'; }
    else if (info.seller || cardHeaderIsStoreLink) { info.official = 'marketplace'; info.officialBy = info.seller ? 'seller' : 'header-link'; }
    return info;
  },
  /* البادج على جوميا: <a class="bdg _sm" href="/ar/all-products/?tag=NORET">غير قابل للاسترجاع</a>
     جوه عمود معلومات المنتج (div.col10 ← div.-df.-j-bet ← div.-plm.-prxxl) وبعده h1 مباشرة.
     ممنوع مطابقة NORET في الـHTML كله: الكلمة موجودة في data-ga4-tags وdata-gtm على كروت منتجات تانية،
     وكروت «منتجات ذات صلة» فيها span.bdg.camp._xxs بالنص ده جوه article.prd، وبادج الخصم div.bdg._dsct.
     وكمان بوكس «سياسة الإرجاع» فيه نص عام عن الإرجاع خلال 14 يوم — مش بادج. */
  returnBadge: function (source) {
    const h1 = source.search(/<h1[^>]*>/i);
    if (h1 < 0) return false;
    let start = Math.max(0, h1 - 3000);
    const colRe = /<div[^>]*class="[^"]*\bcol10\b[^"]*"/gi;
    let m, colStart = -1;
    while ((m = colRe.exec(source)) && m.index < h1) {
      if (m.index >= h1 - 6000) colStart = m.index;
    }
    if (colStart >= 0) start = colStart;
    /* البادج في نفس عمود العنوان: قبل h1 أو بعده بشوية، وبحد أقصى ١٥٠٠ حرف بعده */
    const zone = source.slice(start, Math.min(source.length, h1 + 1500));
    const anchor = /<a\b[^>]*>/gi;
    let a;
    while ((a = anchor.exec(zone))) {
      const tag = a[0];
      if (!/\bbdg\b/i.test(tag)) continue;
      if (/_dsct|camp/i.test(tag)) continue;
      if (!/tag=NORET/i.test(tag)) continue;
      if (insideArticle(source, start + a.index)) continue;
      return true;
    }
    return false;
  },
  seller: function (source) {
    const quality = parseNumber((source.match(/"sellerQuality"\s*:\s*"?([0-9]{1,3})/i) || [])[1]);
    const delivery = parseNumber((source.match(/"sellerDelivery"\s*:\s*"?([0-9]{1,3})/i) || [])[1]);
    if (quality == null && delivery == null) return null;
    return { quality: quality, delivery: delivery };
  }
};

const NOON = {
  title: [/<h1[^>]*>([\s\S]*?)<\/h1>/i, /<title[^>]*>([\s\S]*?)<\/title>/i],
  price: [/"price"\s*:\s*"?([0-9][0-9.,]*)"?/i, /class="[^"]*priceNow[^"]*"[^>]*>([\s\S]{0,80}?)</i],
  rating: [/"ratingValue"\s*:\s*"?([0-9][0-9.,]*)"?/i, /([0-9]+(?:[.,][0-9]+)?)\s*من\s*5/i],
  reviews: [/"reviewCount"\s*:\s*"?([0-9][0-9.,]*)"?/i, /"ratingCount"\s*:\s*"?([0-9][0-9.,]*)"?/i],
  specRows: function (source) {
    const rows = [];
    const re = /<div[^>]*class="[^"]*(?:specs|specification)[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi;
    let m;
    while ((m = re.exec(source))) {
      const kv = m[1].match(/<span[^>]*>([\s\S]*?)<\/span>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i);
      if (kv) rows.push([kv[1], kv[2]]);
    }
    return rows;
  },
  shipping: function (source) {
    /* صورة alt = noon-express أو noon-marketplace، وتتقرا من بلوك «تفاصيل التوصيل» بس،
       لأن نفس الصورة بتظهر في الإعلانات والمنتجات المقترحة. */
    /* العنوان على الصفحة الحقيقية إنجليزي: <h3>Delivery Information</h3>، وبعده صورة alt="noon-express".
       الكلمة نفسها متكررة مئات المرات في سكربتات الصفحة، فالنافذة حوالين العنوان هي اللي بتحدد. */
    const m = source.match(/Delivery\s+Information|تفاصيل\s+التوصيل|معلومات\s+التوصيل/i);
    if (!m) return { state: 'unread' };
    const idx = m.index;
    const block = source.slice(idx, idx + 4000);
    const ex = block.search(/alt="noon-express"/i);
    const mk = block.search(/alt="noon-marketplace"/i);
    if (ex >= 0 && (mk < 0 || ex < mk)) return { state: 'store' };
    if (mk >= 0) return { state: 'external' };
    return { state: 'unread' };
  },
  /* حالة المتجر على نون: شارة «الستور الرسمي» = لينك /<market>/<brand>-store/،
     والبائع من «يتم البيع عبر …» / Sold by. الشارة مش على كل منتج، والبائع التالت مفيهوش غير اسمه. */
  storeInfo: function (source) {
    const info = { storeType: null, official: 'unknown', seller: null, officialBy: null };
    const sold = source.match(/Sold\s+by[\s\S]{0,200}?class="_name_[^"]*"[^>]*>([^<]{2,60})</i)
      || source.match(/_soldBy_[^>]*>[\s\S]{0,200}?class="_name_[^"]*"[^>]*>([^<]{2,60})</i)
      || source.match(/يتم\s+البيع\s+عبر\s*([^<]{2,40})</i);
    info.seller = cleanText((sold && sold[1]) || '') || null;
    /* الشارة بتخص المنتج نفسه: بتتقرا من هيدر المنتج بس (من h1 لحد بلوك البائع)،
       لأن لينكات -store/ بتظهر في القوايم والاقتراحات لكل حاجة، والاعتماد عليها لوحدها
       بيعتبر منتجات السوق المفتوح رسمية. */
    const h1 = source.search(/<h1[^>]*>/i);
    const soldAt = source.search(/Sold\s+by|يتم\s+البيع\s+عبر|_soldBy_/i);
    let header = '';
    if (h1 >= 0) header = source.slice(h1, soldAt > h1 ? soldAt : h1 + 6000);
    const badge = header.match(/href="[^"]*-store\/?"[^>]*>[^<]{0,60}(?:الستور\s+الرسمي|official\s+store)/i)
      || header.match(/(?:الستور\s+الرسمي|official\s+store)[\s\S]{0,200}?href="[^"]*-store\/?"/i)
      || (header.match(/_catalogTagLink_[^"]*"[^>]*href="[^"]*-store\/?"/i) || null);
    if (badge) { info.official = 'official'; info.officialBy = 'badge'; }
    else if (info.seller && /^(نون|noon)$/i.test(info.seller)) { info.official = 'official'; info.officialBy = 'seller'; }
    else if (info.seller) { info.official = 'marketplace'; info.officialBy = 'seller'; }
    return info;
  },
  /* البادج على نون: data-qa="buying_info_returns" موجود في كارت «اعرف قبل ما تشتري» في الحالتين،
     فوجوده لوحده مش دليل. القرار من النص أو الأيقونة جوه العنصر ده بس:
     غير قابل = «لا يمكن استبدال أو إرجاع هذا المنتج» أو non_returnable_compact_f.png
     قابل = «إرجاع سهل خلال 14 يومًا» أو always_returnable_compact_f.png ← ده مش «غير قابل»، فالحالة «مش متوسّم».
     وأي نص سياسة إرجاع بره العنصر ده مش بادج. */
  returnBadge: function (source) {
    const m = source.match(/<[a-z][^>]*data-qa="buying_info_returns"[^>]*>/i);
    if (!m) return false;
    const after = source.slice(m.index + m[0].length, m.index + m[0].length + 2000);
    const end = after.search(/<\/button>/i);
    const inner = end >= 0 ? after.slice(0, end) : after.slice(0, 800);
    return /non_returnable_compact_f\.png|لا\s+يمكن\s+استبدال\s+أو\s+إرجاع/i.test(inner);
  },
  seller: function (source) {
    const positive = parseNumber((source.match(/([0-9]{1,3})\s*%\s*(?:إيجابي|ايجابي|positive)/i) || [])[1]);
    if (positive == null) return null;
    return { positive: positive };
  }
};

export const STORE_RULES = { amazon: AMAZON, jumia: JUMIA, noon: NOON };

/* ---------- كشف نوع المنتج من الصفحة ---------- */

/* إشارات النوع. المصدر: نص التصنيف في JSON-LD، والـbreadcrumb، واسم المنتج، وأسماء المواصفات.
   لو الإشارات ضعيفة أو متضاربة بيرجع للنوع العام. مفيش تخمين. */
const FURNITURE_SIGNALS = [
  'مفروشات', 'اثاث', 'أثاث', 'مرتبه', 'مرتبة', 'سرير', 'سجاده', 'سجادة', 'كنبه', 'كنبة',
  'دولاب', 'كرسي', 'وساده', 'وسادة', 'لحاف', 'بطانيه', 'بطانية', 'ملايه', 'ملاءة', 'ستاره', 'ستارة',
  'مطبخ', 'طاوله', 'طاولة', 'furniture', 'mattress', 'sofa', 'bed', 'carpet', 'wardrobe', 'chair'
].map(normalizeValue);
const SERVICE_SIGNALS = [
  'خدمه', 'خدمة', 'تركيب', 'صيانه', 'صيانة', 'تنظيف', 'نقل عفش', 'فك وتركيب', 'استشاره', 'استشارة',
  'service', 'installation', 'maintenance', 'cleaning'
].map(normalizeValue);

function collectCategory(node, out, depth) {
  if (!node || depth > 6) return;
  if (Array.isArray(node)) { for (const item of node) collectCategory(item, out, depth + 1); return; }
  if (typeof node !== 'object') return;
  for (const key of Object.keys(node)) {
    const value = node[key];
    if (key === 'category' || key === '@type') {
      if (typeof value === 'string') out.push(value);
      else if (Array.isArray(value)) for (const item of value) if (typeof item === 'string') out.push(item);
    } else if (value && typeof value === 'object') {
      collectCategory(value, out, depth + 1);
    }
  }
}

function countSignals(hay, list) {
  const hits = [];
  for (const word of list) {
    if (!word) continue;
    if (new RegExp('(^|[^\\u0600-\\u06ffa-z])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\u0600-\\u06ffa-z])').test(hay)) hits.push(word);
  }
  return hits;
}

export function detectType(html, url, rows) {
  const source = String(html || '');
  const cats = [];
  for (const block of extractJsonLd(source)) collectCategory(block, cats, 0);
  const breadcrumb = cleanText(((source.match(/<[^>]*breadcrumb[^>]*>([\s\S]{0,600}?)<\/[^>]+>/i) || [])[1] || '').replace(/<[^>]+>/g, ' '));
  const titleTag = cleanText(((source.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ''));
  const specNames = normalizeValue((Array.isArray(rows) ? rows : []).map(function (r) { return r && r.name; }).filter(Boolean).join(' '));
  const hay = normalizeValue([cleanText(cats.join(' ')), breadcrumb, titleTag, specNames, String(url || '')].join(' '));

  const furniture = countSignals(hay, FURNITURE_SIGNALS);
  const service = countSignals(hay, SERVICE_SIGNALS);
  /* المواصفات المميزة للمفروشات بتزوّد الثقة: الكثافة/الغسيل/البطانة/المقاس مش بتظهر في الإلكترونيات */
  const furnitureSpecs = countSignals(specNames, ['الكثافه', 'الغسيل', 'البطانه', 'المقاس', 'التركيب'].map(normalizeValue));

  let type = 'affiliate';
  if (furnitureSpecs.length >= 2) type = 'furniture';
  else if (furniture.length >= 2 && furniture.length > service.length) type = 'furniture';
  else if (service.length >= 2 && service.length > furniture.length) type = 'service';

  return {
    type: type,
    furnitureHits: furniture,
    serviceHits: service,
    furnitureSpecHits: furnitureSpecs,
    reason: type === 'affiliate' ? 'إشارات ضعيفة أو متضاربة، فالنوع العام' : 'إشارات الصفحة'
  };
}

/* ---------- روابط أمازون: المختصرة وكود ASIN (قرار المستخدم ١٦ ديسمبر ٢٠٢٦) ----------
   amzn.to / eg.amzn.to / a.co بيرجّعوا تحويلات لحد صفحة المنتج. بنتبّع التحويلات (لحد ١٠ خطوات في
   wolf-compare.js)، ونستخرج ASIN من /dp/ أو /gp/product/ أو ?asin=، ونبني منه رابط قراءة نظيف
   لسحب البيانات بس. الرابط اللي المستخدم أدخله بيفضل زي ما هو للنشر في الرد. */
const ASIN_PATTERNS = [
  /\/dp\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/gp\/product\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /\/ASIN\/([A-Z0-9]{10})(?:[/?#]|$)/i,
  /[?&](?:asin|ASIN)=([A-Z0-9]{10})(?:[&#]|$)/,
];
export function amazonAsin(url) {
  const text = String(url || '');
  for (const re of ASIN_PATTERNS) {
    const m = re.exec(text);
    if (m) return m[1].toUpperCase();
  }
  return null;
}
/* هوستات التحويل/الاختصار: amzn.to و eg.amzn.to و amzn.eu و a.co و link.amazon.* (روابط لوحة
   الأفلييت) وأي amzn.* وسيط. دومين المتجر العادي (amazon.eg/dp/...) مش رابط مختصر. */
const SHORT_HOST_RE = /(^|\.)(amzn\.(to|eu|com|com\.br|amazon)|a\.co|link\.amazon\.[a-z.]+|amzn\.[a-z.]+)$/;
export function isAmazonShortUrl(url) {
  try {
    const host = new URL(String(url || '')).hostname.toLowerCase().replace(/^www\./, '');
    if (/(^|\.)amazon\.[a-z.]+$/.test(host) && !/(^|\.)link\.amazon\./.test(host)) return false;
    return SHORT_HOST_RE.test(host);
  } catch (e) {
    return false;
  }
}
/* رابط القراءة النظيف: نفس الدومين اللي التحويل انتهى عليه، و/dp/ASIN بس */
export function amazonReadUrl(url, asin) {
  const code = asin || amazonAsin(url);
  if (!code) return null;
  let host = 'www.amazon.eg';
  try {
    const h = new URL(String(url || '')).hostname.toLowerCase();
    if (/^([a-z0-9-]+\.)*amazon\.[a-z.]{2,}$/.test(h)) host = h;
  } catch (e) { /* الدومين الافتراضي */ }
  return 'https://' + host + '/dp/' + code;
}
/* ASIN من الصفحة نفسها: canonical الأول، وبعده data-asin بتاع صفحة المنتج.
   مفيش بحث حر عن /dp/ في الصفحة كلها، عشان ما نلقطش منتجاً من «منتجات مشابهة». */
export function amazonAsinFromHtml(html) {
  const source = String(html || '');
  const canonical = /<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i.exec(source)
    || /<link[^>]+href=["']([^"']+)["'][^>]*rel=["']canonical["']/i.exec(source);
  if (canonical) {
    const code = amazonAsin(canonical[1]);
    if (code) return code;
  }
  /* og:url بيحمل رابط المنتج النهائي على صفحات كتير (قرار المستخدم ٢٠ ديسمبر ٢٠٢٦) */
  const og = /<meta[^>]+property=["']og:url["'][^>]*content=["']([^"']+)["']/i.exec(source);
  if (og) {
    const code = amazonAsin(og[1]);
    if (code) return code;
  }
  /* صفحات وسيطة بتحوّل بـmeta refresh أو JS: الـASIN جوه وجهة التحويل نفسها */
  const soft = redirectTargetFromHtml(source, 'https://www.amazon.eg/');
  if (soft) {
    const code = amazonAsin(soft);
    if (code) return code;
  }
  const dp = /id="dp"[^>]*data-asin=["']([A-Z0-9]{10})["']/i.exec(source)
    || /data-asin=["']([A-Z0-9]{10})["']/i.exec(source);
  return dp ? dp[1].toUpperCase() : null;
}

/* كيانات HTML اللي بتظهر في الروابط جوه الصفحة (&amp; أشهرها) */
export function decodeAmp(value) {
  return String(value == null ? '' : value)
    .replace(/&amp;/gi, '&')
    .replace(/&#0*38;/g, '&')
    .replace(/&quot;/gi, '"');
}

/* وجهة تحويل «ناعم» من داخل الصفحة: meta refresh أو window.location/replace.
   صفحات الأفلييت الوسيطة بترد 200 وفيها تحويل JS بدل 302، فالتتبّع بالهيدرز بس مابيشوفهاش. */
export function redirectTargetFromHtml(html, base) {
  const s = String(html || '');
  if (!s) return '';
  const meta = /<meta[^>]+http-equiv=["']?refresh["']?[^>]*content=["'][^"']*?url\s*=\s*([^"'\s>]+)/i.exec(s)
    || /<meta[^>]+content=["'][^"']*?url\s*=\s*([^"'\s>]+)["'][^>]*http-equiv=["']?refresh["']?/i.exec(s);
  if (meta) return absoluteUrl(base, decodeAmp(meta[1]));
  const js = /(?:window\.|document\.)?location(?:\.href\s*=|\.replace\(|\.assign\()\s*["']([^"']+)["']/i.exec(s);
  if (js) return absoluteUrl(base, decodeAmp(js[1]));
  return '';
}

/* روابط الصور عالية الجودة من خصائص أمازون الفعلية (قرار المستخدم ٢٠ ديسمبر ٢٠٢٦):
   data-a-dynamic-image (JSON مفاتيحه هي الروابط) و colorImages/hiRes و landingImage/data-old-hires
   و og:image، وأخيراً صور المصغّرات بترقيتها للنسخة الكبيرة. */
export function hiResImageUrl(url) {
  return String(url == null ? '' : url).replace(/\._[A-Za-z0-9_,]+_\.(jpe?g|png|webp)$/i, '.$1');
}
/* روابط الصور النسبية (//m.media-amazon.com/...) بتتظبط لـhttps:// قبل أي حاجة */
export function normalizeImageUrl(url) {
  const raw = String(url == null ? '' : url).trim();
  if (!raw) return '';
  if (raw.indexOf('//') === 0) return 'https:' + raw;
  return raw;
}

/* رابط صورة فعلي: http(s) + امتداد صورة، أو دومين صور معروف للمتاجر التلاتة */
export function looksLikeImageUrl(url) {
  const u = String(url || '');
  if (!/^https?:\/\//i.test(u)) return false;
  if (/\.(jpe?g|png|webp|avif|gif)(\?|#|$)/i.test(u)) return true;
  return /media-amazon\.com|images-amazon\.com|ssl-images-amazon\.com|nooncdn\.com|jumia\.is/i.test(u);
}

/* قيم الصور من بلوك JSON داخل الصفحة (colorImages / imageGalleryData / altImages).
   بنقرا مفتاح واحد في كل مرة عشان لو البلوك مكسور نكمل على اللي بعده. */
export function jsonBlockImageUrls(source, marker, keys, windowSize) {
  const s = String(source || '');
  const found = [];
  const size = Math.max(200, Number(windowSize) || 40000);
  let from = 0;
  for (let guard = 0; guard < 6; guard++) {
    const at = s.indexOf(marker, from);
    if (at < 0) break;
    const block = s.slice(at, at + size);
    keys.forEach((key) => {
      const re = new RegExp('["\']' + key + '["\']\\s*:\\s*["\']([^"\']+)["\']', 'gi');
      let m;
      while ((m = re.exec(block))) found.push(m[1]);
    });
    from = at + marker.length;
  }
  return found;
}

export function imageUrlsFromHtml(html, base, max) {
  const s = String(html || '');
  const out = [];
  const seen = {};
  const push = (u, anyImage) => {
    const raw = normalizeImageUrl(decodeAmp(u));
    const abs = absoluteUrl(base, raw) || raw;
    const v = hiResImageUrl(abs);
    if (!/^https?:/i.test(v)) return;
    if (!anyImage && !looksLikeImageUrl(v)) return;
    if (seen[v]) return;
    seen[v] = 1;
    out.push(v);
  };
  const dyn = /data-a-dynamic-image=["']([^"']+)["']/gi;
  let m;
  while ((m = dyn.exec(s))) {
    try {
      const map = JSON.parse(decodeAmp(m[1]));
      if (map && typeof map === 'object') Object.keys(map).forEach((u) => push(u));
    } catch (e) { /* JSON مكسور: بنكمل على باقي المصادر */ }
  }
  /* colorImages (hiRes/large/mainUrl) وimageGalleryData (mainUrl) وaltImages — كلها JSON داخل الصفحة */
  jsonBlockImageUrls(s, 'colorImages', ['hiRes', 'large', 'mainUrl', 'thumb'], 60000).forEach((u) => push(u));
  jsonBlockImageUrls(s, 'imageGalleryData', ['mainUrl', 'large', 'hiRes', 'url'], 60000).forEach((u) => push(u));
  jsonBlockImageUrls(s, 'altImages', ['large', 'hiRes', 'mainUrl'], 40000).forEach((u) => push(u));
  const hi = /["'](?:hiRes|large|mainUrl)["']\s*:\s*["']([^"']+)["']/gi;
  while ((m = hi.exec(s))) push(m[1]);
  const landing = /<[^>]*id=["']landingImage["'][^>]*>/i.exec(s);
  if (landing) {
    const src = /\bsrc=["']([^"']+)["']/i.exec(landing[0]);
    if (src) push(src[1]);
    const old = /data-old-hires=["']([^"']+)["']/i.exec(landing[0]);
    if (old) push(old[1]);
  }
  const og = /<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)["']/i.exec(s);
  if (og) push(og[1]);
  const thumbs = /<img[^>]+src=["']([^"']*\/images\/I\/[^"']+)["']/gi;
  while ((m = thumbs.exec(s))) push(m[1]);
  /* صور مؤجلة التحميل (نون/جوميا): data-src وdata-lazy-src وsrcset */
  const lazy = /<img[^>]+(?:data-src|data-lazy-src|data-original|srcset)=["']([^"']+)["']/gi;
  while ((m = lazy.exec(s))) {
    const first = String(m[1] || '').split(/[\s,]+/).filter(Boolean)[0] || '';
    if (first) push(first, true);
  }
  /* روابط CDN مباشرة في الصفحة (نون وجوميا) */
  const cdn = /(https?:)?\/\/(?:f\.nooncdn\.com|[a-z0-9-]+\.jumia\.is|eg\.jumia\.is)\/[^"'\s\\]+/gi;
  while ((m = cdn.exec(s))) push(m[0], true);
  const cap = Math.max(1, Math.min(24, Number(max == null ? 12 : max) || 12));
  return out.slice(0, cap);
}

/* ريفرر المتجر لطلب الصور: أصل صفحة المنتج نفسه من غير www (مثال أمازون مصر: https://amazon.eg).
   بعض شبكات صور المتاجر بترفض الطلب من غير ريفرر المتجر (قرار المستخدم ٢١ ديسمبر ٢٠٢٦). */
export function storeReferer(url) {
  try {
    const u = new URL(String(url || ''));
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.protocol + '//' + u.host.replace(/^www\./i, '');
  } catch (e) { return ''; }
}

/* حالات عابرة تستاهل محاولة تانية واحدة: انقطاع الشبكة (0) و429 و5xx و408 */
export const IMAGE_TRANSIENT_STATUS = [0, 408, 425, 429, 500, 502, 503, 504];
export function isTransientImageStatus(status) {
  return IMAGE_TRANSIENT_STATUS.indexOf(Number(status)) >= 0;
}

export function storeOf(url) {
  const u = String(url || '').toLowerCase();
  if (/amazon\.|amzn\./.test(u)) return 'amazon';
  if (/jumia\./.test(u)) return 'jumia';
  if (/noon\./.test(u)) return 'noon';
  return 'unknown';
}

/* ---------- قراءة عرض واحد ---------- */

function fieldState(value) {
  return value == null ? UNREAD : value;
}

export function readOffer(html, url, options) {
  const opts = options || {};
  const store = opts.store || storeOf(url);
  const rules = STORE_RULES[store] || null;
  const source = String(html || '');
  const ld = fromJsonLd(extractJsonLd(source));
  const ruleTitle = rules ? matchFirst(source, rules.title) : null;
  const rulePriceText = rules ? matchFirst(source, rules.price) : null;
  const rulePrice = rulePriceText != null ? parseNumber(rulePriceText) : null;
  const ruleRating = rules ? parseNumber(matchFirst(source, rules.rating)) : null;
  const ruleReviews = rules ? (typeof rules.reviews === 'function' ? parseNumber(rules.reviews(source)) : parseNumber(matchFirst(source, rules.reviews))) : null;
  const ruleSpecs = rules && typeof rules.specRows === 'function' ? rules.specRows(source) : [];

  const price = ld.price != null ? ld.price : rulePrice;
  const rating = ld.rating != null ? ld.rating : ruleRating;
  const reviews = ld.reviews != null ? ld.reviews : ruleReviews;
  const title = ld.title || ruleTitle || null;
  const rawSpecs = (ld.specs && ld.specs.length) ? ld.specs.concat(ruleSpecs) : ruleSpecs;

  const storeInfo = rules && typeof rules.storeInfo === 'function' ? rules.storeInfo(source, rawSpecs) : { storeType: null, official: 'unknown', seller: null };
  const shipping = rules && typeof rules.shipping === 'function' ? rules.shipping(source) : { state: 'unread' };
  /* البادج هو المصدر الوحيد لحالة الإرجاع: ظهر بادج «غير قابل للاسترجاع» يبقى غير قابل،
     وغيابه معناه إن المنتج «مش متوسّم» — مش «قابل للاسترجاع»، ومفيش تحذير ولا جملة بتقول إنه قابل للإرجاع. */
  const returnBadge = !!(rules && typeof rules.returnBadge === 'function' && rules.returnBadge(source));
  const notReturnable = returnBadge;
  const returnState = notReturnable ? 'non-returnable' : 'untagged';
  const seller = rules && typeof rules.seller === 'function' ? rules.seller(source) : null;

  const detected = detectType(source, url, rawSpecs);
  const type = opts.type || detected.type;
  const specResult = countSpecs(rawSpecs, type);

  return {
    url: url,
    store: store,
    storeName: STORE_NAMES[store] || STORE_NAMES.unknown,
    title: title,
    price: price,
    priceText: fieldState(price == null ? null : String(price)),
    currency: ld.currency || (store === 'amazon' ? 'EGP' : 'EGP'),
    rating: rating,
    ratingText: fieldState(rating == null ? null : String(rating)),
    reviews: reviews,
    reviewsText: fieldState(reviews == null ? null : String(reviews)),
    specs: specResult.matched,
    specsCount: specResult.count,
    specsRejected: specResult.rejected,
    specRows: rawSpecs,
    productType: type,
    detectedType: detected,
    shipping: shipping,
    storeInfo: storeInfo,
    notReturnable: notReturnable,
    returnBadge: returnBadge,
    returnState: returnState,
    seller: seller,
    layers: { jsonld: ld.title != null || ld.price != null || ld.rating != null, rules: rulePrice != null || ruleRating != null || ruleSpecs.length > 0 },
    unread: {
      price: price == null,
      rating: rating == null,
      reviews: reviews == null,
      /* الصفوف اللي اتقرت وكلها مرفوضة بتتعلّم «غير مقروءة» عشان الأرضية تتطبق عليها،
         بس البند بيفضل في الحساب (قرار المستخدم ٧ ديسمبر: أرضية ١٠ من ٢٥ والوزن ١٠٠). */
      specs: specResult.count === 0,
      shipping: shipping.state === 'unread'
    }
  };
}

/* ---------- الحسبة ---------- */

export const WEIGHTS = { price: 20, rating: 25, reviews: 30, specs: 25 };
/* أرضية بند المواصفات لما مفيش مواصفة مقروءة أو كل الصفوف مرفوضة (قرار المستخدم ٧ ديسمبر). */
export const SPECS_FLOOR = 10;

function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }

export function scoreOffers(offers) {
  const list = (Array.isArray(offers) ? offers : []).filter(Boolean);
  const prices = list.map(function (o) { return o.price; }).filter(function (p) { return typeof p === 'number' && p > 0; });
  const minPrice = prices.length ? Math.min.apply(null, prices) : null;
  const maxSpecs = list.reduce(function (max, o) {
    const c = Number(o.specsCount) || 0;
    return c > max ? c : max;
  }, 0);
  /* عدد التقييمات: مفيش سقف. المقياس نسبة لأعلى عدد تقييمات في المجموعة، زي المواصفات بالظبط. */
  const maxReviews = list.reduce(function (max, o) {
    const n = Number(o.reviews);
    return (isFinite(n) && n > max) ? n : max;
  }, 0);

  const rows = list.map(function (o, index) {
    const points = {};
    const available = {};
    points.price = (minPrice != null && typeof o.price === 'number' && o.price > 0) ? WEIGHTS.price * (minPrice / o.price) : null;
    available.price = points.price != null;
    points.rating = (typeof o.rating === 'number' && isFinite(o.rating)) ? WEIGHTS.rating * clamp01(o.rating / 5) : null;
    available.rating = points.rating != null;
    points.reviews = (typeof o.reviews === 'number' && isFinite(o.reviews) && o.reviews >= 0 && maxReviews > 0)
      ? WEIGHTS.reviews * clamp01(Math.log(1 + o.reviews) / Math.log(1 + maxReviews))
      : null;
    available.reviews = points.reviews != null;
    const count = Number(o.specsCount) || 0;
    /* قرار المستخدم ٧ ديسمبر (اختيار ب): المواصفات الفاضية أو اللي كل صفوفها مرفوضة
       تفضل في الحساب وتاخد أرضية ١٠ من ٢٥، والوزن يفضل ١٠٠ — مفيش شيل من المقام.
       الصفر كان بيخصم من عرض لمجرد إن صفحته مواصفاتها أكواد أو فاضية. */
    points.specs = (count > 0 && maxSpecs > 0) ? WEIGHTS.specs * (count / maxSpecs) : SPECS_FLOOR;
    available.specs = true;

    let earned = 0, weight = 0;
    for (const key of Object.keys(WEIGHTS)) {
      if (points[key] == null) continue;
      earned += points[key];
      weight += WEIGHTS[key];
    }
    return {
      index: index,
      offer: o,
      points: points,
      available: available,
      earned: earned,
      weight: weight,
      total: weight > 0 ? (100 * earned / weight) : null
    };
  });

  let winnerIndex = -1;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].total == null) continue;
    if (winnerIndex < 0) { winnerIndex = i; continue; }
    const a = rows[i], b = rows[winnerIndex];
    if (a.total > b.total + 1e-9) { winnerIndex = i; continue; }
    if (Math.abs(a.total - b.total) <= 1e-9) {
      if (a.weight > b.weight) { winnerIndex = i; continue; }
      if (a.weight === b.weight) {
        const ar = a.points.reviews || 0, br = b.points.reviews || 0;
        if (ar > br + 1e-9) { winnerIndex = i; continue; }
        if (Math.abs(ar - br) <= 1e-9) {
          const ap = (typeof a.offer.price === 'number' && a.offer.price > 0) ? a.offer.price : Infinity;
          const bp = (typeof b.offer.price === 'number' && b.offer.price > 0) ? b.offer.price : Infinity;
          if (ap < bp) winnerIndex = i;
        }
      }
    }
  }

  rows.forEach(function (row) { row.winner = row.index === winnerIndex; });

  return {
    rows: rows,
    winnerIndex: winnerIndex,
    winner: winnerIndex >= 0 ? rows[winnerIndex].offer : null,
    minPrice: minPrice,
    maxSpecs: maxSpecs,
    maxReviews: maxReviews
  };
}

/* ---------- التحذيرات ---------- */

export function shippingText(shipping) {
  const state = shipping && shipping.state;
  if (state === 'store') return 'الشحن: متشحن من المتجر';
  /* وصف الشحن بس. ممنوع نسب مسؤولية الإرجاع للبائع (قرار المستخدم ٦ ديسمبر ١٠:٢٩ م). */
  if (state === 'external') return 'الشحن: بائع خارجي';
  return 'الشحن: ' + UNREAD;
}

export function sellerText(store, seller) {
  if (!seller) return null;
  if (store === 'jumia') {
    const parts = [];
    if (seller.quality != null) parts.push('جودة البائع ' + seller.quality + '%');
    if (seller.delivery != null) parts.push('سرعة التوصيل ' + seller.delivery + '%');
    return parts.length ? parts.join(' · ') : null;
  }
  if (store === 'noon' && seller.positive != null) return 'تقييم البائع الإيجابي ' + seller.positive + '%';
  return null;
}

export function warningLines(offer) {
  const lines = [];
  /* الصفحة المحظورة (كابتشا/تحقق) مش سبب لوقف المقارنة: العرض بيكمل بكل اللي اتقرا،
     والتحذير بيظهر في جدول المقارنة بس، عشان المستخدم يتأكد بنفسه من البائع والمتجر. */
  if (offer && offer.storeInfo && offer.storeInfo.official === 'blocked') {
    lines.push('الصفحة محظورة — المقارنة كمّلت بالبيانات المقروءة، بس اتأكد بنفسك من البائع والمتجر قبل الشراء');
  }
  lines.push(shippingText(offer && offer.shipping));
  if (offer && offer.notReturnable) lines.push('غير قابل للاسترجاع');
  const seller = sellerText(offer && offer.store, offer && offer.seller);
  if (seller) lines.push(seller);
  return lines;
}

/* ---------- الكابشن ---------- */

/* قرار المستخدم ٢٠ ديسمبر ٢٠٢٦: سطر واحد بس في كل بوست، مش خمسة.
   كان الكود بياخد سطر من كل مجموعة من الخمس، فكل كابشن كان بيطلع بخمس سطور تنبيه ورا بعض.
   البنك كله بقى بنك واحد: سطر واحد بيتسحب عشوائياً من كل المجموعات مع بعض (نصايح تسويقية وتحذيرات)،
   مع تجنّب آخر ١٠ سطور مستخدمة وتنويع المجموعة عن آخر مجموعتين. */
export const NOTICE_GROUPS = ['unboxing', 'keepBox', 'defect', 'returns', 'tips'];

/* المجموعة الخامسة: ٢٥٦ جملة كتبها المستخدم لحالة «غير قابل للاسترجاع» في assets/compare/notices.json (نصه حرفي). */
export const NOTICE_GROUP_NORETURN = 'noreturn';

export const NOTICE_RECENT = 10;
/* آخر كام مجموعة نتجنبها عشان السطر يتنوّع بين النصايح والتحذيرات */
export const NOTICE_RECENT_GROUPS = 2;

export function pickNotices(notices, previous, options) {
  const groups = (notices && notices.groups) || {};
  const prev = previous || {};
  const opts = options || {};
  const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
  const notReturnable = !!opts.notReturnable;
  /* الحالة: آخر السطور المستخدمة كمفاتيح «مجموعة:رقم»، وآخر المجموعات المستخدمة للتنويع. */
  const recentKeys = Array.isArray(prev.recentKeys) ? prev.recentKeys.filter(function (x) { return typeof x === 'string'; }) : [];
  const recentGroups = Array.isArray(prev.recentGroups) ? prev.recentGroups.filter(function (x) { return typeof x === 'string'; }) : [];
  /* العرض غير القابل للاسترجاع: السطر بيتسحب من مجموعته (٢٥٦ جملة) — هي الوحيدة اللي فيها التحذير الواقعي ده،
     وسطر واحد بس زي كل بوست. غير كده: البنك كله بنك واحد والمجموعة بتتسحب بالتساوي. */
  const keys = notReturnable ? [NOTICE_GROUP_NORETURN] : NOTICE_GROUPS.slice();
  const pools = [];
  for (const key of keys) {
    const group = groups[key];
    const list = group && Array.isArray(group.lines) ? group.lines : [];
    const entries = [];
    list.forEach(function (line, index) {
      const text = String(line == null ? '' : line).trim();
      if (text) entries.push({ key: key, index: index, line: text });
    });
    if (entries.length) pools.push(entries);
  }
  if (!pools.length) return { lines: [], state: prev, picked: null };
  /* تنويع المجموعة: نستبعد آخر مجموعتين استخدمناهن لو فيه بديل، عشان السطر يتنوّع بين النصايح والتحذيرات. */
  const freshPools = pools.filter(function (entries) { return recentGroups.indexOf(entries[0].key) < 0; });
  const groupPool = freshPools.length ? freshPools : pools;
  const chosenGroup = groupPool[Math.min(groupPool.length - 1, Math.max(0, Math.floor(rng() * groupPool.length)))];
  const keyOf = function (entry) { return entry.key + ':' + entry.index; };
  const freshLines = chosenGroup.filter(function (entry) { return recentKeys.indexOf(keyOf(entry)) < 0; });
  const linePool = freshLines.length ? freshLines : chosenGroup;
  const pick = linePool[Math.min(linePool.length - 1, Math.max(0, Math.floor(rng() * linePool.length)))];
  const next = {
    recentKeys: recentKeys.concat([keyOf(pick)]).slice(Math.max(0, recentKeys.length + 1 - NOTICE_RECENT)),
    recentGroups: recentGroups.concat([pick.key]).slice(-NOTICE_RECENT_GROUPS)
  };
  next[pick.key] = [pick.index];
  const picked = { group: pick.key, index: pick.index, line: pick.line };
  picked[pick.key] = pick.line;
  return { lines: [pick.line], state: next, picked: picked };
}

export function reasonLine(score, storeName) {
  if (!score) return '';
  const parts = [];
  const best = score.rows.filter(function (r) { return r !== score.row; });
  const mine = score.row;
  if (mine && mine.available.price) {
    const others = best.filter(function (r) { return r.available.price; });
    if (!others.length || others.every(function (r) { return (r.offer.price || Infinity) >= (mine.offer.price || 0); })) {
      parts.push('الأرخص (' + mine.offer.price + ' جنيه)');
    }
  }
  if (mine && mine.available.rating) {
    const others = best.filter(function (r) { return r.available.rating; });
    if (!others.length || others.every(function (r) { return (r.offer.rating || 0) <= (mine.offer.rating || 0); })) {
      parts.push('أعلى تقييم (' + mine.offer.rating + ' من 5)');
    }
  }
  if (mine && mine.available.reviews) {
    const others = best.filter(function (r) { return r.available.reviews; });
    if (!others.length || others.every(function (r) { return (r.offer.reviews || 0) <= (mine.offer.reviews || 0); })) {
      parts.push('أكتر تقييمات (' + mine.offer.reviews + ')');
    }
  }
  if (mine && mine.available.specs) {
    const others = best.filter(function (r) { return r.available.specs; });
    if (!others.length || others.every(function (r) { return (r.offer.specsCount || 0) <= (mine.offer.specsCount || 0); })) {
      parts.push('أكتر مواصفات مقروءة (' + mine.offer.specsCount + ')');
    }
  }
  const total = mine && mine.total != null ? mine.total.toFixed(1) : UNREAD;
  const head = 'الدرجة ' + total + ' من 100' + (storeName ? ' — ' + storeName : '');
  if (!parts.length) return head + ' (مفيش بند متفوّق فيه على الباقي)';
  return head + ': ' + parts.join('، ');
}

/* أرقام الأسعار جوه نص حر (زي «الأرخص (1750 جنيه)»): بتتشال من كابشن المقارنة السريع
   عشان القاعدة الثابتة إن كابشن الأفلييت ممنوع فيه رقم سعر جامد (بند ٢٥٩، ١٧ ديسمبر ٢٠٢٦). */
const PRICE_IN_TEXT_RE = /[ \t]*[\(\[]?[ \t]*(?:[0-9][0-9,.،٬]*|[٠-٩][٠-٩,.،٬]*)[ \t]*(?:جنيه|جنية|ج\.?[ \t]?م|EGP)[ \t]*[\)\]]?/g;
export function priceFreeText(text) {
  return String(text == null ? '' : text)
    .replace(PRICE_IN_TEXT_RE, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+([،,.])/g, '$1')
    .replace(/[،,]\s*[،,]/g, '،')
    .replace(/[ \t]*[،,][ \t]*$/, '')
    .trim();
}

export function buildCaption(input) {
  const offer = input && input.offer;
  const notices = input && input.notices;
  if (!offer) throw new Error('مفيش عرض مختار');
  const pick = pickNotices(notices, input.previous, { notReturnable: !!(offer && offer.notReturnable) });
  if (!pick.lines.length) throw new Error('ملف صيغ التنبيه فاضي أو مش متقري');
  const name = cleanText(offer.title) || cleanText(input.productName) || 'المنتج';
  /* مكونات كابشن المقارنة السريع (قرار المستخدم ١٨ ديسمبر ٢٠٢٦): الاسم + سبب الاختيار + سطور التنبيه بس.
     السعر الثابت والرابط المباشر اتشالوا من الكابشن ليلتزم بقواعد النشر على فيسبوك (الكابشن بلا رابط)،
     والسعر والرابط مكانهم الرد على التعليق. تحذيرات الشحن والبائع بتتعرض جنب العرض في الجدول، مش في الكابشن. */
  const lines = [];
  lines.push(name);
  if (input.reason) {
    const reason = priceFreeText(input.reason);
    if (reason) lines.push(reason);
  }
  for (const line of pick.lines) lines.push(line);
  return { text: lines.join('\n'), noticeState: pick.state, noticeLines: pick.lines };
}

/* ---------- «الفئة الأنسب لكل عرض» (بند ٤، ١٦ ديسمبر ٢٠٢٦) ----------
   البرومبت في وضع المقارنة بيطلب من الموديل في حقل reason: سطر سبب اختيار العرض المختار،
   وبعده سطر قصير لكل منتج أو عرض بالمدخلات («الأوفر لميزانية محدودة»، «الأعلى مواصفات للاستخدام الشاق»).
   قبل كده التطبيق كان بيستبدل reason كله بسطر الدرجة المحسوب، فسطور الفئات كانت بتضيع.
   الدالة دي بتفصل النص زي ما هو مكتوب من غير أي تأليف: أول سطر = سبب الاختيار، والباقي = سطور الفئات. */
export const REASON_CATS_MAX = 6; /* أقصى عدد عروض بتتقري في المقارنة (cmpRun بتاخد ٦ روابط) */
export function splitReason(text, options) {
  const allLines = !!(options && options.allLines);
  const raw = String(text == null ? '' : text).replace(/\r\n?/g, '\n').split('\n');
  const lines = raw.map(function (x) {
    return String(x || '')
      .replace(/^[\s\u200e\u200f]*[-–—•*·]+[\s]*/, '')
      .replace(/^[\s\u200e\u200f]*[0-9\u0660-\u0669]+[\s]*[).\-–][\s]*/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }).filter(function (x) { return x.length > 0; });
  if (!lines.length) return { reason: '', cats: [] };
  /* وضع التوصية المشروطة (compare_conditional): كل سطر هو توصية لعرض، فمفيش «سطر سبب اختيار»
     يتشال — كل السطور بتتحفظ في cats عشان السطر الأول ما يضيعش (قرار المستخدم ١٨ ديسمبر ٢٠٢٦). */
  if (allLines) return { reason: '', cats: lines.slice(0, REASON_CATS_MAX) };
  return { reason: lines[0], cats: lines.slice(1, REASON_CATS_MAX + 1) };
}

/* تطبيع اسم المتجر/السطر للمقارنة: من غير تشكيل ولا علامات، و«ة/ه» و«ى/ي» و«أ/ا» متساويين. */
export function normStoreName(s) {
  return String(s == null ? '' : s)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FF0-9a-zA-Z ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/* سطر الفئة الخاص بمتجر معيّن: بيطابق أول كلمة في اسم المتجر كلمة كاملة (مش جزء من كلمة)،
   فـ«نون» ما تطابقش «قانون»، و«أمازون مصر» بتطابق «أمازون» بس مش «مصر» اللي بتتكرر في سطور كتير.
   مفيش تطابق = سطر فاضي، والتطبيق ما بيعرضش أي حاجة بدالها. */
export function catForStore(cats, storeName) {
  const list = Array.isArray(cats) ? cats : [];
  const want = normStoreName(storeName);
  if (!want) return '';
  const brand = want.split(' ').filter(function (t) { return t.length >= 3; })[0] || '';
  if (!brand) return '';
  for (const line of list) {
    const hay = ' ' + normStoreName(line) + ' ';
    if (hay.indexOf(' ' + brand + ' ') >= 0) return String(line);
  }
  return '';
}

/* ---------- تتبّع التحويلات (301/302/303/307/308) ----------
   السبب الجذري لخطأ السجل `compare-read 302 link.amazon`: قراءة صفحة المنتج كانت بتعتبر أي رد
   مش 2xx فشل، فرد التحويل نفسه (302) كان بيوصل للواجهة كأن الصفحة «غير مقروءة». الرابط المختصر
   زي link.amazon و amzn.to بيرد 302 والوجهة في هيدر Location، فالقراءة لازم تتبعه بنفسها لحد ٥
   تحويلات (طلب المستخدم ١٧ ديسمبر ٢٠٢٦) بدل ما تعتمد على سلوك المتصفح أو الـWebView. */
export const MAX_REDIRECTS = 8;

export function isRedirectStatus(status) {
  const s = Number(status);
  return s === 301 || s === 302 || s === 303 || s === 307 || s === 308;
}

/* هيدر واحد بالاسم من غير حساسية لحالة الحروف: الردود بترجع المفاتيح بأشكال مختلفة
   (location / Location / LOCATION)، والمصفوفات بتتحول لأول قيمة. */
export function headerValue(headers, name) {
  if (!headers || typeof headers !== 'object') return '';
  const want = String(name || '').toLowerCase();
  for (const key of Object.keys(headers)) {
    if (String(key).toLowerCase() !== want) continue;
    const v = headers[key];
    if (v == null) return '';
    if (Array.isArray(v)) return v.length ? String(v[0]) : '';
    return String(v);
  }
  return '';
}

/* الوجهة المطلقة: Location ممكن يكون نسبي (‎/dp/B0...‎) أو بروتوكول نسبي (‎//host/path‎). */
export function absoluteUrl(base, location) {
  const loc = String(location == null ? '' : location).trim();
  if (!loc) return '';
  try {
    return new URL(loc, String(base || '')).toString();
  } catch (e) {
    return '';
  }
}

/* ---------- وجهات intent:// (Android App Links) ----------
   أمازون بترجّع على أندرويد تحويلة بالشكل:
   intent://www.amazon.eg/dp/B0...#Intent;scheme=https;package=com.amazon.mShop.android.shopping;S.browser_fallback_url=https%3A%2F%2Fwww.amazon.eg%2Fdp%2FB0...;end
   وطلب العنوان ده زي ما هو بيرمي «unknown protocol: intent». فالوجهة بتتحوّل لرابط http(s) قبل أي طلب
   (قرار المستخدم ٢٠ ديسمبر ٢٠٢٦). */
export function safeDecode(value) {
  const raw = String(value == null ? '' : value);
  try { return decodeURIComponent(raw); } catch (e) { return raw; }
}

export function intentFallbackTarget(value) {
  const raw = String(value == null ? '' : value).trim();
  if (!/^intent:/i.test(raw)) return '';
  /* ١) البديل اللي جوجل بتحطه في الرابط نفسه */
  const fallback = /[;&]S\.browser_fallback_url=([^;&]+)/i.exec(raw);
  if (fallback) {
    const decoded = safeDecode(fallback[1]);
    if (/^https?:\/\//i.test(decoded)) return decoded;
  }
  /* ٢) من غير بديل: intent://host/path#Intent;scheme=… → scheme://host/path */
  const m = /^intent:\/\/([^#]*)/i.exec(raw);
  if (!m) return '';
  const schemeM = /[;#]scheme=([A-Za-z][A-Za-z0-9+.-]*)/i.exec(raw);
  const scheme = (schemeM && /^https?$/i.test(schemeM[1])) ? schemeM[1].toLowerCase() : 'https';
  const rest = m[1].replace(/^\/+/, '').trim();
  if (!rest) return '';
  return scheme + '://' + rest;
}

/* الوجهة اللي مسموح نطلبها فعلاً: http(s) بس، وأي intent بيتحوّل لرابطه البديل، وأي بروتوكول تاني بيترفض. */
export function httpTarget(value) {
  const raw = String(value == null ? '' : value).trim();
  if (!raw) return '';
  if (/^intent:/i.test(raw)) return intentFallbackTarget(raw);
  return /^https?:\/\//i.test(raw) ? raw : '';
}

/* قراءة صفحة مع تتبّع التحويلات. getOnce بياخد رابط ويرجّع {status,text,headers,url,error}
   من غير ما يتبع أي تحويل بنفسه، فالمنطق كله هنا ومختبَر من غير شبكة. */
export async function readFollowingRedirects(getOnce, url, options) {
  const opt = options || {};
  const max = Math.max(0, Math.min(10, Number(opt.max == null ? MAX_REDIRECTS : opt.max) || 0));
  let current = String(url == null ? '' : url).trim();
  if (!current) return { ok: false, status: 0, text: '', url: '', hops: 0, error: 'رابط فاضي' };
  /* رابط intent من البداية: بنطلب البديل بتاعه على طول بدل ما نرمي «unknown protocol» */
  const startedAs = current;
  current = httpTarget(current) || current;
  if (!/^https?:\/\//i.test(current)) {
    return { ok: false, status: 0, text: '', url: startedAs, hops: 0, error: 'بروتوكول غير مدعوم في الرابط' };
  }
  const seen = [];
  let hops = 0;
  for (;;) {
    let res = null;
    try {
      res = await getOnce(current);
    } catch (e) {
      return { ok: false, status: 0, text: '', url: current, hops: hops, error: (e && e.message) || String(e) };
    }
    res = res || {};
    const status = Number(res.status) || 0;
    const finalUrl = String(res.url || current);
    if (isRedirectStatus(status)) {
      const loc = headerValue(res.headers, 'location');
      const next = httpTarget(absoluteUrl(finalUrl, loc));
      if (!next) {
        const scheme = (/^([a-z][a-z0-9+.-]*):/i.exec(String(loc || '').trim()) || [])[1] || '';
        return { ok: false, status: status, text: '', url: finalUrl, hops: hops,
          error: scheme ? ('تحويلة ببروتوكول غير مدعوم: ' + scheme) : ('HTTP ' + status + ' من غير وجهة') };
      }
      if (hops >= max) return { ok: false, status: status, text: '', url: finalUrl, hops: hops, error: 'أكتر من ' + max + ' تحويلات' };
      if (seen.indexOf(next) >= 0) return { ok: false, status: status, text: '', url: finalUrl, hops: hops, error: 'حلقة تحويل' };
      seen.push(finalUrl);
      current = next;
      hops += 1;
      continue;
    }
    const text = typeof res.text === 'string' ? res.text : '';
    const ok = status >= 200 && status < 300 && !!text;
    return {
      ok: ok,
      status: status,
      text: text,
      url: finalUrl,
      hops: hops,
      error: ok ? '' : (res.error || ('HTTP ' + status))
    };
  }
}
