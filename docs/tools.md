# Tools (kể cả Luyện Phỏng Vấn, Chuỗi Dung Sai)

Chuyển từ `CLAUDE.md` nguyên văn (chỉ đổi chỗ, không bỏ thông tin). Quy tắc bắt buộc vẫn ở `CLAUDE.md`. File liên quan: `JLTN_WEBSITE.html` (TOOLS / TOOL_RUN), `interview.js`, `tools/stackup.html`.

- Tools: danh sách bên trái (tìm kiếm, phím /) + vùng làm việc; TOOLS / TOOL_RUN; link thẳng #tool/<key> (toolHash).
  Đang mở 1 công cụ (máy tính): danh sách thu thành thanh biểu tượng 68px (.tl-app.rail, nút » / «, nhớ ở localStorage npdToolRail).
  Ô nhập / nút / tab dạng segmented dùng chung CSS "#tool .tl-main …".
  Cpk và Gage R&R có nút "Xuất báo cáo PDF" (tlReport: A4, thông tin rp_* tùy chọn, kết quả, biểu đồ SVG, số liệu, phương pháp, ô ký).
  Nhóm "a" (Riêng Admin) chỉ hiện khi Quyền thuộc TL_ADMIN (= ADMIN_ROLES của Code.gs): toolsVis() lọc TOOLS; #tool/<key> của
  người khác bị bỏ qua. Chỉ là ẩn giao diện – quyền thật kiểm tra ở Apps Script.
  "Luyện Phỏng Vấn" (key iv, `interview.js` → window.IVTool.html(), nút data-iv, CSS #iv-css tông sáng chàm / ngọc / cam) – chỉ
  HIỂN THỊ để học thuộc (chủ dự án không cần thu âm / luyện nói): 📖 Học thuộc (mặc định; cfg.view "one" từng câu – ← / → hoặc
  Trước / Tiếp, mở = đã xem read[id] – hoặc "all" cả danh sách 20 câu / lần; cfg.hide 0 tô sáng từ khóa kw, 1 che từ khóa thành ô
  bấm để hiện, 2 che đáp án (mờ) + gợi ý hook / kw; nút "Đã thuộc" = box ≥ 4), ôn thẻ Leitner (ô 1–5, ôn lại sau 1 / 2 / 4 / 7 / 15
  ngày, ô ≥ 4 = đã thuộc, Space lật, phím 1 / 2 / 3), thư viện (lọc nguồn / nhóm / mức / sao, ghi chú, Admin thêm / sửa / xóa câu),
  kiến thức, từ vựng (+ kiểm tra 10 từ, 🔊 máy đọc phát âm), khung & mẹo, Dữ liệu (kéo thả / chọn file .json → iv_save theo lô
  60 dòng, tải bản sao lưu). Sheet chưa có câu nào → chỉ hiện hướng dẫn nạp 3 bước.
  NỘI DUNG (câu trả lời theo CV) KHÔNG ở repo: tab "Phỏng vấn" của Sheet. File .json do Claude dựng từ tài liệu Word:
  {v, groups[{id, n, src}], cats[[id, icon, tên]], q[{id, src, g, lv 1–3, en, vi, ans[], key, hook, voc[[en, vi]], tip, kw[], short (số ý
  bản 30 giây), rel[], k[]}], k[{id, cat, n, en, what, why, how[], ex, pit[], kw[], qs[]}], voc[[en, vi, nhóm, [id câu]]], fw, std, tips{use, prep}}.
  Dòng Sheet: meta:groups, meta:extra (fw / std / tips), meta:voc:N (120 từ / dòng), q (id câu), k (id thẻ).
  Tiến độ npdIv@user {v:1, box, due (số ngày), seen, read:{id:ngày xem}, star[], notes, log:{ngày:số lượt}, cfg:{newDay, view, hide}}
  (sp / cfg.sec của bản có luyện nói: giữ nguyên, không dùng).
  "Chuỗi Dung Sai" (key stack) = trang riêng `tools/stackup.html` (QE Tolerance Stackup & Vector Chain Analyzer, JS thuần + Canvas 2D)
  nhúng bằng iframe .tl-fr (?embed=1&k=uKey("npdStack")); trang con gửi chiều cao qua postMessage {stackH}. Chuỗi kích thước
  {id, part, desc, nom, up, lo (có dấu), type plane / cyl / sph, hole, dia, dUp, dLo, dir ±1, on, bal} lưu localStorage theo khóa k
  (clean() kiểm tra dữ liệu, chỉ thêm trường). Bề mặt tròn: thêm vector Ø/2 (trục / cầu −, lỗ +). Worst-Case, RSS (σ = √Σ(T/3)²,
  Cpk, PPM), Monte Carlo 50 000 mẫu, Pareto % đóng góp (theo kích thước / Part). Bố cục: thanh kết quả (màu PASS / FAIL + KPI)
  → thanh thiết lập → [danh sách kích thước thu gọn, bấm dòng để mở (openId) | khung tab: Vector Loop, Tiếp xúc tròn – phẳng,
  Pareto & so sánh, Bản vẽ, 3D]. Nhiều bản vẽ (DWS, tối đa 8, mỗi bản gán 1 Part, xem 1 bản / so sánh cạnh nhau, pan-zoom riêng;
  ảnh hoặc PDF qua pdf.js 3.11.174 cdnjs; chỉ giữ trong phiên), bóng số d.bal {x, y, pg, dw: tên file}. Tab 3D: Three.js r128
  (cdnjs, tải khi mở tab) dựng từ chuỗi kích thước – hàng trên vector +, hàng dưới vector −, trụ / cầu theo Ø, khe hở / cấn tô
  màu, bản vẽ của Part treo trên khối của Part (không đọc hình học từ ảnh bản vẽ). Export PDF = window.print() với #report
  (kèm ảnh 3D + mọi bản vẽ), Lưu / Mở .json. window.stackDebug cho test.

- "Học Sử Dụng AI" (key ai, nhóm "l" Học tập, thư mục `ai-learning/`) – kiến thức AI chung cho người mới, không gắn với một nền tảng:
  `index.html` (trang riêng, JS thuần, 4 tab: Lộ trình học / Các nền tảng AI / Trình tạo prompt / Tiến độ; sáng / tối; nhúng bằng iframe .tl-fr
  `?k=uKey("npdAi")&embed=1&v=…`, khung cố định theo cửa sổ nên không còn báo chiều cao {stackH}),
  Giao diện: khi mở trong Tools, JLTN_WEBSITE bật `body.ai-full` (CSS cuối thẻ <style>) – ẩn menu trên / chân trang / tiêu đề trang / danh sách công cụ, iframe 100vw x 100vh;
  trong iframe: thanh trên cố định (tên + 4 tab + nút Sao chép link / Sáng-Tối / Toàn màn hình / Đóng), danh sách bài và nội dung bài cuộn riêng; điện thoại: danh sách bài là menu trượt (☰).
  Nút Đóng gửi postMessage {aiClose} → web chính bấm nút Đóng của khung công cụ (về danh sách công cụ). Toàn màn hình = Fullscreen API (iframe có allow="fullscreen"); iPhone không hỗ trợ thì ẩn nút.
  Màu: mỗi cấp một màu (.lv1 xanh dương, .lv2 tím, .lv3 cam: biến --lc / --lt / --lb), mỗi khối bài một màu (.blk.goal / body / ex / pit / src / quiz), mỗi nền tảng một màu nhận diện nhẹ (PLATFORMS[].color, không dùng logo);
  sáng / tối đều đạt tương phản chữ/nền >= 4.5 (kiểm tra lại khi đổi màu).
  `data-lessons.js` (AI_LEVELS, LESSONS {id, level 1–3, title, goal, content HTML, promptExample, pitfalls[], sources[], quiz[{q, options, answer, explain}], isFinalTest}),
  `data-platforms.js` (PLATFORMS, FEATURE_MAP). Sửa file .js → đổi `?v=` trong index.html (và `v=` trong TOOL_RUN.ai nếu sửa index.html).
  Tiến độ npdAi@user trong localStorage, ĐỒNG BỘ lên tab "AI_Progress" của Sheet (xem dưới): {v:1, passed:{id:true}, best:{id:%}, theme, last, at (ms, lúc sửa cuối), rs (ms, lúc Reset)}; lưu theo id bài, bài đã đạt giữ mãi
  (không đổi id đã phát hành); đạt >= 80% mở bài sau, thêm bài vào giữa không khóa lại người đã học. Chỉ thêm trường; đổi cấu trúc thì viết hàm nâng cấp.
  Bài học: cấp 1 (n1-01…05), cấp 2 (n2-01…06), cấp 3 (n3-01…06), mỗi cấp + bài kiểm tra tổng 10 câu (nX-final); nguồn dùng chung ở AI_SRC (chỉ trang chính thức / trang chủ). Nền tảng: 8 (PLATFORMS) + 9 tính năng (FEATURE_MAP + FEATURE_UPDATED; cột bảng lấy theo id trong PLATFORMS; ô bắt đầu bằng Không / Chưa / Đã ngừng hiện xám kèm —, phần trong ngoặc hiện chữ nhỏ; ô chưa chắc ghi "Kiểm tra lại"; ô tìm kiếm tìm cả tên, mô tả và nội dung ô).
  Tab Các nền tảng AI có khu "Tôi muốn làm gì? – Chọn AI theo việc" trên bảng tính năng: TASK_GUIDE (14 việc: id, icon, name, keywords[], picks[{platform = id trong PLATFORMS, level Rất hợp / Hợp / Dùng được, reason}], tips[], promptTemplate có chỗ trống [ … ], warning?) + TASK_WARNING (cảnh báo chung);
  ô tìm kiếm trên cùng lọc cả thẻ việc (name + keywords, không phân biệt dấu) lẫn bảng; "Chỉnh trong Trình tạo prompt" điền promptTemplate vào ô Nhiệm vụ. Cập nhật cùng FEATURE_MAP khi tính năng đổi. Link nguồn chưa kiểm tra được từ môi trường soạn.

## AIAG Core Tools Academy (key `acad`, nhóm "l" Học tập, thư mục `academy/`)
- Engine dùng chung: `academy/index.html` + `academy.js` + `academy.css` (JS thuần). Nhúng bằng iframe `?k=uKey("npdAcademy")&embed=1&v=…`, dùng lại `body.ai-full`
  (toàn khung) và postMessage {aiClose} như "Học Sử Dụng AI". Sửa .js/.css → đổi `?v=` trong index.html (và `v=` trong TOOL_RUN.acad).
- Nội dung: `academy/content/aiag/modules.json` {modules:[{id,file,title,icon,summary}]} + mỗi module một file JSON
  {id,title,edition,icon,basics[{heading,body,example}],quiz[{q,options,answer,explain}],advanced[{heading,body}],glossary[{en,vi,def}],sources[{title,url}]};
  trường tùy chọn `flow:[…]` vẽ sơ đồ chip ở tab Nền tảng. Thêm module = thêm file JSON + một dòng trong modules.json (không sửa code). body/example hỗ trợ **đậm** và xuống dòng.
- Tiến độ npdAcademy@user (localStorage, ĐỒNG BỘ tab "Cá nhân" của Sheet như npdIv: `save()` gọi `parent.npdPersonal(KEY)`; khóa npdAcademy nằm trong MINE ở sheets-bridge.js và MINE_KEYS ở Code.gs – Apps Script cũ chưa có khóa này thì chỉ lưu trên máy, đăng xuất không xóa; hai máy cùng đổi → giữ bản nhiều bước / huy hiệu hơn, bản kia ở `npdAcademy~bak@user`): {v:1, mods:{id:{basics,adv,best,badge}}, known:{"modId|term":true}, theme}. Quiz >= 80% → badge (giữ mãi). Không đổi id module đã phát hành.
- Nội dung diễn đạt lại, không chép nguyên văn manual AIAG; cần mở qua http(s) (fetch JSON không chạy với file://).
- Widget trong tab Nâng cao: mục `advanced[i].widget = {type, …}`; loại hiện có `ap` (tra Action Priority từ S/O/D; cấu hình `rules` [[sMin,sMax,oMin,oMax,dMin,dMax,"H|M|L"]] khớp đầu tiên thắng, `labels`, `note`). Bảng trong 02-fmea.json là xấp xỉ giáo khoa, CHƯA phải bảng AP chính thức: thay `rules` bằng bảng chính thức khi có. Thêm loại widget mới = thêm vào `WIDGETS` trong academy.js.
- Widget `grr` (kết luận từ %GR&R + ndc; cấu hình good/limit/ndcMin) trong 04-msa.json và `cpk` (Cp/Cpk hoặc Pp/Ppk từ USL, LSL, mean, sigma; cấu hình targets {within, overall}, marginal) trong 05-spc.json.
- Module 06-ppap, 07-related. `modules.json`: cờ `"core": true` đánh dấu 6 module Core Tools (01–06). Tab "Thi tổng": 30 câu ngẫu nhiên chia đều mọi module; huy hiệu vàng (P.exam.gold, giữ mãi) khi >= 80% và cả module `core` đều có huy hiệu bạc. Thứ tự đáp án được xáo khi hiển thị (quiz module và thi tổng); `answer` trong JSON là index theo thứ tự gốc.
- Rà soát 2026-11: đối chiếu nội dung Academy với nguồn AIAG (APQP 3rd 03/2024 tách Control Plan 1st thành manual riêng; Safe Launch có tiêu chí thoát; CQI-20 (2018) thay CQI-10). Tên chính xác giai đoạn 2–5 của APQP 3rd và bảng AP chính thức CHƯA đối chiếu được (cần manual): xem ghi chú trong 01-apqp / 02-fmea.
- Widget `ap`: luôn có nhãn cố định "Minh họa – không thay thế bảng AP chính thức…". Nếu tồn tại `academy/content/aiag/ap-table.csv` (cột `S_min,S_max,O_min,O_max,D_min,D_max,AP`, AP = H/M/L, có dòng tiêu đề; quy tắc khớp đầu tiên thắng) thì widget dùng bảng đó thay `rules` xấp xỉ trong 02-fmea.json; dòng sai bị bỏ qua, không có dòng hợp lệ thì quay về `rules`. Bảng AP chính thức có bản quyền AIAG-VDA: chỉ thêm file khi được phép.
- 01-apqp: 5 giai đoạn theo tên APQP 3rd (Plan and Define Program / Product Design and Development / Process Design and Development / Product and Process Validation / Feedback, Assessment and Corrective Action). 03-control-plan: tiêu chí thoát Safe Launch do khách hàng và tổ chức xác định, "90 ngày" chỉ là ví dụ.

- Đồng bộ tiến độ "Học Sử Dụng AI" theo tài khoản (`ai-learning/index.html`, module `Sync` cuối file; máy chủ `aiGet_` / `aiPut_` trong Code.gs):
  dùng đúng cơ chế web chính: iframe cùng origin gọi `parent.NPD.call("ai_get" | "ai_put")` (token của sheets-auth.js), Apps Script đọc / ghi tab `AI_Progress`
  (Username | ProgressJSON | UpdatedAt; tự tạo lần ghi đầu; mỗi tài khoản một dòng, Username lấy từ token; không nằm trong READ_TABS).
  Mở công cụ: ai_get → gộp với localStorage: bản có `at` mới hơn làm gốc, bản cũ chỉ BỔ SUNG bài đã đạt / điểm cao hơn (trừ khi bản mới hơn Reset sau đó: `rs`). Lưu: `save()` ghi localStorage ngay + đặt `at`,
  gửi Sheet sau 3 giây không sửa; cờ chưa gửi ở localStorage `<khóa>~dirty`; mất mạng / lỗi → thử lại khi `online`, mỗi 30 giây, backoff 5–120 giây, và khi ẩn / đóng trang (keepalive). Server từ chối bản cũ hơn (`stale`, trả bản đang lưu) → trang gộp rồi gửi lại.
  Góc trái dưới: "Đã lưu ☁️" / "Đang lưu..." / "Chỉ lưu trên máy này" (chạy riêng, chưa đăng nhập, mất mạng, hoặc Apps Script chưa cập nhật). Chỉ thêm trường `at`, `rs`; không đổi định dạng cũ.
  Đăng xuất (sheets-auth.js `logout`): trước khi hủy token gửi nốt tiến độ AI (công cụ đang mở: `window.npdAiFlush()` = `Sync.flush()`; đã đóng mà còn cờ `~dirty`: web chính gọi `ai_put`); sau đó `wipeLocal` xóa dữ liệu cá nhân trên máy NHƯNG giữ lại
  (1) khóa có cờ `~dirty` (chưa gửi được: mất mạng, Apps Script chưa cập nhật… – lần đăng nhập sau công cụ tự gộp và gửi) và (2) khóa chỉ lưu trên máy, chưa đồng bộ Sheet (`LOCAL_ONLY`: npdStack) hoặc máy chủ chưa hỗ trợ (`npdMineUnsupported`, vd. Apps Script cũ chưa có khóa npdAcademy). Trước đây mọi khóa `…@user` bị xóa nên đăng xuất ngay
  sau khi học (chưa tới 3 giây) hoặc khi máy chủ chưa cập nhật Apps Script là mất sạch tiến độ.
  Kiểm thử: `node tools/test-ai-sync.js` (2 trình duyệt cùng tài khoản + phần đăng xuất / đăng nhập lại; cần Playwright) và phần "Tiến độ AI" trong `node tools/test-auth.js`.

## Knowledge – Kho kiến thức QE (key `acad`, nhóm "l" Học tập, thư mục `academy/`; trước đây "AIAG Core Tools Academy")
- Gộp mọi bộ kiến thức thành một công cụ. `academy/content/index.json` liệt kê các bộ {id, title, icon, dir, desc}; mỗi bộ có `modules.json` {modules:[{id,file,title,icon,summary,core?}]} và mỗi module một file JSON
  (schema ở mục AIAG phía trên). Bộ hiện có: `aiag` (8 module), `qc` (QC, Sampling, AQL, 7 QC Tools), `lean` (Lean, 8 Wastes, 5S, Visual Management, Kaizen, Takt/Cycle/Lead Time, Bottleneck, Line Balancing, Standard Work, VSM, PDCA), `mat` (Gear, Barcode, Loctite).
- Thêm module = thêm file JSON + một dòng trong modules.json của bộ; thêm bộ = thư mục mới + một dòng trong index.json. id module phải duy nhất trên toàn Knowledge (tiến độ lưu theo id); không đổi id đã phát hành.
- Giao diện: tab "Kiến thức" có chip lọc theo bộ; Glossary và Flashcard lọc theo bộ / module; "Thi tổng" chọn bộ: tối đa 30 câu ngẫu nhiên từ các module của bộ, huy hiệu vàng khi >= 80% và các module `core` của bộ (không có cờ core: mọi module) đã có huy hiệu bạc.
- Tiến độ npdAcademy@user (không đổi khóa): thêm trường `exams:{idBộ:{best,gold}}`; huy hiệu vàng AIAG vẫn ở `exam` như cũ. Chỉ thêm trường.
- Nội dung diễn đạt lại để học (kiến thức nền, ví dụ tính toán, bảng AQL chỉ là ví dụ): luôn đối chiếu tiêu chuẩn / TDS / quy định công ty khi áp dụng.
- Giao diện trực quan (poster + trang "mổ xẻ", `academy/visual.js` + phần cuối `academy.css`): trang chủ là các carousel poster theo bộ (hoặc lưới khi lọc một bộ); mỗi poster có hình minh họa sinh bằng SVG (vòng tròn biểu tượng + 3 đường chú thích lấy từ 3 thuật ngữ đầu của glossary), màu theo bộ (`HUES` trong academy.js). Bấm poster: hình "bay" thành hero ở trang chi tiết (View Transitions API, tự bỏ qua nếu trình duyệt không hỗ trợ hoặc bật giảm chuyển động). Trang chi tiết: hero + nút tròn (Đã đọc, Quiz, Thẻ, Nâng cao) + sơ đồ bước (`flow`) + dải con số lớn (`facts`) + các phần nền tảng đánh số theo trục giữa (chú thích kiểu infographic) + dải #thuật ngữ (bấm để mở glossary).
- Khối trực quan khai báo trong JSON, không cần sửa code: module `facts: [{n, l}]` (con số lớn) và `basics[i].visual = {type, ...}` với `tiles` {items:[{k,t,d,tone|c}], cols}, `compare` {cols:[{h,sub,tone,items}]}, `bars` {title, unit, items:[{l,v,hl}], line:{v,l}, note}, `formula` {expr, vars:[[ký hiệu, nghĩa]], ex}, `cycle` {items:[{k,t,d}]}, `table` {head, rows, hl}. tone: ok | warn | bad | info. Mọi chuỗi được escape (`**đậm**` được hỗ trợ trong note / ex / items của compare).
- Tool "Học Sử Dụng AI" dùng cùng ngôn ngữ thiết kế: nền giấy, hero poster đầu mỗi bài (tái dùng `KV.art` của `academy/visual.js`, chú thích lấy từ 3 cụm in đậm đầu của bài), thẻ bo tròn.
- Kiểm thử: `node tools/test-knowledge.js` (dữ liệu JSON, mở mọi module ở 1280 / 390 / 320 px, tràn ngang, quiz 100%, thi tổng từng bộ, glossary, flashcard).
