import * as THREE from 'three';
import { paddlePoseV22, pulleyPitchRadius } from '../domain/transmission';
import {
  P01_DRIVE_SPEC,
  P02_CONVEYOR_SPEC,
} from '../domain/intakePhysics';
import {
  evaluatePureUAtArcMm,
  evaluateSerpentineBallPath,
  PhysicalBall,
  PURE_U_8_SLOTS,
  PURE_U_LENGTH_MM,
  S3_CHAMBER_SPEC,
  SPACE_AUDIT_ZONES,
  type SpaceAuditCategory,
} from '../domain/ballSystemR2';
import { buildFanrocFieldScene } from './field';

export type CutawayMode = 'none' | 'longitudinal' | 'transverse';
export type BallTestMode = 'idle' | 'single' | 'eight';

export interface V22MechKinematics {
  playing: boolean;
  beltS: number; // 0..608 mm (GT2-608)
  driveSpeed: number; // m/s signed
  turnRate: number; // rad/s signed
  casterYawRad: number; // live caster swivel angle
  chuteAngleDeg: number; // -57.6..82 deg
  flagArmDeg: number; // 0 (stowed down) .. 95 (deployed forward)
  mastExtMm: number; // 0..260 mm
  dischargePhase: number; // 0..1 (legacy visual fallback)
  explode: number; // 0..1
  wheelAngleL: number;
  wheelAngleR: number;
  ballTestMode?: BallTestMode;
  ballTestTime?: number; // seconds
  liveBalls?: readonly PhysicalBall[];
  s3BridgeStopClosed?: boolean;
  s3RearClosed?: boolean;
  s3FrontClosed?: boolean;
}

export interface V22MechHandle {
  root: THREE.Group;
  applyKinematics: (k: V22MechKinematics) => void;
  setShowField: (show: boolean) => void;
  setShowEnvelope: (show: boolean) => void;
  setShowKeepout: (show: boolean) => void;
  setShowShell: (show: boolean) => void;
  setCutawayMode: (mode: CutawayMode) => void;
  setShowSpaceAudit: (show: boolean) => void;
  setXRayMode: (enabled: boolean) => void;
  setShowTrajectory: (show: boolean) => void;
  setShowCollisions: (show: boolean) => void;
  setF1HostMode: (enabled: boolean) => void;
  setLightweightFrame: (enabled: boolean) => void;
  setWinchIsolate: (enabled: boolean) => void;
  setQa5MastOverride: (enabled: boolean) => void;
  dispose: () => void;
}

const DEG = Math.PI / 180;

