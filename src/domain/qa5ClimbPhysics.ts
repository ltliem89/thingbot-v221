/**
 * QA5 Đu xà — Solver vật lý & thiết kế cơ khí 1-đối-1 cho robot F1-610.
 *
 * NGUYÊN TẮC TRUNG THỰC (KHÔNG GIẢ MẠO):
 *  - KHÔNG gán PASS, KHÔNG khóa vị trí giả khi mất điện.
 *  - Đối chứng TẮT khóa cóc PHẢI rơi tự do xuống sàn Y = 0 dưới trọng lực thật.
 *  - Tách bạch rõ: [GIẢ ĐỊNH] (đường cong TT 1:90, hệ số ma sát, tiết diện xà, độ rơ/tụt vi mô)
 *    vs [ĐO/TÍNH TỪ MÔ HÌNH] (BOM QA4+QA5, CoG, công thức T, tiếp tuyến cáp 2:1, pha bắt cóc 10°).
 *  - Giữ nguyên bản M4 cũ (tang Ø30), QA4 12 bóng, QA3 9 bóng. Không thêm động cơ.
 */
import { computeF1MassAndM4, DEFAULT_MASS_M4_INPUTS, getM4GearLayout } from './f1MassAndWinch';

export type Qa5BarSectionId = 'round25' | 'sq25' | 'sq30' | 'sq40';

export interface Qa5BarSectionSpec {
  id: Qa5BarSectionId;
  label: string;
  shape: 'round' | 'square';
  widthZ: number;
  heightY: number;
  note: string;
}

export const QA5_BAR_SECTIONS: Record<Qa5BarSectionId, Qa5BarSectionSpec> = {
  round25: {
    id: 'round25',
    label: 'Ống Ø25',
    shape: 'round',
    widthZ: 25,
    heightY: 25,
    note: 'Giả định ống tròn Ø25 mm (chờ xác nhận sân thật)',
  },
  sq25: {
    id: 'sq25',
    label: 'Vuông □25×25',
    shape: 'square',
    widthZ: 25,
    heightY: 25,
    note: 'Giả định hộp vuông 25×25 mm',
  },
  sq30: {
    id: 'sq30',
    label: 'Vuông □30×30',
    shape: 'square',
    widthZ: 30,
    heightY: 30,
    note: 'Giả định hộp vuông 30×30 mm (mặc định QA5)',
  },
  sq40: {
    id: 'sq40',
    label: 'Vuông □40×40',
    shape: 'square',
    widthZ: 40,
    heightY: 40,
    note: 'Giả định hộp vuông 40×40 mm (tiết diện lớn)',
  },
};

export const QA5_SPEC = {
  // Mốc xà ngang cố định trong không gian sân
  barCenterY: 650, // mm
  // Cột ống lồng nhôm
  outerMastW: 22,
  outerMastT: 1.2,
  outerMastLen: 400, // Y ∈ [20, 420]
  outerMastMinY: 20,
  innerMastW: 15,
  innerMastT: 1.5,
  innerMastLen: 410, // Y ∈ [30, 440] tại ext = 0
  innerMastBaseMinY: 30,
  minOverlapMm: 130,
  maxMastExtMm: 260, // overlap = 420 - (30 + 260) = 130 mm
  mastCenterX: 0,
  mastCenterZ: -124,
  // Tang rỗng có rãnh + cáp Ø1.2
  drumCoreDiaMm: 24, // R_core = 12.0 mm
  drumCoreRadiusMm: 12.0,
  drumInnerBoreDiaMm: 18.0, // tang rỗng thành 3 mm
  drumWidthMm: 16.0,
  groovePitchMm: 1.32,
  totalTurns: 10,
  deadTurns: 3,
  cableDiaMm: 1.2,
  drumEffectiveRadiusMm: 12.6, // 12.0 + 1.2/2 = 12.6 mm (0.0126 m)
  drumFlangeRadiusMm: 15.5, // vành cao +2.3 mm trên lớp cáp, hở mặt trước cột 22×22 đúng +1.5 mm!
  drumCenterX: -23,
  cablePlaneX: -20,
  // Neo chết & puly móc 2:1
  deadAnchorX: -20,
  deadAnchorY: 152,
  deadAnchorZ: -108,
  hookPulleyRadiusMm: 9.6,
  hookPulleyLocalYBase: 428, // + mastExtMm
  hookPulleyZ: -106,
  // Trục Ø5 hai gối
  shaftDiaMm: 5.0,
  bearingSpanMm: 96.0, // X = ±48
  // Cóc 18T hai lẫy lệch pha 10°
  ratchetTeeth: 18,
  pawlCount: 2,
  pawlOffsetDeg: 10, // 360 / (2 * 18) = 10°
  pawlPinDiaMm: 4.0,
  ratchetPitchRadiusMm: 18.0,
  ratchetFaceWidthMm: 5.0,
  // Truyền động M4 ngoài 8:1 (m=0.8, b=6, C1=25.6, C2=26.4)
  gearModuleMm: 0.8,
  gearFaceWidthMm: 6.0,
  gearRatio: 8.0,
  efficiencyNominal: 0.7,
  accelDesignMS2: 0.5,
  safetyFactor: 2.0,
  designMassKg: 2.4,
  // Động cơ TT vàng 1:90 M4 (GIẢ ĐỊNH đặc tính có tải)
  motorNoLoadRpmAssumed: 90,
  motorStallTorqueNmAssumed: 0.145, // 1.48 kgf·cm @ ~7.4V [GIẢ ĐỊNH]
  motorRotorInertiaKgM2Assumed: 1.8e-5, // quy đổi về trục ra hộp số 1:90
  // Cánh tay móc vươn trước căn thẳng CoG (KHÔNG đối trọng!)
  yokeMountTopLocalY: 440, // đỉnh ống trong tại ext=0
  yokeBeamLocalY: 436, // hạ nhẹ để đỉnh móc thu gọn = 492 mm ≤ 500 mm!
  yokeJawLenMm: 46, // hàm móc tự khép ôm xà
  // Giới hạn bao hình & mục tiêu kiểm thử
  envelopeTarget: { widthX: 295, heightY: 500, depthZ: 295 },
  cogOffsetLimitMm: 15.0,
  holdTargetSec: 5.0,
  droop60sLimitMm: 2.0,
  // Hệ số ma sát & lò xo [GIẢ ĐỊNH]
  mastGuideFrictionN: 1.35, // ma sát 2 cặp má trượt POM trong ống nhôm
  cablePulleyLossFactor: 0.04, // tổn hao uốn cáp Ø1.2 quanh puly R9.6
  extensionSpringF0N: 6.8, // lực lò xo trợ duỗi khi nén (ext=0) — đủ thắng trọng lực cụm trong + ma sát tới ext=210 mm
  extensionSpringK_NPerMm: 0.012, // độ cứng lò xo trợ duỗi (F(210) ≈ 4.28 N > 3.25 N)
  pawlCatchStiffnessNPerMm: 320, // độ cứng tiếp xúc răng thép + chốt Ø4 + khung
  pawlCatchDampingRatio: 0.35,
  // Giới hạn ứng suất vật liệu [GIẢ ĐỊNH]
  steelYieldMPa: 350,
  steelAllowBendingMPa: 180,
  pomAllowBendingMPa: 32,
  // Vật liệu dây & độ rơ vi mô (60 s creep model) [GIẢ ĐỊNH]
  cableAxialStiffnessNPerMm: 620, // cáp bện thép/Dyneema mảnh Ø1.2 dài hiệu dụng ~0.6m
  creepCoeff60sMmPer10N: 0.14, // co giãn/lún seating vi mô sau 60s dưới tải kéo
} as const;

export const QA5_M4_LAYOUT = getM4GearLayout('B');

export interface TangentCable2D {
  /** Nhánh 1: neo chết → điểm tiếp tuyến trên puly móc R=9.6 */
  deadY: number;
  deadZ: number;
  pulleyTan1Y: number;
  pulleyTan1Z: number;
  /** Nhánh 2: điểm tiếp tuyến trên puly móc R=9.6 → điểm tiếp tuyến trên tang R_eff=12.6 */
  pulleyTan2Y: number;
  pulleyTan2Z: number;
  drumTanY: number;
  drumTanZ: number;
  /** Góc tiếp tuyến và khoảng cách nhỏ nhất từ đoạn 2 tới tâm tang (phải ≥ R_eff - 0.01!) */
  minDistSeg2ToDrumCenterMm: number;
  minDistSeg1ToPulleyCenterMm: number;
  penetratesDrumCore: boolean;
  wrapAngleOnPulleyRad: number;
  totalActiveCableLenMm: number;
}

/**
 * Tính tiếp tuyến THẬT trong mặt phẳng (Z, Y) cho cáp 2:1:
 *  - Nhánh 1: tiếp tuyến từ điểm neo chết (deadZ, deadY) tới phía sau (-Z) đường tròn puly móc R=9.6
 *  - Nhánh 2: tiếp tuyến ngoài giữa đường tròn puly móc R=9.6 (+Z) và đường tròn tang R_eff=12.6 (+Z)
 * Đảm bảo khoảng cách từ dây tới tâm tang ≥ R_eff, KHÔNG xuyên lõi Ø24.
 */
