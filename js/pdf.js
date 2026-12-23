/* مولّد PDF: كل صفحة تُرسم على canvas (المتصفح يتكفل بتشكيل العربية) ثم تُضم كصورة، مع روابط خرائط قابلة للضغط. يعمل بدون إنترنت */
import { S, cat, place, placesOn, placeExpenses, getPhoto } from './store.js';
import { PRE, range, diffDays, dm, fullDate, num, convert, mapUrl } from './util.js';
import { ico, skyline } from './art.js';

const PW = 595, PH = 842, M = 40, R = PW - M, BOTTOM = PH - 46, K = 2.6;
const C = { ink: '#10233f', dim: '#55677c', line: '#d9e3e8', blue: '#14357d', teal: '#0b7f88', soft: '#eef4f6' };
const amount = (n, c) => c === 'SAR' ? `${num(n)} ريال` : c === 'USD' ? `$${num(n)}` : `${num(n)} ₺`;
/* أي نص فيه عربي يُكتب من اليمين، حتى لو بدأ باسم تركي */
const dirOf = t => /[\u0590-\u08ff\ufb1d-\ufefc]/.test(t) || !/\p{L}/u.test(t) ? 'rtl' : 'ltr';

const icons = new Map();
function svgImage(svg, color) {
  const k = svg + color; if (icons.has(k)) return icons.get(k);
  const p = new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  icons.set(k, p); return p;
}
const iconImage = n => svgImage(ico(n).replace('<svg class="i"', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'), 'w');

class Doc {
  constructor(label, onPage) {
    this.label = label; this.onPage = onPage; this.pages = [];
    this.cv = document.createElement('canvas'); this.cv.width = Math.round(PW * K); this.cv.height = Math.round(PH * K);
    this.c = this.cv.getContext('2d', { alpha: false }); this.blank();
  }
  blank() { const c = this.c; c.setTransform(K, 0, 0, K, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, PW, PH); this.links = []; this.y = M; }
  font(size, w = 400) { this.c.font = `${w} ${size}px Readex, system-ui, sans-serif`; }
  width(t, size, w) { this.font(size, w); return this.c.measureText(t).width; }
  /* y هو أعلى السطر */
  text(t, x, y, { size = 11, w = 400, color = C.ink, align = 'right', dir } = {}) {
    const c = this.c; this.font(size, w); c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; c.direction = dir || dirOf(t); c.fillText(t, x, y + size * 1.1);
  }
  wrap(t, size, w, max) {
    const out = []; this.font(size, w); const fit = s => this.c.measureText(s).width <= max;
    for (const para of String(t).split(/\r?\n/)) {
      let line = '';
      for (let word of para.split(/\s+/)) {
        if (fit(line ? line + ' ' + word : word)) { line = line ? line + ' ' + word : word; continue; }
        if (line) out.push(line); line = '';
        while (word && !fit(word)) { let n = word.length; while (n > 1 && !fit(word.slice(0, n))) n--; out.push(word.slice(0, n)); word = word.slice(n); }
        line = word;
      }
      out.push(line);
    }
    return out;
  }
  async para(t, x, max, o = {}) { o = { dir: dirOf(t), ...o }; const size = o.size || 11, lh = size * 1.65; for (const l of this.wrap(t, size, o.w || 400, max)) { await this.need(lh); this.text(l, x, this.y, o); this.y += lh; } }
  rule(y, color = C.line, h = .8) { this.c.fillStyle = color; this.c.fillRect(M, y, R - M, h); }
  link(x, y, w, h, url) { let u; try { u = new URL(url).href; } catch { return; } this.links.push({ r: [x, PH - y - h, x + w, PH - y].map(n => n.toFixed(1)), u }); }
  async need(h) { if (this.y + h > BOTTOM) await this.next(); }
  async flush() {
    this.text(String(this.pages.length + 1), M, PH - 34, { size: 9, color: C.dim, align: 'left' }); this.text(this.label, R, PH - 34, { size: 9, color: C.dim });
    const b = await new Promise(r => this.cv.toBlob(r, 'image/jpeg', .86)); if (!b) throw Error('canvas');
    this.pages.push({ jpg: new Uint8Array(await b.arrayBuffer()), links: this.links }); this.onPage?.(this.pages.length);
  }
  async next() { await this.flush(); this.blank(); }
  async box(x, y, w, h, r, paint) { const c = this.c; c.save(); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.clip(); await paint(c); c.restore(); }
  /* صورة مقصوصة لتملأ المربع. ترجع false إن تعذر فتحها */
  async photo(id, x, y, w, h, r = 8) {
    const b = id && await getPhoto(id).catch(() => null); if (!b) return false; const u = URL.createObjectURL(b);
    try { const im = new Image(); im.src = u; await im.decode(); const k = Math.max(w / im.naturalWidth, h / im.naturalHeight), sw = w / k, sh = h / k; await this.box(x, y, w, h, r, c => c.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, w, h)); return true; }
    catch { return false; } finally { URL.revokeObjectURL(u); }
  }
  async tile(color, icon, x, y, s) { const im = await iconImage(icon); await this.box(x, y, s, s, s * .22, c => { c.fillStyle = color; c.fillRect(x, y, s, s); if (im) c.drawImage(im, x + s * .2, y + s * .2, s * .6, s * .6); }); }
  async cover(title, lines) {
    const c = this.c, h = 178; c.fillStyle = C.blue; c.fillRect(0, 0, PW, h);
    const im = await svgImage(skyline.replace('<svg class="sky"', '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="480"'), 's'); if (im) c.drawImage(im, 0, 0, PW, h);
    this.text('tatil', R, 18, { size: 30, w: 700, color: '#fff' }); this.text(title, R, 56, { size: 15, w: 600, color: '#fff' });
    lines.forEach((l, i) => this.text(l, R, 80 + i * 17, { size: 10.5, color: '#fff' })); this.y = h + 22;
  }
  async done() { await this.flush(); this.cv.width = this.cv.height = 0; return write(this.pages, Math.round(PW * K), Math.round(PH * K)); }
}

/* ملف PDF بسيط: صورة JPEG لكل صفحة + روابط */
function write(pages, iw, ih) {
  const enc = new TextEncoder(), parts = [], at = []; let pos = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); pos += b.length; };
  const obj = (n, ...body) => { at[n] = pos; put(`${n} 0 obj\n`); body.forEach(put); put('\nendobj\n'); };
  put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  let n = 3; const ids = pages.map(p => { const o = { page: n, body: n + 1, img: n + 2 }; n += 3; return o; });
  obj(1, '<</Type/Catalog/Pages 2 0 R/Lang(ar)/ViewerPreferences<</Direction/R2L>>>>'); obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${ids.map(i => i.page + ' 0 R').join(' ')}]>>`);
  pages.forEach((p, i) => {
    const o = ids[i], s = `q ${PW} 0 0 ${PH} 0 0 cm /I Do Q`;
    const an = p.links.map(l => `<</Type/Annot/Subtype/Link/Border[0 0 0]/Rect[${l.r.join(' ')}]/A<</S/URI/URI(${l.u.replace(/[^\x20-\x7e]/g, encodeURIComponent).replace(/[\\()]/g, '\\$&')})>>>>`).join('');
    obj(o.page, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</XObject<</I ${o.img} 0 R>>>>/Contents ${o.body} 0 R/Annots[${an}]>>`);
    obj(o.body, `<</Length ${s.length}>>stream\n${s}\nendstream`);
    obj(o.img, `<</Type/XObject/Subtype/Image/Width ${iw}/Height ${ih}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpg.length}>>stream\n`, p.jpg, '\nendstream');
  });
  const x = pos; put(`xref\n0 ${n}\n0000000000 65535 f \n${at.slice(1).map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

const fonts = async () => { try { await Promise.all([400, 600, 700].map(w => document.fonts.load(`${w} 16px Readex`, 'جدول tatil ığş ₺'))); } catch { } };
const sum = (l, c) => l.reduce((s, e) => s + convert(e.amount, e.cur, c, S.rates), 0);
const rateText = () => `سعر الصرف: الدولار = ${num(S.rates.TRY)} ليرة، والريال = ${num(S.rates.TRY / S.rates.SAR)} ليرة`;
const sortDates = l => l.sort((a, b) => a === b ? 0 : a === PRE ? -1 : b === PRE ? 1 : a < b ? -1 : 1);

async function dayHead(d, date, left) {
  await d.need(92); const n = date === PRE || date < S.trip.start || date > S.trip.end ? '' : `اليوم ${diffDays(S.trip.start, date) + 1}`, title = date !== PRE && S.days[date]?.title;
  d.text([n, title].filter(Boolean).join('، ') || fullDate(date), R, d.y, { size: 15, w: 600, color: C.blue, dir: 'rtl' });
  if (left) d.text(left, M, d.y + 1, { size: 13, w: 600, align: 'left' });
  d.y += 22; if (n) { d.text(fullDate(date), R, d.y, { size: 10.5, color: C.dim }); d.y += 18; }
  d.rule(d.y, C.blue, 1.4); d.y += 12;
}
/* سطر مصروف: الوصف يميناً، ثم الأصلي، ثم المحوّل يساراً */
async function expenseLine(d, label, e, cur, x) {
  const dir = dirOf(label), lines = d.wrap(label, 10.5, 400, x - M - 185); await d.need(lines.length * 17);
  d.text(amount(convert(e.amount, e.cur, cur, S.rates), cur), M, d.y, { size: 10.5, w: 600, align: 'left', dir: cur === 'SAR' ? 'rtl' : 'ltr' });
  if (e.cur !== cur) d.text(amount(e.amount, e.cur), M + 95, d.y, { size: 9.5, color: C.dim, align: 'left', dir: e.cur === 'SAR' ? 'rtl' : 'ltr' });
  for (const l of lines) { d.text(l, x, d.y, { size: 10.5, dir }); d.y += 17; }
}
const span = ds => ds.length === 1 ? fullDate(ds[0]) : `${dm(ds[0])} إلى ${dm(ds.at(-1))}`;

/* mode: places | noexp | all */
export async function planPdf(dates, mode, cur, onPage) {
  await fonts(); dates = [...dates].sort(); const full = mode !== 'places', money = mode === 'all', whole = dates.length === range(S.trip.start, S.trip.end).length;
  const d = new Doc('tatil، جدول الرحلة', onPage), count = dates.reduce((s, x) => s + placesOn(x).length, 0);
  await d.cover('جدول الرحلة', [span(dates), `الأيام: ${dates.length}، الأماكن: ${count}`]);
  if (money) { await d.para(rateText(), R, R - M, { size: 9.5, color: C.dim }); d.y += 8; }
  let total = 0;
  for (const date of dates) {
    const ps = placesOn(date), day = S.expenses.filter(e => e.date === date); total += sum(day, cur);
    await dayHead(d, date, money && day.length ? amount(sum(day, cur), cur) : '');
    if (!ps.length) { d.text('لا توجد أماكن في هذا اليوم', R, d.y, { color: C.dim }); d.y += 22; }
    for (const p of ps) {
      const c = cat(p.cat), T = 42, x = R - T - 12, names = d.wrap(p.name, 12.5, 600, x - M - 100); await d.need(Math.max(T, names.length * 19 + 18) + 10);
      const top = d.y; if (!await d.photo(p.cover?.id, R - T, top, T, T, 9)) await d.tile(c.color, c.icon, R - T, top, T);
      names.forEach((l, i) => d.text(l, x, top + 2 + i * 19, { size: 12.5, w: 600 })); d.y = top + 2 + names.length * 19;
      d.text(c.name + (full && p.rating ? `، التقييم ${p.rating} من 10` : ''), x, d.y, { size: 10, color: C.dim });
      const lt = 'فتح في قوقل ماب', lw = d.width(lt, 9.5, 600); d.text(lt, M, top + 5, { size: 9.5, w: 600, color: C.teal, align: 'left' }); d.link(M - 4, top, lw + 8, 22, mapUrl(p, S.days[date]?.title));
      d.y = Math.max(d.y + 18, top + T + 4);
      if (full) {
        if (p.info) await d.para(p.info, x, x - M, { size: 10.5, color: C.dim });
        if (p.notes) { await d.para(p.notes, x, x - M, { size: 11 }); }
        if (p.photos.length) { const g = 8, s = (x - M - g * 4) / 5; await d.need(s + 12); d.y += 4; let i = 0; for (const id of p.photos) if (await d.photo(id, x - s - i * (s + g), d.y, s, s)) i++; if (i) d.y += s + 8; }
        if (money) { const es = placeExpenses(p.id); if (es.length) d.y += 3; for (const e of es) await expenseLine(d, (e.title || 'مصروف') + (e.date !== date ? (e.date === PRE ? ' (محسوب قبل الرحلة)' : ` (محسوب في ${dm(e.date)})`) : ''), e, cur, x); }
      }
      d.y += 8; if (d.y < BOTTOM) d.rule(d.y - 3); d.y += 7;
    }
    if (money) {
      const here = new Set(ps.map(p => p.id)), rest = day.filter(e => !here.has(e.placeId));
      if (rest.length) { await d.need(40); d.text('مصاريف أخرى في هذا اليوم', R, d.y, { size: 11, w: 600 }); d.y += 20; for (const e of rest) await expenseLine(d, [e.placeId && place(e.placeId)?.name, e.title].filter(Boolean).join('، '), e, cur, R); }
    }
    d.y += 18;
  }
  if (money) {
    const extra = whole ? S.expenses.filter(e => !dates.includes(e.date)) : [];
    for (const date of sortDates([...new Set(extra.map(e => e.date))])) { const es = extra.filter(e => e.date === date); total += sum(es, cur); await dayHead(d, date, amount(sum(es, cur), cur)); for (const e of es) await expenseLine(d, [e.placeId && place(e.placeId)?.name, e.title].filter(Boolean).join('، ') || 'مصروف', e, cur, R); d.y += 18; }
    await d.need(44); d.c.fillStyle = C.soft; d.c.fillRect(M, d.y, R - M, 36); d.text(whole ? 'إجمالي مصاريف الرحلة' : 'إجمالي مصاريف الأيام المحددة', R - 12, d.y + 10, { size: 13, w: 600 }); d.text(amount(total, cur), M + 12, d.y + 10, { size: 13, w: 600, align: 'left', dir: cur === 'SAR' ? 'rtl' : 'ltr' }); d.y += 36;
  }
  return d.done();
}

export async function moneyPdf(cur, onPage) {
  await fonts(); const all = S.expenses, d = new Doc('tatil، مصاريف الرحلة', onPage), ltr = cur === 'SAR' ? 'rtl' : 'ltr', T = sum(all, cur);
  await d.cover('مصاريف الرحلة', [`${dm(S.trip.start)} إلى ${dm(S.trip.end)}`, `عدد المصاريف: ${all.length}`]);
  d.text('الإجمالي', R, d.y, { size: 12, color: C.dim }); d.text(amount(T, cur), R, d.y + 18, { size: 26, w: 600, dir: ltr }); d.y += 56;
  await d.para(rateText(), R, R - M, { size: 9.5, color: C.dim }); d.y += 14;
  const by = new Map(); for (const e of all) { const k = (e.placeId ? place(e.placeId)?.cat : e.cat) || ''; by.set(k, (by.get(k) || 0) + sum([e], cur)); }
  d.text('حسب التصنيف', R, d.y, { size: 14, w: 600, color: C.blue }); d.y += 26;
  for (const [k, v] of [...by].sort((a, b) => b[1] - a[1])) {
    await d.need(26); const c = k ? cat(k) : { name: 'بدون تصنيف', color: '#53636f' }, bx = R - 130, bw = bx - M - 110;
    d.text(d.wrap(c.name, 11, 400, 120)[0], R, d.y, { size: 11 }); d.c.fillStyle = C.soft; d.c.fillRect(bx - bw, d.y + 4, bw, 9); d.c.fillStyle = c.color; const w = T ? bw * v / T : 0; d.c.fillRect(bx - w, d.y + 4, w, 9);
    d.text(amount(v, cur), M, d.y, { size: 11, w: 600, align: 'left', dir: ltr }); d.y += 23;
  }
  d.y += 18;
  for (const date of sortDates([...new Set(all.map(e => e.date))])) {
    const es = all.filter(e => e.date === date), groups = new Map(); for (const e of es) { const k = e.placeId || e.id; groups.set(k, [...(groups.get(k) || []), e]); }
    await dayHead(d, date, amount(sum(es, cur), cur));
    for (const g of groups.values()) {
      const p = g[0].placeId && place(g[0].placeId), k = p ? p.cat : g[0].cat, c = k ? cat(k) : null; await d.need(40);
      if (p) {
        const names = d.wrap(p.name, 11.5, 600, R - M - 110); names.forEach((l, i) => d.text(l, R, d.y + i * 17, { size: 11.5, w: 600 }));
        if (g.length > 1) d.text(amount(sum(g, cur), cur), M, d.y, { size: 11, w: 600, align: 'left', dir: ltr }); d.y += names.length * 17; d.text(c.name, R, d.y, { size: 9.5, color: C.dim }); d.y += 17;
        for (const e of g) await expenseLine(d, e.title || 'مصروف', e, cur, R - 16);
      } else { await expenseLine(d, g[0].title, g[0], cur, R); d.text(c ? c.name : 'بدون مكان', R, d.y, { size: 9.5, color: C.dim }); d.y += 16; }
      d.y += 5; if (d.y < BOTTOM) d.rule(d.y); d.y += 9;
    }
    d.y += 12;
  }
  return d.done();
}