/** Creates a true CLOSED GT2 belt loop extruded along X (width = w) in the YZ plane. */
function createClosedBeltLoop(
  y1: number,
  z1: number,
  r1: number,
  y2: number,
  z2: number,
  r2: number,
  widthX: number,
  thickness = 2.2
): THREE.BufferGeometry {
  const dy = y2 - y1;
  const dz = z2 - z1;
  const C = Math.hypot(dy, dz);
  const baseAng = Math.atan2(dy, dz); // angle in (Z, Y) plane
  const alpha = Math.asin(Math.max(-0.99, Math.min(0.99, (r1 - r2) / C)));

  const buildContour = (ro1: number, ro2: number): THREE.Vector2[] => {
    const pts: THREE.Vector2[] = [];
    const steps = 20;
    const a1Start = baseAng + Math.PI / 2 - alpha;
    const a1End = baseAng + (3 * Math.PI) / 2 + alpha;
    for (let i = 0; i <= steps; i++) {
      const a = a1Start + ((a1End - a1Start) * i) / steps;
      pts.push(new THREE.Vector2(z1 + Math.cos(a) * ro1, y1 + Math.sin(a) * ro1));
    }
    const a2Start = baseAng - Math.PI / 2 + alpha;
    const a2End = baseAng + Math.PI / 2 - alpha;
    for (let i = 0; i <= steps; i++) {
      const a = a2Start + ((a2End - a2Start) * i) / steps;
      pts.push(new THREE.Vector2(z2 + Math.cos(a) * ro2, y2 + Math.sin(a) * ro2));
    }
    return pts;
  };

  const outerPts = buildContour(r1 + thickness, r2 + thickness);
  const innerPts = buildContour(r1, r2);

  const shape = new THREE.Shape(outerPts);
  const hole = new THREE.Path(innerPts);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: widthX,
    bevelEnabled: false,
    curveSegments: 12,
  });
  geo.translate(0, 0, -widthX / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Creates a true toothed spur gear / pulley silhouette extruded along X. */
function createToothedWheel(
  teeth: number,
  pitchR: number,
  widthX: number,
  toothDepth = 1.6,
  boreR = 2.5
): THREE.BufferGeometry {
  const outer = pitchR + toothDepth * 0.45;
  const root = Math.max(boreR + 1.5, pitchR - toothDepth * 0.55);
  const shape = new THREE.Shape();
  const total = teeth * 4;
  for (let i = 0; i <= total; i++) {
    const a = (i / total) * Math.PI * 2;
    const phase = i % 4;
    const r = phase === 1 || phase === 2 ? outer : root;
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
  return geo;
}

/** Extrudes a 2D curve in the (Z, Y) plane symmetrically along X for smooth curved transition ramps/deflectors. */
function createExtrudedYZRibbon(
  pointsZY: [number, number][],
  thickness: number,
  widthX: number
): THREE.BufferGeometry {
  const top: THREE.Vector2[] = [];
  const bot: THREE.Vector2[] = [];
  for (let i = 0; i < pointsZY.length; i++) {
    const pPrev = pointsZY[Math.max(0, i - 1)];
    const pNext = pointsZY[Math.min(pointsZY.length - 1, i + 1)];
    const dz = pNext[0] - pPrev[0];
    const dy = pNext[1] - pPrev[1];
    const len = Math.hypot(dz, dy) || 1;
    // Outward normal in (Z, Y)
    const nz = -dy / len;
    const ny = dz / len;
    top.push(new THREE.Vector2(pointsZY[i][0] + nz * (thickness / 2), pointsZY[i][1] + ny * (thickness / 2)));
    bot.push(new THREE.Vector2(pointsZY[i][0] - nz * (thickness / 2), pointsZY[i][1] - ny * (thickness / 2)));
  }
  const contour = [...top, ...bot.reverse()];
  const shape = new THREE.Shape(contour);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: widthX, bevelEnabled: false });
  geo.translate(0, 0, -widthX / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a true continuous swept U-channel (or flat lid) along Pure-U centerline using world-up frames.
 * Profile coordinates (u=side across channel, v=height relative to ball center).
 */
function createSweptProfileAlongPureU(
  profile: [number, number][],
  segments = 96,
  startArcMm = 0,
  endArcMm = PURE_U_LENGTH_MM
): THREE.BufferGeometry {
  const worldUp = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const ringLen = profile.length;
  const positions: number[] = [];
  const indices: number[] = [];
  const span = Math.max(1, endArcMm - startArcMm);

  for (let i = 0; i <= segments; i++) {
    const s = startArcMm + (i / segments) * span;
    const p = evaluatePureUAtArcMm(s);
    tangent.set(p.tx, p.ty, p.tz).normalize();
    right.crossVectors(tangent, worldUp);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    right.normalize();
    up.crossVectors(right, tangent).normalize();
    for (let j = 0; j < ringLen; j++) {
      const [pu, pv] = profile[j];
      const vx = p.x + right.x * pu + up.x * pv;
      const vy = p.y + right.y * pu + up.y * pv;
      const vz = p.z + right.z * pu + up.z * pv;
      positions.push(vx, vy, vz);
    }
  }
  for (let i = 0; i < segments; i++) {
    const a0 = i * ringLen;
    const b0 = (i + 1) * ringLen;
    for (let j = 0; j < ringLen; j++) {
      const jn = (j + 1) % ringLen;
      indices.push(a0 + j, b0 + j, b0 + jn);
      indices.push(a0 + j, b0 + jn, a0 + jn);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const _segDir = new THREE.Vector3();
const _segMid = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);
function orientSegment(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  _segMid.addVectors(a, b).multiplyScalar(0.5);
  _segDir.subVectors(b, a);
  const len = _segDir.length();
  mesh.position.copy(_segMid);
  mesh.scale.set(1, Math.max(0.001, len), 1);
  if (len > 1e-4) {
    _segDir.divideScalar(len);
    mesh.quaternion.setFromUnitVectors(_upY, _segDir);
  }
}

export function buildV22MechanicalRobot(): V22MechHandle {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const root = new THREE.Group();
  const robot = new THREE.Group();
  root.add(robot);

  // Materials (authentic hardware PBR palette)
  const matFrame = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.25 }));
  const matAlu = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 }));
  const matSteel = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.92 }));
  const matBearing = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.95 }));
  const matSkid = track(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.32, metalness: 0.12 }));
  const matYellowTT = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.36, metalness: 0.05 }));
  const matTire = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9, metalness: 0.02 }));
  const matBelt = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88, metalness: 0.04 }));
  const matPaddle = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55, metalness: 0.05 }));
  const matFoam = track(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.85, metalness: 0.02 }));
  const matPET = track(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      roughness: 0.16,
      metalness: 0.05,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  const matHoodCut = track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      roughness: 0.18,
      metalness: 0.04,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  const matPCB = track(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42, metalness: 0.18 }));
  const matBattery = track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.3 }));
  const matServoBlk = track(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.48, metalness: 0.1 }));
  const matServoBlu = track(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4, metalness: 0.08 }));
  const matFlagRed = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 }));
  const matFlagGold = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
  const matBallGreen = track(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.3 }));
  const matBallTest = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.26, metalness: 0.05 }));
  const matCable = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.85 }));
  const matBrass = track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.82 }));
  const matRedLock = track(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4, metalness: 0.3 }));
  const matShell = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.45,
      metalness: 0.08,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    })
  );

  // Sub-groups for clean explode & animation
  const gChassis = new THREE.Group();
  const gDrive = new THREE.Group();
  const gElectric = new THREE.Group();
  const gIntake = new THREE.Group();
  const gHopper = new THREE.Group();
  const gChute = new THREE.Group();
  const gFlag = new THREE.Group();
  const gClimb = new THREE.Group();
  const gShell = new THREE.Group();
  const gKeepout = new THREE.Group();
  const gBallTest = new THREE.Group();
  const gCrossSectionGuide = new THREE.Group();
  robot.add(gChassis, gDrive, gElectric, gIntake, gHopper, gChute, gFlag, gClimb, gShell, gKeepout, gBallTest);

  // Lists toggled during Longitudinal / Transverse Cutaway modes (P0-03)
  const nearSideObjects: THREE.Object3D[] = [];
  const frontHoodObjects: THREE.Object3D[] = [];

  const addBox = (
    parent: THREE.Object3D,
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material
  ) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(sx, sy, sz)), mat);
    m.position.set(x, y, z);
    m.castShadow = mat !== matPET && mat !== matHoodCut && mat !== matShell;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const addCylX = (
    parent: THREE.Object3D,
    r: number,
    lenX: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    seg = 24
  ) => {
    const g = track(new THREE.CylinderGeometry(r, r, lenX, seg));
    g.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const addBearingWithHousing = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    withFlange = false
  ) => {
    const grp = new THREE.Group();
    if (withFlange) {
      // Bolted pillow-block/flanged bearing housing boss (OD 24×10)
      addCylX(grp, 12, 10, x, y, z, matFrame, 22);
      // 4 mounting screw heads around flange
      for (const [dy, dz] of [
        [9.5, 0],
        [-9.5, 0],
        [0, 9.5],
        [0, -9.5],
      ]) {
        addCylX(grp, 1.4, 12.2, x, y + dy, z + dz, matSteel, 8);
      }
    }
    addCylX(grp, 8, 5, x, y, z, matBearing, 20);
    addCylX(grp, 3.2, 5.4, x, y, z, matTire, 16);
    parent.add(grp);
    return grp;
  };

  // =========================================================================
  // 1. CHASSIS (Inboard rails at X=±82, Y=7..62 -> split L/R caster outriggers leave intake mouth 100% OPEN!)
  // =========================================================================
  const dSpec = P01_DRIVE_SPEC;
  const cSpec = P02_CONVEYOR_SPEC;

  const roundedHolePath = (cx: number, cy: number, w: number, h: number, r: number): THREE.Path => {
    const p = new THREE.Path();
    const rr = Math.min(r, w / 2 - 0.1, h / 2 - 0.1);
    const x0 = cx - w / 2;
    const x1 = cx + w / 2;
    const y0 = cy - h / 2;
    const y1 = cy + h / 2;
    p.moveTo(x0 + rr, y0);
    p.lineTo(x1 - rr, y0);
    p.quadraticCurveTo(x1, y0, x1, y0 + rr);
    p.lineTo(x1, y1 - rr);
    p.quadraticCurveTo(x1, y1, x1 - rr, y1);
    p.lineTo(x0 + rr, y1);
    p.quadraticCurveTo(x0, y1, x0, y1 - rr);
    p.lineTo(x0, y0 + rr);
    p.quadraticCurveTo(x0, y0, x0 + rr, y0);
    return p;
  };
  const makePerforatedPlate = (
    w: number,
    h: number,
    thickness: number,
    holes: Array<[number, number, number, number, number]>,
    mat: THREE.Material
  ): THREE.Mesh => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, -h / 2);
    shape.lineTo(w / 2, -h / 2);
    shape.lineTo(w / 2, h / 2);
    shape.lineTo(-w / 2, h / 2);
    shape.closePath();
    for (const [cx, cy, hw, hh, hr] of holes) {
      shape.holes.push(roundedHolePath(cx, cy, hw, hh, hr));
    }
    const geo = track(new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 8 }));
    geo.translate(0, 0, -thickness / 2);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  const solidFrameMeshes: THREE.Object3D[] = [];
  const lightFrameMeshes: THREE.Object3D[] = [];

  const railL = addBox(gChassis, dSpec.railThickness, 55, 240, dSpec.railCenterX, 34.5, -25, matFrame);
  railL.name = 'chassis_rail_left';
  const railR = addBox(gChassis, dSpec.railThickness, 55, 240, -dSpec.railCenterX, 34.5, -25, matFrame);
  railR.name = 'chassis_rail_right';
  solidFrameMeshes.push(railL, railR);
  nearSideObjects.push(railL);

  // Real lightened side rails (4 rounded oblong pockets height 31 mm, keeps 12 mm top/bottom flanges & solid ribs ≥13 mm at Z=-70 axle, Z=80 caster, Z=-124 mast!)
  // With rotation.y = +PI/2, shape X maps to -Z relative to rail center Z=-25 (so axle Z=-70 -> x=+45, mast Z=-124 -> x=+99, caster Z=+80 -> x=-105).
  const railHoles: Array<[number, number, number, number, number]> = [
    [-76, 0, 28, 31, 8],
    [-34, 0, 34, 31, 8],
    [10, 0, 34, 31, 8],
    [72, 0, 28, 31, 8],
  ];
  for (const [sign, name] of [
    [1, 'chassis_rail_left_light'],
    [-1, 'chassis_rail_right_light'],
  ] as const) {
    const rLight = makePerforatedPlate(240, 55, dSpec.railThickness, railHoles, matFrame);
    rLight.rotation.y = Math.PI / 2;
    rLight.position.set(sign * dSpec.railCenterX, 34.5, -25);
    rLight.name = name;
    rLight.visible = false;
    gChassis.add(rLight);
    lightFrameMeshes.push(rLight);
    if (sign === 1) nearSideObjects.push(rLight);
  }

  // Notched bottom deck plates (top Y=11, bottom Y=7): keeps central intake ball corridor X∈[-32,+32] forward of Z=+38 WIDE OPEN!
  const deckRear = addBox(gChassis, 168, 4, 168, 0, 9, -46, matFrame);
  deckRear.name = 'chassis_deck_rear';
  const deckFrontL = addBox(gChassis, 52, 4, 42, 58, 9, 59, matFrame);
  deckFrontL.name = 'chassis_deck_front_left';
  const deckFrontR = addBox(gChassis, 52, 4, 42, -58, 9, 59, matFrame);
  deckFrontR.name = 'chassis_deck_front_right';
  solidFrameMeshes.push(deckRear, deckFrontL, deckFrontR);

  // Lightened rear deck: 2.5 mm low-load web + 1.5 mm perimeter/mast/battery/winch rib frame (total 4 mm) + 6 rounded pockets
  const deckRearLightGrp = new THREE.Group();
  deckRearLightGrp.name = 'chassis_deck_rear_light';
  const deckRearHoles: Array<[number, number, number, number, number]> = [
    [-64, 44, 22, 36, 8],
    [64, 44, 22, 36, 8],
    [-64, -8, 22, 32, 8],
    [64, -8, 22, 32, 8],
    [-64, -56, 20, 28, 7],
    [64, -56, 20, 28, 7],
  ];
  const deckRearWeb = makePerforatedPlate(168, 168, 2.5, deckRearHoles, matFrame);
  deckRearWeb.rotation.x = Math.PI / 2;
  deckRearWeb.position.set(0, 8.25, -46);
  deckRearLightGrp.add(deckRearWeb);
  // Gân tăng cứng 4.0 mm quanh chân cột leo, bệ tời M4 (X=±48), biên & trục bánh
  addBox(deckRearLightGrp, 168, 1.5, 10, 0, 10.25, -125, matAlu);
  addBox(deckRearLightGrp, 168, 1.5, 10, 0, 10.25, -70, matAlu);
  addBox(deckRearLightGrp, 168, 1.5, 8, 0, 10.25, 34, matAlu);
  addBox(deckRearLightGrp, 8, 1.5, 168, -48, 10.25, -46, matAlu);
  addBox(deckRearLightGrp, 8, 1.5, 168, 48, 10.25, -46, matAlu);
  addBox(deckRearLightGrp, 44, 1.5, 42, 0, 10.25, -110, matAlu);
  deckRearLightGrp.visible = false;
  gChassis.add(deckRearLightGrp);
  lightFrameMeshes.push(deckRearLightGrp);

  // Lightened front deck wings (2.5 mm floor + 1 rounded pocket + 4 mm perimeter rib)
  for (const [sign, name] of [
    [1, 'chassis_deck_front_left_light'],
    [-1, 'chassis_deck_front_right_light'],
  ] as const) {
    const fGrp = new THREE.Group();
    fGrp.name = name;
    const web = makePerforatedPlate(52, 42, 2.5, [[0, 0, 26, 18, 6]], matFrame);
    web.rotation.x = Math.PI / 2;
    web.position.set(sign * 58, 8.25, 59);
    fGrp.add(web);
    addBox(fGrp, 52, 1.5, 6, sign * 58, 10.25, 41, matAlu);
    addBox(fGrp, 52, 1.5, 6, sign * 58, 10.25, 77, matAlu);
    fGrp.visible = false;
    gChassis.add(fGrp);
    lightFrameMeshes.push(fGrp);
  }
  // Rear & rear-center crossbars (Z=-72 clears back return paddle sweep!)
  const crossRear = addBox(gChassis, 168, 12, 10, 0, 56, -138, matAlu);
  crossRear.name = 'chassis_cross_rear';
  const crossMid = addBox(gChassis, 168, 12, 10, 0, 56, -72, matAlu);
  crossMid.name = 'chassis_cross_mid';

  // [P0-01d FIX] Independent Left/Right CANTILEVERED caster outriggers (X=±[84..134], Y∈[35,41]).
  // Intake mouth X ∈ [-80, +80] is 100% UNBLOCKED for Ø40 balls!
  for (const sign of [1, -1] as const) {
    const armLen = dSpec.casterOutriggerSpanX[1] - dSpec.casterOutriggerSpanX[0];
    const armMidX = sign * (dSpec.casterOutriggerSpanX[0] + armLen / 2);
    const arm = addBox(gChassis, armLen, 6, 36, armMidX, 38, dSpec.casterZ, matAlu);
    // Vertical gusset tying outrigger firmly into main rail (Y=9..35)
    const gusset = addBox(gChassis, 6, 26, 30, sign * dSpec.railCenterX, 22, dSpec.casterZ, matAlu);
    // Triangular-effect upper tension strap for stiffness
    const brace = addBox(gChassis, 16, 4, 28, sign * 90, 43, dSpec.casterZ - 4, matSteel);
    // Front intake comb mounting bracket (PET1 bolted firmly, zero floating!)
    const combBrkt = addBox(gChassis, 6, 32, 30, sign * dSpec.railCenterX, 21, 98, matFrame);
    // M3 mounting bolts on gusset
    const bolt1 = addCylX(gChassis, 1.8, 10, sign * dSpec.railCenterX, 30, dSpec.casterZ + 8, matBrass, 8);
    const bolt2 = addCylX(gChassis, 1.8, 10, sign * dSpec.railCenterX, 16, dSpec.casterZ - 8, matBrass, 8);
    if (sign === 1) nearSideObjects.push(arm, gusset, brace, combBrkt, bolt1, bolt2);
  }

  // =========================================================================
  // 2. DIFFERENTIAL DRIVE (P0-1: Tucked X=±122 inside wheel arches, bbox 279/290 mm, ZERO TT↔battery overlap!)
  // =========================================================================
  const makeDriveWheel = (sign: 1 | -1) => {
    const grp = new THREE.Group();
    grp.position.set(sign * dSpec.wheelCenterX, dSpec.axleCenterYZ[0], dSpec.axleCenterYZ[1]);
    const tire = new THREE.Mesh(
      track(new THREE.CylinderGeometry(dSpec.wheelDia / 2, dSpec.wheelDia / 2, dSpec.wheelWidth, 32)),
      matTire
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    grp.add(tire);
    const rim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(24, 24, dSpec.wheelWidth + 0.6, 24)),
      matYellowTT
    );
    rim.rotation.z = Math.PI / 2;
    grp.add(rim);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(track(new THREE.BoxGeometry(dSpec.wheelWidth + 1.2, 4, 20)), matFrame);
      sp.rotation.x = (i * Math.PI) / 3;
      grp.add(sp);
    }
    gDrive.add(grp);
    return grp;
  };
  const wheelL = makeDriveWheel(1);
  const wheelR = makeDriveWheel(-1);
  nearSideObjects.push(wheelL);

  const deckW = dSpec.archDeckSpanX[1] - dSpec.archDeckSpanX[0]; // 53 mm
  const deckL = dSpec.archZoneZ[1] - dSpec.archZoneZ[0]; // 74 mm
  const deckMidX = (dSpec.archDeckSpanX[0] + dSpec.archDeckSpanX[1]) / 2; // 110.5 mm
  const deckMidZ = (dSpec.archZoneZ[0] + dSpec.archZoneZ[1]) / 2; // -70 mm
  const shaftLen = dSpec.axleEndX - dSpec.axleStartX; // 84 mm
  const shaftMidX = (dSpec.axleStartX + dSpec.axleEndX) / 2; // 98 mm

  for (const sign of [1, -1] as const) {
    const ay = dSpec.axleCenterYZ[0];
    const az = dSpec.axleCenterYZ[1];
    // TT 1:120 yellow motor shifted to X=±60 (X∈[47,73]) -> +7 mm clear of 18650 battery!
    const motor = addBox(gDrive, dSpec.motorWidthX, dSpec.motorHeightY, dSpec.motorLengthZ, sign * dSpec.motorCenterX, ay, az, matYellowTT);

    // Bolted U-bracket motor cradle bridging [47, 80] straight into chassis rail X=80!
    const cradleGrp = new THREE.Group();
    addBox(cradleGrp, 7, 30, 56, sign * 76.5, ay, az, matAlu);
    addBox(cradleGrp, 33, 4, 48, sign * 63.5, ay + 18, az, matAlu);
    addBox(cradleGrp, 33, 4, 48, sign * 63.5, ay - 18, az, matAlu);
    addBox(cradleGrp, 4, 22, 44, sign * 45, 22, az, matAlu);
    addCylX(cradleGrp, 1.8, 12, sign * 78, ay + 11, az + 18, matBrass, 8);
    addCylX(cradleGrp, 1.8, 12, sign * 78, ay - 11, az - 18, matBrass, 8);
    gDrive.add(cradleGrp);

    // Continuous Ø5 axle (len=84 mm: ±56..±140 -> bbox 280 mm <= 290!)
    const shaft = addCylX(gDrive, dSpec.axleDia / 2, shaftLen, sign * shaftMidX, ay, az, matSteel, 14);
    const brg = addBearingWithHousing(gDrive, sign * dSpec.bearingX, ay, az, true);
    const innerCollar = addCylX(gDrive, 6.2, 6, sign * dSpec.innerCollarX, ay, az, matBrass, 16);
    const outerHub = addCylX(gDrive, 8.0, 7, sign * dSpec.outerHubX, ay, az, matBrass, 16);
    // Lock-nut center ±137.5, thick 4 -> outer face ±139.5 (true bbox = 279.0 mm!)
    const lockNut = addCylX(gDrive, 6.5, dSpec.axleLockNutThick, sign * dSpec.axleLockNutCenterX, ay, az, matRedLock, 6);

    // P0-3: Open-bottom WHEEL ARCH with usable top deck (Y=70..73, 53×74 mm each side!)
    const archGrp = new THREE.Group();
    // Usable top deck plate (solid before / lightened 2-slot after)
    const archTopSolid = addBox(archGrp, deckW, 3.0, deckL, sign * deckMidX, dSpec.archDeckBottomY + 1.5, deckMidZ, matSkid);
    archTopSolid.name = sign === 1 ? 'arch_top_left' : 'arch_top_right';
    solidFrameMeshes.push(archTopSolid);
    const archTopLight = makePerforatedPlate(
      deckW,
      deckL,
      2.5,
      [
        [-10, 0, 14, 46, 5],
        [10, 0, 14, 46, 5],
      ],
      matSkid
    );
    archTopLight.rotation.x = Math.PI / 2;
    archTopLight.position.set(sign * deckMidX, dSpec.archDeckBottomY + 1.25, deckMidZ);
    archTopLight.name = sign === 1 ? 'arch_top_left_light' : 'arch_top_right_light';
    archTopLight.visible = false;
    archGrp.add(archTopLight);
    lightFrameMeshes.push(archTopLight);
    // Front & rear vertical wheel-arch bulkheads tying deck down to chassis rail
    addBox(archGrp, 59, 60, 3.0, sign * 113.5, 42, dSpec.archZoneZ[0], matFrame);
    addBox(archGrp, 59, 60, 3.0, sign * 113.5, 42, dSpec.archZoneZ[1], matFrame);
    // Removable outer wheel-access panel |X|∈[143,145] (exact 290.0 mm outer width, +3.5 mm clear to lock-nut!)
    const outerPanel = addBox(archGrp, dSpec.archOuterWallThick, 62, deckL, sign * dSpec.archOuterWallX, 42, deckMidZ, matHoodCut);
    // 4 quick-remove brass thumb screws along outer access panel
    for (const [sy, sz] of [
      [18, dSpec.archZoneZ[0] + 6],
      [66, dSpec.archZoneZ[0] + 6],
      [18, dSpec.archZoneZ[1] - 6],
      [66, dSpec.archZoneZ[1] - 6],
    ]) {
      addCylX(archGrp, 1.8, 4.5, sign * dSpec.archOuterWallX, sy, sz, matBrass, 8);
    }
    gChassis.add(archGrp);
    if (sign === 1) nearSideObjects.push(motor, cradleGrp, shaft, brg, innerCollar, outerHub, lockNut, outerPanel);
  }

  // Twin front swivel casters (base plate 37×32 bolted under cantilevered corner arms, Ø24 wheel, height 35 mm)
  const casterForks: THREE.Group[] = [];
  const casterWheels: THREE.Mesh[] = [];
  for (const sign of [1, -1] as const) {
    const basePlate = addBox(gDrive, 32, 3, 37, sign * dSpec.casterX, 33.5, dSpec.casterZ, matSteel);
    const fork = new THREE.Group();
    fork.position.set(sign * dSpec.casterX, 32, dSpec.casterZ);
    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(10, 10, 4, 18)), matSteel);
    crown.position.set(0, -1, 0);
    fork.add(crown);
    const armL = addBox(fork, 3, 20, 12, 8, -11, -5, matSteel);
    const armR = addBox(fork, 3, 20, 12, -8, -11, -5, matSteel);
    armL.rotation.x = 0.42;
    armR.rotation.x = 0.42;
    const cw = new THREE.Mesh(track(new THREE.CylinderGeometry(12, 12, 12, 20)), matTire);
    cw.rotation.z = Math.PI / 2;
    cw.position.set(0, -20, -10);
    cw.castShadow = true;
    fork.add(cw);
    const cAx = addCylX(fork, 2.2, 20, 0, -20, -10, matSteel, 12);
    cAx.position.set(0, -20, -10);
    gDrive.add(fork);
    casterForks.push(fork);
    casterWheels.push(cw);

    const ringGeo = track(new THREE.TorusGeometry(dSpec.casterKeepoutDia / 2, 1.0, 8, 40));
    ringGeo.rotateX(Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, track(new THREE.MeshBasicMaterial({ color: 0x16a34a })));
    ring.position.set(sign * dSpec.casterX, 2.5, dSpec.casterZ);
    gKeepout.add(ring);

    if (sign === 1) nearSideObjects.push(basePlate, fork);
  }
  gKeepout.visible = false;

  // =========================================================================
  // 3. ELECTRICS (P0-2 FIX: 2×18650 at X=±29, Y=22, Z=-106 -> ZERO overlap with TT/mast/M4!)
  // =========================================================================
  addBox(gElectric, 118, 4, 76, 0, 64, -96, matFrame);
  addBox(gElectric, 86, 14, 62, 0, 76, -96, matPCB);
  for (const sign of [1, -1] as const) {
    const bx = sign * dSpec.batteryCenterX; // ±29
    addBox(gElectric, dSpec.batterySize[0], dSpec.batterySize[1], dSpec.batterySize[2], bx, dSpec.batteryCenterY, dSpec.batteryCenterZ, matServoBlk);
    const cell = new THREE.Mesh(track(new THREE.CylinderGeometry(9, 9, 65, 18)), matBattery);
    cell.rotation.x = Math.PI / 2;
    cell.position.set(bx, dSpec.batteryCenterY, dSpec.batteryCenterZ);
    gElectric.add(cell);
  }
  addBox(gElectric, 44, 18, 26, -32, 78, -68, matServoBlk);
  addBox(gElectric, 22, 16, 24, 56, 72, -132, matRedLock);

  // =========================================================================
  // 4. P0-02 REDESIGNED Ø40 BALL ELEVATOR (Aligned frame rot.x = -28.271°, skid + split cupped paddles + hood + ramps)
  // =========================================================================
  const [bsloY, bsloZ] = cSpec.bsloYZ;
  const [bshiY, bshiZ] = cSpec.bshiYZ;
  const C_BELT = Math.hypot(bshiY - bsloY, bshiZ - bsloZ); // 268.000 mm (GT2-608)
  const ty = (bshiY - bsloY) / C_BELT;
  const tz = (bshiZ - bsloZ) / C_BELT;
  const ny = -tz;
  const nz = ty;
  const rp36 = pulleyPitchRadius(cSpec.pulleyTeeth); // 11.459 mm
  const rp20 = pulleyPitchRadius(20); // 6.366 mm
  const rp48 = pulleyPitchRadius(48); // 15.279 mm
  const beltOuterN = rp36 + cSpec.beltThickness; // 13.659 mm

  // [P0-02a FIX] Exact right-handed Three.js alignment:
  // local +Y = belt lift tangent (0, ty, tz), local +Z = front carrying normal (0, ny, nz).
  const elevatorFrame = new THREE.Group();
  elevatorFrame.position.set(0, bsloY, bsloZ);
  elevatorFrame.rotation.x = Math.atan2(tz, ty); // -24.0 deg (66.0° incline from horizontal)!
  gIntake.add(elevatorFrame);

  // Twin structural side girders stopping strictly at n=10.5 -> leaves n∈[11.0..22.0] WIDE OPEN for belt drive lugs!
  const girderDepthN = cSpec.sideGirderMaxN - cSpec.sideGirderMinN; // 18.5 mm
  const girderMidN = (cSpec.sideGirderMaxN + cSpec.sideGirderMinN) / 2; // 1.25 mm
  for (const sign of [1, -1] as const) {
    const wallGrp = new THREE.Group();
    const wx = sign * (cSpec.sideWallInnerX + 1.5); // ±82.5
    addBox(wallGrp, 3, C_BELT + 12, girderDepthN, wx, C_BELT / 2, girderMidN, matFrame);
    // Quick-service hex bolts along structural girder
    for (const sBolt of [10, 68, 134, 200, 258]) {
      addCylX(wallGrp, 1.8, 5, wx, sBolt, girderMidN, matBrass, 8);
    }
    addBearingWithHousing(wallGrp, wx, 0, 0, true);
    addBearingWithHousing(wallGrp, wx, C_BELT, 0, true);
    // Internal belt-backing wear strip directly under carrying run X=±89
    addBox(wallGrp, 5, C_BELT - 12, 3, sign * cSpec.beltX, C_BELT / 2 - 2, 9.8, matAlu);
    elevatorFrame.add(wallGrp);
    if (sign === 1) nearSideObjects.push(wallGrp);
  }

  // NARROW STATIC CENTER SPINE SKID (X∈[-7,+7], 14 mm, face n=14.16, s∈[-9..C_BELT-2])
  const skidThick = 4;
  const spineLen = C_BELT + 7; // 275 mm
  const spineMidS = C_BELT / 2 - 5.5; // starts at -9, stops cleanly at C_BELT-2=266 into comb crest ramp!
  const spineMesh = addBox(
    elevatorFrame,
    cSpec.skidHalfWidthX * 2,
    spineLen,
    skidThick,
    0,
    spineMidS,
    cSpec.skidFaceN - skidThick / 2,
    matSkid
  );
  spineMesh.name = 'intake_spine';
  const spineBack = addBox(
    elevatorFrame,
    10,
    spineLen - 3,
    6,
    0,
    spineMidS,
    cSpec.skidFaceN - skidThick - 3,
    matAlu
  );
  spineBack.name = 'intake_spine_rib';

  // TWIN UPPER CENTERING LANE RAILS (X=±22.5, 45 mm clear lane, n=40..56.5, s∈[23..244])
  const laneRailThick = 2.5;
  const laneRailDepth = cSpec.centeringRailOuterN - cSpec.centeringRailInnerN;
  const laneRailMidN = (cSpec.centeringRailOuterN + cSpec.centeringRailInnerN) / 2;
  const hoodLenS = cSpec.frontHoodEndS - cSpec.frontHoodStartS; // 221 mm
  const hoodMidS = (cSpec.frontHoodEndS + cSpec.frontHoodStartS) / 2; // 133.5 mm
  for (const sign of [1, -1] as const) {
    const laneRail = addBox(
      elevatorFrame,
      laneRailThick,
      hoodLenS,
      laneRailDepth,
      sign * (cSpec.centeringLaneHalfWidthX + laneRailThick / 2),
      hoodMidS,
      laneRailMidN,
      matSkid
    );
    frontHoodObjects.push(laneRail);
  }

  // NARROW SINGLE-LANE TRANSPARENT PET HOOD (X∈[-26,+26], s∈[23.0..244.0])
  // Clears Method A roller R30 at α=66° by +2.9 mm AND keeps Pure-U return clear!
  const hoodMesh = addBox(
    elevatorFrame,
    cSpec.hoodHalfWidthX * 2,
    hoodLenS,
    cSpec.frontHoodThick,
    0,
    hoodMidS,
    cSpec.frontHoodInnerN + cSpec.frontHoodThick / 2,
    matPET
  );
  hoodMesh.name = 'intake_hood';
  frontHoodObjects.push(hoodMesh);
  // Removable clamping ribs tied to structural side girders outside paddle sweep (clear of Pure-U return!)
  for (const sRib of [32, 98, 162, 232]) {
    const rib = addBox(
      elevatorFrame,
      cSpec.hoodHalfWidthX * 2 + 8,
      6,
      3.5,
      0,
      sRib,
      cSpec.frontHoodInnerN + cSpec.frontHoodThick + 1.8,
      matAlu
    );
    frontHoodObjects.push(rib);
    for (const sign of [1, -1] as const) {
      const strut = addBox(elevatorFrame, 3, 5, 19, sign * (cSpec.hoodHalfWidthX + 1.5), sRib, 49, matAlu);
      frontHoodObjects.push(strut);
    }
  }

  // Transverse cross-section reference ring (visible ONLY in 'transverse' cutaway mode at s=130!)
  const crossPlane = new THREE.LineSegments(
    track(new THREE.EdgesGeometry(track(new THREE.BoxGeometry(176, 2, 54)))),
    track(new THREE.LineBasicMaterial({ color: 0xea580c }))
  );
  crossPlane.position.set(0, 130, 34);
  gCrossSectionGuide.add(crossPlane);
  gCrossSectionGuide.visible = false;
  elevatorFrame.add(gCrossSectionGuide);

  // P1 METHOD A: EXACT CONCENTRIC R66 LOWER CURVED BED centered at roller [72.20, 94.408]!
  // Offset centerline outward by +1.55 mm so inner tangent face sits strictly at R=66.0 (zero chord clipping!).
  const [rolYRef, rolZRef] = cSpec.rollerCenterYZ;
  const endArcAng = Math.atan2(-ny, -nz);
  const lowRampPts: [number, number][] = [];
  for (let i = 0; i <= 48; i++) {
    const a = -Math.PI / 2 + (endArcAng + Math.PI / 2) * (i / 48);
    const bedCenterR = cSpec.concentricBedRadiusMm + 1.55;
    const y = rolYRef + Math.sin(a) * bedCenterR;
    const z = rolZRef + Math.cos(a) * bedCenterR;
    lowRampPts.push([z, y]);
  }
  const lowerRampMesh = new THREE.Mesh(
    track(createExtrudedYZRibbon(lowRampPts, 3.0, cSpec.skidHalfWidthX * 2)),
    matSkid
  );
  lowerRampMesh.name = 'intake_concentric_bed';
  lowerRampMesh.castShadow = true;
  lowerRampMesh.receiveShadow = true;
  gIntake.add(lowerRampMesh);

  // Comb-slotted crest curve helper spanning u ∈ [0.514..0.576] -> stops strictly tangent at Z=-87.5 before Pure-U entry (0, 336.57, -86.0)!
  // Outward normal stays strictly UP/FORWARD (+Z/+Y) away from BSHI shaft without flipping!
  const crestSamples: { y: number; z: number; ny: number; nz: number }[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = 0.514 + (0.062 * i) / 24;
    const p = evaluateSerpentineBallPath(u);
    const pPrev = evaluateSerpentineBallPath(Math.max(0.50, u - 0.002));
    const pNext = evaluateSerpentineBallPath(Math.min(0.582, u + 0.002));
    const dz = pNext.z - pPrev.z;
    const dy = pNext.y - pPrev.y;
    const len = Math.hypot(dz, dy) || 1;
    let onz = dy / len;
    let ony = -dz / len;
    if (ony < 0) {
      onz = -onz;
      ony = -ony;
    }
    crestSamples.push({ y: p.y, z: p.z, ny: ony, nz: onz });
  }

  // Upper curved canopy wrapping cleanly over BSHI crest (+24.75 mm outward -> +3.5 mm clear above R=20!)
  const defPts: [number, number][] = crestSamples.map((pt) => [
    pt.z + pt.nz * 24.75,
    pt.y + pt.ny * 24.75,
  ]);
  const upperDeflector = new THREE.Mesh(
    track(createExtrudedYZRibbon(defPts, 2.5, cSpec.hoodHalfWidthX * 2)),
    matHoodCut
  );
  upperDeflector.name = 'intake_upper_canopy';
  gIntake.add(upperDeflector);
  frontHoodObjects.push(upperDeflector);

  // ESCALATOR COMB-PLATE CREST RAMP (width 16 mm, X∈[-8..+8], strictly BETWEEN twin ±[10..24] paddle blades!)
  // Centerline offset -23.8 mm (thick 3.0 -> top face -22.3 mm) keeps smooth >=20.0 mm contact clearance everywhere!
  const crestRampPts: [number, number][] = crestSamples.map((pt) => [
    pt.z - pt.nz * 23.8,
    pt.y - pt.ny * 23.8,
  ]);
  const upperRampMesh = new THREE.Mesh(
    track(createExtrudedYZRibbon(crestRampPts, 3.0, 16)),
    matSkid
  );
  upperRampMesh.name = 'intake_crest_ramp';
  upperRampMesh.castShadow = true;
  gIntake.add(upperRampMesh);

  // SOLID UPPER CATCH HOPPER ENCLOSURE directly under BSHI crest (ZERO open gap for ball to drop!)
  // 1) Rear backstop wall (-Z side, Z=-110.8 -> +2.2 mm clear of mast -113, >=20.4 mm from ball!)
  const vaneMesh = addBox(gIntake, 53.5, 44, 3.0, -0.5, 335.5, -110.8, matSkid);
  vaneMesh.name = 'intake_crest_guide';
  frontHoodObjects.push(vaneMesh);
  // 2) Left endcap wall (-X side, X=-26.8 -> inner face -25.3, +1.3 mm clear of blade X=-24.0!)
  const leftCatchWall = addBox(gIntake, 3.0, 44, 48, -26.8, 335.5, -86.0, matSkid);
  leftCatchWall.name = 'upper_catch_left_wall';
  leftCatchWall.castShadow = true;
  gIntake.add(leftCatchWall);
  // 3) Outer side-entry bridge floor (X∈[+24.6..+29.0] overlapping pure_u_trough arc=25.0!) sloped 3° to match Pure-U!
  const sideCatchFloor = addBox(gIntake, 4.4, 3.0, 48, 26.8, 312.75, -86.0, matSkid);
  sideCatchFloor.rotation.z = -3.0 * DEG;
  sideCatchFloor.name = 'upper_catch_side_floor';
  gIntake.add(sideCatchFloor);
  // 4) Twin outer front lip rails enclosing the top catch throat right up to the ascending canopy (X∈[+24.6..+29.0], Z=-62.0)
  const frontCatchCheek = addBox(gIntake, 4.4, 30, 3.0, 26.8, 327.0, -62.0, matSkid);
  frontCatchCheek.name = 'upper_catch_front_cheek';
  gIntake.add(frontCatchCheek);

  // Continuous shafts BSLO and BSHI
  addCylX(gIntake, 2.5, 206, 0, bsloY, bsloZ, matSteel, 16);
  addCylX(gIntake, 2.5, 224, 0, bshiY, bshiZ, matSteel, 16);

  // Twin CLOSED GT2 608 mm belts at X=±89 (OUTSIDE guide walls X=±81..84!) + 36T toothed pulleys
  const belt608Geo = track(createClosedBeltLoop(bsloY, bsloZ, rp36, bshiY, bshiZ, rp36, cSpec.beltWidth, cSpec.beltThickness));
  const p36Geo = track(createToothedWheel(36, rp36, 7, 1.5, 2.6));
  const beltPulleys: THREE.Mesh[] = [];
  for (const sign of [1, -1] as const) {
    const bx = sign * cSpec.beltX; // ±89
    const bl = new THREE.Mesh(belt608Geo, matBelt);
    bl.position.x = bx;
    bl.castShadow = true;
    const pLo = new THREE.Mesh(p36Geo, matAlu);
    pLo.position.set(bx, bsloY, bsloZ);
    const pHi = new THREE.Mesh(p36Geo, matAlu);
    pHi.position.set(bx, bshiY, bshiZ);
    gIntake.add(bl, pLo, pHi);
    beltPulleys.push(pLo, pHi);
    if (sign === 1) nearSideObjects.push(bl, pLo, pHi);
  }

  // [CLEAR CREST FIX] 8 PAIRS OF NARROWED TWIN-CHEEK CUPPED PADDLES (X∈[±10..±24]) + LOW-PROFILE DRIVE BARS (X∈[±24..±89], n≤17.5)!
  // Cradles 100% of every centered Ø40 ball cheek [10..20] (chord 34.6 mm = 86.6%) while keeping outer span 20.5 mm LOWER under Pure-U!
  const paddles: THREE.Group[] = [];
  const paddleSpanX = cSpec.paddleOuterX - cSpec.paddleInnerX; // 14 mm each side [10..24]
  const paddleMidX = cSpec.paddleInnerX + paddleSpanX / 2; // 17 mm
  const paddleReachN = cSpec.paddleTipN - beltOuterN; // 24.34 mm outward from belt outer!
  const driveBarSpanX = cSpec.beltX - cSpec.paddleOuterX + 3;
  const driveBarMidX = (cSpec.paddleOuterX + cSpec.beltX) / 2;
  const driveBarDepthN = cSpec.paddleDriveBarTopN - beltOuterN; // ~3.84 mm (n∈[13.66..17.5]!)
  for (let i = 0; i < 8; i++) {
    const pGrp = new THREE.Group();
    pGrp.name = `elevator_paddle_${i}`;
    for (const sign of [1, -1] as const) {
      // Lifting blade stopping flush at paddleReachN (max Y over BSHI = 273.98 mm!)
      addBox(pGrp, paddleSpanX, 3.0, paddleReachN - 1.5, sign * paddleMidX, 0, (paddleReachN - 1.5) / 2, matPaddle);
      // Upward-cupped retention lip kept flush inside n<=38.0
      const lip = addBox(pGrp, paddleSpanX, 3.6, 2.2, sign * paddleMidX, 1.5, paddleReachN - 1.2, matPaddle);
      lip.rotation.x = 0.22;
      // Bottom stiffening gusset rib
      addBox(pGrp, paddleSpanX - 2, 3.5, 3.0, sign * paddleMidX, -2.2, 4.0, matPaddle);
      // Low-profile aluminum/steel drive strap bridging X=±24 through open girder slot (n∈[11..22]) directly to belt clamp X=±89!
      const lug = addBox(
        pGrp,
        driveBarSpanX,
        4.6,
        Math.max(2.6, driveBarDepthN),
        sign * driveBarMidX,
        0,
        Math.max(1.3, driveBarDepthN / 2),
        matAlu
      );
      if (sign === 1) nearSideObjects.push(lug);
    }
    gIntake.add(pGrp);
    paddles.push(pGrp);
  }

  // M3 motor + CLOSED GT2 190 mm boost belt (48T -> 20T, C=60.341 mm exact)
  const m3Y = bshiY;
  const m3Z = bshiZ - 60.341;
  addBox(gIntake, 66, 30, 38, -42, m3Y, m3Z, matYellowTT);
  addBox(gIntake, 6, 28, 72, -82, m3Y, bshiZ - 30, matFrame);
  addCylX(gIntake, 2.5, 34, -90, m3Y, m3Z, matSteel, 14);
  const p48M3 = new THREE.Mesh(track(createToothedWheel(48, rp48, 7, 1.5, 2.6)), matAlu);
  p48M3.position.set(-100, m3Y, m3Z);
  const p20M3 = new THREE.Mesh(track(createToothedWheel(20, rp20, 7, 1.5, 2.6)), matAlu);
  p20M3.position.set(-100, bshiY, bshiZ);
  const belt190 = new THREE.Mesh(
    track(createClosedBeltLoop(m3Y, m3Z, rp48, bshiY, bshiZ, rp20, 6, 2.0)),
    matBelt
  );
  belt190.position.x = -100;
  gIntake.add(p48M3, p20M3, belt190);
  beltPulleys.push(p48M3, p20M3);

  // [UNIFORM INTAKE FIX] REVERSING JACK (20:20 closed 200 mm belt, C=80.000 exact)
  // -> EXTERNAL m1.0 15T:35T (C=25.000 mm, clears 625ZZ OD16 by +9.0 mm!) -> Ø60 Foam Roller (v_r/v_b = 1.122x!)
  const [rolY, rolZ] = cSpec.rollerCenterYZ; // [72.20, 88.0] -> uniform squeeze δ = 4.00 mm!
  const [jackY, jackZ] = cSpec.jackCenterYZ; // [95.712, 79.505] exact circle-circle intersection!
  const revRatio = cSpec.revGearPinionTeeth / cSpec.revGearDrivenTeeth; // 15 / 35 = 0.42857
  const jackGrp = new THREE.Group();
  addCylX(jackGrp, 2.5, 28, 98, jackY, jackZ, matSteel, 14);
  addBearingWithHousing(jackGrp, 88, jackY, jackZ, false);
  const p20Bslo = new THREE.Mesh(track(createToothedWheel(20, rp20, 7, 1.4, 2.6)), matAlu);
  p20Bslo.position.set(98, bsloY, bsloZ);
  const p20Jack = new THREE.Mesh(track(createToothedWheel(20, rp20, 7, 1.4, 2.6)), matAlu);
  p20Jack.position.set(98, jackY, jackZ);
  const beltJack = new THREE.Mesh(
    track(createClosedBeltLoop(bsloY, bsloZ, rp20, jackY, jackZ, rp20, 6, 2.0)),
    matBelt
  );
  beltJack.position.x = 98;
  const gearPinion = new THREE.Mesh(
    track(createToothedWheel(cSpec.revGearPinionTeeth, cSpec.revGearPinionTeeth * cSpec.revGearModule * 0.5, 6, 1.8, 2.6)),
    matBrass
  );
  gearPinion.position.set(106, jackY, jackZ);
  const gearDriven = new THREE.Mesh(
    track(createToothedWheel(cSpec.revGearDrivenTeeth, cSpec.revGearDrivenTeeth * cSpec.revGearModule * 0.5, 6, 1.8, 2.6)),
    matBrass
  );
  gearDriven.position.set(106, rolY, rolZ);
  jackGrp.add(p20Bslo, p20Jack, beltJack, gearPinion, gearDriven);
  gIntake.add(jackGrp);
  nearSideObjects.push(jackGrp);

  // Foam intake roller Ø60 × 156 mm (flanged bearings both sides, zero floating!)
  const rollerMesh = new THREE.Group();
  rollerMesh.name = 'intake_roller';
  rollerMesh.position.set(0, rolY, rolZ);
  const foam = new THREE.Mesh(track(new THREE.CylinderGeometry(cSpec.rollerDia / 2, cSpec.rollerDia / 2, 156, 28)), matFoam);
  foam.name = 'intake_roller_foam';
  foam.rotation.z = Math.PI / 2;
  foam.castShadow = true;
  rollerMesh.add(foam);
  for (let i = 0; i < 4; i++) {
    // Internal stiffening core bars recessed INSIDE Ø40 core (radius 20 mm) so rigid metal NEVER touches squeezed Ø40 ball!
    const st = new THREE.Mesh(track(new THREE.BoxGeometry(156.6, 4, 38)), matAlu);
    st.name = `intake_roller_core_${i}`;
    st.rotation.x = (i * Math.PI) / 4;
    rollerMesh.add(st);
  }
  gIntake.add(rollerMesh);
  addCylX(gIntake, 2.5, 224, 0, rolY, rolZ, matSteel, 14);
  for (const sign of [1, -1] as const) {
    const brg = addBearingWithHousing(gIntake, sign * 84, rolY, rolZ, false);
    const arm = addBox(gIntake, 4, 64, 16, sign * 84, 49, rolZ - 4, matAlu);
    if (sign === 1) nearSideObjects.push(brg, arm);
  }

  // PET1 intake comb sheet (Z=61..96, seamless flush behind beveled lead-in Z=114..96!)
  const combMesh = addBox(gIntake, 168, 2.0, 35, 0, cSpec.petCombTopY - 1.0, 78.5, matPET);
  combMesh.name = 'intake_comb';
  const leadPts: [number, number][] = [
    [cSpec.petLeadInFrontZ, 0.8],
    [106, 2.75],
    [96, cSpec.petCombTopY - 1.0],
  ];
  const leadMesh = new THREE.Mesh(track(createExtrudedYZRibbon(leadPts, 2.0, 160)), matPET);
  leadMesh.name = 'intake_lead_in';
  gIntake.add(leadMesh);

  // [UNIFORM INTAKE FIX] SYMMETRIC FRONT V-FUNNEL CENTERING JAWS (X=±78 -> ±22.5, Z=138 -> 88, Y=4..34)
  // Guides ANY off-center Ø40 ball smoothly onto the central 45 mm lane BEFORE elevator entry!
  // Clears Ø60 roller bottom (Y=42.2) by +8.2 mm & Ø56 caster keepout (±88) by +10 mm!
  for (const sign of [1, -1] as const) {
    const jStart = new THREE.Vector3(sign * cSpec.funnelOuterHalfWidthX, 19, cSpec.funnelStartZ);
    const jEnd = new THREE.Vector3(sign * (cSpec.centeringLaneHalfWidthX + 1.5), 19, cSpec.funnelEndZ);
    const jDir = new THREE.Vector3().subVectors(jEnd, jStart);
    const jLen = jDir.length();
    const jaw = new THREE.Mesh(track(new THREE.BoxGeometry(3.0, cSpec.funnelTopY - 4, jLen)), matAlu);
    jaw.position.addVectors(jStart, jEnd).multiplyScalar(0.5);
    jaw.rotation.y = Math.atan2(jDir.x, jDir.z);
    jaw.castShadow = true;
    gIntake.add(jaw);
    // Low-friction inner rub strip along jaw face
    const strip = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 18, jLen - 4)), matSkid);
    strip.position.copy(jaw.position);
    strip.position.x -= sign * 1.8;
    strip.rotation.y = jaw.rotation.y;
    gIntake.add(strip);
    if (sign === 1) nearSideObjects.push(jaw, strip);
  }

  // =========================================================================
  // 5. CONTINUOUS SWEPT PURE-U 8-BALL GRAVITY MAGAZINE (over +X wheel arch, opposite flag arm!)
  //    45 mm inner width, 3 mm walls/floor, translucent removable PET snap-lid, directional arrows 1→8!
  // =========================================================================
  // Rear backstop wall (-Z outer side, u ∈ [-25.5..-22.5]) starts at arc=0 to catch incoming crest ball smoothly!
  const backWallProfile: [number, number][] = [
    [-25.5, -23.0],
    [-22.5, -23.0],
    [-22.5, 11.0],
    [-25.5, 11.0],
  ];
  const pureURearWall = new THREE.Mesh(
    track(createSweptProfileAlongPureU(backWallProfile, 128, 0, PURE_U_LENGTH_MM)),
    matSkid
  );
  pureURearWall.name = 'pure_u_rear_wall';
  pureURearWall.castShadow = true;
  pureURearWall.receiveShadow = true;
  gHopper.add(pureURearWall);

  // Floor + front wall start at arc=25.0 mm (overlapping upper_catch_side_floor seamlessly clear of blade X=+24.0!)
  const uProfile: [number, number][] = [
    [-22.5, -23.0],
    [25.5, -23.0],
    [25.5, 11.0],
    [22.5, 11.0],
    [22.5, -20.0],
    [-22.5, -20.0],
  ];
  const pureUTrough = new THREE.Mesh(
    track(createSweptProfileAlongPureU(uProfile, 120, 25.0, PURE_U_LENGTH_MM)),
    matSkid
  );
  pureUTrough.name = 'pure_u_trough';
  pureUTrough.castShadow = true;
  pureUTrough.receiveShadow = true;
  gHopper.add(pureUTrough);

  // Removable translucent PET snap-lid starting at arc=25 mm (flush with upper curved canopy, +2.0 mm clear above ball top!)
  const lidProfile: [number, number][] = [
    [-25.5, 22.0],
    [25.5, 22.0],
    [25.5, 24.5],
    [-25.5, 24.5],
  ];
  const pureULid = new THREE.Mesh(
    track(createSweptProfileAlongPureU(lidProfile, 120, 25.0, PURE_U_LENGTH_MM)),
    matPET
  );
  pureULid.name = 'pure_u_lid';
  gHopper.add(pureULid);
  frontHoodObjects.push(pureULid);

  // Directional flow arrows pointing 1 → 8 downhill along Pure-U floor toward S3!
  const arrowGeo = track(new THREE.ConeGeometry(4.5, 14, 8));
  arrowGeo.rotateX(Math.PI / 2);
  const arrowMat = track(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  for (let i = 0; i < 8; i++) {
    const sPos = (i + 0.5) * (PURE_U_LENGTH_MM / 8);
    const pt = evaluatePureUAtArcMm(sPos);
    const arrow = new THREE.Mesh(arrowGeo, arrowMat);
    arrow.name = `pure_u_flow_arrow_${i}`;
    arrow.position.set(pt.x, pt.y + 27.5, pt.z);
    arrow.lookAt(pt.x + pt.tx * 20, pt.y + 27.5 + pt.ty * 20, pt.z + pt.tz * 20);
    gHopper.add(arrow);
  }

  // Slot markers along Pure-U showing exact 8 FIFO resting centers
  const slotRingGeo = track(new THREE.TorusGeometry(20, 0.7, 6, 24));
  slotRingGeo.rotateX(Math.PI / 2);
  const slotRingMat = track(new THREE.MeshBasicMaterial({ color: 0x0f766e, transparent: true, opacity: 0.35 }));
  PURE_U_8_SLOTS.forEach((sl, idx) => {
    const ring = new THREE.Mesh(slotRingGeo, slotRingMat);
    ring.name = `pure_u_slot_ring_${idx}`;
    ring.position.set(sl.x, sl.y - 19, sl.z);
    gHopper.add(ring);
  });

  // Structural aluminum stanchions anchored SOLIDLY under Pure-U floor (computed directly from curve height - 23.6 mm!)
  const archStanchionArcs = [132, 168];
  archStanchionArcs.forEach((arcPos, idx) => {
    const pt = evaluatePureUAtArcMm(arcPos);
    const topY = pt.y - 23.6; // flush underneath floor bottom (zero protrusion into track!)
    const foot = addBox(gHopper, 18, 4, 18, pt.x, dSpec.archDeckBottomY + 5, pt.z, matFrame);
    const colH = Math.max(20, topY - (dSpec.archDeckBottomY + 3));
    const col = addBox(gHopper, 8, colH, 10, pt.x, dSpec.archDeckBottomY + 3 + colH / 2, pt.z, matAlu);
    col.name = `pure_u_arch_stanchion_${idx}`;
    nearSideObjects.push(foot, col);
  });
  // Forward support stanchion under curve exit heading to chassis front deck (zero clash with ball path!)
  const frontArcPt = evaluatePureUAtArcMm(248);
  const frontTopY = frontArcPt.y - 23.6;
  const frontColH = Math.max(20, frontTopY - 11);
  const frontSupport = addBox(
    gHopper,
    8,
    frontColH,
    10,
    frontArcPt.x,
    11 + frontColH / 2,
    frontArcPt.z,
    matAlu
  );
  frontSupport.name = 'pure_u_front_stanchion';
  nearSideObjects.push(frontSupport);

  // Distinct per-ID ball palette so every ball B1..B8 is uniquely trackable in 3D (NO static fake balls!)
  const ballGeo = track(new THREE.SphereGeometry(20, 20, 16));
  const idBallColors = [
    0xf97316, 0x22c55e, 0xeab308, 0x10b981,
    0xfb923c, 0x4ade80, 0xf59e0b, 0x14b8a6,
  ];
  const idBallMats = idBallColors.map((hex) =>
    track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.25, metalness: 0.08 }))
  );
  const testBalls: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const tb = new THREE.Mesh(ballGeo, idBallMats[i]);
    tb.castShadow = true;
    tb.visible = false;
    gBallTest.add(tb);
    testBalls.push(tb);
  }

  // =========================================================================
  // 6. S1 CHUTE (MG996R -> closed 25:20 belt -> dual-bearing shaft) + S3 2-FINGER SEQUENTIAL GATE
  // =========================================================================
  const chutePivot = new THREE.Group();
  chutePivot.position.set(0, 190, 90);
  gChute.add(chutePivot);
  // Twin stub axles at X=±[30..102] leaving rolling floor X∈[-26.5..+26.5] 100% open (no shaft poking into ball path!)
  for (const sign of [1, -1] as const) {
    const stub = addCylX(gChute, 2.5, 72, sign * 66, 190, 90, matSteel, 14);
    stub.name = sign === 1 ? 's1_stub_axle_left' : 's1_stub_axle_right';
    const up = addBox(gChute, 6, 136, 14, sign * 86, 124, 90, matAlu);
    const brg = addBearingWithHousing(gChute, sign * 86, 190, 90, false);
    if (sign === 1) nearSideObjects.push(stub, up, brg);
  }
  const s1Y = 159.542;
  const s1Grp = new THREE.Group();
  addBox(s1Grp, 24, 42, 42, 72, s1Y, 90, matServoBlk);
  const p25S1 = new THREE.Mesh(track(createToothedWheel(25, pulleyPitchRadius(25), 6, 1.4, 2.6)), matAlu);
  p25S1.position.set(96, s1Y, 90);
  const p20S1 = new THREE.Mesh(track(createToothedWheel(20, rp20, 6, 1.4, 2.6)), matAlu);
  p20S1.position.set(96, 190, 90);
  const beltS1 = new THREE.Mesh(
    track(createClosedBeltLoop(s1Y, 90, pulleyPitchRadius(25), 190, 90, rp20, 6, 1.8)),
    matBelt
  );
  beltS1.position.x = 96;
  s1Grp.add(p25S1, p20S1, beltS1);
  gChute.add(s1Grp);
  nearSideObjects.push(s1Grp);

  // Top surface of chute_floor aligned to EXACT localY = 0.0 (ballCenterLocalY = 20.0, zero overlap!)
  const chFloor = addBox(chutePivot, 56, 3, 180, 0, -1.5, 90, matAlu);
  chFloor.name = 'chute_floor';
  const chWallL = addBox(chutePivot, 3, 30, 180, 28, 13.5, 90, matFrame);
  chWallL.name = 'chute_wall_left';
  const chWallR = addBox(chutePivot, 3, 30, 180, -28, 13.5, 90, matFrame);
  chWallR.name = 'chute_wall_right';
  nearSideObjects.push(chWallL);

  // FIXED +Z BRIDGE feeding dead-center from Pure-U exit (0, 219, 42) to Z=85 (inside S1's ±26.5 walls!)
  const bridgeLen = S3_CHAMBER_SPEC.bridgeEndZ - S3_CHAMBER_SPEC.bridgeWaitZ;
  const bridgeDy = S3_CHAMBER_SPEC.bridgeEndY - S3_CHAMBER_SPEC.bridgeWaitY;
  const bridgeSlopeRad = Math.atan2(-bridgeDy, bridgeLen);
  const bridgeHyp = Math.hypot(bridgeLen, bridgeDy);
  const bridgeMidY =
    (S3_CHAMBER_SPEC.bridgeWaitY + S3_CHAMBER_SPEC.bridgeEndY) / 2 -
    21.55 / Math.cos(bridgeSlopeRad);
  const bridgeMidZ = (S3_CHAMBER_SPEC.bridgeWaitZ + S3_CHAMBER_SPEC.bridgeEndZ) / 2;
  const bridgeGrp = new THREE.Group();
  bridgeGrp.position.set(0, bridgeMidY, bridgeMidZ);
  bridgeGrp.rotation.x = bridgeSlopeRad;
  const bFloor = addBox(bridgeGrp, 49, 3, bridgeHyp, 0, 0, 0, matSkid);
  bFloor.name = 's3_bridge_trough';
  const bWallL = addBox(bridgeGrp, 2.0, 18, bridgeHyp, 23.5, 10.5, 0, matFrame);
  bWallL.name = 's3_bridge_wall_left';
  const bWallR = addBox(bridgeGrp, 2.0, 18, bridgeHyp, -23.5, 10.5, 0, matFrame);
  bWallR.name = 's3_bridge_wall_right';
  gChute.add(bridgeGrp);

  // Retractable bridge stop pin at Z=63.0 (thick 2.0 -> back face exact 62.0 mm touching B1 nose at Z=42.0!)
  const stopClosedY = S3_CHAMBER_SPEC.bridgeWaitY - 3.5;
  const stopOpenY = S3_CHAMBER_SPEC.bridgeWaitY + 36.0;
  const s3BridgeStop = addBox(gChute, 20, 28, 2.0, 0, stopClosedY, S3_CHAMBER_SPEC.bridgeStopZ, matRedLock);
  s3BridgeStop.name = 's3_bridge_stop';

  const s3Servo = addBox(chutePivot, 14, 24, 28, 36, 22, 72, matServoBlu);
  s3Servo.name = 's3_servo';
  const s3RearFinger = addBox(
    chutePivot,
    50,
    S3_CHAMBER_SPEC.fingerHeightMm,
    6,
    0,
    S3_CHAMBER_SPEC.fingerClosedLocalY,
    S3_CHAMBER_SPEC.rearFingerLocalZ,
    matPaddle
  );
  s3RearFinger.name = 's3_rear_finger';
  const s3FrontFinger = addBox(
    chutePivot,
    50,
    S3_CHAMBER_SPEC.fingerHeightMm,
    6,
    0,
    S3_CHAMBER_SPEC.fingerClosedLocalY,
    S3_CHAMBER_SPEC.frontFingerLocalZ,
    matRedLock
  );
  s3FrontFinger.name = 's3_front_finger';
  const demoDischargeBall = new THREE.Mesh(ballGeo, matBallGreen);
  demoDischargeBall.visible = false;
  chutePivot.add(demoDischargeBall);

  // =========================================================================
  // 7. TRUE PARALLELOGRAM FLAG ARM (S4 20:30 + S2 clamp -> FLAG STAYS 0° UPRIGHT!)
  // =========================================================================
  addBox(gFlag, 14, 286, 22, -104, 188, -10, matFrame);
  addBearingWithHousing(gFlag, -104, 330, -10, false);
  const s4Y = 258.07;
  const legacyS4Box = addBox(gFlag, 24, 42, 42, -96, s4Y, -10, matServoBlk);
  legacyS4Box.name = 'legacy_s4_servo';
  const p20S4 = new THREE.Mesh(track(createToothedWheel(20, rp20, 6, 1.4, 2.6)), matAlu);
  p20S4.position.set(-116, s4Y, -10);
  const p30S4 = new THREE.Mesh(track(createToothedWheel(30, pulleyPitchRadius(30), 6, 1.4, 2.6)), matAlu);
  p30S4.position.set(-116, 330, -10);
  const beltS4 = new THREE.Mesh(
    track(createClosedBeltLoop(s4Y, -10, rp20, 330, -10, pulleyPitchRadius(30), 6, 1.8)),
    matBelt
  );
  beltS4.position.x = -116;
  gFlag.add(p20S4, p30S4, beltS4);

  const flagArmLen = 210;
  const flagPivotY = 330;
  const flagPivotZ = -10;
  const flagMainArm = new THREE.Group();
  flagMainArm.position.set(-108, flagPivotY, flagPivotZ);
  addBox(flagMainArm, 8, flagArmLen, 10, 0, -flagArmLen / 2, 0, matAlu);
  gFlag.add(flagMainArm);

  const flagTieArm = new THREE.Group();
  flagTieArm.position.set(-100, flagPivotY, flagPivotZ + 18);
  addBox(flagTieArm, 5, flagArmLen, 6, 0, -flagArmLen / 2, 0, matSteel);
  gFlag.add(flagTieArm);

  const flagHead = new THREE.Group();
  addBox(flagHead, 30, 26, 26, 0, 0, 6, matFrame);
  const legacyS2Box = addBox(flagHead, 16, 24, 22, 18, 2, 4, matServoBlu);
  legacyS2Box.name = 'legacy_s2_servo';
  const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(4, 4, 135, 14)), matAlu);
  pole.position.set(0, 68, 12);
  flagHead.add(pole);
  const leaf = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 60, 90)), matFlagRed);
  leaf.position.set(0, 105, 57);
  flagHead.add(leaf);
  const star = new THREE.Mesh(track(new THREE.CylinderGeometry(14, 14, 3.2, 5)), matFlagGold);
  star.rotation.z = Math.PI / 2;
  star.position.set(0, 105, 57);
  flagHead.add(star);
  gFlag.add(flagHead);

  // =========================================================================
  // 8. TELESCOPING MAST + BRIDGED M4 WINCH + DUAL-PAWL 18T RATCHET + DYNAMIC 2-FALL CABLE
  // =========================================================================
  const legacyMastOuter = addBox(gClimb, 22, 380, 22, 0, 210, -124, matAlu);
  const mastBasePad = addBox(gClimb, 64, 8, 36, 0, 22, -124, matFrame);
  mastBasePad.name = 'mast_base_pad';

  const m4Y = 60.374;
  const legacyM4Box = addBox(gClimb, 44, 30, 70, 16, m4Y, -98, matYellowTT);
  legacyM4Box.name = 'legacy_m4_motor';
  const drshY = 115;
  const drshZ = -98;
   // Relocate winch drum reel groove, pulleys, and 2-fall cable to X=-20, Z=-106 (+9.7 mm clear of crest ball!)
  const legacyDrumShaft = addCylX(gClimb, 2.5, 106, 14, drshY, drshZ, matSteel, 16);
  const legacyWinchBrgL = addBearingWithHousing(gClimb, -28, drshY, drshZ, false);
  const legacyWinchBrgR = addBearingWithHousing(gClimb, 42, drshY, drshZ, false);
  const legacyWinchPostL = addBox(gClimb, 6, 70, 22, -28, 82, drshZ, matFrame);
  const legacyWinchPostR = addBox(gClimb, 6, 70, 22, 42, 82, drshZ, matFrame);
  const winchDrum = new THREE.Mesh(track(new THREE.CylinderGeometry(15, 15, 36, 24)), matBrass);
  winchDrum.rotation.z = Math.PI / 2;
  winchDrum.position.set(-6, drshY, drshZ);
  gClimb.add(winchDrum);
  const p20M4 = new THREE.Mesh(track(createToothedWheel(20, rp20, 7, 1.4, 2.6)), matAlu);
  p20M4.position.set(55, m4Y, drshZ);
  const p80M4 = new THREE.Mesh(track(createToothedWheel(80, pulleyPitchRadius(80), 7, 1.5, 2.6)), matAlu);
  p80M4.position.set(55, drshY, drshZ);
  const beltM4 = new THREE.Mesh(
    track(createClosedBeltLoop(m4Y, drshZ, rp20, drshY, drshZ, pulleyPitchRadius(80), 6, 2.0)),
    matBelt
  );
  beltM4.position.x = 55;
  const legacyM4Shaft = addCylX(gClimb, 2.5, 26, 46, m4Y, drshZ, matSteel, 12);
  gClimb.add(p20M4, p80M4, beltM4);

  const ratchetWheel = new THREE.Mesh(track(createToothedWheel(18, 18, 6, 3.2, 2.6)), matSteel);
  ratchetWheel.position.set(28, drshY, drshZ);
  gClimb.add(ratchetWheel);
  const legacyPawl1 = addBox(gClimb, 5, 16, 12, 28, drshY + 21, drshZ - 8, matRedLock);
  const legacyPawl2 = addBox(gClimb, 5, 16, 12, 28, drshY + 18, drshZ + 12, matRedLock);
  const legacyS5Box = addBox(gClimb, 22, 34, 34, 62, 146, -68, matServoBlk);
  legacyS5Box.name = 'legacy_s5_servo';

  const mastUpper = new THREE.Group();
  const legacyMastInner = addBox(mastUpper, 15, 360, 15, 0, 260, -124, matSteel);
  addBox(mastUpper, 86, 16, 42, 0, 444, -124, matFrame);
  addBox(mastUpper, 8, 22, 30, -34, 434, -124, matRedLock);
  addBox(mastUpper, 8, 22, 30, 34, 434, -124, matRedLock);
  const cableX = -20;
  const cableZ = -106;
  const movPul = addCylX(mastUpper, 10, 8, cableX, 150, cableZ, matBrass, 18);
  movPul.name = 'MOV_PUL';
  // Standoff bracket anchoring moving pulley to mastUpper
  const legacyMovBrkt = addBox(mastUpper, 16, 12, 18, -12, 150, -115, matAlu);
  gClimb.add(mastUpper);

  const topPul = addCylX(gClimb, 10, 8, cableX, 398, cableZ, matBrass, 18);
  topPul.name = 'winch_top_pulley';
  const legacyTopBrkt = addBox(gClimb, 16, 12, 18, -12, 398, -115, matAlu);

  // =========================================================================
  // F1-610 EXTENDED MAST (chồng ban đầu 390 mm, còn 130 mm ở +260 mm!)
  // - Ống ngoài: Y ∈ [20, 420] (dài 400 mm) + bạc dẫn hướng/chặn đỉnh Y=420
  // - Ống trong: Y ∈ [30, 440] (dài 410 mm) tại ext=0 + vòng chặn đáy Y=30 (+4 mm trên bệ Y=26)
  // - Puly móc neo 2:1 thật gắn trên đỉnh ống trong (điểm tựa ngoài khi leo!) tại (-20, 428, -106)
  // =========================================================================
  const f1MastOuter = addBox(gClimb, 22, 400, 22, 0, 220, -124, matAlu);
  f1MastOuter.name = 'f1_mast_outer_400';
  const f1MastTopCollar = addBox(gClimb, 28, 10, 28, 0, 417, -124, matFrame);
  f1MastTopCollar.name = 'f1_mast_top_collar';
  const f1MastInner = addBox(mastUpper, 15, 410, 15, 0, 235, -124, matSteel);
  f1MastInner.name = 'f1_mast_inner_410';
  const f1MastBotStop = addBox(mastUpper, 18, 5, 18, 0, 32.5, -124, matRedLock);
  f1MastBotStop.name = 'f1_mast_bottom_stop';
  const f1HookPulley = addCylX(mastUpper, 10, 8, cableX, 428, cableZ, matBrass, 20);
  f1HookPulley.name = 'f1_mast_hook_pulley_2to1';
  const f1HookPulBrkt = addBox(mastUpper, 16, 12, 20, -12, 428, -115, matAlu);
  f1HookPulBrkt.name = 'f1_mast_hook_pulley_bracket';
  const f1MastMeshes = [f1MastOuter, f1MastTopCollar, f1MastInner, f1MastBotStop, f1HookPulley, f1HookPulBrkt];
  for (const m of f1MastMeshes) m.visible = false;
  const cabGeo = track(new THREE.CylinderGeometry(1.2, 1.2, 1, 8));
  const cabSeg1 = new THREE.Mesh(cabGeo, matCable);
  cabSeg1.name = 'winch_cable_1';
  const cabSeg2 = new THREE.Mesh(cabGeo, matCable);
  cabSeg2.name = 'winch_cable_2';
  const cabSeg3 = new THREE.Mesh(cabGeo, matCable);
  cabSeg3.name = 'winch_cable_3';
  gClimb.add(cabSeg1, cabSeg2, cabSeg3);
  const pDrum = new THREE.Vector3(cableX, drshY + 15, drshZ);
  const pTop = new THREE.Vector3(cableX, 398, cableZ);
  const pMov = new THREE.Vector3(cableX, 150, cableZ);
  const pAnch = new THREE.Vector3(cableX, 398, cableZ + 6);

  // Subtle protective polycarbonate shell panels
  addBox(gShell, 286, 120, 2, 0, 110, 134, matShell);
  addBox(gShell, 286, 120, 2, 0, 110, -148, matShell);

  // Legal competition envelope 300 × 500 × 300 wireframe
  const envBox = new THREE.LineSegments(
    track(new THREE.EdgesGeometry(track(new THREE.BoxGeometry(300, 500, 300)))),
    track(new THREE.LineBasicMaterial({ color: 0xdc2626 }))
  );
  envBox.position.set(0, 250, -6);
  envBox.visible = false;
  robot.add(envBox);

  // Full FANROC T01 arena
  const fanroc = buildFanrocFieldScene();
  fanroc.group.visible = false;
  root.add(fanroc.group);
  track(fanroc);

  // =========================================================================
  // 9. R2 DIAGNOSTIC OVERLAYS: SPACE AUDIT + TRAJECTORY RIBBON + COLLISION ZONES
  // =========================================================================
  const gSpaceAudit = new THREE.Group();
  const gTrajectory = new THREE.Group();
  const gCollisions = new THREE.Group();
  gSpaceAudit.visible = false;
  gTrajectory.visible = true; // show real ball trajectory path cleanly by default!
  gCollisions.visible = false;
  robot.add(gSpaceAudit, gTrajectory, gCollisions);

  const auditColorMap: Record<SpaceAuditCategory, number> = {
    occupied: 0x334155,
    ball_candidate: 0x16a34a,
    sweep_keepout: 0xf59e0b,
    forbidden: 0xdc2626,
  };
  for (const z of SPACE_AUDIT_ZONES) {
    const hex = auditColorMap[z.category];
    const geo = track(new THREE.BoxGeometry(z.size[0], z.size[1], z.size[2]));
    const mat = track(
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: z.category === 'ball_candidate' ? 0.22 : 0.16,
        depthWrite: false,
      })
    );
    const box = new THREE.Mesh(geo, mat);
    box.position.set(z.center[0], z.center[1], z.center[2]);
    const edges = new THREE.LineSegments(
      track(new THREE.EdgesGeometry(geo)),
      track(new THREE.LineBasicMaterial({ color: hex }))
    );
    edges.position.copy(box.position);
    gSpaceAudit.add(box, edges);

    if (z.category === 'forbidden') {
      const colMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
        })
      );
      const colBox = new THREE.Mesh(geo, colMat);
      colBox.position.copy(box.position);
      const colEdge = new THREE.LineSegments(
        track(new THREE.EdgesGeometry(geo)),
        track(new THREE.LineBasicMaterial({ color: 0xb91c1c }))
      );
      colEdge.position.copy(box.position);
      gCollisions.add(colBox, colEdge);
    }
  }

  // Real continuous ball trajectory line from floor -> roller -> elevator -> serpentine Slot 7 -> Slot 0!
  const trajPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 140; i++) {
    const p = evaluateSerpentineBallPath(i / 140);
    trajPts.push(new THREE.Vector3(p.x, p.y, p.z));
  }
  const trajGeo = track(new THREE.BufferGeometry().setFromPoints(trajPts));
  const trajLine = new THREE.Line(
    trajGeo,
    track(new THREE.LineBasicMaterial({ color: 0x0284c7 }))
  );
  gTrajectory.add(trajLine);

  // Subtle cleanup note: keep unused materials referenced harmlessly
  void matBallTest;

  // Explode vectors per sub-assembly
  const explodeGroups: [THREE.Group, THREE.Vector3][] = [
    [gChassis, new THREE.Vector3(0, -40, 0)],
    [gDrive, new THREE.Vector3(0, -20, -40)],
    [gElectric, new THREE.Vector3(0, 15, -75)],
    [gIntake, new THREE.Vector3(0, 0, 85)],
    [gHopper, new THREE.Vector3(0, 95, 0)],
    [gChute, new THREE.Vector3(0, 40, 120)],
    [gFlag, new THREE.Vector3(-110, 20, 20)],
    [gClimb, new THREE.Vector3(0, 30, -110)],
  ];

  const applyKinematics = (k: V22MechKinematics) => {
    for (const [grp, vec] of explodeGroups) {
      grp.position.copy(vec).multiplyScalar(k.explode);
    }

    wheelL.rotation.x = k.wheelAngleL;
    wheelR.rotation.x = k.wheelAngleR;

    for (let i = 0; i < casterForks.length; i++) {
      casterForks[i].rotation.y = k.casterYawRad;
      casterWheels[i].rotation.x = k.wheelAngleL * (32.5 / 12);
    }

    const pulleyAngle = k.beltS / rp36;
    beltPulleys[0].rotation.x = -pulleyAngle;
    beltPulleys[1].rotation.x = -pulleyAngle;
    beltPulleys[2].rotation.x = -pulleyAngle;
    beltPulleys[3].rotation.x = -pulleyAngle;
    beltPulleys[4].rotation.x = -pulleyAngle * (20 / 48);
    beltPulleys[5].rotation.x = -pulleyAngle;

    // External reversing m1.0 15T:35T flips roller to +rotation.x (PULL INWARD -Z!) at matched 1.122x belt speed!
    p20Bslo.rotation.x = -pulleyAngle;
    p20Jack.rotation.x = -pulleyAngle;
    gearPinion.rotation.x = -pulleyAngle;
    gearDriven.rotation.x = pulleyAngle * revRatio;
    rollerMesh.rotation.x = pulleyAngle * revRatio;

    // 8 split cupped paddles anchored FLUSH on GT2-608 belt outer surface (pitch=76 mm, offset=2.2 mm!)
    for (let i = 0; i < 8; i++) {
      const pose = paddlePoseV22(
        (k.beltS + i * cSpec.paddlePitchMm) % cSpec.beltLengthMm,
        {
          bsloYZ: cSpec.bsloYZ,
          bshiYZ: cSpec.bshiYZ,
          paddleOffsetMm: cSpec.beltThickness,
        }
      );
      paddles[i].position.set(0, pose.y, pose.z);
      paddles[i].rotation.x = pose.rotDeg * DEG;
    }

    // Drive ALL 8 ID-colored balls strictly from live PhysicalBallSystem (NO static fake balls!)
    const liveBalls = k.liveBalls ?? [];
    for (let i = 0; i < testBalls.length; i++) {
      const b = liveBalls[i];
      if (!b) {
        testBalls[i].visible = false;
      } else {
        testBalls[i].visible = true;
        testBalls[i].position.set(b.x, b.y, b.z);
        // Permanent ID -> color mapping (never shifts when upstream balls exit!)
        testBalls[i].material = idBallMats[b.colorIndex % idBallMats.length];
      }
    }

    chutePivot.rotation.x = -k.chuteAngleDeg * DEG;

    // Live S3 bridge stop gate + dual-finger positions
    s3BridgeStop.position.y =
      k.s3BridgeStopClosed === false ? stopOpenY : stopClosedY;
    if (k.s3RearClosed !== undefined && k.s3FrontClosed !== undefined) {
      s3RearFinger.position.y = k.s3RearClosed
        ? S3_CHAMBER_SPEC.fingerClosedLocalY
        : S3_CHAMBER_SPEC.fingerOpenLocalY;
      s3FrontFinger.position.y = k.s3FrontClosed
        ? S3_CHAMBER_SPEC.fingerClosedLocalY
        : S3_CHAMBER_SPEC.fingerOpenLocalY;
      demoDischargeBall.visible = false;
    } else {
      const ph = k.dischargePhase;
      s3RearFinger.position.y = S3_CHAMBER_SPEC.fingerClosedLocalY;
      s3FrontFinger.position.y =
        ph >= 0.25 && ph < 0.7
          ? S3_CHAMBER_SPEC.fingerOpenLocalY
          : S3_CHAMBER_SPEC.fingerClosedLocalY;
      demoDischargeBall.visible = false;
    }

    const armRad = k.flagArmDeg * DEG;
    flagMainArm.rotation.x = -armRad;
    flagTieArm.rotation.x = -armRad;
    const tipY = flagPivotY - flagArmLen * Math.cos(armRad);
    const tipZ = flagPivotZ + flagArmLen * Math.sin(armRad);
    flagHead.position.set(-104, tipY, tipZ);
    flagHead.rotation.set(0, 0, 0);

    mastUpper.position.y = k.mastExtMm;
    const drumRad = (k.mastExtMm * 2) / 15;
    winchDrum.rotation.x = -drumRad;
    p80M4.rotation.x = -drumRad;
    ratchetWheel.rotation.x = -drumRad;
    p20M4.rotation.x = -drumRad * 4;

    pMov.set(cableX, 150 + k.mastExtMm, cableZ);
    orientSegment(cabSeg1, pDrum, pTop);
    orientSegment(cabSeg2, pTop, pMov);
    orientSegment(cabSeg3, pMov, pAnch);
  };

  const setCutawayMode = (mode: CutawayMode) => {
    const hideNear = mode === 'longitudinal';
    const showCross = mode === 'transverse';
    for (const o of nearSideObjects) o.visible = !hideNear;
    for (const o of frontHoodObjects) o.visible = !showCross;
    gCrossSectionGuide.visible = showCross;
    if (hideNear) {
      matPET.opacity = 0.2;
      matHoodCut.opacity = 0.16;
    } else {
      matPET.opacity = 0.36;
      matHoodCut.opacity = 0.24;
    }
  };

  const setXRayMode = (enabled: boolean) => {
    const mats = [matFrame, matAlu, matSteel, matSkid];
    for (const m of mats) {
      m.transparent = enabled;
      m.opacity = enabled ? 0.24 : 1.0;
      m.depthWrite = !enabled;
      m.needsUpdate = true;
    }
  };

  const f1HiddenLegacy = [
    legacyS4Box,
    legacyS2Box,
    legacyM4Box,
    legacyDrumShaft,
    legacyWinchBrgL,
    legacyWinchBrgR,
    legacyWinchPostL,
    legacyWinchPostR,
    winchDrum,
    p20M4,
    p80M4,
    beltM4,
    legacyM4Shaft,
    ratchetWheel,
    legacyPawl1,
    legacyPawl2,
    legacyS5Box,
    cabSeg1,
    cabSeg2,
    cabSeg3,
    legacyMastOuter,
    legacyMastInner,
    movPul,
    legacyMovBrkt,
    topPul,
    legacyTopBrkt,
  ];
  const setF1HostMode = (enabled: boolean) => {
    gDrive.visible = !enabled;
    gIntake.visible = !enabled;
    gHopper.visible = !enabled;
    gChute.visible = !enabled;
    gBallTest.visible = !enabled;
    if (enabled) {
      gTrajectory.visible = false;
      gCollisions.visible = false;
      gSpaceAudit.visible = false;
      gKeepout.visible = false;
    }
    for (const o of f1HiddenLegacy) {
      o.visible = !enabled;
    }
    for (const o of f1MastMeshes) {
      o.visible = enabled;
    }
  };

  const setLightweightFrame = (enabled: boolean) => {
    for (const o of solidFrameMeshes) o.visible = !enabled;
    for (const o of lightFrameMeshes) o.visible = enabled;
  };

  let savedShowShell = false;
  let savedElectricVis = true;
  let savedFlagVis = true;
  const setWinchIsolate = (enabled: boolean) => {
    if (enabled) {
      savedShowShell = gShell.visible;
      savedElectricVis = gElectric.visible;
      savedFlagVis = gFlag.visible;
      gShell.visible = false;
      gElectric.visible = false;
      gFlag.visible = false;
    } else {
      gShell.visible = savedShowShell;
      gElectric.visible = savedElectricVis;
      gFlag.visible = savedFlagVis;
    }
  };

  const setQa5MastOverride = (enabled: boolean) => {
    for (const o of f1MastMeshes) o.visible = !enabled;
    mastUpper.visible = !enabled;
  };

  return {
    root,
    applyKinematics,
    setShowField: (show) => {
      fanroc.group.visible = show;
    },
    setShowEnvelope: (show) => {
      envBox.visible = show;
    },
    setShowKeepout: (show) => {
      gKeepout.visible = show;
    },
    setShowShell: (show) => {
      gShell.visible = show;
    },
    setCutawayMode,
    setShowSpaceAudit: (show) => {
      gSpaceAudit.visible = show;
    },
    setXRayMode,
    setShowTrajectory: (show) => {
      gTrajectory.visible = show;
    },
    setShowCollisions: (show) => {
      gCollisions.visible = show;
    },
    setF1HostMode,
    setLightweightFrame,
    setWinchIsolate,
    setQa5MastOverride,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