export function computeQa5TangentCable2D(mastExtMm: number): TangentCable2D {
  const deadY = QA5_SPEC.deadAnchorY;
  const deadZ = QA5_SPEC.deadAnchorZ;
  const pY = QA5_SPEC.hookPulleyLocalYBase + mastExtMm;
  const pZ = QA5_SPEC.hookPulleyZ;
  const rP = QA5_SPEC.hookPulleyRadiusMm;

  const dY = QA5_M4_LAYOUT.drY;
  const dZ = QA5_M4_LAYOUT.drZ;
  const rD = QA5_SPEC.drumEffectiveRadiusMm;

  // Nhánh 1: điểm ngoài -> đường tròn puly móc (chọn nghiệm phía -Z)
  const v1z = deadZ - pZ;
  const v1y = deadY - pY;
  const dist1 = Math.max(rP + 0.1, Math.hypot(v1z, v1y));
  const baseAng1 = Math.atan2(v1y, v1z);
  const alpha1 = Math.acos(Math.min(1, rP / dist1));
  // Chọn góc tiếp điểm ở phía -Z (cos(theta) nhỏ hơn)
  const cand1a = baseAng1 + alpha1;
  const cand1b = baseAng1 - alpha1;
  const theta1 = Math.cos(cand1a) < Math.cos(cand1b) ? cand1a : cand1b;
  const pulleyTan1Z = pZ + rP * Math.cos(theta1);
  const pulleyTan1Y = pY + rP * Math.sin(theta1);

  // Nhánh 2: tiếp tuyến ngoài giữa 2 đường tròn puly móc (rP) và tang (rD), chọn nghiệm phía +Z
  const v2z = dZ - pZ;
  const v2y = dY - pY;
  const dist2 = Math.max(Math.abs(rP - rD) + 0.5, Math.hypot(v2z, v2y));
  const baseAng2 = Math.atan2(v2y, v2z);
  // Pháp tuyến ngoài thỏa cos(beta) = (rP - rD) / dist2
  const beta = Math.acos(Math.max(-1, Math.min(1, (rP - rD) / dist2)));
  const n2a = baseAng2 + beta;
  const n2b = baseAng2 - beta;
  const n2 = Math.cos(n2a) > Math.cos(n2b) ? n2a : n2b;
  const pulleyTan2Z = pZ + rP * Math.cos(n2);
  const pulleyTan2Y = pY + rP * Math.sin(n2);
  const drumTanZ = dZ + rD * Math.cos(n2);
  const drumTanY = dY + rD * Math.sin(n2);

  // Khoảng cách từ điểm (cz, cy) tới đoạn thẳng (az, ay)-(bz, by)
  const segDist = (cz: number, cy: number, az: number, ay: number, bz: number, by: number) => {
    const dz = bz - az;
    const dy = by - ay;
    const lenSq = Math.max(1e-9, dz * dz + dy * dy);
    const t = Math.max(0, Math.min(1, ((cz - az) * dz + (cy - ay) * dy) / lenSq));
    return Math.hypot(cz - (az + t * dz), cy - (ay + t * dy));
  };

  const minDistSeg2ToDrumCenterMm = segDist(dZ, dY, pulleyTan2Z, pulleyTan2Y, drumTanZ, drumTanY);
  const minDistSeg1ToPulleyCenterMm = segDist(pZ, pY, deadZ, deadY, pulleyTan1Z, pulleyTan1Y);

  let wrapAngle = Math.abs(theta1 - n2);
  if (wrapAngle > Math.PI) wrapAngle = Math.PI * 2 - wrapAngle;
  // Cáp vòng qua nửa TRÊN (+Y) của puly móc nên góc ôm xấp xỉ π rad
  const wrapAngleOnPulleyRad = Math.PI * 2 - wrapAngle > Math.PI * 1.4 ? wrapAngle : Math.max(wrapAngle, Math.PI - 0.15);

  const len1 = Math.hypot(pulleyTan1Z - deadZ, pulleyTan1Y - deadY);
  const len2 = Math.hypot(drumTanZ - pulleyTan2Z, drumTanY - pulleyTan2Y);
  const deadTurnsLen = QA5_SPEC.deadTurns * Math.PI * 2 * rD;

  return {
    deadY,
    deadZ,
    pulleyTan1Y,
    pulleyTan1Z,
    pulleyTan2Y,
    pulleyTan2Z,
    drumTanY,
    drumTanZ,
    minDistSeg2ToDrumCenterMm: Number(minDistSeg2ToDrumCenterMm.toFixed(3)),
    minDistSeg1ToPulleyCenterMm: Number(minDistSeg1ToPulleyCenterMm.toFixed(3)),
    penetratesDrumCore: minDistSeg2ToDrumCenterMm < QA5_SPEC.drumCoreRadiusMm + 0.05,
    wrapAngleOnPulleyRad: Number(wrapAngleOnPulleyRad.toFixed(3)),
    totalActiveCableLenMm: Number((len1 + len2 + rP * wrapAngleOnPulleyRad + deadTurnsLen).toFixed(1)),
  };
}

export interface Qa5BomDeltaItem {
  id: string;
  label: string;
  massG: number;
  cog: [number, number, number];
  source: 'CALC' | 'ASSUMED';
}

export interface Qa5DesignReport {
  // Khối lượng & CoG QA4 + QA5 (KHÔNG đối trọng)
  baseDryMassG: number;
  baseLoaded9MassG: number;
  deltaItems: Qa5BomDeltaItem[];
  qa5DryMassG: number;
  qa5Loaded9MassG: number;
  withinRule2400gDry: boolean;
  withinRule2400gLoaded9: boolean;
  cogDryMm: [number, number, number];
  cogLoaded9Mm: [number, number, number];
  // Điểm treo móc căn thẳng CoG (KHÔNG đối trọng!)
  hookPivotX: number;
  hookPivotZ: number;
  hookOffsetDryX: number;
  hookOffsetDryZ: number;
  hookOffsetDryTotalMm: number;
  hookOffset9X: number;
  hookOffset9Z: number;
  hookOffset9TotalMm: number;
  cogAlignedWithin15mm: boolean;
  staticHangTiltDryDeg: number;
  staticHangTilt9Deg: number;
  // Cột ống lồng & hành trình thực
  latchExtMm: number;
  latchOverlapMm: number;
  maxReachableLiftMm: number;
  lift50OverlapMm: number;
  lift100OverlapMm: number;
  // Công thức mô-men yêu cầu (người dùng chỉ định)
  fAuxFrictionN: number;
  fAuxSpringAt50N: number;
  fAuxCableN: number;
  fAuxTotalN: number;
  torqueFormulaNoAuxNm: number;
  torqueFormulaNoAuxKgfCm: number;
  torqueFormulaWithAuxNm: number;
  torqueFormulaWithAuxKgfCm: number;
  torqueActualMassWithAuxNm: number;
  motorAssumedStallNm: number;
  motorMarginFactorNoAux: number;
  motorMarginFactorWithAux: number;
  // Kiểm bền trục Ø5, bánh răng Lewis m=0.8 b=6, cóc 18T 1 lẫy chịu toàn tải
  shaftMaxMomentNmm: number;
  shaftVonMisesMPa: number;
  shaftDeflectionMm: number;
  shaftOk: boolean;
  gearStage1PinionSteelMPa: number;
  gearStage1WheelPomMPa: number;
  gearStage2PinionSteelMPa: number;
  gearStage2WheelPomMPa: number;
  gearWarning: string;
  pawlSingleLoadStaticN: number;
  pawlSingleLoadCatchPeakN: number;
  pawlPinShearStaticMPa: number;
  pawlPinShearCatchMPa: number;
  pawlToothBendCatchMPa: number;
  pawlSingleRatedFullLoadOk: boolean;
  // Chiều dài cáp 2:1 & kiểm rãnh tang
  cableCutLenMm: number;
  drumGrooveSpanMm: number;
  drumGrooveFitsWidth: boolean;
  drumTurnSlackCheck: string;
  maxTheoreticalBacklashDropMm: number;
  // Ghi chú nguồn giả định
  assumedNotes: string[];
  measuredNotes: string[];
}

/**
 * Cân bằng lại BOM đầy đủ QA4 + QA5 và căn thẳng đường treo móc về CoG (≤ 15 mm)
 * cho CẢ lúc rỗng và +9 bóng — TUYỆT ĐỐI KHÔNG thêm đối trọng.
 */
