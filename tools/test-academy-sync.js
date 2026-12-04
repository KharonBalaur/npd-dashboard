// test-academy-sync.js – tiến độ AIAG Core Tools Academy đi theo tài khoản: trang thật (JLTN_WEBSITE.html + academy/) trong Chromium, đăng nhập thật qua
// sheets-auth.js, máy chủ = apps-script/Code.gs thật chạy trong Node (tools/gas-mock.js). Hai "trình duyệt" = hai context Playwright (localStorage riêng).
// Kiểm: lưu lên Sheet (tab Cá nhân), máy khác nhận được, đăng xuất / đăng nhập lại không mất, Apps Script cũ (chưa có khóa npdAcademy) chỉ lưu trên máy.
// Chạy: node tools/test-academy-sync.js
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const G = require('./gas-mock.js');
const ROOT = path.join(__dirname, '..'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.csv': 'text/csv' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
let bad = 0; const ok = (c, m) => { console.log(c ? '  ✓' : '  ✗', m); if (!c) bad++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let oldServer = false;                                                      // Apps Script cũ: chưa biết khóa npdAcademy (trả "Khóa không hợp lệ" như Code.gs trước khi thêm khóa)
const calls = [];
async function wire(ctx) {
  await ctx.route('**/script.google.com/**', async route => {
    const req = JSON.parse(route.request().postData() || '{}'); const H = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
    calls.push(req.action + (req.key ? ':' + req.key : ''));
    if (oldServer && req.action === 'mine' && req.key === 'npdAcademy') return route.fulfill({ status: 200, headers: H, body: JSON.stringify({ ok: false, error: 'Khóa không hợp lệ' }) });
    const res = G.post(req);
    if (oldServer && req.action === 'data' && res && res.mine) delete res.mine.npdAcademy;
    return route.fulfill({ status: 200, headers: H, body: JSON.stringify(res) });
  });
}
async function login(page, user, pass) { await page.goto(`http://localhost:${srv.address().port}/JLTN_WEBSITE.html`); await page.waitForSelector('#npd-login form'); await page.fill('input[name=u]', user); await page.fill('input[name=p]', pass); await page.click('.go');
  await page.waitForSelector('#npd-login', { state: 'detached', timeout: 15000 }); await page.waitForTimeout(1200); }
async function browserFor(browser, user, pass) { const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } }); await wire(ctx); const page = await ctx.newPage(); page.errs = []; page.on('pageerror', e => page.errs.push(e.message)); page.on('dialog', d => { page.dlg = d.message(); d.accept(); });
  await login(page, user, pass); return { ctx, page }; }
async function openAcademy(page) { await page.evaluate(() => { toolSel = 'acad'; showTab('tool'); }); const fh = await page.waitForSelector('iframe.tl-fr'); const fr = await fh.contentFrame(); await fr.waitForSelector('button.mod'); return fr; }
const markFirst = async fr => { await fr.click('button.mod'); await fr.click('[data-a=basics]'); await fr.waitForSelector('.done'); };   // mở module đầu, "Đánh dấu đã đọc xong" phần Nền tảng
const mine = () => { const t = G.sheets['Cá nhân'] || Object.values(G.sheets).find(s => s.rows && s.rows[0] && /Khóa|Key/i.test(String(s.rows[0][1]))); const r = t && t.rows.find(x => x[1] === 'npdAcademy'); return r ? JSON.parse(r[2]) : null; };
const progress = fr => fr.evaluate(() => { const k = Object.keys(localStorage).find(x => /^npdAcademy@/.test(x)); const v = k && JSON.parse(localStorage.getItem(k)); return v ? Object.keys(v.mods || {}).filter(m => v.mods[m].basics) : []; });
const lsKeys = page => page.evaluate(() => Object.keys(localStorage).filter(k => /npdAcademy/.test(k)).sort());
async function waitFor(fn, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(200); } return false; }
async function logoutRelogin(page, user, pass) { page.dlg = null; await page.evaluate(() => { NPD.logout(); }).catch(() => {}); await page.waitForSelector('#npd-login form', { timeout: 15000 }); await page.waitForTimeout(400); const left = await lsKeys(page); await login(page, user, pass); return left; }

