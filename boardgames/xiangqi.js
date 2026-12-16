/* Cờ Tướng – giao diện (engine: xiangqi-engine.js, khung chơi: duel.js). Quân hiển thị chữ Hán (帅 仕 相 马 车 炮 兵…) hoặc chữ Việt, tùy chọn trong menu. */
(function () {
  'use strict';
  const BG = window.BG, E = window.BGXiangqi, esc = BG.esc;
  const HAN_R = { k: '帅', a: '仕', b: '相', n: '马', r: '车', c: '炮', p: '兵' }, HAN_B = { k: '将', a: '士', b: '象', n: '马', r: '车', c: '砲', p: '卒' };
  const VIE = { k: 'Tướng', a: 'Sĩ', b: 'Tượng', n: 'Mã', r: 'Xe', c: 'Pháo', p: 'Tốt' };
  let HAN = true;
  const FEN = {
    start: E.START, king: '3k5/9/9/9/9/9/9/9/9/4K4 w - - 0 1', advisor: '3k5/9/9/9/9/9/9/9/4A4/5K3 w - - 0 1', elephant: '3k5/9/9/9/9/9/9/4B4/5P3/5K3 w - - 0 1',
    horse: '3k5/9/9/9/4P4/4N4/9/9/9/5K3 w - - 0 1', rook: '3k5/9/9/9/9/4R4/9/9/9/5K3 w - - 0 1', cannon: '3k5/4r4/9/9/4p4/9/9/4C4/9/5K3 w - - 0 1',
    soldier: '3k5/9/9/9/6P2/9/2P6/9/9/5K3 w - - 0 1', mate: '4k4/R8/9/9/9/7R1/9/9/9/3K5 w - - 0 1',
  };
  const sq = n => E.nameSq(n), P = t => `<p>${t}</p>`;
  const demo = (fen, o) => box => BG.duelDemo(box, DEF, fen, o);

  const steps = () => [
    { t: '1. Mục tiêu & bàn cờ', html: P('Cờ tướng chơi trên bàn <b>9 cột × 10 hàng</b>; quân đặt trên <b>giao điểm</b> các đường kẻ, không phải trong ô. Mỗi bên 16 quân. <b>Đỏ đi trước</b>, hai bên luân phiên, mỗi lượt đi một quân.') +
      P('Giữa bàn là <b>sông</b> (楚河 漢界). Mỗi bên có một <b>cung</b> 3×3 (hình vuông có đường chéo) – nơi Tướng và Sĩ ở.') + P('<b>Mục tiêu:</b> <b>chiếu bí</b> Tướng đối phương: Tướng đang bị tấn công mà không còn cách thoát. <b>Bên hết nước đi thì thua</b> (khác cờ vua).') +
      P('Tên quân: <b>Tướng · Sĩ · Tượng · Xe · Pháo · Mã · Tốt</b>. Bạn có thể đổi giữa chữ Hán và chữ Việt trong menu (mục Hiển thị).'), demo: demo(FEN.start, { cap: 'Thế cờ ban đầu (Đỏ ở dưới). Chạm vào quân Đỏ để xem nó đi được đâu.' }) },
    { t: '2. Tướng (帅 / 将)', html: P('Tướng đi <b>1 bước theo hàng ngang hoặc dọc</b> và <b>luôn ở trong cung</b>.') + P('<b>Luật “hai Tướng không được đối mặt”</b>: hai Tướng không được đứng cùng một cột mà ở giữa không có quân nào – nước đi gây ra điều đó là phạm luật. Nhờ luật này, Tướng cũng có thể “chiếu” Tướng bên kia.'), demo: demo(FEN.king, { sel: sq('e1'), cap: 'Tướng Đỏ ở e1. Ô d1 không có chấm vì Tướng đen ở d10 – cùng cột d, không có quân chắn, sẽ đối mặt.' }) },
    { t: '3. Sĩ (仕 / 士)', html: P('Sĩ đi <b>1 bước theo đường chéo</b> và <b>luôn ở trong cung</b>.'), demo: demo(FEN.advisor, { sel: sq('e2') }) },
    { t: '4. Tượng (相 / 象)', html: P('Tượng đi <b>chéo đúng 2 ô</b> (hình chữ điền) và <b>không được qua sông</b>.') + P('Nếu có quân đứng ngay <b>giữa đường chéo</b> (gọi là <b>cản mắt tượng</b>) thì Tượng không đi được hướng đó.'), demo: demo(FEN.elephant, { sel: sq('e3'), cap: 'Tượng Đỏ e3 không đến g1 được vì Tốt ở f2 chặn mắt Tượng.' }) },
    { t: '5. Mã (马)', html: P('Mã đi <b>1 ô thẳng rồi 1 ô chéo</b> (như chữ “日”). Khác cờ vua, Mã <b>không nhảy qua quân</b>: nếu có quân đứng ngay ô thẳng đầu tiên (gọi là <b>cản chân mã</b>) thì Mã không đi được hướng đó.'), demo: demo(FEN.horse, { sel: sq('e5'), cap: 'Mã Đỏ e5 bị Tốt ở e6 cản chân nên không đi lên được.' }) },
    { t: '6. Xe (车)', html: P('Xe đi <b>ngang hoặc dọc</b> bao xa tùy ý, không nhảy qua quân. Xe là quân mạnh nhất; ăn quân bằng cách đi vào ô có quân đối phương.'), demo: demo(FEN.rook, { sel: sq('e5') }) },
    { t: '7. Pháo (炮 / 砲)', html: P('Khi <b>không ăn</b>, Pháo đi như Xe (ngang / dọc, không nhảy qua quân).') + P('Khi <b>ăn quân</b>, Pháo phải <b>nhảy qua đúng 1 quân</b> (gọi là “ngòi”, của bên nào cũng được) rồi ăn quân đối phương ở phía sau ngòi.'), demo: demo(FEN.cannon, { sel: sq('e3'), cap: 'Pháo Đỏ e3 nhảy qua Tốt đen e6 để ăn Xe đen ở e9.' }) },
    { t: '8. Tốt (兵 / 卒)', html: P('Tốt <b>chưa qua sông</b> chỉ đi <b>1 bước thẳng về phía trước</b>. Khi <b>đã qua sông</b>, Tốt đi thêm được <b>1 bước ngang</b> (trái / phải). Tốt <b>không bao giờ lùi</b> và không phong cấp.'), demo: demo(FEN.soldier, { cap: 'Chạm hai Tốt Đỏ: Tốt ở c4 chưa qua sông, Tốt ở g6 đã qua sông.' }) },
    { t: '9. Chiếu tướng, chiếu bí, hòa', html: P('<b>Chiếu tướng</b>: Tướng đang bị tấn công. Bạn <b>phải</b> thoát chiếu ngay (đi Tướng, chặn đường, hoặc ăn quân đang chiếu).') + P('<b>Chiếu bí</b>: bị chiếu mà không thoát được → thua. Trong cờ tướng, <b>hết nước đi hợp lệ (dù không bị chiếu) cũng là thua</b>.') +
      P('<b>Hòa</b> trong game này: lặp lại cùng một thế 3 lần, hoặc 60 nước mỗi bên không ăn quân, hoặc chỉ còn hai Tướng. (Luật thi đấu chuyên nghiệp có thêm quy định riêng về “chiếu liên tục”; game này đơn giản hóa thành hòa.)'),
      demo: demo(FEN.mate, { sel: sq('h5'), cap: 'Đỏ có hai Xe. Thử đưa Xe h5 lên h10: Tướng đen ở e10 bị chiếu và không còn đường thoát.', tip: 'Thử ô h10.' }) },
    { t: '10. Mẹo & cách dùng trong game', html: '<ul><li>Đưa <b>Xe</b> ra sớm; Xe là quân mạnh nhất, đừng để bị kẹt ở góc.</li><li><b>Pháo</b> đặt ở giữa (cột e) rất mạnh lúc đầu ván.</li><li><b>Mã</b> và <b>Pháo</b> hay bị cản – nhìn kỹ cản chân và ngòi.</li><li>Giữ <b>Sĩ và Tượng</b> bảo vệ Tướng; đừng đổi hết quân phòng thủ.</li></ul>' +
      P('<b>Trong game:</b> chạm quân của bạn → hiện chấm ô đi được → chạm ô đích. Có nút 💡 Gợi ý, ↶ Đi lại (khi chơi với máy / 2 người), 🔄 Xoay bàn. Bảng ghi nước đi ở dưới bàn.') },
  ];

  // đường kẻ bàn cờ
  function under(o) {
    const cs = o.cs, W = 9, H = 10, X = c => (c + .5) * cs, Y = r => (r + .5) * cs, ln = (a, b, c, d) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`, out = [];
    for (let r = 0; r < H; r++) out.push(ln(X(0), Y(r), X(8), Y(r)));
    for (let c = 0; c < W; c++) { if (c === 0 || c === 8) out.push(ln(X(c), Y(0), X(c), Y(9))); else { out.push(ln(X(c), Y(0), X(c), Y(4))); out.push(ln(X(c), Y(5), X(c), Y(9))); } }
    for (const r0 of [0, 7]) { out.push(ln(X(3), Y(r0), X(5), Y(r0 + 2))); out.push(ln(X(5), Y(r0), X(3), Y(r0 + 2))); }
    const fs = Math.round(cs * .5), l = o.flip ? ['漢界', '楚河'] : ['楚河', '漢界'], vn = o.flip ? ['GIỚI', 'SÔNG'] : ['SÔNG', 'GIỚI'], tx = HAN ? l : vn;
    return `<svg class="bg-xqlines" width="${W * cs}" height="${H * cs}" viewBox="0 0 ${W * cs} ${H * cs}" aria-hidden="true"><g stroke="#6b4a1d" stroke-width="1.6" fill="none" stroke-linecap="round">${out.join('')}</g>
      <g fill="#6b4a1d" font-family="serif" font-size="${HAN ? fs : Math.round(cs * .32)}" text-anchor="middle" dominant-baseline="middle" opacity=".75"><text x="${X(2)}" y="${(Y(4) + Y(5)) / 2}">${tx[0]}</text><text x="${X(6)}" y="${(Y(4) + Y(5)) / 2}">${tx[1]}</text></g></svg>`;
  }

  const DEF = {
    id: 'xiangqi', mount: 'bgXiangqi', label: 'Cờ Tướng', E, W: 9, H: 10, maxCs: 50, cls: 'bg-xq', sides: { w: 'Đỏ', b: 'Đen' },
    under,
    piece: p => { const t = p.toLowerCase(), red = E.isR(p); return `<span class="bg-xp ${red ? 'r' : 'b'}${HAN ? ' han' : ''}">${HAN ? (red ? HAN_R : HAN_B)[t] : VIE[t]}</span>`; },
    pieceName: p => (VIE[p.toLowerCase()]) + (E.isR(p) ? ' đỏ' : ' đen'),
    edge: { rank: r => 10 - r, file: c => E.COLS[c] }, pad: 14,
    chip: s => `<span class="bg-chip ${s === 'w' ? 'r' : 'b'}"></span>`,
    start: () => E.newPos(),
    moveStr: m => E.sqName(m.f) + E.sqName(m.t),
    strMove: (pos, s) => { const q = /^([a-i])(10|[1-9])([a-i])(10|[1-9])$/.exec(s); return q ? E.findMove(pos, E.nameSq(q[1] + q[2]), E.nameSq(q[3] + q[4])) : null; },
    label2: (pos, m) => E.moveText(pos, m),
    promo: null,
    levels: [null, { depth: 1, noise: 70, ms: 300 }, { depth: 2, noise: 15, ms: 900 }, { depth: 4, noise: 0, ms: 1800 }],
    checkText: 'Chiếu tướng! Tướng đang bị tấn công – phải thoát chiếu.',
    reasons: { checkmate: 'chiếu bí', stalemate: 'hết nước đi hợp lệ (bị nhốt = thua)', sixty: '60 nước không ăn quân', repetition: 'lặp thế 3 lần', bare: 'chỉ còn hai Tướng', resign: 'đối thủ đầu hàng', leave: 'đối thủ rời phòng' },
    options: c => { HAN = c.han !== false; return `<label class="bg-chk"><input type="checkbox" id="dHan" ${HAN ? 'checked' : ''}><span><b>Quân cờ dùng chữ Hán</b><small>Bỏ chọn để hiện tên tiếng Việt (Tướng, Sĩ, Tượng, Mã, Xe, Pháo, Tốt) – hợp khi máy không có phông chữ Hán.</small></span></label>`; },
    readOptions: (c, g) => { if (g('dHan')) { c.han = g('dHan').checked; HAN = c.han; } },
    tutorial: steps,
    // ảnh bàn + quân (chữ Hán) vẽ sẵn; ô cờ tướng căn theo GIAO ĐIỂM đường kẻ (9 cột cách 82,5 px, 10 hàng cách 73,2 px trên ảnh 750×750).
    // Chọn "chữ Việt" thì quân vẫn vẽ bằng mã (piece trả null) trên ảnh bàn.
    skin: { board: 'xq_board', grid: { x: 0.00433, y: 0.0112, w: 0.99, h: 0.97627 }, maxBw: 520, pcls: 'bg-pd', pw: 112, ph: 112, chipH: 28,
      piece: p => (HAN ? 'xq_' + (E.isR(p) ? 'r' : 'b') + p.toLowerCase() : null), chip: s => 'xq_' + (s === 'w' ? 'r' : 'b') + 'k',
      names: ['r', 'b'].reduce((a, c) => a.concat([...'kabnrcp'].map(t => 'xq_' + c + t)), []) },
  };
  const CSS = `
.bg-xq{background:#f1d9a2;box-shadow:0 0 0 3px #7a5638,0 3px 10px rgba(0,0,0,.2);border-radius:2px;margin:3px}
.bg-xq .bg-xqlines{position:absolute;left:0;top:0;pointer-events:none} .bg-xq .bg-bdg{z-index:1}
.bg-xq .bg-sq.sel,.bg-xq .bg-sq.chk,.bg-xq .bg-sq.hint{box-shadow:none}
.bg-xq .bg-sq.lm::before,.bg-xq .bg-sq.hint::before{content:"";position:absolute;width:90%;height:90%;border-radius:50%;background:rgba(255,205,40,.42);pointer-events:none}
.bg-xq .bg-sq.hint::before{background:none;border:3px solid #e0a800} .bg-xq .bg-sq.chk::before{content:"";position:absolute;width:96%;height:96%;border-radius:50%;box-shadow:0 0 0 3px #d33,0 0 14px 4px rgba(220,50,50,.65);pointer-events:none}
.bg-xq .bg-sq.sel .bg-xp{box-shadow:0 0 0 3px #3d7cf0,0 1px 3px rgba(0,0,0,.4)}
.bg-xp{position:relative;z-index:1;width:86%;height:86%;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 35% 30%,#fffbe9,#f3dfae);border:2px solid;box-shadow:inset 0 0 0 2px #f3dfae,0 1px 3px rgba(0,0,0,.35);font:700 calc(var(--cs)*.235)/1 system-ui,sans-serif;pointer-events:none;letter-spacing:-.3px}
.bg-xp.han{font:700 calc(var(--cs)*.5)/1 "Noto Serif CJK SC","Noto Serif SC","Songti SC","SimSun","STSong","Source Han Serif SC",serif} .bg-xp.r{color:#c0281c;border-color:#c0281c} .bg-xp.b{color:#1d2433;border-color:#1d2433}
.bg-chip.r{background:#c0281c;border-color:#8c1a12}
.bg-xq.bg-skin{background:none;box-shadow:none;border-radius:0;margin:0} .bg-xq.bg-skin .bg-bdg{z-index:auto}
.bg-xq.bg-skin .bg-xp{height:90%;width:auto;aspect-ratio:1}
.bg-xq.bg-skin .bg-sq.lm::before,.bg-xq.bg-skin .bg-sq.hint::before,.bg-xq.bg-skin .bg-sq.chk::before{width:auto;height:92%;aspect-ratio:1}
`;
  (function () { if (document.getElementById('bg-xq-css')) return; const st = document.createElement('style'); st.id = 'bg-xq-css'; st.textContent = CSS; document.head.appendChild(st); })();
  HAN = BG.pref('xiangqi', {}).han !== false;
  BG.duel(DEF);
})();
