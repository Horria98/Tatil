import * as st from './store.js';
import { S, X, save, curs, tripName, cat, place, placesOn, placeExpenses, hasEntries, expenseCat, catUsed, getPhoto, putPhoto, dropPhotos } from './store.js';
import { uid, esc, PRE, today, range, addDays, diffDays, weekday, dm, fullDate, parseAmount, num, money, rateLine, convert, mapUrl, readMapPaste, safeUrl, isDate, iso, search } from './util.js';
import { buildSchedule, toCode, readText, readList, looksLikeList, previewDay, applySchedule, buildBackup, readBackup, restoreBackup } from './share.js';
import { refreshRates, wikiSearch, takeWiki, autoCovers, loadWeather, findCity } from './net.js';
import { planPdf, moneyPdf } from './pdf.js';
import { curName, countryName, topCountries, allCountries, CUR_OF } from './countries.js';
import { ico, skyFor, COLORS } from './art.js';
import { PICK } from './icons.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const view = $('#view'), tabs = $('#tabs'), toastEl = $('#toast');
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let tab = 'plan', fPlan = '', fMoney = '', sortables = [], scrollY0 = {};

/* ---------- أدوات واجهة ---------- */
const urls = new Map();
async function photoUrl(id) { if (!urls.has(id)) { const b = await getPhoto(id); urls.set(id, b ? URL.createObjectURL(b) : ''); } return urls.get(id); }
function hydrate(root = document) { for (const im of $$('img[data-ph]', root)) { const id = im.dataset.ph; im.removeAttribute('data-ph'); photoUrl(id).then(u => u ? im.src = u : im.remove(), () => im.remove()); } }
const cover = (c, cv, extra = '', cls = '') => `<div class="cover ${cls}" style="--c:${esc(c.color)}">${ico(c.icon)}${cv ? `<img data-ph="${esc(cv.id)}" alt="">` : ''}${extra}</div>`;
let toastT;
function toast(msg, action, fn, ms = 3500) {
  toastEl.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
  if (action) $('button', toastEl).onclick = () => { toastEl.classList.remove('on'); fn(); };
  const top = $$('dialog[open]').pop(); (top || document.body).append(toastEl);
  requestAnimationFrame(() => toastEl.classList.add('on')); clearTimeout(toastT); if (ms) toastT = setTimeout(() => toastEl.classList.remove('on'), ms);
}
st.onSaveError(() => toast('لم يُحفظ آخر تغيير، مساحة الجهاز ممتلئة على الأغلب', 'إعادة المحاولة', save, 0));

function sheet(title, body, { cls = '', onClose, head = '' } = {}) {
  const d = document.createElement('dialog'); d.className = cls;
  d.innerHTML = `<div class="sh"><h2 class="nm">${esc(title)}</h2>${head}<button class="ib" data-close aria-label="إغلاق">${ico('x')}</button></div><div class="sb">${body}</div>`;
  document.body.append(d); d.showModal(); document.documentElement.classList.add('lock');
  $('[data-close]', d).onclick = () => d.close();
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { if (d.contains(toastEl)) document.body.append(toastEl); d.remove(); if (!$('dialog[open]')) document.documentElement.classList.remove('lock'); onClose?.(); });
  hydrate(d); return d;
}
const ask = (title, text, yes, red = true) => new Promise(ok => {
  let v = false; const d = sheet(title, `<p>${text}</p><div class="btns"><button class="btn ${red ? 'red' : 'main'}" data-y>${esc(yes)}</button><button class="btn" data-n>إلغاء</button></div>`, { onClose: () => ok(v) });
  $('[data-y]', d).onclick = () => { v = true; d.close(); }; $('[data-n]', d).onclick = () => d.close();
});
function pickFiles(accept, multiple) {
  return new Promise(ok => { const i = $('#pick').cloneNode(); i.accept = accept; i.multiple = !!multiple; i.onchange = () => { ok([...i.files]); i.remove(); }; i.oncancel = () => { ok([]); i.remove(); }; (($$('dialog[open]').pop()) || document.body).append(i); i.click(); });
}
async function shrink(file, max = 1400) {
  const u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .78)); c.width = c.height = 0; if (!b) throw 0; return b;
  } finally { URL.revokeObjectURL(u); }
}
const tripDays = () => S.trip ? range(S.trip.start, S.trip.end) : [];
const dayNo = d => diffDays(S.trip.start, d) + 1;
const total = (list, c = S.ui.cur) => list.reduce((s, e) => s + convert(e.amount, e.cur, c, S.rates), 0);
const catOptions = (sel, none) => (none ? `<option value="">${none}</option>` : '') + S.cats.map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
const dayOptions = (sel, pre) => { const ds = tripDays(); const extra = sel && sel !== PRE && !ds.includes(sel) ? [sel] : []; return (pre ? `<option value="pre" ${sel === PRE ? 'selected' : ''}>قبل الرحلة</option>` : '') + [...extra, ...ds].map(d => `<option value="${d}" ${d === sel ? 'selected' : ''}>${ds.includes(d) ? `اليوم ${dayNo(d)}، ` : ''}${fullDate(d)}</option>`).join(''); };
const defaultDay = () => { const t = today(); return tripDays().includes(t) ? t : t < S.trip.start ? S.trip.start : S.trip.end; };

/* ---------- الصفحات ---------- */
function render(keep = true) {
  const y = scrollY, sx = $('.filters')?.scrollLeft, dx = $('.strip')?.scrollLeft;
  sortables.forEach(s => s.destroy()); sortables = [];
  if (sel && (tab !== 'plan' || selTrip !== X.active)) sel = null;
  tabs.hidden = !S.trip;
  if (!S.trip) return welcome();
  if (sel) pickBar(); else tabs.innerHTML = [['plan', 'plan', 'الجدول'], ['money', 'wallet', 'المصاريف'], ['set', 'gear', 'الإعدادات']].map(([k, i, n]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}" ${tab === k ? 'aria-current="page"' : ''}>${ico(i)}${n}</button>`).join('');
  ({ plan, money: moneyView, set: settings })[tab]();
  hydrate(view);
  if (keep) { scrollTo(0, y); if ($('.filters')) $('.filters').scrollLeft = sx || 0; if ($('.strip')) $('.strip').scrollLeft = dx || 0; }
  if (tab === 'plan') spy();
}
const filters = (cur, extra = '') => `<div class="filters"><button class="f ${cur ? '' : 'on'}" data-f="">الكل</button>${S.cats.map(c => `<button class="f ${cur === c.id ? 'on' : ''}" data-f="${esc(c.id)}">${ico(c.icon)}${esc(c.name)}</button>`).join('')}${extra}</div>`;

function welcome() {
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  view.innerHTML = `<header class="hero">${skyFor('')}<div class="wrap"><div><h1 dir="ltr">tatil</h1><p>جدول رحلتك ومصاريفها، محفوظة على جهازك</p></div></div></header>
  <div class="wrap set">${ios && !standalone ? `<div class="note"><h3>الخطوة الأولى: التثبيت</h3>من زر المشاركة في Safari: «إضافة إلى الشاشة الرئيسية»، ثم فتح التطبيق من الأيقونة. ما يُدخل هنا في المتصفح لا ينتقل إلى الأيقونة.</div>` : ''}
  <h2>معك ملف الجدول؟</h2><button class="btn main" data-a="import">${ico('down')}استيراد الجدول</button>
  <h2>أو رحلة جديدة</h2>${tripFields()}</div>`;
  wireTrip($('#nt'), async v => { await st.createTrip(v); render(false); background(); });
}
/* نموذج الرحلة: للإنشاء والتعديل */
const tripFields = t => { const o = c => `<option value="${c}" ${c === t?.country ? 'selected' : ''}>${esc(countryName(c))}</option>`; return `<form id="nt" class="stack"><label>الدولة<select id="tc"><option value="">اختيار الدولة</option><optgroup label="الأكثر زيارة">${topCountries().map(c => `<option value="${c}">${esc(countryName(c))}</option>`).join('')}</optgroup><optgroup label="كل الدول">${allCountries().map(o).join('')}</optgroup></select></label><p class="dim" id="tm"></p>
  <div class="two"><label>من<input type="date" id="t1" value="${t?.start || ''}"></label><label>إلى<input type="date" id="t2" value="${t?.end || ''}"></label></div>
  <label>اسم الرحلة (اختياري)<input id="tn" maxlength="40" placeholder="مثال: شهر العسل" value="${esc(t?.name)}"></label><p class="err"></p><button class="btn ${t ? '' : 'main'}">${t ? 'حفظ' : 'بدء الرحلة'}</button></form>`; };
function wireTrip(f, done) {
  const c = $('#tc', f), show = () => { const k = CUR_OF[c.value]; $('#tm', f).textContent = k ? `العملات: ${[...new Set([k, 'SAR', 'USD'])].map(curName).join('، ')}` : ''; }; c.onchange = show; show();
  f.onsubmit = async e => {
    e.preventDefault(); const err = $('.err', f), a = $('#t1', f).value, b = $('#t2', f).value; if (!c.value) return err.textContent = 'يلزم اختيار الدولة'; const m = badRange(a, b); if (m) return err.textContent = m;
    try { await done({ country: c.value, start: a, end: b, name: $('#tn', f).value.trim() }, err); } catch (x) { console.error(x); err.textContent = 'تعذّر الحفظ، قد تكون مساحة الجهاز ممتلئة'; }
  };
}
const fullRange = t => `${dm(t.start)}${t.start.slice(0, 4) === t.end.slice(0, 4) ? '' : ' ' + t.start.slice(0, 4)} إلى ${dm(t.end)} ${t.end.slice(0, 4)}`;
async function goTrip(id) { await st.switchTrip(id); fPlan = fMoney = ''; scrollY0 = {}; lastSpy = null; tab = 'plan'; render(false); scrollTo(0, 0); background(); }
function tripsSheet() {
  const d = sheet('رحلاتي', `<div>${[...X.trips].sort((a, b) => a.start < b.start ? 1 : -1).map(t => `<button class="ex" data-t="${esc(t.id)}" ${t.id === X.active ? 'aria-current="true"' : ''}><span class="nm"><strong>${esc(tripName(t))}</strong>${t.name ? ` <span class="dim">${esc(countryName(t.country))}</span>` : ''}<br><span class="dim">${fullRange(t)}</span></span>${t.id === X.active ? '<b>مفتوحة</b>' : ''}</button>`).join('')}</div><button class="btn main" id="tnew">${ico('plus')}رحلة جديدة</button><p class="dim">كل رحلة لها جدولها ومصاريفها، والتنقل بينها لا يحذف شيئاً.</p>`);
  $('#tnew', d).onclick = () => { d.close(); newTripSheet(); };
  d.addEventListener('click', async e => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t !== X.active) try { await goTrip(b.dataset.t); } catch (x) { console.error(x); return toast('تعذّر فتح الرحلة'); } d.close(); });
}
function newTripSheet() {
  const d = sheet('رحلة جديدة', tripFields());
  wireTrip($('#nt', d), async v => { await st.createTrip(v); d.close(); fPlan = fMoney = ''; scrollY0 = {}; lastSpy = null; tab = 'plan'; render(false); scrollTo(0, 0); toast(`بدأت رحلة ${tripName(S.trip)}`); background(); });
}
const badRange = (a, b) => !isDate(a) || !isDate(b) ? 'يلزم تحديد التاريخين' : a > b ? 'تاريخ النهاية قبل البداية' : diffDays(a, b) > 89 ? 'الحد الأقصى 90 يوماً' : '';

