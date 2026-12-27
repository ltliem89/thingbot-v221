/**
 * Mô-đun cơ khí & toán học nguồn sự thật DUY NHẤT cho F1-610 M3 Cải tiến.
 * Dùng chung cho: dựng hình 3D (buildF1FullRobot.ts), vật lý 2D (m3Physics2D.ts),
 * vật lý 9 bóng toàn xe (m3Full9Physics.ts), kiểm tra va chạm, giao diện và unit test.
 *
 * Hệ tọa độ robot: +X trái, +Y lên, +Z tiến (mm, kg, N, s, rad).
 * KHÔNG cộng lực hai phần tử nối tiếp (lò xo/trọng lực/đai nối tiếp với mút xốp -> cùng một F_eq!).
 */

export type M3SecondaryRatioId = '38_16' | '32_16';
export type M3WedgeClearanceMm = 0.5 | 1.0;
export type M3TubeMaterial = 'alu' | 'steel';

export const M3_IMP_CONST = {
  laneX: -20,
  mouthW: 170,
  // 1) Nêm đáy phẳng cách sân 0.5 hoặc 1.0 mm, KHÔNG xuyên sân Y=0
  wedgeZFront: 132,
  wedgeZRampEnd: 108,
  wedgeZFlatEnd: 104,
  wedgeZBack: 34,
  wedgeNoseTipThickMm: 0.5, // mép mũi trước 0.5 mm (mép vát in/gia công thực)
  wedgeSaddleY: 2.5,
  wedgePickupFloorY: 19.5,

  // 2) Lá PET 0.15 mm từ Y=14 tới Y=38 tại Z=64 (kẹp trên Y=38, tự do dưới Y=14)
  petZ: 64,
  petTopY: 38,
  petBotY: 14,
  petLengthMm: 24,
  petWidthMm: 38,
  petThickMm: 0.15,
  petYoungMPa: 2800,
  petDensityGcm3: 1.38,

  // 3) Hai rulo & hành trình rãnh trượt thực
  frontRollerZ: 115,
  frontRollerBaseY: 62,
  frontRollerR: 30,
  frontRollerLen: 160,
  frontShaftDiaMm: 6.0,
  frontShaftInnerDiaMm: 4.0,
  frontSlotTolMm: 0.3, // rãnh rộng 6.30 mm (+0.30 mm dung sai trượt)
  frontMaxLiftMm: 10.0, // Y ∈ [62 .. 72]
  frontBearingOD: 17.0, // 606ZZ: 6×17×6
  frontBearingW: 6.0,
  frontDrivePulley40T: 40, // GT2-290 từ trục đảo chiều

  assistRollerZ: 68,
  assistRollerBaseY: 55,
  assistRollerR: 16,
  assistRollerLen: 52,
  assistShaftDiaMm: 5.0,
  assistShaftInnerDiaMm: 3.0,
  assistSlotTolMm: 0.3, // rãnh rộng 5.30 mm (+0.30 mm dung sai trượt)
  assistMaxLiftMm: 14.0, // Y ∈ [55 .. 69]
  assistBearingOD: 16.0, // 625ZZ: 5×16×5
  assistBearingW: 5.0,

  // 4) Mặt phẳng truyền động đai phụ (đặt phía +X=93 mm để KHÔNG cắt ngang đai GT2-290 tại X=-83.5!)
  secondaryBeltPlaneX: 93.0,
  secondaryBeltWidthMm: 6.0,
  secondaryBeltThickMm: 1.38,
  secondaryIdlerZ: 91.5, // nằm giữa Z=68 và Z=115
  secondaryIdlerR: 5.0, // puly tỳ lưng trơn Ø10 mm (bằng 2 vòng bi nhỏ 693/623)
  gt2290PlaneX: -83.5,
  gt2290JackZ: -1.74,
  gt2290JackY: 67.92,
  gt2290JackR16: 16 / Math.PI,
  gt2290FrontR40: 40 / Math.PI,
  gt2PitchMm: 2.0,
} as const;

export interface M3SecondaryRatioSpec {
  id: M3SecondaryRatioId;
  label: string;
  driveTeeth: number;
  drivenTeeth: number;
  drivePitchR: number;
  drivenPitchR: number;
  ratioAssistPerFront: number;
  assistOmegaRatioToM3: number; // so với rpm M3 (rulo trước = 16/40 = 0.40 * M3)
  /** Chiều dài dây đai mục tiêu (mm) để tăng đai bù theo 2 trục nhún */
  targetBeltLengthMm: number;
  targetBeltCode: string;
  /** Chiều dài dây đai khuyến nghị gọn nhất (nếu khác GT2-156) */
  recommendedBeltLengthMm: number;
  recommendedBeltCode: string;
}

export const M3_SECONDARY_RATIOS: Record<M3SecondaryRatioId, M3SecondaryRatioSpec> = {
  '38_16': {
    id: '38_16',
    label: '38T / 16T',
    driveTeeth: 38,
    drivenTeeth: 16,
    drivePitchR: 38 / Math.PI,
    drivenPitchR: 16 / Math.PI,
    ratioAssistPerFront: 38 / 16,
    assistOmegaRatioToM3: (16 / 40) * (38 / 16), // 0.950
    targetBeltLengthMm: 156,
    targetBeltCode: 'GT2-156×6 (78 răng)',
    recommendedBeltLengthMm: 156,
    recommendedBeltCode: 'GT2-156×6 (78 răng)',
  },
  '32_16': {
    id: '32_16',
    label: '32T / 16T',
    driveTeeth: 32,
    drivenTeeth: 16,
    drivePitchR: 32 / Math.PI,
    drivenPitchR: 16 / Math.PI,
    ratioAssistPerFront: 32 / 16,
    assistOmegaRatioToM3: (16 / 40) * (32 / 16), // 0.800
    targetBeltLengthMm: 150,
    targetBeltCode: 'GT2-150×6 (75 răng)',
    recommendedBeltLengthMm: 150,
    recommendedBeltCode: 'GT2-150×6 (75 răng)',
  },
};

// =============================================================================
// 1. NÊM ĐÁY PHẲNG CÁCH SÂN 0.5 / 1.0 MM (KHÔNG XUYÊN SÂN)
// =============================================================================

