/**
 * Mô phỏng vật lý ĐA BÓNG THẬT (9 quả Ø40 mm liên tục) trực tiếp trên toàn xe F1-610 M3 Cải tiến.
 * - KHÔNG spline/Bezier, KHÔNG kịch bản thời gian sẵn, KHÔNG dịch chuyển tức thời, KHÔNG gán cứng PASS!
 * - Mọi quả bóng đi xuyên suốt từ mặt sân → nêm đáy phẳng → rulo Ø60 & Ø32 (cân bằng nối tiếp)
 *   → lá PET 0.15 mm uốn cong → chân thang → 5 cánh L GT2-610 → lược & cầu đỉnh
 *   → máng U (tọa độ cung s_u thật, dồn hàng bằng va chạm bóng–bóng) → chốt bập bênh S3 MG90S
 *   (chỉ tự mở xả TỪNG QUẢ MỘT sau khi ĐỦ 9 quả thực sự vào máng U) → máng S1 → rơi tự do → khay nhận.
 */
import { getF1BeltConfig } from './f1BeltVariants';
import { evalUTrackForVariant } from './f1FullKinematics';
import { F1_SPEC } from './f1Kinematics';
import {
  buildWedgeGeometry,
  computeBeltVerticalPullN,
  computeRollerMassBreakdown,
  evalPetFlapCurve,
  M3_IMP_CONST,
  M3_SECONDARY_RATIOS,
  solveRollerSeriesEquilibrium,
  solveSecondaryBeltGeometry,
  type SecondaryBeltSolvedPose,
  type SeriesEquilibriumResult,
} from './m3ImprovedMechanics';
import {
  DEFAULT_M3_IMPROVED_OPTS,
  evalM3PaddlePose,
  getM3Geometry,
  type M3ImprovedOptions,
  type M3PaddlePose,
} from './m3Physics2D';
import {
  getChuteFrame610,
  getOriginalTrayOBBs3D,
  getS1ChuteOBBs3D,
  isBallFlatOnTrayFloor,
  isBallInsideTrayVolume,
  M3_IMP_S1_RAIL_SPEC,
  sphereVsOBB3D,
} from './m3ChuteAndTray3D';
import {
  getCrestHoodSegmentsZY,
  getDiverterExitFenderOBB3D,
  getFunnelBoundsAtZ,
  getSlidingGateActiveOBBs,
  isBallFlungFar,
  isBallFullyExitedSideLane,
  M3_QA4_CONST,
  type FunnelThroatWidthMm,
} from './m3Qa4Mechanics';

export type Full9BallStage =
  | 'field_intake'
  | 'elevator'
  | 'in_u'
  | 'chute_fall'
  | 'in_tray'
  | 'excess_outside'
  | 'rolled_back'
  | 'dropped'
  | 'jammed';

export interface Full9BallState {
  id: number;
  stage: Full9BallStage;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  omegaX: number;
  omegaY: number;
  omegaZ: number;
  /** Vị trí cung dọc máng U (mm) và lệch ngang thực trong khe ±2 mm khi stage === 'in_u' */
  uS: number;
  uV: number;
  uLat: number;
  uLatV: number;
  /** Vị trí dọc máng S1 khi lăn trên máng */
  onChute: boolean;
  enteredIntake: boolean;
  /** Đã vượt qua mặt cắt cửa nhận Z≤132 (dùng đếm chốt cơ 9 quả theo vị trí thực, KHÔNG theo ID) */
  acceptedCommitted: boolean;
  /** Đã tiếp xúc lược/cầu đỉnh trước khi cho chuyển sang máng U */
  touchedBridge: boolean;
  /** Đã từng chạm cửa chuyển hướng khi đóng */
  hitClosedGate: boolean;
  /** Đã từng đi vào vùng thoát thấp phía −X */
  wasInSideExit: boolean;
  /** Đã thoát ra rồi nhưng bị hút ngược vào họng Z≤132 */
  reSucked: boolean;
  enteredU: boolean;
  enteredTray: boolean;
  leftS1Edge: boolean;
  stallTime: number;
  flapClosed: boolean;
  lastPassedS3: boolean;
  /** Tốc độ dọc máng / không gian để kiểm kẹt */
  maxY: number;
}

export interface Full9RollerSnap {
  liftMm: number;
  foamCompMm: number;
  angleRad: number;
  omegaRadS: number;
  eqForceN: number;
  gravityN: number;
  beltDownN: number;
  springN: number;
  foamN: number;
  balanceErrorN: number;
  regime: SeriesEquilibriumResult['regime'];
}

export interface Full9Snapshot {
  t: number;
  beltS: number;
  ballCount: number;
  initialPhaseMm: number;
  funnelThroatWidthMm: FunnelThroatWidthMm;
  throatFlexRightMm: number;
  throatFlexLeftMm: number;
  maxThroatFlexMm: number;
  crestHoodEnabled: boolean;
  diverterGateEnabled: boolean;
  gateExtMm: number;
  gateTargetExtMm: number;
  gateMaxExtMm: number;
  gateLatchTripped: boolean;
  awaitingDischargeResume: boolean;
  petAngleRad: number;
  s3AngleDeg: number;
  s3TargetDeg: number;
  s3Phase:
    | 'holding_all'
    | 'paused_full9'
    | 'wait_discharge'
    | 'release_one'
    | 'reset_catch'
    | 'draining'
    | 'done';
  firstInUTime: number | null;
  allNineInUTime: number | null;
  excessSettledTime: number | null;
  frontRoller: Full9RollerSnap;
  assistRoller: Full9RollerSnap;
  secondaryBeltPose: {
    idlerY: number;
    actualLengthMm: number;
    lengthErrorMm: number;
    gapIdlerToUpperSpanMm: number;
    valid: boolean;
    issue: string | null;
  };
  enteredCount: number;
  /** Tổng bóng đã vượt qua cửa nhận (họng+thang+cầu+U+đã xả) */
  acceptedTotalCount: number;
  /** Bóng đã qua cửa nhận & đang ở họng/thang/cầu */
  inAcceptedElevCount: number;
  inFieldCount: number;
  inElevatorCount: number;
  inIntakeOrElevCount: number;
  inUCount: number;
  /** ID bóng thực tế đang nằm trong máng U (xếp theo uS từ trước ra sau) */
  inUBallIds: number[];
  /** Số bóng dư đã thoát HẲN khỏi vùng cửa/họng ra sân thấp −X (KHÔNG tính bóng văng xa!) */
  exitedClearCount: number;
  /** Số bóng dư đang ở cửa/trên đường thoát (chưa thoát hẳn!) */
  atGateExcessCount: number;
  /** Số bóng dư bị VĂNG XA > 520 mm (tính là lỗi thật!) */
  flungFarCount: number;
  /** ID bóng dư đang ở ngoài cửa/thoát hẳn */
  excessBallIds: number[];
  /** Số bóng đã ra vùng thoát/chạm cửa nhưng bị hút ngược vào họng */
  reSuckedCount: number;
  inChuteOrFallCount: number;
  passedS3Count: number;
  leftS1Count: number;
  settledInTrayCount: number;
  flatInTrayCount: number;
  stackedInTrayCount: number;
  dischargedCount: number;
  jammedCount: number;
  rolledBackCount: number;
  droppedCount: number;
  s1RailEnabled: boolean;
  s1RailYawDeg: number;
  maxRigidPenMm: number;
  maxRigidPenSource: string;
  maxPetPenMm: number;
  maxPinPenMm: number;
  maxBallBallPenMm: number;
  maxTransitionJumpMm: number;
  maxTransitionJumpPair: string;
  minGapMm: number;
  minGapPair: string;
  balls: {
    id: number;
    stage: Full9BallStage;
    x: number;
    y: number;
    z: number;
    spinX: number;
    spinY: number;
    spinZ: number;
    uS: number;
    exitedClear: boolean;
    flungFar: boolean;
    hitClosedGate: boolean;
    reSucked: boolean;
  }[];
}

export interface Full9SimState {
  t: number;
  m3Rpm: number;
  ballCount: 9 | 12;
  initialPhaseMm: number;
  funnelThroatWidthMm: FunnelThroatWidthMm;
  throatFlexRightMm: number;
  throatFlexLeftMm: number;
  maxThroatFlexMm: number;
  crestHoodEnabled: boolean;
  diverterGateEnabled: boolean;
  stopAtFull9Plus3: boolean;
  awaitingDischargeResume: boolean;
  gateExtMm: number;
  gateSpeedMmS: number;
  gateTargetExtMm: number;
  gateLatchTripped: boolean;
  acceptedTotalCount: number;
  opts: M3ImprovedOptions;
  beltS: number;
  petAngleRad: number;
  petAngularVelRadS: number;
  s3AngleDeg: number;
  s3TargetDeg: number;
  s3Phase: Full9Snapshot['s3Phase'];
  s3Timer: number;
  s3ReleasedCount: number;
  firstInUTime: number | null;
  allNineInUTime: number | null;
  excessSettledTime: number | null;
  balls: Full9BallState[];
  frontRoller: Full9RollerSnap;
  assistRoller: Full9RollerSnap;
  secondaryBelt: SecondaryBeltSolvedPose;
  paddles: M3PaddlePose[];
  /** Chỉ số kiểm tra trung thực */
  maxRigidPenMm: number;
  maxRigidPenSource: string;
  maxPetPenMm: number;
  maxPinPenMm: number;
  maxBallBallPenMm: number;
  maxTransitionJumpMm: number;
  maxTransitionJumpPair: string;
  minGapMm: number;
  minGapPair: string;
  s1RailEnabled: boolean;
  settleTimerS: number;
  pauseSettleTimerS: number;
  finished: boolean;
  finishReason: string;
  /** Lịch sử snapshot để dừng / tua / xem chậm */
  history: Full9Snapshot[];
  nextSnapshotT: number;
}

