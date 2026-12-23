# tatil

تطبيق ويب (PWA) لجدول رحلة ومصاريفها. لا يوجد خادم ولا خطوة بناء: ملفات ثابتة، وكل الإدخالات في IndexedDB على جهاز المستخدم.

- التشغيل محلياً: `python3 -m http.server` ثم فتح `http://localhost:8000`
- الاختبارات: `node tests/e2e.js` و `node tests/days.js` و `node tests/pdf.js` و `node tests/trips.js` و `node tests/move.js` (يلزم Playwright)
- عند كل تحديث: غيّر رقم `V` في `sw.js` حتى تصل النسخة الجديدة للأجهزة
- جدول الرحلة ليس في الكود، بل يُستورد من ملف داخل التطبيق
- كل رحلة محفوظة بمفتاح مستقل (`s:<id>`) في IndexedDB، والعملات والدول في `js/countries.js`
