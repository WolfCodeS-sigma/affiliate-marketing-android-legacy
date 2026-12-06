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
  'درجه', 'نسبه', 'بالميه', '٪', '%', 'كيلوباسكال', 'بار', 'لتر/دقيقه', 'واط/ساعه', 'امبير/ساعه'
].map(normalizeValue);

const UNITLESS_SPECS = new Set([
  'عدد القطع', 'عدد الأفراد', 'عدد الأوضاع', 'عدد السرعات', 'عدد المنافذ', 'عدد الشفرات'
]);

const MATERIAL_VALUES = [
  'قطن', 'ميكروفايبر', 'ميكروفايبر', 'بوليستر', 'ساتان', 'كتان', 'صوف', 'حرير', 'جلد', 'جلد طبيعي',
  'بلاستيك', 'معدن', 'ستانلس', 'ستانلس ستيل', 'الومنيوم', 'حديد', 'خشب', 'زجاج', 'سيليكون', 'مطاط',
  'سيراميك', 'نايلون', 'اكريليك', 'بامبو', 'فوم', 'اسفنج'
].map(normalizeValue);

const COLOR_VALUES = [
  'اسود', 'ابيض', 'رمادي', 'فضي', 'سيلفر', 'ذهبي', 'بني', 'بيج', 'احمر', 'ازرق', 'اخضر', 'اصفر',
  'وردي', 'بنفسجي', 'برتقالي', 'تركواز', 'كحلي', 'موف', 'كريمي', 'متعدد', 'ملون', 'شفاف'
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
  def('الطول', 'measure', null, ['length', 'طول المنتج']),
  def('العرض', 'measure', null, ['width', 'عرض المنتج']),
  def('الارتفاع', 'measure', null, ['height', 'ارتفاع المنتج']),
  def('الحجم', 'measure', null, ['size', 'حجم المنتج']),
  def('السعة', 'measure', null, ['capacity', 'الحجم بالسعه', 'السعه اللتريه']),
  def('سعة البطارية', 'measure', null, ['battery capacity', 'البطاريه', 'battery']),
  def('القدرة', 'measure', null, ['power', 'القوه', 'wattage']),
  def('مدة التشغيل', 'measure', null, ['battery life', 'وقت التشغيل', 'مده البطاريه', 'runtime']),
  def('زمن الشحن', 'measure', null, ['charging time', 'وقت الشحن']),
  def('المادة', 'enum', MATERIAL_VALUES, ['material', 'الخامه', 'خامه المنتج']),
  def('اللون', 'enum', COLOR_VALUES, ['color', 'colour', 'لون المنتج']),
  def('الاتصال', 'enum', CONNECT_VALUES, ['connectivity', 'نوع الاتصال', 'wireless type']),
  def('المنفذ', 'enum', PORT_VALUES, ['port', 'ports', 'نوع المنفذ']),
  def('البلوتوث', 'enum', CONNECT_VALUES, ['bluetooth', 'اصدار البلوتوث']),
  def('الشاشة', 'measure', null, ['screen size', 'حجم الشاشه', 'display size']),
  def('الدقة', 'enum', RESOLUTION_VALUES, ['resolution', 'دقه الشاشه']),
  def('الكاميرا', 'measure', null, ['camera', 'دقه الكاميرا']),
  def('التردد', 'measure', null, ['frequency', 'الترددات']),
  def('الضمان', 'measure', null, ['warranty', 'مده الضمان', 'الضمان']),
  def('عدد القطع', 'measure', null, ['عدد القطع', 'number of pieces', 'عدد العدد', 'عدد الوحدات']),
  def('عدد المنافذ', 'measure', null, ['number of ports', 'عدد المخارج']),
  def('عدد السرعات', 'measure', null, ['number of speeds', 'عدد درجات السرعه']),
  def('التوافق', 'enum', null, ['compatibility', 'متوافق مع'])
];

