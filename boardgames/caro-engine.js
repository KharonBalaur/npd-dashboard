/* Caro (cờ ca-rô / gomoku tổng quát) – engine thuần (không DOM): bàn W×H, cần K quân liền để thắng, luật tùy chọn, AI heuristic + tìm kiếm.
 * Dùng trong trình duyệt (window.BGCaro) và trong Node (module.exports): node tools/test-boardgames.js
 * Luật (cfg.rules):
 *   exact       – chỉ tính chuỗi ĐÚNG K quân (chuỗi dài hơn không thắng, "overline")
 *   blockEnds   – chuỗi bị quân đối thủ chặn CẢ HAI ĐẦU thì không thắng (luật caro Việt Nam; mép bàn không tính là chặn)
 *   centerFirst – nước đầu tiên của ván phải đặt ở giữa bàn
 *   misere      – ngược: ai tạo được chuỗi K thì THUA
 *   mpt         – số nước mỗi lượt: 1 (thường) hoặc 2 (kiểu Connect6: người đi trước đặt 1 quân, sau đó mỗi lượt 2 quân)
 *   wrap        – bàn cuộn tròn: chuỗi nối qua mép bàn
 * Ô: 0 trống, 1 = người chơi 1, 2 = người chơi 2. Nước đi = chỉ số ô (y * W + x).
 */
