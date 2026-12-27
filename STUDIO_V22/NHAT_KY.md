# Nhật ký tiếp tục công việc

## Mốc bàn giao 26/12/2026

| Bước | Đã thực hiện | Giới hạn |
|---|---|---|
| 01 | Đọc hai tài liệu đội và đối chiếu PDF 08/12 cùng phụ lục 24 mục, chọn mốc dự kiến Hậu Giang. | Chưa xác nhận luật đúng vòng tại địa điểm. |
| 02 | Đọc V22 b2fa3f6 và tài liệu kỹ thuật dẫn chiếu. Tách P16 khỏi P17-D. | Chưa có dữ liệu hình học P17-D đầy đủ trong V22. |
| 03 | Tính lại bao, khối lượng, tải tĩnh, băng, tầm cờ, trục tời và răng cóc. | Kết luận sàng lọc, chưa đo trên robot. |
| 04 | Lập timeline, 6 thẻ việc, 43 bài kiểm, danh mục 45 món, 24 mục tự kiểm và biểu ghi thử. | Chưa viết mã, không thay đổi GitHub, không mở khóa leo. |

**Phiên tiếp theo T00** — Xác nhận HEAD, nguồn hình học và hạn vòng loại. Cho phép song song khảo sát tầm cờ, phương chiều băng và đường tải tời. Chưa cho phép động cơ chạy. Chưa duyệt chế tạo hoặc thi đấu.

## Mẫu nối tiếp sau từng bước

Sao chép mục dưới vào nhật ký của bản làm việc, không xóa lịch sử. Mỗi lần dừng ghi đường dẫn đủ tìm từ gốc repo.

- Ngày giờ, mã phiên, người thực hiện, nhánh, SHA trước/sau, phiên bản thiết bị và luật
- Mã K, mục tiêu, phản ví dụ, số ban đầu, giả thiết và biến vừa đổi
- Tệp sửa, lệnh đã chạy, số mẫu, kết quả, đơn vị, độ không đảm bảo, đường dẫn log/ảnh và mã kiểm
- Ảnh hưởng khối lượng, CG, tải caster, bao, điện, đường bóng, điều khiển và nguy cơ mới
- PASS-SỐ / ĐẠT THỬ / FAIL / BLOCKED, người kiểm, lý do và điều kiện mở lại
- Việc tiếp theo cụ thể, lệnh kiểm kế tiếp, tệp phải đọc và điểm phục hồi khi hết phiên

---

## Checkpoint 2026-12-25 · Triển khai số T00–T11 từ repo thingbot-v22 (main @ cc7ede27)

- **Người thực hiện:** Kỹ sư tích hợp (Google AI Studio Build · không dùng Antigravity)
- **Nguồn gốc:** `https://github.com/ltliem89/thingbot-v22`, nhánh `main`, HEAD `cc7ede272610824cb81472d2422df6618a4929c9`. `SHA256SUMS.txt` gốc giữ nguyên 17/17 khớp. `public/repo/model.json` giữ chỉ đọc (SHA256 `e1ea2aca7c55e06dc10778376eece576a1cc2f34cc41fbe65793b059f3a89a3a`).
- **Tệp đã tạo/cập nhật:**
  - `src/domain/revisions.ts` (T00: kiểm schema, tách partial-16 / P17-D / V22-CANDIDATE, danh mục V01–V14)
  - `src/domain/rules.ts` (T01: bộ chấm thuần FANROC 08/12/2026, ca A1–A8 + pha trận + R07 ±25 mm)
  - `src/scene/field.ts` (T01: sân 2400×2400 mm, 4 núi A–D phân tầng 15/50/95/130/160 mm + lỗ cờ Ø45, 2 ô cam, vùng nạp, 2 xà chéo Đất 430 / Nước 870 mm, hàm dịch R07)
  - `src/domain/mechanics.ts` (T02: bao gập/mở, CG, caster Ø56, lún EVA 2 mm, biên coupon E07a)
  - `src/domain/control.ts` (T03: máy trạng thái PS2 µs nguyên, sửa dứt điểm ramp M1/M2 độc lập, deadband hysteresis không đảo dấu, creep ≤0,15 sau trộn & ramp, timeout >150 ms STOP_LATCH, **khóa cứng leo Đất khi Nước ≠ PASS**)
  - `src/domain/drive.ts` (T04: động học vi sai, cung quay 90°=201,06 mm, phanh 86,4 mm, mô-men, dời tải 5,43 đpt)
  - `src/domain/transmission.ts` (T05: giải chính xác 8 nhánh GT2 bước 2 mm, sửa `paddlePoseV22` cho C=220,000 mm / 36T:36T / đai 512, kiểm liên tục nối, nén con lăn, phát hiện m0,6 đụng ổ 625ZZ)
  - `src/domain/ballsAndChute.ts` (T06: khay FIFO 2×4 từ chối quả thứ 9, khe cửa S3=45 mm, 4 đích xả S1 + sai số ±2°→±2,5°=7,85 mm @ R180)
  - `src/domain/flagArm.ts` (T07: chứng minh tay cờ P16 thiếu ≥114,54 mm nếu lỗ sâu 200 mm; khung hình bình hành giữ cờ thẳng 0°)
  - `src/domain/winch.ts` (T08: tải tời 20→80 & 20→60, tụt cóc 18T 2,62→1,31 mm với 2 lẫy lệch nửa bước, chồng ống 60 mm @260, mô-men lệch tâm, quét xà R07, khóa leo Đất)
  - `src/domain/candidateV22.ts` (T09: tạo `V22-CANDIDATE` tách biệt khỏi `partial-16`, **phát hiện giao thoa AABB thật**: dời caster Ø56 vào X=±116 cạ vách `A01L`/`A01R` tại X=±100!)
  - `src/domain/acceptance.ts` (T09–T11: bảng 43 phép kiểm K01–K43 trung thực, `realStatus = 43/43 BLOCKED`)
  - `src/domain/matchSim.ts` (T10–T11: ngân sách 165 s, Median & P90 dùng `ceil(0,9n)` với DNF=`+∞`)
  - `src/components/V22View.tsx` + `src/App.tsx` + `src/scene/loadPartial16.ts` + `src/components/Viewport3D.tsx`
  - `tests/v22.test.ts` (18/18 ca kiểm tự động T00–T11)