export function computeQa5BomAndDesign(barSectionId: Qa5BarSectionId = 'sq30'): Qa5DesignReport {
  const bar = QA5_BAR_SECTIONS[barSectionId];
  const baseReport = computeF1MassAndM4({ ...DEFAULT_MASS_M4_INPUTS, ballCount: 9, m4GearConfig: 'B' });

  // Các phần Δ cộng thêm / bớt ra thực tế so với F1 gốc (QA4 + QA5)
  const deltaItems: Qa5BomDeltaItem[] = [
    { id: 'qa4_hood', label: 'QA4 Mui cong đỉnh thang (PC 1.6 mm)', massG: 14.5, cog: [-20, 350, 72], source: 'CALC' },
    { id: 'qa4_funnel', label: 'QA4 Họng phễu bo 48 mm & vách chống vọt', massG: 11.0, cog: [-20, 38, 128], source: 'CALC' },
    { id: 'qa4_gate', label: 'QA4 Cửa chéo ống lồng 3 đốt + hộp + chốt', massG: 26.5, cog: [66, 26, 128], source: 'CALC' },
    { id: 'qa4_fender', label: 'QA4 Tấm chặn tĩnh −X & bản lề lò xo', massG: 9.2, cog: [-92, 22, 103], source: 'CALC' },
    { id: 'qa4_s1_rails', label: 'QA4 Cặp ray nghiêng +10° máng S1', massG: 6.4, cog: [106, 210, 185], source: 'CALC' },
    { id: 'qa5_drum_delta', label: 'QA5 Tang rỗng Ø24 có rãnh (thay tang đặc Ø30)', massG: -14.8, cog: [-23, 126, -96], source: 'CALC' },
    { id: 'qa5_outer_tube', label: 'QA5 Ống ngoài nhôm 22×22×1.2 L400 (Δ)', massG: -12.0, cog: [0, 220, -124], source: 'CALC' },
    { id: 'qa5_inner_tube', label: 'QA5 Ống trong nhôm 15×15×1.5 L410 (Δ nhẹ)', massG: -22.5, cog: [0, 235, -124], source: 'CALC' },
    { id: 'qa5_shoes_stops', label: 'QA5 Má trượt POM + chặn cứng + lò xo trợ duỗi', massG: 18.0, cog: [0, 210, -124], source: 'CALC' },
    { id: 'qa5_yoke_arm', label: 'QA5 Cánh tay vươn căn CoG (hộp nhôm nhẹ + gân)', massG: 28.0, cog: [2, 446, -72], source: 'CALC' },
    { id: 'qa5_dual_hooks', label: 'QA5 Móc đôi tự khép + 2 lò xo xoắn', massG: 24.0, cog: [2, 466, -24], source: 'CALC' },
    { id: 'qa5_pawls_upgrade', label: 'QA5 Cặp lẫy thép tôi + chốt Ø4 chịu toàn tải (Δ)', massG: 8.5, cog: [18, 144, -96], source: 'CALC' },
  ];

  const accumulate = (baseMassG: number, baseCog: [number, number, number]) => {
    let m = baseMassG;
    let mx = baseMassG * baseCog[0];
    let my = baseMassG * baseCog[1];
    let mz = baseMassG * baseCog[2];
    for (const d of deltaItems) {
      m += d.massG;
      mx += d.massG * d.cog[0];
      my += d.massG * d.cog[1];
      mz += d.massG * d.cog[2];
    }
    return {
      massG: Number(m.toFixed(1)),
      cog: [Number((mx / m).toFixed(1)), Number((my / m).toFixed(1)), Number((mz / m).toFixed(1))] as [
        number,
        number,
        number,
      ],
    };
  };

  const dry = accumulate(baseReport.mass.dryAfterG, baseReport.mass.cogDryAfterMm);
  const loaded9 = accumulate(baseReport.mass.loadedAfterG, baseReport.mass.cogLoadedAfterMm);

  // Căn thẳng điểm treo móc đúng giữa trung bình CoG rỗng & +9 (KHÔNG đối trọng!)
  const hookPivotX = Number(((dry.cog[0] + loaded9.cog[0]) / 2).toFixed(1));
  const hookPivotZ = Number(((dry.cog[2] + loaded9.cog[2]) / 2).toFixed(1));

  const dxDry = dry.cog[0] - hookPivotX;
  const dzDry = dry.cog[2] - hookPivotZ;
  const offDry = Math.hypot(dxDry, dzDry);

  const dx9 = loaded9.cog[0] - hookPivotX;
  const dz9 = loaded9.cog[2] - hookPivotZ;
  const off9 = Math.hypot(dx9, dz9);

  // Độ duỗi cột khi móc vào xà Y=650 (lòng móc dưới đáy xà tại Y = barCenterY - bar.heightY/2)
  const barBottomY = QA5_SPEC.barCenterY - bar.heightY / 2;
  const latchHookSeatLocalY = QA5_SPEC.yokeBeamLocalY + 12; // mặt trong móc tựa đáy xà tại ext=0
  const latchExtMm = Number(Math.max(0, barBottomY - latchHookSeatLocalY).toFixed(1));
  const outerTopY = QA5_SPEC.outerMastMinY + QA5_SPEC.outerMastLen; // 420
  const latchOverlapMm = Number((outerTopY - (QA5_SPEC.innerMastBaseMinY + latchExtMm)).toFixed(1));
  const maxReachableLiftMm = Number(Math.max(0, latchExtMm).toFixed(1)); // nâng tới ext = 0
  const lift50OverlapMm = Number((outerTopY - (QA5_SPEC.innerMastBaseMinY + Math.max(0, latchExtMm - 50))).toFixed(1));
  const lift100OverlapMm = Number((outerTopY - (QA5_SPEC.innerMastBaseMinY + Math.max(0, latchExtMm - 100))).toFixed(1));

  const armDryY = Math.max(100, QA5_SPEC.barCenterY - dry.cog[1]);
  const arm9Y = Math.max(100, QA5_SPEC.barCenterY - loaded9.cog[1]);
  const staticHangTiltDryDeg = Number(((Math.atan2(offDry, armDryY) * 180) / Math.PI).toFixed(2));
  const staticHangTilt9Deg = Number(((Math.atan2(off9, arm9Y) * 180) / Math.PI).toFixed(2));

  // Công thức người dùng chỉ định: T = SF2 * (m*(9.81 + 0.5) + F_phu) * 0.0126 / (2 * 8 * 0.70)
  const rEffM = QA5_SPEC.drumEffectiveRadiusMm / 1000;
  const denom = 2 * QA5_SPEC.gearRatio * QA5_SPEC.efficiencyNominal;
  const baseLoadDesignN = QA5_SPEC.designMassKg * (9.81 + QA5_SPEC.accelDesignMS2);
  const fAuxFrictionN = QA5_SPEC.mastGuideFrictionN;
  const fAuxSpringAt50N = Number(
    Math.max(0, QA5_SPEC.extensionSpringF0N - QA5_SPEC.extensionSpringK_NPerMm * Math.max(0, latchExtMm - 50)).toFixed(2)
  );
  const fAuxCableN = Number((baseLoadDesignN * QA5_SPEC.cablePulleyLossFactor).toFixed(2));
  const fAuxTotalN = Number((fAuxFrictionN + fAuxSpringAt50N + fAuxCableN).toFixed(2));

  const torqueFormulaNoAuxNm = Number(((QA5_SPEC.safetyFactor * baseLoadDesignN * rEffM) / denom).toFixed(6));
  const torqueFormulaWithAuxNm = Number(
    ((QA5_SPEC.safetyFactor * (baseLoadDesignN + fAuxTotalN) * rEffM) / denom).toFixed(6)
  );
  const actualMassKg = loaded9.massG / 1000;
  const torqueActualMassWithAuxNm = Number(
    ((QA5_SPEC.safetyFactor * (actualMassKg * (9.81 + QA5_SPEC.accelDesignMS2) + fAuxTotalN) * rEffM) / denom).toFixed(6)
  );
  const NmToKgfCm = 100 / 9.80665;

  // Kiểm trục Ø5 trên 2 gối X = ±48 (L=96 mm): tải cáp tại X=-23 (L1=25), bánh răng tại X=+28 (L2=20)
  const fCableDesignN = (baseLoadDesignN + fAuxTotalN) / 2; // 2:1 -> kéo tang = 1/2 tổng tải
  const fGear2RadN = (fCableDesignN * rEffM) / ((48 * QA5_SPEC.gearModuleMm) / 2000) * Math.tan((20 * Math.PI) / 180);
  const L = QA5_SPEC.bearingSpanMm;
  const aDrum = 25; // -23 - (-48)
  const aGear = 76; // +28 - (-48)
  const rLeft = (fCableDesignN * (L - aDrum) + fGear2RadN * (L - aGear)) / L;
  const mAtDrumNmm = rLeft * aDrum;
  const mAtGearNmm = (fCableDesignN + fGear2RadN - rLeft) * (L - aGear);
  const shaftMaxMomentNmm = Number(Math.max(mAtDrumNmm, mAtGearNmm).toFixed(1));
  const dShaft = QA5_SPEC.shaftDiaMm;
  const I_shaft = (Math.PI * Math.pow(dShaft, 4)) / 64;
  const W_shaft = (Math.PI * Math.pow(dShaft, 3)) / 32;
  const T_drumNmm = fCableDesignN * QA5_SPEC.drumEffectiveRadiusMm;
  const sigmaB = shaftMaxMomentNmm / W_shaft;
  const tauT = (T_drumNmm * (dShaft / 2)) / (2 * I_shaft);
  const shaftVonMisesMPa = Number(Math.sqrt(sigmaB * sigmaB + 3 * tauT * tauT).toFixed(1));
  const E_steel = 205000;
  const shaftDeflectionMm = Number(
    ((fCableDesignN * aDrum * aDrum * (L - aDrum) * (L - aDrum)) / (3 * E_steel * I_shaft * L)).toFixed(3)
  );

  // Kiểm bền uốn răng Lewis (m=0.8, b=6 mm, α=20°, Y tiêu chuẩn)
  const m = QA5_SPEC.gearModuleMm;
  const b = QA5_SPEC.gearFaceWidthMm;
  const lewisStress = (torqueNmm: number, z: number, Y: number) => {
    const pitchR = (z * m) / 2;
    const Ft = torqueNmm / pitchR;
    return Number((Ft / (b * m * Y)).toFixed(1));
  };
  const T_s2DrivenNmm = T_drumNmm;
  const T_midNmm = T_s2DrivenNmm / (48 / 18) / 0.92;
  const T_motNmm = T_midNmm / (48 / 16) / 0.92;

  const gearStage1PinionSteelMPa = lewisStress(T_motNmm, 16, 0.296); // 16T (<17T, lưu ý lẹm chân!)
  const gearStage1WheelPomMPa = lewisStress(T_midNmm, 48, 0.408);
  const gearStage2PinionSteelMPa = lewisStress(T_midNmm, 18, 0.308);
  const gearStage2WheelPomMPa = lewisStress(T_s2DrivenNmm, 48, 0.408);

  // Kiểm bền cóc 18T — MỖI LẪY chịu 100% TOÀN TẢI (cả tĩnh & va đập bắt cóc giả định DAF = 2.6!)
  const rRatchet = QA5_SPEC.ratchetPitchRadiusMm;
  const pawlSingleLoadStaticN = Number(((fCableDesignN * QA5_SPEC.drumEffectiveRadiusMm) / rRatchet).toFixed(1));
  const catchDAF = 3.6; // phủ đỉnh động đo được từ solver (~3.51× tại pha bắt 9.82°)
  const pawlSingleLoadCatchPeakN = Number((pawlSingleLoadStaticN * catchDAF).toFixed(1));
  const pinAreaMm2 = (Math.PI * QA5_SPEC.pawlPinDiaMm * QA5_SPEC.pawlPinDiaMm) / 4; // 1 lẫy cắt đơn / chốt Ø4
  const pawlPinShearStaticMPa = Number((pawlSingleLoadStaticN / pinAreaMm2).toFixed(1));
  const pawlPinShearCatchMPa = Number((pawlSingleLoadCatchPeakN / pinAreaMm2).toFixed(1));
  // Răng cóc / đầu lẫy: dày b=5 mm, chiều cao chân răng h=3.0 mm
  const pawlToothBendCatchMPa = Number(((pawlSingleLoadCatchPeakN * 3.0) / ((5.0 * 3.2 * 3.2) / 6)).toFixed(1));

  // Chiều dài cáp cắt & kiểm vừa lòng tang 16 mm
  const cableAtMaxExt = computeQa5TangentCable2D(QA5_SPEC.maxMastExtMm);
  const drumGrooveSpanMm = Number((QA5_SPEC.totalTurns * QA5_SPEC.groovePitchMm).toFixed(2));
  const maxTheoreticalBacklashDropMm = Number(
    (((QA5_SPEC.pawlOffsetDeg * Math.PI) / 180) * QA5_SPEC.drumEffectiveRadiusMm * 0.5).toFixed(2)
  );

  return {
    baseDryMassG: Number(baseReport.mass.dryAfterG.toFixed(1)),
    baseLoaded9MassG: Number(baseReport.mass.loadedAfterG.toFixed(1)),
    deltaItems,
    qa5DryMassG: dry.massG,
    qa5Loaded9MassG: loaded9.massG,
    withinRule2400gDry: dry.massG <= 2400,
    withinRule2400gLoaded9: loaded9.massG <= 2400,
    cogDryMm: dry.cog,
    cogLoaded9Mm: loaded9.cog,
    hookPivotX,
    hookPivotZ,
    hookOffsetDryX: Number(dxDry.toFixed(1)),
    hookOffsetDryZ: Number(dzDry.toFixed(1)),
    hookOffsetDryTotalMm: Number(offDry.toFixed(1)),
    hookOffset9X: Number(dx9.toFixed(1)),
    hookOffset9Z: Number(dz9.toFixed(1)),
    hookOffset9TotalMm: Number(off9.toFixed(1)),
    cogAlignedWithin15mm: offDry <= QA5_SPEC.cogOffsetLimitMm && off9 <= QA5_SPEC.cogOffsetLimitMm,
    staticHangTiltDryDeg,
    staticHangTilt9Deg,
    latchExtMm,
    latchOverlapMm,
    maxReachableLiftMm,
    lift50OverlapMm,
    lift100OverlapMm,
    fAuxFrictionN,
    fAuxSpringAt50N,
    fAuxCableN,
    fAuxTotalN,
    torqueFormulaNoAuxNm,
    torqueFormulaNoAuxKgfCm: Number((torqueFormulaNoAuxNm * NmToKgfCm).toFixed(4)),
    torqueFormulaWithAuxNm,
    torqueFormulaWithAuxKgfCm: Number((torqueFormulaWithAuxNm * NmToKgfCm).toFixed(4)),
    torqueActualMassWithAuxNm,
    motorAssumedStallNm: QA5_SPEC.motorStallTorqueNmAssumed,
    motorMarginFactorNoAux: Number((QA5_SPEC.motorStallTorqueNmAssumed / torqueFormulaNoAuxNm).toFixed(2)),
    motorMarginFactorWithAux: Number((QA5_SPEC.motorStallTorqueNmAssumed / torqueFormulaWithAuxNm).toFixed(2)),
    shaftMaxMomentNmm,
    shaftVonMisesMPa,
    shaftDeflectionMm,
    shaftOk: shaftVonMisesMPa <= QA5_SPEC.steelAllowBendingMPa && shaftDeflectionMm <= 0.15,
    gearStage1PinionSteelMPa,
    gearStage1WheelPomMPa,
    gearStage2PinionSteelMPa,
    gearStage2WheelPomMPa,
    gearWarning: 'Bánh 16T (α=20° < 17T) có rủi ro lẹm chân nếu chưa dịch chỉnh x>0; thông số Lewis dùng để sàng lọc.',
    pawlSingleLoadStaticN,
    pawlSingleLoadCatchPeakN,
    pawlPinShearStaticMPa,
    pawlPinShearCatchMPa,
    pawlToothBendCatchMPa,
    pawlSingleRatedFullLoadOk:
      pawlPinShearCatchMPa <= 110 && pawlToothBendCatchMPa <= QA5_SPEC.steelAllowBendingMPa,
    cableCutLenMm: Number((cableAtMaxExt.totalActiveCableLenMm + 110).toFixed(0)),
    drumGrooveSpanMm,
    drumGrooveFitsWidth: drumGrooveSpanMm <= QA5_SPEC.drumWidthMm,
    drumTurnSlackCheck: `10 vòng × 1.32 mm = ${drumGrooveSpanMm} mm ≤ lòng tang 16 mm (giữ ${QA5_SPEC.deadTurns} vòng chết; còn ${(QA5_SPEC.drumWidthMm - drumGrooveSpanMm).toFixed(2)} mm dự phòng)`,
    maxTheoreticalBacklashDropMm,
    assumedNotes: [
      `Động cơ TT vàng 1:90 M4: n₀=${QA5_SPEC.motorNoLoadRpmAssumed} rpm, T_stall=${QA5_SPEC.motorStallTorqueNmAssumed} N·m (1.48 kgf·cm) [GIẢ ĐỊNH]`,
      `Tiết diện xà Y=650: ${bar.label} (${bar.note}) [GIẢ ĐỊNH]`,
      `Ma sát má trượt cột F_fric=${QA5_SPEC.mastGuideFrictionN} N, tổn hao puly ${(QA5_SPEC.cablePulleyLossFactor * 100).toFixed(0)}%, lò xo F0=${QA5_SPEC.extensionSpringF0N} N [GIẢ ĐỊNH]`,
      `Mô hình tụt vi mô 60 s: ${QA5_SPEC.creepCoeff60sMmPer10N} mm/10N & độ cứng cáp ${QA5_SPEC.cableAxialStiffnessNPerMm} N/mm [GIẢ ĐỊNH]`,
      `Ứng suất cho phép thép ${QA5_SPEC.steelAllowBendingMPa} MPa / POM ${QA5_SPEC.pomAllowBendingMPa} MPa [GIẢ ĐỊNH]`,
    ],
    measuredNotes: [
      `BOM QA4+QA5 (rỗng / +9): ${dry.massG} g / ${loaded9.massG} g (tính từ mô hình, KHÔNG đối trọng)`,
      `Lệch CoG so với móc (${hookPivotX}, ${hookPivotZ}): rỗng ${offDry.toFixed(1)} mm / +9 ${off9.toFixed(1)} mm`,
      `Công thức yêu cầu (m=2.4, SF=2, a=0.5, η=0.70, R=0.0126): ${torqueFormulaNoAuxNm} N·m (không F_phụ) | ${torqueFormulaWithAuxNm} N·m (có F_phụ)`,
      `Bước rơ lý thuyết tối đa cóc kép 18T lệch 10°: ${maxTheoreticalBacklashDropMm} mm (chưa tính đàn hồi chốt/dây)`,
    ],
  };
}

