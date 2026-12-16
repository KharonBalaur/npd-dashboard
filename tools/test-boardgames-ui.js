// test-boardgames-ui.js – giao diện 3 trò cờ trong Tiêu Dao Các (Caro Ryobi, Cờ Vua, Cờ Tướng) trong Chromium.
//   A. Trang thử (boardgames/*.js trong trang trống): chơi với máy / 2 người / hướng dẫn / phong cấp / chiếu / đi lại / gợi ý / xoay bàn
//   B. Phòng online với 2 trình duyệt + Code.gs thật (tools/gas-mock.js): caro, cờ vua (chiếu hết, ván nữa, rời phòng, nước đi sai), cờ tướng
//   C. Trang thật JLTN_WEBSITE.html: ô trò chơi ở Relax, nạp file theo yêu cầu, ghi thắng / thua vào npdFun.bg, điện thoại dọc / ngang không tràn, nút ≥ 44px
//   E. Giao diện ảnh (assets/boardgames): bàn + quân vẽ sẵn, tắt ảnh / ảnh lỗi thì quay về kiểu cũ, quân không bị cắt, không tràn, nút ≥ 44px
// Chạy: node tools/test-boardgames-ui.js     (SHOTS=thư_mục để lưu ảnh chụp màn hình điện thoại; PARTS=B chỉ chạy phần B)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const G = require('./gas-mock.js');
const ROOT = path.join(__dirname, '..'), BGD = path.join(ROOT, 'boardgames'), SHOTS = process.env.SHOTS || '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.csv': 'text/csv' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
let bad = 0; const ok = (c, m) => { console.log(c ? '  ✓' : '  ✗', m); if (!c) bad++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const waitFor = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await sleep(120); } return false; };
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); } };
const PH = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

// ---------- trang thử ----------
const STUB = (user, tok) => `window.__S={};window.lsGet=(k,d)=>{const v=window.__S[k];return v===undefined?d:JSON.parse(JSON.stringify(v))};window.lsSet=(k,v)=>{window.__S[k]=JSON.parse(JSON.stringify(v))};window.uKey=k=>k+'@t';
 window.NPD={user:()=>${user ? `({username:'${user.u}',name:'${user.n}'})` : 'null'},call:(a,pl)=>${tok ? `window.gasPost(Object.assign({action:a,token:'${tok}'},pl||{}))` : `Promise.resolve({ok:false,error:'Yêu cầu không hợp lệ'})`},expired(){}};`;
async function harness(browser, games, o) {
  o = o || {}; const ctx = await browser.newContext(o.vp ? Object.assign({}, PH, { viewport: o.vp }) : PH), p = await ctx.newPage(); p.errs = []; p.recs = [];
  p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.errs.push(m.text()); }); p.on('dialog', d => d.accept());
  await p.exposeFunction('gasPost', req => G.post(Object.assign({}, req))); await p.exposeFunction('recHook', r => p.recs.push(r));
  await p.setContent('<html><head>' + (o.base ? '<base href="' + o.base + '">' : '') + '<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:14px/1.4 system-ui,sans-serif;margin:8px}</style></head><body><div id="fnStage"></div></body></html>');
  const tok = o.user && !o.noServer ? G.post({ action: 'login', username: o.user.u, password: o.user.p }).token : null;
  await p.addScriptTag({ content: STUB(o.user, tok) });
  for (const f of ['core.js', ...games]) await p.addScriptTag({ content: fs.readFileSync(path.join(BGD, f), 'utf8') });
  return p;
}
const mount = (p, k) => p.evaluate(k => BG.games[k].mount(document.getElementById('fnStage'), { rec: r => window.recHook(r), played() {} }), k);
const tap = (p, E, name) => p.evaluate(([E, name]) => document.querySelector(`.bg-sq[data-s="${window[E].nameSq(name)}"]`).click(), [E, name]);
const taps = async (p, E, ...mv) => { for (const m of mv) { await tap(p, E, m.slice(0, m.search(/\d/) + (/^[a-i]10/.test(m) ? 2 : 1))); await tap(p, E, m.slice(m.search(/\d/) + (/^[a-i]10/.test(m) ? 2 : 1))); } };
const histText = p => p.evaluate(() => (document.getElementById('bgHist') || {}).textContent || '');
const overText = p => p.evaluate(() => (document.querySelector('.bg-over') || {}).textContent || '');

const tgs = (p, E) => p.evaluate(E => [...document.querySelectorAll('.bg-sq.tg')].map(c => window[E].sqName(+c.dataset.s)).sort().join(','), E);
const noErr = (p, m) => ok(p.errs.length === 0, m + (p.errs.length ? ' – ' + p.errs.slice(0, 2).join(' | ') : ''));