const FURNITURE_SPECS = [
  def('المقاس', 'measure', null, ['size', 'المقاسات', 'مقاس المنتج']),
  def('العرض', 'measure', null, ['width', 'عرض المنتج']),
  def('الطول', 'measure', null, ['length', 'طول المنتج']),
  def('الارتفاع', 'measure', null, ['height', 'ارتفاع المنتج']),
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

export function isSpecificValue(specDef, value) {
  const v = normalizeValue(value);
  if (!v || v.length > 60) return false;
  if (specDef.kind === 'enum') {
    if (!specDef.list) return false;
    for (const allowed of specDef.list) {
      if (!allowed) continue;
      if (v === allowed || v.indexOf(allowed) === 0 || new RegExp('(^|[^\\u0600-\\u06ffa-z])' + allowed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\u0600-\\u06ffa-z])').test(v)) return true;
    }
    return false;
  }
  if (!/[0-9]/.test(v)) return false;
  if (UNITLESS_SPECS.has(specDef.name)) return true;
  return hasUnit(v);
}

/* عد المواصفات: من جدول المواصفات بس، والمتكرر بيتعد مرة واحدة، ومفيش سقف. */
export function countSpecs(rows, type) {
  const seen = new Set();
  const matched = [];
  const rejected = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row) continue;
    const name = cleanText(row.name);
    const value = cleanText(row.value);
    if (!name || !value) continue;
    const specDef = findSpecDef(name, type);
    if (!specDef) { rejected.push({ name: name, value: value, why: 'not-in-dictionary' }); continue; }
    if (!isSpecificValue(specDef, value)) { rejected.push({ name: name, value: value, why: 'not-specific' }); continue; }
    const key = normalizeName(specDef.name);
    if (seen.has(key)) { rejected.push({ name: name, value: value, why: 'duplicate' }); continue; }
    seen.add(key);
    matched.push({ name: specDef.name, value: value });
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

const AMAZON = {
  title: [/<span[^>]+id="title"[^>]*>([\s\S]*?)<\/span>/i, /<title[^>]*>([\s\S]*?)<\/title>/i],
  price: [/class="a-offscreen">\s*([^<]*?[0-9][^<]*?)</i],
  rating: [/([0-9]+(?:[.,][0-9]+)?)\s*من\s*5\s*نجوم/i, /([0-9]+(?:[.,][0-9]+)?)\s*out of 5 stars/i],
  reviews: [/id="acrCustomerReviewText"[^>]*>([^<]*)</i, /([0-9][0-9,.\u066c]*)\s*(?:تقييم|تقييمات|rating|ratings)/i],
  specRows: function (source) {
    return rowsFromPairs(tableRows(source, 'prodDetSectionEntry', 'prodDetAttrValue').concat(bulletRows(source)));
  },
  shipping: function () {
    /* شارة الشحن على أمازون مش مؤكدة، فمفيش تخمين: غير مقروء */
    return { state: 'unread' };
  },
  notReturnable: /غير\s+قابل\s+للاسترجاع|not\s+returnable|non-?returnable/i,
  seller: null
};

const JUMIA = {
  title: [/<h1[^>]*class="[^"]*-name[^"]*"[^>]*>([\s\S]*?)<\/h1>/i, /<h1[^>]*>([\s\S]*?)<\/h1>/i, /<title[^>]*>([\s\S]*?)<\/title>/i],
  price: [/class="[^"]*-price[^"]*"[^>]*>([\s\S]{0,120}?)<\/(?:span|div)>/i, /"price"\s*:\s*"?([0-9][0-9.,]*)"?/i],
  rating: [/"ratingValue"\s*:\s*"?([0-9][0-9.,]*)"?/i, /class="[^"]*-stars[^"]*"[^>]*title="([0-9.,]+)"/i],
  reviews: [/"reviewCount"\s*:\s*"?([0-9][0-9.,]*)"?/i, /"ratingCount"\s*:\s*"?([0-9][0-9.,]*)"?/i],
  specRows: function (source) {
    const rows = [];
    const re = /<li[^>]*class="[^"]*-attr[^"]*"[^>]*>([\s\S]*?)<\/li>/gi;
    let m;
    while ((m = re.exec(source))) {
      const cell = m[1];
      const kv = cell.match(/<span[^>]*>([\s\S]*?)<\/span>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i);
      if (kv) rows.push([kv[1], kv[2]]);
    }
    const table = rowsFromPairs(tableRows(source, '-markup', '-markup'));
    return rows.concat(table);
  },
  shipping: function (source) {
    /* isShopExpress جوه بيانات الصفحة، والغياب معناه «لأ» */
    const m = source.match(/"isShopExpress"\s*:\s*(true|false)/i);
    if (m) return { state: String(m[1]).toLowerCase() === 'true' ? 'store' : 'external' };
    return { state: 'external' };
  },
  notReturnable: /غير\s+قابل\s+للاسترجاع|غير\s+قابل\s+للارجاع|not\s+returnable/i,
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
    const idx = source.search(/تفاصيل\s+التوصيل|delivery\s+details/i);
    if (idx < 0) return { state: 'unread' };
    const block = source.slice(idx, idx + 6000);
    if (/alt="noon-express"/i.test(block)) return { state: 'store' };
    if (/alt="noon-marketplace"/i.test(block)) return { state: 'external' };
    return { state: 'unread' };
  },
  notReturnable: /غير\s+قابل\s+للاسترجاع|not\s+returnable/i,
  seller: function (source) {
    const positive = parseNumber((source.match(/([0-9]{1,3})\s*%\s*(?:إيجابي|ايجابي|positive)/i) || [])[1]);
    if (positive == null) return null;
    return { positive: positive };
  }
};

