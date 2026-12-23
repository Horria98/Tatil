import { S, cat, placesOn, hasEntries, getPhoto, putPhoto, setDate, removePlace, dropPhotos, putTrips, blank, X, loadTrip, save, ratesFor } from './store.js';
import { isDate, safeUrl, norm, uid, PRE, addDays, readMapPaste } from './util.js';
import { CUR_OF } from './countries.js';

const toData = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
const fromData = s => {
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(s || ''); if (!m) return null;
  const bin = atob(m[2]), a = new Uint8Array(bin.length); for (let i = 0; i < a.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: m[1] });
};
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';

/* ---------- تصدير الأماكن فقط: بلا تقييم أو ملاحظات أو صور شخصية أو مصاريف ---------- */
export async function buildSchedule(dates, withCovers) {
  const used = new Set(), days = [];
  for (const date of dates) {
    const places = [];
    for (const p of placesOn(date)) {
      used.add(p.cat);
      const o = { id: p.id, name: p.name, cat: p.cat, url: p.url, info: p.info };
      if (withCovers && p.cover) { const b = await getPhoto(p.cover.id); if (b) o.cover = { data: await toData(b), credit: p.cover.credit || '' }; }
      places.push(o);
    }
    days.push({ date, title: S.days[date]?.title || '', places });
  }
  return { app: 'tatil', type: 'schedule', v: 1, trip: { start: dates[0], end: dates.at(-1), country: S.trip.country, name: S.trip.name || '' }, cats: S.cats.filter(c => used.has(c.id)), days };
}
export const toCode = o => { const b = new TextEncoder().encode(JSON.stringify(o)); let s = ''; b.forEach(x => s += String.fromCharCode(x)); return 'TATIL1:' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

/* ---------- قائمة مكتوبة: «اليوم 1 - إسطنبول» ثم «الاسم | التصنيف | الرابط» ---------- */
const ALIAS = { food: 'مطاعم restaurant restoran food', cafe: 'كافيهات كافي كوفي مقهى مقاهي قهوة cafe coffee kafe', hotel: 'فنادق اوتيل hotel otel', museum: 'متاحف museum müze', landmark: 'معالم مسجد جامع landmark', nature: 'حديقة منتزه nature park', shop: 'مول سوق shopping mall', other: 'اخرى other' };
const key = s => norm(s).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^ال(?=.{3})/, '');
function findCat(t) {
  const k = key(t); if (!k) return null;
  const own = S.cats.find(c => key(c.name) === k); if (own) return own.id;
  const id = Object.keys(ALIAS).find(i => ALIAS[i].split(' ').some(w => key(w) === k)); return id && S.cats.some(c => c.id === id) ? id : null;
}
const DAY = /^(?:ال)?(?:يوم|day)\s*:?\s*(\d{1,2})(?!\d)\s*(?:[-–—:،,|(]+\s*(.*?)\)?)?\s*:?$/i;
export const looksLikeList = t => digits(t).split(/\r?\n/).some(l => DAY.test(tidy(l)));
const digits = t => String(t).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632);
const tidy = l => l.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069*]/g, '').trim();
export function readList(text) {
  if (!S.trip) throw Error('يلزم إنشاء الجدول أولاً: الدولة والتواريخ ثم «بدء الرحلة»، وبعدها لصق القائمة من الإعدادات');
  const days = new Map(), noCat = []; let day = null, last = null;
  for (const raw of String(text).slice(0, 200000).split(/\r?\n/)) {
    const line = tidy(raw); if (!line) continue;
    const h = DAY.exec(digits(line));
    if (h) {
      const n = +h[1], date = addDays(S.trip.start, n - 1);
      if (n < 1 || date > S.trip.end) throw Error(`اليوم ${n} خارج أيام رحلتك`);
      if (!days.has(date)) days.set(date, { date, title: '', places: [] });
      day = days.get(date); if (h[2]) day.title = h[2].trim().slice(0, 60); last = null; continue;
    }
    if (!day) throw Error(`سطر قبل عنوان أول يوم: ${line.slice(0, 60)}`);
    const bits = line.replace(/^(?:[-•–]|\d{1,2}[.)])\s+/, '').split(/[|｜]/).map(x => x.trim()).filter(Boolean); if (!bits.length) continue;
    const at = bits.findIndex(b => /https?:\/\//i.test(b)); let url = '', extra = '';
    if (at >= 0) { const r = readMapPaste(bits[at]); url = r.url; extra = bits[at].replace(/https?:\/\/\S+/, '').trim(); bits.splice(at, 1, ...(extra ? [extra] : [])); if (!bits.length && last && !last.url) { last.url = url; continue; } if (!bits.length && r.name) bits.push(r.name); }
    if (!bits.length) throw Error(`رابط بدون اسم مكان: ${url.slice(0, 60)}`);
    const name = bits[0].slice(0, 120), cat = bits.slice(1).map(findCat).find(Boolean);
    last = { id: uid(), name, cat, url: url || undefined, info: undefined, cover: null };
    if (!cat) noCat.push(name + (bits[1] ? ` (${bits[1]})` : ''));
    day.places.push(last);
  }
  const out = [...days.values()].filter(d => d.places.length || d.title);
  if (!out.length) throw Error('لا توجد أماكن في القائمة');
  return { type: 'schedule', list: true, noCat, trip: null, cats: [], days: out };
}

