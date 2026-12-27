export type ControllerState = 'BOOT' | 'DISARMED' | 'ARMED' | 'STOP_LATCH';
export type WaterStatus = 'PASS' | 'FAIL' | 'UNKNOWN';
export type DischargeTarget = 'cam' | 'R1' | 'R2' | 'R3';

export interface PS2Packet {
  timestampUs: number; // monotonic µs
  seq: number; // increments when RX receives fresh radio frame
  valid: boolean;
  leftY: number; // -1..1 forward positive
  rightX: number; // -1..1 left turn positive
  start: boolean;
  select: boolean;
  l1Creep: boolean;
  r1Intake: boolean;
  r2Discharge: boolean;
  l2ClimbPrep: boolean;
  squareGrip: boolean;
  triangleFlagArm: boolean;
  circleReleaseFlag: boolean;
  dpadTarget?: DischargeTarget;
}

export interface ControllerConfig {
  deadbandEnter: number; // 0.08
  deadbandExit: number; // 0.06
  accelPerSec: number; // 2.0
  decelPerSec: number; // 3.0
  creepLimit: number; // 0.15
  neutralArmUs: number; // 300_000 µs (300 ms)
  packetTimeoutUs: number; // 150_000 µs (150 ms)
  matchDurationUs: number; // 180_000_000 µs (180 s)
}

export const DEFAULT_CONTROLLER_CONFIG: ControllerConfig = {
  deadbandEnter: 0.08,
  deadbandExit: 0.06,
  accelPerSec: 2.0,
  decelPerSec: 3.0,
  creepLimit: 0.15,
  neutralArmUs: 300_000,
  packetTimeoutUs: 150_000,
  matchDurationUs: 180_000_000,
};

export interface ControlOutput {
  state: ControllerState;
  m1: number; // left drive
  m2: number; // right drive
  m3Intake: boolean;
  m4WinchAllowed: boolean;
  dischargePulse: boolean;
  target: DischargeTarget;
  climbArmAllowed: boolean;
  climbBlockReason: string | null;
  stopReason: string | null;
  neutralUs: number;
  packetAgeUs: number;
}

export interface InterlockInputs {
  waterStatus: WaterStatus;
  refereeStop: boolean;
  matchElapsedUs: number;
  chuteMoving: boolean;
  chuteStowed: boolean;
  ballCountKnown: boolean;
  colorMixedSuspect: boolean;
  jamDetected: boolean;
  climbLatchedConfirmed: boolean;
  barIdentityConfirmed: boolean;
  safetySignoff: boolean;
}

/**
 * Correct hysteresis deadband:
 * Never flips sign inside [deadbandExit, deadbandEnter].
 * Returns both scaled value in [-1, 1] and next active state.
 */
export function applyDeadband(
  raw: number,
  wasActive: boolean,
  enter = 0.08,
  exit = 0.06
): { value: number; active: boolean } {
  const mag = Math.abs(raw);
  const threshold = wasActive ? exit : enter;
  if (mag <= threshold) {
    return { value: 0, active: false };
  }
  const sign = raw >= 0 ? 1 : -1;
  const scaled = Math.max(0, Math.min(1, (mag - threshold) / (1 - threshold)));
  return { value: sign * scaled, active: true };
}

export function rampAxis(
  prev: number,
  target: number,
  dtSec: number,
  accelPerSec = 2.0,
  decelPerSec = 3.0
): number {
  if (dtSec <= 0) return prev;
  // Reversing through zero first uses decel rate
  if (prev !== 0 && target !== 0 && Math.sign(prev) !== Math.sign(target)) {
    const step = decelPerSec * dtSec;
    if (Math.abs(prev) <= step) {
      return 0;
    }
    return prev - Math.sign(prev) * step;
  }
  const isAccelerating = Math.abs(target) > Math.abs(prev);
  const rate = isAccelerating ? accelPerSec : decelPerSec;
  const maxStep = rate * dtSec;
  const delta = target - prev;
  if (Math.abs(delta) <= maxStep) return target;
  return prev + Math.sign(delta) * maxStep;
}