const row = p => { const c = cat(p.cat), t = total(placeExpenses(p.id)); return `<div class="row" data-id="${esc(p.id)}"><button class="open" ${sel ? `data-a="pick" aria-pressed="${sel.has(p.id)}"` : 'data-a="place"'}>${cover(c, p.cover)}<span class="txt"><h3 class="nm">${esc(p.name)}</h3><span class="meta"><span>${esc(c.name)}</span>${p.rating ? `<b>${p.rating} من 10</b>` : ''}${t ? `<b>${money(t, S.ui.cur)}</b>` : ''}</span></span>${sel ? `<span class="ck">${ico('check')}</span>` : ''}</button>${sel ? '' : `<a class="ib ${p.url ? '' : 'nolink'}" href="${esc(mapUrl(p, S.days[p.date]?.title, S.trip.country))}" target="_blank" rel="noopener" aria-label="${p.url ? 'فتح في قوقل ماب' : 'بحث بالاسم في قوقل ماب، لم يُضف رابط'}">${ico('pin')}</a>${fPlan ? '' : `<button class="ib grip" aria-label="سحب لتغيير الترتيب" data-a="move">${ico('grip')}</button>`}`}</div>`; };

function plan() {
  const ds = tripDays(), t = shownDay = today(), left = diffDays(t, S.trip.start);
  const inTrip = ds.includes(t), rem = inTrip ? diffDays(t, S.trip.end) : left;
  const off = sel ? 'disabled' : '';
  const count = rem > 0 ? `باقي<b>${rem}</b>${rem > 10 || rem === 1 ? 'يوم' : 'أيام'}` : inTrip ? 'آخر يوم' : '';
  view.innerHTML = `<div class="hd"><header class="hero">${skyFor(S.trip.country)}<div class="wrap"><div><div class="ttl"><h1 dir="ltr">tatil</h1><button class="tsw" data-a="trips" aria-label="رحلاتي، المفتوحة: ${esc(tripName(S.trip))}"><span class="nm">${esc(tripName(S.trip))}</span>${ico('chev')}</button></div><p><strong>${fullDate(t)}</strong></p><p>${inTrip ? `اليوم ${dayNo(t)} من ${ds.length}` : `${dm(S.trip.start)} إلى ${dm(S.trip.end)}`}</p></div><div class="count">${count}</div></div></header><div class="wx">${weatherHtml()}</div></div>
  <div class="bar"><div class="strip">${ds.map(d => `<button class="chip ${d === t ? 'now' : ''}" data-day="${d}" aria-label="${fullDate(d)}">${dm(d).split(' ')[1]}<b>${dm(d).split(' ')[0]}</b></button>`).join('')}</div>${filters(fPlan)}</div>
  <div class="wrap">${fPlan ? '' : `<div class="acts"><button class="btn" data-a="shareall" ${off}>${ico('share')}مشاركة الجدول</button><button class="btn" data-a="pdf" ${off}>${ico('pdf')}تصدير PDF</button></div>`}${S.places.some(p => !fPlan || p.cat === fPlan) ? `<div class="acts"><button class="btn" data-a="select" ${off}>${ico('move')}نقل عدة أماكن</button></div>` : ''}${ds.map(d => {
    const ps = placesOn(d).filter(p => !fPlan || p.cat === fPlan); if (fPlan && !ps.length) return '';
    return `<section class="day" id="d${d}" data-day="${d}"><div class="dayh"><div class="dn">${dayNo(d)}</div><button class="t" data-a="${sel ? 'pickday' : 'day'}"><h2 class="nm">${esc(S.days[d]?.title || fullDate(d))}</h2>${S.days[d]?.title ? `<span class="dim">${fullDate(d)}</span>` : ''}</button>${sel ? ps.length ? '<button class="all" data-a="pickday">تحديد الكل</button>' : '' : `<button class="ib" data-a="shareday" aria-label="مشاركة هذا اليوم">${ico('share')}</button><button class="ib" data-a="add" aria-label="إضافة مكان">${ico('plus')}</button>`}</div>
    <div class="list" data-list="${d}">${ps.map(row).join('')}</div>${placesOn(d).length ? '' : `<button class="empty" data-a="add" ${off}>إضافة أول مكان لهذا اليوم</button>`}</section>`;
  }).join('') || ''}${fPlan && !S.places.some(p => p.cat === fPlan) ? '<p class="empty" style="margin-top:24px">لا توجد أماكن بهذا التصنيف</p>' : ''}</div>`;
  if (sel) markSel();
  else if (!fPlan) $$('.list').forEach(l => sortables.push(new Sortable(l, {
    group: 'd', handle: '.grip', draggable: '.row', animation: 150, forceFallback: true, fallbackOnBody: true, fallbackTolerance: 4, ghostClass: 'ghost', scroll: true, bubbleScroll: true, scrollSensitivity: 110, scrollSpeed: 16, emptyInsertThreshold: 30,
    onStart: () => { toastEl.classList.remove('on'); document.body.classList.add('dragging'); over = null; }, onEnd: drop,
  })));
}
/* ---------- تحديد عدة أماكن ونقلها ---------- */
let sel = null, selTrip; // Set بمعرّفات الأماكن المحددة، أو null خارج وضع التحديد
const startSel = (...ids) => { sel = new Set(ids); selTrip = X.active; toastEl.classList.remove('on'); render(); };
const endSel = () => { sel = null; render(); };
const picked = () => tripDays().flatMap(placesOn).filter(p => sel.has(p.id)); // بترتيب الجدول
function pickBar() {
  const n = picked().length;
  tabs.innerHTML = `<button class="btn" data-s="x">إلغاء</button><button class="btn main" data-s="go" ${n ? '' : 'disabled'}>${ico('move')}${n ? `نقل المحدد (${n})` : 'اختيار الأماكن'}</button>`;
}
function markSel() {
  for (const r of $$('.row')) { const on = sel.has(r.dataset.id); r.classList.toggle('sel', on); $('.open', r).setAttribute('aria-pressed', on); }
  for (const s of $$('.day')) { const b = $('.all', s); if (b) b.textContent = $('.row:not(.sel)', s) ? 'تحديد الكل' : 'إلغاء الكل'; }
  pickBar();
}
const nPlaces = n => n === 1 ? 'مكان واحد' : n === 2 ? 'مكانان' : n <= 10 ? `${n} أماكن` : `${n} مكاناً`;
/* تنتقل بترتيبها إلى آخر اليوم، وما كان فيه أصلاً يبقى مكانه. ترجع دالة التراجع */
function moveMany(ps, date) {
  const trip = X.active, order = [...S.places], was = ps.map(p => [p, p.date]), exp = S.expenses.map(e => [e, e.date]);
  ps.forEach(p => st.moveToEnd(p, date));
  const moved = exp.filter(([e, d]) => e.date !== d);
  return async () => {
    if (X.active !== trip) return toast('التراجع متاح داخل الرحلة نفسها فقط');
    const days = tripDays(); if (was.some(([, d]) => !days.includes(d))) return toast('تعذّر التراجع، تغيّرت أيام الرحلة');
    was.forEach(([p, d]) => { if (p.date === date) p.date = d; }); moved.forEach(([e, d]) => { if (e.date === date) e.date = d; });
    S.places = [...order.filter(p => S.places.includes(p)), ...S.places.filter(p => !order.includes(p))]; await save(); refresh();
  };
}