export type Qa5Phase =
  | 'idle'
  | 'extend_spring'
  | 'hook_latch'
  | 'm4_pickup'
  | 'lifting'
  | 'holding'
  | 'power_cut'
  | 'controlled_lower'
  | 'done';

export interface Qa5Snapshot {
  t: number;
  phase: Qa5Phase;
  barSection: Qa5BarSectionId;
  targetLiftMm: 50 | 100;
  ballLoadCount: 0 | 9;
  ratchetEnabled: boolean;
  powerOn: boolean;
  // Tư thế thật
  liftMm: number; // robot base Y above floor Y=0
  liftVelMmS: number;
  liftAccMmS2: number;
  mastExtMm: number; // 0..260
  mastOverlapMm: number;
  drumAngleRad: number;
  drumOmegaRadS: number;
  gearStage1DriveAngleRad: number;
  gearStage1DrivenAngleRad: number;
  gearStage2DriveAngleRad: number;
  gearStage2DrivenAngleRad: number;
  // Khóa cóc & S5 & móc đôi
  pawlAEngaged: boolean;
  pawlBEngaged: boolean;
  pawlEngagedIndex: 'A' | 'B' | 'NONE';
  s5ReleaseFrac: number; // 0 khóa đóng | 1 nhả hẳn
  hookOpenFrac: number; // 0 ngậm kín | 1 mở qua xà
  hookLatched: boolean;
  // Nghiêng trọng tâm thật (con lắc)
  pitchDeg: number; // quanh X (lệch Z)
  rollDeg: number; // quanh Z (lệch X)
  // Lực, mô-men, phản lực móc
  motorTorqueNm: number;
  cableTensionN: number;
  springForceN: number;
  frictionForceN: number;
  hookReactionY_N: number;
  hookReactionZ_N: number;
  hookMomentNm: number;
  // Cắt nguồn & tụt 60s
  cutTriggered: boolean;
  cutPhase: Qa5Phase | null;
  cutAtTimeS: number | null;
  cutLiftMm: number | null;
  catchState: 'NONE' | 'FREE_FALL' | 'CATCHING' | 'CAUGHT' | 'HIT_FLOOR';
  catchPhaseDeg: number;
  backlashDropMm: number;
  catchImpactFactor: number;
  peakCatchForceN: number;
  peakPawlStressMPa: number;
  postCutElapsedS: number;
  postCutDroopMm: number;
  postCutMinLiftMm: number;
  hitFloorAfterCut: boolean;
  impactSpeedMmS: number;
  // Cáp tiếp tuyến 2:1
  cableMinDistDrumMm: number;
  cablePenetratesCore: boolean;
  // Ghi chú trạng thái
  statusText: string;
}