export const STORE_RULES = { amazon: AMAZON, jumia: JUMIA, noon: NOON };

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
  const ruleReviews = rules ? parseNumber(matchFirst(source, rules.reviews)) : null;
  const ruleSpecs = rules && typeof rules.specRows === 'function' ? rules.specRows(source) : [];

  const price = ld.price != null ? ld.price : rulePrice;
  const rating = ld.rating != null ? ld.rating : ruleRating;
  const reviews = ld.reviews != null ? ld.reviews : ruleReviews;
  const title = ld.title || ruleTitle || null;
  const rawSpecs = (ld.specs && ld.specs.length) ? ld.specs.concat(ruleSpecs) : ruleSpecs;

  const shipping = rules && typeof rules.shipping === 'function' ? rules.shipping(source) : { state: 'unread' };
  const notReturnable = !!(rules && rules.notReturnable && rules.notReturnable.test(source));
  const seller = rules && typeof rules.seller === 'function' ? rules.seller(source) : null;

  const type = opts.type || 'affiliate';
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
    shipping: shipping,
    notReturnable: notReturnable,
    seller: seller,
    layers: { jsonld: ld.title != null || ld.price != null || ld.rating != null, rules: rulePrice != null || ruleRating != null || ruleSpecs.length > 0 },
    unread: {
      price: price == null,
      rating: rating == null,
      reviews: reviews == null,
      specs: specResult.count === 0,
      shipping: shipping.state === 'unread'
    }
  };
}

/* ---------- الحسبة ---------- */

export const WEIGHTS = { price: 20, rating: 25, reviews: 30, specs: 25 };
export const REVIEWS_CAP = 1000;

function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }

export function scoreOffers(offers) {
  const list = (Array.isArray(offers) ? offers : []).filter(Boolean);
  const prices = list.map(function (o) { return o.price; }).filter(function (p) { return typeof p === 'number' && p > 0; });
  const minPrice = prices.length ? Math.min.apply(null, prices) : null;
  const maxSpecs = list.reduce(function (max, o) {
    const c = Number(o.specsCount) || 0;
    return c > max ? c : max;
  }, 0);

  const rows = list.map(function (o, index) {
    const points = {};
    const available = {};
    points.price = (minPrice != null && typeof o.price === 'number' && o.price > 0) ? WEIGHTS.price * (minPrice / o.price) : null;
    available.price = points.price != null;
    points.rating = (typeof o.rating === 'number' && isFinite(o.rating)) ? WEIGHTS.rating * clamp01((o.rating - 1) / 4) : null;
    available.rating = points.rating != null;
    points.reviews = (typeof o.reviews === 'number' && isFinite(o.reviews) && o.reviews >= 0)
      ? WEIGHTS.reviews * clamp01(Math.log(1 + o.reviews) / Math.log(1 + REVIEWS_CAP))
      : null;
    available.reviews = points.reviews != null;
    const count = Number(o.specsCount) || 0;
    points.specs = maxSpecs > 0 ? WEIGHTS.specs * (count / maxSpecs) : null;
    available.specs = points.specs != null;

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
    maxSpecs: maxSpecs
  };
}

/* ---------- التحذيرات ---------- */

export function shippingText(shipping) {
  const state = shipping && shipping.state;
  if (state === 'store') return 'الشحن: متشحن من المتجر';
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
  lines.push(shippingText(offer && offer.shipping));
  if (offer && offer.notReturnable) lines.push('غير قابل للاسترجاع');
  const seller = sellerText(offer && offer.store, offer && offer.seller);
  if (seller) lines.push(seller);
  return lines;
}

/* ---------- الكابشن ---------- */

export const NOTICE_GROUPS = ['unboxing', 'keepBox', 'defect', 'returns'];

export const NOTICE_RECENT = 10;

export function pickNotices(notices, previous) {
  const groups = (notices && notices.groups) || {};
  const prev = previous || {};
  const picked = {};
  const next = {};
  const lines = [];
  for (const key of NOTICE_GROUPS) {
    const group = groups[key];
    const list = group && Array.isArray(group.lines) ? group.lines.filter(function (x) { return String(x || '').trim(); }) : [];
    if (!list.length) continue;
    const recentRaw = Array.isArray(prev[key]) ? prev[key] : (Number.isInteger(prev[key]) ? [prev[key]] : []);
    const recent = recentRaw.filter(function (x) { return Number.isInteger(x) && x >= 0 && x < list.length; });
    let index = -1;
    if (list.length === 1) index = 0;
    else {
      const start = recent.length ? ((recent[recent.length - 1] + 1) % list.length) : 0;
      for (let step = 0; step < list.length; step++) {
        const candidate = (start + step) % list.length;
        if (recent.indexOf(candidate) < 0) { index = candidate; break; }
      }
      /* كل الجمل مستخدمة في آخر الكابشنات: ناخد الأقدم استخدامًا مش الأخيرة */
      if (index < 0) {
        index = recent.length ? recent[0] : start;
        for (let i = 0; i < list.length; i++) { if (recent.indexOf(i) < 0) { index = i; break; } }
      }
    }
    picked[key] = list[index];
    const keep = recent.concat([index]);
    next[key] = keep.slice(Math.max(0, keep.length - NOTICE_RECENT));
    lines.push(String(list[index]).trim());
  }
  return { lines: lines, state: next, picked: picked };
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

export function buildCaption(input) {
  const offer = input && input.offer;
  const notices = input && input.notices;
  if (!offer) throw new Error('مفيش عرض مختار');
  const pick = pickNotices(notices, input.previous);
  if (!pick.lines.length) throw new Error('ملف صيغ التنبيه فاضي أو مش متقري');
  const name = cleanText(offer.title) || cleanText(input.productName) || 'المنتج';
  const price = (typeof offer.price === 'number' && offer.price > 0) ? offer.price + ' جنيه' : UNREAD;
  const lines = [];
  lines.push(name);
  lines.push('السعر: ' + price + ' — ' + (offer.storeName || STORE_NAMES[offer.store] || STORE_NAMES.unknown));
  if (input.reason) lines.push(input.reason);
  /* مكونات الكابشن المتفق عليها: الاسم، السعر، سبب الاختيار، سطر التحذير من الملف، واللينك.
     تحذيرات الشحن والبائع بتتعرض جنب العرض في الجدول، مش جوه الكابشن. */
  for (const line of pick.lines) lines.push(line);
  if (input.link) lines.push(String(input.link).trim());
  return { text: lines.join('\n'), noticeState: pick.state, noticeLines: pick.lines };
}
