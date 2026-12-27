export const REPO_INFO = {
  url: 'https://github.com/ltliem89/thingbot-3d-01',
  branch: 'main',
  commit: '5b06baa6a8bf19e81a79db83ca824850fa5fb4fe',
  commitShort: '5b06baa',
  handoffDir: 'handoff-gg-studio-2026-12-26/',
  baseline: 'P17-D',
  label: 'PARTIAL/DRAFT — SIM_UNCALIBRATED',
  partsCount: 362,
  foldedMm: '290 × 454 × 289 mm',
  openBudgetMm: '290 × 466 × 498 mm',
  massEstG: 2370.82,
  massTargetG: 2380,
  massHardCapG: 2400,
  cgMm: [0.19, 145.33, -27.94] as const,
  casterSimPct: '28,04% / 28,20%',
  waterStatus: 'FAIL (khóa leo Đất)',
  btcStatus: 'CHUA_GUI',
  driveStlZipSha256: '6b3d7b037a363c75a137d1313abfa9118fe9cbb31abd243f33f4b275efb966ea',
  driveP17dZipSha256: 'b207dcb1d8b8aec28d6d0e059e5e5240a169dbce0db955c1d1f44ab654150c0c',
  couponStepTgzSha256: 'ed04aae39989a5600b57ccd8b2f5e436e0a65ca949581812d52f20797180c987',
  cokhiZipSha256: '1409ef0f6b1ed5249dd23124cc33fa495c388d3ce43736490995cbd8934bd8c4',
};

export const MANIFEST_CHECKS = [
  { scope: 'Top-level handoff MANIFEST-SHA256.csv', result: '33 / 33 OK', note: '0 mismatch, 0 missing' },
  { scope: '04-coupon/COUPON-STEP.tgz (restore-base64.py)', result: '9 / 9 STEP OK', note: '165.954 bytes · SHA256 khớp' },
  { scope: '04-coupon metadata (README/phiếu đo/layout)', result: '8 / 8 OK', note: '14 STL nằm trên Drive (chưa kiểm trực tiếp)' },
  { scope: '02-sprint-tich-hop MANIFEST-SHA256.csv', result: '9 / 9 OK', note: 'Toàn bộ khớp SHA256' },
  { scope: '03-mua-kit MANIFEST-SHA256.txt', result: '2 / 2 OK', note: 'Khớp hash, nhưng nội dung lệch W09' },
  { scope: '06-san-pham-doi P17D_SPRINT_CO_KHI zip', result: '6 files OK', note: '36.471 bytes · TEST_ONLY' },
];

export type Severity = 'P0' | 'P1' | 'P2';

export interface AuditFinding {
  id: string;
  severity: Severity;
  area: string;
  title: string;
  location: string;
  evidence: string;
  impact: string;
  fix: string;
}