- **Phát hiện P0 quan trọng mới:**
  - `V22-CANDIDATE` khi dời caster `Ø56` vào `X=±116` (lọt bao 288 mm) bị **giao thoa với vách gầm `A01L/A01R` tại `X=±100`** (`K09`, `K34` = FAIL). Phải khoét/dời vách gầm hoặc đo keepout thật của caster trước khi in.
- **Trạng thái nghiệm thu:**
  - Phần số (`PASS-SỐ`): K01, K03, K04, K07, K08, K12, K13, K15–K20, K24–K26, K30, K32, K36, K38.
  - Phần số (`FAIL`): K02 (BOM lệch), K05 (Z=296>292), K06 (mass TB1 vượt 2.400 g), K09/K34 (caster Ø56 cạ A01L/R), K10 (E07a biên 0,30 mm), K29 (tay cờ thiếu ≥114,54 mm), K31 (TT chưa đạt dự trữ ×2).
  - Phần vật lý / đo thật (`ĐẠT THỬ`): **0/43** — **43/43 `BLOCKED`** (chưa có kit/cân/bench/sân/BTC). Nước vẫn `FAIL` → khóa cứng leo Đất.
- **Điểm tiếp tục:** Xử lý 2 va chạm `CENV1↔A01L` / `CENV2↔A01R` (T02/T09), sửa biên rãnh E07a (≥2,0 mm), hợp nhất BOM_45 trước khi in mặt 1 & đặt kit; chạy bench vật lý theo `STUDIO_V22/phien/B–F`.

---

## Checkpoint 2026-12-25 (bổ sung) · Kiểm toán chi tiết rời/dư/sai nguyên lý & Dựng mô hình V22 Sạch

- **Phát hiện kiểm toán trên `public/repo/model.json` (`partial-16`, 345 chi tiết):**
  - Chi tiết rác / giả / trùng khít: `FAST1–6` (cục vít giả, `FAST6` bay cách vỏ 8,25 mm), `CENV1/2` (0 g), `CAB1D` (0 g), 27 cặp trùng tâm 0,0 mm (đế pin đè cell, vòng bi đè trục đặc, chốt đè tay).
  - 7 cụm lơ lửng không nối (tol 1,5 mm): `PET1` (hở 5,35 mm), `WPBD1` (hở 7,40 mm), `FAST6` (hở 8,25 mm), `DEP_GBR` (hở 6,00 mm), `DEP_GBR2` (hở 4,00 mm), cụm `A09L/LB/LT` tách rời, `DRSH–WP2` (hở 14,50 mm).
  - Sai nguyên lý / vật lý ở bản cũ: băng cánh dùng bán kính 34T (10,823) thay vì 36T (11,459); con lăn thiếu đảo chiều (đẩy bóng ra thay vì kéo vào); tay cờ lật ngang cờ & thiếu `S2TIE` nối động; `S3` không có chu trình 2 ngón tuần tự; cáp tời đứng yên không quấn tang; caster không có càng xoay đứng và cạ vách `A01L/R` khi dời `X=±116`.
