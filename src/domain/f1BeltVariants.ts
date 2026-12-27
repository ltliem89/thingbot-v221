/**
 * Cấu hình 2 biến thể đai nâng GT2 cho F1 toàn xe:
 * - '610' (MẶC ĐỊNH trong 3D Studio F1 toàn xe): 2× đai kín GT2 610×6 (305 răng), 4 puly 36T bước 2, C = 269.000 mm,
 *   giữ BSLO (Y=48, Z=0) và giữ đỉnh Z=60 -> BSHI Y=310.223 mm (hạ cụm trên ΔY = −31.717 mm).
 * - '672' (ĐỐI CHỨNG): 2× đai kín GT2 672×6 (336 răng), 4 puly 36T bước 2, C = 300.000 mm, BSHI Y=341.94 mm.
 */
import { F1_SPEC } from './f1Kinematics';

export type F1BeltVariant = '610' | '672';

export interface F1BeltConfig {
  variant: F1BeltVariant;
  beltCode: string;
  shortLabel: string;
  beltLength: number;
  beltTeeth: number;
  centerDistMm: number;
  bsloY: number;
  bsloZ: number;
  bshiY: number;
  bshiZ: number;
  dZ: number;
  dY: number;
  elevLen: number;
  elevTZ: number;
  elevTY: number;
  elevNZ: number;
  elevNY: number;
  elevTiltDeg: number;
  crestStartAngle: number;
  crestEndAngle: number;
  crestArcLen: number;
  pickupZ: number;
  pickupY: number;
  topTanZ: number;
  topTanY: number;
  crestZ: number;
  crestY: number;
  bridgeEndZ: number;
  bridgeEndY: number;
  bridgeLen: number;
  bridgeSlopeRad: number;
  /** Độ hạ thẳng đứng của cả cụm máng U / S3 / S1 so với bản 672 */
  upperDropY: number;
  /** Vị trí từng cánh trên chu vi đai (mm, khớp nguyên răng GT2 bước 2 mm!) */
  paddleOffsetsMm: readonly number[];
  /** Vị trí từng cánh tính theo răng nguyên (để kiểm chứng bước răng) */
  paddleTeeth: readonly number[];
  /** Khoảng cách theo đai giữa 2 lần nhặt bóng liên tiếp (mm) */
  pickSpacingMm: number;
  /** Số răng tương ứng khoảng cách nhặt bóng */
  pickSpacingTeeth: number;
  /** Khoảng cách từ cửa ra máng U đến đáy máng xả S1 */
  chuteStartY: number;
  chuteEndFloorY: number;
  chuteEndY: number;
  chuteLen: number;
  /** Tọa độ trục bập bênh S3 MG90S */
  s3PivotY: number;
  /** Tọa độ bản lề máng S1 MG996R */
  s1PivotY: number;
  /** Ghi chú trung thực về đồng bộ răng & giới hạn */
  paddleSyncNote: string;
  shopeeRef?: string;
}

