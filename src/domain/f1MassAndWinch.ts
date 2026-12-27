/**
 * F1-610 · Kiểm kê KHỐI LƯỢNG thật từ mô hình hiện hành, phân tích KHUNG NHẸ (trước/sau),
 * và tính toán chi tiết TỜI M4 HAI CẤP BÁNH RĂNG CHUẨN (4:1 / 6:1 / 8:1).
 *
 * NGUYÊN TẮC TRUNG THỰC (QA):
 *  - KHÔNG dùng tổng legacy 2394 g.
 *  - Servo theo khối lượng người dùng cung cấp: MG996R = 60 g × 3, MG90S = 14 g × 2.
 *  - Tách riêng Δ khối lượng CHỈ do khoét khung và Δ do nâng cấp cột/tời.
 *  - KHÔNG gọi RSS là biên tối đa: hiển thị cả RSS, biên cộng tuyến tính (∑tol),
 *    và kịch bản in đặc (tấm mỏng 1.5–3 mm có thể gần đặc 100%).
 *  - M4 SF2 nhân trực tiếp trên TẢI ĐỘNG m·(g + a).
 *  - Cáp 2:1 THẬT: 1 đầu neo chết trên xe, vòng qua puly gắn trên mốc ngoài (móc xà),
 *    1 đầu cuốn về tang trên xe. Phân biệt rõ Duỗi cột không tải vs Nâng xe có tải.
 *  - M4 cấu hình MẶC ĐỊNH = B (thép 16T→POM 48T × thép 18T→POM 48T, m=0.8, α=20°, C25.6/26.4, ODmax 40.0).
 *    Giữ cấu hình A (18→54 × 18→48, C28.8/26.4, ODmax 44.8) chuyển bằng nút A/B.
 *  - Cảnh báo trung thực: 16T (<17T ở α=20°) có nguy cơ lẹm chân chưa xác nhận dịch chỉnh;
 *    KHÔNG coi 32DP (=0.79375 mm) là m=0.8; mã 11188 chưa xác nhận lỗ Ø5 & vật liệu.
 *  - Cân từng bánh theo vật liệu riêng (Thép 7.85 / POM 1.41) có trừ lỗ Ø5, tách moay-ơ & vít M3 (không đếm trùng).
 *  - Chiều dài dây cắt tính ĐỦ: đường dây 3D ban đầu + ôm puly 180° + hành trình 2:1
 *    + vòng chết giữ trên tang khi duỗi tối đa + phần neo chết/kẹp tang.
 *  - Bổ sung kịch bản khối lượng FDM hỗn hợp: tấm mỏng 1.5–3 mm đặc 100% + khối lớn thưa.
 *  - Giữ KHÓA LEO (LOCKED).
 */

export type F1M4GearConfig = 'B' | 'A';
export type BomSource = 'CALC' | 'EST' | 'WEIGHED' | 'USER';

export interface BomLineItem {
  id: string;
  group:
    | 'Động cơ & Servo'
    | 'Pin, PCB & Dây'
    | 'Bánh, Trục, Bi & Đai'
    | 'Khung & Vòm bánh'
    | '9 Gá M1–M4 / S1–S5'
    | 'Thu, Thang, Máng U & S1'
    | 'Cột leo, Cờ & Tời M4'
    | 'Ốc vít & Phụ kiện'
    | 'Vỏ PC (tùy chọn)';
  name: string;
  qty: number;
  source: BomSource;
  massBeforeG: number;
  massAfterG: number;
  tolG: number;
  cog: [number, number, number];
  note: string;
  /** Có phải chi tiết in FDM chịu ảnh hưởng kịch bản in đặc không */
  isPrinted?: boolean;
  /** Thể tích in đặc (cm³) để tính kịch bản fillFactor = 1.0 */
  solidPrintVolCm3?: number;
  /** Tấm mỏng 1.5–3 mm (thường in gần đặc 100% do perimeter) trong kịch bản hỗn hợp */
  thinPlateVolCm3?: number;
}

export interface MassAndM4Inputs {
  /** Cấu hình bánh răng tời M4 8:1: 'B' mặc định (16→48 × 18→48) | 'A' đối chứng (18→54 × 18→48) */
  m4GearConfig: F1M4GearConfig;
  filamentDensityGcm3: number;
  printFillFactor: number;
  includeShell: boolean;
  ballCount: number;
  ballMassG: number;
  weighedOverrideG: Record<string, number | null>;
  ruleMaxMassG: number;
  selectedM4Ratio: 4 | 6 | 8;
  m4Rpm: number;
  cableDiaMm: number;
  liftStrokeMm: number;
  m4Efficiency: number;
  m4AccelMS2: number;
  m4SafetyFactor: number;
  measuredM4KgfCm: number | null;
}

export const DEFAULT_MASS_M4_INPUTS: MassAndM4Inputs = {
  m4GearConfig: 'B',
  filamentDensityGcm3: 1.24,
  printFillFactor: 0.52,
  includeShell: false,
  ballCount: 9,
  ballMassG: 2.7,
  weighedOverrideG: {},
  ruleMaxMassG: 2400,
  selectedM4Ratio: 8,
  m4Rpm: 90,
  cableDiaMm: 1.2,
  liftStrokeMm: 260,
  m4Efficiency: 0.7,
  m4AccelMS2: 0.5,
  m4SafetyFactor: 2.0,
  measuredM4KgfCm: null,
};

export const CHASSIS_GEOM_VOL_CM3 = {
  deckRearBefore: (168 * 168 * 4) / 1000, // 112.90 cm³
  deckRearAfter: 74.6,
  deckFrontBefore: (2 * 52 * 42 * 4) / 1000, // 17.47 cm³
  deckFrontAfter: 10.2,
  railsBefore: (2 * 240 * 55 * 4) / 1000, // 105.60 cm³
  railsAfter: 69.8,
  archTopBefore: (2 * 53 * 74 * 3) / 1000, // 23.53 cm³
  archTopAfter: 14.9,
} as const;

export interface GroupSummary {
  group: BomLineItem['group'];
  massBeforeG: number;
  massAfterG: number;
  deltaG: number;
}

export interface MassSummary {
  effPrintDensityGcm3: number;
  items: BomLineItem[];
  groups: GroupSummary[];
  dryBeforeG: number;
  dryAfterG: number;
  deltaDryG: number;
  /** Giảm cân CHỈ do khoét nhẹ khung / sàn / dầm / nóc vòm */
  deltaFrameCutoutsG: number;
  /** Thay đổi cân nặng do nâng cấp cột dài + tời M4 2 cấp + trục/bi/vít */
  deltaWinchAndMastG: number;
  ballsMassG: number;
  loadedBeforeG: number;
  loadedAfterG: number;
  /** Sai số ngẫu nhiên (RSS) — KHÔNG phải biên tối đa! */
  tolRssG: number;
  /** Biên cộng tuyến tính (∑ tol_i) — kịch bản tệ nhất nếu mọi sai số cùng chiều */
  tolLinearG: number;
  /** Kịch bản hỗn hợp thực tế: tấm mỏng 1.5–3 mm đặc 100% + khối lớn thưa theo fillFactor */
  mixedScenarioDryG: number;
  mixedScenarioLoadedG: number;
  /** Kịch bản in đặc 100% toàn bộ */
  solidScenarioDryG: number;
  solidScenarioLoadedG: number;
  marginDryAfterG: number;
  marginLoadedAfterG: number;
  marginMixedScenarioG: number;
  marginLinearWorstG: number;
  marginSolidScenarioG: number;
  cogDryBeforeMm: [number, number, number];
  cogDryAfterMm: [number, number, number];
  cogLoadedAfterMm: [number, number, number];
  weighedCount: number;
  totalItems: number;
}

export interface FrameStructuralCheck {
  label: string;
  iRailBeforeMm4: number;
  iRailAfterMm4: number;
  stiffnessRatioPct: number;
  sigmaRailBeforeMPa: number;
  sigmaRailAfterMPa: number;
  deflectionBeforeMm: number;
  deflectionAfterMm: number;
  mastEccMomentNm: number;
  mastRootStressMPa: number;
  winchPostRadialLoadN: number;
  winchPostStressMPa: number;
  assumptions: string[];
}

export interface SingleGearSpec {
  role: string;
  teeth: number;
  moduleMm: number;
  pressureAngleDeg: 20;
  pitchDiaMm: number;
  outerDiaMm: number;
  rootDiaMm: number;
  widthMm: number;
  planeXMm: number;
  material: string;
  materialCode: 'STEEL' | 'POM';
  densityGcm3: number;
  faceMassG: number;
  hubMassG: number;
  setScrewMassG: number;
  massG: number;
  undercutRisk: boolean;
  lewisY: number;
  lewisStressMPa: number;
  lewisStressSF2MPa: number;
  assumedAllowableMPa: number;
  approvalStatus: 'CHƯA DUYỆT SẢN XUẤT (cần xác nhận vật liệu & mã mua)';
}

export interface GearStageSpec {
  stageName: string;
  planeXMm: number;
  faceWidthMm: number;
  zDrive: number;
  zDriven: number;
  moduleMm: number;
  centerDistMm: number;
  odDriveMm: number;
  odDrivenMm: number;
  ratio: number;
  dirSign: 1 | -1;
  undercutRisk: boolean;
  contactRatio: number;
  tipRootClearMm: number;
  backlashAssumedMm: string;
  phaseOffsetDeg: number;
}

export interface WinchOptionReport {
  ratio: 4 | 6 | 8;
  stages: [GearStageSpec, GearStageSpec];
  gearSpecs: SingleGearSpec[];
  netDirection: '+1 (cùng chiều motor)';
  maxGearOdMm: number;
  gearTrainMassG: number;
  singleLayerCapMm: number;
  requiredActiveCableMm: number;
  anchorAndWrapExtraMm: number;
  totalCutCableMm: number;
  layersUsed: number;
  rBaseEffMm: number;
  rOuterEffMm: number;
  loadForceStaticN: number;
  loadForceDynamicN: number;
  branchForceStaticN: number;
  branchForceDynamicN: number;
  drumStaticBaseNm: number;
  drumDynamicOuterNm: number;
  ttStaticOuterNm: number;
  ttDynamicOuterNm: number;
  /** SF2 nhân TRỰC TIẾP trên tải ĐỘNG m·(g+a)! */
  ttDynWithSF2Nm: number;
  ttDynWithSF2KgfCm: number;
  /** Lực tiếp tuyến & hướng kính ăn khớp bánh răng (N) ở tải động */
  toothFtStage1N: number;
  toothFrStage1N: number;
  toothFtStage2N: number;
  toothFrStage2N: number;
  climbSpeedMmS: number;
  liftTimeSec: number;
  ratchetBacklashMm: number;
  pawlHoldForceN: number;
  measuredCompare: {
    state: 'UNMEASURED' | 'OK_MEASURED' | 'OVER_MEASURED';
    label: string;
    pct?: number;
  };
  recommended: boolean;
  summaryNote: string;
}