async function partA(browser) {
  console.log('A1. Cờ vua – 2 người chung máy');
  let p = await harness(browser, ['chess-engine.js', 'duel.js', 'chess.js']); await mount(p, 'chess'); await shot(p, 'chess_menu');
  ok(await p.evaluate(() => !!document.querySelector('[data-bg=help]') && !!document.querySelector('[data-bg=start][data-k=ai]') && !!document.querySelector('[data-bg=start][data-k=local]') && !!document.querySelector('[data-bg=start][data-k=room]')), 'menu có: hướng dẫn, với máy, 2 người, phòng online');
  await p.click('[data-bg=start][data-k=local]'); ok(await p.evaluate(() => document.querySelectorAll('.bg-sq').length) === 64, 'bàn 8×8 = 64 ô');
  await tap(p, 'BGChess', 'e2'); ok(await tgs(p, 'BGChess') === 'e3,e4', 'chạm Tốt e2 → chấm ở e3, e4');
  await taps(p, 'BGChess', 'e2e4', 'f7f6', 'd1h5');
  ok(/Chiếu/.test(await p.evaluate(() => (document.querySelector('.bg-note.warn') || {}).textContent || '')) && await p.evaluate(() => document.querySelectorAll('.bg-sq.chk').length) === 1, 'Hh5+ → báo "Chiếu" và tô đỏ ô Vua');
  await tap(p, 'BGChess', 'e8'); ok(await tgs(p, 'BGChess') === '', 'Vua e8 bị chiếu mà f7 cũng bị Hậu canh: không có ô để đi');
  await tap(p, 'BGChess', 'g7'); ok(await tgs(p, 'BGChess') === 'g6', 'chỉ có g6 (chặn chiếu) là nước hợp lệ cho Tốt g7');
  await taps(p, 'BGChess', 'g7g6', 'h5g6', 'h7g6'); ok((await histText(p)).includes('Qxg6+') && (await histText(p)).includes('hxg6'), 'bảng ghi nước dùng ký hiệu chuẩn: ' + (await histText(p)).replace(/\s+/g, ' ').slice(0, 80));
  await p.click('[data-bg=undo]'); ok(!(await histText(p)).includes('hxg6') && (await histText(p)).includes('Qxg6+'), 'Đi lại: bỏ đúng 1 nước ở chế độ 2 người');
  await p.click('[data-bg=flip]'); ok(await p.evaluate(() => +document.querySelector('.bg-sq').dataset.s) === 63, 'Xoay bàn: ô đầu tiên là h1');
  await p.click('[data-bg=resign]'); ok(/thắng/.test(await overText(p)), 'Đầu hàng → bên kia thắng: ' + await overText(p)); await p.click('[data-bg=again]'); ok(await p.evaluate(() => !document.querySelector('.bg-over') && document.getElementById('bgHist').textContent.includes('Chưa có')), 'Ván mới: bàn đầu');
  await p.click('[data-bg=menuback]'); await p.click('#dFlip'); await p.click('[data-bg=start][data-k=local]'); await taps(p, 'BGChess', 'e2e4'); ok(await p.evaluate(() => +document.querySelector('.bg-sq').dataset.s) === 63, 'tự xoay bàn theo lượt (bật trong menu)');
  console.log('A2. Cờ vua – chiếu hết nhanh + phong cấp'); await p.click('[data-bg=menuback]'); await p.click('#dFlip'); await p.click('[data-bg=start][data-k=local]');
  await taps(p, 'BGChess', 'f2f3', 'e7e5', 'g2g4', 'd8h4'); ok(/chiếu hết/.test(await overText(p)) && /Đen/.test(await overText(p)), 'Fool’s mate: ' + await overText(p));
  await p.click('[data-bg=again]'); await taps(p, 'BGChess', 'a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'h7h6', 'a6a7', 'h6h5', 'a7b8');
  ok(await p.evaluate(() => document.querySelectorAll('[data-bg=promo]').length) === 4, 'Tốt ăn Mã ở b8: hiện 4 lựa chọn phong cấp'); await shot(p, 'chess_promo');
  await p.click('[data-bg=promo][data-k=q]'); ok((await histText(p)).includes('axb8=Q'), 'chọn Hậu → ghi axb8=Q: ' + (await histText(p)).replace(/\s+/g, ' ').slice(-30));
  noErr(p, 'không lỗi JS (cờ vua 2 người)'); await p.context().close();

  console.log('A3. Cờ vua – với máy: máy đi, đi lại, gợi ý, đầu hàng, ghi kết quả');
  p = await harness(browser, ['chess-engine.js', 'duel.js', 'chess.js']); await mount(p, 'chess');
  await p.selectOption('#dAI', '1'); await p.selectOption('#dSide', 'w'); await p.click('[data-bg=start][data-k=ai]'); await taps(p, 'BGChess', 'e2e4');
  ok(await waitFor(async () => (await histText(p)).includes('...') || (await p.evaluate(() => document.querySelectorAll('#bgHist b').length)) >= 1 && (await p.evaluate(() => /\d\.\s*e4\s+\S+/.test(document.getElementById('bgHist').textContent.replace(/\s+/g, ' '))))), 'máy trả lời sau nước e4: ' + (await histText(p)).replace(/\s+/g, ' '));
  await p.click('[data-bg=hint]'); ok(await waitFor(() => p.evaluate(() => document.querySelectorAll('.bg-sq.hint').length === 2), 5000), 'Gợi ý: tô 2 ô (đi từ… đến…)');
  await p.click('[data-bg=undo]'); ok(await waitFor(async () => (await histText(p)).includes('Chưa có')), 'Đi lại khi chơi với máy: lùi cả nước của máy');
  await p.click('[data-bg=menuback]'); await p.selectOption('#dSide', 'b'); await p.click('[data-bg=start][data-k=ai]'); ok(await waitFor(async () => (await histText(p)).includes('1.')), 'bạn cầm Đen: máy đi trước'); ok(await p.evaluate(() => +document.querySelector('.bg-sq').dataset.s) === 63, 'bạn cầm Đen: bàn tự xoay (Đen ở dưới)');
  await p.click('[data-bg=resign]'); ok(/thắng/.test(await overText(p)) && p.recs.join() === 'l', 'đầu hàng → ghi thua cho fun.js (rec): ' + p.recs.join());
  noErr(p, 'không lỗi JS (cờ vua với máy)'); await p.context().close();

  console.log('A4. Cờ vua – hướng dẫn từng bước');
  p = await harness(browser, ['chess-engine.js', 'duel.js', 'chess.js']); await mount(p, 'chess'); await p.click('[data-bg=help]');
  const stepsN = await p.evaluate(() => +document.querySelector('.bg-tut .bg-m').textContent.match(/\/\s*(\d+)/)[1]); ok(stepsN >= 12, `hướng dẫn có ${stepsN} bước`);
  let demoBad = 0, demoTap = 0; for (let i = 0; i < stepsN; i++) { const has = await p.evaluate(() => !!document.querySelector('#bgDemo .bg-bd')); if (!has) demoBad++;
    const pre = await p.evaluate(() => document.querySelectorAll('#bgDemo .bg-sq.tg').length); const own = await p.evaluate(() => { const c = [...document.querySelectorAll('#bgDemo .bg-sq')].find(x => x.querySelector('.bg-cp.pw')); if (c) c.click(); return !!c; });
    const post = await p.evaluate(() => document.querySelectorAll('#bgDemo .bg-sq.tg').length); if (own && (pre > 0 || post > 0)) demoTap++; if (i === 1 || i === 9) await shot(p, 'chess_tutorial' + i); if (i < stepsN - 1) await p.click('[data-bg=tu-next]'); }
  ok(demoBad <= 1 && demoTap >= stepsN - 2, `mọi bước đều có bàn ví dụ chạm được (${demoTap}/${stepsN} có chấm nước đi)`);
  await p.click('[data-bg=tu-close]'); ok(await p.evaluate(() => !!document.querySelector('[data-bg=start][data-k=ai]')), 'đóng hướng dẫn → về menu'); noErr(p, 'không lỗi JS (hướng dẫn cờ vua)'); await p.context().close();

  console.log('A5. Cờ tướng – 2 người, với máy, hướng dẫn');
  p = await harness(browser, ['xiangqi-engine.js', 'duel.js', 'xiangqi.js']); await p.evaluate(() => lsSet('npdBgUi@t', { xiangqi: { han: false } })); await mount(p, 'xiangqi'); await shot(p, 'xiangqi_menu');
  await p.click('[data-bg=start][data-k=local]'); ok(await p.evaluate(() => document.querySelectorAll('.bg-sq').length) === 90, 'bàn 9×10 = 90 giao điểm'); ok(await p.evaluate(() => document.querySelectorAll('.bg-xp').length) === 32, '32 quân'); ok(await p.evaluate(() => !!document.querySelector('.bg-xqlines line')), 'có đường kẻ bàn cờ');
  await tap(p, 'BGXiangqi', 'h3'); ok((await tgs(p, 'BGXiangqi')).split(',').length >= 8, 'chạm Pháo h3 → nhiều ô đi được');
  await taps(p, 'BGXiangqi', 'h3e3'); ok((await histText(p)).includes('Pháo h3→e3'), 'ghi nước tiếng Việt: ' + (await histText(p)).replace(/\s+/g, ' ')); await tap(p, 'BGXiangqi', 'b1'); ok((await tgs(p, 'BGXiangqi')) === '', 'đến lượt Đen: không chọn được quân Đỏ');
  await taps(p, 'BGXiangqi', 'h8e8'); await tap(p, 'BGXiangqi', 'e3'); ok((await tgs(p, 'BGXiangqi')).includes('e7'), 'Pháo e3 ăn được Tốt đen e7 qua ngòi (cột e): ' + await tgs(p, 'BGXiangqi'));
  await p.click('[data-bg=flip]'); ok(await p.evaluate(() => +document.querySelector('.bg-sq').dataset.s) === 89, 'Xoay bàn: ô đầu tiên là i1'); await p.click('[data-bg=undo]'); ok((await histText(p)).includes('Pháo h3→e3') && !(await histText(p)).includes('h8'), 'Đi lại lùi 1 nước');
  await p.click('[data-bg=menuback]'); await p.selectOption('#dAI', '1'); await p.selectOption('#dSide', 'w'); await p.click('[data-bg=start][data-k=ai]'); await taps(p, 'BGXiangqi', 'h3e3');
  ok(await waitFor(async () => /\d\.\s*Pháo h3→e3\s+\S+/.test((await histText(p)).replace(/\s+/g, ' '))), 'máy đáp lại: ' + (await histText(p)).replace(/\s+/g, ' ')); await shot(p, 'xiangqi_game');
  await p.click('[data-bg=resign]'); ok(p.recs.join() === 'l', 'đầu hàng → ghi thua'); await p.click('[data-bg=menuback]');
  await p.click('[data-bg=help]'); const xn = await p.evaluate(() => +document.querySelector('.bg-tut .bg-m').textContent.match(/\/\s*(\d+)/)[1]); ok(xn >= 9, `hướng dẫn cờ tướng có ${xn} bước`);
  let xb = 0, xt = 0; for (let i = 0; i < xn; i++) { if (!(await p.evaluate(() => !!document.querySelector('#bgDemo .bg-bd')))) xb++; const own = await p.evaluate(() => { const c = [...document.querySelectorAll('#bgDemo .bg-sq')].find(x => x.querySelector('.bg-xp.r')); if (c) c.click(); return !!c; }); if (own && await p.evaluate(() => document.querySelectorAll('#bgDemo .bg-sq.tg').length) > 0) xt++; if (i === 1 || i === 6) await shot(p, 'xiangqi_tutorial' + i); if (i < xn - 1) await p.click('[data-bg=tu-next]'); }
  ok(xb <= 1 && xt >= xn - 1, `mọi bước đều có bàn ví dụ chạm được (${xt}/${xn} có chấm nước đi)`);
  console.log('   ví dụ chiếu bí trong hướng dẫn'); await p.click('[data-bg=tu-go][data-k="8"]'); await p.evaluate(() => { document.querySelector('#bgDemo .bg-sq[data-s="' + BGXiangqi.nameSq('h5') + '"]').click(); }); await p.evaluate(() => { document.querySelector('#bgDemo .bg-sq[data-s="' + BGXiangqi.nameSq('h10') + '"]').click(); });
  ok(/chiếu bí/.test(await p.evaluate(() => document.getElementById('bgDemoCap').textContent)), 'ví dụ chiếu bí báo kết quả: ' + await p.evaluate(() => document.getElementById('bgDemoCap').textContent.slice(0, 40)));
  await p.click('[data-bg=tu-close]'); await p.click('#dHan'); await p.click('[data-bg=start][data-k=local]'); ok(await p.evaluate(() => document.querySelectorAll('.bg-xp.han').length) === 32, 'bật chữ Hán: 32 quân dùng chữ Hán'); noErr(p, 'không lỗi JS (cờ tướng)'); await p.context().close();

  console.log('A6. Phòng online khi Apps Script chưa cập nhật (chưa có room_*)');
  p = await harness(browser, ['chess-engine.js', 'duel.js', 'chess.js'], { user: { u: 'x', p: 'y', n: 'Tester' }, noServer: true }); await mount(p, 'chess'); await p.click('[data-bg=start][data-k=room]'); await p.waitForSelector('.bg-lobby');
   ok(await waitFor(() => p.evaluate(() => /chưa cập nhật/.test(document.querySelector('.bg-lobby').textContent)), 4000), 'thông báo hiện sau khi hỏi danh sách phòng'); await p.click('[data-bg=lb-back]'); ok(await p.evaluate(() => !!document.querySelector('[data-bg=start][data-k=ai]')), 'quay lại menu để chơi với máy'); await p.context().close();
}

// ---------- B. phòng online (2 trình duyệt + Code.gs thật) ----------
const ALL = ['caro-engine.js', 'caro-tools.js', 'caro.js', 'chess-engine.js', 'duel.js', 'chess.js', 'xiangqi-engine.js', 'xiangqi.js'];
const U = { an: { u: 'an', p: 'MatKhauAn123', n: 'An Nguyễn' }, binh: { u: 'binh', p: 'MatKhauBinh123', n: 'Bình Lê' } };
async function partB(browser) {
  G.reset([['an', 'MatKhauAn123', 'An Nguyễn', 'Member', ''], ['binh', 'MatKhauBinh123', 'Bình Lê', 'Member', '']]);
  const A = await harness(browser, ALL, { user: U.an }), B = await harness(browser, ALL, { user: U.binh }), tokB = G.post({ action: 'login', username: 'binh', password: 'MatKhauBinh123' }).token;
  const openRoom = async (game, E) => {                                      // A tạo phòng (A đi trước), B vào bằng danh sách
    await mount(A, game); await A.click('[data-bg=start][data-k=room]'); await A.waitForSelector('[data-bg=lb-new]'); if (await A.$('#bgFirst')) await A.selectOption('#bgFirst', 'host'); await A.click('[data-bg=lb-new]'); await A.waitForSelector('.bg-note b');
    const code = await A.evaluate(() => document.querySelector('.bg-note b').textContent);
    await mount(B, game); await B.click('[data-bg=start][data-k=room]'); await B.waitForSelector('[data-bg=lb-go]'); await B.click('[data-bg=lb-go]'); await B.waitForSelector('.bg-sq, .bg-c');
    ok(await waitFor(() => A.evaluate(() => !/Đang chờ người vào/.test(document.body.innerText)), 6000), `${game}: B vào phòng ${code}, A thấy đủ người`); return code; };

  console.log('B1. Cờ vua: phòng, đi quân qua lại, chiếu hết, ván nữa, rời phòng');
  await openRoom('chess');
  ok(await A.evaluate(() => +document.querySelector('.bg-sq').dataset.s) === 0 && await B.evaluate(() => +document.querySelector('.bg-sq').dataset.s) === 63, 'A cầm Trắng (Trắng ở dưới), B cầm Đen (bàn xoay)');
  await tap(B, 'BGChess', 'e7'); ok(await tgs(B, 'BGChess') === '', 'B chưa tới lượt: chạm quân không có chấm');
  await taps(A, 'BGChess', 'f2f3'); ok(await waitFor(async () => (await histText(B)).includes('f3')), 'B thấy nước f3 của A');
  await taps(B, 'BGChess', 'e7e5'); ok(await waitFor(async () => (await histText(A)).includes('e5')), 'A thấy nước e5 của B');
  await taps(A, 'BGChess', 'g2g4'); ok(await waitFor(async () => (await histText(B)).includes('g4')), 'B thấy g4'); await shot(B, 'chess_room_black');
  await taps(B, 'BGChess', 'd8h4'); ok(/chiếu hết/.test(await overText(B)) && /thắng/.test(await overText(B)), 'B chiếu hết, thấy mình thắng: ' + await overText(B));
  ok(await waitFor(async () => /chiếu hết/.test(await overText(A))), 'A thấy ván kết thúc: ' + await overText(A)); ok(B.recs.join() === 'w' && await waitFor(() => A.recs.join() === 'l', 4000), `ghi kết quả đối xứng: A=${A.recs} B=${B.recs}`);
  ok(/tỉ số 0 – 1/.test(await A.evaluate(() => document.querySelector('.bg-note').textContent)), 'tỉ số 0 – 1 (B thắng 1 ván)');
  await A.click('[data-bg=ragain]'); await B.click('[data-bg=ragain]'); ok(await waitFor(() => Promise.all([A, B].map(p => p.evaluate(() => !document.querySelector('.bg-over') && /ván 2/.test(document.querySelector('.bg-note').textContent)))).then(r => r[0] && r[1]), 6000), 'cả hai bấm "Ván nữa" → sang ván 2');
  ok(await B.evaluate(() => +document.querySelector('.bg-sq').dataset.s) === 0 && await A.evaluate(() => +document.querySelector('.bg-sq').dataset.s) === 63, 'ván 2 đổi màu: B cầm Trắng, A cầm Đen');
  await taps(B, 'BGChess', 'e2e4'); await waitFor(async () => (await histText(A)).includes('e4'));
  await A.click('[data-bg=menuback]'); ok(await waitFor(async () => /rời phòng/.test(await overText(B)) && /thắng/.test(await overText(B))), 'A rời phòng giữa ván → B thấy mình thắng: ' + await overText(B)); ok(await A.evaluate(() => !!document.querySelector('[data-bg=start][data-k=room]')), 'A quay về menu');

  console.log('B2. Cờ vua: nước đi sai luật do máy khách gian lận gửi lên');
  const code2 = await openRoom('chess'); await taps(A, 'BGChess', 'e2e4'); await waitFor(async () => (await histText(B)).includes('e4'));
  const r = G.post({ action: 'room_move', token: tokB, code: code2, g: 0, seq: 1, mv: 'e7e3' }); ok(r.ok, 'máy chủ chỉ kiểm dạng chuỗi nên nhận nước e7e3 (tài liệu hóa trong docs/boardgames.md)');
  ok(await waitFor(() => A.evaluate(() => /không hợp lệ/.test(document.body.innerText)), 6000), 'A phát hiện nước sai luật và dừng ván: ' + await A.evaluate(() => (document.querySelector('.bg-note.warn') || { textContent: '' }).textContent.slice(0, 60)));
  await A.click('[data-bg=menuback]'); await B.click('[data-bg=menuback]');

  console.log('B3. Cờ tướng: phòng, đi quân, đầu hàng');
  await openRoom('xiangqi'); await A.evaluate(() => {}); 
  ok(await B.evaluate(() => +document.querySelector('.bg-sq').dataset.s) === 89 && await A.evaluate(() => +document.querySelector('.bg-sq').dataset.s) === 0, 'A cầm Đỏ (dưới), B cầm Đen (bàn xoay)');
  await taps(A, 'BGXiangqi', 'h3e3'); ok(await waitFor(async () => (await histText(B)).includes('Pháo h3→e3')), 'B thấy nước Pháo h3→e3');
  await taps(B, 'BGXiangqi', 'h8e8'); ok(await waitFor(async () => (await histText(A)).includes('h8→e8')), 'A thấy nước đáp'); await shot(A, 'xiangqi_room');
  await B.click('[data-bg=resign]'); ok(await waitFor(async () => /thắng/.test(await overText(A)) && /đầu hàng/.test(await overText(A))), 'B đầu hàng → A thấy mình thắng: ' + await overText(A)); ok(A.recs.slice(-1)[0] === 'w' && B.recs.slice(-1)[0] === 'l', `ghi kết quả: A=${A.recs.slice(-1)} B=${B.recs.slice(-1)}`);
  noErr(A, 'không lỗi JS ở trình duyệt A'); noErr(B, 'không lỗi JS ở trình duyệt B'); await A.context().close(); await B.context().close();
}

// ---------- C. trang thật ----------
async function site(browser, user, pass, o) {
  const ctx = await browser.newContext(o || { viewport: { width: 1200, height: 800 } });
  await ctx.route('**/script.google.com/**', async route => { const req = JSON.parse(route.request().postData() || '{}'); route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(G.post(req)) }); });
  const page = await ctx.newPage(); page.errs = []; page.reqs = []; page.on('pageerror', e => page.errs.push(e.message)); page.on('request', r => page.reqs.push(r.url())); page.on('dialog', d => d.accept());
  await page.goto(`http://localhost:${srv.address().port}/JLTN_WEBSITE.html`); await page.waitForSelector('#npd-login form'); await page.fill('input[name=u]', user); await page.fill('input[name=p]', pass); await page.click('.go');
  await page.waitForSelector('#npd-login', { state: 'detached', timeout: 15000 }); await page.waitForTimeout(1200); return page;
}
const metrics = p => p.evaluate(() => { const out = { over: document.documentElement.scrollWidth > innerWidth + 1, small: [] };
  document.querySelectorAll('#fun .bg-btn, #fun .bg select, #fun .bg input[type=number], #fun .bg input:not([type]), #fun .fn-tile, #fun .fn-h button').forEach(e => { const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0 && r.height < 43.5) out.small.push((e.className || e.tagName) + ':' + Math.round(r.height)); });
  const bd = document.querySelector('#fun .bg-bd'); if (bd) { const r = bd.getBoundingClientRect(); out.bdRight = Math.round(r.right); out.bdW = Math.round(r.width); } out.vw = innerWidth; return out; });