export class ThingBotController {
  private readonly cfg: ControllerConfig;
  private state: ControllerState = 'BOOT';
  private prevM1 = 0;
  private prevM2 = 0;
  private activeLeftY = false;
  private activeRightX = false;
  private neutralUs = 0;
  private lastGoodPacketUs: number | null = null;
  private lastSeq: number | null = null;
  private prevStart = false;
  private prevR2 = false;
  private lastNowUs: number | null = null;
  private target: DischargeTarget = 'cam';
  private stopReason: string | null = null;
  private climbPrepRequested = false;

  constructor(cfg: Partial<ControllerConfig> = {}) {
    this.cfg = { ...DEFAULT_CONTROLLER_CONFIG, ...cfg };
  }

  public getState(): ControllerState {
    return this.state;
  }

  public reset(): void {
    this.state = 'BOOT';
    this.prevM1 = 0;
    this.prevM2 = 0;
    this.activeLeftY = false;
    this.activeRightX = false;
    this.neutralUs = 0;
    this.lastGoodPacketUs = null;
    this.lastSeq = null;
    this.prevStart = false;
    this.prevR2 = false;
    this.lastNowUs = null;
    this.stopReason = null;
    this.climbPrepRequested = false;
  }

  public step(nowUs: number, packet: PS2Packet, interlock: InterlockInputs): ControlOutput {
    const dtUs = this.lastNowUs === null ? 0 : Math.max(0, nowUs - this.lastNowUs);
    this.lastNowUs = nowUs;
    const dtSec = dtUs / 1_000_000;

    // Detect fresh valid packet (also catches frozen/repeating RX sequence)
    const isFresh =
      packet.valid && (this.lastSeq === null || packet.seq !== this.lastSeq);
    if (isFresh) {
      this.lastGoodPacketUs = packet.timestampUs;
      this.lastSeq = packet.seq;
    }

    const packetAgeUs =
      this.lastGoodPacketUs === null ? Infinity : Math.max(0, nowUs - this.lastGoodPacketUs);

    const startRising = packet.start && !this.prevStart;
    const r2Rising = packet.r2Discharge && !this.prevR2;
    this.prevStart = packet.start;
    this.prevR2 = packet.r2Discharge;

    if (packet.dpadTarget) this.target = packet.dpadTarget;

    // Unbreakable STOP priority checks
    const immediateStop = (): string | null => {
      if (interlock.refereeStop) return 'REFEREE_STOP';
      if (packet.select) return 'SELECT_STOP';
      if (interlock.matchElapsedUs >= this.cfg.matchDurationUs) return 'MATCH_OVER_180S';
      if (!packet.valid) return 'INVALID_PACKET';
      if (packetAgeUs > this.cfg.packetTimeoutUs) return 'PACKET_TIMEOUT_GT_150MS';
      return null;
    };

    const forceStopReason = immediateStop();
    if (forceStopReason) {
      this.state = 'STOP_LATCH';
      this.stopReason = forceStopReason;
      this.prevM1 = 0;
      this.prevM2 = 0;
      this.neutralUs = 0;
      this.climbPrepRequested = false;
      return {
        state: this.state,
        m1: 0,
        m2: 0,
        m3Intake: false,
        m4WinchAllowed: false,
        dischargePulse: false,
        target: this.target,
        climbArmAllowed: false,
        climbBlockReason: `STOP_LATCH:${forceStopReason}`,
        stopReason: this.stopReason,
        neutralUs: this.neutralUs,
        packetAgeUs,
      };
    }

    // Deadband with hysteresis per axis
    const ly = applyDeadband(packet.leftY, this.activeLeftY, this.cfg.deadbandEnter, this.cfg.deadbandExit);
    const rx = applyDeadband(packet.rightX, this.activeRightX, this.cfg.deadbandEnter, this.cfg.deadbandExit);
    this.activeLeftY = ly.active;
    this.activeRightX = rx.active;

    const isNeutral = ly.value === 0 && rx.value === 0 && !packet.r1Intake && !packet.r2Discharge;
    if (isNeutral && isFresh) {
      this.neutralUs += dtUs;
    } else if (!isNeutral) {
      this.neutralUs = 0;
    }

    // State transitions
    if (this.state === 'BOOT' || this.state === 'STOP_LATCH') {
      if (packet.valid && packetAgeUs <= this.cfg.packetTimeoutUs) {
        this.state = 'DISARMED';
      }
    }
    if (this.state === 'DISARMED') {
      if (this.neutralUs >= this.cfg.neutralArmUs && startRising && !packet.select) {
        this.state = 'ARMED';
        this.stopReason = null;
      }
    }

    if (this.state !== 'ARMED') {
      this.prevM1 = 0;
      this.prevM2 = 0;
      return {
        state: this.state,
        m1: 0,
        m2: 0,
        m3Intake: false,
        m4WinchAllowed: false,
        dischargePulse: false,
        target: this.target,
        climbArmAllowed: false,
        climbBlockReason: 'NOT_ARMED',
        stopReason: this.stopReason,
        neutralUs: this.neutralUs,
        packetAgeUs,
      };
    }

    // Arcade mixing with uniform saturation scaling
    const rawL = ly.value + rx.value;
    const rawR = ly.value - rx.value;
    const scale = Math.max(1, Math.abs(rawL), Math.abs(rawR));
    let tgtM1 = rawL / scale;
    let tgtM2 = rawR / scale;

    if (packet.l1Creep) {
      tgtM1 = Math.max(-this.cfg.creepLimit, Math.min(this.cfg.creepLimit, tgtM1));
      tgtM2 = Math.max(-this.cfg.creepLimit, Math.min(this.cfg.creepLimit, tgtM2));
    }

    // Independent M1 and M2 ramping (fixes P0-02!)
    this.prevM1 = rampAxis(this.prevM1, tgtM1, dtSec, this.cfg.accelPerSec, this.cfg.decelPerSec);
    this.prevM2 = rampAxis(this.prevM2, tgtM2, dtSec, this.cfg.accelPerSec, this.cfg.decelPerSec);

    // Enforce creep ceiling AFTER ramping too (even when dropping from full speed!)
    const m1 = packet.l1Creep
      ? Math.max(-this.cfg.creepLimit, Math.min(this.cfg.creepLimit, this.prevM1))
      : this.prevM1;
    const m2 = packet.l1Creep
      ? Math.max(-this.cfg.creepLimit, Math.min(this.cfg.creepLimit, this.prevM2))
      : this.prevM2;

    if (packet.l1Creep) {
      this.prevM1 = m1;
      this.prevM2 = m2;
    }

    const robotStopped = Math.abs(m1) < 1e-4 && Math.abs(m2) < 1e-4;

    // Climb interlock: Water FAIL/UNKNOWN STRICTLY locks Earth climbing
    let climbBlockReason: string | null = null;
    if (interlock.waterStatus !== 'PASS') {
      climbBlockReason = `WATER_${interlock.waterStatus}_LOCKS_EARTH`;
    } else if (!interlock.safetySignoff) {
      climbBlockReason = 'MISSING_SAFETY_SIGNOFF';
    } else if (!interlock.chuteStowed) {
      climbBlockReason = 'CHUTE_NOT_STOWED';
    } else if (!robotStopped) {
      climbBlockReason = 'ROBOT_MOVING';
    } else if (!interlock.barIdentityConfirmed) {
      climbBlockReason = 'BAR_UNCONFIRMED';
    }

    if (packet.l2ClimbPrep && startRising && climbBlockReason === null) {
      this.climbPrepRequested = true;
    }
    const climbArmAllowed =
      climbBlockReason === null && this.climbPrepRequested && interlock.climbLatchedConfirmed;

    // Mutual exclusion: M3 intake vs M4 winch
    const m4WinchAllowed = climbArmAllowed && !packet.r1Intake;
    const m3Intake = packet.r1Intake && !m4WinchAllowed;

    // Discharge safety interlock
    const dischargeAllowed =
      robotStopped &&
      !interlock.chuteMoving &&
      !interlock.jamDetected &&
      !interlock.colorMixedSuspect &&
      interlock.ballCountKnown;
    const dischargePulse = r2Rising && dischargeAllowed;

    return {
      state: this.state,
      m1: Number(m1.toFixed(6)),
      m2: Number(m2.toFixed(6)),
      m3Intake,
      m4WinchAllowed,
      dischargePulse,
      target: this.target,
      climbArmAllowed,
      climbBlockReason,
      stopReason: null,
      neutralUs: this.neutralUs,
      packetAgeUs,
    };
  }
}
