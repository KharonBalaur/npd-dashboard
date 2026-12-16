/* Cờ tướng – engine thuần (không DOM): luật đầy đủ (cung, tượng bị cản mắt, mã bị cản chân, pháo nhảy, tốt qua sông, hai tướng không được đối mặt),
 * chiếu bí / hết nước đi = thua, hòa khi lặp thế 3 lần hoặc 60 nước không ăn quân, perft và AI alpha-beta.
 * Dùng trong trình duyệt (window.BGXiangqi) và trong Node (module.exports): node tools/test-boardgames.js
 * Bàn cờ 9 cột × 10 hàng: mảng 90 ô, sq = hàng * 9 + cột, hàng 0 = phía Đen (trên), hàng 9 = phía Đỏ (dưới, đi trước). Cột 0 = a (trái phía Đỏ).
 * Quân (FEN chuẩn): k tướng, a sĩ, b tượng, n mã, r xe, c pháo, p tốt; chữ HOA = Đỏ, chữ thường = Đen.
 */
(function (root) {
  'use strict';
  const START = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1', COLS = 'abcdefghi';
  const isR = p => p !== '' && p === p.toUpperCase(), colorOf = p => p === '' ? '' : (isR(p) ? 'w' : 'b');   // 'w' = Đỏ (đi trước), 'b' = Đen
  const rowOf = s => (s / 9) | 0, colOf = s => s % 9;
  const sqName = s => COLS[colOf(s)] + (10 - rowOf(s)), nameSq = n => (10 - +n.slice(1)) * 9 + COLS.indexOf(n[0]);     // cột a–i từ trái phía Đỏ, hàng 1–10 từ phía Đỏ
  const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const HORSE = [[-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0], [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1]];   // [dr, dc, chân dr, chân dc]
  const inPalace = (r, c, col) => c >= 3 && c <= 5 && (col === 'w' ? r >= 7 && r <= 9 : r >= 0 && r <= 2);

  function fromFen(fen) {
    const [pl, tn, , , hm, fm] = String(fen || START).trim().split(/\s+/), b = Array(90).fill('');
    let r = 0, c = 0; for (const ch of pl) { if (ch === '/') { r++; c = 0; } else if (/\d/.test(ch)) c += +ch; else { b[r * 9 + c] = ch; c++; } }
    const pos = { b, turn: tn === 'b' ? 'b' : 'w', half: +hm || 0, full: +fm || 1, hist: [] }; pos.hist.push(key(pos)); return pos;
  }
  function toFen(pos) {
    let s = ''; for (let r = 0; r < 10; r++) { let e = 0; for (let c = 0; c < 9; c++) { const p = pos.b[r * 9 + c]; if (!p) e++; else { if (e) { s += e; e = 0; } s += p; } } if (e) s += e; if (r < 9) s += '/'; }
    return `${s} ${pos.turn} - - ${pos.half} ${pos.full}`;
  }
  const newPos = () => fromFen(START);
  const clone = pos => ({ b: pos.b.slice(), turn: pos.turn, half: pos.half, full: pos.full, hist: pos.hist.slice() });
  const key = pos => pos.b.map(p => p || '.').join('') + pos.turn;
  const kingSq = (pos, col) => pos.b.indexOf(col === 'w' ? 'K' : 'k');

  // tướng của phe col có đang bị chiếu không (kể cả hai tướng đối mặt)
  function inCheck(pos, col) {
    const b = pos.b, k = kingSq(pos, col); if (k < 0) return true; const r = rowOf(k), c = colOf(k), en = col === 'w' ? 'b' : 'w', up = en === 'w' ? 'RCNPK' : 'rcnpk';
    const E = ch => (en === 'w' ? ch.toUpperCase() : ch);
    for (const [dr, dc] of ORTH) {                                                    // xe, pháo, tướng đối mặt
      let rr = r + dr, cc = c + dc, screens = 0;
      while (rr >= 0 && rr < 10 && cc >= 0 && cc < 9) { const p = b[rr * 9 + cc];
        if (p) { if (screens === 0) { if (p === E('r')) return true; if (p === E('k') && dc === 0) return true; screens = 1; } else { if (p === E('c')) return true; break; } }
        rr += dr; cc += dc; }
    }
    for (const [dr, dc, lr, lc] of HORSE) {                                           // mã địch ở (r - dr, c - dc), chân mã bên cạnh mã
      const hr = r - dr, hc = c - dc; if (hr < 0 || hr > 9 || hc < 0 || hc > 8 || b[hr * 9 + hc] !== E('n')) continue;
      if (!b[(hr + lr) * 9 + (hc + lc)]) return true;
    }
    const fd = en === 'w' ? -1 : 1;                                                   // tốt địch: tiến lên, hoặc đi ngang khi đã qua sông
    const sp = E('p'); if (r - fd >= 0 && r - fd < 10 && b[(r - fd) * 9 + c] === sp) return true;
    const crossed = en === 'w' ? r <= 4 : r >= 5;
    if (crossed) { if (c > 0 && b[r * 9 + c - 1] === sp) return true; if (c < 8 && b[r * 9 + c + 1] === sp) return true; }
    return false;
  }
  function pseudo(pos, capOnly) {
    const out = [], b = pos.b, me = pos.turn;
    const add = (f, t, cap) => { out.push({ f, t, cap: cap || '' }); };
    for (let s = 0; s < 90; s++) {
      const pc = b[s]; if (!pc || colorOf(pc) !== me) continue; const t = pc.toLowerCase(), r = rowOf(s), c = colOf(s);
      if (t === 'r' || t === 'c') {
        for (const [dr, dc] of ORTH) { let rr = r + dr, cc = c + dc, jumped = false;
          while (rr >= 0 && rr < 10 && cc >= 0 && cc < 9) { const to = rr * 9 + cc, tp = b[to];
            if (t === 'r') { if (!tp) { if (!capOnly) add(s, to); } else { if (colorOf(tp) !== me) add(s, to, tp); break; } }
            else if (!jumped) { if (!tp) { if (!capOnly) add(s, to); } else jumped = true; }
            else if (tp) { if (colorOf(tp) !== me) add(s, to, tp); break; }
            rr += dr; cc += dc; } }
      } else if (t === 'n') {
        for (const [dr, dc, lr, lc] of HORSE) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 9 || cc < 0 || cc > 8 || b[(r + lr) * 9 + c + lc]) continue; const to = rr * 9 + cc, tp = b[to];
          if (!tp) { if (!capOnly) add(s, to); } else if (colorOf(tp) !== me) add(s, to, tp); }
      } else if (t === 'p') {
        const fd = me === 'w' ? -1 : 1, crossed = me === 'w' ? r <= 4 : r >= 5, steps = [[fd, 0]]; if (crossed) steps.push([0, -1], [0, 1]);
        for (const [dr, dc] of steps) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 9 || cc < 0 || cc > 8) continue; const to = rr * 9 + cc, tp = b[to];
          if (!tp) { if (!capOnly) add(s, to); } else if (colorOf(tp) !== me) add(s, to, tp); }
      } else if (t === 'b') {
        for (const [dr, dc] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 9 || cc < 0 || cc > 8) continue;
          if (me === 'w' ? rr < 5 : rr > 4) continue; if (b[(r + dr / 2) * 9 + c + dc / 2]) continue; const to = rr * 9 + cc, tp = b[to];
          if (!tp) { if (!capOnly) add(s, to); } else if (colorOf(tp) !== me) add(s, to, tp); }
      } else if (t === 'a') {
        for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const rr = r + dr, cc = c + dc; if (!inPalace(rr, cc, me)) continue; const to = rr * 9 + cc, tp = b[to];
          if (!tp) { if (!capOnly) add(s, to); } else if (colorOf(tp) !== me) add(s, to, tp); }
      } else if (t === 'k') {
        for (const [dr, dc] of ORTH) { const rr = r + dr, cc = c + dc; if (!inPalace(rr, cc, me)) continue; const to = rr * 9 + cc, tp = b[to];
          if (!tp) { if (!capOnly) add(s, to); } else if (colorOf(tp) !== me) add(s, to, tp); }
      }
    }
    return out;
  }
  function make(pos, m) { const b = pos.b, u = { m, pc: b[m.f], cap: b[m.t], half: pos.half, full: pos.full };
    b[m.t] = b[m.f]; b[m.f] = ''; pos.half = u.cap ? 0 : pos.half + 1; if (pos.turn === 'b') pos.full++; pos.turn = pos.turn === 'w' ? 'b' : 'w'; return u; }
  function unmake(pos, u) { const b = pos.b; pos.turn = pos.turn === 'w' ? 'b' : 'w'; b[u.m.f] = u.pc; b[u.m.t] = u.cap; pos.half = u.half; pos.full = u.full; }
  function legalMoves(pos, capOnly) {
    const me = pos.turn, out = [];
    for (const m of pseudo(pos, capOnly)) { const u = make(pos, m); const ok = !inCheck(pos, me); unmake(pos, u); if (ok) out.push(m); }
    return out;
  }
  function play(pos, m) { const u = make(pos, m); pos.hist.push(key(pos)); return u; }
  // hết nước đi (chiếu bí hoặc bị "nhốt") = thua theo luật cờ tướng
  function status(pos) {
    const mv = legalMoves(pos), chk = inCheck(pos, pos.turn);
    if (!mv.length) return { over: true, result: pos.turn === 'w' ? '0-1' : '1-0', reason: chk ? 'checkmate' : 'stalemate', check: chk };
    if (pos.half >= 120) return { over: true, result: '1/2-1/2', reason: 'sixty' };
    const k = pos.hist[pos.hist.length - 1]; if (k && pos.hist.filter(x => x === k).length >= 3) return { over: true, result: '1/2-1/2', reason: 'repetition' };
    // chỉ còn hai tướng (và không quân nào khác) → hòa
    if (pos.b.filter(p => p && p.toLowerCase() !== 'k').length === 0) return { over: true, result: '1/2-1/2', reason: 'bare' };
    return { over: false, check: chk };
  }
  const findMove = (pos, f, t) => legalMoves(pos).find(m => m.f === f && m.t === t);
  const NAMES = { k: 'Tướng', a: 'Sĩ', b: 'Tượng', n: 'Mã', r: 'Xe', c: 'Pháo', p: 'Tốt' };
  const moveText = (pos, m) => { const pc = pos.b[m.f]; return `${NAMES[pc.toLowerCase()]} ${sqName(m.f)}${m.cap ? '×' : '→'}${sqName(m.t)}`; };
  function perft(pos, d) { if (d === 0) return 1; let n = 0; for (const m of legalMoves(pos)) { const u = make(pos, m); n += d === 1 ? 1 : perft(pos, d - 1); unmake(pos, u); } return n; }

  // ---------- AI ----------
  const VAL = { p: 100, a: 200, b: 200, n: 450, c: 480, r: 900, k: 0 };
  function evalPos(pos) {                                                // điểm theo phe sắp đi
    let s = 0;
    for (let i = 0; i < 90; i++) { const p = pos.b[i]; if (!p) continue; const t = p.toLowerCase(), w = isR(p), r = rowOf(i), c = colOf(i); let v = VAL[t];
      const adv = w ? 9 - r : r;                                         // số hàng đã tiến (0 .. 9)
      if (t === 'p') { v += (adv >= 5 ? 100 + (adv - 5) * 20 : 0) + (c >= 3 && c <= 5 ? 10 : 0); }
      else if (t === 'n') v += Math.min(c, 8 - c) * 6 + (adv >= 3 && adv <= 7 ? 12 : 0);
      else if (t === 'c') v += (c === 4 ? 12 : 0) + (adv >= 2 ? 6 : 0);
      else if (t === 'r') v += (adv >= 1 ? 10 : 0);
      s += w ? v : -v; }
    return pos.turn === 'w' ? s : -s;
  }
  function orderMoves(pos, ms) { return ms.map(m => [m.cap ? 10 * VAL[m.cap.toLowerCase()] - VAL[pos.b[m.f].toLowerCase()] / 10 : 0, m]).sort((a, b) => b[0] - a[0]).map(x => x[1]); }
  function search(pos, opts) {
    opts = opts || {}; const depth = opts.depth || 2, limit = opts.ms ? Date.now() + opts.ms : 0; let nodes = 0, stop = false; const MATE = 100000;
    function qs(alpha, beta, ply) {
      nodes++; const stand = evalPos(pos); if (stand >= beta) return beta; if (stand > alpha) alpha = stand; if (ply > 4) return alpha;
      for (const m of orderMoves(pos, legalMoves(pos, true))) { const u = make(pos, m); const sc = -qs(-beta, -alpha, ply + 1); unmake(pos, u); if (sc >= beta) return beta; if (sc > alpha) alpha = sc; }
      return alpha;
    }
    function ab(d, alpha, beta, ply) {
      if (limit && (nodes & 511) === 0 && Date.now() > limit) stop = true; if (stop) return 0;
      if (d <= 0) return qs(alpha, beta, 0);
      nodes++; const ms = legalMoves(pos); if (!ms.length) return -MATE + ply;
      for (const m of orderMoves(pos, ms)) { const u = make(pos, m); const sc = -ab(d - 1, -beta, -alpha, ply + 1); unmake(pos, u); if (stop) return 0; if (sc >= beta) return beta; if (sc > alpha) alpha = sc; }
      return alpha;
    }
    const root = orderMoves(pos, legalMoves(pos)); if (!root.length) return null;
    let best = root[0], bestSc = -Infinity;
    for (let d = 1; d <= depth; d++) {
      let cb = root[0], cs = -Infinity, alpha = -Infinity; stop = false;
      for (const m of root) { const u = make(pos, m); let sc = -ab(d - 1, -Infinity, -alpha, 1); unmake(pos, u); if (stop) break; sc += (opts.noise ? (Math.random() - .5) * opts.noise : 0); if (sc > cs) { cs = sc; cb = m; } if (sc > alpha) alpha = sc; }
      if (stop && d > 1) break; best = cb; bestSc = cs; root.sort((a, b) => (a === best ? -1 : b === best ? 1 : 0));
      if (Math.abs(bestSc) > MATE - 100) break;
    }
    return { move: best, score: bestSc, nodes };
  }
  const E = { COLS, START, NAMES, fromFen, toFen, newPos, clone, kingSq, inCheck, pseudo, make, unmake, legalMoves, play, status, findMove, moveText, perft, search, evalPos, sqName, nameSq, rowOf, colOf, colorOf, isR, inPalace, key };
  root.BGXiangqi = E; if (typeof module !== 'undefined' && module.exports) module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