const GRAVITY = -9810; // mm/s^2
const BALL_R = F1_SPEC.ballRadius; // 20.0 mm
const BALL_D = F1_SPEC.ballDiameter; // 40.0 mm
const BALL_M_KG = 0.0027;
const SUB_DT = 0.0002; // 5000 Hz (ổn định tốt với k_rigid = 4.2, k_pin = 5.5, k_bb = 3.5 N/mm)
const K_RIGID = 4.2; // N/mm (nhựa cứng/nhôm)
const K_PIN = 5.5; // N/mm (chốt thép Ø4 bập bênh S3)
const K_BALL_BALL = 3.5; // N/mm (vỏ bóng bàn ABS/Celluloid)
const SNAP_INTERVAL = 0.05; // 20 Hz history để tua mượt & nhẹ RAM

// Khoảng hở mặt trong phễu bo C1 theo Z (nguồn sự thật chung với buildF1FullRobot.ts qua m3Qa4Mechanics.ts)
function funnelXBoundsAtZ(
  z: number,
  throatWidthMm: FunnelThroatWidthMm,
  flexRightMm: number,
  flexLeftMm: number
): { xMin: number; xMax: number; inCompliantZone: boolean } {
  return getFunnelBoundsAtZ(z, throatWidthMm, flexRightMm, flexLeftMm);
}

function closestPointOnSeg2D(
  pz: number,
  py: number,
  z0: number,
  y0: number,
  z1: number,
  y1: number
): { cz: number; cy: number } {
  const dz = z1 - z0;
  const dy = y1 - y0;
  const l2 = dz * dz + dy * dy;
  if (l2 < 1e-12) return { cz: z0, cy: y0 };
  const t = Math.max(0, Math.min(1, ((pz - z0) * dz + (py - y0) * dy) / l2));
  return { cz: z0 + t * dz, cy: y0 + t * dy };
}

function makeRollerSnap(): Full9RollerSnap {
  return {
    liftMm: 0,
    foamCompMm: 0,
    angleRad: 0,
    omegaRadS: 0,
    eqForceN: 0,
    gravityN: 0,
    beltDownN: 0,
    springN: 0,
    foamN: 0,
    balanceErrorN: 0,
    regime: 'no_contact',
  };
}

export function captureFull9Snapshot(st: Full9SimState): Full9Snapshot {
  let enteredCount = 0;
  let acceptedTotalCount = 0;
  let inAcceptedElevCount = 0;
  let inFieldCount = 0;
  let inElevatorCount = 0;
  let inUCount = 0;
  let inChuteOrFallCount = 0;
  let passedS3Count = 0;
  let leftS1Count = 0;
  let settledInTrayCount = 0;
  let flatInTrayCount = 0;
  let stackedInTrayCount = 0;
  let dischargedCount = 0;
  let jammedCount = 0;
  let rolledBackCount = 0;
  let droppedCount = 0;
  let exitedClearCount = 0;
  let atGateExcessCount = 0;
  let flungFarCount = 0;
  let reSuckedCount = 0;

  const inUBalls: Full9BallState[] = [];
  const excessBallIds: number[] = [];

  for (const b of st.balls) {
    if (b.enteredIntake) enteredCount++;
    if (b.acceptedCommitted) acceptedTotalCount++;
    if (b.reSucked) reSuckedCount++;
    if (b.lastPassedS3) passedS3Count++;
    if (b.leftS1Edge) leftS1Count++;

    const flungNow =
      (b.stage === 'excess_outside' ||
        (b.stage === 'field_intake' && (b.hitClosedGate || b.wasInSideExit))) &&
      isBallFlungFar(b.x, b.z);
    const exitedNow =
      !flungNow &&
      (b.stage === 'excess_outside' || b.stage === 'field_intake') &&
      isBallFullyExitedSideLane(b.x, b.y, b.z);
    if (flungNow) {
      flungFarCount++;
      excessBallIds.push(b.id);
    } else if (exitedNow) {
      exitedClearCount++;
      excessBallIds.push(b.id);
    } else if (
      b.stage === 'excess_outside' ||
      (b.stage === 'field_intake' && (b.hitClosedGate || b.wasInSideExit))
    ) {
      atGateExcessCount++;
      excessBallIds.push(b.id);
    }

    if (b.stage === 'field_intake') {
      if (b.acceptedCommitted && !b.hitClosedGate && !b.wasInSideExit) inAcceptedElevCount++;
      inFieldCount++;
    } else if (b.stage === 'elevator') {
      inAcceptedElevCount++;
      inElevatorCount++;
    } else if (b.stage === 'in_u') {
      inUCount++;
      inUBalls.push(b);
    } else if (b.stage === 'chute_fall') inChuteOrFallCount++;
    else if (b.stage === 'in_tray') {
      dischargedCount++;
      settledInTrayCount++;
      if (isBallFlatOnTrayFloor(b.x, b.y, b.z, BALL_R)) flatInTrayCount++;
      else stackedInTrayCount++;
    } else if (b.stage === 'jammed') jammedCount++;
    else if (b.stage === 'rolled_back') rolledBackCount++;
    else if (b.stage === 'dropped') droppedCount++;
  }

  inUBalls.sort((a, b) => b.uS - a.uS);

  return {
    t: Number(st.t.toFixed(3)),
    beltS: st.beltS,
    ballCount: st.ballCount,
    initialPhaseMm: st.initialPhaseMm,
    funnelThroatWidthMm: st.funnelThroatWidthMm,
    throatFlexRightMm: Number(st.throatFlexRightMm.toFixed(2)),
    throatFlexLeftMm: Number(st.throatFlexLeftMm.toFixed(2)),
    maxThroatFlexMm: Number(st.maxThroatFlexMm.toFixed(2)),
    crestHoodEnabled: st.crestHoodEnabled,
    diverterGateEnabled: st.diverterGateEnabled,
    gateExtMm: Number(st.gateExtMm.toFixed(1)),
    gateTargetExtMm: st.gateTargetExtMm,
    gateMaxExtMm: M3_QA4_CONST.slideMaxExtMm,
    gateLatchTripped: st.gateLatchTripped,
    awaitingDischargeResume: st.awaitingDischargeResume,
    petAngleRad: st.petAngleRad,
    s3AngleDeg: st.s3AngleDeg,
    s3TargetDeg: st.s3TargetDeg,
    s3Phase: st.s3Phase,
    firstInUTime: st.firstInUTime,
    allNineInUTime: st.allNineInUTime,
    excessSettledTime: st.excessSettledTime,
    frontRoller: { ...st.frontRoller },
    assistRoller: { ...st.assistRoller },
    secondaryBeltPose: {
      idlerY: st.secondaryBelt.idlerY,
      actualLengthMm: st.secondaryBelt.actualLengthMm,
      lengthErrorMm: st.secondaryBelt.lengthErrorMm,
      gapIdlerToUpperSpanMm: st.secondaryBelt.gapIdlerToUpperSpanMm,
      valid: st.secondaryBelt.valid,
      issue: st.secondaryBelt.issue,
    },
    enteredCount,
    acceptedTotalCount,
    inAcceptedElevCount,
    inFieldCount,
    inElevatorCount,
    inIntakeOrElevCount: inFieldCount + inElevatorCount,
    inUCount,
    inUBallIds: inUBalls.map((b) => b.id),
    exitedClearCount,
    atGateExcessCount,
    flungFarCount,
    excessBallIds,
    reSuckedCount,
    inChuteOrFallCount,
    passedS3Count,
    leftS1Count,
    settledInTrayCount,
    flatInTrayCount,
    stackedInTrayCount,
    dischargedCount,
    jammedCount,
    rolledBackCount,
    droppedCount,
    s1RailEnabled: st.s1RailEnabled,
    s1RailYawDeg: st.s1RailEnabled ? M3_IMP_S1_RAIL_SPEC.yawDeg : 0,
    maxRigidPenMm: Number(st.maxRigidPenMm.toFixed(2)),
    maxRigidPenSource: st.maxRigidPenSource,
    maxPetPenMm: Number(st.maxPetPenMm.toFixed(2)),
    maxPinPenMm: Number(st.maxPinPenMm.toFixed(2)),
    maxBallBallPenMm: Number(st.maxBallBallPenMm.toFixed(2)),
    maxTransitionJumpMm: Number(st.maxTransitionJumpMm.toFixed(3)),
    maxTransitionJumpPair: st.maxTransitionJumpPair,
    minGapMm: Number((Number.isFinite(st.minGapMm) ? st.minGapMm : 0).toFixed(2)),
    minGapPair: st.minGapPair,
    balls: st.balls.map((b) => {
      const flungFar =
        (b.stage === 'excess_outside' ||
          (b.stage === 'field_intake' && (b.hitClosedGate || b.wasInSideExit))) &&
        isBallFlungFar(b.x, b.z);
      return {
        id: b.id,
        stage: b.stage,
        x: Number(b.x.toFixed(2)),
        y: Number(b.y.toFixed(2)),
        z: Number(b.z.toFixed(2)),
        spinX: Number(b.spinX.toFixed(3)),
        spinY: Number(b.spinY.toFixed(3)),
        spinZ: Number(b.spinZ.toFixed(3)),
        uS: Number(b.uS.toFixed(2)),
        exitedClear:
          !flungFar &&
          (b.stage === 'excess_outside' || b.stage === 'field_intake') &&
          isBallFullyExitedSideLane(b.x, b.y, b.z),
        flungFar,
        hitClosedGate: b.hitClosedGate,
        reSucked: b.reSucked,
      };
    }),
  };
}