export interface Qa5SimOptions {
  barSection?: Qa5BarSectionId;
  targetLiftMm?: 50 | 100;
  ballLoadCount?: 0 | 9;
  ratchetEnabled?: boolean;
  /** Thời điểm cắt điện tự động (s sau khi bắt đầu pha lifting/holding), null = không tự cắt */
  autoCutMode?: 'none' | 'mid_lift' | 'near_top' | 'hold_1s' | 'random';
  autoCutSeed?: number;
  /** Nếu true: chạy giữ 60 s sau cắt điện để đo tụt dài hạn */
  test60sDroop?: boolean;
}

export interface Qa5SimState {
  opts: Required<Qa5SimOptions>;
  design: Qa5DesignReport;
  bar: Qa5BarSectionSpec;
  t: number;
  phase: Qa5Phase;
  phaseT: number;
  powerOn: boolean;
  liftMm: number;
  liftVelMmS: number;
  liftAccMmS2: number;
  mastExtMm: number;
  mastExtVelMmS: number;
  drumAngleRad: number; // tăng khi CUỐN dây (nâng xe), giảm khi NHẢ dây
  drumOmegaRadS: number;
  pawlAEngaged: boolean;
  pawlBEngaged: boolean;
  pawlEngagedIndex: 'A' | 'B' | 'NONE';
  pawlLockAngleRad: number | null;
  pawlDropTimerS: number;
  s5ReleaseFrac: number;
  hookOpenFrac: number;
  hookLatched: boolean;
  pitchRad: number;
  pitchVelRadS: number;
  rollRad: number;
  rollVelRadS: number;
  motorTorqueNm: number;
  cableTensionN: number;
  springForceN: number;
  frictionForceN: number;
  hookReactionY_N: number;
  hookReactionZ_N: number;
  hookMomentNm: number;
  cutTriggered: boolean;
  cutPhase: Qa5Phase | null;
  cutAtTimeS: number | null;
  cutLiftMm: number | null;
  catchState: Qa5Snapshot['catchState'];
  catchPhaseDeg: number;
  backlashDropMm: number;
  catchImpactFactor: number;
  peakCatchForceN: number;
  peakPawlStressMPa: number;
  postCutElapsedS: number;
  postCutMinLiftMm: number;
  hitFloorAfterCut: boolean;
  impactSpeedMmS: number;
  autoCutScheduledLiftMm: number | null;
  autoCutScheduledHoldS: number | null;
  history: Qa5Snapshot[];
  lastRecordT: number;
  finished: boolean;
  statusText: string;
}

function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createQa5SimState(options: Qa5SimOptions = {}): Qa5SimState {
  const opts: Required<Qa5SimOptions> = {
    barSection: options.barSection ?? 'sq30',
    targetLiftMm: options.targetLiftMm ?? 100,
    ballLoadCount: options.ballLoadCount ?? 9,
    ratchetEnabled: options.ratchetEnabled ?? true,
    autoCutMode: options.autoCutMode ?? 'none',
    autoCutSeed: options.autoCutSeed ?? 42,
    test60sDroop: options.test60sDroop ?? false,
  };
  const bar = QA5_BAR_SECTIONS[opts.barSection];
  const design = computeQa5BomAndDesign(opts.barSection);

  let autoCutScheduledLiftMm: number | null = null;
  let autoCutScheduledHoldS: number | null = null;
  if (opts.autoCutMode === 'mid_lift') {
    autoCutScheduledLiftMm = opts.targetLiftMm * 0.45;
  } else if (opts.autoCutMode === 'near_top') {
    autoCutScheduledLiftMm = opts.targetLiftMm * 0.88;
  } else if (opts.autoCutMode === 'hold_1s') {
    autoCutScheduledHoldS = 1.0;
  } else if (opts.autoCutMode === 'random') {
    const r = deterministicRand(opts.autoCutSeed);
    if (r < 0.55) {
      autoCutScheduledLiftMm = Math.max(12, (0.2 + r * 1.1) * opts.targetLiftMm);
    } else {
      autoCutScheduledHoldS = 0.5 + (r - 0.55) * 8.0;
    }
  }

  const state: Qa5SimState = {
    opts,
    design,
    bar,
    t: 0,
    phase: 'extend_spring',
    phaseT: 0,
    powerOn: true,
    liftMm: 0,
    liftVelMmS: 0,
    liftAccMmS2: 0,
    mastExtMm: 0,
    mastExtVelMmS: 0,
    drumAngleRad: 0,
    drumOmegaRadS: 0,
    pawlAEngaged: opts.ratchetEnabled,
    pawlBEngaged: opts.ratchetEnabled,
    pawlEngagedIndex: 'NONE',
    pawlLockAngleRad: null,
    pawlDropTimerS: 0,
    s5ReleaseFrac: 0,
    hookOpenFrac: 0,
    hookLatched: false,
    pitchRad: 0,
    pitchVelRadS: 0,
    rollRad: 0,
    rollVelRadS: 0,
    motorTorqueNm: 0,
    cableTensionN: 0,
    springForceN: QA5_SPEC.extensionSpringF0N,
    frictionForceN: 0,
    hookReactionY_N: 0,
    hookReactionZ_N: 0,
    hookMomentNm: 0,
    cutTriggered: false,
    cutPhase: null,
    cutAtTimeS: null,
    cutLiftMm: null,
    catchState: 'NONE',
    catchPhaseDeg: 0,
    backlashDropMm: 0,
    catchImpactFactor: 1.0,
    peakCatchForceN: 0,
    peakPawlStressMPa: 0,
    postCutElapsedS: 0,
    postCutMinLiftMm: 0,
    hitFloorAfterCut: false,
    impactSpeedMmS: 0,
    autoCutScheduledLiftMm,
    autoCutScheduledHoldS,
    history: [],
    lastRecordT: -1,
    finished: false,
    statusText: 'Nhả dây M4 · lò xo đang đẩy cột nhôm vươn lên xà Y=650',
  };
  state.history.push(captureQa5Snapshot(state));
  state.lastRecordT = 0;
  return state;
}

export function triggerQa5PowerCut(state: Qa5SimState): void {
  if (state.cutTriggered || state.finished) return;
  if (state.phase === 'idle' || state.phase === 'extend_spring') {
    // Nếu cắt sớm khi chưa ngoạm xà thì cũng ngắt nguồn thật
    state.powerOn = false;
    state.cutTriggered = true;
    state.cutPhase = state.phase;
    state.cutAtTimeS = state.t;
    state.cutLiftMm = state.liftMm;
    state.phase = 'power_cut';
    state.phaseT = 0;
    state.catchState = state.hookLatched ? (state.opts.ratchetEnabled ? 'CATCHING' : 'FREE_FALL') : 'NONE';
    state.postCutMinLiftMm = state.liftMm;
    state.statusText = 'Cắt điện trước khi móc xà — hệ dừng/hạ theo trọng lực';
    return;
  }

  state.powerOn = false;
  state.motorTorqueNm = 0;
  state.cutTriggered = true;
  state.cutPhase = state.phase;
  state.cutAtTimeS = state.t;
  state.cutLiftMm = state.liftMm;
  state.postCutMinLiftMm = state.liftMm;
  state.postCutElapsedS = 0;
  state.pawlDropTimerS = 0;
  state.phase = 'power_cut';
  state.phaseT = 0;

  if (state.opts.ratchetEnabled) {
    // Tính góc răng cóc gần nhất (bước hiệu dụng 10° của 2 lẫy lệch pha!)
    const stepRad = (QA5_SPEC.pawlOffsetDeg * Math.PI) / 180;
    const normIdx = Math.floor(state.drumAngleRad / stepRad);
    const toothAngleRad = normIdx * stepRad;
    const diffRad = Math.max(0, state.drumAngleRad - toothAngleRad);
    // Thêm độ trễ rơi lẫy nhỏ (~0.8°) khi đang có tốc độ ngược
    state.pawlLockAngleRad = toothAngleRad;
    state.pawlEngagedIndex = Math.abs(normIdx) % 2 === 0 ? 'A' : 'B';
    state.pawlAEngaged = true;
    state.pawlBEngaged = true;
    state.s5ReleaseFrac = 0;
    state.catchPhaseDeg = Number(((diffRad * 180) / Math.PI).toFixed(2));
    state.catchState = 'CATCHING';
    state.statusText = `CẮT ĐIỆN ở ${state.liftMm.toFixed(1)} mm · chờ bắt lẫy ${state.pawlEngagedIndex} (${state.catchPhaseDeg.toFixed(1)}°)`;
  } else {
    state.pawlAEngaged = false;
    state.pawlBEngaged = false;
    state.pawlEngagedIndex = 'NONE';
    state.pawlLockAngleRad = null;
    state.catchState = 'FREE_FALL';
    state.statusText = `CẮT ĐIỆN (TẮT KHÓA CÓC!) ở ${state.liftMm.toFixed(1)} mm — xe rơi tự do!`;
  }
}

