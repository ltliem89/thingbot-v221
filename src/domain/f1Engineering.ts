/**
 * Tính toán kỹ thuật lắp ráp & tải trọng cho F1 toàn xe (610×6 mặc định / 672×6 đối chứng).
 * QA vòng 2:
 *  - BỎ mọi giả định 1,84 kgf·cm liên tục cho TT 1:90 và mọi nhãn "Đạt GT" khi chưa nhập đo!
 *  - Chỉ so sánh với mô-men TT khả dụng khi người dùng nhập số đo riêng cho M1/2, M3, M4.
 *  - Tách bạch M4 mô-men tĩnh lý tưởng trên tang (m*g*R/2), đầu TT sau η & tỉ số, SF=2, so sánh cả R15 & R18, kèm tốc độ leo theo RPM M4 độc lập (KHÔNG mở khóa).
 *  - Rà cơ học M3: tách lực cản đai nâng (36T) và lực cản riêng rulo trước Ø60 (có lợi mô-men 40/16 -> quy về TT nhân 16/40), KHÔNG tính trùng.
 *  - An toàn: dỡ tải độc lập khỏi cóc trước khi thử S5; KHÔNG khuyến nghị thử kẹt trục trực tiếp; ghi rõ 35% stall chỉ là GIẢ ĐỊNH.
 */
import type { F1BeltVariant } from './f1BeltVariants';
import type { F1M4GearConfig } from './f1MassAndWinch';
import { beltSpeedFromM3Rpm, F1_ROLLER_BELT_SPEED_RATIO, type F1M3Rpm } from './f1FullKinematics';

export type ServoVoltage = 4.8 | 6.0 | 6.6;
export type WinchRatio = 3 | 4 | 6 | 8;

export interface F1LoadInputs {
  variant: F1BeltVariant;
  m4GearConfig?: F1M4GearConfig;
  massKg: number; // mặc định 2.4 kg (repo baseline 2.394 kg)
  accelMS2: number; // mặc định 1.0 m/s²
  crr: number; // mặc định 0.04
  etaDrive: number; // mặc định 0.80
  wheelRpm: number; // RPM bánh độc lập, mặc định 90 RPM -> 306.3 mm/s
  ballSpacingMm: number; // khoảng cách bóng nhập trên sân để tính tốc độ tiến tham khảo
  m3Rpm: F1M3Rpm; // 60 | 90 | 120 | 183.33 (mặc định 90)
  m3ElevDragN: number; // lực cản riêng nhánh đai nâng (không gồm rulo), mặc định 1.2 N [GIẢ ĐỊNH]
  m3RollerDragN: number; // lực cản tiếp xúc riêng rulo trước Ø60, mặc định 0.6 N [GIẢ ĐỊNH]
  etaElev: number; // hiệu suất đai nâng GT2, mặc định 0.85 [GIẢ ĐỊNH]
  etaRollerDrive: number; // hiệu suất cặp răng 20T:20T + đai 290, mặc định 0.80 [GIẢ ĐỊNH]
  ballMassG: number; // bóng bàn ~2.7 g
  etaWinch: number; // mặc định 0.70 (tời 2 nhánh)
  winchSafetyFactor: number; // mặc định 2.0×
  m4Rpm: number; // RPM M4 độc lập để tính vận tốc leo tham khảo (KHÔNG mở khóa!)
  servoVoltage: ServoVoltage; // 4.8 | 6.0 | 6.6 V
  // Ô mô-men TT khả dụng TẠI RPM TẢI — ĐỂ TRỐNG (null) MẶC ĐỊNH! Chỉ so sánh khi nhập số đo thực.
  measuredT_M12_KgfCm: number | null;
  measuredT_M3_KgfCm: number | null;
  measuredT_M4_KgfCm: number | null;
}

export const DEFAULT_F1_LOAD_INPUTS: F1LoadInputs = {
  variant: '610',
  m4GearConfig: 'B',
  massKg: 2.4,
  accelMS2: 1.0,
  crr: 0.04,
  etaDrive: 0.8,
  wheelRpm: 90,
  ballSpacingMm: 250,
  m3Rpm: 90,
  m3ElevDragN: 1.2,
  m3RollerDragN: 0.6,
  etaElev: 0.85,
  etaRollerDrive: 0.8,
  ballMassG: 2.7,
  etaWinch: 0.7,
  winchSafetyFactor: 2.0,
  m4Rpm: 90,
  servoVoltage: 6.0,
  measuredT_M12_KgfCm: null,
  measuredT_M3_KgfCm: null,
  measuredT_M4_KgfCm: null,
};

