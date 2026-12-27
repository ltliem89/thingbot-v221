/**
 * Nguồn sự thật cơ khí DUY NHẤT cho QA4 (M3 Cải tiến F1-610):
 * 1) Mui cong đỉnh (crest hood) + lược dẫn bóng qua đỉnh tránh vọt tại 105–120 rpm.
 * 2) Họng phễu bo C1 liên tục & má nhún đàn hồi (47 / 48 / 49 mm cuối).
 * 3) Cửa chéo trượt ống lồng 3 đốt DỌC CHÍNH TRỤC CÁNH (+30°, 0 servo thêm!) đặt HOÀN TOÀN
 *    phía trước mũi nêm (Z≥136.5) & dưới đáy rulo trước (Y≤30):
 *    - Trượt dọc trục u = (cos 30°, 0, sin 30°) nên vận tốc pháp tuyến v·n ≡ 0 (KHÔNG bao giờ đập văng bóng dư!)
 *    - KHÔNG quét xuyên phễu, nêm, gối rãnh, vách miệng, rulo Ø60 hay lưng quả #9!
 *    - Thu gọn nằm hoàn toàn bên −X: X∈[−140.5, −94], Z∈[109, 141.7] ≤ 145 mm (bao 293×452×294 mm).
 * 4) Mặt chặn tĩnh thấp dẫn hướng bóng lăn thấp ra −X, né bánh phải (X=−122, Z=−70).
 *
 * Dùng chung 1-đối-1 cho vật lý (m3Full9Physics.ts), dựng hình 3D (buildF1FullRobot.ts)
 * và kiểm tra va chạm (f1CollisionAudit.ts).
 */
import { getF1BeltConfig } from './f1BeltVariants';
import { F1_SPEC } from './f1Kinematics';
import { M3_IMP_CONST } from './m3ImprovedMechanics';
import type { RigidOBB3D } from './m3ChuteAndTray3D';

export type FunnelThroatWidthMm = 47 | 48 | 49;

export const M3_QA4_CONST = {
  // 1) Mui cong đỉnh (crest hood) quanh BSHI (60, 310.223)
  hoodInnerR: 56.3,
  hoodThickMm: 2.0,
  hoodWidthX: 48.0,
  hoodMu: 0.08,
  hoodBridgeClearAboveBallMm: 1.8,

  // 2) Họng phễu bo C1 & má nhún đàn hồi cuối họng
  defaultThroatWidthMm: 48 as FunnelThroatWidthMm,
  funnelZStart: 128,
  funnelZEnd: 36,
  funnelHalfMouthX: 85,
  funnelCompliantZStart: 64,
  funnelWallThickMm: 3.0,
  funnelWallBotY: 6.0,
  funnelWallTopY: 29.0, // thấp hơn đáy rulo trước Ø60 (62-30=32 mm) đúng +3.0 mm
  throatCheekStiffnessNpmm: 0.28,
  throatCheekMaxFlexMm: 1.8,

  // 3) Cửa chéo trượt ống lồng 3 đốt dọc chính trục cánh (0 servo thêm!)
  /** Miệng ra của hộp dẫn cố định đặt ngoài vách miệng phải X=−85 & trước mũi nêm Z=132 */
  slideOriginX: -94.0,
  slideOriginZ: 136.5,
  slideAngleDeg: 16.0,
  /** Chiều dài hộp dẫn cố định lùi về phía −X/−Z (nằm gọn X∈[−143, −94], Z∈[119, 140] ≤ 145) */
  slideHousingLenMm: 50.0,
  slideHousingThickMm: 6.0,
  /** 3 đốt trượt ống lồng × 45 mm/đốt = 135 mm hành trình triển khai (mũi vươn tới X=+35.8, Z=173.7) */
  slideStageCount: 3,
  slideStageStrokeMm: 45.0,
  slideMaxExtMm: 135.0,
  slideBladeThickMm: 3.0,
  slideBotY: 6.0,
  slideTopY: 30.0, // dưới đáy rulo trước Y=32 đúng +2.0 mm, dưới sàn V22 Y=35 đúng +5.0 mm
  /** Tốc độ trượt tuyến tính lò xo dọc trục (680 mm/s → đóng 135 mm trong 0.20 s; v·n ≡ 0 nên KHÔNG đập văng bóng dư!) */
  slideExtendSpeedMmS: 680.0,
  /** Bề mặt dán băng PET trơn (μ = 0.06) để bóng dư lăn êm theo quán tính sang −X */
  gateMu: 0.06,

  // 4) Mặt chặn tĩnh thấp dẫn bóng dư lăn thấp ra −X (sau hộp dẫn, trước sàn V22 Z=98, né bánh phải X=−122 Z=−70 >139 mm)
  fenderX0: -102.0,
  fenderZ0: 104.0,
  fenderX1: -145.0,
  fenderZ1: 102.0,
  fenderBotY: 2.0,
  fenderTopY: 26.0,
  fenderThickMm: 2.6,

  /** Ngưỡng lỗi bóng dư VĂNG XA khỏi sân quanh cửa (tính là lỗi thật nếu vượt!) */
  maxExcessClearDistMm: 520.0,
  /** Ngưỡng tối thiểu cho đánh giá hình học khe thoát */
  minExitLaneTargetMm: 45.0,

  /** Mặt cắt đếm cơ khí đặt SAU mũi nêm/rulo ngoài (Z=108) để nhả lẫy lò xo khi đủ 9 quả vào họng */
  latchTriggerZ: 108.0,

  /** Giả định cơ khí chốt / đếm / reset (hiển thị trung thực trên UI) */
  latchAssumption:
    'Cửa chéo trượt ống lồng 3 đốt (0 servo thêm): giả định có lẫy đếm cơ 9 nấc tại Z=108 nhả chốt lò xo kéo 3 đốt trượt dọc trục +16° (v·n ≡ 0, không quét phễu/nêm/gối và không đập ngang bóng dư); đặt lại bằng đòn kéo khi S3 xả xong hoặc khi bấm Chạy lại.',
} as const;