export function stepQa5Sim(state: Qa5SimState, dtTotal: number): void {
  if (state.finished) return;
  const subDt = 0.002;
  let rem = Math.min(0.1, Math.max(0, dtTotal));

  const massKg = (state.opts.ballLoadCount === 9 ? state.design.qa5Loaded9MassG : state.design.qa5DryMassG) / 1000;
  const g = 9.81;
  const W = massKg * g;
  const rEffM = QA5_SPEC.drumEffectiveRadiusMm / 1000;
  const iGear = QA5_SPEC.gearRatio;
  const eta = QA5_SPEC.efficiencyNominal;
  const omega0RadS = (QA5_SPEC.motorNoLoadRpmAssumed * Math.PI * 2) / 60;
  const T_stall = QA5_SPEC.motorStallTorqueNmAssumed;
  const outerTopY = QA5_SPEC.outerMastMinY + QA5_SPEC.outerMastLen;

  // Khối lượng quán tính tương đương trên chuyển động dọc (bao gồm rotor M4 quy đổi qua 8:1 & 2:1!)
  const J_eq = QA5_SPEC.motorRotorInertiaKgM2Assumed * iGear * iGear * 1.15;
  const mEffKg = massKg + (J_eq / (rEffM * rEffM)) * 0.25;

  // Lệch ngang giữa CoG và móc treo (gây nghiêng con lắc thật!)
  const cogX = state.opts.ballLoadCount === 9 ? state.design.cogLoaded9Mm[0] : state.design.cogDryMm[0];
  const cogY = state.opts.ballLoadCount === 9 ? state.design.cogLoaded9Mm[1] : state.design.cogDryMm[1];
  const cogZ = state.opts.ballLoadCount === 9 ? state.design.cogLoaded9Mm[2] : state.design.cogDryMm[2];
  const offXM = (cogX - state.design.hookPivotX) / 1000;
  const offZM = (cogZ - state.design.hookPivotZ) / 1000;
  const pendArmM = Math.max(0.12, (QA5_SPEC.barCenterY - cogY) / 1000);
  const I_pend = massKg * (pendArmM * pendArmM + 0.012);

  while (rem > 1e-6 && !state.finished) {
    const dt = Math.min(subDt, rem);
    rem -= dt;
    state.t += dt;
    state.phaseT += dt;

    // 1. Lực lò xo trợ duỗi cột hiện hành
    const springN = Math.max(0, QA5_SPEC.extensionSpringF0N - QA5_SPEC.extensionSpringK_NPerMm * state.mastExtMm);
    state.springForceN = springN;

    // 2. Xử lý chuyển pha & động lực học
    if (state.phase === 'extend_spring') {
      const mInnerKg = 0.24; // ống trong + cánh tay vươn + móc đôi
      const approachExtMm = Math.min(QA5_SPEC.maxMastExtMm, state.design.latchExtMm + state.bar.heightY * 0.5 + 18);
      const netF = springN - mInnerKg * g - 0.9; // lò xo đẩy lên trừ trọng lực cụm trong & ma sát
      const accMmS2 = (netF / mInnerKg) * 1000 - state.mastExtVelMmS * 8.5;
      state.mastExtVelMmS = Math.max(0, Math.min(260, state.mastExtVelMmS + accMmS2 * dt));
      state.mastExtMm += state.mastExtVelMmS * dt;
      // Cáp nhả ra tương ứng độ duỗi cột (puly 2:1 -> dây ra = 2 * mastExt)
      state.drumAngleRad = -(2 * state.mastExtMm) / QA5_SPEC.drumEffectiveRadiusMm;
      state.drumOmegaRadS = -(2 * state.mastExtVelMmS) / QA5_SPEC.drumEffectiveRadiusMm;
      state.cableTensionN = Math.max(0.2, springN * 0.25);
      state.hookOpenFrac = state.mastExtMm > state.design.latchExtMm - 25 ? Math.min(1, (state.mastExtMm - (state.design.latchExtMm - 25)) / 40) : 0;
      state.liftMm = 0;
      state.liftVelMmS = 0;
      state.liftAccMmS2 = 0;
      state.statusText = `Lò xo trợ duỗi cột: ${state.mastExtMm.toFixed(0)}/${approachExtMm.toFixed(0)} mm (chồng ${(outerTopY - (QA5_SPEC.innerMastBaseMinY + state.mastExtMm)).toFixed(0)} mm)`;

      if (state.mastExtMm >= approachExtMm) {
        state.mastExtMm = approachExtMm;
        state.mastExtVelMmS = 0;
        state.phase = 'hook_latch';
        state.phaseT = 0;
      }
    } else if (state.phase === 'hook_latch') {
      // Móc đôi vượt qua đỉnh xà, lò xo khép ngàm ôm chặt đáy xà Y=650 - h/2
      const seatExt = state.design.latchExtMm;
      const err = state.mastExtMm - seatExt;
      if (err > 0.2) {
        state.mastExtMm = Math.max(seatExt, state.mastExtMm - 95 * dt);
      }
      state.hookOpenFrac = Math.max(0, state.hookOpenFrac - 3.8 * dt);
      state.drumAngleRad = -(2 * state.mastExtMm) / QA5_SPEC.drumEffectiveRadiusMm;
      state.cableTensionN = 0.8;
      state.statusText = `Móc đôi tự khép ngàm ôm xà ${state.bar.label} (chờ M4 kéo căng cáp)`;
      if (err <= 0.3 && state.hookOpenFrac <= 0.01) {
        state.hookLatched = true;
        state.hookOpenFrac = 0;
        state.mastExtMm = seatExt;
        state.phase = 'm4_pickup';
        state.phaseT = 0;
      }
    } else if (state.phase === 'm4_pickup') {
      // M4 tăng dần mô-men để kéo căng cáp, gỡ độ chùng trước khi nâng
      const ramp = Math.min(1, state.phaseT / 0.35);
      const tNeed = (W * rEffM) / (2 * iGear * eta);
      state.motorTorqueNm = tNeed * ramp;
      state.cableTensionN = (W / 2) * ramp;
      state.hookReactionY_N = W * ramp;
      state.statusText = `M4 lấy tải căng cáp 2:1 (${(ramp * 100).toFixed(0)}%)`;
      if (state.phaseT >= 0.35) {
        state.phase = 'lifting';
        state.phaseT = 0;
        // Cắt nguồn tự động (nếu đặt trước trong pha nâng)
        state.pawlAEngaged = state.opts.ratchetEnabled;
        state.pawlBEngaged = state.opts.ratchetEnabled;
      }
    } else if (state.phase === 'lifting') {
      // Kiểm tra cắt nguồn tự động ở pha lifting
      if (state.autoCutScheduledLiftMm !== null && state.liftMm >= state.autoCutScheduledLiftMm) {
        triggerQa5PowerCut(state);
        continue;
      }

      // Mô-men động cơ TT 1:90 theo đường cong tải giả định T(ω) = T_stall * (1 - ω / ω_0)
      const motorOmega = (state.liftVelMmS / 1000) * (2 / rEffM) * iGear;
      const tMotor = Math.max(0, T_stall * (1 - Math.max(0, motorOmega) / omega0RadS));
      state.motorTorqueNm = tMotor;

      const fLiftDrive = (tMotor * 2 * iGear * eta) / rEffM;
      const fFric = QA5_SPEC.mastGuideFrictionN + fLiftDrive * QA5_SPEC.cablePulleyLossFactor;
      // Khi nâng xe (lò xo cột nén lại), lò xo đẩy ngược nhẹ
      const fNet = fLiftDrive - W - fFric - springN * 0.65;
      const aMS2 = fNet / mEffKg;
      state.liftAccMmS2 = aMS2 * 1000;
      state.liftVelMmS += state.liftAccMmS2 * dt;
      if (state.liftVelMmS < 0 && state.liftMm <= 0) {
        state.liftVelMmS = 0;
        state.liftAccMmS2 = 0;
      }
      state.liftMm += state.liftVelMmS * dt;
      state.mastExtMm = Math.max(0, state.design.latchExtMm - state.liftMm);
      state.drumOmegaRadS = (2 * state.liftVelMmS) / QA5_SPEC.drumEffectiveRadiusMm;
      state.drumAngleRad += state.drumOmegaRadS * dt;
      state.cableTensionN = fLiftDrive / 2;
      state.frictionForceN = fFric;
      state.hookReactionY_N = W + massKg * aMS2 + springN * 0.65;
      state.statusText = `M4 đang kéo xe lên ${state.liftMm.toFixed(1)}/${state.opts.targetLiftMm} mm (v=${state.liftVelMmS.toFixed(1)} mm/s)`;

      if (state.liftMm >= state.opts.targetLiftMm) {
        state.liftMm = state.opts.targetLiftMm;
        state.liftVelMmS = 0;
        state.liftAccMmS2 = 0;
        state.phase = 'holding';
        state.phaseT = 0;
        // Dừng M4 — nếu có cóc thì cóc giữ tải thật!
        state.pawlAEngaged = state.opts.ratchetEnabled;
        state.pawlBEngaged = state.opts.ratchetEnabled;
      }
    } else if (state.phase === 'holding') {
      if (state.autoCutScheduledHoldS !== null && state.phaseT >= state.autoCutScheduledHoldS) {
        triggerQa5PowerCut(state);
        continue;
      }

      if (state.opts.ratchetEnabled) {
        // Cóc đóng giữ tải ở độ cao đích, M4 nhả dòng giữ (hoặc giữ dòng tối thiểu)
        state.motorTorqueNm = 0;
        state.pawlAEngaged = true;
        state.pawlBEngaged = true;
        state.s5ReleaseFrac = 0;
        state.cableTensionN = W / 2;
        state.hookReactionY_N = W;
        state.liftVelMmS = 0;
        state.liftAccMmS2 = 0;
        state.statusText = `Đang giữ tải trên xà (cóc kép 18T khóa cơ): ${state.phaseT.toFixed(1)}/${QA5_SPEC.holdTargetSec.toFixed(0)} s`;
      } else {
        // Không có khóa cóc thì M4 phải cấp mô-men giữ liên tục
        const tHold = (W * rEffM) / (2 * iGear * eta);
        state.motorTorqueNm = Math.min(T_stall, tHold);
        state.cableTensionN = W / 2;
        state.hookReactionY_N = W;
        state.statusText = `Giữ tải bằng điện M4 (CHƯA khóa cóc!): ${state.phaseT.toFixed(1)}/${QA5_SPEC.holdTargetSec.toFixed(0)} s`;
      }

      if (state.phaseT >= QA5_SPEC.holdTargetSec) {
        if (state.opts.autoCutMode === 'none') {
          state.phase = 'controlled_lower';
          state.phaseT = 0;
        }
      }
    } else if (state.phase === 'power_cut') {
      state.powerOn = false;
      state.motorTorqueNm = 0;
      state.postCutElapsedS += dt;

      if (!state.hookLatched) {
        // Cắt điện lúc chưa móc xà -> ống trong tụt xuống nhẹ dưới trọng lực
        const mInnerKg = 0.24;
        const fNet = springN - mInnerKg * g - 0.9;
        state.mastExtVelMmS = Math.max(-180, Math.min(180, state.mastExtVelMmS + (fNet / mInnerKg) * 1000 * dt));
        state.mastExtMm = Math.max(0, Math.min(QA5_SPEC.maxMastExtMm, state.mastExtMm + state.mastExtVelMmS * dt));
        if (state.postCutElapsedS > 1.5) state.finished = true;
      } else if (!state.opts.ratchetEnabled) {
        // ĐỐI CHỨNG TẮT KHÓA CÓC: RƠI TỰ DO THẬT (chỉ có ma sát má trượt + back-EMF nhẹ)!
        if (!state.hitFloorAfterCut) {
          const vMS = Math.abs(state.liftVelMmS) / 1000;
          const fBackEmf = vMS * 18.0; // cản điện động học nhẹ của TT 1:90 khi quay ngược
          const fFric = QA5_SPEC.mastGuideFrictionN + 0.6;
          const fNet = -(W - fFric - fBackEmf);
          const aMS2 = fNet / mEffKg;
          state.liftAccMmS2 = aMS2 * 1000;
          state.liftVelMmS += state.liftAccMmS2 * dt;
          state.liftMm += state.liftVelMmS * dt;
          state.mastExtMm = Math.min(QA5_SPEC.maxMastExtMm, state.design.latchExtMm - state.liftMm);
          state.drumOmegaRadS = (2 * state.liftVelMmS) / QA5_SPEC.drumEffectiveRadiusMm;
          state.drumAngleRad += state.drumOmegaRadS * dt;
          state.cableTensionN = Math.max(0, (fFric + fBackEmf) / 2);
          state.hookReactionY_N = Math.max(0, fFric + fBackEmf);
          state.postCutMinLiftMm = Math.min(state.postCutMinLiftMm, state.liftMm);
          state.catchState = 'FREE_FALL';
          state.statusText = `RƠI TỰ DO (KHÔNG CÓC): Y=${state.liftMm.toFixed(1)} mm · v=${state.liftVelMmS.toFixed(0)} mm/s`;

          if (state.liftMm <= 0) {
            state.impactSpeedMmS = Math.abs(state.liftVelMmS);
            state.liftMm = 0;
            state.liftVelMmS = 0;
            state.liftAccMmS2 = 0;
            state.drumOmegaRadS = 0;
            state.hitFloorAfterCut = true;
            state.catchState = 'HIT_FLOOR';
            state.postCutMinLiftMm = 0;
            state.statusText = `ĐÃ CHẠM SÀN Y=0! Vận tốc va đập ${state.impactSpeedMmS.toFixed(0)} mm/s (tụt ${(state.cutLiftMm ?? 0).toFixed(1)} mm)`;
          }
        } else if (state.postCutElapsedS >= 2.2) {
          state.finished = true;
        }
      } else {
        // CÓ KHÓA CÓC KÉP 18T (LỆCH 10°):
        // Pha 1: chờ quay ngược đến răng kế tiếp (backlash) -> Pha 2: va chạm bắt răng đàn hồi-giảm chấn -> Pha 3: theo dõi tụt vi mô 60s
        const lockAngle = state.pawlLockAngleRad ?? state.drumAngleRad;
        if (state.drumAngleRad > lockAngle) {
          const vMS = Math.abs(state.liftVelMmS) / 1000;
          const fBackEmf = vMS * 16.0;
          const fFric = QA5_SPEC.mastGuideFrictionN;
          const fNet = -(W - fFric - fBackEmf);
          const aMS2 = fNet / mEffKg;
          state.liftAccMmS2 = aMS2 * 1000;
          state.liftVelMmS += state.liftAccMmS2 * dt;
          state.liftMm = Math.max(0, state.liftMm + state.liftVelMmS * dt);
          state.mastExtMm = Math.max(0, state.design.latchExtMm - state.liftMm);
          state.drumOmegaRadS = (2 * state.liftVelMmS) / QA5_SPEC.drumEffectiveRadiusMm;
          state.drumAngleRad += state.drumOmegaRadS * dt;
          state.cableTensionN = Math.max(0, fFric / 2);
          state.hookReactionY_N = Math.max(0, fFric);
          state.catchState = 'CATCHING';
          state.postCutMinLiftMm = Math.min(state.postCutMinLiftMm, state.liftMm);
        } else {
          // Lẫy ĐÃ tiếp xúc răng thép! Tính phản lực va đập lò xo-giảm chấn THẬT (không khóa cứng giả!)
          const penAngleRad = lockAngle - state.drumAngleRad; // > 0 khi răng nén lẫy & giãn cáp
          const penMm = penAngleRad * QA5_SPEC.drumEffectiveRadiusMm * 0.5;
          const kEq =
            1 /
            (1 / QA5_SPEC.pawlCatchStiffnessNPerMm +
              4 / QA5_SPEC.cableAxialStiffnessNPerMm);
          const cEq = 2 * QA5_SPEC.pawlCatchDampingRatio * Math.sqrt((kEq * mEffKg) / 1000);
          const fCatchN = Math.max(0, kEq * penMm - cEq * state.liftVelMmS);
          const fNet = fCatchN - W;
          const aMS2 = fNet / mEffKg;
          state.liftAccMmS2 = aMS2 * 1000;
          state.liftVelMmS += state.liftAccMmS2 * dt;
          state.liftMm = Math.max(0, state.liftMm + state.liftVelMmS * dt);
          state.mastExtMm = Math.max(0, state.design.latchExtMm - state.liftMm);
          state.drumOmegaRadS = (2 * state.liftVelMmS) / QA5_SPEC.drumEffectiveRadiusMm;
          state.drumAngleRad += state.drumOmegaRadS * dt;

          // Tích hợp độ tụt vi mô (creep/seating) theo hàm mũ lên đến 60 s [MÔ HÌNH GIẢ ĐỊNH]
          const creepTotal =
            (W / 10) *
            QA5_SPEC.creepCoeff60sMmPer10N *
            (1 - Math.exp(-state.postCutElapsedS / 16.0));
          const displayLift = Math.max(0, state.liftMm - creepTotal);
          state.postCutMinLiftMm = Math.min(state.postCutMinLiftMm, displayLift);

          state.cableTensionN = fCatchN / 2;
          state.hookReactionY_N = fCatchN;
          if (fCatchN > state.peakCatchForceN) {
            state.peakCatchForceN = fCatchN;
            state.catchImpactFactor = Number((fCatchN / W).toFixed(2));
            const pawlForce = (fCatchN * 0.5 * QA5_SPEC.drumEffectiveRadiusMm) / QA5_SPEC.ratchetPitchRadiusMm;
            state.peakPawlStressMPa = Number((pawlForce / ((Math.PI * 16) / 4)).toFixed(1));
          }
          state.backlashDropMm = Number(
            Math.max(0, (state.cutLiftMm ?? state.liftMm) - state.postCutMinLiftMm).toFixed(2)
          );
          state.catchState = 'CAUGHT';
          state.statusText = `Cóc bắt lẫy ${state.pawlEngagedIndex} · tụt=${state.backlashDropMm.toFixed(2)} mm · DAF=${state.catchImpactFactor.toFixed(2)}× · ${state.postCutElapsedS.toFixed(1)}s`;
        }

        const endAfter = state.opts.test60sDroop ? 60.0 : 5.0;
        if (state.postCutElapsedS >= endAfter) {
          state.finished = true;
        }
      }
    } else if (state.phase === 'controlled_lower') {
      // S5 CHỈ nhả sau khi M4 đã kéo đủ lực giữ tải!
      const tHold = (W * rEffM) / (2 * iGear * eta);
      if (state.phaseT < 0.45) {
        // M4 nhấc nhẹ lấy tải khỏi lẫy cóc
        state.motorTorqueNm = tHold * 1.05;
        state.s5ReleaseFrac = 0;
        state.statusText = 'M4 đang lấy lại tải trước khi S5 nhả lẫy cóc';
      } else {
        state.s5ReleaseFrac = Math.min(1, (state.phaseT - 0.45) / 0.25);
        state.pawlAEngaged = state.s5ReleaseFrac < 0.4;
        state.pawlBEngaged = state.s5ReleaseFrac < 0.4;
        state.motorTorqueNm = tHold * 0.86;
        const targetV = -26;
        state.liftVelMmS += (targetV - state.liftVelMmS) * Math.min(1, dt * 8);
        state.liftMm = Math.max(0, state.liftMm + state.liftVelMmS * dt);
        state.mastExtMm = state.design.latchExtMm - state.liftMm;
        state.drumOmegaRadS = (2 * state.liftVelMmS) / QA5_SPEC.drumEffectiveRadiusMm;
        state.drumAngleRad += state.drumOmegaRadS * dt;
        state.cableTensionN = W / 2;
        state.hookReactionY_N = W;
        state.statusText = `Hạ có kiểm soát (S5 đã nhả): Y=${state.liftMm.toFixed(1)} mm`;
        if (state.liftMm <= 0.1) {
          state.liftMm = 0;
          state.liftVelMmS = 0;
          state.s5ReleaseFrac = 0;
          state.pawlAEngaged = state.opts.ratchetEnabled;
          state.pawlBEngaged = state.opts.ratchetEnabled;
          state.phase = 'done';
          state.finished = true;
          state.statusText = 'Hoàn tất chu trình QA5 · xe đã hạ an toàn về sàn Y=0';
        }
      }
    }

    // 3. Động lực nghiêng trọng tâm thật (con lắc có giảm chấn khi xe treo khỏi sàn!)
    if (state.liftMm > 0.5 && state.hookLatched) {
      const fSusp = Math.max(0, state.hookReactionY_N);
      const tauPitch = fSusp * offZM - fSusp * pendArmM * Math.sin(state.pitchRad);
      const tauRoll = -fSusp * offXM - fSusp * pendArmM * Math.sin(state.rollRad);
      const cPend = 2 * 0.42 * Math.sqrt(W * pendArmM * I_pend);
      state.pitchVelRadS += ((tauPitch - cPend * state.pitchVelRadS) / I_pend) * dt;
      state.rollVelRadS += ((tauRoll - cPend * state.rollVelRadS) / I_pend) * dt;
      state.pitchRad = Math.max(-0.35, Math.min(0.35, state.pitchRad + state.pitchVelRadS * dt));
      state.rollRad = Math.max(-0.35, Math.min(0.35, state.rollRad + state.rollVelRadS * dt));
      state.hookMomentNm = Number((fSusp * Math.hypot(offXM, offZM)).toFixed(3));
      state.hookReactionZ_N = Number((fSusp * Math.sin(state.pitchRad)).toFixed(2));
    } else {
      // Trên sàn: giảm nghiêng nhanh về 0
      state.pitchRad *= Math.max(0, 1 - dt * 12);
      state.rollRad *= Math.max(0, 1 - dt * 12);
      state.pitchVelRadS = 0;
      state.rollVelRadS = 0;
      state.hookMomentNm = 0;
      state.hookReactionZ_N = 0;
    }

    // Ghi lịch sử 10 Hz (hoặc dày 25 Hz trong 2s sau cắt điện để soi rõ pha bắt cóc)
    const minInterval = state.phase === 'power_cut' && state.postCutElapsedS < 1.5 ? 0.04 : 0.1;
    if (state.t - state.lastRecordT >= minInterval || state.finished) {
      state.history.push(captureQa5Snapshot(state));
      state.lastRecordT = state.t;
    }
  }
}

