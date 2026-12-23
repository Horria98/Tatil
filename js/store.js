import { uid } from './util.js';

export const DEFAULT_CATS = [
  { id: 'food', name: 'مطعم', color: '#c23b27', icon: 'food', auto: false },
  { id: 'cafe', name: 'كافيه', color: '#8a5434', icon: 'cafe', auto: false },
  { id: 'hotel', name: 'فندق', color: '#234fa8', icon: 'hotel', auto: false },
  { id: 'museum', name: 'متحف', color: '#6c4a9c', icon: 'museum', auto: true },
  { id: 'landmark', name: 'معلم', color: '#0b7f88', icon: 'landmark', auto: true },
  { id: 'nature', name: 'طبيعة', color: '#3a7a48', icon: 'nature', auto: true },
  { id: 'shop', name: 'تسوق', color: '#b2356b', icon: 'shop', auto: false },
  { id: 'other', name: 'أخرى', color: '#53636f', icon: 'star', auto: false },
];
export const blank = () => ({
  v: 1, trip: null, days: {}, cats: structuredClone(DEFAULT_CATS), places: [], expenses: [],
  rates: { USD: 1, SAR: 3.75, TRY: 51.49, at: '2026-12-22T00:00:00Z', manual: false },
  ui: { cur: 'TRY', lastBackup: null },
});

export let S = blank();
export let persistent = true;
let db = null;
const mem = new Map();
const wrap = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });

export async function open() {
  try {
    const r = indexedDB.open('tatil', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos'); };
    db = await wrap(r);
    const saved = await wrap(db.transaction('kv').objectStore('kv').get('state'));
    if (saved) { const b = blank(); S = { ...b, ...saved, rates: { ...b.rates, ...saved.rates }, ui: { ...b.ui, ...saved.ui } }; }
    navigator.storage?.persist?.().catch(() => { });
  } catch (e) { console.warn(e); db = null; persistent = false; }
}

let onFail = () => { };
export const onSaveError = f => onFail = f;
export async function save() {
  if (!db) return;
  try {
    const t = db.transaction('kv', 'readwrite');
    t.objectStore('kv').put(JSON.parse(JSON.stringify(S)), 'state');
    await done(t);
  } catch (e) { console.error(e); onFail(e); }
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
/* استبدال كامل من نسخة احتياطية: عملية واحدة، فلا يضيع القديم لو فشلت */
export async function replaceAll(state, photos) {
  if (db) {
    const t = db.transaction(['kv', 'photos'], 'readwrite');
    t.objectStore('photos').clear();
    for (const [id, b] of photos) t.objectStore('photos').put(b, id);
    t.objectStore('kv').put(state, 'state');
    await done(t);
  } else { mem.clear(); photos.forEach(([i, b]) => mem.set(i, b)); }
  S = state;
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
