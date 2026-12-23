// تشغيل: node tests/e2e.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert');
const root = path.join(__dirname, '..'), out = process.env.SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'tatil-'));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'text/plain' }); r.end(e ? '' : b); }); });
const RATES = { rates: { TRY: 50, SAR: 3.75 } }, png = fs.readFileSync(path.join(root, 'icons/icon-512.png'));
let n = 0; const ok = (c, m) => { assert(c, m); n++; console.log('ok  ' + m); }, eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; console.log('ok  ' + m); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), errs = [];
  const device = async (dark) => {
    const c = await b.newContext({ viewport: { width: 393, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: dark ? 'dark' : 'light', geolocation: { latitude: 41.00824, longitude: 28.97836 }, permissions: ['clipboard-read', 'clipboard-write', 'geolocation'], serviceWorkers: 'allow' });
    await c.route('https://open.er-api.com/**', r => r.fulfill({ json: RATES, headers: { 'access-control-allow-origin': '*' } }));
    await c.route('https://*.wikipedia.org/**', r => { const q = new URL(r.request().url()).searchParams.get('gsrsearch'); r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: /Hagia Sophia/.test(q) ? { query: { pages: { 1: { pageid: 1, index: 1, title: 'Hagia Sophia', thumbnail: { source: 'https://upload.wikimedia.org/a.png' } } } } } : { query: { pages: { 2: { pageid: 2, index: 1, title: 'Unrelated Thing', thumbnail: { source: 'https://upload.wikimedia.org/b.png' } } } } } }); });
    await c.route('https://upload.wikimedia.org/**', r => r.fulfill({ body: png, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));
    c.wx = [];
    await c.route('https://api.open-meteo.com/**', r => { c.wx.push(new URL(r.request().url()).searchParams); const d = '2030-12-31T', h = [...Array(24).keys()].map(i => d + String(i).padStart(2, '0') + ':00'); r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { current: { time: d + '14:15', temperature_2m: 6.4, apparent_temperature: -0.3, weather_code: 61, is_day: 1 }, hourly: { time: h, precipitation_probability: h.map((_, i) => i < 14 ? 95 : i === 18 ? 70 : 10) }, daily: { temperature_2m_max: [9.2], temperature_2m_min: [3.6] } } }); });
    await c.route('https://geocoding-api.open-meteo.com/**', r => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { results: [{ name: 'بورصة', country: 'تركيا', latitude: 40.19559, longitude: 29.06013 }] } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.goto(base); await p.waitForSelector('#view > *'); const k = p.click.bind(p); p.click = async (...a) => { await k(...a); await p.waitForTimeout(90); }; return p;
  };
  const start = async (p, a = '2030-12-31', z = '2031-01-18') => { await p.fill('#t1', a); await p.fill('#t2', z); await p.selectOption('#tc', 'TR'); await p.click('text=بدء الرحلة'); await p.waitForSelector('.day'); };
  const add = async (p, day, name, c, url = '') => { await p.click(`#d${day} .dayh [data-a=add]`); await p.fill('#pu', url); await p.fill('#pm', name); await p.selectOption('#pc', c); await p.click('dialog .btn.main'); await p.waitForSelector('dialog', { state: 'detached' }); };
  const names = (p, d) => p.$$eval(`#d${d} .row h3`, x => x.map(e => e.textContent));
  const openP = (p, name) => p.click(`.row .open:has-text("${name}")`), close = async p => { await p.locator('dialog [data-close]').last().click(); await p.waitForTimeout(80); };
  const drag = async (p, name, tx, ty) => {
    const g = p.locator(`.row:has-text("${name}") .grip`); await g.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(250); const q = await g.boundingBox(), s = await p.context().newCDPSession(p), x = q.x + q.width / 2, y = q.y + q.height / 2, to = (t, X, Y) => s.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x: X, y: Y }] });
    const T = typeof tx === 'function' ? await tx() : { x: tx, y: ty }; await to('touchStart', x, y); await p.waitForTimeout(60);
    for (let i = 1; i <= 20; i++) { await to('touchMove', x + (T.x - x) * i / 20, y + (T.y - y) * i / 20); await p.waitForTimeout(16); } await p.waitForTimeout(150); if (process.env.SHOTS && T.shot) await p.screenshot({ path: `${out}/drag.png` }); await to('touchEnd'); await p.waitForTimeout(350);
  };
  const D1 = '2030-12-31', D2 = '2031-01-01', D5 = '2031-01-04';

  const A = await device(); await start(A);
  eq(await A.$$eval('.day', x => x.length), 19, '19 يوماً');
  await A.click('[data-a=wx]'); await A.waitForSelector('.wr'); const wx = await A.textContent('.wx');
  ok(/6°/.test(wx) && /المحسوسة 0°/.test(wx) && /العليا 9°/.test(wx) && /الدنيا 4°/.test(wx) && /أمطار/.test(wx), 'الطقس: الحالية والمحسوسة والعليا والدنيا'); ok(/70%/.test(wx) && /خذ المظلة/.test(wx), 'نسبة الهطول لبقية اليوم وليس لما مضى'); eq(A.context().wx[0].get('latitude'), '41.01', 'الموقع المرسل تقريبي'); if (process.env.SHOTS) await A.screenshot({ path: `${out}/wx.png` });
  await A.click('[data-a=wx]'); await A.fill('#wc', 'Bursa'); await A.click('dialog form .btn'); await A.click('#wl [data-i]'); await A.waitForSelector('dialog', { state: 'detached' }); ok(/بورصة/.test(await A.textContent('.wx')), 'اختيار مدينة');
  const N = await device(); await N.context().clearPermissions(); await N.evaluate(() => { navigator.geolocation.getCurrentPosition = (_, no) => no({ code: 1 }); }); await start(N); await N.click('[data-a=wx]'); ok(await N.isVisible('text=الوصول إلى الموقع غير مسموح'), 'رفض الموقع له بديل'); await N.context().close();
  await A.click(`#d${D1} .t`); await A.fill('#dt', 'İstanbul'); await A.click('dialog .btn.main');
  await add(A, D1, 'Hagia Sophia', 'landmark', 'https://maps.app.goo.gl/abc'); await add(A, D1, 'Karaköy Lokantası', 'food'); await add(A, D1, 'Mandabatmaz', 'cafe'); await add(A, D2, 'Topkapı Sarayı', 'museum'); await add(A, D2, 'Pera Palace Hotel', 'hotel');
  await A.waitForSelector(`#d${D1} .row img[src^=blob]`); ok(await A.$$eval('.row img', x => x.length) === 1, 'صورة تلقائية للمعلم المطابق فقط');
  eq(await A.getAttribute('.row a', 'href'), 'https://maps.app.goo.gl/abc', 'رابط قوقل ماب');
  const pin = n => A.$eval(`.row:has-text("${n}") a`, e => getComputedStyle(e).color), dim = await A.$eval('.grip', e => getComputedStyle(e).color); ok(await pin('Karaköy') === dim && await pin('Hagia') !== dim, 'الدبوس رمادي للمكان بدون رابط فقط'); if (process.env.SHOTS) await A.locator(`#d${D1}`).screenshot({ path: `${out}/pins.png` });

  const box = async sel => { const r = await A.locator(sel).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  await A.locator(`#d${D1}`).scrollIntoViewIfNeeded(); await A.evaluate(() => scrollTo(0, 260)); await A.waitForTimeout(200);
  await drag(A, 'Mandabatmaz', async () => { const q = await box('.row:has-text("Hagia") .grip'); return { x: q.x, y: q.y - 25 }; });
  eq(await names(A, D1), ['Mandabatmaz', 'Hagia Sophia', 'Karaköy Lokantası'], 'سحب للأعلى داخل اليوم');
  await drag(A, 'Karaköy', async () => { const q = await box('.row:has-text("Topkap") .grip'); return { x: q.x, y: q.y + 20 }; });
  ok((await names(A, D2)).includes('Karaköy Lokantası') && (await names(A, D1)).length === 2, 'سحب إلى اليوم التالي');
  await drag(A, 'Pera Palace', async () => ({ ...await box(`.chip[data-day="${D5}"]`), shot: 1 }));
  eq(await names(A, D5), ['Pera Palace Hotel'], 'سحب إلى شريط الأيام');

  // إدخالات
  await openP(A, 'Karaköy'); await A.click('[data-r="8"]'); await A.fill('#pn', 'لذيذ جداً'); 
  const exp = async (p, t, a, cur) => { if (t) await p.fill('#et', t); await p.fill('#ea', a); if (cur) await p.click(`#ec [data-k=${cur}]`); await p.locator('dialog .btn.main', { hasText: 'حفظ' }).last().click(); await p.waitForTimeout(100); };
  await A.click('[data-p=exp]'); await exp(A, 'عشاء', '١٢٥٠'); await A.click('[data-p=exp]'); await exp(A, 'حلى', '10', 'USD');
  const shot = path.join(root, 'icons/icon-512.png');
  let [fc] = await Promise.all([A.waitForEvent('filechooser'), A.click('[data-p=photo]')]); await fc.setFiles(Array(6).fill(shot)); await A.waitForSelector('text=صوري (5 من 5)'); ok(await A.$$eval('.ph img', x => x.length) === 5 && !await A.$('[data-p=photo]'), 'حد 5 صور');
  await A.waitForTimeout(200); if (process.env.SHOTS) await A.screenshot({ path: `${out}/place.png` }); await close(A);
  await openP(A, 'Pera Palace'); await A.click('[data-p=exp]'); await exp(A, 'الحجز', '5,000'); await A.click('[data-p=exp]'); await exp(A, 'ليلة إضافية', '2.000,00'); await close(A);

  await A.click('[data-tab=money]'); await A.click('.fab'); await A.fill('#ea', '100'); await A.locator('dialog .btn.main').click(); ok(await A.isVisible('text=يلزم اسم للمصروف'), 'المصروف العام يلزمه اسم'); await exp(A, 'تاكسي', '300');
  eq(await A.textContent('.big'), '9,050 ₺', 'الإجمالي بالليرة'); await A.click('[data-cur=USD]'); eq(await A.textContent('.big'), '$181', 'الإجمالي بالدولار'); await A.click('[data-cur=SAR]'); eq(await A.textContent('.big'), '678.75 ريال', 'الإجمالي بالريال'); if (process.env.SHOTS) await A.screenshot({ path: `${out}/money.png` });
  await A.click('[data-cur=TRY]'); await A.click('[data-f=hotel]'); eq(await A.textContent('.big'), '7,000 ₺', 'فلتر الفنادق'); await A.click('[data-f="-"]'); eq(await A.textContent('.big'), '300 ₺', 'فلتر بدون مكان'); await A.click('[data-f=""]');

  await A.click('[data-tab=set]'); await A.click('[data-c=food]'); ok(!await A.$('#cd'), 'لا حذف لتصنيف مستخدم'); await A.fill('#cn', 'مطاعم'); await A.click('dialog .btn.main'); await A.click('[data-c=nature]'); await A.click('#cd'); ok(!await A.$('[data-c=nature]'), 'حذف تصنيف غير مستخدم'); await A.click('[data-a=newcat]'); await A.fill('#cn', 'مواصلات'); await A.click('[data-i=car]'); await A.click('dialog .btn.main'); ok(await A.isVisible('.item:has-text("مواصلات")'), 'تصنيف جديد');
  await A.click('[data-tab=plan]'); ok(await A.isVisible('.row:has-text("Karaköy") >> text=مطاعم'), 'تعديل الاسم يظهر في الأماكن');
  await A.click('[data-f=food]'); eq(await A.$$eval('.row', x => x.length), 1, 'فلتر المطاعم'); await A.click('[data-f=""]');

  // مشاركة يوم إلى جهاز آخر له إدخالاته
  const code = async (d) => { await A.click(`#d${d} [data-a=shareday]`); await A.click('#sc:not([disabled])'); await A.waitForTimeout(100); const t = await A.evaluate(() => navigator.clipboard.readText()); await close(A); return t; };
  const c1 = await code(D2); const raw = Buffer.from(c1.slice(7), 'base64url').toString(); ok(!/لذيذ|عشاء|1250|rating|notes|photos|weather/.test(raw), 'المشاركة بدون إدخالات شخصية');
  const B = await device(true); await start(B, '2031-01-01', '2031-01-10'); await add(B, D2, 'My own cafe', 'cafe'); await add(B, D2, 'Old plan', 'shop'); await openP(B, 'My own cafe'); await B.click('[data-r="9"]'); await close(B);
  const imp = async (p, t) => { await p.click('[data-tab=set]'); await p.click('[data-a=import]'); await p.fill('#it', t); await p.click('#ig'); await p.waitForSelector('#ok'); };
  await imp(B, c1); ok(await B.isVisible('text=يُحذف من جدولك: Old plan') && await B.isVisible('text=يبقى لأن فيه إدخالاتك: My own cafe'), 'مراجعة الاستيراد'); if (process.env.SHOTS) await B.screenshot({ path: `${out}/import.png` }); await B.click('#ok'); await B.waitForSelector('.day');
  eq(await names(B, D2), [...await names(A, D2), 'My own cafe'], 'اليوم مطابق مع بقاء ما فيه إدخالات');
  await openP(B, 'Karaköy'); await B.click('[data-r="3"]'); await B.click('[data-p=exp]'); await exp(B, '', '77'); await close(B);
  // تعديل ثم إعادة مشاركة
  await openP(A, 'Karaköy'); await A.click('[data-p=edit]'); await A.fill('#pm', 'Karaköy Lokantası 2'); await A.click('dialog:last-of-type .btn.main'); await A.waitForTimeout(100); await close(A); await add(A, D2, 'Galata Kulesi', 'landmark');
  await imp(B, await code(D2)); await B.click('#ok'); await B.waitForTimeout(300); const rb = await B.textContent('.row:has-text("Lokantası 2")'); ok(/3 من 10/.test(rb) && /77/.test(rb) && (await names(B, D2)).includes('Galata Kulesi'), 'إعادة المشاركة تحدّث المكان وتبقي إدخالات المستلم');
  // يوم خارج رحلة المستلم
  await imp(B, await code(D1)); await B.click('#ok'); await B.waitForTimeout(300); eq((await names(B, D1)).length, 2, 'استيراد يوم خارج المدى يمدد الجدول'); if (process.env.SHOTS) await B.screenshot({ path: `${out}/dark.png` });

  // نسخة احتياطية: حفظ ثم استعادة على جهاز جديد
  await A.evaluate(() => { navigator.canShare = () => false; }); await A.click('[data-tab=set]'); await A.click('[data-a=backup]'); const [dl] = await Promise.all([A.waitForEvent('download'), A.click('#bs')]); const bf = path.join(out, 'backup.json'); await dl.saveAs(bf);
  const C = await device(); await C.click('[data-a=import]'); [fc] = await Promise.all([C.waitForEvent('filechooser'), C.click('#if')]); await fc.setFiles(bf); await C.click('[data-y]'); await C.waitForSelector('.day'); await C.click('[data-tab=money]'); eq(await C.textContent('.big'), '9,050 ₺', 'استعادة المصاريف'); await C.click('[data-tab=plan]'); await openP(C, 'Karaköy'); await C.waitForFunction(() => [...document.querySelectorAll('.ph img')].filter(i => i.naturalWidth > 0).length === 5); ok(await C.inputValue('#pn') === 'لذيذ جداً', 'استعادة الصور والملاحظات'); await close(C);
  // ملف خبيث
  const evil = JSON.stringify({ app: 'tatil', type: 'schedule', v: 1, trip: null, cats: [{ id: 'z"><img src=x onerror=window.pwn=1>', name: '<img src=x onerror=window.pwn=1>', color: 'red;"', icon: 'x' }], days: [{ date: '2031-01-10', places: [{ id: 'q"><img src=x onerror=window.pwn=1>', name: '<img src=x onerror=window.pwn=1>', cat: 'z"><img src=x onerror=window.pwn=1>', url: 'javascript:window.pwn=1' }] }] });
  await imp(C, evil); await C.click('#ok'); await C.waitForTimeout(300); await openP(C, 'onerror'); await C.waitForTimeout(200); ok(!await C.evaluate(() => window.pwn) && !await C.$('a[href^="javascript"]'), 'ملف خبيث لا ينفذ شيئاً'); await close(C);
  // تقليص التاريخ
  await A.click('[data-tab=set]'); await A.fill('#t1', '2031-01-02'); await A.click('#nt .btn'); ok(await A.isVisible('text=يلزم نقلها أو حذفها'), 'لا تضيع إدخالات عند تغيير التاريخ');
  // حفظ دائم وبدون إنترنت
  await A.evaluate(() => navigator.serviceWorker.ready); await A.waitForTimeout(300); await A.context().setOffline(true); srv.closeAllConnections(); await A.reload(); await A.waitForSelector('.day'); eq((await names(A, D2)).length, 3, 'يعمل بدون إنترنت وبياناته محفوظة'); await A.context().setOffline(false);
  await A.evaluate(() => scrollTo(0, 0)); await A.waitForTimeout(200); if (process.env.SHOTS) await A.screenshot({ path: `${out}/home.png` });
  await A.setViewportSize({ width: 320, height: 640 }); for (const t of ['plan', 'money', 'set']) { await A.click(`[data-tab=${t}]`); ok(await A.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'لا تمدد أفقي: ' + t); }
  const real = errs.filter(e => !/ERR_INTERNET|Failed to load resource/.test(e)); eq(real, [], 'لا أخطاء'); console.log(`\n${n} اختباراً نجح`); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
