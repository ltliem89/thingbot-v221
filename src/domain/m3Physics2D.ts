/**
 * Mô phỏng vật lý 2D mặt cắt bên (Z, Y) ĐỘC LẬP cho cơ cấu thu & nâng bóng M3 (F1-610).
 * - KHÔNG ép bóng theo Bezier/spline định sẵn!
 * - Tích phân bước thời gian nhỏ (sub-stepped semi-implicit Euler) với:
 *   trọng lực (-9810 mm/s²), va chạm chuẩn theo độ xuyên (penalty spring-damper),
 *   ma sát Coulomb trượt/lăn (I = 2/3 m R² cho bóng bàn rỗng),
 *   rulo có hành trình nhún lò xo + nén mút xốp,
 *   cánh GT2-610 quay đúng hình học quanh 2 puly 36T (C=269, L=610, 305 răng).
 * - Quy ước hệ trục tay phải (+X trái, +Y lên, +Z tiến -> mặt cắt nhìn từ +X):
 *   v = ω_x × r  =>  v_z = +ω_x * r_y,  v_y = -ω_x * r_z
 *   τ_x = (r × F)_x = r_y * F_z - r_z * F_y
 *   +ω_x: đáy rulo quét -Z vào miệng; -ω_x: nhánh thang trước đi lên +Y.
 */
import { getF1BeltConfig } from './f1BeltVariants';
import { F1_SPEC } from './f1Kinematics';
import {
  buildWedgeGeometry,
  computeBeltVerticalPullN,
  computeRollerMassBreakdown,
  evalPetFlapCurve,
  M3_IMP_CONST,
  M3_SECONDARY_RATIOS,
  solveRollerSeriesEquilibrium,
  type M3SecondaryRatioId,
  type M3TubeMaterial,
  type M3WedgeClearanceMm,
  type SeriesEquilibriumResult,
} from './m3ImprovedMechanics';

export type M3Variant = 'original' | 'improved';

export interface M3ImprovedOptions {
  wedgeClearanceMm: M3WedgeClearanceMm;
  secondaryRatio: M3SecondaryRatioId;
  tubeMaterial: M3TubeMaterial;
  beltTensionPerStrandN: number;
}

export const DEFAULT_M3_IMPROVED_OPTS: M3ImprovedOptions = {
  wedgeClearanceMm: 0.5,
  secondaryRatio: '38_16',
  tubeMaterial: 'alu',
  beltTensionPerStrandN: 1.2,
};

export interface M3Segment {
  id: string;
  label: string;
  kind: 'floor' | 'ramp' | 'scoop' | 'guide' | 'bridge' | 'comb' | 'u_trough' | 'wall' | 'flap';
  z0: number;
  y0: number;
  z1: number;
  y1: number;
  /** Bề dày thực (nửa bề dày = halfThick) */
  halfThick: number;
  /** Hệ số ma sát Coulomb */
  mu: number;
  /** Hệ số nảy (restitution) */
  restitution: number;
  /** Vận tốc bề mặt tiếp tuyến cố định (nếu có) */
  oneWayNormal?: { nz: number; ny: number }; // chỉ chặn khi bóng đi ngược chiều (anti-rollback)
}

export interface M3RollerDef {
  id: string;
  label: string;
  z: number;
  /** Y tâm ở trạng thái nghỉ (không nén/không nhún) */
  baseY: number;
  radius: number;
  /** Hành trình nhún lò xo lên trên tối đa (mm) */
  maxLiftMm: number;
  /** Độ cứng lò xo gối nhún quy đổi (N/mm) */
  springK_Npmm: number;
  /** Độ nén mút tối đa cho phép khi gối đã kịch trần (mm) */
  maxFoamCompressionMm: number;
  /** Có truyền động trực tiếp từ M3 không? (false = bị động!) */
  driven: boolean;
  /** Tỉ số vận tốc góc so với rpm M3 (>0 = quay +ω_x, đáy quét -Z vào miệng) */
  omegaRatioToM3: number;
  /** Hệ số ma sát giữa mặt rulo và bóng */
  mu: number;
}

export interface M3PaddleProfileSeg {
  /** Tọa độ cục bộ dọc theo tiếp tuyến dây (u, dương về phía mũi +n) */
  n0: number;
  t0: number;
  n1: number;
  t1: number;
  halfThick: number;
}

export interface M3GeometryDef {
  variant: M3Variant;
  improvedOpts?: M3ImprovedOptions;
  name: string;
  shortNote: string;
  beltLength: number;
  beltTeeth: number;
  centerDistMm: number;
  bsloZ: number;
  bsloY: number;
  bshiZ: number;
  bshiY: number;
  pulleyR: number;
  elevTZ: number;
  elevTY: number;
  elevNZ: number;
  elevNY: number;
  elevLen: number;
  elevTiltDeg: number;
  paddleTeeth: readonly number[];
  paddleOffsetsMm: readonly number[];
  paddleProfile: readonly M3PaddleProfileSeg[];
  paddleMu: number;
  segments: readonly M3Segment[];
  rollers: readonly M3RollerDef[];
  /** Vị trí bắt đầu thả bóng trên mặt sân */
  spawnZ: number;
  spawnY: number;
  /** Điều kiện tính là đã sang máng U thành công */
  targetUZ: number;
  targetUMaxY: number;
  targetUMinY: number;
  /** Giới hạn an toàn rơi xuống sàn / kẹt */
  dimensions: readonly { label: string; value: string; note?: string }[];
  limitations: readonly string[];
}

export interface M3ContactEvent {
  sourceId: string;
  sourceKind: 'segment' | 'roller' | 'paddle';
  z: number;
  y: number;
  nz: number;
  ny: number;
  fnN: number;
  ftN: number;
  penMm: number;
}

export interface M3RollerState {
  id: string;
  liftMm: number;
  foamCompMm: number;
  angleRad: number;
  omegaRadS: number;
  activeContact: boolean;
  /** Thống kê cân bằng lực nối tiếp (CHỈ có ở M3 Cải tiến; KHÔNG cộng lò xo + mút!) */
  gravityN?: number;
  beltDownN?: number;
  springN?: number;
  carrierTotalDownN?: number;
  foamN?: number;
  eqForceN?: number;
  balanceErrorN?: number;
  regime?: SeriesEquilibriumResult['regime'];
}

export interface M3PaddlePose {
  index: number;
  s: number;
  z: number;
  y: number;
  nz: number;
  ny: number;
  tz: number;
  ty: number;
  vz: number;
  vy: number;
}

export interface M3SimState {
  t: number;
  variant: M3Variant;
  improvedOpts?: M3ImprovedOptions;
  m3Rpm: number;
  ballDiameterMm: number;
  ballRadiusMm: number;
  beltS: number;
  /** Tọa độ & vận tốc bóng */
  z: number;
  y: number;
  vz: number;
  vy: number;
  omegaX: number;
  thetaX: number;
  /** Trạng thái uốn lá PET 0.15 mm (rad, ≥0 là gập -Z cho bóng qua) */
  petAngleRad: number;
  petAngularVelRadS: number;
  /** Trạng thái kết thúc */
  outcome: M3Outcome;
  outcomeTime: number | null;
  outcomeReason: string;
  /** Thống kê tích lũy để trung thực báo lỗi */
  maxPenMm: number;
  maxYReached: number;
  minZReached: number;
  rollerContactTime: number;
  paddleContactTime: number;
  stallAccumTime: number;
  /** Trạng thái lá chống lăn ngược đã sập sau khi bóng đi qua hoàn toàn sang -Z */
  flapClosed: Record<string, boolean>;
  /** Đang tiếp xúc ở bước hiện tại */
  contacts: M3ContactEvent[];
  rollers: M3RollerState[];
  paddles: M3PaddlePose[];
}

export type M3Outcome =
  | 'RUNNING'
  | 'REACHED_U'
  | 'STALLED_INTAKE'
  | 'ROLLED_BACK'
  | 'DROPPED_GAP'
  | 'JAMMED_CREST'
  | 'TIMEOUT';

