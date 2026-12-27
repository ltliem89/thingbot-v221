export interface HopperBall {
  id: string;
  color: 'orange' | 'green';
  slotIndex: number; // 0..7
  state: 'in_tray' | 'isolated' | 'discharged' | 'rejected';
}

export const HOPPER_SPEC = {
  rows: 2,
  cols: 4,
  capacity: 8,
  ballDiaMm: 40,
  colPitchMm: 44,
  rowPitchMm: 52,
  occupiedWidthMm: 3 * 44 + 40, // 172 mm
  occupiedDepthMm: 52 + 40, // 92 mm
  innerTrayWidthMm: 182,
  sideMarginMm: 5,
  s3FingerPitchMm: 51,
  s3FingerThickMm: 6,
  s3ClearGapMm: 51 - 6, // 45 mm
  s1RatioServoToChute: 25 / 20, // 1.25
  chutePivotYZ: [190, 90] as [number, number],
  chuteLengthMm: 180,
} as const;

export type S3GatePhase = 'CLOSED_BOTH' | 'REAR_CLOSED' | 'FRONT_OPEN' | 'FRONT_CLOSED' | 'REAR_OPEN';

export class FifoHopper8 {
  private balls: HopperBall[] = [];
  private rejectedCount = 0;

  public intake(id: string, color: 'orange' | 'green'): { accepted: boolean; reason?: string } {
    if (this.balls.some((b) => b.id === id)) {
      return { accepted: false, reason: 'DUPLICATE_ID' };
    }
    if (this.balls.length >= HOPPER_SPEC.capacity) {
      this.rejectedCount++;
      return { accepted: false, reason: 'HOPPER_FULL_9TH_REJECTED' };
    }
    this.balls.push({
      id,
      color,
      slotIndex: this.balls.length,
      state: 'in_tray',
    });
    return { accepted: true };
  }

  public dischargeOne(): HopperBall | null {
    const ball = this.balls.shift();
    if (!ball) return null;
    ball.state = 'discharged';
    // Re-index remaining physical slots FIFO
    this.balls.forEach((b, i) => {
      b.slotIndex = i;
    });
    return ball;
  }

  public getCount(): number {
    return this.balls.length;
  }

  public getRejectedCount(): number {
    return this.rejectedCount;
  }

  public getBalls(): readonly HopperBall[] {
    return this.balls;
  }
}

export function checkS3GateTorque(jamForceN = 5, camRadiusM = 0.008, eff = 0.7) {
  const nominalNm = (jamForceN * camRadiusM) / eff;
  const targetReserveNm = nominalNm * 1.5;
  return {
    clearGapMm: HOPPER_SPEC.s3ClearGapMm,
    ballMarginMm: HOPPER_SPEC.s3ClearGapMm - HOPPER_SPEC.ballDiaMm,
    nominalNm: Number(nominalNm.toFixed(4)),
    targetReserveNm: Number(targetReserveNm.toFixed(4)),
    sg90StallEstNm: 0.1765,
    passDesignMargin: 0.1765 >= targetReserveNm,
  };
}

export function chuteTipPositionYZ(chuteAngleDeg: number): { y: number; z: number } {
  const rad = (chuteAngleDeg * Math.PI) / 180;
  const [py, pz] = HOPPER_SPEC.chutePivotYZ;
  return {
    y: Number((py + HOPPER_SPEC.chuteLengthMm * Math.sin(rad)).toFixed(2)),
    z: Number((pz + HOPPER_SPEC.chuteLengthMm * Math.cos(rad)).toFixed(2)),
  };
}

export function checkS1Torque(
  chuteAndGateMassG = 75.3,
  ballMassG = 2.7,
  chuteLenM = 0.18,
  chuteCgFactor = 0.48,
  eff = 0.8
) {
  const g = 9.81;
  const tChute = (chuteAndGateMassG / 1000) * g * (chuteLenM * chuteCgFactor);
  const tBall = (ballMassG / 1000) * g * chuteLenM;
  const totalLoadNm = tChute + tBall;
  // Servo turns 1.25x faster -> torque on servo scales by 1.25 / eff * safetyFactor(2)
  const requiredServoNm = (totalLoadNm * HOPPER_SPEC.s1RatioServoToChute * 2) / eff;
  return {
    tChuteNm: Number(tChute.toFixed(5)),
    tBallNm: Number(tBall.toFixed(5)),
    requiredServoNm: Number(requiredServoNm.toFixed(4)),
  };
}

export function checkS1BacklashMm(servoErrDeg = 2, radiusMm = 180) {
  const chuteErrDeg = servoErrDeg * HOPPER_SPEC.s1RatioServoToChute;
  const arcErrMm = radiusMm * ((chuteErrDeg * Math.PI) / 180);
  return {
    servoErrDeg,
    chuteErrDeg: Number(chuteErrDeg.toFixed(2)),
    radiusMm,
    arcErrMm: Number(arcErrMm.toFixed(2)),
  };
}

export interface TargetPoseSpec {
  target: 'cam' | 'R1' | 'R2' | 'R3';
  fieldHeightMm: number;
  candidateChuteDeg: number;
  tipYZ: { y: number; z: number };
  servoTravelFromStowDeg: number;
  fits120DegServo: boolean;
  note: string;
}

export function computeChuteTargets(): TargetPoseSpec[] {
  const stowed = 82;
  const specs: { target: 'cam' | 'R1' | 'R2' | 'R3'; h: number; ang: number; note: string }[] = [
    { target: 'cam', h: 0, ang: -57.61, note: 'Ô cam sát sàn — cần hãm tốc tránh lăn ra ngoài' },
    { target: 'R1', h: 15, ang: -48.0, note: 'Rãnh xanh tầng 1 (cao 15 mm)' },
    { target: 'R2', h: 95, ang: -19.0, note: 'Rãnh xanh tầng 2 (cao 95 mm)' },
    { target: 'R3', h: 130, ang: -6.0, note: 'Rãnh xanh tầng 3 (cao 130 mm)' },
  ];
  return specs.map((s) => {
    const chuteSweep = stowed - s.ang;
    const servoSweep = chuteSweep / HOPPER_SPEC.s1RatioServoToChute;
    return {
      target: s.target,
      fieldHeightMm: s.h,
      candidateChuteDeg: s.ang,
      tipYZ: chuteTipPositionYZ(s.ang),
      servoTravelFromStowDeg: Number(servoSweep.toFixed(2)),
      fits120DegServo: servoSweep <= 120,
      note: s.note,
    };
  });
}