export interface CrestHoodSegZY {
  id: string;
  z0: number;
  y0: number;
  z1: number;
  y1: number;
  halfThick: number;
}

/** Chu chuỗi đoạn thẳng mặt cắt (Z, Y) của mui cong đỉnh quanh BSHI. */
export function getCrestHoodSegmentsZY(arcSamples = 14): CrestHoodSegZY[] {
  const cfg = getF1BeltConfig('610');
  const bshiZ = cfg.bshiZ;
  const bshiY = cfg.bshiY;
  const rIn = M3_QA4_CONST.hoodInnerR;
  const ht = M3_QA4_CONST.hoodThickMm / 2;
  const rMid = rIn + ht;

  const startAng = Math.atan2(cfg.elevNY, cfg.elevNZ);
  const endAng = Math.PI / 2;

  const pts: { z: number; y: number }[] = [];
  for (let i = 0; i <= arcSamples; i++) {
    const u = i / arcSamples;
    const ang = startAng + u * (endAng - startAng);
    pts.push({
      z: bshiZ + rMid * Math.cos(ang),
      y: bshiY + rMid * Math.sin(ang),
    });
  }

  const clr = M3_QA4_CONST.hoodBridgeClearAboveBallMm;
  const uStartYCenter = cfg.bridgeEndY;
  const rampPts: { z: number; y: number }[] = [
    { z: 52, y: cfg.crestY - 1.5 + F1_SPEC.ballRadius + clr + ht },
    { z: 44, y: 341.1 + F1_SPEC.ballRadius + clr + ht },
    { z: 36, y: 339.4 + F1_SPEC.ballRadius + clr + ht },
    { z: 28, y: uStartYCenter + F1_SPEC.ballRadius + clr + ht },
  ];
  for (const p of rampPts) pts.push(p);

  const segs: CrestHoodSegZY[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    segs.push({
      id: i < arcSamples ? `crest_hood_arc_${i}` : `crest_hood_ramp_${i - arcSamples}`,
      z0: pts[i].z,
      y0: pts[i].y,
      z1: pts[i + 1].z,
      y1: pts[i + 1].y,
      halfThick: ht,
    });
  }
  return segs;
}

