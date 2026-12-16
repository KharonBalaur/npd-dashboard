/* Caro Ryobi – giao diện (engine: caro-engine.js, biểu tượng: caro-tools.js, dùng chung: core.js).
 * Chế độ: với máy (3 mức) · 2 người chung máy · phòng online (Code.gs room_*) · đấu bảng (vòng tròn theo bảng + loại trực tiếp, lưu trên máy).
 * Quân cờ là 2 công cụ cầm tay KHÁC NHAU rút ngẫu nhiên (hoặc tự chọn). Bàn W×H, số quân thắng K và luật do người chơi chọn.
 */
(function () {
  'use strict';
  const BG = window.BG, C = window.BGCaro, T = window.BGCaroTools, esc = BG.esc;
  const PRESETS = [
    ['3×3 · 3 liền', { w: 3, h: 3, k: 3, rules: {} }], ['9×9 · 4 liền', { w: 9, h: 9, k: 4, rules: {} }], ['15×15 · 5 liền', { w: 15, h: 15, k: 5, rules: {} }],
    ['15×15 · luật VN (chặn 2 đầu)', { w: 15, h: 15, k: 5, rules: { blockEnds: true } }], ['19×19 · 6 liền · 2 nước/lượt', { w: 19, h: 19, k: 6, rules: { mpt: 2 } }],
  ];
  const RULES = [
    ['exact', 'Đúng K quân', 'Chỉ chuỗi ĐÚNG K quân mới thắng; 6, 7… quân liền (khi K = 5) không tính.'],
    ['blockEnds', 'Chặn 2 đầu không thắng', 'Chuỗi K quân bị quân đối thủ chặn cả hai đầu thì không thắng (luật caro Việt Nam). Mép bàn không tính là chặn.'],
    ['centerFirst', 'Nước đầu ở giữa', 'Nước đi đầu tiên của ván bắt buộc đặt ở giữa bàn.'],
    ['misere', 'Chơi ngược (misère)', 'Ai tạo được chuỗi K quân thì THUA.'],
    ['wrap', 'Bàn cuộn tròn', 'Chuỗi nối qua mép bàn: ra mép trái thì vào lại mép phải, mép trên nối mép dưới.'],
  ];
  const AI_NAMES = ['', 'Máy (dễ)', 'Máy (vừa)', 'Máy (khó)'];
  const defCfg = () => ({ w: 15, h: 15, k: 5, rules: { exact: false, blockEnds: false, centerFirst: false, misere: false, mpt: 1, wrap: false }, toolMode: 'random', tools: [], ai: 2, first: 'rnd' });
  const loadCfg = () => { const d = defCfg(), s = BG.pref('caro', null); if (!s || typeof s !== 'object') return d; return Object.assign(d, s, { rules: Object.assign(d.rules, s.rules || {}) }); };
  let S = null;            // trạng thái giao diện
  const el = () => document.getElementById('bgCaro');

  // ---------- mô tả ----------
  const ruleTxt = c => { const r = c.rules, a = []; if (r.exact) a.push('đúng K'); if (r.blockEnds) a.push('chặn 2 đầu'); if (r.centerFirst) a.push('nước đầu giữa'); if (r.misere) a.push('chơi ngược'); if (r.mpt === 2) a.push('2 nước/lượt'); if (r.wrap) a.push('cuộn tròn'); return a.join(' · ') || 'luật thường'; };
  const summary = c => { c = C.normCfg(c); return `${c.w}×${c.h} · ${c.k} liền · ${ruleTxt(c)}`; };
  const toolOpts = sel => C.TOOLS.map(([id, n]) => `<option value="${id}"${id === sel ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const toolIc = (id, pl, size) => T.icon(id, 'pl' + pl, size);

  // ---------- menu ----------
  function menu() {
    stopAll(); const c = S.cfg = loadCfg(); if (!c.tools || c.tools.length !== 2 || c.tools[0] === c.tools[1]) c.tools = C.pickTools();
    S.view = 'menu'; const n = C.normCfg(c);
    el().innerHTML = `<div class="bg-caro">
      <div class="bg-row"><button class="bg-btn" data-bg="help">📖 Luật &amp; cách chơi</button><button class="bg-btn" data-bg="tour">🏆 Đấu bảng</button></div>
      <div class="bg-card"><b>🎛 Bàn cờ &amp; luật</b>
        <div class="bg-row">${PRESETS.map(([t], i) => `<button class="bg-btn sm" data-bg="preset" data-k="${i}">${esc(t)}</button>`).join('')}</div>
        <div class="bg-row"><label class="bg-sel">Số cột<input type="number" id="cW" min="3" max="30" value="${n.w}"></label><label class="bg-sel">Số hàng<input type="number" id="cH" min="3" max="30" value="${n.h}"></label>
          <label class="bg-sel">Số quân thắng (K)<input type="number" id="cK" min="3" max="10" value="${n.k}"></label></div>
        <div class="bg-rules">${RULES.map(([k, t, d]) => `<label class="bg-chk"><input type="checkbox" data-bg="rule" data-k="${k}" ${c.rules[k] ? 'checked' : ''}><span><b>${esc(t)}</b><small>${esc(d)}</small></span></label>`).join('')}
          <label class="bg-chk"><input type="checkbox" data-bg="rule" data-k="mpt" ${c.rules.mpt === 2 ? 'checked' : ''}><span><b>2 nước mỗi lượt (kiểu Connect6)</b><small>Người đi trước đặt 1 quân, sau đó mỗi lượt đặt 2 quân. Nên dùng với K = 6.</small></span></label></div>
      </div>
      <div class="bg-card"><b>🛠 Hai công cụ làm quân cờ</b>
        <div class="bg-tools"><span class="bg-tl">${toolIc(c.tools[0], 0, 44)}<small>${esc(C.toolName(c.tools[0]))}</small></span><span class="bg-vs">VS</span><span class="bg-tl">${toolIc(c.tools[1], 1, 44)}<small>${esc(C.toolName(c.tools[1]))}</small></span></div>
        <div class="bg-row"><button class="bg-btn" data-bg="roll">🎲 Rút lại 2 tool ngẫu nhiên</button>
          <label class="bg-sel">Tool 1<select id="cT0" data-bg="pick">${toolOpts(c.tools[0])}</select></label><label class="bg-sel">Tool 2<select id="cT1" data-bg="pick">${toolOpts(c.tools[1])}</select></label></div>
        <p class="bg-m">Cặp tool hiện ở trên là cặp sẽ chơi ván này. Ván kế tiếp tự rút lại 2 tool khác nhau, trừ khi bạn bật “Giữ cặp tool này”.</p>
        <label class="bg-chk"><input type="checkbox" data-bg="lockTools" ${c.toolMode === 'pick' ? 'checked' : ''}><span><b>Giữ cặp tool này cho mọi ván</b><small>Bỏ chọn: mỗi ván mới tự rút ngẫu nhiên 2 tool khác nhau.</small></span></label></div>
      <div class="bg-card"><b>Chọn cách chơi</b>
        <div class="bg-row"><label class="bg-sel">Mức của máy<select id="cAI"><option value="1"${c.ai === 1 ? ' selected' : ''}>Dễ</option><option value="2"${c.ai === 2 ? ' selected' : ''}>Vừa</option><option value="3"${c.ai === 3 ? ' selected' : ''}>Khó</option></select></label>
          <label class="bg-sel">Ai đi trước<select id="cFirst"><option value="rnd"${c.first === 'rnd' ? ' selected' : ''}>Ngẫu nhiên</option><option value="me"${c.first === 'me' ? ' selected' : ''}>Tôi</option><option value="ai"${c.first === 'ai' ? ' selected' : ''}>Máy / người kia</option></select></label></div>
        <div class="bg-row"><button class="bg-btn pri" data-bg="start" data-k="ai">🤖 Chơi với máy</button><button class="bg-btn pri" data-bg="start" data-k="local">👥 2 người chung máy</button><button class="bg-btn lime" data-bg="start" data-k="room">🌐 Phòng online</button></div></div></div>`;
  }
  function readMenu() {
    const c = S.cfg, num = (id, d) => { const e = document.getElementById(id); return e ? +e.value : d; };
    c.w = C.clampInt(num('cW', c.w), 3, 30, 15); c.h = C.clampInt(num('cH', c.h), 3, 30, c.w); c.k = C.clampInt(num('cK', c.k), 3, Math.min(10, Math.max(c.w, c.h)), 5);
    const g = id => (document.getElementById(id) || {}).value; if (g('cAI')) c.ai = +g('cAI'); if (g('cFirst')) c.first = g('cFirst');
    if (g('cT0') && g('cT1')) c.tools = [g('cT0'), g('cT1')];
    return c;
  }
  const saveCfg = () => BG.setPref('caro', { w: S.cfg.w, h: S.cfg.h, k: S.cfg.k, rules: S.cfg.rules, toolMode: S.cfg.toolMode, tools: S.cfg.tools, ai: S.cfg.ai, first: S.cfg.first });
  const gameCfg = () => { const c = readMenu(); return C.normCfg({ w: c.w, h: c.h, k: c.k, rules: c.rules }); };

  // ---------- ván chơi ----------
  const stopAll = () => { if (S && S.sess) { S.sess.stop(); S.sess = null; } if (S && S.lobby) { S.lobby.stop(); S.lobby = null; } if (S && S.aiT) { clearTimeout(S.aiT); S.aiT = 0; } };
  function pickToolsFor(cfg, fixed) { if (fixed && fixed.length === 2 && fixed[0] !== fixed[1]) return fixed.slice(); return C.pickTools(); }
  // mở một ván. o: { mode, cfg (đã chuẩn hóa), names[2], pi[side] = chỉ số người chơi (0/1) của phe 1 / phe 2, tools[2], hum: phe người điều khiển (ai) / 0 (cả hai), ai: mức, onEnd }
  function begin(o) {
    stopAll(); S.view = 'game'; const g = C.newGame(o.cfg);
    S.G = Object.assign({ g, over: false, recorded: false, msg: '', cs: 0, hint: null }, o); S.G.pi = o.pi || [null, 0, 1];
    if (o.mode !== 'tour') BG.setPref('caroLast', o.cfg);
    if (S.ctx && S.ctx.played && o.mode !== 'tourauto') S.ctx.played();
    drawGame(true); maybeAi();
  }
  const pl = side => S.G.pi[side];                                            // chỉ số người chơi (0 / 1) của phe
  const toolOf = side => S.G.tools[pl(side)];
  function stoneHtml(side) { return toolIc(toolOf(side), pl(side)); }
  function fitSize() { const w = (el().clientWidth || 340) - 20, n = S.G.g.cfg.w; return Math.max(18, Math.min(64, Math.floor(w / n))); }
  function cellSize() { const G = S.G; if (!G.cs) { const f = fitSize(); G.cs = f >= 28 ? f : 30; } return G.cs; }   // vừa khung nếu ô ≥ 28px, không thì 30px và vuốt ngang
  function boardInner() {
    const G = S.G, g = G.g, { w, h } = g.cfg, last = g.moves.slice(-Math.max(1, g.cfg.rules.mpt === 2 ? 2 : 1)), win = new Set(g.line), mid = g.cfg.rules.centerFirst && !g.moves.length ? C.centerCells(g.cfg) : [];
    const out = []; for (let i = 0; i < g.cells.length; i++) { const v = g.cells[i], cls = 'bg-c' + (win.has(i) ? ' win' : last.includes(i) ? ' last' : '') + (mid.includes(i) ? ' mid' : '');
      out.push(`<div class="${cls}" data-i="${i}" role="button" aria-label="Ô ${i % w + 1}, ${((i / w) | 0) + 1}${v ? ', ' + C.toolName(toolOf(v)) : ''}">${v ? stoneHtml(v) : ''}</div>`); }
    return out.join('');
  }
  function boardHtml() { const G = S.G, { w, h } = G.g.cfg, cs = cellSize(); return `<div class="bg-boardwrap" id="bgWrap"><div class="bg-board${G.g.cfg.rules.wrap ? ' wrap' : ''}" id="bgBoard" style="--w:${w};--cs:${cs}px;grid-template-columns:repeat(${w},${cs}px)">${boardInner()}</div></div>`; }
  function playerBox(side) {
    const G = S.G, g = G.g, p = pl(side), on = !G.over && g.turn === side, left = g.cfg.rules.mpt === 2 && on ? ` · còn ${g.left} nước` : '';
    return `<div class="bg-pl${on ? ' on' : ''}">${toolIc(G.tools[p], p, 26)}<span>${esc(G.names[p])}<small>${esc(C.toolName(G.tools[p]))}${on ? ' · đang đi' + left : ''}</small></span></div>`;
  }
  function overHtml() {
    const G = S.G, g = G.g; if (!g.winner) return ''; const r = result();
    const why = { line: `tạo được ${g.cfg.k} quân liền`, misere: `đối thủ tạo chuỗi ${g.cfg.k} nên thua (chơi ngược)`, full: 'bàn đã đầy', resign: 'đối thủ đầu hàng', leave: 'đối thủ rời phòng' }[g.reason] || '';
    const msg = g.winner === 3 ? `🤝 Hòa – ${why}` : `${r.win ? '🏆' : '😮'} ${esc(G.names[pl(g.winner)])} thắng – ${why}`;
    return `<div class="bg-over ${r.win ? '' : r.draw ? 'draw' : 'lose'}">${msg}</div>`;
  }
  function result() { const G = S.G, w = G.g.winner; if (w === 3) return { draw: true, win: false };
    return { draw: false, win: G.mode === 'ai' ? w === G.hum : G.mode === 'room' ? pl(w) === G.me : true }; }
  function controls() {
    const G = S.G, g = G.g, over = !!g.winner, room = G.mode === 'room', tour = G.mode === 'tour';
    const undo = !room && !tour && g.moves.length && (G.mode === 'local' || G.hum);
    return `<div class="bg-row"><button class="bg-btn sm" data-bg="zoom" data-k="-1" aria-label="Thu nhỏ">🔍−</button><button class="bg-btn sm" data-bg="zoom" data-k="1" aria-label="Phóng to">🔍＋</button><button class="bg-btn sm" data-bg="fit">⤢ Vừa khung</button>
      ${undo ? '<button class="bg-btn sm" data-bg="undo">↶ Đi lại</button>' : ''}${!over && !tour ? '<button class="bg-btn sm" data-bg="resign">🏳 Đầu hàng</button>' : ''}
      ${over && !room && !tour ? '<button class="bg-btn pri sm" data-bg="again">↻ Ván mới</button>' : ''}${over && room ? `<button class="bg-btn pri sm" data-bg="ragain">↻ Ván nữa${G.view && G.view.again && G.view.again[G.me] ? ' (đang chờ đối thủ)' : ''}</button>` : ''}${over && tour ? '<button class="bg-btn pri sm" data-bg="tourback">← Về đấu bảng</button>' : ''}
      <button class="bg-btn sm" data-bg="menuback">${room ? '🚪 Rời phòng' : tour ? '← Đấu bảng' : '← Menu'}</button></div>`;
  }
  function drawGame(full) {
    const G = S.G, g = G.g; const wrap = document.getElementById('bgWrap'); const sx = wrap ? wrap.scrollLeft : 0, sy = wrap ? wrap.scrollTop : 0;
    const roomInfo = G.mode === 'room' ? `<div class="bg-note">Phòng <b>${esc(G.view.code)}</b> · ván ${G.view.g + 1} · tỉ số ${G.view.score[0]} – ${G.view.score[1]} (hòa ${G.view.score[2]}) ${G.view.status === 'wait' ? '· <b>Đang chờ người vào…</b> gửi mã cho đồng nghiệp' : ''}${G.view.players[1 - G.me] && G.view.players[1 - G.me].left ? ' · <b>đối thủ đã rời phòng</b>' : ''}</div>` : '';
    const turnMe = G.mode === 'room' ? (G.view.status === 'play' && pl(g.turn) === G.me) : null;
    el().innerHTML = `<div class="bg-caro">${roomInfo}<div class="bg-status">${playerBox(1)}<span class="bg-m">${g.cfg.w}×${g.cfg.h} · ${g.cfg.k} liền<br>${esc(ruleTxt(g.cfg))}</span>${playerBox(2)}</div>
      ${G.msg ? `<p class="bg-note warn">${esc(G.msg)}</p>` : ''}${turnMe === false && !g.winner && G.view.status === 'play' ? '<p class="bg-m">⏳ Chờ đối thủ đi…</p>' : ''}
      ${boardHtml()}${overHtml()}${controls()}<div class="bg-m">Chạm vào ô trống để đặt quân. ${g.cfg.rules.centerFirst ? 'Nước đầu phải đặt ở giữa (ô tô xanh). ' : ''}Bàn lớn hơn khung thì vuốt để di chuyển.</div></div>`;
    const nw = document.getElementById('bgWrap'); if (nw) { if (full) { const b = document.getElementById('bgBoard'); nw.scrollLeft = Math.max(0, (b.scrollWidth - nw.clientWidth) / 2); nw.scrollTop = 0; } else { nw.scrollLeft = sx; nw.scrollTop = sy; } }
  }
  function paintMove(i) {                                                     // cập nhật nhẹ một nước (không vẽ lại cả bàn)
    const b = document.getElementById('bgBoard'); if (!b) return drawGame(false); const G = S.G, g = G.g;
    b.querySelectorAll('.last').forEach(c => c.classList.remove('last')); b.querySelectorAll('.mid').forEach(c => c.classList.remove('mid'));
    const c = b.children[i]; if (c) { c.innerHTML = stoneHtml(g.cells[i]); c.classList.add('last'); c.setAttribute('aria-label', 'Ô ' + (i % g.cfg.w + 1) + ', ' + (((i / g.cfg.w) | 0) + 1) + ', ' + C.toolName(toolOf(g.cells[i]))); }
    g.line.forEach(j => b.children[j] && b.children[j].classList.add('win'));
  }

  // ---------- luật lượt đi ----------
  const canHuman = () => { const G = S.G, g = G.g; if (G.over || g.winner) return false; if (G.mode === 'ai') return g.turn === G.hum; if (G.mode === 'room') return G.view.status === 'play' && !G.pending && pl(g.turn) === G.me; if (G.mode === 'tourauto') return false; if (G.mode === 'tour' && G.aiSides && G.aiSides[g.turn]) return false; return true; };
  function onCell(i) {
    const G = S.G; if (!canHuman()) return; const g = G.g; if (!C.legal(g, i)) { if (g.cells[i] === 0 && g.cfg.rules.centerFirst && !g.moves.length) { G.msg = 'Nước đầu tiên phải đặt ở giữa bàn (ô tô xanh).'; drawGame(false); } return; }
    G.msg = ''; place(i);
  }
  function place(i) {
    const G = S.G, g = G.g, seq = g.moves.length, g0 = G.mode === 'room' ? G.view.g : 0; C.play(g, i); if (g.winner) G.over = true; paintMove(i); refreshStatus();
    if (G.mode === 'room') return sendMove(i, seq, g0);
    if (g.winner) return finish();
    maybeAi();
  }
  function refreshStatus() { const G = S.G, st = document.querySelector('.bg-caro .bg-status'); if (!st) return; const tmp = document.createElement('div'); tmp.innerHTML = `<div class="bg-status">${playerBox(1)}<span class="bg-m">${G.g.cfg.w}×${G.g.cfg.h} · ${G.g.cfg.k} liền<br>${esc(ruleTxt(G.g.cfg))}</span>${playerBox(2)}</div>`; st.replaceWith(tmp.firstChild);
    if (G.g.winner) { drawGame(false); } }
  function maybeAi() {
    const G = S.G; if (!G || (G.mode !== 'ai' && G.mode !== 'tourauto' && !(G.mode === 'tour' && G.aiSides))) return;
    clearTimeout(S.aiT); const g = G.g; if (g.winner) return;
    const aiTurn = G.mode === 'ai' ? g.turn !== G.hum : G.mode === 'tourauto' ? true : G.aiSides[g.turn];
    if (!aiTurn) return;
    S.aiT = setTimeout(() => { S.aiT = 0; if (!S.G || S.G !== G || G.g !== g || g.winner) return; const lvl = G.mode === 'ai' ? G.ai : (G.aiLv ? G.aiLv[g.turn] : 2); const m = C.aiMove(g, lvl); if (m < 0) return; place(m); }, G.mode === 'tourauto' ? 0 : 380);
  }
  function finish() {
    const G = S.G, g = G.g; G.over = true; if (G.recorded) return; G.recorded = true; drawGame(false);
    if (G.mode === 'ai' && S.ctx && S.ctx.rec) S.ctx.rec(g.winner === 3 ? 'd' : g.winner === G.hum ? 'w' : 'l');
    if (G.mode === 'room' && S.ctx && S.ctx.rec) S.ctx.rec(g.winner === 3 ? 'd' : pl(g.winner) === G.me ? 'w' : 'l');
    if (G.onEnd) G.onEnd(g.winner === 3 ? { d: true } : { side: g.winner, pi: pl(g.winner) });
  }

  // ---------- chế độ: máy / chung máy ----------
  function startLocal(kind) {
    const c = readMenu(); saveCfg(); const cfg = gameCfg(), tools = c.tools.slice();                // cặp tool đang hiện ở menu chính là cặp sẽ chơi
    const me = BG.user() ? BG.user().name : 'Bạn';
    if (kind === 'ai') {
      const humFirst = c.first === 'me' || (c.first === 'rnd' && Math.random() < .5), hum = humFirst ? 1 : 2;
      S.last = { kind, cfg, tools: c.toolMode === 'pick' ? tools : null, ai: c.ai, humFirst: humFirst };
      return begin({ mode: 'ai', cfg, hum, ai: c.ai, names: [me, AI_NAMES[c.ai]], tools, pi: hum === 1 ? [null, 0, 1] : [null, 1, 0] });
    }
    S.last = { kind, cfg, tools: c.toolMode === 'pick' ? tools : null };
    return begin({ mode: 'local', cfg, hum: 0, names: ['Người chơi 1', 'Người chơi 2'], tools, pi: [null, 0, 1] });
  }
  function again() {
    const L = S.last, c = S.cfg; if (!L) return menu(); const tools = L.tools || C.pickTools();
    if (L.kind === 'ai') { const humFirst = c.first === 'rnd' ? !L.humFirst : (c.first === 'me'); L.humFirst = humFirst; const hum = humFirst ? 1 : 2, me = BG.user() ? BG.user().name : 'Bạn';
      return begin({ mode: 'ai', cfg: L.cfg, hum, ai: L.ai, names: [me, AI_NAMES[L.ai]], tools, pi: hum === 1 ? [null, 0, 1] : [null, 1, 0] }); }
    const pi = S.G && S.G.pi ? [null, S.G.pi[2], S.G.pi[1]] : [null, 0, 1];
    return begin({ mode: 'local', cfg: L.cfg, hum: 0, names: ['Người chơi 1', 'Người chơi 2'], tools, pi });
  }

  // ---------- chế độ: phòng online ----------
  function startRoom() {
    const c = readMenu(); saveCfg(); S.view = 'lobby'; const cfg = gameCfg(), tools = c.tools.slice();
    S.lobby = BG.lobby(el(), { game: 'caro', label: 'Caro Ryobi', summary, getCfg: () => Object.assign({}, cfg, { tools, seed: BG.rnd(1, 2e9) }), onBack: () => menu(), onEnter: (sess, view) => enterRoom(sess, view) });
  }
  function enterRoom(sess, view) {
    sess.stop(); S.lobby = null; S.G = null;
    const ns = BG.session(view.code, { onView: v => roomView(v), onError: r => { if (S.G && S.G.mode === 'room') { S.G.msg = r.error || 'Mất kết nối với phòng'; drawGame(false); } } });
    S.sess = ns; ns.view = view; ns.rev = view.rev; roomView(view); ns.start();
  }
  function roomView(v) {
    const first = !S.G || S.G.mode !== 'room' || S.G.view.g !== v.g || S.G.view.code !== v.code;
    const cfg = C.normCfg(v.cfg), tools = (v.cfg.tools && v.cfg.tools.length === 2 && v.cfg.tools[0] !== v.cfg.tools[1]) ? v.cfg.tools : C.pickTools(C.seeded(v.cfg.seed || 1));
    const names = v.players.map((p, i) => (p ? p.name : 'Đang chờ…')); if (v.you >= 0) names[v.you] = names[v.you] + ' (bạn)';
    if (first) { S.view = 'game'; const g = C.replay(cfg, v.moves);
      S.G = { mode: 'room', cfg, g, over: !!g.winner || !!v.res, recorded: false, msg: '', cs: S.G ? S.G.cs : 0, names, tools, pi: [null, v.first, 1 - v.first], me: v.you, view: v, hum: 0 };
      if (v.res && !g.winner) forceResult(v); drawGame(true); if (S.G.over) finishQuiet(); return; }
    const G = S.G; G.view = v; G.names = names; G.pi = [null, v.first, 1 - v.first]; G.pending = false;
    if (v.moves.length !== G.g.moves.length || v.moves.some((m, i) => m !== G.g.moves[i])) { const g = C.replay(cfg, v.moves); G.g = g; G.over = !!g.winner; drawGame(false); } else { drawGame(false); }
    if (v.res && !G.g.winner) forceResult(v);
    if ((G.g.winner || v.res) && !G.recorded) finishQuiet();
  }
  function forceResult(v) { const G = S.G, g = G.g; if (v.res.w === 2) { g.winner = 3; g.reason = v.res.why === 'full' ? 'full' : 'draw'; } else { const side = pl2(v, v.res.w); g.winner = side; g.reason = v.res.why === 'resign' || v.res.why === 'leave' ? v.res.why : g.reason || 'line'; } G.over = true; }
  const pl2 = (v, idx) => (v.first === idx ? 1 : 2);
  function finishQuiet() { const G = S.G, g = G.g; G.over = true; if (G.recorded) return; G.recorded = true; if (S.ctx && S.ctx.rec) S.ctx.rec(g.winner === 3 ? 'd' : pl(g.winner) === G.me ? 'w' : 'l'); drawGame(false); }
  async function sendMove(i, seq, g0) {
    const G = S.G, g = G.g; G.pending = true; let res;
    if (g.winner) res = g.winner === 3 ? { w: 2, why: 'full' } : { w: pl(g.winner), why: g.reason === 'misere' ? 'misere' : 'line' };
    const r = await S.sess.move(g0, seq, i, res);
    if (!S.G || S.G !== G) return;
    if (!r.ok) { G.pending = false; G.msg = r.stale ? '' : (r.error || 'Không gửi được nước đi'); if (!r.stale) { const v = G.view; G.g = C.replay(G.g.cfg, v.moves); G.over = !!G.g.winner; } drawGame(false); S.sess.refresh(); }
  }
  async function roomAction(a) {
    const G = S.G, v = G.view;
    if (a === 'resign') { if (!confirm('Đầu hàng ván này?')) return; const r = await S.sess.end(v.g, 'resign'); if (!r.ok) { G.msg = r.error; drawGame(false); } else S.sess.refresh(); }
    else if (a === 'ragain') { const r = await S.sess.again(v.g); if (!r.ok) { G.msg = r.error; drawGame(false); } else { G.view = r; drawGame(false); } }
    else if (a === 'leave') { if (S.sess) await S.sess.leave().catch(() => {}); S.sess = null; menu(); }
  }

  // ---------- đấu bảng ----------
  const TK = 'npdBgTour';
  const tourLoad = () => { try { const v = typeof lsGet === 'function' ? lsGet(typeof uKey === 'function' ? uKey(TK) : TK, null) : JSON.parse(localStorage.getItem(TK)); return v && v.part ? v : null; } catch (e) { return null; } };
  const tourSave = t => { try { if (typeof lsSet === 'function') lsSet(typeof uKey === 'function' ? uKey(TK) : TK, t); else localStorage.setItem(TK, JSON.stringify(t)); } catch (e) { /* đầy bộ nhớ */ } };
  const tourClear = () => { try { if (typeof lsSet === 'function') lsSet(typeof uKey === 'function' ? uKey(TK) : TK, null); else localStorage.removeItem(TK); } catch (e) { /* bỏ qua */ } };
  const pName = (t, id) => (t.part.find(p => p.id === id) || { name: '?' }).name;
  function tourMenu() {
    stopAll(); S.view = 'tour'; const t = S.tour = S.tour || tourLoad(); if (!t || t.stage === 'setup') return tourSetup();
    const grp = t.groups.map((ids, gi) => ({ gi, ids, st: BG.tour.standings(ids, t.matches.filter(m => m.g === gi)) }));
    const done = t.matches.filter(m => m.done).length, tot = t.matches.length, tab = S.tourTab || (t.stage === 'ko' || t.stage === 'done' ? 'ko' : 'table');
    const matchRow = m => { const a = pName(t, m.a), b = pName(t, m.b), pa = t.part.find(p => p.id === m.a), pb = t.part.find(p => p.id === m.b), bothAi = pa.ai && pb.ai, i = t.matches.indexOf(m);
      const res = m.done ? (m.ra === m.rb ? '🤝 Hòa' : `🏆 ${esc(m.ra > m.rb ? a : b)} thắng`) : '';
      return `<div class="bg-room"><div><b>${esc(a)}</b> <span class="bg-m">đi trước</span> vs <b>${esc(b)}</b><small>${m.ko ? esc(m.round) : m.leg > 1 ? 'Lượt về' : 'Lượt đi'}${res ? ' · ' + res : ''}</small></div>
        ${m.done ? '' : `<button class="bg-btn sm pri" data-bg="tplay" data-k="${i}">${bothAi ? '⚡ Máy tự đấu' : '▶ Đấu'}</button>`}</div>`; };
    const groupHtml = g => `<div class="bg-card"><b>Bảng ${String.fromCharCode(65 + g.gi)}</b><div class="bg-wrap"><table class="bg-tbl"><tr><th>#</th><th>Đấu thủ</th><th>Trận</th><th>T</th><th>H</th><th>B</th><th>Điểm</th></tr>${g.st.map((r, i) => `<tr class="${i < t.adv ? 'q' : ''}"><td>${i + 1}</td><td>${esc(pName(t, r.id))}</td><td>${r.mp}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td><b>${r.p}</b></td></tr>`).join('')}</table></div></div>`;
    const sched = t.matches.filter(m => !m.ko).map(matchRow).join('');
    const ko = t.ko ? t.ko.map((rd, ri) => `<div class="bg-card"><b>${ri === t.ko.length - 1 ? '🏆 Chung kết' : ri === t.ko.length - 2 && t.ko.length > 1 ? 'Bán kết' : 'Vòng ' + (ri + 1)}</b>${rd.map(m => { if (m.a == null && m.b == null) return '<div class="bg-room"><span class="bg-m">Chờ kết quả vòng trước</span></div>'; if (m.a == null || m.b == null) return `<div class="bg-room"><div><b>${esc(pName(t, m.a || m.b))}</b><small>được đặc cách vào vòng sau</small></div></div>`; const mm = t.matches[m.idx]; return matchRow(mm); }).join('')}</div>`).join('') : '<p class="bg-m">Chưa có vòng loại trực tiếp (hoàn tất vòng bảng trước).</p>';
    el().innerHTML = `<div class="bg-caro"><div class="bg-row"><button class="bg-btn" data-bg="menuback">← Menu</button><b>🏆 Đấu bảng Caro · ${esc(summary(t.cfg))}</b></div>
      <div class="bg-note">Đã đấu ${done}/${tot} trận.${t.stage === 'done' ? ` <b>🥇 Vô địch: ${esc(pName(t, t.champion))}</b>` : t.stage === 'ko' ? ' Đang loại trực tiếp.' : ' Điểm: thắng 3, hòa 1, thua 0 · hai chữ số đầu bảng xếp theo điểm → hiệu số → số thắng.'}</div>
      <div class="bg-tabs"><button class="bg-btn${tab === 'table' ? ' on' : ''}" data-bg="ttab" data-k="table">📊 Bảng xếp hạng</button><button class="bg-btn${tab === 'sched' ? ' on' : ''}" data-bg="ttab" data-k="sched">📅 Lịch đấu</button>${t.ko ? `<button class="bg-btn${tab === 'ko' ? ' on' : ''}" data-bg="ttab" data-k="ko">🥊 Loại trực tiếp</button>` : ''}</div>
      ${tab === 'table' ? grp.map(groupHtml).join('') : tab === 'sched' ? `<div class="bg-card">${sched || '<p class="bg-m">Không có trận.</p>'}</div>` : ko}
      <div class="bg-row">${t.stage !== 'done' && t.matches.some(m => !m.done && t.part.find(p => p.id === m.a).ai && t.part.find(p => p.id === m.b).ai) ? '<button class="bg-btn" data-bg="tauto">⚡ Cho các trận máy – máy tự đấu hết</button>' : ''}<button class="bg-btn" data-bg="tnew">🗑 Làm giải mới</button></div></div>`;
  }
  function tourSetup(msg) {
    const base = loadCfg(), n = C.normCfg(base), ps = S.tourPart || [{ name: BG.user() ? BG.user().name : 'Bạn', ai: 0 }, { name: 'Máy (dễ)', ai: 1 }, { name: 'Máy (vừa)', ai: 2 }, { name: 'Máy (khó)', ai: 3 }];
    S.tourPart = ps; S.view = 'tour';
    el().innerHTML = `<div class="bg-caro"><div class="bg-row"><button class="bg-btn" data-bg="menuback">← Menu</button><b>🏆 Lập giải đấu bảng</b></div>
      ${msg ? `<p class="bg-note warn">${esc(msg)}</p>` : ''}<p class="bg-m">Dùng bàn &amp; luật đang chọn ở Menu: <b>${esc(summary(n))}</b>. Trận người đấu người chơi chung máy (lần lượt thay nhau); trận có máy thì máy đi tự động.</p>
      <div class="bg-card"><b>Đấu thủ (3–16)</b>${ps.map((p, i) => `<div class="bg-row"><input type="text" maxlength="20" data-bg="pname" data-k="${i}" value="${esc(p.name)}" aria-label="Tên đấu thủ ${i + 1}"><select data-bg="pai" data-k="${i}"><option value="0"${!p.ai ? ' selected' : ''}>Người</option><option value="1"${p.ai === 1 ? ' selected' : ''}>Máy dễ</option><option value="2"${p.ai === 2 ? ' selected' : ''}>Máy vừa</option><option value="3"${p.ai === 3 ? ' selected' : ''}>Máy khó</option></select><button class="bg-btn sm" data-bg="pdel" data-k="${i}" aria-label="Xóa">✕</button></div>`).join('')}
        <div class="bg-row"><button class="bg-btn" data-bg="padd" ${ps.length >= 16 ? 'disabled' : ''}>＋ Thêm đấu thủ</button><button class="bg-btn sm" data-bg="paddai" ${ps.length >= 16 ? 'disabled' : ''}>＋ Thêm máy</button></div></div>
      <div class="bg-card"><b>Thể thức</b><div class="bg-row"><label class="bg-sel">Số bảng<select id="tG">${[1, 2, 3, 4].map(g => `<option value="${g}"${(S.tourG || 1) === g ? ' selected' : ''}>${g} bảng</option>`).join('')}</select></label>
        <label class="bg-sel">Mỗi cặp đấu<select id="tL"><option value="1">1 ván</option><option value="2"${S.tourL === 2 ? ' selected' : ''}>2 ván (đổi người đi trước)</option></select></label>
        <label class="bg-sel">Vào loại trực tiếp<select id="tA"><option value="0">Không (chỉ vòng bảng)</option><option value="1"${S.tourA === 1 ? ' selected' : ''}>Nhất mỗi bảng</option><option value="2"${(S.tourA === undefined || S.tourA === 2) ? ' selected' : ''}>Nhất &amp; nhì mỗi bảng</option></select></label></div></div>
      <div class="bg-row"><button class="bg-btn pri" data-bg="tgo">▶ Bắt đầu giải</button></div></div>`;
  }
  function tourStart() {
    const ps = S.tourPart.filter(p => p.name.trim()); if (ps.length < 3) return tourSetup('Cần ít nhất 3 đấu thủ.'); if (new Set(ps.map(p => p.name.trim())).size !== ps.length) return tourSetup('Tên đấu thủ không được trùng nhau.');
    const G = +document.getElementById('tG').value, L = +document.getElementById('tL').value, A = +document.getElementById('tA').value; S.tourG = G; S.tourL = L; S.tourA = A;
    const cfg = gameCfg(), part = ps.map((p, i) => ({ id: 'p' + (i + 1), name: p.name.trim().slice(0, 20), ai: p.ai })), groups = BG.tour.makeGroups(part.map(p => p.id), G);
    const matches = []; groups.forEach((ids, gi) => { BG.tour.roundRobin(ids).forEach(rd => rd.forEach(([a, b]) => { for (let leg = 1; leg <= L; leg++) matches.push(leg % 2 ? { a, b, g: gi, leg, done: false, ra: 0, rb: 0 } : { a: b, b: a, g: gi, leg, done: false, ra: 0, rb: 0 }); })); });
    const lim = Math.floor(Math.min(...groups.map(g => g.length))); S.tour = { cfg, part, groups, matches, legs: L, adv: Math.min(A, lim), stage: 'group', ko: null, champion: null }; tourSave(S.tour); S.tourTab = 'sched'; tourMenu();
  }
  function tourPlay(i) {
    const t = S.tour, m = t.matches[i]; if (m.done) return; const pa = t.part.find(p => p.id === m.a), pb = t.part.find(p => p.id === m.b), cfg = C.normCfg(t.cfg), tools = C.pickTools();
    const onEnd = res => tourRecord(i, res);
    if (pa.ai && pb.ai) { const g = C.newGame(cfg); let n = 0; const lv = [0, pa.ai, pb.ai]; while (!g.winner && n++ < 4000) { const mv = C.aiMove(g, lv[g.turn]); if (mv < 0) break; C.play(g, mv); } return tourRecord(i, g.winner === 3 || !g.winner ? { d: true } : { side: g.winner, pi: g.winner === 1 ? 0 : 1 }); }
    begin({ mode: 'tour', cfg, hum: 0, names: [pa.name, pb.name], tools, pi: [null, 0, 1], aiSides: [false, !!pa.ai, !!pb.ai], aiLv: [0, pa.ai, pb.ai], onEnd, tourIdx: i });
  }
  function tourRecord(i, res) {
    const t = S.tour, m = t.matches[i]; m.done = true; m.d = !!res.d; m.ra = res.d ? 0 : res.pi === 0 ? 1 : 0; m.rb = res.d ? 0 : res.pi === 1 ? 1 : 0;
    if (m.ko && res.d) { m.done = false; m.tries = (m.tries || 0) + 1; if (m.tries >= 3) { const sa = t.part.findIndex(p => p.id === m.a), sb = t.part.findIndex(p => p.id === m.b); m.done = true; m.ra = sa <= sb ? 1 : 0; m.rb = 1 - m.ra; } else { const x = m.a; m.a = m.b; m.b = x; } }
    tourAdvance(); tourSave(t);
  }
  function tourAdvance() {
    const t = S.tour; if (t.stage === 'group' && t.matches.filter(m => !m.ko).every(m => m.done)) {
      if (!t.adv) { t.stage = 'done'; const st = BG.tour.standings(t.groups[0], t.matches.filter(m => m.g === 0)); t.champion = t.groups.length === 1 ? st[0].id : BG.tour.standings(t.part.map(p => p.id), t.matches).slice(0, 1)[0].id; return; }
      const q = []; t.groups.forEach((ids, gi) => BG.tour.standings(ids, t.matches.filter(m => m.g === gi)).slice(0, t.adv).forEach((r, k) => q.push({ id: r.id, k, gi })));
      q.sort((x, y) => x.k - y.k || x.gi - y.gi); const seeds = q.map(x => x.id); t.ko = BG.tour.bracket(seeds).map(rd => rd.map(m => ({ a: m.a, b: m.b, idx: -1 })));
      t.stage = 'ko'; koFill(); }
    if (t.stage === 'ko') koFill();
  }
  function koFill() {                                                         // đưa các cặp loại trực tiếp đủ người vào danh sách trận, đẩy người thắng lên vòng sau
    const t = S.tour; let changed = true; const names = ['Tứ kết', 'Bán kết', 'Chung kết'];
    while (changed) { changed = false;
      t.ko.forEach((rd, ri) => rd.forEach((km, mi) => {
        if (km.idx < 0 && km.a != null && km.b != null) { const rn = ri === t.ko.length - 1 ? 'Chung kết' : ri === t.ko.length - 2 ? 'Bán kết' : 'Vòng ' + (ri + 1); t.matches.push({ a: km.a, b: km.b, g: -1, ko: true, round: rn, leg: 1, done: false, ra: 0, rb: 0 }); km.idx = t.matches.length - 1; changed = true; }
        if (ri === 0 && km.idx < 0 && ((km.a != null) !== (km.b != null)) && !km.bye) { km.bye = true; km.w = km.a != null ? km.a : km.b; changed = true; }
        const win = km.bye ? km.w : km.idx >= 0 && t.matches[km.idx].done ? (t.matches[km.idx].ra > t.matches[km.idx].rb ? t.matches[km.idx].a : t.matches[km.idx].b) : null;
        if (win != null && !km.adv) { km.adv = true; if (ri + 1 < t.ko.length) { const nx = t.ko[ri + 1][mi >> 1]; if (mi % 2 === 0) nx.a = win; else nx.b = win; } else { t.champion = win; t.stage = 'done'; } changed = true; } })); }
  }

  // ---------- trợ giúp ----------
  function help() {
    stopAll(); S.view = 'help';
    BG.tutorial(el(), [
      { t: 'Mục tiêu', html: '<p>Hai người thay phiên đặt quân lên ô trống. Ai tạo được <b>K quân liền nhau</b> (ngang, dọc hoặc chéo) trước thì thắng. Mặc định K = 5 trên bàn 15×15, nhưng bạn tự chọn số cột, số hàng và K (3–10).</p><p>Mỗi người cầm một <b>công cụ Ryobi</b> làm quân cờ – hai tool luôn khác nhau, rút ngẫu nhiên (hoặc tự chọn).</p>' },
      { t: 'Cách đặt quân', html: '<ul><li>Chạm vào ô trống để đặt quân; người đi trước do bạn chọn hoặc ngẫu nhiên.</li><li>Bàn lớn hơn khung màn hình: vuốt để di chuyển; nút 🔍 để phóng / thu, <b>⤢ Vừa khung</b> để thu cả bàn vào màn hình.</li><li>Ô sáng vàng nhạt = nước vừa đi; chuỗi thắng được tô vàng.</li></ul>' },
      { t: 'Các luật tùy chọn', html: '<ul>' + RULES.map(([, t, d]) => `<li><b>${esc(t)}</b>: ${esc(d)}</li>`).join('') + '<li><b>2 nước mỗi lượt</b>: người đi trước đặt 1 quân, sau đó mỗi lượt 2 quân (như Connect6).</li></ul><p>Có thể bật nhiều luật cùng lúc. Ví dụ luật Việt Nam chuẩn: 15×15, K = 5, bật “Chặn 2 đầu không thắng”.</p>' },
      { t: 'Chơi với máy &amp; chung máy', html: '<p><b>Chơi với máy</b> có 3 mức. <b>2 người chung máy</b> thì hai bạn thay nhau chạm. Nút <b>↶ Đi lại</b> lùi một nước (với máy: lùi cả nước của máy).</p>' },
      { t: 'Phòng online', html: '<p>Bấm <b>🌐 Phòng online</b> → <b>Tạo phòng</b>, gửi mã 4 ký tự cho đồng nghiệp (hoặc để họ chọn phòng của bạn trong danh sách). Cả hai cần đăng nhập. Sau mỗi ván bấm <b>Ván nữa</b> – hai bên đổi người đi trước và tỉ số được tính cả phòng.</p><p>Cần Apps Script bản mới (<code>room_*</code>); chưa cập nhật thì phòng online chưa dùng được, các chế độ khác vẫn chạy.</p>' },
      { t: 'Đấu bảng', html: '<p>Lập giải 3–16 đấu thủ (người hoặc máy), chia 1–4 bảng, đấu vòng tròn (thắng 3 điểm, hòa 1, thua 0). Có thể cho nhất / nhì mỗi bảng vào <b>loại trực tiếp</b> (hòa thì đấu lại, đổi người đi trước). Trận máy – máy bấm ⚡ để máy tự đấu. Giải lưu trên máy này.</p>' },
    ], { onClose: () => menu() });
  }

  // ---------- sự kiện ----------
  function onClick(e) {
    const cell = e.target.closest('[data-i]'); if (cell && S.view === 'game') return onCell(+cell.dataset.i);
    const b = e.target.closest('[data-bg]'); if (!b) return; const a = b.dataset.bg, k = b.dataset.k;
    if (a === 'help') return help();
    if (S.view === 'menu') {
      if (a === 'preset') { const [, p] = PRESETS[+k], c = S.cfg; readMenu(); c.w = p.w; c.h = p.h; c.k = p.k; c.rules = Object.assign({ exact: false, blockEnds: false, centerFirst: false, misere: false, mpt: 1, wrap: false }, p.rules); saveCfg(); return menu(); }
      if (a === 'roll') { readMenu(); S.cfg.tools = C.pickTools(); saveCfg(); return menu(); }
      if (a === 'tour') { readMenu(); saveCfg(); S.tour = tourLoad(); return tourMenu(); }
      if (a === 'start') { return k === 'room' ? startRoom() : startLocal(k); }
    }
    if (S.view === 'game') {
      const G = S.G;
      if (a === 'zoom') { const w = (document.getElementById('bgWrap') || {}).clientWidth || 340; G.cs = Math.max(14, Math.min(72, Math.round((G.cs || cellSize()) * (+k > 0 ? 1.25 : .8)))); return drawGame(false); }
      if (a === 'fit') { G.cs = fitSize(); return drawGame(false); }
      if (a === 'undo') { if (S.aiT) { clearTimeout(S.aiT); S.aiT = 0; } let g = C.undo(G.g); if (G.mode === 'ai' && g.turn !== G.hum && g.moves.length) g = C.undo(g); G.g = g; G.over = false; G.recorded = false; G.msg = ''; drawGame(false); return maybeAi(); }
      if (a === 'resign') { if (G.mode === 'room') return roomAction('resign'); if (!confirm('Đầu hàng ván này?')) return; C.resign(G.g, G.mode === 'ai' ? G.hum : G.g.turn); return finish(); }
      if (a === 'again') return again();
      if (a === 'ragain') return roomAction('ragain');
      if (a === 'tourback') { S.G = null; return tourMenu(); }
      if (a === 'menuback') { if (G.mode === 'room') return roomAction('leave'); if (G.mode === 'tour') { stopAll(); S.G = null; return tourMenu(); } stopAll(); return menu(); }
    }
    if (S.view === 'tour') {
      if (a === 'menuback') return menu();
      if (a === 'ttab') { S.tourTab = k; return tourMenu(); }
      if (a === 'tplay') { return tourPlay(+k); }
      if (a === 'tauto') { const t = S.tour; let guard = 0; while (guard++ < 400) { const i = t.matches.findIndex(m => !m.done && t.part.find(p => p.id === m.a).ai && t.part.find(p => p.id === m.b).ai); if (i < 0) break; tourPlay(i); } return tourMenu(); }
      if (a === 'tnew') { if (!confirm('Xóa giải hiện tại và lập giải mới?')) return; tourClear(); S.tour = null; S.tourPart = null; return tourSetup(); }
      if (a === 'padd') { S.tourPart.push({ name: 'Đấu thủ ' + (S.tourPart.length + 1), ai: 0 }); return tourSetup(); }
      if (a === 'paddai') { const n = S.tourPart.filter(p => p.ai).length + 1; S.tourPart.push({ name: 'Máy ' + n, ai: 2 }); return tourSetup(); }
      if (a === 'pdel') { S.tourPart.splice(+k, 1); return tourSetup(); }
      if (a === 'tgo') return tourStart();
    }
    if (S.view === 'help' && a === 'tu-close') return;
  }
  function onChange(e) {
    const b = e.target.closest('[data-bg]'); if (!b) return; const a = b.dataset.bg;
    if (a === 'pname') S.tourPart[+b.dataset.k].name = b.value; else if (a === 'pai') { S.tourPart[+b.dataset.k].ai = +b.value; } else if (a === 'pick' && S.view === 'menu') { readMenu(); S.cfg.toolMode = 'pick'; if (S.cfg.tools[0] === S.cfg.tools[1]) S.cfg.tools = C.pickTools(); saveCfg(); menu(); }
    else if (a === 'rule' && S.view === 'menu') { readMenu(); if (b.dataset.k === 'mpt') S.cfg.rules.mpt = b.checked ? 2 : 1; else S.cfg.rules[b.dataset.k] = b.checked; saveCfg(); }
    else if (a === 'lockTools' && S.view === 'menu') { readMenu(); S.cfg.toolMode = b.checked ? 'pick' : 'random'; saveCfg(); }
  }
  // tool trong menu: nếu người dùng chọn trùng tool thì tự đổi tool kia
  const CSS = `
.bg-caro{margin-top:4px}
.bg-chk{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid #edf0f6;min-height:44px} .bg-chk input{width:22px;height:22px;margin-top:2px;flex:none} .bg-chk b{display:block} .bg-chk small{display:block;color:#667391;font-size:12px;line-height:1.4;font-weight:400}
.bg-tools{display:flex;gap:10px;align-items:center;justify-content:center;padding:8px 0}.bg-tl{display:flex;flex-direction:column;align-items:center;gap:2px;font-size:12px;text-align:center;max-width:120px}.bg-vs{font-weight:800;color:#7a86a5}
.bg-tool{display:block;color:#7fa000} .bg-tool.pl0{color:#7fa000} .bg-tool.pl1{color:#222a35}
.bg-boardwrap{overflow:auto;max-width:100%;max-height:70vh;border:1px solid #cfd7e6;border-radius:10px;background:#f6f8fb;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y;margin:8px 0}
.bg-board{display:grid;width:max-content;--bg-cut:#fff;margin:0 auto;border:1px solid #bcc7dc}
.bg-board.wrap{outline:2px dashed #7fa000;outline-offset:-2px}
.bg-c{width:var(--cs);height:var(--cs);border:1px solid #dfe5f0;background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:3px;user-select:none;-webkit-tap-highlight-color:transparent}
.bg-c .bg-tool{width:100%;height:100%} .bg-c:hover{background:#f1f6e0} .bg-c.last{background:#e4efff;--bg-cut:#e4efff} .bg-c.win{background:#fff0a6;--bg-cut:#fff0a6} .bg-c.mid{background:#e3f3b4}
@media (hover:none){.bg-c:hover{background:#fff} .bg-c.mid:hover{background:#e3f3b4}}
`;
  (function css() { if (document.getElementById('bg-caro-css')) return; const st = document.createElement('style'); st.id = 'bg-caro-css'; st.textContent = CSS; document.head.appendChild(st); })();

  BG.games.caro = {
    mount(host, ctx) {
      stopAll(); S = { ctx, view: 'menu', cfg: loadCfg() }; host.innerHTML = '<div id="bgCaro" class="bg"></div>';
      const e = host.querySelector('#bgCaro'); e.addEventListener('click', onClick); e.addEventListener('change', onChange); menu();
    },
    stop() { stopAll(); },
  };
})();