export interface M3SweepCaseResult {
  phaseMm: number;
  phaseRatio: number;
  ballDiameterMm: number;
  outcome: M3Outcome;
  timeS: number;
  finalZ: number;
  finalY: number;
  maxY: number;
  maxPenMm: number;
  reason: string;
}

export interface M3SweepSummary {
  variant: M3Variant;
  m3Rpm: number;
  totalRuns: number;
  reachedU: number;
  stalledIntake: number;
  rolledBack: number;
  droppedGap: number;
  jammedCrest: number;
  timeout: number;
  byDiameter: Record<string, { total: number; reachedU: number; failures: number }>;
  cases: M3SweepCaseResult[];
}

const GRAVITY_MM_S2 = -9810; // mm/s^2
const BALL_MASS_KG = 0.0027; // 2.7 g
const DEFAULT_SUB_DT = 0.00025;

// =============================================================================
// ĐỊNH NGHĨA HÌNH HỌC M3: GỐC (bám sát buildF1FullRobot.ts) & CẢI TIẾN
// =============================================================================

export function getM3Geometry(
  variant: M3Variant,
  improvedOpts?: Partial<M3ImprovedOptions>
): M3GeometryDef {
  const cfg = getF1BeltConfig('610');
  const rp = F1_SPEC.pulleyPitchR; // 11.459156 mm
  const bsloZ = cfg.bsloZ; // 0
  const bsloY = cfg.bsloY; // 48
  const bshiZ = cfg.bshiZ; // 60
  const bshiY = cfg.bshiY; // 310.223

  if (variant === 'original') {
    // Tái lập CHÍNH XÁC từng tọa độ từ buildF1FullRobot.ts (dòng 580-797)
    const bridgeMidY = (cfg.crestY + cfg.bridgeEndY) / 2 - F1_SPEC.ballRadius - 2.15;
    const bHalfLen = 17; // length 34 mm centered at Z=44
    const cosB = Math.cos(cfg.bridgeSlopeRad);
    const sinB = Math.sin(cfg.bridgeSlopeRad);
    // In Three.js: Box(50, 2.5, 34) rotated X = -bridgeSlopeRad -> +Z maps to (cosB, -sinB)
    // Wait: rotation.x = θ transforms (0, y, z) -> (0, y cosθ - z sinθ, y sinθ + z cosθ)
    // With θ = -bridgeSlopeRad: z=+17 -> (y=+17 sinB, z=+17 cosB)
    const brZ0 = 44 + bHalfLen * cosB;
    const brY0 = bridgeMidY + bHalfLen * sinB;
    const brZ1 = 44 - bHalfLen * cosB;
    const brY1 = bridgeMidY - bHalfLen * sinB;

    const uStartZ = cfg.bridgeEndZ; // 28
    const uStartY = cfg.bridgeEndY - F1_SPEC.ballRadius; // 317.733
    const uEndZ = uStartZ - F1_SPEC.uHorizLen; // -82
    const uEndY = uStartY - F1_SPEC.uHorizLen * F1_SPEC.uTanSlope;

    const gStartFrac = 40 / cfg.elevLen;
    const gNorm = F1_SPEC.ballOrbitR + F1_SPEC.ballRadius + 3.84; // 58.0

    // Miệng dốc & sàn phẳng có đúng khe hở Z=98..100 & hụt sàn sau Z=48!
    const segments: M3Segment[] = [
      // Mặt sân top = Y 0 (y0 = -1.5, halfThick = 1.5)
      { id: 'ground', label: 'Mặt sân', kind: 'floor', z0: 210, y0: -1.5, z1: 132, y1: -1.5, halfThick: 1.5, mu: 0.42, restitution: 0.2 },
      // Dốc miệng Z=132 (Y=0) -> Z=100 (Y=5)
      { id: 'mouth_ramp', label: 'Dốc miệng Z132→100', kind: 'ramp', z0: 132, y0: -1.25, z1: 100, y1: 5.0 - 1.25, halfThick: 1.25, mu: 0.28, restitution: 0.15 },
      // Khe hở 2 mm ở Z=98..100 như mesh gốc!
      { id: 'mouth_floor', label: 'Sàn miệng Z98→48', kind: 'floor', z0: 98, y0: 5.0 - 1.25, z1: 48, y1: 5.0 - 1.25, halfThick: 1.25, mu: 0.30, restitution: 0.15 },
      // KHÔNG có máng cong scoop lên điểm nhặt (Z=33.3, đáy Y=20.37)!
      // Vách chắn trước bắt đầu muộn từ s = 40 mm
      {
        id: 'elev_front_guide',
        label: 'Ray chắn trước (s≥40)',
        kind: 'guide',
        z0: bsloZ + gStartFrac * cfg.dZ + gNorm * cfg.elevNZ,
        y0: bsloY + gStartFrac * cfg.dY + gNorm * cfg.elevNY,
        z1: bshiZ + gNorm * cfg.elevNZ,
        y1: bshiY + gNorm * cfg.elevNY,
        halfThick: 1.32,
        mu: 0.16,
        restitution: 0.1,
      },
      // Vách hứng đỉnh
      {
        id: 'crest_catch_wall',
        label: 'Vách hứng đỉnh',
        kind: 'wall',
        z0: bshiZ + 58,
        y0: 369 + cfg.upperDropY - 31,
        z1: bshiZ + 58,
        y1: 369 + cfg.upperDropY + 31,
        halfThick: 1.5,
        mu: 0.16,
        restitution: 0.1,
      },
      // Cầu chuyển gốc (bị tụt ~0.9 mm so với tiếp tuyến đỉnh & U)
      {
        id: 'crest_bridge',
        label: 'Cầu chuyển gốc (tụt ~0.9 mm)',
        kind: 'bridge',
        z0: brZ0,
        y0: brY0,
        z1: brZ1,
        y1: brY1,
        halfThick: 1.25,
        mu: 0.22,
        restitution: 0.1,
      },
      // Máng U dốc 9°
      {
        id: 'u_trough',
        label: 'Máng U 9°',
        kind: 'u_trough',
        z0: uStartZ,
        y0: uStartY - 1.5,
        z1: uEndZ,
        y1: uEndY - 1.5,
        halfThick: 1.5,
        mu: 0.18,
        restitution: 0.12,
      },
      // Sàn dưới cùng phòng rơi
      { id: 'floor_back', label: 'Mặt sân sau', kind: 'floor', z0: 48, y0: -1.5, z1: -120, y1: -1.5, halfThick: 1.5, mu: 0.45, restitution: 0.25 },
    ];

    const rollers: M3RollerDef[] = [
      {
        id: 'front_roller',
        label: 'Rulo trước Ø60 (chủ động 40T)',
        z: F1_SPEC.frontRollerZ, // 115
        baseY: F1_SPEC.frontRollerY, // 67
        radius: F1_SPEC.frontRollerR, // 30
        maxLiftMm: 6.0,
        springK_Npmm: 0.08, // lò xo mềm
        maxFoamCompressionMm: 4.0,
        driven: true,
        omegaRatioToM3: 16 / 40, // 0.4 × rpm M3 = 36 rpm -> v = 113.1 mm/s
        mu: 0.92,
      },
      {
        id: 'assist_roller',
        label: 'Rulo phụ Ø22 (BỊ ĐỘNG - không đai!)',
        z: F1_SPEC.assistRollerZ, // 72.5
        baseY: F1_SPEC.assistRollerY, // 51.5
        radius: F1_SPEC.assistRollerR, // 11
        maxLiftMm: 10.0,
        springK_Npmm: 0.05,
        maxFoamCompressionMm: 2.0,
        driven: false, // LỖI THẬT TRONG GỐC: không có dây truyền động!
        omegaRatioToM3: 0,
        mu: 0.18, // ổ bi lăn tự do vẫn gây cản & nâng lò xo
      },
    ];

    return {
      variant: 'original',
      name: 'M3 Gốc (F1-610 hiện tại)',
      shortNote: 'Rulo Ø22 bị động, hở 2 mm ở Z98..100, hụt sàn sau Z48 (+15.4 mm), 10 cánh phẳng không gờ.',
      beltLength: cfg.beltLength,
      beltTeeth: cfg.beltTeeth,
      centerDistMm: cfg.centerDistMm,
      bsloZ,
      bsloY,
      bshiZ,
      bshiY,
      pulleyR: rp,
      elevTZ: cfg.elevTZ,
      elevTY: cfg.elevTY,
      elevNZ: cfg.elevNZ,
      elevNY: cfg.elevNY,
      elevLen: cfg.elevLen,
      elevTiltDeg: cfg.elevTiltDeg,
      paddleTeeth: cfg.paddleTeeth,
      paddleOffsetsMm: cfg.paddleOffsetsMm,
      // Cánh phẳng gốc: Box(19, 3.0, 26) tại z=+14 tính từ tâm đai (pitch line)
      paddleProfile: [{ n0: 1.0, t0: 0, n1: 27.0, t1: 0, halfThick: 1.5 }],
      paddleMu: 0.25,
      segments,
      rollers,
      spawnZ: 158,
      spawnY: 20.0,
      targetUZ: 10,
      targetUMaxY: uStartY + 45,
      targetUMinY: uStartY - 25,
      dimensions: [
        { label: 'Rulo trước Ø60', value: 'Z115 · Y67 · nhún 6 mm', note: 'Đai GT2-290 16T→40T' },
        { label: 'Rulo phụ Ø22', value: 'Z72.5 · Y51.5 · X−10', note: 'Lệch trục 10 mm, KHÔNG có đai!' },
        { label: 'Sàn miệng', value: 'Z132→100 / Z98→48', note: 'Hở 2 mm + hụt +15.4 mm tới chân thang' },
        { label: 'Ray trước thang', value: 'Bắt đầu s=40 mm', note: 'Khe hở bóng ~2.5 mm' },
        { label: 'Số cánh GT2-610', value: '10 cánh (30/31 răng)', note: 'Phẳng 26×19×3, không có kẹp giữ lõi' },
        { label: 'Cầu chuyển đỉnh', value: 'Z61→27 · 11.74°', note: 'Tụt ~0.9 mm so với đỉnh & máng U' },
      ],
      limitations: [
        'Rulo phụ Ø22 hoàn toàn bị động (chỉ có ổ bi), không tự kéo bóng qua khoảng chết ~50 mm.',
        'Mép dốc miệng (Z100) hở 2 mm với sàn (Z98), sàn cụt ở Z48 thấp hơn đáy bóng tại điểm nhặt 15.4 mm.',
        'Cánh phẳng gắn thẳng lên mép đai 6 mm không có má kẹp tránh cắt lõi sợi thủy tinh GT2.',
        '10 cánh bước 60/62 mm chỉ chừa khe nhỏ cho bóng Ø40.5, dễ gạt ngược bóng đến sớm.',
        'Cầu chuyển đỉnh thẳng tụt ~0.9 mm ở cả 2 đầu nối tiếp tuyến đỉnh và máng U.',
      ],
    };
  }

  // ===========================================================================
  // PHƯƠNG ÁN CẢI TIẾN (1× TT M3 · 90 rpm · GIỮ GT2-610 C269 & M4 NGUYÊN VẸN)
  // Nguồn sự thật duy nhất: m3ImprovedMechanics.ts
  // ===========================================================================
  const impOpts: M3ImprovedOptions = {
    wedgeClearanceMm: improvedOpts?.wedgeClearanceMm ?? DEFAULT_M3_IMPROVED_OPTS.wedgeClearanceMm,
    secondaryRatio: improvedOpts?.secondaryRatio ?? DEFAULT_M3_IMPROVED_OPTS.secondaryRatio,
    tubeMaterial: improvedOpts?.tubeMaterial ?? DEFAULT_M3_IMPROVED_OPTS.tubeMaterial,
    beltTensionPerStrandN:
      improvedOpts?.beltTensionPerStrandN ?? DEFAULT_M3_IMPROVED_OPTS.beltTensionPerStrandN,
  };
  const wedgeSpec = buildWedgeGeometry(impOpts.wedgeClearanceMm);
  const ratioSpec = M3_SECONDARY_RATIOS[impOpts.secondaryRatio];
  const frontMass = computeRollerMassBreakdown('front', impOpts.tubeMaterial, impOpts.secondaryRatio);
  const assistMass = computeRollerMassBreakdown('assist', impOpts.tubeMaterial, impOpts.secondaryRatio);

  // Cầu đỉnh 2 đoạn mượt tiếp tuyến từ crest (Z=60, Y=324.383) tới máng U (Z=28, Y=317.733)
  const crestBotY = cfg.crestY - F1_SPEC.ballRadius; // 324.383
  const uStartZ = cfg.bridgeEndZ; // 28
  const uStartY = cfg.bridgeEndY - F1_SPEC.ballRadius; // 317.733
  const uEndZ = uStartZ - F1_SPEC.uHorizLen;
  const uEndY = uStartY - F1_SPEC.uHorizLen * F1_SPEC.uTanSlope;

  const brMidZ = 44;
  const brMidY = 321.1;

  // Ray dẫn trước bắt đầu từ s = 60 mm (cách xa rulo phụ Ø32 Z=68 Y=55!)
  const guideStartFrac = 60 / cfg.elevLen;
  const gNorm = 58.2;
  const gBotZ = bsloZ + guideStartFrac * cfg.dZ + gNorm * cfg.elevNZ;
  const gBotY = bsloY + guideStartFrac * cfg.dY + gNorm * cfg.elevNY;

  const backWallOff = rp + 1.0;

  const segments: M3Segment[] = [
    // Mặt sân top = Y 0 (y0 = -1.5, halfThick = 1.5)
    { id: 'ground', label: 'Mặt sân', kind: 'floor', z0: 210, y0: -1.5, z1: 132, y1: -1.5, halfThick: 1.5, mu: 0.38, restitution: 0.14 },
    // Nêm đáy phẳng cách sân 0.5 / 1.0 mm (KHÔNG xuyên sân Y=0!), đồng bộ 100% profileZY 3D
    {
      id: 'mouth_bevel',
      label: `Mũi vát nêm (đáy Y=${impOpts.wedgeClearanceMm.toFixed(1)} mm)`,
      kind: 'ramp',
      z0: wedgeSpec.topSegments[1].z0,
      y0: wedgeSpec.topSegments[1].y0 - 0.25,
      z1: wedgeSpec.topSegments[1].z1,
      y1: wedgeSpec.topSegments[1].y1 - 0.25,
      halfThick: 0.25,
      mu: 0.42,
      restitution: 0.05,
    },
    {
      id: 'mouth_floor',
      label: 'Mặt phẳng đầu vào nêm',
      kind: 'floor',
      z0: wedgeSpec.topSegments[2].z0,
      y0: wedgeSpec.topSegments[2].y0 - 0.25,
      z1: wedgeSpec.topSegments[2].z1,
      y1: wedgeSpec.topSegments[2].y1 - 0.25,
      halfThick: 0.25,
      mu: 0.42,
      restitution: 0.05,
    },
    {
      id: 'scoop_0',
      label: `Máng nêm dốc ${wedgeSpec.scoopSlopeDeg.toFixed(1)}°`,
      kind: 'scoop',
      z0: wedgeSpec.topSegments[3].z0,
      y0: wedgeSpec.topSegments[3].y0 - 0.25,
      z1: wedgeSpec.topSegments[3].z1,
      y1: wedgeSpec.topSegments[3].y1 - 0.25,
      halfThick: 0.25,
      mu: 0.40,
      restitution: 0.04,
    },
    // Vách lưng giữa khe 2 cánh chẻ đôi
    {
      id: 'pickup_back_wall',
      label: 'Vách lưng giữa khe cánh',
      kind: 'wall',
      z0: bsloZ + backWallOff * cfg.elevNZ,
      y0: bsloY + backWallOff * cfg.elevNY - 14,
      z1: bshiZ + backWallOff * cfg.elevNZ,
      y1: bshiY + backWallOff * cfg.elevNY - 4,
      halfThick: 1.2,
      mu: 0.10,
      restitution: 0.05,
    },
    // Lá PET 0.15 mm THẬT từ Y=14 tới Y=38 tại Z=64 (ngàm trên Y=38, uốn cong -Z khi bóng qua!)
    {
      id: 'anti_rollback',
      label: 'Lá PET 0.15 mm (Y14→38, Z64)',
      kind: 'flap',
      z0: M3_IMP_CONST.petZ,
      y0: M3_IMP_CONST.petBotY,
      z1: M3_IMP_CONST.petZ,
      y1: M3_IMP_CONST.petTopY,
      halfThick: M3_IMP_CONST.petThickMm / 2,
      mu: 0.12,
      restitution: 0.04,
      oneWayNormal: { nz: -1, ny: 0 },
    },
    // Miệng loe dẫn trước
    {
      id: 'elev_guide_flare',
      label: 'Miệng loe ray trước',
      kind: 'guide',
      z0: gBotZ + 8,
      y0: gBotY - 8,
      z1: gBotZ,
      y1: gBotY,
      halfThick: 1.2,
      mu: 0.11,
      restitution: 0.05,
    },
    // Ray chắn trước kéo dài từ s=60 mm lên sát BSHI
    {
      id: 'elev_front_guide',
      label: 'Ray chắn trước (s=60→269 mm)',
      kind: 'guide',
      z0: gBotZ,
      y0: gBotY,
      z1: bshiZ + gNorm * cfg.elevNZ,
      y1: bshiY + gNorm * cfg.elevNY,
      halfThick: 1.2,
      mu: 0.11,
      restitution: 0.05,
    },
    // Vách hứng đỉnh
    {
      id: 'crest_catch_wall',
      label: 'Vách dẫn đỉnh sang U',
      kind: 'wall',
      z0: bshiZ + 56,
      y0: 369 + cfg.upperDropY - 34,
      z1: bshiZ + 56,
      y1: 369 + cfg.upperDropY + 28,
      halfThick: 1.5,
      mu: 0.11,
      restitution: 0.05,
    },
    // Lược tách quả + cầu đỉnh 2 đoạn tiếp tuyến
    {
      id: 'crest_comb_1',
      label: 'Lược tách quả & cầu đỉnh #1',
      kind: 'comb',
      z0: 57,
      y0: crestBotY - 1.25 - 0.15,
      z1: brMidZ,
      y1: brMidY - 1.25,
      halfThick: 1.25,
      mu: 0.11,
      restitution: 0.05,
    },
    {
      id: 'crest_bridge_2',
      label: 'Cầu chuyển đỉnh #2 → máng U',
      kind: 'bridge',
      z0: brMidZ,
      y0: brMidY - 1.25,
      z1: uStartZ,
      y1: uStartY - 1.25,
      halfThick: 1.25,
      mu: 0.11,
      restitution: 0.05,
    },
    // Máng U dốc 9°
    {
      id: 'u_trough',
      label: 'Máng U 9°',
      kind: 'u_trough',
      z0: uStartZ,
      y0: uStartY - 1.5,
      z1: uEndZ,
      y1: uEndY - 1.5,
      halfThick: 1.5,
      mu: 0.14,
      restitution: 0.08,
    },
    // Sàn sau an toàn
    { id: 'floor_back', label: 'Mặt sân sau', kind: 'floor', z0: 34, y0: -1.5, z1: -120, y1: -1.5, halfThick: 1.5, mu: 0.45, restitution: 0.2 },
  ];

  // HAI RULO ĐỀU DẪN ĐỘNG THẬT TỪ 1× TT M3 (đai phụ mặt phẳng +X=93 né GT2-290 tại X=-83.5!)
  const rollers: M3RollerDef[] = [
    {
      id: 'front_roller',
      label: `Rulo trước Ø60 (ống Ø6/4 ${impOpts.tubeMaterial === 'alu' ? 'nhôm' : 'thép'} · ${frontMass.totalMovingMassG} g)`,
      z: M3_IMP_CONST.frontRollerZ,
      baseY: M3_IMP_CONST.frontRollerBaseY,
      radius: M3_IMP_CONST.frontRollerR,
      maxLiftMm: M3_IMP_CONST.frontMaxLiftMm, // 10 mm
      springK_Npmm: 0.025,
      maxFoamCompressionMm: 4.5,
      driven: true,
      omegaRatioToM3: 16 / 40,
      mu: 0.98,
    },
    {
      id: 'assist_roller',
      label: `Rulo phụ Ø32 (ống Ø5/3 ${impOpts.tubeMaterial === 'alu' ? 'nhôm' : 'thép'} · ${ratioSpec.label})`,
      z: M3_IMP_CONST.assistRollerZ,
      baseY: M3_IMP_CONST.assistRollerBaseY,
      radius: M3_IMP_CONST.assistRollerR,
      maxLiftMm: M3_IMP_CONST.assistMaxLiftMm, // 14 mm
      springK_Npmm: 0.025,
      maxFoamCompressionMm: 3.5,
      driven: true,
      omegaRatioToM3: ratioSpec.assistOmegaRatioToM3,
      mu: 0.98,
    },
  ];

  const improvedTeeth = [0, 61, 122, 183, 244] as const;
  return {
    variant: 'improved',
    improvedOpts: impOpts,
    name: `M3 Cải tiến (nêm ${impOpts.wedgeClearanceMm} mm · ${ratioSpec.label})`,
    shortNote: `Nêm đáy phẳng Y=${impOpts.wedgeClearanceMm} mm, PET 0.15 mm Y14→38 Z64, rãnh thật Ø6(+10)/Ø5(+14), đai phụ ${ratioSpec.targetBeltCode} bên +X=93 có tăng đai 2 trục, cân bằng nối tiếp.`,
    beltLength: cfg.beltLength,
    beltTeeth: cfg.beltTeeth,
    centerDistMm: cfg.centerDistMm,
    bsloZ,
    bsloY,
    bshiZ,
    bshiY,
    pulleyR: rp,
    elevTZ: cfg.elevTZ,
    elevTY: cfg.elevTY,
    elevNZ: cfg.elevNZ,
    elevNY: cfg.elevNY,
    elevLen: cfg.elevLen,
    elevTiltDeg: cfg.elevTiltDeg,
    paddleTeeth: improvedTeeth,
    paddleOffsetsMm: improvedTeeth.map((t) => t * 2),
    paddleProfile: [
      { n0: 1.5, t0: -1.5, n1: 30.5, t1: -3.5, halfThick: 1.5 },
      { n0: 30.5, t0: -3.5, n1: 31.8, t1: 4.5, halfThick: 1.3 },
    ],
    paddleMu: 0.22,
    segments,
    rollers,
    spawnZ: 156,
    spawnY: 20.0,
    targetUZ: 10,
    targetUMaxY: uStartY + 45,
    targetUMinY: uStartY - 25,
    dimensions: [
      { label: 'Nêm đáy phẳng', value: `Y=${impOpts.wedgeClearanceMm.toFixed(1)} mm · Z132→34`, note: `Mũi 0.5 mm, dốc ${wedgeSpec.frontSlopeDeg.toFixed(1)}° / ${wedgeSpec.scoopSlopeDeg.toFixed(1)}°` },
      { label: 'Lá PET 0.15 mm', value: 'Y14→38 · Z64 · L=24 mm', note: 'Uốn cong −Z bảo toàn cung, ngàm trên Y38' },
      { label: 'Rãnh trượt thực', value: 'Ø6.30×10 / Ø5.30×14 mm', note: 'Ổ 606ZZ/625ZZ, cữ chặn trên/dưới + vòng chặn' },
      { label: 'Đai phụ bên +X=93', value: `${ratioSpec.label} · ${ratioSpec.targetBeltCode}`, note: 'Tăng đai lưng Ø10 Z91.5 né GT2-290 (X−83.5)' },
      { label: 'Trục ống đầu đặc', value: `Ø6/4 (${frontMass.totalMovingMassG}g) · Ø5/3 (${assistMass.totalMovingMassG}g)`, note: `Giảm ${frontMass.massSavedPct}% / ${assistMass.massSavedPct}% so với đặc` },
      { label: 'Số cánh GT2-610', value: '5 cánh L (61 răng = 122 mm)', note: 'Kẹp mặt răng ngoài, KHÔNG cắt lõi sợi' },
    ],
    limitations: [
      `Trọng lượng rulo trước (${frontMass.weightN.toFixed(2)} N) + lực căng đai dọc Y gấp ~30–40× bóng bàn (0.0265 N): cần lò xo treo bù trọng lượng âm (preload < 0) để giữ lực ép ròng 0.06–0.12 N; nếu không bù, bóng sẽ bị đè cứng ở cửa thu.`,
      'Nếu kẹp cứng PET 0.15 mm dạng dầm công-xôn, lực uốn 10 mm là ~0.065 N (2.45× trọng lượng bóng) — thực tế nên dán bản lề băng keo mỏng phía trên Y=38.',
      'Đai 32T/16T dùng GT2-156 dư dây (+7.5..+12.4 mm), còn trên GT2-150 ở nhún cực đại (10,14) puly tăng đai chỉ còn cách nhánh trên ~0.94 mm (< 1.5 mm). 38T/16T + GT2-156 an toàn hơn (+3.39 mm).',
      'Mô hình 2D chưa xét lệch ngang ma sát thành phễu X; bản thử 9 bóng trên 3D Studio có xét kẹp phễu X + va chạm cặp bóng nhưng vẫn là mô hình xấp xỉ penalty spring-damper.',
      'Hệ số ma sát mút (μ ≈ 0.98) và độ cứng mút thật (k_foam ≈ 0.085–0.12 N/mm) cần đo cân chỉnh trên mẫu thực tế.',
    ],
  };
}

