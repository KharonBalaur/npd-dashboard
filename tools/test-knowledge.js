// test-knowledge.js – kiểm thử Knowledge (academy/): dữ liệu JSON, giao diện poster / trang chi tiết, quiz 100% mọi module, thi tổng, glossary, flashcard, mobile.
// Chạy: node tools/test-knowledge.js   (cần Playwright; tự mở máy chủ tĩnh)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), R = path.join(ROOT, 'academy', 'content') + path.sep, MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ✗', m); } };
const idx = JSON.parse(fs.readFileSync(R + 'index.json')), mods = [], ids = new Set(), VIS = new Set(['tiles', 'compare', 'bars', 'formula', 'cycle', 'table']);
for (const c of idx.collections) for (const m of JSON.parse(fs.readFileSync(R + c.dir + 'modules.json')).modules) {
  const d = JSON.parse(fs.readFileSync(R + c.dir + m.file)); mods.push(d);
  ok(!ids.has(m.id) && d.id === m.id, 'id trùng / lệch: ' + m.id); ids.add(m.id);
  for (const k of ['title', 'edition', 'icon', 'basics', 'quiz', 'advanced', 'glossary', 'sources']) ok(k in d, m.id + ' thiếu ' + k);
  d.quiz.forEach((q, i) => ok(q.options.length === 4 && q.answer >= 0 && q.answer < 4 && new Set(q.options).size === 4 && q.explain, m.id + ' quiz ' + i));
  d.basics.forEach((b, i) => { if (b.visual) ok(VIS.has(b.visual.type), m.id + ' visual lạ ở phần ' + i); });
  for (const s of d.sources) ok(/^https?:\/\//.test(s.url), m.id + ' nguồn không phải http(s)');
}
console.log('dữ liệu:', idx.collections.length, 'bộ,', mods.length, 'module,', mods.reduce((n, d) => n + d.quiz.length, 0), 'câu quiz,', mods.filter(d => d.facts).length, 'module có con số lớn,', mods.reduce((n, d) => n + d.basics.filter(b => b.visual).length, 0), 'khối trực quan');
const T = (p, ms = 15000) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('quá thời gian')), ms))]);
(async () => {
  await new Promise(r => srv.listen(0, r)); const URL = `http://localhost:${srv.address().port}/academy/index.html`, browser = await chromium.launch(), errs = [];
  const open = async (p, id) => { await p.evaluate(i => document.querySelector('.poster[data-m="' + i + '"]').click(), id); await p.waitForSelector('.hero .rbtn.back'); await p.waitForTimeout(80); };
  const back = async p => { await p.evaluate(() => document.querySelector('.hero [data-a=list]').click()); await p.waitForSelector('.poster'); };
  // desktop + 320 + 390: tràn ngang / lỗi JS ở mọi module
  for (const w of [1280, 390, 320]) {
    const p = await browser.newPage({ viewport: { width: w, height: 800 }, isMobile: w < 500 }); p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.waitForSelector('.poster');
    const ov = async l => { const r = await p.evaluate(() => ({ a: document.documentElement.scrollWidth, w: innerWidth, m: document.getElementById('main').scrollWidth, c: document.getElementById('main').clientWidth })); ok(r.a <= r.w && r.m <= r.c, `tràn ngang ${w}px ở ${l} ${JSON.stringify(r)}`); };
    await ov('danh sách');
    if (w === 1280) { ok(await p.locator('.poster').count() === mods.length, 'số poster = số module'); ok(await p.locator('.rail').count() === idx.collections.length, 'mỗi bộ một carousel');
      await p.click('.chip[data-c=lean]'); ok(await p.locator('.grid .poster').count() === 11, 'lọc bộ lean = 11 thẻ'); await p.click('.chip[data-c=""]'); }
    for (const d of mods) { await T(open(p, d.id), 8000).catch(e => ok(false, 'mở ' + d.id + ': ' + e.message));
      if (w !== 1280) { await ov(d.id); }
      else { ok(await p.locator('.an').count() === d.basics.length, d.id + ' số phần giải phẫu'); ok(await p.locator('.hero-art svg.art').count() === 1, d.id + ' có hình hero'); ok(await p.locator('.tag').count() === d.glossary.length, d.id + ' #thuật ngữ'); }
      await T(back(p), 8000).catch(e => ok(false, 'quay lại ' + d.id + ': ' + e.message)); }
    await p.close();
  }
  // quiz đúng 100% + huy hiệu, mọi module
  const p = await browser.newPage({ viewport: { width: 390, height: 800 }, isMobile: true }); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL); await p.waitForSelector('.poster');
  for (const d of mods) {
    await open(p, d.id); await p.evaluate(() => document.querySelector('.hero [data-t=quiz]').click());
    for (let k = 0; k < d.quiz.length; k++) {
      const qt = (await p.locator('.q').innerText()).trim(), it = d.quiz.find(x => qt.endsWith(x.q.trim())); if (!it) { ok(false, d.id + ' không khớp câu: ' + qt.slice(0, 40)); break; }
      const btns = p.locator('.opt'), n = await btns.count(); for (let j = 0; j < n; j++) if ((await btns.nth(j).innerText()).trim() === it.options[it.answer].trim()) { await btns.nth(j).click(); break; }
      await p.click('[data-a=next]');
    }
    ok(await p.locator('.score').innerText() === '100%', d.id + ' điểm quiz'); await back(p);
  }
  ok(await p.evaluate(() => Object.values(JSON.parse(localStorage.npdAcademy).mods).filter(m => m.badge).length) === mods.length, 'mọi module có huy hiệu bạc sau quiz 100%');
  // thi tổng từng bộ: vàng khi đủ bạc, không lỗi
  await p.click('#nav [data-v=exam]');
  for (const c of idx.collections) { await p.selectOption('#xc', c.id); await p.click('[data-a=exstart]');
    const N = await p.evaluate(() => +document.querySelector('.meta span').innerText.match(/\/(\d+)/)[1]); ok(N > 0 && N <= 30, c.id + ' đề thi ' + N + ' câu');
    for (let k = 0; k < N; k++) { const qt = (await p.locator('.q').innerText()).trim(), it = mods.flatMap(d => d.quiz).find(x => qt.endsWith(x.q.trim())); const btns = p.locator('.opt'), n = await btns.count(); for (let j = 0; j < n; j++) if ((await btns.nth(j).innerText()).trim() === it.options[it.answer].trim()) { await btns.nth(j).click(); break; } await p.click('[data-a=exnext]'); }
    ok(/Chúc mừng/.test(await p.locator('.card').first().innerText()), c.id + ' nhận huy hiệu vàng'); await p.click('[data-a=exquit]'); }
  // glossary + flashcard theo bộ
  await p.click('#nav [data-v=glossary]'); await p.selectOption('#gc', 'mat'); await p.fill('#gs', 'banh'); ok(await p.locator('dt').count() >= 1, 'glossary tìm không dấu theo bộ');
  await p.click('#nav [data-v=cards]'); await p.selectOption('#fm', 'c:lean'); ok(/\/\d+/.test(await p.locator('.meta').first().innerText()), 'flashcard theo bộ');
  // #thuật ngữ trên trang chi tiết mở glossary
  await p.click('#nav [data-v=modules]'); await open(p, 'lean-06-times'); await p.evaluate(() => document.querySelector('.tag').click()); ok(await p.locator('#gs').count() === 1, 'bấm #thuật ngữ → glossary');
  ok(errs.length === 0, 'lỗi JS: ' + errs.slice(0, 2).join(' | '));
  await browser.close(); srv.close(); console.log(bad ? `\nCÓ ${bad} LỖI` : '\nTất cả đạt'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
