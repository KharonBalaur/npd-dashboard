#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
slice_boardgames.py – tách 4 ảnh nền xanh #00FF00 (bàn + quân cờ vua, bàn + quân cờ tướng) thành webp trong suốt cho game.

Đầu vào : 4 ảnh 1024x1024 (đường dẫn truyền bằng tham số)
Đầu ra  : assets/boardgames/
            chess_board.webp   bàn cờ vua đã cắt khung (748x748)
            chess_{w|b}{k|q|r|b|n|p}.webp   12 quân, cùng khung 88x200, đáy căn thẳng hàng, đứng giữa (cùng tỉ lệ nên Vua cao nhất)
            xq_board.webp      bàn cờ tướng đã cắt khung (748x748)
            xq_{r|b}{k|a|b|n|r|c|p}.webp   14 quân, mỗi quân 112x112
          kèm in ra số đo (phần trăm) để dán vào boardgames/chess.js, xiangqi.js (khối `skin`).
Cần     : python3, numpy, opencv-python-headless, pillow (có webp).

  python tools/slice_boardgames.py --chess-board A.webp --chess-pieces B.webp --xq-board C.webp --xq-pieces D.webp

Khử nền: pixel nền xanh thuần (g vượt max(r,b) ~255) -> trong suốt; viền mềm tính alpha theo mức "xanh dư", khôi phục màu rồi despill
(g <= max(r,b)). Chỉ giữ các cụm liền nhau đủ lớn nên dấu sao Gemini ở góc dưới phải bị loại.
Sau khi chạy: đổi IMGV trong boardgames/duel.js (để trình duyệt không dùng ảnh cũ).
"""
import argparse
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

LO, HI = 40.0, 215.0            # "xanh dư" <= LO: giữ hẳn; >= HI: nền; giữa: alpha tuyến tính
ROOT = Path(__file__).resolve().parent.parent
# thứ tự quân trong ảnh (trái -> phải)
CHESS = 'kqrbnp'
XQ = 'kabnrcp'


def load(p):
    return np.array(Image.open(p).convert('RGB')).astype(np.float32)


def key(a):
    """a: HxWx3 float -> RGBA uint8, nền xanh trong suốt, đã despill."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    exc = g - np.maximum(r, b)
    alpha = np.clip((HI - exc) / (HI - LO), 0, 1)
    # khôi phục màu vật ở viền: p = alpha*o + (1-alpha)*bg(0,255,0)
    al = np.maximum(alpha, 1e-3)[..., None]
    bg = np.array([0, 255, 0], np.float32)
    o = (a - (1 - alpha)[..., None] * bg) / al
    o = np.clip(o, 0, 255)
    o[..., 1] = np.minimum(o[..., 1], np.maximum(o[..., 0], o[..., 2]))      # despill
    out = np.dstack([np.where(alpha[..., None] > 0.003, o, 0), alpha * 255]).astype(np.uint8)
    return out


def comps(rgba, min_area=300):
    """các cụm liền nhau của alpha>0 (bbox x, y, w, h, nhãn)."""
    m = (rgba[..., 3] > 8).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
    out = [(int(st[i][0]), int(st[i][1]), int(st[i][2]), int(st[i][3]), i) for i in range(1, n) if st[i][4] >= min_area]
    return out, lab


def only(rgba, lab, i):
    o = rgba.copy()
    o[lab != i, 3] = 0
    return o


def save(rgba, path, q=84):
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(path, 'WEBP', quality=q, method=6, alpha_quality=92)
    return path.stat().st_size


def board(src, out, name):
    rgba = key(load(src))
    cs, lab = comps(rgba, 100000)
    assert len(cs) == 1, f'{name}: cần đúng 1 cụm bàn cờ, thấy {len(cs)}'
    x, y, w, h, i = cs[0]
    rgba = only(rgba, lab, i)[y:y + h, x:x + w]
    sz = save(rgba, out / f'{name}.webp')
    print(f'{name}: gốc ({x},{y}) {w}x{h} -> {sz // 1024} KB')
    return x, y, w, h


def pieces(src, out, prefix, order, canvas, scale=None, rows=('w', 'b')):
    rgba = key(load(src))
    cs, lab = comps(rgba, 3000)
    cs.sort(key=lambda c: (c[1] + c[3] // 2))
    half = len(cs) // 2
    rowsets = [sorted(cs[:half], key=lambda c: c[0]), sorted(cs[half:], key=lambda c: c[0])]
    assert all(len(r) == len(order) for r in rowsets), f'{prefix}: mỗi hàng cần {len(order)} quân, thấy {[len(r) for r in rowsets]}'
    CW, CH = canvas
    tot = 0
    for side, rs in zip(rows, rowsets):
        for t, (x, y, w, h, i) in zip(order, rs):
            crop = only(rgba, lab, i)[y:y + h, x:x + w]
            if scale:                                                         # cờ vua: cùng một tỉ lệ cho cả 12 quân
                nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
                crop = cv2.resize(crop, (nw, nh), interpolation=cv2.INTER_AREA)
                canvas_img = np.zeros((CH, CW, 4), np.uint8)
                ox, oy = (CW - nw) // 2, CH - 2 - nh                          # đáy cách mép dưới 2 px
                canvas_img[oy:oy + nh, ox:ox + nw] = crop
            else:                                                             # cờ tướng: quân tròn -> thu về CWxCH
                canvas_img = cv2.resize(crop, (CW, CH), interpolation=cv2.INTER_AREA)
            tot += save(canvas_img, out / f'{prefix}_{side}{t}.webp')
    print(f'{prefix}: {len(order) * 2} quân -> {tot // 1024} KB')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--chess-board', required=True)
    ap.add_argument('--chess-pieces', required=True)
    ap.add_argument('--xq-board', required=True)
    ap.add_argument('--xq-pieces', required=True)
    ap.add_argument('--out', default=str(ROOT / 'assets' / 'boardgames'))
    a = ap.parse_args()
    out = Path(a.out)
    bx, by, bw, bh = board(a.chess_board, out, 'chess_board')
    board(a.xq_board, out, 'xq_board')
    pieces(a.chess_pieces, out, 'chess', CHESS, (88, 200), scale=0.6)
    pieces(a.xq_pieces, out, 'xq', XQ, (112, 112), rows=('r', 'b'))
    print('bàn:', bw, 'x', bh, '| thêm vào skin ở chess.js / xiangqi.js sau khi đo ô cờ (xem docs/boardgames.md)')


if __name__ == '__main__':
    sys.exit(main())