/** Hằng số datasheet TowerPro (KHÔNG dùng stall làm tải liên tục!) */
export const SERVO_SPECS = {
  MG996R: {
    model: 'TowerPro MG996R',
    stallKgfCmAt6V: 11.0,
    assumedContFactor: 0.35, // CHỈ là giả định nội bộ, KHÔNG phải số hãng công bố!
  },
  MG90S: {
    model: 'TowerPro MG90S',
    stallKgfCmAt4_8V: 1.8,
    stallKgfCmAt6_6V: 2.2,
    assumedContFactor: 0.35, // CHỈ là giả định nội bộ, KHÔNG phải số hãng công bố!
  },
} as const;

const G = 9.81;
const NM_TO_KGFCM = 100 / 9.80665; // ~10.19716

export type MeasureCompare =
  | { state: 'UNMEASURED'; label: string }
  | { state: 'OK_MEASURED' | 'OVER_MEASURED'; ratioPct: number; label: string };

function compareMeasured(requiredKgfCm: number, measuredKgfCm: number | null): MeasureCompare {
  if (measuredKgfCm === null || !Number.isFinite(measuredKgfCm) || measuredKgfCm <= 0) {
    return { state: 'UNMEASURED', label: 'Chưa đo' };
  }
  const ratioPct = (requiredKgfCm / measuredKgfCm) * 100;
  return {
    state: requiredKgfCm <= measuredKgfCm ? 'OK_MEASURED' : 'OVER_MEASURED',
    ratioPct,
    label: `${ratioPct.toFixed(0)}% đo (${requiredKgfCm <= measuredKgfCm ? 'đủ so số nhập' : 'VƯỢT số nhập'})`,
  };
}

export interface WinchRatioRow {
  ratio: WinchRatio;
  motorBaseNm: number; // T_ideal / (eta * ratio)
  motorBaseKgfCm: number;
  motorWithSFNm: number; // motorBase * SF
  motorWithSFKgfCm: number;
  climbSpeedMmS: number; // (2*pi*R*m4Rpm/(60*ratio)) / 2 (tời 2 nhánh)
  compare: MeasureCompare;
}

export interface WinchDrumTable {
  drumRmm: 15 | 18;
  idealDrumTorqueNm: number; // m*g*R/2 (0.17658 N·m tại 2.4kg R15)
  idealDrumTorqueKgfCm: number;
  drumAfterEtaNm: number; // ideal / eta
  drumAfterEtaKgfCm: number;
  rows: WinchRatioRow[];
}

export interface ServoLoadRow {
  id: 'S1' | 'S2' | 'S3' | 'S4' | 'S5';
  model: 'MG996R' | 'MG90S';
  role: string;
  leverArmMm: number;
  loadKg: number;
  estTorqueKgfCm: number;
  stallRefKgfCm: number | null;
  assumed35PctKgfCm: number | null; // ghi rõ GIẢ ĐỊNH, không phải tải liên tục hãng!
  voltageLabel: string;
  benchNote: string;
}

