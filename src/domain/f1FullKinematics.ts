/**
 * Động học tham số hóa cho F1 toàn xe hỗ trợ CẢ hai biến thể đai kín GT2:
 * - '610' (MẶC ĐỊNH): GT2 610×6 (305 răng), C=269 mm, BSHI (Y=310.223, Z=60), cụm trên hạ ΔY = −31.717 mm.
 * - '672' (ĐỐI CHỨNG): GT2 672×6 (336 răng), C=300 mm, BSHI (Y=341.940, Z=60).
 */
import { getF1BeltConfig, type F1BeltConfig, type F1BeltVariant } from './f1BeltVariants';
import {
  evalApproachZ,
  evalMouthFloorY,
  F1_S3_CYCLE_DUR,
  F1_S3_STEP_ADVANCE,
  F1_S3_STEP_EXIT_ROLL,
  F1_S3_STEP_FRONT_CLOSE,
  F1_S3_STEP_FRONT_OPEN,
  F1_S3_STEP_REAR_CLOSE,
  F1_S3_STEP_REAR_OPEN,
  F1_SPEC,
  F1_U_FIRST_S,
  getTraySlotXZ,
  type F1BallStage,
  type F1BallState,
  type F1FrameState,
  type F1Mode,
  type F1PoseYZ,
} from './f1Kinematics';

export type { F1BeltVariant, F1BeltConfig };

export type F1M3Rpm = 60 | 90 | 120 | 183.33;
export const F1_M3_RPM_OPTIONS: readonly F1M3Rpm[] = [60, 90, 120, 183.33];
export const DEFAULT_F1_M3_RPM: F1M3Rpm = 90;

/** Vận tốc dây GT2 36T (p = 2 mm → 72 mm/vòng): v = 1.2 × n (mm/s) */
export function beltSpeedFromM3Rpm(rpm: number): number {
  return 1.2 * rpm;
}

/** Tỷ số tốc độ mặt rulo trước Ø60 (40T) so với đai nâng 36T (16T→40T): (π×60×16/40)/72 = 1.0472× */
export const F1_ROLLER_BELT_SPEED_RATIO = (Math.PI * 60 * (16 / 40)) / 72;

export interface F1FullFrameState extends F1FrameState {
  beltVariant: F1BeltVariant;
  beltCode: string;
  beltLength: number;
  beltTeeth: number;
  centerDistMm: number;
  m3Rpm: number;
  beltSpeedMmS: number;
  pickIntervalS: number;
  /** Góc quay rulo trước (+ω_x để đáy quét −Z vào miệng, qua cặp bánh răng đảo chiều 1:1) */
  frontRollerRpm: number;
  /** Độ chùng/căng bù của puly tăng đai GT2 290 (mm) theo độ nhún rulo trước */
  intakeTensionerShiftMm: number;
}

interface PathSample {
  d: number;
  x: number;
  y: number;
  z: number;
}

