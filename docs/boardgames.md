# Trò cờ trong Tiêu Dao Các: Caro Ryobi, Cờ Vua, Cờ Tướng (thư mục `boardgames/`)

Ba trò nằm ở tab Relax (ô trò chơi trong `fun.js`), **nạp theo yêu cầu**: chưa bấm vào trò thì không tải file nào của `boardgames/`.
`fun.js` nạp `core.js` rồi engine rồi giao diện (hằng `BGJS`, số `?v=` ở `BGV` trong fun.js – sửa file nào trong `boardgames/` thì đổi `BGV`).

## File
| File | Việc |
|---|---|
| `core.js` | Dùng chung: `BG.call` (gọi Apps Script, phát hiện máy chủ cũ), `BG.session` (hỏi phòng định kỳ), `BG.lobby` (sảnh phòng), `BG.tour` (đấu bảng, hàm thuần), `BG.tutorial` (hướng dẫn từng bước), `BG.pref` (cài đặt theo máy `npdBgUi@user`, KHÔNG đồng bộ), CSS chung |
| `chess-engine.js` | Cờ vua thuần (không DOM): luật đủ (nhập thành, bắt Tốt qua đường, phong cấp), SAN, FEN, kết thúc ván, AI alpha-beta |
| `xiangqi-engine.js` | Cờ tướng thuần: cung, cản chân Mã, cản mắt Tượng, Pháo, Tốt qua sông, hai Tướng đối mặt, hết nước đi = thua, AI |
| `caro-engine.js` | Caro tổng quát W×H, K quân liền, luật tùy chọn (đúng K, chặn 2 đầu, nước đầu giữa, chơi ngược, 2 nước/lượt, bàn cuộn), AI 3 mức, rút 2 tool khác nhau |
| `caro-tools.js` | 14 biểu tượng công cụ cầm tay (SVG tự vẽ, không phải logo hãng) làm quân cờ |
| `duel.js` | Khung dùng chung cho cờ vua / cờ tướng: menu, với máy, 2 người, phòng, hướng dẫn tương tác, vẽ bàn |
| `chess.js`, `xiangqi.js`, `caro.js` | Giao diện từng trò (quân cờ, hướng dẫn, riêng caro có đấu bảng; cờ vua / cờ tướng khai báo khối `skin` dùng ảnh) |
| `../assets/boardgames/*.webp`, `../tools/slice_boardgames.py` | Ảnh bàn + quân cờ vua / cờ tướng và công cụ cắt ảnh (xem mục dưới) |

Engine dùng được cả trong trình duyệt (`window.BGChess`…) lẫn Node (`module.exports`) nên kiểm thử không cần trình duyệt.

