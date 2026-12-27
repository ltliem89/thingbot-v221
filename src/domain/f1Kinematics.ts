/**
 * F1 · 9 bóng — Mô-đun hình học & động học thuần TypeScript (mm, rad, s).
 * Hệ tọa độ: +X trái, +Y lên, +Z tiến.
 * Độc lập hoàn toàn với V22 8 bóng.
 * Lưu ý trung thực: Mô phỏng động học · chưa thử vật lý.
 */

export const F1_SPEC = {
  ballDiameter: 40,
  ballRadius: 20,
  ballCount: 9,

  // Bao thân xe (mm): X ∈ [-145, 145], Y ∈ [0, 454], Z ∈ [-146, 146]
  bodyW: 290,
  bodyL: 292,
  bodyH: 454,
  wheelDiameter: 65,
  wheelRadius: 32.5,

  // Con lăn trước Ø60 × 160, trục ngang Y67 Z115, nhún lên tối đa 6 mm
  frontRollerDia: 60,
  frontRollerR: 30,
  frontRollerLen: 160,
  frontRollerY: 67,
  frontRollerZ: 115,
  frontRollerMaxLift: 6,

  // Miệng thu rộng 170, mép Y5 Z100 -> phễu về họng 46 lệch phải X-20
  mouthW: 170,
  mouthLipY: 5,
  mouthLipZ: 100,
  throatW: 46,
  laneX: -20,

  // Con lăn phụ Ø22 tại X-10, Y51.5, Z72.5 (gối trượt nhún dọc tối đa 8 mm, >=6 mm)
  assistRollerDia: 22,
  assistRollerR: 11,
  assistRollerX: -10,
  assistRollerY: 51.5,
  assistRollerZ: 72.5,
  assistRollerLen: 46,
  assistRollerMaxLift: 8.0,

  // Hai đai GT2-672 36T, cách tâm 300 mm, dịch lùi −10 mm: dưới Y48 Z0, trên Y341.94 Z60, tâm X-20
  beltLength: 672,
  pulleyTeeth: 36,
  pulleyPitchR: (36 * 2) / (2 * Math.PI), // 11.459156 mm
  beltCenterDist: 300,
  bsloY: 48,
  bsloZ: 0,
  bshiY: 341.94,
  bshiZ: 60,
  beltHalfSpanX: 27, // đai ở X = -20 ± 27 (-47 và +7)
  beltWidth: 6,
  beltThickness: 2.2,

  // Cánh chẻ đôi bước 56 mm (672 / 56 = 12 cánh), tốc độ 220 mm/s
  paddlePitch: 56,
  paddleCount: 12,
  beltSpeedMmS: 220,
  ballOrbitR: 34.16, // 376.10 - 341.94 exact!
  paddleTipR: 39.0,
  paddleSlotHalfW: 8.0, // khe giữa 16 mm (X ∈ [-28, -12]) cho lưỡi lược 15 mm

  // Đỉnh chuyển tiếp & cầu ngang 32 mm về Z28 Y369.45 (dốc 11.74° -> nối êm máng U 9°)
  crestY: 376.10,
  crestZ: 60.0,
  bridgeEndY: 369.45,
  bridgeEndZ: 28.0,
  bridgeHorizLen: 32.0,

  // Máng U một làn: rộng lòng 44, thành dày 1.5 cao 30, dốc 9°, s ∈ [0, 394.496]
  uInnerW: 44,
  uWallThick: 1.5,
  uWallHeight: 30,
  uFloorThick: 2.5,
  uSlopeDeg: 9,
  uSlopeRad: (9 * Math.PI) / 180,
  uTanSlope: Math.tan((9 * Math.PI) / 180),
  uSeg1Len: 60, // Z=28 -> Z=-32 tại X=-20
  uCurveR: 60, // tâm (X=40, Z=-32), nửa vòng sau qua Z=-92 ra X=100
  uSeg3Len: 146, // Z=-32 -> Z=114 tại X=100
  uHorizLen: 60 + Math.PI * 60 + 146, // 394.495559...

  // Dừng tâm bóng đầu cách cửa 25 mm, các tâm sau cách 42 mm theo s
  uFirstStopFromGate: 25,
  uBallSpacingS: 42,

  // Thời gian dừng khi đủ 9/9 trong máng U (auto cycle)
  holdFullSeconds: 3.0,

  // Khay nhận phía trước cửa xả X=100
  chuteEndZ: 232,
  chuteEndFloorY: 204,
  trayCenterX: 100,
  trayMinZ: 244,
  trayMaxZ: 422,
  trayWidth: 144,
  trayFloorY: 8,
  trayWallH: 32,
} as const;

// Vector hướng dây nâng đi lên (BSLO -> BSHI) trong mặt phẳng (Z, Y)
const _dZ = F1_SPEC.bshiZ - F1_SPEC.bsloZ; // 60
const _dY = F1_SPEC.bshiY - F1_SPEC.bsloY; // 293.94
const _elevLen = Math.hypot(_dZ, _dY); // 300.0012
export const F1_ELEV_T_Z = _dZ / _elevLen;
export const F1_ELEV_T_Y = _dY / _elevLen;
// Pháp tuyến hướng ra mặt trước (+Z) của nhánh nâng đi lên
export const F1_ELEV_N_Z = _dY / _elevLen; // +0.9798
export const F1_ELEV_N_Y = -_dZ / _elevLen; // -0.2000
export const F1_ELEV_LEN = _elevLen;
export const F1_ELEV_TILT_RAD = Math.atan2(_dZ, _dY); // +0.20136 rad (+11.537°)
export const F1_CREST_START_ANGLE = Math.atan2(F1_ELEV_N_Y, F1_ELEV_N_Z); // -11.537°
export const F1_CREST_END_ANGLE = Math.PI / 2; // +90°
export const F1_CREST_ARC_LEN =
  F1_SPEC.ballOrbitR * (F1_CREST_END_ANGLE - F1_CREST_START_ANGLE);

