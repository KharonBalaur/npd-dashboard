/* Cờ Vua – giao diện (engine: chess-engine.js, khung chơi: duel.js). Quân cờ vẽ bằng SVG tự vẽ (không phụ thuộc phông chữ). */
(function () {
  'use strict';
  const BG = window.BG, E = window.BGChess, esc = BG.esc;
  const NAME = { k: 'Vua', q: 'Hậu', r: 'Xe', b: 'Tượng', n: 'Mã', p: 'Tốt' };

  // ---------- quân cờ (SVG tự vẽ, viewBox 100×100; màu qua biến --pf / --ps) ----------
  const SY = {
    p: '<circle cx="50" cy="27" r="13"/><path d="M38 84 C38 64 42 54 46 47 H54 C58 54 62 64 62 84 Z"/><rect x="28" y="82" width="44" height="10" rx="3"/>',
    r: '<path d="M25 90 V82 L31 76 V42 L25 36 V16 H38 V24 H45 V16 H55 V24 H62 V16 H75 V36 L69 42 V76 L75 82 V90 Z"/>',
    n: '<path d="M26 90 V82 C26 62 36 54 44 44 C38 45 33 49 28 53 L21 47 C24 38 30 30 38 25 L37 13 L47 20 C64 18 77 32 77 56 V90 Z"/><circle cx="41" cy="33" r="3" style="fill:var(--ps);stroke:none"/>',
    b: '<circle cx="50" cy="13" r="6"/><path d="M50 21 C68 34 71 50 61 62 C65 66 69 72 69 78 H31 C31 72 35 66 39 62 C29 50 32 34 50 21 Z"/><rect x="25" y="78" width="50" height="12" rx="3"/><path d="M50 33 V47 M43 40 H57" style="fill:none"/>',
    q: '<path d="M22 84 L15 33 L34 54 L40 24 L50 52 L60 24 L66 54 L85 33 L78 84 Z"/><circle cx="15" cy="27" r="6"/><circle cx="40" cy="18" r="6"/><circle cx="60" cy="18" r="6"/><circle cx="85" cy="27" r="6"/><rect x="21" y="82" width="58" height="10" rx="3"/>',
    k: '<path d="M45 6 H55 V14 H63 V23 H55 V31 H45 V23 H37 V14 H45 Z"/><path d="M50 32 C72 32 82 50 75 63 C72 69 79 75 79 84 H21 C21 75 28 69 25 63 C18 50 28 32 50 32 Z"/><rect x="19" y="82" width="62" height="10" rx="3"/>',
  };
  (function sprite() { if (document.getElementById('bgcp-sprite')) return; const d = document.createElement('div'); d.id = 'bgcp-sprite'; d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg width="0" height="0" aria-hidden="true"><defs>' + Object.keys(SY).map(k => `<symbol id="bgcp-${k}" viewBox="0 0 100 100"><g style="fill:var(--pf);stroke:var(--ps);stroke-width:3.4;stroke-linejoin:round;stroke-linecap:round">${SY[k]}</g></symbol>`).join('') + '</defs></svg>'; document.body.appendChild(d); })();

  const FEN = {
    start: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', king: 'k7/8/8/8/3K4/8/8/8 w - - 0 1', queen: 'k7/8/8/8/3Q4/8/8/7K w - - 0 1', rook: 'k7/8/8/8/3R4/8/8/7K w - - 0 1',
    bishop: 'k7/8/8/8/3B4/8/8/7K w - - 0 1', knight: 'k7/8/8/8/3N4/8/8/7K w - - 0 1', pawn: 'k7/8/8/8/8/4p3/3P4/7K w - - 0 1', ep: 'k7/8/8/3pP3/8/8/8/7K w - d6 0 1', promo: 'k7/4P3/8/8/8/8/8/7K w - - 0 1',
    castle: '1k6/8/8/8/8/8/8/R3K2R w KQ - 0 1', mate: 'k7/8/1K6/8/8/8/8/7R w - - 0 1', stale: 'k7/8/1Q6/8/8/8/8/7K b - - 0 1',
  };
  const sq = n => E.nameSq(n);
  const demo = (fen, o) => box => BG.duelDemo(box, DEF, fen, o);
  const P = t => `<p>${t}</p>`;

  const steps = () => [
    { t: '1. Mục tiêu & bàn cờ', html: P('Cờ vua chơi trên bàn <b>8×8</b>, mỗi bên 16 quân. <b>Trắng đi trước</b>, sau đó hai bên luân phiên, mỗi lượt đi <b>một</b> quân.') + P('<b>Mục tiêu:</b> làm cho <b>Vua</b> đối phương bị <b>chiếu hết</b> – Vua đang bị tấn công mà không còn cách nào thoát.') + P('Mẹo xếp quân: ô ở góc phải phía mình luôn là ô <b>sáng</b>; Hậu luôn đứng trên ô cùng màu với nó (Hậu Trắng ô sáng, Hậu Đen ô tối).'), demo: demo(FEN.start, { cap: 'Đây là thế cờ ban đầu. Chạm vào Tốt hoặc Mã Trắng để xem nó đi được đâu.' }) },
    { t: '2. Vua (♚)', html: P('Vua đi <b>1 ô</b> theo mọi hướng (ngang, dọc, chéo). Vua <b>không được đi vào ô đang bị đối phương tấn công</b>.') + P('Vua là quân quan trọng nhất: mất Vua là thua, nên dù yếu về sức đi, Vua cần được bảo vệ.'), demo: demo(FEN.king, { sel: sq('d4') }) },
    { t: '3. Hậu (♛) – quân mạnh nhất', html: P('Hậu đi <b>bao xa tùy ý</b> theo hàng ngang, cột dọc và đường chéo – gộp sức của Xe và Tượng. Hậu <b>không nhảy qua</b> quân khác.') + P('Giá trị tham khảo: Hậu ≈ 9 điểm.'), demo: demo(FEN.queen, { sel: sq('d4') }) },
    { t: '4. Xe (♜)', html: P('Xe đi <b>ngang hoặc dọc</b>, bao xa tùy ý, không nhảy qua quân. Giá trị ≈ 5 điểm.') + P('Xe mạnh nhất khi hàng và cột còn trống, thường ở cuối trận.'), demo: demo(FEN.rook, { sel: sq('d4') }) },
    { t: '5. Tượng (♝)', html: P('Tượng đi <b>theo đường chéo</b>, bao xa tùy ý, không nhảy qua quân. Giá trị ≈ 3 điểm.') + P('Mỗi Tượng chỉ đi trên <b>một màu ô</b> suốt ván (Tượng ô sáng, Tượng ô tối).'), demo: demo(FEN.bishop, { sel: sq('d4') }) },
    { t: '6. Mã (♞)', html: P('Mã đi hình <b>chữ L</b>: 2 ô theo một hướng rồi 1 ô vuông góc. Mã là quân <b>duy nhất nhảy qua</b> được quân khác. Giá trị ≈ 3 điểm.'), demo: demo(FEN.knight, { sel: sq('d4') }) },
    { t: '7. Tốt (♟)', html: P('Tốt đi <b>thẳng 1 ô</b> (nước đầu tiên được đi 2 ô), nhưng <b>ăn chéo</b> 1 ô phía trước. Tốt <b>không lùi</b> và không ăn thẳng phía trước.') + P('Giá trị ≈ 1 điểm, nhưng Tốt đi đến cuối bàn sẽ được <b>phong cấp</b> (bước 9).'), demo: demo(FEN.pawn, { sel: sq('d2'), cap: 'Tốt Trắng ở d2 có thể đi thẳng hoặc ăn Tốt Đen ở e3 theo đường chéo.' }) },
    { t: '8. Bắt Tốt qua đường', html: P('Khi một Tốt đối phương đi <b>2 ô</b> từ hàng xuất phát và đứng cạnh Tốt của bạn, ngay <b>lượt kế tiếp</b> bạn có thể ăn nó như thể nó chỉ đi 1 ô (chéo ra phía sau nó). Chỉ được làm ngay lượt đó.'), demo: demo(FEN.ep, { sel: sq('e5'), cap: 'Tốt Đen vừa đi d7→d5. Tốt Trắng e5 có thể ăn chéo vào d6.' }) },
    { t: '9. Phong cấp', html: P('Tốt đi tới <b>hàng cuối</b> của đối phương phải biến thành một quân khác: thường chọn <b>Hậu</b>, cũng có thể là Xe, Tượng hoặc Mã. Trong ván thật, game sẽ hỏi bạn chọn quân nào.'), demo: demo(FEN.promo, { sel: sq('e7'), cap: 'Tốt Trắng ở e7 chỉ còn 1 bước là phong cấp (ở bàn ví dụ này tự lên Hậu).' }) },
    { t: '10. Nhập thành', html: P('Một nước đi <b>đặc biệt</b> giúp đưa Vua vào chỗ an toàn và đưa Xe ra giữa: Vua đi <b>2 ô</b> về phía Xe, rồi Xe nhảy sang bên kia Vua.') + '<ul><li>Chỉ được nhập thành khi <b>Vua và Xe đó chưa từng đi</b>.</li><li>Giữa Vua và Xe <b>không có quân nào</b>.</li><li>Vua <b>không đang bị chiếu</b>, và không đi qua / vào ô đang bị tấn công.</li></ul>', demo: demo(FEN.castle, { sel: sq('e1'), cap: 'Chạm Vua rồi chạm g1 (nhập thành gần) hoặc c1 (nhập thành xa).' }) },
    { t: '11. Chiếu & chiếu hết', html: P('<b>Chiếu</b>: Vua đang bị tấn công. Bạn <b>phải</b> thoát chiếu ngay (đi Vua, chặn đường, hoặc ăn quân đang chiếu).') + P('<b>Chiếu hết</b>: bị chiếu mà không còn cách thoát → ván kết thúc, bên kia thắng.'), demo: demo(FEN.mate, { sel: sq('h1'), cap: 'Thử đi Xe lên h8: Vua Đen ở góc a8 không còn đường thoát – chiếu hết!', tip: 'Thử ô h8.' }) },
    { t: '12. Các trường hợp hòa', html: '<ul><li><b>Pat (hết nước đi)</b>: đến lượt mà không bị chiếu nhưng không còn nước đi hợp lệ → hòa.</li><li><b>Không đủ quân</b> để chiếu hết (ví dụ Vua đấu Vua, hoặc Vua + Mã).</li><li><b>Lặp thế 3 lần</b>.</li><li><b>50 nước</b> mỗi bên không ăn quân và không đi Tốt.</li></ul>', demo: demo(FEN.stale, { sel: sq('a8'), cap: 'Thế pat: Đen không bị chiếu nhưng Vua không có ô nào để đi – hòa.' }) },
    { t: '13. Mẹo mở đầu & cách dùng trong game', html: '<ul><li>Chiếm <b>trung tâm</b> (e4, d4, e5, d5) bằng Tốt, rồi đưa <b>Mã và Tượng</b> ra sớm.</li><li><b>Nhập thành</b> sớm để Vua an toàn.</li><li>Đừng đưa Hậu ra quá sớm và đừng đi một quân hai lần khi chưa cần.</li><li>Trước mỗi nước hãy hỏi: “đối thủ vừa đe dọa gì?” và “quân nào của mình đang bị bỏ ngỏ?”.</li></ul>' + P('<b>Trong game:</b> chạm quân của bạn → hiện chấm ô đi được → chạm ô đích. Có nút 💡 Gợi ý, ↶ Đi lại (khi chơi với máy / 2 người), 🔄 Xoay bàn. Bên dưới bàn là bảng ghi nước đi theo ký hiệu chuẩn (ví dụ <code>Nf3</code>, <code>exd5</code>, <code>O-O</code>).') },
  ];

  const DEF = {
    id: 'chess', mount: 'bgChess', label: 'Cờ Vua', E, W: 8, H: 8, maxCs: 56, cls: 'bg-chess', sides: { w: 'Trắng', b: 'Đen' },
    sqClass: s => (((s >> 3) + (s & 7)) & 1) ? 'd' : 'l',
    piece: p => `<svg class="bg-cp ${E.isW(p) ? 'pw' : 'pb'}" viewBox="0 0 100 100" aria-hidden="true"><use href="#bgcp-${p.toLowerCase()}"/></svg>`,
    pieceName: p => NAME[p.toLowerCase()] + (E.isW(p) ? ' trắng' : ' đen'),
    coord: (s, vr, vc) => (vc === 0 ? `<i class="bg-rk">${8 - (s >> 3)}</i>` : '') + (vr === 7 ? `<i class="bg-fl">${E.FILES[s & 7]}</i>` : ''),
    chip: s => `<span class="bg-chip ${s}"></span>`,
    start: () => E.newPos(),
    moveStr: m => E.sqName(m.f) + E.sqName(m.t) + (m.p ? m.p.toLowerCase() : ''),
    strMove: (pos, s) => (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(s) ? E.findMove(pos, E.nameSq(s.slice(0, 2)), E.nameSq(s.slice(2, 4)), s[4]) : null),
    label2: (pos, m, legal) => E.san(pos, m, legal),
    promo: [['q', 'Hậu'], ['r', 'Xe'], ['b', 'Tượng'], ['n', 'Mã']],
    levels: [null, { depth: 1, noise: 90, ms: 300 }, { depth: 2, noise: 18, ms: 800 }, { depth: 3, noise: 0, ms: 1800 }],
    checkText: 'Chiếu! Vua đang bị tấn công – phải thoát chiếu.',
    reasons: { checkmate: 'chiếu hết', stalemate: 'pat (hết nước đi mà không bị chiếu)', insufficient: 'không đủ quân để chiếu hết', fifty: '50 nước không ăn quân / đi Tốt', repetition: 'lặp thế 3 lần', resign: 'đối thủ đầu hàng', leave: 'đối thủ rời phòng' },
    tutorial: steps,
    // ảnh bàn + quân vẽ sẵn (assets/boardgames, cắt bằng tools/slice_boardgames.py); vùng 8×8 ô nằm trong khung gỗ của ảnh bàn 750×750
    skin: { board: 'chess_board', grid: { x: 0.04667, y: 0.04667, w: 0.90733, h: 0.90733 }, maxBw: 500, pcls: 'bg-pi', pw: 88, ph: 200, chipH: 34,
      piece: p => 'chess_' + (E.isW(p) ? 'w' : 'b') + p.toLowerCase(), chip: s => 'chess_' + s + 'k',
      names: ['w', 'b'].reduce((a, c) => a.concat([...'kqrbnp'].map(t => 'chess_' + c + t)), []) },
  };
  DEF.css = '';
  const CSS = `
.bg-chess .bg-sq.l{background:#f0d9b5} .bg-chess .bg-sq.d{background:#b58863}
.bg-chess .bg-sq.lm::before{content:"";position:absolute;inset:0;background:rgba(255,222,70,.45);pointer-events:none}
.bg-cp{width:90%;height:90%;display:block;pointer-events:none;position:relative;z-index:1} .bg-cp.pw{--pf:#fbfaf2;--ps:#1d2433} .bg-cp.pb{--pf:#2b3345;--ps:#e9e6da}
.bg-rk,.bg-fl{position:absolute;font:700 10px/1 system-ui,sans-serif;font-style:normal;pointer-events:none;z-index:2} .bg-rk{left:2px;top:2px} .bg-fl{right:2px;bottom:1px}
.bg-chess .bg-sq.l .bg-rk,.bg-chess .bg-sq.l .bg-fl{color:#b58863} .bg-chess .bg-sq.d .bg-rk,.bg-chess .bg-sq.d .bg-fl{color:#f0d9b5}
.bg-chess{box-shadow:0 0 0 3px #7a5638,0 3px 10px rgba(0,0,0,.2);border-radius:2px;margin:3px}
.bg-chess.bg-skin{box-shadow:none;border-radius:0;margin:calc(var(--cs)*.4) 0 0} .bg-chess.bg-skin .bg-sq.l,.bg-chess.bg-skin .bg-sq.d{background:none}
.bg-chess.bg-skin .bg-sq.l .bg-rk,.bg-chess.bg-skin .bg-sq.l .bg-fl{color:#2f4a6b} .bg-chess.bg-skin .bg-sq.d .bg-rk,.bg-chess.bg-skin .bg-sq.d .bg-fl{color:#efe3c0}
.bg-chip{display:inline-block;width:16px;height:16px;border-radius:50%;border:2px solid #1d2433;flex:none} .bg-chip.w{background:#fbfaf2} .bg-chip.b{background:#2b3345}
`;
  (function () { if (document.getElementById('bg-chess-css')) return; const st = document.createElement('style'); st.id = 'bg-chess-css'; st.textContent = CSS; document.head.appendChild(st); })();
  BG.duel(DEF);
})();