- **Đã triển khai `src/scene/buildV22Mechanical.ts` (đặt làm mặc định `V22 Sạch` trong `3D Studio`, giữ nguyên `Repo cũ (345)` để đối chứng):**
  - Dời 2 dầm chính gầm vào `X=±82 mm` (không cạ caster `Ø56` tại `X=±116`), caster có trục đứng + càng chữ U + trail 10 mm quay 360° thật.
  - 4 vòng đai GT2 **khép kín** (`ExtrudeGeometry`): `512` (`C=220,000`), `190` (`M3 48:20`), `200` (jack), `106` (`S1 25:20`), `194` (`S4 20:30`), `216` (`M4 20:80`).
  - Cặp bánh răng ngoài `m1,0 20T:28T` (`C=24,0 mm`, dư +8 mm cho ổ `625ZZ`) **đảo chiều con lăn quay đúng hướng kéo bóng vào (`-Z`)**.
  - `PET1`, khay `2×4` FIFO, `M3`, `S1`, `S3`, `S4`, `M4`, cột leo đều có giá đỡ/trục/vòng bi nối liền 0 hở.
  - Tay cờ hình bình hành giữ lá cờ **thẳng đứng 0°** mọi góc `0°..95°`.
  - Cửa `S3` 2 ngón tuần tự chạy chu trình **Xả 1 bóng** trực quan.
  - Trục tời `DRSH` liền suốt `X=-34..+64`, tang quay đồng bộ `80T`/`20T`/cóc `18T` **2 lẫy lệch nửa bước**, cáp 2 nhánh cập nhật chiều dài động theo hành trình `0..260 mm` (ống ngoài `380 mm` → chồng `120 mm`).
- **Lưu ý trung thực:** Đây là mô hình nguyên lý 3D **chưa phải CAD STEP xuất in**; các phép kiểm vật lý `43/43` vẫn giữ **BLOCKED** và khóa leo Đất (`Nước = FAIL`) vẫn giữ hiệu lực.

---

## Checkpoint 2026-12-25 (P0-01 → P0-04) · Sửa lỗi bố trí bánh xe & thiết kế lại cơ cấu cuốn bóng Ø40

- **Lỗi thật phát hiện trong `buildV22Mechanical.ts` trước khi sửa:**
  - **P0-01a:** TT vàng (`X∈[43,69]`) hở **11 mm** tới dầm khung (`X∈[80,84]`), thiếu gá bắt vít.
  - **P0-01b/c:** Trục `Ø5` thiếu bạc chặn trong (`X=±76`), ê-cu khóa ngoài (`X=±143,5`) và gối đỡ mặt bích ổ `625ZZ` (`X=±82`).
  - **P0-01d (NGHIÊM TRỌNG):** Thanh ngang caster `Box(268,6,36)` tại `Y=38` chắn ngang **100% miệng hút bóng (`X∈[-80,+80]`)**.
  - **P0-02a (NGHIÊM TRỌNG):** Dấu góc `plate.rotation.x` bị đảo (`+61,73°` thay vì căn hệ tọa độ cục bộ `rot.x = -28,271°`).
  - **P0-02b:** Thiếu tấm tựa bóng liên tục dọc dốc `61,73°` và nắp chắn trước giữ bóng Ø40.
  - **P0-02c (NGHIÊM TRỌNG):** Khi quét cực quanh `BSLO`, cánh gạt `r=48 mm` **đâm xuống âm sàn `Y=-5,7 mm`** và **đâm vào con lăn `Ø60` (`-3,7 mm`)**! Đã sửa còn **`rTip = 38,0 mm`** (vẫn giữ **59,6%** đường kính bóng Ø40, vượt tâm bóng; dư sàn **`+4,24 mm`**, dư con lăn **`+6,1 mm`**).
  - **P0-02d/e/f:** Dây đai tách ra `X=±89` ngoài vách (`X=±81..84`) có tai kẹp nối cánh gạt; máng chuyển tiếp cong dưới từ `PET1` (`Y=6,2, Z=92`) qua con lăn (khe `34,45 mm`, ép `5,55 mm`) lên dải đỡ giữa (`n=14,16`); phễu `2×4` nâng & căn lại `[260, -28] → [220, +78]` (**20,67°**, dư **`+7,7 mm`** trên nắp PET tại `s=205`).
- **Tệp đã sửa / thêm:** `src/domain/intakePhysics.ts`, `src/scene/buildV22Mechanical.ts`, `src/components/Viewport3D.tsx` (`Cắt dọc`, `Cắt ngang`, `Thả 1 bóng`, `Thả 8 bóng`), `tests/v22.test.ts` (thêm test P0-01 & P0-02 + quét 201 điểm liên tục).
- **Ghi chú trung thực:** Toàn bộ kiểm chứng hiện tại là **`PASS-SỐ` hình học / mô phỏng**. **43/43** bài kiểm vật lý trên phần cứng thật vẫn là **`BLOCKED`**; khóa leo Đất (`Nước = FAIL`) vẫn giữ nguyên. Chưa push lên GitHub vì môi trường không có quyền ghi/token GitHub.

---

## Checkpoint 2026-12-25 (R2) · Thiết kế lại toàn diện hệ thống thu – nâng – chứa – cấp – thả bóng Ø40

- **SPACE AUDIT (trích trực tiếp từ `buildV22Mechanical.ts`):**
  - Khoang trước dưới (`Y=120`) chỉ còn sâu **34 mm** phía trước nắp nghiêng PET (`Z≤46 mm`) → **KHÔNG khả dụng** cho bóng Ø40.
  - Khay `2×4` phẳng cũ rộng **174 mm** ép thẳng vào cửa `S3` rộng **50 mm** không có phễu gom → tắc cầu 2–4 bóng.
  - Khoang khả dụng thực sự duy nhất chứa đủ 8 bóng tự trôi mà không thêm động cơ: `X∈[-68,+68], Y∈[204,302], Z∈[-32,+96]`.