export const F1_BRIDGE_LEN = Math.hypot(
  F1_SPEC.bridgeHorizLen,
  F1_SPEC.crestY - F1_SPEC.bridgeEndY
);

export const F1_U_FIRST_S = F1_SPEC.uHorizLen - F1_SPEC.uFirstStopFromGate; // 369.496
export const F1_S3_FRONT_GATE_S = F1_SPEC.uHorizLen - 3.0; // 391.496 (mặt sau chạm nhẹ trước bóng 1 tại 389.5)
export const F1_S3_REAR_GATE_S = F1_U_FIRST_S - 21.0; // 348.496 (nằm gọn giữa bóng 1 tại 369.5 và bóng 2 tại 327.5)

export const F1_PICKUP_Z = F1_SPEC.bsloZ + F1_SPEC.ballOrbitR * F1_ELEV_N_Z; // 43.47
export const F1_PICKUP_Y = F1_SPEC.bsloY + F1_SPEC.ballOrbitR * F1_ELEV_N_Y; // 41.17
export const F1_TOP_TAN_Z = F1_SPEC.bshiZ + F1_SPEC.ballOrbitR * F1_ELEV_N_Z; // 103.47
export const F1_TOP_TAN_Y = F1_SPEC.bshiY + F1_SPEC.ballOrbitR * F1_ELEV_N_Y; // 335.11

export interface F1PoseYZ {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
}

/** Tính tọa độ và tiếp tuyến tâm bóng trên đường máng U theo hình chiếu ngang s ∈ [0, uHorizLen] */
export function evalUTrack(sRaw: number): F1PoseYZ {
  const s = Math.max(0, Math.min(F1_SPEC.uHorizLen, sRaw));
  const L1 = F1_SPEC.uSeg1Len;
  const R = F1_SPEC.uCurveR;
  const L2 = Math.PI * R;
  let x = 0;
  let z = 0;
  let dx = 0;
  let dz = 0;
  if (s <= L1) {
    x = F1_SPEC.laneX;
    z = F1_SPEC.bridgeEndZ - s;
    dx = 0;
    dz = -1;
  } else if (s <= L1 + L2) {
    const phi = Math.PI + (s - L1) / R;
    x = 40 + R * Math.cos(phi);
    z = -32 + R * Math.sin(phi);
    dx = -Math.sin(phi);
    dz = Math.cos(phi);
  } else {
    const u = s - (L1 + L2);
    x = 100;
    z = -32 + u;
    dx = 0;
    dz = 1;
  }
  const y = F1_SPEC.bridgeEndY - s * F1_SPEC.uTanSlope;
  const dy = -F1_SPEC.uTanSlope;
  const inv = 1 / Math.hypot(dx, dy, dz);
  return { x, y, z, tx: dx * inv, ty: dy * inv, tz: dz * inv };
}

/** Tư thế (z, y, angle) của một cánh gạt tại vị trí beltS ∈ [0, 672) */
export function evalF1PaddlePose(beltS: number): {
  y: number;
  z: number;
  ny: number;
  nz: number;
} {
  const L = F1_SPEC.beltLength;
  const s = ((beltS % L) + L) % L;
  const R = F1_SPEC.pulleyPitchR;
  const arcHalf = Math.PI * R; // 36 mm
  const straight = F1_ELEV_LEN; // 300 mm

  // 0 .. straight: nhánh lên (+Z, từ BSLO đến BSHI)
  if (s < straight) {
    const f = s / straight;
    return {
      z: F1_SPEC.bsloZ + f * _dZ + R * F1_ELEV_N_Z,
      y: F1_SPEC.bsloY + f * _dY + R * F1_ELEV_N_Y,
      nz: F1_ELEV_N_Z,
      ny: F1_ELEV_N_Y,
    };
  }
  // straight .. straight + arcHalf: cung trên BSHI (quay CCW trong mặt phẳng (Z,Y))
  if (s < straight + arcHalf) {
    const ang = F1_CREST_START_ANGLE + ((s - straight) / arcHalf) * Math.PI;
    const nz = Math.cos(ang);
    const ny = Math.sin(ang);
    return {
      z: F1_SPEC.bshiZ + R * nz,
      y: F1_SPEC.bshiY + R * ny,
      nz,
      ny,
    };
  }
  // straight + arcHalf .. 2*straight + arcHalf: nhánh hồi (-Z, từ BSHI về BSLO)
  if (s < 2 * straight + arcHalf) {
    const f = (s - (straight + arcHalf)) / straight;
    const bnz = -F1_ELEV_N_Z;
    const bny = -F1_ELEV_N_Y;
    return {
      z: F1_SPEC.bshiZ - f * _dZ + R * bnz,
      y: F1_SPEC.bshiY - f * _dY + R * bny,
      nz: bnz,
      ny: bny,
    };
  }
  // cung dưới BSLO
  const ang = F1_CREST_START_ANGLE + Math.PI + ((s - (2 * straight + arcHalf)) / arcHalf) * Math.PI;
  const nz = Math.cos(ang);
  const ny = Math.sin(ang);
  return {
    z: F1_SPEC.bsloZ + R * nz,
    y: F1_SPEC.bsloY + R * ny,
    nz,
    ny,
  };
}

/** Tính độ cao mặt sàn miệng/phễu theo Z ∈ [43, 175] */
export function evalMouthFloorY(z: number): number {
  if (z >= 132) return 0;
  if (z >= F1_SPEC.mouthLipZ) {
    const t = (132 - z) / (132 - F1_SPEC.mouthLipZ);
    return t * F1_SPEC.mouthLipY;
  }
  return F1_SPEC.mouthLipY;
}

