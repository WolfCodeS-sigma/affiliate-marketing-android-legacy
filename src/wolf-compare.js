/* جسر القراءة: بيجيب صفحة المنتج من جهاز المستخدم وقت الطلب (مش من سيرفر)،
   ويسلّم النص للمحرك النقي في wolf-compare-core.js.
   على أندرويد الطلب بيمشي على الشبكة الأصلية (CapacitorHttp) فمفيش قيود CORS.
   في المتصفح العادي الطلب بيرجع فاضي لو المتجر منع الطلب، وده بيظهر «غير مقروء». */
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import * as core from './wolf-compare-core.js';

const TIMEOUT_MS = 25000;
/* يوزر إيجنت متصفح قياسي (سطح مكتب): صفحات الأفلييت الوسيطة بترد على الموبايل بتحويل JS مبسّط
   أو بلوك، والمتصفح القياسي بياخد صفحة المنتج الكاملة بصورها (قرار المستخدم ٢٠ ديسمبر ٢٠٢٦). */
const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const HEADERS = {
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'ar-EG,ar;q=0.9,en;q=0.8',
  'User-Agent': DESKTOP_UA
};
/* أقصى عدد تحويلات: ٥ (قرار المستخدم ١٧ ديسمبر ٢٠٢٦). التتبّع نفسه في wolf-compare-core.js
   عشان يتختبر من غير شبكة. */
const MAX_REDIRECTS = core.MAX_REDIRECTS;

function isNative() {
  try { return !!(Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); } catch (e) { return false; }
}

/* طلب واحد بس، من غير أي تتبّع تحويلات عندنا: بيرجّع الحالة والهيدرز والوجهة زي ما الجهة التانية ردت.
   في المتصفح العادي بنسيب المتصفح يتبع التحويل (redirect: follow) لأن الوضع اليدوي بيرجّع رد مبهم
   من غير هيدر Location على أصل تاني. على أندرويد (CapacitorHttp) الرد ممكن يرجع 302 بهيدر Location،
   والتتبّع بيحصل في readFollowingRedirects. */
async function getOnce(url) {
  if (isNative()) {
    try {
      const res = await CapacitorHttp.get({
        url: url,
        responseType: 'text',
        connectTimeout: TIMEOUT_MS,
        readTimeout: TIMEOUT_MS,
        headers: HEADERS
      });
      const text = typeof res.data === 'string' ? res.data : (res.data == null ? '' : JSON.stringify(res.data));
      return {
        status: Number(res && res.status) || 0,
        text: text,
        headers: (res && res.headers) || {},
        url: String((res && res.url) || url)
      };
    } catch (e) {
      return { status: 0, text: '', headers: {}, url: url, error: (e && e.message) || String(e) };
    }
  }
  const controller = new AbortController();
  const timer = setTimeout(function () {
    const why = new DOMException('انتهت المهلة بعد ' + Math.round(TIMEOUT_MS / 1000) + ' ثانية (مقارنة العروض)', 'AbortError');
    controller.abort(why);
  }, TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      redirect: 'follow',
      headers: HEADERS
    });
    const text = await res.text();
    const headers = {};
    try { res.headers.forEach(function (v, k) { headers[k] = v; }); } catch (ignoreHeaders) {}
    return { status: res.status, text: text, headers: headers, url: String(res.url || url) };
  } catch (e) {
    const message = (e && e.name === 'AbortError') ? 'انتهت المهلة' : ((e && e.message) || String(e));
    return { status: 0, text: '', headers: {}, url: url, error: message };
  } finally {
    clearTimeout(timer);
  }
}

/* قراءة صفحة المنتج: طلب واحد + تتبّع تحويلات لحد ٥ (link.amazon و amzn.to بيردوا 302). */
async function fetchPage(url) {
  const started = Date.now();
  /* أي بروتوكول غير http(s) (intent:// أو market://) بيترفض هنا بدل ما يوصل لعميل الشبكة */
  if (!/^https?:\/\//i.test(String(url || '').trim())) {
    return { ok: false, status: 0, text: '', ms: 0, url: String(url || ''), hops: 0, error: 'بروتوكول غير مدعوم في الرابط' };
  }
  const r = await core.readFollowingRedirects(getOnce, url, { max: MAX_REDIRECTS });
  return {
    ok: !!r.ok,
    status: r.status,
    text: r.text || '',
    ms: Date.now() - started,
    url: String(r.url || url),
    hops: r.hops || 0,
    error: r.ok ? '' : (r.error || ('HTTP ' + r.status))
  };
}

/* خطأ القراءة بيتسجل في سجل أخطاء التطبيق نفسه (logEvent في MASTER_APP.html)،
   عشان المستخدم يشوف السبب في السجل بدل ما الصفحة تطلع «غير مقروء» من غير تفسير. */
/* اسم الدومين بس في السجل: الرابط الكامل ممكن يشيل كود خصم أو باراميتر شخصي. */
function logHostOf(url) {
  try { return new URL(String(url || '')).hostname.replace(/^www\./i, '') || ''; } catch (e) { return ''; }
}