// =============================================================================
// ĐỘNG HỌC CÁNH TRÊN ĐAI GT2-610 (cùng toán học với f1FullKinematics.ts)
// =============================================================================

export function evalM3PaddlePose(
  geom: M3GeometryDef,
  sRaw: number,
  beltSpeedMmS: number,
  index: number
): M3PaddlePose {
  const L = geom.beltLength;
  const s = ((sRaw % L) + L) % L;
  const rp = geom.pulleyR;
  const semi = Math.PI * rp; // ~36 mm
  const { bsloZ, bsloY, bshiZ, bshiY, elevTZ, elevTY, elevNZ, elevNY, elevLen } = geom;

  // 4 đoạn giống f1FullKinematics:
  // [0, elevLen]: nhánh trước đi lên (BSLO -> BSHI)
  // [elevLen, elevLen + semi]: cung đỉnh quanh BSHI (góc từ elevN -> backN)
  // [elevLen + semi, 2*elevLen + semi]: nhánh sau đi xuống (BSHI -> BSLO)
  // [2*elevLen + semi, L]: cung đáy quanh BSLO
  const nBackZ = -elevNZ;
  const nBackY = -elevNY;
  const frontAngle = Math.atan2(elevNY, elevNZ);
  const backAngle = Math.atan2(nBackY, nBackZ);

  if (s < elevLen) {
    const f = s / elevLen;
    return {
      index,
      s,
      z: bsloZ + f * (bshiZ - bsloZ) + rp * elevNZ,
      y: bsloY + f * (bshiY - bsloY) + rp * elevNY,
      nz: elevNZ,
      ny: elevNY,
      tz: elevTZ,
      ty: elevTY,
      vz: beltSpeedMmS * elevTZ,
      vy: beltSpeedMmS * elevTY,
    };
  }
  if (s < elevLen + semi) {
    const u = (s - elevLen) / semi;
    // đi ngược chiều kim đồng hồ từ frontAngle -> frontAngle + PI (vượt qua đỉnh +Y)
    const ang = frontAngle + u * Math.PI;
    const nz = Math.cos(ang);
    const ny = Math.sin(ang);
    const tz = -ny;
    const ty = nz;
    void backAngle;
    return {
      index,
      s,
      z: bshiZ + rp * nz,
      y: bshiY + rp * ny,
      nz,
      ny,
      tz,
      ty,
      vz: beltSpeedMmS * tz,
      vy: beltSpeedMmS * ty,
    };
  }
  if (s < 2 * elevLen + semi) {
    const f = (s - elevLen - semi) / elevLen;
    return {
      index,
      s,
      z: bshiZ + f * (bsloZ - bshiZ) + rp * nBackZ,
      y: bshiY + f * (bsloY - bshiY) + rp * nBackY,
      nz: nBackZ,
      ny: nBackY,
      tz: -elevTZ,
      ty: -elevTY,
      vz: beltSpeedMmS * -elevTZ,
      vy: beltSpeedMmS * -elevTY,
    };
  }
  const u = (s - 2 * elevLen - semi) / Math.max(1e-6, L - (2 * elevLen + semi));
  const ang = backAngle + u * Math.PI;
  const nz = Math.cos(ang);
  const ny = Math.sin(ang);
  const tz = -ny;
  const ty = nz;
  return {
    index,
    s,
    z: bsloZ + rp * nz,
    y: bsloY + rp * ny,
    nz,
    ny,
    tz,
    ty,
    vz: beltSpeedMmS * tz,
    vy: beltSpeedMmS * ty,
  };
}

