/**
 * F1 · 9 bóng tích hợp toàn xe trên nền robot thật buildV22Mechanical (mm).
 * Hệ tọa độ: +X trái, +Y lên, +Z tiến.
 * Giữ nguyên toàn bộ khung, 2×18650, PCB, cột tời, dây cáp, tay cờ, vỏ & khóa leo V22.
 * Thay thế cụm 8 bóng/motor trùng bằng đường F1 9 bóng + 9 gá thực M1–M4, S1–S5.
 */
import * as THREE from 'three';
import {
  F1_SPEC,
  type F1FrameState,
} from '../domain/f1Kinematics';
import { getF1BeltConfig, type F1BeltVariant } from '../domain/f1BeltVariants';
import { evalPaddlePoseForVariant, evalUTrackForVariant } from '../domain/f1FullKinematics';
import { getM4GearLayout, type F1M4GearConfig } from '../domain/f1MassAndWinch';
import type { M3ImprovedOptions, M3Variant } from '../domain/m3Physics2D';
import { DEFAULT_M3_IMPROVED_OPTS } from '../domain/m3Physics2D';
import {
  buildWedgeGeometry,
  evalPetFlapCurve,
  M3_IMP_CONST,
  M3_SECONDARY_RATIOS,
  solveSecondaryBeltGeometry,
  type SecondaryBeltSolvedPose,
} from '../domain/m3ImprovedMechanics';
import { M3_IMP_S1_RAIL_SPEC } from '../domain/m3ChuteAndTray3D';
import {
  evalFunnelInnerXAtZ,
  getCrestHoodSegmentsZY,
  M3_QA4_CONST,
  type FunnelThroatWidthMm,
} from '../domain/m3Qa4Mechanics';
import {
  QA5_BAR_SECTIONS,
  QA5_SPEC,
  computeQa5BomAndDesign,
  computeQa5TangentCable2D,
  type Qa5BarSectionId,
  type Qa5Snapshot,
} from '../domain/qa5ClimbPhysics';
import {
  createMG90SWithMount,
  createMG996RWithMount,
  createTT90MotorWithMount,
  type F1MountId,
  type MountMaterials,
} from './f1Mounts';

export interface F1FullRobotHandle {
  /** Biến thể đai nâng GT2 đang lắp ('610' mặc định | '672' đối chứng) */
  variant: F1BeltVariant;
  /** Cấu hình bánh răng tời M4 đang lắp ('B' mặc định: 16→48×18→48 | 'A' đối chứng: 18→54×18→48) */
  m4Config: F1M4GearConfig;
  /** Biến thể M3 đang lắp ('original' mặc định | 'improved' thử cải tiến) */
  m3Variant: M3Variant;
  /** Thông số M3 cải tiến hiện tại (nếu m3Variant === 'improved') */
  m3ImprovedOpts: M3ImprovedOptions | null;
  /** Nhóm chứa các chi tiết thuộc thân robot (dùng đo bao hình thu gọn ≤ 295×295×500) */
  robotGroup: THREE.Group;
  /** Nhóm khay nhận đặt ngoài sân (không tính vào bao hình robot) */
  trayGroup: THREE.Group;
  /** Nhóm 9 quả bóng Ø40 đánh số 1..9 */
  ballsGroup: THREE.Group;
  ballMeshes: THREE.Mesh[];
  /** Toàn bộ 9 gá động cơ/servo để soi cận cảnh & kiểm tra va chạm */
  mountGroups: Record<F1MountId, THREE.Group>;
  /** Các nhóm chuyển động theo chu trình */
  movingGroups: {
    frontRoller: THREE.Group;
    assistRoller: THREE.Group;
    s3Rocker: THREE.Group;
    s1Chute: THREE.Group;
    paddles: THREE.Mesh[];
    wheelL: THREE.Group;
    wheelR: THREE.Group;
    intakeGearDrive: THREE.Mesh;
    intakeGearRev: THREE.Mesh;
    intakePulley16: THREE.Mesh;
    intakePulley40: THREE.Mesh;
    intakeTensionerArm: THREE.Group;
    winchDrum: THREE.Group;
    winchGearStage1Drive: THREE.Mesh;
    winchGearStage1Driven: THREE.Mesh;
    winchGearStage2Drive: THREE.Mesh;
    winchGearStage2Driven: THREE.Mesh;
    winchRatchet18: THREE.Mesh;
  };
  /** Nhóm dây điện nối PCB tới M1–M4 & S1–S5 */
  wiresGroup: THREE.Group;
  /** Cập nhật toàn bộ tư thế động học theo 1 khung hình F1 */
  applyFrame: (state: F1FrameState & { intakeTensionerShiftMm?: number }, wheelAngleRad?: number) => void;
  /** Bề rộng họng phễu QA4 đang dựng (47 / 48 / 49 mm) */
  funnelThroatWidthMm: FunnelThroatWidthMm;
  /** Nhóm cửa chéo trượt ống lồng 3 đốt cơ khí (QA4, 0 servo thêm) */
  diverterGatePivot: THREE.Group | null;
  /** Cập nhật độ vươn cửa chéo trượt ống lồng (0 thu gọn .. 126 mm đóng kín) */
  setDiverterGateExtMm: (extMm: number) => void;
  /** Cập nhật động cơ khí & vật lý 9/12 bóng THẬT cho M3 Cải tiến (rulo, ổ bi trượt, tăng đai, dây đai động, lá PET uốn, cửa trượt, bóng) */
  applyM3ImprovedDynamics: (dyn: {
    liftFrontMm: number;
    liftAssistMm: number;
    petAngleRad: number;
    frontAngleRad: number;
    assistAngleRad: number;
    beltS: number;
    s3RockerAngleDeg: number;
    gateExtMm?: number;
    balls?: { x: number; y: number; z: number; spinX: number; spinY: number; spinZ: number }[];
  }) => void;
  /** Cập nhật chiều dài cáp tời 2:1 theo độ cao puly ống trong (mastExtMm 0..260) */
  updateWinchCable: (mastExtMm: number) => void;
  /** Tạm ẩn các cụm che khuất để soi rõ tời M4 */
  setWinchIsolate: (enabled: boolean) => void;
  /** Bật/tắt chế độ nhìn xuyên vật liệu */
  setXRay: (enabled: boolean) => void;
  /** Ẩn/hiện các vách che khuất cơ cấu thu & nâng M3 để soi mặt cắt rõ */
  setM3CoverVisible: (visible: boolean) => void;
  /** Gập máng S1 lên để đo/xem bao hình thu gọn ≤ 295×295×500 mm */
  setChuteStowed: (stowed: boolean) => void;
  /** Nhóm cụm cột/móc/tang rỗng QA5 gắn trong thân robot (ẩn mặc định để giữ M4 cũ) */
  qa5Group: THREE.Group;
  /** Nhóm xà ngang Y=650 cố định ngoài sân khi chạy QA5 Đu xà */
  qa5BarGroup: THREE.Group;
  /** Bật/tắt chế độ hình học QA5 Đu xà (giữ nguyên bản M4 cũ khi tắt) */
  setQa5Visible: (enabled: boolean, barSection?: Qa5BarSectionId) => void;
  /** Cập nhật tư thế QA5 trực tiếp từ Qa5Snapshot (ống trong, móc đôi, lẫy cóc 10°, tang Ø24, bánh răng, cáp tiếp tuyến 2:1) */
  applyQa5Pose: (snap: Qa5Snapshot) => void;
  /** Giải phóng bộ nhớ GPU */
  dispose: () => void;
}

/**
 * Thông số tay đòn bập bênh S3 (1×MG90S) đã tối ưu cho bước bóng 42 mm:
 * - Chốt Ø4.0 mm, tâm trục lùi Z=87, hạ dpY = -3 so với cfg.s3PivotY
 * - Ở -40° (chặn sau, mở trước): chốt sau (dyB2=+7.8 mm) chặn vai quả #2, gR_b1=+1.85 mm, gR_b2=+2.29 mm, mở trước +25.2 mm
 * - Ở +40° (chặn trước, mở sau): chốt trước (dyB1=+8.0 mm) chặn vai quả #1, gF_b1=+2.02 mm, mở sau +12.1 mm
 */
export const F1_S3_ROCKER_BASE = {
  pivotX: 100,
  pivotYOffset: -3,
  pivotZ: 87,
  rearArmZ: -20.5,
  frontArmZ: 30.5,
  armDy: 2.0,
} as const;

function makeNumberedBallTexture(num: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#c2410c';
  ctx.fillRect(0, 122, 512, 12);
  ctx.fillStyle = '#fff7ed';
  ctx.fillRect(0, 126, 512, 4);

  for (const cx of [64, 192, 320, 448]) {
    ctx.beginPath();
    ctx.arc(cx, 128, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#7c2d12';
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 54px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), cx, 130);
  }
  ctx.fillStyle = '#fed7aa';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(0, 238, 512, 18);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeRollerStripeTexture(baseHex: string, stripeHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = stripeHex;
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 10, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createClosedBeltMesh(
  y1: number,
  z1: number,
  y2: number,
  z2: number,
  r: number,
  widthX: number,
  thick: number,
  mat: THREE.Material
): THREE.Mesh {
  const ang = Math.atan2(y2 - y1, z2 - z1);
  const perp = ang - Math.PI / 2;

  const trace = (rad: number, countArc: number) => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= countArc; i++) {
      const a = perp + (i / countArc) * Math.PI;
      pts.push(new THREE.Vector2(z2 + Math.cos(a) * rad, y2 + Math.sin(a) * rad));
    }
    for (let i = 0; i <= countArc; i++) {
      const a = perp + Math.PI + (i / countArc) * Math.PI;
      pts.push(new THREE.Vector2(z1 + Math.cos(a) * rad, y1 + Math.sin(a) * rad));
    }
    return pts;
  };

  const outer = trace(r + thick / 2, 16);
  const inner = trace(r - thick / 2, 16);
  const shape = new THREE.Shape(outer);
  const hole = new THREE.Path(inner.reverse());
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, { depth: widthX, bevelEnabled: false });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const sz = pos.getX(i);
    const sy = pos.getY(i);
    const sx = pos.getZ(i) - widthX / 2;
    pos.setXYZ(i, sx, sy, sz);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/** Dựng bánh răng trụ thẳng răng thật (module m, số răng z, ExtrudeGeometry dọc trục X) */
function createSpurGearMesh(
  teeth: number,
  moduleMm: number,
  widthX: number,
  boreR: number,
  mat: THREE.Material
): THREE.Mesh {
  const pitchR = (teeth * moduleMm) / 2;
  const outerR = pitchR + 1.0 * moduleMm;
  const rootR = Math.max(boreR + 0.8, pitchR - 1.25 * moduleMm);
  const shape = new THREE.Shape();
  const steps = teeth * 4;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const ph = i % 4;
    const r = ph === 1 || ph === 2 ? outerR : rootR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: widthX, bevelEnabled: false });
  geo.translate(0, 0, -widthX / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Dựng dây đai kín 2 puly lệch đường kính chính xác (GT2 16T:40T, L=290 mm) */
function createAsymBeltMesh(
  y1: number,
  z1: number,
  r1: number,
  y2: number,
  z2: number,
  r2: number,
  widthX: number,
  thick: number,
  mat: THREE.Material
): THREE.Mesh {
  const dz = z2 - z1;
  const dy = y2 - y1;
  const dist = Math.hypot(dz, dy);
  const baseAng = Math.atan2(dy, dz);
  const alpha = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / dist)));

  const trace = (rad1: number, rad2: number, nArc: number) => {
    const pts: THREE.Vector2[] = [];
    // Cung trên puly 2 (frontRoller 40T)
    const start2 = baseAng - alpha;
    const end2 = baseAng + alpha;
    for (let i = 0; i <= nArc; i++) {
      const a = start2 + ((end2 - start2) * i) / nArc;
      pts.push(new THREE.Vector2(z2 + Math.cos(a) * rad2, y2 + Math.sin(a) * rad2));
    }
    // Cung trên puly 1 (reversing jackshaft 16T)
    const start1 = baseAng + alpha;
    const end1 = baseAng + Math.PI * 2 - alpha;
    for (let i = 0; i <= nArc; i++) {
      const a = start1 + ((end1 - start1) * i) / nArc;
      pts.push(new THREE.Vector2(z1 + Math.cos(a) * rad1, y1 + Math.sin(a) * rad1));
    }
    return pts;
  };

  const outer = trace(r1 + thick / 2, r2 + thick / 2, 18);
  const inner = trace(r1 - thick / 2, r2 - thick / 2, 18);
  const shape = new THREE.Shape(outer);
  shape.holes.push(new THREE.Path(inner.reverse()));

  const geo = new THREE.ExtrudeGeometry(shape, { depth: widthX, bevelEnabled: false });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const sz = pos.getX(i);
    const sy = pos.getY(i);
    const sx = pos.getZ(i) - widthX / 2;
    pos.setXYZ(i, sx, sy, sz);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function createContinuousChannelGeometry(
  pts: { x: number; y: number; z: number; tx: number; tz: number }[],
  innerW: number,
  wallT: number,
  wallH: number,
  floorT: number,
  ballR: number
): THREE.BufferGeometry {
  const hw = innerW / 2;
  const vTop = -ballR + wallH;
  const vFloorTop = -ballR;
  const vFloorBot = -ballR - floorT;

  const profile: [number, number][] = [
    [-(hw + wallT), vTop],
    [-hw, vTop],
    [-hw, vFloorTop],
    [hw, vFloorTop],
    [hw, vTop],
    [hw + wallT, vTop],
    [hw + wallT, vFloorBot],
    [-(hw + wallT), vFloorBot],
  ];

  const positions: number[] = [];
  const indices: number[] = [];
  const ringLen = profile.length;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const hLen = Math.max(1e-6, Math.hypot(p.tx, p.tz));
    const nx = -p.tz / hLen;
    const nz = p.tx / hLen;
    for (let k = 0; k < ringLen; k++) {
      const [u, v] = profile[k];
      positions.push(p.x + nx * u, p.y + v, p.z + nz * u);
    }
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = i * ringLen;
    const b = (i + 1) * ringLen;
    for (let k = 0; k < ringLen; k++) {
      const kn = (k + 1) % ringLen;
      indices.push(a + k, b + k, b + kn);
      indices.push(a + k, b + kn, a + kn);
    }
  }

  const addCap = (baseIdx: number, flip: boolean) => {
    const tris = [
      [0, 1, 2], [0, 2, 7],
      [2, 3, 6], [2, 6, 7],
      [3, 4, 5], [3, 5, 6],
    ];
    for (const [i0, i1, i2] of tris) {
      if (flip) indices.push(baseIdx + i0, baseIdx + i2, baseIdx + i1);
      else indices.push(baseIdx + i0, baseIdx + i1, baseIdx + i2);
    }
  };
  addCap(0, true);
  addCap((pts.length - 1) * ringLen, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  name?: string
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (name) m.name = name;
  parent.add(m);
  return m;
}

function addStrut(
  parent: THREE.Object3D,
  p1: [number, number, number],
  p2: [number, number, number],
  thick: number,
  mat: THREE.Material,
  name?: string
) {
  const a = new THREE.Vector3(...p1);
  const b = new THREE.Vector3(...p2);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.BoxGeometry(thick, len, thick), mat);
  m.position.copy(a.clone().add(b).multiplyScalar(0.5));
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true;
  if (name) m.name = name;
  parent.add(m);
  return m;
}