export interface F1EngineeringReport {
  drive: {
    wheelDiaMm: number;
    wheelRpm: number;
    speedMmS: number;
    fRollN: number;
    fAccelN: number;
    fTotalN: number;
    torqueTotalNm: number;
    torquePerWheelNm: number;
    torquePerWheelKgfCm: number;
    compare: MeasureCompare;
    note: string;
  };
  intakeMatch: {
    robotSpeedMmS: number;
    rollerSurfMmS: number;
    pickIntervalS: number;
    ballSpacingMm: number;
    minBallSpacingAtCurSpeedMm: number; // v_xe * pickInterval
    refApproachSpeedMmS: number; // ballSpacing / pickInterval
    refWheelRpmForSpacing: number;
    needSlowDownForRoller: boolean;
    needSlowDownForSpacing: boolean;
    warning: string;
  };
  m3: {
    beltSpeedMmS: number;
    pickSpacingMm: number;
    pickIntervalS: number;
    rollerRpm: number;
    rollerSurfMmS: number;
    rollerRatioToBelt: number;
    ballsOnElevMax: number;
    liftForceN: number;
    elevTotalForceN: number;
    elevTorqueNm: number; // (F_lift + F_elev_drag) * r_36T / eta_elev
    rollerTorqueAtRollerNm: number; // F_roller_drag * r_roller (30 mm)
    rollerTorqueAtTTNm: number; // rollerTorqueAtRoller * (16/40) / eta_roller (lợi torque 40/16 = 2.5x!)
    totalTorqueAtTTNm: number;
    totalTorqueAtTTKgfCm: number;
    mechPowerW: number;
    intakeBeltDeltaLRestMm: number;
    intakeBeltDeltaLLift6Mm: number;
    compare: MeasureCompare;
  };
  m4: {
    branches: number;
    eta: number;
    safetyFactor: number;
    m4Rpm: number;
    lineForcePerBranchN: number;
    drums: [WinchDrumTable, WinchDrumTable]; // R15 & R18
    modeledIn3DNote: string;
    lockNote: string;
  };
  servos: ServoLoadRow[];
  envelopeMm: { widthX: number; depthZ: number; heightY: number; limit: string };
  cgNote: string;
  powerNote: string;
  unmeasuredList: string[];
  wiringNotes: string[];
  serviceabilityNotes: string[];
  assemblyChecklist: { tag: 'ĐO/CAD' | 'GIẢ ĐỊNH' | 'CẦN BENCH'; text: string }[];
}