/* ---------- الطقس ---------- */
const sky = (c, day) => c <= 1 ? [day ? 'sun' : 'moon', 'صحو'] : c === 2 ? ['cloud', 'غائم جزئياً'] : c === 3 ? ['cloud', 'غائم'] : c <= 48 ? ['cloud', 'ضباب'] : (c >= 71 && c <= 77) || c === 85 || c === 86 ? ['snow', 'ثلوج'] : c >= 95 ? ['rain', 'عواصف رعدية'] : ['rain', 'أمطار'];
const deg = n => `<bdi dir="ltr">${Math.round(n) || 0}°</bdi>`, clock = d => `<bdi dir="ltr">${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</bdi>`;
function weatherHtml() {
  const w = S.weather, at = w && new Date(w.at);
  if (!w || iso(at) !== today()) return `<button class="wrap" data-a="wx">${ico('cloud')}<span class="t">${w ? (wxBusy ? 'جارٍ تحديث الطقس' : 'تعذّر تحديث الطقس، اضغط لإعادة المحاولة') : 'عرض طقس موقعي الحالي'}</span></button>`;
  const [icon, name] = sky(w.code, w.day), rain = w.rain, wet = rain >= 40;
  return `<button class="wrap" data-a="wx" aria-label="تفاصيل الطقس"><span class="wn">${ico(icon)}<b>${deg(w.now)}</b><span><strong>${name}</strong><br>المحسوسة ${deg(w.feels)}</span></span><span class="wr ${wet ? 'wet' : ''}">${ico('umbrella')}<span>${rain == null ? 'الهطول غير متوفر' : `احتمال الهطول <bdi dir="ltr">${Math.round(rain)}%</bdi>${wet ? '<br>خذ المظلة' : ''}`}</span></span><span class="wm">العليا ${deg(w.max)}، الدنيا ${deg(w.min)}</span><span class="ws">${w.name ? `<bdi>${esc(w.name)}</bdi>` : 'موقعك الحالي'}، ${clock(at)}</span></button>`;
}
let wxBusy = false;
const paintWx = () => { const e = $('.wx'); if (e) e.innerHTML = weatherHtml(); };
async function updateWeather(spot, force) {
  spot ||= S.weather; if (!spot || spot.demo || wxBusy || (!force && Date.now() - Date.parse(spot.at) < 20 * 6e4)) return;
  wxBusy = true; paintWx();
  try { await loadWeather(spot); } finally { wxBusy = false; paintWx(); }
}
const wxError = e => e?.code === 1 ? 'الوصول إلى الموقع غير مسموح. يمكن السماح به من إعدادات الآيفون: الخصوصية، خدمات الموقع، Safari. أو اختيار مدينة هنا.' : e?.code ? 'تعذّر تحديد الموقع. يمكن المحاولة مرة أخرى أو اختيار مدينة.' : 'تعذّر جلب الطقس الآن. قد يكون الإنترنت غير متصل أو الخدمة مشغولة، والمحاولة لاحقاً تكفي.';
function weatherSheet(msg = '') {
  const w = S.weather, d = sheet('الطقس', `<p class="err">${esc(msg)}</p><button class="btn main" id="wg">${ico('pin')}${w?.mode === 'gps' ? 'تحديث طقس موقعي' : 'استخدام موقعي الحالي'}</button>
   <form class="stack"><label>أو مدينة محددة<input id="wc" placeholder="مثال: Bursa" value="${esc(w?.mode === 'city' ? w.name : '')}"></label><button class="btn">بحث</button></form><div id="wl"></div><p class="dim">المصدر: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. يُرسل له موقع تقريبي فقط لجلب الطقس.</p>`);
  const use = async spot => { $('.err', d).textContent = ''; toast('جارٍ جلب الطقس', 0, 0, 0); try { await updateWeather(spot, true); d.close(); toast('تحدّث الطقس'); } catch (e) { toastEl.classList.remove('on'); $('.err', d).textContent = wxError(e); } };
  $('#wg', d).onclick = () => use({ mode: 'gps' });
  $('form', d).onsubmit = async e => {
    e.preventDefault(); const q = $('#wc', d).value.trim(), l = $('#wl', d); if (q.length < 2) return;
    try { const h = await findCity(q); l.innerHTML = h.map((c, i) => `<button class="ex" data-i="${i}"><span class="nm">${esc(c.name)} <span class="dim">${esc(c.sub)}</span></span></button>`).join('') || '<p class="note">لا توجد مدينة بهذا الاسم</p>'; l.onclick = x => { const b = x.target.closest('[data-i]'); if (b) use(h[b.dataset.i]); }; }
    catch { $('.err', d).textContent = wxError(); }
  };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.trip) { updateWeather().catch(() => { }); if ($('.hd') && shownDay !== today()) soft(); } });
let shownDay = today();

/* السحب فوق شريط الأيام ينقل المكان لذلك اليوم */
let over = null;
function track(e) {
  if (!document.body.classList.contains('dragging')) return;
  const q = e.touches?.[0] || e, s = $('.strip'); if (!s) return; const b = s.getBoundingClientRect(); let c = null;
  if (q.clientY >= b.top - 6 && q.clientY <= b.bottom) {
    if (q.clientX < b.left + 40) s.scrollLeft -= 9; else if (q.clientX > b.right - 40) s.scrollLeft += 9;
    c = $$('.chip').find(x => { const r = x.getBoundingClientRect(); return q.clientX >= r.left && q.clientX <= r.right; }) || null;
  }
  if (c !== over) { over?.classList.remove('over'); c?.classList.add('over'); over = c; }
  document.body.classList.toggle('onstrip', !!c);
}
document.addEventListener('pointermove', track, true); document.addEventListener('touchmove', track, { capture: true, passive: true });
async function drop(e) {
  document.body.classList.remove('dragging', 'onstrip');
  const p = place(e.item.dataset.id), from = p.date, target = over?.dataset.day; over?.classList.remove('over'); over = null;
  if (target) { if (target !== from) st.moveToEnd(p, target); }
  else {
    const lists = $$('.list').map(l => [l.dataset.list, $$('.row', l).filter(x => !x.classList.contains('sortable-fallback')).map(r => place(r.dataset.id))]);
    st.setDate(p, e.to.dataset.list);
    const shown = lists.flatMap(l => l[1]); S.places = [...S.places.filter(x => !shown.includes(x)), ...shown];
  }
  await save(); setTimeout(() => { render(); if (p.date !== from) toast(`انتقل إلى اليوم ${dayNo(p.date)}، ${dm(p.date)}`); });
}
let lastSpy;
function spy() {
  if (tab !== 'plan' || !S.trip || document.body.classList.contains('dragging')) return;
  const y = ($('.bar')?.getBoundingClientRect().bottom || 0) + 60; let cur = null;
  for (const s of $$('.day')) if (s.getBoundingClientRect().top <= y) cur = s.dataset.day;
  for (const c of $$('.chip')) { const on = c.dataset.day === cur; c.classList.toggle('on', on); if (on && cur !== lastSpy) { const s = $('.strip'), r = c.getBoundingClientRect(), b = s.getBoundingClientRect(); s.scrollLeft += r.left + r.width / 2 - b.left - b.width / 2; } }
  lastSpy = cur;
}
addEventListener('scroll', () => requestAnimationFrame(spy), { passive: true });
const goDay = d => { const s = document.getElementById('d' + d); if (s) s.scrollIntoView({ behavior: 'smooth' }); else toast('لا توجد أماكن بهذا التصنيف في هذا اليوم'); };

/* ---------- المصاريف ---------- */
const inFilter = e => !fMoney || (fMoney === '-' ? !e.placeId : expenseCat(e) === fMoney);
function moneyView() {
  const c = S.ui.cur, list = S.expenses.filter(inFilter), dates = [...new Set(list.map(e => e.date))].sort((a, b) => a === PRE ? -1 : b === PRE ? 1 : a < b ? -1 : 1);
  const label = fMoney === '-' ? 'مصاريف بدون مكان' : fMoney ? `مصاريف: ${esc(cat(fMoney).name)}` : `إجمالي مصاريف رحلة ${esc(tripName(S.trip))}`;
  view.innerHTML = `<header class="sum"><div class="wrap"><p>${label}</p><div class="big">${money(total(list), c)}</div><p>${rateLine(S.rates, S.trip.cur)}</p><div class="tools"><button class="btn" data-a="conv">${ico('swap')}تحويل سعر</button>${S.expenses.length ? `<button class="btn" data-a="moneypdf">${ico('pdf')}تصدير PDF</button>` : ''}</div></div></header>
  <div class="bar"><div class="wrap"><div class="seg" style="margin-bottom:0">${curs().map(k => `<button data-cur="${k}" class="${k === c ? 'on' : ''}">${esc(curName(k))}</button>`).join('')}</div></div><div style="height:10px"></div>${filters(fMoney, `<button class="f ${fMoney === '-' ? 'on' : ''}" data-f="-">${ico('wallet')}بدون مكان</button>`)}</div>
  <div class="wrap">${dates.map(d => {
    const es = list.filter(e => e.date === d), groups = new Map(); es.forEach(e => { const k = e.placeId || e.id; groups.set(k, [...(groups.get(k) || []), e]); });
    return `<section class="mday"><div class="mh"><h2>${d !== PRE && tripDays().includes(d) ? `اليوم ${dayNo(d)}، ` : ''}${fullDate(d)}</h2><b>${money(total(es), c)}</b></div>${[...groups.values()].map(g => {
      const e = g[0], p = e.placeId && place(e.placeId);
      if (!p) return `<div class="g"><button class="gh" data-a="exp" data-e="${esc(e.id)}">${cover(e.cat ? cat(e.cat) : { color: '#53636f', icon: 'wallet' })}<span class="t nm">${esc(e.title)}${orig(e)}</span><b>${money(total(g), c)}</b></button></div>`;
      return `<div class="g"><button class="gh" data-a="place" data-id="${esc(p.id)}">${cover(cat(p.cat), p.cover)}<span class="t nm">${esc(p.name)}</span><b>${money(total(g), c)}</b></button>${g.length > 1 || e.title || e.cur !== c ? g.map(x => `<button class="ex" data-a="exp" data-e="${esc(x.id)}"><span class="nm">${esc(x.title || 'مصروف')}${orig(x)}</span><span>${money(total([x]), c)}</span></button>`).join('') : ''}</div>`;
    }).join('')}</section>`;
  }).join('') || `<p class="empty" style="margin-top:24px">${S.expenses.length ? 'لا توجد مصاريف بهذا التصنيف' : 'لا توجد مصاريف بعد. تُضاف من هنا أو من داخل بطاقة المكان'}</p>`}<div style="height:80px"></div></div>
  <button class="btn main fab" data-a="addexp">${ico('plus')}مصروف</button>`;
}
const orig = e => e.cur !== S.ui.cur ? `<span class="dim"> (${money(e.amount, e.cur)})</span>` : '';