/** Tạo bản mã khoét RÃNH THỰC (ExtrudeGeometry + Shape.holes hình sân vận động theo Z, Y, đùn dọc X) */
function createSlottedPlateZY(
  plateLenZ: number,
  plateHeightY: number,
  thickX: number,
  slots: { zLocal: number; yBotLocal: number; yTopLocal: number; widthZ: number }[],
  mat: THREE.Material
): THREE.Mesh {
  const hw = plateLenZ / 2;
  const hh = plateHeightY / 2;
  const shape = new THREE.Shape([
    new THREE.Vector2(-hw, -hh),
    new THREE.Vector2(hw, -hh),
    new THREE.Vector2(hw, hh),
    new THREE.Vector2(-hw, hh),
  ]);
  for (const sl of slots) {
    const r = sl.widthZ / 2;
    const hole = new THREE.Path();
    hole.absarc(sl.zLocal, sl.yTopLocal, r, 0, Math.PI, false);
    hole.absarc(sl.zLocal, sl.yBotLocal, r, Math.PI, Math.PI * 2, false);
    hole.closePath();
    shape.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickX, bevelEnabled: false, curveSegments: 12 });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const sz = pos.getX(i);
    const sy = pos.getY(i);
    const sx = pos.getZ(i) - thickX / 2;
    pos.setXYZ(i, sx, sy, sz);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Tạo hình học dây đai phụ 3-puly ĐỘNG từ SecondaryBeltSolvedPose (outerLoopZY & innerLoopZY) */
function createDynamicBeltGeometryZY(pose: SecondaryBeltSolvedPose, widthX: number): THREE.ExtrudeGeometry {
  const outer = pose.outerLoopZY.map(([z, y]) => new THREE.Vector2(z, y));
  const inner = [...pose.innerLoopZY].reverse().map(([z, y]) => new THREE.Vector2(z, y));
  const shape = new THREE.Shape(outer);
  shape.holes.push(new THREE.Path(inner));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: widthX, bevelEnabled: false });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const sz = pos.getX(i);
    const sy = pos.getY(i);
    const sx = pos.getZ(i) - widthX / 2;
    pos.setXYZ(i, sx, sy, sz);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Tạo hình học nêm đáy phẳng ExtrudeGeometry từ profileZY (đùn dọc X rộng widthX) */
