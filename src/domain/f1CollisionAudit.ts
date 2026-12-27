/**
 * Bộ kiểm tra va chạm THẬT theo world transform (matrixWorld) cho F1 toàn xe.
 * - Dùng CÙNG một phép quét dày ≥ 1000 mẫu đều (mặc định 1020) + toàn bộ mốc đổi trạng thái chính xác
 *   (nạp, phễu, nâng, đỉnh chuyển tiếp, đóng/mở/đảo S3 MG90S, nhả từng quả) cho CẢ khi load và khi bấm "Quét lại".
 * - Đo khoảng cách hình học tĩnh giữa 9 gá (M1–M4, S1–S5) và khung/pin/PCB/cột tời/máng U.
 * - Đo động bóng–bóng, bóng–vật cản (kể cả vách hứng đỉnh), chốt S3 MG90S ↔ bóng,
 *   con lăn phụ Ø22 (gối trượt nhún 8 mm) ↔ bóng và con lăn phụ Ø22 ↔ con lăn trước Ø60.
 * - CHỈ loại trừ tiếp xúc chủ ý đã ghi rõ tên. KHÔNG hardcode PASS, KHÔNG lách ngưỡng.
 */
import * as THREE from 'three';
import { F1_SPEC } from './f1Kinematics';
import { getF1BeltConfig, type F1BeltVariant } from './f1BeltVariants';
import {
  beltSpeedFromM3Rpm,
  computeF1FullFrame,
  DEFAULT_F1_M3_RPM,
  getF1FullTransitionTimestamps,
  type F1M3Rpm,
} from './f1FullKinematics';
import type { F1MountId } from '../scene/f1Mounts';
import type { F1FullRobotHandle } from '../scene/buildF1FullRobot';
import type { F1M4GearConfig } from './f1MassAndWinch';
import {
  auditPetFlapTrajectory,
  buildWedgeGeometry,
  compareSecondaryRatios,
  M3_IMP_CONST,
  solveSecondaryBeltGeometry,
} from './m3ImprovedMechanics';
import {
  computeBall9ClearanceAtLatchMm,
  computeCrestHoodPaddleClearanceMm,
  computeSlideGateClearanceReport,
} from './m3Qa4Mechanics';
import {
  QA5_SPEC,
  computeQa5BomAndDesign,
  computeQa5TangentCable2D,
  type Qa5BarSectionId,
} from './qa5ClimbPhysics';

export const F1_AUDIT_UNIFORM_SAMPLES = 1020;

export const F1_TARGET_ENVELOPE_MM = {
  widthX: 295,
  depthZ: 295,
  heightY: 500,
} as const;

export interface CollisionFinding {
  category: 'static' | 'dynamic_ball' | 'dynamic_part';
  pair: string;
  minGapMm: number; // < 0 nghĩa là xuyên/giao nhau (mm)
  atTimeS?: number;
  severity: 'clash' | 'tight' | 'ok';
  note?: string;
}

export interface StowedBboxReport {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  widthX: number;
  heightY: number;
  depthZ: number;
  withinTarget: boolean;
}

export interface F1CollisionAuditReport {
  beltVariant: F1BeltVariant;
  m4Config: F1M4GearConfig;
  beltCode: string;
  beltTeeth: number;
  centerDistMm: number;
  m3Rpm: number;
  beltSpeedMmS: number;
  paddleSyncNote: string;
  totalDynamicSamples: number;
  uniformSampleCount: number;
  transitionSampleCount: number;
  stowedBbox: StowedBboxReport;
  worstStatic: CollisionFinding | null;
  worstBallPair: CollisionFinding | null;
  worstBallObstacle: CollisionFinding | null;
  worstMovingPart: CollisionFinding | null;
  assistRollerSummary: {
    axisZ: number;
    slideTravelMm: number;
    maxUsedLiftMm: number;
    minGapToBallMm: number;
    minGapToFrontRollerMm: number;
    frontRollerAtTimeS: number;
  };
  s3Summary: {
    minFrontPinGapMm: number;
    minRearPinGapMm: number;
    frontPinAtTimeS: number;
    rearPinAtTimeS: number;
  };
  staticClashes: CollisionFinding[];
  dynamicClashes: CollisionFinding[];
  tightWarnings: CollisionFinding[];
  intentionalExclusions: string[];
  overallStatus: 'CLASH' | 'TIGHT' | 'CLEAR_GEOMETRY';
  scopeNote: string;
  elapsedMs: number;
  m3ImprovedAudit?: {
    wedgeClearanceMm: number;
    wedgeMinY: number;
    petMinScoopGapMm: number;
    petMinAssistGapMm: number;
    petCurveLenErrMm: number;
    beltPlaneGapToGt2290Mm: number;
    beltLengthErrMaxMm: number;
    beltMinIdlerUpperGapMm: number;
    beltAllPosesValid: boolean;
    beltWorstIssue: string | null;
    slotFrontTolMm: string;
    slotAssistTolMm: string;
    ratioId: string;
    qa4HoodPaddleGapMm: number;
    qa4BladeToMouthMinGapMm: number;
    qa4BladeToWedgeMinGapMm: number;
    qa4BladeToRollerArmMinGapMm: number;
    qa4BladeToRollerBotMinGapMm: number;
    qa4HousingToV22MinGapMm: number;
    qa4HousingToWheelMinGapMm: number;
    qa4FenderToHousingMinGapMm: number;
    qa4FenderToWheelMinGapMm: number;
    qa4Ball9LatchGapMm: number;
    qa4GateStowedMaxZMm: number;
    qa4GateDeployedMaxZMm: number;
    qa4GateDeployedMaxXMm: number;
    qa4ExitLaneNote: string;
    qa4ThroatWidthMm: number;
  };
}