export function readText(text) {
  let o; const m = /TATIL1:([\w-]+)/.exec(text);
  try {
    if (m) { const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')); o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))); }
    else o = JSON.parse(text);
  } catch { throw Error('الملف أو النص غير مكتمل، أو ليس من tatil'); }
  if (o?.app !== 'tatil') throw Error('هذا الملف ليس من تطبيق tatil');
  if (o.v !== 1 && !(o.v === 2 && o.type === 'backup')) throw Error('الملف من نسخة أحدث من التطبيق. حدّث التطبيق ثم أعد المحاولة');
  if (o.type === 'backup') return o;
  if (o.type !== 'schedule' || !Array.isArray(o.days)) throw Error('نوع الملف غير معروف');
  return clean(o);
}
const cleanCat = c => ({ id: str(c?.id, 60) || uid(), name: str(c?.name, 40).trim() || 'أخرى', color: /^#[0-9a-f]{6}$/i.test(c?.color) ? c.color : '#53636f', icon: str(c?.icon, 20) || 'star', auto: !!c?.auto });
function clean(o) {
  const seen = new Set();
  const days = o.days.filter(d => isDate(d?.date)).slice(0, 120).map(d => ({
    date: d.date, title: str(d.title, 60),
    places: (Array.isArray(d.places) ? d.places : []).slice(0, 200).map(p => ({
      id: str(p?.id, 60) || uid(), name: str(p?.name, 120).trim(), cat: str(p?.cat, 60), url: safeUrl(p?.url), info: str(p?.info, 2000),
      cover: p?.cover && fromData(p.cover.data) ? { blob: fromData(p.cover.data), credit: safeUrl(p.cover.credit) } : null,
    })).filter(p => p.name && !seen.has(p.id) && seen.add(p.id)),
  }));
  if (!days.length) throw Error('لا توجد أيام في هذا الملف');
  const t = o.trip;
  return { type: 'schedule', trip: t && isDate(t.start) && isDate(t.end) && t.start <= t.end ? { start: t.start, end: t.end, country: CUR_OF[t.country] ? t.country : 'TR', name: str(t.name, 40) } : null, cats: (Array.isArray(o.cats) ? o.cats : []).slice(0, 60).map(cleanCat), days };
}

const findLocal = (inc, date) => S.places.find(p => p.id === inc.id) || S.places.find(p => p.date === date && norm(p.name) === norm(inc.name));

/* ماذا سيتغير في يوم واحد قبل التطبيق */
export function previewDay(day) {
  const matched = new Set(); const names = []; let added = 0, updated = 0;
  for (const p of day.places) { const l = findLocal(p, day.date); if (l && !matched.has(l)) { matched.add(l); updated++; } else { added++; names.push(p.name); } }
  const rest = placesOn(day.date).filter(p => !matched.has(p));
  return { added, updated, names, removed: rest.filter(p => !hasEntries(p)), kept: rest.filter(hasEntries) };
}

export async function applySchedule(file, dates) {
  const catMap = {};
  const mapCat = id => {
    if (catMap[id]) return catMap[id];
    const inc = file.cats.find(c => c.id === id);
    let l = S.cats.find(c => c.id === id) || (inc && S.cats.find(c => norm(c.name) === norm(inc.name)));
    if (!l && inc) S.cats.push(l = inc);
    return catMap[id] = (l || S.cats.find(c => c.id === 'other') || S.cats[0]).id;
  };
  const days = file.days.filter(d => dates.includes(d.date));
  const incomingIds = new Set(days.flatMap(d => d.places.map(p => p.id)));
  for (const day of days) {
    const order = [];
    for (const inc of day.places) {
      let p = findLocal(inc, day.date);
      if (p && order.includes(p)) p = null;
      if (!p) { p = { id: inc.id, date: day.date, rating: null, notes: '', photos: [], cover: null }; S.places.push(p); }
      else if (p.id !== inc.id) { for (const e of S.expenses) if (e.placeId === p.id) e.placeId = inc.id; p.id = inc.id; }
      setDate(p, day.date);
      /* القائمة المكتوبة قد لا تذكر الرابط أو التصنيف، فلا تمسح الموجود */
      Object.assign(p, { name: inc.name, cat: inc.cat || !p.cat ? mapCat(inc.cat) : p.cat, url: inc.url ?? p.url ?? '', info: inc.info ?? p.info ?? '' });
      if (inc.cover) { const old = p.cover?.id; p.cover = { id: await putPhoto(inc.cover.blob), credit: inc.cover.credit }; await dropPhotos([old]); }
      order.push(p);
    }
    const rest = placesOn(day.date).filter(p => !order.includes(p));
    for (const p of rest) if (!hasEntries(p) && !incomingIds.has(p.id)) await removePlace(p);
    const tail = placesOn(day.date).filter(p => !order.includes(p));
    S.places = [...S.places.filter(p => p.date !== day.date), ...order, ...tail];
    S.days[day.date] = { title: day.title || (file.list && S.days[day.date]?.title) || '' };
  }
}

/* ---------- نسخة احتياطية كاملة ---------- */
export async function buildBackup() {
  await save(); const trips = []; for (const t of X.trips) trips.push({ id: t.id, state: { ...await loadTrip(t.id), weather: undefined } });
  const parts = [`{"app":"tatil","type":"backup","v":2,"at":"${new Date().toISOString()}","active":${JSON.stringify(X.active)},"trips":${JSON.stringify(trips)},"photos":[`];
  const ids = trips.flatMap(t => t.state.places).flatMap(p => [...p.photos, p.cover?.id]).filter(Boolean); let first = true;
  for (const id of ids) { const b = await getPhoto(id); if (!b) continue; parts.push((first ? '' : ',') + JSON.stringify([id, await toData(b)])); first = false; }
  parts.push(']}');
  return new Blob(parts, { type: 'application/json' });
}
/* نسخ الإصدار الأول فيها رحلة واحدة، هي نفسها التي صارت t1 */
const rawTrips = o => o.v === 2 ? (Array.isArray(o.trips) ? o.trips : []) : [{ id: 't1', state: o.state }];
export function readBackup(o) {
  const photos = (Array.isArray(o.photos) ? o.photos : []).map(x => [str(x?.[0], 60), fromData(x?.[1])]).filter(x => x[0] && x[1]), has = new Set(photos.map(x => x[0]));
  const trips = rawTrips(o).map(t => ({ id: str(t?.id, 60), state: cleanState(t?.state, has, o.at) })).filter(t => t.id);
  if (!trips.length) throw Error('النسخة الاحتياطية غير مكتملة');
  return { trips, photos, active: o.active };
}
export const restoreBackup = b => putTrips(b.trips, b.photos, b.active);
function cleanState(s, has, at) {
  if (!s || !Array.isArray(s.places) || !Array.isArray(s.expenses) || !Array.isArray(s.cats) || !s.cats.length || !isDate(s.trip?.start) || !isDate(s.trip?.end)) throw Error('النسخة الاحتياطية غير مكتملة');
  const country = CUR_OF[s.trip.country] ? s.trip.country : 'TR', cur = CUR_OF[country], b = blank(cur);
  const places = s.places.filter(p => p && isDate(p.date) && str(p.name, 120)).map(p => ({
    id: str(p.id, 60), date: p.date, name: str(p.name, 120), cat: str(p.cat, 60), url: safeUrl(p.url), info: str(p.info, 2000), notes: str(p.notes, 20000),
    rating: Number.isInteger(p.rating) && p.rating >= 1 && p.rating <= 10 ? p.rating : null, photos: (p.photos || []).filter(i => has.has(i)).slice(0, 5),
    cover: p.cover && has.has(p.cover.id) ? { id: p.cover.id, credit: safeUrl(p.cover.credit) } : null, wiki: !!p.wiki,
  }));
  const ids = new Set(places.map(p => p.id)), okCur = c => [cur, 'USD', 'SAR'].includes(c);
  const expenses = s.expenses.filter(e => e && Number.isFinite(e.amount) && okCur(e.cur) && (e.date === PRE || isDate(e.date))).map(e => ({
    id: str(e.id, 60) || uid(), date: e.date, placeId: ids.has(e.placeId) ? e.placeId : null, title: str(e.title, 120), amount: e.amount, cur: e.cur, cat: str(e.cat, 60) || null }));
  const days = {}; for (const [d, v] of Object.entries(s.days || {})) if (isDate(d)) days[d] = { title: str(v?.title, 60) };
  const r = s.rates || {};
  return { ...b, trip: { start: s.trip.start, end: s.trip.end, country, cur, name: str(s.trip.name, 40) }, days, cats: s.cats.map(cleanCat), places, expenses,
    rates: r[cur] > 0 && r.SAR > 0 ? { [cur]: +r[cur], SAR: +r.SAR, USD: 1, at: str(r.at, 40), manual: !!r.manual } : ratesFor(cur), ui: { cur: okCur(s.ui?.cur) ? s.ui.cur : cur, lastBackup: str(at, 40) } };
}