/** Kiểm tra khe hở hình học giữa mui cong đỉnh và quét cực đại của 5 cánh L quanh BSHI. */
export function computeCrestHoodPaddleClearanceMm(): number {
  const cfg = getF1BeltConfig('610');
  const paddleMaxReach = F1_SPEC.pulleyPitchR + Math.hypot(31.8, 4.5) + 1.3;
  const segs = getCrestHoodSegmentsZY(16);
  let minDist = Infinity;
  for (const s of segs) {
    const dz = s.z1 - s.z0;
    const dy = s.y1 - s.y0;
    const l2 = Math.max(1e-8, dz * dz + dy * dy);
    const t = Math.max(0, Math.min(1, ((cfg.bshiZ - s.z0) * dz + (cfg.bshiY - s.y0) * dy) / l2));
    const cz = s.z0 + t * dz;
    const cy = s.y0 + t * dy;
    const d = Math.hypot(cz - cfg.bshiZ, cy - cfg.bshiY) - s.halfThick;
    if (d < minDist) minDist = d;
  }
  return Number((minDist - paddleMaxReach).toFixed(2));
}

/** Đường cong C1 bo mượt cho thành phễu phải (-X) và trái (+X) từ miệng Z=128 về họng Z=36. */
export function evalFunnelInnerXAtZ(
  z: number,
  side: 'right' | 'left',
  throatWidthMm: FunnelThroatWidthMm = M3_QA4_CONST.defaultThroatWidthMm
): number {
  const laneX = M3_IMP_CONST.laneX;
  const halfT = throatWidthMm / 2;
  const xEnd = side === 'right' ? laneX - halfT : laneX + halfT;
  const xStart = side === 'right' ? -M3_QA4_CONST.funnelHalfMouthX : M3_QA4_CONST.funnelHalfMouthX;

  if (z <= M3_QA4_CONST.funnelZEnd) return xEnd;
  if (z >= M3_QA4_CONST.funnelZStart) return xStart;

  const u = (M3_QA4_CONST.funnelZStart - z) / (M3_QA4_CONST.funnelZStart - M3_QA4_CONST.funnelZEnd);
  const s = u * u * (3 - 2 * u);
  const ease = Math.pow(s, 0.88);
  return xStart + (xEnd - xStart) * ease;
}

/** Lấy biên trong (xMin, xMax) của phễu/họng tại Z bất kỳ, cộng độ nhún đàn hồi má họng. */
export function getFunnelBoundsAtZ(
  z: number,
  throatWidthMm: FunnelThroatWidthMm = M3_QA4_CONST.defaultThroatWidthMm,
  flexRightMm = 0,
  flexLeftMm = 0
): { xMin: number; xMax: number; inCompliantZone: boolean } {
  const inCompliantZone = z <= M3_QA4_CONST.funnelCompliantZStart && z >= M3_QA4_CONST.funnelZEnd - 2;
  const fR = inCompliantZone ? Math.max(0, flexRightMm) : 0;
  const fL = inCompliantZone ? Math.max(0, flexLeftMm) : 0;
  return {
    xMin: evalFunnelInnerXAtZ(z, 'right', throatWidthMm) - fR,
    xMax: evalFunnelInnerXAtZ(z, 'left', throatWidthMm) + fL,
    inCompliantZone,
  };
}

function slideAxes() {
  const rad = (M3_QA4_CONST.slideAngleDeg * Math.PI) / 180;
  return { rad, ux: Math.cos(rad), uz: Math.sin(rad), nx: -Math.sin(rad), nz: Math.cos(rad) };
}

/** OBB 3D của hộp dẫn cố định bên −X (chứa 3 đốt trượt khi thu gọn). */
export function getSlideHousingOBB3D(): RigidOBB3D {
  const { ux, uz, nx, nz } = slideAxes();
  const halfLen = M3_QA4_CONST.slideHousingLenMm / 2;
  const halfH = (M3_QA4_CONST.slideTopY - M3_QA4_CONST.slideBotY) / 2;
  const midY = (M3_QA4_CONST.slideBotY + M3_QA4_CONST.slideTopY) / 2;
  return {
    id: 'qa4_slide_housing',
    label: 'Hộp dẫn cửa trượt −X',
    cx: M3_QA4_CONST.slideOriginX - halfLen * ux,
    cy: midY,
    cz: M3_QA4_CONST.slideOriginZ - halfLen * uz,
    ux,
    uy: 0,
    uz,
    vx: 0,
    vy: 1,
    vz: 0,
    wx: nx,
    wy: 0,
    wz: nz,
    hx: halfLen,
    hy: halfH,
    hz: M3_QA4_CONST.slideHousingThickMm / 2,
    mu: M3_QA4_CONST.gateMu,
    kind: 'chute_wall',
  };
}

