import { uid, key } from './util.js';
import { CUR_OF, RATES0, countryName } from './countries.js';

export const DEFAULT_CATS = [
  { id: 'food', name: 'مطعم', color: '#c23b27', icon: 'food', auto: false },
  { id: 'cafe', name: 'كافيه', color: '#8a5434', icon: 'cafe', auto: false },
  { id: 'hotel', name: 'فندق', color: '#234fa8', icon: 'hotel', auto: false },
  { id: 'airport', name: 'المطار', color: '#1c6fb5', icon: 'plane', auto: false },
  { id: 'museum', name: 'متحف', color: '#6c4a9c', icon: 'museum', auto: true },
  { id: 'landmark', name: 'معلم', color: '#0b7f88', icon: 'landmark', auto: true },
  { id: 'nature', name: 'طبيعة', color: '#3a7a48', icon: 'nature', auto: true },
  { id: 'shop', name: 'تسوق', color: '#b2356b', icon: 'shop', auto: false },
  { id: 'other', name: 'أخرى', color: '#53636f', icon: 'star', auto: false },
];
/* العملة المحلية للرحلة، ثم الريال والدولار دائماً */
export const ratesFor = cur => ({ USD: 1, SAR: 3.75, [cur]: RATES0[cur], at: '2026-12-22T00:00:00Z', manual: false });
export const blank = (cur = 'TRY') => ({
  v: 1, air: true, trip: null, days: {}, cats: structuredClone(DEFAULT_CATS), places: [], expenses: [],
  rates: ratesFor(cur), ui: { cur, lastBackup: null },
});
export const curs = () => [...new Set([S.trip.cur, 'SAR', 'USD'])];
/* الرحلات المحفوظة قبل تعدد الرحلات كانت كلها لتركيا */
const upgrade = s => {
  if (s.trip && !CUR_OF[s.trip.country]) Object.assign(s.trip, { country: 'TR', cur: 'TRY' });
  /* تصنيف المطار يُضاف مرة واحدة للرحلات السابقة، ولا يرجع إن حُذف */
  if (!s.air) {
    s.air = true; const c = DEFAULT_CATS.find(x => x.id === 'airport');
    if (Array.isArray(s.cats) && !s.cats.some(x => x.id === c.id || key(x.name) === key(c.name))) { const i = s.cats.findIndex(x => x.id === 'other'); s.cats.splice(i < 0 ? s.cats.length : i, 0, { ...c }); }
  }
  const b = blank(s.trip?.cur); return { ...b, ...s, rates: { ...b.rates, ...s.rates }, ui: { ...b.ui, ...s.ui } };
};
export const tripName = t => t.name || countryName(t.country);

export let S = blank();
export let persistent = true;
let db = null;
const mem = new Map();
const wrap = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });

/* فهرس الرحلات. كل رحلة محفوظة بمفتاح مستقل: s:<id> */
export let X = { active: null, trips: [] };
const states = new Map(); // عند منع التخزين فقط
const clone = o => JSON.parse(JSON.stringify(o));
const metaOf = (id, s) => ({ id, name: s.trip.name || '', country: s.trip.country, start: s.trip.start, end: s.trip.end });
const kv = k => wrap(db.transaction('kv').objectStore('kv').get(k));