- **So sánh & quyết định 3 phương án:**
  - **A (2×4 phẳng trên cao):** LOẠI (nguy cơ tắc cầu cao, không tự dồn 1 hàng vào `S3`).
  - **B (2 tầng trong thân):** LOẠI (tầng dưới sâu 34 mm < Ø40 và cần thêm cơ cấu nâng tầng).
  - **C (Đường dẫn 1 hàng zíc zắc dốc liên tục — Serpentine 8 slot):** **CHỌN** (rãnh **45 mm**, dốc **10,3°–19,6°**, khoảng cách tâm cặp bóng `≥42,94 mm`, hở nắp PET `≥8,5 mm`, đỉnh bóng `296 mm` — dư **186 mm** dưới trần `500 mm`, không cần thêm motor/servo).
- **S1 & S3:**
  - `S3`: Chu trình 7 bước 2 ngón tuần tự (`SAFE_IDLE → REAR_CLOSE_HOLD → ISOLATE_ONE → FRONT_OPEN → BALL_EXIT → FRONT_CLOSE → REAR_OPEN_ADVANCE`), **0 lần xả đôi trong 100 chu trình mô phỏng**; mất nguồn tự khóa 2 ngón & dừng băng.
  - `S1` (4 đích): sạch con lăn (`+45 mm`). **Cảnh báo thật:** ô `cam` (`-57,61°`, `v_exit = 1,05 m/s`, bay xa `111,9 mm`) và `R1` (`-48°`, `v_exit = 0,98 m/s`) có nguy cơ **nảy vọt đích**, cần gờ/tấm hãm tốc đầu máng.
- **Tệp đã sửa / thêm:** `src/domain/ballSystemR2.ts`, `src/scene/buildV22Mechanical.ts` (thay khay `2×4` bằng Serpentine 3 đoạn + overlay `SPACE AUDIT`, `Xuyên thân`, `Quỹ đạo`, `Va chạm`, 8 bóng màu theo ID chạy động thật), `src/components/Viewport3D.tsx`, `tests/v22.test.ts` (thêm 12 bài kiểm bắt buộc R2).
- **Ghi chú trung thực:** **11/12 PASS mô phỏng/hình học**, **T10 (thử kẹt thật 5 N tại S3) = `CHƯA THỬ VẬT LÝ`**, **43/43 kiểm phần cứng = `BLOCKED`**. Chưa push GitHub vì không có quyền ghi/token.

---

## Checkpoint 2026-12-25 (Cải tiến cuốn đồng nhất) · Đồng bộ tốc độ, kẹp tâm, phễu chữ V & khóa pha cánh gạt

- **4 lỗi gốc khiến lấy bóng thiếu đồng nhất (tìm trực tiếp từ mã nguồn):**
  1. **Lệch tốc độ nghiêm trọng:** `m1,0 20T:28T` với con lăn `Ø60` kéo bóng ở **`v_roller / v_belt = 1,870×`** (gần gấp đôi tốc độ băng) → dội, văng và dồn bóng tại `s=0`.
  2. **Lỗi kẹp hụt ở giữa (`X=0`):** Dải đỡ giữa cũ rộng `40 mm` (`X∈[-20,+20]`), trong khi cánh gạt tách ra `X∈[±24..±76]` → **bóng Ø40 nằm giữa lọt qua khe trống 4 mm mỗi bên không chạm cánh gạt!** Ngược lại bóng lệch `X=±50` lại mất tấm tựa phía sau.
  3. **Thiếu phễu gom & thanh dẫn tâm:** Miệng rộng `160 mm` nhưng không có hàm chữ V trước con lăn, không có vách dẫn 45 mm trong thang nâng và không có gạt chéo vào `Slot 7`; quỹ đạo cũ tự trượt `x: k*24` ảo.
  4. **Lệch vận tốc theo đoạn & mất pha cánh gạt:** Tiến theo `du/dt` hằng gây giật tốc độ qua các mối nối, không khóa pha vào hốc cánh gạt cam `beltS`; ngoài ra `ballSystemR2.ts` có 2 sửa đổi hồi quy làm hỏng `Slot 5↔4` và điều kiện nạp buồng `S3`.
