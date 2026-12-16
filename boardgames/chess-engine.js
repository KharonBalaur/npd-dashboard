/* Cờ vua – engine thuần (không DOM): luật đầy đủ (nhập thành, bắt tốt qua đường, phong cấp, chiếu hết, hòa), ký hiệu SAN, FEN, perft và AI alpha-beta.
 * Dùng trong trình duyệt (window.BGChess) và trong Node (module.exports) để kiểm thử: node tools/test-boardgames.js
 * Bàn cờ: mảng 64 ô, sq = hàng * 8 + cột, hàng 0 = hàng 8 (phía Đen), cột 0 = cột a. Quân: P N B R Q K (Trắng, chữ hoa), p n b r q k (Đen).
 */
(function (root) {
  'use strict';
  const FILES = 'abcdefgh', START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const isW = p => p !== '' && p === p.toUpperCase(), colorOf = p => p === '' ? '' : (isW(p) ? 'w' : 'b');
  const rowOf = s => s >> 3, colOf = s => s & 7, sqName = s => FILES[colOf(s)] + (8 - rowOf(s)), nameSq = n => (8 - +n[1]) * 8 + FILES.indexOf(n[0]);
  const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  function fromFen(fen) {
    const [pl, tn, ca, ep, hm, fm] = String(fen || START).trim().split(/\s+/), b = Array(64).fill('');
    let r = 0, c = 0; for (const ch of pl) { if (ch === '/') { r++; c = 0; } else if (/\d/.test(ch)) c += +ch; else { b[r * 8 + c] = ch; c++; } }
    const pos = { b, turn: tn === 'b' ? 'b' : 'w', cast: { K: /K/.test(ca || ''), Q: /Q/.test(ca || ''), k: /k/.test(ca || ''), q: /q/.test(ca || '') }, ep: ep && ep !== '-' ? nameSq(ep) : -1, half: +hm || 0, full: +fm || 1, hist: [] };
    pos.hist.push(key(pos)); return pos;
  }
  function toFen(pos) {
    let s = ''; for (let r = 0; r < 8; r++) { let e = 0; for (let c = 0; c < 8; c++) { const p = pos.b[r * 8 + c]; if (!p) e++; else { if (e) { s += e; e = 0; } s += p; } } if (e) s += e; if (r < 7) s += '/'; }
    const ca = (pos.cast.K ? 'K' : '') + (pos.cast.Q ? 'Q' : '') + (pos.cast.k ? 'k' : '') + (pos.cast.q ? 'q' : '');
    return `${s} ${pos.turn} ${ca || '-'} ${pos.ep >= 0 ? sqName(pos.ep) : '-'} ${pos.half} ${pos.full}`;
  }
  const newPos = () => fromFen(START);
  const clone = pos => ({ b: pos.b.slice(), turn: pos.turn, cast: { ...pos.cast }, ep: pos.ep, half: pos.half, full: pos.full, hist: pos.hist.slice() });
  const kingSq = (pos, col) => pos.b.indexOf(col === 'w' ? 'K' : 'k');

  // ô sq có bị phe col tấn công không
  function attacked(pos, sq, col) {
    const b = pos.b, r = rowOf(sq), c = colOf(sq), P = col === 'w' ? 'P' : 'p', N = col === 'w' ? 'N' : 'n', K = col === 'w' ? 'K' : 'k', B = col === 'w' ? 'B' : 'b', R = col === 'w' ? 'R' : 'r', Q = col === 'w' ? 'Q' : 'q';
    const pr = r + (col === 'w' ? 1 : -1); if (pr >= 0 && pr < 8) { if (c > 0 && b[pr * 8 + c - 1] === P) return true; if (c < 7 && b[pr * 8 + c + 1] === P) return true; }
    for (const [dr, dc] of KN) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === N) return true; }
    for (const [dr, dc] of KG) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === K) return true; }
    for (const [dr, dc] of DIAG) { let rr = r + dr, cc = c + dc; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const p = b[rr * 8 + cc]; if (p) { if (p === B || p === Q) return true; break; } rr += dr; cc += dc; } }
    for (const [dr, dc] of ORTH) { let rr = r + dr, cc = c + dc; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const p = b[rr * 8 + cc]; if (p) { if (p === R || p === Q) return true; break; } rr += dr; cc += dc; } }
    return false;
  }
  const inCheck = (pos, col) => { const k = kingSq(pos, col); return k >= 0 && attacked(pos, k, col === 'w' ? 'b' : 'w'); };

  // nước đi giả hợp lệ (chưa loại nước để vua bị chiếu)
  function pseudo(pos, capOnly) {
    const out = [], b = pos.b, me = pos.turn, W = me === 'w';
    const add = (f, t, fl, p) => out.push({ f, t, p: p || '', fl: fl || '' });
    for (let s = 0; s < 64; s++) {
      const pc = b[s]; if (!pc || colorOf(pc) !== me) continue; const t = pc.toLowerCase(), r = rowOf(s), c = colOf(s);
      if (t === 'p') {
        const dir = W ? -1 : 1, start = W ? 6 : 1, last = W ? 0 : 7, r1 = r + dir;
        if (r1 < 0 || r1 > 7) continue;
        const promo = (f, to, fl) => { for (const q of ['q', 'r', 'b', 'n']) add(f, to, fl + 'p', q); };
        if (!capOnly && !b[r1 * 8 + c]) { if (r1 === last) promo(s, r1 * 8 + c, ''); else { add(s, r1 * 8 + c, ''); if (r === start && !b[(r + 2 * dir) * 8 + c]) add(s, (r + 2 * dir) * 8 + c, 'd'); } }
        else if (capOnly && !b[r1 * 8 + c] && r1 === last) promo(s, r1 * 8 + c, '');           // phong cấp không bắt quân cũng tính là nước "ồn" cho quiescence
        for (const dc of [-1, 1]) { const cc = c + dc; if (cc < 0 || cc > 7) continue; const to = r1 * 8 + cc, tp = b[to];
          if (tp && colorOf(tp) !== me) { if (r1 === last) promo(s, to, 'c'); else add(s, to, 'c'); } else if (!tp && to === pos.ep) add(s, to, 'ce'); }
      } else if (t === 'n' || t === 'k') {
        for (const [dr, dc] of (t === 'n' ? KN : KG)) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue; const to = rr * 8 + cc, tp = b[to];
          if (!tp) { if (!capOnly) add(s, to, ''); } else if (colorOf(tp) !== me) add(s, to, 'c'); }
        if (t === 'k' && !capOnly) {                                                              // nhập thành
          const row = W ? 7 : 0, opp = W ? 'b' : 'w';
          if (s === row * 8 + 4 && !attacked(pos, s, opp)) {
            if ((W ? pos.cast.K : pos.cast.k) && b[row * 8 + 7] === (W ? 'R' : 'r') && !b[row * 8 + 5] && !b[row * 8 + 6] && !attacked(pos, row * 8 + 5, opp) && !attacked(pos, row * 8 + 6, opp)) add(s, row * 8 + 6, 'K');
            if ((W ? pos.cast.Q : pos.cast.q) && b[row * 8] === (W ? 'R' : 'r') && !b[row * 8 + 1] && !b[row * 8 + 2] && !b[row * 8 + 3] && !attacked(pos, row * 8 + 3, opp) && !attacked(pos, row * 8 + 2, opp)) add(s, row * 8 + 2, 'Q');
          }
        }
      } else {
        const dirs = t === 'b' ? DIAG : t === 'r' ? ORTH : DIAG.concat(ORTH);
        for (const [dr, dc] of dirs) { let rr = r + dr, cc = c + dc; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const to = rr * 8 + cc, tp = b[to];
          if (!tp) { if (!capOnly) add(s, to, ''); } else { if (colorOf(tp) !== me) add(s, to, 'c'); break; } rr += dr; cc += dc; } }
      }
    }
    return out;
  }
  function make(pos, m) {
    const b = pos.b, pc = b[m.f], cap = m.fl.includes('e') ? b[m.t + (isW(pc) ? 8 : -8)] : b[m.t];
    const u = { m, pc, cap, cast: { ...pos.cast }, ep: pos.ep, half: pos.half, full: pos.full };
    b[m.t] = m.p ? (isW(pc) ? m.p.toUpperCase() : m.p) : pc; b[m.f] = '';
    if (m.fl.includes('e')) b[m.t + (isW(pc) ? 8 : -8)] = '';
    if (m.fl.includes('K')) { b[m.t - 1] = b[m.t + 1]; b[m.t + 1] = ''; } else if (m.fl.includes('Q')) { b[m.t + 1] = b[m.t - 2]; b[m.t - 2] = ''; }
    const lc = pc.toLowerCase();
    if (lc === 'k') { if (isW(pc)) { pos.cast.K = false; pos.cast.Q = false; } else { pos.cast.k = false; pos.cast.q = false; } }
    if (lc === 'r' || (cap && cap.toLowerCase() === 'r') || true) {
      if (m.f === 63 || m.t === 63) pos.cast.K = false; if (m.f === 56 || m.t === 56) pos.cast.Q = false; if (m.f === 7 || m.t === 7) pos.cast.k = false; if (m.f === 0 || m.t === 0) pos.cast.q = false;
    }
    pos.ep = m.fl.includes('d') ? (m.f + m.t) >> 1 : -1;
    pos.half = (lc === 'p' || cap) ? 0 : pos.half + 1; if (pos.turn === 'b') pos.full++; pos.turn = pos.turn === 'w' ? 'b' : 'w';
    return u;
  }
  function unmake(pos, u) {
    const m = u.m, b = pos.b; pos.turn = pos.turn === 'w' ? 'b' : 'w';
    b[m.f] = u.pc; b[m.t] = '';
    if (m.fl.includes('e')) b[m.t + (isW(u.pc) ? 8 : -8)] = u.cap; else if (u.cap) b[m.t] = u.cap;
    if (m.fl.includes('K')) { b[m.t + 1] = b[m.t - 1]; b[m.t - 1] = ''; } else if (m.fl.includes('Q')) { b[m.t - 2] = b[m.t + 1]; b[m.t + 1] = ''; }
    pos.cast = u.cast; pos.ep = u.ep; pos.half = u.half; pos.full = u.full;
  }
  function legalMoves(pos, capOnly) {
    const me = pos.turn, out = [];
    for (const m of pseudo(pos, capOnly)) { const u = make(pos, m); const ok = !inCheck(pos, me); unmake(pos, u); if (ok) out.push(m); }
    return out;
  }
  function key(pos) {                                                    // khóa thế cờ để đếm lặp lại (ô bắt qua đường chỉ tính khi thật sự có nước bắt)
    let ep = '-'; if (pos.ep >= 0) { for (const m of pseudo(pos)) if (m.fl.includes('e')) { const u = make(pos, m), ok = !inCheck(pos, colorOf(u.pc)); unmake(pos, u); if (ok) { ep = String(pos.ep); break; } } }
    return pos.b.map(p => p || '.').join('') + pos.turn + (pos.cast.K ? 'K' : '') + (pos.cast.Q ? 'Q' : '') + (pos.cast.k ? 'k' : '') + (pos.cast.q ? 'q' : '') + ep;
  }
  // đi một nước và ghi lịch sử (dùng cho ván thật; AI dùng make / unmake)
  function play(pos, m) { const u = make(pos, m); pos.hist.push(key(pos)); return u; }
  function insufficient(pos) {
    const left = pos.b.filter(p => p && p.toLowerCase() !== 'k'); if (!left.length) return true;
    if (left.length === 1 && 'nb'.includes(left[0].toLowerCase())) return true;
    if (left.every(p => p.toLowerCase() === 'b')) { const sq = pos.b.map((p, i) => p && p.toLowerCase() === 'b' ? (rowOf(i) + colOf(i)) & 1 : -1).filter(x => x >= 0); return sq.every(x => x === sq[0]); }
    return false;
  }
  function status(pos) {
    const mv = legalMoves(pos), chk = inCheck(pos, pos.turn);
    if (!mv.length) return chk ? { over: true, result: pos.turn === 'w' ? '0-1' : '1-0', reason: 'checkmate', check: true } : { over: true, result: '1/2-1/2', reason: 'stalemate' };
    if (insufficient(pos)) return { over: true, result: '1/2-1/2', reason: 'insufficient' };
    if (pos.half >= 100) return { over: true, result: '1/2-1/2', reason: 'fifty' };
    const k = pos.hist[pos.hist.length - 1]; if (k && pos.hist.filter(x => x === k).length >= 3) return { over: true, result: '1/2-1/2', reason: 'repetition' };
    return { over: false, check: chk };
  }
  const findMove = (pos, f, t, promo) => legalMoves(pos).find(m => m.f === f && m.t === t && (!m.p || m.p === (promo || 'q')));
  function san(pos, m, legal) {
    const pc = pos.b[m.f], t = pc.toUpperCase(); let s;
    if (m.fl.includes('K')) s = 'O-O'; else if (m.fl.includes('Q')) s = 'O-O-O';
    else {
      const cap = m.fl.includes('c');
      if (t === 'P') s = (cap ? FILES[colOf(m.f)] + 'x' : '') + sqName(m.t) + (m.p ? '=' + m.p.toUpperCase() : '');
      else { const same = (legal || legalMoves(pos)).filter(o => !(o.f === m.f && o.t === m.t) && pos.b[o.f] === pc && o.t === m.t); let dis = '';
        if (same.length) { dis = same.every(o => colOf(o.f) !== colOf(m.f)) ? FILES[colOf(m.f)] : same.every(o => rowOf(o.f) !== rowOf(m.f)) ? String(8 - rowOf(m.f)) : sqName(m.f); }
        s = t + dis + (cap ? 'x' : '') + sqName(m.t); }
    }
    const u = make(pos, m); let suf = ''; if (inCheck(pos, pos.turn)) suf = legalMoves(pos).length ? '+' : '#'; unmake(pos, u); return s + suf;
  }
  function perft(pos, d) { if (d === 0) return 1; let n = 0; for (const m of legalMoves(pos)) { const u = make(pos, m); n += d === 1 ? 1 : perft(pos, d - 1); unmake(pos, u); } return n; }

  // ---------- AI ----------
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const PST = {
    p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  };
  function evalPos(pos) {                                                // điểm theo phe sắp đi (dương = có lợi)
    let s = 0, mat = 0;
    for (let i = 0; i < 64; i++) { const p = pos.b[i]; if (!p) continue; const t = p.toLowerCase(), w = isW(p), v = VAL[t] + PST[t][w ? i : ((7 - rowOf(i)) * 8 + colOf(i))]; s += w ? v : -v; if (t !== 'p' && t !== 'k') mat += VAL[t]; }
    return pos.turn === 'w' ? s : -s;
  }
  const ORDER = m => (m.fl.includes('c') ? 10 : 0) + (m.p ? 8 : 0);
  function orderMoves(pos, ms) {
    return ms.map(m => { const cap = m.fl.includes('e') ? 'p' : (pos.b[m.t] || '').toLowerCase(), sc = (cap ? 10 * VAL[cap] - VAL[pos.b[m.f].toLowerCase()] / 10 : 0) + (m.p ? VAL[m.p] : 0); return [sc, m]; }).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }
  function search(pos, opts) {
    opts = opts || {}; const depth = opts.depth || 2, limit = opts.ms ? Date.now() + opts.ms : 0; let nodes = 0, stop = false;
    const MATE = 100000;
    function qs(alpha, beta, ply) {
      nodes++; const stand = evalPos(pos); if (stand >= beta) return beta; if (stand > alpha) alpha = stand; if (ply > 6) return alpha;
      for (const m of orderMoves(pos, legalMoves(pos, true))) { const u = make(pos, m); const sc = -qs(-beta, -alpha, ply + 1); unmake(pos, u); if (sc >= beta) return beta; if (sc > alpha) alpha = sc; }
      return alpha;
    }
    function ab(d, alpha, beta, ply) {
      if (limit && (nodes & 1023) === 0 && Date.now() > limit) stop = true; if (stop) return 0;
      if (pos.half >= 100 || insufficient(pos)) return 0;
      if (d <= 0) return qs(alpha, beta, 0);
      nodes++; const ms = legalMoves(pos); if (!ms.length) return inCheck(pos, pos.turn) ? -MATE + ply : 0;
      for (const m of orderMoves(pos, ms)) { const u = make(pos, m); const sc = -ab(d - 1, -beta, -alpha, ply + 1); unmake(pos, u); if (stop) return 0; if (sc >= beta) return beta; if (sc > alpha) alpha = sc; }
      return alpha;
    }
    const root = orderMoves(pos, legalMoves(pos)); if (!root.length) return null;
    let best = root[0], bestSc = -Infinity;
    for (let d = 1; d <= depth; d++) {                                   // đào sâu dần: hết giờ thì dùng kết quả của độ sâu trước
      let cb = root[0], cs = -Infinity, alpha = -Infinity; stop = false;
      for (const m of root) { const u = make(pos, m); let sc = -ab(d - 1, -Infinity, -alpha, 1); unmake(pos, u); if (stop) break; sc += (opts.noise ? (Math.random() - .5) * opts.noise : 0); if (sc > cs) { cs = sc; cb = m; } if (sc > alpha) alpha = sc; }
      if (stop && d > 1) break; best = cb; bestSc = cs; root.sort((a, b) => (a === best ? -1 : b === best ? 1 : 0));
      if (Math.abs(bestSc) > MATE - 100) break;
    }
    return { move: best, score: bestSc, nodes };
  }
  const E = { FILES, START, fromFen, toFen, newPos, clone, kingSq, attacked, inCheck, pseudo, make, unmake, legalMoves, play, status, findMove, san, perft, search, evalPos, sqName, nameSq, rowOf, colOf, colorOf, isW, insufficient, key };
  root.BGChess = E; if (typeof module !== 'undefined' && module.exports) module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