export function createFull9SimState(opts?: {
  m3Rpm?: number;
  ballCount?: 9 | 12;
  initialPhaseMm?: number;
  funnelThroatWidthMm?: FunnelThroatWidthMm;
  crestHoodEnabled?: boolean;
  diverterGateEnabled?: boolean;
  stopAtFull9Plus3?: boolean;
  improvedOpts?: Partial<M3ImprovedOptions>;
  s1RailEnabled?: boolean;
}): Full9SimState {
  const impOpts: M3ImprovedOptions = {
    ...DEFAULT_M3_IMPROVED_OPTS,
    ...opts?.improvedOpts,
  };
  const m3Rpm = opts?.m3Rpm ?? 90;
  const ballCount: 9 | 12 = opts?.ballCount ?? 9;
  const initialPhaseMm = opts?.initialPhaseMm ?? 0;
  const funnelThroatWidthMm: FunnelThroatWidthMm =
    opts?.funnelThroatWidthMm ?? M3_QA4_CONST.defaultThroatWidthMm;
  const crestHoodEnabled = opts?.crestHoodEnabled ?? true;
  const diverterGateEnabled = opts?.diverterGateEnabled ?? ballCount === 12;
  const stopAtFull9Plus3 = opts?.stopAtFull9Plus3 ?? ballCount === 12;
  const s1RailEnabled = opts?.s1RailEnabled ?? true;
  const geom = getM3Geometry('improved', impOpts);
  const beltV = 1.2 * m3Rpm;

  // Đặt 9 hoặc 12 bóng Ø40 mm cùng điều kiện trên sân phía trước mũi nêm Z=132:
  // Giãn bước 102 mm đều, lệch ngang X nhẹ ±12 mm — KHÔNG phân loại theo ID!
  const xOffsets = [0, -10, 8, -6, 12, -12, 4, -8, 10, -4, 9, -11];
  const balls: Full9BallState[] = [];
  for (let i = 0; i < ballCount; i++) {
    const startZ = 154 + i * 102;
    balls.push({
      id: i + 1,
      stage: 'field_intake',
      x: M3_IMP_CONST.laneX + xOffsets[i % xOffsets.length],
      y: BALL_R + 0.04,
      z: startZ,
      vx: 0,
      vy: 0,
      vz: -102,
      spinX: 0,
      spinY: 0,
      spinZ: 0,
      omegaX: -102 / BALL_R,
      omegaY: 0,
      omegaZ: 0,
      uS: 0,
      uV: 0,
      uLat: 0,
      uLatV: 0,
      onChute: false,
      enteredIntake: false,
      acceptedCommitted: false,
      touchedBridge: false,
      hitClosedGate: false,
      wasInSideExit: false,
      reSucked: false,
      enteredU: false,
      enteredTray: false,
      leftS1Edge: false,
      stallTime: 0,
      flapClosed: false,
      lastPassedS3: false,
      maxY: BALL_R,
    });
  }

  const startBeltS = ((initialPhaseMm % geom.beltLength) + geom.beltLength) % geom.beltLength;
  const state: Full9SimState = {
    t: 0,
    m3Rpm,
    ballCount,
    initialPhaseMm,
    funnelThroatWidthMm,
    throatFlexRightMm: 0,
    throatFlexLeftMm: 0,
    maxThroatFlexMm: 0,
    crestHoodEnabled,
    diverterGateEnabled,
    stopAtFull9Plus3,
    awaitingDischargeResume: false,
    gateExtMm: 0, // 0 mm thu gọn hoàn toàn trong hộp −X khi chưa đủ 9 quả
    gateSpeedMmS: 0,
    gateTargetExtMm: 0,
    gateLatchTripped: false,
    acceptedTotalCount: 0,
    opts: impOpts,
    beltS: startBeltS,
    petAngleRad: 0,
    petAngularVelRadS: 0,
    s3AngleDeg: 40, // Mặc định đóng chặn trước (+40°) để gom đủ 9 quả trong máng U!
    s3TargetDeg: 40,
    s3Phase: 'holding_all',
    s3Timer: 0,
    s3ReleasedCount: 0,
    firstInUTime: null,
    allNineInUTime: null,
    excessSettledTime: null,
    balls,
    frontRoller: makeRollerSnap(),
    assistRoller: makeRollerSnap(),
    secondaryBelt: solveSecondaryBeltGeometry(impOpts.secondaryRatio, 0, 0),
    paddles: geom.paddleOffsetsMm.map((off, idx) =>
      evalM3PaddlePose(geom, startBeltS + off, beltV, idx)
    ),
    maxRigidPenMm: 0,
    maxRigidPenSource: '—',
    maxPetPenMm: 0,
    maxPinPenMm: 0,
    maxBallBallPenMm: 0,
    maxTransitionJumpMm: 0,
    maxTransitionJumpPair: '—',
    minGapMm: Infinity,
    minGapPair: '—',
    s1RailEnabled,
    settleTimerS: 0,
    pauseSettleTimerS: 0,
    finished: false,
    finishReason: '',
    history: [],
    nextSnapshotT: SNAP_INTERVAL,
  };
  state.history.push(captureFull9Snapshot(state));
  return state;
}

/** Tiếp tục xả S3 từng quả một sau khi người dùng đã xem xong trạng thái dừng 9 trong U + 3 dư ổn định. */
export function resumeFull9DischargeFromPause(state: Full9SimState): void {
  if (!state.awaitingDischargeResume) return;
  state.awaitingDischargeResume = false;
  state.s3Phase = 'wait_discharge';
  state.s3Timer = 0;
  state.settleTimerS = 0;
}

/**
 * Tích phân dt giây (chia sub-step 0.0005 s) cho toàn bộ 9 bóng trên xe F1-610 M3 Cải tiến.
 */
