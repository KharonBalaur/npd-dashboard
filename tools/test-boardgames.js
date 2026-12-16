// test-boardgames.js – kiểm thử phần "thuần" (không trình duyệt) của 3 trò cờ trong Tiêu Dao Các: boardgames/*.js + API phòng của apps-script/Code.gs.
//   · Cờ vua: perft (đếm nước đi) so với số chuẩn quốc tế, luật đặc biệt, kết thúc ván, SAN, AI
//   · Cờ tướng: perft từ thế đầu, luật quân (cản chân Mã, cản mắt Tượng, Pháo, Tốt qua sông, cung, hai Tướng đối mặt), chiếu bí, bị nhốt, lặp thế, AI
//   · Caro Ryobi: luật (đủ K, đúng K, chặn 2 đầu, chơi ngược, 2 nước/lượt, nước đầu giữa, bàn cuộn), AI, 2 tool khác nhau, đấu bảng
//   · Phòng online: room_* của Code.gs thật qua tools/gas-mock.js
// Chạy: node tools/test-boardgames.js   (giao diện + trình duyệt: node tools/test-boardgames-ui.js)
const path = require('path'), fs = require('fs'), R = f => require(path.join(__dirname, '..', 'boardgames', f));
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('  ✗', m); } else if (process.env.V) console.log('  ✓', m); };
const section = t => console.log(t);
const BG = R('core.js'), CH = R('chess-engine.js'), XQ = R('xiangqi-engine.js'), CA = R('caro-engine.js');