function logReadFailure(url, message, status) {
  try {
    if (typeof window === 'undefined' || typeof window.logEvent !== 'function') return;
    window.logEvent('error', 'قراءة صفحة المنتج فشلت: ' + String(message || '').slice(0, 200), 'compare-read ' + (status || 0) + ' ' + logHostOf(url));
  } catch (e) { /* السجل مش حرج */ }
}

/* رابط مختصر (amzn.to / eg.amzn.to / a.co): بنتبّع التحويلات خطوة بخطوة لحد ١٠ خطوات، أو لحد ما
   نلاقي كود ASIN في العنوان أو في الصفحة نفسها. الناتج رابط قراءة نظيف لسحب البيانات بس،
   والرابط الأصلي اللي المستخدم كتبه بيفضل زي ما هو للنشر في الرد (قرار المستخدم ١٦ ديسمبر ٢٠٢٦). */
async function resolveShortLink(url) {
  let current = url;
  const seen = [];
  for (let hop = 0; hop < MAX_REDIRECTS; hop++) {
    const code = core.amazonAsin(current);
    if (code) return { url: core.amazonReadUrl(current, code) || current, hops: hop };
    const page = await fetchPage(current);
    if (page && page.ok && page.text) {
      const fromPage = core.amazonAsinFromHtml(page.text);
      if (fromPage) return { url: core.amazonReadUrl(page.url || current, fromPage) || page.url || current, hops: hop + 1, page: page };
    }
    const next = (page && page.url) || '';
    if (!next || next === current || seen.indexOf(next) >= 0) return { url: next || current, hops: hop + 1, page: page };
    seen.push(next);
    current = next;
  }
  return { url: current, hops: MAX_REDIRECTS };
}

/* بعد التتبّع بالهيدرز (301/302/303/307/308)، الصفحة ممكن تكون وسيطة بتحوّل من جواها
   بـmeta refresh أو window.location — بنتبع التحويل ده كمان لحد ما نوصل لصفحة فيها ASIN.
   (قرار المستخدم ٢٠ ديسمبر ٢٠٢٦: تتبّع كل مراحل التحويل، مش الهيدرز بس.) */
async function followSoftRedirects(page, options) {
  const max = Math.max(0, Number((options || {}).softMax == null ? MAX_REDIRECTS : options.softMax) || 0);
  let cur = page;
  let hops = 0;
  while (cur && cur.ok && cur.text && hops < max) {
    const asin = core.amazonAsin(cur.url) || core.amazonAsinFromHtml(cur.text);
    if (asin) break;
    /* وجهة التحويل ممكن تكون intent:// (أمازون على أندرويد) — بتتحوّل لرابط http(s) قبل الطلب */
    const next = core.httpTarget(core.redirectTargetFromHtml(cur.text, cur.url));
    if (!next || next === cur.url) break;
    cur = await fetchPage(next);
    hops += 1;
  }
  return { page: cur, hops: hops };
}

async function readUrl(url, options) {
  let page = await fetchPage(url);
  let readUrlUsed = url;
  if (core.isAmazonShortUrl(url)) {
    const resolved = await resolveShortLink(url);
    if (resolved && resolved.url && resolved.url !== url) {
      readUrlUsed = resolved.url;
      if (!(resolved.page && resolved.page.ok && resolved.page.text)) page = await fetchPage(readUrlUsed);
      else page = resolved.page;
    }
  }
  const soft = await followSoftRedirects(page, options);
  page = soft.page;
  if (!page.ok || !page.text) {
    logReadFailure(url, page.error || ('HTTP ' + page.status), page.status);
    return { url: url, readUrl: readUrlUsed, ok: false, error: page.error || ('HTTP ' + page.status), offer: null, page: page, images: [], softHops: soft.hops };
  }
  /* العرض بيتقرا برابط القراءة النظيف، بس عنوانه اللي بيتحفظ وبيتنشر بيفضل الرابط الأصلي */
  const offer = core.readOffer(page.text, url, options || {});
  if (offer) offer.readUrl = readUrlUsed;
  /* صور المنتج عالية الجودة من الصفحة نفسها، عشان تتسحب لسلة صور الكارت من غير رفع يدوي */
  const images = core.imageUrlsFromHtml(page.text, page.url, (options || {}).maxImages || 12);
  return { url: url, readUrl: readUrlUsed, ok: true, offer: offer, page: page, images: images, softHops: soft.hops };
}

async function loadNotices() {
  const res = await fetch('./assets/compare/notices.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('ملف صيغ التنبيه مش متاح (' + res.status + ')');
  const data = await res.json();
  if (!data || !data.groups) throw new Error('ملف صيغ التنبيه مش مقروء');
  return data;
}

window.WOLF_COMPARE = Object.assign({}, core, {
  fetchPage: fetchPage,
  readUrl: readUrl,
  resolveShortLink: resolveShortLink,
  readProduct: readUrl,
  followSoftRedirects: followSoftRedirects,
  MOBILE_UA: MOBILE_UA,
  DESKTOP_UA: DESKTOP_UA,
  loadNotices: loadNotices,
  isNative: isNative
});