export interface MastOverlapCheck {
  outerTubeRangeMm: [number, number];
  innerTubeAtZeroMm: [number, number];
  outerLenMm: number;
  innerLenMm: number;
  initialOverlapMm: number;
  strokeMm: number;
  remainingOverlapMm: number;
  minRequiredOverlapMm: number;
  pass120mm: boolean;
  maxSafeStrokeMm: number;
  bottomClearToPadMm: number;
  hookPulleyClearAtFullMm: number;
  fixNote: string;
}

export interface CableWrapStateRow {
  liftMm: number;
  pulleyLocalYMm: number;
  hangingPathMm: number;
  reeledInMm: number;
  turnsOnDrum: number;
  layersUsed: number;
  note: string;
}

export interface CableBreakdownSpec {
  deadAnchorXYZ: [number, number, number];
  pulleyCenterStowedXYZ: [number, number, number];
  pulleyCenterMaxExtendXYZ: [number, number, number];
  pulleyGrooveRadiusMm: number;
  drumTangentXYZ: [number, number, number];
  branch1MinMm: number;
  branch2MinMm: number;
  pulleyWrap180Mm: number;
  minHangingPathMm: number;
  strokePayoutMm: number;
  maxHangingPathMm: number;
  deadTurnsCount: number;
  deadTurnsCableMm: number;
  anchorAndDrumTailMm: number;
  totalCutCableMm: number;
  recommendedBuyMm: number;
  turnsPerLayer: number;
  wrapStates: CableWrapStateRow[];
}

export interface DesignLossCaseLewisRow {
  role: string;
  teeth: number;
  materialCode: 'STEEL' | 'POM';
  ftDesignN: number;
  lewisYFormula: number;
  sigmaAtB6MPa: number;
  assumedAllowableMPa: number;
  exceedsAssumed: boolean;
  bMinMathMm: number;
  sigmaAtB8MPa: number;
}

export interface DesignLossCaseSpec {
  id: 'sqrt' | '096';
  label: string;
  eta1: number;
  eta2: number;
  etaDrumCable: number;
  ft1DesignN: number;
  ft2DesignN: number;
  rows: DesignLossCaseLewisRow[];
  pom48Stage2SigmaB6MPa: number;
  pom48Stage2BMinMm: number;
  pom48Stage2SigmaB8MPa: number;
  pom48Exceeds15: boolean;
}

export interface DesignCheckCase24R18 {
  label: string;
  m4Config: F1M4GearConfig;
  massKg: number;
  accelMS2: number;
  drumRadiusMm: number;
  falls: 2;
  eta: number;
  ratio: 8;
  sf: 2;
  ttRpm: number;
  fDynN: number;
  branchDynN: number;
  drumDynNm: number;
  ttDynNm: number;
  /** Bắt buộc ≈ 0.079534 N·m (ĐÃ gồm SF2 — KHÔNG nhân ×2 lần nữa!) */
  ttDynWithSF2Nm: number;
  toothFtStage1N: number;
  toothFrStage1N: number;
  toothFtStage2N: number;
  toothFrStage2N: number;
  /** So sánh độ nhạy phân bổ tổn thất tại T_tt_SF2 = 0.079534 N·m (Y = 0.484 - 2.87/z, b=6, m=0.8) */
  lossSensitivityCases: [DesignLossCaseSpec, DesignLossCaseSpec];
  climbSpeedMmS: number;
  time260Sec: number;
  /** Chiều dài dây cắt thật đầy đủ (path max + ôm puly + 3 vòng chết R18 + neo/kẹp) */
  minCutCableMm: number;
  oldStrokeOnlyNote: string;
}

export interface M4ABCompareEntry {
  config: F1M4GearConfig;
  label: string;
  stage1Text: string;
  stage2Text: string;
  c1Mm: number;
  c2Mm: number;
  motZMm: number;
  maxOdMm: number;
  eps1: number;
  eps2: number;
  gearTrainMassG: number;
  dryAfterG: number;
  loadedAfterG: number;
  mixedDryG: number;
  mixedLoadedG: number;
  marginMixedG: number;
  hasUndercutRisk: boolean;
}

export interface M4FullReport {
  activeConfig: F1M4GearConfig;
  axialGapBetweenStagesMm: number;
  shaftCoords: {
    drumYZ: [number, number];
    midYZ: [number, number];
    motorYZ: [number, number];
  };
  abComparison: [M4ABCompareEntry, M4ABCompareEntry];
  mandatoryWarnings: string[];
  options: WinchOptionReport[];
  selected: WinchOptionReport;
  designCase24R18: DesignCheckCase24R18;
  drumSpec: {
    coreRadiusMm: number;
    flangeRadiusMm: number;
    spoolWidthMm: number;
    centerX: number;
    centerY: number;
    centerZ: number;
    cableX: number;
    cableZ: number;
    deadAnchorXYZ: [number, number, number];
    hookPulleyXYZAtZero: [number, number, number];
    bearingSpanMm: number;
    falls: 2;
    ratchetTeeth: number;
    dualOffsetAngleDeg: number;
    dualOffsetPawls: true;
  };
  /** Phản lực gối bi đúng theo khoảng cách 96 mm + tải lệch cáp (X=-20) + bánh răng 40T (X=+28) */
  bearingLoads: {
    spanMm: number;
    cableOffsetFromRightMm: number;
    gear40OffsetFromRightMm: number;
    rRightStaticCableN: number;
    rLeftStaticCableN: number;
    rRightDynTotalN: number;
    rLeftDynTotalN: number;
    drumShaftMaxStressMPa: number;
  };
  cableBreakdown: CableBreakdownSpec;
  mastOverlap: MastOverlapCheck;
  climbPhasesNote: {
    extendPhase: string;
    climbPhase: string;
  };
  climbInterlock: {
    status: 'LOCKED';
    reasons: string[];
  };
}