const INTENTIONAL_EXCLUSIONS: string[] = [
  'Bóng ↔ sàn miệng/phễu/máng U/máng S1/khay nhận (tiếp xúc lăn chủ ý)',
  'Bóng ↔ con lăn mềm trước Ø60 khi nhún ≤6 mm (ép mềm chủ ý tối đa 3.5 mm)',
  'Bóng ↔ con lăn phụ Ø22 khi gối trượt nhún dọc ≤8 mm (tiếp tuyến 0 mm, chưa tính độ nén mút thật)',
  'Bóng ↔ cánh gạt nâng khi ở giai đoạn elevating/cresting (ôm bóng chủ ý)',
  'Bánh xe Ø65 ↔ mặt sân Y=0 (chạm đất)',
  'Vít M3 / khớp nối / trục D-flat / gối bi ↔ lỗ nôi gá cùng cụm',
];

function signedBoxGap(a: THREE.Box3, b: THREE.Box3): number {
  const dx = Math.max(a.min.x - b.max.x, b.min.x - a.max.x);
  const dy = Math.max(a.min.y - b.max.y, b.min.y - a.max.y);
  const dz = Math.max(a.min.z - b.max.z, b.min.z - a.max.z);
  const maxSep = Math.max(dx, dy, dz);
  if (maxSep > 0) {
    return Math.hypot(Math.max(0, dx), Math.max(0, dy), Math.max(0, dz));
  }
  return maxSep;
}

function signedSphereBoxGap(center: THREE.Vector3, radius: number, box: THREE.Box3): number {
  const cx = Math.max(box.min.x, Math.min(center.x, box.max.x));
  const cy = Math.max(box.min.y, Math.min(center.y, box.max.y));
  const cz = Math.max(box.min.z, Math.min(center.z, box.max.z));
  return Math.hypot(center.x - cx, center.y - cy, center.z - cz) - radius;
}

function classify(gapMm: number): CollisionFinding['severity'] {
  if (gapMm < -0.5) return 'clash';
  if (gapMm < 2.0) return 'tight';
  return 'ok';
}

function worldBoxOf(obj: THREE.Object3D): THREE.Box3 {
  const b = new THREE.Box3();
  obj.updateWorldMatrix(true, true);
  b.setFromObject(obj);
  return b;
}

function computeStowedBbox(v22Root: THREE.Object3D, f1: F1FullRobotHandle): StowedBboxReport {
  const box = new THREE.Box3();
  v22Root.updateWorldMatrix(true, true);
  f1.robotGroup.updateWorldMatrix(true, true);

  const includeVisible = (obj: THREE.Object3D) => {
    obj.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      let p: THREE.Object3D | null = child;
      while (p) {
        if (!p.visible) return;
        p = p.parent;
      }
      if (child.name === 'fanroc_floor' || child.name.startsWith('wire_')) return;
      const b = new THREE.Box3().setFromObject(child);
      if (!b.isEmpty()) box.union(b);
    });
  };
  includeVisible(v22Root);
  includeVisible(f1.robotGroup);

  const size = new THREE.Vector3();
  box.getSize(size);
  return {
    minX: Number(box.min.x.toFixed(1)),
    maxX: Number(box.max.x.toFixed(1)),
    minY: Number(box.min.y.toFixed(1)),
    maxY: Number(box.max.y.toFixed(1)),
    minZ: Number(box.min.z.toFixed(1)),
    maxZ: Number(box.max.z.toFixed(1)),
    widthX: Number(size.x.toFixed(1)),
    heightY: Number(size.y.toFixed(1)),
    depthZ: Number(size.z.toFixed(1)),
    withinTarget:
      size.x <= F1_TARGET_ENVELOPE_MM.widthX &&
      size.z <= F1_TARGET_ENVELOPE_MM.depthZ &&
      size.y <= F1_TARGET_ENVELOPE_MM.heightY,
  };
}

/** Tạo danh sách mốc thời gian dày: ≥1000 mẫu đều + toàn bộ mốc đổi trạng thái chính xác */
export function buildF1AuditTimestamps(
  uniformCount = F1_AUDIT_UNIFORM_SAMPLES,
  variant: F1BeltVariant = '610',
  m3Rpm: number = DEFAULT_F1_M3_RPM
): {
  timestamps: number[];
  uniformCount: number;
  transitionCount: number;
} {
  const actualUniform = Math.max(1000, uniformCount);
  const transitions = getF1FullTransitionTimestamps(variant, m3Rpm);
  const totalDur = transitions[transitions.length - 1] ?? 30;
  const raw: number[] = [];
  for (let i = 0; i < actualUniform; i++) {
    raw.push((i / (actualUniform - 1)) * totalDur);
  }
  for (const t of transitions) raw.push(t);
  raw.sort((a, b) => a - b);
  const merged: number[] = [];
  for (const t of raw) {
    if (merged.length === 0 || t - merged[merged.length - 1] > 1e-4) {
      merged.push(t);
    }
  }
  return {
    timestamps: merged,
    uniformCount: actualUniform,
    transitionCount: transitions.length,
  };
}

/**
 * Chạy kiểm tra va chạm THẬT theo matrixWorld (≥1000 mẫu đều + mốc đổi trạng thái).
 * Dùng CHUNG cho cả lúc load lẫn khi bấm "Quét lại".
 */