// ---------- Đường nạp liên tục từ mặt sân -> miệng -> phễu -> thang -> đỉnh -> cầu -> U ----------
function cubicBezier(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

// Bảng tra độ dài cung cho đoạn phễu (Z=100 -> Z=43.47, X=0 -> -20, Y=25 -> 41.17)
interface PathSample {
  d: number;
  x: number;
  y: number;
  z: number;
}

const _funnelSamples: PathSample[] = [];
(function buildFunnelLUT() {
  const N = 80;
  let acc = 0;
  let px = 0, py = 25, pz = 100;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // Điểm điều khiển giữ tâm bóng êm dưới con lăn phụ (Z=72.5, trượt <=5.2 mm) và nối tiếp tuyến C1 vào thang nâng (Z=33.47, Y=41.17)
    const x = cubicBezier(0, -9, -20, F1_SPEC.laneX, t);
    const z = cubicBezier(100, 75, F1_PICKUP_Z - 16 * F1_ELEV_T_Z, F1_PICKUP_Z, t);
    const y = cubicBezier(25, 25.0, F1_PICKUP_Y - 16 * F1_ELEV_T_Y, F1_PICKUP_Y, t);
    if (i > 0) acc += Math.hypot(x - px, y - py, z - pz);
    _funnelSamples.push({ d: acc, x, y, z });
    px = x; py = y; pz = z;
  }
})();
export const F1_FUNNEL_LEN = _funnelSamples[_funnelSamples.length - 1].d;

function evalFunnelAt(dRaw: number): F1PoseYZ {
  const d = Math.max(0, Math.min(F1_FUNNEL_LEN, dRaw));
  let lo = 0, hi = _funnelSamples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (_funnelSamples[mid].d <= d) lo = mid; else hi = mid;
  }
  const a = _funnelSamples[lo];
  const b = _funnelSamples[hi];
  const f = b.d > a.d ? (d - a.d) / (b.d - a.d) : 0;
  const x = a.x + f * (b.x - a.x);
  const y = a.y + f * (b.y - a.y);
  const z = a.z + f * (b.z - a.z);
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const inv = 1 / Math.max(1e-6, Math.hypot(dx, dy, dz));
  return { x, y, z, tx: dx * inv, ty: dy * inv, tz: dz * inv };
}

/** Vị trí tâm bóng xếp hàng chờ trước miệng (từ Z=175 đi thẳng tới 100) */
export function evalApproachZ(zStart: number, zTarget: number, u: number): F1PoseYZ {
  const z = zStart + (zTarget - zStart) * u;
  const y = F1_SPEC.ballRadius + evalMouthFloorY(z);
  return { x: 0, y, z, tx: 0, ty: 0, tz: -1 };
}

// Tính đường cong tiếp đất máng S1 -> rơi xuống khay nhận
const CHUTE_START_Z = F1_SPEC.uCurveR * 0 + 114; // 114
const CHUTE_START_Y = F1_SPEC.bridgeEndY - F1_SPEC.uHorizLen * F1_SPEC.uTanSlope; // 306.97
const CHUTE_END_Z = F1_SPEC.chuteEndZ; // 232
const CHUTE_END_Y = F1_SPEC.chuteEndFloorY + F1_SPEC.ballRadius; // 224
export const F1_CHUTE_LEN = Math.hypot(CHUTE_END_Z - CHUTE_START_Z, CHUTE_START_Y - CHUTE_END_Y);
export const F1_CHUTE_ANGLE_RAD = Math.atan2(CHUTE_START_Y - CHUTE_END_Y, CHUTE_END_Z - CHUTE_START_Z);

export function getTraySlotXZ(index0to8: number): { x: number; z: number } {
  // Lấp hàng xa (+Z=396) -> giữa (350) -> gần (304); ở mỗi hàng đặt 2 biên trước, giữa sau để bóng rơi tại (100, 260) không bao giờ chạm bóng đã nằm!
  const slots: [number, number][] = [
    [44, 396],
    [-44, 396],
    [0, 396],
    [44, 350],
    [-44, 350],
    [0, 350],
    [44, 304],
    [-44, 304],
    [0, 304],
  ];
  const [dx, z] = slots[Math.max(0, Math.min(8, index0to8))];
  return { x: F1_SPEC.trayCenterX + dx, z };
}

/** Xuất điểm tọa độ mẫu dọc đường máng U + cầu để dựng geometry 3D chính xác */
export function sampleFullUAndBridge(): F1PoseYZ[] {
  const pts: F1PoseYZ[] = [];
  // Cầu ngang 42 mm từ Z=70 xuống Z=28 (mép sau lưỡi lược)
  const bridgeSteps = 10;
  for (let i = 0; i < bridgeSteps; i++) {
    const f = i / bridgeSteps;
    pts.push({
      x: F1_SPEC.laneX,
      y: F1_SPEC.crestY + f * (F1_SPEC.bridgeEndY - F1_SPEC.crestY),
      z: F1_SPEC.crestZ + f * (F1_SPEC.bridgeEndZ - F1_SPEC.crestZ),
      tx: 0,
      ty: -Math.sin(F1_SPEC.uSlopeRad),
      tz: -Math.cos(F1_SPEC.uSlopeRad),
    });
  }
  const uSteps = 90;
  for (let i = 0; i <= uSteps; i++) {
    pts.push(evalUTrack((i / uSteps) * F1_SPEC.uHorizLen));
  }
  return pts;
}

// ---------- Mốc thời gian chu trình F1 · 9 bóng (đơn vị: giây) ----------
export type F1Mode = 'auto' | 'load_hold';

export type F1BallStage =
  | 'waiting'
  | 'approaching'
  | 'funneling'
  | 'elevating'
  | 'cresting'
  | 'bridging'
  | 'in_u'
  | 'chuting'
  | 'dropping'
  | 'in_tray';

export interface F1BallState {
  id: number; // 1..9
  stage: F1BallStage;
  x: number;
  y: number;
  z: number;
  // Góc quay cộng dồn để bóng lăn thật không trượt
  spinX: number;
  spinY: number;
  spinZ: number;
  uS: number | null; // vị trí s trong máng U (nếu đang ở in_u)
  elevProgress: number; // 0..1 nếu đang ở elevating/cresting
}