export interface F1MassAndM4Report {
  mass: MassSummary;
  frame: FrameStructuralCheck;
  m4: M4FullReport;
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

function lewisY20(teeth: number): number {
  // Hệ số dạng răng Lewis tiêu chuẩn cho góc ăn khớp α = 20° (full-depth involute)
  if (teeth <= 14) return 0.276;
  if (teeth === 15) return 0.289;
  if (teeth === 16) return 0.296;
  if (teeth === 17) return 0.302;
  if (teeth === 18) return 0.308;
  if (teeth <= 20) return 0.320;
  if (teeth <= 24) return 0.337;
  if (teeth <= 30) return 0.358;
  if (teeth <= 36) return 0.377;
  if (teeth <= 42) return 0.394;
  if (teeth <= 48) return 0.405;
  if (teeth <= 54) return 0.413;
  return 0.421;
}

function involuteContactRatio20(z1: number, z2: number, m = 0.8): number {
  const alpha = (20 * Math.PI) / 180;
  const rp1 = (z1 * m) / 2;
  const rp2 = (z2 * m) / 2;
  const ra1 = rp1 + m;
  const ra2 = rp2 + m;
  const rb1 = rp1 * Math.cos(alpha);
  const rb2 = rp2 * Math.cos(alpha);
  const C = rp1 + rp2;
  const path = Math.sqrt(Math.max(0, ra1 * ra1 - rb1 * rb1)) + Math.sqrt(Math.max(0, ra2 * ra2 - rb2 * rb2)) - C * Math.sin(alpha);
  return round(path / (Math.PI * m * Math.cos(alpha)), 3);
}

function makeStage(
  stageName: string,
  planeXMm: number,
  zDrive: number,
  zDriven: number,
  dirSign: 1 | -1,
  m = 0.8,
  faceWidthMm = 6.0
): GearStageSpec {
  return {
    stageName,
    planeXMm,
    faceWidthMm,
    zDrive,
    zDriven,
    moduleMm: m,
    centerDistMm: round(((zDrive + zDriven) * m) / 2, 2),
    odDriveMm: round((zDrive + 2) * m, 2),
    odDrivenMm: round((zDriven + 2) * m, 2),
    ratio: zDriven / zDrive,
    dirSign,
    undercutRisk: zDrive < 17,
    contactRatio: involuteContactRatio20(zDrive, zDriven, m),
    tipRootClearMm: round(0.25 * m, 2),
    backlashAssumedMm: '0,04–0,08 mm (giả định)',
    phaseOffsetDeg: round(180 / zDriven, 2), // lệch 1/2 bước răng bị dẫn để đỉnh ăn vào rãnh
  };
}

/** Tính khối lượng thực từng bánh: vành răng trừ lỗ Ø5 + moay-ơ rời + 1 vít kẹp M3 (tách riêng, KHÔNG đếm trùng!) */
function gearPartsMassG(teeth: number, materialCode: 'STEEL' | 'POM', m = 0.8, widthMm = 6.0) {
  const rho = materialCode === 'STEEL' ? 7.85 : 1.41;
  const pitchR = (teeth * m) / 2;
  const boreR = 2.5; // Ø5 mm
  const faceVolCm3 = (Math.PI * (pitchR * pitchR - boreR * boreR) * widthMm) / 1000;
  const faceMassG = faceVolCm3 * rho;
  // Moay-ơ tách riêng: Thép OD10×ID5×L5 mm | POM OD12×ID5×L4 mm
  const hubOuterR = materialCode === 'STEEL' ? 5.0 : 6.0;
  const hubLenMm = materialCode === 'STEEL' ? 5.0 : 4.0;
  const hubVolCm3 = (Math.PI * (hubOuterR * hubOuterR - boreR * boreR) * hubLenMm) / 1000;
  const hubMassG = hubVolCm3 * rho;
  // Vít trí M3×4 thép (~0.50 g/cái) — đã trừ ra khỏi fasteners_misc!
  const setScrewMassG = 0.5;
  return {
    densityGcm3: rho,
    faceMassG: round(faceMassG, 2),
    hubMassG: round(hubMassG, 2),
    setScrewMassG,
    totalG: round(faceMassG + hubMassG + setScrewMassG, 2),
  };
}

function makeGearSpec(
  role: string,
  teeth: number,
  ftN: number,
  planeXMm: number,
  materialCode: 'STEEL' | 'POM',
  m = 0.8,
  widthMm = 6.0
): SingleGearSpec {
  const pitchDiaMm = round(teeth * m, 2);
  const outerDiaMm = round((teeth + 2) * m, 2);
  const rootDiaMm = round((teeth - 2.5) * m, 2);
  const parts = gearPartsMassG(teeth, materialCode, m, widthMm);
  const lewisY = lewisY20(teeth);
  // Ứng suất uốn chân răng sơ bộ theo Lewis: σ_b = Ft / (b · m · Y) [MPa]
  const lewisStressMPa = ftN / Math.max(0.01, widthMm * m * lewisY);
  const assumedAllowableMPa = materialCode === 'STEEL' ? 140 : 15;
  return {
    role,
    teeth,
    moduleMm: m,
    pressureAngleDeg: 20,
    pitchDiaMm,
    outerDiaMm,
    rootDiaMm,
    widthMm,
    planeXMm,
    material: materialCode === 'STEEL' ? 'Thép (ρ=7,85 g/cm³ · giả định)' : 'POM (ρ=1,41 g/cm³ · giả định)',
    materialCode,
    densityGcm3: parts.densityGcm3,
    faceMassG: parts.faceMassG,
    hubMassG: parts.hubMassG,
    setScrewMassG: parts.setScrewMassG,
    massG: parts.totalG,
    undercutRisk: teeth < 17,
    lewisY,
    lewisStressMPa: round(lewisStressMPa, 2),
    lewisStressSF2MPa: round(lewisStressMPa * 2, 2),
    assumedAllowableMPa,
    approvalStatus: 'CHƯA DUYỆT SẢN XUẤT (cần xác nhận vật liệu & mã mua)',
  };
}

function steelRodMassG(diaMm: number, lenMm: number): number {
  const r = diaMm / 2;
  return ((Math.PI * r * r * lenMm) / 1000) * 7.85;
}

export function getM4GearLayout(config: F1M4GearConfig = 'B') {
  const drY = 126;
  const drZ = -96;
  // Cấp 2 chung cho A và B: 18T→48T m=0.8 (C2 = 26.40 mm)
  const midZ = -76.0;
  const midY = round(drY - Math.sqrt(26.4 * 26.4 - 20 * 20), 3); // 108.767 mm
  const motY = 104.0;
  const c1 = config === 'B' ? 25.6 : 28.8;
  const dY1 = midY - motY;
  const motZ = round(midZ + Math.sqrt(c1 * c1 - dY1 * dY1), 3); // B: -50.848 | A: -47.597
  return {
    config,
    z1Drive: config === 'B' ? 16 : 18,
    z1Driven: config === 'B' ? 48 : 54,
    z2Drive: 18,
    z2Driven: 48,
    c1Mm: c1,
    c2Mm: 26.4,
    plane1X: 36,
    plane2X: 28,
    faceWidthMm: 6.0,
    axialGapMm: 2.0, // [25, 31] vs [33, 39]
    drY,
    drZ,
    midY,
    midZ,
    motY,
    motZ,
    maxOdMm: config === 'B' ? 40.0 : 44.8,
  };
}

export function computeF1MassAndM4(inputs: MassAndM4Inputs): F1MassAndM4Report {
  const activeConfig: F1M4GearConfig = inputs.m4GearConfig ?? 'B';
  const effRho = inputs.filamentDensityGcm3 * inputs.printFillFactor;
  const printG = (volCm3: number) => volCm3 * effRho;
  const printSolidG = (volCm3: number) => volCm3 * inputs.filamentDensityGcm3;

  // Tất cả phương án dùng module m = 0.8, α = 20° (Config B: 16T thép có cảnh báo lẹm!)
  const s4_1 = makeStage('Cấp 1', 36, 18, 36, -1, 0.8);
  const s4_2 = makeStage('Cấp 2', 28, 18, 36, 1, 0.8);
  const s6_1 = makeStage('Cấp 1', 36, 18, 36, -1, 0.8);
  const s6_2 = makeStage('Cấp 2', 28, 18, 54, 1, 0.8);
  const s8_1_B = makeStage('Cấp 1', 36, 16, 48, -1, 0.8);
  const s8_1_A = makeStage('Cấp 1', 36, 18, 54, -1, 0.8);
  const s8_2 = makeStage('Cấp 2', 28, 18, 48, 1, 0.8);
  const s8_1 = activeConfig === 'B' ? s8_1_B : s8_1_A;

  const trainMassMixed = (zs: [number, number, number, number]) =>
    round(
      gearPartsMassG(zs[0], 'STEEL').totalG +
        gearPartsMassG(zs[1], 'POM').totalG +
        gearPartsMassG(zs[2], 'STEEL').totalG +
        gearPartsMassG(zs[3], 'POM').totalG,
      1
    );
  const gearMass8B = trainMassMixed([16, 48, 18, 48]);
  const gearMass8A = trainMassMixed([18, 54, 18, 48]);
  const selGearMass =
    inputs.selectedM4Ratio === 4
      ? trainMassMixed([18, 36, 18, 36])
      : inputs.selectedM4Ratio === 6
        ? trainMassMixed([18, 36, 18, 54])
        : activeConfig === 'B'
          ? gearMass8B
          : gearMass8A;

  // Khối lượng nhôm 6061 ống vuông rỗng dày 1.5 mm (2.7 g/cm³)
  const mastOuterBeforeG = ((22 * 22 - 19 * 19) * 380) / 1000 * 2.7; // 126.2 g
  const mastOuterAfterG = ((22 * 22 - 19 * 19) * 400) / 1000 * 2.7; // 132.8 g
  const mastInnerBeforeG = ((15 * 15 - 12 * 12) * 360) / 1000 * 2.7; // 78.7 g
  const mastInnerAfterG = ((15 * 15 - 12 * 12) * 410) / 1000 * 2.7; // 89.7 g

  const rawItems: BomLineItem[] = [
    // 1. Động cơ & Servo (dùng đúng khối lượng người dùng cấp cho MG996R 60g & MG90S 14g!)
    {
      id: 'tt_m1_m2',
      group: 'Động cơ & Servo',
      name: '2× TT vàng 1:90 trục đơn kim loại (M1, M2 bánh)',
      qty: 2,
      source: 'EST',
      massBeforeG: 78,
      massAfterG: 78,
      tolG: 8,
      cog: [0, 32.5, -52],
      note: '~39 g/con ±4 g (chưa cân thật)',
    },
    {
      id: 'tt_m3',
      group: 'Động cơ & Servo',
      name: '1× TT vàng 1:90 (M3 thang GT2 + rulo)',
      qty: 1,
      source: 'EST',
      massBeforeG: 39,
      massAfterG: 39,
      tolG: 4,
      cog: [28, 48, -22],
      note: 'Tách riêng khỏi M1/M2/M4',
    },
    {
      id: 'tt_m4',
      group: 'Động cơ & Servo',
      name: '1× TT vàng 1:90 (M4 tời leo)',
      qty: 1,
      source: 'EST',
      massBeforeG: 39,
      massAfterG: 39,
      tolG: 4,
      cog: [78, 104, -70],
      note: 'Đặt bên phải X=78 dẫn 2 cấp bánh răng',
    },
    {
      id: 'mg996r_all',
      group: 'Động cơ & Servo',
      name: '3× Servo MG996R (S1 máng, S4 tay cờ, S5 nhả cóc)',
      qty: 3,
      source: 'USER',
      massBeforeG: 180,
      massAfterG: 180,
      tolG: 6,
      cog: [17, 225, 12],
      note: 'Khối lượng người dùng cấp: 60 g × 3 = 180 g',
    },
    {
      id: 'mg90s_all',
      group: 'Động cơ & Servo',
      name: '2× Servo MG90S (S2 kẹp cờ, S3 định lượng)',
      qty: 2,
      source: 'USER',
      massBeforeG: 28,
      massAfterG: 28,
      tolG: 2,
      cog: [-6, 215, 42],
      note: 'Khối lượng người dùng cấp: 14 g × 2 = 28 g',
    },

    // 2. Pin, PCB & Dây
    {
      id: 'battery_2s',
      group: 'Pin, PCB & Dây',
      name: '2× Pin 18650 Li-ion + khay pin',
      qty: 1,
      source: 'EST',
      massBeforeG: 106,
      massAfterG: 106,
      tolG: 6,
      cog: [0, 22, -106],
      note: '2×46 g cell + 14 g khay/đầu cốt',
    },
    {
      id: 'pcb_main',
      group: 'Pin, PCB & Dây',
      name: 'PCB điều khiển, MCU, driver cầu H, hạ áp',
      qty: 1,
      source: 'EST',
      massBeforeG: 68,
      massAfterG: 68,
      tolG: 10,
      cog: [0, 76, -96],
      note: 'Ước tính mạch hoàn chỉnh có tản nhiệt',
    },
    {
      id: 'wiring_harness',
      group: 'Pin, PCB & Dây',
      name: 'Bó dây 9 kênh (M1–M4, S1–S5), JST, công tắc',
      qty: 1,
      source: 'EST',
      massBeforeG: 52,
      massAfterG: 52,
      tolG: 10,
      cog: [18, 120, -26],
      note: 'Chưa đo chiều dài dây thật sau rút gọn',
    },

    // 3. Bánh, trục, bi, khớp nối, puly, đai
    {
      id: 'wheels_drive',
      group: 'Bánh, Trục, Bi & Đai',
      name: '2× Bánh hở Ø65×22 + moay-ơ nhôm/đồng',
      qty: 2,
      source: 'EST',
      massBeforeG: 68,
      massAfterG: 68,
      tolG: 6,
      cog: [0, 32.5, -70],
      note: '34 g/bánh (chưa cân thật)',
    },
    {
      id: 'casters_front',
      group: 'Bánh, Trục, Bi & Đai',
      name: '2× Cụm caster Ø56 + càng đỡ nhôm (trước T/P)',
      qty: 2,
      source: 'EST',
      massBeforeG: 76,
      massAfterG: 76,
      tolG: 8,
      cog: [0, 28, 80],
      note: 'Cần cân thật khi mua mã caster',
    },
    {
      id: 'steel_shafts',
      group: 'Bánh, Trục, Bi & Đai',
      name: 'Trục thép Ø5/Ø6 (M1/M2/BSLO/BSHI/đảo/rulo/M4)',
      qty: 9,
      source: 'CALC',
      massBeforeG: round(
        2 * steelRodMassG(5, 62) +
          steelRodMassG(5, 110) +
          steelRodMassG(5, 76) +
          steelRodMassG(5, 18) +
          steelRodMassG(6, 186) +
          steelRodMassG(5, 62) +
          steelRodMassG(5, 106),
        1
      ),
      massAfterG: round(
        2 * steelRodMassG(5, 62) +
          steelRodMassG(5, 110) +
          steelRodMassG(5, 76) +
          steelRodMassG(5, 18) +
          steelRodMassG(6, 186) +
          steelRodMassG(5, 62) +
          steelRodMassG(5, 103) +
          steelRodMassG(5, 29) +
          steelRodMassG(5, 23),
        1
      ),
      tolG: 6,
      cog: [-10, 82, 4],
      note: 'π·r²·L × 7.85 g/cm³ (thép đặc)',
    },
    {
      id: 'bearings_couplers',
      group: 'Bánh, Trục, Bi & Đai',
      name: '16× Vòng bi Ø5/Ø6 + 4× khớp nối TT Ø5.4→Ø5 + vòng chặn',
      qty: 20,
      source: 'EST',
      massBeforeG: 88,
      massAfterG: 94,
      tolG: 8,
      cog: [0, 72, -32],
      note: 'Tời mới thêm ổ bi trục trung gian & nhịp 96 mm',
    },
    {
      id: 'pulleys_belts_f1',
      group: 'Bánh, Trục, Bi & Đai',
      name: '4× GT2 36T + 16T/40T + 2× 20T + đai 610×6(×2) & 290×6',
      qty: 11,
      source: 'EST',
      massBeforeG: 94,
      massAfterG: 94,
      tolG: 10,
      cog: [-26, 125, 42],
      note: 'Puly nhôm có vành + 2 đai 610 (~15 g) + 290 (~4 g)',
    },

    // 4. Khung & Vòm bánh (CHỈ phần khoét khung!)
    {
      id: 'chassis_deck_rear',
      group: 'Khung & Vòm bánh',
      name: 'Sàn đáy chính (168×168) — gân 4 mm + nền 2.5 mm & 6 lỗ bo',
      qty: 1,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: CHASSIS_GEOM_VOL_CM3.deckRearAfter,
      thinPlateVolCm3: 52.0,
      massBeforeG: round(printG(CHASSIS_GEOM_VOL_CM3.deckRearBefore), 1),
      massAfterG: round(printG(CHASSIS_GEOM_VOL_CM3.deckRearAfter), 1),
      tolG: round(printG(CHASSIS_GEOM_VOL_CM3.deckRearAfter) * 0.14, 1),
      cog: [0, 9, -46],
      note: `Trước ${CHASSIS_GEOM_VOL_CM3.deckRearBefore.toFixed(1)} → Sau ${CHASSIS_GEOM_VOL_CM3.deckRearAfter.toFixed(1)} cm³ (nền 2.5 mm mỏng)`,
    },
    {
      id: 'chassis_deck_front',
      group: 'Khung & Vòm bánh',
      name: '2× Sàn mũi trước (52×42) — lỗ bo & gân viền 4 mm',
      qty: 2,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: CHASSIS_GEOM_VOL_CM3.deckFrontAfter,
      thinPlateVolCm3: 7.2,
      massBeforeG: round(printG(CHASSIS_GEOM_VOL_CM3.deckFrontBefore), 1),
      massAfterG: round(printG(CHASSIS_GEOM_VOL_CM3.deckFrontAfter), 1),
      tolG: round(printG(CHASSIS_GEOM_VOL_CM3.deckFrontAfter) * 0.14, 1),
      cog: [0, 9, 59],
      note: `Trước ${CHASSIS_GEOM_VOL_CM3.deckFrontBefore.toFixed(1)} → Sau ${CHASSIS_GEOM_VOL_CM3.deckFrontAfter.toFixed(1)} cm³`,
    },
    {
      id: 'chassis_rails',
      group: 'Khung & Vòm bánh',
      name: '2× Dầm biên (240×55×4) — 4 cửa sổ bo tròn mỗi bên',
      qty: 2,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: CHASSIS_GEOM_VOL_CM3.railsAfter,
      thinPlateVolCm3: 0,
      massBeforeG: round(printG(CHASSIS_GEOM_VOL_CM3.railsBefore), 1),
      massAfterG: round(printG(CHASSIS_GEOM_VOL_CM3.railsAfter), 1),
      tolG: round(printG(CHASSIS_GEOM_VOL_CM3.railsAfter) * 0.14, 1),
      cog: [0, 34.5, -25],
      note: `Trước ${CHASSIS_GEOM_VOL_CM3.railsBefore.toFixed(1)} → Sau ${CHASSIS_GEOM_VOL_CM3.railsAfter.toFixed(1)} cm³ (dầm 4 mm)`,
    },
    {
      id: 'chassis_cross_outriggers',
      group: 'Khung & Vòm bánh',
      name: 'Thanh giằng ngang (×2), tay đỡ caster (×2) & gân tam giác',
      qty: 4,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: 76,
      thinPlateVolCm3: 0,
      massBeforeG: round(printG(76), 1),
      massAfterG: round(printG(76), 1),
      tolG: round(printG(76) * 0.14, 1),
      cog: [0, 42, -12],
      note: 'Khối dày chịu lực (thưa theo infill)',
    },
    {
      id: 'wheel_arches',
      group: 'Khung & Vòm bánh',
      name: '2× Vòm bánh & nóc (53×74) — 2 rãnh bo trên nóc',
      qty: 2,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: CHASSIS_GEOM_VOL_CM3.archTopAfter + 44,
      thinPlateVolCm3: CHASSIS_GEOM_VOL_CM3.archTopAfter,
      massBeforeG: round(printG(CHASSIS_GEOM_VOL_CM3.archTopBefore + 44), 1),
      massAfterG: round(printG(CHASSIS_GEOM_VOL_CM3.archTopAfter + 44), 1),
      tolG: round(printG(CHASSIS_GEOM_VOL_CM3.archTopAfter + 44) * 0.14, 1),
      cog: [0, 46, -70],
      note: `Nóc trước ${CHASSIS_GEOM_VOL_CM3.archTopBefore.toFixed(1)} → Sau ${CHASSIS_GEOM_VOL_CM3.archTopAfter.toFixed(1)} cm³ (nóc 3 mm)`,
    },

    // 5. 9 Gá thực M1–M4, S1–S5
    {
      id: 'mounts_tt_4',
      group: '9 Gá M1–M4 / S1–S5',
      name: '4× Nôi TT 3 mm + đai ôm tháo được + gân tam giác',
      qty: 4,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: 4 * 24.5,
      thinPlateVolCm3: 4 * 24.5,
      massBeforeG: round(printG(4 * 24.5), 1),
      massAfterG: round(printG(4 * 24.5), 1),
      tolG: 8,
      cog: [12, 54, -46],
      note: 'Tấm 3 mm in gần đặc khi 3–4 thành',
    },
    {
      id: 'mounts_servo_5',
      group: '9 Gá M1–M4 / S1–S5',
      name: '5× Giá servo (S1/S4/S5 MG996R, S2/S3 rãnh tinh chỉnh)',
      qty: 5,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: 3 * 13.8 + 2 * 7.4,
      thinPlateVolCm3: 3 * 13.8 + 2 * 7.4,
      massBeforeG: round(printG(3 * 13.8 + 2 * 7.4), 1),
      massAfterG: round(printG(3 * 13.8 + 2 * 7.4), 1),
      tolG: 6,
      cog: [18, 224, 18],
      note: 'Tấm mỏng 2.5–3 mm + rãnh tinh chỉnh ±3 mm S3',
    },

    // 6. Cụm thu, thang nâng, máng U, máng S1
    {
      id: 'intake_funnel_rollers',
      group: 'Thu, Thang, Máng U & S1',
      name: 'Miệng thu, sàn phẳng, 2 má phễu, gối trượt nhún & rulo Ø60/Ø22',
      qty: 1,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: 72,
      thinPlateVolCm3: 40,
      massBeforeG: round(printG(72) + 24 + 8 + 6, 1),
      massAfterG: round(printG(72) + 24 + 8 + 6, 1),
      tolG: 10,
      cog: [-5, 42, 92],
      note: 'EVA Ø60 (24 g) + phụ Ø22 (8 g) + lò xo (6 g) + in 72 cm³',
    },
    {
      id: 'elev_rails_guide_paddles',
      group: 'Thu, Thang, Máng U & S1',
      name: '2× Dầm thang, vách trước, cầu đỉnh, vách hứng & 10 cánh gạt',
      qty: 1,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: 98 + 30,
      thinPlateVolCm3: 30,
      massBeforeG: round(printG(98) + printSolidG(10 * 3.0), 1),
      massAfterG: round(printG(98) + printSolidG(10 * 3.0), 1),
      tolG: 12,
      cog: [-18, 198, 42],
      note: '10 cánh chẻ đôi in đặc (30 cm³) + kết cấu thang (98 cm³)',
    },
    {
      id: 'u_trough_and_s1',
      group: 'Thu, Thang, Máng U & S1',
      name: 'Máng U R60 dốc 9°, 3 chân cột & máng xả S1',
      qty: 1,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: 132,
      thinPlateVolCm3: 108,
      massBeforeG: round(printG(132), 1),
      massAfterG: round(printG(132), 1),
      tolG: 14,
      cog: [42, 294, 118],
      note: 'Vách 1.5–2.5 mm thực tế in gần đặc 100% perimeter',
    },

    // 7. Cột leo (TĂNG LÊN 400 / 410 mm cho chồng 130 mm!), cờ & Tời M4
    {
      id: 'mast_tubes_hook',
      group: 'Cột leo, Cờ & Tời M4',
      name: 'Cột leo nhôm 2 tầng (22×400 & 15×410, chồng 130 mm) + móc + chốt chặn',
      qty: 1,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: 48,
      thinPlateVolCm3: 14,
      massBeforeG: round(mastOuterBeforeG + mastInnerBeforeG + printG(42) + 18 + 4, 1),
      massAfterG: round(mastOuterAfterG + mastInnerAfterG + printG(48) + 22 + 5, 1),
      tolG: 14,
      cog: [0, 232, -122],
      note: 'Tăng ống ngoài +20 mm (+6.6 g), ống trong +50 mm (+11.0 g), bạc/chặn/puly 2:1 (+11 g)',
    },
    {
      id: 'flag_arm_assembly',
      group: 'Cột leo, Cờ & Tời M4',
      name: 'Tay cờ, thanh song song & lá cờ',
      qty: 1,
      source: 'EST',
      massBeforeG: 46,
      massAfterG: 46,
      tolG: 8,
      cog: [-104, 210, -8],
      note: 'Ước tính cụm cờ giữ từ khung V22',
    },
    {
      id: 'winch_m4_assembly',
      group: 'Cột leo, Cờ & Tời M4',
      name: `Tời M4 (tang Ø30, 2 gối nhịp 96 mm, cóc kép 18T) + 2 cấp ${inputs.selectedM4Ratio}:1 m=0.8 [${activeConfig}]`,
      qty: 1,
      source: 'CALC',
      isPrinted: true,
      solidPrintVolCm3: 46,
      thinPlateVolCm3: 12,
      massBeforeG: round(printG(58) + 28 + 22, 1),
      massAfterG: round(printG(46) + 24 + 14 + selGearMass, 1),
      tolG: 9,
      cog: [16, 118, -88],
      note:
        activeConfig === 'B'
          ? `Cấu hình B: thép 16T/18T + POM 48T/48T + moay-ơ + 4 vít M3 = ${selGearMass} g (lỗ Ø5 đã trừ)`
          : `Cấu hình A: thép 18T/18T + POM 54T/48T + moay-ơ + 4 vít M3 = ${selGearMass} g (lỗ Ø5 đã trừ)`,
    },

    // 8. Ốc vít & phụ kiện (đã TRỪ 4 vít kẹp M3 bánh răng M4 = 2.0 g để KHÔNG đếm trùng!)
    {
      id: 'fasteners_misc',
      group: 'Ốc vít & Phụ kiện',
      name: 'Ốc M3 (~68), M2.5 (12), tán khóa (20), standoff, dây rút',
      qty: 1,
      source: 'EST',
      massBeforeG: 58,
      massAfterG: 62,
      tolG: 8,
      cog: [0, 92, -16],
      note: 'Đã trừ 4 vít trí M3 (2,0 g) đã cộng trong từng bánh răng M4 (không đếm trùng)',
    },

    // 9. Vỏ PC tùy chọn
    {
      id: 'pc_shell_optional',
      group: 'Vỏ PC (tùy chọn)',
      name: '2× Tấm vỏ polycarbonate bảo vệ trước/sau (286×120×2)',
      qty: 2,
      source: 'CALC',
      massBeforeG: inputs.includeShell ? round(2 * 28.6 * 12.0 * 0.2 * 1.2, 1) : 0,
      massAfterG: inputs.includeShell ? round(2 * 28.6 * 12.0 * 0.2 * 1.2, 1) : 0,
      tolG: inputs.includeShell ? 8 : 0,
      cog: [0, 110, -7],
      note: inputs.includeShell ? 'PC 1.2 g/cm³ đang lắp' : 'Đang tháo (0 g)',
    },
  ];

  let weighedCount = 0;
  const items: BomLineItem[] = rawItems.map((item) => {
    const ov = inputs.weighedOverrideG[item.id];
    if (typeof ov === 'number' && Number.isFinite(ov) && ov >= 0) {
      weighedCount += 1;
      return { ...item, source: 'WEIGHED' as const, massAfterG: round(ov, 1), tolG: 0.5 };
    }
    return item;
  });

  const groupOrder: BomLineItem['group'][] = [
    'Động cơ & Servo',
    'Pin, PCB & Dây',
    'Bánh, Trục, Bi & Đai',
    'Khung & Vòm bánh',
    '9 Gá M1–M4 / S1–S5',
    'Thu, Thang, Máng U & S1',
    'Cột leo, Cờ & Tời M4',
    'Ốc vít & Phụ kiện',
    'Vỏ PC (tùy chọn)',
  ];
  const groups: GroupSummary[] = groupOrder.map((g) => {
    const rows = items.filter((r) => r.group === g);
    const mb = rows.reduce((s, r) => s + r.massBeforeG, 0);
    const ma = rows.reduce((s, r) => s + r.massAfterG, 0);
    return { group: g, massBeforeG: round(mb, 1), massAfterG: round(ma, 1), deltaG: round(ma - mb, 1) };
  });

  const dryBeforeG = round(items.reduce((s, r) => s + r.massBeforeG, 0), 1);
  const dryAfterG = round(items.reduce((s, r) => s + r.massAfterG, 0), 1);

  // Tách riêng giảm cân CHỈ do khoét khung vs thay đổi tời/cột/trục/bi/vít!
  const frameIds = new Set(['chassis_deck_rear', 'chassis_deck_front', 'chassis_rails', 'wheel_arches']);
  const deltaFrameCutoutsG = round(
    items.filter((i) => frameIds.has(i.id)).reduce((s, i) => s + (i.massAfterG - i.massBeforeG), 0),
    1
  );
  const winchMastIds = new Set(['mast_tubes_hook', 'winch_m4_assembly', 'steel_shafts', 'bearings_couplers', 'fasteners_misc']);
  const deltaWinchAndMastG = round(
    items.filter((i) => winchMastIds.has(i.id)).reduce((s, i) => s + (i.massAfterG - i.massBeforeG), 0),
    1
  );

  const ballsMassG = round(inputs.ballCount * inputs.ballMassG, 1);
  const loadedBeforeG = round(dryBeforeG + ballsMassG, 1);
  const loadedAfterG = round(dryAfterG + ballsMassG, 1);

  const tolRssG = round(Math.sqrt(items.reduce((s, r) => s + r.tolG * r.tolG, 0)), 1);
  const tolLinearG = round(items.reduce((s, r) => s + r.tolG, 0), 1);

  // Kịch bản hỗn hợp (tấm mỏng 1.5–3 mm đặc 100%, khối lớn thưa theo fillFactor)
  const extraIfMixedG = items.reduce((s, item) => {
    if (!item.isPrinted || !item.thinPlateVolCm3 || item.source === 'WEIGHED') return s;
    const thinV = Math.min(item.thinPlateVolCm3, item.solidPrintVolCm3 ?? item.thinPlateVolCm3);
    return s + Math.max(0, printSolidG(thinV) - printG(thinV));
  }, 0);
  const mixedScenarioDryG = round(dryAfterG + extraIfMixedG, 1);
  const mixedScenarioLoadedG = round(mixedScenarioDryG + ballsMassG, 1);

  // Kịch bản in đặc 100% toàn bộ chi tiết in FDM
  const extraIfSolidG = items.reduce((s, item) => {
    if (!item.isPrinted || !item.solidPrintVolCm3 || item.source === 'WEIGHED') return s;
    const curPrinted = printG(item.solidPrintVolCm3);
    const fullPrinted = printSolidG(item.solidPrintVolCm3);
    return s + Math.max(0, fullPrinted - curPrinted);
  }, 0);
  const solidScenarioDryG = round(dryAfterG + extraIfSolidG, 1);
  const solidScenarioLoadedG = round(solidScenarioDryG + ballsMassG, 1);

  const weightedCog = (useAfter: boolean, includeBalls: boolean): [number, number, number] => {
    let mSum = 0;
    let mx = 0;
    let my = 0;
    let mz = 0;
    for (const r of items) {
      const m = useAfter ? r.massAfterG : r.massBeforeG;
      mSum += m;
      mx += m * r.cog[0];
      my += m * r.cog[1];
      mz += m * r.cog[2];
    }
    if (includeBalls && ballsMassG > 0) {
      mSum += ballsMassG;
      mx += ballsMassG * 22;
      my += ballsMassG * 306;
      mz += ballsMassG * 76;
    }
    if (mSum <= 1e-6) return [0, 0, 0];
    return [round(mx / mSum, 1), round(my / mSum, 1), round(mz / mSum, 1)];
  };

  // Phân tích cấu trúc khung nhẹ
  const totalMassKg = loadedAfterG / 1000;
  const g = 9.81;
  const designForceN = totalMassKg * g * 1.5;
  const bRail = 4.0;
  const hRail = 55.0;
  const hCut = 31.0;
  const iRailBeforeMm4 = (bRail * hRail ** 3) / 12;
  const iRailAfterMm4 = (bRail * (hRail ** 3 - hCut ** 3)) / 12;
  const spanMm = 150;
  const mMaxEachNmm = ((designForceN / 2) * spanMm) / 4;
  const eFdmGpa = 2.4 * inputs.printFillFactor * 1.25;
  const sigmaRailBeforeMPa = (mMaxEachNmm * (hRail / 2)) / iRailBeforeMm4;
  const sigmaRailAfterMPa = (mMaxEachNmm * (hRail / 2)) / iRailAfterMm4;
  const deflectionBeforeMm = ((designForceN / 2) * spanMm ** 3) / (48 * eFdmGpa * 1000 * iRailBeforeMm4);
  const deflectionAfterMm = ((designForceN / 2) * spanMm ** 3) / (48 * eFdmGpa * 1000 * iRailAfterMm4);
  const mastEccMomentNm = totalMassKg * g * 0.05;
  const iMastMm4 = (22 ** 4 - 19 ** 4) / 12;
  const mastRootStressMPa = (mastEccMomentNm * 1000 * 11) / iMastMm4;
  const winchPostRadialLoadN = (totalMassKg * g) / 2;
  const winchPostStressMPa = winchPostRadialLoadN / (6 * 20);

  // =========================================================================
  // 3. TỜI M4 HAI CẤP m=0.8 α=20° (SF2 nhân trên TẢI ĐỘNG m·(g+a)!)
  //    + CHIỀU DÀI DÂY CẮT THẬT TỪ TỌA ĐỘ 3D (KHÔNG lẫn hành trình với tổng dây!)
  // =========================================================================
  const drumCoreR = 15.0;
  const spoolWidthMm = 16.0;
  const cablePitchMm = inputs.cableDiaMm * 1.1;
  const turnsPerLayer = Math.max(1, Math.floor(spoolWidthMm / cablePitchMm));
  const rBaseEffMm = drumCoreR + inputs.cableDiaMm / 2;
  const singleLayerCapMm = turnsPerLayer * 2 * Math.PI * rBaseEffMm;
  const strokeMm = inputs.liftStrokeMm;
  const requiredActiveCableMm = strokeMm * 2; // hệ lợi lực 2:1 thật!

  // Tọa độ 3D thật (pulley đi CÙNG ống TRONG khi duỗi cột!)
  const deadAnchorXYZ: [number, number, number] = [-20, 152, -108];
  const pulleyCenterStowedXYZ: [number, number, number] = [-20, 428, -106];
  const pulleyCenterMaxExtendXYZ: [number, number, number] = [-20, 428 + strokeMm, -106];
  const pulleyGrooveR = 9.6;
  const drumTanXYZ: [number, number, number] = [-20, 126 + rBaseEffMm, -96];
  const dist3 = (a: [number, number, number], b: [number, number, number]) =>
    Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const branch1MinMm = dist3(deadAnchorXYZ, [-20, pulleyCenterStowedXYZ[1], pulleyCenterStowedXYZ[2] - pulleyGrooveR]);
  const branch2MinMm = dist3([-20, pulleyCenterStowedXYZ[1], pulleyCenterStowedXYZ[2] + pulleyGrooveR], drumTanXYZ);
  const pulleyWrap180Mm = Math.PI * pulleyGrooveR;
  const minHangingPathMm = branch1MinMm + pulleyWrap180Mm + branch2MinMm;
  const branch1MaxMm = dist3(deadAnchorXYZ, [-20, pulleyCenterMaxExtendXYZ[1], pulleyCenterMaxExtendXYZ[2] - pulleyGrooveR]);
  const branch2MaxMm = dist3([-20, pulleyCenterMaxExtendXYZ[1], pulleyCenterMaxExtendXYZ[2] + pulleyGrooveR], drumTanXYZ);
  const maxHangingPathMm = branch1MaxMm + pulleyWrap180Mm + branch2MaxMm;
  const deadTurnsCount = 3;
  const deadTurnsCableMm = deadTurnsCount * 2 * Math.PI * rBaseEffMm;
  const anchorAndDrumTailMm = 100; // 60 mm kẹp/nút neo chết + 40 mm khóa trên tang
  const anchorAndWrapExtraMm = round(minHangingPathMm + deadTurnsCableMm + anchorAndDrumTailMm, 1);
  const totalCutCableMm = round(maxHangingPathMm + deadTurnsCableMm + anchorAndDrumTailMm, 1);
  const recommendedBuyMm = Math.ceil(totalCutCableMm / 100) * 100;

  const totalOnDrumAtFullMm = deadTurnsCableMm + requiredActiveCableMm;
  let layersUsed = 1;
  let capAccum = singleLayerCapMm;
  while (capAccum < totalOnDrumAtFullMm && layersUsed < 8) {
    layersUsed += 1;
    capAccum += turnsPerLayer * 2 * Math.PI * (drumCoreR + inputs.cableDiaMm * (layersUsed - 0.5));
  }
  const rOuterEffMm = drumCoreR + inputs.cableDiaMm * (layersUsed - 0.5);

  const makeWrapRow = (liftMm: number, note: string): CableWrapStateRow => {
    const pulleyLocalY = 428 + (strokeMm - liftMm);
    const b1 = dist3(deadAnchorXYZ, [-20, pulleyLocalY, pulleyCenterStowedXYZ[2] - pulleyGrooveR]);
    const b2 = dist3([-20, pulleyLocalY, pulleyCenterStowedXYZ[2] + pulleyGrooveR], drumTanXYZ);
    const hanging = b1 + pulleyWrap180Mm + b2;
    const reeled = Math.max(0, maxHangingPathMm - hanging);
    const onDrumMm = deadTurnsCableMm + reeled;
    const turns = onDrumMm / (2 * Math.PI * rBaseEffMm);
    const lyr = Math.max(1, Math.ceil(turns / turnsPerLayer));
    return {
      liftMm,
      pulleyLocalYMm: round(pulleyLocalY, 1),
      hangingPathMm: round(hanging, 1),
      reeledInMm: round(reeled, 1),
      turnsOnDrum: round(turns, 2),
      layersUsed: lyr,
      note,
    };
  };
  const cableBreakdown: CableBreakdownSpec = {
    deadAnchorXYZ,
    pulleyCenterStowedXYZ,
    pulleyCenterMaxExtendXYZ,
    pulleyGrooveRadiusMm: pulleyGrooveR,
    drumTangentXYZ: [drumTanXYZ[0], round(drumTanXYZ[1], 1), drumTanXYZ[2]],
    branch1MinMm: round(branch1MinMm, 1),
    branch2MinMm: round(branch2MinMm, 1),
    pulleyWrap180Mm: round(pulleyWrap180Mm, 1),
    minHangingPathMm: round(minHangingPathMm, 1),
    strokePayoutMm: round(maxHangingPathMm - minHangingPathMm, 1),
    maxHangingPathMm: round(maxHangingPathMm, 1),
    deadTurnsCount,
    deadTurnsCableMm: round(deadTurnsCableMm, 1),
    anchorAndDrumTailMm,
    totalCutCableMm,
    recommendedBuyMm,
    turnsPerLayer,
    wrapStates: [
      makeWrapRow(0, 'Đáy (ống trong duỗi +260, chỉ còn vòng chết)'),
      makeWrapRow(Math.round(strokeMm / 2), 'Giữa hành trình (thu nửa dây)'),
      makeWrapRow(strokeMm, 'Đỉnh (đủ +260, vẫn trong lòng 16 mm)'),
    ],
  };

  const loadForceStaticN = totalMassKg * g;
  const loadForceDynamicN = totalMassKg * (g + inputs.m4AccelMS2);
  const branchForceStaticN = loadForceStaticN / 2;
  const branchForceDynamicN = loadForceDynamicN / 2;
  const ratchetTeeth = 18;
  const dualOffsetAngleDeg = 360 / (2 * ratchetTeeth); // 10° bắt buộc (1/2 bước răng!)
  const ratchetBacklashMm = (2 * Math.PI * rOuterEffMm) / (ratchetTeeth * 2 * 2);
  const pawlHoldForceN = (branchForceStaticN * rOuterEffMm) / 18.0;

  const tan20 = Math.tan((20 * Math.PI) / 180);

  const buildOption = (
    ratio: 4 | 6 | 8,
    st1: GearStageSpec,
    st2: GearStageSpec,
    roles: [string, string, string, string],
    recommended: boolean,
    summaryNote: string
  ): WinchOptionReport => {
    const drumStaticBaseNm = (branchForceStaticN * rBaseEffMm) / 1000;
    const drumDynamicOuterNm = (branchForceDynamicN * rOuterEffMm) / 1000;
    const ttStaticOuterNm = ((branchForceStaticN * rOuterEffMm) / 1000) / (inputs.m4Efficiency * ratio);
    const ttDynamicOuterNm = drumDynamicOuterNm / (inputs.m4Efficiency * ratio);
    // SF2 nhân TRỰC TIẾP trên tải ĐỘNG m·(g + a)!
    const ttDynWithSF2Nm = ttDynamicOuterNm * inputs.m4SafetyFactor;
    const ttDynWithSF2KgfCm = ttDynWithSF2Nm / 0.0980665;

    const tMidDynNm = drumDynamicOuterNm / (Math.sqrt(inputs.m4Efficiency) * st2.ratio);
    const toothFtStage1N = (ttDynamicOuterNm * 1000) / ((st1.zDrive * st1.moduleMm) / 2);
    const toothFrStage1N = toothFtStage1N * tan20;
    const toothFtStage2N = (tMidDynNm * 1000) / ((st2.zDrive * st2.moduleMm) / 2);
    const toothFrStage2N = toothFtStage2N * tan20;

    const gSpecs: SingleGearSpec[] = [
      makeGearSpec(roles[0], st1.zDrive, toothFtStage1N, st1.planeXMm, 'STEEL', st1.moduleMm, st1.faceWidthMm),
      makeGearSpec(roles[1], st1.zDriven, toothFtStage1N, st1.planeXMm, 'POM', st1.moduleMm, st1.faceWidthMm),
      makeGearSpec(roles[2], st2.zDrive, toothFtStage2N, st2.planeXMm, 'STEEL', st2.moduleMm, st2.faceWidthMm),
      makeGearSpec(roles[3], st2.zDriven, toothFtStage2N, st2.planeXMm, 'POM', st2.moduleMm, st2.faceWidthMm),
    ];
    const gearTrainMassG = round(gSpecs.reduce((s, x) => s + x.massG, 0), 1);

    const drumRpm = inputs.m4Rpm / ratio;
    const climbSpeedMmS = (2 * Math.PI * rBaseEffMm * drumRpm) / 60 / 2;
    const liftTimeSec = inputs.liftStrokeMm / Math.max(0.1, climbSpeedMmS);

    let measuredCompare: WinchOptionReport['measuredCompare'] = {
      state: 'UNMEASURED',
      label: 'Chưa đo',
    };
    if (inputs.measuredM4KgfCm !== null && inputs.measuredM4KgfCm > 0) {
      const availNm = inputs.measuredM4KgfCm * 0.0980665;
      const pct = Math.round((ttDynWithSF2Nm / availNm) * 100);
      measuredCompare =
        pct <= 100
          ? { state: 'OK_MEASURED', label: `${pct}% đo`, pct }
          : { state: 'OVER_MEASURED', label: `${pct}% VƯỢT`, pct };
    }

    return {
      ratio,
      stages: [st1, st2],
      gearSpecs: gSpecs,
      netDirection: '+1 (cùng chiều motor)',
      maxGearOdMm: Math.max(st1.odDrivenMm, st2.odDrivenMm),
      gearTrainMassG,
      singleLayerCapMm: round(singleLayerCapMm, 1),
      requiredActiveCableMm: round(requiredActiveCableMm, 1),
      anchorAndWrapExtraMm,
      totalCutCableMm,
      layersUsed,
      rBaseEffMm: round(rBaseEffMm, 2),
      rOuterEffMm: round(rOuterEffMm, 2),
      loadForceStaticN: round(loadForceStaticN, 2),
      loadForceDynamicN: round(loadForceDynamicN, 2),
      branchForceStaticN: round(branchForceStaticN, 2),
      branchForceDynamicN: round(branchForceDynamicN, 2),
      drumStaticBaseNm: round(drumStaticBaseNm, 4),
      drumDynamicOuterNm: round(drumDynamicOuterNm, 4),
      ttStaticOuterNm: round(ttStaticOuterNm, 4),
      ttDynamicOuterNm: round(ttDynamicOuterNm, 4),
      ttDynWithSF2Nm: round(ttDynWithSF2Nm, 5),
      ttDynWithSF2KgfCm: round(ttDynWithSF2KgfCm, 3),
      toothFtStage1N: round(toothFtStage1N, 2),
      toothFrStage1N: round(toothFrStage1N, 2),
      toothFtStage2N: round(toothFtStage2N, 2),
      toothFrStage2N: round(toothFrStage2N, 2),
      climbSpeedMmS: round(climbSpeedMmS, 2),
      liftTimeSec: round(liftTimeSec, 1),
      ratchetBacklashMm: round(ratchetBacklashMm, 2),
      pawlHoldForceN: round(pawlHoldForceN, 2),
      measuredCompare,
      recommended,
      summaryNote,
    };
  };

  const options: WinchOptionReport[] = [
    buildOption(4, s4_1, s4_2, ['Cấp 1 dẫn', 'Cấp 1 bị dẫn', 'Cấp 2 dẫn', 'Cấp 2 bị dẫn'], false, 'Gọn nhất (Ø30.4), z≥18 không lẹm nhưng đòi mô-men TT gấp đôi 8:1.'),
    buildOption(6, s6_1, s6_2, ['Cấp 1 dẫn', 'Cấp 1 bị dẫn', 'Cấp 2 dẫn', 'Cấp 2 bị dẫn'], false, 'z≥18 không lẹm, ODmax Ø44.8 nhưng mô-men TT cao hơn 8:1 33%.'),
    buildOption(
      8,
      s8_1,
      s8_2,
      ['Cấp 1 dẫn (motor M4)', 'Cấp 1 bị dẫn (trục giữa)', 'Cấp 2 dẫn (trục giữa)', 'Cấp 2 bị dẫn (trục tang)'],
      true,
      activeConfig === 'B'
        ? 'MẶC ĐỊNH [B] m=0.8: thép 16T→POM 48T × thép 18T→POM 48T (C25.6/26.4, ODmax Ø40.0) — cảnh báo 16T lẹm chân!'
        : 'ĐỐI CHỨNG [A] m=0.8: thép 18T→POM 54T × thép 18T→POM 48T (C28.8/26.4, ODmax Ø44.8) — không lẹm chân.'
    ),
  ];
  const selected = options.find((o) => o.ratio === inputs.selectedM4Ratio) ?? options[2];

  // Ca thiết kế kiểm chứng bắt buộc: 2.4 kg, a=0.5 m/s², R18, 2:1, η=0.70, i=8, SF=2 -> 0.07953..0.07954 N·m!
  const dcMass = 2.4;
  const dcA = 0.5;
  const dcR = 0.018;
  const dcEta = 0.7;
  const dcI = 8;
  const dcRpm = 90;
  const dcFDyn = dcMass * (9.81 + dcA); // 24.744 N
  const dcBranchDyn = dcFDyn / 2; // 12.372 N
  const dcDrumDyn = dcBranchDyn * dcR; // 0.222696 N·m
  const dcTTDyn = dcDrumDyn / (dcEta * dcI); // 0.0397671 N·m
  const dcTTDynSF2 = dcTTDyn * 2; // 0.0795343 N·m ≈ 0.07954 N·m
  const dcSpeed = (2 * Math.PI * 18 * (dcRpm / dcI)) / 60 / 2;
  const dcDeadTurnsR18 = 3 * 2 * Math.PI * 18.6; // 350.6 mm
  const dcDrumTan: [number, number, number] = [-20, 126 + 18.6, -96];
  const dcMaxPath =
    dist3(deadAnchorXYZ, [-20, pulleyCenterMaxExtendXYZ[1], pulleyCenterMaxExtendXYZ[2] - pulleyGrooveR]) +
    pulleyWrap180Mm +
    dist3([-20, pulleyCenterMaxExtendXYZ[1], pulleyCenterMaxExtendXYZ[2] + pulleyGrooveR], dcDrumTan);
  const dcZ1Drive = activeConfig === 'B' ? 16 : 18;
  const dcZ1Driven = activeConfig === 'B' ? 48 : 54;
  const dcR1 = (dcZ1Drive * 0.8) / 2000; // B: 0.0064 m | A: 0.0072 m
  const dcR2 = (18 * 0.8) / 2000; // 0.0072 m
  const dcTMidDyn = dcDrumDyn / (Math.sqrt(dcEta) * (48 / 18));
  const dcFt1 = dcTTDyn / dcR1;
  const dcFr1 = dcFt1 * tan20;
  const dcFt2 = dcTMidDyn / dcR2;
  const dcFr2 = dcFt2 * tan20;

  // So sánh độ nhạy phân bổ tổn thất tại CÙNG T_tt_SF2 = 0.079534 N·m (KHÔNG nhân SF2 lần nữa!)
  // Công thức Lewis người dùng chỉ định: Y = 0.484 - 2.87 / z, b = 6 mm, m = 0.8 mm
  const buildLossCase = (
    id: 'sqrt' | '096',
    label: string,
    eta1: number,
    eta2: number
  ): DesignLossCaseSpec => {
    const etaDrumCable = dcEta / (eta1 * eta2);
    const ft1 = dcTTDynSF2 / dcR1; // B: 12.43 N | A: 11.05 N
    const ft2 = (dcTTDynSF2 * 3 * eta1) / dcR2; // i1 = 3.0 cho cả A và B
    const specs: { role: string; z: number; mat: 'STEEL' | 'POM'; ft: number }[] = [
      { role: 'Cấp 1 dẫn', z: dcZ1Drive, mat: 'STEEL', ft: ft1 },
      { role: 'Cấp 1 bị dẫn', z: dcZ1Driven, mat: 'POM', ft: ft1 },
      { role: 'Cấp 2 dẫn', z: 18, mat: 'STEEL', ft: ft2 },
      { role: 'Cấp 2 bị dẫn', z: 48, mat: 'POM', ft: ft2 },
    ];
    const rows: DesignLossCaseLewisRow[] = specs.map((sp) => {
      const y = 0.484 - 2.87 / sp.z;
      const allow = sp.mat === 'STEEL' ? 140 : 15;
      const s6 = sp.ft / (6 * 0.8 * y);
      const s8 = sp.ft / (8 * 0.8 * y);
      const bMin = sp.ft / (0.8 * y * allow);
      return {
        role: sp.role,
        teeth: sp.z,
        materialCode: sp.mat,
        ftDesignN: round(sp.ft, 2),
        lewisYFormula: round(y, 4),
        sigmaAtB6MPa: round(s6, 2),
        assumedAllowableMPa: allow,
        exceedsAssumed: s6 > allow,
        bMinMathMm: round(bMin, 2),
        sigmaAtB8MPa: round(s8, 2),
      };
    });
    const pom48S2 = rows[3];
    return {
      id,
      label,
      eta1: round(eta1, 4),
      eta2: round(eta2, 4),
      etaDrumCable: round(etaDrumCable, 4),
      ft1DesignN: round(ft1, 2),
      ft2DesignN: round(ft2, 2),
      rows,
      pom48Stage2SigmaB6MPa: pom48S2.sigmaAtB6MPa,
      pom48Stage2BMinMm: pom48S2.bMinMathMm,
      pom48Stage2SigmaB8MPa: pom48S2.sigmaAtB8MPa,
      pom48Exceeds15: pom48S2.exceedsAssumed,
    };
  };
  const lossCaseSqrt = buildLossCase(
    'sqrt',
    '(i) η₁=η₂=√0,70 ≈ 0,8367 · tang/cáp=1,00',
    Math.sqrt(dcEta),
    Math.sqrt(dcEta)
  );
  const lossCase096 = buildLossCase(
    '096',
    '(ii) η₁=η₂=0,96 · tang/cáp=0,70/0,96² ≈ 0,7595',
    0.96,
    0.96
  );

  const designCase24R18: DesignCheckCase24R18 = {
    label: `Ca kiểm chứng [${activeConfig}] (2,4 kg · a=0,5 · R18 · 2:1 · η=0,70 · i=8 · SF2)`,
    m4Config: activeConfig,
    massKg: dcMass,
    accelMS2: dcA,
    drumRadiusMm: 18,
    falls: 2,
    eta: dcEta,
    ratio: dcI,
    sf: 2,
    ttRpm: dcRpm,
    fDynN: round(dcFDyn, 3),
    branchDynN: round(dcBranchDyn, 3),
    drumDynNm: round(dcDrumDyn, 5),
    ttDynNm: round(dcTTDyn, 5),
    ttDynWithSF2Nm: round(dcTTDynSF2, 6),
    toothFtStage1N: round(dcFt1, 2),
    toothFrStage1N: round(dcFr1, 2),
    toothFtStage2N: round(dcFt2, 2),
    toothFrStage2N: round(dcFr2, 2),
    lossSensitivityCases: [lossCaseSqrt, lossCase096],
    climbSpeedMmS: round(dcSpeed, 2),
    time260Sec: round(260 / dcSpeed, 1),
    minCutCableMm: round(dcMaxPath + dcDeadTurnsR18 + anchorAndDrumTailMm, 1),
    oldStrokeOnlyNote: '700 mm cũ chỉ tính hành trình 520 + 180 mm, thiếu đường dây ban đầu & 3 vòng chết!',
  };

  // So sánh trực tiếp khối lượng hỗn hợp khô/+9 & biên dư 2400 g cho CẢ B và A
  const deltaBminusAG = round(gearMass8B - gearMass8A, 1); // âm = B nhẹ hơn
  const makeABEntry = (cfg: F1M4GearConfig): M4ABCompareEntry => {
    const layout = getM4GearLayout(cfg);
    const gm = cfg === 'B' ? gearMass8B : gearMass8A;
    const shift = cfg === activeConfig ? 0 : cfg === 'B' ? deltaBminusAG : -deltaBminusAG;
    const mDry = round(dryAfterG + shift, 1);
    const mLoaded = round(loadedAfterG + shift, 1);
    const mixDry = round(mixedScenarioDryG + shift, 1);
    const mixLoaded = round(mixedScenarioLoadedG + shift, 1);
    const st1 = cfg === 'B' ? s8_1_B : s8_1_A;
    return {
      config: cfg,
      label: cfg === 'B' ? 'B · Mặc định (gọn)' : 'A · Đối chứng (z≥18)',
      stage1Text: `Thép ${layout.z1Drive}T → POM ${layout.z1Driven}T`,
      stage2Text: 'Thép 18T → POM 48T',
      c1Mm: layout.c1Mm,
      c2Mm: layout.c2Mm,
      motZMm: layout.motZ,
      maxOdMm: layout.maxOdMm,
      eps1: st1.contactRatio,
      eps2: s8_2.contactRatio,
      gearTrainMassG: gm,
      dryAfterG: mDry,
      loadedAfterG: mLoaded,
      mixedDryG: mixDry,
      mixedLoadedG: mixLoaded,
      marginMixedG: round(inputs.ruleMaxMassG - mixLoaded, 1),
      hasUndercutRisk: cfg === 'B',
    };
  };
  const abComparison: [M4ABCompareEntry, M4ABCompareEntry] = [makeABEntry('B'), makeABEntry('A')];
  const activeLayout = getM4GearLayout(activeConfig);
  const mandatoryWarnings: string[] = [
    ...(activeConfig === 'B'
      ? [
          'Bánh dẫn thép 16T (<17T ở α=20°): có nguy cơ LẸM CHÂN RĂNG (undercut); chưa xác nhận hệ số dịch chỉnh (profile shift) của hàng mua thực tế.',
        ]
      : [
          'Cấu hình A (18→54 × 18→48) loại bỏ lẹm chân tiêu chuẩn (z≥18) nhưng ODmax Ø44,8 mm & nặng hơn B ' +
            `${Math.abs(deltaBminusAG).toFixed(1)} g.`,
        ]),
    'KHÔNG coi 32DP là m=0,8: 32DP có module thực = 25,4/32 = 0,79375 mm ≠ 0,800 mm (lệch bước răng, gây kẹt/mòn khi ghép lẫn).',
    'Mã tham chiếu 11188 CHƯA xác nhận lỗ trục Ø5 mm và vật liệu thực tế — không dùng để duyệt mua/chịu tải.',
    'Ứng suất Lewis chỉ là sơ bộ tĩnh-động (chưa xét tập trung ứng suất, mỏi, nhiệt & va đập). KHÔNG duyệt tải khi chưa đo mô-men TT M4.',
  ];

  // Phản lực gối bi đúng theo nhịp THỰC L = 96 mm (X = -48..+48) + tải lệch!
  const spanRealMm = 96; // -48 -> +48
  const aCableMm = 28; // -20 - (-48) = 28 mm từ gối phải
  const bCableMm = 68; // 48 - (-20) = 68 mm từ gối trái
  const aGear40Mm = 76; // 28 - (-48) = 76 mm
  const bGear40Mm = 20; // 48 - 28 = 20 mm
  const fBranchDyn = selected.branchForceDynamicN;
  const fGear40Mag = Math.hypot(selected.toothFtStage2N, selected.toothFrStage2N);
  const rRightStaticCableN = (selected.branchForceStaticN * bCableMm) / spanRealMm;
  const rLeftStaticCableN = (selected.branchForceStaticN * aCableMm) / spanRealMm;
  const rRightDynTotalN = (fBranchDyn * bCableMm) / spanRealMm + (fGear40Mag * bGear40Mm) / spanRealMm;
  const rLeftDynTotalN = (fBranchDyn * aCableMm) / spanRealMm + (fGear40Mag * aGear40Mm) / spanRealMm;
  const mMaxShaftNmm = Math.max(rRightDynTotalN * aCableMm, rLeftDynTotalN * bGear40Mm);
  const iShaft5 = (Math.PI * 5 ** 4) / 64;
  const drumShaftMaxStressMPa = (mMaxShaftNmm * 2.5) / iShaft5;

  // Chồng ống cột ĐÃ SỬA TRÊN MESH 610: ngoài [20, 420], trong [30, 440] tại ext=0!
  const outerTubeRangeMm: [number, number] = [20, 420];
  const innerTubeAtZeroMm: [number, number] = [30, 440];
  const initialOverlapMm = outerTubeRangeMm[1] - innerTubeAtZeroMm[0]; // 390 mm
  const remainingOverlapMm = initialOverlapMm - inputs.liftStrokeMm; // 130 mm ở 260 mm!
  const minRequiredOverlapMm = 120;
  const maxSafeStrokeMm = initialOverlapMm - minRequiredOverlapMm; // 270 mm!

  const mastOverlap: MastOverlapCheck = {
    outerTubeRangeMm,
    innerTubeAtZeroMm,
    outerLenMm: outerTubeRangeMm[1] - outerTubeRangeMm[0],
    innerLenMm: innerTubeAtZeroMm[1] - innerTubeAtZeroMm[0],
    initialOverlapMm,
    strokeMm: inputs.liftStrokeMm,
    remainingOverlapMm,
    minRequiredOverlapMm,
    pass120mm: remainingOverlapMm >= minRequiredOverlapMm,
    maxSafeStrokeMm,
    bottomClearToPadMm: innerTubeAtZeroMm[0] - 26, // +4 mm trên bệ cột Y=26
    hookPulleyClearAtFullMm: 428 - 152 - 10, // ở đỉnh leo (+260), xe dâng lên gần puly cố định trên xà -> hở +266 mm!
    fixNote:
      remainingOverlapMm >= minRequiredOverlapMm
        ? `ĐẠT ≥120 mm: chồng ban đầu 390 mm, ở +${inputs.liftStrokeMm} mm còn ${remainingOverlapMm} mm (bậc chặn đáy tại Y=30, +4 mm trên bệ Y=26).`
        : `Hành trình ${inputs.liftStrokeMm} mm làm chồng còn ${remainingOverlapMm} mm (<120 mm) — giới hạn ≤ ${maxSafeStrokeMm} mm.`,
  };

  return {
    mass: {
      effPrintDensityGcm3: round(effRho, 3),
      items,
      groups,
      dryBeforeG,
      dryAfterG,
      deltaDryG: round(dryAfterG - dryBeforeG, 1),
      deltaFrameCutoutsG,
      deltaWinchAndMastG,
      ballsMassG,
      loadedBeforeG,
      loadedAfterG,
      tolRssG,
      tolLinearG,
      mixedScenarioDryG,
      mixedScenarioLoadedG,
      solidScenarioDryG,
      solidScenarioLoadedG,
      marginDryAfterG: round(inputs.ruleMaxMassG - dryAfterG, 1),
      marginLoadedAfterG: round(inputs.ruleMaxMassG - loadedAfterG, 1),
      marginMixedScenarioG: round(inputs.ruleMaxMassG - mixedScenarioLoadedG, 1),
      marginLinearWorstG: round(inputs.ruleMaxMassG - (loadedAfterG + tolLinearG), 1),
      marginSolidScenarioG: round(inputs.ruleMaxMassG - solidScenarioLoadedG, 1),
      cogDryBeforeMm: weightedCog(false, false),
      cogDryAfterMm: weightedCog(true, false),
      cogLoadedAfterMm: weightedCog(true, true),
      weighedCount,
      totalItems: items.length,
    },
    frame: {
      label: 'Dầm biên Z=-70..+80 (4 cửa sổ bo 31 mm, giữ biên 12 mm & gân trục/caster)',
      iRailBeforeMm4: round(iRailBeforeMm4, 0),
      iRailAfterMm4: round(iRailAfterMm4, 0),
      stiffnessRatioPct: round((iRailAfterMm4 / iRailBeforeMm4) * 100, 1),
      sigmaRailBeforeMPa: round(sigmaRailBeforeMPa, 2),
      sigmaRailAfterMPa: round(sigmaRailAfterMPa, 2),
      deflectionBeforeMm: round(deflectionBeforeMm, 3),
      deflectionAfterMm: round(deflectionAfterMm, 3),
      mastEccMomentNm: round(mastEccMomentNm, 3),
      mastRootStressMPa: round(mastRootStressMPa, 2),
      winchPostRadialLoadN: round(winchPostRadialLoadN, 2),
      winchPostStressMPa: round(winchPostStressMPa, 2),
      assumptions: [
        `GIẢ ĐỊNH FDM: ρ_nhựa = ${inputs.filamentDensityGcm3.toFixed(2)} g/cm³, hệ số đầy = ${inputs.printFillFactor.toFixed(2)} (ρ_eff = ${effRho.toFixed(2)} g/cm³).`,
        'Kịch bản hỗn hợp: tấm mỏng 1,5–3 mm (máng U, gá, sàn, cánh gạt) tính đặc 100% perimeter, khối dày tính theo infill.',
        `E hiệu dụng giả định ${eFdmGpa.toFixed(2)} GPa; σ_cho_phép XY ~22 MPa, Z (giữa lớp) ~12 MPa. In phẳng nằm ngang tránh support.`,
      ],
    },
    m4: {
      activeConfig,
      axialGapBetweenStagesMm: activeLayout.axialGapMm,
      shaftCoords: {
        drumYZ: [activeLayout.drY, activeLayout.drZ],
        midYZ: [activeLayout.midY, activeLayout.midZ],
        motorYZ: [activeLayout.motY, activeLayout.motZ],
      },
      abComparison,
      mandatoryWarnings,
      options,
      selected,
      designCase24R18,
      drumSpec: {
        coreRadiusMm: drumCoreR,
        flangeRadiusMm: 20,
        spoolWidthMm,
        centerX: -23,
        centerY: 126,
        centerZ: -96,
        cableX: -20,
        cableZ: -106,
        deadAnchorXYZ,
        hookPulleyXYZAtZero: pulleyCenterStowedXYZ,
        bearingSpanMm: spanRealMm,
        falls: 2,
        ratchetTeeth,
        dualOffsetAngleDeg,
        dualOffsetPawls: true,
      },
      bearingLoads: {
        spanMm: spanRealMm,
        cableOffsetFromRightMm: aCableMm,
        gear40OffsetFromRightMm: aGear40Mm,
        rRightStaticCableN: round(rRightStaticCableN, 2),
        rLeftStaticCableN: round(rLeftStaticCableN, 2),
        rRightDynTotalN: round(rRightDynTotalN, 2),
        rLeftDynTotalN: round(rLeftDynTotalN, 2),
        drumShaftMaxStressMPa: round(drumShaftMaxStressMPa, 1),
      },
      cableBreakdown,
      mastOverlap,
      climbPhasesNote: {
        extendPhase: 'Pha 1 — Duỗi cột KHÔNG tải: puly đi cùng ống trong (+260 mm, Y 428→688 mm); dây nhả từ tang tới độ dài treo cực đại (~1.113 mm).',
        climbPhase: 'Pha 2 — Nâng xe 2:1 THẬT: móc bám xà ngoài → neo chết (-20,152,-108) & tang nâng theo xe, rút 520 mm dây nâng xe +260 mm (vẫn 8,3 vòng lớp 1).',
      },
      climbInterlock: {
        status: 'LOCKED',
        reasons: [
          activeConfig === 'B'
            ? 'Cấu hình B (16T thép → 48T POM × 18T thép → 48T POM): 16T (<17T) có nguy cơ lẹm chân răng, chưa xác nhận dịch chỉnh.'
            : 'Cấu hình A (18T thép → 54T POM × 18T thép → 48T POM): hết lẹm tiêu chuẩn nhưng chưa xác nhận vật liệu & mã mua.',
          'KHÔNG coi 32DP (=0,79375 mm) là m=0,8; mã 11188 chưa xác nhận lỗ Ø5 & vật liệu thực.',
          'Chưa có kết quả đo mô-men thực TT M4 tại RPM tải & chưa thử Nước / bệ tải độc lập 25/50/75/100%.',
        ],
      },
    },
  };
}