- **Giải pháp đã triển khai trực tiếp (không thêm motor/servo):**
  - Đổi cặp bánh răng đảo chiều sang **`m1,0 15T:35T`** (`C=25,000 mm`, dư `+9,0 mm` cho `625ZZ`, `jack=[95,712; 79,505]` giữ nguyên đai `GT2 200 20:20 C=80,000`) → **`v_roller / v_belt = 1,122×`** (kéo dương êm `+12,2%`, giảm từ `1,870×`).
  - Nâng tâm con lăn lên `Y=72,20 mm` (khe `36,00 mm`) → **độ ép đều `δ=4,00 mm`** (giảm từ `5,55 mm` quá cứng); thêm mũi vát `PET1` dẫn bóng mượt từ sàn.
  - Thu dải tựa giữa thành **sống lưng `14 mm` (`X∈[-7,+7]`)** + mở rộng **cánh gạt 2 má `X∈[±10..±76]` có gân tăng cứng** → ôm đối xứng cả 2 má bóng (`|X|∈[10..20]`, dây cung `34,6 mm = 86,6%`), vẫn dư `+4,24 mm` sàn và `+6,31 mm` con lăn.
  - Thêm **phễu gom chữ V phía trước (`X=±78 → ±22,5`, `Y=4..34`)**, **2 thanh định tâm 45 mm phía trên đầu cánh gạt (`n=40..56,5`)**, **máng chuyển tiếp cong tiếp tuyến Bezier** tại `s=0` và **vách gạt chéo thực vào `Slot 7 (44,276,-12)`**.
  - Chuyển sang tích phân **độ dài cung đều (mm/s)** và **khóa pha bóng liền mạch vào hốc cánh gạt cam (`psRel∈[-24..-12]` → `s_bóng=psRel+22 mm`)**; khôi phục `SERP_8_SLOTS[0..4]` (`d_min=42,95 mm`, `hở nắp=9,4 mm`, `dốc≥10,3°`) và điều kiện nạp buồng `S3`.
- **Tệp đã sửa:** `src/domain/intakePhysics.ts`, `src/domain/ballSystemR2.ts`, `src/scene/buildV22Mechanical.ts`, `src/components/Viewport3D.tsx`, `tests/v22.test.ts`.
- **Ghi chú trung thực:** Kiểm chứng bằng số/mô phỏng (`PASS-SỐ` / `PASS-HÌNH-HỌC` / `PASS-MÔ PHỎNG TIẾP XÚC`); **`T10` = `CHƯA THỬ VẬT LÝ`**, **`43/43` kiểm phần cứng thật = `BLOCKED`**, khóa leo Đất (`Nước = FAIL`) giữ nguyên.

---

## Checkpoint 2026-12-25 (P0 → P1 → P2) · Hốc bánh `X=±122` & Một đường bóng Ø40 liên tục `Pure-U`

- **Tài liệu đặc tả:** `public/assets/aistudio/V22_e541d5d8.md` (`public/repo/model.json` và `STUDIO_V22/SHA256SUMS.txt` giữ chỉ đọc nguyên vẹn).
- **Khắc phục triệt để 7 lỗi P0 (số trước → sau):**
  1. **Bao đai ốc / trục bánh:** `X=±128`, đai ốc `±143,5` dày 4 (**291 mm > 290**) → lồng bánh **`X=±122`** (`B=244`, tỉ số `244/256=0,953125`), trục dài `84 mm` (`±56..±140`), đai ốc `±137,5` (**279,0 mm**), vách hốc tháo được `|X|=143..145` (**290,0 mm**, hở đai ốc `+3,5 mm`), giảm cánh tay đòn `46→40 mm` (**−13,0% mô-men uốn**).
  2. **Giao thoa TT ↔ 2×18650:** Chồng `[11, 19,5, 35]` mm mỗi bên → dịch TT ra **`X=±60`** (`[47,73]`), pin `22×22×74` tại **`X=±29, Y=22, Z=−106`**. Kết quả: **TT↔pin = 0 (`+7 mm`)**, **pin↔cột = 0 (`+6 mm`)**, **pin↔M4 = 0 (`+12,37 mm`)**.
  3. **Sàn hữu ích trên hốc bánh:** `|X|=84..137, Z=−107..−33, Y_đáy=70` (`≥69,0 +1 mm`) → **7.844 mm² thô / 62,96 cm² ròng**.
  4. **Đáy cong đồng tâm Method A (triệt điểm kẹp):** Con lăn `Ø60` tại `[72,20; 94,905]`, đáy cong đồng tâm **`R66`** (tâm bóng **`R46`** đều `+46,000 mm`, khe `36,000 mm`, ép `δ=4,00 mm`), `jack=[93,338; 81,556]` (`BSLO=80,000`, `rol=25,000`). Quét cánh gạt `r=38`: hở sàn `+4,26 mm`, hở con lăn `+12,70 mm`.
  5. **Mép nắp trước & rãnh tai kẹp:** Thu hẹp nắp đơn làn **`X∈[−26,+26], s∈[18,0..205,0]`** (hở con lăn `+3,97 mm`, mở rộng không gian trên hốc bánh). Hạ dầm biên xuống **`n∈[−8,0..10,5]`**, mở hẳn khe tai kẹp **`n∈[11,0..22,0]`** (dư `+3,16 / +4,34 mm`).
  6. **So sánh phương án máng 8 bóng (`Helix` vs `Pure-U`):**
     - `2×4 phẳng` (cũ): **LOẠI** (tắc cầu cửa S3).
     - `2 tầng trong thân`: **LOẠI** (khe dưới 34 mm < Ø40, cần thêm động cơ).
     - `Helix 1 vòng trên hốc bánh`: **LOẠI** (bước cao 46 mm quá sát, dốc đáy `2,3°` gây kẹt, chạm nắp `−8,66 mm`).
     - **`Pure-U 1 hàng liên tục (+X)`**: **CHỌN** — `L=327,53 mm` (dư **`+30,03 mm`** @42,5 mm), dốc **`7,65°–15,35°`**, hở nắp **`+69,21 mm`**, hở dầm **`+13,85 mm`**, hở puly `BSHI` **`+2,55 mm`**, trượt 8 bóng **`d_min=41,61 mm`**, bao **`X∈[−25,5..143,7], Z∈[−109,5..117,4], Y_đỉnh=296,5`**, đối diện tay cờ (`X=−108`), chân cột tựa lên sàn hốc bánh trái (`X=+112, Y=70`).
  7. **Cửa `S3`, vật lý lăn & bảo toàn bóng:** Nâng tâm ngón mở lên **`Y_local=58,0`** (`đáy=44,0`, dư **`+2,5 mm`** trên đỉnh bóng `41,5`). Thay vận tốc hằng bằng gia tốc lăn thật bóng rỗng **`a = g(sin α − μ_r cos α)/(1 + 2/3)`**, đếm `dischargedTotal` **chỉ khi đuôi bóng rời máng (`z_local − 20 ≥ 180 mm`)**, giữ màu ID cố định, và kiểm soát **bất biến bảo toàn `Nhận = Trong xe + Ra máng + Trả lại`**.
