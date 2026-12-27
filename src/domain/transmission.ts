export const GT2_PITCH_MM = 2;

export interface GT2BranchInput {
  id: string;
  label: string;
  n1: number;
  n2: number;
  beltLengthMm: number;
  docCenterMm?: number;
}

export interface GT2BranchResult extends GT2BranchInput {
  pitchDia1Mm: number;
  pitchDia2Mm: number;
  beltTeeth: number;
  teethInteger: boolean;
  centerMm: number;
  wrapSmallDeg: number;
  teethInMeshSmall: number;
  centerDeltaVsDocMm: number | null;
}

export function pulleyPitchRadius(teeth: number): number {
  return (GT2_PITCH_MM * teeth) / (2 * Math.PI);
}

export function beltLengthFromCenter(n1: number, n2: number, centerMm: number): number {
  const r1 = pulleyPitchRadius(n1);
  const r2 = pulleyPitchRadius(n2);
  const d = Math.abs(r1 - r2);
  if (centerMm <= d) {
    throw new Error(`Center distance ${centerMm} too small for ${n1}T/${n2}T.`);
  }
  return (
    2 * Math.sqrt(centerMm * centerMm - d * d) +
    Math.PI * (r1 + r2) +
    2 * d * Math.asin(d / centerMm)
  );
}

