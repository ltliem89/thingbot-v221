export interface DriveSpec {
  trackWidthMm: number; // B = 256 mm
  wheelDiaMm: number; // 65 mm
  wheelRadiusM: number; // 0.0325 m
  massKg: number; // 2.4 kg
  cgHeightMm: number; // 145.3 mm
  wheelbaseMm: number; // 150 mm
  crr: number; // 0.04 rolling resistance
  efficiency: number; // 0.80
}

export const DEFAULT_DRIVE_SPEC: DriveSpec = {
  trackWidthMm: 256,
  wheelDiaMm: 65,
  wheelRadiusM: 0.0325,
  massKg: 2.4,
  cgHeightMm: 145.3,
  wheelbaseMm: 150,
  crr: 0.04,
  efficiency: 0.8,
};

export function diffDriveKinematics(vLeftMs: number, vRightMs: number, trackWidthMm = 256) {
  const bM = trackWidthMm / 1000;
  return {
    vLinearMs: (vLeftMs + vRightMs) / 2,
    omegaRadS: (vRightMs - vLeftMs) / bM,
  };
}

export function turn90ArcMm(trackWidthMm = 256, wheelDiaMm = 65) {
  const arcMm = (Math.PI * trackWidthMm) / 4;
  const wheelCircumferenceMm = Math.PI * wheelDiaMm;
  return {
    arcMm: Number(arcMm.toFixed(2)),
    wheelRevolutions: Number((arcMm / wheelCircumferenceMm).toFixed(3)),
  };
}

export function straightDriftSpeedDiffPct(
  lateralDriftMm = 50,
  runLengthMm = 2000,
  trackWidthMm = 256
) {
  // 2 * e * B / L^2
  return Number((((2 * lateralDriftMm * trackWidthMm) / (runLengthMm * runLengthMm)) * 100).toFixed(3));
}

export function brakingDistanceMm(
  speedMs = 0.24,
  latencySec = 0.16,
  decelMs2 = 0.6
) {
  const distM = speedMs * latencySec + (speedMs * speedMs) / (2 * decelMs2);
  return {
    brakingMm: Number((distM * 1000).toFixed(1)),
    recommendedCreepStartMm: Math.max(120, Math.ceil(distM * 1000 + 20)),
  };
}

export function driveForceAndTorque(
  accelMs2 = 0.55,
  slopeDeg = 0,
  extraDragN = 0,
  spec: DriveSpec = DEFAULT_DRIVE_SPEC
) {
  const g = 9.81;
  const theta = (slopeDeg * Math.PI) / 180;
  const fTotal =
    spec.massKg * accelMs2 +
    spec.crr * spec.massKg * g * Math.cos(theta) +
    spec.massKg * g * Math.sin(theta) +
    extraDragN;
  const torquePerMotorNm = (fTotal * spec.wheelRadiusM) / (2 * spec.efficiency);
  const weightTransferPctPts = ((accelMs2 * spec.cgHeightMm) / (g * spec.wheelbaseMm)) * 100;
  return {
    fTotalN: Number(fTotal.toFixed(3)),
    torquePerMotorNm: Number(torquePerMotorNm.toFixed(4)),
    torqueSF15Nm: Number((torquePerMotorNm * 1.5).toFixed(4)),
    weightTransferPctPts: Number(weightTransferPctPts.toFixed(2)),
  };
}