// =============================================================================
// KHỞI TẠO & BƯỚC TÍCH PHÂN VẬT LÝ 2D
// =============================================================================

export function createM3SimState(
  variant: M3Variant,
  opts?: {
    m3Rpm?: number;
    ballDiameterMm?: number;
    initialPhaseMm?: number;
    improvedOpts?: Partial<M3ImprovedOptions>;
  }
): M3SimState {
  const impOpts = variant === 'improved' ? { ...DEFAULT_M3_IMPROVED_OPTS, ...opts?.improvedOpts } : undefined;
  const geom = getM3Geometry(variant, impOpts);
  const m3Rpm = opts?.m3Rpm ?? 90;
  const ballDiameterMm = opts?.ballDiameterMm ?? 40.0;
  const ballRadiusMm = ballDiameterMm / 2;
  const beltS = opts?.initialPhaseMm ?? 0;
  const beltV = 1.2 * m3Rpm;

  return {
    t: 0,
    variant,
    improvedOpts: impOpts,
    m3Rpm,
    ballDiameterMm,
    ballRadiusMm,
    beltS,
    z: geom.spawnZ,
    y: ballRadiusMm + 0.05,
    vz: -80,
    vy: 0,
    omegaX: -80 / ballRadiusMm,
    thetaX: 0,
    petAngleRad: 0,
    petAngularVelRadS: 0,
    outcome: 'RUNNING',
    outcomeTime: null,
    outcomeReason: '',
    maxPenMm: 0,
    maxYReached: ballRadiusMm,
    minZReached: geom.spawnZ,
    rollerContactTime: 0,
    paddleContactTime: 0,
    stallAccumTime: 0,
    flapClosed: {},
    contacts: [],
    rollers: geom.rollers.map((r) => ({
      id: r.id,
      liftMm: 0,
      foamCompMm: 0,
      angleRad: 0,
      omegaRadS: r.driven ? (m3Rpm * 2 * Math.PI * r.omegaRatioToM3) / 60 : 0,
      activeContact: false,
    })),
    paddles: geom.paddleOffsetsMm.map((off, idx) =>
      evalM3PaddlePose(geom, beltS + off, beltV, idx)
    ),
  };
}