function cubicBezier(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

function smooth01(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

interface VariantEngine {
  cfg: F1BeltConfig;
  m3Rpm: number;
  beltSpeedMmS: number;
  funnelSamples: PathSample[];
  funnelLen: number;
  pickInterval: number;
  tApproach: number;
  tFunnel: number;
  tFirstPick: number;
  tElev: number;
  tCrest: number;
  tBridge: number;
  uRollSpeed: number;
  pickTimes: number[];
  uEnterTimes: number[];
  loadCompleteTime: number;
  dischargeStartAuto: number;
  autoTotalDuration: number;
  tChute: number;
  tDrop: number;
  tSettle: number;
}

const _engines = new Map<string, VariantEngine>();

function getEngine(variant: F1BeltVariant, m3Rpm: number = DEFAULT_F1_M3_RPM): VariantEngine {
  const safeRpm = Math.max(20, Math.min(300, Number.isFinite(m3Rpm) ? m3Rpm : DEFAULT_F1_M3_RPM));
  const key = `${variant}_${safeRpm.toFixed(2)}`;
  const cached = _engines.get(key);
  if (cached) return cached;

  const cfg = getF1BeltConfig(variant);
  const beltSpeedMmS = beltSpeedFromM3Rpm(safeRpm); // 1.2 * n (mm/s) cho puly 36T bước 2
  const funnelSamples: PathSample[] = [];
  const N = 80;
  let acc = 0;
  let px = 0;
  let py = 25;
  let pz = 100;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // Bezier nối tiếp tuyến C1 thẳng vào chân thang (bsloZ=0, tilt 12.89° ở 610 hoặc 11.54° ở 672)
    const x = cubicBezier(0, -9, -20, F1_SPEC.laneX, t);
    const z = cubicBezier(100, 75, cfg.pickupZ - 16 * cfg.elevTZ, cfg.pickupZ, t);
    const y = cubicBezier(25, 25.0, cfg.pickupY - 16 * cfg.elevTY, cfg.pickupY, t);
    if (i > 0) acc += Math.hypot(x - px, y - py, z - pz);
    funnelSamples.push({ d: acc, x, y, z });
    px = x;
    py = y;
    pz = z;
  }
  const funnelLen = funnelSamples[funnelSamples.length - 1].d;

  // Nhịp nhặt bóng khớp chính xác với vận tốc dây nâng: 244 / v (610) | 224 / v (672)
  const pickInterval = cfg.pickSpacingMm / beltSpeedMmS;
  // Thời gian thu/phễu tỉ lệ theo tốc độ rulo 16T->40T (có giới hạn hợp lý)
  const rollerSurfSpeed = beltSpeedMmS * F1_ROLLER_BELT_SPEED_RATIO;
  const tApproach = Math.min(0.95, 75 / Math.max(70, rollerSurfSpeed * 0.86));
  const tFunnel = Math.min(0.95, funnelLen / Math.max(70, rollerSurfSpeed * 0.90));
  // Quả đầu tiên được nhặt sau khi hoàn tất thu + phễu (tối thiểu 1.0 s)
  const tFirstPick = Math.max(1.0, tApproach + tFunnel + 0.16);
  const tElev = cfg.elevLen / beltSpeedMmS;
  const tCrest = cfg.crestArcLen / beltSpeedMmS;
  // Giai đoạn tự lăn trọng lực (cầu đỉnh, máng U, máng xả S1, rơi khay) KHÔNG đổi theo RPM M3!
  const tBridge = cfg.bridgeLen / 195;
  const uRollSpeed = 240;

  const pickTimes = Array.from({ length: 9 }, (_, i) => tFirstPick + i * pickInterval);
  const uEnterTimes = pickTimes.map((tp) => tp + tElev + tCrest + tBridge);
  const lastTravel = (F1_U_FIRST_S - 8 * F1_SPEC.uBallSpacingS) / uRollSpeed;
  const loadCompleteTime = uEnterTimes[8] + lastTravel + 0.35;

  const tChute = 0.52;
  const tDrop = 0.44;
  const tSettle = 0.36;
  // Giữ 3s khi đủ 9/9 và chu trình xả S3 chạy theo thời gian thực RIÊNG (độc lập RPM M3)
  const dischargeStartAuto = loadCompleteTime + F1_SPEC.holdFullSeconds;
  const autoTotalDuration =
    dischargeStartAuto +
    8 * F1_S3_CYCLE_DUR +
    (F1_S3_STEP_REAR_CLOSE +
      F1_S3_STEP_FRONT_OPEN +
      F1_S3_STEP_EXIT_ROLL +
      tChute +
      tDrop +
      tSettle +
      0.6);

  const eng: VariantEngine = {
    cfg,
    m3Rpm: safeRpm,
    beltSpeedMmS,
    funnelSamples,
    funnelLen,
    pickInterval,
    tApproach,
    tFunnel,
    tFirstPick,
    tElev,
    tCrest,
    tBridge,
    uRollSpeed,
    pickTimes,
    uEnterTimes,
    loadCompleteTime,
    dischargeStartAuto,
    autoTotalDuration,
    tChute,
    tDrop,
    tSettle,
  };
  _engines.set(key, eng);
  return eng;
}

function ballStopS(slotIdx: number): number {
  return F1_U_FIRST_S - slotIdx * F1_SPEC.uBallSpacingS;
}

export function evalUTrackForVariant(sRaw: number, variant: F1BeltVariant): F1PoseYZ {
  const cfg = getF1BeltConfig(variant);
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
    z = cfg.bridgeEndZ - s;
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
  const y = cfg.bridgeEndY - s * F1_SPEC.uTanSlope;
  const dy = -F1_SPEC.uTanSlope;
  const inv = 1 / Math.hypot(dx, dy, dz);
  return { x, y, z, tx: dx * inv, ty: dy * inv, tz: dz * inv };
}

export function evalPaddlePoseForVariant(
  beltS: number,
  variant: F1BeltVariant
): { y: number; z: number; ny: number; nz: number } {
  const cfg = getF1BeltConfig(variant);
  const L = cfg.beltLength;
  const s = ((beltS % L) + L) % L;
  const R = F1_SPEC.pulleyPitchR;
  const arcHalf = Math.PI * R;
  const straight = cfg.elevLen;

  if (s < straight) {
    const f = s / straight;
    return {
      z: cfg.bsloZ + f * cfg.dZ + R * cfg.elevNZ,
      y: cfg.bsloY + f * cfg.dY + R * cfg.elevNY,
      nz: cfg.elevNZ,
      ny: cfg.elevNY,
    };
  }
  if (s < straight + arcHalf) {
    const ang = cfg.crestStartAngle + ((s - straight) / arcHalf) * Math.PI;
    const nz = Math.cos(ang);
    const ny = Math.sin(ang);
    return { z: cfg.bshiZ + R * nz, y: cfg.bshiY + R * ny, nz, ny };
  }
  if (s < 2 * straight + arcHalf) {
    const f = (s - (straight + arcHalf)) / straight;
    const bnz = -cfg.elevNZ;
    const bny = -cfg.elevNY;
    return {
      z: cfg.bshiZ - f * cfg.dZ + R * bnz,
      y: cfg.bshiY - f * cfg.dY + R * bny,
      nz: bnz,
      ny: bny,
    };
  }
  const ang =
    cfg.crestStartAngle + Math.PI + ((s - (2 * straight + arcHalf)) / arcHalf) * Math.PI;
  const nz = Math.cos(ang);
  const ny = Math.sin(ang);
  return { z: cfg.bsloZ + R * nz, y: cfg.bsloY + R * ny, nz, ny };
}

function evalFunnelAt(eng: VariantEngine, dRaw: number): F1PoseYZ {
  const arr = eng.funnelSamples;
  const d = Math.max(0, Math.min(eng.funnelLen, dRaw));
  let lo = 0;
  let hi = arr.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (arr[mid].d <= d) lo = mid;
    else hi = mid;
  }
  const a = arr[lo];
  const b = arr[hi];
  const f = b.d > a.d ? (d - a.d) / (b.d - a.d) : 0;
  const x = a.x + f * (b.x - a.x);
  const y = a.y + f * (b.y - a.y);
  const z = a.z + f * (b.z - a.z);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const inv = 1 / Math.max(1e-6, Math.hypot(dx, dy, dz));
  return { x, y, z, tx: dx * inv, ty: dy * inv, tz: dz * inv };
}