export const AUDIT_FINDINGS: AuditFinding[] = [
  {
    id: 'P0-01',
    severity: 'P0',
    area: 'Coupon STEP · E07a/Shim',
    title: 'Thành mép rãnh lỗ trên E07a và 3 shim chỉ dày 0,30 mm',
    location: '02-STEP/E07a_caster_gauge_37x32.step & E07_shim_0p5/1p0/1p5.step',
    evidence: 'VERTEX_POINT Y ∈ [-18,50; +18,50], cung rãnh tâm y=±16,00, r=2,20 → mép ngoài rãnh y=±18,20 → biên mép còn 18,50 − 18,20 = 0,30 mm (trục X còn 2,80 mm).',
    impact: 'Mỏng hơn 1 đường nhựa đầu in 0,4 mm: in bị thủng/rách mép ngay khi siết vít M4, sai kết quả fit mặt 1.',
    fix: 'Thu hẹp hành trình rãnh dọc Y còn ±10..±14 (biên 2,30 mm) hoặc chờ đo pitch thật của caster Đồ Sáng Tạo trước khi xuất lại STL.',
  },
  {
    id: 'P0-02',
    severity: 'P0',
    area: 'Firmware W08',
    title: 'M2 hoàn toàn không được ramp trong W08.step() (lệch 50× so với M1)',
    location: '05-w08-firmware/w08_firmware_skeleton.py (dòng gọi ramp)',
    evidence: 'Chỉ có m1=ramp(self.prev,m1,dt); self.prev=m1; chạy thử throttle=1,0 yaw=0,0 dt=0,01 cho ra {M1: 0,02, M2: 1}.',
    impact: 'Robot giật xoay đột ngột khi khởi hành hoặc đổi tay ga, có nguy cơ lật/trượt và sụt áp trên 2×18650.',
    fix: 'Tách self.prev_m1 và self.prev_m2, ramp độc lập cả M1 và M2; bổ sung unit test so sánh |M1−M2| khi yaw=0.',
  },
  {
    id: 'P0-03',
    severity: 'P0',
    area: 'Firmware W08',
    title: 'deadband() đảo dấu trong dải hysteresis & tham số active không được truyền',
    location: '05-w08-firmware/w08_firmware_skeleton.py (deadband)',
    evidence: 'deadband(+0,07, active=True) = −0,01087; deadband(−0,07, active=True) = +0,01087. Trong step() không truyền active nên hysteresis là mã chết.',
    impact: 'Nếu nối hysteresis vào firmware thật, cần lái gần biên 0,06–0,08 sẽ rung ngược chiều liên tục.',
    fix: 'Trong dải hysteresis dùng công thức scale theo ngưỡng d hoạt động (hoặc clamp ≥ 0 trước khi nhân dấu), lưu trạng thái active từng trục.',
  },
  {
    id: 'P0-04',
    severity: 'P0',
    area: 'Khối lượng · W09',
    title: 'Sai phép cộng TB1 và kết luận sai "2.418,28 g còn dưới cứng 2.400 g"',
    location: '02-sprint-tich-hop/04-W09-BOM-PARTMAP.md',
    evidence: 'Tài liệu ghi TB1 10→34,25 g (+24,25 g) đưa tổng 2.418,28 g "còn dưới cứng 2.400". Thực tế: 2.370,82 + 24,25 = 2.395,07 g (lệch 23,21 g), và 2.418,28 g VƯỢT trần 2.400 g tới +18,28 g.',
    impact: 'Rủi ro trượt cân inspection và dùng nhầm baseline mass cũ trong quyết định mua/in.',
    fix: 'Sửa lại bảng nhạy khối lượng theo P17-D (2.370,82 g), tách riêng kịch bản TB1 = 34,25 g → 2.395,07 g (chỉ dư 4,93 g so với trần cứng 2.400 g).',
  },
  {
    id: 'P0-05',
    severity: 'P0',
    area: 'Mua kit · W09 vs MUA-KIT',
    title: 'Giỏ mua MUA-KIT mâu thuẫn trực tiếp với quyết định KHÔNG MUA của W09',
    location: '03-mua-kit/MUA-KIT-45-MON.{md,csv} vs 02-sprint-tich-hop/04-W09-BOM-PARTMAP.{md,csv}',
    evidence: 'W09 ghi KHÔNG MUA: #21 idler (0), #22 m0.6 (0), #34 PLA (0). MUA-KIT vẫn đặt & tính tiền: #21 idler×4 (100.000 đ), #22 m0.6×2, #34 PLA×1. Đồng thời #19 thiếu đai GT2 200 mm cho jack 20:20; #20 W09 chỉ ghi 20T×3 (thực lắp M3+jack×2+S1+M4 = 5 cái) và thiếu puly 60T/80T cho tời M4; MUA-KIT thiếu 48T và 25T.',
    impact: 'Đặt sai hàng, thừa món cấm/bỏ, thiếu đúng puly 48T/25T/20T và đai 200 mm để dựng M3/jack/S1/tời.',
    fix: 'Hợp nhất một bảng đặt hàng duy nhất từ W09 sau khi chốt jack 20:20 (bổ sung đai 200, kiểm lại tổng 20T và 48T/25T/60T/80T) rồi mới checkout.',
  },
  {
    id: 'P0-06',
    severity: 'P0',
    area: 'Provenance P17-D',
    title: 'Thiếu file gốc model_p17d.json & bảng tính caster trong GitHub',
    location: 'handoff-gg-studio-2026-12-26/ (tham chiếu Drive ZIP b207dcb1…)',
    evidence: 'model_p17d.json (362 chi tiết), bảng tính cell caster 28,04/28,20% và ZIP 14 STL coupon (6b3d7b03…) đều nằm trên Drive, không có mặt trực tiếp trong repo GitHub này.',
    impact: 'Chưa thể kiểm toán độc lập trực tiếp từng tọa độ, mẫu số caster, khe hở min hay từng STL watertight từ commit 5b06baa.',
    fix: 'Đẩy snapshot model_p17d.json + script tính CG/caster (hoặc trích bảng CSV 362 dòng có hash) lên nhánh làm việc, không lấy partial-16 ở gốc repo thay thế.',
  },
  {
    id: 'P1-01',
    severity: 'P1',
    area: 'Firmware W08',
    title: 'int(dt*1000) cắt bỏ bước thời gian < 1 ms',
    location: '05-w08-firmware/w08_firmware_skeleton.py (neutral_ms)',
    evidence: 'Chạy 600 vòng lặp ở 2 kHz (dt=0,0005 s, tổng 300 ms) cho kết quả neutral_ms = 0 — không bao giờ ARM được.',
    impact: 'Khi port lên vòng lặp nhanh của MCU/ThingBot, bộ đếm neutral ≥300 ms bị kẹt 0 mãi mãi.',
    fix: 'Dùng số nguyên micro-giây (neutral_us += dt_us) hoặc dấu chấm động ms rồi so sánh >= 300.0.',
  },
  {
    id: 'P1-02',
    severity: 'P1',
    area: 'Coupon CAD · E02',
    title: 'E02 CAD sửa đã liền 1 khối nhưng khe gân giữa hẹp 0,5 mm và chỉ có 1 notch',
    location: '04-coupon/kiem-dinh/build_e02_cad.py & verify_independent_14voxel_8cad.json',
    evidence: 'Đã xác nhận E02_thingbot_tray_120x100_CAD.step là 1 solid / 1 closed shell (thay E02 voxel 5 khối rời). Tuy nhiên gân dọc x=±1,5 chỉ cách cửa sổ x=±2,0 đúng 0,5 mm; mới có 1 notch 20 mm ở thành +Y; E02 CAD chưa xuất hiện trong verify_independent_14voxel_8cad.json.',
    impact: 'Rủi ro mép gân mỏng dễ nứt khi tháo support/siết mạch; cần xác nhận lại hướng cổng USB/servo/PS2 khi có ThingBot thật.',
    fix: 'Thu hẹp cửa sổ x từ [2,40] thành [4,40] (biên 2,5 mm tới gân), bổ sung verification JSON cho đúng file E02_CAD.stl.',
  },
  {
    id: 'P1-03',
    severity: 'P1',
    area: 'W05 · S1 Backlash',
    title: 'Sai số lặp góc máng S1 chưa ghi bán kính R và bỏ qua hệ số truyền 25:20',
    location: '02-sprint-tich-hop/03-W05-DUONG-BONG.md',
    evidence: 'Tài liệu ghi ±2° → lệch 6,3 mm. Với tỉ số 25:20, servo ±2° tương ứng máng ±2,5°: tại R=144 mm lệch 6,28 mm, nhưng tại R=180 mm lệch tới 7,85 mm.',
    impact: 'Đánh giá sai biên lọt bóng vào rãnh mục tiêu nếu tay đòn máng thực tế dài >144 mm.',
    fix: 'Ghi rõ R tay đòn máng S1 và chốt công thức sai số Δs = R · (2° · 25/20) · π/180.',
  },
  {
    id: 'P1-04',
    severity: 'P1',
    area: 'Xung đột tài liệu nội bộ',
    title: 'Lệch thông số giữa gói Con 5 (TEST_ONLY) và gói tích hợp W04/W09',
    location: '06-san-pham-doi/P17D_SPRINT_CO_KHI_20261226_TEST_ONLY.zip/00_README_SPRINT_P17D.md',
    evidence: 'Con 5 ghi caster guard Ø42 (so với keepout P17-D Ø56), tời M4 GT2 20:60 (MUA-KIT ghi chính 20:80, dự phòng 20:60); README coupon yêu cầu in đo bằng PLA nhưng W09 cấm mua PLA.',
    impact: 'Dễ chọn nhầm linh kiện hoặc cấu hình khi đặt in/mua.',
    fix: 'Ghi một bảng Single Source of Truth khóa rõ guard Ø42 vs keepout Ø56, M4 20:60 vs 20:80, và 1 cuộn PLA nhỏ riêng cho coupon hay chuyển hẳn PETG.',
  },
  {
    id: 'P2-01',
    severity: 'P2',
    area: 'Phiếu đo coupon',
    title: 'E01 mô tả "slot Ø4,4 tại (±11,±12)" chưa ghi rõ chiều dài rãnh 12,4 mm',
    location: '04-coupon/phieu-do/PHIEU-DO-COUPON-26-12.md',
    evidence: 'Trong E01_caster_bridge_mount.step, 4 rãnh chạy từ y=±8 đến ±16 (tâm ±12, hành trình tâm 8 mm, chiều dài tổng 12,4 mm).',
    impact: 'Người đo có thể nhầm là lỗ tròn đơn Ø4,4 mm, đo sai biên.',
    fix: 'Cập nhật bảng danh nghĩa thành "rãnh dài 4,4×12,4 mm tại x=±11, y=±8..±16".',
  },
  {
    id: 'P2-02',
    severity: 'P2',
    area: 'Spare qty drift',
    title: 'Lệch số lượng dự phòng ngoài xe giữa W09 và MUA-KIT',
    location: '04-W09-BOM-PARTMAP.csv vs MUA-KIT-45-MON.csv',
    evidence: '#07 dây servo (dp 1 vs 2), #24 insert M3 (20+10 vs 50), #33 PETG (1 kg vs 2 kg), #40 bóng bàn (16+4 vs 20+5), #44 strap (2+1 vs 4+1).',
    impact: 'Lệch dự toán ngân sách mua kit và sổ theo dõi khối lượng dự phòng ngoài xe.',
    fix: 'Chốt một cột SL mua duy nhất trước khi thanh toán; giữ rõ cột "lắp trên xe" tách biệt "dự phòng ngoài xe".',
  },
];