- **P2 Công cụ kiểm tra 3D (`Viewport3D.tsx`):** Mặc định **trống `0/8`**, thêm **`+1 bước`**, **`Nạp thử 3`**, **`Mất điện`** (khóa 2 ngón S3, dừng băng, trọng lực vẫn tác động lên bóng đang lăn), góc nhìn **`Đáy`** & **`Trên 1→8`**, tách lệnh góc `S1` khỏi `Xả 1 (S3)` chống xả đôi.
- **Danh mục coupon in thử `256³` (chưa duyệt in hàng loạt):**
  1. Cụm hốc bánh trái/phải + đai ốc khóa `X=±122` (`≤100×80×80`).
  2. Máng cong đồng tâm Method A `R66` + gối con lăn `Ø60` + mũi vát `PET1`.
  3. Khúc cua `+Z` máng `Pure-U` kèm nắp gài PET trong suốt.
  4. Buồng cách ly `S3` 2 ngón (`z_local=36/87`, khe `45 mm`, hành trình mở `Y=58`).
- **Trạng thái trung thực:** **23/23 bộ test số PASS** (`PASS-SỐ` / `PASS-HÌNH-HỌC` / `PASS-MÔ PHỎNG TIẾP XÚC`), **`T10` = `CHƯA THỬ VẬT LÝ`**, **`43/43` bài kiểm vật lý = `BLOCKED`**, **`Nước = FAIL` → khóa cứng leo Đất**. Không tự push `main`.

---

## Checkpoint 2026-12-25 (P3) · Kiểm tra lưới tam giác 3D độc lập & thiết kế lại 3 cụm (Miệng thu / Đỉnh chuyển tiếp / Buồng nhả S3)

- **Phạm vi:** Giữ nguyên máng **Pure-U 1 làn**, hốc bánh `X=±122`, `M1–M4`, `S1–S5`, tay cờ `X=−108`, chốt xoay `S1` khóa tại `(0, 190, 90)`, khóa leo Đất (`Nước = FAIL`), `public/repo/model.json` & `STUDIO_V22/SHA256SUMS.txt` chỉ đọc. Không push `main`.
- **Thay đổi kỹ thuật chính:**
  1. **Miệng thu & đáy cong:** Cắt khoang hở mặt sàn trước `chassis_deck_front_left/right` (`X∈[−32,+32]`), thu thanh cứng lõi con lăn vào trong `Ø40` (`38 mm`), vát phẳng `intake_lead_in` (`[106; 2,75]`), nối khít `intake_comb` (`Z=61..96`), tăng mật độ cung đáy đồng tâm `R66` lên 48 đoạn (`inner face ≥ 66,0 mm`).
  2. **Đỉnh chuyển tiếp & Pure-U C1:** Đổi đường `Pure-U` sang nối tiếp tuyến chính xác **C1** (`line 68 + arc R46,5 + line 33 + arc R35`, `Y: 314→219`, `L=317,9 mm`, dư `+20,4 mm` @ `42,5 mm`, dốc `7,5°–25,8°`, `d_pair=40,71 mm`, `hở nắp=+3,59 mm`, bao `X∈[−25,5..140]`, `Z∈[−111,5..67,1]`, `Y_đỉnh=334`). Mở họng nạp đầu máng (`pure_u_rear_wall` từ `arc=0`, sàn+vách trước+nắp PET từ `arc=28 mm`), bỏ uốn sin `14 mm` ở đỉnh thang thay bằng cung Bezier mượt, dựng nắp cong trên (`+24,75 mm`) và dốc tựa (`−22,0 mm`) không lật pháp tuyến. Thu hẹp cánh gạt 2 má `X=±[10..24]` + thanh kéo thấp `n≤17,5`. Dời puly/cáp tời sang `X=−20, Z=−106` (hở `≥23,11 mm` với mọi `mastExt = 0..260 mm`). Dời gân nắp trên xuống `s=160`.
  3. **Buồng nhả S3 & máng S1:** Bỏ hoàn toàn teleport `ISOLATE_ONE`; thêm cầu nối tĩnh `+Z` (`Z=42→85`), chốt chặn cầu `s3_bridge_stop` dày `2,0 mm` tại `Z=63,0` (mặt sau `62,0` chạm tiếp tuyến bóng chờ `Z=42`), tách trục thép `S1` thành 2 nửa trục `X=±[30..102]` (mở thoáng 100% mặt sàn `X∈[−26,5..+26,5]`), căn mặt trên `chute_floor` đúng `localY=0,0`. Bổ sung khóa chờ góc `S1` ổn định (`≤0,5°` trong `0,15 s`), khóa thanh trượt `S1` khi đang chuyển/xả, khóa bóng sau khi bóng trước đang qua cầu (`minBallPair ≥ 40,72 mm` khi xả 8 bóng), kẹp độ cao bóng `≥` mặt sàn nghiêng `S1` ở mọi góc xả, và bảo vệ chống kẹp ngón khi mất nguồn.
  4. **Viewport3D & đặt tên mesh:** Gán `mesh.name` ổn định cho toàn bộ chi tiết chuyển động/dẫn bóng. Không chặn tích phân vật lý khi `isSoftwareGl` bật; hợp nhất hàng đợi `Nạp 1 / Nạp thử 3 / Nạp 8` (chỉ giảm hàng đợi khi `spawnBall().accepted === true`).