export function getF1FullTimings(
  variant: F1BeltVariant = '610',
  m3Rpm: number = DEFAULT_F1_M3_RPM
) {
  const eng = getEngine(variant, m3Rpm);
  return {
    m3Rpm: eng.m3Rpm,
    beltSpeedMmS: eng.beltSpeedMmS,
    loadCompleteTime: eng.loadCompleteTime,
    dischargeStartAuto: eng.dischargeStartAuto,
    autoTotalDuration: eng.autoTotalDuration,
    pickTimes: eng.pickTimes,
    pickInterval: eng.pickInterval,
    tFirstPick: eng.tFirstPick,
  };
}

export function computeF1FullFrame(
  tRaw: number,
  variant: F1BeltVariant = '610',
  mode: F1Mode = 'auto',
  manualReleaseTimes: readonly number[] = [],
  m3Rpm: number = DEFAULT_F1_M3_RPM
): F1FullFrameState {
  const eng = getEngine(variant, m3Rpm);
  const cfg = eng.cfg;
  const totalDuration = mode === 'auto' ? eng.autoTotalDuration : eng.loadCompleteTime;
  const t = Math.max(0, tRaw);

  // Khóa đai chính xác để tại t = pickTimes[i], MỘT cánh gạt thật trên răng nguyên đứng đúng s_elev = -20 mm
  const beltOffset0 = -20 - eng.tFirstPick * eng.beltSpeedMmS;
  const beltS =
    (((beltOffset0 + t * eng.beltSpeedMmS) % cfg.beltLength) + cfg.beltLength) %
    cfg.beltLength;

  // Rulo trước Ø60 quay +ω_x (đáy quét −Z vào miệng) qua cặp bánh răng đảo chiều 1:1 + đai GT2 290 (16T→40T)
  const rollerAngleRad = (t * eng.beltSpeedMmS * F1_ROLLER_BELT_SPEED_RATIO) / F1_SPEC.frontRollerR;
  const assistAngleRad = (t * eng.beltSpeedMmS * F1_ROLLER_BELT_SPEED_RATIO) / F1_SPEC.assistRollerR;

  const releaseStarts: (number | null)[] = Array(9).fill(null);
  if (mode === 'auto') {
    for (let k = 0; k < 9; k++) {
      releaseStarts[k] = eng.dischargeStartAuto + k * F1_S3_CYCLE_DUR;
    }
  } else {
    for (let k = 0; k < Math.min(9, manualReleaseTimes.length); k++) {
      releaseStarts[k] = manualReleaseTimes[k];
    }
  }

  let frontGateLiftMm = 0;
  let rearGateLiftMm = 44;
  let s3RockerAngleDeg = 40;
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
        const p = smooth01(tau / t2);
        s3RockerAngleDeg = 40 - 80 * p;
        rearGateLiftMm = 44 * (1 - p);
        frontGateLiftMm = 44 * p;
      } else if (tau < t3) {
        s3RockerAngleDeg = -40;
        rearGateLiftMm = 0;
        frontGateLiftMm = 44;
      } else if (tau < t5) {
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

  let fullyReleasedCount = 0;
  for (let k = 0; k < 9; k++) {
    const rs = releaseStarts[k];
    if (rs !== null && t >= rs + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN) {
      fullyReleasedCount++;
    }
  }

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
      if (t >= tAdv0 + F1_S3_STEP_ADVANCE) adv += 1;
      else if (t > tAdv0) adv += smooth01((t - tAdv0) / F1_S3_STEP_ADVANCE);
    }
    return adv;
  })();

  let rollerLiftMm = 0;
  let assistLiftMm = 0;
  const balls: F1BallState[] = [];

  for (let i = 0; i < 9; i++) {
    const tp = eng.pickTimes[i];
    const tFunnelStart = tp - eng.tFunnel;
    const tApproachStart = tFunnelStart - eng.tApproach;
    const tElevEnd = tp + eng.tElev;
    const tCrestEnd = tElevEnd + eng.tCrest;
    const tUEnter = tCrestEnd + eng.tBridge;

    const rs = releaseStarts[i];
    const tExitGateOpen =
      rs !== null ? rs + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN : Infinity;

    let stage: F1BallStage = 'waiting';
    let x = 0;
    let y = 20;
    let z = 175 + i * 44;
    let spinX = 0;
    let spinY = 0;
    let spinZ = 0;
    let uS: number | null = null;
    let elevProgress = 0;

    if (t < tApproachStart) {
      stage = 'waiting';
      let shift = 0;
      for (let j = 0; j < i; j++) {
        const jStart = eng.pickTimes[j] - eng.tFunnel - eng.tApproach;
        if (t >= jStart + eng.tApproach) shift += 1;
        else if (t > jStart) shift += smooth01((t - jStart) / eng.tApproach);
      }
      const qSlot = i - shift;
      z = 175 + qSlot * 44;
      x = 0;
      y = F1_SPEC.ballRadius + evalMouthFloorY(z);
      spinX = -(shift * 44) / F1_SPEC.ballRadius;
    } else if (t < tFunnelStart) {
      stage = 'approaching';
      const u = (t - tApproachStart) / eng.tApproach;
      const p = evalApproachZ(175, 100, u);
      x = p.x;
      y = p.y;
      z = p.z;
      spinX = -(i * 44 + u * 75) / F1_SPEC.ballRadius;
    } else if (t < tp) {
      stage = 'funneling';
      const u = (t - tFunnelStart) / eng.tFunnel;
      const p = evalFunnelAt(eng, u * eng.funnelLen);
      x = p.x;
      y = p.y;
      z = p.z;
      spinX = -(i * 44 + 75 + u * eng.funnelLen) / F1_SPEC.ballRadius;
      spinY = -u * 0.45;
    } else if (t < tElevEnd) {
      stage = 'elevating';
      const f = (t - tp) / eng.tElev;
      elevProgress = f * (eng.tElev / (eng.tElev + eng.tCrest));
      x = F1_SPEC.laneX;
      z = cfg.bsloZ + f * cfg.dZ + F1_SPEC.ballOrbitR * cfg.elevNZ;
      y = cfg.bsloY + f * cfg.dY + F1_SPEC.ballOrbitR * cfg.elevNY;
      spinX = -(i * 44 + 75 + eng.funnelLen) / F1_SPEC.ballRadius + f * 1.4;
    } else if (t < tCrestEnd) {
      stage = 'cresting';
      const f = (t - tElevEnd) / eng.tCrest;
      elevProgress = (eng.tElev + f * eng.tCrest) / (eng.tElev + eng.tCrest);
      const ang = cfg.crestStartAngle + f * (cfg.crestEndAngle - cfg.crestStartAngle);
      x = F1_SPEC.laneX;
      z = cfg.bshiZ + F1_SPEC.ballOrbitR * Math.cos(ang);
      y = cfg.bshiY + F1_SPEC.ballOrbitR * Math.sin(ang);
      spinX = -(i * 44 + 75 + eng.funnelLen) / F1_SPEC.ballRadius + 1.4 - f * 2.1;
    } else if (t < tUEnter) {
      stage = 'bridging';
      const f = (t - tCrestEnd) / eng.tBridge;
      x = F1_SPEC.laneX;
      z = cfg.crestZ + f * (cfg.bridgeEndZ - cfg.crestZ);
      y = cfg.crestY + f * (cfg.bridgeEndY - cfg.crestY);
      spinX = -(i * 44 + 75 + eng.funnelLen + f * cfg.bridgeLen) / F1_SPEC.ballRadius - 0.7;
    } else if (t < tExitGateOpen) {
      stage = 'in_u';
      const dynamicSlot = Math.max(0, i - queueAdvanceCount);
      const targetS = ballStopS(dynamicSlot);
      const travelS = (t - tUEnter) * eng.uRollSpeed;
      const curS = Math.min(targetS, travelS);
      uS = curS;
      const pose = evalUTrackForVariant(curS, variant);
      x = pose.x;
      y = pose.y;
      z = pose.z;
      const rolled = curS / F1_SPEC.ballRadius;
      if (curS <= F1_SPEC.uSeg1Len) spinX = -rolled;
      else if (curS <= F1_SPEC.uSeg1Len + Math.PI * F1_SPEC.uCurveR) {
        const phi = Math.PI + (curS - F1_SPEC.uSeg1Len) / F1_SPEC.uCurveR;
        spinX = -rolled * Math.sin(phi);
        spinZ = rolled * Math.cos(phi);
      } else spinX = rolled;
      spinY = curS > F1_SPEC.uSeg1Len ? 0.25 : 0;
    } else if (t < tExitGateOpen + eng.tChute) {
      stage = 'chuting';
      const u = (t - tExitGateOpen) / eng.tChute;
      const easeU = u * (0.45 + 0.55 * u);
      const sStart = F1_U_FIRST_S;
      const zStart = 114 - (F1_SPEC.uHorizLen - sStart);
      const bridgeToExitLen = 25;
      const totalChuteRun = bridgeToExitLen + cfg.chuteLen;
      const dist = easeU * totalChuteRun;
      x = 100;
      if (dist <= bridgeToExitLen) {
        const f = dist / bridgeToExitLen;
        z = zStart + dist;
        y = cfg.bridgeEndY - sStart * F1_SPEC.uTanSlope - f * (25 * F1_SPEC.uTanSlope);
      } else {
        const f = (dist - bridgeToExitLen) / cfg.chuteLen;
        z = 114 + f * (F1_SPEC.chuteEndZ - 114);
        y = cfg.chuteStartY + f * (cfg.chuteEndY - cfg.chuteStartY);
      }
      spinX = (F1_U_FIRST_S + dist) / F1_SPEC.ballRadius;
    } else if (t < tExitGateOpen + eng.tChute + eng.tDrop + eng.tSettle) {
      stage = 'dropping';
      const slot = getTraySlotXZ(i);
      const tau = t - (tExitGateOpen + eng.tChute);
      const landZ = 262;
      const landY = F1_SPEC.trayFloorY + F1_SPEC.ballRadius;
      if (tau < eng.tDrop) {
        const u = tau / eng.tDrop;
        x = 100 + (slot.x - 100) * (u * 0.15);
        z = F1_SPEC.chuteEndZ + (landZ - F1_SPEC.chuteEndZ) * u;
        y = cfg.chuteEndY - (cfg.chuteEndY - landY) * (u * u);
        spinX = (F1_U_FIRST_S + 25 + cfg.chuteLen + u * 50) / F1_SPEC.ballRadius;
      } else {
        const u = (tau - eng.tDrop) / eng.tSettle;
        const rollX0 = 100 + (slot.x - 100) * 0.15;
        x = rollX0 + (slot.x - rollX0) * smooth01(u);
        z = landZ + (slot.z - landZ) * smooth01(u);
        const bounce = Math.abs(Math.sin(u * Math.PI * 2)) * Math.exp(-u * 3.8) * 16;
        y = landY + bounce;
        const rollD = Math.hypot(x - rollX0, z - landZ);
        spinX = (F1_U_FIRST_S + 25 + cfg.chuteLen + 50 + rollD) / F1_SPEC.ballRadius;
      }
    } else {
      stage = 'in_tray';
      const slot = getTraySlotXZ(i);
      x = slot.x;
      y = F1_SPEC.trayFloorY + F1_SPEC.ballRadius;
      z = slot.z;
      spinX = (F1_U_FIRST_S + 25 + cfg.chuteLen + 140) / F1_SPEC.ballRadius;
    }

    if (stage === 'approaching' || stage === 'funneling') {
      const dz = z - F1_SPEC.frontRollerZ;
      if (Math.abs(dz) < F1_SPEC.frontRollerR + F1_SPEC.ballRadius) {
        const dyTouch = Math.sqrt(
          Math.max(0, (F1_SPEC.frontRollerR + F1_SPEC.ballRadius) ** 2 - dz * dz)
        );
        const reqY = y + dyTouch - 3.5;
        const lift = Math.max(0, Math.min(F1_SPEC.frontRollerMaxLift, reqY - F1_SPEC.frontRollerY));
        if (lift > rollerLiftMm) rollerLiftMm = lift;
      }
    }

    if (stage === 'approaching' || stage === 'funneling' || stage === 'elevating') {
      const aHalf = F1_SPEC.assistRollerLen / 2;
      const clampedX = Math.max(
        F1_SPEC.assistRollerX - aHalf,
        Math.min(x, F1_SPEC.assistRollerX + aHalf)
      );
      const dx = x - clampedX;
      const dz = z - F1_SPEC.assistRollerZ;
      const dyRest = y - F1_SPEC.assistRollerY;
      const sumR = F1_SPEC.assistRollerR + F1_SPEC.ballRadius;
      const horizSq = dx * dx + dz * dz;
      if (dyRest < 0 && horizSq + dyRest * dyRest < sumR * sumR) {
        const dyTouch = Math.sqrt(sumR * sumR - horizSq);
        const reqY = y + dyTouch;
        const lift = Math.max(
          0,
          Math.min(F1_SPEC.assistRollerMaxLift, reqY - F1_SPEC.assistRollerY)
        );
        if (lift > assistLiftMm) assistLiftMm = lift;
      }
    }

    balls.push({ id: i + 1, stage, x, y, z, spinX, spinY, spinZ, uS, elevProgress });
  }

  let waiting = 0;
  let inTransit = 0;
  let inU = 0;
  let discharged = 0;
  for (const b of balls) {
    if (b.stage === 'waiting') waiting++;
    else if (b.stage === 'in_u') inU++;
    else if (b.stage === 'in_tray' || b.stage === 'dropping' || b.stage === 'chuting') discharged++;
    else inTransit++;
  }
  const remaining = 9 - discharged;
  const inRobot = inTransit + inU;

  let minBallPairMm = Infinity;
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const d = Math.hypot(
        balls[i].x - balls[j].x,
        balls[i].y - balls[j].y,
        balls[i].z - balls[j].z
      );
      if (d < minBallPairMm) minBallPairMm = d;
    }
  }

  let phaseCode: F1FrameState['phaseCode'] = 'INTAKE';
  let phaseLabel = `Thu & nâng bóng (${inU}/9)`;
  let holdCountdownS = 0;

  if (mode === 'auto') {
    if (t < eng.loadCompleteTime) {
      phaseCode = 'INTAKE';
      phaseLabel = `Đang thu & nâng bóng (${inU}/9 trong máng U)`;
    } else if (t < eng.dischargeStartAuto) {
      phaseCode = 'HOLD_FULL';
      holdCountdownS = Math.max(0, eng.dischargeStartAuto - t);
      phaseLabel = `Đủ 9/9 · Chờ ${holdCountdownS.toFixed(1)} s trước khi xả`;
    } else if (discharged < 9 || activeReleaseIdx !== -1) {
      phaseCode = 'DISCHARGE';
      const stepTxt =
        activeReleaseIdx >= 0
          ? relTau < F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN
            ? 'S3 MG90S nghiêng −40° (khóa sau · mở trước)'
            : relTau <
                F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN + F1_S3_STEP_EXIT_ROLL
              ? 'nhả 1 quả FIFO'
              : relTau <
                  F1_S3_STEP_REAR_CLOSE +
                    F1_S3_STEP_FRONT_OPEN +
                    F1_S3_STEP_EXIT_ROLL +
                    F1_S3_STEP_FRONT_CLOSE +
                    F1_S3_STEP_REAR_OPEN
                ? 'S3 MG90S trả +40° (chặn trước · mở sau)'
                : 'dồn hàng 42 mm'
          : 'bóng rơi xuống khay';
      phaseLabel = `Xả S3 MG90S (${discharged}/9 ra · ${stepTxt})`;
    } else {
      phaseCode = 'DONE';
      phaseLabel = 'Hoàn tất chu trình · 9 ra · 0 còn';
    }
  } else {
    if (t < eng.loadCompleteTime) {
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

  // Độ bù nhún của puly tăng đai GT2 290 (trục đảo chiều Y=67.92, Z=-1.74 -> rulo Y=67+lift, Z=115)
  const intakeTensionerShiftMm = (rollerLiftMm / 6.0) * 1.6;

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
    counts: { waiting, inTransit, inU, discharged, remaining, inRobot },
    minBallPairMm,
    beltVariant: variant,
    beltCode: cfg.beltCode,
    beltLength: cfg.beltLength,
    beltTeeth: cfg.beltTeeth,
    centerDistMm: cfg.centerDistMm,
    m3Rpm: eng.m3Rpm,
    beltSpeedMmS: eng.beltSpeedMmS,
    pickIntervalS: eng.pickInterval,
    frontRollerRpm: eng.m3Rpm * (16 / 40),
    intakeTensionerShiftMm,
  };
}