export function captureQa5Snapshot(state: Qa5SimState): Qa5Snapshot {
  const outerTopY = QA5_SPEC.outerMastMinY + QA5_SPEC.outerMastLen;
  const mastOverlapMm = Number((outerTopY - (QA5_SPEC.innerMastBaseMinY + state.mastExtMm)).toFixed(1));
  const cab = computeQa5TangentCable2D(state.mastExtMm);
  const creepDisplay =
    state.phase === 'power_cut' && state.opts.ratchetEnabled && state.catchState === 'CAUGHT'
      ? ((state.opts.ballLoadCount === 9 ? state.design.qa5Loaded9MassG : state.design.qa5DryMassG) / 1000) *
        9.81 *
        (QA5_SPEC.creepCoeff60sMmPer10N / 10) *
        (1 - Math.exp(-state.postCutElapsedS / 16.0))
      : 0;
  const displayLiftMm =
    state.phase === 'power_cut' && state.opts.ratchetEnabled
      ? Math.max(0, state.liftMm - creepDisplay)
      : state.liftMm;

  const s2Driven = state.drumAngleRad;
  const s2Drive = -s2Driven * (48 / 18);
  const s1Driven = s2Drive;
  const s1Drive = -s1Driven * (48 / 16);

  return {
    t: Number(state.t.toFixed(2)),
    phase: state.phase,
    barSection: state.opts.barSection,
    targetLiftMm: state.opts.targetLiftMm,
    ballLoadCount: state.opts.ballLoadCount,
    ratchetEnabled: state.opts.ratchetEnabled,
    powerOn: state.powerOn,
    liftMm: Number(displayLiftMm.toFixed(2)),
    liftVelMmS: Number(state.liftVelMmS.toFixed(2)),
    liftAccMmS2: Number(state.liftAccMmS2.toFixed(1)),
    mastExtMm: Number(state.mastExtMm.toFixed(2)),
    mastOverlapMm,
    drumAngleRad: state.drumAngleRad,
    drumOmegaRadS: Number(state.drumOmegaRadS.toFixed(2)),
    gearStage1DriveAngleRad: s1Drive,
    gearStage1DrivenAngleRad: s1Driven,
    gearStage2DriveAngleRad: s2Drive,
    gearStage2DrivenAngleRad: s2Driven,
    pawlAEngaged: state.pawlAEngaged,
    pawlBEngaged: state.pawlBEngaged,
    pawlEngagedIndex: state.pawlEngagedIndex,
    s5ReleaseFrac: Number(state.s5ReleaseFrac.toFixed(2)),
    hookOpenFrac: Number(state.hookOpenFrac.toFixed(2)),
    hookLatched: state.hookLatched,
    pitchDeg: Number(((state.pitchRad * 180) / Math.PI).toFixed(2)),
    rollDeg: Number(((state.rollRad * 180) / Math.PI).toFixed(2)),
    motorTorqueNm: Number(state.motorTorqueNm.toFixed(4)),
    cableTensionN: Number(state.cableTensionN.toFixed(2)),
    springForceN: Number(state.springForceN.toFixed(2)),
    frictionForceN: Number(state.frictionForceN.toFixed(2)),
    hookReactionY_N: Number(state.hookReactionY_N.toFixed(2)),
    hookReactionZ_N: state.hookReactionZ_N,
    hookMomentNm: state.hookMomentNm,
    cutTriggered: state.cutTriggered,
    cutPhase: state.cutPhase,
    cutAtTimeS: state.cutAtTimeS !== null ? Number(state.cutAtTimeS.toFixed(2)) : null,
    cutLiftMm: state.cutLiftMm !== null ? Number(state.cutLiftMm.toFixed(2)) : null,
    catchState: state.catchState,
    catchPhaseDeg: state.catchPhaseDeg,
    backlashDropMm: state.backlashDropMm,
    catchImpactFactor: state.catchImpactFactor,
    peakCatchForceN: Number(state.peakCatchForceN.toFixed(1)),
    peakPawlStressMPa: state.peakPawlStressMPa,
    postCutElapsedS: Number(state.postCutElapsedS.toFixed(1)),
    postCutDroopMm:
      state.cutLiftMm !== null ? Number(Math.max(0, state.cutLiftMm - state.postCutMinLiftMm).toFixed(2)) : 0,
    postCutMinLiftMm: Number(state.postCutMinLiftMm.toFixed(2)),
    hitFloorAfterCut: state.hitFloorAfterCut,
    impactSpeedMmS: Number(state.impactSpeedMmS.toFixed(1)),
    cableMinDistDrumMm: cab.minDistSeg2ToDrumCenterMm,
    cablePenetratesCore: cab.penetratesDrumCore,
    statusText: state.statusText,
  };
}