export interface BomMismatch {
  id: number;
  name: string;
  w09Decision: string;
  muaQty: string;
  w09Detail: string;
  muaDetail: string;
  status: 'CONFLICT' | 'MISSING' | 'DRIFT';
}

export const BOM_MISMATCHES: BomMismatch[] = [
  { id: 19, name: 'Dây đai GT2 bản 6 mm', w09Decision: 'MUA NGAY', muaQty: '3', w09Detail: '190 + 512 + 106 (thiếu 200)', muaDetail: '2 lắp + 1 dự phòng (chưa ghi cỡ)', status: 'MISSING' },
  { id: 20, name: 'Puly GT2 đai 6 lỗ 5 mm', w09Decision: 'MUA NGAY', muaQty: '8', w09Detail: '48×1, 36×2, 20×3, 25×1 (thiếu 20T & 60/80T)', muaDetail: '20/36/80T + 60T (thiếu 48T & 25T)', status: 'MISSING' },
  { id: 21, name: 'Idler GT2 trơn có vòng bi', w09Decision: 'KHÔNG MUA', muaQty: '4', w09Detail: '0 (rãnh chỉnh đủ)', muaDetail: '4 × 25.000 = 100.000 đ', status: 'CONFLICT' },
  { id: 22, name: 'Bánh răng m0,6 20T/28T', w09Decision: 'KHÔNG MUA', muaQty: '2', w09Detail: '0 (thay jack 20:20)', muaDetail: '2 (BLOCKED đối chiếu OD)', status: 'CONFLICT' },
  { id: 34, name: 'Nhựa in PLA 1,75 mm', w09Decision: 'KHÔNG MUA', muaQty: '1', w09Detail: '0 cuộn bắt buộc', muaDetail: '1 cuộn 1 kg (README coupon dùng PLA)', status: 'CONFLICT' },
  { id: 7, name: 'Dây nối dài servo 3 pin', w09Decision: 'MUA NGAY', muaQty: '7', w09Detail: '5 lắp + 1 dp = 6', muaDetail: '5 lắp + 2 dp = 7', status: 'DRIFT' },
  { id: 24, name: 'Insert nhiệt ren M3×5×4', w09Decision: 'MUA NGAY', muaQty: '50', w09Detail: '20 lắp + 10 dp = 30', muaDetail: '50 cái', status: 'DRIFT' },
  { id: 33, name: 'Nhựa in PETG 1,75 mm', w09Decision: 'MUA NGAY', muaQty: '2', w09Detail: '1 kg', muaDetail: '2 cuộn × 1 kg', status: 'DRIFT' },
  { id: 40, name: 'Bóng bàn Ø40 mm', w09Decision: 'MUA NGAY', muaQty: '25', w09Detail: '16 lắp + 4 dp = 20', muaDetail: '20 + 5 dp = 25', status: 'DRIFT' },
  { id: 44, name: 'Dây đai Velcro/strap pin', w09Decision: 'MUA NGAY', muaQty: '5', w09Detail: '2 lắp + 1 dp = 3', muaDetail: '4 + 1 dp = 5', status: 'DRIFT' },
];