export interface WedgeGeometrySpec {
  clearanceMm: M3WedgeClearanceMm;
  noseTopY: number;
  minY: number;
  /** Đa giác mặt cắt khép kín theo chiều CCW trong (Z, Y) để ExtrudeGeometry 3D */
  profileZY: [number, number][];
  /** Mặt trên (sát đường lăn bóng) gồm các đoạn nối tiếp chính xác 100% với 3D */
  topSegments: { id: string; label: string; z0: number; y0: number; z1: number; y1: number }[];
  frontSlopeDeg: number;
  scoopSlopeDeg: number;
}

export function buildWedgeGeometry(clearanceMm: M3WedgeClearanceMm = 0.5): WedgeGeometrySpec {
  const c = clearanceMm;
  const noseTopY = c + M3_IMP_CONST.wedgeNoseTipThickMm;
  const zF = M3_IMP_CONST.wedgeZFront; // 132
  const zR = M3_IMP_CONST.wedgeZRampEnd; // 108
  const zFl = M3_IMP_CONST.wedgeZFlatEnd; // 104
  const zB = M3_IMP_CONST.wedgeZBack; // 34
  const yS = M3_IMP_CONST.wedgeSaddleY; // 2.5
  const yP = M3_IMP_CONST.wedgePickupFloorY; // 19.5

  const profileZY: [number, number][] = [
    [zF, c],
    [zF, noseTopY],
    [zR, yS],
    [zFl, yS],
    [zB, yP],
    [zB, c],
  ];

  const topSegments = [
    { id: 'wedge_nose', label: `Mũi nêm ${noseTopY.toFixed(1)}mm`, z0: zF, y0: c, z1: zF, y1: noseTopY },
    { id: 'mouth_bevel', label: 'Mặt vát trước nêm', z0: zF, y0: noseTopY, z1: zR, y1: yS },
    { id: 'mouth_floor', label: 'Mặt phẳng đầu vào', z0: zR, y0: yS, z1: zFl, y1: yS },
    { id: 'scoop_0', label: 'Máng dốc đều 13.7°', z0: zFl, y0: yS, z1: zB, y1: yP },
  ];

  return {
    clearanceMm: c,
    noseTopY,
    minY: c,
    profileZY,
    topSegments,
    frontSlopeDeg: (Math.atan2(yS - noseTopY, zF - zR) * 180) / Math.PI,
    scoopSlopeDeg: (Math.atan2(yP - yS, zFl - zB) * 180) / Math.PI,
  };
}

export function evalScoopTopYAtZ(z: number, clearanceMm: M3WedgeClearanceMm = 0.5): number {
  const noseTopY = clearanceMm + M3_IMP_CONST.wedgeNoseTipThickMm;
  if (z >= M3_IMP_CONST.wedgeZFront) return 0;
  if (z >= M3_IMP_CONST.wedgeZRampEnd) {
    const f = (M3_IMP_CONST.wedgeZFront - z) / (M3_IMP_CONST.wedgeZFront - M3_IMP_CONST.wedgeZRampEnd);
    return noseTopY + f * (M3_IMP_CONST.wedgeSaddleY - noseTopY);
  }
  if (z >= M3_IMP_CONST.wedgeZFlatEnd) return M3_IMP_CONST.wedgeSaddleY;
  const clamped = Math.max(M3_IMP_CONST.wedgeZBack, z);
  const f = (M3_IMP_CONST.wedgeZFlatEnd - clamped) / (M3_IMP_CONST.wedgeZFlatEnd - M3_IMP_CONST.wedgeZBack);
  return M3_IMP_CONST.wedgeSaddleY + f * (M3_IMP_CONST.wedgePickupFloorY - M3_IMP_CONST.wedgeSaddleY);
}

// =============================================================================
// 2. LÁ PET 0.15 MM (Y=14..38, Z=64) & QUỸ ĐẠO UỐN THẬT
// =============================================================================

export interface PetFlapProperties {
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  inertiaMm4: number;
  massG: number;
  weightN: number;
  /** Độ cứng uốn tại đầu lá nếu kẹp cứng (3EI/L³) */
  clampedTipStiffnessNpmm: number;
  /** Lực uốn 10 mm đầu lá nếu kẹp cứng (N) */
  clampedForceAt10mmN: number;
  /** Chênh lệch so với trọng lượng bóng 2.7 g (0.0265 N) */
  ratioToBallWeight: number;
  restClearToScoopMm: number;
  restClearToAssistRollerMm: number;
}

export function getPetFlapProperties(clearanceMm: M3WedgeClearanceMm = 0.5): PetFlapProperties {
  const { petLengthMm: L, petWidthMm: b, petThickMm: t, petYoungMPa: E, petDensityGcm3: rho } = M3_IMP_CONST;
  const inertiaMm4 = (b * t * t * t) / 12;
  const massG = L * b * t * rho * 0.001;
  const weightN = (massG / 1000) * 9.81;
  const clampedTipStiffnessNpmm = (3 * E * inertiaMm4) / (L * L * L);
  const clampedForceAt10mmN = clampedTipStiffnessNpmm * 10;
  const scoopYAt64 = evalScoopTopYAtZ(M3_IMP_CONST.petZ, clearanceMm);
  const restClearToScoopMm = M3_IMP_CONST.petBotY - scoopYAt64;
  const distToAssist = Math.hypot(
    M3_IMP_CONST.petZ - M3_IMP_CONST.assistRollerZ,
    M3_IMP_CONST.petTopY - M3_IMP_CONST.assistRollerBaseY
  );
  const restClearToAssistRollerMm = distToAssist - M3_IMP_CONST.assistRollerR;
  return {
    lengthMm: L,
    widthMm: b,
    thicknessMm: t,
    inertiaMm4,
    massG,
    weightN,
    clampedTipStiffnessNpmm,
    clampedForceAt10mmN,
    ratioToBallWeight: clampedForceAt10mmN / (0.0027 * 9.81),
    restClearToScoopMm,
    restClearToAssistRollerMm,
  };
}

/**
 * Quỹ đạo uốn lá PET 0.15 mm có bảo toàn ĐÚNG chiều dài cung L = 24.0 mm.
 * bendAngleRad ≥ 0: quay từ thẳng đứng xuống dưới về phía -Z (khi bóng đi qua vào thang).
 * Trả về các điểm (z, y) dọc chiều dài lá từ ngàm kẹp (64, 38) đến mép tự do.
 */