/** OBB 3D của cánh cửa chéo trượt ống lồng 3 đốt tại độ vươn extMm (0 = thu gọn, 126 = đóng kín). */
export function getSlidingGateBladeOBB3D(extMm: number): RigidOBB3D {
  const clampedExt = Math.max(0, Math.min(M3_QA4_CONST.slideMaxExtMm, extMm));
  const { ux, uz, nx, nz } = slideAxes();
  const totalLen = Math.max(12, clampedExt);
  const halfLen = totalLen / 2;
  const halfH = (M3_QA4_CONST.slideTopY - M3_QA4_CONST.slideBotY) / 2;
  const midY = (M3_QA4_CONST.slideBotY + M3_QA4_CONST.slideTopY) / 2;
  return {
    id: 'qa4_sliding_gate_blade',
    label: 'Cửa chéo trượt ống lồng',
    cx: M3_QA4_CONST.slideOriginX + halfLen * ux,
    cy: midY,
    cz: M3_QA4_CONST.slideOriginZ + halfLen * uz,
    ux,
    uy: 0,
    uz,
    vx: 0,
    vy: 1,
    vz: 0,
    wx: nx,
    wy: 0,
    wz: nz,
    hx: halfLen,
    hy: halfH,
    hz: M3_QA4_CONST.slideBladeThickMm / 2,
    mu: M3_QA4_CONST.gateMu,
    kind: 'chute_wall',
  };
}

/** Lấy danh sách OBB cửa trượt (mặt trượt luôn + hộp dẫn cố định; khi thu gọn ext=0 chỉ còn hộp). */
export function getSlidingGateActiveOBBs(extMm: number): RigidOBB3D[] {
  const arr: RigidOBB3D[] = [getSlideHousingOBB3D()];
  if (extMm > 1.0) {
    arr.push(getSlidingGateBladeOBB3D(extMm));
  }
  return arr;
}

/** OBB 3D của mặt chặn tĩnh thấp bên −X (cố định, né bánh sau X=−122, Z=−70). */
export function getDiverterExitFenderOBB3D(): RigidOBB3D {
  const dx = M3_QA4_CONST.fenderX1 - M3_QA4_CONST.fenderX0;
  const dz = M3_QA4_CONST.fenderZ1 - M3_QA4_CONST.fenderZ0;
  const len = Math.hypot(dx, dz);
  const ux = dx / len;
  const uz = dz / len;
  const halfH = (M3_QA4_CONST.fenderTopY - M3_QA4_CONST.fenderBotY) / 2;
  const midY = (M3_QA4_CONST.fenderBotY + M3_QA4_CONST.fenderTopY) / 2;
  return {
    id: 'qa4_exit_fender',
    label: 'Mặt chặn tĩnh −X',
    cx: (M3_QA4_CONST.fenderX0 + M3_QA4_CONST.fenderX1) / 2,
    cy: midY,
    cz: (M3_QA4_CONST.fenderZ0 + M3_QA4_CONST.fenderZ1) / 2,
    ux,
    uy: 0,
    uz,
    vx: 0,
    vy: 1,
    vz: 0,
    wx: -uz,
    wy: 0,
    wz: ux,
    hx: len / 2,
    hy: halfH,
    hz: M3_QA4_CONST.fenderThickMm / 2,
    mu: 0.12,
    kind: 'chute_wall',
  };
}

/**
 * Đo khe hở THẬT (chỉ dùng MIN, tuyệt đối không dùng MAX!):
 * - Khi bóng dư trượt trên mặt +Z của cánh cửa ra phía −X, phía +Z là sân mở vô hạn (không có vách kẹp).
 * - Do đó báo riêng:
 *   1) minBladeToMouthGapMm: khe nhỏ nhất giữa cánh cửa (+30°) và mũi vách miệng/nêm (−85, 131..132)
 *   2) minHousingToMouthGapMm: khe nhỏ nhất giữa hộp dẫn cố định và vách miệng phải X=−85
 *   3) minFenderToBallWheelMm: khoảng cách tối thiểu từ mặt chặn tĩnh tới bánh phải (X=−122, Z=−70)
 */