export interface GapBucket {
  category: 'Vật lí' | 'BTC / Luật' | 'Dữ liệu số';
  items: { title: string; reopenCondition: string }[];
}

export const UNRESOLVED_GAPS: GapBucket[] = [
  {
    category: 'Vật lí',
    items: [
      { title: 'Chưa in coupon P17-E thật (22 thân / 3 mặt 256×256)', reopenCondition: 'Sửa xong biên 0,30 mm E07a/shim, có máy in/nhựa, đo thước kẹp ≤0,05 mm & cân ≤0,1 g.' },
      { title: 'Chưa mua/nhận kit (ThingBot, PS2, 18650, TT 1:120, caster Đồ Sáng Tạo)', reopenCondition: 'Chốt bảng đặt hàng W09/MUA-KIT, kiểm tồn live, địa chỉ/thanh toán.' },
      { title: 'Chưa bench điện W03 (rail servo, pinout PS2, dòng M1–M4, sụt áp/reset)', reopenCondition: 'Đủ phiếu raw 68 trường + oscilloscope/đồng hồ dòng + giới hạn pin thấp.' },
      { title: 'Chưa bench M3 / thu / xả / S1 / S3 / tời / fixture leo Đất', reopenCondition: '30 lượt M3 ≥0,20 m/s (trung vị ≥0,22), 20 lượt thu 8 trung vị ≤13 s, xả ≥98/100.' },
      { title: 'Chưa cân 4 điểm & đo trail/pitch/caster thật (0 và 8 bóng)', reopenCondition: 'Cân thật ≤2.400 g cứng, caster 28–30%, trái/phải 48–52%.' },
    ],
  },
  {
    category: 'BTC / Luật',
    items: [
      { title: 'Gói câu hỏi BTC 7 nhóm vẫn CHUA_GUI', reopenCondition: 'Liêm điền người nhận/kênh/người gửi và xác nhận gửi 1 lần duy nhất.' },
      { title: 'Chưa rõ tiết diện xà, độ sâu rãnh, hộp phân phối, rail servo/pin thấp', reopenCondition: 'Văn bản trả lời BTC / Luật V4 gốc / phiếu inspection 24 mục.' },
      { title: 'Chưa rõ ngoại lệ cờ trong bao gập/mở & quyền mang/thay dự phòng', reopenCondition: 'Xác nhận bằng văn bản BTC; hiện áp dụng phương án bảo thủ (tính hết vào bao, phụ = 0).' },
    ],
  },
  {
    category: 'Dữ liệu số',
    items: [
      { title: 'Thiếu model_p17d.json (362 chi tiết) và bảng tính caster gốc trên GitHub', reopenCondition: 'Tải từ Drive ZIP b207dcb1… để kiểm chứng trực tiếp CG [0,19; 145,33; −27,94] và 28,04/28,20%.' },
      { title: 'Chưa kiểm trực tiếp 14 STL coupon trên Drive', reopenCondition: 'Truy cập Drive ZIP 6b3d7b03… (4.415.130 bytes) để đối chiếu từng STL với STEP.' },
      { title: 'Chưa có mapping đầy đủ E03/E04/E05, BOM cắt trục & STL toàn robot P17-D', reopenCondition: 'Hoàn thành coupon mặt 1–3 và bench W03 trước khi sinh STL toàn robot.' },
    ],
  },
];

