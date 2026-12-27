export type CheckStatus = 'PASS-SỐ' | 'ĐẠT THỬ' | 'FAIL' | 'BLOCKED';

export interface AcceptanceCheck {
  id: string;
  session: string;
  priority: 'P0' | 'P1' | 'P2';
  category: string;
  condition: string;
  simStatus: CheckStatus;
  realStatus: CheckStatus;
  evidence: string;
}

/**
 * Full 43 acceptance checks K01–K43 synced with STUDIO_V22/kiem_tra/NGHIEM_THU.csv.
 * Real hardware tests remain strictly BLOCKED until measured on actual kit/field.
 */
export const ACCEPTANCE_43: AcceptanceCheck[] = [
  { id: 'K01', session: 'T00', priority: 'P0', category: 'Nguồn', condition: 'Kiểm SHA, 345 ID duy nhất, 207 tạm, tách 362 P17-D', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'model.json SHA256 e1ea2aca… khớp, 345/345 ID, 207 tạm, 2.394,03 g.' },
  { id: 'K02', session: 'T00', priority: 'P0', category: 'BOM', condition: 'Đối chiếu 45 dòng, tách lắp / dự phòng / chốt', simStatus: 'FAIL', realStatus: 'BLOCKED', evidence: 'BOM_45 lệch #19/#20/#21/#22/#34 và dự phòng #07/#24/#33/#40/#44.' },
  { id: 'K03', session: 'T01', priority: 'P0', category: 'Luật', condition: 'Đúng 8/8 ca A1–A8, K 4 robot, phạt riêng', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'src/domain/rules.ts + tests/v22.test.ts PASS 8/8 ca A1–A8 (bản 08/12).' },
  { id: 'K04', session: 'T01', priority: 'P0', category: 'Sân', condition: '4 núi, 2 xà chéo, 2 ô cam, vùng nạp, R07 ±25 mm', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'src/scene/field.ts đầy đủ tham số + slider dung sai R07.' },
  { id: 'K05', session: 'T02', priority: 'P0', category: 'Bao', condition: 'Gập X/Z/Y ≤300/300/500 (đội Z≤292); mở ≤300×500×850', simStatus: 'FAIL', realStatus: 'BLOCKED', evidence: 'P16 hộp cứng Z=296 mm (+4 mm so mục tiêu 292 mm); mở leo chưa kiểm đủ.' },
  { id: 'K06', session: 'T02', priority: 'P0', category: 'Trọng lượng', condition: 'Rỗng ≤2.400 g (đích ≤2.380 g)', simStatus: 'FAIL', realStatus: 'BLOCKED', evidence: 'P16=2.394,03 g (TB1 34,25→2.418,28 g vượt trần); Candidate=+17,7 g.' },
  { id: 'K07', session: 'T02', priority: 'P0', category: 'Phân tải', condition: 'Caster 28–30%, chủ động 70–72%, trái/phải 48–52%', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'P16 tĩnh 29,48% (Z=-70/+80); P17-D báo cáo 28,04/28,20% chưa có bảng gốc.' },
  { id: 'K08', session: 'T02', priority: 'P0', category: 'Gầm', condition: 'Lún 2 mm: PET ≥2 mm, khung ≥4 mm', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'PET Y=4→2 mm, khung Y=6→4 mm đạt ngưỡng biên (khuyến nghị 5/7 mm).' },
  { id: 'K09', session: 'T02', priority: 'P0', category: 'Caster', condition: 'Quay 360°, vùng ≥Ø56 không vượt bao 290', simStatus: 'FAIL', realStatus: 'BLOCKED', evidence: 'P16 tràn 304 mm; dời X=±116 lọt 288 mm nhưng CẠ vách A01L/R tại X=±100 (xem K34).' },
  { id: 'K10', session: 'T02', priority: 'P0', category: 'Khớp và mẫu', condition: 'E07 mép ≥2 mm, E02 liền 1 khối', simStatus: 'FAIL', realStatus: 'BLOCKED', evidence: 'E07a biên rãnh 0,30 mm (FAIL); E02 CAD liền 1 khối nhưng gân cách cửa 0,5 mm.' },
  { id: 'K11', session: 'T02', priority: 'P0', category: 'Đi dây', condition: 'Lòng ≥15×15, R≥30, rút ≥20 mm', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Chưa có mô hình tuyến dây liên tục từng đầu cắm thật.' },
  { id: 'K12', session: 'T03', priority: 'P0', category: 'PS2 logic', condition: '0,02 cả 2 bên, hysteresis đúng dấu, creep ≤0,15, STOP tuyệt đối', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'src/domain/control.ts + test tự động PASS toàn bộ ca thẻ B.' },
  { id: 'K13', session: 'T03', priority: 'P0', category: 'Mất PS2', condition: 'Trễ >150 ms STOP latch, neutral ≥300 ms + Start mới', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'Test logic 149/150/151 ms & 599/600×0,5 ms PASS; chưa thử bo thật.' },
  { id: 'K14', session: 'T03', priority: 'P0', category: 'Điện', condition: '3×180 s mỗi mức pin, 0 reset, 0 sụt áp quá giới hạn', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Chưa có ThingBot/18650/oscilloscope đo thật.' },
  { id: 'K15', session: 'T04', priority: 'P1', category: 'Vận tốc', condition: '0,22–0,26 m/s hành trình, creep 0,025–0,040 m/s', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'src/domain/drive.ts tính động lực & trọng lượng chuyển dịch (5,43 đpt).' },
  { id: 'K16', session: 'T04', priority: 'P0', category: 'Thẳng', condition: '2 m lệch ≤50 mm ở ≥4/5 mỗi tổ hợp', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'Ngân sách lệch vận tốc 2eB/L² = 0,640% (chờ thử sàn EVA thật).' },
  { id: 'K17', session: 'T04', priority: 'P0', category: 'Quay', condition: '90° ±5° ở ≥9/10 mỗi chiều', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'Cung πB/4 = 201,06 mm ≈ 0,985 vòng bánh Ø65.' },
  { id: 'K18', session: 'T04', priority: 'P1', category: 'Dừng', condition: 'Creep lệch dọc ≤10 mm ở ≥9/10', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'Khoảng phanh 0,24 m/s (0,16 s + 0,6 m/s²) = 86,4 mm → giảm ga ≥120 mm.' },
  { id: 'K19', session: 'T05', priority: 'P0', category: 'Băng', condition: 'Tâm 220 mm, 36:36 đai 512, cánh 32 răng', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'V22-CANDIDATE sửa BSLO Y=42,2415 → C=220,000 mm, seam jump=0, 32 răng/cánh.' },
  { id: 'K20', session: 'T05', priority: 'P0', category: 'Tốc độ M3', condition: 'Ổn định ≥0,20 m/s, trung vị ≥0,22 m/s (30 lượt)', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'Cần 69,45 rpm (≥0,20) và 76,39 rpm (≥0,22); T_trục=0,0347 N·m, F=3,03 N.' },
  { id: 'K21', session: 'T05', priority: 'P0', category: 'Thu rời', condition: '≥95/100 bóng vào khay, 0 kẹt/bắn', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Chờ chốt cơ cấu đảo chiều jack (loại m0,6 đụng 625ZZ) và thử bệ.' },
  { id: 'K22', session: 'T05', priority: 'P1', category: 'Thu 8', condition: 'Trung vị ≤13 s, P90 ≤18 s (20 lượt)', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Cần bệ thu thật 20 lượt.' },
  { id: 'K23', session: 'T05', priority: 'P1', category: 'Bền', condition: '500 chu kỳ 0 lệch pha/nhảy răng', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Chưa có bệ chạy bền.' },
  { id: 'K24', session: 'T06', priority: 'P0', category: 'Khay', condition: '8 ID duy nhất, từ chối bóng thứ 9', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'FifoHopper8 (2×4, 172×92 trong 182 mm) test đủ 8 + từ chối bóng thứ 9.' },
  { id: 'K25', session: 'T06', priority: 'P0', category: 'S3', condition: '1 quả/lệnh, khe 45 mm, ≥98/100 mỗi mức 1/4/8', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'Khe 51−6=45 mm, mô-men 0,0571 N·m (SF 1,5→0,0857 N·m); chờ thử thật.' },
  { id: 'K26', session: 'T06', priority: 'P0', category: 'S1', condition: 'Ổn định 5 s ≥9/10 mỗi đích cam/R1/R2/R3', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: '25:20 đai 106, servo 111,69°→máng 139,61°, T_servo=0,2143 N·m, sai số R180=7,85 mm.' },
  { id: 'K27', session: 'T06', priority: 'P0', category: 'Cửa thụ động', condition: 'Tắt điện không tự xả', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Chưa thử cơ khí không điện.' },
  { id: 'K28', session: 'T07', priority: 'P0', category: 'Kẹp', condition: '0 rơi sau 20 chu trình', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Chưa đo lực kéo tuột cờ thật.' },
  { id: 'K29', session: 'T07', priority: 'P0', category: 'Cắm', condition: '≥9/10 nghiêng ≤45°, đủ tầm vươn', simStatus: 'FAIL', realStatus: 'BLOCKED', evidence: 'P16 vươn max 85,46 mm — nếu tâm lỗ sâu 200 mm thì THIẾU ≥114,54 mm.' },
  { id: 'K30', session: 'T08', priority: 'P0', category: 'Liên động', condition: 'Nước FAIL/UNKNOWN khóa cứng Đất', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'control.ts & winch.ts khóa tuyệt đối leo Đất khi Nước ≠ PASS.' },
  { id: 'K31', session: 'T08', priority: 'P0', category: 'Tời', condition: 'Khép đường lực, dự trữ mô-men ≥2', simStatus: 'FAIL', realStatus: 'BLOCKED', evidence: 'V22-CANDIDATE nối kín DRSH–WP2 (14,5 mm), nhưng TT 0,0981 N·m chưa đạt ×2 (cần 0,1261 N·m @ 4:1).' },
  { id: 'K32', session: 'T08', priority: 'P0', category: 'Khóa tải', condition: '10/10 giữ 60 s tụt ≤2 mm trên bệ riêng', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'Thêm PAW2_CAND lệch nửa bước giảm tụt 1 răng 2,62→1,31 mm (chưa thử tải thật).' },
  { id: 'K33', session: 'T08', priority: 'P0', category: 'Leo thật', condition: '≥9/10 tự treo, P90 ≤35 s (sau mở khóa)', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Đang KHÓA (Nước=FAIL).' },
  { id: 'K34', session: 'T09', priority: 'P0', category: 'Giao thoa', condition: '0 cặp cấm xuyên nhau', simStatus: 'FAIL', realStatus: 'BLOCKED', evidence: 'Phát hiện 2 cặp giao thoa AABB: CENV1↔A01L & CENV2↔A01R (dời caster Ø56 vào X=±116 cạ vách X=±100).' },
  { id: 'K35', session: 'T09', priority: 'P0', category: 'Sản xuất', condition: 'STL kín, lệch ≤0,10 mm, nằm trong 256³ mm', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: '14 STL coupon nằm trên Drive (6b3d7b03…), chưa có STL toàn robot.' },
  { id: 'K36', session: 'T09', priority: 'P0', category: 'Web', condition: 'Lint, test, build sạch, tải đúng model.json', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'npm run lint, tsx tests/v22.test.ts và npm run build PASS.' },
  { id: 'K37', session: 'T09', priority: 'P1', category: 'Mô phỏng', condition: '1/240 và 1/480 s lệch ≤1 mm', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Chưa gắn physics engine rigid-body kép tần số.' },
  { id: 'K38', session: 'T09', priority: 'P2', category: 'Hiển thị', condition: 'Đích ≥30 fps desktop, trung thực nhãn đo', simStatus: 'PASS-SỐ', realStatus: 'BLOCKED', evidence: 'Cảnh WebGL tối ưu zero-GC, gắn nhãn MINH HỌA rõ ràng.' },
  { id: 'K39', session: 'T10', priority: 'P1', category: 'Thời gian', condition: 'Chu kỳ 8 bóng trung vị ≤55 s, P90 ≤70 s', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Cần 20 chu kỳ đo thực tế trên sân.' },
  { id: 'K40', session: 'T10', priority: 'P1', category: 'Chiến thuật', condition: '10 trận 5 cặp A/B', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Đã sẵn bộ tính toán T10/T11 (matchSim.ts); chưa có dữ liệu trận thật.' },
  { id: 'K41', session: 'T11', priority: 'P0', category: 'Độ tin cậy', condition: '≥18/20 không DNF do xe, 0 vi phạm', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Chưa chạy 20 trận độc lập.' },
  { id: 'K42', session: 'T11', priority: 'P1', category: 'Mục tiêu đầy đủ', condition: 'P90 ≤165 s toàn trận (+∞ nếu thiếu nhiệm vụ)', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Khóa leo còn hiệu lực → nhánh đầy đủ BLOCKED.' },
  { id: 'K43', session: 'T11', priority: 'P0', category: 'Hồ sơ', condition: '24/24 mục tự kiểm, có xác nhận đúng thẩm quyền', simStatus: 'BLOCKED', realStatus: 'BLOCKED', evidence: 'Chưa gửi gói BTC, chưa có phiếu giám khảo ký.' },
];

export function summarizeAcceptance(list: AcceptanceCheck[] = ACCEPTANCE_43) {
  const counts: Record<CheckStatus, number> = {
    'PASS-SỐ': 0,
    'ĐẠT THỬ': 0,
    FAIL: 0,
    BLOCKED: 0,
  };
  for (const c of list) counts[c.simStatus]++;
  return {
    total: list.length,
    counts,
    realBlockedCount: list.filter((c) => c.realStatus === 'BLOCKED').length,
    p0SimFails: list.filter((c) => c.priority === 'P0' && c.simStatus === 'FAIL').map((c) => c.id),
  };
}