export function evalPetFlapCurve(
  bendAngleRad: number,
  segments = 10,
  mode: 'hinged' | 'cantilever' = 'cantilever'
): { z: number; y: number }[] {
  const L = M3_IMP_CONST.petLengthMm;
  const z0 = M3_IMP_CONST.petZ;
  const y0 = M3_IMP_CONST.petTopY;
  const theta = Math.max(-0.04, Math.min(1.52, bendAngleRad)); // chặn ngược +Z ở ~2.3°
  const pts: { z: number; y: number }[] = [{ z: z0, y: y0 }];
  let cz = z0;
  let cy = y0;
  const ds = L / segments;
  for (let i = 1; i <= segments; i++) {
    const u = (i - 0.5) / segments;
    // Cantilever có gốc tiếp tuyến thẳng đứng hơn, cong dần đều về phía đầu lá (∫ ds = L chính xác!)
    const localAng = mode === 'cantilever' ? theta * (1.5 * u - 0.5 * u * u) : theta;
    cz -= ds * Math.sin(localAng);
    cy -= ds * Math.cos(localAng);
    pts.push({ z: cz, y: cy });
  }
  return pts;
}

export interface PetFlapAudit {
  minGapToScoopMm: number;
  minGapToScoopAtDeg: number;
  minGapToAssistRollerMm: number;
  minGapToAssistAtDeg: number;
  maxStrainPct: number;
  curveLengthErrorMm: number;
  passesScoopClearance: boolean;
  passesAssistClearance: boolean;
}

export function auditPetFlapTrajectory(clearanceMm: M3WedgeClearanceMm = 0.5): PetFlapAudit {
  let minGapScoop = Infinity;
  let minScoopDeg = 0;
  let minGapAssist = Infinity;
  let minAssistDeg = 0;
  let maxLenErr = 0;
  let maxCurvature = 0;

  for (let deg = -2; deg <= 86; deg += 2) {
    const rad = (deg * Math.PI) / 180;
    const pts = evalPetFlapCurve(rad, 12, 'cantilever');
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i].z - pts[i - 1].z, pts[i].y - pts[i - 1].y);
    }
    maxLenErr = Math.max(maxLenErr, Math.abs(len - M3_IMP_CONST.petLengthMm));
    // Độ cong cực đại xấp xỉ tại gốc cantilever
    maxCurvature = Math.max(maxCurvature, (1.5 * Math.abs(rad)) / M3_IMP_CONST.petLengthMm);

    for (const p of pts) {
      const sy = evalScoopTopYAtZ(p.z, clearanceMm);
      const gs = p.y - sy;
      if (gs < minGapScoop) {
        minGapScoop = gs;
        minScoopDeg = deg;
      }
      const ga =
        Math.hypot(p.z - M3_IMP_CONST.assistRollerZ, p.y - M3_IMP_CONST.assistRollerBaseY) -
        M3_IMP_CONST.assistRollerR;
      if (ga < minGapAssist) {
        minGapAssist = ga;
        minAssistDeg = deg;
      }
    }
  }
  const maxStrainPct = ((M3_IMP_CONST.petThickMm / 2) * maxCurvature) * 100;
  return {
    minGapToScoopMm: Number(minGapScoop.toFixed(2)),
    minGapToScoopAtDeg: minScoopDeg,
    minGapToAssistRollerMm: Number(minGapAssist.toFixed(2)),
    minGapToAssistAtDeg: minAssistDeg,
    maxStrainPct: Number(maxStrainPct.toFixed(2)),
    curveLengthErrorMm: Number(maxLenErr.toFixed(4)),
    passesScoopClearance: minGapScoop >= 0.5,
    passesAssistClearance: minGapAssist >= 0.5,
  };
}

// =============================================================================
// 3 & 4. BỘ GIẢI ĐAI PHỤ GT2 & TĂNG ĐAI BÙ THEO HAI TRỤC NHÚN
// =============================================================================

export function openBeltLength2Pulley(c: number, r1: number, r2: number): number {
  const dr = Math.abs(r2 - r1);
  if (c <= dr + 1e-6) return Infinity;
  const alpha = Math.asin(dr / c);
  const rBig = Math.max(r1, r2);
  const rSmall = Math.min(r1, r2);
  return 2 * c * Math.cos(alpha) + Math.PI * (rBig + rSmall) + 2 * alpha * (rBig - rSmall);
}

export interface SecondaryBeltSolvedPose {
  ratioId: M3SecondaryRatioId;
  beltLengthTargetMm: number;
  actualLengthMm: number;
  lengthErrorMm: number;
  openLengthNoIdlerMm: number;
  slackAtPoseMm: number;
  centerDistMm: number;
  idlerZ: number;
  idlerY: number;
  idlerLiftFromTangentMm: number;
  /** Khoảng hở tối thiểu giữa puly tăng đai và nhánh TRÊN dây đai (mm) */
  gapIdlerToUpperSpanMm: number;
  /** Góc ôm trên puly nhỏ 16T (độ) */
  wrapAssistDeg: number;
  /** Góc ôm trên puly lớn 38T/32T (độ) */
  wrapFrontDeg: number;
  /** Đa giác chu vi đai kín (mặt trong, mặt ngoài) trong (Z, Y) để ExtrudeGeometry */
  innerLoopZY: [number, number][];
  outerLoopZY: [number, number][];
  /** Vector đơn vị 2 nhánh dây rời puly trước F (để tính lực căng dọc trục Y chính xác!) */
  frontStrandDirs: [[number, number], [number, number]];
  /** Vector đơn vị 2 nhánh dây rời puly phụ A */
  assistStrandDirs: [[number, number], [number, number]];
  valid: boolean;
  issue: string | null;
}

/** Tính đoạn tiếp tuyến ngoài từ đường tròn (z1, y1, r1) tới (z2, y2, r2) (side = +1 trên, -1 dưới) */
function outerTangentPair(
  z1: number,
  y1: number,
  r1: number,
  z2: number,
  y2: number,
  r2: number,
  side: 1 | -1
): { a: [number, number]; b: [number, number]; nAng: number } {
  const dz = z2 - z1;
  const dy = y2 - y1;
  const d = Math.max(1e-6, Math.hypot(dz, dy));
  const base = Math.atan2(dy, dz);
  const diff = Math.max(-0.999, Math.min(0.999, (r1 - r2) / d));
  const alpha = Math.acos(diff);
  const nAng = base + side * alpha;
  const nx = Math.cos(nAng);
  const ny = Math.sin(nAng);
  return {
    a: [z1 + nx * r1, y1 + ny * r1],
    b: [z2 + nx * r2, y2 + ny * r2],
    nAng,
  };
}