- **Đối chứng lưới tam giác 3D độc lập (trước `hits_17ee3ff8.json` → sau):**
  - `khung.2`: `17,06 mm (−2,94)` → **sạch (≥ 20,00 mm)**.
  - `kho.0`: `0,20 mm (−19,80)` → **≥ 19,70 mm** (mép ngoài).
  - `thu.2`: `0,13 mm (−19,87)` → **sạch (≥ 20,00 mm)**.
  - `thu.4`: `0,48 mm (−19,52)` → **sạch (≥ 20,00 mm)**.
  - `leo.21` (cáp tời `0..260 mm`): `16,66 mm (−3,34)` → **≥ 23,11 mm (+3,11 mm)**.
  - Cánh nâng động: `2,96 mm (−17,04)` → **sạch (≥ 20,00 mm)**.
  - `kho.22`: `17,20 mm (−2,80)` → **sạch (≥ 20,00 mm)**.
  - `xả.0.1` (S1 −19°): `10,76 mm (−9,24)` → **sạch ở cả −57,61° / −48° / −19° / −6°**.
  - Trục thép xuyên sàn S1: `18,14 mm (−1,86)` → **đã tách 2 nửa trục, sạch (≥ 20,00 mm)**.
  - Dịch chuyển tức thời `ISOLATE_ONE`: `66,61 / 251,02 mm` → **0 teleport (`≤ 15,0 mm`/bước `20 ms`)**.
  - Va chạm giữa 8 bóng đồng thời khi xả qua cầu: `30,01 mm` → **`40,72 mm` (+0,72 mm)**.
- **Trạng thái trung thực:** Kiểm chứng hiện tại là **`PASS-SỐ` / `PASS-HÌNH-HỌC` / `PASS-MÔ PHỎNG TIẾP XÚC`**. **`T10` = `CHƯA THỬ VẬT LÝ`**, **`43/43` bài kiểm phần cứng = `BLOCKED`**, **`Nước = FAIL` → khóa cứng leo Đất**.

---

## Checkpoint 2026-12-26 · Nâng thang nâng `GT2-608` (`C=268 mm, 66°`), dốc răng lược & hộc hứng kín đỉnh chuyển tiếp vào `Pure-U`

- **Vấn đề vật lý gốc do người dùng phát hiện:**
  - `"Nó chỗ vô lí khi truyền bóng dưới lên làm sao vào máng chữ u trên được?"` và `"hiện tại không có chỗ chứa bóng ở trên, bóng lên bị rớt"`.
  - Nguyên nhân thật: Thang nâng cũ `GT2-512` (`C=220 mm`, `α=61,73°`, `BSHI=[236; −84,2]`) có đỉnh bóng thấp hơn miệng `Pure-U` (`Y=314`) tới **44–62 mm**, và đáy `pure_u_trough` bắt đầu ở `arc=28 mm` để hở miệng bên dưới đỉnh băng khiến bóng không thể vào được máng hoặc bị rơi tự do.