(function (root) {
  'use strict';
  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const clampInt = (v, a, b, d) => { v = Math.round(+v); return isNaN(v) ? d : Math.max(a, Math.min(b, v)); };
  function normCfg(c) {
    c = c || {}; const w = clampInt(c.w, 3, 30, 15), h = clampInt(c.h, 3, 30, w), r = c.rules || {};
    const k = clampInt(c.k, 3, Math.min(10, Math.max(w, h)), Math.min(5, Math.max(w, h)));
    return { w, h, k, rules: { exact: !!r.exact, blockEnds: !!r.blockEnds, centerFirst: !!r.centerFirst, misere: !!r.misere, mpt: +r.mpt === 2 ? 2 : 1, wrap: !!r.wrap } };
  }
  function newGame(cfg) {
    cfg = normCfg(cfg); return { cfg, cells: new Int8Array(cfg.w * cfg.h), turn: 1, left: 1, moves: [], winner: 0, line: [], reason: '' };
  }
  const centerCells = cfg => { const xs = cfg.w % 2 ? [(cfg.w - 1) / 2] : [cfg.w / 2 - 1, cfg.w / 2], ys = cfg.h % 2 ? [(cfg.h - 1) / 2] : [cfg.h / 2 - 1, cfg.h / 2]; const o = []; ys.forEach(y => xs.forEach(x => o.push(y * cfg.w + x))); return o; };
  const idx = (g, x, y) => { const { w, h, rules } = g.cfg; if (rules.wrap) return ((y % h + h) % h) * w + ((x % w + w) % w); return x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x; };
  // chuỗi qua ô s theo hướng d của người p: { len, cells, a, b } (a, b = trạng thái hai đầu: 0 trống, 3 mép, người khác = quân địch)
  function run(g, s, p, d) {
    const { w, h, rules } = g.cfg, x = s % w, y = (s / w) | 0, cells = [s]; let a = 3, b = 3;
    const cycle = rules.wrap ? (d[0] === 0 ? h : d[1] === 0 ? w : lcm(w, h)) : 1e9;
    for (let i = 1; i < 40 && cells.length < cycle; i++) { const j = idx(g, x + d[0] * i, y + d[1] * i); if (j < 0) { a = 3; break; } const c = g.cells[j]; if (c === p) { if (j === s || cells.includes(j)) { a = 3; break; } cells.push(j); } else { a = c; break; } }
    for (let i = 1; i < 40 && cells.length < cycle; i++) { const j = idx(g, x - d[0] * i, y - d[1] * i); if (j < 0) { b = 3; break; } const c = g.cells[j]; if (c === p) { if (j === s || cells.includes(j)) { b = 3; break; } cells.unshift(j); } else { b = c; break; } }
    return { len: cells.length, cells, a, b, closed: cells.length >= cycle };
  }
  const gcd = (a, b) => b ? gcd(b, a % b) : a, lcm = (a, b) => a / gcd(a, b) * b;
  // chuỗi này có tính là "đủ K" theo luật không
  function counts(g, r, p) {
    const { k, rules } = g.cfg, opp = p === 1 ? 2 : 1;
    if (rules.exact ? r.len !== k : r.len < k) return false;
    if (rules.blockEnds && !r.closed && r.a === opp && r.b === opp) return false;
    return true;
  }
  // ô s (người p đặt) có tạo chuỗi đủ K không → chuỗi (mảng ô) hoặc null
  function formed(g, s, p) {
    for (const d of DIRS) { const r = run(g, s, p, d); if (counts(g, r, p)) return r.cells; }
    return null;
  }
  const isEmpty = (g, s) => g.cells[s] === 0;
  function legal(g, s) {
    if (g.winner || s < 0 || s >= g.cells.length || g.cells[s]) return false;
    if (g.cfg.rules.centerFirst && g.moves.length === 0 && !centerCells(g.cfg).includes(s)) return false;
    return true;
  }
  function play(g, s) {
    if (!legal(g, s)) return false;
    const p = g.turn; g.cells[s] = p; g.moves.push(s);
    const ln = formed(g, s, p);
    if (ln) { g.winner = g.cfg.rules.misere ? (p === 1 ? 2 : 1) : p; g.line = ln; g.reason = g.cfg.rules.misere ? 'misere' : 'line'; return true; }
    if (g.moves.length >= g.cells.length) { g.winner = 3; g.reason = 'full'; return true; }
    g.left--; if (g.left <= 0) { g.turn = p === 1 ? 2 : 1; g.left = g.cfg.rules.mpt === 2 ? 2 : 1; }
    return true;
  }
  function replay(cfg, moves) { const g = newGame(cfg); for (const s of moves) if (!play(g, s)) break; return g; }
  const undo = g => replay(g.cfg, g.moves.slice(0, -1));
  const resign = (g, p) => { if (!g.winner) { g.winner = p === 1 ? 2 : 1; g.reason = 'resign'; } };
  const candidates = (g, dist) => {                                                 // ô trống gần quân đã đặt (không có quân nào: giữa bàn)
    const { w, h } = g.cfg, near = new Uint8Array(g.cells.length), out = []; let any = false;
    if (g.cfg.rules.centerFirst && g.moves.length === 0) return centerCells(g.cfg);
    for (let s = 0; s < g.cells.length; s++) if (g.cells[s]) { any = true; const x = s % w, y = (s / w) | 0;
      for (let dy = -dist; dy <= dist; dy++) for (let dx = -dist; dx <= dist; dx++) { const j = idx(g, x + dx, y + dy); if (j >= 0) near[j] = 1; } }
    if (!any) return [((h / 2) | 0) * w + ((w / 2) | 0)];
    for (let s = 0; s < g.cells.length; s++) if (near[s] && !g.cells[s]) out.push(s);
    return out.length ? out : g.cells.reduce((a, c, i) => (c ? a : (a.push(i), a)), []);
  };
  // điểm heuristic của một ô cho người p (tấn công); dùng cho cả phòng thủ (p = đối thủ)
  function cellScore(g, s, p) {
    const { k } = g.cfg; let sc = 0; g.cells[s] = p;
    for (const d of DIRS) { const r = run(g, s, p, d), open = (r.a === 0 ? 1 : 0) + (r.b === 0 ? 1 : 0); let L = Math.min(r.len, k);
      if (open === 0 && r.len < k) continue;
      sc += Math.pow(9, L) * (open === 2 ? 3 : open === 1 ? 1.5 : 0.6) / Math.pow(9, k - 1) * 1000; }
    g.cells[s] = 0; return sc;
  }
  function wouldWin(g, s, p) { g.cells[s] = p; const r = formed(g, s, p); g.cells[s] = 0; return !!r; }
  // chọn nước cho phe đang đi; level 1 dễ, 2 vừa, 3 khó (tìm kiếm 2 lớp trên các ô tốt nhất)
  function aiMove(g, level) {
    level = level || 2; const me = g.turn, opp = me === 1 ? 2 : 1, mis = g.cfg.rules.misere;
    const cand = candidates(g, level === 1 ? 1 : 2).filter(s => legal(g, s)); if (!cand.length) return -1;
    const scored = cand.map(s => {
      const w1 = wouldWin(g, s, me), w2 = wouldWin(g, s, opp);
      let sc;
      if (!mis) sc = w1 ? 1e9 : w2 ? 5e8 : cellScore(g, s, me) * 1.0 + cellScore(g, s, opp) * (level === 1 ? 0.5 : 0.95);
      else sc = w1 ? -1e9 : (w2 ? 5e8 : -(cellScore(g, s, me) * 0.6) + cellScore(g, s, opp) * 0.3);      // misère: tránh tự tạo K; cố ép đối thủ phải tạo K
      return [sc + Math.random() * 0.01, s];
    }).sort((a, b) => b[0] - a[0]);
    if (level === 1) { if (scored[0][0] >= 5e8) return scored[0][1]; const top = scored.slice(0, Math.min(4, scored.length)); return top[Math.floor(Math.random() * top.length)][1]; }
    if (level === 2 || scored[0][0] >= 5e8 || g.cfg.rules.mpt === 2 || mis) return scored[0][1];
    // mức khó: xét 8 ô tốt nhất, giả sử đối thủ đáp trả bằng ô tốt nhất của nó, chọn ô có hiệu điểm lớn nhất
    let best = scored[0][1], bs = -Infinity;
    for (const [sc, s] of scored.slice(0, 8)) {
      g.cells[s] = me; const oc = candidates(g, 2).filter(j => !g.cells[j]);
      let worst = 0; for (const j of oc.slice(0, 30)) { const ow = wouldWin(g, j, opp) ? 1e9 : cellScore(g, j, opp); if (ow > worst) worst = ow; }
      g.cells[s] = 0; const v = sc - worst * 0.8; if (v > bs) { bs = v; best = s; }
    }
    return best;
  }
  // ---------- công cụ Ryobi: bộ biểu tượng (vẽ SVG ở giao diện); chọn ngẫu nhiên 2 loại KHÁC NHAU ----------
  const TOOLS = [['drill', 'Máy khoan pin'], ['impact', 'Máy bắt vít'], ['circsaw', 'Cưa đĩa'], ['jigsaw', 'Cưa lọng'], ['recip', 'Cưa kiếm'], ['grinder', 'Máy mài góc'],
    ['blower', 'Máy thổi lá'], ['trimmer', 'Máy cắt cỏ'], ['hedge', 'Máy tỉa hàng rào'], ['sander', 'Máy chà nhám'], ['nailer', 'Súng bắn đinh'], ['chainsaw', 'Cưa xích'], ['wrench', 'Máy siết bu lông'], ['battery', 'Pin ONE+']];
  function pickTools(rng) { rng = rng || Math.random; const a = Math.floor(rng() * TOOLS.length); let b = Math.floor(rng() * (TOOLS.length - 1)); if (b >= a) b++; return [TOOLS[a][0], TOOLS[b][0]]; }
  const toolName = id => (TOOLS.find(t => t[0] === id) || [id, id])[1];
  const seeded = seed => { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const E = { DIRS, normCfg, newGame, legal, play, replay, undo, resign, candidates, aiMove, formed, run, centerCells, TOOLS, pickTools, toolName, seeded, clampInt };
  root.BGCaro = E; if (typeof module !== 'undefined' && module.exports) module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