/** Tính đoạn tiếp tuyến CHÉO (internal) giữa puly (z1, y1, r1) và puly tỳ lưng (zI, yI, rI) */
function innerTangentPair(
  z1: number,
  y1: number,
  r1: number,
  zI: number,
  yI: number,
  rI: number,
  side: 1 | -1
): { a: [number, number]; b: [number, number]; ang1: number; angI: number } {
  const dz = zI - z1;
  const dy = yI - y1;
  const d = Math.max(r1 + rI + 0.05, Math.hypot(dz, dy));
  const base = Math.atan2(dy, dz);
  const sum = Math.max(-0.999, Math.min(0.999, (r1 + rI) / d));
  const phi = Math.acos(sum);
  const ang1 = base + side * phi;
  const angI = ang1 + Math.PI;
  return {
    a: [z1 + Math.cos(ang1) * r1, y1 + Math.sin(ang1) * r1],
    b: [zI + Math.cos(angI) * rI, yI + Math.sin(angI) * rI],
    ang1,
    angI,
  };
}

function normAnglePos(a: number): number {
  let x = a % (Math.PI * 2);
  if (x < 0) x += Math.PI * 2;
  return x;
}

function arcLenCCW(a0: number, a1: number): number {
  return normAnglePos(a1 - a0);
}

function eval3PulleyLoopLength(
  zA: number,
  yA: number,
  rA: number,
  zF: number,
  yF: number,
  rF: number,
  zI: number,
  yI: number,
  rI: number,
  beltHalfT: number
): {
  len: number;
  wrapADeg: number;
  wrapFDeg: number;
  topTan: { a: [number, number]; b: [number, number]; nAng: number };
  fi: { a: [number, number]; b: [number, number]; ang1: number; angI: number };
  ia: { a: [number, number]; b: [number, number]; ang1: number; angI: number };
  gapIdlerToUpperSpanMm: number;
} {
  // Puly A (trái, Z=68) & Puly F (phải, Z=115); Idler I tỳ lưng từ DƯỚI lên nhánh dưới
  // Đường pitch cách bề mặt idler đúng (rI + beltHalfT)
  const rIPitch = rI + beltHalfT;
  // Nhánh trên đi từ A -> F (outer tangent side = +1 => pháp tuyến hướng +Y)
  const topTan = outerTangentPair(zA, yA, rA, zF, yF, rF, 1);
  // Nhánh dưới phải: F -> I (inner tangent, pháp tuyến F hướng xuống-trái)
  const fi = innerTangentPair(zF, yF, rF, zI, yI, rIPitch, 1);
  // Nhánh dưới trái: A -> I (inner tangent, pháp tuyến A hướng xuống-phải)
  const ai = innerTangentPair(zA, yA, rA, zI, yI, rIPitch, -1);

  const lTop = Math.hypot(topTan.b[0] - topTan.a[0], topTan.b[1] - topTan.a[1]);
  const lFI = Math.hypot(fi.b[0] - fi.a[0], fi.b[1] - fi.a[1]);
  const lIA = Math.hypot(ai.b[0] - ai.a[0], ai.b[1] - ai.a[1]);

  // Wrap angles:
  // - CCW trên A từ topTan.nAng -> ai.ang1 (qua phía trái -Z)
  // - CCW trên F từ fi.ang1 -> topTan.nAng (qua phía phải +Z)
  // - CW trên mặt lưng idler I từ ai.angI -> fi.angI (bằng CCW từ fi.angI -> ai.angI)
  const wrapA = arcLenCCW(topTan.nAng, ai.ang1);
  const wrapF = arcLenCCW(fi.ang1, topTan.nAng);
  const rawWrapI = arcLenCCW(fi.angI, ai.angI);
  // Khi idler còn thấp hơn đường tiếp tuyến dưới, rawWrapI bị cuốn gần 2π -> kẹp về 0
  const wrapI = rawWrapI > Math.PI * 1.5 ? 0 : rawWrapI;

  // Khoảng cách từ mặt ngoài dây trên idler I tới mặt TRONG nhánh trên A->F
  const uz = topTan.b[0] - topTan.a[0];
  const uy = topTan.b[1] - topTan.a[1];
  const uLen = Math.max(1e-6, Math.hypot(uz, uy));
  const tProj = Math.max(0, Math.min(1, ((zI - topTan.a[0]) * uz + (yI - topTan.a[1]) * uy) / (uLen * uLen)));
  const cz = topTan.a[0] + tProj * uz;
  const cy = topTan.a[1] + tProj * uy;
  const gapIdlerToUpperSpanMm = Math.hypot(zI - cz, yI - cy) - (rI + beltHalfT * 2 + beltHalfT);

  return {
    len: lTop + lFI + lIA + rA * wrapA + rF * wrapF + rIPitch * wrapI,
    wrapADeg: (wrapA * 180) / Math.PI,
    wrapFDeg: (wrapF * 180) / Math.PI,
    topTan,
    fi,
    ia: ai,
    gapIdlerToUpperSpanMm,
  };
}

