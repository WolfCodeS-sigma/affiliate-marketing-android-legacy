/* جسر القراءة: بيجيب صفحة المنتج من جهاز المستخدم وقت الطلب (مش من سيرفر)،
   ويسلّم النص للمحرك النقي في wolf-compare-core.js.
   على أندرويد الطلب بيمشي على الشبكة الأصلية (CapacitorHttp) فمفيش قيود CORS.
   في المتصفح العادي الطلب بيرجع فاضي لو المتجر منع الطلب، وده بيظهر «غير مقروء». */
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import * as core from './wolf-compare-core.js';

const TIMEOUT_MS = 25000;

function isNative() {
  try { return !!(Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); } catch (e) { return false; }
}

async function fetchPage(url) {
  const started = Date.now();
  if (isNative()) {
    try {
      const res = await CapacitorHttp.get({
        url: url,
        responseType: 'text',
        connectTimeout: TIMEOUT_MS,
        readTimeout: TIMEOUT_MS,
        headers: {
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ar-EG,ar;q=0.9,en;q=0.8'
        }
      });
      const text = typeof res.data === 'string' ? res.data : (res.data == null ? '' : JSON.stringify(res.data));
      return { ok: res.status >= 200 && res.status < 300 && !!text, status: res.status, text: text, ms: Date.now() - started };
    } catch (e) {
      return { ok: false, status: 0, text: '', error: (e && e.message) || String(e), ms: Date.now() - started };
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
      headers: { 'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' }
    });
    const text = await res.text();
    return { ok: res.ok && !!text, status: res.status, text: text, ms: Date.now() - started };
  } catch (e) {
    const message = (e && e.name === 'AbortError') ? 'انتهت المهلة' : ((e && e.message) || String(e));
    return { ok: false, status: 0, text: '', error: message, ms: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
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

async function readUrl(url, options) {
  const page = await fetchPage(url);
  if (!page.ok || !page.text) {
    logReadFailure(url, page.error || ('HTTP ' + page.status), page.status);
    return { url: url, ok: false, error: page.error || ('HTTP ' + page.status), offer: null, page: page };
  }
  const offer = core.readOffer(page.text, url, options || {});
  return { url: url, ok: true, offer: offer, page: page };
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
  loadNotices: loadNotices,
  isNative: isNative
});