export const CASTER_QUARANTINE = [
  { rev: 'partial-8 (hết hiệu lực)', value: '27,7%', status: 'QUARANTINE', note: 'Không trộn với P17-D' },
  { rev: 'partial-10 (hết hiệu lực)', value: '28,27% / 28,40%', status: 'QUARANTINE', note: 'Lịch sử trên repo cũ' },
  { rev: 'P17-D (hiện hành · SIM)', value: '28,04% / 28,20%', status: 'SIM_UNCALIBRATED', note: 'Biên trên 28% chỉ 0,04 / 0,20 đpt — chưa phải cân/tải thật, chưa có bảng tính gốc trên GitHub' },
];

export const COUPON_LAYOUT = {
  bed: [256, 256] as const,
  margin: 8,
  gap: 6,
  solidVolCm3: 169.366,
  filamentEstG: '84–126 g (chuẩn bị ≥150 g)',
  plate1: [
    { part: 'E01b_keepout_ring_D56#1', kind: 'E01b', x: 8, y: 8, w: 62, h: 62, z: 6, rot: 0 },
    { part: 'E01b_keepout_ring_D56#2', kind: 'E01b', x: 76, y: 8, w: 62, h: 62, z: 6, rot: 0 },
    { part: 'E01_caster_bridge_mount#1', kind: 'E01', x: 144, y: 8, w: 38, h: 44, z: 12, rot: 0 },
    { part: 'E01_caster_bridge_mount#2', kind: 'E01', x: 188, y: 8, w: 38, h: 44, z: 12, rot: 0 },
    { part: 'E05_mast_foot_L#1', kind: 'E05', x: 8, y: 76, w: 40, h: 40, z: 10, rot: 0 },
    { part: 'E05_mast_foot_L#2 (mirror)', kind: 'E05', x: 54, y: 76, w: 40, h: 40, z: 10, rot: 0 },
    { part: 'E07a_caster_gauge_37x32#1', kind: 'E07a', x: 100, y: 76, w: 32, h: 37, z: 3, rot: 0 },
    { part: 'E07a_caster_gauge_37x32#2', kind: 'E07a', x: 138, y: 76, w: 32, h: 37, z: 3, rot: 0 },
    { part: 'E07_shim_0p5#1', kind: 'E07', x: 176, y: 76, w: 32, h: 37, z: 0.5, rot: 0 },
    { part: 'E07_shim_0p5#2', kind: 'E07', x: 214, y: 76, w: 32, h: 37, z: 0.5, rot: 0 },
    { part: 'E07_shim_1p0#1', kind: 'E07', x: 8, y: 122, w: 32, h: 37, z: 1.0, rot: 0 },
    { part: 'E07_shim_1p0#2', kind: 'E07', x: 46, y: 122, w: 32, h: 37, z: 1.0, rot: 0 },
    { part: 'E07_shim_1p5#1', kind: 'E07', x: 84, y: 122, w: 32, h: 37, z: 1.5, rot: 0 },
    { part: 'E07_shim_1p5#2', kind: 'E07', x: 122, y: 122, w: 32, h: 37, z: 1.5, rot: 0 },
  ],
  plate2: [
    { part: 'E02_thingbot_tray_120x100_CAD#1', kind: 'E02', x: 8, y: 8, w: 120, h: 100, z: 15, rot: 0 },
    { part: 'E03_switch_plate_rail#1', kind: 'E03', x: 134, y: 8, w: 80, h: 61, z: 9, rot: 0 },
    { part: 'E04_rail_bridge_L#1 (no support)', kind: 'E04', x: 220, y: 8, w: 16, h: 140, z: 13.5, rot: 90 },
    { part: 'E04_rail_bridge_L#2 (mirror+support)', kind: 'E04', x: 8, y: 154, w: 140, h: 16, z: 13.5, rot: 0 },
  ],
  plate3: [
    { part: 'E06a_duct_WIRE2_mock#1', kind: 'E06', x: 8, y: 8, w: 111, h: 91, z: 15, rot: 0 },
    { part: 'E06c_duct_WIRE6_mock#1', kind: 'E06', x: 125, y: 8, w: 101, h: 81, z: 15, rot: 0 },
    { part: 'E06b_duct_WIRE4_mock#1', kind: 'E06', x: 8, y: 105, w: 86, h: 86, z: 15, rot: 0 },
    { part: 'E06d_duct_WIRE7_mock#1', kind: 'E06', x: 100, y: 105, w: 96, h: 76, z: 15, rot: 0 },
  ],
};