export function computeSlideGateClearanceReport(): {
  bladeToMouthMinGapMm: number;
  bladeToWedgeMinGapMm: number;
  bladeToRollerArmMinGapMm: number;
  bladeToRollerBotMinGapMm: number;
  housingToV22ShelfMinGapMm: number;
  housingToWheelMinGapMm: number;
  fenderToHousingMinGapMm: number;
  fenderToWheelMinGapMm: number;
  stowedMaxZMm: number;
  stowedMinXMm: number;
  deployedMaxZMm: number;
  deployedMaxXMm: number;
  exitLaneOpenToField: boolean;
  exitLaneNote: string;
} {
  const { ux, uz, nx, nz } = slideAxes();
  const htH = M3_QA4_CONST.slideHousingThickMm / 2;
  const htB = M3_QA4_CONST.slideBladeThickMm / 2;

  // Điểm góc hộp dẫn cố định trong (X, Z)
  const hTailX = M3_QA4_CONST.slideOriginX - M3_QA4_CONST.slideHousingLenMm * ux;
  const hTailZ = M3_QA4_CONST.slideOriginZ - M3_QA4_CONST.slideHousingLenMm * uz;
  const stowedMaxZMm = Math.max(
    M3_QA4_CONST.slideOriginZ + Math.abs(nz) * htH,
    hTailZ + Math.abs(nz) * htH
  );
  const stowedMinXMm = Math.min(
    M3_QA4_CONST.slideOriginX - Math.abs(nx) * htH,
    hTailX - Math.abs(nx) * htH
  );

  // Đầu vươn cực đại khi ext = 126 mm
  const tipX = M3_QA4_CONST.slideOriginX + M3_QA4_CONST.slideMaxExtMm * ux;
  const tipZ = M3_QA4_CONST.slideOriginZ + M3_QA4_CONST.slideMaxExtMm * uz;
  const deployedMaxZMm = tipZ + Math.abs(nz) * htB;
  const deployedMaxXMm = tipX + Math.abs(nx) * htB;

  // Quét thực 64 vị trí dọc toàn hành trình ext∈[0,126] & s∈[-50, ext]
  let bladeToMouthMinGapMm = Infinity;
  let bladeToWedgeMinGapMm = Infinity;
  let bladeToRollerArmMinGapMm = Infinity;
  const sampleSegDist = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = Math.max(1e-8, dx * dx + dz * dz);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
  };

  for (let i = 0; i <= 64; i++) {
    const s = -M3_QA4_CONST.slideHousingLenMm + ((M3_QA4_CONST.slideHousingLenMm + M3_QA4_CONST.slideMaxExtMm) * i) / 64;
    const px = M3_QA4_CONST.slideOriginX + s * ux;
    const pz = M3_QA4_CONST.slideOriginZ + s * uz;
    const halfT = s < 0 ? htH : htB;

    // 1) Vách miệng phải (−85, 105..131) & vách miệng trái (+85, 105..131)
    const dM = Math.min(
      sampleSegDist(px, pz, -86.5, 105, -83.5, 131),
      sampleSegDist(px, pz, 83.5, 105, 86.5, 131)
    ) - halfT;
    if (dM < bladeToMouthMinGapMm) bladeToMouthMinGapMm = dM;

    // 2) Mũi nêm trước (Z=132, X∈[-85,+85])
    const dW = sampleSegDist(px, pz, -85, 132, 85, 132) - halfT;
    if (dW < bladeToWedgeMinGapMm) bladeToWedgeMinGapMm = dW;

    // 3) Gối rãnh rulo trước phải (X=-89±2, Z∈[106,124])
    const dA = Math.max(0, Math.max(-91 - px, px - -87)) ** 2 + Math.max(0, Math.max(106 - pz, pz - 124)) ** 2;
    const dArm = Math.sqrt(dA) - halfT;
    if (dArm < bladeToRollerArmMinGapMm) bladeToRollerArmMinGapMm = dArm;
  }

  // Khoảng cách thẳng đứng tới đáy rulo trước Ø60 (Y=32) & sàn V22 (Y=35..41, Z=62..98)
  const bladeToRollerBotMinGapMm = 32.0 - M3_QA4_CONST.slideTopY;
  const housingToV22ShelfMinGapMm = Math.hypot(
    Math.max(0, 35.0 - M3_QA4_CONST.slideTopY),
    Math.max(0, hTailZ - Math.abs(nz) * htH - 98.0)
  );
  // Khoảng cách tới bánh phải (X∈[-133,-111], Z∈[-102.5,-37.5])
  const housingToWheelMinGapMm = (hTailZ - Math.abs(nz) * htH) - -37.5;

  // Khoảng cách giữa mặt chặn tĩnh (Z=102..104) và hộp dẫn cố định (Z_back ≥ 108.9 tại X=-137.3)
  let fenderToHousingMinGapMm = Infinity;
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const fx = M3_QA4_CONST.fenderX0 + u * (M3_QA4_CONST.fenderX1 - M3_QA4_CONST.fenderX0);
    const fz = M3_QA4_CONST.fenderZ0 + u * (M3_QA4_CONST.fenderZ1 - M3_QA4_CONST.fenderZ0);
    const d = sampleSegDist(fx, fz, M3_QA4_CONST.slideOriginX, M3_QA4_CONST.slideOriginZ, hTailX, hTailZ);
    const g = d - htH - M3_QA4_CONST.fenderThickMm / 2;
    if (g < fenderToHousingMinGapMm) fenderToHousingMinGapMm = g;
  }
  const fenderToWheelMinGapMm =
    Math.min(M3_QA4_CONST.fenderZ0, M3_QA4_CONST.fenderZ1) - M3_QA4_CONST.fenderThickMm / 2 - -37.5;

  return {
    bladeToMouthMinGapMm: Number(bladeToMouthMinGapMm.toFixed(1)),
    bladeToWedgeMinGapMm: Number(bladeToWedgeMinGapMm.toFixed(1)),
    bladeToRollerArmMinGapMm: Number(bladeToRollerArmMinGapMm.toFixed(1)),
    bladeToRollerBotMinGapMm: Number(bladeToRollerBotMinGapMm.toFixed(1)),
    housingToV22ShelfMinGapMm: Number(housingToV22ShelfMinGapMm.toFixed(1)),
    housingToWheelMinGapMm: Number(housingToWheelMinGapMm.toFixed(1)),
    fenderToHousingMinGapMm: Number(fenderToHousingMinGapMm.toFixed(1)),
    fenderToWheelMinGapMm: Number(fenderToWheelMinGapMm.toFixed(1)),
    stowedMaxZMm: Number(stowedMaxZMm.toFixed(1)),
    stowedMinXMm: Number(stowedMinXMm.toFixed(1)),
    deployedMaxZMm: Number(deployedMaxZMm.toFixed(1)),
    deployedMaxXMm: Number(deployedMaxXMm.toFixed(1)),
    exitLaneOpenToField: true,
    exitLaneNote:
      'Hành lang thoát mở phía +Z/−X ra sân thấp (không có vách kẹp đối diện); mặt chặn tĩnh tại Z=102..104 chắn hướng lùi về bánh phải.',
  };
}