function buildClosedBeltLoopZY(
  zA: number,
  yA: number,
  rA: number,
  zF: number,
  yF: number,
  rF: number,
  zI: number,
  yI: number,
  rI: number,
  beltHalfT: number,
  offsetFromPitch: number,
  nArc = 12
): [number, number][] {
  // Mặt ngoài đai (+halfT) chạm trực tiếp mặt idler (rrI = rI);
  // Đường pitch (0) cách idler rI + halfT; mặt trong (-halfT) cách idler rI + 2*halfT
  const rrA = Math.max(1.5, rA + offsetFromPitch);
  const rrF = Math.max(1.5, rF + offsetFromPitch);
  const rrI = Math.max(1.5, rI + beltHalfT - offsetFromPitch);

  const top = outerTangentPair(zA, yA, rrA, zF, yF, rrF, 1);
  const fi = innerTangentPair(zF, yF, rrF, zI, yI, rrI, 1);
  const ai = innerTangentPair(zA, yA, rrA, zI, yI, rrI, -1);

  const pts: [number, number][] = [];
  const pushArc = (cz: number, cy: number, r: number, aStart: number, aEnd: number, cw = false) => {
    const sweep = cw ? -arcLenCCW(aEnd, aStart) : arcLenCCW(aStart, aEnd);
    for (let i = 0; i <= nArc; i++) {
      const a = aStart + (sweep * i) / nArc;
      pts.push([cz + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  // Đi theo chiều CCW vòng ngoài đai:
  // 1) Cung puly A: từ nhánh trên (top.nAng) ngược kim đồng hồ qua trái xuống tiếp điểm ai.ang1
  pushArc(zA, yA, rrA, top.nAng, ai.ang1, false);
  // 2) Cung lưng idler I (bẻ ngược CW): từ ai.angI qua đỉnh idler tới fi.angI
  const rawWrapI = arcLenCCW(fi.angI, ai.angI);
  if (rawWrapI <= Math.PI * 1.5 && rawWrapI > 1e-4) {
    pushArc(zI, yI, rrI, ai.angI, fi.angI, true);
  }
  // 3) Cung puly F: từ fi.ang1 ngược kim đồng hồ qua phải lên tiếp điểm top.nAng
  pushArc(zF, yF, rrF, fi.ang1, top.nAng, false);
  return pts;
}

export function solveSecondaryBeltGeometry(
  ratioId: M3SecondaryRatioId,
  liftFrontMm: number,
  liftAssistMm: number,
  overrideTargetLenMm?: number
): SecondaryBeltSolvedPose {
  const spec = M3_SECONDARY_RATIOS[ratioId];
  const rF = spec.drivePitchR;
  const rA = spec.drivenPitchR;
  const rI = M3_IMP_CONST.secondaryIdlerR;
  const halfT = M3_IMP_CONST.secondaryBeltThickMm / 2;
  const zF = M3_IMP_CONST.frontRollerZ;
  const yF = M3_IMP_CONST.frontRollerBaseY + liftFrontMm;
  const zA = M3_IMP_CONST.assistRollerZ;
  const yA = M3_IMP_CONST.assistRollerBaseY + liftAssistMm;
  const zI = M3_IMP_CONST.secondaryIdlerZ;
  const targetL = overrideTargetLenMm ?? spec.targetBeltLengthMm;

  const centerDistMm = Math.hypot(zF - zA, yF - yA);
  const openL = openBeltLength2Pulley(centerDistMm, rA, rF);
  const slack = targetL - openL;

  // Vị trí idler vừa chạm lưng nhánh dưới (tangent)
  const botTan = outerTangentPair(zA, yA, rA, zF, yF, rF, -1);
  const fracI = (zI - botTan.a[0]) / Math.max(1e-6, botTan.b[0] - botTan.a[0]);
  const spanBotYAtI = botTan.a[1] + fracI * (botTan.b[1] - botTan.a[1]);
  const idlerTangentY = spanBotYAtI - rI - M3_IMP_CONST.secondaryBeltThickMm;

  // Giải bằng chia đôi (bisection) đẩy idler LÊN (+Y) để đạt CHÍNH XÁC chiều dài targetL!
  const yLo = idlerTangentY;
  const yHi = Math.min(yA, yF) + Math.max(rA, rF) - rI;
  let bestY = yLo;
  let valid = slack >= -0.05;
  let issue: string | null = null;
  if (slack < -0.05) {
    issue = `Đai ${targetL} mm quá ngắn ${Math.abs(slack).toFixed(2)} mm ở nhún (${liftFrontMm.toFixed(1)}, ${liftAssistMm.toFixed(1)})`;
  } else {
    let lo = yLo;
    let hi = yHi;
    const fAtHi = eval3PulleyLoopLength(zA, yA, rA, zF, yF, rF, zI, hi, rI, halfT);
    if (fAtHi.len < targetL) {
      bestY = hi;
      valid = false;
      issue = `Tăng đai kịch hành trình (dây dư ${(targetL - fAtHi.len).toFixed(2)} mm)`;
    } else {
      for (let it = 0; it < 28; it++) {
        const mid = (lo + hi) * 0.5;
        const val = eval3PulleyLoopLength(zA, yA, rA, zF, yF, rF, zI, mid, rI, halfT);
        if (val.len < targetL) lo = mid;
        else hi = mid;
      }
      bestY = (lo + hi) * 0.5;
    }
  }

  const solved = eval3PulleyLoopLength(zA, yA, rA, zF, yF, rF, zI, bestY, rI, halfT);
  if (solved.gapIdlerToUpperSpanMm < 1.5) {
    valid = false;
    issue = `Puly tăng đai quá sát nhánh trên (${solved.gapIdlerToUpperSpanMm.toFixed(2)} mm)`;
  }

  const innerLoopZY = buildClosedBeltLoopZY(zA, yA, rA, zF, yF, rF, zI, bestY, rI, halfT, -halfT, 10);
  const outerLoopZY = buildClosedBeltLoopZY(zA, yA, rA, zF, yF, rF, zI, bestY, rI, halfT, halfT, 10);

  // Hướng đơn vị của 2 nhánh dây rời puly trước F (b → a) để tính tổng lực căng F_belt_y
  const unitVec = (from: [number, number], to: [number, number]): [number, number] => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const d = Math.max(1e-6, Math.hypot(dx, dy));
    return [dx / d, dy / d];
  };

  const frontStrandDirs: [[number, number], [number, number]] = [
    unitVec(solved.topTan.b, solved.topTan.a),
    unitVec(solved.fi.a, solved.fi.b),
  ];
  const assistStrandDirs: [[number, number], [number, number]] = [
    unitVec(solved.topTan.a, solved.topTan.b),
    unitVec(solved.ia.a, solved.ia.b),
  ];

  return {
    ratioId,
    beltLengthTargetMm: targetL,
    actualLengthMm: Number(solved.len.toFixed(3)),
    lengthErrorMm: Number((solved.len - targetL).toFixed(3)),
    openLengthNoIdlerMm: Number(openL.toFixed(3)),
    slackAtPoseMm: Number(slack.toFixed(3)),
    centerDistMm: Number(centerDistMm.toFixed(3)),
    idlerZ: zI,
    idlerY: Number(bestY.toFixed(3)),
    idlerLiftFromTangentMm: Number((bestY - idlerTangentY).toFixed(3)),
    gapIdlerToUpperSpanMm: Number(solved.gapIdlerToUpperSpanMm.toFixed(3)),
    wrapAssistDeg: Number(solved.wrapADeg.toFixed(1)),
    wrapFrontDeg: Number(solved.wrapFDeg.toFixed(1)),
    innerLoopZY,
    outerLoopZY,
    frontStrandDirs,
    assistStrandDirs,
    valid,
    issue,
  };
}

export interface RatioComparisonRow {
  ratioId: M3SecondaryRatioId;
  label: string;
  beltCode: string;
  beltLengthMm: number;
  recommendedBeltCode: string;
  assistRpmAt90: number;
  frontSurfSpeedAt90: number;
  assistSurfSpeedAt90: number;
  speedRatioVsFront: number;
  openLenRestMm: number;
  openLenMinMm: number;
  openLenMaxMm: number;
  gt2156SlackRestMm: number;
  gt2156SlackMaxLiftMm: number;
  minIdlerUpperGapMm: number;
  idlerTravelMm: number;
  minWrapAssistDeg: number;
  allPosesValidOnTarget: boolean;
  allPosesValidOn156: boolean;
  worstIssue: string | null;
}

export function compareSecondaryRatios(m3Rpm = 90): RatioComparisonRow[] {
  const results: RatioComparisonRow[] = [];
  for (const id of ['38_16', '32_16'] as M3SecondaryRatioId[]) {
    const spec = M3_SECONDARY_RATIOS[id];
    const restPose = solveSecondaryBeltGeometry(id, 0, 0, spec.targetBeltLengthMm);
    const rest156 = solveSecondaryBeltGeometry(id, 0, 0, 156);
    const max156 = solveSecondaryBeltGeometry(id, M3_IMP_CONST.frontMaxLiftMm, 0, 156);

    let minOpen = Infinity;
    let maxOpen = -Infinity;
    let minIdlerY = Infinity;
    let maxIdlerY = -Infinity;
    let minUpperGap = Infinity;
    let minWrap = Infinity;
    let allValidTarget = true;
    let allValid156 = true;
    let worstIssue: string | null = null;

    for (let lf = 0; lf <= M3_IMP_CONST.frontMaxLiftMm; lf += 2) {
      for (let la = 0; la <= M3_IMP_CONST.assistMaxLiftMm; la += 2) {
        const pT = solveSecondaryBeltGeometry(id, lf, la, spec.targetBeltLengthMm);
        const p156 = solveSecondaryBeltGeometry(id, lf, la, 156);
        minOpen = Math.min(minOpen, pT.openLengthNoIdlerMm);
        maxOpen = Math.max(maxOpen, pT.openLengthNoIdlerMm);
        minIdlerY = Math.min(minIdlerY, pT.idlerY);
        maxIdlerY = Math.max(maxIdlerY, pT.idlerY);
        minUpperGap = Math.min(minUpperGap, pT.gapIdlerToUpperSpanMm);
        minWrap = Math.min(minWrap, pT.wrapAssistDeg);
        if (!pT.valid) {
          allValidTarget = false;
          if (!worstIssue) worstIssue = pT.issue;
        }
        if (!p156.valid) allValid156 = false;
      }
    }

    const frontRpm = m3Rpm * (16 / 40);
    const assistRpm = m3Rpm * spec.assistOmegaRatioToM3;
    const frontV = (Math.PI * 60 * frontRpm) / 60;
    const assistV = (Math.PI * 32 * assistRpm) / 60;

    results.push({
      ratioId: id,
      label: spec.label,
      beltCode: spec.targetBeltCode,
      beltLengthMm: spec.targetBeltLengthMm,
      recommendedBeltCode: spec.recommendedBeltCode,
      assistRpmAt90: Number(assistRpm.toFixed(1)),
      frontSurfSpeedAt90: Number(frontV.toFixed(1)),
      assistSurfSpeedAt90: Number(assistV.toFixed(1)),
      speedRatioVsFront: Number((assistV / frontV).toFixed(3)),
      openLenRestMm: restPose.openLengthNoIdlerMm,
      openLenMinMm: Number(minOpen.toFixed(2)),
      openLenMaxMm: Number(maxOpen.toFixed(2)),
      gt2156SlackRestMm: Number(rest156.slackAtPoseMm.toFixed(2)),
      gt2156SlackMaxLiftMm: Number(max156.slackAtPoseMm.toFixed(2)),
      minIdlerUpperGapMm: Number(minUpperGap.toFixed(2)),
      idlerTravelMm: Number((maxIdlerY - minIdlerY).toFixed(2)),
      minWrapAssistDeg: Number(minWrap.toFixed(1)),
      allPosesValidOnTarget: allValidTarget,
      allPosesValidOn156: allValid156,
      worstIssue,
    });
  }
  return results;
}

// =============================================================================
// 5. TRỤC ỐNG Ø6/4 & Ø5/3 ĐẦU ĐẶC, TRỌNG LỰC, LỰC CĂNG ĐAI, CÂN BẰNG NỐI TIẾP
// =============================================================================

export interface HollowShaftMassBreakdown {
  role: 'front' | 'assist';
  material: M3TubeMaterial;
  outerDiaMm: number;
  innerDiaMm: number;
  totalLenMm: number;
  solidEndLenMmEach: number;
  tubeMassG: number;
  solidEndMassG: number;
  solidRefMassG: number; // khối lượng nếu dùng trục đặc 100% cùng chiều dài
  massSavedPct: number;
  foamMassG: number;
  pulleysAndBearingsG: number;
  totalMovingMassG: number;
  weightN: number;
}

export function computeRollerMassBreakdown(
  role: 'front' | 'assist',
  material: M3TubeMaterial = 'alu',
  ratioId: M3SecondaryRatioId = '38_16'
): HollowShaftMassBreakdown {
  const rhoTube = material === 'alu' ? 2.7 : 7.85; // g/cm³
  const rhoEnd = 7.85; // đầu đặc thép ngắn bắt vòng bi & puly
  const mm3ToG = (vMm3: number, rho: number) => vMm3 * 0.001 * rho;

  if (role === 'front') {
    const od = M3_IMP_CONST.frontRollerR * 2;
    const dO = M3_IMP_CONST.frontShaftDiaMm;
    const dI = M3_IMP_CONST.frontShaftInnerDiaMm;
    const totalLen = 188; // X = -94 .. +94 (đủ ổ + puly 40T & 38T/32T + đầu đặc)
    const endEach = 22;
    const hollowLen = totalLen - 2 * endEach;
    const areaFull = (Math.PI * dO * dO) / 4;
    const areaHollow = (Math.PI * (dO * dO - dI * dI)) / 4;
    const tubeMassG = mm3ToG(areaHollow * hollowLen, rhoTube);
    const solidEndMassG = mm3ToG(areaFull * 2 * endEach, rhoEnd);
    const solidRefMassG = mm3ToG(areaFull * totalLen, rhoTube);
    // Mút EVA Ø60×160 khoét lõi Ø24 nhẹ + ống lõi carton/nhựa mỏng
    const foamVol = (Math.PI * (od * od - 24 * 24) / 4) * M3_IMP_CONST.frontRollerLen;
    const coreVol = (Math.PI * (24 * 24 - 6 * 6) / 4) * 16; // 2 đầu bích nhựa giữ mút
    const foamMassG = mm3ToG(foamVol, 0.055) + mm3ToG(coreVol, 1.15);
    // 2× 606ZZ (5.5 g/c) + puly 40T nhôm (~14 g) + puly 38T/32T (~12 g / 9 g)
    const drvPulleyG = ratioId === '38_16' ? 12.0 : 9.0;
    const pulleysAndBearingsG = 2 * 5.5 + 14.0 + drvPulleyG;
    const totalMovingMassG = tubeMassG + solidEndMassG + foamMassG + pulleysAndBearingsG;
    return {
      role,
      material,
      outerDiaMm: dO,
      innerDiaMm: dI,
      totalLenMm: totalLen,
      solidEndLenMmEach: endEach,
      tubeMassG: Number(tubeMassG.toFixed(2)),
      solidEndMassG: Number(solidEndMassG.toFixed(2)),
      solidRefMassG: Number(solidRefMassG.toFixed(2)),
      massSavedPct: Number((((solidRefMassG - (tubeMassG + mm3ToG(areaFull * 2 * endEach, rhoTube))) / solidRefMassG) * 100).toFixed(1)),
      foamMassG: Number(foamMassG.toFixed(2)),
      pulleysAndBearingsG: Number(pulleysAndBearingsG.toFixed(2)),
      totalMovingMassG: Number(totalMovingMassG.toFixed(2)),
      weightN: Number(((totalMovingMassG / 1000) * 9.81).toFixed(4)),
    };
  }

  // Assist roller Ø32×52, trục ống Ø5/3 đầu đặc (X = -54 .. +98 = 152 mm khi truyền động bên +X=93)
  const dO = M3_IMP_CONST.assistShaftDiaMm;
  const dI = M3_IMP_CONST.assistShaftInnerDiaMm;
  const totalLen = 152;
  const endEach = 18;
  const hollowLen = totalLen - 2 * endEach;
  const areaFull = (Math.PI * dO * dO) / 4;
  const areaHollow = (Math.PI * (dO * dO - dI * dI)) / 4;
  const tubeMassG = mm3ToG(areaHollow * hollowLen, rhoTube);
  const solidEndMassG = mm3ToG(areaFull * 2 * endEach, rhoEnd);
  const solidRefMassG = mm3ToG(areaFull * totalLen, rhoTube);
  const foamVol = (Math.PI * (32 * 32 - 14 * 14) / 4) * M3_IMP_CONST.assistRollerLen;
  const coreVol = (Math.PI * (14 * 14 - 5 * 5) / 4) * 12;
  const foamMassG = mm3ToG(foamVol, 0.055) + mm3ToG(coreVol, 1.15);
  // 3× 625ZZ (4.2 g/c: phải + trái họng + gối biên ngoài +X) + puly 16T (4.5 g)
  const pulleysAndBearingsG = 3 * 4.2 + 4.5;
  const totalMovingMassG = tubeMassG + solidEndMassG + foamMassG + pulleysAndBearingsG;
  return {
    role,
    material,
    outerDiaMm: dO,
    innerDiaMm: dI,
    totalLenMm: totalLen,
    solidEndLenMmEach: endEach,
    tubeMassG: Number(tubeMassG.toFixed(2)),
    solidEndMassG: Number(solidEndMassG.toFixed(2)),
    solidRefMassG: Number(solidRefMassG.toFixed(2)),
    massSavedPct: Number((((solidRefMassG - (tubeMassG + mm3ToG(areaFull * 2 * endEach, rhoTube))) / solidRefMassG) * 100).toFixed(1)),
    foamMassG: Number(foamMassG.toFixed(2)),
    pulleysAndBearingsG: Number(pulleysAndBearingsG.toFixed(2)),
    totalMovingMassG: Number(totalMovingMassG.toFixed(2)),
    weightN: Number(((totalMovingMassG / 1000) * 9.81).toFixed(4)),
  };
}

/** Tính lực dọc Y do lực căng đai tác dụng lên rulo (dương = kéo lên, âm = kéo xuống!) */
export function computeBeltVerticalPullN(
  role: 'front' | 'assist',
  ratioId: M3SecondaryRatioId,
  liftFrontMm: number,
  liftAssistMm: number,
  beltTensionPerStrandN = 1.2
): { fyUpN: number; fyDownN: number; gt2290FyN: number; secFyN: number } {
  const sec = solveSecondaryBeltGeometry(ratioId, liftFrontMm, liftAssistMm);
  if (role === 'assist') {
    const fy =
      beltTensionPerStrandN * (sec.assistStrandDirs[0][1] + sec.assistStrandDirs[1][1]);
    return { fyUpN: fy, fyDownN: -fy, gt2290FyN: 0, secFyN: fy };
  }
  const secFy =
    beltTensionPerStrandN * (sec.frontStrandDirs[0][1] + sec.frontStrandDirs[1][1]);
  // GT2-290 từ jackshaft (Z=-1.74, Y=67.92, r16) -> rulo trước (Z=115, Y=62+liftF, r40)
  const jZ = M3_IMP_CONST.gt2290JackZ;
  const jY = M3_IMP_CONST.gt2290JackY;
  const rJ = M3_IMP_CONST.gt2290JackR16;
  const fZ = M3_IMP_CONST.frontRollerZ;
  const fY = M3_IMP_CONST.frontRollerBaseY + liftFrontMm;
  const rF = M3_IMP_CONST.gt2290FrontR40;
  const top290 = outerTangentPair(jZ, jY, rJ, fZ, fY, rF, 1);
  const bot290 = outerTangentPair(jZ, jY, rJ, fZ, fY, rF, -1);
  const uVec = (a: [number, number], b: [number, number]) => {
    const d = Math.max(1e-6, Math.hypot(a[0] - b[0], a[1] - b[1]));
    return (a[1] - b[1]) / d;
  };
  const gt2290Fy = beltTensionPerStrandN * (uVec(top290.a, top290.b) + uVec(bot290.a, bot290.b));
  const totalFy = secFy + gt2290Fy;
  return { fyUpN: totalFy, fyDownN: -totalFy, gt2290FyN: gt2290Fy, secFyN: secFy };
}

export interface SeriesEquilibriumResult {
  totalOverlapMm: number;
  liftMm: number;
  foamCompMm: number;
  /** Lực cân bằng DUY NHẤT (N) — KHÔNG CỘNG lò xo + mút nối tiếp! */
  equilibriumForceN: number;
  gravityDownN: number;
  beltDownN: number;
  springForceN: number;
  /** Tổng lực phía giá trượt = gravityDown + beltDown + springForce (khớp chính xác F_foam ở vùng series!) */
  carrierTotalDownN: number;
  foamForceN: number;
  /** Sai số cân bằng |carrierTotalDown - foamForce| ở vùng series_balanced (≈ 0.000 N) */
  balanceErrorN: number;
  regime: 'no_contact' | 'foam_only_bottom' | 'series_balanced' | 'top_stop_foam_only';
}

/**
 * Bộ giải cân bằng hai phần tử NỐI TIẾP:
 *   Cụm giá trượt (trọng lực W + lực căng đai F_belt_down + lò xo k_s*(y + preload))
 *   NỐI TIẾP với
 *   Mút xốp đàn hồi (F_foam = k_f * δ_foam).
 *
 * Điều kiện: y_lift + δ_foam = totalOverlap, 0 ≤ y_lift ≤ maxLiftMm, 0 ≤ δ_foam ≤ maxFoamCompMm.
 * KHÔNG BAO GIỜ cộng F_carrier + F_foam!
 */
export function solveRollerSeriesEquilibrium(params: {
  totalOverlapMm: number;
  maxLiftMm: number;
  weightDownN: number;
  beltDownN: number;
  /** Độ cứng TỔNG lò xo (2 bên song song, N/mm) */
  kSpringTotalNpmm: number;
  /** Tiền tải lò xo ép xuống (N) (có thể âm nếu lò xo treo bù trọng lượng!) */
  springPreloadDownN: number;
  kFoamNpmm: number;
  maxFoamCompMm: number;
}): SeriesEquilibriumResult {
  const {
    totalOverlapMm: dTot,
    maxLiftMm,
    weightDownN,
    beltDownN,
    kSpringTotalNpmm: kS,
    springPreloadDownN: Fp,
    kFoamNpmm: kF,
    maxFoamCompMm,
  } = params;

  const baseCarrier0 = Math.max(0, weightDownN + beltDownN + Fp);
  if (dTot <= 0) {
    return {
      totalOverlapMm: 0,
      liftMm: 0,
      foamCompMm: 0,
      equilibriumForceN: 0,
      gravityDownN: weightDownN,
      beltDownN,
      springForceN: Fp,
      carrierTotalDownN: baseCarrier0,
      foamForceN: 0,
      balanceErrorN: 0,
      regime: 'no_contact',
    };
  }

  // Trường hợp 1: chưa thắng nổi tải nền (trọng lực + đai + tiền tải) -> chỉ nén mút!
  const foamIfNoLift = kF * Math.min(maxFoamCompMm, dTot);
  if (foamIfNoLift <= baseCarrier0 && dTot <= maxFoamCompMm) {
    return {
      totalOverlapMm: dTot,
      liftMm: 0,
      foamCompMm: dTot,
      equilibriumForceN: foamIfNoLift,
      gravityDownN: weightDownN,
      beltDownN,
      springForceN: Fp,
      carrierTotalDownN: baseCarrier0,
      foamForceN: foamIfNoLift,
      balanceErrorN: 0,
      regime: 'foam_only_bottom',
    };
  }

  // Giải chính xác phương trình nối tiếp: baseCarrier0 + kS * y = kF * (dTot - y)
  // => y = (kF * dTot - baseCarrier0) / (kS + kF)
  const yUnclamped = (kF * dTot - baseCarrier0) / Math.max(1e-6, kS + kF);
  let y = Math.max(0, Math.min(maxLiftMm, yUnclamped));
  let df = dTot - y;
  let regime: SeriesEquilibriumResult['regime'] = 'series_balanced';

  // Nếu mút bị ép vượt maxFoamCompMm -> nhường phần dư sang nhún gối y (chưa kịch đỉnh)
  if (df > maxFoamCompMm && y < maxLiftMm) {
    y = Math.min(maxLiftMm, dTot - maxFoamCompMm);
    df = dTot - y;
  }

  if (y >= maxLiftMm - 1e-6 && yUnclamped >= maxLiftMm) {
    y = maxLiftMm;
    df = dTot - y;
    regime = 'top_stop_foam_only';
  }

  const springF = Fp + kS * y;
  const carrierF = Math.max(0, weightDownN + beltDownN + springF);
  const foamF =
    df <= maxFoamCompMm
      ? kF * df
      : kF * maxFoamCompMm + kF * 18.0 * (df - maxFoamCompMm); // lõi cứng sau khi nén hết mút!
  const eqF = regime === 'series_balanced' ? 0.5 * (carrierF + foamF) : foamF;
  const err = regime === 'series_balanced' ? Math.abs(carrierF - foamF) : 0;

  return {
    totalOverlapMm: Number(dTot.toFixed(3)),
    liftMm: Number(y.toFixed(3)),
    foamCompMm: Number(df.toFixed(3)),
    equilibriumForceN: Number(eqF.toFixed(4)),
    gravityDownN: Number(weightDownN.toFixed(4)),
    beltDownN: Number(beltDownN.toFixed(4)),
    springForceN: Number(springF.toFixed(4)),
    carrierTotalDownN: Number(carrierF.toFixed(4)),
    foamForceN: Number(foamF.toFixed(4)),
    balanceErrorN: Number(err.toFixed(5)),
    regime,
  };
}
