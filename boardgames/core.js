/* boardgames/core.js – phần dùng chung của các trò cờ trong Tiêu Dao Các (Caro Ryobi, Cờ Vua, Cờ Tướng).
 * Nạp theo yêu cầu bởi fun.js (BG.load): core.js trước, rồi <trò>.js. Không đụng dữ liệu tiến độ: kỷ lục thắng / thua do fun.js ghi (npdFun.bg).
 *  - BG.games[id] = { mount(el, ctx) }   ctx = { rec(kq), played() } do fun.js truyền vào
 *  - BG.call(action, payload)            gọi Apps Script qua NPD.call (cần đăng nhập)
 *  - BG.lobby(el, opts)                  danh sách / tạo / vào phòng online (action room_* của Code.gs, xem docs/boardgames.md)
 *  - BG.session(code, handlers)          hỏi phòng định kỳ (room_get kèm rev), gửi nước đi, đầu hàng, "ván nữa", rời phòng
 *  - BG.tour                             đấu bảng (vòng tròn theo bảng, bảng xếp hạng, loại trực tiếp) – hàm thuần, kiểm thử trong Node
 *  - BG.tutorial(el, steps)              trình xem hướng dẫn từng bước
 */
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const BG = { games: {}, esc, rnd, shuffle, timers: new Set(), sessions: new Set() };

  // ---------- đấu bảng (hàm thuần) ----------
  // vòng tròn (thuật toán xoay): trả các lượt, mỗi lượt là danh sách cặp [a, b]; số lẻ thì có người nghỉ (null)
  function roundRobin(ids) {
    const a = ids.slice(); if (a.length % 2) a.push(null); const n = a.length, rounds = [];
    for (let r = 0; r < n - 1; r++) { const round = []; for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; if (x != null && y != null) round.push(r % 2 ? [y, x] : [x, y]); } rounds.push(round); a.splice(1, 0, a.pop()); }
    return rounds;
  }
  // chia bảng: xáo trộn rồi chia đều (rắn): trả mảng bảng, mỗi bảng là mảng id
  function makeGroups(ids, g) { g = Math.max(1, Math.min(g, Math.floor(ids.length / 2) || 1)); const out = Array.from({ length: g }, () => []); shuffle(ids).forEach((id, i) => out[i % g].push(id)); return out; }
  // bảng xếp hạng một bảng: matches = [{a, b, ra, rb}] (ra / rb = số ván thắng của a / b; hòa = số ván hòa d)
  function standings(ids, matches, pts) {
    pts = pts || { w: 3, d: 1 }; const t = {}; ids.forEach(id => { t[id] = { id, p: 0, mp: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 }; });
    matches.forEach(m => { if (!m.done || !t[m.a] || !t[m.b]) return; const A = t[m.a], B = t[m.b]; A.mp++; B.mp++; A.gf += m.ra; A.ga += m.rb; B.gf += m.rb; B.ga += m.ra;
      if (m.ra > m.rb) { A.w++; B.l++; A.p += pts.w; } else if (m.rb > m.ra) { B.w++; A.l++; B.p += pts.w; } else { A.d++; B.d++; A.p += pts.d; B.p += pts.d; } });
    const rows = Object.values(t);
    const h2h = (x, y) => { let s = 0; matches.forEach(m => { if (!m.done) return; if (m.a === x && m.b === y) s += Math.sign(m.ra - m.rb); else if (m.a === y && m.b === x) s += Math.sign(m.rb - m.ra); }); return s; };
    rows.sort((x, y) => y.p - x.p || (y.gf - y.ga) - (x.gf - x.ga) || y.w - x.w || h2h(y.id, x.id) || String(x.id).localeCompare(String(y.id)));
    return rows;
  }
  // loại trực tiếp từ danh sách đã xếp hạt giống (phần tử đầu mạnh nhất): bù "chào hạng" cho đủ lũy thừa 2; trả các vòng, vòng 0 có thể có bye (null)
  function bracket(seeds) {
    let n = 1; while (n < seeds.length) n *= 2; const order = [0]; for (let s = 1; s < n; s *= 2) { const nx = []; order.forEach(o => { nx.push(o, 2 * s - 1 - o); }); order.length = 0; order.push(...nx); }
    const slots = order.map(i => (i < seeds.length ? seeds[i] : null)), r0 = []; for (let i = 0; i < n; i += 2) r0.push({ a: slots[i], b: slots[i + 1], done: false });
    const rounds = [r0]; for (let m = n / 4; m >= 1; m /= 2) rounds.push(Array.from({ length: m }, () => ({ a: null, b: null, done: false })));
    return rounds;
  }
  BG.tour = { roundRobin, makeGroups, standings, bracket };

  // ---------- cài đặt theo máy (khóa npdBgUi@user, KHÔNG đồng bộ lên máy chủ) ----------
  const prefKey = () => (typeof uKey === 'function' ? uKey('npdBgUi') : 'npdBgUi');
  const prefAll = () => { try { return (typeof lsGet === 'function' ? lsGet(prefKey(), {}) : JSON.parse(localStorage.getItem(prefKey()) || '{}')) || {}; } catch (e) { return {}; } };
  BG.pref = (k, d) => { const o = prefAll(); return o[k] === undefined ? d : o[k]; };
  BG.setPref = (k, v) => { const o = prefAll(); o[k] = v; try { if (typeof lsSet === 'function') lsSet(prefKey(), o); else localStorage.setItem(prefKey(), JSON.stringify(o)); } catch (e) { /* bộ nhớ đầy */ } };

  // ---------- gọi máy chủ ----------
  BG.user = () => (root.NPD && NPD.user && NPD.user()) || null;
  BG.call = (action, payload) => {
    if (!root.NPD || !NPD.call || !NPD.user()) return Promise.resolve({ ok: false, error: 'Cần đăng nhập (ở Training hoặc Cave) để chơi phòng online', login: true });
    return NPD.call(action, payload || {}).then(r => {
      if (r && r.expired) { if (NPD.expired) NPD.expired(); return r; }
      if (r && r.ok === false && /không hợp lệ/i.test(String(r.error || '')) && /^room_/.test(action)) return { ok: false, unsupported: true, error: 'Máy chủ chưa cập nhật Apps Script (cần deploy lại Code.gs) – phòng online chưa dùng được. Bạn vẫn chơi với máy hoặc 2 người chung máy được.' };
      return r;
    }).catch(e => ({ ok: false, error: e.message || 'Lỗi kết nối' }));
  };

  // ---------- phiên phòng ----------
  BG.session = (code, h) => {
    const S = { code, view: null, stopped: false, busy: false, rev: undefined, t: 0, fail: 0 };
    const apply = r => { if (r.rev !== undefined) S.rev = r.rev; S.view = r; if (h.onView) h.onView(r); };
    async function poll() {
      if (S.stopped) return; if (!S.busy) { S.busy = true; const r = await BG.call('room_get', { code, rev: S.rev }); S.busy = false; if (S.stopped) return;
        if (r.ok) { S.fail = 0; if (!r.same) apply(r); } else { S.fail++; if (h.onError && (S.fail === 3 || r.unsupported || /không thấy phòng|không ở trong/i.test(r.error || ''))) h.onError(r); if (/không thấy phòng|không ở trong/i.test(r.error || '')) return S.stop(); } }
      S.t = setTimeout(poll, document.hidden ? 5000 : (S.view && S.view.status === 'wait' ? 2000 : 1300));
    }
    const act = async (action, payload) => { const r = await BG.call(action, Object.assign({ code }, payload)); if (r.ok && r.moves) apply(r); else if (r.stale) { S.rev = undefined; poll(); } return r; };
    S.start = () => { S.stopped = false; poll(); BG.sessions.add(S); return S; };
    S.stop = () => { S.stopped = true; clearTimeout(S.t); BG.sessions.delete(S); };
    S.move = (g, seq, mv, res) => act('room_move', { g, seq, mv, res });
    S.end = (g, why, w) => act('room_end', { g, why, w });
    S.again = g => act('room_again', { g });
    S.leave = async () => { const r = await BG.call('room_leave', { code }); S.stop(); return r; };
    S.refresh = () => { S.rev = undefined; clearTimeout(S.t); return poll(); };
    return S;
  };
  BG.stopAll = () => { BG.sessions.forEach(s => s.stop()); BG.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); BG.timers.clear(); };
  BG.later = (fn, ms) => { const t = setTimeout(() => { BG.timers.delete(t); fn(); }, ms); BG.timers.add(t); return t; };

  // ---------- sảnh phòng ----------
  // opts: { game, label, getCfg(): cấu hình để tạo phòng, summary(cfg): chuỗi mô tả, onEnter(sess, view), onBack() }
  BG.lobby = (el, o) => {
    let rooms = null, err = '', busy = false, tm = 0, dead = false, first = 'random', code = '';
    const roomsHtml = () => rooms === null ? '<p class="bg-m">Đang tải…</p>' : rooms.length ? rooms.map(r => `<div class="bg-room"><div><b>${esc(r.host)}</b>${r.mine ? ' <em>(phòng của bạn)</em>' : ''}<small>${esc(o.summary ? o.summary(r.cfg) : '')} · ${r.ago < 60 ? r.ago + ' giây' : Math.round(r.ago / 60) + ' phút'} trước · mã ${esc(r.code)}</small></div><button class="bg-btn" data-bg="lb-go" data-k="${esc(r.code)}">${r.mine ? 'Vào lại' : 'Vào chơi'}</button></div>`).join('') : '<p class="bg-m">Chưa có phòng nào đang chờ. Tạo phòng rồi gửi mã cho đồng nghiệp nhé.</p>';
    const keep = () => { const f = document.getElementById('bgFirst'), c = document.getElementById('bgCode'); if (f) first = f.value; if (c) code = c.value; };   // giữ lựa chọn khi vẽ lại: làm mới danh sách không được xóa mã đang gõ
    const drawRooms = () => { const r = document.getElementById('bgRooms'); if (r) r.innerHTML = roomsHtml(); else draw(); };
    const draw = () => { if (dead) return; keep();
      el.innerHTML = `<div class="bg-lobby"><div class="bg-row"><button class="bg-btn" data-bg="lb-back">← Quay lại</button><b>🏠 Phòng online · ${esc(o.label)}</b></div>
        ${BG.user() ? '' : '<p class="bg-note warn">Bạn chưa đăng nhập – đăng nhập (ở Training hoặc Cave) rồi quay lại để chơi phòng online.</p>'}
        ${err ? `<p class="bg-note warn">${esc(err)}</p>` : ''}
        <div class="bg-card"><b>Tạo phòng mới</b><p class="bg-m">${esc(o.summary ? o.summary(o.getCfg()) : '')}</p>
          <div class="bg-row"><label class="bg-sel">Ai đi trước <select id="bgFirst">${[['random', 'Ngẫu nhiên'], ['host', 'Tôi (chủ phòng)'], ['guest', 'Người vào sau']].map(([v, t]) => `<option value="${v}"${first === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
          <button class="bg-btn pri" data-bg="lb-new" ${busy || !BG.user() ? 'disabled' : ''}>＋ Tạo phòng</button></div></div>
        <div class="bg-card"><b>Vào bằng mã</b><div class="bg-row"><input id="bgCode" maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="Mã 4 ký tự" aria-label="Mã phòng" value="${esc(code)}"><button class="bg-btn" data-bg="lb-join" ${busy || !BG.user() ? 'disabled' : ''}>Vào phòng</button></div></div>
        <div class="bg-card"><div class="bg-row"><b>Phòng đang chờ người</b><button class="bg-btn sm" data-bg="lb-refresh">⟳ Làm mới</button></div>
          <div id="bgRooms">${roomsHtml()}</div></div></div>`; };
    const load = async () => { if (!BG.user()) { rooms = []; return draw(); } const r = await BG.call('room_list', { game: o.game }); if (dead) return; const prevErr = err; if (r.ok) { rooms = r.rooms || []; err = ''; } else { rooms = []; err = r.error || ''; } if (err !== prevErr || !document.getElementById('bgRooms')) draw(); else drawRooms(); };
    const enter = async r => { busy = false; if (!r.ok) { err = r.error || 'Không vào được phòng'; return draw(); } dead = true; clearTimeout(tm); const sess = BG.session(r.code, o.handlers || {}); sess.view = r; sess.rev = r.rev; o.onEnter(sess, r); };
    el.onclick = async e => { const b = e.target.closest('[data-bg]'); if (!b || !b.dataset.bg.startsWith('lb-')) return; const a = b.dataset.bg;
      if (a === 'lb-back') { dead = true; clearTimeout(tm); return o.onBack(); }
      if (a === 'lb-refresh') { rooms = null; drawRooms(); return load(); }
      if (busy) return;
      if (a === 'lb-new') { busy = true; draw(); keep(); const fm = first || 'random'; return enter(await BG.call('room_new', { game: o.game, cfg: o.getCfg(), first: fm })); }
      if (a === 'lb-join' || a === 'lb-go') { const code = a === 'lb-go' ? b.dataset.k : ((document.getElementById('bgCode') || {}).value || '').trim().toUpperCase(); if (code.length < 4) { err = 'Nhập đủ mã 4 ký tự'; return draw(); } busy = true; draw(); return enter(await BG.call('room_join', { code })); } };
    draw(); load(); const tick = () => { if (dead) return; load(); tm = setTimeout(tick, 6000); BG.timers.add(tm); }; tm = setTimeout(tick, 6000); BG.timers.add(tm);
    return { stop() { dead = true; clearTimeout(tm); } };
  };

  // ---------- hướng dẫn từng bước ----------
  // steps: [{ t: tiêu đề, html: nội dung (đã escape), demo: (box) => void (tùy chọn: vẽ ví dụ tương tác vào box) }]
  BG.tutorial = (el, steps, o) => {
    o = o || {}; let i = 0;
    const draw = () => { const s = steps[i];
      el.innerHTML = `<div class="bg-tut"><div class="bg-row"><button class="bg-btn" data-bg="tu-close">✕ Đóng hướng dẫn</button><span class="bg-m">Bước ${i + 1} / ${steps.length}</span></div>
        <h4>${esc(s.t)}</h4><div class="bg-tutx">${s.html}</div><div class="bg-demo" id="bgDemo"></div>
        <div class="bg-dots">${steps.map((_, k) => `<button class="bg-dot${k === i ? ' on' : ''}" data-bg="tu-go" data-k="${k}" aria-label="Bước ${k + 1}"></button>`).join('')}</div>
        <div class="bg-row"><button class="bg-btn" data-bg="tu-prev" ${i === 0 ? 'disabled' : ''}>← Trước</button>${i < steps.length - 1 ? '<button class="bg-btn pri" data-bg="tu-next">Tiếp →</button>' : '<button class="bg-btn pri" data-bg="tu-close">✓ Xong, vào chơi</button>'}</div></div>`;
      if (s.demo) s.demo(document.getElementById('bgDemo')); };
    el.onclick = e => { const b = e.target.closest('[data-bg]'); if (!b) return; const a = b.dataset.bg;
      if (a === 'tu-close') { el.onclick = null; return o.onClose && o.onClose(); }
      if (a === 'tu-next') i = Math.min(steps.length - 1, i + 1); else if (a === 'tu-prev') i = Math.max(0, i - 1); else if (a === 'tu-go') i = +b.dataset.k; else return; draw(); };
    draw();
  };

  // ---------- giao diện dùng chung ----------
  BG.css = `
.bg{--bgc:#14213d;--lime:#9cc200;--line:#d8deea;font-size:14px;color:#1c2540}
.bg *{box-sizing:border-box} .bg button{font:inherit;cursor:pointer} .bg-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.bg-btn{min-height:44px;padding:8px 14px;border:1px solid var(--line);border-radius:10px;background:#fff;color:#14213d;font-weight:600} .bg-btn:hover{border-color:#9fb0cf}
.bg-btn.pri{background:#14213d;color:#fff;border-color:#14213d} .bg-btn.lime{background:var(--lime);border-color:#7f9f00;color:#10200a} .bg-btn.sm{min-height:44px;padding:6px 10px;font-size:13px} .bg-btn:disabled{opacity:.45;cursor:default}
.bg-btn.on{background:#e8f1ff;border-color:#4b78d8}
.bg-m{color:#667391;font-size:12.5px;margin:2px 0} .bg-note{padding:8px 10px;border-radius:10px;background:#eef3ff;border:1px solid #cdd9f3;margin:8px 0} .bg-note.warn{background:#fff6e6;border-color:#f0d49a}
.bg-card{border:1px solid var(--line);border-radius:14px;padding:12px;margin:10px 0;background:#fff} .bg-card>b{display:block;margin-bottom:4px}
.bg-sel{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:#556} .bg-sel select,.bg input[type=number],.bg input[type=text],.bg input:not([type]){min-height:44px;padding:6px 10px;border:1px solid var(--line);border-radius:10px;font:inherit;background:#fff;color:#14213d;max-width:100%}
.bg-room{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:8px 0;border-top:1px solid #edf0f6} .bg-room small{display:block;color:#667391;font-size:12px} .bg-room em{font-style:normal;color:#2a8a55;font-size:12px}
.bg-status{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:8px 10px;border-radius:12px;background:#f3f6fb;border:1px solid #dfe6f2;margin:6px 0}
.bg-pl{display:flex;align-items:center;gap:6px;padding:4px 10px;border-radius:99px;border:2px solid transparent;background:#fff;font-weight:700} .bg-pl.on{border-color:#4b78d8;box-shadow:0 0 0 3px rgba(75,120,216,.18)} .bg-pl small{display:block;font-weight:500;color:#667391;font-size:11.5px;line-height:1.3}
.bg-over{padding:12px;border-radius:12px;background:#ecf9f1;border:1px solid #b7e3c7;margin:8px 0;font-weight:700} .bg-over.lose{background:#fff1f1;border-color:#efc2c2} .bg-over.draw{background:#f3f6fb;border-color:#d4dcec}
.bg-tut{border:1px solid var(--line);border-radius:14px;padding:12px;background:#fff} .bg-tut h4{margin:8px 0;font-size:16px} .bg-tutx{line-height:1.55} .bg-tutx p{margin:6px 0} .bg-tutx ul{margin:6px 0;padding-left:20px}
.bg-demo{margin:10px 0;display:flex;justify-content:center;overflow:auto} .bg-dots{display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin:8px 0} .bg-dot{width:22px;height:22px;border-radius:50%;border:2px solid #b8c3da;background:#fff;padding:0;position:relative}
.bg-dot::after{content:"";position:absolute;inset:-12px} .bg-dot.on{background:#14213d;border-color:#14213d}
.bg-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0} .bg-tabs .bg-btn{flex:1 1 120px}
.bg-tbl{width:100%;border-collapse:collapse;font-size:13px} .bg-tbl th,.bg-tbl td{padding:6px 6px;border-bottom:1px solid #edf0f6;text-align:center} .bg-tbl td:nth-child(2),.bg-tbl th:nth-child(2){text-align:left} .bg-tbl tr.q td{background:#f1faf4;font-weight:700}
.bg-wrap{overflow-x:auto} .bg-hist{max-height:150px;overflow:auto;font-size:12.5px;line-height:1.7;color:#334;padding:6px 8px;background:#f7f9fc;border-radius:10px;border:1px solid #e3e9f4}
#fun .bg .bg-btn{min-height:44px;white-space:normal} #fun .bg .bg-dot{min-height:22px;height:22px;padding:0}   /* trang chính đặt #fun button{min-height:40px}: nâng độ ưu tiên để nút luôn ≥ 44px */
.bg-btn{white-space:normal}
@media (max-width:700px){.bg-btn{padding:8px 11px}.bg-tbl{font-size:12px}}
`;
  (function injectCss() { if (typeof document === 'undefined' || !document.head) return; if (document.getElementById('bg-css')) return; const st = document.createElement('style'); st.id = 'bg-css'; st.textContent = BG.css; document.head.appendChild(st); })();
  root.BG = BG; if (typeof module !== 'undefined' && module.exports) module.exports = BG;
})(typeof window !== 'undefined' ? window : globalThis);