export const FULL_VIETNAMESE_REPORT = `BÁO CÁO KỸ SƯ TRƯỞNG — THINGBOT HG-1 (BASELINE P17-D)
Repo: https://github.com/ltliem89/thingbot-3d-01 | main | commit 5b06baa6a8bf19e81a79db83ca824850fa5fb4fe
Nhãn bắt buộc: PARTIAL/DRAFT — SIM_UNCALIBRATED | Nước FAIL → khóa leo Đất | Chưa qua G1 | Chưa hợp lệ thi.

1. CÁI MỚI ĐÃ KIỂM / LÀM ĐƯỢC (KÈM BẰNG CHỨNG SỐ/FILE/HASH)
- Toàn vẹn bàn giao: 33/33 file trong handoff-gg-studio-2026-12-26/MANIFEST-SHA256.csv khớp SHA256 (0 lệch, 0 thiếu); 9/9 file 02-sprint-tich-hop khớp; 2/2 file 03-mua-kit khớp.
- Khôi phục base64 bằng restore-base64.py:
  * 04-coupon/COUPON-STEP.tgz: 165.954 bytes, SHA256 ed04aae39989a5600b57ccd8b2f5e436e0a65ca949581812d52f20797180c987 (9/9 STEP khớp manifest).
  * 06-san-pham-doi/P17D_SPRINT_CO_KHI_20261226_TEST_ONLY.zip: 36.471 bytes, SHA256 1409ef0f6b1ed5249dd23124cc33fa495c388d3ce43736490995cbd8934bd8c4 (6 file OK).
- Kiểm hình học 9 STEP (đọc trực tiếp MANIFOLD_SOLID_BREP / CLOSED_SHELL / VERTEX_POINT):
  * E02_thingbot_tray_120x100_CAD.step: 1 solid, 1 closed shell, 58 faces, 12 cyl, 120×100×15 mm — XÁC NHẬN thay thế E02 voxel (5 khối rời, boss lơ lửng). Tuyệt đối KHÔNG in E02 voxel.
  * Layout 3 mặt 256×256 mm (lề 8, khe 6): mặt 1 = 14 thân, mặt 2 = 4 thân, mặt 3 = 4 thân → tổng 22 thân, 0 tràn, 0 chồng, 0 khe < 6 mm. Thể tích đặc tổng 169,366 cm³ (PLA ước 84–126 g; chuẩn bị ≥150 g).
- Kiểm toán W04/W05 độc lập bằng Python:
  * M3 48:20 đai 190 → C = 60,342 mm (doc 60,34), wrap nhỏ 163,0° (9,1 răng ăn khớp). Tại TT 60/70/76,4/83 rpm → v = 0,173 / 0,202 / 0,220 / 0,239 m/s; T_trục = 0,0347 N·m, F = 3,03 N.
  * Băng cánh 36:36 đai 512 → C = 220,000 mm chính xác (đai 516 → 222 mm, 258 răng, cấm).
  * Jack con lăn 20:20 đai 200 → C = 80,000 mm chính xác.
  * S1 25:20 đai 106 → C = 30,458 mm (doc 30,46); dự phòng 20:16 đai 96 → C = 29,973 mm (doc 29,97). Servo 111,69° → máng 139,61°. Mô-men yêu cầu (0,0638+0,00477)×1,25/0,8×2 = 0,2143 N·m (khớp 0,214).
  * Khay 2×4 FIFO: 3×44+40 = 172 mm × (52+40) = 92 mm; khe cửa S3 = 51−6 = 45 mm; T_S3 = 5×0,008/0,7 = 0,0571 N·m.
- Chạy test W08 gốc: 34/34 PASS, nhưng đã chứng minh 3 lỗi logic thật nằm ngoài bộ test (mục 2).
- Tiểu tổng giá đơn vị trong MUA-KIT-45-MON.csv: 2.346.000 đ (khớp tài liệu).

2. LỖI P0 / P1 / P2 (VỊ TRÍ, HẬU QUẢ, CÁCH SỬA)
- [P0-01] E07a_caster_gauge_37x32.step & E07_shim_0p5/1p0/1p5.step: Y ∈ [-18,5; +18,5], rãnh cung tâm y=±16,0 r=2,2 → biên mép chỉ còn 0,30 mm (nhỏ hơn 1 đường nhựa 0,4 mm). Hậu quả: in rách/thủng mép khi siết vít M4. Sửa: thu hẹp rãnh Y còn ±10..±14 (biên 2,30 mm) hoặc chờ đo pitch thật caster trước khi xuất lại STL.
- [P0-02] 05-w08-firmware/w08_firmware_skeleton.py: M2 không được ramp — throttle=1,0, dt=0,01 cho {M1: 0,02, M2: 1}. Hậu quả: giật xoay đột ngột khi khởi hành. Sửa: ramp độc lập M1/M2 bằng prev_m1/prev_m2.
- [P0-03] w08_firmware_skeleton.py: deadband(+0,07, active=True) = −0,01087 (đảo dấu trong dải hysteresis) và step() không truyền active. Hậu quả: rung ngược chiều quanh biên 0,06–0,08. Sửa: scale theo ngưỡng d đang hoạt động, lưu active từng trục.
- [P0-04] 02-sprint-tich-hop/04-W09-BOM-PARTMAP.md: ghi TB1 10→34,25 g đưa tổng 2.418,28 g "còn dưới cứng 2.400". Thực tế: 2.418,28 VƯỢT trần 2.400 (+18,28 g), và 2.370,82+24,25 = 2.395,07 g (lệch 23,21 g). Sửa: tách đúng ledger P17-D (dư 4,93 g ở kịch bản TB1=34,25 g).
- [P0-05] MUA-KIT-45-MON vs W09: W09 cấm mua #21 idler, #22 m0.6, #34 PLA nhưng MUA-KIT vẫn đặt & tính tiền (#21×4 = 100.000 đ, #22×2, #34×1); #19 thiếu đai 200 mm cho jack; #20 W09 thiếu số lượng 20T (cần 5 lắp thay vì 3) và thiếu 60/80T cho tời, còn MUA-KIT thiếu 48T/25T. Sửa: hợp nhất 1 bảng mua duy nhất trước checkout.
- [P0-06] Thiếu model_p17d.json (362 ct) và bảng tính caster gốc trên GitHub (đang nằm trên Drive b207dcb1…). Hậu quả: chưa kiểm độc lập trực tiếp CG/caster/khe min từ raw data. Sửa: đẩy trích xuất dữ liệu gốc kèm hash.
- [P1-01] w08_firmware_skeleton.py: int(dt*1000) cắt bỏ dt=0,0005 s (600 bước = 300 ms → neutral_ms = 0). Sửa: tích lũy micro-giây nguyên.
- [P1-02] build_e02_cad.py: gân x=±1,5 cách cửa sổ x=±2,0 chỉ 0,5 mm; mới có 1 notch 20 mm; E02 CAD chưa có trong verify_independent_14voxel_8cad.json. Sửa: nới biên gân lên 2,5 mm và cập nhật JSON kiểm chứng.
- [P1-03] 03-W05-DUONG-BONG.md: sai số lặp góc máng S1 ±2° → 6,3 mm bỏ quên tỉ số 25:20 (thực chất máng lệch ±2,5°; R=144 → 6,28 mm, R=180 → 7,85 mm). Sửa: ghi rõ R tay đòn máng.
- [P1-04] Xung đột giữa Con 5 TEST_ONLY và gói tích hợp: guard Ø42 vs keepout Ø56; tời M4 20:60 vs 20:80; README coupon dùng PLA vs W09 không mua PLA. Sửa: khóa một bảng Single Source of Truth.
- [P2-01] PHIEU-DO-COUPON-26-12.md: E01 ghi "slot Ø4,4 tại (±11,±12)", thực tế là rãnh dài 4,4×12,4 mm (y=±8..±16). Sửa mô tả đo.
- [P2-02] Lệch SL dự phòng giữa W09 và MUA-KIT ở #07, #24, #33, #40, #44. Sửa chốt 1 cột SL mua.

3. CÁI CHƯA LÀM ĐƯỢC (TÁCH RÕ VẬT LÍ / BTC / DỮ LIỆU)
- Vật lí: chưa in coupon thật; chưa có kit/máy in/caster/ThingBot/công tắc thật; chưa bench W03 (pinout PS2, rail servo, dòng M1–M4, sụt áp/reset); chưa bench M3/thu/xả/S1/S3/tời/fixture leo Đất; chưa cân 4 điểm 0/8 bóng; Nước vẫn FAIL → khóa Đất.
- BTC: gói BTC 7 nhóm vẫn CHUA_GUI (thiếu người nhận/kênh/người gửi); chưa có Luật V4 gốc/phiếu 24 mục; chưa rõ tiết diện xà, sâu rãnh, hộp phân phối, rail servo/pin thấp, ngoại lệ cờ, quyền mang/thay dự phòng.
- Dữ liệu: chưa truy cập trực tiếp Drive nên chưa kiểm được 14 STL trong ZIP 6b3d7b03… (4.415.130 bytes) và model_p17d.json / bảng tính caster trong ZIP b207dcb1…; chưa có STL toàn robot P17-D. Không trộn 27,7% partial-8 hoặc 28,27/28,40% partial-10 vào 28,04/28,20% P17-D SIM.

4. FILE ĐÃ TẠO HOẶC SỬA, ĐƯỜNG DẪN VÀ SHA256/MANIFEST
- Không ghi đè repo gốc thingbot-3d-01 (đã clone read-only để kiểm chứng và chạy restore-base64.py cục bộ).
- Đã xây dựng ứng dụng kiểm định & 3D Studio Workbench tại workspace hiện hành gồm: metadata.json, index.html, src/index.css, src/data/p17dData.ts, src/scene/buildScene.ts, src/components/Viewport3D.tsx, src/components/AuditView.tsx, src/components/CalculatorsView.tsx, src/components/ProductionView.tsx, src/components/ReportModal.tsx, src/App.tsx.

5. QUYẾT ĐỊNH KỸ THUẬT ĐỀ XUẤT KHÓA NGAY
- Tạm DỪNG in E07a/3 shim mặt 1 hiện trạng cho tới khi sửa biên rãnh từ 0,30 mm lên ≥2,0 mm (dẫn chứng STEP VERTEX_POINT ±18,50 vs ±18,20).
- Khóa không in E02 voxel (5 khối rời); chỉ dùng E02 CAD sửa (1 solid/1 shell) sau khi kiểm thêm vị trí notch cổng ThingBot.
- Khóa không đặt mua #21 idler và #22 bánh răng m0,6; giữ jack 20:20 đai 200 (C=80,000 mm) và bổ sung kiểm đủ 48T/25T/36T/20T×5/60T-80T trước checkout.
- Khóa bản sửa 3 lỗi W08 (ramp cả M1/M2, sửa deadband hysteresis không đảo dấu, tích lũy µs) trước khi port lên ThingBot; vẫn giữ nhãn logic-only.
- Giữ khóa Nước FAIL → cấm mở leo Đất, cấm freeze/in toàn robot/tuyên hợp lệ thi.

6. MỘT VIỆC GỠ CHẶN DUY NHẤT CẦN LIÊM QUYẾT
- Lựa chọn: Chốt sửa trước biên rãnh E07a/shim (+0,30 → ≥2,0 mm) và hợp nhất 1 bảng mua kit W09/MUA-KIT (bỏ idler/m0,6, bổ sung đai 200 + puly 48T/25T/20T/60-80T) trước khi bấm đặt/in mặt 1, HAY giữ nguyên file mặt 1 hiện tại để in thử ngay?
- Hệ quả: Nếu giữ nguyên in mặt 1 → chắc chắn rách/hở mép vít trên E07a và shim, tốn nhựa/thời gian và lệch giỏ mua (sai 100.000 đ idler + thiếu đai 200/puly 48T/25T). Nếu sửa + hợp nhất trước → mất ~1 vòng xuất lại STEP/STL coupon mặt 1 và rà SKU live, nhưng bảo đảm in mặt 1 dùng được ngay và đặt kit đúng 1 lần.`;
