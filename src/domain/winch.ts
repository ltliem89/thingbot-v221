import type { WaterStatus } from './control';

export interface WinchSizingResult {
  ratioLabel: string;
  ratio: number;
  loadForceN: number;
  forcePerBranchN: number;
  drumStaticTorqueNm: number;
  ttStaticTorqueNm: number;
  ttReserve2xNm: number;
  liftSpeedAt70RpmMmS: number;
  timeFor260MmSec: number;
  passesAssumedTT098NmWith2x: boolean;
}

export function computeWinchSizing(
  nDrive: number,
  nDriven: number,
  options: {
    massKg?: number;
    accelMs2?: number;
    drumRadiusM?: number;
    falls?: number;
    efficiency?: number;
    assumedTTNm?: number;
  } = {}
): WinchSizingResult {
  const m = options.massKg ?? 2.4;
  const a = options.accelMs2 ?? 0;
  const g = 9.81;
  const r = options.drumRadiusM ?? 0.015;
  const n = options.falls ?? 2;
  const eta = options.efficiency ?? 0.7;
  const assumedTT = options.assumedTTNm ?? 0.09807;
  const i = nDriven / nDrive;

  const loadForceN = m * (g + a);
  const forcePerBranchN = loadForceN / n;
  const drumStaticTorqueNm = (loadForceN * r) / n;
  const ttStaticTorqueNm = (loadForceN * r) / (n * eta * i);
  const ttReserve2xNm = ttStaticTorqueNm * 2;
  const liftSpeedAt70RpmMmS = ((2 * Math.PI * r * 70) / (60 * i * n)) * 1000;
  const timeFor260MmSec = 260 / liftSpeedAt70RpmMmS;

  return {
    ratioLabel: `${nDrive}→${nDriven}`,
    ratio: i,
    loadForceN: Number(loadForceN.toFixed(2)),
    forcePerBranchN: Number(forcePerBranchN.toFixed(2)),
    drumStaticTorqueNm: Number(drumStaticTorqueNm.toFixed(4)),
    ttStaticTorqueNm: Number(ttStaticTorqueNm.toFixed(4)),
    ttReserve2xNm: Number(ttReserve2xNm.toFixed(4)),
    liftSpeedAt70RpmMmS: Number(liftSpeedAt70RpmMmS.toFixed(2)),
    timeFor260MmSec: Number(timeFor260MmSec.toFixed(2)),
    passesAssumedTT098NmWith2x: assumedTT >= ttReserve2xNm,
  };
}

export function computeRatchetBacklashMm(
  teeth: number,
  drumRadiusMm = 15,
  falls = 2,
  dualOffsetPawls = false
) {
  const effectiveTeeth = dualOffsetPawls ? teeth * 2 : teeth;
  const backlashMm = (2 * Math.PI * drumRadiusMm) / (effectiveTeeth * falls);
  return {
    teeth,
    dualOffsetPawls,
    effectiveTeeth,
    backlashMm: Number(backlashMm.toFixed(2)),
    pass2MmBudget: backlashMm <= 2.0,
  };
}

export function computeMastOverlapMm(extensionMm: number, baseOverlapMaxMm = 320) {
  const overlapMm = Math.max(0, baseOverlapMaxMm - extensionMm);
  return {
    extensionMm,
    overlapMm,
    passMin120Mm: overlapMm >= 120,
    warningNote:
      overlapMm < 120
        ? `Chồng ống chỉ còn ${overlapMm} mm (< 120 mm) — cần tăng chiều dài ống hoặc hạn hành trình.`
        : 'Đạt mục tiêu chồng ống ≥120 mm.',
  };
}

export function computeEccentricMomentNm(massKg = 2.4, offsetMm = 50) {
  return Number((massKg * 9.81 * (offsetMm / 1000)).toFixed(3));
}

export function sweepBarHeightsR07(nominalHeightMm = 650, tolMm = 25, stowedHookY = 445) {
  return [nominalHeightMm - tolMm, nominalHeightMm, nominalHeightMm + tolMm].map((barY) => ({
    barY,
    requiredExtraRiseMm: barY - stowedHookY,
  }));
}

export function evaluateClimbInterlock(
  waterStatus: WaterStatus,
  rigLoadTestPassed: boolean,
  safetySignoff: boolean
): { earthClimbAllowed: boolean; status: 'LOCKED' | 'UNLOCKED'; reason: string } {
  if (waterStatus !== 'PASS') {
    return {
      earthClimbAllowed: false,
      status: 'LOCKED',
      reason: `Nước = ${waterStatus} → khóa cứng leo Đất theo chính sách an toàn đội.`,
    };
  }
  if (!rigLoadTestPassed) {
    return {
      earthClimbAllowed: false,
      status: 'LOCKED',
      reason: 'Chưa hoàn thành thử tải bệ độc lập (25/50/75/100% ×3, 10/10 giữ 60 s).',
    };
  }
  if (!safetySignoff) {
    return {
      earthClimbAllowed: false,
      status: 'LOCKED',
      reason: 'Chưa có chữ ký phê duyệt của người phụ trách an toàn.',
    };
  }
  return {
    earthClimbAllowed: true,
    status: 'UNLOCKED',
    reason: 'Đủ toàn bộ điều kiện mở khóa.',
  };
}