export interface F1FrameState {
  time: number;
  totalDuration: number;
  phaseLabel: string;
  phaseCode: 'INTAKE' | 'HOLD_FULL' | 'WAIT_MANUAL' | 'DISCHARGE' | 'DONE';
  holdCountdownS: number; // 3.0 -> 0.0 khi dừng đủ 9/9
  beltS: number; // vị trí đai mm ∈ [0, 672)
  rollerAngleRad: number;
  rollerLiftMm: number; // 0..6 mm
  assistAngleRad: number;
  assistLiftMm: number; // 0..8 mm (gối trượt nhún dọc >=6 mm)
  frontGateLiftMm: number; // 0 = đóng, 44 = mở (tham chiếu)
  rearGateLiftMm: number; // 0 = đóng, 44 = mở (tham chiếu)
  s3RockerAngleDeg: number; // 1 servo S3 MG90S bập bênh 2 chốt liền khối: +40° CHẶN ↔ -40° XẢ
  balls: F1BallState[];
  counts: {
    waiting: number;
    inTransit: number;
    inU: number;
    discharged: number;
    remaining: number; // chưa vào khay nhận (9 - discharged)
    inRobot: number; // đã vào họng chưa ra khỏi cửa xả
  };
  minBallPairMm: number;
}

// Hằng số định thời chính xác đồng bộ 100% với beltSpeed = 220 mm/s và paddlePitch = 56 mm
const PADDLES_PER_BALL = 4; // 4 * 56 = 224 mm khoảng cách cánh giữa các bóng
const PICK_INTERVAL = (PADDLES_PER_BALL * F1_SPEC.paddlePitch) / F1_SPEC.beltSpeedMmS; // 1.01818 s
const T_APPROACH = 0.42; // Z=175 -> Z=100 (178 mm/s)
const T_FUNNEL = 0.42; // Z=100 -> Z=33.47 (~166 mm/s, nối C1 êm vào thang)
const T_FIRST_PICK = 1.0; // thời điểm bóng 1 được cánh gạt số 0 hốt lên đúng vị trí s_elev = 0
const T_ELEV = F1_ELEV_LEN / F1_SPEC.beltSpeedMmS; // 1.3636 s
const T_CREST = F1_CREST_ARC_LEN / F1_SPEC.beltSpeedMmS; // 0.2752 s
const T_BRIDGE = F1_BRIDGE_LEN / 195; // 0.2181 s
const U_ROLL_SPEED = 240; // mm/s dọc hình chiếu ngang s (lăn êm mượt)

// Các thời điểm chính xác cho từng bóng i = 0..8
const _pickTimes = Array.from({ length: 9 }, (_, i) => T_FIRST_PICK + i * PICK_INTERVAL);
const _uEnterTimes = _pickTimes.map((tp) => tp + T_ELEV + T_CREST + T_BRIDGE);

// Thời điểm mỗi bóng dừng đúng ở slot trong máng U (k = 0..8 tính từ đầu máng)
function ballStopS(slotIdx: number): number {
  return F1_U_FIRST_S - slotIdx * F1_SPEC.uBallSpacingS;
}

export const F1_LOAD_COMPLETE_TIME = (() => {
  const lastEnter = _uEnterTimes[8];
  const lastTravel = ballStopS(8) / U_ROLL_SPEED; // 33.496 / 240 = 0.14 s
  return lastEnter + lastTravel + 0.35; // ~11.40 s
})();

// Chu trình S3 hai chốt đóng mở luân phiên (1.85 s mỗi quả)
export const F1_S3_STEP_REAR_CLOSE = 0.22;
export const F1_S3_STEP_FRONT_OPEN = 0.20;
export const F1_S3_STEP_EXIT_ROLL = 0.56; // đủ cho bóng 1 rời cửa xả + trôi qua máng S1
export const F1_S3_STEP_FRONT_CLOSE = 0.20;
export const F1_S3_STEP_REAR_OPEN = 0.20;
export const F1_S3_STEP_ADVANCE = 0.42; // bóng 2..9 dồn lên đúng 42 mm (100 mm/s)
export const F1_S3_CYCLE_DUR =
  F1_S3_STEP_REAR_CLOSE +
  F1_S3_STEP_FRONT_OPEN +
  F1_S3_STEP_EXIT_ROLL +
  F1_S3_STEP_FRONT_CLOSE +
  F1_S3_STEP_REAR_OPEN +
  F1_S3_STEP_ADVANCE; // 1.80 s

const T_CHUTE = 0.52;
const T_DROP = 0.46;
const T_SETTLE = 0.36;

export const F1_DISCHARGE_START_AUTO = F1_LOAD_COMPLETE_TIME + F1_SPEC.holdFullSeconds;
export const F1_AUTO_TOTAL_DURATION =
  F1_DISCHARGE_START_AUTO + 8 * F1_S3_CYCLE_DUR + (F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN + F1_S3_STEP_EXIT_ROLL + T_CHUTE + T_DROP + T_SETTLE + 0.6);