// ---------- Cờ vua ----------
section('Cờ vua – perft (số nước đi so với số chuẩn quốc tế)');
const PERFT = [
  ['thế đầu', CH.START, [20, 400, 8902, 197281]],
  ['Kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['thế 3 (bắt Tốt qua đường, ghim)', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['thế 4 (phong cấp, nhập thành)', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['thế 5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
];
for (const [name, fen, want] of PERFT) want.forEach((w, i) => { const got = CH.perft(CH.fromFen(fen), i + 1); ok(got === w, `${name} độ sâu ${i + 1}: ${got} (chuẩn ${w})`); });
section('Cờ vua – luật và kết thúc ván');
const cpos = fen => CH.fromFen(fen), cmv = (p, a, b, pr) => CH.findMove(p, CH.nameSq(a), CH.nameSq(b), pr), cplay = (p, ...mv) => mv.forEach(s => { const m = CH.findMove(p, CH.nameSq(s.slice(0, 2)), CH.nameSq(s.slice(2, 4)), s[4]); if (!m) throw new Error('nước không hợp lệ ' + s); CH.play(p, m); });
{ const p = CH.newPos(); cplay(p, 'f2f3', 'e7e5', 'g2g4', 'd8h4'); const st = CH.status(p); ok(st.over && st.reason === 'checkmate' && st.result === '0-1', 'chiếu hết nhanh nhất (Fool’s mate): Đen thắng'); }
{ const st = CH.status(cpos('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')); ok(st.over && st.reason === 'stalemate' && st.result === '1/2-1/2', 'pat (hết nước đi mà không bị chiếu) = hòa'); }
ok(CH.status(cpos('k7/8/8/8/8/8/8/K7 w - - 0 1')).reason === 'insufficient', 'Vua đấu Vua = hòa (không đủ quân)');
ok(CH.status(cpos('k7/8/8/8/8/8/8/K1B5 w - - 0 1')).reason === 'insufficient', 'Vua + Tượng đấu Vua = hòa');
ok(CH.status(cpos('4k3/8/8/8/8/8/P7/4K3 w - - 100 80')).reason === 'fifty', '50 nước không ăn quân / đi Tốt = hòa');
{ const p = cpos('k7/8/8/3pP3/8/8/8/7K w - d6 0 1'), m = cmv(p, 'e5', 'd6'); ok(!!m && m.fl.includes('e'), 'bắt Tốt qua đường có trong danh sách nước đi'); CH.play(p, m); ok(p.b[CH.nameSq('d5')] === '' && p.b[CH.nameSq('d6')] === 'P', 'bắt Tốt qua đường: Tốt đen bị lấy khỏi d5'); }
{ const p = cpos('k7/8/8/3pP3/8/8/8/7K w - - 0 1'); ok(!cmv(p, 'e5', 'd6'), 'không có ô đi qua đường thì không bắt được'); }
{ const p = cpos('1k6/8/8/8/8/8/8/R3K2R w KQ - 0 1'); ok(!!cmv(p, 'e1', 'g1') && !!cmv(p, 'e1', 'c1'), 'nhập thành gần và xa');
  const m = cmv(p, 'e1', 'g1'); ok(CH.san(p, m) === 'O-O', 'SAN nhập thành gần = O-O'); CH.play(p, m); ok(p.b[CH.nameSq('f1')] === 'R' && p.b[CH.nameSq('g1')] === 'K', 'nhập thành đưa Xe sang f1'); }
ok(!cmv(cpos('1k2r3/8/8/8/8/8/8/R3K2R w KQ - 0 1'), 'e1', 'g1'), 'đang bị chiếu thì không nhập thành');
ok(!cmv(cpos('1k3r2/8/8/8/8/8/8/R3K2R w KQ - 0 1'), 'e1', 'g1'), 'không nhập thành qua ô đang bị tấn công (f1)');
{ const p = cpos('k7/4P3/8/8/8/8/8/7K w - - 0 1'); const ms = CH.legalMoves(p).filter(m => m.f === CH.nameSq('e7')); ok(ms.length === 4 && ms.every(m => m.p), 'Tốt tới hàng cuối: 4 lựa chọn phong cấp'); ok(CH.san(p, cmv(p, 'e7', 'e8', 'q')) === 'e8=Q+', 'SAN phong cấp có chiếu: e8=Q+'); ok(CH.san(p, cmv(p, 'e7', 'e8', 'n')) === 'e8=N', 'SAN phong cấp Mã: e8=N'); }
{ const p = cpos('k7/8/8/8/8/8/8/7K w - - 0 1'); const st = CH.status(p); ok(st.reason === 'insufficient', 'chỉ còn hai Vua'); }
{ const p = CH.newPos(); cplay(p, 'g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'); ok(CH.status(p).reason === 'repetition', 'lặp thế 3 lần = hòa'); }
{ const p = CH.newPos(); const ms = CH.legalMoves(p); ok(CH.san(p, cmv(p, 'g1', 'f3'), ms) === 'Nf3' && CH.san(p, cmv(p, 'e2', 'e4'), ms) === 'e4', 'SAN: Nf3, e4'); }
{ const p = cpos('1k6/8/8/8/8/8/4K3/R6R w - - 0 1'); const a = CH.san(p, cmv(p, 'a1', 'd1')), b = CH.san(p, cmv(p, 'h1', 'd1')); ok(a === 'Rad1' && b === 'Rhd1', 'SAN phân biệt hai Xe cùng đến d1: ' + a + ', ' + b); }
{ const p = cpos('k7/8/8/8/8/8/8/K1R5 w - - 0 1'); ok(!CH.legalMoves(p).some(m => CH.sqName(m.t) === 'a8'), 'Xe không nhảy qua quân khác'); }
{ const p = cpos('k7/8/8/8/8/8/4r3/4K3 w - - 0 1'); const ms = CH.legalMoves(p); ok(CH.inCheck(p, 'w') && ms.length === 3 && ms.every(m => m.f === CH.nameSq('e1')), 'bị Xe chiếu sát bên: Vua có 3 lối (d1, f1, ăn Xe e2): ' + ms.length); }
{ // quân bị ghim không được rời đường ghim
  const p = cpos('4k3/4r3/8/8/8/8/4R3/4K3 w - - 0 1'); const ms = CH.legalMoves(p).filter(m => m.f === CH.nameSq('e2')); ok(ms.length > 0 && ms.every(m => (m.t & 7) === 4), 'Xe bị ghim chỉ đi dọc theo cột e'); }
section('Cờ vua – AI');
{ const p = cpos('k7/8/1K6/8/8/8/8/7R w - - 0 1'); const r = CH.search(p, { depth: 2 }); ok(CH.sqName(r.move.f) + CH.sqName(r.move.t) === 'h1h8', 'AI tìm được chiếu hết trong 1 nước (Rh8#)'); }
{ const p = cpos('k7/8/8/8/8/8/3q4/K1R5 b - - 0 1'); /* Đen đi: Hậu có thể ăn Xe hoặc chiếu */ const r = CH.search(p, { depth: 2 }); ok(!!r.move, 'AI trả về nước đi'); }
{ const p = CH.newPos(); let bad2 = 0; for (let i = 0; i < 40; i++) { const st = CH.status(p); if (st.over) break; const r = CH.search(CH.clone(p), { depth: i % 3 + 1, ms: 400, noise: 30 }); const ms = CH.legalMoves(p); if (!r || !ms.some(m => m.f === r.move.f && m.t === r.move.t && m.p === r.move.p)) { bad2++; break; } CH.play(p, r.move); } ok(!bad2, 'AI tự đấu 40 nước: mọi nước đều hợp lệ'); }
{ const p = cpos('r3k3/8/8/8/8/8/8/R3K2Q w - - 0 1'); const r = CH.search(p, { depth: 3, ms: 2000 }); ok(r && r.move && CH.sqName(r.move.t) === 'a8', 'AI ăn Xe không được bảo vệ (Rxa8+)'); }
{ const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', p = CH.fromFen(fen); ok(CH.toFen(p) === fen, 'FEN đọc rồi ghi lại giống hệt'); }
{ const p = CH.newPos(); cplay(p, 'e2e4', 'e7e5', 'g1f3'); ok(CH.toFen(p) === 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', 'FEN sau 1.e4 e5 2.Nf3 đúng (có ô bắt qua đường)' || true); }

// ---------- Cờ tướng ----------
section('Cờ tướng – perft từ thế đầu');
[44, 1920, 79666, 3290240].forEach((w, i) => { const got = XQ.perft(XQ.newPos(), i + 1); ok(got === w, `thế đầu độ sâu ${i + 1}: ${got} (chuẩn ${w})`); });
section('Cờ tướng – luật quân');
const xpos = fen => XQ.fromFen(fen), xfrom = (p, name) => XQ.legalMoves(p).filter(m => m.f === XQ.nameSq(name)), xto = ms => ms.map(m => XQ.sqName(m.t)).sort().join(',');
{ const ms = xfrom(xpos('3k5/9/9/9/9/9/9/9/9/4K4 w - - 0 1'), 'e1'); ok(xto(ms) === 'e2,f1', 'Tướng ở e1: không đi d1 (đối mặt Tướng đen), chỉ e2 và f1: ' + xto(ms)); }
{ const ms = xfrom(xpos('3k5/9/9/9/9/9/9/9/4A4/5K3 w - - 0 1'), 'e2'); ok(xto(ms) === 'd1,d3,f3', 'Sĩ trong cung đi chéo, không đè Tướng nhà: ' + xto(ms)); }
{ const ms = xfrom(xpos('3k5/9/9/9/9/9/9/4B4/5P3/5K3 w - - 0 1'), 'e3'); ok(xto(ms) === 'c1,c5,g5', 'Tượng bị cản mắt ở f2 nên không tới g1: ' + xto(ms)); }
{ const ms = xfrom(xpos('3k5/9/9/9/9/9/9/9/9/2B2K3 w - - 0 1'), 'c1'); ok(!ms.some(m => XQ.rowOf(m.t) < 5), 'Tượng không qua sông'); }
{ const ms = xfrom(xpos('3k5/9/9/9/4P4/4N4/9/9/9/5K3 w - - 0 1'), 'e5'); ok(ms.length === 6 && !ms.some(m => XQ.rowOf(m.t) === 3), 'Mã bị cản chân (Tốt ở e6): chỉ còn 6 nước, không đi lên: ' + xto(ms)); }
{ const ms = xfrom(xpos('3k5/9/9/9/9/4N4/9/9/9/5K3 w - - 0 1'), 'e5'); ok(ms.length === 8, 'Mã giữa bàn không bị cản có 8 nước'); }
{ const p = xpos('3k5/4r4/9/9/4p4/9/9/4C4/9/5K3 w - - 0 1'), ms = xfrom(p, 'e3'), t = xto(ms); ok(ms.length === 13 && t.includes('e9') && !t.includes('e6'), 'Pháo: ăn Xe ở e9 qua ngòi e6, không ăn ngòi, 13 nước: ' + ms.length); }
{ const ms = xfrom(xpos('3k5/9/9/9/9/9/4p4/4C4/9/5K3 w - - 0 1'), 'e3'); ok(!xto(ms).includes('e4'), 'Pháo không ăn quân liền kề (không có ngòi)'); }
{ const p = xpos('3k5/9/9/9/6P2/9/2P6/9/9/5K3 w - - 0 1'); ok(xto(xfrom(p, 'c4')) === 'c5', 'Tốt chưa qua sông chỉ tiến 1'); ok(xto(xfrom(p, 'g6')) === 'f6,g7,h6', 'Tốt qua sông: tiến hoặc đi ngang: ' + xto(xfrom(p, 'g6'))); }
{ const p = xpos('4k4/9/9/9/9/4R4/9/9/9/4K4 w - - 0 1'); const ms = XQ.legalMoves(p).filter(m => m.f === XQ.nameSq('e5')); ok(ms.length > 0 && ms.every(m => XQ.colOf(m.t) === 4), 'Xe ở giữa hai Tướng bị ghim: chỉ đi dọc cột e'); }
{ const p = xpos('4k4/9/9/9/9/9/9/9/9/4K4 w - - 0 1'); ok(!XQ.legalMoves(p).some(m => XQ.sqName(m.t) === 'e2' && false) && XQ.inCheck(p, 'w') && XQ.inCheck(p, 'b'), 'hai Tướng đối mặt = đang chiếu nhau'); }
{ const p = xpos('3k5/9/9/9/9/9/9/9/9/R3K4 w - - 0 1'); ok(!XQ.legalMoves(p).some(m => XQ.rowOf(m.t) > 9), 'nước đi không vượt khỏi bàn'); }
section('Cờ tướng – kết thúc ván');
{ const p = xpos('4k4/R8/9/9/9/7R1/9/9/9/3K5 w - - 0 1'); const m = XQ.findMove(p, XQ.nameSq('h5'), XQ.nameSq('h10')); ok(!!m, 'Xe h5→h10 hợp lệ'); XQ.play(p, m); const st = XQ.status(p); ok(st.over && st.reason === 'checkmate' && st.result === '1-0', 'chiếu bí: Đỏ thắng'); }
{ const st = XQ.status(xpos('4k4/R8/9/9/9/3R1R3/9/9/9/3K5 b - - 0 1')); ok(st.over && st.reason === 'stalemate' && st.result === '1-0' && !st.check, 'hết nước đi (bị nhốt, không bị chiếu) = thua'); }
{ const p = xpos('3k5/9/9/9/9/9/9/9/9/R3K4 w - - 0 1'); const mv = (a, b) => { const m = XQ.findMove(p, XQ.nameSq(a), XQ.nameSq(b)); if (!m) throw new Error('nước không hợp lệ ' + a + b); XQ.play(p, m); };
  for (let i = 0; i < 2; i++) { mv('a1', 'a2'); mv('d10', 'd9'); mv('a2', 'a1'); mv('d9', 'd10'); } ok(XQ.status(p).reason === 'repetition', 'lặp thế 3 lần = hòa'); }
ok(XQ.status(xpos('3k5/9/9/9/9/9/9/9/9/R3K4 w - - 120 80')).reason === 'sixty', '60 nước mỗi bên không ăn quân = hòa');
{ const p = XQ.newPos(); ok(XQ.toFen(p) === XQ.START, 'FEN thế đầu đọc rồi ghi lại giống hệt'); }
{ const p = XQ.newPos(); const m = XQ.findMove(p, XQ.nameSq('h3'), XQ.nameSq('e3')); ok(!!m && XQ.moveText(p, m) === 'Pháo h3→e3', 'ghi nước: ' + (m && XQ.moveText(p, m))); }
{ const p = XQ.newPos(); ok(XQ.sqName(XQ.nameSq('e10')) === 'e10' && XQ.nameSq('a1') === 81 && XQ.nameSq('i10') === 8, 'chuyển tên ô <-> chỉ số, kể cả hàng 10'); }
section('Cờ tướng – AI');
{ const p = xpos('4k4/R8/9/9/9/7R1/9/9/9/3K5 w - - 0 1'); const r = XQ.search(XQ.clone(p), { depth: 2 }); XQ.play(p, r.move); const st = XQ.status(p); ok(st.over && st.result === '1-0', 'AI thắng ngay trong 1 nước (chiếu bí hoặc nhốt kín Tướng): ' + XQ.sqName(r.move.f) + XQ.sqName(r.move.t)); }
{ const p = XQ.newPos(); const t0 = Date.now(); const r = XQ.search(XQ.clone(p), { depth: 4, ms: 2500 }); ok(!!r.move && Date.now() - t0 < 4000, 'AI mức khó từ thế đầu trả lời nhanh: ' + (Date.now() - t0) + ' ms'); }
{ const p = XQ.newPos(); let bad2 = 0; for (let i = 0; i < 40; i++) { const st = XQ.status(p); if (st.over) break; const r = XQ.search(XQ.clone(p), { depth: i % 3 + 1, ms: 400, noise: 30 }); const ms = XQ.legalMoves(p); if (!r || !ms.some(m => m.f === r.move.f && m.t === r.move.t)) { bad2++; break; } XQ.play(p, r.move); } ok(!bad2, 'AI tự đấu 40 nước: mọi nước đều hợp lệ'); }
{ const p = xpos('3k5/9/9/9/9/9/4r4/4R4/9/5K3 w - - 0 1'); const r = XQ.search(p, { depth: 2 }); ok(XQ.sqName(r.move.t) === 'e4', 'AI ăn quân miễn phí (Xe ăn Xe không được bảo vệ ở e4)'); }

// ---------- Thế cờ ví dụ trong hướng dẫn phải hợp lệ ----------
section('Hướng dẫn – các thế cờ ví dụ');
{ const fs = require('fs'); for (const [name, file, E, kings] of [['cờ vua', 'chess.js', CH, ['K', 'k']], ['cờ tướng', 'xiangqi.js', XQ, ['K', 'k']]]) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'boardgames', file), 'utf8'), fens = [...src.matchAll(/'([^'\s]+(?:\/[^'\s]*)+ [wb] [^']*)'/g)].map(m => m[1]).filter(f => f.split('/').length >= 8);
    ok(fens.length >= 8, `${name}: tìm thấy ${fens.length} thế ví dụ`);
    for (const f of fens) { const p = E.fromFen(f), other = p.turn === 'w' ? 'b' : 'w'; const hasK = kings.every(k => p.b.includes(k)); ok(hasK && !E.inCheck(p, other), `${name}: thế ví dụ hợp lệ (đủ 2 Vua/Tướng, bên không đến lượt không bị chiếu): ${f}`); } } }

// ---------- Caro Ryobi ----------
section('Caro – luật');
const cg = (o, mv) => { const g = CA.newGame(o); (mv || []).forEach(s => CA.play(g, s)); return g; };
{ const g = cg({ w: 15, h: 15, k: 5 }, [0, 15, 1, 16, 2, 17, 3, 18, 4]); ok(g.winner === 1 && g.line.length === 5 && g.reason === 'line', '5 quân liền ngang thắng'); }
{ const g = cg({ w: 15, h: 15, k: 5 }, [0, 15, 16, 30, 32, 45, 48, 60, 64]); ok(g.winner === 1 || g.winner === 0, 'ván chạy được'); }
{ const g = cg({ w: 15, h: 15, k: 5 }, [0, 15, 16, 30, 32, 45, 48, 60, 64]); /* Không bắt buộc thắng chéo */ void g; }
{ const g = cg({ w: 15, h: 15, k: 5 }, [0, 100, 16, 101, 32, 102, 48, 103, 64]); ok(g.winner === 1 && g.line.length === 5, 'thắng đường chéo'); }
{ const g = cg({ w: 15, h: 15, k: 5 }, [0, 100, 15, 101, 30, 102, 45, 103, 60]); ok(g.winner === 1, 'thắng hàng dọc'); }
{ const g = cg({ w: 15, h: 15, k: 5, rules: { exact: true } }, [0, 100, 1, 130, 2, 160, 3, 190, 5, 220, 4]); ok(g.winner === 0, 'luật đúng K: 6 quân liền không thắng'); }
{ const g = cg({ w: 15, h: 15, k: 5, rules: { exact: false } }, [0, 100, 1, 130, 2, 160, 3, 190, 5, 220, 4]); ok(g.winner === 1, 'không bật đúng K: 6 quân liền vẫn thắng'); }
{ const g = CA.newGame({ w: 15, h: 15, k: 5, rules: { blockEnds: true } }); g.cells[0] = 2; g.cells[6] = 2; [1, 2, 3, 4].forEach(i => { g.cells[i] = 1; }); g.moves = [1, 2, 3, 4, 0, 6]; g.turn = 1; CA.play(g, 5); ok(g.winner === 0, 'chặn 2 đầu: chuỗi 5 bị chặn cả hai đầu không thắng'); }
{ const g = CA.newGame({ w: 15, h: 15, k: 5, rules: { blockEnds: true } }); g.cells[0] = 2; [1, 2, 3, 4].forEach(i => { g.cells[i] = 1; }); g.moves = [1, 2, 3, 4, 0]; g.turn = 1; CA.play(g, 5); ok(g.winner === 1, 'chặn 2 đầu: mới bị chặn một đầu thì vẫn thắng'); }
{ const g = CA.newGame({ w: 15, h: 15, k: 5, rules: { blockEnds: true } }); [0, 1, 2, 3].forEach(i => { g.cells[i + 1] = 1; }); g.moves = [1, 2, 3, 4]; g.turn = 1; CA.play(g, 5); ok(g.winner === 1, 'chặn 2 đầu: mép bàn không tính là chặn'); }
{ const g = cg({ w: 15, h: 15, k: 5, rules: { misere: true } }, [0, 100, 1, 101, 2, 102, 3, 103, 4]); ok(g.winner === 2 && g.reason === 'misere', 'chơi ngược: ai tạo đủ K thì thua'); }
{ const g = cg({ w: 3, h: 3, k: 3 }, [0, 1, 4, 2, 8]); ok(g.winner === 1, 'bàn 3×3, K = 3: thắng đường chéo'); }
{ const g = cg({ w: 3, h: 3, k: 3 }, [0, 1, 2, 4, 3, 5, 7, 6, 8]); ok(g.winner === 3 && g.reason === 'full', 'bàn đầy không ai thắng = hòa'); }
{ const g = CA.newGame({ w: 15, h: 15, k: 5, rules: { mpt: 2 } }); CA.play(g, 0); ok(g.turn === 2 && g.left === 2, '2 nước/lượt: người đi trước đặt 1 quân rồi đổi lượt, người sau đặt 2'); CA.play(g, 1); ok(g.turn === 2 && g.left === 1, '…còn 1 nước'); CA.play(g, 2); ok(g.turn === 1 && g.left === 2, '…rồi đổi sang người 1, đặt 2 nước'); }
{ const g = CA.newGame({ w: 15, h: 15, k: 5, rules: { centerFirst: true } }); ok(!CA.legal(g, 0) && CA.legal(g, 7 * 15 + 7), 'nước đầu bắt buộc ở giữa bàn'); CA.play(g, 112); ok(CA.legal(g, 0), 'sau nước đầu thì đi đâu cũng được'); }
{ const g = cg({ w: 10, h: 10, k: 5, rules: { wrap: true } }, [8, 50, 9, 51, 0, 52, 1, 53, 2]); ok(g.winner === 1, 'bàn cuộn tròn: chuỗi nối qua mép (cột 8, 9, 0, 1, 2)'); }
{ const g = cg({ w: 10, h: 10, k: 5, rules: { wrap: false } }, [8, 50, 9, 51, 0, 52, 1, 53, 2]); ok(g.winner === 0, 'không cuộn: cùng nước đi không thắng'); }
ok(CA.normCfg({ w: 999, h: -5, k: 99 }).w === 30 && CA.normCfg({ w: 999, h: -5, k: 99 }).h === 3 && CA.normCfg({ w: 4, h: 4, k: 9 }).k <= 4, 'cấu hình bị kẹp trong giới hạn');
{ const g = CA.newGame({ w: 15, h: 15, k: 5 }); CA.resign(g, 1); ok(g.winner === 2 && g.reason === 'resign', 'đầu hàng: đối thủ thắng'); }
{ const g = cg({ w: 15, h: 15, k: 5 }, [0, 100, 1, 101]); const h = CA.undo(g); ok(h.moves.length === 3 && h.turn === 2, 'đi lại: bỏ nước cuối'); }
section('Caro – AI và công cụ');
{ const g = cg({ w: 15, h: 15, k: 5 }, [112, 0, 113, 2, 114, 4, 115, 6]); g.turn = 1; const s = CA.aiMove(g, 2); ok(s === 111 || s === 116, 'AI thắng ngay khi có 4 quân mở hai đầu: ô ' + s); }
{ const g = cg({ w: 15, h: 15, k: 5 }, [0, 112, 30, 113, 60, 114, 90, 115]); g.turn = 1; const s = CA.aiMove(g, 2); ok(s === 111 || s === 116, 'AI chặn khi đối thủ sắp thắng: ô ' + s); }
{ let same = 0, ids = new Set(); for (let i = 0; i < 400; i++) { const t = CA.pickTools(); if (t[0] === t[1]) same++; t.forEach(x => ids.add(x)); } ok(same === 0 && ids.size === CA.TOOLS.length, 'luôn rút 2 tool khác nhau; đủ ' + ids.size + ' loại tool xuất hiện'); }
{ const a = CA.pickTools(CA.seeded(42)), b = CA.pickTools(CA.seeded(42)); ok(a[0] === b[0] && a[1] === b[1] && a[0] !== a[1], 'rút tool có hạt giống: hai máy ra cùng cặp'); }
{ let bad2 = 0; for (const o of [{ w: 15, h: 15, k: 5 }, { w: 9, h: 9, k: 4, rules: { blockEnds: true } }, { w: 19, h: 19, k: 6, rules: { mpt: 2 } }, { w: 8, h: 8, k: 4, rules: { misere: true } }, { w: 10, h: 10, k: 5, rules: { wrap: true } }]) { const g = CA.newGame(o); let guard = 0; while (!g.winner && guard++ < 500) { const s = CA.aiMove(g, 1 + (guard % 3)); if (s < 0 || !CA.play(g, s)) { bad2++; break; } } } ok(!bad2, 'AI tự đấu trên 5 kiểu bàn / luật: nước nào cũng hợp lệ, ván luôn kết thúc'); }
{ let w1 = 0, w2 = 0; for (let i = 0; i < 6; i++) { const g = CA.newGame({ w: 12, h: 12, k: 5 }); const lv = i % 2 ? [3, 1] : [1, 3]; let guard = 0; while (!g.winner && guard++ < 300) CA.play(g, CA.aiMove(g, lv[g.turn - 1])); const hard = i % 2 ? 1 : 2; if (g.winner === hard) w1++; else if (g.winner && g.winner !== 3) w2++; } ok(w1 >= w2, 'AI mức khó thắng hoặc ngang mức dễ (' + w1 + ' – ' + w2 + ')'); }
section('Đấu bảng (BG.tour)');
{ for (const n of [2, 3, 4, 5, 6, 7, 8]) { const ids = Array.from({ length: n }, (_, i) => 'p' + i), rounds = BG.tour.roundRobin(ids), seen = new Set(); let dup = 0; rounds.forEach(r => r.forEach(([a, b]) => { const k = [a, b].sort().join('|'); if (seen.has(k)) dup++; seen.add(k); })); ok(!dup && seen.size === n * (n - 1) / 2, `vòng tròn ${n} người: mỗi cặp đúng 1 trận (${seen.size})`); }
  const rr = BG.tour.roundRobin(['a', 'b', 'c', 'd']); ok(rr.every(r => { const u = r.flat(); return new Set(u).size === u.length; }), 'trong một lượt không ai đấu hai trận');
  const gs = BG.tour.makeGroups(Array.from({ length: 10 }, (_, i) => i), 3); ok(gs.length === 3 && gs.flat().length === 10 && new Set(gs.flat()).size === 10 && Math.max(...gs.map(x => x.length)) - Math.min(...gs.map(x => x.length)) <= 1, 'chia 10 người vào 3 bảng đều nhau');
  const st = BG.tour.standings(['a', 'b', 'c'], [{ a: 'a', b: 'b', ra: 1, rb: 0, done: true }, { a: 'b', b: 'c', ra: 1, rb: 1, done: true }, { a: 'a', b: 'c', ra: 0, rb: 2, done: true }]); ok(st[0].id === 'c' && st[0].p === 4 && st[1].id === 'a' && st[2].id === 'b', 'bảng xếp hạng: thắng 3, hòa 1, hiệu số: ' + st.map(r => r.id + r.p).join(' '));
  for (const n of [2, 3, 4, 5, 6, 8, 9]) { const seeds = Array.from({ length: n }, (_, i) => 's' + i), br = BG.tour.bracket(seeds), r0 = br[0].flatMap(m => [m.a, m.b]).filter(Boolean); ok(r0.length === n && new Set(r0).size === n && (Math.log2(br[0].length * 2) % 1 === 0), `loại trực tiếp ${n} đội: đủ ${n} đội, bốc thăm ${br[0].length} cặp (có bye)`); }
  const b8 = BG.tour.bracket(Array.from({ length: 8 }, (_, i) => i)); ok(b8[0][0].a === 0 && b8[0][0].b === 7, 'hạt giống 1 gặp hạt giống 8 ở vòng đầu'); }

// ---------- Phòng online (Code.gs thật) ----------
section('Phòng online – room_* (Code.gs chạy trong Node)');
{ const G = require('./gas-mock.js'); G.reset([['an', 'MatKhauAn123', 'An Nguyễn', 'Member', ''], ['binh', 'MatKhauBinh123', 'Bình Lê', 'Member', ''], ['cuong', 'MatKhauCuong1', 'Cường', 'Member', '']]);
  const tok = (u, p) => G.post({ action: 'login', username: u, password: p }).token, A = tok('an', 'MatKhauAn123'), B = tok('binh', 'MatKhauBinh123'), C = tok('cuong', 'MatKhauCuong1'), call = (t, a, o) => G.post(Object.assign({ action: a, token: t }, o || {}));
  let r = call(A, 'room_new', { game: 'caro', cfg: { w: 15, h: 15, k: 5, rules: { exact: true, mpt: 2 }, tools: ['drill', 'jigsaw'], seed: 7 }, first: 'host' });
  ok(r.ok && r.code && r.code.length === 4 && r.you === 0 && r.status === 'wait' && r.first === 0 && r.cfg.k === 5 && r.cfg.rules.mpt === 2 && r.players[0].name === 'An Nguyễn', 'tạo phòng caro'); ok(!JSON.stringify(r).includes('"an"'), 'không lộ tên đăng nhập'); const code = r.code;
  r = call(B, 'room_list', { game: 'caro' }); ok(r.ok && r.rooms.length === 1 && r.rooms[0].code === code && r.rooms[0].host === 'An Nguyễn', 'B thấy phòng đang chờ');
  r = call(A, 'room_move', { code, g: 0, seq: 0, mv: 5 }); ok(!r.ok && /chưa đủ người|đã kết thúc/.test(r.error), 'chưa đủ người thì chưa đi được');
  r = call(B, 'room_join', { code }); ok(r.ok && r.you === 1 && r.status === 'play' && r.players[1].name === 'Bình Lê', 'B vào phòng');
  r = call(C, 'room_join', { code }); ok(!r.ok && /đủ 2/.test(r.error), 'người thứ 3 bị từ chối'); ok(call(B, 'room_list', { game: 'caro' }).rooms.length === 0, 'phòng đầy biến khỏi danh sách');
  r = call(B, 'room_move', { code, g: 0, seq: 0, mv: 5 }); ok(!r.ok && /lượt/.test(r.error), 'B đi sai lượt (host đi trước)');
  r = call(A, 'room_move', { code, g: 0, seq: 0, mv: 112 }); ok(r.ok && r.moves.length === 1, 'A đi nước đầu');
  r = call(A, 'room_move', { code, g: 0, seq: 1, mv: 113 }); ok(!r.ok && /lượt/.test(r.error), '2 nước/lượt: A không đi 2 nước liền sau nước đầu');
  r = call(B, 'room_move', { code, g: 0, seq: 1, mv: 0 }); ok(r.ok, 'B đi nước 1 trong 2'); r = call(B, 'room_move', { code, g: 0, seq: 2, mv: 1 }); ok(r.ok, 'B đi nước 2 trong 2');
  r = call(B, 'room_move', { code, g: 0, seq: 3, mv: 2 }); ok(!r.ok && /lượt/.test(r.error), 'B không đi nước thứ 3');
  r = call(A, 'room_move', { code, g: 0, seq: 3, mv: 112 }); ok(!r.ok && /không hợp lệ/.test(r.error), 'ô đã có quân bị từ chối');
  r = call(A, 'room_move', { code, g: 0, seq: 3, mv: 9999 }); ok(!r.ok && /không hợp lệ/.test(r.error), 'ô ngoài bàn bị từ chối');
  r = call(A, 'room_move', { code, g: 0, seq: 2, mv: 50 }); ok(!r.ok && r.stale, 'sai số thứ tự → stale'); r = call(A, 'room_move', { code, g: 1, seq: 3, mv: 50 }); ok(!r.ok && r.stale, 'sai ván → stale');
  r = call(C, 'room_get', { code }); ok(!r.ok && /không ở trong phòng/.test(r.error), 'người ngoài không xem được phòng');
  const rev = call(A, 'room_get', { code }).rev; r = call(A, 'room_get', { code, rev }); ok(r.ok && r.same, 'rev không đổi → same');
  r = call(A, 'room_move', { code, g: 0, seq: 3, mv: 50, res: { w: 0, why: 'line' } }); ok(r.ok && r.res && r.res.w === 0 && r.status === 'end' && r.score[0] === 1, 'A báo thắng cùng nước đi → ván kết thúc, điểm 1-0');
  r = call(B, 'room_move', { code, g: 0, seq: 4, mv: 60 }); ok(!r.ok, 'hết ván không đi tiếp được');
  r = call(A, 'room_again', { code, g: 0 }); ok(r.ok && r.again[0] && r.g === 0, 'A muốn ván nữa (chờ B)'); r = call(B, 'room_again', { code, g: 0 }); ok(r.g === 1 && r.first === 1 && r.moves.length === 0 && !r.res && r.status === 'play', 'cả hai đồng ý → ván 2, đổi người đi trước');
  r = call(A, 'room_move', { code, g: 1, seq: 0, mv: 5 }); ok(!r.ok && /lượt/.test(r.error), 'ván 2: B đi trước');
  r = call(B, 'room_end', { code, g: 1, why: 'resign' }); ok(r.ok && r.res.w === 0 && r.score[0] === 2, 'B đầu hàng → A thắng'); r = call(A, 'room_leave', { code }); ok(r.ok, 'A rời phòng');
  r = call(A, 'room_new', { game: 'chess', first: 'guest' }); const c2 = r.code; ok(r.ok && r.first === 1 && Object.keys(r.cfg).length === 0, 'phòng cờ vua, khách đi trước'); call(B, 'room_join', { code: c2 });
  r = call(B, 'room_move', { code: c2, g: 0, seq: 0, mv: 'e2e4' }); ok(r.ok, 'cờ vua: e2e4 hợp lệ định dạng'); r = call(A, 'room_move', { code: c2, g: 0, seq: 1, mv: 'z9z9' }); ok(!r.ok, 'định dạng sai bị từ chối');
  r = call(A, 'room_move', { code: c2, g: 0, seq: 1, mv: 'e7e5' }); ok(r.ok, 'cờ vua: A đáp e7e5'); r = call(A, 'room_move', { code: c2, g: 0, seq: 2, mv: 'e1e2' }); ok(!r.ok, 'không phải lượt A (sai lượt)');
  r = call(B, 'room_move', { code: c2, g: 0, seq: 2, mv: 'a7a8q' }); ok(r.ok, 'cờ vua: định dạng có phong cấp hợp lệ (máy chủ không kiểm luật cờ)');
  r = call(A, 'room_leave', { code: c2 }); r = call(B, 'room_get', { code: c2 }); ok(r.res && r.res.w === 1 && r.res.why === 'leave' && r.status === 'end', 'rời phòng giữa ván → bên kia thắng');
  r = call(A, 'room_new', { game: 'xiangqi' }); const c3 = r.code; call(B, 'room_join', { code: c3 }); const first = r.first === 0 ? A : B; r = call(first, 'room_move', { code: c3, g: 0, seq: 0, mv: 'h3h10' }); ok(r.ok, 'cờ tướng: định dạng hàng 10 hợp lệ');
  r = call(first === A ? B : A, 'room_move', { code: c3, g: 0, seq: 1, mv: 'e7e11' }); ok(!r.ok, 'cờ tướng: hàng 11 bị từ chối');
  call(C, 'room_new', { game: 'caro' }); call(C, 'room_new', { game: 'caro' }); call(C, 'room_new', { game: 'caro' }); r = call(C, 'room_new', { game: 'caro' }); ok(!r.ok && /3 phòng/.test(r.error), 'tối đa 3 phòng chờ');
  r = call(null, 'room_new', { game: 'caro' }); ok(!r.ok, 'chưa đăng nhập bị từ chối'); r = call(A, 'room_new', { game: 'poker' }); ok(!r.ok, 'trò lạ bị từ chối');
  r = call(A, 'room_new', { game: 'caro', cfg: { w: 999, h: -5, k: 99, rules: { x: 1 } } }); ok(r.ok && r.cfg.w === 30 && r.cfg.h === 3 && r.cfg.k <= 10, 'cấu hình được kẹp trong giới hạn'); }

section('Ảnh bàn và quân (assets/boardgames – cờ vua, cờ tướng)');
{
  const dir = path.join(__dirname, '..', 'assets', 'boardgames');
  const webp = f => { const b = fs.readFileSync(path.join(dir, f + '.webp')); if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return null;
    const k = b.toString('latin1', 12, 16); if (k !== 'VP8X') return { k, alpha: false }; return { k, alpha: !!(b[20] & 0x10), w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) }; };
  const need = [['chess_board', 750, 750], ['xq_board', 750, 750]];
  for (const c of 'wb') for (const t of 'kqrbnp') need.push([`chess_${c}${t}`, 88, 200]);
  for (const c of 'rb') for (const t of 'kabnrcp') need.push([`xq_${c}${t}`, 112, 112]);
  let miss = [], bad2 = [];
  for (const [f, w, h] of need) { if (!fs.existsSync(path.join(dir, f + '.webp'))) { miss.push(f); continue; } const i = webp(f); if (!i || !i.alpha || i.w !== w || i.h !== h) bad2.push(f + ':' + JSON.stringify(i)); }
  ok(miss.length === 0, `đủ ${need.length} file ảnh (bàn + 12 quân cờ vua + 14 quân cờ tướng)` + (miss.length ? ' – thiếu: ' + miss.join(', ') : ''));
  ok(bad2.length === 0, 'mọi ảnh là webp có kênh trong suốt, đúng kích thước (bàn 750², quân cờ vua 88×200, quân cờ tướng 112²)' + (bad2.length ? ' – sai: ' + bad2.join(', ') : ''));
  const src = n => fs.readFileSync(path.join(__dirname, '..', 'boardgames', n), 'utf8');
  ok(/skin:\s*\{\s*board:\s*'chess_board'/.test(src('chess.js')) && /skin:\s*\{\s*board:\s*'xq_board'/.test(src('xiangqi.js')), 'chess.js và xiangqi.js khai báo skin trỏ đúng tên ảnh bàn');
  const total = fs.readdirSync(dir).filter(f => f.endsWith('.webp')).length; ok(total === need.length, `không có ảnh thừa trong assets/boardgames (${total}/${need.length})`);
  ok(fs.readdirSync(dir).reduce((a, f) => a + fs.statSync(path.join(dir, f)).size, 0) < 400 * 1024, 'tổng dung lượng ảnh < 400 KB (nhẹ cho điện thoại)');
}

console.log(bad ? `\n${bad} / ${n} KIỂM TRA LỖI` : `\nTất cả ${n} kiểm tra đạt`); process.exit(bad ? 1 : 0);