export function runF1CollisionAudit(
  v22Root: THREE.Object3D,
  f1: F1FullRobotHandle,
  uniformCount = F1_AUDIT_UNIFORM_SAMPLES,
  m3Rpm: F1M3Rpm | number = DEFAULT_F1_M3_RPM
): F1CollisionAuditReport {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const variant = f1.variant;
  const cfg = getF1BeltConfig(variant);
  const { timestamps, uniformCount: actualUniform, transitionCount } =
    buildF1AuditTimestamps(uniformCount, variant, m3Rpm);

  const restState = computeF1FullFrame(0, variant, 'auto', [], m3Rpm);
  f1.applyFrame(restState, 0);
  f1.setChuteStowed(true);
  const stowedBbox = computeStowedBbox(v22Root, f1);
  f1.setChuteStowed(false);

  // 1. KIỂM TRA TĨNH
  const mountIds: F1MountId[] = ['M1', 'M2', 'M3', 'M4', 'S1', 'S2', 'S3', 'S4', 'S5'];
  const mountBoxes: { id: F1MountId; box: THREE.Box3 }[] = mountIds.map((id) => ({
    id,
    box: worldBoxOf(f1.mountGroups[id]),
  }));

  const staticFindings: CollisionFinding[] = [];
  for (let i = 0; i < mountBoxes.length; i++) {
    for (let j = i + 1; j < mountBoxes.length; j++) {
      const a = mountBoxes[i];
      const b = mountBoxes[j];
      const gap = signedBoxGap(a.box, b.box);
      staticFindings.push({
        category: 'static',
        pair: `Gá ${a.id} ↔ Gá ${b.id}`,
        minGapMm: Number(gap.toFixed(2)),
        severity: classify(gap),
      });
    }
  }

  const keyV22Boxes = [
    {
      name: 'Pin 18650 trái',
      box: new THREE.Box3(new THREE.Vector3(19, 12, -141), new THREE.Vector3(39, 32, -71)),
    },
    {
      name: 'Pin 18650 phải',
      box: new THREE.Box3(new THREE.Vector3(-39, 12, -141), new THREE.Vector3(-19, 32, -71)),
    },
    {
      name: 'Mạch PCB',
      box: new THREE.Box3(new THREE.Vector3(-43, 69, -127), new THREE.Vector3(43, 83, -65)),
    },
    {
      name: 'Cột leo (thân dưới)',
      box: new THREE.Box3(new THREE.Vector3(-11, 20, -135), new THREE.Vector3(11, 440, -113)),
    },
  ];

  for (const m of mountIds) {
    let bodyMesh: THREE.Object3D | undefined;
    f1.mountGroups[m].traverse((o) => {
      if (!bodyMesh && o.name === `${m}_gearbox_body`) bodyMesh = o;
      if (!bodyMesh && o.name === `${m}_body`) bodyMesh = o;
    });
    const checkBox = bodyMesh ? worldBoxOf(bodyMesh) : worldBoxOf(f1.mountGroups[m]);
    for (const obs of keyV22Boxes) {
      const gap = signedBoxGap(checkBox, obs.box);
      staticFindings.push({
        category: 'static',
        pair: `Thân ${m} ↔ ${obs.name}`,
        minGapMm: Number(gap.toFixed(2)),
        severity: classify(gap),
      });
    }
  }

  // Máng U (cung sau R60) vs cột leo
  const uChannelObj = f1.robotGroup.getObjectByName('f1_u_trough_channel');
  if (uChannelObj) {
    const mastBox = keyV22Boxes[3].box;
    let minMastUGap = Infinity;
    const sampleGeo = (uChannelObj as THREE.Mesh).geometry;
    const posAttr = sampleGeo.attributes.position;
    const vtx = new THREE.Vector3();
    for (let i = 0; i < posAttr.count; i += 4) {
      vtx.fromBufferAttribute(posAttr, i).applyMatrix4(uChannelObj.matrixWorld);
      const d = signedSphereBoxGap(vtx, 0, mastBox);
      if (d < minMastUGap) minMastUGap = d;
    }
    staticFindings.push({
      category: 'static',
      pair: 'Máng U (cung sau R60) ↔ Cột leo',
      minGapMm: Number(minMastUGap.toFixed(2)),
      severity: classify(minMastUGap),
    });
  }

  // Cụm tời M4 hai cấp bánh răng (Cấu hình B hoặc A) ↔ Pin, PCB, Cột leo, M1, M2, S5
  const winchPartNames = [
    'f1_m4_post_right',
    'f1_m4_post_left',
    'f1_m4_drum',
    'f1_m4_ratchet_18t',
    'f1_m4_gear_16t_s1',
    'f1_m4_gear_48t_s1',
    'f1_m4_gear_18t_s1',
    'f1_m4_gear_54t',
    'f1_m4_gear_18t_s2',
    'f1_m4_gear_48t',
    'f1_m4_cradle_riser',
    'f1_m4_top_bridge',
    'f1_m4_dead_anchor',
    'f1_m4_dead_anchor_arm',
    'f1_m4_dead_anchor_flange',
  ];
  const winchRefObstacles: { name: string; box: THREE.Box3 }[] = [...keyV22Boxes];
  for (const refId of ['M1', 'M2', 'S5'] as const) {
    const body =
      f1.mountGroups[refId].getObjectByName(`${refId}_gearbox_body`) ??
      f1.mountGroups[refId].getObjectByName(`${refId}_body`) ??
      f1.mountGroups[refId];
    winchRefObstacles.push({ name: `Thân ${refId}`, box: worldBoxOf(body) });
  }
  for (const wn of winchPartNames) {
    const obj = f1.robotGroup.getObjectByName(wn);
    if (!obj) continue;
    const wb = worldBoxOf(obj);
    for (const obs of winchRefObstacles) {
      const gap = signedBoxGap(wb, obs.box);
      staticFindings.push({
        category: 'static',
        pair: `${wn} ↔ ${obs.name}`,
        minGapMm: Number(gap.toFixed(2)),
        severity: classify(gap),
      });
    }
  }

  // 2. KIỂM TRA ĐỘNG TRÊN TOÀN BỘ MỐC DÀY (≥1000 đều + mốc đổi trạng thái)
  let worstBallPairGap = Infinity;
  let worstBallPairAt = 0;
  let worstBallPairName = 'Bóng ↔ Bóng';

  let worstBallObsGap = Infinity;
  let worstBallObsAt = 0;
  let worstBallObsName = 'Bóng ↔ Vật cản';

  let worstMoveGap = Infinity;
  let worstMoveAt = 0;
  let worstMoveName = 'Bộ phận chuyển động ↔ Bóng/Con lăn';

  // Theo dõi riêng con lăn phụ Ø22 trên gối trượt nhún 8 mm
  let maxAssistLiftUsed = 0;
  let minAssistToBallGap = Infinity;
  let minAssistToFrontGap = Infinity;
  let minAssistToFrontAt = 0;

  // Theo dõi riêng 2 chốt bập bênh S3 MG90S
  let minS3FrontGap = Infinity;
  let minS3RearGap = Infinity;
  let minS3FrontAt = 0;
  let minS3RearAt = 0;

  const catchWallObj = f1.robotGroup.getObjectByName('f1_crest_catch_wall');
  const catchWallBox = catchWallObj ? worldBoxOf(catchWallObj) : null;

  const staticObstaclesForBalls: { name: string; box: THREE.Box3 }[] = [
    ...keyV22Boxes,
    ...(catchWallBox ? [{ name: 'Vách hứng đỉnh', box: catchWallBox }] : []),
    ...mountIds
      .filter((id) => id !== 'S3')
      .map((id) => {
        const body =
          f1.mountGroups[id].getObjectByName(`${id}_body`) ??
          f1.mountGroups[id].getObjectByName(`${id}_gearbox_body`) ??
          f1.mountGroups[id];
        return { name: `Động cơ ${id}`, box: worldBoxOf(body) };
      }),
  ];

  const vCenter = new THREE.Vector3();
  const s3BodyObj = f1.mountGroups.S3.getObjectByName('S3_body');
  const s3BodyBox = s3BodyObj ? worldBoxOf(s3BodyObj) : null;
  const s3FrontPin = f1.movingGroups.s3Rocker.getObjectByName('f1_s3_front_pin');
  const s3RearPin = f1.movingGroups.s3Rocker.getObjectByName('f1_s3_rear_pin');
  const fPos = new THREE.Vector3();
  const rPos = new THREE.Vector3();

  const aHalfLen = F1_SPEC.assistRollerLen / 2;

  for (let s = 0; s < timestamps.length; s++) {
    const t = timestamps[s];
    const st = computeF1FullFrame(t, variant, 'auto', [], m3Rpm);
    f1.applyFrame(st, t * 4.5);
    f1.robotGroup.updateWorldMatrix(true, true);

    if (st.assistLiftMm > maxAssistLiftUsed) maxAssistLiftUsed = st.assistLiftMm;

    // 2a. Bóng ↔ Bóng (Ø40)
    for (let i = 0; i < st.balls.length; i++) {
      for (let j = i + 1; j < st.balls.length; j++) {
        const a = st.balls[i];
        const b = st.balls[j];
        const gap = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - F1_SPEC.ballDiameter;
        if (gap < worstBallPairGap) {
          worstBallPairGap = gap;
          worstBallPairAt = t;
          worstBallPairName = `Bóng #${a.id} ↔ Bóng #${b.id}`;
        }
      }
    }

    // 2b. Bóng ↔ Vật cản tĩnh (pin, PCB, cột leo, vách hứng đỉnh, thân động cơ)
    const aY = F1_SPEC.assistRollerY + st.assistLiftMm;
    const fY = F1_SPEC.frontRollerY + st.rollerLiftMm;
    const dFrontAssist =
      Math.hypot(fY - aY, F1_SPEC.frontRollerZ - F1_SPEC.assistRollerZ) -
      (F1_SPEC.frontRollerR + F1_SPEC.assistRollerR);
    if (dFrontAssist < minAssistToFrontGap) {
      minAssistToFrontGap = dFrontAssist;
      minAssistToFrontAt = t;
    }
    if (dFrontAssist < worstMoveGap) {
      worstMoveGap = dFrontAssist;
      worstMoveAt = t;
      worstMoveName = 'Con lăn phụ Ø22 ↔ Con lăn trước Ø60';
    }

    for (const b of st.balls) {
      vCenter.set(b.x, b.y, b.z);
      for (const obs of staticObstaclesForBalls) {
        const gap = signedSphereBoxGap(vCenter, F1_SPEC.ballRadius, obs.box);
        if (gap < worstBallObsGap) {
          worstBallObsGap = gap;
          worstBallObsAt = t;
          worstBallObsName = `Bóng #${b.id} ↔ ${obs.name}`;
        }
      }
      if (s3BodyBox) {
        const gapS3 = signedSphereBoxGap(vCenter, F1_SPEC.ballRadius, s3BodyBox);
        if (gapS3 < worstBallObsGap) {
          worstBallObsGap = gapS3;
          worstBallObsAt = t;
          worstBallObsName = `Bóng #${b.id} ↔ Thân S3 MG90S`;
        }
      }
      // Con lăn phụ Ø22 (đã nhún theo gối trượt) ↔ bóng
      const clampedX = Math.max(
        F1_SPEC.assistRollerX - aHalfLen,
        Math.min(b.x, F1_SPEC.assistRollerX + aHalfLen)
      );
      const dAssistBall =
        Math.hypot(b.x - clampedX, b.y - aY, b.z - F1_SPEC.assistRollerZ) -
        (F1_SPEC.assistRollerR + F1_SPEC.ballRadius);
      if (dAssistBall < minAssistToBallGap) minAssistToBallGap = dAssistBall;
      if (dAssistBall < worstMoveGap) {
        worstMoveGap = dAssistBall;
        worstMoveAt = t;
        worstMoveName = `Con lăn phụ Ø22 ↔ Bóng #${b.id}`;
      }
    }

    // 2c. Tay đòn S3 MG90S (chốt trụ ngang Ø4 dài 34) ↔ bóng đang đợi trong máng U
    if (s3FrontPin && s3RearPin) {
      s3FrontPin.getWorldPosition(fPos);
      s3RearPin.getWorldPosition(rPos);
      const pinHalfLenX = 17;
      const pinR = 2.0;
      const cylSphereGap = (pinCenter: THREE.Vector3, ballCenter: THREE.Vector3) => {
        const clampedX = Math.max(
          pinCenter.x - pinHalfLenX,
          Math.min(ballCenter.x, pinCenter.x + pinHalfLenX)
        );
        return (
          Math.hypot(
            ballCenter.x - clampedX,
            ballCenter.y - pinCenter.y,
            ballCenter.z - pinCenter.z
          ) -
          (F1_SPEC.ballRadius + pinR)
        );
      };
      for (const b of st.balls) {
        if (b.stage !== 'in_u' && b.stage !== 'chuting') continue;
        vCenter.set(b.x, b.y, b.z);
        const gf = cylSphereGap(fPos, vCenter);
        const gr = cylSphereGap(rPos, vCenter);
        if (gf < minS3FrontGap) {
          minS3FrontGap = gf;
          minS3FrontAt = t;
        }
        if (gr < minS3RearGap) {
          minS3RearGap = gr;
          minS3RearAt = t;
        }
        const minG = Math.min(gf, gr);
        if (minG < worstMoveGap) {
          worstMoveGap = minG;
          worstMoveAt = t;
          worstMoveName =
            gf <= gr
              ? `Chốt trước S3 MG90S ↔ Bóng #${b.id}`
              : `Chốt sau S3 MG90S ↔ Bóng #${b.id}`;
        }
      }
    }
  }

  f1.applyFrame(restState, 0);

  // 3. KIỂM TRA RIÊNG CƠ KHÍ M3 CẢI TIẾN (nêm đáy phẳng, PET 0.15, rãnh trượt, đai phụ + tăng đai 2 trục)
  let m3ImprovedAudit: F1CollisionAuditReport['m3ImprovedAudit'];
  if (f1.m3Variant === 'improved' && f1.m3ImprovedOpts) {
    const imp = f1.m3ImprovedOpts;
    const wedge = buildWedgeGeometry(imp.wedgeClearanceMm);
    const pet = auditPetFlapTrajectory(imp.wedgeClearanceMm);
    const cmp = compareSecondaryRatios(m3Rpm);
    const activeRatioRow = cmp.find((r) => r.ratioId === imp.secondaryRatio) ?? cmp[0];
    let maxBeltLenErr = 0;
    for (let lf = 0; lf <= M3_IMP_CONST.frontMaxLiftMm; lf += 2) {
      for (let la = 0; la <= M3_IMP_CONST.assistMaxLiftMm; la += 2) {
        const pose = solveSecondaryBeltGeometry(imp.secondaryRatio, lf, la);
        maxBeltLenErr = Math.max(maxBeltLenErr, Math.abs(pose.lengthErrorMm));
      }
    }
    const beltPlaneGap =
      M3_IMP_CONST.secondaryBeltPlaneX -
      M3_IMP_CONST.secondaryBeltWidthMm / 2 -
      (M3_IMP_CONST.gt2290PlaneX + 3.0);

    staticFindings.push(
      {
        category: 'static',
        pair: `Nêm đáy phẳng (${imp.wedgeClearanceMm.toFixed(1)}mm) ↔ Mặt sân Y=0`,
        minGapMm: Number(wedge.minY.toFixed(2)),
        severity: wedge.minY < 0 ? 'clash' : wedge.minY < 0.4 ? 'tight' : 'ok',
      },
      {
        category: 'static',
        pair: 'Lá PET 0.15mm (quỹ đạo -2°..86°) ↔ Mặt máng dốc',
        minGapMm: pet.minGapToScoopMm,
        severity: classify(pet.minGapToScoopMm),
      },
      {
        category: 'static',
        pair: 'Lá PET 0.15mm (quỹ đạo -2°..86°) ↔ Rulo phụ Ø32',
        minGapMm: pet.minGapToAssistRollerMm,
        severity: classify(pet.minGapToAssistRollerMm),
      },
      {
        category: 'static',
        pair: `Đai phụ ${activeRatioRow.label} (X=+93) ↔ Đai GT2-290 (X=-83.5)`,
        minGapMm: Number(beltPlaneGap.toFixed(1)),
        severity: classify(beltPlaneGap),
      },
      {
        category: 'static',
        pair: `Puly tăng đai ${activeRatioRow.label} ↔ Nhánh trên đai phụ`,
        minGapMm: activeRatioRow.minIdlerUpperGapMm,
        severity: activeRatioRow.allPosesValidOnTarget ? classify(activeRatioRow.minIdlerUpperGapMm) : 'clash',
        note: activeRatioRow.worstIssue ?? undefined,
      },
      {
        category: 'static',
        pair: 'Mui cong đỉnh QA4 ↔ 5 cánh L GT2-610',
        minGapMm: computeCrestHoodPaddleClearanceMm(),
        severity: classify(computeCrestHoodPaddleClearanceMm()),
      }
    );

    const sg = computeSlideGateClearanceReport();
    const ball9Gap = computeBall9ClearanceAtLatchMm();
    staticFindings.push(
      {
        category: 'static',
        pair: 'Cửa trượt +30° (toàn hành trình) ↔ Vách miệng ±85',
        minGapMm: sg.bladeToMouthMinGapMm,
        severity: classify(sg.bladeToMouthMinGapMm),
      },
      {
        category: 'static',
        pair: 'Cửa trượt +30° (toàn hành trình) ↔ Mũi nêm Z=132',
        minGapMm: sg.bladeToWedgeMinGapMm,
        severity: classify(sg.bladeToWedgeMinGapMm),
      },
      {
        category: 'static',
        pair: 'Cửa trượt +30° (toàn hành trình) ↔ Gối rãnh rulo X=−89',
        minGapMm: sg.bladeToRollerArmMinGapMm,
        severity: classify(sg.bladeToRollerArmMinGapMm),
      },
      {
        category: 'static',
        pair: 'Cửa trượt +30° (toàn hành trình) ↔ Đáy rulo trước Ø60 (Y=32)',
        minGapMm: sg.bladeToRollerBotMinGapMm,
        severity: classify(sg.bladeToRollerBotMinGapMm),
      },
      {
        category: 'static',
        pair: 'Hộp dẫn cửa trượt ↔ Sàn V22 (Y=35..41, Z=62..98)',
        minGapMm: sg.housingToV22ShelfMinGapMm,
        severity: classify(sg.housingToV22ShelfMinGapMm),
      },
      {
        category: 'static',
        pair: 'Hộp dẫn cửa trượt ↔ Bánh phải (Z=−37.5)',
        minGapMm: sg.housingToWheelMinGapMm,
        severity: classify(sg.housingToWheelMinGapMm),
      },
      {
        category: 'static',
        pair: 'Mặt chặn tĩnh −X (Z=102..104) ↔ Hộp dẫn cửa trượt',
        minGapMm: sg.fenderToHousingMinGapMm,
        severity: classify(sg.fenderToHousingMinGapMm),
      },
      {
        category: 'static',
        pair: 'Mặt chặn tĩnh −X ↔ Bánh phải (Z=−37.5)',
        minGapMm: sg.fenderToWheelMinGapMm,
        severity: classify(sg.fenderToWheelMinGapMm),
      },
      {
        category: 'static',
        pair: 'Cửa trượt +30° ↔ Lưng bóng #9 tại mốc chốt Z=108',
        minGapMm: ball9Gap,
        severity: classify(ball9Gap),
      }
    );

    m3ImprovedAudit = {
      wedgeClearanceMm: imp.wedgeClearanceMm,
      wedgeMinY: wedge.minY,
      petMinScoopGapMm: pet.minGapToScoopMm,
      petMinAssistGapMm: pet.minGapToAssistRollerMm,
      petCurveLenErrMm: pet.curveLengthErrorMm,
      beltPlaneGapToGt2290Mm: Number(beltPlaneGap.toFixed(1)),
      beltLengthErrMaxMm: Number(maxBeltLenErr.toFixed(3)),
      beltMinIdlerUpperGapMm: activeRatioRow.minIdlerUpperGapMm,
      beltAllPosesValid: activeRatioRow.allPosesValidOnTarget,
      beltWorstIssue: activeRatioRow.worstIssue,
      slotFrontTolMm: `Ø${(M3_IMP_CONST.frontShaftDiaMm + M3_IMP_CONST.frontSlotTolMm).toFixed(2)}×${M3_IMP_CONST.frontMaxLiftMm}`,
      slotAssistTolMm: `Ø${(M3_IMP_CONST.assistShaftDiaMm + M3_IMP_CONST.assistSlotTolMm).toFixed(2)}×${M3_IMP_CONST.assistMaxLiftMm}`,
      ratioId: imp.secondaryRatio,
      qa4HoodPaddleGapMm: computeCrestHoodPaddleClearanceMm(),
      qa4BladeToMouthMinGapMm: sg.bladeToMouthMinGapMm,
      qa4BladeToWedgeMinGapMm: sg.bladeToWedgeMinGapMm,
      qa4BladeToRollerArmMinGapMm: sg.bladeToRollerArmMinGapMm,
      qa4BladeToRollerBotMinGapMm: sg.bladeToRollerBotMinGapMm,
      qa4HousingToV22MinGapMm: sg.housingToV22ShelfMinGapMm,
      qa4HousingToWheelMinGapMm: sg.housingToWheelMinGapMm,
      qa4FenderToHousingMinGapMm: sg.fenderToHousingMinGapMm,
      qa4FenderToWheelMinGapMm: sg.fenderToWheelMinGapMm,
      qa4Ball9LatchGapMm: ball9Gap,
      qa4GateStowedMaxZMm: sg.stowedMaxZMm,
      qa4GateDeployedMaxZMm: sg.deployedMaxZMm,
      qa4GateDeployedMaxXMm: sg.deployedMaxXMm,
      qa4ExitLaneNote: sg.exitLaneNote,
      qa4ThroatWidthMm: f1.funnelThroatWidthMm,
    };
  }

  const staticClashes = staticFindings.filter((f) => f.severity === 'clash');
  const tightWarnings = staticFindings.filter((f) => f.severity === 'tight');

  const worstStatic =
    staticFindings.length > 0
      ? staticFindings.reduce((a, b) => (a.minGapMm < b.minGapMm ? a : b))
      : null;

  const worstBallPair: CollisionFinding = {
    category: 'dynamic_ball',
    pair: worstBallPairName,
    minGapMm: Number(worstBallPairGap.toFixed(2)),
    atTimeS: Number(worstBallPairAt.toFixed(2)),
    severity: classify(worstBallPairGap),
  };

  const worstBallObstacle: CollisionFinding = {
    category: 'dynamic_part',
    pair: worstBallObsName,
    minGapMm: Number(worstBallObsGap.toFixed(2)),
    atTimeS: Number(worstBallObsAt.toFixed(2)),
    severity: classify(worstBallObsGap),
  };

  const worstMovingPart: CollisionFinding = {
    category: 'dynamic_part',
    pair: worstMoveName,
    minGapMm: Number(worstMoveGap.toFixed(2)),
    atTimeS: Number(worstMoveAt.toFixed(2)),
    severity: classify(worstMoveGap),
  };

  const dynamicClashes = [worstBallPair, worstBallObstacle, worstMovingPart].filter(
    (f) => f.severity === 'clash'
  );
  if (worstBallPair.severity === 'tight') tightWarnings.push(worstBallPair);
  if (worstBallObstacle.severity === 'tight') tightWarnings.push(worstBallObstacle);
  if (worstMovingPart.severity === 'tight') tightWarnings.push(worstMovingPart);

  const overallStatus: F1CollisionAuditReport['overallStatus'] =
    staticClashes.length > 0 || dynamicClashes.length > 0 || !stowedBbox.withinTarget
      ? 'CLASH'
      : tightWarnings.length > 0
        ? 'TIGHT'
        : 'CLEAR_GEOMETRY';

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    beltVariant: variant,
    m4Config: f1.m4Config,
    beltCode: cfg.beltCode,
    beltTeeth: cfg.beltTeeth,
    centerDistMm: cfg.centerDistMm,
    m3Rpm,
    beltSpeedMmS: Number(beltSpeedFromM3Rpm(m3Rpm).toFixed(2)),
    paddleSyncNote: cfg.paddleSyncNote,
    totalDynamicSamples: timestamps.length,
    uniformSampleCount: actualUniform,
    transitionSampleCount: transitionCount,
    stowedBbox,
    worstStatic,
    worstBallPair,
    worstBallObstacle,
    worstMovingPart,
    assistRollerSummary: {
      axisZ: F1_SPEC.assistRollerZ,
      slideTravelMm: F1_SPEC.assistRollerMaxLift,
      maxUsedLiftMm: Number(maxAssistLiftUsed.toFixed(2)),
      minGapToBallMm: Number(minAssistToBallGap.toFixed(2)),
      minGapToFrontRollerMm: Number(minAssistToFrontGap.toFixed(2)),
      frontRollerAtTimeS: Number(minAssistToFrontAt.toFixed(2)),
    },
    s3Summary: {
      minFrontPinGapMm: Number(minS3FrontGap.toFixed(2)),
      minRearPinGapMm: Number(minS3RearGap.toFixed(2)),
      frontPinAtTimeS: Number(minS3FrontAt.toFixed(2)),
      rearPinAtTimeS: Number(minS3RearAt.toFixed(2)),
    },
    staticClashes,
    dynamicClashes,
    tightWarnings,
    intentionalExclusions: INTENTIONAL_EXCLUSIONS,
    overallStatus,
    scopeNote:
      'Quét hình học Three.js theo matrixWorld (AABB/cầu & trụ-cầu) trên ≥1000 mẫu đều + mốc đổi trạng thái; chưa thay thế va chạm CAD/STL hay nén mút thật ở cửa thu.',
    elapsedMs: Math.round(t1 - t0),
    m3ImprovedAudit,
  };
}