// Hàm tiện ích smoothstep
function smooth01(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

/**
 * Tính toàn bộ trạng thái động học F1 tại thời điểm `tRaw` (hoàn toàn thuần túy & tất định!).
 * @param tRaw Thời gian (s)
 * @param mode 'auto' (chạy full tự dừng 3 s rồi xả hết) hoặc 'load_hold' (nạp 9 chờ xả từng quả)
 * @param manualReleaseTimes Mốc thời gian bấm "Xả 1" ở chế độ load_hold
 */
export function computeF1Frame(
  tRaw: number,
  mode: F1Mode = 'auto',
  manualReleaseTimes: readonly number[] = []
): F1FrameState {
  const totalDuration = mode === 'auto' ? F1_AUTO_TOTAL_DURATION : F1_LOAD_COMPLETE_TIME;
  const t = Math.max(0, tRaw);

  // Đai chạy đồng bộ đúng 220 mm/s; khóa đúng để tại t = _pickTimes[i], một cánh gạt ở đúng s_elev = -20 (ôm đáy bóng!)
  const beltOffset0 = -20 - T_FIRST_PICK * F1_SPEC.beltSpeedMmS;
  const beltS = ((beltOffset0 + t * F1_SPEC.beltSpeedMmS) % F1_SPEC.beltLength + F1_SPEC.beltLength) % F1_SPEC.beltLength;

  // Tốc độ góc con lăn trước (Ø60 -> R=30) kéo bóng êm hơn băng ~1.05x
  const rollerAngleRad = (t * F1_SPEC.beltSpeedMmS * 1.05) / F1_SPEC.frontRollerR;
  const assistAngleRad = (t * F1_SPEC.beltSpeedMmS * 1.05) / F1_SPEC.assistRollerR;

  // Xác định thời điểm bắt đầu xả của từng quả k = 0..8
  const releaseStarts: (number | null)[] = Array(9).fill(null);
  if (mode === 'auto') {
    for (let k = 0; k < 9; k++) {
      releaseStarts[k] = F1_DISCHARGE_START_AUTO + k * F1_S3_CYCLE_DUR;
    }
  } else {
    for (let k = 0; k < Math.min(9, manualReleaseTimes.length); k++) {
      releaseStarts[k] = manualReleaseTimes[k];
    }
  }

  // Trạng thái 1 servo S3 MG90S bập bênh 2 chốt liền khối (+40° CHẶN ↔ -40° XẢ, quét không cấn bóng #1/#2)
  let frontGateLiftMm = 0;
  let rearGateLiftMm = 44;
  let s3RockerAngleDeg = 40; // mặc định CHẶN (+40°: chốt trước hạ chặn #1, chốt sau nhấc lên)
  let activeReleaseIdx = -1;
  let relTau = 0;
  for (let k = 0; k < 9; k++) {
    const rs = releaseStarts[k];
    if (rs === null) continue;
    const tau = t - rs;
    if (tau >= 0 && tau < F1_S3_CYCLE_DUR) {
      activeReleaseIdx = k;
      relTau = tau;
      const t1 = F1_S3_STEP_REAR_CLOSE;
      const t2 = t1 + F1_S3_STEP_FRONT_OPEN;
      const t3 = t2 + F1_S3_STEP_EXIT_ROLL;
      const t4 = t3 + F1_S3_STEP_FRONT_CLOSE;
      const t5 = t4 + F1_S3_STEP_REAR_OPEN;
      if (tau < t2) {
        // 1 servo xoay mượt từ +40° (CHẶN) -> -40° (XẢ: chốt sau hạ khóa #2, chốt trước nhấc mở #1)
        const p = smooth01(tau / t2);
        s3RockerAngleDeg = 40 - 80 * p;
        rearGateLiftMm = 44 * (1 - p);
        frontGateLiftMm = 44 * p;
      } else if (tau < t3) {
        // Giữ -40° cho bóng #1 lọt hẳn ra máng S1
        s3RockerAngleDeg = -40;
        rearGateLiftMm = 0;
        frontGateLiftMm = 44;
      } else if (tau < t5) {
        // 1 servo trả ngược từ -40° -> +40° (chốt trước đóng lại, chốt sau nhấc cho #2 dồn xuống)
        const p = smooth01((tau - t3) / (t5 - t3));
        s3RockerAngleDeg = -40 + 80 * p;
        frontGateLiftMm = 44 * (1 - p);
        rearGateLiftMm = 44 * p;
      } else {
        s3RockerAngleDeg = 40;
        rearGateLiftMm = 44;
        frontGateLiftMm = 0;
      }
      break;
    }
  }

  // Số quả đã hoàn tất bước đẩy qua chốt sau trước thời điểm t
  let fullyReleasedCount = 0;
  for (let k = 0; k < 9; k++) {
    const rs = releaseStarts[k];
    if (rs !== null && t >= rs + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN) {
      fullyReleasedCount++;
    }
  }

  // Dịch tiến của hàng đợi trong máng U (liên tục không giật!)
  const queueAdvanceCount = (() => {
    let adv = 0;
    for (let k = 0; k < 9; k++) {
      const rs = releaseStarts[k];
      if (rs === null) continue;
      const tAdv0 =
        rs +
        F1_S3_STEP_REAR_CLOSE +
        F1_S3_STEP_FRONT_OPEN +
        F1_S3_STEP_EXIT_ROLL +
        F1_S3_STEP_FRONT_CLOSE +
        F1_S3_STEP_REAR_OPEN;
      if (t >= tAdv0 + F1_S3_STEP_ADVANCE) {
        adv += 1;
      } else if (t > tAdv0) {
        adv += smooth01((t - tAdv0) / F1_S3_STEP_ADVANCE);
      }
    }
    return adv;
  })();

  let rollerLiftMm = 0;
  let assistLiftMm = 0;
  const balls: F1BallState[] = [];

  for (let i = 0; i < 9; i++) {
    const tp = _pickTimes[i];
    const tFunnelStart = tp - T_FUNNEL;
    const tApproachStart = tFunnelStart - T_APPROACH;
    const tElevEnd = tp + T_ELEV;
    const tCrestEnd = tElevEnd + T_CREST;
    const tUEnter = tCrestEnd + T_BRIDGE;

    const rs = releaseStarts[i];
    const tExitGateOpen = rs !== null ? rs + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN : Infinity;

    let stage: F1BallStage = 'waiting';
    let x = 0, y = 20, z = 175 + i * 44;
    let spinX = 0, spinY = 0, spinZ = 0;
    let uS: number | null = null;
    let elevProgress = 0;

    // 1. Đang chờ ở mặt sân trước miệng (tự dồn tiến mượt mà theo từng đợt)
    if (t < tApproachStart) {
      stage = 'waiting';
      // Đếm vị trí hàng chờ: lúc t=0 xếp từ Z=175..527, mỗi quả vào lại dồn nhẹ 44 mm về gần miệng
      let shift = 0;
      for (let j = 0; j < i; j++) {
        const jStart = _pickTimes[j] - T_FUNNEL - T_APPROACH;
        if (t >= jStart + T_APPROACH) {
          shift += 1;
        } else if (t > jStart) {
          shift += smooth01((t - jStart) / T_APPROACH);
        }
      }
      const qSlot = i - shift;
      z = 175 + qSlot * 44;
      x = 0;
      y = F1_SPEC.ballRadius + evalMouthFloorY(z);
      spinX = -(shift * 44) / F1_SPEC.ballRadius;
    }
    // 2. Cuốn từ Z=175 vào miệng Z=100 dưới con lăn trước Ø60 (nhún tối đa 6 mm!)
    else if (t < tFunnelStart) {
      stage = 'approaching';
      const u = (t - tApproachStart) / T_APPROACH;
      const p = evalApproachZ(175, 100, u);
      x = p.x; y = p.y; z = p.z;
      const dist = u * 75;
      spinX = -(i * 44 + dist) / F1_SPEC.ballRadius;
    }
    // 3. Qua phễu gom về họng X=-20 & con lăn phụ Ø22 tới chân thang
    else if (t < tp) {
      stage = 'funneling';
      const u = (t - tFunnelStart) / T_FUNNEL;
      const p = evalFunnelAt(u * F1_FUNNEL_LEN);
      x = p.x; y = p.y; z = p.z;
      spinX = -(i * 44 + 75 + u * F1_FUNNEL_LEN) / F1_SPEC.ballRadius;
      spinY = -u * 0.45;
    }
    // 4. Nằm trong hốc cánh gạt chẻ đôi đi lên dọc đai GT2-672
    else if (t < tElevEnd) {
      stage = 'elevating';
      const f = (t - tp) / T_ELEV;
      elevProgress = f * (T_ELEV / (T_ELEV + T_CREST));
      x = F1_SPEC.laneX;
      z = F1_SPEC.bsloZ + f * _dZ + F1_SPEC.ballOrbitR * F1_ELEV_N_Z;
      y = F1_SPEC.bsloY + f * _dY + F1_SPEC.ballOrbitR * F1_ELEV_N_Y;
      // Bóng tự xoay chậm trong hốc cánh khi bị nâng lên
      spinX = -(i * 44 + 75 + F1_FUNNEL_LEN) / F1_SPEC.ballRadius + f * 1.4;
    }
    // 5. Ôm đỉnh pulley trên (Y=341.94, Z=70) qua lưỡi lược đến (Y=376.10, Z=70)
    else if (t < tCrestEnd) {
      stage = 'cresting';
      const f = (t - tElevEnd) / T_CREST;
      elevProgress = (T_ELEV + f * T_CREST) / (T_ELEV + T_CREST);
      const ang = F1_CREST_START_ANGLE + f * (F1_CREST_END_ANGLE - F1_CREST_START_ANGLE);
      x = F1_SPEC.laneX;
      z = F1_SPEC.bshiZ + F1_SPEC.ballOrbitR * Math.cos(ang);
      y = F1_SPEC.bshiY + F1_SPEC.ballOrbitR * Math.sin(ang);
      spinX = -(i * 44 + 75 + F1_FUNNEL_LEN) / F1_SPEC.ballRadius + 1.4 - f * 2.1;
    }
    // 6. Trượt qua cầu chuyển tiếp dài ngang 42 mm xuống Z=28 Y=369.45
    else if (t < tUEnter) {
      stage = 'bridging';
      const f = (t - tCrestEnd) / T_BRIDGE;
      x = F1_SPEC.laneX;
      z = F1_SPEC.crestZ + f * (F1_SPEC.bridgeEndZ - F1_SPEC.crestZ);
      y = F1_SPEC.crestY + f * (F1_SPEC.bridgeEndY - F1_SPEC.crestY);
      spinX = -(i * 44 + 75 + F1_FUNNEL_LEN + f * F1_BRIDGE_LEN) / F1_SPEC.ballRadius - 0.7;
    }
    // 7. Lăn trong máng U dốc 9° (s ∈ [0, 369.496]), dồn tuần tự không xuyên nhau!
    else if (t < tExitGateOpen) {
      stage = 'in_u';
      // Vị trí dừng hiện tại theo số quả phía trước đã xả & đang dồn lên
      const dynamicSlot = Math.max(0, i - queueAdvanceCount);
      const targetS = ballStopS(dynamicSlot);
      const travelS = (t - tUEnter) * U_ROLL_SPEED;
      const curS = Math.min(targetS, travelS);
      uS = curS;
      const pose = evalUTrack(curS);
      x = pose.x; y = pose.y; z = pose.z;
      const rolled = curS / F1_SPEC.ballRadius;
      // Góc lăn quanh trục ngang vuông góc tiếp tuyến hướng đi
      if (curS <= F1_SPEC.uSeg1Len) {
        spinX = -rolled;
      } else if (curS <= F1_SPEC.uSeg1Len + Math.PI * F1_SPEC.uCurveR) {
        const phi = Math.PI + (curS - F1_SPEC.uSeg1Len) / F1_SPEC.uCurveR;
        spinX = -rolled * Math.sin(phi);
        spinZ = rolled * Math.cos(phi);
      } else {
        spinX = rolled;
      }
      spinY = curS > F1_SPEC.uSeg1Len ? 0.25 : 0;
    }
    // 8. Đi qua cửa S3 mở và lăn xuống máng S1
    else if (t < tExitGateOpen + T_CHUTE) {
      stage = 'chuting';
      const u = (t - tExitGateOpen) / T_CHUTE;
      const easeU = u * (0.45 + 0.55 * u); // tăng tốc nhẹ do trọng lực!
      const sStart = F1_U_FIRST_S;
      const zStart = 114 - (F1_SPEC.uHorizLen - sStart); // chính xác 89.0 mm
      // Nối thẳng từ vị trí chờ (Z=89 -> Z=114) rồi nghiêng xuống máng S1 (Z=114 -> Z=232)
      const bridgeToExitLen = 25;
      const totalChuteRun = bridgeToExitLen + F1_CHUTE_LEN;
      const dist = easeU * totalChuteRun;
      x = 100;
      if (dist <= bridgeToExitLen) {
        const f = dist / bridgeToExitLen;
        z = zStart + dist;
        y = (F1_SPEC.bridgeEndY - sStart * F1_SPEC.uTanSlope) - f * (25 * F1_SPEC.uTanSlope);
      } else {
        const f = (dist - bridgeToExitLen) / F1_CHUTE_LEN;
        z = CHUTE_START_Z + f * (CHUTE_END_Z - CHUTE_START_Z);
        y = CHUTE_START_Y + f * (CHUTE_END_Y - CHUTE_START_Y);
      }
      spinX = (F1_U_FIRST_S + dist) / F1_SPEC.ballRadius;
    }
    // 9. Rơi tự do êm từ mép máng S1 vào khay nhận + nảy nhẹ 2 nhịp rồi lăn đến ô trống
    else if (t < tExitGateOpen + T_CHUTE + T_DROP + T_SETTLE) {
      stage = 'dropping';
      const slot = getTraySlotXZ(i);
      const tau = t - (tExitGateOpen + T_CHUTE);
      const landZ = 262;
      if (tau < T_DROP) {
        const u = tau / T_DROP;
        const dropStartY = CHUTE_END_Y;
        const landY = F1_SPEC.trayFloorY + F1_SPEC.ballRadius;
        x = 100 + (slot.x - 100) * (u * 0.15);
        z = CHUTE_END_Z + (landZ - CHUTE_END_Z) * u;
        // Parabol rơi thật có vận tốc đầu hướng xuống
        y = dropStartY - (dropStartY - landY) * (u * u);
        spinX = (F1_U_FIRST_S + 25 + F1_CHUTE_LEN + u * 50) / F1_SPEC.ballRadius;
      } else {
        const u = (tau - T_DROP) / T_SETTLE;
        const landY = F1_SPEC.trayFloorY + F1_SPEC.ballRadius;
        const rollX0 = 100 + (slot.x - 100) * 0.15;
        x = rollX0 + (slot.x - rollX0) * smooth01(u);
        z = landZ + (slot.z - landZ) * smooth01(u);
        // Nảy nhẹ giảm chấn 2 nhịp (damped bounce)
        const bounce = Math.abs(Math.sin(u * Math.PI * 2)) * Math.exp(-u * 3.8) * 16;
        y = landY + bounce;
        const rollD = Math.hypot(x - rollX0, z - landZ);
        spinX = (F1_U_FIRST_S + 25 + F1_CHUTE_LEN + 50 + rollD) / F1_SPEC.ballRadius;
      }
    }
    // 10. Đã nằm gọn trong khay nhận (nhìn thấy suốt, không bao giờ biến mất!)
    else {
      stage = 'in_tray';
      const slot = getTraySlotXZ(i);
      x = slot.x;
      y = F1_SPEC.trayFloorY + F1_SPEC.ballRadius;
      z = slot.z;
      spinX = (F1_U_FIRST_S + 25 + F1_CHUTE_LEN + 140) / F1_SPEC.ballRadius;
    }

    // Tính độ nhún thực của con lăn trước (trục Y67 Z115 R30, nhún lên tối đa 6 mm)
    if (stage === 'approaching' || stage === 'funneling') {
      const dz = z - F1_SPEC.frontRollerZ;
      if (Math.abs(dz) < F1_SPEC.frontRollerR + F1_SPEC.ballRadius) {
        const dyTouch = Math.sqrt(
          Math.max(0, (F1_SPEC.frontRollerR + F1_SPEC.ballRadius) ** 2 - dz * dz)
        );
        // Chạm mềm ép 3.5 mm (đỉnh 6 mm max!)
        const reqY = y + dyTouch - 3.5;
        const lift = Math.max(0, Math.min(F1_SPEC.frontRollerMaxLift, reqY - F1_SPEC.frontRollerY));
        if (lift > rollerLiftMm) rollerLiftMm = lift;
      }
    }

    // Tính độ nhún thực của con lăn phụ Ø22 trên gối trượt (X-10 Y51.5 Z72.5, hành trình 8 mm >= 6 mm)
    if (stage === 'approaching' || stage === 'funneling' || stage === 'elevating') {
      const aHalf = F1_SPEC.assistRollerLen / 2;
      const clampedX = Math.max(F1_SPEC.assistRollerX - aHalf, Math.min(x, F1_SPEC.assistRollerX + aHalf));
      const dx = x - clampedX;
      const dz = z - F1_SPEC.assistRollerZ;
      const dyRest = y - F1_SPEC.assistRollerY;
      const sumR = F1_SPEC.assistRollerR + F1_SPEC.ballRadius;
      const horizSq = dx * dx + dz * dz;
      // Chỉ nhún lên khi bóng thực sự chạm vào biên tròn ở vị trí nghỉ (không tự nhảy lên đón bóng đã bay cao hơn!)
      if (dyRest < 0 && horizSq + dyRest * dyRest < sumR * sumR) {
        const dyTouch = Math.sqrt(sumR * sumR - horizSq);
        const reqY = y + dyTouch;
        const lift = Math.max(0, Math.min(F1_SPEC.assistRollerMaxLift, reqY - F1_SPEC.assistRollerY));
        if (lift > assistLiftMm) assistLiftMm = lift;
      }
    }

    balls.push({
      id: i + 1,
      stage,
      x,
      y,
      z,
      spinX,
      spinY,
      spinZ,
      uS,
      elevProgress,
    });
  }

  // Thống kê bộ đếm trung thực (bảo toàn đúng 9 bóng mọi lúc!)
  let waiting = 0, inTransit = 0, inU = 0, discharged = 0;
  for (const b of balls) {
    if (b.stage === 'waiting') waiting++;
    else if (b.stage === 'in_u') inU++;
    else if (b.stage === 'in_tray' || b.stage === 'dropping' || b.stage === 'chuting') discharged++;
    else inTransit++;
  }
  const remaining = 9 - discharged;
  const inRobot = inTransit + inU;

  // Khoảng cách tâm tối thiểu giữa các bóng (chứng minh không xuyên nhau)
  let minBallPairMm = Infinity;
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const d = Math.hypot(balls[i].x - balls[j].x, balls[i].y - balls[j].y, balls[i].z - balls[j].z);
      if (d < minBallPairMm) minBallPairMm = d;
    }
  }

  // Xác định pha hiển thị tiếng Việt
  let phaseCode: F1FrameState['phaseCode'] = 'INTAKE';
  let phaseLabel = `Thu & nâng bóng lên máng U (${inU}/9)`;
  let holdCountdownS = 0;

  if (mode === 'auto') {
    if (t < F1_LOAD_COMPLETE_TIME) {
      phaseCode = 'INTAKE';
      phaseLabel = `Đang thu & nâng bóng (${inU}/9 trong máng U)`;
    } else if (t < F1_DISCHARGE_START_AUTO) {
      phaseCode = 'HOLD_FULL';
      holdCountdownS = Math.max(0, F1_DISCHARGE_START_AUTO - t);
      phaseLabel = `Đủ 9/9 · Chờ ${holdCountdownS.toFixed(1)} s trước khi xả`;
    } else if (discharged < 9 || activeReleaseIdx !== -1) {
      phaseCode = 'DISCHARGE';
      const stepTxt =
        activeReleaseIdx >= 0
          ? relTau < F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN
            ? 'S3 MG90S nghiêng −40° (khóa sau · mở trước)'
            : relTau < F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN + F1_S3_STEP_EXIT_ROLL
              ? 'nhả 1 quả FIFO'
              : relTau < F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN + F1_S3_STEP_EXIT_ROLL + F1_S3_STEP_FRONT_CLOSE + F1_S3_STEP_REAR_OPEN
                ? 'S3 MG90S trả +40° (chặn trước · mở sau)'
                : 'dồn hàng 42 mm'
          : 'bóng rơi xuống khay';
      phaseLabel = `Xả S3 MG90S (${discharged}/9 ra · ${stepTxt})`;
    } else {
      phaseCode = 'DONE';
      phaseLabel = 'Hoàn tất chu trình · 9 ra · 0 còn';
    }
  } else {
    if (t < F1_LOAD_COMPLETE_TIME) {
      phaseCode = 'INTAKE';
      phaseLabel = `Đang nạp 9 bóng (${inU}/9 trong máng U)`;
    } else if (fullyReleasedCount < 9 || activeReleaseIdx !== -1) {
      phaseCode = 'WAIT_MANUAL';
      phaseLabel =
        activeReleaseIdx >= 0
          ? `S3 MG90S ${s3RockerAngleDeg.toFixed(0)}° · đang xả 1 quả (${discharged}/9 ra)`
          : `Chờ lệnh “Xả 1” (${inU} trong máng · ${discharged} ra)`;
    } else {
      phaseCode = 'DONE';
      phaseLabel = 'Đã xả hết 9/9 bóng ra khay';
    }
  }

  return {
    time: t,
    totalDuration,
    phaseLabel,
    phaseCode,
    holdCountdownS,
    beltS,
    rollerAngleRad,
    rollerLiftMm,
    assistAngleRad,
    assistLiftMm,
    frontGateLiftMm,
    rearGateLiftMm,
    s3RockerAngleDeg,
    balls,
    counts: {
      waiting,
      inTransit,
      inU,
      discharged,
      remaining,
      inRobot,
    },
    minBallPairMm,
  };
}

