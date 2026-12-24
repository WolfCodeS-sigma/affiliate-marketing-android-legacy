/* هارنس لبرومبت المحتوى: بياخد الدوال والثوابت الحقيقية من MASTER_APP.html ويشغّل buildPrompt
   من غير الصفحة. الدوال اللي مالهاش علاقة بنص البرومبت (resOverlay وpickedText وeffDplat) متستبدلة
   بنسخ بسيطة، والباقي كله الكود الحقيقي. */
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../MASTER_APP.html', import.meta.url), 'utf8');

export function grab(name) {
  const i = html.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('missing function ' + name);
  let d = 0;
  const j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}') { d--; if (!d) return html.slice(i, k + 1); }
  }
  throw new Error('unbalanced ' + name);
}

function grabVar(name) {
  const head = 'var ' + name + '=';
  const i = html.indexOf(head);
  if (i < 0) throw new Error('missing var ' + name);
  let j = i + head.length;
  while (j < html.length && html[j] !== '[' && html[j] !== '{') j++;
  const open = html[j], close = open === '[' ? ']' : '}';
  let d = 0;
  for (let k = j; k < html.length; k++) {
    if (html[k] === open) d++;
    else if (html[k] === close) { d--; if (!d) { const e = html.indexOf(';', k); return html.slice(i, e + 1); } }
  }
  throw new Error('unbalanced var ' + name);
}

const SRC = [
  grabVar('INS_GENERAL'), grabVar('INS_AFFILIATE'), grabVar('INS_FURNITURE'),
  grabVar('TPL_SLOTS'), grabVar('TPL_PLAT'), grabVar('TPL_PLAT_PRICE'), grabVar('PTYPES'), grabVar('HARD_RULES'),
  html.match(/var EMO_SET=[^\n]*\n/)[0],
  html.match(/var WPS_SPEECH=[^\n]*\n/)[0],
  html.match(/var HASH_TAGS_AFF=[^\n]*\n/)[0],
  grabVar('MATERIAL_WORDS'), grabVar('PLAT_LABEL'), grabVar('PLAT_PACE'), grabVar('CAP_LEN'),
  html.match(/var SPEC_VALUE_MAX=[^\n]*\n/)[0],
  html.match(/var CAP_LEN_CEIL=[^\n]*\n/)[0],
  grab('capLenOf'),
  'function resOverlay(){return ""}',
  'function pickedText(){return ""}',
  grab('materialHits'), grab('materialsIn'), grab('specValueClip'), grab('specsText'), grab('materialLine'),
  'var __dp="own";',
  'function effDplat(mode){return __dp}',
  'var store={get:function(){return 0},set:function(){return true}};',
  /* ملفات الأوضاع وقواميس ١٧ ديسمبر ٢٠٢٦ (بنود ٢٥٨–٢٥٩) */
  grabVar('MODE_PROFILES'), grabVar('AFF_BASE_TAGS'), grabVar('DIVERSE_HOOK_PATTERNS'),
  grabVar('KITCHEN_WORDS'), grab('seoKeywordGroup'), grabVar('HASH_RULE_TEXT'), grab('hashTagCount'),
  html.match(/var FURN_SEG_NO_INVENT=[^\n]*\n/)[0],
  html.match(/var FURN_WHOLESALE_SEGMENTS=[^\n]*\n/)[0],
  html.match(/var modeProfileCompare=[^\n]*\n/)[0],
  html.match(/var modeProfileFurniture=[^\n]*\n/)[0],
  grab('currentProfile'), grab('profileGuidance'),
  /* ٢٤ ديسمبر ٢٠٢٦ (بند ٣): محرك الهوكات — زوايا البيع، الدوران، الافتتاحيات الممنوعة، وأمثلة البنوك */
  grabVar('HOOK_ANGLES'),
  html.match(/var HOOK_ANGLE_KEY=[^\n]*\n/)[0],
  html.match(/var LAST_HOOK_ANGLE=[^\n]*\n/)[0],
  html.match(/var HOOK_RECENT=[^\n]*\n/)[0],
  html.match(/var FURN_HOOKS_SRC=\{[\s\S]*?\n\};\n/)[0],
  html.match(/var FURN_HOOKS=\(function\(\)\{[\s\S]*?\}\)\(\);\n/)[0],
  html.match(/var AFF_HOOKS=hookPairs\('[^\n]*\n/)[0],
  html.match(/var CMP_HOOKS=hookPairs\('[^\n]*\n/)[0],
  'function resLoad(){return {accepted:{}}}',
  grab('resDate'), grab('rsActiveNow'), grab('rsBankOverrides'), grab('withHookOverrides'),
  grab('hookPairs'), grab('hookBankFor'), grab('pickBankHooks'), grab('markHooksUsed'),
  grab('hookAngleNext'), grab('hookRecentOpenings'), grab('cleanOnScreenHook'),
  grab('insBlock'), grab('tplBlock'), grab('hardRules'), grab('platBlock'), grab('buildPrompt'),
].join('\n');

const factory = new Function(SRC + '\nreturn {buildPrompt:buildPrompt,specValueClip:specValueClip,SPEC_VALUE_MAX:SPEC_VALUE_MAX,capLenOf:capLenOf,CAP_LEN:CAP_LEN,materialHits:materialHits,materialsIn:materialsIn,specsText:specsText,materialLine:materialLine,setDp:function(d){__dp=d},INS_GENERAL:INS_GENERAL,INS_FURNITURE:INS_FURNITURE,INS_AFFILIATE:INS_AFFILIATE,HARD_RULES:HARD_RULES,TPL_PLAT:TPL_PLAT,TPL_PLAT_PRICE:TPL_PLAT_PRICE,hardRules:hardRules,HASH_TAGS_AFF:HASH_TAGS_AFF,HASH_TAGS_FURN:HASH_TAGS_FURN,MODE_PROFILES:MODE_PROFILES,AFF_BASE_TAGS:AFF_BASE_TAGS,DIVERSE_HOOK_PATTERNS:DIVERSE_HOOK_PATTERNS,FURN_WHOLESALE_SEGMENTS:FURN_WHOLESALE_SEGMENTS};');
export const api = factory();

export function buildPromptFor(ptp, opt) {
  opt = opt || {};
  api.setDp(opt.dp || 'own');
  const s = { key: 'k', noon: opt.noon || '', amz: '', jumia: '', noonTpl: '' };
  return api.buildPrompt(opt.product || 'طقم بطانية قطن 4 قطع', opt.offers || 'خامة قطن، 4 قطع، مقاس 200×220', s,
    opt.aff || '', opt.buyer || { main_trigger: 'التوفير' }, opt.mode || 'single', ptp,
    opt.rate == null ? 1 : opt.rate, opt.secs == null ? 0 : opt.secs, opt.picked || null, opt.noticeWords == null ? 0 : opt.noticeWords, opt.platform || 'auto', opt.profile || null, opt.cond || null);
}
export { html };
export { api as promptApi };
