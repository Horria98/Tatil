import { curName, DEC3, countryEn } from './countries.js';
export const uid = () => crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MO = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const PRE = 'pre'; // مصاريف قبل الرحلة
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(parse(s)) === s;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
export const range = (a, b) => { const out = []; for (let d = a; d <= b && out.length < 120; d = addDays(d, 1)) out.push(d); return out; };
export const weekday = s => WD[parse(s).getDay()];
export const dm = s => { const d = parse(s); return `${d.getDate()} ${MO[d.getMonth()]}`; };
export const fullDate = s => s === PRE ? 'قبل الرحلة' : `${weekday(s)} ${dm(s)}`;

/* يقبل: 1250 / 1,250 / 1.250,50 / ١٢٥٠٫٥ */
export function parseAmount(raw, cur) {
  let s = String(raw ?? '').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776)
    .replace(/٫/g, '.').replace(/٬/g, ',').replace(/،/g, ',').replace(/\s/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return NaN;
  const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  if (last >= 0) {
    const sep = s[last], tail = s.length - last - 1, many = s.split(sep).length > 2, both = s.includes('.') && s.includes(',');
    const thousands = !both && (many || (tail === 3 && !(sep === '.' && DEC3.includes(cur))));
    s = thousands ? s.replace(/[.,]/g, '') : s.slice(0, last).replace(/[.,]/g, '') + '.' + s.slice(last + 1);
  }
  const n = Number(s);
  return Number.isFinite(n) && n < 1e12 ? Math.round(n * 1000) / 1000 : NaN;
}

const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }), nf3 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 }), nfr = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4 });
export const num = (n, c) => (DEC3.includes(c) ? nf3 : nf).format(n);
const rate = n => n < 10 ? nfr.format(n) : nf.format(n);
/* نص المبلغ، واتجاه كتابته */
export const amount = (n, c) => c === 'USD' ? '$' + num(n) : c === 'TRY' ? num(n) + ' ₺' : `${num(n, c)} ${curName(c)}`;
export const curDir = c => c === 'USD' || c === 'TRY' ? 'ltr' : 'rtl';
export const rateLine = (r, c) => c === 'USD' || c === 'SAR' ? `الدولار = ${rate(r.SAR)} ريال` : `الدولار = ${rate(r[c])} ${curName(c)}، والريال = ${rate(r[c] / r.SAR)} ${curName(c)}`;
export const money = (n, c) => `<bdi dir="${curDir(c)}">${esc(amount(n, c))}</bdi>`;
/* rates: عدد الوحدات مقابل دولار واحد */
export const convert = (n, from, to, rates) => from === to ? n : n / rates[from] * rates[to];

export const safeUrl = u => { try { const x = new URL(String(u).trim()); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
export const mapUrl = (p, dayTitle, country) => p.url || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([p.name, dayTitle, countryEn(country)].filter(Boolean).join(' '));
/* نص المشاركة من قوقل ماب: قد يحوي اسماً ثم رابطاً، أو رابطاً كاملاً فيه الاسم */
export function readMapPaste(text) {
  const m = String(text).match(/https?:\/\/\S+/); if (!m) return { url: '', name: '' };
  let name = String(text).slice(0, m.index).trim().split('\n')[0] || '';
  const p = m[0].match(/\/maps\/place\/([^/@?]+)/);
  if (!name && p) try { name = decodeURIComponent(p[1].replace(/\+/g, ' ')); } catch { }
  return { url: safeUrl(m[0]), name: name.slice(0, 120) };
}
export const norm = s => String(s).toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/* توحيد الكلمة العربية للمقارنة: الهمزات والتاء المربوطة وأل التعريف */
export const key = s => norm(s).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^ال(?=.{3})/, '');
const pairs = w => { const o = []; for (let i = 0; i < w.length - 1; i++) o.push(w.slice(i, i + 2)); return o; };
const alike = (a, b) => { const x = pairs(a), y = pairs(b); return x.length && y.length ? 2 * x.filter(p => y.includes(p)).length / (x.length + y.length) : 0; };
/* بحث في [id, كلمات]: المطابق أولاً، وإن لم يوجد فالأقرب شكلاً. exact: بدون الأقرب */
export function search(list, q, exact) {
  const ws = String(q).trim().split(/\s+/).map(key).filter(w => w.length > 1); if (!ws.length) return [];
  const score = f => list.map(([id, k]) => { const ks = `${k} ${id.replace(/-/g, ' ')}`.split(' ').map(key); return [id, Math.max(...ws.map(w => Math.max(...ks.map((x, i) => f(w, x) - i / 100))))]; }).filter(x => x[1] > .3).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const hit = score((w, x) => x === w ? 3 : x.startsWith(w) ? 2 : w.length > 2 && x.includes(w) ? 1 : x.length > 2 && w.startsWith(x) ? .9 : 0);
  return hit.length || exact ? hit : score((w, x) => { const a = alike(w, x); return a >= .4 ? a : 0; }).slice(0, 12);
}