export async function open() {
  try {
    const r = indexedDB.open('tatil', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos'); };
    db = await wrap(r);
    const idx = await kv('index');
    if (idx) { X = idx; const s = X.active && await kv('s:' + X.active); if (s) S = upgrade(s); }
    else {
      const old = await kv('state');
      /* المفتاح القديم يبقى كما هو نسخة أمان */
      if (old?.trip) { S = upgrade(old); X = { active: 't1', trips: [] }; await write(); }
    }
    navigator.storage?.persist?.().catch(() => { });
  } catch (e) { console.warn(e); db = null; persistent = false; }
}

let onFail = () => { };
export const onSaveError = f => onFail = f;
async function write() {
  if (!X.active) return;
  const m = metaOf(X.active, S), i = X.trips.findIndex(t => t.id === m.id); if (i < 0) X.trips.push(m); else X.trips[i] = m;
  if (!db) return void states.set(X.active, S);
  const t = db.transaction('kv', 'readwrite'), o = t.objectStore('kv');
  o.put(clone(S), 's:' + X.active); o.put(clone(X), 'index'); await done(t);
}
export async function save() { try { await write(); return true; } catch (e) { console.error(e); onFail(e); return false; } }

/* ---------- الرحلات ---------- */
export const loadTrip = async id => id === X.active ? S : db ? upgrade(await kv('s:' + id)) : states.get(id);
export async function switchTrip(id) {
  if (id === X.active) return; if (X.active && !await save()) throw Error('save');
  const w = S.weather, s = await loadTrip(id); if (!s) throw Error('missing'); if (w) s.weather = w;
  S = s; X.active = id; await write();
}
export async function createTrip({ name = '', country, start, end }) {
  if (X.active && !await save()) throw Error('save');
  const cur = CUR_OF[country], s = blank(cur), prev = X.active, old = S;
  if (S.trip) { s.cats = clone(S.cats); s.air = S.air; if (S.weather) s.weather = S.weather; }
  s.trip = { name, country, cur, start, end }; S = s; X.active = uid();
  try { await write(); } catch (e) { X.trips = X.trips.filter(t => t.id !== X.active); X.active = prev; S = old; throw e; }
}
const photosOf = s => s.places.flatMap(p => [...p.photos, p.cover?.id]).filter(Boolean);
export async function deleteTrip(id) {
  const s = await loadTrip(id), ids = photosOf(s), w = S.weather, trips = X.trips.filter(t => t.id !== id), next = trips.at(-1)?.id || null;
  const ns = X.active !== id ? S : next ? await loadTrip(next) : blank(); if (w && ns !== S) ns.weather = w;
  const nx = { active: X.active !== id ? X.active : next, trips };
  if (db) {
    const t = db.transaction(['kv', 'photos'], 'readwrite'), o = t.objectStore('kv');
    o.delete('s:' + id); if (id === 't1') o.delete('state'); o.put(nx, 'index'); ids.forEach(i => t.objectStore('photos').delete(i)); await done(t);
  } else { states.delete(id); ids.forEach(i => mem.delete(i)); }
  X = nx; S = ns;
}
/* تغيير الدولة: الأسعار تتبع العملة الجديدة */
export function setCountry(country) {
  const cur = CUR_OF[country]; if (cur !== S.trip.cur) { S.rates = ratesFor(cur); S.ui.cur = cur; } S.trip.country = country; S.trip.cur = cur;
}

export async function putPhoto(blob, id = uid()) {
  if (!db) { mem.set(id, blob); return id; }
  const t = db.transaction('photos', 'readwrite'); t.objectStore('photos').put(blob, id); await done(t); return id;
}
export const getPhoto = async id => db ? wrap(db.transaction('photos').objectStore('photos').get(id)) : mem.get(id);
export async function dropPhotos(ids) {
  ids = ids.filter(Boolean); if (!ids.length) return;
  if (!db) return ids.forEach(i => mem.delete(i));
  const t = db.transaction('photos', 'readwrite'); ids.forEach(i => t.objectStore('photos').delete(i)); await done(t);
}
/* استعادة رحلات من نسخة احتياطية: الرحلة نفسها تُستبدل، والجديدة تُضاف، والبقية لا تُمس. عملية واحدة، فلا يضيع القديم لو فشلت */
export async function putTrips(list, photos, active) {
  if (X.active) await write();
  const have = new Set(photos.map(p => p[0])), stale = [];
  for (const { id } of list) if (X.trips.some(t => t.id === id)) stale.push(...photosOf(await loadTrip(id)).filter(i => !have.has(i)));
  const trips = [...X.trips]; for (const { id, state } of list) { const m = metaOf(id, state), i = trips.findIndex(t => t.id === id); if (i < 0) trips.push(m); else trips[i] = m; }
  const nx = { active: list.some(l => l.id === active) ? active : list[0].id, trips };
  if (db) {
    const t = db.transaction(['kv', 'photos'], 'readwrite'), o = t.objectStore('kv'), p = t.objectStore('photos');
    stale.forEach(i => p.delete(i)); for (const [i, b] of photos) p.put(b, i); for (const { id, state } of list) o.put(state, 's:' + id); o.put(nx, 'index'); await done(t);
  } else { stale.forEach(i => mem.delete(i)); photos.forEach(([i, b]) => mem.set(i, b)); list.forEach(l => states.set(l.id, l.state)); }
  const w = S.weather; X = nx; S = upgrade(list.find(l => l.id === nx.active).state); if (w) S.weather = w;
}

/* ---------- قراءات وتعديلات ---------- */
export const cat = id => S.cats.find(c => c.id === id) || { id: '', name: 'بدون تصنيف', color: '#53636f', icon: 'star' };
export const place = id => S.places.find(p => p.id === id);
export const placesOn = d => S.places.filter(p => p.date === d);
export const placeExpenses = id => S.expenses.filter(e => e.placeId === id);
export const hasEntries = p => p.rating != null || !!p.notes || p.photos.length > 0 || placeExpenses(p.id).length > 0;
export const expenseCat = e => e.placeId ? place(e.placeId)?.cat : e.cat;
export const catUsed = id => S.places.filter(p => p.cat === id).length + S.expenses.filter(e => !e.placeId && e.cat === id).length;

/* المصاريف المسجلة في يوم المكان تنتقل معه، والمسجلة بتاريخ آخر تبقى */
export function setDate(p, date) {
  if (p.date === date) return;
  for (const e of S.expenses) if (e.placeId === p.id && e.date === p.date) e.date = date;
  p.date = date;
}
export function moveToEnd(p, date) {
  setDate(p, date);
  S.places.splice(S.places.indexOf(p), 1); S.places.push(p);
}
export function removePlace(p) {
  S.places = S.places.filter(x => x !== p);
  S.expenses = S.expenses.filter(e => e.placeId !== p.id);
  return dropPhotos([...p.photos, p.cover?.id]);
}