/* حاسبة سعر قبل الشراء: لا تسجل شيئاً، وتستخدم السعر المحفوظ في الإعدادات */
function convertSheet() {
  const home = f => f === 'SAR' ? curs().find(k => k !== 'SAR') : 'SAR'; let from = S.trip.cur, to = home(from);
  const d = sheet('تحويل سعر', `<form class="stack"><label>السعر<input id="va" inputmode="decimal" autocomplete="off" enterkeyhint="done" dir="ltr" style="text-align:right;font-size:28px;font-weight:600;min-height:62px" placeholder="0"></label><div class="seg" id="vf" role="group" aria-label="عملة السعر"></div></form>
    <div class="res"><p id="vl"></p><output id="vr" for="va"></output></div><div class="stack" style="gap:8px"><h3>النتيجة بـ</h3><div class="seg" id="vt"></div></div>
    <p class="dim">${rateLine(S.rates, S.trip.cur)}. ${S.rates.manual ? 'سعر أدخلته يدوياً.' : `آخر تحديث: ${fullDate(iso(new Date(S.rates.at)))}.`}</p>
    <div class="btns"><button class="btn main" id="vn">قيمة أخرى</button><button class="btn" id="vx">خروج</button></div>`);
  const inp = $('#va', d), btns = (l, on) => l.map(k => `<button type="button" data-k="${k}" class="${k === on ? 'on' : ''}" aria-pressed="${k === on}">${esc(curName(k))}</button>`).join('');
  const calc = () => { const n = parseAmount(inp.value, from), good = Number.isFinite(n); $('#vl', d).innerHTML = good ? `${money(n, from)} تساوي` : inp.value.trim() ? 'السعر غير صحيح' : 'النتيجة'; $('#vr', d).innerHTML = money(good ? convert(n, from, to, S.rates) : 0, to); };
  const draw = () => { $('#vf', d).innerHTML = btns(curs(), from); $('#vt', d).innerHTML = btns(curs().filter(k => k !== from), to); calc(); };
  $('#vf', d).onclick = e => { const b = e.target.closest('[data-k]'); if (b && b.dataset.k !== from) { from = b.dataset.k; to = home(from); draw(); } };
  $('#vt', d).onclick = e => { const b = e.target.closest('[data-k]'); if (b) { to = b.dataset.k; draw(); } };
  inp.oninput = calc; $('form', d).onsubmit = e => { e.preventDefault(); inp.blur(); };
  $('#vn', d).onclick = () => { inp.value = ''; calc(); inp.focus(); }; $('#vx', d).onclick = () => d.close();
  draw(); inp.focus();
}
function expenseForm(e, pid) {
  const isNew = !e, p = place(e ? e.placeId : pid); e ||= { amount: '', cur: S.trip.cur, title: '', date: p ? p.date : defaultDay(), cat: null };
  const d = sheet(isNew ? 'مصروف جديد' : 'تعديل المصروف', `<form class="stack">${p ? `<p class="dim nm">${esc(p.name)}</p>` : ''}
    <label>${p ? 'الوصف (اختياري)' : 'الاسم'}<input id="et" maxlength="120" placeholder="${p ? 'مثال: عشاء، تذاكر، ليلة إضافية' : 'مثال: تاكسي، عبّارة، شريحة'}" value="${esc(e.title)}"></label>
    <label>المبلغ<input id="ea" inputmode="decimal" autocomplete="off" dir="ltr" style="text-align:right;font-size:24px;font-weight:600" value="${esc(e.amount)}"></label><p class="dim" id="ep"></p>
    <div class="seg" id="ec">${curs().map(k => `<button type="button" data-k="${k}" class="${k === e.cur ? 'on' : ''}">${esc(curName(k))}</button>`).join('')}</div>
    <label>اليوم<select id="ed">${dayOptions(e.date, true)}</select></label>
    ${p ? '' : `<label>التصنيف (اختياري)<select id="eg">${catOptions(e.cat, 'بدون تصنيف')}</select></label>`}
    <p class="err"></p><button class="btn main">حفظ</button>${isNew ? '' : `<button type="button" class="btn red" id="del">${ico('trash')}حذف المصروف</button>`}</form>`);
  let cur = e.cur; const f = $('form', d);
  const pv = () => { const n = parseAmount($('#ea', d).value, cur); $('#ep', d).innerHTML = n > 0 ? curs().map(k => money(convert(n, cur, k, S.rates), k)).join(' = ') : ''; };
  $('#ea', d).oninput = pv; pv();
  $('#ec', d).onclick = x => { const b = x.target.closest('[data-k]'); if (!b) return; cur = b.dataset.k; $$('#ec button', d).forEach(q => q.classList.toggle('on', q === b)); pv(); };
  f.onsubmit = async x => {
    x.preventDefault(); const amount = parseAmount($('#ea', d).value, cur), title = $('#et', d).value.trim(), err = $('.err', d);
    if (!p && !title) return err.textContent = 'يلزم اسم للمصروف حتى يُعرف لاحقاً';
    if (!(amount > 0)) return err.textContent = 'المبلغ غير صحيح';
    const v = { title, amount, cur, date: $('#ed', d).value, cat: p ? null : $('#eg', d).value || null };
    if (isNew) S.expenses.push({ id: uid(), placeId: p?.id || null, ...v }); else Object.assign(e, v);
    await save(); d.close(); refresh();
  };
  if (!isNew) $('#del', d).onclick = async () => { const i = S.expenses.indexOf(e); S.expenses.splice(i, 1); await save(); d.close(); refresh(); toast('حُذف المصروف', 'تراجع', async () => { S.expenses.splice(i, 0, e); await save(); refresh(); }, 6000); };
}