## Ảnh bàn và quân (cờ vua, cờ tướng) – `assets/boardgames/`
Cờ vua và cờ tướng dùng ảnh vẽ sẵn cho bàn và quân (28 file webp, ~250 KB, có kênh trong suốt): `chess_board`, `xq_board` (750×750), `chess_{w|b}{k|q|r|b|n|p}` (88×200, cùng một khung, đáy thẳng hàng nên Vua cao nhất), `xq_{r|b}{k|a|b|n|r|c|p}` (112×112, chữ Hán: 帥仕相傌俥炮兵 / 將士象馬車砲卒).
- Sinh bằng `python3 tools/slice_boardgames.py --chess-board … --chess-pieces … --xq-board … --xq-pieces …` (4 ảnh nền xanh #00FF00 1024×1024; khử nền, despill, bỏ dấu sao Gemini ở góc). Cần numpy, opencv-python-headless, pillow. Ảnh gốc không nằm trong repo. **Làm lại ảnh thì đổi `IMGV` trong `boardgames/duel.js`** (và `BGV` trong fun.js, `fun.js?v=` trong JLTN_WEBSITE.html).
- Khối `skin` trong `chess.js` / `xiangqi.js` khai báo: tên ảnh bàn, vùng ô cờ trong ảnh bàn (`grid`, tỉ lệ 0..1 đo từ ảnh: cờ vua 8×8 ô vuông; cờ tướng 9×10 **giao điểm** – cột cách 82,5 px, hàng cách 73,2 px trên ảnh 750 px), kích thước quân, hàm quân → tên ảnh. `duel.js` (`renderSkin`) đặt lưới ô trong suốt đè lên ảnh bàn nên chạm, chấm nước đi, ô chọn / nước vừa đi / chiếu dùng chung code với kiểu cũ.
- **Dự phòng:** `duel.js` tải trước TẤT CẢ ảnh; chỉ khi tải đủ mới dùng ảnh (`def._sk`). Một ảnh lỗi → cả trò quay về kiểu cũ (quân SVG / đĩa chữ vẽ bằng mã). Người chơi cũng tắt được ở menu (ô "Bàn và quân vẽ hình", `npdBgUi.<trò>.skin`).
- Cờ tướng chọn "chữ Việt" thì giữ ảnh bàn, quân vẽ bằng mã (ảnh quân chỉ có chữ Hán). Nhãn hàng / cột nằm ngoài ảnh bàn, căn theo giao điểm.
- Khi xoay bàn, ảnh bàn giữ nguyên (cả hai bàn đối xứng 180°; chữ 楚河 漢界 luôn đọc xuôi); chỉ quân và nhãn đổi chỗ.

## Chế độ chơi
- **Với máy** (Dễ / Vừa / Khó), **2 người chung máy** (cờ vua / cờ tướng có tùy chọn tự xoay bàn), **phòng online**, **hướng dẫn** (bàn ví dụ chạm được: chạm quân thấy ô đi được, chạm ô để thử đi).
- **Caro**: chọn số cột / hàng (3–30), số quân thắng K (3–10), 5 luật tùy chọn + 2 nước/lượt; 2 tool làm quân luôn KHÁC nhau (rút ngẫu nhiên hoặc tự chọn / giữ cặp).
- **Đấu bảng (chỉ caro)**: 3–16 đấu thủ (người hoặc máy), chia 1–4 bảng, vòng tròn tính điểm (thắng 3 / hòa 1), có thể vào loại trực tiếp (nhất bảng hoặc nhất–nhì). Lưu trên máy (`npdBgTour@user`, không đồng bộ).
- Kết quả thắng / thua / hòa (với máy và phòng online) ghi vào `npdFun.bg.<trò> = {w, l, d}` (chỉ thêm trường; `fun.js` ghi, đồng bộ cùng `npdFun`). Chơi 2 người chung máy và đấu bảng không ghi.
- Cờ tướng: quân hiện chữ Hán (帅 仕 相 马 车 炮 兵…) hoặc chữ Việt (tùy chọn trong menu, lưu theo máy). Luật lặp: lặp thế 3 lần hoặc 60 nước không ăn quân = hòa (không xét luật "chiếu liên tục" của thi đấu chuyên nghiệp).

## Phòng online (Code.gs `room_*`)
Phòng lưu trong CacheService (khóa `rm_<MÃ>`, chỉ mục `rm_idx`), hết hạn sau 6 giờ không ai động tới. Mã 4 ký tự. Mỗi người tối đa 3 phòng đang chờ.
Trình duyệt hỏi `room_get` kèm `rev` (không đổi thì máy chủ trả `same`) mỗi ~1,3 giây (2 giây khi chờ người, 5 giây khi tab ẩn).
Máy chủ **không bao giờ gửi tên đăng nhập**, chỉ tên hiển thị và `you` (vị trí của người gọi).

**Máy chủ kiểm:** đã đăng nhập, đúng người trong phòng, đúng lượt (kể cả 2 nước/lượt của caro), `g` (ván) và `seq` (số nước đã đi) khớp, dạng nước đi (caro: ô trong bàn và chưa có quân; cờ vua `e2e4` / `e7e8q`; cờ tướng `h3e3`, hàng 1–10), ván chưa kết thúc, cấu hình caro bị kẹp trong giới hạn, đầu hàng chỉ cho chính mình.
**Máy chủ KHÔNG kiểm luật cờ** (cờ vua / cờ tướng đi có hợp luật không, caro có đủ K chưa): hai trình duyệt tự kiểm bằng engine; trình duyệt thấy nước sai luật thì dừng ván và báo ("đối thủ gửi nước đi không hợp lệ"). Người gian lận chỉ làm hỏng ván của chính phòng đó, không ảnh hưởng dữ liệu tài khoản hay bảng xếp hạng (kết quả phòng online chỉ ghi vào dữ liệu cá nhân của mỗi người).
Kết thúc ván: người vừa đi nước cuối gửi kèm `res`; nếu thiếu thì bên kia tự báo lại (`room_end`).

Máy chủ cũ (chưa có `room_*`): web vẫn chạy, sảnh báo "Máy chủ chưa cập nhật Apps Script", chơi với máy / 2 người không ảnh hưởng. **Sau khi merge: copy `apps-script/Code.gs` sang Apps Script rồi Deploy → Manage deployments → Edit → New version.**

## Kiểm thử
- `node tools/test-boardgames.js`: engine (perft cờ vua / cờ tướng so với số chuẩn, luật, kết thúc ván, AI), đấu bảng, `room_*` bằng Code.gs thật (gas-mock), đủ 28 file ảnh webp đúng kích thước và có kênh trong suốt. Không cần trình duyệt.
- `node tools/test-boardgames-ui.js` (Chromium): chơi từng trò, hướng dẫn, phòng 2 trình duyệt, trang thật (ô trò chơi, ghi `npdFun.bg`, điện thoại dọc / ngang không tràn, nút ≥ 44px) và phần E (giao diện ảnh: quân không bị cắt, giao điểm cờ tướng trùng đường kẻ, tắt ảnh / ảnh lỗi thì quay về kiểu cũ, nút phong cấp có ảnh). `SHOTS=thư_mục` để lưu ảnh chụp, `PARTS=B` để chạy riêng một phần.

## Chưa làm / ghi chú
- Đấu bảng và loại trực tiếp chỉ có ở caro; cờ vua / cờ tướng chưa có.
- Chưa có đồng hồ cờ, xin hòa trong phòng, bình luận / xem lại ván.
- Phòng chỉ dùng được khi đã đăng nhập (cần token); phòng cũ tự biến mất sau 6 giờ.