export function computeF1Engineering(inputs: F1LoadInputs): F1EngineeringReport {
  const wheelDiaMm = 65;
  const wheelRm = wheelDiaMm / 2000;
  const speedMmS = (Math.PI * wheelDiaMm * inputs.wheelRpm) / 60;
  const fRollN = inputs.massKg * G * inputs.crr;
  const fAccelN = inputs.massKg * inputs.accelMS2;
  const fTotalN = fRollN + fAccelN;
  const torqueTotalNm = (fTotalN * wheelRm) / Math.max(0.1, inputs.etaDrive);
  const torquePerWheelNm = torqueTotalNm / 2;
  const torquePerWheelKgfCm = torquePerWheelNm * NM_TO_KGFCM;

  // M3: tách bạch KHÔNG tính trùng, rulo trước có lợi mô-men 40/16 = 2.5×
  const beltSpeedMmS = beltSpeedFromM3Rpm(inputs.m3Rpm);
  const pickSpacingMm = inputs.variant === '610' ? 244 : 224;
  const pickIntervalS = pickSpacingMm / beltSpeedMmS;
  const rollerRpm = inputs.m3Rpm * (16 / 40);
  const rollerSurfMmS = beltSpeedMmS * F1_ROLLER_BELT_SPEED_RATIO;
  const ballsOnElevMax = inputs.variant === '610' ? 3 : 5;
  const liftForceN = ballsOnElevMax * (inputs.ballMassG / 1000) * G;
  const elevTotalForceN = liftForceN + Math.max(0, inputs.m3ElevDragN);
  const pulleyPitchRm = 36 / Math.PI / 1000; // 0.011459 m
  const elevTorqueNm = (elevTotalForceN * pulleyPitchRm) / Math.max(0.1, inputs.etaElev);

  const rollerRm = 0.03; // Ø60 -> R = 30 mm
  const rollerTorqueAtRollerNm = Math.max(0, inputs.m3RollerDragN) * rollerRm;
  // Tỷ số 16T (đầu TT) -> 40T (rulo): lợi mô-men 40/16 = 2.5× => quy về trục TT nhân 16/40 = 0.4!
  const rollerTorqueAtTTNm =
    (rollerTorqueAtRollerNm * (16 / 40)) / Math.max(0.1, inputs.etaRollerDrive);

  const totalTorqueAtTTNm = elevTorqueNm + rollerTorqueAtTTNm;
  const totalTorqueAtTTKgfCm = totalTorqueAtTTNm * NM_TO_KGFCM;
  const mechPowerW =
    elevTotalForceN * (beltSpeedMmS / 1000) +
    Math.max(0, inputs.m3RollerDragN) * (rollerSurfMmS / 1000);

  // So sánh tốc độ xe khi thu vs tốc độ rulo & nhịp nhặt
  const minBallSpacingAtCurSpeedMm = speedMmS * pickIntervalS;
  const refApproachSpeedMmS = inputs.ballSpacingMm / pickIntervalS;
  const refWheelRpmForSpacing = (refApproachSpeedMmS * 60) / (Math.PI * wheelDiaMm);
  const needSlowDownForRoller = speedMmS > rollerSurfMmS;
  const needSlowDownForSpacing = inputs.ballSpacingMm < minBallSpacingAtCurSpeedMm;
  const warning =
    needSlowDownForRoller || needSlowDownForSpacing
      ? `Cần giảm tốc khi thu: xe ${speedMmS.toFixed(0)} mm/s > rulo ${rollerSurfMmS.toFixed(0)} mm/s hoặc khoảng cách bóng < ${minBallSpacingAtCurSpeedMm.toFixed(0)} mm (KHÔNG cam kết hút thành công).`
      : 'Tốc độ xe ≤ tốc độ rulo và khoảng cách bóng đủ theo nhịp tính lý tưởng (KHÔNG cam kết hút thành công — cần thử sân thật).';

  // Chiều dài đai GT2-290 tại trục đảo chiều (Y=67.92, Z=-1.74) -> rulo Ø60 (Y=67+lift, Z=115)
  const r1 = 16 / Math.PI;
  const r2 = 40 / Math.PI;
  const beltLenAt = (dist: number) => 2 * dist + Math.PI * (r1 + r2) + (r2 - r1) ** 2 / dist;
  const cRest = Math.hypot(67 - 67.92, 115 - -1.74);
  const cLift6 = Math.hypot(73 - 67.92, 115 - -1.74);

  // M4: tời 2 nhánh — tách mô-men tĩnh lý tưởng trên tang m*g*R/2 & đầu TT sau eta và tỉ số, SF2; cả R15 & R18
  const lineForcePerBranchN = (inputs.massKg * G) / 2;
  const makeDrumTable = (drumRmm: 15 | 18): WinchDrumTable => {
    const drumRm = drumRmm / 1000;
    const idealDrumTorqueNm = (inputs.massKg * G * drumRm) / 2; // 2.4 * 9.81 * 0.015 / 2 = 0.17658 N·m
    const drumAfterEtaNm = idealDrumTorqueNm / Math.max(0.1, inputs.etaWinch);
    const rows: WinchRatioRow[] = ([3, 4, 6, 8] as WinchRatio[]).map((ratio) => {
      const motorBaseNm = drumAfterEtaNm / ratio;
      const motorWithSFNm = motorBaseNm * inputs.winchSafetyFactor;
      const motorBaseKgfCm = motorBaseNm * NM_TO_KGFCM;
      const motorWithSFKgfCm = motorWithSFNm * NM_TO_KGFCM;
      // Vận tốc leo tời 2 nhánh = (tốc độ cuộn dây trên tang) / 2
      const climbSpeedMmS =
        ((2 * Math.PI * drumRmm * Math.max(0, inputs.m4Rpm)) / (60 * ratio)) / 2;
      return {
        ratio,
        motorBaseNm,
        motorBaseKgfCm,
        motorWithSFNm,
        motorWithSFKgfCm,
        climbSpeedMmS,
        compare: compareMeasured(motorWithSFKgfCm, inputs.measuredT_M4_KgfCm),
      };
    });
    return {
      drumRmm,
      idealDrumTorqueNm,
      idealDrumTorqueKgfCm: idealDrumTorqueNm * NM_TO_KGFCM,
      drumAfterEtaNm,
      drumAfterEtaKgfCm: drumAfterEtaNm * NM_TO_KGFCM,
      rows,
    };
  };

  // Tham chiếu servo theo đúng điện áp người dùng chọn (35% stall CHỈ là GIẢ ĐỊNH!)
  const mg996rStall = inputs.servoVoltage === 6.0 ? SERVO_SPECS.MG996R.stallKgfCmAt6V : null;
  const mg996rLabel =
    inputs.servoVoltage === 6.0
      ? '11,0 @ 6,0V (stall)'
      : inputs.servoVoltage === 4.8
        ? 'chưa nhập @ 4,8V'
        : 'chưa nhập @ 6,6V';

  const mg90sStall =
    inputs.servoVoltage === 4.8
      ? SERVO_SPECS.MG90S.stallKgfCmAt4_8V
      : inputs.servoVoltage === 6.6
        ? SERVO_SPECS.MG90S.stallKgfCmAt6_6V
        : null;
  const mg90sLabel =
    inputs.servoVoltage === 4.8
      ? '1,8 @ 4,8V (stall)'
      : inputs.servoVoltage === 6.6
        ? '2,2 @ 6,6V (stall)'
        : 'không công bố @ 6,0V';

  const servos: ServoLoadRow[] = [
    {
      id: 'S1',
      model: 'MG996R',
      role: 'Gập/mở máng xả (cánh tay ~85 mm)',
      leverArmMm: 85,
      loadKg: 0.14,
      estTorqueKgfCm: 0.14 * 8.5,
      stallRefKgfCm: mg996rStall,
      assumed35PctKgfCm: mg996rStall ? mg996rStall * SERVO_SPECS.MG996R.assumedContFactor : null,
      voltageLabel: mg996rLabel,
      benchNote: 'Cân máng in thật + đo dòng làm việc bình thường khi gập mở 82° (KHÔNG ép kẹt trục trực tiếp).',
    },
    {
      id: 'S2',
      model: 'MG90S',
      role: 'Kẹp cờ (tay kẹp ~25 mm)',
      leverArmMm: 25,
      loadKg: 0.06,
      estTorqueKgfCm: 0.06 * 2.5,
      stallRefKgfCm: mg90sStall,
      assumed35PctKgfCm: mg90sStall ? mg90sStall * SERVO_SPECS.MG90S.assumedContFactor : null,
      voltageLabel: mg90sLabel,
      benchNote: 'Đo lực giữ cán cờ không tuột khi rung trên sân.',
    },
    {
      id: 'S3',
      model: 'MG90S',
      role: 'Chặn kép 2 chốt Ø4 (cánh tay ~30,5 mm)',
      leverArmMm: 30.5,
      loadKg: 0.08,
      estTorqueKgfCm: 0.08 * 3.05,
      stallRefKgfCm: mg90sStall,
      assumed35PctKgfCm: mg90sStall ? mg90sStall * SERVO_SPECS.MG90S.assumedContFactor : null,
      voltageLabel: mg90sLabel,
      benchNote: 'Test thực đủ 9 bóng dồn 9°, đảm bảo không kẹt khi lật +40°/−40°.',
    },
    {
      id: 'S4',
      model: 'MG996R',
      role: 'Nâng tay cờ (trục đỡ bi riêng, vươn ~210 mm)',
      leverArmMm: 210,
      loadKg: 0.14,
      estTorqueKgfCm: 0.14 * 21.0,
      stallRefKgfCm: mg996rStall,
      assumed35PctKgfCm: mg996rStall ? mg996rStall * SERVO_SPECS.MG996R.assumedContFactor : null,
      voltageLabel: mg996rLabel,
      benchNote: 'Cần cân nhẹ tay cờ & đo dòng làm việc thực tế (KHÔNG dùng stall làm tải liên tục).',
    },
    {
      id: 'S5',
      model: 'MG996R',
      role: 'Nhả cóc an toàn bánh 18T (tay kéo ~30 mm)',
      leverArmMm: 30,
      loadKg: 0.45,
      estTorqueKgfCm: 0.45 * 3.0,
      stallRefKgfCm: mg996rStall,
      assumed35PctKgfCm: mg996rStall ? mg996rStall * SERVO_SPECS.MG996R.assumedContFactor : null,
      voltageLabel: mg996rLabel,
      benchNote:
        'AN TOÀN: khóa tải độc lập và dỡ tải hoàn toàn khỏi bánh cóc TRƯỚC khi thử nhả S5; không thử nhả trực tiếp dưới tải treo.',
    },
  ];

  return {
    drive: {
      wheelDiaMm,
      wheelRpm: inputs.wheelRpm,
      speedMmS,
      fRollN,
      fAccelN,
      fTotalN,
      torqueTotalNm,
      torquePerWheelNm,
      torquePerWheelKgfCm,
      compare: compareMeasured(torquePerWheelKgfCm, inputs.measuredT_M12_KgfCm),
      note: 'Chạy ngang mặt sân (chưa cộng dốc). Không có số liên tục hãng cho TT 1:90 — chỉ so sánh khi nhập số đo thực.',
    },
    intakeMatch: {
      robotSpeedMmS: speedMmS,
      rollerSurfMmS,
      pickIntervalS,
      ballSpacingMm: inputs.ballSpacingMm,
      minBallSpacingAtCurSpeedMm,
      refApproachSpeedMmS,
      refWheelRpmForSpacing,
      needSlowDownForRoller,
      needSlowDownForSpacing,
      warning,
    },
    m3: {
      beltSpeedMmS,
      pickSpacingMm,
      pickIntervalS,
      rollerRpm,
      rollerSurfMmS,
      rollerRatioToBelt: F1_ROLLER_BELT_SPEED_RATIO,
      ballsOnElevMax,
      liftForceN,
      elevTotalForceN,
      elevTorqueNm,
      rollerTorqueAtRollerNm,
      rollerTorqueAtTTNm,
      totalTorqueAtTTNm,
      totalTorqueAtTTKgfCm,
      mechPowerW,
      intakeBeltDeltaLRestMm: beltLenAt(cRest) - 290,
      intakeBeltDeltaLLift6Mm: beltLenAt(cLift6) - 290,
      compare: compareMeasured(totalTorqueAtTTKgfCm, inputs.measuredT_M3_KgfCm),
    },
    m4: {
      branches: 2,
      eta: inputs.etaWinch,
      safetyFactor: inputs.winchSafetyFactor,
      m4Rpm: inputs.m4Rpm,
      lineForcePerBranchN,
      drums: [makeDrumTable(15), makeDrumTable(18)],
      modeledIn3DNote:
        (inputs.m4GearConfig ?? 'B') === 'B'
          ? '3D HIỆN DỰNG M4 [B MẶC ĐỊNH] 8:1 m=0,8 α=20°: thép 16T→POM 48T (C25,6) × thép 18T→POM 48T (C26,4, ODmax Ø40,0, khe dọc +2,0 mm, nhịp gối 96 mm). CẢNH BÁO: 16T (<17T) có nguy cơ lẹm chân răng, chưa xác nhận dịch chỉnh; KHÔNG coi 32DP (=0,79375 mm) là m=0,8; mã 11188 chưa xác nhận lỗ Ø5 & vật liệu. Ca 2,4 kg a=0,5 R18 η=0,7 SF2 = 0,07953 N·m (xem bảng Khối lượng & M4).'
          : '3D HIỆN DỰNG M4 [A ĐỐI CHỨNG] 8:1 m=0,8 α=20°: thép 18T→POM 54T (C28,8) × thép 18T→POM 48T (C26,4, ODmax Ø44,8, khe dọc +2,0 mm, nhịp gối 96 mm). z≥18 không lẹm tiêu chuẩn nhưng KHÔNG coi 32DP (=0,79375 mm) là m=0,8; mã 11188 chưa xác nhận lỗ Ø5 & vật liệu. Ca 2,4 kg a=0,5 R18 η=0,7 SF2 = 0,07953 N·m (xem bảng Khối lượng & M4).',
      lockNote:
        (inputs.m4GearConfig ?? 'B') === 'B'
          ? 'KHÓA LEO (LOCKED): Cấu hình B (16T thép lẹm chân chưa xác nhận dịch chỉnh), chưa xác nhận vật liệu/mã 11188, chưa đo mô-men TT M4, chưa thử Nước/bệ tải. Mất điện vẫn khóa cơ bằng cóc kép 10°.'
          : 'KHÓA LEO (LOCKED): Cấu hình A chưa xác nhận vật liệu/mã mua (KHÔNG coi 32DP là m=0,8), chưa đo mô-men TT M4, chưa thử Nước/bệ tải. Mất điện vẫn khóa cơ bằng cóc kép 10°.',
    },
    servos,
    envelopeMm: {
      widthX: 292.5,
      depthZ: 294.0,
      heightY: 454.5,
      limit: '≤ 295 × 295 × 500 mm (gập S1)',
    },
    cgNote:
      '[GIẢ ĐỊNH] Tham chiếu P17-D: CG [0,19; 145,33; −27,94] mm; bản F1 610 hạ cụm trên −31,7 mm nhưng thêm cụm trước kéo CG tiến về +Z — cần cân 4 điểm sau lắp.',
    powerNote:
      '[GIẢ ĐỊNH] 2×18650 (7,4 V danh định) qua buck riêng: 6,0 V cho MG996R (S1/S4/S5) tránh sụt áp reset MCU; MG90S chỉ có số hãng ở 4,8 V và 6,6 V.',
    unmeasuredList: [
      'Mô-men liên tục / khả dụng có tải của từng motor TT 1:90 (M1/2, M3, M4) tại RPM vận hành thực.',
      'Tốc độ RPM có tải thực và dòng tiêu thụ làm việc bình thường của M1–M4.',
      'Lực cản riêng nhánh đai nâng GT2-610/672 và lực cản tiếp xúc riêng rulo trước Ø60.',
      'Hiệu suất truyền động thực (η bánh, η đai nâng, η cặp răng 20T:20T + đai 290, η tời 2 nhánh).',
      'Khối lượng thật sau in 3D, trọng tâm 4 bánh, độ võng khung tại tải 2,4 kg và độ nén mút rulo.',
      'Kích thước lỗ/moay-ơ/vành thực của puly Shopee 36T/16T/40T (đối chiếu khớp nối TT→Ø5).',
      'Ma sát thực của chốt S3 với đủ 9 bóng dồn 9° và lực kéo thực của S5 sau khi đã dỡ tải cóc.',
    ],
    wiringNotes: [
      'Dây S1/S3 đi dọc sườn phải (X=+88..+134) tránh đường bóng rơi & tay đòn bập bênh.',
      'Dây M3 & rulo trước cố định vào dầm thang; chừa vòng chùng ≥15 mm cho đoạn nhún rulo 6 mm.',
      'Dây S2/S4 đi dọc cột cờ X=−88; bó gọn tránh vướng tay cờ khi gập/mở.',
    ],
    serviceabilityNotes: [
      'Khay pin 2×18650 (Y=12..32, Z=−141..−71) nằm dưới PCB — tháo từ phía sau (−Z).',
      'PCB (Y=69..83, Z=−127..−65) nằm thấp hơn M4 (Y=104), chừa đầu nối JST tháo nhanh.',
      'Khớp nối TT→Ø5 có 2 vít kẹp M3 hướng lên (+Y) để siết/tháo từ phía trên.',
    ],
    assemblyChecklist: [
      { tag: 'ĐO/CAD', text: 'GT2 610×6 (305 răng, C=269), BSHI (Y=310,223; Z=60), cụm trên hạ −31,717 mm.' },
      { tag: 'ĐO/CAD', text: 'Rulo Ø60: 20T:20T đảo chiều + GT2-290 (16T→40T, C=116,747 mm, ΔL +0,200 mm khi nhún +6).' },
      { tag: 'ĐO/CAD', text: 'S3 MG90S (dpY=−3, Z=87, chốt Ø4): khe chốt sau +1,85 mm, chốt trước +2,02 mm ở cả hai khóa.' },
      { tag: 'GIẢ ĐỊNH', text: 'Mass 2,4 kg, crr=0,04, η bánh=0,80, η nâng=0,85, η rulo=0,80, η tời=0,70, cản đai 1,2 N, cản rulo 0,6 N.' },
      { tag: 'GIẢ ĐỊNH', text: '35% stall servo CHỈ là giả định thiết kế nội bộ, KHÔNG phải mô-men liên tục do hãng công bố.' },
      { tag: 'CẦN BENCH', text: 'Đo tốc độ có tải & mô-men làm việc bằng cân/đĩa thắng (KHÔNG ép kẹt trục trực tiếp).' },
      { tag: 'CẦN BENCH', text: 'Thử S5: khóa tải độc lập và dỡ tải hoàn toàn khỏi bánh cóc TRƯỚC khi cấp lệnh nhả.' },
      { tag: 'CẦN BENCH', text: 'Thử thu bóng ở tốc độ xe đã giảm (so với tốc độ rulo 113 mm/s & khoảng cách bóng thật).' },
    ],
  };
}
