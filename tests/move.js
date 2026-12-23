// تشغيل: node tests/move.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 393, height: 780 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await c.route(/^https:/, r => r.abort()); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://localhost:${srv.address().port}/`);
  const click = async s => { await p.click(s); await p.waitForTimeout(120); }, ok = (x, m) => { assert(x, m); console.log('ok  ' + m); }, eq = (x, y, m) => { assert.deepStrictEqual(x, y, m); console.log('ok  ' + m); };
  const shot = n => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/${n}.png` });
  const D = i => `2031-01-0${i}`, names = i => p.$$eval(`#d${D(i)} .row h3`, x => x.map(e => e.textContent)), pick = n => click(`.row:has-text("${n}") .open`), go = '[data-s=go]';
  const pl = { 1: ['A1'], 2: ['Hagia Sophia', 'Topkapı Sarayı', 'Mandabatmaz', 'Karaköy Lokantası', 'Kapalıçarşı'], 3: ['C1'], 4: ['Galata Kulesi'] }, cat = n => /Manda|Karak/.test(n) ? 'food' : 'landmark';
  await click('[data-a=import]'); await p.fill('#it', JSON.stringify({ app: 'tatil', type: 'schedule', v: 1, trip: { start: D(1), end: D(6) }, cats: [{ id: 'food', name: 'مطعم' }, { id: 'landmark', name: 'معلم' }], days: Object.entries(pl).map(([i, x]) => ({ date: D(i), title: '', places: x.map(n => ({ id: n, name: n, cat: cat(n) })) })) })); await click('#ig'); await click('#ok'); await p.waitForSelector('.day');
  await click('.row:has-text("Mandabatmaz") .open'); await click('[data-p=exp]'); await p.fill('#ea', '100'); await p.locator('dialog .btn.main', { hasText: 'حفظ' }).last().click(); await p.waitForTimeout(120); await p.locator('dialog [data-close]').last().click(); await p.waitForTimeout(120);
  const money = () => p.evaluate(async () => (await import('/js/store.js')).S.expenses.map(e => e.date));

  const y0 = (await p.locator('#d' + D(4)).boundingBox()).y + await p.evaluate(() => scrollY);
  await click('[data-a=select]'); ok(await p.isDisabled(go) && !await p.$('.grip') && !await p.$('[data-tab]'), 'وضع التحديد يبدأ فارغاً');
  ok(Math.abs((await p.locator('#d' + D(4)).boundingBox()).y + await p.evaluate(() => scrollY) - y0) < 1, 'الصفحة لا تقفز عند الدخول');
  for (const n of ['Kapalı', 'Karaköy', 'Hagia', 'Mandabatmaz']) await pick(n); ok(/\(4\)/.test(await p.textContent(go)) && !await p.$('dialog'), 'تحديد أربعة أماكن'); await shot('select');
  await click(go); await shot('sheet'); ok(await p.isDisabled(`[data-d="${D(2)}"]`), 'اليوم الحالي غير متاح'); await click(`[data-d="${D(4)}"]`);
  const after = ['Galata Kulesi', 'Hagia Sophia', 'Mandabatmaz', 'Karaköy Lokantası', 'Kapalıçarşı'];
  eq([await names(2), await names(4)], [['Topkapı Sarayı'], after], 'انتقلت الأربعة مرة واحدة بترتيب الجدول'); eq(await money(), [D(4)], 'مصاريفها انتقلت معها'); ok(await p.isVisible('text=نُقل 4 أماكن إلى اليوم 4') && await p.$('[data-tab]') && await p.$('.grip'), 'رسالة وعودة للوضع العادي'); await shot('done');
  await click('#toast button'); eq([await names(2), await names(4), await money()], [pl[2], pl[4], [D(2)]], 'التراجع يعيد الأيام والترتيب والمصاريف');

  await click(`.row:has-text("Hagia") .grip`); await click('[data-more]'); ok(/\(1\)/.test(await p.textContent(go)), 'البدء من زر المكان يحدده'); await click(`#d${D(2)} .all`); ok(/\(5\)/.test(await p.textContent(go)), 'تحديد كل اليوم'); await click(`#d${D(2)} .all`); ok(await p.isDisabled(go), 'إلغاء كل اليوم');
  await pick('A1'); await pick('C1'); await pick('Galata'); await click(go); await click(`[data-d="${D(3)}"]`); eq([await names(1), await names(3), await names(4)], [[], ['C1', 'A1', 'Galata Kulesi'], []], 'من أيام مختلفة، وما في اليوم أصلاً يبقى'); ok(await p.isVisible('text=نُقل مكانان'), 'العدد لما انتقل فعلاً');
  await click('[data-f=food]'); await click('[data-a=select]'); await click(`#d${D(2)} .all`); ok(/\(2\)/.test(await p.textContent(go)), 'مع الفلتر يُحدد الظاهر فقط'); await click('[data-s=x]'); ok(await p.$('[data-tab]') && !await p.$('.ck'), 'الإلغاء لا ينقل شيئاً'); await click('[data-f=""]');
  await p.reload(); await p.waitForSelector('.day'); eq([await names(2), await names(3)], [pl[2], ['C1', 'A1', 'Galata Kulesi']], 'محفوظ بعد إعادة الفتح');
  await click('[data-a=select]'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'لا تمدد أفقي');
  eq(errs, [], 'لا أخطاء'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