export interface Qa5PowerCutCaseResult {
  caseLabel: string;
  targetLiftMm: 50 | 100;
  ratchetEnabled: boolean;
  cutMode: Qa5SimOptions['autoCutMode'];
  cutPhase: Qa5Phase | null;
  cutLiftMm: number;
  catchState: Qa5Snapshot['catchState'];
  catchPhaseDeg: number;
  droop60sMm: number;
  peakCatchForceN: number;
  catchImpactFactor: number;
  peakPawlStressMPa: number;
  hitFloor: boolean;
  impactSpeedMmS: number;
  passDroop2mm: boolean;
}

/** Chạy ma trận thực tế: cắt nguồn ở nhiều pha nâng/giữ, CÓ cóc và TẮT cóc (đối chứng phải rơi!) */
export function runQa5PowerCutMatrix(barSection: Qa5BarSectionId = 'sq30'): Qa5PowerCutCaseResult[] {
  const specs: { label: string; target: 50 | 100; ratchet: boolean; mode: Qa5SimOptions['autoCutMode'] }[] = [
    { label: '50mm · Giữa nâng · CÓ cóc', target: 50, ratchet: true, mode: 'mid_lift' },
    { label: '100mm · Giữa nâng · CÓ cóc', target: 100, ratchet: true, mode: 'mid_lift' },
    { label: '100mm · Gần đỉnh · CÓ cóc', target: 100, ratchet: true, mode: 'near_top' },
    { label: '100mm · Giữ 1s (60s) · CÓ cóc', target: 100, ratchet: true, mode: 'hold_1s' },
    { label: '50mm · Giữa nâng · TẮT cóc', target: 50, ratchet: false, mode: 'mid_lift' },
    { label: '100mm · Giữ 1s · TẮT cóc', target: 100, ratchet: false, mode: 'hold_1s' },
  ];

  return specs.map((s) => {
    const sim = createQa5SimState({
      barSection,
      targetLiftMm: s.target,
      ballLoadCount: 9,
      ratchetEnabled: s.ratchet,
      autoCutMode: s.mode,
      test60sDroop: s.ratchet,
    });
    for (let i = 0; i < 2000 && !sim.finished; i++) {
      stepQa5Sim(sim, 0.05);
    }
    const snap = captureQa5Snapshot(sim);
    return {
      caseLabel: s.label,
      targetLiftMm: s.target,
      ratchetEnabled: s.ratchet,
      cutMode: s.mode,
      cutPhase: snap.cutPhase,
      cutLiftMm: snap.cutLiftMm ?? 0,
      catchState: snap.catchState,
      catchPhaseDeg: snap.catchPhaseDeg,
      droop60sMm: snap.postCutDroopMm,
      peakCatchForceN: snap.peakCatchForceN,
      catchImpactFactor: snap.catchImpactFactor,
      peakPawlStressMPa: snap.peakPawlStressMPa,
      hitFloor: snap.hitFloorAfterCut,
      impactSpeedMmS: snap.impactSpeedMmS,
      passDroop2mm: s.ratchet ? !snap.hitFloorAfterCut && snap.postCutDroopMm <= QA5_SPEC.droop60sLimitMm : false,
    };
  });
}