/** Tính điểm gần nhất trên đoạn thẳng (z0,y0)-(z1,y1) tới (pz,py) */
function closestPointOnSeg(
  pz: number,
  py: number,
  z0: number,
  y0: number,
  z1: number,
  y1: number
): { cz: number; cy: number; t: number } {
  const dz = z1 - z0;
  const dy = y1 - y0;
  const len2 = dz * dz + dy * dy;
  if (len2 < 1e-12) return { cz: z0, cy: y0, t: 0 };
  const t = Math.max(0, Math.min(1, ((pz - z0) * dz + (py - y0) * dy) / len2));
  return { cz: z0 + t * dz, cy: y0 + t * dy, t };
}

/**
 * Tích phân dt giây (chia thành nhiều sub-step nhỏ ≤ 0.00025 s để va chạm ổn định).
 */
export function stepM3Sim(state: M3SimState, dt: number): void {
  if (state.outcome !== 'RUNNING' || dt <= 0) return;
  const geom = getM3Geometry(state.variant, state.improvedOpts);
  const subSteps = Math.max(1, Math.ceil(dt / DEFAULT_SUB_DT));
  const h = dt / subSteps;
  const beltV = 1.2 * state.m3Rpm;
  const R = state.ballRadiusMm;
  const R_m = R / 1000;
  const m = BALL_MASS_KG;
  const invI = 1.5 / (m * R_m * R_m);

  const kContact_Npmm = 0.85;
  const omegaN = Math.sqrt((kContact_Npmm * 1000) / m);
  const cNormDamp = 2 * 0.72 * omegaN;

  // Khối lượng cụm di động (chỉ dùng cho biến thể improved)
  const impOpts = state.improvedOpts ?? DEFAULT_M3_IMPROVED_OPTS;
  const massCache =
    state.variant === 'improved'
      ? {
          front: computeRollerMassBreakdown('front', impOpts.tubeMaterial, impOpts.secondaryRatio),
          assist: computeRollerMassBreakdown('assist', impOpts.tubeMaterial, impOpts.secondaryRatio),
        }
      : null;

  for (let step = 0; step < subSteps; step++) {
    state.t += h;
    state.beltS = (state.beltS + beltV * h) % geom.beltLength;

    let az = 0;
    let ay = GRAVITY_MM_S2;
    let alphaX = 0;
    const contacts: M3ContactEvent[] = [];

    const applyContact = (
      sourceId: string,
      sourceKind: 'segment' | 'roller' | 'paddle',
      cz: number,
      cy: number,
      nz: number,
      ny: number,
      pen: number,
      vsz: number,
      vsy: number,
      mu: number,
      kOverride_Npmm?: number,
      dampScale = 1.0
    ) => {
      if (pen <= 0) return;
      const rbz = -nz * R;
      const rby = -ny * R;
      const vbz = state.vz + state.omegaX * rby;
      const vby = state.vy - state.omegaX * rbz;
      const vrelZ = vbz - vsz;
      const vrelY = vby - vsy;
      const vn = vrelZ * nz + vrelY * ny;

      const kUse = kOverride_Npmm ?? kContact_Npmm;
      const wUse = Math.sqrt((kUse * 1000) / m);
      const aSpring = (kUse * pen * 1000) / m;
      const aDamp = -2 * 0.72 * dampScale * wUse * vn;
      const an = Math.max(0, aSpring + aDamp);
      const fnN = (an * m) / 1000;

      az += an * nz;
      ay += an * ny;

      const tz = -ny;
      const ty = nz;
      const vt = vrelZ * tz + vrelY * ty;

      const atMaxCoulomb = mu * an;
      const atNoFlip = (0.45 * Math.abs(vt)) / (2.5 * h);
      const atMag = Math.min(atMaxCoulomb, atNoFlip);
      const at = vt === 0 ? 0 : -Math.sign(vt) * atMag;
      const ftN = (at * m) / 1000;

      az += at * tz;
      ay += at * ty;

      const ftz = ftN * tz;
      const fty = ftN * ty;
      const torqueNm = (rby * ftz - rbz * fty) / 1000;
      alphaX += torqueNm * invI;

      if (pen > state.maxPenMm && sourceKind !== 'roller') {
        state.maxPenMm = pen;
      }
      contacts.push({ sourceId, sourceKind, z: cz, y: cy, nz, ny, fnN, ftN, penMm: pen });
    };

    // 1) Tiếp xúc với các đoạn tĩnh & lá PET 0.15 mm
    for (const seg of geom.segments) {
      if (seg.oneWayNormal) {
        if (state.variant === 'improved') {
          // Lá PET 0.15 mm uốn cong liên tục bảo toàn cung L=24 mm (chặn ngược +Z, uốn -Z khi bóng đi qua)
          const targetOpenAngle = (() => {
            const zTop = M3_IMP_CONST.petZ;
            const yTop = M3_IMP_CONST.petTopY;
            const yBot = M3_IMP_CONST.petBotY;
            if (state.y + R < yBot - 2 || state.y - R > yTop) return 0;
            // Nếu bóng còn ở phía trước (+Z) và xuyên qua mặt phẳng Z=64 -> đẩy lá xoay -Z
            if (state.z >= zTop - R - 2 && state.z <= zTop + R + 1) {
              const dyHit = Math.max(4, Math.min(M3_IMP_CONST.petLengthMm, yTop - (state.y - R * 0.45)));
              const reqSin = Math.max(0, Math.min(0.98, (zTop + R - state.z) / dyHit));
              return Math.min(1.48, Math.asin(reqSin));
            }
            return 0;
          })();
          if (targetOpenAngle > state.petAngleRad) {
            state.petAngleRad += (targetOpenAngle - state.petAngleRad) * Math.min(1, h * 180);
            state.petAngularVelRadS = (targetOpenAngle - state.petAngleRad) / Math.max(1e-5, h);
          } else {
            // Đàn hồi nhẹ hồi vị về 0 khi bóng đã đi qua
            state.petAngularVelRadS += (-48 * state.petAngleRad - 9.5 * state.petAngularVelRadS) * h;
            state.petAngleRad = Math.max(-0.04, Math.min(1.48, state.petAngleRad + state.petAngularVelRadS * h));
          }
          const zBack = seg.z0 - R - 0.5;
          if (state.z < zBack) state.flapClosed[seg.id] = true;
          const pts = evalPetFlapCurve(state.petAngleRad, 5, 'cantilever');
          if (state.flapClosed[seg.id] && state.petAngleRad < 0.12) {
            // Chặn lăn ngược +Z khi lá đã hồi về vị trí thẳng đứng
            for (let k = 0; k < pts.length - 1; k++) {
              const { cz, cy } = closestPointOnSeg(state.z, state.y, pts[k].z, pts[k].y, pts[k + 1].z, pts[k + 1].y);
              const effR = R + seg.halfThick;
              if (state.z < cz && Math.abs(state.y - cy) < R * 0.85) {
                const pen = state.z + effR - cz;
                if (pen > 0) {
                  applyContact(seg.id, 'segment', cz, cy, -1, 0, pen, 0, 0, seg.mu, 0.35, 1.1);
                  break;
                }
              }
            }
          }
          continue;
        }
        // Bản original: giữ nguyên tuyệt đối
        const zBack = seg.z0 - R - 0.5;
        if (state.z < zBack) {
          state.flapClosed[seg.id] = true;
        }
        if (!state.flapClosed[seg.id]) continue;
        const { cz, cy } = closestPointOnSeg(state.z, state.y, seg.z0, seg.y0, seg.z1, seg.y1);
        const effR = R + seg.halfThick;
        const pen = state.z + effR - seg.z0;
        if (pen > 0 && state.y >= seg.y0 - R * 0.6 && state.y <= seg.y1 + R * 0.6) {
          applyContact(seg.id, 'segment', cz, cy, seg.oneWayNormal.nz, seg.oneWayNormal.ny, pen, 0, 0, seg.mu, 0.35, 1.1);
        }
        continue;
      }
      const { cz, cy } = closestPointOnSeg(state.z, state.y, seg.z0, seg.y0, seg.z1, seg.y1);
      const dz = state.z - cz;
      const dy = state.y - cy;
      const dist = Math.hypot(dz, dy);
      const effR = R + seg.halfThick;
      if (dist < effR && dist > 1e-6) {
        const nz = dz / dist;
        const ny = dy / dist;
        applyContact(seg.id, 'segment', cz, cy, nz, ny, effR - dist, 0, 0, seg.mu);
      }
    }

    // 2) Tiếp xúc với các rulo
    let touchedRoller = false;
    const frontLiftPrev = state.rollers[0]?.liftMm ?? 0;
    const assistLiftPrev = state.rollers[1]?.liftMm ?? 0;
    for (let ri = 0; ri < geom.rollers.length; ri++) {
      const rdef = geom.rollers[ri];
      const rstate = state.rollers[ri];
      rstate.activeContact = false;

      if (rdef.driven) {
        rstate.omegaRadS = (state.m3Rpm * 2 * Math.PI * rdef.omegaRatioToM3) / 60;
      } else {
        rstate.omegaRadS *= Math.exp(-h * 3.5);
      }

      const baseDz = state.z - rdef.z;
      const baseDy = state.y - rdef.baseY;
      const reqDist = R + rdef.radius;
      let targetLift = 0;
      let foamComp = 0;
      let eqRes: SeriesEquilibriumResult | null = null;
      const rawOverlap =
        Math.abs(baseDz) < reqDist && baseDy < 0
          ? Math.max(0, state.y + Math.sqrt(Math.max(0, reqDist * reqDist - baseDz * baseDz)) - rdef.baseY)
          : 0;

      if (state.variant === 'improved' && massCache) {
        // Cân bằng NỐI TIẾP thật: (trọng lượng cụm di động + lực căng đai dọc Y + lò xo treo/ép) = F_foam!
        const role = rdef.id === 'front_roller' ? 'front' : 'assist';
        const weightDownN = role === 'front' ? massCache.front.weightN : massCache.assist.weightN;
        const beltPull = computeBeltVerticalPullN(
          role,
          impOpts.secondaryRatio,
          frontLiftPrev,
          assistLiftPrev,
          impOpts.beltTensionPerStrandN
        );
        // Lò xo treo bù trọng lượng + lực đai nền để lực ép ròng lên bóng 2.7 g còn ~0.042 N (tránh đè bẹp bóng!)
        const targetNetPreloadN = role === 'front' ? 0.045 : 0.036;
        const springPreloadDownN = targetNetPreloadN - (weightDownN + beltPull.fyDownN);
        eqRes = solveRollerSeriesEquilibrium({
          totalOverlapMm: rawOverlap,
          maxLiftMm: rdef.maxLiftMm,
          weightDownN,
          beltDownN: beltPull.fyDownN,
          kSpringTotalNpmm: rdef.springK_Npmm,
          springPreloadDownN,
          kFoamNpmm: 0.085,
          maxFoamCompMm: rdef.maxFoamCompressionMm,
        });
        targetLift = eqRes.liftMm;
        foamComp = eqRes.foamCompMm;
        rstate.gravityN = eqRes.gravityDownN;
        rstate.beltDownN = eqRes.beltDownN;
        rstate.springN = eqRes.springForceN;
        rstate.carrierTotalDownN = eqRes.carrierTotalDownN;
        rstate.foamN = eqRes.foamForceN;
        rstate.eqForceN = eqRes.equilibriumForceN;
        rstate.balanceErrorN = eqRes.balanceErrorN;
        rstate.regime = eqRes.regime;
      } else if (rawOverlap > 0) {
        // Giữ nguyên tuyệt đối bản 'original'
        const preloadN = rdef.driven ? 0.038 : 0.025;
        const kFoam_Npmm = 0.085;
        const approxSpringN = rdef.springK_Npmm * Math.min(rdef.maxLiftMm, rawOverlap) + preloadN;
        const eqFoamComp = Math.min(rdef.maxFoamCompressionMm, approxSpringN / kFoam_Npmm, rawOverlap * 0.65);
        targetLift = Math.max(0, Math.min(rdef.maxLiftMm, rawOverlap - eqFoamComp));
        foamComp = Math.max(0, rawOverlap - targetLift);
      }

      const liftAlpha = Math.min(1, h * 180);
      rstate.liftMm += (targetLift - rstate.liftMm) * liftAlpha;
      rstate.foamCompMm = foamComp;

      const curRY = rdef.baseY + rstate.liftMm;
      const dz = state.z - rdef.z;
      const dy = state.y - curRY;
      const dist = Math.hypot(dz, dy);

      if (dist < reqDist && dist > 1e-6) {
        const nz = dz / dist;
        const ny = dy / dist;
        const pen = reqDist - dist;
        touchedRoller = true;
        rstate.activeContact = true;

        const vsz = rstate.omegaRadS * (ny * rdef.radius);
        const vsy = -rstate.omegaRadS * (nz * rdef.radius);

        let totalRollerN: number;
        if (state.variant === 'improved' && eqRes) {
          // DÙNG ĐÚNG 1 LỰC CÂN BẰNG NỐI TIẾP eqForceN (KHÔNG CỘNG lò xo + mút!)
          totalRollerN = Math.max(0.02, eqRes.equilibriumForceN);
        } else {
          const springForceN = rdef.springK_Npmm * (rstate.liftMm + 0.8);
          const foamForceN = Math.min(rdef.maxFoamCompressionMm, pen) * 0.085;
          totalRollerN = rdef.driven ? springForceN + foamForceN : springForceN * 0.85 + foamForceN * 0.6;
        }
        const kEff = Math.min(0.45, Math.max(0.05, totalRollerN / Math.max(0.4, pen)));

        if (!rdef.driven) {
          const rbz = -nz * R;
          const rby = -ny * R;
          const vbz = state.vz + state.omegaX * rby;
          const vby = state.vy - state.omegaX * rbz;
          const tz = -ny;
          const ty = nz;
          const vBallT = vbz * tz + vby * ty;
          const vSurfT = vsz * tz + vsy * ty;
          rstate.omegaRadS += ((vBallT - vSurfT) / Math.max(1, rdef.radius)) * Math.min(1, h * 35);
          applyContact(rdef.id, 'roller', rdef.z + nz * rdef.radius, curRY + ny * rdef.radius, nz, ny, pen, vsz, vsy, rdef.mu, kEff, 0.9);
        } else {
          applyContact(rdef.id, 'roller', rdef.z + nz * rdef.radius, curRY + ny * rdef.radius, nz, ny, pen, vsz, vsy, rdef.mu, kEff, 0.85);
        }
      }
      rstate.angleRad += rstate.omegaRadS * h;
    }
    if (touchedRoller) state.rollerContactTime += h;

    // 3) Tiếp xúc với các cánh quay trên dây đai GT2-610
    let touchedPaddle = false;
    for (let i = 0; i < geom.paddleOffsetsMm.length; i++) {
      const p = evalM3PaddlePose(geom, state.beltS + geom.paddleOffsetsMm[i], beltV, i);
      state.paddles[i] = p;

      for (const seg of geom.paddleProfile) {
        const z0 = p.z + seg.n0 * p.nz + seg.t0 * p.tz;
        const y0 = p.y + seg.n0 * p.ny + seg.t0 * p.ty;
        const z1 = p.z + seg.n1 * p.nz + seg.t1 * p.tz;
        const y1 = p.y + seg.n1 * p.ny + seg.t1 * p.ty;
        const { cz, cy } = closestPointOnSeg(state.z, state.y, z0, y0, z1, y1);
        const dz = state.z - cz;
        const dy = state.y - cy;
        const dist = Math.hypot(dz, dy);
        const effR = R + seg.halfThick;
        if (dist < effR && dist > 1e-6) {
          touchedPaddle = true;
          const nz = dz / dist;
          const ny = dy / dist;
          // Trên cung tròn puly, vận tốc điểm xa hơn có thành phần quay!
          const distFromAxis = Math.hypot(cz - geom.bsloZ, cy - geom.bsloY);
          const distFromTop = Math.hypot(cz - geom.bshiZ, cy - geom.bshiY);
          let vsz = p.vz;
          let vsy = p.vy;
          if (p.s >= geom.elevLen && p.s < geom.elevLen + Math.PI * geom.pulleyR) {
            // Đang quay quanh BSHI với ω = -beltV / rp
            const omP = -beltV / geom.pulleyR;
            vsz = omP * (cy - geom.bshiY);
            vsy = -omP * (cz - geom.bshiZ);
          } else if (p.s >= 2 * geom.elevLen + Math.PI * geom.pulleyR) {
            // Đang quay quanh BSLO với ω = -beltV / rp
            const omP = -beltV / geom.pulleyR;
            vsz = omP * (cy - geom.bsloY);
            vsy = -omP * (cz - geom.bsloZ);
          }
          void distFromAxis;
          void distFromTop;
          applyContact(`paddle_${i}`, 'paddle', cz, cy, nz, ny, effR - dist, vsz, vsy, geom.paddleMu, 0.72, 1.0);
        }
      }
    }
    if (touchedPaddle) state.paddleContactTime += h;

    // 4) Tích phân vận tốc & vị trí (semi-implicit Euler + kẹp cản không khí nhẹ)
    void cNormDamp;
    const dampAir = Math.exp(-h * 0.25);
    state.vz = (state.vz + az * h) * dampAir;
    state.vy = (state.vy + ay * h) * dampAir;
    state.omegaX = (state.omegaX + alphaX * h) * Math.exp(-h * 0.45);

    // Kẹp tốc độ phi vật lý nếu penalty bật quá mạnh (an toàn số học)
    const maxV = 1200;
    const vMag = Math.hypot(state.vz, state.vy);
    if (vMag > maxV) {
      state.vz *= maxV / vMag;
      state.vy *= maxV / vMag;
    }

    state.z += state.vz * h;
    state.y += state.vy * h;
    state.thetaX += state.omegaX * h;

    state.maxYReached = Math.max(state.maxYReached, state.y);
    state.minZReached = Math.min(state.minZReached, state.z);
    state.contacts = contacts;

    // 5) Phát hiện trạng thái kết thúc TRUNG THỰC (KHÔNG gán sẵn PASS!)
    if (
      state.z <= geom.targetUZ &&
      state.y >= geom.targetUMinY &&
      state.y <= geom.targetUMaxY
    ) {
      state.outcome = 'REACHED_U';
      state.outcomeTime = state.t;
      state.outcomeReason = `Sang máng U tại t=${state.t.toFixed(2)}s (Y=${state.y.toFixed(1)}, Z=${state.z.toFixed(1)})`;
      return;
    }

    if (state.z > geom.spawnZ + 35) {
      state.outcome = 'ROLLED_BACK';
      state.outcomeTime = state.t;
      state.outcomeReason = `Lăn ngược ra khỏi miệng thu (Z=${state.z.toFixed(1)} mm)`;
      return;
    }

    if (state.y < 14 && state.z < 52) {
      state.outcome = 'DROPPED_GAP';
      state.outcomeTime = state.t;
      state.outcomeReason = `Rơi hụt dưới gầm chân thang (Z=${state.z.toFixed(1)}, Y=${state.y.toFixed(1)} mm)`;
      return;
    }

    if (state.y > 260 && state.y < 290 && state.z < 22) {
      state.outcome = 'DROPPED_GAP';
      state.outcomeTime = state.t;
      state.outcomeReason = `Rơi khỏi đỉnh/thang sau (Z=${state.z.toFixed(1)}, Y=${state.y.toFixed(1)} mm)`;
      return;
    }

    // Kiểm tra đứng yên quá lâu ở cửa thu hoặc trên đỉnh
    const speed = Math.hypot(state.vz, state.vy);
    if (speed < 6 && state.t > 0.35) {
      state.stallAccumTime += h;
      if (state.stallAccumTime > 1.5) {
        if (state.y > 280) {
          state.outcome = 'JAMMED_CREST';
          state.outcomeTime = state.t;
          state.outcomeReason = `Kẹt tại đỉnh/cầu chuyển (Z=${state.z.toFixed(1)}, Y=${state.y.toFixed(1)} mm)`;
        } else {
          state.outcome = 'STALLED_INTAKE';
          state.outcomeTime = state.t;
          state.outcomeReason = `Chết lực/dừng tại cửa thu (Z=${state.z.toFixed(1)}, Y=${state.y.toFixed(1)} mm)`;
        }
        return;
      }
    } else {
      state.stallAccumTime = Math.max(0, state.stallAccumTime - h * 2);
    }

    if (state.t >= 7.5) {
      state.outcome = 'TIMEOUT';
      state.outcomeTime = state.t;
      state.outcomeReason = `Hết 7.5s chưa tới máng U (Z=${state.z.toFixed(1)}, Y=${state.y.toFixed(1)} mm)`;
      return;
    }
  }
}