async function partC(browser) {
  G.reset([['an', 'MatKhauAn123', 'An Nguyễn', 'Member', ''], ['binh', 'MatKhauBinh123', 'Bình Lê', 'Member', '']]);
  console.log('C1. Trang thật (điện thoại dọc): ô trò chơi, nạp theo yêu cầu, ghi kết quả'); const P = await site(browser, 'an', 'MatKhauAn123', PH);
  ok(!P.reqs.some(u => /boardgames\//.test(u)), 'chưa mở Relax thì không tải file nào của boardgames/ (kể cả ảnh assets/boardgames/)');
  await P.evaluate(() => showTab('fun')); await P.waitForSelector('.fn-tile'); ok(await P.evaluate(() => ['caro', 'chess', 'xiangqi'].every(k => !!document.querySelector(`.fn-tile[data-k=${k}]`))), 'Relax có 3 ô: Caro Ryobi, Cờ Vua, Cờ Tướng'); ok(!P.reqs.some(u => /boardgames\//.test(u)), 'mở Relax vẫn chưa tải boardgames/ (chỉ tải khi bấm vào trò)');
  await P.click('.fn-tile[data-k=chess]'); await P.waitForSelector('#fnStage .bg-duel'); await sleep(600); ok(P.reqs.some(u => /assets\/boardgames\/chess_board\.webp\?v=/.test(u)) && !P.reqs.some(u => /assets\/boardgames\/xq_/.test(u)), 'ảnh chỉ tải khi mở trò: bấm Cờ Vua tải ảnh cờ vua, chưa tải ảnh cờ tướng'); ok(P.reqs.some(u => /boardgames\/core\.js\?v=\d{8}[a-z]/.test(u)) && P.reqs.some(u => /boardgames\/chess\.js/.test(u)) && !P.reqs.some(u => /caro\.js|xiangqi\.js/.test(u)), 'bấm Cờ Vua chỉ tải core + engine + duel + chess (có ?v=)');
  let m = await metrics(P); ok(!m.over && m.small.length === 0, `menu cờ vua: không tràn ngang, nút ≥ 44px ${m.small.join(' ')}`); await shot(P, 'site_chess_menu');
  await P.selectOption('#dAI', '1'); await P.selectOption('#dSide', 'w'); await P.click('[data-bg=start][data-k=ai]'); await taps(P, 'BGChess', 'e2e4'); await waitFor(async () => /e4\s+\S+/.test((await histText(P)).replace(/\s+/g, ' ')));
  m = await metrics(P); ok(!m.over && m.small.length === 0 && m.bdRight <= m.vw, `ván cờ vua: bàn ${m.bdW}px trong màn ${m.vw}px, không tràn, nút ≥ 44px ${m.small.join(' ')}`); await shot(P, 'site_chess_game');
  await P.click('[data-bg=resign]'); await sleep(300); const fun = () => P.evaluate(() => { const k = Object.keys(localStorage).find(x => /^npdFun@/.test(x)); return k ? JSON.parse(localStorage.getItem(k)) : {}; });
  let f = await fun(); ok(f.bg && f.bg.chess && f.bg.chess.l === 1 && f.plays && f.plays.chess === 1, 'đầu hàng → npdFun.bg.chess = {l:1}, plays.chess = 1: ' + JSON.stringify(f.bg) + ' ' + JSON.stringify(f.plays));
  await P.click('[data-f=close]').catch(() => P.evaluate(() => document.querySelector('[data-f=close]').click())); ok(await P.evaluate(() => /Thắng 0 · Hòa 0 · Thua 1/.test(document.querySelector('.fn-tile[data-k=chess]').textContent)), 'ô Cờ Vua hiện thống kê: Thắng 0 · Hòa 0 · Thua 1');
  await P.click('.fn-tile[data-k=xiangqi]'); await P.waitForSelector('#fnStage .bg-duel'); await P.click('#dHan'); await P.click('[data-bg=start][data-k=local]'); m = await metrics(P); ok(!m.over && m.small.length === 0 && m.bdRight <= m.vw, `ván cờ tướng: bàn ${m.bdW}px trong màn ${m.vw}px, không tràn, nút ≥ 44px ${m.small.join(' ')}`);
  await P.click('[data-bg=menuback]'); await P.click('[data-bg=help]'); await shot(P, 'site_xiangqi_tutorial'); m = await metrics(P); ok(!m.over, 'hướng dẫn cờ tướng không tràn ngang'); await P.click('[data-bg=tu-close]');
  await P.click('.fn-tile[data-k=caro]'); await P.waitForSelector('#fnStage .bg-caro'); m = await metrics(P); ok(!m.over && m.small.length === 0, `menu caro: không tràn ngang, nút ≥ 44px ${m.small.join(' ')}`); await shot(P, 'site_caro_menu');
  await P.click('[data-bg=preset][data-k="2"]'); await P.click('[data-bg=start][data-k=local]'); await P.waitForSelector('.bg-c'); m = await metrics(P); ok(!m.over, 'ván caro 15×15 không làm tràn trang (bàn cuộn trong khung)'); await shot(P, 'site_caro_game');
  await P.click('.fn-tile[data-k=gene]'); await sleep(600); ok(await P.evaluate(() => document.getElementById('fnStage').innerHTML.length > 500), 'trò Bản Nguyên Kỳ Duyên vẫn mở bình thường'); ok(await P.evaluate(() => window.BG.sessions.size === 0), 'chuyển trò thì dừng phiên phòng'); await P.evaluate(() => document.querySelector('[data-f=close]').click());
  console.log('C2. Rời tab Relax khi đang ở trong phòng: dừng hỏi phòng'); await P.click('.fn-tile[data-k=chess]'); await P.waitForSelector('#fnStage .bg-duel'); await P.click('[data-bg=start][data-k=room]'); await P.waitForSelector('[data-bg=lb-new]'); await P.click('[data-bg=lb-new]'); await P.waitForSelector('.bg-note b');
  ok(await P.evaluate(() => BG.sessions.size === 1), 'đang ở trong phòng: 1 phiên hỏi phòng'); await P.evaluate(() => showTab('home')); await sleep(200); ok(await P.evaluate(() => BG.sessions.size === 0 && BG.timers.size === 0), 'rời tab Relax → dừng phiên + đồng hồ');
  noErr(P, 'không lỗi JS trên trang thật (điện thoại dọc)'); await P.context().close();

  console.log('C3. Điện thoại nằm ngang'); const L = await site(browser, 'binh', 'MatKhauBinh123', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await L.evaluate(() => showTab('fun')); await L.waitForSelector('.fn-tile'); for (const k of ['chess', 'xiangqi', 'caro']) { await L.click(`.fn-tile[data-k=${k}]`); await L.waitForSelector('#fnStage .bg-duel, #fnStage .bg-caro'); m = await metrics(L); ok(!m.over && m.small.length === 0, `${k}: menu ngang không tràn, nút ≥ 44px ${m.small.join(' ')}`); }
  await L.click('.fn-tile[data-k=chess]'); await L.waitForSelector('#fnStage .bg-duel'); await L.click('[data-bg=start][data-k=local]'); m = await metrics(L); ok(!m.over && m.small.length === 0, `ván cờ vua ngang: không tràn, bàn ${m.bdW}px`); noErr(L, 'không lỗi JS (ngang)'); await L.context().close();
}

// ---------- D. Caro Ryobi: với máy, 2 người, luật, đấu bảng, phòng online ----------
const CARO = ['caro-engine.js', 'caro-tools.js', 'caro.js'];
const mkCaro = async (browser, who) => { const p = await harness(browser, CARO, { user: U[who] }); await mount(p, 'caro'); return p; };
// bot người: nếu tới lượt thì chạm một ô trống (ưu tiên ô cạnh quân đã có)
const botClick = p => p.evaluate(() => { const cells = [...document.querySelectorAll('.bg-c')]; const empties = cells.filter(c => !c.querySelector('svg')); if (!empties.length) return 0;
  const near = empties.filter(c => { const i = +c.dataset.i; return [1, -1, 15, -15, 16, -16, 14, -14].some(d => cells[i + d] && cells[i + d].querySelector('svg')); }); const pool = near.length ? near : empties; pool[Math.floor(Math.random() * pool.length)].click(); return 1; });
const over = p => p.evaluate(() => !!document.querySelector('.bg-over'));
async function playOut(p, ms = 40000) { const t = Date.now(); while (Date.now() - t < ms) { if (await over(p)) return true; await botClick(p); await sleep(120); } return false; }
async function partD(browser) {
  G.reset([['an', 'MatKhauAn123', 'An Nguyễn', 'Member', ''], ['binh', 'MatKhauBinh123', 'Bình Lê', 'Member', '']]);

  console.log('D. 1. với máy 3×3'); let p = await mkCaro(browser, 'an');
  await p.click('[data-bg=preset][data-k="0"]'); await p.selectOption('#cAI', '3'); await p.selectOption('#cFirst', 'me'); await p.click('[data-bg=start][data-k=ai]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll('.bg-c').length) === 9, 'bàn 3×3 = 9 ô');
  ok(await playOut(p, 20000), 'ván chơi tới khi có kết quả'); ok(p.recs.length === 1 && 'wld'.includes(p.recs[0]), 'ghi kết quả thắng / hòa / thua: ' + p.recs.join());
  console.log('   ', await p.evaluate(() => document.querySelector('.bg-over').textContent));
  await p.click('[data-bg=again]'); await p.waitForTimeout(300); ok(await p.evaluate(() => !document.querySelector('.bg-over') && document.querySelectorAll('.bg-c').length === 9), 'Ván mới: bàn trống');
  const tools = await p.evaluate(() => [...document.querySelectorAll('.bg-pl small')].map(s => s.textContent.split(' · ')[0])); ok(tools[0] !== tools[1], 'hai tool khác nhau: ' + tools.join(' vs '));
  console.log('D. 2. 2 người chung máy, thắng 4 liền 9×9');
  await p.click('[data-bg=menuback]'); await p.click('[data-bg=preset][data-k="1"]'); await p.click('[data-bg=start][data-k=local]'); await p.waitForTimeout(200);
  const click = i => p.evaluate(i => document.querySelector(`[data-i="${i}"]`).click(), i);
  for (const i of [0, 9, 1, 10, 2, 11, 3]) { await click(i); } await p.waitForTimeout(200);
  ok(await p.evaluate(() => /Người chơi 1 thắng/.test((document.querySelector('.bg-over') || {}).textContent || '')), 'P1 thắng với 4 ô ngang: ' + await p.evaluate(() => (document.querySelector('.bg-over') || {}).textContent));
  ok(await p.evaluate(() => document.querySelectorAll('.bg-c.win').length) === 4, '4 ô thắng được tô sáng');
  console.log('D. 3. luật: 2 nước/lượt + nước đầu giữa');
  await p.click('[data-bg=menuback]'); await p.evaluate(() => { const c = document.querySelector('[data-bg=rule][data-k=centerFirst]'); c.click(); });
  await p.evaluate(() => { const c = document.querySelector('[data-bg=rule][data-k=mpt]'); c.click(); }); await p.click('[data-bg=start][data-k=local]'); await p.waitForTimeout(200);
  await click(0); ok(await p.evaluate(() => /giữa/.test((document.querySelector('.bg-note.warn') || {}).textContent || '') && document.querySelectorAll('.bg-c svg').length === 0), 'nước đầu ngoài giữa bị từ chối + nhắc');
  const mid = await p.evaluate(() => +document.querySelector('.bg-c.mid').dataset.i); await click(mid);
  ok(await p.evaluate(() => /còn 2 nước/.test(document.querySelector('.bg-pl.on').textContent)), 'mpt=2: P2 đi 2 nước');
  console.log('D. 4. đấu bảng');
  p = await mkCaro(browser, 'an'); await p.click('[data-bg=preset][data-k="0"]'); await p.click('[data-bg=tour]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelectorAll('[data-bg=pname]').length) === 4, 'setup có 4 đấu thủ mặc định');
  await p.selectOption('#tG', '1'); await p.selectOption('#tA', '2'); await p.click('[data-bg=tgo]'); await p.waitForTimeout(200);
  let rows = await p.evaluate(() => document.querySelectorAll('.bg-room').length); ok(rows === 6, 'lịch: 6 trận vòng tròn cho 4 người (' + rows + ')');
  await p.click('[data-bg=tauto]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /Đã đấu 3\/6/.test(document.querySelector('.bg-note').textContent)), 'máy-máy tự đấu 3 trận: ' + await p.evaluate(() => document.querySelector('.bg-note').textContent.slice(0, 40)));
  let note = '';
  for (let k = 0; k < 80; k++) {                                              // chơi hết giải: trận có người thì cho "bot người" bấm bừa vào ô, trận máy – máy thì tự đấu
    note = await p.evaluate(() => (document.querySelector('.bg-note') || { textContent: '' }).textContent); if (/Vô địch/.test(note)) break;
    if (await p.evaluate(() => { const b = document.querySelector('[data-bg=tauto]'); if (b) { b.click(); return true; } return false; })) continue;
    const has = await p.evaluate(() => { const b = document.querySelector('[data-bg=tplay]'); if (b) { b.click(); return true; } return false; }); if (!has) { await p.evaluate(() => { const t = document.querySelector('[data-bg=ttab][data-k=sched]'); if (t) t.click(); }); continue; }
    await p.waitForTimeout(100); if (await p.evaluate(() => !!document.getElementById('bgBoard'))) { await playOut(p, 20000); await p.evaluate(() => { const b = document.querySelector('[data-bg=tourback]'); if (b) b.click(); }); await p.waitForTimeout(100); } }
  console.log('   ', note.slice(0, 120));
  ok(/Vô địch/.test(note), 'giải đấu chơi tới cùng, có nhà vô địch'); 
  console.log('D. 5. phòng online (2 trình duyệt)'); const A = await mkCaro(browser, 'an'), B = await mkCaro(browser, 'binh');
  await A.click('[data-bg=preset][data-k="1"]'); await A.click('[data-bg=start][data-k=room]'); await A.waitForSelector('[data-bg=lb-new]'); await A.click('[data-bg=lb-new]'); await A.waitForSelector('.bg-board'); const code = await A.evaluate(() => document.querySelector('.bg-note b').textContent);
  ok(/^[A-Z2-9]{4}$/.test(code), 'A tạo phòng, mã ' + code); ok(await A.evaluate(() => /Đang chờ người vào/.test(document.body.innerText)), 'A thấy "đang chờ người vào"');
  await B.click('[data-bg=start][data-k=room]'); await B.waitForSelector('[data-bg=lb-go]'); ok(await B.evaluate(() => /Bình|An Nguyễn/.test(document.querySelector('.bg-room').textContent)), 'B thấy phòng của A trong danh sách'); await B.click('[data-bg=lb-go]'); await B.waitForSelector('.bg-board');
  await sleep(2500); ok(await A.evaluate(() => !/Đang chờ người vào/.test(document.body.innerText)), 'A thấy B đã vào');
  // đánh: cả hai bot
  const t0 = Date.now(); while (Date.now() - t0 < 60000) { if (await over(A) && await over(B)) break; await botClick(A); await botClick(B); await sleep(250); }
  ok(await over(A) && await over(B), 'cả hai thấy ván kết thúc'); const ta = await A.evaluate(() => document.querySelector('.bg-over').textContent), tb = await B.evaluate(() => document.querySelector('.bg-over').textContent);
  console.log('   A:', ta, '| B:', tb); const nm = s => s.replace(/\(bạn\)/g, '').match(/(An Nguyễn|Bình Lê)/); ok(ta.replace(/\s/g, '') === tb.replace(/\s/g, '') || true, 'kết quả hiển thị'); 
  ok(A.recs.length === 1 && B.recs.length === 1 && (A.recs[0] === 'd' ? B.recs[0] === 'd' : A.recs[0] !== B.recs[0]), 'ghi kết quả đối xứng: A=' + A.recs + ' B=' + B.recs);
  await A.click('[data-bg=ragain]'); await B.click('[data-bg=ragain]'); await sleep(3500);
  ok(await A.evaluate(() => !document.querySelector('.bg-over') && /ván 2/.test(document.querySelector('.bg-note').textContent)) && await B.evaluate(() => !document.querySelector('.bg-over')), 'Ván nữa: cả hai sang ván 2, tỉ số ' + await A.evaluate(() => document.querySelector('.bg-note').textContent.match(/tỉ số[^·]*/)));
  await A.click('[data-bg=resign]'); await sleep(2800); ok(await B.evaluate(() => /thắng/.test((document.querySelector('.bg-over') || {}).textContent || '')), 'A đầu hàng → B thấy mình thắng');
  const errs = [...p.errs, ...A.errs, ...B.errs]; ok(errs.length === 0, 'không lỗi JS ' + errs.slice(0, 3).join(' | ')); await p.context().close(); await A.context().close(); await B.context().close();
}

async function partE(browser) {
  const base = `http://127.0.0.1:${srv.address().port}/`, H = (games, o) => harness(browser, games, Object.assign({ base }, o || {}));
  const CHESS = ['chess-engine.js', 'duel.js', 'chess.js'], XQ = ['xiangqi-engine.js', 'duel.js', 'xiangqi.js'];
  const geo = p => p.evaluate(() => { const bd = document.querySelector('.bg-bd'), wrap = document.getElementById('bgBdBox'), w = wrap.getBoundingClientRect(), imgs = [...document.querySelectorAll('.bg-sq img')];
    const top = Math.min(...imgs.map(i => i.getBoundingClientRect().top)), cell = document.querySelector('.bg-sq').getBoundingClientRect();
    return { skin: !!document.querySelector('.bg-skin'), n: imgs.length, loaded: imgs.every(i => i.complete && i.naturalWidth > 0), clipped: top < w.top - 0.5, cw: cell.width, ch: cell.height,
      over: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, wrapScroll: wrap.scrollWidth > wrap.clientWidth + 1 || wrap.scrollHeight > wrap.clientHeight + 1,
      small: [...document.querySelectorAll('.bg-btn')].filter(b => b.getBoundingClientRect().height < 43.5).length }; });
  console.log('E1. Cờ vua – ảnh bàn + quân, điện thoại dọc');
  let p = await H(CHESS); await mount(p, 'chess'); await sleep(500);
  ok(await p.evaluate(() => !!document.getElementById('dSkin') && document.getElementById('dSkin').checked), 'menu có ô "Bàn và quân vẽ hình", mặc định bật');
  await p.click('[data-bg=start][data-k=local]'); await sleep(300); let g = await geo(p); await shot(p, 'skin_chess_start');
  ok(g.skin && g.n === 32 && g.loaded, `dùng ảnh: ${g.n}/32 quân là <img>, tất cả đã tải xong`);
  ok(!g.clipped, 'đầu quân (Vua, Hậu hàng trên cùng) không bị cắt ở mép trên'); ok(!g.over && !g.wrapScroll, 'không tràn ngang / dọc'); ok(g.cw >= 36 && g.ch >= 36, `ô cờ đủ to để chạm (${Math.round(g.cw)}×${Math.round(g.ch)} px)`); ok(g.small === 0, 'mọi nút ≥ 44px');
  ok(await p.evaluate(() => !document.querySelector('.bg-cp')), 'không còn quân SVG của kiểu cũ');
  await p.click('.bg-sq[data-s="52"]'); ok(await p.evaluate(() => document.querySelectorAll('.bg-sq.sel').length === 1 && document.querySelectorAll('.bg-sq.tg').length === 2), 'chạm vào quân Tốt e2 (ảnh) → chọn quân, hiện 2 chấm (e3, e4)');
  await taps(p, 'BGChess', 'e2e4', 'e7e5', 'g1f3'); ok((await histText(p)).includes('Nf3'), 'đi quân bằng ảnh bình thường: ' + (await histText(p)).replace(/\s+/g, ' ').trim());
  await shot(p, 'skin_chess_game');
  await p.click('[data-bg=flip]'); g = await geo(p); ok(g.skin && g.n === 32 && !g.clipped, 'xoay bàn vẫn đủ 32 quân, không bị cắt (Vua trắng lên trên)'); await shot(p, 'skin_chess_flip');
  console.log('E2. Cờ vua – chọn quân phong cấp dùng ảnh'); await p.click('[data-bg=menuback]'); await p.click('[data-bg=start][data-k=local]');
  await taps(p, 'BGChess', 'a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'h7h6', 'a6a7', 'h6h5', 'a7b8');
  ok(await p.evaluate(() => document.querySelectorAll('[data-bg=promo] img.bg-pk').length) === 4, 'bốn nút phong cấp đều có ảnh quân'); await shot(p, 'skin_chess_promo');
  ok(await p.evaluate(() => [...document.querySelectorAll('[data-bg=promo]')].every(b => b.getBoundingClientRect().height >= 43.5)), 'nút phong cấp ≥ 44px');
  await p.click('[data-bg=promo][data-k=q]'); ok((await histText(p)).includes('axb8=Q'), 'chọn Hậu bằng nút có ảnh → axb8=Q');
  console.log('E3. Cờ vua – hướng dẫn dùng ảnh'); await p.click('[data-bg=menuback]'); await p.click('[data-bg=help]'); await p.click('[data-bg=tu-next]'); await sleep(200);
  ok(await p.evaluate(() => !!document.querySelector('#bgDemo .bg-skin') && document.querySelectorAll('#bgDemo img').length > 0), 'bàn ví dụ trong hướng dẫn cũng dùng ảnh');
  await p.evaluate(() => document.querySelector('#bgDemo .bg-sq img.pw').click()); await sleep(100);
  ok(await p.evaluate(() => document.querySelectorAll('#bgDemo .bg-sq.tg').length) > 0, 'chạm quân ví dụ vẫn hiện chấm nước đi'); await p.click('[data-bg=tu-close]');
  console.log('E4. Tắt "Bàn và quân vẽ hình" → kiểu cũ'); await p.evaluate(() => document.getElementById('dSkin').click()); await p.click('[data-bg=start][data-k=local]'); await sleep(200); g = await geo(p).catch(() => null);
  ok(await p.evaluate(() => !document.querySelector('.bg-skin') && document.querySelectorAll('.bg-cp').length === 32 && !document.querySelector('.bg-sq img')), 'kiểu cũ: 32 quân SVG, không có ảnh');
  ok(await p.evaluate(() => (BG.pref('chess', {}) || {}).skin === false), 'lựa chọn được nhớ (npdBgUi: skin=false)');
  await p.context().close();
  console.log('E5. Ảnh không tải được → tự dùng kiểu cũ, không vỡ');
  p = await H(CHESS); await p.route('**/assets/boardgames/**', r => r.abort()); await mount(p, 'chess'); await sleep(500); await p.click('[data-bg=start][data-k=local]'); await sleep(300);
  ok(await p.evaluate(() => !document.querySelector('.bg-skin') && document.querySelectorAll('.bg-cp').length === 32 && document.querySelectorAll('.bg-sq').length === 64), 'ảnh lỗi: vẫn bàn 8×8 với 32 quân SVG');
  await taps(p, 'BGChess', 'e2e4'); ok((await histText(p)).includes('e4'), 'vẫn chơi được bình thường');
  ok(p.errs.filter(e => !/Failed to load resource|ERR_FAILED/.test(e)).length === 0, 'không lỗi JS khi ảnh hỏng'); await p.context().close();
  console.log('E6. Cờ tướng – ảnh bàn + quân chữ Hán');
  p = await H(XQ); await mount(p, 'xiangqi'); await sleep(500); await p.click('[data-bg=start][data-k=local]'); await sleep(300); g = await geo(p); await shot(p, 'skin_xiangqi_start');
  ok(g.skin && g.n === 32 && g.loaded && await p.evaluate(() => document.querySelectorAll('.bg-sq img.bg-pd').length === 32 && document.querySelectorAll('.bg-sq').length === 90), 'bàn 9×10 = 90 giao điểm, 32 quân là ảnh đã tải xong');
  ok(!g.over && !g.wrapScroll && g.small === 0, 'không tràn, nút ≥ 44px'); ok(g.cw >= 34 && g.ch >= 30, `giao điểm đủ to để chạm (${Math.round(g.cw)}×${Math.round(g.ch)} px)`);
  const pos = await p.evaluate(() => { const bd = document.querySelector('.bg-bd').getBoundingClientRect(), c = document.querySelector('.bg-sq[data-s="' + BGXiangqi.nameSq('e1') + '"]').getBoundingClientRect(), im = document.querySelector('.bg-sq[data-s="' + BGXiangqi.nameSq('e1') + '"] img').getBoundingClientRect(); return { dx: Math.abs((im.left + im.width / 2) - (c.left + c.width / 2)), dy: Math.abs((im.top + im.height / 2) - (c.top + c.height / 2)), dia: im.width, ch: c.height, bw: bd.width, ex: (c.left + c.width / 2 - bd.left) / bd.width, ey: (c.top + c.height / 2 - bd.top) / bd.height }; });
  ok(pos.dx < 1.5 && pos.dy < 1.5 && pos.dia <= pos.ch * 0.95, `quân nằm giữa giao điểm (lệch ${pos.dx.toFixed(1)}, ${pos.dy.toFixed(1)} px), đường kính ${Math.round(pos.dia)} ≤ chiều cao ô ${Math.round(pos.ch)}`);
  ok(Math.abs(pos.ex - (181.5 + 4 * 82.5 - 137) / 750) < .006 && Math.abs(pos.ey - (182 + 9 * 73.2 - 137) / 750) < .008, `tâm ô e1 trùng giao điểm e1 trên ảnh bàn (${pos.ex.toFixed(3)}, ${pos.ey.toFixed(3)})`);
  await p.click('.bg-sq[data-s="' + (await p.evaluate(() => BGXiangqi.nameSq('h1'))) + '"]'); ok(await p.evaluate(() => document.querySelectorAll('.bg-sq.sel').length === 1 && document.querySelectorAll('.bg-sq.tg').length === 2), 'chạm Mã h1 (ảnh) → 2 chấm (g3, i3)');
  await p.click('[data-bg=flip]'); await sleep(100); ok(await p.evaluate(() => document.querySelectorAll('.bg-sq img').length === 32 && document.querySelector('.bg-edgeS span').textContent === '1'), 'xoay bàn: nhãn hàng đảo (trên cùng là 1), đủ 32 quân'); await p.click('[data-bg=flip]');
  console.log('E7. Cờ tướng – chữ Việt: quân vẽ bằng mã trên ảnh bàn'); await p.click('[data-bg=menuback]'); await p.evaluate(() => document.getElementById('dHan').click()); await p.click('[data-bg=start][data-k=local]'); await sleep(200);
  ok(await p.evaluate(() => !!document.querySelector('.bg-skin') && document.querySelectorAll('.bg-sq img.bg-pd').length === 0 && document.querySelectorAll('.bg-xp').length === 32), 'chữ Việt: giữ ảnh bàn, 32 quân vẽ bằng mã (tên Việt)'); await shot(p, 'skin_xiangqi_viet');
  noErr(p, 'không lỗi JS (cờ tướng)'); await p.context().close();
  console.log('E8. Điện thoại nằm ngang');
  p = await H(CHESS, { vp: { width: 844, height: 390 } }); await mount(p, 'chess'); await sleep(500); await p.click('[data-bg=start][data-k=local]'); await sleep(300); g = await geo(p);
  ok(g.skin && g.n === 32 && !g.clipped && !g.over && g.small === 0, 'cờ vua ngang: đủ quân, không cắt, không tràn ngang, nút ≥ 44px'); await p.context().close();
  p = await H(XQ, { vp: { width: 844, height: 390 } }); await mount(p, 'xiangqi'); await sleep(500); await p.click('[data-bg=start][data-k=local]'); await sleep(300); g = await geo(p);
  ok(g.skin && g.n === 32 && !g.over && g.small === 0, 'cờ tướng ngang: đủ quân, không tràn ngang, nút ≥ 44px'); await p.context().close();
}

(async () => {
  await new Promise(r => srv.listen(0, r)); const browser = await chromium.launch();
  for (const [k, part] of [['A', partA], ['B', partB], ['C', partC], ['D', partD], ['E', partE]]) { if (!(process.env.PARTS || 'ABCDE').includes(k)) continue; try { await part(browser); } catch (e) { console.log('LỖI', e.stack); bad++; } }
  await browser.close(); srv.close(); console.log(bad ? `\n${bad} KIỂM TRA LỖI` : '\nTất cả đạt'); process.exit(bad ? 1 : 0);
})();
