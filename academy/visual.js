/* Knowledge – lớp hiển thị trực quan (JS thuần, không phụ thuộc dữ liệu): hình minh họa poster, vòng tiến độ và các khối "mổ xẻ" khai báo trong JSON
   (basics[].visual = {type: tiles | compare | bars | formula | cycle | table, ...}). Mọi chuỗi đều được escape. */
(function () {
"use strict";
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
var rich = function (s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"); };
var num = function (x, d) { x = +x; return isFinite(x) ? x : d; };
var TONES = { ok: 1, warn: 1, bad: 1, info: 1 };
var tone = function (t) { return TONES[t] ? " t-" + t : ""; };
var color = function (c) { return /^#[0-9a-f]{6}$/i.test(c || "") ? ' style="--c:' + c + '"' : ""; };

/* Poster: vòng tròn trung tâm (biểu tượng) + 3 đường chú thích kiểu infographic dẫn tới thuật ngữ chính của module */
function art(h, icon, terms) {
  h = num(h, 200); terms = terms || [];
  var hs = function (d, s, l) { return "hsl(" + ((h + d + 360) % 360) + " " + s + "% " + l + "%)"; };
  var pins = [{ lx: 8, ly: 40, hx: 96, dx: 152, dy: 86, a: "start" }, { lx: 8, ly: 226, hx: 96, dx: 152, dy: 158, a: "start" }, { lx: 312, ly: 40, hx: 262, dx: 254, dy: 86, a: "end" }], g = "";
  terms.slice(0, 3).forEach(function (t, i) {
    var p = pins[i], lbl = String(t).toUpperCase().slice(0, 16);
    g += '<path d="M' + p.lx + " " + (p.ly + 6) + "H" + p.hx + "L" + p.dx + " " + p.dy + '" fill="none" stroke="#e0483e" stroke-width="1.2"/><circle cx="' + p.dx + '" cy="' + p.dy + '" r="3.6" fill="#e0483e"/><text x="' + p.lx + '" y="' + p.ly + '" text-anchor="' + p.a + '" class="pin">' + esc(lbl) + "</text>";
  });
  return '<svg class="art" viewBox="0 0 320 250" role="img" aria-hidden="true" focusable="false">' +
    '<circle cx="204" cy="124" r="100" fill="' + hs(0, 70, 86) + '"/><circle cx="268" cy="62" r="30" fill="' + hs(40, 80, 80) + '"/><circle cx="128" cy="204" r="22" fill="' + hs(-40, 70, 86) + '"/>' +
    '<circle cx="204" cy="124" r="112" fill="none" stroke="' + hs(0, 50, 55) + '" stroke-opacity=".45" stroke-dasharray="2 7" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="204" cy="124" r="60" fill="#fff" style="filter:drop-shadow(0 8px 14px rgba(20,33,61,.22))"/>' +
    '<text x="204" y="144" text-anchor="middle" font-size="58">' + esc(icon || "📘") + "</text>" + g + "</svg>";
}
/* Vòng tiến độ nhỏ */
function ring(pct, label) {
  pct = Math.max(0, Math.min(100, num(pct, 0)));
  return '<span class="ringp" style="--p:' + pct + '" role="img" aria-label="' + pct + '%"><b>' + esc(label == null ? pct + "%" : label) + "</b></span>";
}

/* ---- Khối trực quan ---- */
var V = {
  /* tiles: lưới ô có khóa lớn (chữ cái / số) + tiêu đề + mô tả; tone ok|warn|bad|info hoặc c = "#rrggbb" */
  tiles: function (v) {
    var n = (v.items || []).length, cols = Math.max(1, Math.min(num(v.cols, n <= 4 ? n : 4), 5));
    return '<div class="tiles" style="--cols:' + cols + '">' + (v.items || []).map(function (t, i) {
      return '<div class="tile' + tone(t.tone) + '"' + color(t.c) + "><i>" + esc(t.k != null ? t.k : i + 1) + "</i><b>" + esc(t.t) + "</b>" + (t.d ? "<span>" + esc(t.d) + "</span>" : "") + "</div>";
    }).join("") + "</div>";
  },
  /* compare: 2–3 cột so sánh */
  compare: function (v) {
    var cols = v.cols || [];
    return '<div class="cmp" style="--cols:' + Math.max(1, Math.min(cols.length, 3)) + '">' + cols.map(function (c) {
      return '<div class="cmpc' + tone(c.tone) + '"><h4>' + esc(c.h) + "</h4>" + (c.sub ? "<small>" + esc(c.sub) + "</small>" : "") + "<ul>" + (c.items || []).map(function (x) { return "<li>" + rich(x) + "</li>"; }).join("") + "</ul></div>";
    }).join("") + "</div>";
  },
  /* bars: cột so sánh, hl = cột nổi bật (đỏ), line = đường tham chiếu {v, l} */
  bars: function (v) {
    var it = v.items || [], max = Math.max.apply(null, it.map(function (x) { return num(x.v, 0); }).concat(num(v.line && v.line.v, 0), 1)) * 1.12, u = v.unit ? " " + v.unit : "";
    var fmt = function (x) { return String(x).replace(".", ","); };
    return '<figure class="bars">' + (v.title ? "<figcaption>" + esc(v.title) + "</figcaption>" : "") + '<div class="plot">' +
      (v.line ? '<div class="bline" style="bottom:' + (num(v.line.v, 0) / max * 100) + '%"><span>' + esc(v.line.l || "") + "</span></div>" : "") +
      it.map(function (x) { return '<div class="bc' + (x.hl ? " hl" : "") + '"><b>' + esc(fmt(x.v)) + esc(u) + '</b><i style="height:' + Math.max(2, num(x.v, 0) / max * 100) + '%"></i></div>'; }).join("") + '</div><div class="blab">' +
      it.map(function (x) { return "<span>" + esc(x.l) + "</span>"; }).join("") + "</div>" + (v.note ? "<small>" + rich(v.note) + "</small>" : "") + "</figure>";
  },
  /* formula: biểu thức lớn + chú giải biến + ví dụ tính */
  formula: function (v) {
    return '<div class="fm"><div class="fmx">' + esc(v.expr || "") + "</div>" + ((v.vars || []).length ? '<ul class="fmv">' + v.vars.map(function (x) { return "<li><b>" + esc(x[0]) + "</b> " + esc(x[1]) + "</li>"; }).join("") + "</ul>" : "") +
      (v.ex ? '<div class="fme"><em>Ví dụ</em> ' + rich(v.ex) + "</div>" : "") + "</div>";
  },
  /* cycle: vòng lặp 3–6 bước (PDCA…) */
  cycle: function (v) {
    var it = v.items || [], n = Math.max(it.length, 1), R = 66, cx = 100, cy = 100, nodes = "", arr = "";
    it.forEach(function (x, i) {
      var a = -Math.PI / 2 + i / n * 2 * Math.PI, am = -Math.PI / 2 + (i + .5) / n * 2 * Math.PI, px = cx + R * Math.cos(a), py = cy + R * Math.sin(a), mx = cx + R * Math.cos(am), my = cy + R * Math.sin(am), rot = am * 180 / Math.PI + 90;
      nodes += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="19" class="cn"/><text x="' + px.toFixed(1) + '" y="' + (py + 5).toFixed(1) + '" text-anchor="middle" class="ck">' + esc(x.k) + "</text>";
      arr += '<path d="M-5 -4 L5 0 L-5 4 Z" class="ca" transform="translate(' + mx.toFixed(1) + " " + my.toFixed(1) + ") rotate(" + rot.toFixed(0) + ')"/>';
    });
    return '<div class="cy"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="66" class="cr"/>' + arr + nodes + '</svg><ol>' + it.map(function (x) { return "<li><b>" + esc(x.k) + " · " + esc(x.t) + "</b><span>" + esc(x.d || "") + "</span></li>"; }).join("") + "</ol></div>";
  },
  /* table: bảng nhỏ, hl = chỉ số hàng nổi bật */
  table: function (v) {
    return '<div class="tbw"><table class="tb"><thead><tr>' + (v.head || []).map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      (v.rows || []).map(function (r, i) { return "<tr" + (i === v.hl ? ' class="hl"' : "") + ">" + r.map(function (c) { return "<td>" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
};
function visual(v) { return v && V[v.type] ? V[v.type](v) : ""; }
window.KV = { art: art, ring: ring, visual: visual };
})();