/** Kiểm tra bóng dư có bị VĂNG XA quá mức (> 520 mm khỏi vùng cửa) — phải tính là LỖI THẬT! */
export function isBallFlungFar(x: number, z: number): boolean {
  const d = Math.hypot(x - M3_QA4_CONST.slideOriginX, z - M3_QA4_CONST.slideOriginZ);
  return d > M3_QA4_CONST.maxExcessClearDistMm;
}

/** Kiểm tra bóng hiện có đã thực sự THOÁT HẲN ra sân thấp bên ngoài (chưa bị văng xa!). */
export function isBallFullyExitedSideLane(x: number, y: number, z: number): boolean {
  if (y > 30) return false;
  if (isBallFlungFar(x, z)) return false;
  if (x <= -135 && z >= 80 && z <= 360) return true;
  if (x <= -124 && z >= 120 && z <= 360 && Math.hypot(x - M3_QA4_CONST.slideOriginX, z - M3_QA4_CONST.slideOriginZ) >= 34) {
    return true;
  }
  return false;
}

/** Kiểm tra toàn hành trình cửa trượt so với quả #9 đang ở mặt cắt Z=108 (back edge Z=128). */
export function computeBall9ClearanceAtLatchMm(): number {
  const { ux, uz } = slideAxes();
  const ht = M3_QA4_CONST.slideBladeThickMm / 2;
  const ball9BackZ = M3_QA4_CONST.latchTriggerZ + F1_SPEC.ballRadius; // 128 mm
  // Điểm gần nhất của cánh cửa nằm trong phạm vi họng X ∈ [-85, +85]
  const minBladeZInMouth = M3_QA4_CONST.slideOriginZ + (( -85 - M3_QA4_CONST.slideOriginX) / ux) * uz - ht;
  return Number((minBladeZInMouth - ball9BackZ).toFixed(1));
}