export function getF1FullTransitionTimestamps(
  variant: F1BeltVariant = '610',
  m3Rpm: number = DEFAULT_F1_M3_RPM
): number[] {
  const eng = getEngine(variant, m3Rpm);
  const ts: number[] = [0, eng.loadCompleteTime, eng.dischargeStartAuto, eng.autoTotalDuration];
  for (let i = 0; i < F1_SPEC.ballCount; i++) {
    const tp = eng.pickTimes[i];
    ts.push(
      Math.max(0, tp - eng.tFunnel - eng.tApproach),
      Math.max(0, tp - eng.tFunnel),
      tp,
      tp + eng.tElev,
      tp + eng.tElev + eng.tCrest,
      tp + eng.tElev + eng.tCrest + eng.tBridge
    );
    const rel = eng.dischargeStartAuto + i * F1_S3_CYCLE_DUR;
    ts.push(
      rel,
      rel + F1_S3_STEP_REAR_CLOSE * 0.5,
      rel + F1_S3_STEP_REAR_CLOSE,
      rel + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN,
      rel + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN + F1_S3_STEP_EXIT_ROLL * 0.5,
      rel + F1_S3_STEP_REAR_CLOSE + F1_S3_STEP_FRONT_OPEN + F1_S3_STEP_EXIT_ROLL,
      rel +
        F1_S3_STEP_REAR_CLOSE +
        F1_S3_STEP_FRONT_OPEN +
        F1_S3_STEP_EXIT_ROLL +
        F1_S3_STEP_FRONT_CLOSE,
      rel + F1_S3_CYCLE_DUR - 0.02,
      rel + F1_S3_CYCLE_DUR
    );
  }
  return ts.filter((v) => v >= 0 && v <= eng.autoTotalDuration).sort((a, b) => a - b);
}