export interface Qa5CollisionFinding {
  pair: string;
  minGapMm: number;
  atExtMm: number;
  severity: 'clash' | 'tight' | 'ok';
}

export interface Qa5CollisionAuditReport {
  barSection: Qa5BarSectionId;
  stowedMaxYMm: number;
  stowedWithin500Y: boolean;
  stowedBbox: { widthX: number; heightY: number; depthZ: number; withinTarget: boolean };
  cableMinDistToDrumMm: number;
  cableZeroCorePenetration: boolean;
  minOverlapAtLatchMm: number;
  findings: Qa5CollisionFinding[];
  clashes: Qa5CollisionFinding[];
  status: 'CLEAR' | 'TIGHT' | 'CLASH';
}

/**
 * Quét va chạm hình học QA5 toàn hành trình (ext = 0..260 mm) theo Box3 thật:
 * - Cánh tay móc vươn & móc đôi ↔ Máng U, mui đỉnh M3, tay cờ S4/S2, thanh xà Y=650
 * - Tang rỗng Ø24 ↔ cột leo & cáp 2:1 (kiểm không xuyên lõi)
 * - Bao hình thu gọn (Y ≤ 500 mm, X/Z ≤ 295 mm)
 */
export function auditQa5FullTravel(
  v22Root: THREE.Object3D,
  f1: F1FullRobotHandle,
  barSection: Qa5BarSectionId = 'sq30'
): Qa5CollisionAuditReport {
  const prevQa5Vis = f1.qa5Group.visible;
  const prevBarVis = f1.qa5BarGroup.visible;
  const prevRobotY = f1.robotGroup.position.y;
  const prevV22Y = v22Root.position.y;
  const inner = f1.qa5Group.getObjectByName('qa5_mast_inner_group');
  const prevInnerY = inner ? inner.position.y : 0;

  f1.setQa5Visible(true, barSection);
  f1.setChuteStowed(true);
  f1.robotGroup.position.set(0, 0, 0);
  v22Root.position.set(0, 0, 0);
  if (inner) inner.position.y = 0;
  v22Root.updateWorldMatrix(true, true);
  f1.robotGroup.updateWorldMatrix(true, true);

  // Đo bao hình thu gọn QA5 (không tính xà Y=650 ngoài sân)
  const stowedBox = new THREE.Box3();
  const collectVis = (rootObj: THREE.Object3D) => {
    rootObj.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      let p: THREE.Object3D | null = child;
      while (p) {
        if (!p.visible) return;
        p = p.parent;
      }
      if (child.name === 'fanroc_floor' || child.name.startsWith('wire_') || child.name.startsWith('qa5_bar_')) return;
      const b = new THREE.Box3().setFromObject(child);
      if (!b.isEmpty()) stowedBox.union(b);
    });
  };
  collectVis(v22Root);
  collectVis(f1.robotGroup);
  const sz = new THREE.Vector3();
  stowedBox.getSize(sz);
  const stowedMaxYMm = Number(stowedBox.max.y.toFixed(1));
  const stowedWithin500Y = stowedMaxYMm <= 500;
  const stowedWithinTarget = sz.x <= 295 && sz.z <= 295 && sz.y <= 500;

  // Mở máng S1 và quét toàn hành trình cột ext = 0..260 (14 mốc)
  f1.setChuteStowed(false);
  const targets: { name: string; obj: THREE.Object3D | undefined }[] = [
    { name: 'Máng U', obj: f1.robotGroup.getObjectByName('f1_u_trough_channel') },
    { name: 'Mui đỉnh M3', obj: f1.robotGroup.getObjectByName('f1_hood_seg_0') ?? f1.robotGroup.getObjectByName('f1_crest_catch_wall') },
    { name: 'Gá S4 (tay cờ)', obj: f1.mountGroups.S4 },
    { name: 'Gá S2 (kẹp cờ)', obj: f1.mountGroups.S2 },
    { name: 'M4 Post Right', obj: f1.robotGroup.getObjectByName('f1_m4_post_right') },
    { name: 'M4 Post Left', obj: f1.robotGroup.getObjectByName('f1_m4_post_left') },
    { name: 'Bánh xe L', obj: f1.movingGroups.wheelL },
    { name: 'Bánh xe R', obj: f1.movingGroups.wheelR },
  ];
  const movingParts = ['qa5_cog_yoke_arm', 'qa5_yoke_gusset', 'qa5_hook_crossbeam', 'qa5_hook_l', 'qa5_hook_r'];
  const findingsMap = new Map<string, Qa5CollisionFinding>();

  const targetBoxes = targets
    .filter((t) => Boolean(t.obj))
    .map((t) => ({ name: t.name, box: worldBoxOf(t.obj!) }));

  let cableMinDist = Infinity;
  let cableZeroPen = true;
  for (let i = 0; i <= 13; i++) {
    const ext = (i / 13) * QA5_SPEC.maxMastExtMm;
    const c = computeQa5TangentCable2D(ext);
    cableMinDist = Math.min(cableMinDist, c.minDistSeg2ToDrumCenterMm);
    if (c.penetratesDrumCore) cableZeroPen = false;

    if (inner) inner.position.y = ext;
    f1.qa5Group.updateWorldMatrix(true, true);

    for (const partName of movingParts) {
      const partObj = f1.qa5Group.getObjectByName(partName);
      if (!partObj) continue;
      const pBox = worldBoxOf(partObj);
      for (const tb of targetBoxes) {
        const gap = signedBoxGap(pBox, tb.box);
        const key = `${partName} ↔ ${tb.name}`;
        const prev = findingsMap.get(key);
        if (!prev || gap < prev.minGapMm) {
          findingsMap.set(key, {
            pair: key,
            minGapMm: Number(gap.toFixed(2)),
            atExtMm: Number(ext.toFixed(0)),
            severity: classify(gap),
          });
        }
      }
    }
  }

  // Kiểm riêng tang rỗng Ø24 ↔ thành trước ống ngoài 22×22 & bạc đỉnh Y=417 (tránh AABB gộp giả!)
  const drumObj = f1.qa5Group.getObjectByName('qa5_hollow_drum_24');
  const outerFrontObj = f1.qa5Group.getObjectByName('qa5_outer_wall_f');
  const guideTopObj = f1.qa5Group.getObjectByName('qa5_guide_shoe_top');
  if (drumObj && outerFrontObj) {
    const gap = signedBoxGap(worldBoxOf(drumObj), worldBoxOf(outerFrontObj));
    findingsMap.set('Tang Ø24 ↔ Thành trước cột 22×22', {
      pair: 'Tang Ø24 ↔ Thành trước cột 22×22',
      minGapMm: Number(gap.toFixed(2)),
      atExtMm: 0,
      severity: classify(gap),
    });
  }
  if (drumObj && guideTopObj) {
    const gap = signedBoxGap(worldBoxOf(drumObj), worldBoxOf(guideTopObj));
    findingsMap.set('Tang Ø24 ↔ Bạc trượt đỉnh Y417', {
      pair: 'Tang Ø24 ↔ Bạc trượt đỉnh Y417',
      minGapMm: Number(gap.toFixed(2)),
      atExtMm: 0,
      severity: classify(gap),
    });
  }

  // Khôi phục trạng thái
  if (inner) inner.position.y = prevInnerY;
  f1.robotGroup.position.y = prevRobotY;
  v22Root.position.y = prevV22Y;
  f1.setQa5Visible(prevQa5Vis);
  f1.qa5BarGroup.visible = prevBarVis;

  const findings = Array.from(findingsMap.values()).sort((a, b) => a.minGapMm - b.minGapMm);
  const clashes = findings.filter((f) => f.severity === 'clash');
  const tight = findings.filter((f) => f.severity === 'tight');
  const design = computeQa5BomAndDesign(barSection);

  return {
    barSection,
    stowedMaxYMm,
    stowedWithin500Y,
    stowedBbox: {
      widthX: Number(sz.x.toFixed(1)),
      heightY: Number(sz.y.toFixed(1)),
      depthZ: Number(sz.z.toFixed(1)),
      withinTarget: stowedWithinTarget,
    },
    cableMinDistToDrumMm: Number(cableMinDist.toFixed(2)),
    cableZeroCorePenetration: cableZeroPen,
    minOverlapAtLatchMm: design.latchOverlapMm,
    findings: findings.slice(0, 10),
    clashes,
    status: clashes.length > 0 || !stowedWithinTarget || !cableZeroPen ? 'CLASH' : tight.length > 0 ? 'TIGHT' : 'CLEAR',
  };
}