- **Giải pháp cơ khí đã triển khai (giữ nguyên `M1–M4`, `S1–S5`, `BSLO`, hốc bánh `X=±122`, tay cờ `X=−108`, chốt `S1 (190, 90)`, `transmission.ts` T05 chỉ đọc, `model.json` & `SHA256SUMS.txt` chỉ đọc):**
  1. **Nâng thang nâng lên dây kín chuẩn `GT2-608`:** `C=268,000 mm`, `α=66,0°`, **38 răng/cánh chính xác**, bước `76 mm`, `BSHI=[287,072; −89,005]`, `BSLO=[42,2415; 20,0]` (giữ nguyên). Con lăn `Ø60` tại `[72,20; 94,408]` (`nip=36,000 mm`, `δ=4,000 mm`), trục trung gian `jack=[93,541; 81,387]` (`BSLO=80,000`, `rol=25,000`), tỉ số `v_r/v_b=1,122×`. Nắp trước `s=23,0..244,0` (hở con lăn `+3,03 mm`).
  2. **Thanh kéo thấp & dốc răng lược (comb-plate ramp):** Giữ chiều dài đầu cánh gạt `rTip=38,0 mm` (hở sàn `BSLO` `+4,25 mm`, hở con lăn `+12,26 mm`), hạ thanh kéo nhôm ngoài xuống `n≤16,5` (dày `2,84 mm`). Dựng `intake_crest_ramp` rộng `16 mm` (`X∈[−8..+8]`, nằm lọt giữa 2 má cánh `±[10..24]`), offset `−23,8 mm` đẩy tâm bóng từ `r=34,16 → 49,5 mm` qua đỉnh `BSHI` lên đúng miệng `Pure-U`.
  3. **Hộc hứng kín ở đỉnh (xóa bỏ khoảng hở rơi bóng):** Bổ sung `intake_upper_canopy` (nắp cong trên `+24,75 mm`), `intake_crest_guide` (vách chặn sau `Z=−110,8`, rộng `53,5 mm` tại `X=−0,5`, hở cột leo `2,2 mm`), `upper_catch_left_wall` (vách bịt trái `X=−26,8`, hở má cánh `1,30 mm`), `upper_catch_side_floor` (sàn chuyển tiếp bên phải `X=26,8`, `Y=312,75`, nghiêng `−3°` chồng khít `pure_u_trough` bắt đầu ở `arc=25,0 mm`), và `upper_catch_front_cheek` (`Z=−62,0`).
  4. **Liên tục `Pure-U` dốc xuống `S3`:** `Y: 336,57 → 252,00` (`L=315,99 mm`, dư `+18,49 mm` @ `42,5 mm`), dốc đơn điệu `3,03°–26,83°` (`≥ 2,1×` góc ma sát lăn `1,43°`), `bridgeWaitY=252,0` nối cầu nghiêng `41,8°` xuống chốt `S1 (190, 90)`. Siết neo cáp tời `pAnch.z = cableZ + 6` để giữ khoảng hở cáp tời `≥ 22,58 mm`.
- **Tệp đã sửa:** `src/domain/intakePhysics.ts`, `src/domain/ballSystemR2.ts`, `src/scene/buildV22Mechanical.ts`, `src/components/Viewport3D.tsx`, `tests/v22.test.ts` (cập nhật `P0-02` & `P1`, giữ nguyên `T05`).
- **Kết quả kiểm chứng độc lập (trước sửa va chạm cuối → sau sửa):**
  - `intake_crest_ramp` (đường tĩnh): `18,09` → `19,34` → **`20,03 mm`** @ `u=0,560` (sạch).
  - `upper_catch_side_floor` (đường tĩnh): `17,87` → `19,65` → **`20,20 mm`** @ `u=0,623` (sạch).
  - `upper_catch_left_wall` (cánh nâng quay `beltS=0..608`): `0,00` → **`1,30 mm`** @ `beltS=272` (sạch).
  - `winch_cable_3` (đường tĩnh): `21,14` → **`22,58 mm`** @ `u=0,573` (đạt `≥ 22,0 mm`).
  - `intake_crest_guide`: `20,62 mm` (tĩnh) / `0,20 mm` (cánh quay). `intake_upper_canopy`: `20,50 mm` (tĩnh) / `19,31 mm` (cánh quay). `pure_u_trough`: `19,78 mm` (tĩnh) / `0,07 mm` (cánh quay). `pure_u_rear_wall`: `19,82 mm` (tĩnh) / `0,25 mm` (cánh quay). `pure_u_lid`: `21,75 mm`.
  - Xả động `CROSSING_BRIDGE` / `DISCHARGING` (`S1 = −57,61° / −48° / −19° / −6°`): `chute_floor = 20,00 mm`, `s3_bridge_trough = 20,05 mm`, `s3_bridge_wall = 22,59 mm`; `S1 = +82°` gập: `38,31 mm`.
  - `auditIntakeUniformity()` 7/7 `true`, `auditP02ConveyorClearances()` 9/9 `true` (`hoodToHopperGapMm = 27,16 mm`), `auditSweptTrackCollisions()` 8/8 `true`.
  - **Bộ test `tests/v22.test.ts`: `25/25 PASS`** (kể cả `P3-3D`, `P3-S3`, `T05` gốc nguyên vẹn). **12/12 test bóng bắt buộc: 0 FAIL** (`T10 = CHƯA THỬ VẬT LÝ`).
- **Trạng thái trung thực:** Tất cả kiểm chứng hiện tại là **`PASS-SỐ` / `PASS-HÌNH-HỌC` / `PASS-MÔ PHỎNG TIẾP XÚC`**. **`T10 = CHƯA THỬ VẬT LÝ`**, **`43/43` kiểm phần cứng thật = `BLOCKED`**, **`Nước = FAIL` → khóa cứng leo Đất**. Không push lên `main`.