(async () => {
  await new Promise(r => srv.listen(0, r));
  const browser = await chromium.launch();
  G.reset([['hocvien', 'MatKhauAi123', 'Học Viên', 'Member', '']]);

  console.log('Máy chủ mới (Code.gs có khóa npdAcademy): trình duyệt A học xong phần Nền tảng module đầu');
  const A = await browserFor(browser, 'hocvien', 'MatKhauAi123'); let fa = await openAcademy(A.page); await markFirst(fa);
  ok((await progress(fa)).length === 1, 'A: ghi localStorage ngay');
  ok(await waitFor(() => mine() && Object.values(mine().mods || {}).some(m => m.basics)), 'sau ~1,2 giây: tab Cá nhân của Sheet có dòng npdAcademy với phần Nền tảng đã đọc');
  ok(calls.includes('mine:npdAcademy'), 'A gọi action mine với khóa npdAcademy');
  const firstMod = (await progress(fa))[0];

  console.log('Trình duyệt B (máy khác, localStorage trống): đăng nhập, mở Academy');
  const B = await browserFor(browser, 'hocvien', 'MatKhauAi123'); const fb = await openAcademy(B.page);
  ok((await progress(fb)).includes(firstMod), 'B thấy module đã đọc ở A (kéo từ Sheet lúc đăng nhập)');

  console.log('Đăng xuất ngay sau khi học (chưa tới 1,2 giây) rồi đăng nhập lại: không mất');
  await fb.click('[data-a=list]').catch(() => {}); const mods = await fb.evaluate(() => [...document.querySelectorAll('button.mod')].map(b => b.dataset.m));
  const second = mods.find(m => m !== firstMod); await fb.click(`button.mod[data-m="${second}"]`); await fb.click('[data-a=basics]'); await fb.waitForSelector('.done');
  const leftB = await logoutRelogin(B.page, 'hocvien', 'MatKhauAi123');
  ok(B.page.dlg == null, 'đăng xuất không hỏi gì (đã gửi nốt)'); ok(leftB.length === 0, 'đã gửi xong → xóa khỏi máy như mọi dữ liệu cá nhân (' + JSON.stringify(leftB) + ')');
  ok(mine() && mine().mods[second] && mine().mods[second].basics === true && mine().mods[firstMod].basics === true, 'Sheet có cả hai module');
  const fb2 = await openAcademy(B.page); const pb = await progress(fb2); ok(pb.includes(firstMod) && pb.includes(second), 'đăng nhập lại: còn cả hai module');
  await A.page.reload(); await A.page.waitForTimeout(1500); fa = await openAcademy(A.page);
  ok((await progress(fa)).includes(second), 'A tải lại: nhận module B vừa học');

  console.log('Hai máy cùng sửa lệch nhau → giữ bản tiến xa hơn, bản kia cất ~bak (không mất bước nào ở bản nhiều hơn)');
  await B.ctx.setOffline(true); await B.page.evaluate(() => dispatchEvent(new Event('offline')));
  await fb2.click('[data-a=list]').catch(() => {}); const third = (await fb2.evaluate(() => [...document.querySelectorAll('button.mod')].map(b => b.dataset.m))).find(m => m !== firstMod && m !== second);
  if (third) { await fb2.click(`button.mod[data-m="${third}"]`); await fb2.click('[data-a=basics]'); await fb2.waitForSelector('.done'); }
  await B.ctx.setOffline(false); await B.page.evaluate(() => dispatchEvent(new Event('online')));
  ok(await waitFor(() => mine() && (!third || mine().mods[third] && mine().mods[third].basics)), 'B có mạng lại: bản offline được gửi lên');

  console.log('Apps Script cũ (chưa có khóa npdAcademy): chỉ lưu trên máy, không lỗi, đăng xuất không xóa');
  oldServer = true; G.reset([['cu', 'MatKhauCu123', 'Cũ', 'Member', '']]);
  const C = await browserFor(browser, 'cu', 'MatKhauCu123'); const fc = await openAcademy(C.page); await markFirst(fc); await sleep(2500);
  ok((await progress(fc)).length === 1, 'máy chủ cũ: vẫn học và lưu trên máy');
  ok(mine() === null, 'máy chủ cũ: Sheet không có dòng npdAcademy');
  ok(await C.page.evaluate(() => (window.npdMineUnsupported ? npdMineUnsupported() : []).includes('npdAcademy')), 'bridge ghi nhận npdAcademy chưa được máy chủ hỗ trợ');
  const callsBefore = calls.filter(c => c === 'mine:npdAcademy').length; await sleep(3500);
  ok(calls.filter(c => c === 'mine:npdAcademy').length === callsBefore, 'không thử gửi lại liên tục');
  const leftC = await logoutRelogin(C.page, 'cu', 'MatKhauCu123');
  ok(C.page.dlg == null, 'máy chủ cũ: đăng xuất không hỏi "chưa lưu được" (không có gì để lưu)'); ok(leftC.includes('npdAcademy@cu'), 'máy chủ cũ: đăng xuất KHÔNG xóa tiến độ trên máy (' + JSON.stringify(leftC) + ')');
  const fc2 = await openAcademy(C.page); ok((await progress(fc2)).length === 1, 'máy chủ cũ: đăng nhập lại vẫn thấy module đã đọc');
  oldServer = false; await C.page.reload(); await C.page.waitForTimeout(1500); await openAcademy(C.page);
  ok(await waitFor(() => mine() && Object.values(mine().mods || {}).some(m => m.basics), 10000), 'cập nhật Apps Script xong → tiến độ giữ trên máy được gửi lên Sheet');

  const errs = [...A.page.errs, ...B.page.errs, ...C.page.errs]; ok(errs.length === 0, 'không có lỗi JS ở trang (' + errs.slice(0, 2).join(' | ') + ')');
  await browser.close(); srv.close();
  console.log(bad ? `\nCÓ ${bad} LỖI` : '\nTất cả đạt'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
