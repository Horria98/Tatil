// تشغيل: node tests/days.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 393, height: 780 }, serviceWorkers: 'block' });
  await c.route(/^https:/, r => r.abort()); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://localhost:${srv.address().port}/`);
  const click = async s => { await p.click(s); await p.waitForTimeout(120); }, ok = (x, m) => { assert(x, m); console.log('ok  ' + m); };
  const days = [...Array(19).keys()].map(i => i ? `2031-01-${String(i).padStart(2, '0')}` : '2030-12-31');
  const file = JSON.stringify({ app: 'tatil', type: 'schedule', v: 1, trip: { start: days[0], end: days[18] }, cats: [{ id: 'food', name: 'مطعم' }], days: days.map((d, i) => ({ date: d, title: '', places: [{ id: 'p' + i, name: 'Place ' + i, cat: 'food' }] })) });
  await click('[data-a=import]'); await p.fill('#it', file); await click('#ig'); await click('#ok'); await p.waitForSelector('.day');
  const n = () => p.$$eval('.day', x => x.length), head = () => p.textContent('.hero');
  await click('#d2031-01-08 .t'); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/day.png' });
  ok(!await p.$('text=حذف هذا اليوم'), 'يوم في الوسط: لا حذف منفرد'); await click('text=رحلتي تبدأ من هذا اليوم'); await click('[data-n]'); ok(await p.$$eval('.day', x => x.length) === 19, 'الإلغاء لا يحذف');
  await click('text=رحلتي تبدأ من هذا اليوم'); await click('[data-y]'); ok(await n() === 11 && /8 يناير إلى 18 يناير/.test(await head()), 'البداية من 8 يناير وتحديث أعلى الصفحة'); ok(await p.textContent('.day .dn') === '1' && await p.$$eval('.row', x => x.length) === 11, 'أول يوم أصبح رقم 1 وحُذفت الأماكن السابقة');
  await click('#d2031-01-08 .t'); await click('text=حذف هذا اليوم'); await click('[data-y]'); ok(await n() === 10 && /9 يناير إلى/.test(await head()), 'حذف أول يوم');
  await click('#d2031-01-18 .row .open'); await click('[data-r="7"]'); await click('dialog [data-close]'); await click('#d2031-01-15 .t'); await click('text=رحلتي تنتهي في هذا اليوم'); ok(await p.isVisible('text=يلزم نقلها أو حذفها أولاً: Place 18') && await n() === 10, 'لا تُحذف أيام فيها إدخالات'); await click('dialog [data-close]');
  await click('[data-tab=set]'); await click('[data-a=import]'); await p.fill('#it', file); await click('#ig'); ok(await p.$$eval('.dchk input:checked', x => x.length) === 10, 'إعادة استيراد الجدول لا ترجع الأيام المحذوفة'); await click('#ok'); ok(await n() === 10, 'بقي المدى كما هو');
  await p.reload(); await p.waitForSelector('.day'); ok(await n() === 10, 'محفوظ بعد إعادة الفتح'); assert.deepStrictEqual(errs, []); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
