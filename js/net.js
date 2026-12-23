import { S, cat, putPhoto, save } from './store.js';
import { norm } from './util.js';

const get = async (u, ms = 9000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(t); } };

/* ---------- أسعار الصرف ---------- */
export async function refreshRates(force) {
  if (!force && (S.rates.manual || Date.now() - Date.parse(S.rates.at) < 6 * 36e5)) return false;
  let r = null;
  try { const j = await get('https://open.er-api.com/v6/latest/USD'); r = { TRY: j.rates.TRY, SAR: j.rates.SAR }; }
  catch { const j = await get('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json'); r = { TRY: j.usd.try, SAR: j.usd.sar }; }
  if (!(r.TRY > 0 && r.SAR > 0)) throw Error('rates');
  S.rates = { USD: 1, ...r, at: new Date().toISOString(), manual: false }; await save(); return true;
}

/* ---------- صور ويكيبيديا ---------- */
export async function wikiSearch(q) {
  const run = async lang => {
    const j = await get(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=8&gsrsearch=${encodeURIComponent(q)}&prop=pageimages&piprop=thumbnail&pithumbsize=800&pilimit=8`);
    return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).filter(p => p.thumbnail && !/\.svg/i.test(p.thumbnail.source))
      .map(p => ({ title: p.title, src: p.thumbnail.source, page: `https://${lang}.wikipedia.org/?curid=${p.pageid}` }));
  };
  const a = await run('en'); return a.length ? a : run('tr');
}
export async function takeWiki(p, hit) {
  const r = await fetch(hit.src); if (!r.ok) throw Error(r.status);
  const b = await r.blob(); if (!b.type.startsWith('image/')) throw Error('type');
  return { id: await putPhoto(b), credit: hit.page };
}
/* لا تُقبل صورة تلقائياً إلا إذا تطابق عنوان الصفحة مع الاسم */
export function sameThing(name, title) {
  const a = norm(name).split(' ').filter(w => w.length > 2), b = norm(title.replace(/\(.*\)/, '')).split(' ').filter(w => w.length > 2);
  if (!a.length || !b.length) return false;
  const hit = b.filter(w => a.includes(w)).length;
  return hit === b.length ? hit >= Math.min(2, a.length) : hit / b.length >= .6 && hit >= 2;
}
let busy = false;
export async function autoCovers(onEach) {
  if (busy || !navigator.onLine) return; busy = true;
  try {
    for (const p of [...S.places]) {
      if (p.cover || p.wiki || !cat(p.cat).auto) continue;
      const name = p.name, hits = await wikiSearch(name);
      const hit = hits.find(h => sameThing(name, h.title));
      const cover = hit ? await takeWiki(p, hit) : null;
      if (!S.places.includes(p) || p.cover) continue;
      p.wiki = true; if (cover) p.cover = cover; await save(); if (cover) onEach();
    }
  } catch { /* بدون إنترنت: يعاد لاحقاً */ } finally { busy = false; }
}

/* ---------- الطقس (Open-Meteo) ---------- */
/* الإحداثيات تُقرّب إلى نحو كيلومتر قبل الإرسال */
const locate = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok({ lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2) }), no, { timeout: 12000, maximumAge: 6e5 }) : no(Error('geo')));
const finite = (...a) => a.every(Number.isFinite);
export async function loadWeather(spot) {
  const at = spot.mode === 'gps' ? { mode: 'gps', name: '', ...await locate() } : { mode: 'city', name: spot.name, lat: spot.lat, lon: spot.lon };
  const j = await get(`https://api.open-meteo.com/v1/forecast?latitude=${at.lat}&longitude=${at.lon}&current=temperature_2m,apparent_temperature,weather_code,is_day&hourly=precipitation_probability&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1`);
  const c = j.current, hour = c.time.slice(0, 13);
  /* احتمال الهطول من الساعة الحالية حتى نهاية اليوم، لا الساعات التي مضت */
  const rest = j.hourly.time.map((t, i) => t.slice(0, 13) >= hour ? j.hourly.precipitation_probability[i] : null).filter(Number.isFinite);
  const w = { ...at, now: c.temperature_2m, feels: c.apparent_temperature, code: c.weather_code, day: c.is_day === 1, max: j.daily.temperature_2m_max[0], min: j.daily.temperature_2m_min[0], rain: rest.length ? Math.max(...rest) : null, at: new Date().toISOString() };
  if (!finite(w.now, w.feels, w.max, w.min)) throw Error('weather');
  S.weather = w; await save();
}
export async function findCity(q) {
  const j = await get(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=ar&name=${encodeURIComponent(q)}`);
  return (j.results || []).filter(r => finite(r.latitude, r.longitude)).map(r => ({ mode: 'city', name: String(r.name), sub: [r.admin1, r.country].filter(Boolean).join('، '), lat: +r.latitude.toFixed(2), lon: +r.longitude.toFixed(2) }));
}
