/* Khung dùng chung cho cờ đối kháng 2 người (Cờ Vua, Cờ Tướng) – dùng sau core.js.
 * BG.duel(def) đăng ký BG.games[def.id] với: menu · chơi với máy (3 mức) · 2 người chung máy · phòng online · hướng dẫn.
 * Mỗi trò chỉ cung cấp: engine (E), kích thước bàn, cách vẽ quân, cách đổi nước đi <-> chuỗi gửi lên máy chủ, nội dung hướng dẫn.
 * Phe 'w' (Trắng / Đỏ) luôn đi trước. Engine dùng chung giao diện: fromFen, clone, legalMoves, play, status, search, colorOf.
 * Máy chủ (Code.gs room_*) chỉ kiểm lượt đi, số thứ tự và dạng chuỗi nước; luật cờ do hai trình duyệt tự kiểm (xem docs/boardgames.md).
 */
(function () {
  'use strict';
  const BG = window.BG, esc = BG.esc, LV = ['', 'Dễ', 'Vừa', 'Khó'];
  const prefOf = id => Object.assign({ ai: 2, side: 'rnd', flipLocal: false, dots: true, skin: true }, BG.pref(id, null) || {});

  // ---------- giao diện ảnh (bàn + quân vẽ sẵn, assets/boardgames/*.webp) ----------
  // def.skin = { board, grid:{x,y,w,h} (vùng ô cờ trong ảnh bàn, tỉ lệ 0..1), maxBw, pcls, pw, ph, chipH, piece(p) -> tên ảnh | null, chip(s) -> tên ảnh, names[] }.
  // Chỉ dùng khi TẤT CẢ ảnh tải được (def._sk) và người chơi không tắt ở menu; ngược lại giữ kiểu cũ (vẽ bằng mã) – không bao giờ vỡ giao diện.
  const IMGV = '20261217a', imgUrl = n => 'assets/boardgames/' + n + '.webp?v=' + IMGV;
  const skinOn = def => !!(def.skin && def._sk && (BG.pref(def.id, null) || {}).skin !== false);
  function preload(def) {
    if (!def.skin) return Promise.resolve(false); if (def._skP) return def._skP;
    def._skP = Promise.all([def.skin.board].concat(def.skin.names).map(n => new Promise(ok => { const im = new Image(); im.onload = () => ok(true); im.onerror = () => ok(false); im.src = imgUrl(n); })))
      .then(r => (def._sk = r.every(Boolean)), () => (def._sk = false));
    return def._skP;
  }
  const skinPiece = (def, p, cs) => { const n = def.skin.piece(p); return n ? `<img class="${def.skin.pcls} ${def.E.colorOf(p) === 'b' ? 'pb' : 'pw'}" src="${imgUrl(n)}" width="${def.skin.pw}" height="${def.skin.ph}" alt="" draggable="false">` : def.piece(p, cs); };

  // ---------- vẽ bàn (dùng cho cả ván chính và bàn ví dụ trong hướng dẫn) ----------
  // o: { pos, flip, cs, sel, tg: [nước đi hợp lệ của quân đang chọn], last: [f, t], hint: [f, t], dots }
  function renderBoard(def, o) {
    if (skinOn(def)) return renderSkin(def, o);
    const W = def.W, H = def.H, pos = o.pos, tgSet = new Map((o.tg || []).map(m => [m.t, m])), chk = o.check ? def.E.kingSq(pos, pos.turn) : -1, cells = [];
    for (let vr = 0; vr < H; vr++) for (let vc = 0; vc < W; vc++) {
      const sq = o.flip ? (H - 1 - vr) * W + (W - 1 - vc) : vr * W + vc, p = pos.b[sq], t = tgSet.get(sq);
      const cls = ['bg-sq', def.sqClass ? def.sqClass(sq) : '', sq === o.sel ? 'sel' : '', t && o.dots !== false ? (p ? 'tg cap' : 'tg') : '', o.last && (sq === o.last[0] || sq === o.last[1]) ? 'lm' : '', sq === chk ? 'chk' : '', o.hint && (sq === o.hint[0] || sq === o.hint[1]) ? 'hint' : ''].filter(Boolean).join(' ');
      cells.push(`<div class="${cls}" data-s="${sq}" aria-label="${esc(def.E.sqName(sq) + (p ? ', ' + def.pieceName(p) : ''))}">${p ? def.piece(p, o.cs) : ''}${def.coord ? def.coord(sq, vr, vc, o.flip) : ''}</div>`);
    }
    const body = `<div class="bg-bd ${def.cls}" style="--cs:${o.cs}px;width:${W * o.cs}px;height:${H * o.cs}px">${def.under ? def.under(o) : ''}<div class="bg-bdg" style="grid-template-columns:repeat(${W},${o.cs}px);grid-template-rows:repeat(${H},${o.cs}px)">${cells.join('')}</div></div>`;
    if (!def.edge) return body;                                                  // nhãn hàng / cột nằm NGOÀI bàn (cờ tướng: quân đứng trên giao điểm nên không có chỗ ghi trong ô)
    const pad = def.pad, sp = (n, st) => `<span style="${st}">${n}</span>`, rk = [], fl = [];
    for (let vr = 0; vr < H; vr++) rk.push(sp(def.edge.rank(o.flip ? H - 1 - vr : vr), `height:${o.cs}px`));
    for (let vc = 0; vc < W; vc++) fl.push(sp(def.edge.file(o.flip ? W - 1 - vc : vc), `width:${o.cs}px`));
    return `<div class="bg-edge" style="padding-left:${pad}px;padding-bottom:${pad}px"><div class="bg-edgeR" style="width:${pad}px">${rk.join('')}</div>${body}<div class="bg-edgeF" style="left:${pad + 3}px;height:${pad}px">${fl.join('')}</div></div>`;
  }
  function renderSkin(def, o) {
    const K = def.skin, g = K.grid, W = def.W, H = def.H, pos = o.pos, bw = o.bw, cw = bw * g.w / W, ch = bw * g.h / H, tgSet = new Map((o.tg || []).map(m => [m.t, m])), chk = o.check ? def.E.kingSq(pos, pos.turn) : -1, cells = [];
    for (let vr = 0; vr < H; vr++) for (let vc = 0; vc < W; vc++) {
      const sq = o.flip ? (H - 1 - vr) * W + (W - 1 - vc) : vr * W + vc, p = pos.b[sq], t = tgSet.get(sq);
      const cls = ['bg-sq', def.sqClass ? def.sqClass(sq) : '', sq === o.sel ? 'sel' : '', t && o.dots !== false ? (p ? 'tg cap' : 'tg') : '', o.last && (sq === o.last[0] || sq === o.last[1]) ? 'lm' : '', sq === chk ? 'chk' : '', o.hint && (sq === o.hint[0] || sq === o.hint[1]) ? 'hint' : ''].filter(Boolean).join(' ');
      cells.push(`<div class="${cls}" data-s="${sq}" aria-label="${esc(def.E.sqName(sq) + (p ? ', ' + def.pieceName(p) : ''))}">${p ? skinPiece(def, p, cw) : ''}${def.coord ? def.coord(sq, vr, vc, o.flip) : ''}</div>`);
    }
    const pc = v => (v * 100).toFixed(3) + '%';
    const body = `<div class="bg-bd bg-skin ${def.cls}" style="--cs:${cw.toFixed(1)}px;width:${bw}px;height:${bw}px"><img class="bg-bimg" src="${imgUrl(K.board)}" width="750" height="750" alt="" draggable="false"><div class="bg-bdg" style="left:${pc(g.x)};top:${pc(g.y)};width:${pc(g.w)};height:${pc(g.h)};grid-template-columns:repeat(${W},minmax(0,1fr));grid-template-rows:repeat(${H},minmax(0,1fr))">${cells.join('')}</div></div>`;
    if (!def.edge) return body;                                                  // cờ tướng: nhãn hàng / cột nằm ngoài ảnh bàn, căn theo giao điểm
    const pad = def.pad, lab = [];
    for (let vr = 0; vr < H; vr++) lab.push(`<span style="left:0;width:${pad}px;top:${(3 + (g.y + (vr + .5) * g.h / H) * bw - 6).toFixed(1)}px;height:12px">${def.edge.rank(o.flip ? H - 1 - vr : vr)}</span>`);
    for (let vc = 0; vc < W; vc++) lab.push(`<span style="bottom:0;height:${pad}px;width:16px;left:${(pad + (g.x + (vc + .5) * g.w / W) * bw - 8).toFixed(1)}px">${def.edge.file(o.flip ? W - 1 - vc : vc)}</span>`);
    return `<div class="bg-edge" style="padding-left:${pad}px;padding-bottom:${pad}px">${body}<div class="bg-edgeS">${lab.join('')}</div></div>`;
  }
  const fitBw = (def, w) => Math.max(220, Math.min(def.skin.maxBw, Math.floor((w || 340) - 8 - (def.pad || 0))));
  const fitAll = (def, w) => ({ cs: fitCs(def, w), bw: def.skin ? fitBw(def, w) : 0 });
  const fitCs = (def, w) => Math.max(24, Math.min(def.maxCs, Math.floor(((w || 340) - 8 - (def.pad || 0)) / def.W)));

  // ---------- bàn ví dụ tương tác trong hướng dẫn: chạm quân để xem nước đi, chạm ô sáng để thử đi ----------
  BG.duelDemo = function (box, def, fen, o) {
    o = o || {}; const E = def.E; let pos = E.fromFen(fen), sel = o.sel >= 0 ? o.sel : -1, last = null, res = ''; const side = pos.turn;
    const z = fitAll(def, (box.clientWidth || (box.parentNode && box.parentNode.clientWidth) || 320) - 4), hl = new Set(o.hl || []);
    const movesFrom = s => E.legalMoves(pos).filter(m => m.f === s);
    const draw = () => { const tg = sel >= 0 ? movesFrom(sel) : [];
      box.innerHTML = `<div class="bg-demobox">${renderBoard(def, { pos, flip: false, cs: z.cs, bw: z.bw, sel, tg, last, dots: true })}<div class="bg-m" id="bgDemoCap">${res ? `<b>${esc(res)}</b> ` : ''}${esc(sel >= 0 ? (tg.length ? `Quân này đi được ${tg.length} nước (các ô có chấm).` + (o.tip ? ' ' + o.tip : '') : 'Quân này đang không có nước đi nào.') : (o.cap || 'Chạm vào một quân để xem nó đi được đâu, chạm ô có chấm để thử đi.'))}</div><button class="bg-btn sm" data-demo="reset">↺ Đặt lại</button></div>`; };
    box.onclick = e => { const r = e.target.closest('[data-demo]'); if (r) { pos = E.fromFen(fen); sel = o.sel >= 0 ? o.sel : -1; last = null; res = ''; return draw(); }
      const c = e.target.closest('.bg-sq'); if (!c) return; const s = +c.dataset.s, p = pos.b[s];
      if (sel >= 0) { const m = movesFrom(sel).find(x => x.t === s); if (m) { E.make(pos, m); pos.turn = side === 'w' ? 'b' : 'w'; pos.hist = []; const st = E.status(pos); res = st.over ? '→ ' + (def.reasons[st.reason] || st.reason) + (st.result === '1/2-1/2' ? ' (hòa)' : '!') : st.check ? '→ ' + def.checkText : '';
        pos.turn = side; last = [m.f, m.t]; sel = -1; if (pos.ep !== undefined) pos.ep = -1; return draw(); } }
      if (p && E.colorOf(p) === side) sel = s; else sel = -1; draw(); };
    draw();
  };

  BG.duel = function (def) {
    const E = def.E; let S = null;
    const el = () => document.getElementById(def.mount);
    const sideName = s => def.sides[s];
    const meName = () => (BG.user() ? BG.user().name : 'Bạn');

    // ---------- menu ----------
    function menu() {
      stopAll(); S.G = null; const c = S.cfg = prefOf(def.id);
      el().innerHTML = `<div class="bg-duel">
        <div class="bg-row"><button class="bg-btn lime" data-bg="help">📖 Hướng dẫn chơi từng bước</button></div>
        <div class="bg-card"><b>🤖 Chơi với máy</b>
          <div class="bg-row"><label class="bg-sel">Mức của máy<select id="dAI">${[1, 2, 3].map(i => `<option value="${i}"${c.ai === i ? ' selected' : ''}>${LV[i]}</option>`).join('')}</select></label>
          <label class="bg-sel">Bạn cầm quân<select id="dSide"><option value="rnd"${c.side === 'rnd' ? ' selected' : ''}>Ngẫu nhiên</option><option value="w"${c.side === 'w' ? ' selected' : ''}>${esc(sideName('w'))} (đi trước)</option><option value="b"${c.side === 'b' ? ' selected' : ''}>${esc(sideName('b'))}</option></select></label></div>
          <button class="bg-btn pri" data-bg="start" data-k="ai">▶ Chơi với máy</button></div>
        <div class="bg-card"><b>👥 2 người chung một máy</b>
          <label class="bg-chk"><input type="checkbox" id="dFlip" ${c.flipLocal ? 'checked' : ''}><span><b>Tự xoay bàn theo lượt</b><small>Bàn xoay về phía người sắp đi (hợp khi hai người ngồi đối diện quanh điện thoại).</small></span></label>
          <button class="bg-btn pri" data-bg="start" data-k="local">▶ Chơi 2 người</button></div>
        <div class="bg-card"><b>🏠 Phòng online</b><p class="bg-m">Tạo phòng hoặc vào bằng mã 4 ký tự để chơi với đồng nghiệp ở máy khác (cần đăng nhập).</p><button class="bg-btn lime" data-bg="start" data-k="room">🏠 Mở sảnh phòng</button></div>
        <div class="bg-card"><b>⚙ Hiển thị</b>
          <label class="bg-chk"><input type="checkbox" id="dDots" ${c.dots ? 'checked' : ''}><span><b>Chấm các ô đi được</b><small>Chạm một quân thì hiện chấm ở những ô nó đi được. Tắt đi để chơi "khó" hơn.</small></span></label>
          ${def.skin ? `<label class="bg-chk"><input type="checkbox" id="dSkin" ${c.skin !== false ? 'checked' : ''}><span><b>Bàn và quân vẽ hình</b><small>Dùng ảnh bàn cờ và quân cờ vẽ sẵn. Bỏ chọn để dùng kiểu đơn giản (vẽ bằng mã, nhẹ hơn).</small></span></label>` : ''}
          ${def.options ? def.options(c) : ''}</div></div>`;
    }
    function readMenu() { const c = S.cfg, g = id => document.getElementById(id);
      if (g('dAI')) c.ai = +g('dAI').value; if (g('dSide')) c.side = g('dSide').value; if (g('dFlip')) c.flipLocal = g('dFlip').checked; if (g('dDots')) c.dots = g('dDots').checked; if (g('dSkin')) c.skin = g('dSkin').checked;
      if (def.readOptions) def.readOptions(c, g); BG.setPref(def.id, c); return c; }

    // ---------- ván chơi ----------
    const stopAll = () => { if (!S) return; if (S.sess) { S.sess.stop(); S.sess = null; } if (S.lobby) { S.lobby.stop(); S.lobby = null; } if (S.aiT) { clearTimeout(S.aiT); S.aiT = 0; } };
    function begin(o) {
      stopAll(); const pos = def.start();
      S.G = Object.assign({ pos, snaps: [], hist: [], sel: -1, tg: [], last: null, hint: null, over: false, st: null, res: null, msg: '', recorded: false, promo: null, flip: false, legal: null, think: false }, o);
      if (S.ctx && S.ctx.played) S.ctx.played();
      draw(); maybeAi();
    }
    const legal = () => { const G = S.G; if (!G.legal) G.legal = E.legalMoves(G.pos); return G.legal; };
    const mySide = () => { const G = S.G; return G.mode === 'ai' ? G.hum : G.mode === 'room' ? G.mySide : null; };
    function canHuman() { const G = S.G; if (!G || G.over || G.promo === 'busy' || G.stuck || G.think) return false;
      if (G.mode === 'ai') return G.pos.turn === G.hum; if (G.mode === 'room') return G.view.status === 'play' && !G.pending && G.pos.turn === G.mySide; return true; }
    function overHtml() { const G = S.G; if (!G.over) return ''; const r = G.result;                                    // r = { w: 'w'|'b'|null(hòa), why }
      const why = esc(def.reasons[r.why] || r.why || ''), win = r.w && (G.mode === 'local' || r.w === mySide());
      const txt = !r.w ? `🤝 Hòa – ${why}` : `${win ? '🏆' : '😮'} ${esc(G.names[r.w])} (${esc(sideName(r.w))}) thắng – ${why}`;
      return `<div class="bg-over ${!r.w ? 'draw' : win ? '' : 'lose'}">${txt}</div>`; }
    function playerBox(s) { const G = S.G, on = !G.over && G.pos.turn === s;
      const chip = skinOn(def) ? `<img class="bg-chipi" src="${imgUrl(def.skin.chip(s))}" alt="" height="${def.skin.chipH}" style="height:${def.skin.chipH}px" draggable="false">` : def.chip(s);
      return `<div class="bg-pl${on ? ' on' : ''}">${chip}<span>${esc(G.names[s])}<small>${esc(sideName(s))}${on ? (G.think ? ' · đang nghĩ…' : ' · đang đi') : ''}</small></span></div>`; }
    function histHtml() { const G = S.G, h = G.hist; if (!h.length) return '<span class="bg-m">Chưa có nước đi nào.</span>'; const out = [];
      for (let i = 0; i < h.length; i += 2) out.push(`<b>${(i >> 1) + 1}.</b> ${esc(h[i].lab)}${h[i + 1] ? ' &nbsp;' + esc(h[i + 1].lab) : ''}`); return out.join(' &nbsp; '); }
    function controls() {
      const G = S.G, room = G.mode === 'room', over = G.over, undo = !room && !over && G.hist.length && (G.mode === 'local' || !G.think);
      return `<div class="bg-row">${!over && G.mode !== 'room' ? '<button class="bg-btn sm" data-bg="hint">💡 Gợi ý</button>' : ''}${undo ? '<button class="bg-btn sm" data-bg="undo">↶ Đi lại</button>' : ''}<button class="bg-btn sm" data-bg="flip">🔄 Xoay bàn</button>
        ${!over ? '<button class="bg-btn sm" data-bg="resign">🏳 Đầu hàng</button>' : ''}${over && !room ? '<button class="bg-btn pri sm" data-bg="again">↻ Ván mới</button>' : ''}${over && room ? `<button class="bg-btn pri sm" data-bg="ragain">↻ Ván nữa${G.view.again && G.view.again[G.me] ? ' (đang chờ đối thủ)' : ''}</button>` : ''}
        <button class="bg-btn sm" data-bg="menuback">${room ? '🚪 Rời phòng' : '← Menu'}</button></div>`; }
    function draw() {
      const G = S.G, pos = G.pos, w = el().clientWidth, z = G.z || (G.z = fitAll(def, w));
      const top = G.flip ? 'w' : 'b', bot = G.flip ? 'b' : 'w';
      const room = G.mode === 'room', v = G.view;
      const roomInfo = room ? `<div class="bg-note">Phòng <b>${esc(v.code)}</b> · ván ${v.g + 1} · tỉ số ${v.score[0]} – ${v.score[1]} (hòa ${v.score[2]}) ${v.status === 'wait' ? '· <b>Đang chờ người vào…</b> gửi mã cho đồng nghiệp' : ''}${v.players[1 - G.me] && v.players[1 - G.me].left ? ' · <b>đối thủ đã rời phòng</b>' : ''}</div>` : '';
      const turnMe = room && v.status === 'play' && !G.over ? (pos.turn === G.mySide ? '<p class="bg-m">👉 Tới lượt bạn.</p>' : '<p class="bg-m">⏳ Chờ đối thủ đi…</p>') : '';
      const check = G.st && G.st.check && !G.over ? `<p class="bg-note warn">⚠ ${esc(def.checkText)}</p>` : '';
      const promo = G.promo && G.promo !== 'busy' ? `<div class="bg-note"><b>Phong cấp lên:</b><div class="bg-row">${def.promo.map(([k, n]) => `<button class="bg-btn" data-bg="promo" data-k="${k}">${(skinOn(def) ? `<img class="bg-pk" src="${imgUrl(def.skin.piece(pos.turn === 'w' ? k.toUpperCase() : k))}" alt="" height="34" style="height:34px" draggable="false">` : def.piece(pos.turn === 'w' ? k.toUpperCase() : k, 28))} ${esc(n)}</button>`).join('')}</div></div>` : '';
      el().innerHTML = `<div class="bg-duel">${roomInfo}<div class="bg-status">${playerBox(top)}<span class="bg-m">${esc(def.label)}</span>${playerBox(bot)}</div>${G.msg ? `<p class="bg-note warn">${esc(G.msg)}</p>` : ''}${check}${turnMe}${promo}
        <div class="bg-boardwrap2" id="bgBdBox">${renderBoard(def, { pos, flip: G.flip, cs: z.cs, bw: z.bw, sel: G.sel, tg: G.tg, last: G.last, hint: G.hint, check: G.st && G.st.check, dots: S.cfg.dots })}</div>${overHtml()}${controls()}
        <div class="bg-hist" id="bgHist">${histHtml()}</div><div class="bg-m">Chạm quân của bạn rồi chạm ô muốn đến. Nút 📖 ở menu có hướng dẫn luật chơi.</div></div>`;
      const h = document.getElementById('bgHist'); if (h) h.scrollTop = h.scrollHeight;
    }

    // ---------- đi quân ----------
    function onSq(sq) {
      const G = S.G; if (!canHuman()) return; const pos = G.pos, p = pos.b[sq]; G.msg = '';
      if (G.promo) { G.promo = null; G.sel = -1; G.tg = []; return draw(); }
      if (G.sel >= 0) { const ms = G.tg.filter(m => m.t === sq);
        if (ms.length) { if (ms.length > 1 && def.promo) { G.promo = { ms }; return draw(); } return humanMove(ms[0]); } }
      if (p && E.colorOf(p) === pos.turn) { G.sel = sq; G.tg = legal().filter(m => m.f === sq); G.hint = null; } else { G.sel = -1; G.tg = []; }
      draw();
    }
    function humanMove(m) { const G = S.G; if (G.mode === 'room') return roomMove(m); apply(m); afterMove(); }
    function apply(m) {
      const G = S.G, pos = G.pos; const lab = def.label2(pos, m, legal()); G.snaps.push(E.clone(pos)); const side = pos.turn; E.play(pos, m);
      G.hist.push({ lab, side, str: def.moveStr(m) }); G.last = [m.f, m.t]; G.sel = -1; G.tg = []; G.hint = null; G.promo = null; G.legal = null; G.st = E.status(pos);
      if (G.mode === 'local' && S.cfg.flipLocal) G.flip = pos.turn === 'b';
      if (G.st.over) { G.over = true; G.result = resultOf(G.st); }
      return G.st;
    }
    function resultOf(st) { return { w: st.result === '1-0' ? 'w' : st.result === '0-1' ? 'b' : null, why: st.reason }; }
    function afterMove() { const G = S.G; draw(); if (G.over) return finish(); maybeAi(); }
    function maybeAi() {
      const G = S.G; if (!G || G.mode !== 'ai' || G.over || G.pos.turn === G.hum) return; clearTimeout(S.aiT); G.think = true; draw();
      S.aiT = setTimeout(() => { S.aiT = 0; if (S.G !== G || G.over) return; const lv = def.levels[G.ai];
        const r = E.search(E.clone(G.pos), { depth: lv.depth, ms: lv.ms, noise: lv.noise }); G.think = false; if (!r || !r.move) { G.over = true; return draw(); }
        apply(r.move); afterMove(); }, 380);
    }
    function finish() { const G = S.G; if (G.recorded) return; G.recorded = true; const r = G.result, rec = S.ctx && S.ctx.rec;
      if (rec && G.mode === 'ai') rec(!r.w ? 'd' : r.w === G.hum ? 'w' : 'l'); if (rec && G.mode === 'room') rec(!r.w ? 'd' : r.w === G.mySide ? 'w' : 'l'); }

    function startLocal(kind) {
      const c = readMenu(), me = meName();
      if (kind === 'ai') { const hum = c.side === 'rnd' ? (Math.random() < .5 ? 'w' : 'b') : c.side; S.last = { kind, ai: c.ai, side: c.side, hum };
        return begin({ mode: 'ai', ai: c.ai, hum, flip: hum === 'b', names: hum === 'w' ? { w: me, b: `Máy (${LV[c.ai].toLowerCase()})` } : { b: me, w: `Máy (${LV[c.ai].toLowerCase()})` } }); }
      S.last = { kind }; begin({ mode: 'local', hum: null, names: { w: 'Người chơi 1', b: 'Người chơi 2' } });
    }
    function again() { const L = S.last; if (!L) return menu();
      if (L.kind === 'ai') { const hum = L.side === 'rnd' ? (L.hum === 'w' ? 'b' : 'w') : L.side; L.hum = hum; const me = meName();
        return begin({ mode: 'ai', ai: L.ai, hum, flip: hum === 'b', names: hum === 'w' ? { w: me, b: `Máy (${LV[L.ai].toLowerCase()})` } : { b: me, w: `Máy (${LV[L.ai].toLowerCase()})` } }); }
      begin({ mode: 'local', hum: null, names: { w: 'Người chơi 1', b: 'Người chơi 2' } }); }
    function undo() { const G = S.G; if (!G || G.over || !G.snaps.length || G.mode === 'room') return; clearTimeout(S.aiT); G.think = false;
      let n = 0; do { G.pos = G.snaps.pop(); G.hist.pop(); n++; } while (G.snaps.length && n < 2 && G.mode === 'ai' && G.pos.turn !== G.hum);
      G.last = null; G.sel = -1; G.tg = []; G.hint = null; G.promo = null; G.legal = null; G.st = E.status(G.pos); G.msg = ''; if (G.mode === 'local' && S.cfg.flipLocal) G.flip = G.pos.turn === 'b'; draw(); maybeAi(); }
    function hint() { const G = S.G; if (!G || G.over || G.think) return; G.think = true; draw();
      setTimeout(() => { if (S.G !== G) return; const r = E.search(E.clone(G.pos), { depth: 2, ms: 700 }); G.think = false; G.hint = r && r.move ? [r.move.f, r.move.t] : null; G.sel = -1; G.tg = []; draw(); }, 30); }
    function resign() { const G = S.G; if (!G || G.over) return; if (!confirm('Đầu hàng ván này?')) return;
      if (G.mode === 'room') return roomAction('resign');
      clearTimeout(S.aiT); G.think = false; const loser = G.mode === 'ai' ? G.hum : G.pos.turn; G.over = true; G.result = { w: loser === 'w' ? 'b' : 'w', why: 'resign' }; draw(); finish(); }

    // ---------- phòng online ----------
    function startRoom() { readMenu(); S.lobby = BG.lobby(el(), { game: def.id, label: def.label, summary: () => `${def.label} · không giới hạn thời gian`, getCfg: () => ({}), onBack: () => menu(), onEnter: (sess, view) => enterRoom(sess, view) }); }
    function enterRoom(sess, view) {
      sess.stop(); S.lobby = null; S.G = null;
      const ns = BG.session(view.code, { onView: v => roomView(v), onError: r => { if (S.G && S.G.mode === 'room') { S.G.msg = r.error || 'Mất kết nối với phòng'; draw(); } } });
      S.sess = ns; ns.view = view; ns.rev = view.rev; roomView(view); ns.start();
    }
    function replay(moves) { const pos = def.start(), hist = []; let bad = false;
      for (let i = 0; i < moves.length; i++) { const m = def.strMove(pos, moves[i]); if (!m) { bad = true; break; } const lab = def.label2(pos, m), side = pos.turn; E.play(pos, m); hist.push({ lab, side, str: moves[i], m }); }
      return { pos, hist, bad }; }
    function roomView(v) {
      const me = v.you, mySide = v.first === me ? 'w' : 'b', names = { w: (v.players[v.first] || { name: 'Đang chờ…' }).name, b: (v.players[1 - v.first] || { name: 'Đang chờ…' }).name };
      names[mySide] += ' (bạn)';
      const fresh = !S.G || S.G.mode !== 'room' || S.G.view.g !== v.g || S.G.view.code !== v.code;
      const rp = replay(v.moves), pos = rp.pos, st = E.status(pos), last = rp.hist.length ? [rp.hist[rp.hist.length - 1].m.f, rp.hist[rp.hist.length - 1].m.t] : null;
      const G = fresh ? (S.G = { mode: 'room', pos, snaps: [], hist: [], sel: -1, tg: [], last, hint: null, over: false, st, res: null, msg: '', recorded: false, promo: null, flip: mySide === 'b', legal: null, think: false, z: S.G && S.G.z, hum: null }) : S.G;
      if (!fresh && (v.moves.length !== G.hist.length || v.moves.some((s, i) => !G.hist[i] || G.hist[i].str !== s))) { G.sel = -1; G.tg = []; G.hint = null; G.promo = null; }
      Object.assign(G, { view: v, me, mySide, names, pos, hist: rp.hist, st, last, legal: null, pending: false, stuck: false });
      if (rp.bad) { G.stuck = true; G.msg = 'Đối thủ gửi một nước đi không hợp lệ – ván bị dừng. Bạn có thể rời phòng.'; }
      if (v.res) { G.over = true; G.result = { w: v.res.w === 2 ? null : (v.res.w === v.first ? 'w' : 'b'), why: v.res.why === 'resign' || v.res.why === 'leave' ? v.res.why : st.over ? st.reason : v.res.why }; }
      else if (st.over) { G.over = true; G.result = resultOf(st);                                   // ván đã kết thúc bằng nước cuối nhưng chưa có kết quả trên máy chủ: bên KHÔNG vừa đi báo lại
        if (pos.turn === mySide && !G.reported) { G.reported = true; const w = G.result.w; S.sess.end(v.g, st.reason, w ? (w === 'w' ? v.first : 1 - v.first) : 2); } }
      else G.over = false;
      draw(); if (G.over) finish();
    }
    async function roomMove(m) {
      const G = S.G, v = G.view, seq = G.hist.length, g0 = v.g; const lab = def.label2(G.pos, m, legal()); const was = E.clone(G.pos); const side = G.pos.turn; E.play(G.pos, m);
      const st = E.status(G.pos); G.pending = true; G.sel = -1; G.tg = []; G.promo = null; G.legal = null; G.last = [m.f, m.t]; G.hist.push({ lab, side, str: def.moveStr(m), m }); G.st = st; draw();
      let res; if (st.over) { const r = resultOf(st); res = { w: r.w ? (r.w === 'w' ? v.first : 1 - v.first) : 2, why: st.reason }; }
      const r = await S.sess.move(g0, seq, def.moveStr(m), res);
      if (S.G !== G) return;
      if (!r.ok) { G.pos = was; G.hist.pop(); G.pending = false; G.legal = null; G.st = E.status(was); G.last = null; G.msg = r.stale ? '' : (r.error || 'Không gửi được nước đi'); draw(); S.sess.refresh(); }
    }
    async function roomAction(a) {
      const G = S.G, v = G.view;
      if (a === 'resign') { const r = await S.sess.end(v.g, 'resign'); if (!r.ok) { G.msg = r.error; draw(); } else S.sess.refresh(); }
      else if (a === 'ragain') { const r = await S.sess.again(v.g); if (!r.ok) { G.msg = r.error; draw(); } else { G.view = r; draw(); } }
      else if (a === 'leave') { if (S.sess) await S.sess.leave().catch(() => {}); S.sess = null; menu(); }
    }

    // ---------- sự kiện ----------
    function onClick(e) {
      const sq = e.target.closest('.bg-sq'); if (sq && S.G && el().contains(sq)) return onSq(+sq.dataset.s);
      const b = e.target.closest('[data-bg]'); if (!b || !el().contains(b)) return; const a = b.dataset.bg, G = S.G;
      if (a === 'help') return help();
      if (a === 'start') { const k = b.dataset.k; return k === 'room' ? startRoom() : startLocal(k); }
      if (!G) return;
      if (a === 'promo') { const ms = G.promo.ms, m = ms.find(x => x.p && x.p.toLowerCase() === b.dataset.k) || ms[0]; G.promo = null; return humanMove(m); }
      if (a === 'hint') return hint(); if (a === 'undo') return undo(); if (a === 'resign') return resign();
      if (a === 'flip') { G.flip = !G.flip; return draw(); }
      if (a === 'again') return again();
      if (a === 'ragain') return roomAction('ragain');
      if (a === 'menuback') { if (G.mode === 'room') { if (!G.over && !confirm('Rời phòng? Ván đang chơi sẽ tính là bạn bỏ cuộc.')) return; return roomAction('leave'); } return menu(); }
    }
    function help() { stopAll(); BG.tutorial(el(), def.tutorial(), { onClose: () => menu() }); }

    BG.games[def.id] = {
      mount(host, ctx) { stopAll(); S = { ctx, cfg: prefOf(def.id) }; const mine = S; preload(def).then(() => { if (S === mine && S.G && el() && skinOn(def)) { S.G.z = null; draw(); } }); host.innerHTML = `<div id="${def.mount}" class="bg"></div>`; const e = host.querySelector('#' + def.mount); e.addEventListener('click', onClick); menu(); },
      stop() { stopAll(); },
    };
  };

  // ---------- giao diện bàn cờ dùng chung ----------
  const CSS = `
.bg-boardwrap2{max-width:100%;overflow:auto;margin:8px 0;display:flex;justify-content:center}
.bg-edge{position:relative;flex:none;padding-top:3px} .bg-edgeR{position:absolute;left:0;top:6px;display:flex;flex-direction:column} .bg-edgeF{position:absolute;bottom:0;display:flex} .bg-edgeR span,.bg-edgeF span{display:flex;align-items:center;justify-content:center;font:700 10px/1 system-ui,sans-serif;color:#8a6a3a}
.bg-bd{position:relative;flex:none;user-select:none;-webkit-user-select:none} .bg-bdg{display:grid;position:absolute;inset:0}
.bg-sq{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
.bg-sq.tg::after{content:"";position:absolute;width:30%;height:30%;border-radius:50%;background:rgba(40,120,70,.55);pointer-events:none}
.bg-sq.tg.cap::after{width:92%;height:92%;background:none;border:3px solid rgba(200,60,40,.7)}
.bg-sq.sel{box-shadow:inset 0 0 0 3px #3d7cf0} .bg-sq.hint{box-shadow:inset 0 0 0 3px #e0a800} .bg-sq.chk{box-shadow:inset 0 0 0 3px #d33,inset 0 0 14px 4px rgba(220,50,50,.6)}
.bg-duel .bg-demobox{display:flex;flex-direction:column;align-items:center;gap:6px}
.bg-skin .bg-bimg{position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none;user-select:none;-webkit-user-drag:none}
.bg-skin .bg-bdg{inset:auto} .bg-skin .bg-sq{overflow:visible}
.bg-edgeS span{position:absolute;display:flex;align-items:center;justify-content:center;font:700 10px/1 system-ui,sans-serif;color:#8a6a3a;pointer-events:none}
.bg-pi{position:absolute;left:50%;bottom:3%;height:142%;width:auto;transform:translateX(-50%);pointer-events:none;filter:drop-shadow(0 2px 1px rgba(0,0,0,.3))}
.bg-pd{position:relative;height:92%;width:auto;aspect-ratio:1;pointer-events:none;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))}
.bg-pi.pb{filter:drop-shadow(0 0 1.3px rgba(255,255,255,.9)) drop-shadow(0 2px 1px rgba(0,0,0,.3))}
.bg-skin .bg-sq.sel .bg-pi{transform:translateX(-50%) translateY(-6%);filter:drop-shadow(0 0 5px #3d7cf0)}
.bg-skin .bg-sq.sel .bg-pd{filter:drop-shadow(0 0 5px #3d7cf0) drop-shadow(0 0 2px #3d7cf0)}
.bg-chipi{width:auto;flex:none;display:block} .bg-pk{width:auto;display:inline-block;vertical-align:middle;pointer-events:none}
`;
  (function () { if (document.getElementById('bg-duel-css')) return; const st = document.createElement('style'); st.id = 'bg-duel-css'; st.textContent = CSS + `
.bg-duel .bg-chk{display:flex;gap:10px;align-items:flex-start;padding:8px 0;min-height:44px} .bg-duel .bg-chk input{width:22px;height:22px;margin-top:2px;flex:none} .bg-duel .bg-chk b{display:block} .bg-duel .bg-chk small{display:block;color:#667391;font-size:12px;line-height:1.4;font-weight:400}`; document.head.appendChild(st); })();
})();
