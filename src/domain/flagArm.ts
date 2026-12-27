export interface FlagReachAudit {
  pivotYZ: [number, number];
  armLengthMm: number;
  robotFrontZMm: number;
  robotRearZMm: number;
  targetHoleDepthFromFrontMm: number;
  maxZMm: number;
  maxOverhangPastFrontMm: number;
  shortfallMm: number;
  openLengthIfDeployedMm: number;
  fitsOpen500Rule: boolean;
  status: 'PASS-SỐ' | 'FAIL';
  note: string;
}

export function auditFlagReach(
  pivotYZ: [number, number],
  deltaY: number,
  deltaZ: number,
  robotFrontZMm = 136,
  robotRearZMm = -160,
  targetDepthFromFrontMm = 200
): FlagReachAudit {
  const armLen = Math.hypot(deltaY, deltaZ);
  const maxZ = pivotYZ[1] + armLen;
  const overhang = maxZ - robotFrontZMm;
  const shortfall = Math.max(0, targetDepthFromFrontMm - overhang);
  const openLen = maxZ - robotRearZMm;
  const fitsOpen500 = openLen <= 500;

  return {
    pivotYZ,
    armLengthMm: Number(armLen.toFixed(2)),
    robotFrontZMm,
    robotRearZMm,
    targetHoleDepthFromFrontMm: targetDepthFromFrontMm,
    maxZMm: Number(maxZ.toFixed(2)),
    maxOverhangPastFrontMm: Number(overhang.toFixed(2)),
    shortfallMm: Number(shortfall.toFixed(2)),
    openLengthIfDeployedMm: Number(openLen.toFixed(2)),
    fitsOpen500Rule: fitsOpen500,
    status: shortfall === 0 && fitsOpen500 ? 'PASS-SỐ' : 'FAIL',
    note:
      shortfall > 0
        ? `Thiếu tầm vươn ${shortfall.toFixed(2)} mm so với tâm lỗ giả định ${targetDepthFromFrontMm} mm.`
        : fitsOpen500
          ? 'Đủ tầm vươn và nằm trong giới hạn mở 500 mm (chưa cộng vỏ kẹp).'
          : `Vượt bao mở 500 mm (${openLen.toFixed(1)} mm).`,
  };
}

export function evaluateParallelogramFlagPose(
  pivotYZ: [number, number],
  armLenMm: number,
  armAngleFromDownDeg: number
) {
  const rad = (armAngleFromDownDeg * Math.PI) / 180;
  // Parallelogram keeps flag socket strictly upright (tilt = 0 deg) regardless of arm angle
  return {
    tipY: Number((pivotYZ[0] - armLenMm * Math.cos(rad)).toFixed(2)),
    tipZ: Number((pivotYZ[1] + armLenMm * Math.sin(rad)).toFixed(2)),
    flagWorldTiltDeg: 0,
  };
}

export function checkS4Torque(
  armAndFlagMassG = 103,
  cgDistM = 0.176,
  gearRatioServoToArm = 20 / 30,
  eff = 0.8
) {
  const g = 9.81;
  const staticArmNm = (armAndFlagMassG / 1000) * g * cgDistM;
  const requiredServoNm = (staticArmNm * gearRatioServoToArm * 2) / eff;
  return {
    staticArmNm: Number(staticArmNm.toFixed(4)),
    requiredServoNm: Number(requiredServoNm.toFixed(4)),
    servoAngleForArm65Deg: Number((65 / gearRatioServoToArm).toFixed(1)),
    servoAngleForArm80Deg: Number((80 / gearRatioServoToArm).toFixed(1)),
    fits120DegAt65: 65 / gearRatioServoToArm <= 120,
  };
}

export const FLAG_SOCKET_CLEARANCE = {
  holeDiaMm: 45,
  holeDepthMm: 45,
  baseDiaMm: 35,
  radialClearanceMm: (45 - 35) / 2, // 5 mm each side
  maxAllowedTiltDeg: 45,
} as const;