/** Trả về danh sách các mốc đổi trạng thái chính xác của chu trình auto (nạp, chuyển tiếp, S3 MG90S xoay, nhả/rơi) */
export function getF1TransitionTimestamps(): number[] {
  const ts: number[] = [0, F1_LOAD_COMPLETE_TIME, F1_DISCHARGE_START_AUTO, F1_AUTO_TOTAL_DURATION];
  for (let i = 0; i < F1_SPEC.ballCount; i++) {
    const tp = _pickTimes[i];
    ts.push(
      Math.max(0, tp - T_FUNNEL - T_APPROACH),
      Math.max(0, tp - T_FUNNEL),
      tp,
      tp + T_ELEV,
      tp + T_ELEV + T_CREST,
      tp + T_ELEV + T_CREST + T_BRIDGE
    );
    const rel = F1_DISCHARGE_START_AUTO + i * F1_S3_CYCLE_DUR;
    ts.push(
      rel,
      rel + F1_S3_STEP_REAR_CLOSE * 0.5,
      rel + F1_S3_STEP_REAR_CLOSE,
      rel + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN,
      rel + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN + F1_S3_STEP_EXIT_ROLL * 0.5,
      rel + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN + F1_S3_STEP_EXIT_ROLL,
      rel + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN + F1_S3_STEP_EXIT_ROLL + F1_S3_STEP_FRONT_CLOSE,
      rel + F1_S3_CYCLE_DUR - 0.02,
      rel + F1_S3_CYCLE_DUR
    );
  }
  return ts.filter((v) => v >= 0 && v <= F1_AUTO_TOTAL_DURATION).sort((a, b) => a - b);
}