/* ---------- بطاقة المكان ---------- */
let openPlace = null; // {d,id}
function refresh() { render(); if (openPlace) drawPlace(); }
/* تحديث من الخلفية: لا يقاطع كتابة المستخدم */
const soft = () => { if (!$('dialog[open]') && tab !== 'set' && S.trip && !document.body.classList.contains('dragging')) render(); };
function showPlace(id) {
  if (openPlace || !place(id)) return;
  const d = sheet(place(id).name, '', { cls: 'full', head: `<button class="ib" data-p="edit" aria-label="تعديل بيانات المكان">${ico('edit')}</button>`, onClose: () => { openPlace = null; render(); } });
  openPlace = { d, id }; d.addEventListener('click', placeClick); drawPlace();
}
function drawPlace() {
  const { d, id } = openPlace, p = place(id); if (!p) return d.close();
  const c = cat(p.cat), es = placeExpenses(id), y = d.scrollTop; $('.sh h2', d).textContent = p.name;
  $('.sb', d).innerHTML = `${cover(c, p.cover, `${p.cover?.credit ? `<a class="cr" href="${esc(p.cover.credit)}" target="_blank" rel="noopener">ويكيبيديا</a>` : ''}<button class="btn" data-p="cover">${ico('camera')}تغيير الصورة</button>`, 'pcover')}
  <div><p>${esc(c.name)}، اليوم ${dayNo(p.date)}، ${fullDate(p.date)}</p>${p.info ? `<p class="nm" style="white-space:pre-wrap;margin-top:8px">${esc(p.info)}</p>` : ''}</div>
  <a class="btn main" href="${esc(mapUrl(p, S.days[p.date]?.title, S.trip.country))}" target="_blank" rel="noopener">${ico('pin')}فتح في قوقل ماب</a>
  <div class="stack" style="gap:8px"><h3>تقييمي${p.rating ? `: ${p.rating} من 10` : ' من 10'}</h3><div class="rate">${range10.map(n => `<button data-r="${n}" class="${p.rating >= n ? 'on' : ''}" aria-pressed="${p.rating === n}">${n}</button>`).join('')}</div></div>
  <label>ملاحظاتي<textarea id="pn" placeholder="كيف كان المكان؟">${esc(p.notes)}</textarea></label>
  <div class="stack" style="gap:8px"><h3>صوري (${p.photos.length} من 5)</h3><div class="ph">${p.photos.map(i => `<button data-v="${esc(i)}" aria-label="عرض الصورة"><img data-ph="${esc(i)}" alt=""></button>`).join('')}${p.photos.length < 5 ? `<button data-p="photo" aria-label="إضافة صور">${ico('plus')}</button>` : ''}</div></div>
  <div><div class="sec"><div><h3>المصاريف</h3>${es.length ? `<p class="dim">الإجمالي ${money(total(es), S.ui.cur)}</p>` : ''}</div><button class="btn" data-p="exp">${ico('plus')}مصروف</button></div>${es.map(e => `<button class="ex" data-e="${esc(e.id)}"><span class="nm">${esc(e.title || 'مصروف')}${e.date !== p.date ? `<span class="dim"> ${fullDate(e.date)}</span>` : ''}</span><b>${money(e.amount, e.cur)}</b></button>`).join('')}</div>
  <div class="btns"><button class="btn" data-p="move">${ico('move')}نقل ليوم آخر</button><button class="btn red" data-p="del">${ico('trash')}حذف</button></div>`;
  let t; const n = $('#pn', d); n.oninput = () => { p.notes = n.value; clearTimeout(t); t = setTimeout(save, 400); }; n.onchange = save;
  hydrate(d); d.scrollTop = y;
}
const range10 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
async function placeClick(ev) {
  const b = ev.target.closest('button'); if (!b) return; const p = place(openPlace?.id); if (!p) return;
  if (b.dataset.r) { const n = +b.dataset.r; p.rating = p.rating === n ? null : n; await save(); drawPlace(); }
  if (b.dataset.v) viewPhoto(p, b.dataset.v);
  if (b.dataset.e) expenseForm(S.expenses.find(e => e.id === b.dataset.e));
  switch (b.dataset.p) {
    case 'edit': return placeForm(p);
    case 'cover': return coverSheet(p);
    case 'exp': return expenseForm(null, p.id);
    case 'move': return moveSheet([p]);
    case 'photo': {
      const fs = await pickFiles('image/*', true); if (!fs.length) return; const room = 5 - p.photos.length; let bad = 0; toast('جارٍ حفظ الصور', 0, 0, 0);
      for (const f of fs.slice(0, room)) try { p.photos.push(await putPhoto(await shrink(f))); } catch { bad++; }
      await save(); if (openPlace) drawPlace();
      return toast(bad ? `تعذّر حفظ ${bad} من الصور` : fs.length > room ? 'الحد الأقصى 5 صور، حُفظت الأولى منها' : 'حُفظت الصور');
    }
    case 'del': {
      const n = placeExpenses(p.id).length;
      if (!await ask('حذف المكان؟', `سيُحذف <bdi>${esc(p.name)}</bdi>${hasEntries(p) ? ` مع كل إدخالاته${n ? `، ومنها المصاريف (${n}) بقيمة ${money(total(placeExpenses(p.id)), S.ui.cur)}` : ''}` : ''}. لا يمكن التراجع.`, 'حذف')) return;
      const { d } = openPlace; await st.removePlace(p); await save(); d.close(); toast('حُذف المكان');
    }
  }
}
function viewPhoto(p, id) {
  const d = sheet('صورة', `<img data-ph="${esc(id)}" alt="صورة من ${esc(p.name)}"><div class="btns"><button class="btn" id="rm">${ico('trash')}حذف الصورة</button></div>`, { cls: 'view' });
  $('.sh', d).style.cssText = 'background:none;border:0;padding-top:calc(10px + var(--top))'; $('.sh h2', d).textContent = '';
  $('#rm', d).onclick = async () => { if (!await ask('حذف الصورة؟', 'ستُحذف من التطبيق فقط.', 'حذف')) return; p.photos = p.photos.filter(x => x !== id); await save(); await dropPhotos([id]); d.close(); drawPlace(); };
}
function moveSheet(ps) {
  const one = ps.length === 1 && ps[0], same = ps.every(p => p.date === ps[0].date) && ps[0].date;
  const d = sheet(one ? 'نقل إلى يوم' : `نقل ${ps.length === 2 ? 'مكانين' : nPlaces(ps.length)} إلى يوم`, `${one && !sel && !openPlace && S.places.length > 1 ? `<button class="btn" data-more>${ico('check')}تحديد أماكن أخرى معه</button>` : ''}<div>${tripDays().map(x => `<button class="ex" data-d="${x}" ${x === same ? 'disabled' : ''}><span class="nm">اليوم ${dayNo(x)}، ${fullDate(x)}${S.days[x]?.title ? `<span class="dim"> ${esc(S.days[x].title)}</span>` : ''}</span><span class="dim">${x === same ? 'اليوم الحالي' : placesOn(x).length || ''}</span></button>`).join('')}</div>`);
  d.onclick = async e => {
    if (e.target.closest('[data-more]')) { d.close(); return startSel(one.id); }
    const b = e.target.closest('[data-d]'); if (!b) return; const to = b.dataset.d, go = ps.filter(p => p.date !== to), undo = moveMany(go, to);
    sel = null; await save(); d.close(); refresh(); toast(one ? `انتقل إلى اليوم ${dayNo(to)}` : `نُقل ${nPlaces(go.length)} إلى اليوم ${dayNo(to)}، ${dm(to)}`, 'تراجع', undo, 6000);
  };
}
async function setCover(p, cv) { const old = p.cover?.id; p.cover = cv; p.wiki = true; await save(); await dropPhotos([old]); refresh(); }
function coverSheet(p) {
  const d = sheet('صورة المكان', `<button class="btn main" id="c1">${ico('camera')}من جوالي</button>${p.cover ? `<button class="btn" id="c2">صورة التصنيف (${esc(cat(p.cat).name)})</button>` : ''}
   <form class="stack"><label>بحث في ويكيبيديا<input id="wq" value="${esc(p.name)}"></label><button class="btn">بحث عن صور</button></form><div id="wr"></div>`);
  $('#c1', d).onclick = async () => { const [f] = await pickFiles('image/*'); if (!f) return; try { await setCover(p, { id: await putPhoto(await shrink(f, 1000)), credit: '' }); d.close(); } catch { toast('تعذّر فتح هذه الصورة'); } };
  if (p.cover) $('#c2', d).onclick = async () => { await setCover(p, null); d.close(); };
  $('form', d).onsubmit = async e => {
    e.preventDefault(); const r = $('#wr', d); r.innerHTML = '<p class="dim">جارٍ البحث</p>';
    try {
      const h = await wikiSearch($('#wq', d).value); r.innerHTML = h.length ? `<div class="hits">${h.map((x, i) => `<button data-i="${i}"><img src="${esc(safeUrl(x.src))}" alt=""><span class="nm">${esc(x.title)}</span></button>`).join('')}</div>` : '<p class="note">لا توجد صور بهذا الاسم. يمكن تجربة الاسم بالإنجليزي أو التركي، أو إضافة صورة من الجوال.</p>';
      r.onclick = async q => { const b = q.target.closest('[data-i]'); if (!b) return; toast('جارٍ حفظ الصورة'); try { await setCover(p, await takeWiki(p, h[b.dataset.i])); d.close(); } catch { toast('تعذّر تنزيل الصورة'); } };
    } catch { r.innerHTML = '<p class="note">تعذّر الوصول إلى ويكيبيديا. يلزم اتصال بالإنترنت.</p>'; }
  };
}
function placeForm(p, date) {
  const isNew = !p, d = sheet(isNew ? 'مكان جديد' : 'تعديل المكان', `<form class="stack">
    <label>رابط قوقل ماب (اختياري)<input id="pu" inputmode="url" autocomplete="off" dir="ltr" placeholder="https://maps.app.goo.gl/..." value="${esc(p?.url)}"></label>
    <label>الاسم<input id="pm" maxlength="120" required value="${esc(p?.name)}"></label>
    <label>التصنيف<select id="pc">${catOptions(p?.cat || '', isNew ? 'اختيار التصنيف' : '')}</select></label>
    <label>اليوم<select id="pd">${dayOptions(p?.date || date)}</select></label>
    <label>معلومات عن المكان (اختياري)<textarea id="pi" maxlength="2000" placeholder="رقم الحجز، العنوان، ساعات العمل. تظهر لمن تشاركه اليوم">${esc(p?.info)}</textarea></label>
    <p class="err"></p><button class="btn main">${isNew ? 'إضافة' : 'حفظ'}</button></form>`);
  $('#pu', d).onpaste = e => { const r = readMapPaste(e.clipboardData.getData('text')); if (!r.url) return; e.preventDefault(); $('#pu', d).value = r.url; if (r.name && !$('#pm', d).value) $('#pm', d).value = r.name; };
  $('form', d).onsubmit = async e => {
    e.preventDefault(); const err = $('.err', d), raw = $('#pu', d).value.trim(), url = raw ? readMapPaste(raw).url : '', name = $('#pm', d).value.trim(), c = $('#pc', d).value, dt = $('#pd', d).value;
    if (!name) return err.textContent = 'يلزم اسم المكان'; if (!c) return err.textContent = 'يلزم اختيار التصنيف'; if (raw && !url) return err.textContent = 'الرابط غير صحيح، يجب أن يبدأ بـ https';
    const v = { name, url, cat: c, info: $('#pi', d).value.trim() };
    if (isNew) S.places.push(p = { id: uid(), date: dt, rating: null, notes: '', photos: [], cover: null, ...v });
    else { if (p.name !== name || p.cat !== c) p.wiki = false; Object.assign(p, v); if (dt !== p.date) st.moveToEnd(p, dt); }
    await save(); d.close(); refresh(); if (isNew) toast('أُضيف المكان'); autoCovers(soft);
  };
}