function createWedgeGeometryZY(profileZY: [number, number][], widthX: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape(profileZY.map(([z, y]) => new THREE.Vector2(z, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: widthX, bevelEnabled: false });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const sz = pos.getX(i);
    const sy = pos.getY(i);
    const sx = pos.getZ(i) - widthX / 2;
    pos.setXYZ(i, sx, sy, sz);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Dựng dải lá PET 0.15 mm có thể uốn cong tại chỗ (cập nhật vị trí BufferAttribute không tạo rác GC) */
function createDeformablePetStripGeometry(segments = 10): THREE.BufferGeometry {
  const vertCount = (segments + 1) * 4;
  const positions = new Float32Array(vertCount * 3);
  const indices: number[] = [];
  for (let i = 0; i < segments; i++) {
    const b0 = i * 4;
    const b1 = (i + 1) * 4;
    // Mặt trước (+Z), mặt sau (-Z), 2 cạnh bên
    indices.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1);
    indices.push(b0 + 2, b0 + 3, b1 + 2, b0 + 3, b1 + 3, b1 + 2);
    indices.push(b0, b0 + 2, b1, b0 + 2, b1 + 2, b1);
    indices.push(b0 + 1, b1 + 1, b0 + 3, b0 + 3, b1 + 1, b1 + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  updatePetStripGeometry(geo, 0, segments);
  return geo;
}

function updatePetStripGeometry(geo: THREE.BufferGeometry, bendAngleRad: number, segments = 10): void {
  const pts = evalPetFlapCurve(bendAngleRad, segments, 'cantilever');
  const hw = M3_IMP_CONST.petWidthMm / 2;
  const ht = M3_IMP_CONST.petThickMm / 2;
  const attr = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= segments; i++) {
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(segments, i + 1)];
    const dz = pNext.z - pPrev.z;
    const dy = pNext.y - pPrev.y;
    const len = Math.max(1e-5, Math.hypot(dz, dy));
    // Pháp tuyến theo độ dày vuông góc tiếp tuyến lá
    const nz = -dy / len;
    const ny = dz / len;
    const base = i * 4;
    attr.setXYZ(base + 0, M3_IMP_CONST.laneX - hw, p.y + ny * ht, p.z + nz * ht);
    attr.setXYZ(base + 1, M3_IMP_CONST.laneX + hw, p.y + ny * ht, p.z + nz * ht);
    attr.setXYZ(base + 2, M3_IMP_CONST.laneX - hw, p.y - ny * ht, p.z - nz * ht);
    attr.setXYZ(base + 3, M3_IMP_CONST.laneX + hw, p.y - ny * ht, p.z - nz * ht);
  }
  attr.needsUpdate = true;
  geo.computeVertexNormals();
}

export function buildF1FullRobot(
  variant: F1BeltVariant = '610',
  m4Config: F1M4GearConfig = 'B',
  m3Variant: M3Variant = 'original',
  m3ImprovedOptsInput?: Partial<M3ImprovedOptions>,
  funnelThroatWidthMm: FunnelThroatWidthMm = M3_QA4_CONST.defaultThroatWidthMm
): F1FullRobotHandle {
  const isM3Improved = m3Variant === 'improved';
  const m3ImprovedOpts: M3ImprovedOptions | null = isM3Improved
    ? { ...DEFAULT_M3_IMPROVED_OPTS, ...m3ImprovedOptsInput }
    : null;
  let diverterGatePivot: THREE.Group | null = null;
  const slideSlats: THREE.Mesh[] = [];
  const slideSlatLen = M3_QA4_CONST.slideHousingLenMm - 2; // 48 mm mỗi đốt, lồng gọn trong hộp 50 mm
  const setDiverterGateExtMm = (extMm: number) => {
    const ext = Math.max(0, Math.min(M3_QA4_CONST.slideMaxExtMm, extMm));
    const nStages = slideSlats.length;
    for (let k = 0; k < nStages; k++) {
      // Đốt 0..2 trượt lồng đều từ trong hộp [-49..-1] vươn ra [0..ext] dọc trục +X cục bộ (+30° world)
      const tipPos = ext * ((k + 1) / Math.max(1, nStages));
      slideSlats[k].position.x = tipPos - slideSlatLen / 2;
    }
  };
  const cfg = getF1BeltConfig(variant);
  const m4Layout = getM4GearLayout(m4Config);
  const m3CoverObjs: THREE.Object3D[] = [];
  const trackM3Cover = <T extends THREE.Object3D>(o: T): T => {
    m3CoverObjs.push(o);
    return o;
  };
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const robotGroup = new THREE.Group();
  robotGroup.name = 'f1_full_robot_group';
  const trayGroup = new THREE.Group();
  trayGroup.name = 'f1_catch_tray_group';
  const ballsGroup = new THREE.Group();
  ballsGroup.name = 'f1_balls_group';
  const wiresGroup = new THREE.Group();
  wiresGroup.name = 'f1_harness_wires';
  robotGroup.add(wiresGroup);

  // Vật liệu đồng bộ thẩm mỹ với buildV22Mechanical
  const matFrame = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.44, metalness: 0.35 }));
  const matAlu = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 }));
  const matSteel = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.92 }));
  const matPOM = track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.46, metalness: 0.04 }));
  const matBearing = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.95 }));
  const matBrass = track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.82 }));
  const matYellowTT = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.36, metalness: 0.05 }));
  const matTire = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9, metalness: 0.02 }));
  const matBelt = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88, metalness: 0.04 }));
  const matPaddle = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55, metalness: 0.05 }));
  const matServoBlk = track(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.48, metalness: 0.1 }));
  const matServoBlu = track(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.08 }));
  const matRedLock = track(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.3 }));
  const matTrough = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      roughness: 0.34,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    })
  );
  const matFunnel = track(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.28,
      metalness: 0.08,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const matGuide = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.24,
      metalness: 0.08,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const matChute = track(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.4,
      metalness: 0.3,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    })
  );
  const matTray = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      roughness: 0.55,
      metalness: 0.06,
      transparent: true,
      opacity: 0.55,
    })
  );
  const matWireRed = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
  const matWireBlk = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 }));
  const matWireYel = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 }));

  const xRayMats = [matFrame, matAlu, matTrough, matChute, matFunnel, matGuide];
  const baseOpacities = new Map<THREE.MeshStandardMaterial, number>(
    xRayMats.map((m) => [m, m.opacity])
  );

  const mountMats: MountMaterials = {
    yellowTT: matYellowTT,
    alu: matAlu,
    steel: matSteel,
    frame: matFrame,
    brass: matBrass,
    bearing: matBearing,
    dark: matTire,
    servoBlk: matServoBlk,
    servoBlu: matServoBlu,
    redLock: matRedLock,
    belt: matBelt,
  };

  // =========================================================================
  // 1. BÁNH HỞ Ø65 (X = ±122, Y = 32.5, Z = -70) + GÁ TT 1:90 M1 / M2
  // =========================================================================
  const makeWheel = (sign: 1 | -1, name: string) => {
    const wg = new THREE.Group();
    wg.name = name;
    wg.position.set(sign * 122, F1_SPEC.wheelRadius, -70);
    const tire = new THREE.Mesh(
      track(new THREE.CylinderGeometry(F1_SPEC.wheelRadius, F1_SPEC.wheelRadius, 22, 32)),
      matTire
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);
    const rim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(24, 24, 22.8, 24)),
      matYellowTT
    );
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(track(new THREE.BoxGeometry(23.6, 4, 20)), matFrame);
      sp.rotation.x = (i * Math.PI) / 3;
      wg.add(sp);
    }
    const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(6.5, 6.5, 25, 16)), matBrass);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);
    robotGroup.add(wg);
    return wg;
  };
  const wheelL = makeWheel(1, 'f1_wheel_left');
  const wheelR = makeWheel(-1, 'f1_wheel_right');

  // M1 (bánh trái +X): tâm trục (62, 32.5, -70), hướng ra +X, thân hướng +Z tránh pin & M4
  const m1Res = createTT90MotorWithMount('M1', 1, mountMats, {
    withOuterBearingSpan: 34,
    withInnerBearing: true,
    extraBaseDropY: 8.5,
    bodyDirZ: 1,
  });
  m1Res.group.position.set(62, F1_SPEC.wheelRadius, -70);
  m1Res.disposables.forEach(track);
  robotGroup.add(m1Res.group);

  // M2 (bánh phải −X): đối xứng X = -62, hướng ra -X, thân hướng +Z
  const m2Res = createTT90MotorWithMount('M2', -1, mountMats, {
    withOuterBearingSpan: 34,
    withInnerBearing: true,
    extraBaseDropY: 8.5,
    bodyDirZ: 1,
  });
  m2Res.group.position.set(-62, F1_SPEC.wheelRadius, -70);
  m2Res.disposables.forEach(track);
  robotGroup.add(m2Res.group);

  // =========================================================================
  // 2. MIỆNG THU 170 MM + PHỄU VỀ HỌNG 46 (X−20) + CON LĂN Ø60×160 + PHỤ Ø22
  // =========================================================================
  const gIntake = new THREE.Group();
  gIntake.name = 'f1_intake_group';
  robotGroup.add(gIntake);

  // Con trỏ cập nhật động cho riêng M3 Cải tiến
  let petStripGeo: THREE.BufferGeometry | null = null;
  let lastPetAngle = -99;
  let secBeltMesh: THREE.Mesh | null = null;
  let secIdlerGrp: THREE.Group | null = null;
  let frontBearingMeshes: THREE.Object3D[] = [];
  let assistBearingMeshes: THREE.Object3D[] = [];
  let lastSecLiftF = -99;
  let lastSecLiftA = -99;

  if (!isM3Improved) {
    // Mép đón bóng Y5 Z100 dốc lên từ sân (mặt trên nối êm từ Y=0 tại Z=132 tới Y=5 tại Z=100)
    const rampAngle = Math.atan2(F1_SPEC.mouthLipY, 32);
    const rampLen = Math.hypot(32, F1_SPEC.mouthLipY);
    const ramp = addBox(
      gIntake,
      F1_SPEC.mouthW,
      2.5,
      rampLen,
      0,
      F1_SPEC.mouthLipY / 2 - 1.25 * Math.cos(rampAngle),
      116,
      matFunnel,
      'f1_mouth_ramp'
    );
    ramp.rotation.x = rampAngle;

    // Sàn phẳng nối miệng Z=98 -> chân thang Z=48 (khớp mượt mép dốc ramp Y5 Z100)
    addBox(gIntake, F1_SPEC.mouthW, 2.5, 50, 0, F1_SPEC.mouthLipY - 1.25, 73, matFunnel, 'f1_mouth_floor');

    // Thành dẫn miệng 170 mm & 2 má phễu gom về họng 46 tại X = -20 (kéo lùi Z=36 khớp chân thang mới)
    trackM3Cover(addStrut(gIntake, [-85, 22, 128], [-43, 28, 36], 3.0, matAlu, 'f1_funnel_wall_right'));
    trackM3Cover(addStrut(gIntake, [85, 22, 128], [5, 28, 36], 3.0, matAlu, 'f1_funnel_wall_left'));
    trackM3Cover(addBox(gIntake, 3.0, 26, 26, -85, 15, 116, matFrame, 'f1_mouth_side_right'));
    trackM3Cover(addBox(gIntake, 3.0, 26, 26, 85, 15, 116, matFrame, 'f1_mouth_side_left'));
    trackM3Cover(addBox(gIntake, 4.0, 56, 12, -89, 44, 115, matAlu, 'f1_roller_arm_right'));
    trackM3Cover(addBox(gIntake, 4.0, 56, 12, 85, 44, 115, matAlu, 'f1_roller_arm_left'));
  } else if (m3ImprovedOpts) {
    // 1) NÊM ĐÁY PHẲNG CÁCH SÂN 0.5 / 1.0 MM (KHÔNG XUYÊN SÂN Y=0!)
    const wedgeSpec = buildWedgeGeometry(m3ImprovedOpts.wedgeClearanceMm);
    const c = wedgeSpec.clearanceMm;
    const noseTopY = wedgeSpec.noseTopY;
    // Phần mũi rộng toàn miệng 170 mm (Z=132 -> 104, đáy phẳng đúng Y=c)
    const mouthWedgeProfile: [number, number][] = [
      [132, c],
      [132, noseTopY],
      [108, 2.5],
      [104, 2.5],
      [104, c],
    ];
    const mouthWedgeMesh = new THREE.Mesh(
      track(createWedgeGeometryZY(mouthWedgeProfile, F1_SPEC.mouthW)),
      matFunnel
    );
    mouthWedgeMesh.name = 'f1_mouth_wedge_flat_bottom';
    gIntake.add(mouthWedgeMesh);
    // Phần máng scoop trung tâm 54 mm tại X=-20 (Z=104 -> 34, đáy phẳng đúng Y=c!)
    const laneScoopProfile: [number, number][] = [
      [104, c],
      [104, 2.5],
      [34, 19.5],
      [34, c],
    ];
    const scoopMesh = new THREE.Mesh(track(createWedgeGeometryZY(laneScoopProfile, 54)), matFunnel);
    scoopMesh.position.x = F1_SPEC.laneX;
    scoopMesh.name = 'f1_mouth_scoop_wedge_imp';
    gIntake.add(scoopMesh);

    // 2) LÁ PET 0.15 MM THẬT TỪ Y=14 TỚI Y=38 TẠI Z=64 (UỐN CONG ĐỘNG, KHÔNG CỨNG!)
    const matFlap = track(
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.56,
        roughness: 0.22,
        side: THREE.DoubleSide,
      })
    );
    petStripGeo = track(createDeformablePetStripGeometry(10));
    const petMesh = new THREE.Mesh(petStripGeo, matFlap);
    petMesh.name = 'f1_anti_rollback_flap_pet015';
    gIntake.add(petMesh);
    // Thanh kẹp trên giữ gốc lá PET tại Y=38, Z=64
    addBox(gIntake, 42, 3.0, 4.0, F1_SPEC.laneX, M3_IMP_CONST.petTopY + 1.5, M3_IMP_CONST.petZ, matAlu, 'f1_pet_top_clamp');

    // 2B) THÀNH PHỄU BO C1 + MÁ NHÚN ĐÀN HỒI (47 / 48 / 49 mm cuối, đồng bộ 1-1 với m3Qa4Mechanics.ts)
    const matCheekFlex = track(
      new THREE.MeshStandardMaterial({
        color: 0x0d9488,
        roughness: 0.42,
        metalness: 0.12,
      })
    );
    const segsFunnel = 10;
    const zF0 = M3_QA4_CONST.funnelZStart;
    const zF1 = M3_QA4_CONST.funnelZEnd;
    const wallYMid = (M3_QA4_CONST.funnelWallBotY + M3_QA4_CONST.funnelWallTopY) / 2;
    const wallH = M3_QA4_CONST.funnelWallTopY - M3_QA4_CONST.funnelWallBotY;
    for (const side of ['right', 'left'] as const) {
      const sign = side === 'right' ? -1 : 1;
      for (let k = 0; k < segsFunnel; k++) {
        const za = zF0 + ((zF1 - zF0) * k) / segsFunnel;
        const zb = zF0 + ((zF1 - zF0) * (k + 1)) / segsFunnel;
        const xa = evalFunnelInnerXAtZ(za, side, funnelThroatWidthMm) + sign * (M3_QA4_CONST.funnelWallThickMm / 2);
        const xb = evalFunnelInnerXAtZ(zb, side, funnelThroatWidthMm) + sign * (M3_QA4_CONST.funnelWallThickMm / 2);
        const len = Math.hypot(xb - xa, zb - za);
        const isFlexZone = (za + zb) / 2 <= M3_QA4_CONST.funnelCompliantZStart;
        const segMesh = addBox(
          gIntake,
          M3_QA4_CONST.funnelWallThickMm,
          wallH,
          len + 0.8,
          (xa + xb) / 2,
          wallYMid,
          (za + zb) / 2,
          isFlexZone ? matCheekFlex : matAlu,
          `f1_funnel_wall_${side}_${k}`
        );
        segMesh.rotation.y = Math.atan2(xb - xa, zb - za);
        trackM3Cover(segMesh);
      }
    }
    trackM3Cover(addBox(gIntake, 3.0, 26, 26, -85, 15, 118, matFrame, 'f1_mouth_side_right'));
    trackM3Cover(addBox(gIntake, 3.0, 26, 26, 85, 15, 118, matFrame, 'f1_mouth_side_left'));

    // 2C) CỬA CHÉO TRƯỢT ỐNG LỒNG 3 ĐỐT DỌC TRỤC +30° (0 servo thêm, v·n ≡ 0!) + MẶT CHẶN TĨNH −X
    const slideMidY = (M3_QA4_CONST.slideBotY + M3_QA4_CONST.slideTopY) / 2;
    const slideH = M3_QA4_CONST.slideTopY - M3_QA4_CONST.slideBotY;
    const slideRad = (M3_QA4_CONST.slideAngleDeg * Math.PI) / 180;

    diverterGatePivot = new THREE.Group();
    diverterGatePivot.name = 'f1_slide_gate_group';
    diverterGatePivot.position.set(M3_QA4_CONST.slideOriginX, slideMidY, M3_QA4_CONST.slideOriginZ);
    // Trục +X cục bộ hướng (cos 30°, 0, sin 30°) → rotation.y = -slideRad
    diverterGatePivot.rotation.y = -slideRad;

    // Hộp dẫn cố định bên −X (x cục bộ ∈ [-50, 0], chứa gọn 3 đốt khi thu gọn!)
    const housingMesh = new THREE.Mesh(
      track(
        new THREE.BoxGeometry(
          M3_QA4_CONST.slideHousingLenMm,
          slideH + 2,
          M3_QA4_CONST.slideHousingThickMm
        )
      ),
      matFrame
    );
    housingMesh.position.set(-M3_QA4_CONST.slideHousingLenMm / 2, 0, 0);
    housingMesh.castShadow = true;
    housingMesh.receiveShadow = true;
    housingMesh.name = 'f1_slide_gate_housing';
    diverterGatePivot.add(housingMesh);

    // Ống lò xo kéo dọc cạnh trên hộp dẫn (thụ động, 0 servo)
    const springGuide = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.6, 2.6, M3_QA4_CONST.slideHousingLenMm - 6, 12)),
      matBrass
    );
    springGuide.rotation.z = Math.PI / 2;
    springGuide.position.set(-M3_QA4_CONST.slideHousingLenMm / 2, slideH / 2 + 1.0, -M3_QA4_CONST.slideHousingThickMm / 2 + 0.5);
    springGuide.name = 'f1_slide_gate_spring';
    diverterGatePivot.add(springGuide);

    // 3 đốt trượt lồng nhau (dán băng PET trơn xanh dương ở mặt +Z cục bộ để bóng dư trượt êm)
    const matPetFace = track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.05 }));
    const slatColors = [matRedLock, matAlu, matRedLock];
    for (let k = 0; k < M3_QA4_CONST.slideStageCount; k++) {
      const slatH = slideH - k * 1.4;
      const slatThick = M3_QA4_CONST.slideBladeThickMm - (k === 1 ? 0.3 : 0);
      const slatMesh = new THREE.Mesh(
        track(new THREE.BoxGeometry(slideSlatLen, slatH, slatThick)),
        slatColors[k % slatColors.length]
      );
      slatMesh.position.set(-slideSlatLen / 2, 0, (k - 1) * 0.35);
      slatMesh.castShadow = true;
      slatMesh.receiveShadow = true;
      slatMesh.name = `f1_slide_slat_${k}`;
      // Dải PET trơn mặt +Z
      const petStrip = new THREE.Mesh(
        track(new THREE.BoxGeometry(slideSlatLen - 2, slatH - 2, 0.35)),
        matPetFace
      );
      petStrip.position.set(0, 0, slatThick / 2 + 0.18);
      slatMesh.add(petStrip);
      diverterGatePivot.add(slatMesh);
      slideSlats.push(slatMesh);
    }
    setDiverterGateExtMm(0);
    gIntake.add(diverterGatePivot);

    // Mặt chặn tĩnh thấp bên −X (Z=102..104, trước sàn V22, sau hộp dẫn, né bánh phải >139 mm)
    const fdx = M3_QA4_CONST.fenderX1 - M3_QA4_CONST.fenderX0;
    const fdz = M3_QA4_CONST.fenderZ1 - M3_QA4_CONST.fenderZ0;
    const fLen = Math.hypot(fdx, fdz);
    const fenderMesh = addBox(
      gIntake,
      fLen,
      M3_QA4_CONST.fenderTopY - M3_QA4_CONST.fenderBotY,
      M3_QA4_CONST.fenderThickMm,
      (M3_QA4_CONST.fenderX0 + M3_QA4_CONST.fenderX1) / 2,
      (M3_QA4_CONST.fenderBotY + M3_QA4_CONST.fenderTopY) / 2,
      (M3_QA4_CONST.fenderZ0 + M3_QA4_CONST.fenderZ1) / 2,
      matAlu,
      'f1_diverter_exit_fender'
    );
    fenderMesh.rotation.y = -Math.atan2(fdz, fdx);

    // 3) BẢN MÃ KHOÉT RÃNH THỰC (ExtrudeGeometry + Shape.holes):
    //    - Rulo trước Ø6/4: rãnh 6.30 mm, hành trình 10 mm (Y=62..72) tại X=-89 & +85, Z=115
    for (const [ax, tag] of [[-89, 'right'], [85, 'left']] as const) {
      const slottedArm = createSlottedPlateZY(
        18,
        46,
        4.0,
        [{ zLocal: 0, yBotLocal: 62 - 63, yTopLocal: 72 - 63, widthZ: 6.3 }],
        matAlu
      );
      track(slottedArm.geometry);
      slottedArm.position.set(ax, 63, 115);
      slottedArm.name = `f1_roller_arm_${tag}_slotted`;
      trackM3Cover(gIntake.add(slottedArm) && slottedArm);
      // Chặn hành trình trên/dưới + lò xo treo bù lực
      trackM3Cover(addBox(gIntake, 5.2, 2.2, 10, ax, 62 - 5.2, 115, matRedLock, `f1_front_stop_bot_${tag}`));
      trackM3Cover(addBox(gIntake, 5.2, 2.2, 10, ax, 72 + 5.2, 115, matRedLock, `f1_front_stop_top_${tag}`));
      const fSpr = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 3.2, 8.0, 10)), matBrass);
      fSpr.position.set(ax, 81, 115);
      fSpr.name = `f1_front_spring_${tag}`;
      gIntake.add(fSpr);
    }

    //    - Gối biên ngoài liên kết Z=68..115 tại X=+85 có RÃNH TĂNG ĐAI LƯNG tại Z=91.5 (Ø3.30×18)
    const tiePlate = createSlottedPlateZY(
      56,
      44,
      3.5,
      [
        { zLocal: 68 - 91.5, yBotLocal: 55 - 62, yTopLocal: 69 - 62, widthZ: 5.3 },
        { zLocal: 0, yBotLocal: 50 - 62, yTopLocal: 72 - 62, widthZ: 3.3 },
      ],
      matAlu
    );
    track(tiePlate.geometry);
    tiePlate.position.set(85, 62, 91.5);
    tiePlate.name = 'f1_outboard_slotted_tie_plate';
    gIntake.add(tiePlate);
  }

  // Con lăn mềm trước Ø60 × 160 (gốc: Y67 Z115 | cải tiến: Y62 Z115)
  const frontRollerBaseY = isM3Improved ? M3_IMP_CONST.frontRollerBaseY : F1_SPEC.frontRollerY;
  const frontRollerBaseZ = isM3Improved ? M3_IMP_CONST.frontRollerZ : F1_SPEC.frontRollerZ;
  const frontRollerGrp = new THREE.Group();
  frontRollerGrp.name = 'f1_front_roller';
  frontRollerGrp.position.set(0, frontRollerBaseY, frontRollerBaseZ);
  const rTex = makeRollerStripeTexture('#2563eb', '#93c5fd');
  if (rTex) track(rTex);
  const matFrontRoller = track(
    new THREE.MeshStandardMaterial({
      color: rTex ? 0xffffff : 0x2563eb,
      ...(rTex ? { map: rTex } : {}),
      roughness: 0.78,
    })
  );
  const frontCyl = new THREE.Mesh(
    track(new THREE.CylinderGeometry(F1_SPEC.frontRollerR, F1_SPEC.frontRollerR, F1_SPEC.frontRollerLen, 28)),
    matFrontRoller
  );
  frontCyl.rotation.z = Math.PI / 2;
  frontCyl.castShadow = true;
  frontRollerGrp.add(frontCyl);

  if (isM3Improved && m3ImprovedOpts) {
    // 5) TRỤC ỐNG RỖNG Ø6/4 ĐẦU ĐẶC THÉP (chiều dài 188 mm, 2 đầu đặc 22 mm!)
    const matTube = m3ImprovedOpts.tubeMaterial === 'alu' ? matAlu : matSteel;
    const hollowF = new THREE.Mesh(track(new THREE.CylinderGeometry(3.0, 3.0, 144, 16, 1, true)), matTube);
    hollowF.rotation.z = Math.PI / 2;
    hollowF.name = 'f1_front_hollow_tube_6_4';
    frontRollerGrp.add(hollowF);
    for (const sx of [-1, 1] as const) {
      const solidEnd = new THREE.Mesh(track(new THREE.CylinderGeometry(3.0, 3.0, 22, 16)), matSteel);
      solidEnd.rotation.z = Math.PI / 2;
      solidEnd.position.x = sx * 83; // X ∈ [-94,-72] & [72,94]
      frontRollerGrp.add(solidEnd);
      // Vòng chặn giữ trục (retaining collar)
      const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(5.5, 5.5, 3.2, 16)), matRedLock);
      collar.rotation.z = Math.PI / 2;
      collar.position.x = sx * 80;
      frontRollerGrp.add(collar);
    }
    // Ổ bi trượt 606ZZ (6×17×6) ở 2 đầu rãnh X=-89 & +85
    for (const bx of [-89, 85] as const) {
      const brg = new THREE.Mesh(track(new THREE.CylinderGeometry(8.5, 8.5, 6.0, 18)), matBearing);
      brg.rotation.z = Math.PI / 2;
      brg.position.set(bx, frontRollerBaseY, frontRollerBaseZ);
      brg.name = `f1_front_606zz_${bx < 0 ? 'r' : 'l'}`;
      gIntake.add(brg);
      frontBearingMeshes.push(brg);
    }
  } else {
    const frontAxle = new THREE.Mesh(track(new THREE.CylinderGeometry(3.0, 3.0, 186, 14)), matSteel);
    frontAxle.rotation.z = Math.PI / 2;
    frontAxle.position.x = -3.0;
    frontRollerGrp.add(frontAxle);
  }
  // Puly 40T (r = 12.732 mm) gắn trên trục rulo trước Ø60 tại mặt phẳng truyền động X=-83.5
  const intakePulley40 = new THREE.Mesh(
    track(new THREE.CylinderGeometry(40 / Math.PI, 40 / Math.PI, 7.0, 28)),
    matBrass
  );
  intakePulley40.rotation.z = Math.PI / 2;
  intakePulley40.position.set(-83.5, 0, 0);
  intakePulley40.name = 'f1_intake_pulley_40t';
  frontRollerGrp.add(intakePulley40);
  for (const fx of [-87.5, -79.5] as const) {
    const fl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(40 / Math.PI + 2.6, 40 / Math.PI + 2.6, 1.0, 24)),
      matAlu
    );
    fl.rotation.z = Math.PI / 2;
    fl.position.set(fx, 0, 0);
    frontRollerGrp.add(fl);
  }
  gIntake.add(frontRollerGrp);

  // Con lăn tiếp sức (gốc: Ø22 X−10 Y51.5 Z72.5 BỊ ĐỘNG | cải tiến: Ø32 X−20 Y55 Z68 CHỦ ĐỘNG bên +X=93!)
  const assistBaseX = isM3Improved ? F1_SPEC.laneX : F1_SPEC.assistRollerX;
  const assistBaseY = isM3Improved ? M3_IMP_CONST.assistRollerBaseY : F1_SPEC.assistRollerY;
  const assistBaseZ = isM3Improved ? M3_IMP_CONST.assistRollerZ : F1_SPEC.assistRollerZ;
  const assistR = isM3Improved ? M3_IMP_CONST.assistRollerR : F1_SPEC.assistRollerR;
  const assistRollerGrp = new THREE.Group();
  assistRollerGrp.name = isM3Improved ? 'f1_assist_roller_driven' : 'f1_assist_roller';
  assistRollerGrp.position.set(assistBaseX, assistBaseY, assistBaseZ);
  const aTex = makeRollerStripeTexture(isM3Improved ? '#0284c7' : '#059669', isM3Improved ? '#bae6fd' : '#a7f3d0');
  if (aTex) track(aTex);
  const matAssist = track(
    new THREE.MeshStandardMaterial({
      color: aTex ? 0xffffff : isM3Improved ? 0x0284c7 : 0x059669,
      ...(aTex ? { map: aTex } : {}),
      roughness: 0.65,
    })
  );
  const assistCyl = new THREE.Mesh(
    track(new THREE.CylinderGeometry(assistR, assistR, isM3Improved ? 52 : F1_SPEC.assistRollerLen, 22)),
    matAssist
  );
  assistCyl.rotation.z = Math.PI / 2;
  assistRollerGrp.add(assistCyl);

  if (isM3Improved && m3ImprovedOpts) {
    // 5) TRỤC ỐNG RỖNG Ø5/3 ĐẦU ĐẶC THÉP (X = -54 .. +98 = 152 mm, CÁCH XA GT2-290 X=-83.5!)
    const ratioSpec = M3_SECONDARY_RATIOS[m3ImprovedOpts.secondaryRatio];
    const matTubeA = m3ImprovedOpts.tubeMaterial === 'alu' ? matAlu : matSteel;
    // Center offset relative to laneX=-20 => midpoint X = +22 => local x = +42
    const hollowA = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.5, 116, 14, 1, true)), matTubeA);
    hollowA.rotation.z = Math.PI / 2;
    hollowA.position.x = 42;
    hollowA.name = 'f1_assist_hollow_tube_5_3';
    assistRollerGrp.add(hollowA);
    const solidEndR = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.5, 18, 14)), matSteel);
    solidEndR.rotation.z = Math.PI / 2;
    solidEndR.position.x = -25; // world X ∈ [-54, -36]
    assistRollerGrp.add(solidEndR);
    const solidEndL = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.5, 18, 14)), matSteel);
    solidEndL.rotation.z = Math.PI / 2;
    solidEndL.position.x = 109; // world X ∈ [+80, +98]
    assistRollerGrp.add(solidEndL);

    // 4) CẶP PULY ĐAI PHỤ +X = +93 MM (38T/16T hoặc 32T/16T) — ĐÃ NÉ HOÀN TOÀN GT2-290 TẠI X=-83.5!
    const secX = M3_IMP_CONST.secondaryBeltPlaneX; // +93 mm
    const drvPulley = new THREE.Mesh(
      track(new THREE.CylinderGeometry(ratioSpec.drivePitchR, ratioSpec.drivePitchR, 6.2, 26)),
      matBrass
    );
    drvPulley.rotation.z = Math.PI / 2;
    drvPulley.position.set(secX, 0, 0);
    drvPulley.name = `f1_sec_drive_pulley_${ratioSpec.driveTeeth}t`;
    frontRollerGrp.add(drvPulley);

    const assistPulley = new THREE.Mesh(
      track(new THREE.CylinderGeometry(ratioSpec.drivenPitchR, ratioSpec.drivenPitchR, 6.2, 20)),
      matBrass
    );
    assistPulley.rotation.z = Math.PI / 2;
    assistPulley.position.set(secX - assistBaseX, 0, 0); // local x relative to laneX=-20 => +113 => world +93!
    assistPulley.name = 'f1_sec_assist_pulley_16t';
    assistRollerGrp.add(assistPulley);

    // Puly tăng đai lưng trơn Ø10 mm (Z=91.5, X=+93) chạy dọc rãnh trên bản mã ngoài
    const initPose = solveSecondaryBeltGeometry(m3ImprovedOpts.secondaryRatio, 0, 0);
    secIdlerGrp = new THREE.Group();
    secIdlerGrp.name = 'f1_sec_tensioner_idler';
    secIdlerGrp.position.set(secX, initPose.idlerY, initPose.idlerZ);
    const idCyl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(M3_IMP_CONST.secondaryIdlerR, M3_IMP_CONST.secondaryIdlerR, 7.0, 18)),
      matBearing
    );
    idCyl.rotation.z = Math.PI / 2;
    secIdlerGrp.add(idCyl);
    const idAx = new THREE.Mesh(track(new THREE.CylinderGeometry(1.5, 1.5, 14.0, 10)), matSteel);
    idAx.rotation.z = Math.PI / 2;
    idAx.position.x = -5.0;
    secIdlerGrp.add(idAx);
    gIntake.add(secIdlerGrp);

    // Dây đai kín GT2-156 / GT2-150 ĐỘNG (dựng lại theo exact solved loop khi 2 trục nhún!)
    secBeltMesh = new THREE.Mesh(
      createDynamicBeltGeometryZY(initPose, M3_IMP_CONST.secondaryBeltWidthMm),
      matBelt
    );
    secBeltMesh.position.x = secX;
    secBeltMesh.name = 'f1_secondary_belt_dynamic';
    gIntake.add(secBeltMesh);
    lastSecLiftF = 0;
    lastSecLiftA = 0;

    // Ổ bi trượt 625ZZ (5×16×5) + vòng chặn ở X=-52, +12, +85
    for (const bx of [-52, 12, 85] as const) {
      const brg = new THREE.Mesh(track(new THREE.CylinderGeometry(8.0, 8.0, 5.0, 18)), matBearing);
      brg.rotation.z = Math.PI / 2;
      brg.position.set(bx, assistBaseY, assistBaseZ);
      brg.name = `f1_assist_625zz_${bx}`;
      gIntake.add(brg);
      assistBearingMeshes.push(brg);
    }
    // Gối rãnh trượt thực Ø5.30×14 mm ở X=-52 & +12 + cữ chặn trên/dưới + lò xo
    for (const bx of [-52, 12] as const) {
      const tag = bx < 0 ? 'r' : 'l';
      const aPlate = createSlottedPlateZY(
        16,
        36,
        4.0,
        [{ zLocal: 0, yBotLocal: 55 - 62, yTopLocal: 69 - 62, widthZ: 5.3 }],
        matAlu
      );
      track(aPlate.geometry);
      aPlate.position.set(bx, 62, assistBaseZ);
      aPlate.name = `f1_assist_slide_housing_${tag}_slotted`;
      trackM3Cover(gIntake.add(aPlate) && aPlate);
      trackM3Cover(addBox(gIntake, 4.8, 2.0, 8, bx, 55 - 4.6, assistBaseZ, matRedLock, `f1_assist_stop_bot_${tag}`));
      trackM3Cover(addBox(gIntake, 4.8, 2.0, 8, bx, 69 + 4.6, assistBaseZ, matRedLock, `f1_assist_stop_top_${tag}`));
      const spring = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 3.2, 7.0, 10)), matBrass);
      spring.position.set(bx, 76, assistBaseZ);
      spring.name = `f1_assist_spring_${tag}`;
      gIntake.add(spring);
    }
  } else {
    const assistAxle = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.5, 62, 12)), matSteel);
    assistAxle.rotation.z = Math.PI / 2;
    assistRollerGrp.add(assistAxle);
    // Gối trượt nhún dọc bản gốc
    for (const bx of [-39, 19] as const) {
      const tag = bx < 0 ? 'r' : 'l';
      trackM3Cover(addBox(gIntake, 4.0, 36, 12, bx, assistBaseY - 2, assistBaseZ, matAlu, `f1_assist_slide_housing_${tag}`));
      trackM3Cover(addBox(gIntake, 4.6, 14, 4.0, bx, assistBaseY + 6, assistBaseZ, matTire, `f1_assist_slide_slot_${tag}`));
      const spring = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 3.2, 7.0, 10)), matBrass);
      spring.position.set(bx, assistBaseY + 14, assistBaseZ);
      spring.name = `f1_assist_spring_${tag}`;
      gIntake.add(spring);
    }
  }
  // Nắp ổ bi trên 2 đầu ống mút rulo phụ
  for (const capX of [-25.5, 25.5] as const) {
    const cap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(6.0, 6.0, 3.0, 16)),
      matBearing
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.x = capX;
    assistRollerGrp.add(cap);
  }
  gIntake.add(assistRollerGrp);

  // =========================================================================
  // 3. THANG NÂNG ĐAI ĐÔI GT2 (610×6 C269 mặc định | 672×6 C300 đối chứng) + GÁ M3
  // =========================================================================
  const gElev = new THREE.Group();
  gElev.name = 'f1_elevator_group';
  robotGroup.add(gElev);

  const beltLeftX = F1_SPEC.laneX + F1_SPEC.beltHalfSpanX; // +7
  const beltRightX = F1_SPEC.laneX - F1_SPEC.beltHalfSpanX; // -47
  for (const bx of [beltRightX, beltLeftX]) {
    const beltMesh = createClosedBeltMesh(
      cfg.bsloY,
      cfg.bsloZ,
      cfg.bshiY,
      cfg.bshiZ,
      F1_SPEC.pulleyPitchR,
      F1_SPEC.beltWidth,
      F1_SPEC.beltThickness,
      matBelt
    );
    beltMesh.position.x = bx;
    beltMesh.name = bx > 0 ? 'f1_belt_left' : 'f1_belt_right';
    gElev.add(beltMesh);

    // Puly dưới & trên kèm vành chống tuột
    for (const [py, pz, tag] of [
      [cfg.bsloY, cfg.bsloZ, 'lo'],
      [cfg.bshiY, cfg.bshiZ, 'hi'],
    ] as const) {
      const p = new THREE.Mesh(
        track(new THREE.CylinderGeometry(F1_SPEC.pulleyPitchR, F1_SPEC.pulleyPitchR, F1_SPEC.beltWidth + 1, 24)),
        matBrass
      );
      p.rotation.z = Math.PI / 2;
      p.position.set(bx, py, pz);
      p.name = `f1_pulley_${bx > 0 ? 'l' : 'r'}_${tag}`;
      gElev.add(p);
      for (const side of [-1, 1] as const) {
        const fl = new THREE.Mesh(
          track(new THREE.CylinderGeometry(F1_SPEC.pulleyPitchR + 3.0, F1_SPEC.pulleyPitchR + 3.0, 1.2, 24)),
          matAlu
        );
        fl.rotation.z = Math.PI / 2;
        fl.position.set(bx + side * (F1_SPEC.beltWidth / 2 + 1.0), py, pz);
        gElev.add(fl);
      }
    }

    // Dầm thang chịu lực nối BSLO -> BSHI (dịch ngoài bề mặt đai để không quẹt cánh)
    addStrut(
      gElev,
      [bx + (bx > F1_SPEC.laneX ? 8 : -8), cfg.bsloY, cfg.bsloZ - 4],
      [bx + (bx > F1_SPEC.laneX ? 8 : -8), cfg.bshiY, cfg.bshiZ - 4],
      6.0,
      matFrame,
      bx > F1_SPEC.laneX ? 'f1_elev_rail_l' : 'f1_elev_rail_r'
    );
  }
  // Trục BSLO (kéo dài sang phải tới X=-90 để dẫn cặp bánh răng đảo chiều 20T:20T tại X=-83.5) & trục BSHI
  const axleLo = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.5, 110, 14)), matSteel);
  axleLo.rotation.z = Math.PI / 2;
  axleLo.position.set(-34, cfg.bsloY, cfg.bsloZ);
  axleLo.name = 'f1_bslo_shaft_5mm';
  gElev.add(axleLo);
  const axleHi = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.5, 76, 14)), matSteel);
  axleHi.rotation.z = Math.PI / 2;
  axleHi.position.set(F1_SPEC.laneX, cfg.bshiY, cfg.bshiZ);
  gElev.add(axleHi);

  // Vách chặn trước bóng đi lên dọc thang
  const guideNormOff = isM3Improved ? 58.2 : F1_SPEC.ballOrbitR + F1_SPEC.ballRadius + 3.84;
  const guideStartFrac = (isM3Improved ? 60 : 40) / cfg.elevLen;
  const frontGuideMesh = addStrut(
    gElev,
    [
      F1_SPEC.laneX,
      cfg.bsloY + guideStartFrac * cfg.dY + guideNormOff * cfg.elevNY,
      cfg.bsloZ + guideStartFrac * cfg.dZ + guideNormOff * cfg.elevNZ,
    ],
    [
      F1_SPEC.laneX,
      cfg.bshiY + guideNormOff * cfg.elevNY,
      cfg.bshiZ + guideNormOff * cfg.elevNZ,
    ],
    44,
    matGuide,
    'f1_elev_front_guide'
  );
  frontGuideMesh.scale.set(1, 1, 0.06);
  trackM3Cover(frontGuideMesh);

  // Cải tiến M3: vách lưng hẹp 12 mm lọt giữa khe 2 cánh chẻ đôi 16 mm
  if (isM3Improved) {
    const bwOff = F1_SPEC.pulleyPitchR + 1.0;
    addStrut(
      gElev,
      [
        F1_SPEC.laneX,
        cfg.bsloY + bwOff * cfg.elevNY - 14,
        cfg.bsloZ + bwOff * cfg.elevNZ,
      ],
      [
        F1_SPEC.laneX,
        cfg.bshiY + bwOff * cfg.elevNY - 4,
        cfg.bshiZ + bwOff * cfg.elevNZ,
      ],
      12,
      matAlu,
      'f1_pickup_back_wall'
    ).scale.set(1, 1, 0.2);
  }

  // Các cánh chẻ đôi khóa ĐÚNG răng nguyên GT2
  const activePaddleOffsets = isM3Improved
    ? ([0, 122, 244, 366, 488] as readonly number[])
    : cfg.paddleOffsetsMm;
  const paddles: THREE.Mesh[] = [];
  const paddleGeo = track(new THREE.BoxGeometry(19, 3.0, isM3Improved ? 29 : 26));
  const paddleLipGeo = isM3Improved ? track(new THREE.BoxGeometry(19, 8.0, 2.6)) : null;
  const paddleClampGeo = isM3Improved ? track(new THREE.BoxGeometry(9.0, 6.5, 4.5)) : null;
  const paddleMat = matPaddle;
  for (let i = 0; i < activePaddleOffsets.length; i++) {
    const holder = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.1, 0.1)), paddleMat);
    holder.visible = true;
    const wingL = new THREE.Mesh(paddleGeo, paddleMat);
    wingL.position.set(17.5, isM3Improved ? -2.2 : 0, isM3Improved ? 16 : 14);
    if (isM3Improved) wingL.rotation.x = 0.068;
    const wingR = new THREE.Mesh(paddleGeo, paddleMat);
    wingR.position.set(-17.5, isM3Improved ? -2.2 : 0, isM3Improved ? 16 : 14);
    if (isM3Improved) wingR.rotation.x = 0.068;
    holder.add(wingL, wingR);
    if (isM3Improved && paddleLipGeo && paddleClampGeo) {
      // Môi chặn đầu cánh chữ L giữ bóng + má kẹp bám mặt răng ngoài GT2 KHÔNG cắt lõi sợi!
      for (const sx of [-1, 1] as const) {
        const lip = new THREE.Mesh(paddleLipGeo, paddleMat);
        lip.position.set(sx * 17.5, 0.8, 30.8);
        lip.rotation.x = -0.15;
        holder.add(lip);
        const clamp = new THREE.Mesh(paddleClampGeo, matAlu);
        clamp.position.set(sx * 27.0, 0, 2.8);
        clamp.name = `f1_paddle_clamp_${sx > 0 ? 'l' : 'r'}_${i}`;
        holder.add(clamp);
      }
    }
    holder.name = `f1_paddle_${i}`;
    gElev.add(holder);
    paddles.push(holder);
  }

  // Lưỡi lược, cầu chuyển & vách hứng trên đỉnh (khớp theo upperDropY!)
  if (!isM3Improved) {
    const bridgeMidY = (cfg.crestY + cfg.bridgeEndY) / 2 - F1_SPEC.ballRadius - 2.15;
    addBox(gElev, 13, 2.5, 22, F1_SPEC.laneX, bridgeMidY + 0.7, 48, matBrass, 'f1_crest_comb').rotation.x = -cfg.bridgeSlopeRad;
    addBox(gElev, 50, 2.5, 34, F1_SPEC.laneX, bridgeMidY, 44, matTrough, 'f1_crest_bridge').rotation.x = -cfg.bridgeSlopeRad;
    trackM3Cover(addBox(gElev, 52, 62, 3.0, F1_SPEC.laneX, 369 + cfg.upperDropY, cfg.bshiZ + 58, matGuide, 'f1_crest_catch_wall'));
  } else {
    // Cầu đỉnh 2 đoạn tiếp tuyến không bậc hụt (Z=57→44→28) + lược tách quả 13 mm lọt khe 16 mm
    const cY0 = cfg.crestY - F1_SPEC.ballRadius;
    const cYm = 321.1;
    const cY1 = cfg.bridgeEndY - F1_SPEC.ballRadius;
    const s1 = Math.atan2(cY0 - cYm, 13);
    const s2 = Math.atan2(cYm - cY1, 16);
    addBox(gElev, 13, 2.5, Math.hypot(13, cY0 - cYm), F1_SPEC.laneX, (cY0 + cYm) / 2 - 1.25, 50.5, matBrass, 'f1_crest_comb_1').rotation.x = -s1;
    addBox(gElev, 50, 2.5, Math.hypot(16, cYm - cY1), F1_SPEC.laneX, (cYm + cY1) / 2 - 1.25, 36, matTrough, 'f1_crest_bridge_2').rotation.x = -s2;
    // Mui cong đỉnh (crest hood) QA4 dựng 1-đối-1 từ getCrestHoodSegmentsZY() thay cho vách phẳng!
    const hoodSegs = getCrestHoodSegmentsZY(14);
    const matHood = track(
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.25,
        metalness: 0.2,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
      })
    );
    for (const hs of hoodSegs) {
      const len = Math.hypot(hs.z1 - hs.z0, hs.y1 - hs.y0);
      const midZ = (hs.z0 + hs.z1) / 2;
      const midY = (hs.y0 + hs.y1) / 2;
      const ang = Math.atan2(hs.y1 - hs.y0, hs.z1 - hs.z0);
      const segM = addBox(
        gElev,
        M3_QA4_CONST.hoodWidthX,
        hs.halfThick * 2,
        len + 0.6,
        F1_SPEC.laneX,
        midY,
        midZ,
        matHood,
        `f1_${hs.id}`
      );
      segM.rotation.x = -ang;
      trackM3Cover(segM);
    }
  }

  // M3 · Gá TT 1:90 thực đặt lệch tại X=28, Y=48, Z=0 (thân hướng -Z, rõ M1/M2/M4 & pin)
  const m3Res = createTT90MotorWithMount('M3', -1, mountMats, {
    withOuterBearingSpan: 24,
    withInnerBearing: true,
    includeBeltFlange: true,
    includeTensioner: true,
    extraBaseDropY: 22,
    bodyDirZ: -1,
  });
  m3Res.group.position.set(28, cfg.bsloY, cfg.bsloZ);
  m3Res.disposables.forEach(track);
  robotGroup.add(m3Res.group);

  // =========================================================================
  // TRUYỀN ĐỘNG RULO TRƯỚC Ø60 (X = -83.5, NGOÀI ỐNG MÚT 160 mm):
  // - Cặp bánh răng đảo chiều 1:1 (2 × 20T module 1, C_g = 20.0 mm):
  //     BSLO quay -ω_x (nhánh thang trước đi lên +Y) -> trục trung gian quay +ω_x
  //     -> đai kín KHÔNG chéo GT2-290 (16T -> 40T, C = 116.747 mm) quay rulo Ø60 +ω_x (đáy quét -Z vào miệng!)
  // - Khi rulo nhún +6 mm: ΔL chỉ +0.206 mm (giảm 11× so với +2.249 mm từ BSLO!), bù bằng puly căng lò xo.
  // =========================================================================
  const drvX = -83.5;
  const revY = 67.92;
  const revZ = -1.74;
  // Gối đỡ trục trung gian đảo chiều gắn xuống vách thang phải
  addBox(gElev, 6.0, 44, 18, drvX - 5.5, 58, -1, matFrame, 'f1_rev_gear_bracket');
  const revAxle = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.5, 18, 12)), matSteel);
  revAxle.rotation.z = Math.PI / 2;
  revAxle.position.set(drvX - 1.5, revY, revZ);
  revAxle.name = 'f1_rev_shaft_5mm';
  gElev.add(revAxle);

  // Bánh răng trụ 20T module 1 trên trục BSLO (-ω_x) & trên trục đảo chiều (+ω_x)
  const makeSpurGear20 = (gy: number, gz: number, name: string, mat: THREE.Material) => {
    const gg = new THREE.Mesh(track(new THREE.CylinderGeometry(10.0, 10.0, 5.0, 20)), mat);
    gg.rotation.z = Math.PI / 2;
    gg.position.set(drvX + 6.0, gy, gz);
    gg.name = name;
    // Khắc gân/mốc nhận biết chiều quay rõ ràng trên bánh răng
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(5.4, 18.0, 2.2)), matDarkGear(matFrame));
    gg.add(stripe);
    gElev.add(gg);
    return gg;
  };
  const matDarkGear = (m: THREE.Material) => m;
  const intakeGearDrive = makeSpurGear20(cfg.bsloY, cfg.bsloZ, 'f1_rev_gear_bslo_20t', matSteel);
  const intakeGearRev = makeSpurGear20(revY, revZ, 'f1_rev_gear_top_20t', matBrass);

  // Puly 16T (r = 5.093 mm) trên trục đảo chiều (+ω_x) tại X = -83.5
  const r16 = 16 / Math.PI;
  const r40 = 40 / Math.PI;
  const intakePulley16 = new THREE.Mesh(
    track(new THREE.CylinderGeometry(r16, r16, 7.0, 20)),
    matBrass
  );
  intakePulley16.rotation.z = Math.PI / 2;
  intakePulley16.position.set(drvX, revY, revZ);
  intakePulley16.name = 'f1_intake_pulley_16t';
  gElev.add(intakePulley16);
  for (const fx of [drvX - 4.0, drvX + 4.0] as const) {
    const fl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(r16 + 2.4, r16 + 2.4, 1.0, 18)),
      matAlu
    );
    fl.rotation.z = Math.PI / 2;
    fl.position.set(fx, revY, revZ);
    gElev.add(fl);
  }

  // Dây đai kín GT2-290 (16T -> 40T, C = 116.747 mm) đúng chiều KHÔNG chéo
  const intakeDriveBelt = createAsymBeltMesh(
    revY,
    revZ,
    r16,
    frontRollerBaseY,
    frontRollerBaseZ,
    r40,
    6.0,
    1.5,
    matBelt
  );
  intakeDriveBelt.position.x = drvX;
  intakeDriveBelt.name = 'f1_intake_drive_belt_290';
  gElev.add(intakeDriveBelt);

  // Puly tăng đai lò xo bù hành trình nhún 6 mm của rulo trước Ø60 (nhấn nhánh dưới dây GT2-290)
  const intakeTensionerArm = new THREE.Group();
  intakeTensionerArm.name = 'f1_intake_tensioner_arm';
  intakeTensionerArm.position.set(drvX, 55.5, 52);
  addBox(intakeTensionerArm, 4.0, 14, 18, 0, -5, -8, matAlu, 'f1_tensioner_pivot_arm');
  const tensIdler = new THREE.Mesh(
    track(new THREE.CylinderGeometry(6.0, 6.0, 7.0, 18)),
    matBrass
  );
  tensIdler.rotation.z = Math.PI / 2;
  tensIdler.position.set(0, -1.5, 4);
  tensIdler.name = 'f1_intake_tensioner_idler';
  intakeTensionerArm.add(tensIdler);
  const tensSpring = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.8, 2.8, 12.0, 10)),
    matRedLock
  );
  tensSpring.position.set(0, -11.5, 4);
  tensSpring.name = 'f1_intake_tensioner_spring';
  intakeTensionerArm.add(tensSpring);
  gElev.add(intakeTensionerArm);

  // =========================================================================
  // 4. MÁNG U MỘT LÀN DỐC 9° (R60, lòng 44, thành 1.5×30) + S3 (1×MG90S) + S1 (MG996R)
  // =========================================================================
  const gU = new THREE.Group();
  gU.name = 'f1_u_trough_group';
  robotGroup.add(gU);

  const uPts = [];
  for (let i = 0; i <= 110; i++) {
    uPts.push(evalUTrackForVariant((i / 110) * F1_SPEC.uHorizLen, variant));
  }
  const uGeo = track(
    createContinuousChannelGeometry(
      uPts,
      F1_SPEC.uInnerW,
      F1_SPEC.uWallThick,
      F1_SPEC.uWallHeight,
      F1_SPEC.uFloorThick,
      F1_SPEC.ballRadius
    )
  );
  const uMesh = new THREE.Mesh(uGeo, matTrough);
  uMesh.name = 'f1_u_trough_channel';
  uMesh.castShadow = true;
  uMesh.receiveShadow = true;
  gU.add(uMesh);

  // Chân cột chịu lực đỡ máng U xuống khung chassis
  const uP1 = evalUTrackForVariant(40, variant);
  addStrut(gU, [uP1.x - 24, 62, uP1.z], [uP1.x - 24, uP1.y - 23, uP1.z], 5.0, matAlu, 'f1_u_post_1');
  const uP2 = evalUTrackForVariant(190, variant);
  addStrut(gU, [uP2.x + 26, 62, uP2.z], [uP2.x + 26, uP2.y - 23, uP2.z], 5.0, matAlu, 'f1_u_post_2');
  const uP3 = evalUTrackForVariant(340, variant);
  addStrut(gU, [uP3.x + 22, 62, uP3.z], [uP3.x + 22, uP3.y - 23, uP3.z], 5.0, matAlu, 'f1_u_post_3');

  // S3 · MỘT CON SERVO MG90S DUY NHẤT (chặn kép +40° ↔ −40°), có rãnh tinh chỉnh ±3 mm trên giá chữ L
  const s3PivotY = cfg.s3PivotY + F1_S3_ROCKER_BASE.pivotYOffset;
  const s3Mount = createMG90SWithMount('S3', 1, mountMats, { adjustableSlots: true });
  s3Mount.group.position.set(74, s3PivotY, F1_S3_ROCKER_BASE.pivotZ);
  s3Mount.disposables.forEach(track);
  robotGroup.add(s3Mount.group);

  // Tay đòn bập bênh S3 tối ưu (khe chốt sau ≥1.85 mm, chốt trước ≥2.02 mm ở CẢ hai vị trí khóa!)
  const s3Rocker = new THREE.Group();
  s3Rocker.name = 'f1_s3_rocker';
  s3Rocker.position.set(F1_S3_ROCKER_BASE.pivotX, s3PivotY, F1_S3_ROCKER_BASE.pivotZ);
  const s3Axle = new THREE.Mesh(track(new THREE.CylinderGeometry(2.6, 2.6, 36, 14)), matSteel);
  s3Axle.rotation.z = Math.PI / 2;
  s3Axle.position.set(-12, 0, 0);
  s3Rocker.add(s3Axle);
  const activeRearArmZ = m3Variant === 'improved' ? -16.5 : F1_S3_ROCKER_BASE.rearArmZ;
  addStrut(s3Rocker, [-14, 0, 0], [-14, F1_S3_ROCKER_BASE.armDy, activeRearArmZ], 4.0, matAlu, 'f1_s3_arm_rear');
  const rearPin = new THREE.Mesh(track(new THREE.CylinderGeometry(2.0, 2.0, 34, 14)), matPaddle);
  rearPin.rotation.z = Math.PI / 2;
  rearPin.position.set(0, F1_S3_ROCKER_BASE.armDy, activeRearArmZ);
  rearPin.name = 'f1_s3_rear_pin';
  s3Rocker.add(rearPin);
  addStrut(s3Rocker, [-14, 0, 0], [-14, F1_S3_ROCKER_BASE.armDy, F1_S3_ROCKER_BASE.frontArmZ], 4.0, matAlu, 'f1_s3_arm_front');
  const frontPin = new THREE.Mesh(track(new THREE.CylinderGeometry(2.0, 2.0, 34, 14)), matRedLock);
  frontPin.rotation.z = Math.PI / 2;
  frontPin.position.set(0, F1_S3_ROCKER_BASE.armDy, F1_S3_ROCKER_BASE.frontArmZ);
  frontPin.name = 'f1_s3_front_pin';
  s3Rocker.add(frontPin);
  robotGroup.add(s3Rocker);

  // S1 · SERVO MG996R GẬP MÁNG XẢ (lắp mặt trong X=72 hướng +X, hạ theo upperDropY -> maxX ≤ 126 mm!)
  const s1PivotY = cfg.s1PivotY;
  const s1Mount = createMG996RWithMount('S1', 1, mountMats, { withOppositeSupport: false });
  s1Mount.group.position.set(72, s1PivotY, 114);
  s1Mount.disposables.forEach(track);
  robotGroup.add(s1Mount.group);
  addBox(gU, 4.0, 26, 16, 124, s1PivotY, 114, matFrame, 'f1_s1_opp_bearing');

  // Máng xả S1 nghiêng từ (100, s1PivotY, 114) xuống (100, cfg.chuteEndFloorY, 232)
  const s1Chute = new THREE.Group();
  s1Chute.name = 'f1_s1_chute';
  s1Chute.position.set(100, s1PivotY, 114);
  const chDz = F1_SPEC.chuteEndZ - 114;
  const chDy = cfg.chuteEndFloorY - s1PivotY;
  const chLen = Math.hypot(chDz, chDy);
  const chSlope = Math.atan2(-chDy, chDz);
  const chInner = new THREE.Group();
  chInner.rotation.x = chSlope;
  if (m3Variant === 'improved') {
    // M3 Cải tiến (QA3): nửa trên s∈[0,72] giữ nguyên lòng 44mm né gối S1; nửa dưới có cặp ray nghiêng +10° cố định đồng bộ OBB 3D
    const s0 = M3_IMP_S1_RAIL_SPEC.yawStartS;
    const lLen = chLen - s0;
    const rad = (M3_IMP_S1_RAIL_SPEC.yawDeg * Math.PI) / 180;
    const cs = Math.cos(rad);
    const xShiftTotal = lLen * Math.tan(rad);
    const xShiftHalf = xShiftTotal / 2;
    const xExtraFloor = xShiftTotal + 12;
    const sU = s0 / 2;
    const sL = s0 + lLen / 2;
    const railLen = lLen / cs;
    const matS1Rail = track(
      new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        roughness: 0.42,
        metalness: 0.25,
      })
    );
    addBox(chInner, 44, 2.5, s0, 0, -1.25, sU, matChute, 'f1_chute_floor_upper');
    addBox(chInner, 44 + xExtraFloor, 2.5, lLen, xExtraFloor / 2, -1.25, sL, matChute, 'f1_chute_floor_lower');
    addBox(chInner, 2.0, 26, s0, -23, 12, sU, matChute, 'f1_chute_wall_r_upper');
    addBox(chInner, 2.0, 26, s0, 23, 12, sU, matChute, 'f1_chute_wall_l_upper');
    const railR = new THREE.Mesh(
      track(new THREE.BoxGeometry(M3_IMP_S1_RAIL_SPEC.wallThickMm, M3_IMP_S1_RAIL_SPEC.wallHeightMm, railLen)),
      matS1Rail
    );
    railR.name = 'f1_chute_rail_r_10deg';
    railR.position.set(M3_IMP_S1_RAIL_SPEC.rightRailX0 + xShiftHalf, 12, sL);
    railR.rotation.y = rad;
    railR.castShadow = true;
    railR.receiveShadow = true;
    chInner.add(railR);
    const railL = new THREE.Mesh(
      track(new THREE.BoxGeometry(M3_IMP_S1_RAIL_SPEC.wallThickMm, M3_IMP_S1_RAIL_SPEC.wallHeightMm, railLen)),
      matS1Rail
    );
    railL.name = 'f1_chute_rail_l_10deg';
    railL.position.set(M3_IMP_S1_RAIL_SPEC.leftRailX0 + xShiftHalf, 12, sL);
    railL.rotation.y = rad;
    railL.castShadow = true;
    railL.receiveShadow = true;
    chInner.add(railL);
  } else {
    addBox(chInner, 44, 2.5, chLen, 0, -1.25, chLen / 2, matChute, 'f1_chute_floor');
    addBox(chInner, 2.0, 26, chLen, -23, 12, chLen / 2, matChute, 'f1_chute_wall_r');
    addBox(chInner, 2.0, 26, chLen, 23, 12, chLen / 2, matChute, 'f1_chute_wall_l');
  }
  s1Chute.add(chInner);
  robotGroup.add(s1Chute);

  // =========================================================================
  // 5. BA GÁ NÂNG CẤP CHO CỤM CỜ & CỤM TỜI TRÊN KHUNG V22 (S4, S2, M4, S5)
  // =========================================================================
  // S4 · MG996R tay cờ (có trục đỡ riêng) — gắn cột X=-104 Y=258 Z=-10
  const s4Mount = createMG996RWithMount('S4', -1, mountMats, { withOppositeSupport: true });
  s4Mount.group.position.set(-88, 258.07, -10);
  s4Mount.disposables.forEach(track);
  robotGroup.add(s4Mount.group);

  // S2 · MG90S kẹp cờ — gắn đầu tay cờ khi thu gọn (X=-104, Y=120, Z=-4)
  const s2Mount = createMG90SWithMount('S2', -1, mountMats);
  s2Mount.group.position.set(-86, 122, -4);
  s2Mount.disposables.forEach(track);
  robotGroup.add(s2Mount.group);

  // =========================================================================
  // M4 · TỜI LEO HAI CẤP BÁNH RĂNG m=0.8, α=20° (8:1)
  // - Mặc định [B]: thép 16T → POM 48T × thép 18T → POM 48T (C1=25.60, C2=26.40, ODmax Ø40.0)
  // - Đối chứng [A]: thép 18T → POM 54T × thép 18T → POM 48T (C1=28.80, C2=26.40, ODmax Ø44.8)
  // - Hai mặt phẳng riêng X=28 (Cấp 2 [25..31]) & X=36 (Cấp 1 [33..39]), khe dọc +2.0 mm!
  // - Tách riêng moay-ơ + vít trí M3 trên từng bánh răng & canh pha răng ăn khớp đỉnh–rãnh!
  // - Khung 2 gối đứng chịu lực X=±48 (nhịp thực 96 mm), tang R15 X=-23, cóc kép 18T lệch 10°
  // =========================================================================
  const gWinch = new THREE.Group();
  gWinch.name = 'f1_m4_winch_group';
  robotGroup.add(gWinch);

  const { drY, drZ, midY, midZ, motY, motZ, z1Drive, z1Driven, z2Drive, z2Driven } = m4Layout;

  // 2 gối đứng chịu lực kéo thẳng xuống sàn đáy deckRear (Y=11..145)
  // X = ±48 (bề dày 6 -> [-51,-45] và [45,51]): hở PCB (±43) đúng +2.0 mm mỗi bên!
  addBox(gWinch, 6, 134, 34, -48, 78, -94, matFrame, 'f1_m4_post_right');
  addBox(gWinch, 6, 134, 62, 48, 78, -73, matFrame, 'f1_m4_post_left');
  // Thanh giằng ngang trên đỉnh hai gối tời (né cột leo Z=-113..-135 và bánh răng 48T Z≤-76)
  addBox(gWinch, 102, 8, 12, 0, 149, -68, matAlu, 'f1_m4_top_bridge');
  // Thanh khóa cơ an toàn ngay trên bánh cóc
  addBox(gWinch, 10, 8, 22, 18, 150, -96, matRedLock, 'f1_m4_mech_lock_bar');

  // Trục tang Ø5 mm & 2 gối bi có vòng chặn dọc
  const drumShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.5, 103, 14)), matSteel);
  drumShaft.rotation.z = Math.PI / 2;
  drumShaft.position.set(0.5, drY, drZ);
  drumShaft.name = 'f1_m4_drum_shaft_5mm';
  gWinch.add(drumShaft);
  for (const bx of [-48, 48] as const) {
    const brg = new THREE.Mesh(track(new THREE.CylinderGeometry(6.5, 6.5, 7.2, 18)), matBearing);
    brg.rotation.z = Math.PI / 2;
    brg.position.set(bx, drY, drZ);
    gWinch.add(brg);
  }

  // Tang rãnh Ø30 (R15) rộng lòng 16 mm, vành R20 tại X=-23 (vành phải -13.3 -> hở cột leo -11 đúng +2.3 mm; cáp X=-20 nằm gọn giữa tang!)
  const winchDrum = new THREE.Group();
  winchDrum.name = 'f1_m4_drum';
  winchDrum.position.set(-23, drY, drZ);
  const drumCore = new THREE.Mesh(track(new THREE.CylinderGeometry(15.0, 15.0, 16.0, 28)), matBrass);
  drumCore.rotation.z = Math.PI / 2;
  winchDrum.add(drumCore);
  for (const fx of [-8.8, 8.8] as const) {
    const fl = new THREE.Mesh(track(new THREE.CylinderGeometry(20.0, 20.0, 1.8, 28)), matAlu);
    fl.rotation.z = Math.PI / 2;
    fl.position.x = fx;
    winchDrum.add(fl);
  }
  // Vòng dây cáp quấn lớp 1 trên tang (5.3 vòng Ø1.2 mm)
  for (let i = 0; i < 6; i++) {
    const coil = new THREE.Mesh(
      track(new THREE.TorusGeometry(15.6, 0.6, 6, 28)),
      matTire
    );
    coil.rotation.y = Math.PI / 2;
    coil.position.x = -3.8 + i * 1.4;
    winchDrum.add(coil);
  }
  gWinch.add(winchDrum);

  // Bánh cóc 18T + 2 chốt lệch pha 1/2 bước răng (36 vị trí khóa hiệu dụng!)
  const winchRatchet18 = createSpurGearMesh(18, 1.0, 5.0, 2.5, matSteel);
  track(winchRatchet18.geometry);
  winchRatchet18.position.set(18, drY, drZ);
  winchRatchet18.name = 'f1_m4_ratchet_18t';
  gWinch.add(winchRatchet18);
  const legacyPawlA = addBox(gWinch, 5, 14, 8, 18, drY + 19, drZ - 9, matRedLock, 'f1_m4_pawl_a');
  const legacyPawlB = addBox(gWinch, 5, 14, 8, 18, drY + 18, drZ + 9, matRedLock, 'f1_m4_pawl_b');

  // Trục trung gian Ø5 (X=22..51) & ổ bi tại gối trái X=+48
  const midShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.5, 29, 14)), matSteel);
  midShaft.rotation.z = Math.PI / 2;
  midShaft.position.set(36.5, midY, midZ);
  midShaft.name = 'f1_m4_mid_shaft_5mm';
  gWinch.add(midShaft);
  const midBrg = new THREE.Mesh(track(new THREE.CylinderGeometry(6.5, 6.5, 7.2, 18)), matBearing);
  midBrg.rotation.z = Math.PI / 2;
  midBrg.position.set(48, midY, midZ);
  gWinch.add(midBrg);

  // Helper gắn moay-ơ rời + vít trí M3 vào từng bánh răng (không xuyên khe dọc / không đụng gối)
  const attachGearHub = (
    gearMesh: THREE.Mesh,
    mat: THREE.Material,
    hubOuterR: number,
    hubLen: number,
    sideSign: 1 | -1
  ) => {
    const hub = new THREE.Mesh(
      track(new THREE.CylinderGeometry(hubOuterR, hubOuterR, hubLen, 18)),
      mat
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = sideSign * (3.0 + hubLen / 2);
    gearMesh.add(hub);
    const setScrew = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.15, 1.15, 2.4, 8)),
      matTire
    );
    setScrew.position.set(sideSign * (3.0 + hubLen / 2), hubOuterR - 0.6, 0);
    gearMesh.add(setScrew);
  };

  // Canh pha ăn khớp chính xác cho createSpurGearMesh (xoay +π/2 quanh Y: +x -> -z, +y -> +y)
  // Tip center: 0.375*(2π/z); Valley center: 0.875*(2π/z).
  const meshPhasePair = (
    y1: number,
    z1Pos: number,
    z1Teeth: number,
    y2: number,
    z2Pos: number,
    z2Teeth: number
  ) => {
    const phi = Math.atan2(y2 - y1, -(z2Pos - z1Pos));
    return {
      rx1: phi - 0.375 * ((Math.PI * 2) / z1Teeth),
      rx2: phi + Math.PI - 0.875 * ((Math.PI * 2) / z2Teeth),
    };
  };

  // Bánh răng Cấp 2 (X=+28, b=6 → [25, 31], m=0.8, α=20°): Thép 18T dẫn -> POM 48T bị dẫn (trục tang)
  const s2Phase = meshPhasePair(midY, midZ, z2Drive, drY, drZ, z2Driven);
  const winchGearStage2Driven = createSpurGearMesh(z2Driven, 0.8, 6.0, 2.5, matPOM);
  track(winchGearStage2Driven.geometry);
  winchGearStage2Driven.position.set(28, drY, drZ);
  winchGearStage2Driven.rotation.x = s2Phase.rx2;
  winchGearStage2Driven.name = 'f1_m4_gear_48t';
  attachGearHub(winchGearStage2Driven, matPOM, 6.0, 4.0, -1); // [21, 25] hở cóc X=20.5 (+0.5 mm)
  gWinch.add(winchGearStage2Driven);

  const winchGearStage2Drive = createSpurGearMesh(z2Drive, 0.8, 6.0, 2.5, matSteel);
  track(winchGearStage2Drive.geometry);
  winchGearStage2Drive.position.set(28, midY, midZ);
  winchGearStage2Drive.rotation.x = s2Phase.rx1;
  winchGearStage2Drive.name = 'f1_m4_gear_18t_s2';
  attachGearHub(winchGearStage2Drive, matSteel, 5.0, 4.5, -1); // [20.5, 25]
  gWinch.add(winchGearStage2Drive);

  // Bánh răng Cấp 1 (X=+36, b=6 → [33, 39], khe dọc +2.0 mm với Cấp 2, m=0.8, α=20°):
  // [B]: Thép 16T -> POM 48T (ODmax Ø40.0) | [A]: Thép 18T -> POM 54T (ODmax Ø44.8)
  const s1Phase = meshPhasePair(motY, motZ, z1Drive, midY, midZ, z1Driven);
  const winchGearStage1Driven = createSpurGearMesh(z1Driven, 0.8, 6.0, 2.5, matPOM);
  track(winchGearStage1Driven.geometry);
  winchGearStage1Driven.position.set(36, midY, midZ);
  winchGearStage1Driven.rotation.x = s1Phase.rx2;
  winchGearStage1Driven.name = m4Config === 'B' ? 'f1_m4_gear_48t_s1' : 'f1_m4_gear_54t';
  attachGearHub(winchGearStage1Driven, matPOM, 6.0, 4.0, 1); // [39, 43] hở post_left X=45 (+2.0 mm)
  gWinch.add(winchGearStage1Driven);

  const winchGearStage1Drive = createSpurGearMesh(z1Drive, 0.8, 6.0, 2.5, matSteel);
  track(winchGearStage1Drive.geometry);
  winchGearStage1Drive.position.set(36, motY, motZ);
  winchGearStage1Drive.rotation.x = s1Phase.rx1;
  winchGearStage1Drive.name = m4Config === 'B' ? 'f1_m4_gear_16t_s1' : 'f1_m4_gear_18t_s1';
  attachGearHub(winchGearStage1Drive, matSteel, 5.0, 4.5, 1); // [39, 43.5] hở post_left X=45 (+1.5 mm)
  gWinch.add(winchGearStage1Drive);

  // Trục nối motor M4 (X=33..56) đi xuyên qua gối f1_m4_post_left tại X=+48 kèm ổ bi Ø5
  const motExtShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(2.5, 2.5, 23, 14)), matSteel);
  motExtShaft.rotation.z = Math.PI / 2;
  motExtShaft.position.set(44.5, motY, motZ);
  motExtShaft.name = 'f1_m4_input_shaft_5mm';
  gWinch.add(motExtShaft);
  const motBrg = new THREE.Mesh(track(new THREE.CylinderGeometry(6.5, 6.5, 7.2, 18)), matBearing);
  motBrg.rotation.z = Math.PI / 2;
  motBrg.position.set(48, motY, motZ);
  motBrg.name = 'f1_m4_input_bearing';
  gWinch.add(motBrg);

  // M4 · TT 1:90 đặt bên phải (X=+78, Y=104, Z=motZ), outDirX=-1 hướng vào bánh dẫn Cấp 1, thân hướng -Z né bánh & M1!
  const m4Mount = createTT90MotorWithMount('M4', -1, mountMats, {
    withOuterBearingSpan: 11.5,
    withInnerBearing: false,
    extraBaseDropY: 0,
    bodyDirZ: -1,
  });
  m4Mount.group.position.set(78, motY, motZ);
  m4Mount.disposables.forEach(track);
  robotGroup.add(m4Mount.group);

  // Thanh đỡ gá M4 nối cứng xuống dầm biên/sàn tại X=78 (theo motZ của cấu hình B/A)
  addBox(gWinch, 16, 26, 12, 78, 79, motZ - 18, matFrame, 'f1_m4_cradle_riser');

  // =========================================================================
  // CÁP TỜI LỢI LỰC 2:1 THẬT + GIÁ NEO CHẾT BẮT ÁP MẶT (KHÔNG XUYÊN KẸP!):
  // - Khối neo chết (f1_m4_dead_anchor): (-20, 152, -108), X∈[-25,-15], Y∈[147,157], Z∈[-114,-102]
  // - Tay ngang áp mặt (f1_m4_dead_anchor_arm): X∈[-45,-25] (chạm đúng mặt trong post_right X=-45, 0 mm xuyên!)
  // - Bản mã áp mặt (f1_m4_dead_anchor_flange): X∈[-45,-42.5] + 2 đầu vít M3 mặt ngoài X=-51.75
  // - Puly móc đi cùng ống TRONG (Y = 428 + mastExtMm, Z = -106, R=10 mm)
  // =========================================================================
  addBox(gWinch, 10, 10, 12, -20, 152, -108, matRedLock, 'f1_m4_dead_anchor');
  addBox(gWinch, 17.5, 5, 8, -33.75, 152, -108, matAlu, 'f1_m4_dead_anchor_arm');
  addBox(gWinch, 2.5, 18.5, 12, -43.75, 145.25, -105, matAlu, 'f1_m4_dead_anchor_flange');
  for (const by of [138.5, 142.5] as const) {
    const bolt = new THREE.Mesh(track(new THREE.CylinderGeometry(1.9, 1.9, 1.5, 6)), matSteel);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(-51.75, by, -105);
    bolt.name = by < 140 ? 'f1_m4_anchor_bolt_lo' : 'f1_m4_anchor_bolt_hi';
    gWinch.add(bolt);
  }
  const unitY = new THREE.Vector3(0, 1, 0);
  const unitCableGeo = track(new THREE.CylinderGeometry(0.95, 0.95, 1, 8));
  const cabDeadToHook = new THREE.Mesh(unitCableGeo, matTire);
  cabDeadToHook.name = 'f1_m4_cable_dead_to_hook';
  const cabHookToDrum = new THREE.Mesh(unitCableGeo, matTire);
  cabHookToDrum.name = 'f1_m4_cable_hook_to_drum';
  gWinch.add(cabDeadToHook, cabHookToDrum);
  const orientCableSeg = (mesh: THREE.Mesh, pA: THREE.Vector3, pB: THREE.Vector3) => {
    const dir = pB.clone().sub(pA);
    const len = Math.max(1, dir.length());
    mesh.scale.set(1, len, 1);
    mesh.position.copy(pA).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(unitY, dir.normalize());
  };
  const updateWinchCable = (mastExtMm: number) => {
    const pulleyY = 428 + Math.max(0, Math.min(260, mastExtMm));
    // Nhánh 1 (neo chết -> tiếp tuyến sau puly móc R=9.6 trên ống trong)
    orientCableSeg(
      cabDeadToHook,
      new THREE.Vector3(-20, 152, -108),
      new THREE.Vector3(-20, pulleyY, -106 - 9.6)
    );
    // Nhánh 2 (tiếp tuyến trước puly móc -> tiếp tuyến đỉnh tang trên xe)
    orientCableSeg(
      cabHookToDrum,
      new THREE.Vector3(-20, pulleyY, -106 + 9.6),
      new THREE.Vector3(-20, drY + 15.6, drZ)
    );
  };
  updateWinchCable(0);

  // S5 · MG996R nhả cóc an toàn (khóa cơ mặc định khi mất điện; CHỈ nhả khi dỡ tải độc lập!)
  const s5Mount = createMG996RWithMount('S5', -1, mountMats, { withOppositeSupport: false });
  s5Mount.group.position.set(66, 146, -68);
  s5Mount.disposables.forEach(track);
  robotGroup.add(s5Mount.group);
  // Thanh kéo liên kết S5 -> chốt cóc kép tại X=+18, Y=146, Z=-92
  addStrut(gWinch, [60, 146, -68], [18, 146, -92], 2.5, matSteel, 'f1_s5_release_linkage');

  // =========================================================================
  // 5B. CỤM QA5 ĐU XÀ (tách riêng, ẨN MẶC ĐỊNH để giữ nguyên M4 cũ & QA4!)
  // - Tang rỗng có rãnh Ø24 (R_core=12, lỗ rỗng Ø18, rộng 16, bước 1.32, 10 vòng gồm 3 vòng chết)
  // - 2 lẫy thép cóc kép lệch pha 10° quanh chốt Ø4 mm, thường đóng, S5 chỉ nhả khi M4 đỡ tải
  // - Cột ống lồng nhôm 22×22×1.2 L400 + 15×15×1.5 L410 + má trượt POM + lò xo trợ duỗi
  // - Cánh tay móc vươn căn thẳng CoG (KHÔNG đối trọng!) + móc đôi tự khép + xà ngang Y=650
  // - Cáp 2:1 tiếp tuyến THẬT qua puly R=9.6 về tiếp tuyến tang R_eff=12.6 (0 xuyên lõi)
  // =========================================================================
  const qa5Design = computeQa5BomAndDesign('sq30');
  const qa5Group = new THREE.Group();
  qa5Group.name = 'qa5_climb_group';
  qa5Group.visible = false;
  robotGroup.add(qa5Group);

  const qa5BarGroup = new THREE.Group();
  qa5BarGroup.name = 'qa5_bar_rig_group';
  qa5BarGroup.visible = false;

  const matQa5AluLight = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.34, metalness: 0.72 }));
  const matQa5DeadCoil = track(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48, metalness: 0.35 }));
  const matQa5Bar = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.8 }));
  const matQa5Hook = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.42 }));
  const matQa5Spring = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.78 }));

  // Tang rỗng Ø24 rộng 16 mm có 10 rãnh bước 1.32 mm (3 vòng chết giữ dây màu xanh đậm!)
  const qa5Drum = new THREE.Group();
  qa5Drum.name = 'qa5_hollow_drum_24';
  qa5Drum.position.set(QA5_SPEC.drumCenterX, drY, drZ);
  const qa5DrumOuter = new THREE.Mesh(
    track(new THREE.CylinderGeometry(QA5_SPEC.drumCoreRadiusMm, QA5_SPEC.drumCoreRadiusMm, QA5_SPEC.drumWidthMm, 32, 1, true)),
    matBrass
  );
  qa5DrumOuter.rotation.z = Math.PI / 2;
  qa5Drum.add(qa5DrumOuter);
  const qa5DrumBore = new THREE.Mesh(
    track(new THREE.CylinderGeometry(QA5_SPEC.drumInnerBoreDiaMm / 2, QA5_SPEC.drumInnerBoreDiaMm / 2, QA5_SPEC.drumWidthMm + 0.4, 24, 1, true)),
    matFrame
  );
  qa5DrumBore.rotation.z = Math.PI / 2;
  qa5Drum.add(qa5DrumBore);
  for (const fx of [-8.8, 8.8] as const) {
    const flRing = new THREE.Mesh(
      track(new THREE.RingGeometry(QA5_SPEC.drumInnerBoreDiaMm / 2, QA5_SPEC.drumFlangeRadiusMm, 28)),
      matAlu
    );
    flRing.rotation.y = Math.PI / 2;
    flRing.position.x = fx;
    flRing.material = track((matAlu as THREE.MeshStandardMaterial).clone());
    (flRing.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    qa5Drum.add(flRing);
    const flRim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(QA5_SPEC.drumFlangeRadiusMm, QA5_SPEC.drumFlangeRadiusMm, 1.4, 28)),
      matAlu
    );
    flRim.rotation.z = Math.PI / 2;
    flRim.position.x = fx + (fx > 0 ? 0.2 : -0.2);
    qa5Drum.add(flRim);
  }
  const grooveStartX = -((QA5_SPEC.totalTurns - 1) * QA5_SPEC.groovePitchMm) / 2;
  for (let i = 0; i < QA5_SPEC.totalTurns; i++) {
    const isDead = i < QA5_SPEC.deadTurns;
    const coil = new THREE.Mesh(
      track(new THREE.TorusGeometry(QA5_SPEC.drumEffectiveRadiusMm, QA5_SPEC.cableDiaMm / 2, 7, 30)),
      isDead ? matQa5DeadCoil : matTire
    );
    coil.rotation.y = Math.PI / 2;
    coil.position.x = grooveStartX + i * QA5_SPEC.groovePitchMm;
    qa5Drum.add(coil);
  }
  qa5Group.add(qa5Drum);

  // 2 lẫy cóc thép quay thật quanh chốt Ø4 mm, lệch pha 10° trên bánh cóc 18T tại X=18
  const qa5PawlAPivot = new THREE.Group();
  qa5PawlAPivot.name = 'qa5_pawl_a_pivot';
  qa5PawlAPivot.position.set(18, drY + 23, drZ - 9);
  addBox(qa5PawlAPivot, 5.0, 12, 4.0, 0, -5, 4.5, matQa5Hook, 'qa5_pawl_a_arm');
  const pinA = new THREE.Mesh(track(new THREE.CylinderGeometry(2.0, 2.0, 8, 12)), matSteel);
  pinA.rotation.z = Math.PI / 2;
  qa5PawlAPivot.add(pinA);
  qa5Group.add(qa5PawlAPivot);

  const qa5PawlBPivot = new THREE.Group();
  qa5PawlBPivot.name = 'qa5_pawl_b_pivot';
  qa5PawlBPivot.position.set(18, drY + 21.5, drZ + 11.5);
  addBox(qa5PawlBPivot, 5.0, 12, 4.0, 0, -5, -4.5, matQa5Hook, 'qa5_pawl_b_arm');
  const pinB = new THREE.Mesh(track(new THREE.CylinderGeometry(2.0, 2.0, 8, 12)), matSteel);
  pinB.rotation.z = Math.PI / 2;
  qa5PawlBPivot.add(pinB);
  qa5Group.add(qa5PawlBPivot);

  // Cột ống ngoài nhôm 22×22×1.2 dài 400 mm (Y∈[20, 420]) + má trượt POM + lò xo trợ duỗi
  const qa5OuterGrp = new THREE.Group();
  qa5OuterGrp.name = 'qa5_mast_outer_group';
  const oW = QA5_SPEC.outerMastW;
  const oT = QA5_SPEC.outerMastT;
  const oH = QA5_SPEC.outerMastLen;
  const oMidY = QA5_SPEC.outerMastMinY + oH / 2;
  const mZ = QA5_SPEC.mastCenterZ;
  // 4 thành ống hộp rỗng thật 22×22×1.2
  addBox(qa5OuterGrp, oW, oH, oT, 0, oMidY, mZ + oW / 2 - oT / 2, matQa5AluLight, 'qa5_outer_wall_f');
  addBox(qa5OuterGrp, oW, oH, oT, 0, oMidY, mZ - oW / 2 + oT / 2, matQa5AluLight, 'qa5_outer_wall_b');
  addBox(qa5OuterGrp, oT, oH, oW - 2 * oT, oW / 2 - oT / 2, oMidY, mZ, matQa5AluLight, 'qa5_outer_wall_l');
  addBox(qa5OuterGrp, oT, oH, oW - 2 * oT, -oW / 2 + oT / 2, oMidY, mZ, matQa5AluLight, 'qa5_outer_wall_r');
  // Cổ chặn & má trượt POM đỉnh ống ngoài
  addBox(qa5OuterGrp, 26, 12, 26, 0, 417, mZ, matPOM, 'qa5_guide_shoe_top');
  addBox(qa5OuterGrp, 28, 6, 28, 0, 23, mZ, matFrame, 'qa5_outer_base_stop');
  qa5Group.add(qa5OuterGrp);

  // Lò xo xoắn trợ duỗi cột đặt phía sau ống ngoài (co giãn thật theo extMm!)
  const qa5SpringPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    const ang = u * Math.PI * 2 * 14;
    qa5SpringPts.push(new THREE.Vector3(Math.cos(ang) * 4.2, u * 180, Math.sin(ang) * 4.2));
  }
  const qa5SpringGeo = track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(qa5SpringPts), 96, 0.7, 6, false));
  const qa5SpringMesh = new THREE.Mesh(qa5SpringGeo, matQa5Spring);
  qa5SpringMesh.name = 'qa5_extension_spring';
  qa5SpringMesh.position.set(16, 40, mZ - 2);
  qa5Group.add(qa5SpringMesh);

  // Cột ống trong nhôm 15×15×1.5 dài 410 mm (Y∈[30, 440] tại ext=0) + puly R9.6 + cánh tay căn CoG + móc đôi tự khép
  const qa5InnerGrp = new THREE.Group();
  qa5InnerGrp.name = 'qa5_mast_inner_group';
  const iW = QA5_SPEC.innerMastW;
  const iH = QA5_SPEC.innerMastLen;
  const iMidY = QA5_SPEC.innerMastBaseMinY + iH / 2;
  addBox(qa5InnerGrp, iW, iH, iW, 0, iMidY, mZ, matSteel, 'qa5_inner_tube_15x15');
  addBox(qa5InnerGrp, 18.6, 8, 18.6, 0, 34, mZ, matPOM, 'qa5_guide_shoe_bottom');
  addBox(qa5InnerGrp, 19.2, 4, 19.2, 0, 29, mZ, matQa5Hook, 'qa5_inner_hard_stop');
  // Puly móc 2:1 R=9.6 mm tại (-20, 428, -106)
  const qa5HookPulley = new THREE.Mesh(
    track(new THREE.CylinderGeometry(QA5_SPEC.hookPulleyRadiusMm, QA5_SPEC.hookPulleyRadiusMm, 7.2, 24)),
    matBrass
  );
  qa5HookPulley.rotation.z = Math.PI / 2;
  qa5HookPulley.position.set(QA5_SPEC.cablePlaneX, QA5_SPEC.hookPulleyLocalYBase, QA5_SPEC.hookPulleyZ);
  qa5HookPulley.name = 'qa5_hook_pulley_r96';
  qa5InnerGrp.add(qa5HookPulley);
  addBox(qa5InnerGrp, 16, 12, 22, -12, QA5_SPEC.hookPulleyLocalYBase, -115, matAlu, 'qa5_hook_pulley_bracket');

  // Cánh tay móc vươn về phía +Z căn thẳng CoG (hookPivotX ≈ 2.7, hookPivotZ ≈ -19.5) — KHÔNG đối trọng!
  const hX = qa5Design.hookPivotX;
  const hZ = qa5Design.hookPivotZ;
  const yokeY = QA5_SPEC.yokeBeamLocalY;
  const armLen = Math.hypot(hZ - mZ, hX);
  const armYaw = Math.atan2(hX, hZ - mZ);
  const yokeArm = addBox(qa5InnerGrp, 16, 10, armLen + 14, hX / 2, yokeY, (mZ + hZ) / 2, matQa5AluLight, 'qa5_cog_yoke_arm');
  yokeArm.rotation.y = armYaw;
  // Gân chéo tăng cứng dưới cánh tay vươn (né máng U bên dưới)
  addStrut(qa5InnerGrp, [0, yokeY - 38, mZ + 6], [hX * 0.72, yokeY - 4, mZ + (hZ - mZ) * 0.72], 5.0, matAlu, 'qa5_yoke_gusset');
  // Thanh ngang đầu móc đôi tại (hX, yokeY, hZ)
  addBox(qa5InnerGrp, 62, 12, 14, hX, yokeY, hZ, matFrame, 'qa5_hook_crossbeam');

  // Móc đôi tự khép có ngàm dưới xoay mở bằng lò xo
  const qa5HookJaws: THREE.Group[] = [];
  for (const sx of [-24, 24] as const) {
    const tag = sx > 0 ? 'l' : 'r';
    const hk = new THREE.Group();
    hk.name = `qa5_hook_${tag}`;
    hk.position.set(hX + sx, yokeY + 6, hZ);
    // Lưng chữ C ôm phía sau & trên xà
    addBox(hk, 7, 46, 8, 0, 23, -18, matQa5Hook, `qa5_hook_spine_${tag}`);
    addBox(hk, 7, 8, 42, 0, 46, 1, matQa5Hook, `qa5_hook_top_${tag}`);
    addBox(hk, 7, 18, 8, 0, 36, 19, matQa5Hook, `qa5_hook_tip_${tag}`);
    // Hàm tự khép dưới đáy xà (xoay mở khi vượt qua xà)
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, 6, -15);
    addBox(jawPivot, 5.5, 6, 36, 0, 0, 18, matQa5Spring, `qa5_hook_jaw_${tag}`);
    hk.add(jawPivot);
    qa5HookJaws.push(jawPivot);
    qa5InnerGrp.add(hk);
  }
  qa5Group.add(qa5InnerGrp);

  // Cáp 2:1 tiếp tuyến THẬT của QA5 (0 xuyên lõi Ø24!)
  const qa5CabDeadToHook = new THREE.Mesh(track(new THREE.CylinderGeometry(0.72, 0.72, 1, 8)), matTire);
  qa5CabDeadToHook.name = 'qa5_cable_dead_to_hook';
  const qa5CabHookToDrum = new THREE.Mesh(track(new THREE.CylinderGeometry(0.72, 0.72, 1, 8)), matTire);
  qa5CabHookToDrum.name = 'qa5_cable_hook_to_drum';
  qa5Group.add(qa5CabDeadToHook, qa5CabHookToDrum);

  const updateQa5TangentCable = (mastExtMm: number) => {
    const c = computeQa5TangentCable2D(mastExtMm);
    orientCableSeg(
      qa5CabDeadToHook,
      new THREE.Vector3(QA5_SPEC.cablePlaneX, c.deadY, c.deadZ),
      new THREE.Vector3(QA5_SPEC.cablePlaneX, c.pulleyTan1Y, c.pulleyTan1Z)
    );
    orientCableSeg(
      qa5CabHookToDrum,
      new THREE.Vector3(QA5_SPEC.cablePlaneX, c.pulleyTan2Y, c.pulleyTan2Z),
      new THREE.Vector3(QA5_SPEC.cablePlaneX, c.drumTanY, c.drumTanZ)
    );
  };
  updateQa5TangentCable(0);

  // Khung giá & xà ngang cố định tại Y = 650 (tiết diện chỉnh được!)
  let currentQa5BarSection: Qa5BarSectionId = 'sq30';
  let qa5BarMesh: THREE.Mesh | null = null;
  const rebuildQa5BarMesh = (sectionId: Qa5BarSectionId) => {
    if (qa5BarMesh) {
      qa5BarGroup.remove(qa5BarMesh);
      qa5BarMesh.geometry.dispose();
      qa5BarMesh = null;
    }
    const spec = QA5_BAR_SECTIONS[sectionId];
    const geo =
      spec.shape === 'round'
        ? new THREE.CylinderGeometry(spec.heightY / 2, spec.heightY / 2, 340, 24)
        : new THREE.BoxGeometry(340, spec.heightY, spec.widthZ);
    const mesh = new THREE.Mesh(geo, matQa5Bar);
    if (spec.shape === 'round') mesh.rotation.z = Math.PI / 2;
    mesh.position.set(0, QA5_SPEC.barCenterY, hZ);
    mesh.name = `qa5_bar_${sectionId}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    qa5BarGroup.add(mesh);
    qa5BarMesh = mesh;
    currentQa5BarSection = sectionId;
  };
  // 2 cột giá treo xà (cách xa robot tại X = ±170 mm)
  for (const sx of [-170, 170] as const) {
    addBox(qa5BarGroup, 16, 670, 16, sx, 335, hZ, matFrame, sx > 0 ? 'qa5_rig_post_l' : 'qa5_rig_post_r');
    addBox(qa5BarGroup, 36, 10, 90, sx, 5, hZ, matFrame, sx > 0 ? 'qa5_rig_foot_l' : 'qa5_rig_foot_r');
  }
  rebuildQa5BarMesh('sq30');

  // =========================================================================
  // 6. KHAY NHẬN BÓNG PHÍA TRƯỚC CỬA XẢ (ngoài bao robot)
  // =========================================================================
  const tW = F1_SPEC.trayWidth;
  const tLen = F1_SPEC.trayMaxZ - F1_SPEC.trayMinZ;
  const tMidZ = (F1_SPEC.trayMinZ + F1_SPEC.trayMaxZ) / 2;
  addBox(trayGroup, tW, F1_SPEC.trayFloorY, tLen, F1_SPEC.trayCenterX, F1_SPEC.trayFloorY / 2, tMidZ, matTray, 'f1_tray_floor');
  addBox(trayGroup, 3, F1_SPEC.trayWallH, tLen, F1_SPEC.trayCenterX - tW / 2, F1_SPEC.trayWallH / 2, tMidZ, matTray, 'f1_tray_wall_r');
  addBox(trayGroup, 3, F1_SPEC.trayWallH, tLen, F1_SPEC.trayCenterX + tW / 2, F1_SPEC.trayWallH / 2, tMidZ, matTray, 'f1_tray_wall_l');
  addBox(trayGroup, tW, F1_SPEC.trayWallH, 3, F1_SPEC.trayCenterX, F1_SPEC.trayWallH / 2, F1_SPEC.trayMaxZ, matTray, 'f1_tray_wall_f');
  addBox(trayGroup, tW, F1_SPEC.trayWallH * 0.55, 3, F1_SPEC.trayCenterX, F1_SPEC.trayWallH * 0.275, F1_SPEC.trayMinZ, matTray, 'f1_tray_wall_b');

  // =========================================================================
  // 7. 9 QUẢ BÓNG CAM Ø40 (M3 Cải tiến QA4: thêm #10–#12 ẩn trong chế độ 9 bóng!)
  // =========================================================================
  const ballGeo = track(new THREE.SphereGeometry(F1_SPEC.ballRadius, 24, 18));
  const ballMeshes: THREE.Mesh[] = [];
  const totalBallMeshes = isM3Improved ? 12 : F1_SPEC.ballCount;
  for (let i = 0; i < totalBallMeshes; i++) {
    const tex = makeNumberedBallTexture(i + 1);
    if (tex) track(tex);
    const isExtra = i >= F1_SPEC.ballCount;
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: tex ? (isExtra ? 0xfde047 : 0xffffff) : isExtra ? 0xf59e0b : 0xea580c,
        ...(tex ? { map: tex } : {}),
        roughness: 0.34,
        metalness: 0.05,
      })
    );
    const m = new THREE.Mesh(ballGeo, mat);
    m.name = `f1_ball_${i + 1}`;
    m.castShadow = true;
    m.receiveShadow = true;
    m.visible = !isExtra;
    ballsGroup.add(m);
    ballMeshes.push(m);
  }

  // =========================================================================
  // 8. BÓ DÂY ĐIỆN KẾT NỐI TỪ PCB (0, 76, -96) ĐẾN M1–M4 & S1–S5
  // =========================================================================
  const addWire = (pts: [number, number, number][], mat: THREE.Material, name: string) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const geo = track(new THREE.TubeGeometry(curve, 16, 1.35, 6, false));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    wiresGroup.add(mesh);
  };
  addWire([[32, 74, -84], [52, 60, -78], [62, 42, -74]], matWireRed, 'wire_m1');
  addWire([[-32, 74, -84], [-52, 60, -78], [-62, 42, -74]], matWireRed, 'wire_m2');
  addWire([[24, 72, -68], [38, 66, -24], [44, 54, -2]], matWireYel, 'wire_m3');
  addWire([[38, 78, -68], [58, 92, motZ - 12], [74, 100, motZ - 8]], matWireBlk, 'wire_m4');
  addWire([[40, 78, -80], [88, 130, -40], [134, s1PivotY - 1, 108]], matWireYel, 'wire_s1');
  addWire([[-40, 78, -76], [-78, 100, -34], [-86, 122, -14]], matWireBlk, 'wire_s2');
  addWire([[36, 78, -72], [96, 190, -24], [134, s3PivotY - 1, 76]], matWireYel, 'wire_s3');
  addWire([[-40, 78, -84], [-72, 160, -46], [-88, 258, -14]], matWireRed, 'wire_s4');
  addWire([[40, 80, -88], [58, 118, -78], [66, 146, -72]], matWireBlk, 'wire_s5');

  const mountGroups: Record<F1MountId, THREE.Group> = {
    M1: m1Res.group,
    M2: m2Res.group,
    M3: m3Res.group,
    M4: m4Mount.group,
    S1: s1Mount.group,
    S2: s2Mount.group,
    S3: s3Mount.group,
    S4: s4Mount.group,
    S5: s5Mount.group,
  };

  // Cập nhật riêng chuyển động cơ khí & vật lý 9 bóng cho M3 Cải tiến
  const updateM3ImprovedVisuals = (
    liftF: number,
    liftA: number,
    petAngleRad: number,
    frontAngleRad: number,
    assistAngleRad: number
  ) => {
    if (!isM3Improved || !m3ImprovedOpts) return;
    frontRollerGrp.position.y = frontRollerBaseY + liftF;
    frontRollerGrp.rotation.x = frontAngleRad;
    assistRollerGrp.position.y = assistBaseY + liftA;
    assistRollerGrp.rotation.x = assistAngleRad;
    for (const brg of frontBearingMeshes) brg.position.y = frontRollerBaseY + liftF;
    for (const brg of assistBearingMeshes) brg.position.y = assistBaseY + liftA;

    if (petStripGeo && Math.abs(petAngleRad - lastPetAngle) > 0.002) {
      updatePetStripGeometry(petStripGeo, petAngleRad, 10);
      lastPetAngle = petAngleRad;
    }

    if (
      secBeltMesh &&
      secIdlerGrp &&
      (Math.abs(liftF - lastSecLiftF) > 0.08 || Math.abs(liftA - lastSecLiftA) > 0.08)
    ) {
      const pose = solveSecondaryBeltGeometry(m3ImprovedOpts.secondaryRatio, liftF, liftA);
      secIdlerGrp.position.y = pose.idlerY;
      const oldGeo = secBeltMesh.geometry;
      secBeltMesh.geometry = createDynamicBeltGeometryZY(pose, M3_IMP_CONST.secondaryBeltWidthMm);
      oldGeo.dispose();
      lastSecLiftF = liftF;
      lastSecLiftA = liftA;
    }
  };

  // Áp dụng khung động học F1
  const applyFrame = (
    state: F1FrameState & { intakeTensionerShiftMm?: number },
    wheelAngleRad = 0
  ) => {
    wheelL.rotation.x = wheelAngleRad;
    wheelR.rotation.x = wheelAngleRad;

    if (isM3Improved && m3ImprovedOpts) {
      const ratio = M3_SECONDARY_RATIOS[m3ImprovedOpts.secondaryRatio].assistOmegaRatioToM3;
      updateM3ImprovedVisuals(
        state.rollerLiftMm,
        state.assistLiftMm,
        0,
        state.rollerAngleRad,
        state.rollerAngleRad * (40 / 16) * ratio
      );
    } else {
      frontRollerGrp.position.y = frontRollerBaseY + state.rollerLiftMm;
      frontRollerGrp.rotation.x = state.rollerAngleRad;
      assistRollerGrp.position.y = assistBaseY + state.assistLiftMm;
      assistRollerGrp.rotation.x = state.assistAngleRad;
    }

    // Đồng bộ cặp bánh răng đảo chiều 1:1 (BSLO quay -ω_x, trục trên & 16T quay +ω_x) + puly tăng đai GT2-290
    const revAng = state.rollerAngleRad * (40 / 16);
    intakeGearDrive.rotation.x = -revAng;
    intakeGearRev.rotation.x = revAng;
    intakePulley16.rotation.x = revAng;
    intakePulley40.rotation.x = state.rollerAngleRad;
    intakeTensionerArm.position.y = 55.5 + (state.intakeTensionerShiftMm ?? 0);

    for (let i = 0; i < paddles.length; i++) {
      const s = (state.beltS + activePaddleOffsets[i]) % cfg.beltLength;
      const pose = evalPaddlePoseForVariant(s, variant);
      paddles[i].position.set(F1_SPEC.laneX, pose.y, pose.z);
      paddles[i].rotation.x = Math.atan2(pose.nz, pose.ny) - Math.PI / 2;
    }

    // Tay đòn bập bênh 1×MG90S
    s3Rocker.rotation.x = (state.s3RockerAngleDeg * Math.PI) / 180;

    // 9 bóng Ø40 xoay thật theo quãng đường lăn (ẩn #10–#12 khi chạy hoạt cảnh gốc)
    for (let i = 0; i < ballMeshes.length; i++) {
      const b = state.balls[i];
      if (!b) {
        ballMeshes[i].visible = false;
        continue;
      }
      ballMeshes[i].visible = true;
      ballMeshes[i].position.set(b.x, b.y, b.z);
      ballMeshes[i].rotation.set(b.spinX, b.spinY, b.spinZ);
    }
    setDiverterGateExtMm(0);
  };

  const applyM3ImprovedDynamics: F1FullRobotHandle['applyM3ImprovedDynamics'] = (dyn) => {
    updateM3ImprovedVisuals(
      dyn.liftFrontMm,
      dyn.liftAssistMm,
      dyn.petAngleRad,
      dyn.frontAngleRad,
      dyn.assistAngleRad
    );
    const revAng = dyn.frontAngleRad * (40 / 16);
    intakeGearDrive.rotation.x = -revAng;
    intakeGearRev.rotation.x = revAng;
    intakePulley16.rotation.x = revAng;
    intakePulley40.rotation.x = dyn.frontAngleRad;
    intakeTensionerArm.position.y = 55.5 + dyn.liftFrontMm * 0.14;

    for (let i = 0; i < paddles.length; i++) {
      const s = (dyn.beltS + activePaddleOffsets[i]) % cfg.beltLength;
      const pose = evalPaddlePoseForVariant(s, variant);
      paddles[i].position.set(F1_SPEC.laneX, pose.y, pose.z);
      paddles[i].rotation.x = Math.atan2(pose.nz, pose.ny) - Math.PI / 2;
    }
    s3Rocker.rotation.x = (dyn.s3RockerAngleDeg * Math.PI) / 180;
    if (typeof dyn.gateExtMm === 'number') {
      setDiverterGateExtMm(dyn.gateExtMm);
    }

    if (dyn.balls) {
      for (let i = 0; i < ballMeshes.length; i++) {
        const b = dyn.balls[i];
        if (!b) {
          ballMeshes[i].visible = false;
          continue;
        }
        ballMeshes[i].visible = true;
        ballMeshes[i].position.set(b.x, b.y, b.z);
        ballMeshes[i].rotation.set(b.spinX, b.spinY, b.spinZ);
      }
    }
  };

  const setXRay = (enabled: boolean) => {
    for (const m of xRayMats) {
      const base = baseOpacities.get(m) ?? 1;
      m.transparent = enabled || base < 0.99;
      m.opacity = enabled ? Math.min(base, 0.22) : base;
      m.depthWrite = !enabled && base >= 0.99;
      m.needsUpdate = true;
    }
  };

  const setChuteStowed = (stowed: boolean) => {
    // Gập máng S1 dựng đứng lên trên (+Z=114 -> Y lên) để kiểm bao hình thu gọn ≤ 295×295×500 mm
    s1Chute.rotation.x = stowed ? -Math.PI / 2 - chSlope : 0;
  };

  const setWinchIsolate = (enabled: boolean) => {
    const hide = !enabled;
    gIntake.visible = hide;
    gElev.visible = hide;
    gU.visible = hide;
    s3Rocker.visible = hide;
    s1Chute.visible = hide;
    trayGroup.visible = hide;
    ballsGroup.visible = hide;
    wiresGroup.visible = hide;
    wheelL.visible = hide;
    wheelR.visible = hide;
    for (const id of ['M1', 'M2', 'M3', 'S1', 'S2', 'S3', 'S4'] as F1MountId[]) {
      mountGroups[id].visible = hide;
    }
    gWinch.visible = true;
    mountGroups.M4.visible = true;
    mountGroups.S5.visible = true;
  };

  const setM3CoverVisible = (visible: boolean) => {
    for (const o of m3CoverObjs) o.visible = visible;
  };

  let qa5VisibleFlag = false;
  const setQa5Visible = (enabled: boolean, barSection?: Qa5BarSectionId) => {
    qa5VisibleFlag = enabled;
    qa5Group.visible = enabled;
    qa5BarGroup.visible = enabled;
    if (barSection && barSection !== currentQa5BarSection) {
      rebuildQa5BarMesh(barSection);
    }
    // Ẩn cụm tang Ø30 / cáp / lẫy cóc cũ khi chạy QA5 (giữ nguyên khi tắt!)
    winchDrum.visible = !enabled;
    cabDeadToHook.visible = !enabled;
    cabHookToDrum.visible = !enabled;
    legacyPawlA.visible = !enabled;
    legacyPawlB.visible = !enabled;
  };

  const applyQa5Pose = (snap: Qa5Snapshot) => {
    if (!qa5VisibleFlag) return;
    if (snap.barSection !== currentQa5BarSection) {
      rebuildQa5BarMesh(snap.barSection);
    }
    qa5InnerGrp.position.y = snap.mastExtMm;
    qa5Drum.rotation.x = snap.drumAngleRad;
    winchRatchet18.rotation.x = snap.drumAngleRad;
    winchGearStage2Driven.rotation.x = snap.gearStage2DrivenAngleRad;
    winchGearStage2Drive.rotation.x = snap.gearStage2DriveAngleRad;
    winchGearStage1Driven.rotation.x = snap.gearStage1DrivenAngleRad;
    winchGearStage1Drive.rotation.x = snap.gearStage1DriveAngleRad;
    // Lò xo trợ duỗi co giãn trực quan theo extMm (base 180 mm -> 180 + extMm*0.7)
    qa5SpringMesh.scale.y = Math.max(0.45, (180 + snap.mastExtMm * 0.72) / 180);
    // Cả 2 lẫy cóc nâng lên khi S5 nhả (hoặc tách hẳn nếu test TẮT khóa cóc!)
    const pawlLiftRad = !snap.ratchetEnabled ? 0.65 : snap.s5ReleaseFrac * 0.52;
    const clickA = snap.ratchetEnabled && snap.s5ReleaseFrac < 0.1 ? Math.sin(snap.drumAngleRad * 18) * 0.06 : 0;
    const clickB = snap.ratchetEnabled && snap.s5ReleaseFrac < 0.1 ? Math.sin(snap.drumAngleRad * 18 + Math.PI) * 0.06 : 0;
    qa5PawlAPivot.rotation.x = pawlLiftRad + Math.max(0, clickA);
    qa5PawlBPivot.rotation.x = -(pawlLiftRad + Math.max(0, clickB));
    // Hàm móc đôi mở khi vượt qua xà rồi tự khép ôm xà
    const jawAng = -snap.hookOpenFrac * 1.1;
    for (const j of qa5HookJaws) j.rotation.x = jawAng;
    updateQa5TangentCable(snap.mastExtMm);
  };

  return {
    variant,
    m4Config,
    m3Variant,
    m3ImprovedOpts,
    robotGroup,
    trayGroup,
    ballsGroup,
    ballMeshes,
    mountGroups,
    movingGroups: {
      frontRoller: frontRollerGrp,
      assistRoller: assistRollerGrp,
      s3Rocker,
      s1Chute,
      paddles,
      wheelL,
      wheelR,
      intakeGearDrive,
      intakeGearRev,
      intakePulley16,
      intakePulley40,
      intakeTensionerArm,
      winchDrum,
      winchGearStage1Drive,
      winchGearStage1Driven,
      winchGearStage2Drive,
      winchGearStage2Driven,
      winchRatchet18,
    },
    wiresGroup,
    funnelThroatWidthMm,
    diverterGatePivot,
    setDiverterGateExtMm,
    applyFrame,
    applyM3ImprovedDynamics,
    updateWinchCable,
    setWinchIsolate,
    setXRay,
    setM3CoverVisible,
    setChuteStowed,
    qa5Group,
    qa5BarGroup,
    setQa5Visible,
    applyQa5Pose,
    dispose: () => {
      if (secBeltMesh) secBeltMesh.geometry.dispose();
      if (qa5BarMesh) qa5BarMesh.geometry.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