export function solveCenterFromBeltLength(n1: number, n2: number, beltLengthMm: number): number {
  const r1 = pulleyPitchRadius(n1);
  const r2 = pulleyPitchRadius(n2);
  const d = Math.abs(r1 - r2);
  let lo = d + 1e-4;
  let hi = beltLengthMm / 2;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const len = beltLengthFromCenter(n1, n2, mid);
    if (len < beltLengthMm) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function analyzeGT2Branch(b: GT2BranchInput): GT2BranchResult {
  const r1 = pulleyPitchRadius(b.n1);
  const r2 = pulleyPitchRadius(b.n2);
  const d = Math.abs(r1 - r2);
  const c = solveCenterFromBeltLength(b.n1, b.n2, b.beltLengthMm);
  const wrapRad = Math.PI - 2 * Math.asin(d / c);
  const wrapDeg = (wrapRad * 180) / Math.PI;
  const nSmall = Math.min(b.n1, b.n2);
  const teethInMesh = (nSmall * wrapDeg) / 360;
  const beltTeeth = b.beltLengthMm / GT2_PITCH_MM;

  return {
    ...b,
    pitchDia1Mm: Number((r1 * 2).toFixed(3)),
    pitchDia2Mm: Number((r2 * 2).toFixed(3)),
    beltTeeth,
    teethInteger: Math.abs(beltTeeth - Math.round(beltTeeth)) < 1e-9,
    centerMm: Number(c.toFixed(3)),
    wrapSmallDeg: Number(wrapDeg.toFixed(1)),
    teethInMeshSmall: Number(teethInMesh.toFixed(2)),
    centerDeltaVsDocMm:
      b.docCenterMm === undefined ? null : Number((c - b.docCenterMm).toFixed(3)),
  };
}

export const V22_GT2_BRANCHES: GT2BranchInput[] = [
  { id: 'M3', label: 'M3 tăng tốc (48→20)', n1: 48, n2: 20, beltLengthMm: 190, docCenterMm: 60.341 },
  { id: 'WING', label: 'Băng cánh L/R (36→36)', n1: 36, n2: 36, beltLengthMm: 512, docCenterMm: 220.0 },
  { id: 'JACK', label: 'Đường tới jack (20→20)', n1: 20, n2: 20, beltLengthMm: 200, docCenterMm: 80.0 },
  { id: 'S1', label: 'S1 chính (25→20)', n1: 25, n2: 20, beltLengthMm: 106, docCenterMm: 30.458 },
  { id: 'S1_ALT', label: 'S1 dự phòng (20→16)', n1: 20, n2: 16, beltLengthMm: 96, docCenterMm: 29.973 },
  { id: 'S4', label: 'S4 tay cờ (20→30)', n1: 20, n2: 30, beltLengthMm: 194, docCenterMm: 71.93 },
  { id: 'M4_PRIO', label: 'M4 tời ưu tiên (20→80)', n1: 20, n2: 80, beltLengthMm: 216, docCenterMm: 54.626 },
  { id: 'M4_CTRL', label: 'M4 tời đối chứng (20→60)', n1: 20, n2: 60, beltLengthMm: 194, docCenterMm: 55.534 },
];

/**
 * Corrected V22 paddle pose for 36T:36T, 512 mm GT2 belt:
 * L_straight = 220.000 mm, pitch arc = 36 mm (rp = 36 / PI = 11.459 mm),
 * 8 paddles spaced 64 mm = 32 teeth EXACT.
 */
export function paddlePoseV22(
  s: number,
  options: {
    bsloYZ?: [number, number];
    bshiYZ?: [number, number];
    paddleOffsetMm?: number;
  } = {}
): { y: number; z: number; rotDeg: number; segment: 'up' | 'top_arc' | 'down' | 'bot_arc' } {
  const A = options.bsloYZ ?? [42.2415, 20.0]; // Exact C=220.000 mm to BSHI [236, -84.2]
  const B = options.bshiYZ ?? [236.0, -84.2];
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const rp = pulleyPitchRadius(36); // 11.459156 mm
  const arc = Math.PI * rp; // 36.000 mm
  const beltTotal = 2 * L + 2 * arc; // 512.000 mm
  const r = rp + (options.paddleOffsetMm ?? 10.0);

  const dy = (B[0] - A[0]) / L;
  const dz = (B[1] - A[1]) / L;
  const nyBase = -dz;
  const nzBase = dy;

  const sm = ((s % beltTotal) + beltTotal) % beltTotal;
  let y = 0;
  let z = 0;
  let ny = 0;
  let nz = 0;
  let segment: 'up' | 'top_arc' | 'down' | 'bot_arc' = 'up';

  if (sm < L) {
    y = A[0] + nyBase * r + dy * sm;
    z = A[1] + nzBase * r + dz * sm;
    ny = nyBase;
    nz = nzBase;
    segment = 'up';
  } else if (sm < L + arc) {
    const phi = (sm - L) / rp;
    ny = nyBase * Math.cos(phi) + dy * Math.sin(phi);
    nz = nzBase * Math.cos(phi) + dz * Math.sin(phi);
    y = B[0] + ny * r;
    z = B[1] + nz * r;
    segment = 'top_arc';
  } else if (sm < 2 * L + arc) {
    const u = sm - L - arc;
    y = B[0] - nyBase * r - dy * u;
    z = B[1] - nzBase * r - dz * u;
    ny = -nyBase;
    nz = -nzBase;
    segment = 'down';
  } else {
    const phi = (sm - 2 * L - arc) / rp;
    ny = -nyBase * Math.cos(phi) - dy * Math.sin(phi);
    nz = -nzBase * Math.cos(phi) - dz * Math.sin(phi);
    y = A[0] + ny * r;
    z = A[1] + nz * r;
    segment = 'bot_arc';
  }

  return { y, z, rotDeg: (Math.atan2(-ny, nz) * 180) / Math.PI, segment };
}

export function checkPaddleContinuityV22() {
  const seamPoints = [0, 220, 256, 476, 512];
  const eps = 1e-4;
  let maxJumpMm = 0;
  for (const s of seamPoints) {
    const p0 = paddlePoseV22(s - eps);
    const p1 = paddlePoseV22(s + eps);
    const jump = Math.hypot(p1.y - p0.y, p1.z - p0.z);
    if (jump > maxJumpMm) maxJumpMm = jump;
  }
  const teethPerPaddle512 = 512 / 2 / 8; // 32 exact
  const teethPerPaddle516 = 516 / 2 / 8; // 32.25 FAIL
  return {
    belt512CenterMm: Number(Math.hypot(236 - 42.2415, -84.2 - 20).toFixed(3)),
    maxSeamJumpMm: Number(maxJumpMm.toFixed(6)),
    teethPerPaddle512,
    teethPerPaddle516,
    pass512: maxJumpMm < 0.01 && Number.isInteger(teethPerPaddle512),
    pass516: Number.isInteger(teethPerPaddle516),
  };
}

export function checkIntakeSpeedAndTorque(rpmTT: number, ttTorqueNm = 0.09807, eff = 0.85) {
  const vBeltMs = 0.00288 * rpmTT;
  const shaftTorqueNm = ttTorqueNm * (20 / 48) * eff;
  const rp36M = pulleyPitchRadius(36) / 1000;
  const beltForceN = shaftTorqueNm / rp36M;
  const paddlePeriodS = 0.064 / vBeltMs;
  return {
    rpmTT,
    vBeltMs: Number(vBeltMs.toFixed(4)),
    passMin020: vBeltMs >= 0.2,
    passMedian022: vBeltMs >= 0.22,
    shaftTorqueNm: Number(shaftTorqueNm.toFixed(4)),
    beltForceN: Number(beltForceN.toFixed(2)),
    paddlePeriodS: Number(paddlePeriodS.toFixed(3)),
  };
}

export function checkRollerCompression(
  supportY: number,
  rollerCenterY: number,
  rollerDia = 60,
  ballDia = 40
) {
  const compressionMm = supportY + ballDia + rollerDia / 2 - rollerCenterY;
  return {
    supportY,
    rollerCenterY,
    compressionMm: Number(compressionMm.toFixed(2)),
    inRecommendedWindow: compressionMm >= 2 && compressionMm <= 6,
  };
}

export function checkRollerReversalCollision() {
  // m0.6 20T:28T center = 0.6 * (20 + 28) / 2 = 14.4 mm vs 625ZZ OD 16 mm -> COLLISION (-1.6 mm)
  const cM06 = (0.6 * (20 + 28)) / 2;
  const gapM06 = cM06 - 16;
  // m1.0 20T:28T center = 1.0 * (20 + 28) / 2 = 24.0 mm vs 625ZZ OD 16 mm -> CLEAR (+8.0 mm)
  const cM10 = (1.0 * (20 + 28)) / 2;
  const gapM10 = cM10 - 16;
  return {
    m06: { centerMm: cM06, bearingGapMm: Number(gapM06.toFixed(2)), pass: gapM06 >= 1.5 },
    m10: { centerMm: cM10, bearingGapMm: Number(gapM10.toFixed(2)), pass: gapM10 >= 1.5 },
  };
}
