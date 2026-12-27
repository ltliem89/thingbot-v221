export interface EnvelopeCheckResult {
  folded: {
    xMm: number;
    zMm: number;
    yMm: number;
    ruleLimitMm: [number, number, number];
    teamZTargetMm: number;
    passRule: boolean;
    passTeamZ: boolean;
  };
  open: {
    xMm: number;
    zMm: number;
    yMm: number;
    ruleLimitMm: [number, number, number];
    passRule: boolean;
  };
}

export function checkEnvelopeLimits(
  foldedX: number,
  foldedZ: number,
  foldedY: number,
  openX: number,
  openZ: number,
  openY: number
): EnvelopeCheckResult {
  return {
    folded: {
      xMm: foldedX,
      zMm: foldedZ,
      yMm: foldedY,
      ruleLimitMm: [300, 300, 500],
      teamZTargetMm: 292,
      passRule: foldedX <= 300 && foldedZ <= 300 && foldedY <= 500,
      passTeamZ: foldedZ <= 292,
    },
    open: {
      xMm: openX,
      zMm: openZ,
      yMm: openY,
      ruleLimitMm: [300, 500, 850],
      passRule:
        ((openX <= 300 && openZ <= 500) || (openZ <= 300 && openX <= 500)) && openY <= 850,
    },
  };
}

export interface CasterKeepoutCheck {
  casterXMm: number;
  keepoutDiaMm: number;
  maxAllowedWidthMm: number;
  outerEdgeXMm: number;
  totalWidthMm: number;
  sideMarginMm: number;
  pass: boolean;
  status: 'PASS-SỐ' | 'FAIL';
}

export function checkCasterKeepout(
  casterXAbsMm: number,
  keepoutDiaMm = 56,
  maxWidthMm = 290
): CasterKeepoutCheck {
  const radius = keepoutDiaMm / 2;
  const outerEdge = casterXAbsMm + radius;
  const totalWidth = outerEdge * 2;
  const sideMargin = maxWidthMm / 2 - outerEdge;
  const pass = sideMargin >= 0;
  return {
    casterXMm: casterXAbsMm,
    keepoutDiaMm,
    maxAllowedWidthMm: maxWidthMm,
    outerEdgeXMm: Number(outerEdge.toFixed(2)),
    totalWidthMm: Number(totalWidth.toFixed(2)),
    sideMarginMm: Number(sideMargin.toFixed(2)),
    pass,
    status: pass ? 'PASS-SỐ' : 'FAIL',
  };
}

export function addMassToCG(
  baseMassG: number,
  baseCG: [number, number, number],
  deltaMassG: number,
  deltaPos: [number, number, number]
): { massG: number; cg: [number, number, number] } {
  const newMass = baseMassG + deltaMassG;
  return {
    massG: Number(newMass.toFixed(3)),
    cg: [
      Number(((baseMassG * baseCG[0] + deltaMassG * deltaPos[0]) / newMass).toFixed(3)),
      Number(((baseMassG * baseCG[1] + deltaMassG * deltaPos[1]) / newMass).toFixed(3)),
      Number(((baseMassG * baseCG[2] + deltaMassG * deltaPos[2]) / newMass).toFixed(3)),
    ],
  };
}

export function computeFrontCasterLoadPct(
  cgZMm: number,
  driveWheelZMm = -70,
  casterZMm = 80
): number {
  const wheelbase = casterZMm - driveWheelZMm;
  return Number((((cgZMm - driveWheelZMm) / wheelbase) * 100).toFixed(2));
}

export function checkEvaClearance(
  petBottomY: number,
  frameBottomY: number,
  evaSinkMm = 2
) {
  const petEff = petBottomY - evaSinkMm;
  const frameEff = frameBottomY - evaSinkMm;
  return {
    petStaticMm: petBottomY,
    frameStaticMm: frameBottomY,
    evaSinkMm,
    petEffectiveMm: petEff,
    frameEffectiveMm: frameEff,
    passPet: petEff >= 2,
    passFrame: frameEff >= 4,
    recommendedStaticPetMm: 5,
    recommendedStaticFrameMm: 7,
  };
}

export function checkCouponEdgeMargin(
  plateHalfLengthMm: number,
  slotCenterMm: number,
  slotRadiusMm: number,
  minWallMm = 2.0
) {
  const wallMm = Number((plateHalfLengthMm - slotCenterMm - slotRadiusMm).toFixed(2));
  const minPlateLengthForCurrentSlot = Number((2 * (slotCenterMm + slotRadiusMm + minWallMm)).toFixed(2));
  const maxSlotCenterForCurrentPlate = Number((plateHalfLengthMm - slotRadiusMm - minWallMm).toFixed(2));
  return {
    plateLengthMm: plateHalfLengthMm * 2,
    slotCenterMm,
    slotRadiusMm,
    wallMm,
    minWallMm,
    pass: wallMm >= minWallMm,
    status: wallMm >= minWallMm ? 'PASS-SỐ' : 'FAIL',
    minPlateLengthForCurrentSlot,
    maxSlotCenterForCurrentPlate,
  };
}

export const CABLE_DUCT_SPEC = {
  minInnerWidthMm: 15,
  minInnerHeightMm: 15,
  minBendRadiusMm: 30,
  minUnplugClearanceMm: 20,
} as const;