// =============================================================================
// CHẠY QUÉT ĐA PHA × 3 ĐƯỜNG KÍNH (39.5 / 40.0 / 40.5 mm)
// =============================================================================

export const M3_TEST_DIAMETERS = [39.5, 40.0, 40.5] as const;

export function runM3PhysicsSweep(
  variant: M3Variant,
  opts?: { m3Rpm?: number; phaseCount?: number; improvedOpts?: Partial<M3ImprovedOptions> }
): M3SweepSummary {
  const impOpts = variant === 'improved' ? { ...DEFAULT_M3_IMPROVED_OPTS, ...opts?.improvedOpts } : undefined;
  const geom = getM3Geometry(variant, impOpts);
  const m3Rpm = opts?.m3Rpm ?? 90;
  const phaseCount = opts?.phaseCount ?? 8;
  // Quét đủ 1 bước cánh chính (122 mm cho improved 5 cánh, 61/62 -> 122 mm cho original)
  const pitchMm = 122;
  const cases: M3SweepCaseResult[] = [];
  const byDiameter: Record<string, { total: number; reachedU: number; failures: number }> = {};

  let reachedU = 0;
  let stalledIntake = 0;
  let rolledBack = 0;
  let droppedGap = 0;
  let jammedCrest = 0;
  let timeout = 0;

  for (const d of M3_TEST_DIAMETERS) {
    const key = d.toFixed(1);
    byDiameter[key] = { total: 0, reachedU: 0, failures: 0 };
    for (let pi = 0; pi < phaseCount; pi++) {
      const phaseRatio = pi / phaseCount;
      const phaseMm = phaseRatio * pitchMm;
      const st = createM3SimState(variant, {
        m3Rpm,
        ballDiameterMm: d,
        initialPhaseMm: phaseMm,
        improvedOpts: impOpts,
      });
      // Step by 0.01s frames until finished
      while (st.outcome === 'RUNNING') {
        stepM3Sim(st, 0.01);
      }
      byDiameter[key].total++;
      if (st.outcome === 'REACHED_U') {
        reachedU++;
        byDiameter[key].reachedU++;
      } else {
        byDiameter[key].failures++;
        if (st.outcome === 'STALLED_INTAKE') stalledIntake++;
        else if (st.outcome === 'ROLLED_BACK') rolledBack++;
        else if (st.outcome === 'DROPPED_GAP') droppedGap++;
        else if (st.outcome === 'JAMMED_CREST') jammedCrest++;
        else timeout++;
      }
      cases.push({
        phaseMm: Number(phaseMm.toFixed(1)),
        phaseRatio,
        ballDiameterMm: d,
        outcome: st.outcome,
        timeS: Number((st.outcomeTime ?? st.t).toFixed(2)),
        finalZ: Number(st.z.toFixed(1)),
        finalY: Number(st.y.toFixed(1)),
        maxY: Number(st.maxYReached.toFixed(1)),
        maxPenMm: Number(st.maxPenMm.toFixed(2)),
        reason: st.outcomeReason,
      });
    }
  }

  return {
    variant,
    m3Rpm,
    totalRuns: cases.length,
    reachedU,
    stalledIntake,
    rolledBack,
    droppedGap,
    jammedCrest,
    timeout,
    byDiameter,
    cases,
  };
}