/* ---------- اليوم والمشاركة ---------- */
/* تغيير مدى الرحلة. يرجع رسالة خطأ، أو '' عند النجاح، أو null عند الإلغاء */
async function setTrip(a, b) {
  const m = badRange(a, b); if (m) return m;
  const lost = S.places.filter(p => p.date < a || p.date > b), busy = lost.filter(hasEntries), n = tripDays().filter(d => d < a || d > b).length;
  const list = x => x.map(p => `<bdi>${esc(p.name)}</bdi>`).join('، ');
  if (busy.length) return `أماكن فيها إدخالاتك في الأيام المحذوفة، يلزم نقلها أو حذفها أولاً: ${list(busy)}`;
  if (n && !await ask(n === 1 ? 'حذف اليوم؟' : 'حذف الأيام؟', `رحلتك تصبح من ${dm(a)} إلى ${dm(b)}، وعدد الأيام المحذوفة: ${n}. ${lost.length ? `تُحذف معها هذه الأماكن (${lost.length}): ${list(lost)}` : 'لا توجد فيها أماكن.'}`, 'حذف')) return null;
  for (const p of lost) await st.removePlace(p);
  S.trip = { ...S.trip, start: a, end: b }; await save(); return '';
}
function daySheet(date) {
  const { start, end } = S.trip, before = diffDays(start, date), after = diffDays(date, end);
  const cut = (a, b, icon, label, sub) => `<button class="ex" data-a1="${a}" data-b1="${b}"><span>${label}<br><span class="dim">${sub}</span></span>${ico(icon)}</button>`;
  const opts = [
    before && cut(date, end, 'plan', 'رحلتي تبدأ من هذا اليوم', `حذف ما قبله، وعدد الأيام: ${before}`),
    after && cut(start, date, 'plan', 'رحلتي تنتهي في هذا اليوم', `حذف ما بعده، وعدد الأيام: ${after}`),
    !before && after && cut(addDays(date, 1), end, 'trash', 'حذف هذا اليوم', `رحلتك تبدأ من ${dm(addDays(date, 1))}`),
    before && !after && cut(start, addDays(date, -1), 'trash', 'حذف هذا اليوم', `رحلتك تنتهي في ${dm(addDays(date, -1))}`),
  ].filter(Boolean).join('');
  const d = sheet(`اليوم ${dayNo(date)}`, `<p>${fullDate(date)}</p><form class="stack"><label>عنوان اليوم أو المدينة<input id="dt" maxlength="60" placeholder="مثال: إسطنبول" value="${esc(S.days[date]?.title)}"></label><button class="btn main">حفظ</button></form>${opts ? `<div><h3>أيام رحلتي</h3>${opts}<p class="err"></p></div>` : ''}`);
  $('form', d).onsubmit = async e => { e.preventDefault(); S.days[date] = { title: $('#dt', d).value.trim() }; await save(); d.close(); render(); };
  d.addEventListener('click', async e => {
    const b = e.target.closest('[data-a1]'); if (!b) return;
    const r = await setTrip(b.dataset.a1, b.dataset.b1); if (r === null) return; if (r) return $('.err', d).innerHTML = r;
    d.close(); render(false); scrollTo(0, 0); toast(`رحلتك الآن من ${dm(S.trip.start)} إلى ${dm(S.trip.end)}`);
  });
}
const canShareFile = f => { try { return !!navigator.canShare?.({ files: [f] }); } catch { return false; } };
async function sendFile(blob, name, ext = 'json') {
  let f = new File([blob], `${name}.${ext}`, { type: blob.type });
  if (!canShareFile(f) && ext === 'json') f = new File([blob], name + '.txt', { type: 'text/plain' });
  if (canShareFile(f)) try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = `${name}.${ext}`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); return true;
}
/* اختيار يوم أو أكثر */
const dayPicker = () => `<div class="stack" style="gap:8px"><div class="sec"><h3 id="dc"></h3><button type="button" class="btn" id="da"></button></div><div class="dpick">${tripDays().map(x => `<button type="button" data-d="${x}" aria-label="اليوم ${dayNo(x)}، ${fullDate(x)}">${dm(x).split(' ')[1]}<b>${dm(x).split(' ')[0]}</b></button>`).join('')}</div></div>`;
function wireDays(d, picked, onChange) {
  const all = tripDays(), sel = new Set(picked);
  const draw = () => { $$('.dpick button', d).forEach(b => { const on = sel.has(b.dataset.d); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $('#dc', d).textContent = sel.size === all.length ? `كل الأيام (${all.length})` : `الأيام المحددة: ${sel.size}`; $('#da', d).textContent = sel.size === all.length ? 'إلغاء الكل' : 'تحديد الكل'; onChange(all.filter(x => sel.has(x))); };
  $('.dpick', d).onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; sel.has(b.dataset.d) ? sel.delete(b.dataset.d) : sel.add(b.dataset.d); draw(); };
  $('#da', d).onclick = () => { if (sel.size === all.length) sel.clear(); else all.forEach(x => sel.add(x)); draw(); }; draw();
}
function shareSheet(picked) {
  const d = sheet('مشاركة الجدول', `${dayPicker()}<p class="dim" id="sn"></p>
   <button class="btn main" id="sf" disabled>${ico('share')}إرسال ملف (AirDrop أو واتساب)</button><button class="btn" id="sc" disabled>${ico('copy')}نسخ كنص</button>
   <div class="note">الطرف الآخر: يحفظ الملف في «الملفات»، ثم من التطبيق: الإعدادات، استيراد. أو ينسخ النص ويلصقه هناك.</div>`);
  let turn = 0, file, code, name;
  /* يُجهّز الملف مسبقاً لأن آيفون يشترط أن تفتح المشاركة مباشرة بعد الضغط */
  wireDays(d, picked, async ds => {
    const me = ++turn, n = ds.reduce((s, x) => s + placesOn(x).length, 0); $('#sf', d).disabled = $('#sc', d).disabled = true;
    $('#sn', d).textContent = n ? `عدد الأماكن: ${n}. تُرسل الأسماء والروابط والترتيب والمعلومات فقط، بدون تقييمك وملاحظاتك وصورك ومصاريفك.` : ds.length ? 'لا توجد أماكن في الأيام المحددة.' : 'يلزم تحديد يوم واحد على الأقل.';
    if (!n) return; await new Promise(r => setTimeout(r, 150)); if (me !== turn) return;
    const f = new Blob([JSON.stringify(await buildSchedule(ds, true))], { type: 'application/json' }), t = toCode(await buildSchedule(ds, false)); if (me !== turn) return;
    file = f; code = t; name = ds.length === 1 ? `tatil-${ds[0]}` : ds.length === tripDays().length ? 'tatil-schedule' : `tatil-${ds.length}-days`; $('#sf', d).disabled = $('#sc', d).disabled = false;
  });
  $('#sf', d).onclick = () => sendFile(file, name);
  $('#sc', d).onclick = async () => { try { await navigator.clipboard.writeText(code); toast('نُسخ النص، جاهز للصق في واتساب'); } catch { toast('تعذّر النسخ من هذا المتصفح'); } };
}

/* ---------- تصدير PDF ---------- */
const curSeg = () => `<div class="stack" id="pcw" style="gap:8px"><h3>عملة المبالغ</h3><div class="seg" id="pcur">${curs().map(k => `<button type="button" data-k="${k}" class="${k === S.ui.cur ? 'on' : ''}">${esc(curName(k))}</button>`).join('')}</div></div>`;
const wireCur = (d, set) => $('#pcur', d).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; $$('#pcur button', d).forEach(x => x.classList.toggle('on', x === b)); set(b.dataset.k); };
async function makePdf(d, make, name) {
  const b = $('#pg', d), old = b.innerHTML; b.disabled = true; b.textContent = 'جارٍ تجهيز الملف'; $('.err', d).textContent = '';
  try {
    const blob = await make(n => { b.textContent = `جارٍ تجهيز الملف، صفحة ${n}`; }); if (!d.isConnected) return; d.close();
    const r = sheet('ملف PDF جاهز', `<p>الحجم ${num(Math.max(.1, blob.size / 1048576).toFixed(1))} ميغابايت.</p><button class="btn main" id="ps">${ico('share')}حفظ أو مشاركة</button>`);
    $('#ps', r).onclick = () => sendFile(blob, name, 'pdf');
  } catch (e) { console.error(e); b.disabled = false; b.innerHTML = old; $('.err', d).textContent = 'تعذّر تجهيز الملف. تجربة عدد أيام أقل قد تحل المشكلة.'; }
}
function pdfSheet() {
  let mode = 'places', cur = S.ui.cur, days = [];
  const d = sheet('تصدير الجدول PDF', `${dayPicker()}<div class="stack" style="gap:8px"><h3>المحتوى</h3><div class="mode">${[['places', 'الأيام والأماكن فقط', 'بدون تفاصيل أو إدخالات'], ['all', 'كل شيء', 'مع التقييم والملاحظات والصور والمصاريف'], ['noexp', 'كل شيء ما عدا المصاريف', 'مع التقييم والملاحظات والصور']].map(([k, a, b]) => `<button type="button" data-m="${k}"><strong>${a}</strong><br><span class="dim">${b}</span></button>`).join('')}</div></div>${curSeg()}<p class="err"></p><button class="btn main" id="pg">${ico('pdf')}تجهيز الملف</button>`);
  const draw = () => { $$('.mode button', d).forEach(b => { const on = b.dataset.m === mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $('#pcw', d).hidden = mode !== 'all'; $('#pcw', d).style.display = mode === 'all' ? '' : 'none'; }; draw();
  $('.mode', d).onclick = e => { const b = e.target.closest('[data-m]'); if (b) { mode = b.dataset.m; draw(); } };
  wireCur(d, k => cur = k); wireDays(d, tripDays(), x => { days = x; $('#pg', d).disabled = !x.length; });
  $('#pg', d).onclick = () => makePdf(d, f => planPdf(days, mode, cur, f), days.length === 1 ? `tatil-${days[0]}` : 'tatil-plan');
}
function moneyPdfSheet() {
  let cur = S.ui.cur; const d = sheet('تصدير المصاريف PDF', `<p>كل مصاريف الرحلة (${S.expenses.length}) بالتفصيل: الإجمالي، وحسب التصنيف، ثم كل يوم وكل مكان.</p>${curSeg()}<p class="err"></p><button class="btn main" id="pg">${ico('pdf')}تجهيز الملف</button>`);
  wireCur(d, k => cur = k); $('#pg', d).onclick = () => makePdf(d, f => moneyPdf(cur, f), 'tatil-expenses');
}
function importSheet() {
  const d = sheet('استيراد', `<button class="btn main" id="if">${ico('down')}اختيار ملف</button><label>أو لصق نص<textarea id="it" dir="auto" style="min-height:190px" placeholder="اليوم 1 - إسطنبول&#10;Galata Kulesi | معلم | الرابط&#10;Mandabatmaz | كافيه | الرابط&#10;&#10;اليوم 2 - إسطنبول&#10;..."></textarea></label><p class="dim">إما قائمة بهذه الصيغة، والرابط فيها اختياري، أو نص يوم منسوخ من tatil.</p><p class="err"></p><button class="btn" id="ig">متابعة بالنص</button>`);
  const go = async t => { try { const o = !/TATIL1:|^\s*\{/.test(t) && looksLikeList(t) ? readList(t) : readText(t); if (o.type === 'backup') return await askRestore(readBackup(o), d, o.at); d.close(); previewImport(o); } catch (e) { $('.err', d).textContent = e.message || 'تعذّرت قراءة الملف'; } };
  $('#if', d).onclick = async () => { const [f] = await pickFiles(''); if (f) go(await f.text()); };
  $('#ig', d).onclick = () => go($('#it', d).value);
}
async function askRestore(o, d, at) {
  const li = o.trips.map(t => { const s = t.state; return `<li><strong>${esc(tripName(s.trip))}</strong>، ${s.places.length} من الأماكن و${s.expenses.length} من المصاريف${X.trips.some(x => x.id === t.id) ? ' <span class="err">(تستبدل الموجودة على هذا الجهاز)</span>' : ''}</li>`; }).join('');
  const over = o.trips.some(t => X.trips.some(x => x.id === t.id));
  if (!await ask('استعادة النسخة الاحتياطية؟', `${at ? `بتاريخ ${dm(iso(new Date(at)))}. ` : ''}فيها:<ul>${li}</ul>بقية رحلاتك على هذا الجهاز لا تتغير.`, 'استعادة', over)) return;
  await restoreBackup(o); urls.clear(); d.close(); fPlan = fMoney = ''; tab = 'plan'; render(false); toast('استُعيدت النسخة الاحتياطية'); background();
}
/* الرحلة الأنسب للملف: نفس الدولة وتواريخ متقاربة، والمفتوحة أولاً */
function guessTrip(o) {
  const a = o.days[0].date, b = o.days.at(-1).date, c = o.trip?.country;
  const near = t => (!c || t.country === c) && diffDays(t.end, a) <= 14 && diffDays(b, t.start) <= 14;
  return ([...X.trips].sort((x, y) => (y.id === X.active) - (x.id === X.active)).find(near) || { id: 'new' }).id;
}
async function previewImport(o, target) {
  o.days.sort((a, b) => a.date < b.date ? -1 : 1);
  target ||= o.list ? X.active : S.trip ? guessTrip(o) : 'new';
  if (target !== 'new' && target !== X.active) try { await goTrip(target); } catch (e) { console.error(e); return toast('تعذّر فتح الرحلة'); }
  const fresh = target === 'new', r = fresh ? null : tripDays(), one = o.days.length === 1, country = o.trip?.country || 'TR', otherCur = !fresh && o.trip && country !== S.trip.country;
  const lines = o.days.map(x => {
    const v = fresh ? { added: x.places.length, updated: 0, names: [], removed: [], kept: [] } : previewDay(x), out = !fresh && !r.includes(x.date), bits = [v.added && `جديد: ${v.added}${o.list ? ` (${v.names.map(n => `<bdi>${esc(n)}</bdi>`).join('، ')})` : ''}`, v.updated && `يتحدث: ${v.updated}`].filter(Boolean);
    return `<label class="dchk"><input type="checkbox" value="${x.date}" ${!out || one ? 'checked' : ''}><span><b>${fullDate(x.date)}</b>${x.title ? ` <bdi>${esc(x.title)}</bdi>` : ''}<br><span class="dim">${bits.join('، ') || 'بدون أماكن'}${out ? '<br>خارج أيام رحلتك، اختياره يمدد جدولك' : ''}${v.removed.length ? `<br>يُحذف من جدولك: ${v.removed.map(p => `<bdi>${esc(p.name)}</bdi>`).join('، ')}` : ''}${v.kept.length ? `<br>يبقى لأن فيه إدخالاتك: ${v.kept.map(p => `<bdi>${esc(p.name)}</bdi>`).join('، ')}` : ''}</span></span></label>`;
  }).join('');
  const into = o.list || !X.trips.length ? '' : `<label>الاستيراد إلى<select id="to">${X.trips.map(t => `<option value="${esc(t.id)}" ${t.id === target ? 'selected' : ''}>${esc(tripName(t))}، ${fullRange(t)}</option>`).join('')}<option value="new" ${fresh ? 'selected' : ''}>رحلة جديدة: ${esc(o.trip?.name || countryName(country))}</option></select></label>`;
  const d = sheet('مراجعة قبل الاستيراد', `${into}<p>${fresh ? `رحلة جديدة إلى ${esc(countryName(country))}. لا يتغير شيء في رحلاتك الأخرى.` : 'تقييماتك وملاحظاتك وصورك ومصاريفك لا تتغير.'}</p>${otherCur ? `<p class="note">هذا الجدول لرحلة إلى ${esc(countryName(country))}، والرحلة المختارة إلى ${esc(countryName(S.trip.country))}.</p>` : ''}${o.noCat?.length ? `<p class="note">بدون تصنيف معروف، والجديد منها يدخل تحت «${esc((S.cats.find(c => c.id === 'other') || S.cats[0]).name)}»: ${o.noCat.map(n => `<bdi>${esc(n)}</bdi>`).join('، ')}</p>` : ''}<div>${lines}</div><p class="err"></p><button class="btn main" id="ok">استيراد الأيام المحددة</button>`);
  if (into) $('#to', d).onchange = e => { const v = e.target.value; d.close(); previewImport(o, v); };
  $('#ok', d).onclick = async () => {
    const ds = $$('input:checked', d).map(i => i.value).sort(); if (!ds.length) return $('.err', d).textContent = 'لم يُحدد أي يوم';
    const a = ds[0], b = ds.at(-1), partial = ds.length < o.days.length;
    const lo = fresh ? (partial || !o.trip ? a : o.trip.start) : S.trip.start, hi = fresh ? (partial || !o.trip ? b : o.trip.end) : S.trip.end, next = { start: a < lo ? a : lo, end: b > hi ? b : hi }, m = badRange(next.start, next.end);
    if (m) return $('.err', d).textContent = m;
    $('#ok', d).disabled = true;
    try { if (fresh) await st.createTrip({ country, name: o.trip?.name || '', ...next }); await applySchedule(o, ds); S.trip = { ...S.trip, ...next }; if (!await save()) throw Error('save'); } catch (e) { console.error(e); if (d.isConnected) { $('#ok', d).disabled = false; $('.err', d).textContent = 'تعذّر الحفظ، قد تكون مساحة الجهاز ممتلئة'; } return; }
    d.close(); tab = 'plan'; fPlan = fMoney = ''; render(false); if (ds.length === 1) goDay(ds[0]); toast('تم الاستيراد'); background();
  };
}

/* ---------- الإعدادات ---------- */
function settings() {
  const b = S.ui.lastBackup && new Date(S.ui.lastBackup), at = new Date(S.rates.at);
  view.innerHTML = `<header class="top"><div class="wrap"><h1>الإعدادات</h1></div></header><div class="wrap">
  <section class="set"><h2>رحلاتي</h2><button class="btn" data-a="trips">${ico('plan')}التنقل بين الرحلات (${X.trips.length})</button><button class="btn" data-a="newtrip">${ico('plus')}رحلة جديدة</button></section>
  ${st.persistent ? '' : '<div class="set"><p class="note">هذا المتصفح يمنع التخزين، لن تُحفظ الإدخالات بعد الإغلاق.</p></div>'}
  <section class="set"><h2>المشاركة</h2><p class="dim">كل الأيام أو أيام محددة.</p><button class="btn" data-a="shareall">${ico('share')}مشاركة الجدول</button><button class="btn" data-a="import">${ico('down')}استيراد يوم أو جدول أو نسخة احتياطية</button></section>
  <section class="set"><h2>النسخة الاحتياطية</h2><p class="dim">كل شيء محفوظ على هذا الجهاز فقط، وحذف التطبيق يحذفه. النسخة تشمل كل رحلاتك بمصاريفها وصورها وملاحظاتها. ${b ? `آخر نسخة: ${fullDate(iso(b))}.` : 'لم تُحفظ أي نسخة بعد.'}</p><button class="btn main" data-a="backup">حفظ نسخة احتياطية</button></section>
  <section class="set"><h2>التصنيفات</h2><div>${S.cats.map(c => `<button class="item" data-a="cat" data-c="${esc(c.id)}">${cover(c)}<span class="nm">${esc(c.name)}</span><span class="dim">${catUsed(c.id) || ''}</span></button>`).join('')}</div><button class="btn" data-a="newcat">${ico('plus')}تصنيف جديد</button></section>
  <section class="set"><h2>أسعار الصرف</h2><p class="dim">${rateLine(S.rates, S.trip.cur)}. ${S.rates.manual ? 'سعر أدخلته يدوياً.' : `آخر تحديث: ${fullDate(iso(at))}.`}</p><form id="rf" class="stack"><div class="two">${['USD', 'SAR'].includes(S.trip.cur) ? '' : `<label>الدولار بـ (${esc(curName(S.trip.cur))})<input id="r1" inputmode="decimal" dir="ltr" value="${+S.rates[S.trip.cur].toPrecision(7)}"></label>`}<label>الدولار بالريال<input id="r2" inputmode="decimal" dir="ltr" value="${+S.rates.SAR.toPrecision(7)}"></label></div><p class="err"></p><div class="btns"><button class="btn">تثبيت سعري</button><button type="button" class="btn" data-a="rates">تحديث من الإنترنت</button></div></form></section>
  <section class="set"><h2>هذه الرحلة</h2>${tripFields(S.trip)}<button class="btn red" data-a="deltrip">${ico('trash')}حذف هذه الرحلة</button></section></div>`;
  $('#rf').onsubmit = async e => { e.preventDefault(); const rd = i => i ? Number(String(i.value).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).replace(/[٫,،]/, '.')) : 1, l = S.trip.cur, a = rd($('#r1')), c = rd($('#r2')); if (!(a > 0 && c > 0)) return $('.err', e.target).textContent = 'السعر غير صحيح'; S.rates = { [l]: a, SAR: c, USD: 1, at: new Date().toISOString(), manual: true }; await save(); render(); toast('ثُبّت السعر'); };
  wireTrip($('#nt'), async (v, err) => {
    const cur = CUR_OF[v.country], used = cur !== S.trip.cur && S.expenses.filter(e => ![cur, 'SAR', 'USD'].includes(e.cur)).length;
    if (used) return err.textContent = `لا يمكن تغيير العملة، يوجد ${used} من المصاريف بعملة ${curName(S.trip.cur)}. الأنسب رحلة جديدة للدولة الأخرى.`;
    if (v.start !== S.trip.start || v.end !== S.trip.end) { const r = await setTrip(v.start, v.end); if (r === null) return; if (r) return err.innerHTML = r; }
    st.setCountry(v.country); S.trip.name = v.name; await save(); render(); toast('حُفظت بيانات الرحلة'); background();
  });
}
function catForm(c) {
  const isNew = !c, used = c ? catUsed(c.id) : 0; let color = c?.color || COLORS[11], icon = c?.icon || 'star', chosen = !isNew;
  const colors = COLORS.includes(color) ? COLORS : [color, ...COLORS];
  const d = sheet(isNew ? 'تصنيف جديد' : 'تعديل التصنيف', `<form class="stack"><div class="cprev"><div id="cv"></div><label>الاسم<input id="cn" maxlength="40" value="${esc(c?.name)}"></label></div>
  <label>الأيقونة<input id="cq" type="search" enterkeyhint="search" autocomplete="off" placeholder="بحث: طيارة، شاطئ، صيدلية"></label><p class="dim" id="cm"></p><div class="pickc icons" id="ci"></div>
  <div class="lab">اللون<div class="pickc colors" id="cc">${colors.map((x, i) => `<button type="button" data-c="${esc(x)}" style="background:${esc(x)}" aria-label="لون ${i + 1}"></button>`).join('')}</div></div>
  <p class="err"></p><button class="btn main">حفظ</button>${isNew ? '' : used ? `<p class="note">لا يمكن حذفه لأنه مستخدم في ${used} من الأماكن أو المصاريف. تعديل الاسم يظهر فيها كلها.</p>` : `<button type="button" class="btn red" id="cd">${ico('trash')}حذف التصنيف</button>`}</form>`);
  const mark = () => { for (const [q, k, v] of [['#ci', 'i', icon], ['#cc', 'c', color]]) $$(q + ' button', d).forEach(b => { const on = b.dataset[k] === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $('#cv', d).innerHTML = cover({ color, icon }); };
  const list = () => {
    const q = $('#cq', d).value.trim(), hit = q ? search(PICK, q) : [], show = hit.length ? hit.map(id => PICK.find(p => p[0] === id)) : PICK;
    $('#cm', d).textContent = !q ? `${PICK.length} أيقونة` : hit.length ? `النتائج: ${hit.length}` : 'لا توجد أيقونة بهذا الاسم، هذه كل الأيقونات';
    $('#ci', d).innerHTML = show.map(([id, k]) => `<button type="button" data-i="${id}" aria-label="${k.split(' ')[0]}">${ico(id)}</button>`).join(''); $('#ci', d).scrollTop = 0; mark();
  };
  list(); if (!isNew) { const b = $('#ci .on', d), box = $('#ci', d); if (b) box.scrollTop = b.offsetTop - box.offsetTop - 60; }
  $('#cq', d).oninput = list; $('#cq', d).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } };
  /* اقتراح أيقونة من اسم التصنيف، ما لم يختر المستخدم بنفسه */
  $('#cn', d).oninput = e => { if (chosen) return; icon = search(PICK, e.target.value, true)[0] || 'star'; mark(); };
  d.addEventListener('click', e => { const b = e.target.closest('.pickc button'); if (!b) return; if (b.dataset.i) { icon = b.dataset.i; chosen = true; } if (b.dataset.c) color = b.dataset.c; mark(); });
  $('form', d).onsubmit = async e => { e.preventDefault(); const name = $('#cn', d).value.trim(); if (!name) return $('.err', d).textContent = 'يلزم اسم للتصنيف'; if (S.cats.some(x => x !== c && x.name === name)) return $('.err', d).textContent = 'يوجد تصنيف بهذا الاسم'; if (isNew) S.cats.push({ id: uid(), name, color, icon, auto: false }); else Object.assign(c, { name, color, icon }); await save(); d.close(); render(); };
  const del = $('#cd', d); if (del) del.onclick = async () => { if (catUsed(c.id)) return; if (S.cats.length === 1) return $('.err', d).textContent = 'يلزم بقاء تصنيف واحد على الأقل'; S.cats = S.cats.filter(x => x !== c); if (fPlan === c.id) fPlan = ''; if (fMoney === c.id) fMoney = ''; await save(); d.close(); render(); toast('حُذف التصنيف'); };
}

/* ---------- الأحداث ---------- */
tabs.onclick = e => { const s = e.target.closest('[data-s]'); if (s) return s.dataset.s === 'go' ? moveSheet(picked()) : endSel(); const b = e.target.closest('[data-tab]'); if (!b) return; if (b.dataset.tab === tab) return scrollTo({ top: 0, behavior: 'smooth' }); scrollY0[tab] = scrollY; tab = b.dataset.tab; render(false); scrollTo(0, scrollY0[tab] || 0); };
view.onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.f !== undefined) { if (tab === 'plan') fPlan = b.dataset.f; else fMoney = b.dataset.f; const h = $('.hd,.sum').offsetHeight - (parseFloat(getComputedStyle($('#inset')).height) || 0), y = Math.min(scrollY, h); render(); return scrollTo(0, y); }
  if (b.dataset.cur) { S.ui.cur = b.dataset.cur; await save(); return render(); }
  if (b.classList.contains('chip')) return goDay(b.dataset.day);
  const date = b.closest('.day')?.dataset.day, id = b.dataset.id || b.closest('.row')?.dataset.id;
  switch (b.dataset.a) {
    case 'place': return showPlace(id);
    case 'move': return moveSheet([place(id)]);
    case 'select': return startSel();
    case 'pick': sel.has(id) ? sel.delete(id) : sel.add(id); return markSel();
    case 'pickday': { const ids = $$('.row', b.closest('.day')).map(r => r.dataset.id), all = ids.every(i => sel.has(i)); ids.forEach(i => all ? sel.delete(i) : sel.add(i)); return markSel(); }
    case 'add': return placeForm(null, date);
    case 'day': return daySheet(date);
    case 'shareday': return shareSheet([date]);
    case 'pdf': return pdfSheet();
    case 'trips': return tripsSheet();
    case 'newtrip': return newTripSheet();
    case 'deltrip': {
      if (!await ask('حذف الرحلة؟', `تُحذف رحلة <strong>${esc(tripName(S.trip))}</strong> بكل ما فيها: ${S.places.length} من الأماكن و${S.expenses.length} من المصاريف مع الصور والملاحظات. لا يمكن التراجع. بقية الرحلات لا تتغير.`, 'حذف الرحلة')) return;
      await st.deleteTrip(X.active); urls.clear(); tab = 'plan'; fPlan = fMoney = ''; render(false); scrollTo(0, 0); toast('حُذفت الرحلة'); return background();
    }
    case 'conv': return convertSheet();
    case 'moneypdf': return moneyPdfSheet();
    case 'shareall': return shareSheet(tripDays());
    case 'import': return importSheet();
    case 'wx': if (S.weather) return weatherSheet(); toast('جارٍ جلب الطقس', 0, 0, 0); try { await updateWeather({ mode: 'gps' }, true); toastEl.classList.remove('on'); } catch (x) { toastEl.classList.remove('on'); weatherSheet(wxError(x)); } return;
    case 'addexp': return expenseForm(null, null);
    case 'exp': return expenseForm(S.expenses.find(x => x.id === b.dataset.e));
    case 'cat': return catForm(S.cats.find(c => c.id === b.dataset.c));
    case 'newcat': return catForm(null);
    case 'rates': b.disabled = true; try { await refreshRates(true); render(); toast('تحدّثت الأسعار'); } catch { b.disabled = false; toast('تعذّر التحديث، يلزم اتصال بالإنترنت'); } return;
    case 'backup': {
      b.disabled = true;
      try {
        const blob = await buildBackup(), d = sheet('النسخة جاهزة', `<p>الحجم ${num(Math.max(.1, blob.size / 1048576).toFixed(1))} ميغابايت. المكان الأنسب: «حفظ في الملفات» داخل iCloud Drive.</p><button class="btn main" id="bs">${ico('share')}حفظ أو إرسال</button>`);
        $('#bs', d).onclick = async () => { if (await sendFile(blob, `tatil-backup-${today()}`)) { S.ui.lastBackup = new Date().toISOString(); await save(); d.close(); render(); } };
      } catch { toast('تعذّر تجهيز النسخة'); } b.disabled = false;
    }
  }
};
const background = () => { if (S.trip) { refreshRates().then(r => r && soft(), () => { }); autoCovers(soft); updateWeather().catch(() => { }); } };
addEventListener('online', () => { background(); });

/* ---------- البداية ---------- */
await st.open();
render(false);
if (S.trip && tripDays().includes(today())) document.getElementById('d' + today())?.scrollIntoView();
if (S.trip) { background(); }
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').then(reg => {
  const offer = w => toast('نسخة جديدة من التطبيق جاهزة', 'تحديث', () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('update'); }, 0);
  if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
}).catch(() => { });