export function stepFull9Sim(state: Full9SimState, dt: number): void {
  if (state.finished || dt <= 0) return;
  const geom = getM3Geometry('improved', state.opts);
  const cfg = getF1BeltConfig('610');
  const ratioSpec = M3_SECONDARY_RATIOS[state.opts.secondaryRatio];
  const frontMass = computeRollerMassBreakdown('front', state.opts.tubeMaterial, state.opts.secondaryRatio);
  const assistMass = computeRollerMassBreakdown('assist', state.opts.tubeMaterial, state.opts.secondaryRatio);
  const wedgeSpec = buildWedgeGeometry(state.opts.wedgeClearanceMm);
  void wedgeSpec;

  const subSteps = Math.max(1, Math.ceil(dt / SUB_DT));
  const h = dt / subSteps;
  const beltV = 1.2 * state.m3Rpm;
  const R = BALL_R;
  const R_m = R / 1000;
  const m = BALL_M_KG;
  const invI = 1.5 / (m * R_m * R_m);

  // Thông số S3 bập bênh (trích nguyên từ buildF1FullRobot.ts: pivotY = cfg.s3PivotY - 3, pivotZ = 87)
  const s3PivotY = cfg.s3PivotY - 3;
  const s3PivotZ = 87;
  const s3PinR = 2.0;

  // Hình học OBB 3D dùng chung với buildF1FullRobot.ts (ray nghiêng +10° cố định trên M3 Cải tiến & khay gốc F1_SPEC)
  const chuteFrame = getChuteFrame610();
  const s1AndTrayOBBs = [
    ...getS1ChuteOBBs3D(state.s1RailEnabled ? 'improved' : 'original'),
    ...getOriginalTrayOBBs3D(),
  ];
  const hoodSegs = state.crestHoodEnabled ? getCrestHoodSegmentsZY(14) : [];
  const fenderOBB = getDiverterExitFenderOBB3D();
  const is12Mode = state.ballCount === 12;

  for (let step = 0; step < subSteps; step++) {
    state.t += h;
    state.beltS = (state.beltS + beltV * h) % geom.beltLength;

    // Cập nhật vị trí 5 cánh L GT2-610
    for (let pi = 0; pi < geom.paddleOffsetsMm.length; pi++) {
      state.paddles[pi] = evalM3PaddlePose(
        geom,
        state.beltS + geom.paddleOffsetsMm[pi],
        beltV,
        pi
      );
    }

    // Chuyển động tuyến tính thực của cửa chéo trượt ống lồng 3 đốt (0 servo thêm, v·n ≡ 0!)
    const prevGateExt = state.gateExtMm;
    if (state.diverterGateEnabled) {
      const maxGateStep = M3_QA4_CONST.slideExtendSpeedMmS * h;
      const gDiff = state.gateTargetExtMm - state.gateExtMm;
      if (Math.abs(gDiff) <= maxGateStep) state.gateExtMm = state.gateTargetExtMm;
      else state.gateExtMm += Math.sign(gDiff) * maxGateStep;
    } else {
      state.gateExtMm = 0;
    }
    state.gateSpeedMmS = (state.gateExtMm - prevGateExt) / Math.max(1e-6, h);
    const slideRad = (M3_QA4_CONST.slideAngleDeg * Math.PI) / 180;
    // Vận tốc bề mặt strictly tangent dọc trục trượt (+30°) → vận tốc pháp tuyến v·n ≡ 0!
    const gateVsx = state.gateSpeedMmS * Math.cos(slideRad);
    const gateVsz = state.gateSpeedMmS * Math.sin(slideRad);
    const gateOBBs = state.diverterGateEnabled ? getSlidingGateActiveOBBs(state.gateExtMm) : [];

    // Chuyển động thực của tay đòn S3 MG90S (datasheet ~540 °/s ở 5 V: 0.11 s / 60°)
    const maxS3Step = 540 * h;
    const s3Diff = state.s3TargetDeg - state.s3AngleDeg;
    const prevS3Deg = state.s3AngleDeg;
    if (Math.abs(s3Diff) <= maxS3Step) state.s3AngleDeg = state.s3TargetDeg;
    else state.s3AngleDeg += Math.sign(s3Diff) * maxS3Step;
    const s3OmegaRadS = ((state.s3AngleDeg - prevS3Deg) / Math.max(1e-6, h)) * (Math.PI / 180);

    const s3Rad = (state.s3AngleDeg * Math.PI) / 180;
    const pinWorld = (dy: number, dz: number) => {
      const ry = dy * Math.cos(s3Rad) - dz * Math.sin(s3Rad);
      const rz = dy * Math.sin(s3Rad) + dz * Math.cos(s3Rad);
      return {
        y: s3PivotY + ry,
        z: s3PivotZ + rz,
        vy: -s3OmegaRadS * rz,
        vz: s3OmegaRadS * ry,
      };
    };
    // Chốt sau lùi từ -20.5 -> -16.5 mm (chỉ trên M3 Cải tiến, đồng bộ 3D!) để hết xuyên hình học với mũi bóng #2 khi MG90S gập xuống -40°
    const rearPin = pinWorld(2.0, -16.5);
    const frontPin = pinWorld(2.0, 30.5);

    // 1) Tính toán gối nhún NỐI TIẾP cho 2 rulo theo bóng chạm lớn nhất (max overlap trong toàn bộ bóng)
    const fDef = geom.rollers[0];
    const aDef = geom.rollers[1];
    let maxFrontOverlap = 0;
    let maxAssistOverlap = 0;
    let petReqAngle = 0;

    // Theo dõi độ nhún đàn hồi má họng cuối (chỉ vùng Z∈[36, 64])
    let nextFlexR = state.throatFlexRightMm * Math.exp(-h * 32);
    let nextFlexL = state.throatFlexLeftMm * Math.exp(-h * 32);

    for (const b of state.balls) {
      if (b.stage !== 'field_intake' && b.stage !== 'elevator') continue;
      if (b.x >= -90 && b.x <= 90) {
        // Kiểm tra khoảng cách tới rulo trước & phụ
        const fDz = b.z - fDef.z;
        if (Math.abs(fDz) < R + fDef.radius && b.y < fDef.baseY) {
          const ov = b.y + Math.sqrt(Math.max(0, (R + fDef.radius) ** 2 - fDz * fDz)) - fDef.baseY;
          if (ov > maxFrontOverlap) maxFrontOverlap = ov;
        }
        const aDz = b.z - aDef.z;
        if (Math.abs(aDz) < R + aDef.radius && b.y < aDef.baseY) {
          const ov = b.y + Math.sqrt(Math.max(0, (R + aDef.radius) ** 2 - aDz * aDz)) - aDef.baseY;
          if (ov > maxAssistOverlap) maxAssistOverlap = ov;
        }
        // Góc đẩy mở lá PET 0.15 mm (ngàm Y=38, dài 24 mm -> Y=14 tại Z=64)
        if (b.y + R >= M3_IMP_CONST.petBotY - 2 && b.y - R <= M3_IMP_CONST.petTopY) {
          if (b.z >= M3_IMP_CONST.petZ - R - 2 && b.z <= M3_IMP_CONST.petZ + R + 1) {
            const dyHit = Math.max(4, Math.min(M3_IMP_CONST.petLengthMm, M3_IMP_CONST.petTopY - (b.y - R * 0.45)));
            const reqSin = Math.max(0, Math.min(0.98, (M3_IMP_CONST.petZ + R - b.z) / dyHit));
            petReqAngle = Math.max(petReqAngle, Math.min(1.48, Math.asin(reqSin)));
          }
        }
      }
    }

    // Cập nhật góc uốn lá PET 0.15 mm (uốn tức thời theo bóng đẩy, hồi vị đàn hồi khi trống)
    if (petReqAngle > state.petAngleRad) {
      const alpha = Math.min(1, h * 180);
      const nextA = state.petAngleRad + (petReqAngle - state.petAngleRad) * alpha;
      state.petAngularVelRadS = (nextA - state.petAngleRad) / Math.max(1e-5, h);
      state.petAngleRad = nextA;
    } else {
      state.petAngularVelRadS += (-48 * state.petAngleRad - 9.5 * state.petAngularVelRadS) * h;
      state.petAngleRad = Math.max(-0.04, Math.min(1.48, state.petAngleRad + state.petAngularVelRadS * h));
    }
    const petPts = evalPetFlapCurve(state.petAngleRad, 5, 'cantilever');

    // Cân bằng nối tiếp (trọng lực + lực căng đai dọc Y + lò xo = mút)
    const fPull = computeBeltVerticalPullN(
      'front',
      state.opts.secondaryRatio,
      state.frontRoller.liftMm,
      state.assistRoller.liftMm,
      state.opts.beltTensionPerStrandN
    );
    const aPull = computeBeltVerticalPullN(
      'assist',
      state.opts.secondaryRatio,
      state.frontRoller.liftMm,
      state.assistRoller.liftMm,
      state.opts.beltTensionPerStrandN
    );
    const fEq = solveRollerSeriesEquilibrium({
      totalOverlapMm: maxFrontOverlap,
      maxLiftMm: fDef.maxLiftMm,
      weightDownN: frontMass.weightN,
      beltDownN: fPull.fyDownN,
      kSpringTotalNpmm: fDef.springK_Npmm,
      springPreloadDownN: 0.045 - (frontMass.weightN + fPull.fyDownN),
      kFoamNpmm: 0.085,
      maxFoamCompMm: fDef.maxFoamCompressionMm,
    });
    const aEq = solveRollerSeriesEquilibrium({
      totalOverlapMm: maxAssistOverlap,
      maxLiftMm: aDef.maxLiftMm,
      weightDownN: assistMass.weightN,
      beltDownN: aPull.fyDownN,
      kSpringTotalNpmm: aDef.springK_Npmm,
      springPreloadDownN: 0.036 - (assistMass.weightN + aPull.fyDownN),
      kFoamNpmm: 0.085,
      maxFoamCompMm: aDef.maxFoamCompressionMm,
    });

    const liftAlpha = Math.min(1, h * 180);
    state.frontRoller.liftMm += (fEq.liftMm - state.frontRoller.liftMm) * liftAlpha;
    state.frontRoller.foamCompMm = fEq.foamCompMm;
    state.frontRoller.omegaRadS = (state.m3Rpm * 2 * Math.PI * (16 / 40)) / 60;
    state.frontRoller.angleRad += state.frontRoller.omegaRadS * h;
    state.frontRoller.eqForceN = fEq.equilibriumForceN;
    state.frontRoller.gravityN = fEq.gravityDownN;
    state.frontRoller.beltDownN = fEq.beltDownN;
    state.frontRoller.springN = fEq.springForceN;
    state.frontRoller.foamN = fEq.foamForceN;
    state.frontRoller.balanceErrorN = fEq.balanceErrorN;
    state.frontRoller.regime = fEq.regime;

    state.assistRoller.liftMm += (aEq.liftMm - state.assistRoller.liftMm) * liftAlpha;
    state.assistRoller.foamCompMm = aEq.foamCompMm;
    state.assistRoller.omegaRadS = (state.m3Rpm * 2 * Math.PI * ratioSpec.assistOmegaRatioToM3) / 60;
    state.assistRoller.angleRad += state.assistRoller.omegaRadS * h;
    state.assistRoller.eqForceN = aEq.equilibriumForceN;
    state.assistRoller.gravityN = aEq.gravityDownN;
    state.assistRoller.beltDownN = aEq.beltDownN;
    state.assistRoller.springN = aEq.springForceN;
    state.assistRoller.foamN = aEq.foamForceN;
    state.assistRoller.balanceErrorN = aEq.balanceErrorN;
    state.assistRoller.regime = aEq.regime;

    // 2) Tích phân lực cho từng bóng theo đúng trạng thái vật lý hiện tại
    const n = state.balls.length;
    const ax = new Float64Array(n);
    const ay = new Float64Array(n);
    const az = new Float64Array(n);
    const alphaX = new Float64Array(n);
    const alphaY = new Float64Array(n);
    const alphaZ = new Float64Array(n);
    const au = new Float64Array(n); // gia tốc dọc cung máng U
    const auLat = new Float64Array(n); // gia tốc ngang trong khe ±2 mm máng U

    for (let i = 0; i < n; i++) {
      const b = state.balls[i];

      const apply3DContact = (
        nx: number,
        ny: number,
        nz: number,
        pen: number,
        mu: number,
        zeta: number,
        srcLabel: string,
        vsx = 0,
        vsy = 0,
        vsz = 0
      ) => {
        if (pen <= 0) return;
        const wN = Math.sqrt((K_RIGID * 1000) / m);
        const rx = -nx * R;
        const ry = -ny * R;
        const rz = -nz * R;
        const vcx = b.vx + (b.omegaY * rz - b.omegaZ * ry) - vsx;
        const vcy = b.vy + (b.omegaZ * rx - b.omegaX * rz) - vsy;
        const vcz = b.vz + (b.omegaX * ry - b.omegaY * rx) - vsz;
        const vn = vcx * nx + vcy * ny + vcz * nz;
        const an = Math.max(0, (K_RIGID * pen * 1000) / m - 2 * zeta * wN * vn);
        ax[i] += an * nx;
        ay[i] += an * ny;
        az[i] += an * nz;

        const vtx = vcx - vn * nx;
        const vty = vcy - vn * ny;
        const vtz = vcz - vn * nz;
        const vt = Math.hypot(vtx, vty, vtz);
        if (vt > 1e-4 && an > 0) {
          const tx = vtx / vt;
          const ty = vty / vt;
          const tz = vtz / vt;
          const atMag = Math.min(mu * an, (0.4 * vt) / (3.0 * h));
          const atx = -atMag * tx;
          const aty = -atMag * ty;
          const atz = -atMag * tz;
          ax[i] += atx;
          ay[i] += aty;
          az[i] += atz;
          const ftx = (atx * m) / 1000;
          const fty = (aty * m) / 1000;
          const ftz = (atz * m) / 1000;
          const rmx = rx / 1000;
          const rmy = ry / 1000;
          const rmz = rz / 1000;
          alphaX[i] += (rmy * ftz - rmz * fty) * invI;
          alphaY[i] += (rmz * ftx - rmx * ftz) * invI;
          alphaZ[i] += (rmx * fty - rmy * ftx) * invI;
        }
        if (pen > state.maxRigidPenMm) {
          state.maxRigidPenMm = pen;
          state.maxRigidPenSource = `${srcLabel} ↔ #${b.id}`;
        }
      };

      if (b.stage === 'excess_outside') {
        // Mô phỏng 3D THẬT đầy đủ cho bóng dư ngoài cửa: KHÔNG đóng băng, KHÔNG xóa, KHÔNG gán xyz/v giả!
        ay[i] = GRAVITY;
        if (b.y - R < 0) {
          apply3DContact(0, 1, 0, R - b.y, 0.25, 0.85, 'Mặt sân (dư)');
        }
        for (const gOBB of gateOBBs) {
          const hitG = sphereVsOBB3D(b.x, b.y, b.z, R, gOBB);
          if (hitG) {
            const isBlade = gOBB.id === 'qa4_sliding_gate_blade';
            apply3DContact(
              hitG.nx,
              hitG.ny,
              hitG.nz,
              hitG.pen,
              gOBB.mu,
              0.8,
              gOBB.label,
              isBlade ? gateVsx : 0,
              0,
              isBlade ? gateVsz : 0
            );
          }
        }
        const hitF = sphereVsOBB3D(b.x, b.y, b.z, R, fenderOBB);
        if (hitF) {
          apply3DContact(hitF.nx, hitF.ny, hitF.nz, hitF.pen, fenderOBB.mu, 0.8, fenderOBB.label);
        }
        // Kiểm tra bóng dư có bị cuốn/hút ngược lại vào họng Z≤132 hay không (trung thực!)
        if (b.z <= 132 && b.x >= -85 && b.x <= 85) {
          b.reSucked = true;
          b.stage = 'field_intake';
        }
        continue;
      }

      if (b.stage === 'field_intake' || b.stage === 'elevator') {
        ay[i] = GRAVITY;

        const applyZYContact = (
          cz: number,
          cy: number,
          nz: number,
          ny: number,
          pen: number,
          vsz: number,
          vsy: number,
          mu: number,
          isRigid: boolean,
          isPet: boolean,
          kUse = K_RIGID,
          srcLabel = 'mặt cứng'
        ) => {
          if (pen <= 0) return;
          const rbz = -nz * R;
          const rby = -ny * R;
          const vbz = b.vz + b.omegaX * rby;
          const vby = b.vy - b.omegaX * rbz;
          const vrelZ = vbz - vsz;
          const vrelY = vby - vsy;
          const vn = vrelZ * nz + vrelY * ny;
          const wN = Math.sqrt((kUse * 1000) / m);
          const an = Math.max(0, (kUse * pen * 1000) / m - 2 * 0.78 * wN * vn);
          az[i] += an * nz;
          ay[i] += an * ny;

          const tz = -ny;
          const ty = nz;
          const vt = vrelZ * tz + vrelY * ty;
          const atMag = Math.min(mu * an, (0.45 * Math.abs(vt)) / (2.5 * h));
          const at = vt === 0 ? 0 : -Math.sign(vt) * atMag;
          az[i] += at * tz;
          ay[i] += at * ty;
          const ftz = ((at * m) / 1000) * tz;
          const fty = ((at * m) / 1000) * ty;
          alphaX[i] += ((rby * ftz - rbz * fty) / 1000) * invI;

          if (isRigid && pen > state.maxRigidPenMm) {
            state.maxRigidPenMm = pen;
            state.maxRigidPenSource = `${srcLabel} ↔ #${b.id}`;
          }
          if (isPet && pen > state.maxPetPenMm) state.maxPetPenMm = pen;
        };

        // Mặt sân liên tục Y = 0 ở mọi Z (bỏ lỗi hết sân gây xuyên 8.04 mm!)
        if (b.y - R < 0) {
          applyZYContact(b.z, 0, 0, 1, R - b.y, 0, 0, 0.25, true, false, K_RIGID, 'Mặt sân liên tục');
        }

        // Tiếp xúc 3D THẬT với cửa chéo trượt ống lồng & mặt chặn tĩnh −X (không phân loại theo ID!)
        if (gateOBBs.length > 0 && (b.z > 98 || b.x < -80)) {
          for (const gOBB of gateOBBs) {
            const hitG = sphereVsOBB3D(b.x, b.y, b.z, R, gOBB);
            if (hitG) {
              const isBlade = gOBB.id === 'qa4_sliding_gate_blade';
              apply3DContact(
                hitG.nx,
                hitG.ny,
                hitG.nz,
                hitG.pen,
                gOBB.mu,
                0.8,
                gOBB.label,
                isBlade ? gateVsx : 0,
                0,
                isBlade ? gateVsz : 0
              );
              if (isBlade && state.gateLatchTripped && state.gateExtMm > 20) {
                b.hitClosedGate = true;
              }
            }
          }
        }
        if (b.x < -82 && b.z > 105) {
          const hitF = sphereVsOBB3D(b.x, b.y, b.z, R, fenderOBB);
          if (hitF) {
            apply3DContact(hitF.nx, hitF.ny, hitF.nz, hitF.pen, fenderOBB.mu, 0.8, fenderOBB.label);
          }
        }

        // Các đoạn nêm, máng chân thang, ray trước, lược & cầu đỉnh, lá PET (chỉ áp trong vùng rộng của họng xe)
        const inMachineXZ = b.x >= -90 && b.x <= 90;
        if (inMachineXZ) {
          for (const seg of geom.segments) {
            if (seg.kind === 'u_trough' || seg.id === 'ground') continue;
            if (seg.oneWayNormal) {
              if (b.z < seg.z0 - R - 0.5) b.flapClosed = true;
              if (b.flapClosed && state.petAngleRad < 0.14) {
                for (let k = 0; k < petPts.length - 1; k++) {
                  const { cz, cy } = closestPointOnSeg2D(
                    b.z,
                    b.y,
                    petPts[k].z,
                    petPts[k].y,
                    petPts[k + 1].z,
                    petPts[k + 1].y
                  );
                  if (b.z < cz && Math.abs(b.y - cy) < R * 0.85) {
                    const pen = b.z + R + seg.halfThick - cz;
                    if (pen > 0) {
                      applyZYContact(cz, cy, -1, 0, pen, 0, 0, seg.mu, false, true, 0.32);
                      break;
                    }
                  }
                }
              }
              continue;
            }
            const { cz, cy } = closestPointOnSeg2D(b.z, b.y, seg.z0, seg.y0, seg.z1, seg.y1);
            const dz = b.z - cz;
            const dy = b.y - cy;
            const dist = Math.hypot(dz, dy);
            const effR = R + seg.halfThick;
            if (dist < effR && dist > 1e-6) {
              applyZYContact(cz, cy, dz / dist, dy / dist, effR - dist, 0, 0, seg.mu, true, false, K_RIGID, seg.id);
              if (seg.kind === 'bridge' || seg.kind === 'comb' || seg.id.startsWith('crest_')) {
                b.touchedBridge = true;
              }
            }
          }

          // Mui cong đỉnh (crest hood) QA4 dẫn bóng qua đỉnh BSHI → cầu đỉnh tránh vọt ở 105–120 rpm!
          if (state.crestHoodEnabled && b.y > 240) {
            for (const hseg of hoodSegs) {
              const { cz, cy } = closestPointOnSeg2D(b.z, b.y, hseg.z0, hseg.y0, hseg.z1, hseg.y1);
              const dz = b.z - cz;
              const dy = b.y - cy;
              const dist = Math.hypot(dz, dy);
              const effR = R + hseg.halfThick;
              if (dist < effR && dist > 1e-6) {
                applyZYContact(
                  cz,
                  cy,
                  dz / dist,
                  dy / dist,
                  effR - dist,
                  0,
                  0,
                  M3_QA4_CONST.hoodMu,
                  true,
                  false,
                  K_RIGID,
                  'Mui cong đỉnh'
                );
              }
            }
          }
        }

        // Vận tốc tiến tương đối của robot so với bóng trên mặt sân phía trước mũi/cửa trượt (z > 134, x ∈ (-104, 84))
        // Robot vẫn lăn tới nên bóng chạm cửa nghiêng sẽ trượt dọc mặt PET trơn ra −X (không phanh đứng giả).
        if (
          b.z > 134 &&
          !b.wasInSideExit &&
          b.x > -104 &&
          b.x < 84 &&
          b.vz > -115
        ) {
          az[i] += (-102 - b.vz) * 1.4;
        }

        // Đánh dấu bóng vào mũi nêm tại Z≤132; đếm chốt cơ 9 quả tại mặt cắt Z≤108 (sau vùng quét cửa!)
        if (b.z <= 132 && b.x >= -86 && b.x <= 86 && !b.hitClosedGate && !b.wasInSideExit) {
          b.enteredIntake = true;
        }
        if (b.z <= M3_QA4_CONST.latchTriggerZ && b.x >= -86 && b.x <= 86 && !b.hitClosedGate && !b.wasInSideExit) {
          if (!b.acceptedCommitted) {
            b.acceptedCommitted = true;
            state.acceptedTotalCount++;
            // Khi ĐỦ 9 quả đã qua mặt cắt chốt sau cửa (gồm thang + họng + cầu + U): nhả chốt lò xo trượt cửa chéo!
            if (state.diverterGateEnabled && state.acceptedTotalCount >= 9 && !state.gateLatchTripped) {
              state.gateLatchTripped = true;
              state.gateTargetExtMm = M3_QA4_CONST.slideMaxExtMm;
            }
          }
        }

        // Đánh dấu vùng thoát bên −X & kiểm hút ngược
        if (b.x < -95) b.wasInSideExit = true;
        if ((b.hitClosedGate || b.wasInSideExit) && b.z <= 132 && b.x >= -85 && b.x <= 85) {
          b.reSucked = true;
        }

        // Thành phễu bo C1 + má nhún đàn hồi (47/48/49 mm cuối) — CHỈ áp trong vùng phễu/thang (z≤128 && x≥-88)!
        if (b.z <= M3_QA4_CONST.funnelZStart && (b.x >= -88 || b.acceptedCommitted)) {
          const xb = funnelXBoundsAtZ(
            b.z,
            state.funnelThroatWidthMm,
            state.throatFlexRightMm,
            state.throatFlexLeftMm
          );
          const wGuide = Math.sqrt((K_RIGID * 1000) / m);
          if (b.x - R < xb.xMin) {
            const penX = xb.xMin - (b.x - R);
            if (xb.inCompliantZone) {
              const targetFlex = Math.min(M3_QA4_CONST.throatCheekMaxFlexMm, nextFlexR + penX * 0.55);
              nextFlexR = Math.max(nextFlexR, targetFlex);
              const kCheek = M3_QA4_CONST.throatCheekStiffnessNpmm;
              ax[i] += Math.max(0, (kCheek * penX * 1000) / m - 2 * 0.85 * Math.sqrt((kCheek * 1000) / m) * b.vx);
            } else {
              ax[i] += Math.max(0, (K_RIGID * penX * 1000) / m - 2 * 0.85 * wGuide * b.vx);
              if (penX > state.maxRigidPenMm) {
                state.maxRigidPenMm = penX;
                state.maxRigidPenSource = `Thành phễu/thang X- ↔ #${b.id}`;
              }
            }
          } else if (b.x + R > xb.xMax) {
            const penX = b.x + R - xb.xMax;
            if (xb.inCompliantZone) {
              const targetFlex = Math.min(M3_QA4_CONST.throatCheekMaxFlexMm, nextFlexL + penX * 0.55);
              nextFlexL = Math.max(nextFlexL, targetFlex);
              const kCheek = M3_QA4_CONST.throatCheekStiffnessNpmm;
              ax[i] -= Math.max(0, (kCheek * penX * 1000) / m + 2 * 0.85 * Math.sqrt((kCheek * 1000) / m) * b.vx);
            } else {
              ax[i] -= Math.max(0, (K_RIGID * penX * 1000) / m + 2 * 0.85 * wGuide * b.vx);
              if (penX > state.maxRigidPenMm) {
                state.maxRigidPenMm = penX;
                state.maxRigidPenSource = `Thành phễu/thang X+ ↔ #${b.id}`;
              }
            }
          } else if (b.z < M3_QA4_CONST.funnelZStart && b.z > M3_QA4_CONST.funnelZEnd && b.x > -85 && b.x < 85) {
            // Căn nhẹ theo độ nghiêng thành phễu về tâm thang X=-20
            ax[i] += (M3_IMP_CONST.laneX - b.x) * 2.6 - 3.6 * b.vx;
          }
        }

        // Hai rulo dẫn động thật (dùng lực cân bằng nối tiếp eqForceN, KHÔNG cộng!)
        if (inMachineXZ) {
          const rollersPair = [
            { def: fDef, snap: state.frontRoller, eq: fEq },
            { def: aDef, snap: state.assistRoller, eq: aEq },
          ];
          for (const { def, snap, eq } of rollersPair) {
            const curY = def.baseY + snap.liftMm;
            const dz = b.z - def.z;
            const dy = b.y - curY;
            const dist = Math.hypot(dz, dy);
            const req = R + def.radius;
            if (dist < req && dist > 1e-6) {
              const nz = dz / dist;
              const ny = dy / dist;
              const pen = req - dist;
              const vsz = snap.omegaRadS * (ny * def.radius);
              const vsy = -snap.omegaRadS * (nz * def.radius);
              const kEff = Math.min(0.45, Math.max(0.05, Math.max(0.02, eq.equilibriumForceN) / Math.max(0.4, pen)));
              applyZYContact(def.z + nz * def.radius, curY + ny * def.radius, nz, ny, pen, vsz, vsy, def.mu, false, false, kEff);
            }
          }

          // 5 cánh L GT2-610 quay quanh BSLO/BSHI
          for (let pi = 0; pi < state.paddles.length; pi++) {
            const p = state.paddles[pi];
            for (const pseg of geom.paddleProfile) {
              const z0 = p.z + pseg.n0 * p.nz + pseg.t0 * p.tz;
              const y0 = p.y + pseg.n0 * p.ny + pseg.t0 * p.ty;
              const z1 = p.z + pseg.n1 * p.nz + pseg.t1 * p.tz;
              const y1 = p.y + pseg.n1 * p.ny + pseg.t1 * p.ty;
              const { cz, cy } = closestPointOnSeg2D(b.z, b.y, z0, y0, z1, y1);
              const dz = b.z - cz;
              const dy = b.y - cy;
              const dist = Math.hypot(dz, dy);
              const effR = R + pseg.halfThick;
              if (dist < effR && dist > 1e-6) {
                let vsz = p.vz;
                let vsy = p.vy;
                if (p.s >= geom.elevLen && p.s < geom.elevLen + Math.PI * geom.pulleyR) {
                  const omP = -beltV / geom.pulleyR;
                  vsz = omP * (cy - geom.bshiY);
                  vsy = -omP * (cz - geom.bshiZ);
                } else if (p.s >= 2 * geom.elevLen + Math.PI * geom.pulleyR) {
                  const omP = -beltV / geom.pulleyR;
                  vsz = omP * (cy - geom.bsloY);
                  vsy = -omP * (cz - geom.bsloZ);
                }
                applyZYContact(cz, cy, dz / dist, dy / dist, effR - dist, vsz, vsy, geom.paddleMu, false, false, 0.48);
              }
            }
          }
        }
        if (b.y > 46 && b.z < 64 && b.stage === 'field_intake' && inMachineXZ) {
          b.stage = 'elevator';
        }
      } else if (b.stage === 'in_u') {
        // Trọng lực dọc máng U dốc 9° (g*sin(9°) = +1534 mm/s²) + ma sát lăn bóng rỗng I = 2/3 m R² -> hệ số hiệu dụng 3/5!
        au[i] += 0.6 * (9810 * Math.sin(F1_SPEC.uSlopeRad)) - 0.14 * b.uV;
        // Thành máng U rộng 44 mm (khe ngang ±2.0 mm thực cho bóng Ø40 mm) — không ép X=laneX!
        const uLatLimit = F1_SPEC.uInnerW / 2 - R; // 2.0 mm
        const wGuideU = Math.sqrt((K_RIGID * 1000) / m);
        if (b.uLat < -uLatLimit) {
          const penLat = -uLatLimit - b.uLat;
          auLat[i] += Math.max(0, (K_RIGID * penLat * 1000) / m - 2 * 0.85 * wGuideU * b.uLatV);
          if (penLat > state.maxRigidPenMm) {
            state.maxRigidPenMm = penLat;
            state.maxRigidPenSource = `Thành máng U (ngoài) ↔ #${b.id}`;
          }
        } else if (b.uLat > uLatLimit) {
          const penLat = b.uLat - uLatLimit;
          auLat[i] -= Math.max(0, (K_RIGID * penLat * 1000) / m + 2 * 0.85 * wGuideU * b.uLatV);
          if (penLat > state.maxRigidPenMm) {
            state.maxRigidPenMm = penLat;
            state.maxRigidPenSource = `Thành máng U (trong) ↔ #${b.id}`;
          }
        }
        auLat[i] -= 3.5 * b.uLatV;

        // Cản bởi 2 chốt bập bênh S3 MG90S thật (chiếu khoảng cách 2D (z, y) tới tâm bóng trên máng U!)
        const pU = evalUTrackForVariant(b.uS, '610');
        for (const [pin, pinName] of [
          [frontPin, 'Chốt trước S3'],
          [rearPin, 'Chốt sau S3'],
        ] as const) {
          if (pU.x < 72) continue;
          const dz = pU.z - pin.z;
          const dy = pU.y - pin.y;
          const dist = Math.hypot(dz, dy);
          const req = R + s3PinR;
          const gap = dist - req;
          if (gap < state.minGapMm) {
            state.minGapMm = gap;
            state.minGapPair = `${pinName} ↔ Bóng #${b.id}`;
          }
          if (dist < req && dist > 1e-6) {
            const pen = req - dist;
            if (pen > state.maxPinPenMm) state.maxPinPenMm = pen;
            const nz = dz / dist;
            const ny = dy / dist;
            const dirS = nz * pU.tz + ny * pU.ty;
            if (dirS < -0.05) {
              const vBallZ = b.uV * pU.tz;
              const vBallY = b.uV * pU.ty;
              const vnRel = (vBallZ - pin.vz) * nz + (vBallY - pin.vy) * ny;
              const vClosing = Math.max(0, -vnRel);
              const wPin = Math.sqrt((K_PIN * 1000) / m);
              const fn = (K_PIN * pen * 1000) / m;
              const fd = 2 * 0.92 * wPin * vClosing;
              au[i] -= Math.max(0, (fn + fd) * Math.abs(dirS));
            }
          }
        }
        // Chặn lùi tại đầu vào máng U (s=0)
        if (b.uS < 0) {
          au[i] += 2800 * -b.uS - 18 * b.uV;
        }
      } else if (b.stage === 'chute_fall' || b.stage === 'in_tray' || b.stage === 'dropped') {
        ay[i] = GRAVITY;
        if (b.y - R < 0) {
          apply3DContact(0, 1, 0, R - b.y, 0.25, 0.85, 'Mặt sân');
        }
        for (const box of s1AndTrayOBBs) {
          const hit = sphereVsOBB3D(b.x, b.y, b.z, R, box);
          if (!hit) continue;
          apply3DContact(hit.nx, hit.ny, hit.nz, hit.pen, box.mu, 0.85, box.label);
        }
      }
    }

    // Lưu độ nhún má họng đàn hồi thực tế
    state.throatFlexRightMm = nextFlexR;
    state.throatFlexLeftMm = nextFlexL;
    state.maxThroatFlexMm = Math.max(state.maxThroatFlexMm, nextFlexR, nextFlexL);

    // 3) Va chạm CẶP BÓNG–BÓNG THẬT (trên cả không gian 3D & dọc cung máng U!)
    const wBB = Math.sqrt((K_BALL_BALL * 1000) / m);
    for (let i = 0; i < n; i++) {
      const a = state.balls[i];
      for (let j = i + 1; j < n; j++) {
        const b = state.balls[j];
        if (a.stage === 'in_u' && b.stage === 'in_u') {
          const ds = b.uS - a.uS;
          const dist = Math.abs(ds);
          const gap = dist - BALL_D;
          if (gap < state.minGapMm) {
            state.minGapMm = gap;
            state.minGapPair = `Bóng #${a.id} ↔ Bóng #${b.id} (U)`;
          }
          if (dist < BALL_D) {
            const pen = BALL_D - dist;
            if (pen > state.maxBallBallPenMm) state.maxBallBallPenMm = pen;
            const dir = ds >= 0 ? 1 : -1;
            const vrel = (b.uV - a.uV) * dir;
            const an = Math.max(0, (K_BALL_BALL * pen * 1000) / m - 2 * 0.65 * wBB * vrel);
            au[i] -= an * dir;
            au[j] += an * dir;
          }
          continue;
        }
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > BALL_D + 12) continue;
        const gap = dist - BALL_D;
        if (gap < state.minGapMm) {
          state.minGapMm = gap;
          state.minGapPair = `Bóng #${a.id} ↔ Bóng #${b.id}`;
        }
        if (dist < BALL_D && dist > 1e-6) {
          const pen = BALL_D - dist;
          if (pen > state.maxBallBallPenMm) state.maxBallBallPenMm = pen;
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;
          const vrel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
          const an = Math.max(0, (K_BALL_BALL * pen * 1000) / m - 2 * 0.62 * wBB * vrel);
          if (a.stage !== 'in_u') {
            ax[i] -= an * nx;
            ay[i] -= an * ny;
            az[i] -= an * nz;
          } else {
            const tU = evalUTrackForVariant(a.uS, '610');
            au[i] -= an * (nx * tU.tx + ny * tU.ty + nz * tU.tz);
          }
          if (b.stage !== 'in_u') {
            ax[j] += an * nx;
            ay[j] += an * ny;
            az[j] += an * nz;
          } else {
            const tU = evalUTrackForVariant(b.uS, '610');
            au[j] += an * (nx * tU.tx + ny * tU.ty + nz * tU.tz);
          }
        }
      }
    }

    // 4) Tích phân vận tốc, vị trí và kiểm tra chuyển giai đoạn liên tục
    const maxV = 1100;
    let inUCountNow = 0;
    let maxPostUSpeed = 0;
    let excessCountNow = 0;
    let excessExitedNow = 0;
    let flungFarNow = 0;
    let maxExcessSpeed = 0;

    for (let i = 0; i < n; i++) {
      const b = state.balls[i];
      if (b.stage === 'in_u') {
        b.uV = (b.uV + au[i] * h) * Math.exp(-h * 0.35);
        b.uV = Math.max(-280, Math.min(480, b.uV));
        b.uS += b.uV * h;
        b.uLatV = (b.uLatV + auLat[i] * h) * Math.exp(-h * 0.5);
        b.uLat += b.uLatV * h;
        const p = evalUTrackForVariant(Math.max(0, b.uS), '610');
        const lenXZ = Math.max(1e-6, Math.hypot(p.tx, p.tz));
        const nxU = -p.tz / lenXZ;
        const nzU = p.tx / lenXZ;
        b.x = p.x + b.uLat * nxU;
        b.y = p.y;
        b.z = p.z + b.uLat * nzU;
        b.vx = b.uV * p.tx + b.uLatV * nxU;
        b.vy = b.uV * p.ty;
        b.vz = b.uV * p.tz + b.uLatV * nzU;
        b.spinX += (b.uV / R) * h * p.tz;
        b.spinZ -= (b.uV / R) * h * p.tx;

        if (b.uS >= F1_SPEC.uHorizLen - 0.5) {
          b.stage = 'chute_fall';
          b.onChute = true;
          b.lastPassedS3 = true;
          b.omegaX = b.vz / R;
          b.omegaY = 0;
          b.omegaZ = -b.vx / R;
          state.s3ReleasedCount++;
        } else {
          inUCountNow++;
        }
        continue;
      }

      if (b.stage === 'jammed' || b.stage === 'rolled_back') {
        continue;
      }

      const linDrag =
        b.stage === 'excess_outside'
          ? 0.12
          : b.stage === 'chute_fall' || b.stage === 'in_tray' || b.stage === 'dropped'
            ? 0.18
            : 0.25;
      b.vx = (b.vx + ax[i] * h) * Math.exp(-h * linDrag);
      b.vy = (b.vy + ay[i] * h) * Math.exp(-h * linDrag);
      b.vz = (b.vz + az[i] * h) * Math.exp(-h * linDrag);
      b.omegaX = (b.omegaX + alphaX[i] * h) * Math.exp(-h * 0.4);
      b.omegaY = (b.omegaY + alphaY[i] * h) * Math.exp(-h * 0.4);
      b.omegaZ = (b.omegaZ + alphaZ[i] * h) * Math.exp(-h * 0.4);
      const vm = Math.hypot(b.vx, b.vy, b.vz);
      if (vm > maxV) {
        const sc = maxV / vm;
        b.vx *= sc;
        b.vy *= sc;
        b.vz *= sc;
      }
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.z += b.vz * h;
      b.spinX += b.omegaX * h;
      b.spinY += b.omegaY * h;
      b.spinZ += b.omegaZ * h;
      b.maxY = Math.max(b.maxY, b.y);

      if (b.stage === 'excess_outside') {
        excessCountNow++;
        if (vm > maxExcessSpeed) maxExcessSpeed = vm;
        if (isBallFlungFar(b.x, b.z)) flungFarNow++;
        else if (isBallFullyExitedSideLane(b.x, b.y, b.z)) excessExitedNow++;
        continue;
      }

      if (b.stage === 'chute_fall' || b.stage === 'in_tray' || b.stage === 'dropped') {
        if (vm > maxPostUSpeed) maxPostUSpeed = vm;
        if (!b.leftS1Edge && b.z > chuteFrame.chZ1) {
          b.leftS1Edge = true;
          b.onChute = false;
        }
        const insideTray = isBallInsideTrayVolume(b.x, b.y, b.z, R);
        if (insideTray) {
          b.enteredTray = true;
          b.stage = 'in_tray';
        } else if (b.leftS1Edge && b.y <= R + 4.0) {
          b.stage = 'dropped';
        } else if (b.stage === 'in_tray' && !insideTray) {
          b.stage = b.y <= R + 4.0 ? 'dropped' : 'chute_fall';
        }
        continue;
      }

      // Chuyển bóng dư sang trạng thái theo dõi ngoài cửa (vẫn tích phân 3D bình thường!)
      if (b.stage === 'field_intake' && (b.x < -96 || isBallFullyExitedSideLane(b.x, b.y, b.z))) {
        b.stage = 'excess_outside';
        b.wasInSideExit = true;
        excessCountNow++;
        if (vm > maxExcessSpeed) maxExcessSpeed = vm;
        if (isBallFlungFar(b.x, b.z)) flungFarNow++;
        else if (isBallFullyExitedSideLane(b.x, b.y, b.z)) excessExitedNow++;
        continue;
      }

      // Chuyển liên tục từ cầu đỉnh -> máng U CHỈ khi đã tiếp xúc cầu (touchedBridge), |ΔY| ≤ 1.2 mm, |ΔX| ≤ 2.6 mm, vProj > 0!
      if ((b.stage === 'elevator' || b.stage === 'field_intake') && b.z <= 28.0 && b.z >= 25.5 && b.touchedBridge) {
        const sCand = Math.max(0, 28.0 - b.z);
        const p = evalUTrackForVariant(sCand, '610');
        const lenXZ = Math.max(1e-6, Math.hypot(p.tx, p.tz));
        const nxU = -p.tz / lenXZ;
        const nzU = p.tx / lenXZ;
        const dyEntry = Math.abs(b.y - p.y);
        const latEntry = (b.x - p.x) * nxU + (b.z - p.z) * nzU;
        const vProj = b.vx * p.tx + b.vy * p.ty + b.vz * p.tz;
        if (dyEntry <= 1.2 && Math.abs(latEntry) <= 2.6 && vProj > 0) {
          const newX = p.x + latEntry * nxU;
          const newZ = p.z + latEntry * nzU;
          const jumpMm = Math.hypot(newX - b.x, p.y - b.y, newZ - b.z);
          if (jumpMm > state.maxTransitionJumpMm) {
            state.maxTransitionJumpMm = jumpMm;
            state.maxTransitionJumpPair = `Cầu→U Bóng #${b.id}`;
          }
          b.stage = 'in_u';
          b.enteredU = true;
          if (state.firstInUTime === null) state.firstInUTime = Number(state.t.toFixed(2));
          b.uS = sCand;
          b.uV = vProj; // Chiếu tiếp tuyến thật, KHÔNG ép vận tốc!
          b.uLat = Math.max(-2.0, Math.min(2.0, latEntry));
          b.uLatV = b.vx * nxU + b.vz * nzU;
          b.x = newX;
          b.y = p.y;
          b.z = newZ;
          inUCountNow++;
          continue;
        }
      }

      // Kiểm lỗi TRUNG THỰC: lăn ngược ra khỏi sân (chỉ với bóng đã qua cửa nhận), rơi hụt gầm chân thang, kẹt chết lực
      if (b.stage === 'field_intake' || b.stage === 'elevator') {
        if (b.enteredIntake && !b.hitClosedGate && !b.wasInSideExit && b.z > 168) {
          b.stage = 'rolled_back';
          continue;
        }
        if (b.y < 12 && b.z < 46 && b.x >= -88 && b.x <= 88) {
          b.stage = 'dropped';
          continue;
        }
        if (b.enteredIntake && Math.hypot(b.vx, b.vy, b.vz) < 6.0 && state.t > 0.6) {
          b.stallTime += h;
          if (b.stallTime > 2.2) {
            b.stage = 'jammed';
            continue;
          }
        } else {
          b.stallTime = Math.max(0, b.stallTime - h * 2);
        }
      }
    }

    // 5) Bộ điều khiển S3 MG90S THẬT:
    //    - 9 bóng (QA3): đủ 9 vào U là xả từng quả.
    //    - 12 bóng (QA4): đủ 9 trong U + 3 dư thoát hẳn ổn định -> TẠM DỪNG xem ('paused_full9'),
    //      chờ người dùng bấm “Tiếp tục xả S3” mới xả từng quả như QA3!
    const totalEnteredU = state.balls.filter((b) => b.enteredU).length;
    let inTrayNow = 0;
    let flatInTrayNow = 0;
    let inIntakeElevUNow = 0;
    for (const b of state.balls) {
      if (b.stage === 'field_intake' || b.stage === 'elevator' || b.stage === 'in_u') inIntakeElevUNow++;
      if (b.stage === 'in_tray') {
        inTrayNow++;
        if (isBallFlatOnTrayFloor(b.x, b.y, b.z, R)) flatInTrayNow++;
      }
    }
    if (totalEnteredU >= 9 && state.allNineInUTime === null) {
      state.allNineInUTime = Number(state.t.toFixed(2));
      if (!is12Mode || !state.stopAtFull9Plus3) {
        state.s3Phase = 'wait_discharge';
        state.s3Timer = 0;
      }
    }

    // Chế độ 12 bóng: theo dõi lúc 9 bóng nằm trong U + 3 bóng dư đã thoát hẳn (KHÔNG văng xa!) & nằm yên
    if (is12Mode && state.stopAtFull9Plus3 && state.s3Phase === 'holding_all') {
      const threeExcessReady =
        excessCountNow >= 3 && excessExitedNow >= 3 && flungFarNow === 0 && maxExcessSpeed < 12.0;
      if (threeExcessReady && state.excessSettledTime === null) {
        state.excessSettledTime = Number(state.t.toFixed(2));
      }
      if (inUCountNow === 9 && threeExcessReady) {
        state.pauseSettleTimerS += h;
        if (state.pauseSettleTimerS >= 0.55) {
          state.awaitingDischargeResume = true;
          state.s3Phase = 'paused_full9';
          state.s3Timer = 0;
          state.history.push(captureFull9Snapshot(state));
        }
      } else {
        state.pauseSettleTimerS = 0;
      }
    }

    // Điều kiện ổn định toàn hệ: tất cả bóng nhận (9 quả) không còn trên sân/thang/U và bóng ngoài khay yên
    const activeCoreBalls = state.balls.filter(
      (b) => b.stage === 'field_intake' || b.stage === 'elevator' || b.stage === 'in_u'
    ).length;
    if (activeCoreBalls === 0 && maxPostUSpeed < 12.0 && !state.awaitingDischargeResume) {
      state.settleTimerS += h;
    } else {
      state.settleTimerS = 0;
    }

    if (flatInTrayNow === 9 && state.settleTimerS >= 0.4) {
      state.s3Phase = 'done';
    } else if (state.s3Phase === 'paused_full9') {
      state.s3TargetDeg = 40; // Giữ đóng chặt để người dùng quan sát 9 trong U + 3 dư ngoài sân!
    } else if (state.s3Phase === 'wait_discharge') {
      state.s3TargetDeg = 40;
      state.s3Timer += h;
      if (state.s3Timer >= 0.95) {
        state.s3Phase = 'release_one';
        state.s3Timer = 0;
      }
    } else if (state.s3Phase === 'release_one') {
      state.s3TargetDeg = -40;
      state.s3Timer += h;
      if (state.s3Timer >= 0.62) {
        state.s3Phase = inUCountNow > 0 ? 'reset_catch' : 'draining';
        state.s3Timer = 0;
      }
    } else if (state.s3Phase === 'reset_catch') {
      state.s3TargetDeg = 40;
      state.s3Timer += h;
      if (state.s3Timer >= 0.72) {
        state.s3Phase = inUCountNow > 0 ? 'release_one' : 'draining';
        state.s3Timer = 0;
      }
    } else if (state.s3Phase === 'draining') {
      state.s3TargetDeg = -40;
    }

    // Lưu lịch sử snapshot để tua / dừng / chạy chậm
    if (state.t >= state.nextSnapshotT) {
      state.secondaryBelt = solveSecondaryBeltGeometry(
        state.opts.secondaryRatio,
        state.frontRoller.liftMm,
        state.assistRoller.liftMm
      );
      state.history.push(captureFull9Snapshot(state));
      state.nextSnapshotT += SNAP_INTERVAL;
    }

    // Kiểm tra điều kiện dừng tự nhiên sau khi ổn định hoàn toàn (hoặc hết giờ 45 s)
    if (inIntakeElevUNow === 0 && !state.awaitingDischargeResume && state.settleTimerS >= 1.2) {
      state.finished = true;
      const stacked = inTrayNow - flatInTrayNow;
      const outCnt = 9 - inTrayNow;
      const passedS3 = state.balls.filter((b) => b.lastPassedS3).length;
      const leftS1 = state.balls.filter((b) => b.leftS1Edge).length;
      const reSucked = state.balls.filter((b) => b.reSucked).length;
      const flungFar = state.balls.filter(
        (b) =>
          (b.stage === 'excess_outside' ||
            (b.stage === 'field_intake' && (b.hitClosedGate || b.wasInSideExit))) &&
          isBallFlungFar(b.x, b.z)
      ).length;
      const excessClear = state.balls.filter(
        (b) =>
          b.stage === 'excess_outside' &&
          !isBallFlungFar(b.x, b.z) &&
          isBallFullyExitedSideLane(b.x, b.y, b.z)
      ).length;
      if (
        flatInTrayNow === 9 &&
        outCnt === 0 &&
        (!is12Mode || (excessClear === 3 && reSucked === 0 && flungFar === 0))
      ) {
        state.s3Phase = 'done';
        state.finishReason = is12Mode
          ? `Ổn định hoàn tất: 9/9 nằm phẳng trong khay + ${excessClear}/3 dư thoát hẳn (văng xa: ${flungFar}, hút lại: ${reSucked}, qua S3: ${passedS3}, rời S1: ${leftS1}, t=${state.t.toFixed(2)}s)`
          : `Ổn định hoàn tất: 9/9 nằm phẳng trong khay gốc (qua S3: ${passedS3}, rời S1: ${leftS1}, t=${state.t.toFixed(2)}s)`;
      } else {
        state.finishReason = is12Mode
          ? `Ổn định có lỗi: ${inTrayNow}/9 khay (${flatInTrayNow} phẳng, ${stacked} chồng), ${excessClear}/3 dư thoát hẳn, văng xa ${flungFar}, hút lại ${reSucked} (t=${state.t.toFixed(2)}s)`
          : `Ổn định có lỗi: ${inTrayNow}/9 trong khay (${flatInTrayNow} phẳng, ${stacked} chồng), ${outCnt} ngoài khay/kẹt (t=${state.t.toFixed(2)}s)`;
      }
      break;
    }
    const maxTimeS = is12Mode ? 55.0 : 40.0;
    if (state.t >= maxTimeS) {
      state.finished = true;
      const stacked = inTrayNow - flatInTrayNow;
      const inU = state.balls.filter((b) => b.stage === 'in_u').length;
      const flungFar = state.balls.filter(
        (b) =>
          (b.stage === 'excess_outside' ||
            (b.stage === 'field_intake' && (b.hitClosedGate || b.wasInSideExit))) &&
          isBallFlungFar(b.x, b.z)
      ).length;
      const excessClear = state.balls.filter(
        (b) =>
          (b.stage === 'excess_outside' || b.stage === 'field_intake') &&
          !isBallFlungFar(b.x, b.z) &&
          isBallFullyExitedSideLane(b.x, b.y, b.z)
      ).length;
      state.finishReason = is12Mode
        ? `Hết ${maxTimeS}s: ${inTrayNow}/9 khay (${flatInTrayNow} phẳng, ${stacked} chồng), ${inU} trong U, ${excessClear}/3 dư thoát hẳn, văng xa ${flungFar}`
        : `Hết ${maxTimeS}s: ${inTrayNow}/9 trong khay (${flatInTrayNow} phẳng, ${stacked} chồng), ${inU} còn trong U, ${9 - inTrayNow - inU} ngoài khay/chưa xong`;
      break;
    }
  }

  // Đồng bộ đai phụ cuối frame
  state.secondaryBelt = solveSecondaryBeltGeometry(
    state.opts.secondaryRatio,
    state.frontRoller.liftMm,
    state.assistRoller.liftMm
  );
  if (state.finished) {
    state.history.push(captureFull9Snapshot(state));
  }
}