function makeConfig(variant: F1BeltVariant): F1BeltConfig {
  const bsloY = F1_SPEC.bsloY; // 48
  const bsloZ = F1_SPEC.bsloZ; // 0
  const bshiZ = F1_SPEC.bshiZ; // 60 (ưu tiên giữ Z đỉnh = 60!)

  const is610 = variant === '610';
  const beltLength = is610 ? 610 : 672;
  const beltTeeth = beltLength / 2; // 305 vs 336
  const rp = F1_SPEC.pulleyPitchR; // 36 / PI = 11.459156
  // Exact C for 36T:36T: L = 2*C + 2*PI*rp = 2*C + 72 -> C = (L - 72) / 2
  const centerDistMm = (beltLength - 72) / 2; // 269.000 vs 300.000
  const dZ = bshiZ - bsloZ; // 60
  const dY = Math.sqrt(centerDistMm * centerDistMm - dZ * dZ); // 262.223 vs 293.939
  const elevLen = Math.hypot(dZ, dY);
  const bshiY = bsloY + dY;

  const upperDropY = bshiY - F1_SPEC.bshiY; // -31.717 mm cho 610, ~0 cho 672
  const elevTZ = dZ / elevLen;
  const elevTY = dY / elevLen;
  const elevNZ = dY / elevLen;
  const elevNY = -dZ / elevLen;
  const elevTiltDeg = (Math.atan2(dZ, dY) * 180) / Math.PI;
  const crestStartAngle = Math.atan2(elevNY, elevNZ);
  const crestEndAngle = Math.PI / 2;
  const crestArcLen = F1_SPEC.ballOrbitR * (crestEndAngle - crestStartAngle);

  const pickupZ = bsloZ + F1_SPEC.ballOrbitR * elevNZ;
  const pickupY = bsloY + F1_SPEC.ballOrbitR * elevNY;
  const topTanZ = bshiZ + F1_SPEC.ballOrbitR * elevNZ;
  const topTanY = bshiY + F1_SPEC.ballOrbitR * elevNY;
  const crestZ = bshiZ;
  const crestY = bshiY + F1_SPEC.ballOrbitR;
  const bridgeEndZ = F1_SPEC.bridgeEndZ; // 28
  const bridgeEndY = F1_SPEC.bridgeEndY + upperDropY; // 337.733 cho 610, 369.45 cho 672
  const bridgeLen = Math.hypot(crestZ - bridgeEndZ, crestY - bridgeEndY);
  const bridgeSlopeRad = Math.atan2(crestY - bridgeEndY, crestZ - bridgeEndZ);

  // Đồng bộ cánh CHÍNH XÁC theo răng nguyên GT2 (p = 2 mm):
  // - 672 (336 răng): 12 cánh đều × 28 răng (56 mm); nhặt mỗi 4 cánh = 112 răng (224 mm).
  // - 610 (305 răng = 5 × 61): 5 cánh tải chính cách đều đúng 61 răng (122 mm),
  //   kèm 5 cánh phụ xen kẽ tại +30 răng (bước thực 30/31 răng = 60/62 mm -> 10 cánh, 100% nguyên răng!).
  //   Nhặt mỗi 2 bước tải chính = 122 răng (244 mm) -> gcd(2,5)=1, quét đúng [0, 122, 244, 61, 183] răng với sai số 0.000 mm!
  const paddleTeeth = is610
    ? [0, 30, 61, 91, 122, 152, 183, 213, 244, 274]
    : [0, 28, 56, 84, 112, 140, 168, 196, 224, 252, 280, 308];
  const paddleOffsetsMm = paddleTeeth.map((t) => t * 2);
  const pickSpacingTeeth = is610 ? 122 : 112;
  const pickSpacingMm = pickSpacingTeeth * 2;

  const chuteStartY = bridgeEndY - F1_SPEC.uHorizLen * F1_SPEC.uTanSlope;
  const chuteEndFloorY = F1_SPEC.chuteEndFloorY + upperDropY;
  const chuteEndY = chuteEndFloorY + F1_SPEC.ballRadius;
  const chuteLen = Math.hypot(F1_SPEC.chuteEndZ - 114, chuteStartY - chuteEndY);

  const s3PivotY = 340 + upperDropY;
  const s1PivotY = 307 - F1_SPEC.ballRadius + upperDropY;

  void rp;

  return {
    variant,
    beltCode: is610 ? 'GT2 610×6 · C269' : 'GT2 672×6 · C300',
    shortLabel: is610 ? '610×6' : '672×6',
    beltLength,
    beltTeeth,
    centerDistMm,
    bsloY,
    bsloZ,
    bshiY,
    bshiZ,
    dZ,
    dY,
    elevLen,
    elevTZ,
    elevTY,
    elevNZ,
    elevNY,
    elevTiltDeg,
    crestStartAngle,
    crestEndAngle,
    crestArcLen,
    pickupZ,
    pickupY,
    topTanZ,
    topTanY,
    crestZ,
    crestY,
    bridgeEndZ,
    bridgeEndY,
    bridgeLen,
    bridgeSlopeRad,
    upperDropY,
    paddleOffsetsMm,
    paddleTeeth,
    pickSpacingMm,
    pickSpacingTeeth,
    chuteStartY,
    chuteEndFloorY,
    chuteEndY,
    chuteLen,
    s3PivotY,
    s1PivotY,
    paddleSyncNote: is610
      ? '305 răng = 5×61: 5 cánh tải chính cách đúng 61 răng (122 mm) + 5 cánh phụ xen kẽ 30/31 răng (60/62 mm); nhặt mỗi 122 răng (244 mm), sai số pha 0,000 mm.'
      : '336 răng = 12×28: 12 cánh đều 28 răng (56 mm); nhặt mỗi 4 cánh = 112 răng (224 mm), sai số pha 0,000 mm.',
    shopeeRef: is610 ? '971933543 / 42029469519' : undefined,
  };
}

export const F1_BELT_CONFIGS: Record<F1BeltVariant, F1BeltConfig> = {
  '610': makeConfig('610'),
  '672': makeConfig('672'),
};

export function getF1BeltConfig(variant: F1BeltVariant = '610'): F1BeltConfig {
  return F1_BELT_CONFIGS[variant];
}
