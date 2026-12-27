import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Play, Pause, RotateCcw, FastForward, ArrowDownToLine, Layers } from 'lucide-react';
import {
  F1_SPEC,
  F1_AUTO_TOTAL_DURATION,
  F1_LOAD_COMPLETE_TIME,
  F1_DISCHARGE_START_AUTO,
  F1_U_FIRST_S,
  F1_S3_CYCLE_DUR,
  F1_CREST_START_ANGLE,
  F1_CREST_END_ANGLE,
  F1_CHUTE_ANGLE_RAD,
  F1_CHUTE_LEN,
  evalUTrack,
  evalF1PaddlePose,
  evalMouthFloorY,
  computeF1Frame,
  type F1Mode,
  type F1FrameState,
} from '../domain/f1Kinematics';

type CamPreset = 'overview' | 'top' | 'side' | 'intake' | 'transfer' | 'discharge';

interface CamPresetDef {
  label: string;
  dir: [number, number, number];
  min: [number, number, number];
  max: [number, number, number];
  pad: number;
}

const CAM_PRESETS: Record<CamPreset, CamPresetDef> = {
  overview: {
    label: 'Tổng thể',
    dir: [0.72, 0.56, 0.68],
    min: [-150, 0, -148],
    max: [176, 415, 430],
    pad: 1.08,
  },
  top: {
    label: 'Đỉnh',
    dir: [0.0, 0.995, 0.09],
    min: [-148, 0, -148],
    max: [160, 395, 160],
    pad: 1.12,
  },
  side: {
    label: 'Ngang',
    dir: [1.0, 0.14, 0.04],
    min: [-145, 0, -146],
    max: [176, 415, 428],
    pad: 1.10,
  },
  intake: {
    label: 'Cửa thu',
    dir: [-0.52, 0.38, 0.76],
    min: [-95, 0, 20],
    max: [85, 120, 210],
    pad: 1.15,
  },
  transfer: {
    label: 'Bàn giao',
    dir: [0.78, 0.42, 0.46],
    min: [-68, 295, -5],
    max: [32, 418, 120],
    pad: 1.18,
  },
  discharge: {
    label: 'Cửa xả',
    dir: [0.78, 0.38, 0.50],
    min: [24, 0, 52],
    max: [178, 355, 428],
    pad: 1.10,
  },
};

const CAM_ORDER: CamPreset[] = ['overview', 'top', 'side', 'intake', 'transfer', 'discharge'];

/** Tính khoảng cách camera chuẩn theo kích thước khung canvas thực (aspect thực) để không bao giờ cắt vật thể */
function fitCameraToPreset(
  cam: THREE.PerspectiveCamera,
  ctrl: OrbitControls,
  preset: CamPreset
) {
  const cfg = CAM_PRESETS[preset];
  const center = new THREE.Vector3(
    (cfg.min[0] + cfg.max[0]) / 2,
    (cfg.min[1] + cfg.max[1]) / 2,
    (cfg.min[2] + cfg.max[2]) / 2
  );
  const viewDir = new THREE.Vector3(...cfg.dir).normalize();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(worldUp, viewDir);
  if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
  right.normalize();
  const up = new THREE.Vector3().crossVectors(viewDir, right).normalize();

  const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
  const tanH = tanV * Math.max(0.4, cam.aspect);

  let reqDist = 140;
  for (const ix of [cfg.min[0], cfg.max[0]]) {
    for (const iy of [cfg.min[1], cfg.max[1]]) {
      for (const iz of [cfg.min[2], cfg.max[2]]) {
        const rel = new THREE.Vector3(ix, iy, iz).sub(center);
        const rx = Math.abs(rel.dot(right)) * cfg.pad;
        const ry = Math.abs(rel.dot(up)) * cfg.pad;
        const rz = rel.dot(viewDir);
        const dH = rx / tanH + rz;
        const dV = ry / tanV + rz;
        if (dH > reqDist) reqDist = dH;
        if (dV > reqDist) reqDist = dV;
      }
    }
  }

  ctrl.target.copy(center);
  cam.position.copy(center).addScaledVector(viewDir, reqDist);
  ctrl.update();
}

/** Tạo texture bóng cam Ø40 có số 1–9 rõ nét và đường kinh tuyến để thấy rõ bóng xoay */
function createBallTexture(num: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#ff8b1f');
    grad.addColorStop(0.5, '#f97316');
    grad.addColorStop(1, '#d95708');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Đường xích đạo & kinh tuyến tối màu giúp quan sát chuyển động lăn
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(0, 122, 512, 12);
    ctx.fillStyle = '#fff7ed';
    ctx.fillRect(0, 126, 512, 4);

    // 4 vòng nhãn trắng đánh số đều quanh bóng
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

    // Chấm cực trên/dưới để thấy góc xoay theo trục X/Z
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(0, 0, 512, 18);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(0, 238, 512, 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Tạo texture sọc xoắn cho con lăn để nhìn rõ chiều quay */
function createRollerTexture(baseHex: string, stripeHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = stripeHex;
    for (let x = 0; x < 256; x += 32) {
      ctx.fillRect(x, 0, 10, 128);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Dựng đai GT2 kín dạng dải phẳng extruded theo mặt phẳng (Z, Y) */
function createClosedBeltMesh(
  y1: number, z1: number,
  y2: number, z2: number,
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
  // Map Shape (X=Z, Y=Y, extrude Z=X) -> Three.js (X, Y, Z)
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

/** Dựng dải máng liên tục (sàn + 2 thành) theo danh sách điểm 3D (chính xác dốc 9° & nửa vòng R60) */
function createContinuousChannelGeometry(
  pts: { x: number; y: number; z: number; tx: number; tz: number }[],
  innerW: number,
  wallT: number,
  wallH: number,
  floorT: number,
  ballR: number
): THREE.BufferGeometry {
  // Mặt cắt chữ U theo tọa độ cục bộ (u ngang vuông góc tiếp tuyến ngang, v đứng từ tâm bóng xuống)
  const hw = innerW / 2;
  const vTop = -ballR + wallH;
  const vFloorTop = -ballR;
  const vFloorBot = -ballR - floorT;

  // Đa giác khép kín tiết diện chữ U (12 đỉnh nối 8 mặt quad)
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
    // Pháp tuyến ngang bên phải trong mặt phẳng (X, Z)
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

  // Bịt 2 đầu nắp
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

/** Dựng thanh dầm nối giữa 2 điểm 3D */
function addStrut(
  parent: THREE.Object3D,
  p1: [number, number, number],
  p2: [number, number, number],
  thick: number,
  mat: THREE.Material
) {
  const a = new THREE.Vector3(...p1);
  const b = new THREE.Vector3(...p2);
  const dir = b.clone().sub(a);
  const len = dir.length();
  const geo = new THREE.BoxGeometry(thick, len, thick);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a.clone().add(b).multiplyScalar(0.5));
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(mesh);
  return mesh;
}

function addBox(
  parent: THREE.Object3D,
  w: number, h: number, d: number,
  x: number, y: number, z: number,
  mat: THREE.Material
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function F1View({ className = '' }: { className?: string }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const [mode, setMode] = useState<F1Mode>('auto');
  const [playing, setPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [activeCam, setActiveCam] = useState<CamPreset>('overview');
  const [showSpecs, setShowSpecs] = useState<boolean>(false);
  const [hud, setHud] = useState<F1FrameState>(() => computeF1Frame(0, 'auto'));

  // Refs phục vụ animation loop mượt mà không re-mount scene
  const stateRef = useRef({
    t: 0,
    playing: true,
    speed: 1,
    mode: 'auto' as F1Mode,
    manualReleaseTimes: [] as number[],
    lastUiPush: 0,
    activeCam: 'overview' as CamPreset,
    userOrbited: false,
  });

  // Giữ sync stateRef
  useEffect(() => {
    stateRef.current.playing = playing;
    stateRef.current.speed = speed;
    stateRef.current.mode = mode;
  }, [playing, speed, mode]);

  const applyCameraPreset = (preset: CamPreset) => {
    setActiveCam(preset);
    stateRef.current.activeCam = preset;
    stateRef.current.userOrbited = false;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    fitCameraToPreset(cam, ctrl, preset);
  };

  const handleStartAutoCycle = () => {
    stateRef.current.mode = 'auto';
    stateRef.current.manualReleaseTimes = [];
    stateRef.current.t = 0;
    stateRef.current.playing = true;
    setMode('auto');
    setPlaying(true);
    setHud(computeF1Frame(0, 'auto'));
  };

  const handleLoadAndHold = () => {
    stateRef.current.mode = 'load_hold';
    stateRef.current.manualReleaseTimes = [];
    stateRef.current.t = 0;
    stateRef.current.playing = true;
    setMode('load_hold');
    setPlaying(true);
    setHud(computeF1Frame(0, 'load_hold'));
  };

  const handleDischargeOne = () => {
    if (stateRef.current.mode !== 'load_hold') {
      // Nếu đang ở chế độ auto mà chưa nạp xong thì chuyển sang load_hold giữ nguyên tiến độ
      stateRef.current.mode = 'load_hold';
      setMode('load_hold');
    }
    const curT = stateRef.current.t;
    // Nếu chưa nạp đủ 9 quả thì nhảy thẳng đến lúc nạp xong 9/9 để chủ xe xem xả 1 ngay!
    const baseT = Math.max(curT, F1_LOAD_COMPLETE_TIME);
    const releases = stateRef.current.manualReleaseTimes;
    if (releases.length >= 9) return;
    const lastStart = releases.length > 0 ? releases[releases.length - 1] : -Infinity;
    const nextStart = Math.max(baseT, lastStart + F1_S3_CYCLE_DUR);
    stateRef.current.manualReleaseTimes = [...releases, nextStart];
    stateRef.current.t = baseT;
    stateRef.current.playing = true;
    setPlaying(true);
    setHud(computeF1Frame(baseT, 'load_hold', stateRef.current.manualReleaseTimes));
  };

  const handleTogglePlay = () => {
    const next = !stateRef.current.playing;
    stateRef.current.playing = next;
    setPlaying(next);
  };

  const handleReset = () => {
    stateRef.current.t = 0;
    stateRef.current.manualReleaseTimes = [];
    stateRef.current.playing = false;
    setPlaying(false);
    setHud(computeF1Frame(0, stateRef.current.mode, []));
  };

  const handleScrub = (val: number) => {
    stateRef.current.t = val;
    setHud(computeF1Frame(val, stateRef.current.mode, stateRef.current.manualReleaseTimes));
  };

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8EEF5');
    scene.fog = new THREE.Fog('#E8EEF5', 1400, 2600);

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 2, 4500);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 110;
    controls.maxDistance = 2000;
    controls.addEventListener('start', () => {
      stateRef.current.userOrbited = true;
    });
    controlsRef.current = controls;
    fitCameraToPreset(camera, controls, stateRef.current.activeCam);

    // Ánh sáng studio sáng rõ
    scene.add(new THREE.HemisphereLight('#ffffff', '#cbd5e1', 0.95));
    const keyLight = new THREE.DirectionalLight('#ffffff', 1.15);
    keyLight.position.set(420, 680, 480);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 100;
    keyLight.shadow.camera.far = 2000;
    keyLight.shadow.camera.left = -400;
    keyLight.shadow.camera.right = 400;
    keyLight.shadow.camera.top = 500;
    keyLight.shadow.camera.bottom = -300;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#dbeafe', 0.45);
    fillLight.position.set(-400, 320, -320);
    scene.add(fillLight);

    // Sàn sân & lưới mm
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 2400),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.92, metalness: 0.0 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(1200, 24, '#94a3b8', '#cbd5e1');
    grid.position.y = 0.2;
    scene.add(grid);

    // Đường bao chuẩn 290 × 292 mm trên sàn để thấy robot gọn đúng bao
    const envPts = [
      new THREE.Vector3(-145, 1.2, -146),
      new THREE.Vector3(145, 1.2, -146),
      new THREE.Vector3(145, 1.2, 146),
      new THREE.Vector3(-145, 1.2, 146),
      new THREE.Vector3(-145, 1.2, -146),
    ];
    scene.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(envPts),
        new THREE.LineBasicMaterial({ color: '#1d4ed8', transparent: true, opacity: 0.55 })
      )
    );

    // Hộp bao 290 × 292 × 454 mờ nhẹ dễ đối chứng
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(290, 454, 292));
    const envBox = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: '#2563eb', transparent: true, opacity: 0.16 })
    );
    envBox.position.set(0, 227, 0);
    scene.add(envBox);

    // Trục chỉ hướng nhỏ gọn (+Z tiến phía trước)
    const fwdArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(-145, 4, 155),
      70,
      0x1d4ed8,
      14,
      10
    );
    scene.add(fwdArrow);

    // Vật liệu cơ khí nhẹ, tương phản cao để thấy rõ bóng cam
    const matFrame = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.55, roughness: 0.42 });
    const matAlu = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.65, roughness: 0.35 });
    const matBelt = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85, metalness: 0.1 });
    const matPaddle = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.4, metalness: 0.15 });
    const matTrough = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.28, roughness: 0.52, side: THREE.DoubleSide });
    const matComb = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.45, roughness: 0.35 });
    const matHood = new THREE.MeshStandardMaterial({ color: '#38bdf8', transparent: true, opacity: 0.22, roughness: 0.2, side: THREE.DoubleSide });
    const matFunnel = new THREE.MeshStandardMaterial({ color: '#64748b', transparent: true, opacity: 0.55, roughness: 0.45, side: THREE.DoubleSide });
    const matTire = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 });
    const matRim = new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.3, roughness: 0.4 });
    const matGateRear = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.2 });
    const matGateFront = new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.35, metalness: 0.2 });
    const matTray = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.65, metalness: 0.15 });
    const matTrayWall = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.5, metalness: 0.25 });

    // ---------- 1. KHUNG MỞ NHẸ & BÁNH HỞ Ø65 ----------
    const gChassis = new THREE.Group();
    scene.add(gChassis);

    // 2 dầm đáy dọc hai bên (chừa trống giữa cho miệng thu 170 mm)
    addBox(gChassis, 10, 12, 240, -108, 22, -20, matFrame);
    addBox(gChassis, 10, 12, 240, 108, 22, -20, matFrame);
    // Dầm ngang sau + giữa
    addBox(gChassis, 226, 12, 10, 0, 22, -135, matFrame);
    addBox(gChassis, 226, 10, 10, 0, 22, -20, matFrame);

    // 4 cột đứng mảnh tạo khung mở 4 mặt dễ quan sát
    addStrut(gChassis, [-108, 28, -135], [-108, 300, -135], 7, matAlu);
    addStrut(gChassis, [108, 28, -135], [108, 300, -135], 7, matAlu);
    addStrut(gChassis, [-108, 28, 70], [-108, 285, 70], 7, matAlu);
    addStrut(gChassis, [108, 28, 70], [108, 285, 70], 7, matAlu);

    // 2 bánh chủ động hở Ø65 (X=±132, Y=32.5, Z=-28)
    for (const sign of [-1, 1] as const) {
      const wheelGrp = new THREE.Group();
      wheelGrp.position.set(sign * 132, F1_SPEC.wheelRadius, -28);
      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(F1_SPEC.wheelRadius, F1_SPEC.wheelRadius, 22, 28),
        matTire
      );
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wheelGrp.add(tire);
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(19, 19, 23.5, 16),
        matRim
      );
      rim.rotation.z = Math.PI / 2;
      wheelGrp.add(rim);
      gChassis.add(wheelGrp);
      // Trục thép + ổ đỡ bánh nối vào động cơ TT có ngàm kẹp bắt vít chắc chắn trên dầm khung
      const shaftDrive = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.6, 30, 12),
        matAlu
      );
      shaftDrive.rotation.z = Math.PI / 2;
      shaftDrive.position.set(sign * 116, F1_SPEC.wheelRadius, -28);
      gChassis.add(shaftDrive);

      // Động cơ TT M1 (+X) / M2 (-X) đặt dọc gọn giữa họng thu (±85) & bánh xe (±132)
      const matTtYellow = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.42, metalness: 0.08 });
      const matBolt = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.85 });
      const matClamp = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.6 });
      const ttX = sign * 95; // [86..104] hở miệng thu ±85 (+1 mm), hở bánh ±121 (+17 mm)
      addBox(gChassis, 18, 22, 64, ttX, F1_SPEC.wheelRadius, -38, matTtYellow);
      // Bệ đỡ ngang bắt chặt xuống dầm khung X=±108 Y=22
      addBox(gChassis, 30, 4.5, 68, sign * 99, 20, -38, matClamp);
      // Hai ngàm chữ U kẹp ôm thân động cơ TT + 4 đầu vít M3
      for (const bz of [-58, -18]) {
        addBox(gChassis, 23, 25, 6, ttX, F1_SPEC.wheelRadius + 2, bz, matClamp);
        addBox(gChassis, 28, 3.5, 7, ttX, F1_SPEC.wheelRadius + 13.5, bz, matClamp);
        for (const bxOff of [-11.5, 11.5]) {
          addBox(gChassis, 3.5, 3.5, 3.5, ttX + bxOff, F1_SPEC.wheelRadius + 15.5, bz, matBolt);
        }
      }
      // Gối bích giữ trục tại mặt ngoài dầm khung X=±108
      addBox(gChassis, 6, 20, 18, sign * 108, F1_SPEC.wheelRadius, -28, matAlu);
    }

    // 2 bánh caster nhỏ gọn phía trước (ngoài miệng 170 => X=±110, Z=88) & sau
    for (const [cx, cz] of [[-110, 88], [110, 88], [-100, -120], [100, -120]]) {
      const caster = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 10, 16), matTire);
      caster.rotation.z = Math.PI / 2;
      caster.position.set(cx, 14, cz);
      gChassis.add(caster);
      addBox(gChassis, 6, 12, 6, cx, 21, cz, matAlu);
    }

    // ---------- 2. MIỆNG THU 170 MM, MÉP Y5 Z100 & PHỄU LỆCH PHẢI X-20 ----------
    // Sàn dốc trước từ Z=132 (Y=0) lên mép Z=100 (Y=5) -> nối mượt về Z=44 (Y=5..12)
    const floorShape = new THREE.BufferGeometry();
    const fPts: number[] = [];
    const pushQuad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => {
      fPts.push(...a, ...b, ...c, ...a, ...c, ...d);
    };
    const w0 = F1_SPEC.mouthW / 2; // 85
    const w1 = F1_SPEC.throatW / 2; // 23
    const cx1 = F1_SPEC.laneX; // -20
    pushQuad([-w0, evalMouthFloorY(132), 132], [w0, evalMouthFloorY(132), 132], [w0, 5, 100], [-w0, 5, 100]);
    pushQuad([-w0, 5, 100], [w0, 5, 100], [cx1 + w1, 5, 48], [cx1 - w1, 5, 48]);
    floorShape.setAttribute('position', new THREE.Float32BufferAttribute(fPts, 3));
    floorShape.computeVertexNormals();
    scene.add(new THREE.Mesh(floorShape, matFunnel));

    // Vách phễu gom 2 bên từ rộng 170 (Z=100) về họng 46 lệch phải X=-20 (Z=50)
    const wallGeo = new THREE.BufferGeometry();
    const wPts: number[] = [];
    const addWall = (x0: number, z0: number, x1: number, z1: number, h: number) => {
      wPts.push(x0, 5, z0, x1, 5, z1, x1, 5 + h, z1);
      wPts.push(x0, 5, z0, x1, 5 + h, z1, x0, 5 + h, z0);
    };
    addWall(-w0, 118, -w0, 100, 32);
    addWall(w0, 118, w0, 100, 32);
    addWall(-w0, 100, cx1 - w1, 50, 34);
    addWall(w0, 100, cx1 + w1, 50, 34);
    wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPts, 3));
    wallGeo.computeVertexNormals();
    scene.add(new THREE.Mesh(wallGeo, matFunnel));

    // Mép trước màu xanh nhấn rõ Z=100 Y=5
    addBox(scene, F1_SPEC.mouthW, 3.5, 4, 0, F1_SPEC.mouthLipY, F1_SPEC.mouthLipZ, matComb);

    // Con lăn trước Ø60 × 160 (trục Y67 Z115, nhún lên tối đa 6 mm!)
    const frontRollerPivot = new THREE.Group();
    frontRollerPivot.position.set(0, F1_SPEC.frontRollerY, F1_SPEC.frontRollerZ);
    scene.add(frontRollerPivot);

    const frontRollerMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(F1_SPEC.frontRollerR, F1_SPEC.frontRollerR, F1_SPEC.frontRollerLen, 28),
      new THREE.MeshStandardMaterial({
        map: createRollerTexture('#0ea5e9', '#0369a1'),
        roughness: 0.72,
      })
    );
    frontRollerMesh.rotation.z = Math.PI / 2;
    frontRollerMesh.castShadow = true;
    frontRollerPivot.add(frontRollerMesh);
    const frShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 184, 12),
      matAlu
    );
    frShaft.rotation.z = Math.PI / 2;
    frontRollerPivot.add(frShaft);
    // Hai cần nhún hai bên nối con lăn trước xuống khớp xoay trên khung
    addStrut(scene, [-90, 22, 70], [-90, F1_SPEC.frontRollerY, F1_SPEC.frontRollerZ], 4, matAlu);
    addStrut(scene, [90, 22, 70], [90, F1_SPEC.frontRollerY, F1_SPEC.frontRollerZ], 4, matAlu);

    // Con lăn phụ Ø22 tại X=-10, Y=51.5, Z=72.5
    const assistRollerMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(F1_SPEC.assistRollerR, F1_SPEC.assistRollerR, F1_SPEC.assistRollerLen, 20),
      new THREE.MeshStandardMaterial({
        map: createRollerTexture('#f59e0b', '#b45309'),
        roughness: 0.72,
      })
    );
    assistRollerMesh.rotation.z = Math.PI / 2;
    assistRollerMesh.position.set(F1_SPEC.assistRollerX, F1_SPEC.assistRollerY, F1_SPEC.assistRollerZ);
    scene.add(assistRollerMesh);
    const arShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 76, 12), matAlu);
    arShaft.rotation.z = Math.PI / 2;
    arShaft.position.set(-14, F1_SPEC.assistRollerY, F1_SPEC.assistRollerZ);
    scene.add(arShaft);

    // ---------- 3. HAI ĐAI GT2-672 36T & 12 CÁNH CHẺ ĐÔI (X=-20 ± 27) ----------
    const beltXs = [F1_SPEC.laneX - F1_SPEC.beltHalfSpanX, F1_SPEC.laneX + F1_SPEC.beltHalfSpanX];
    const pulleyMeshes: THREE.Mesh[] = [];
    for (const bx of beltXs) {
      const belt = createClosedBeltMesh(
        F1_SPEC.bsloY, F1_SPEC.bsloZ,
        F1_SPEC.bshiY, F1_SPEC.bshiZ,
        F1_SPEC.pulleyPitchR,
        F1_SPEC.beltWidth,
        F1_SPEC.beltThickness,
        matBelt
      );
      belt.position.x = bx;
      scene.add(belt);

      for (const [py, pz] of [[F1_SPEC.bsloY, F1_SPEC.bsloZ], [F1_SPEC.bshiY, F1_SPEC.bshiZ]]) {
        const p = new THREE.Mesh(
          new THREE.CylinderGeometry(F1_SPEC.pulleyPitchR, F1_SPEC.pulleyPitchR, 8, 20),
          matAlu
        );
        p.rotation.z = Math.PI / 2;
        p.position.set(bx, py, pz);
        scene.add(p);
        pulleyMeshes.push(p);
      }

      // Thanh xương sống nhôm nối trục dưới & trên cố định vào khung
      addStrut(scene, [bx, F1_SPEC.bsloY, F1_SPEC.bsloZ], [bx, F1_SPEC.bshiY, F1_SPEC.bshiZ], 5.5, matFrame);
    }

    // Gối đỡ chân thang BSLO & đỉnh BSHI nối vào khung chính
    const shaftLo = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 72, 12), matAlu);
    shaftLo.rotation.z = Math.PI / 2;
    shaftLo.position.set(F1_SPEC.laneX - 6, F1_SPEC.bsloY, F1_SPEC.bsloZ);
    scene.add(shaftLo);
    const shaftHi = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 72, 12), matAlu);
    shaftHi.rotation.z = Math.PI / 2;
    shaftHi.position.set(F1_SPEC.laneX, F1_SPEC.bshiY, F1_SPEC.bshiZ);
    scene.add(shaftHi);
    addStrut(scene, [-108, 22, 10], [-47, F1_SPEC.bsloY, F1_SPEC.bsloZ], 5, matAlu);
    addStrut(scene, [108, 22, 10], [7, F1_SPEC.bsloY, F1_SPEC.bsloZ], 5, matAlu);
    addStrut(scene, [-108, 285, 70], [-47, F1_SPEC.bshiY, F1_SPEC.bshiZ], 5, matAlu);
    addStrut(scene, [108, 285, 70], [7, F1_SPEC.bshiY, F1_SPEC.bshiZ], 5, matAlu);

    // Động cơ M3 (TT thu & nâng bóng) gắn đồng trục BSLO phía -X ([-78..-56], hở M2 +8 mm, hở đai +9 mm)
    const matM3Yellow = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.42, metalness: 0.08 });
    const matM3Clamp = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.6 });
    const matM3Bolt = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.85 });
    addBox(scene, 22, 22, 64, -67, F1_SPEC.bsloY, -14, matM3Yellow);
    // Bệ dưới gọn riêng dưới M3 (X∈[-83..-52], KHÔNG chạm ngàm M2 X≤-84!) + 2 thanh cầu vượt cao hơn đỉnh M2 (Y=58 > 49.75)
    addBox(scene, 30, 4.5, 68, -68, F1_SPEC.bsloY - 12.5, -14, matM3Clamp);
    addBox(scene, 30, 4.5, 8, -95, 58, 10, matM3Clamp);
    addBox(scene, 30, 4.5, 8, -95, 58, -36, matM3Clamp);
    addStrut(scene, [-108, 22, 10], [-108, 59, 10], 5.5, matM3Clamp);
    addStrut(scene, [-108, 22, -36], [-108, 59, -36], 5.5, matM3Clamp);
    for (const mz of [-36, 8]) {
      addBox(scene, 27, 26, 6, -67, F1_SPEC.bsloY, mz, matM3Clamp);
      addBox(scene, 32, 3.5, 7, -67, F1_SPEC.bsloY + 13.5, mz, matM3Clamp);
      for (const mxOff of [-13, 13]) {
        addBox(scene, 3.5, 3.5, 3.5, -67 + mxOff, F1_SPEC.bsloY + 15.5, mz, matM3Bolt);
      }
    }
    // Ổ bi đỡ phụ bên -X cạnh puly BSLO
    addBox(scene, 5, 16, 16, -53, F1_SPEC.bsloY, F1_SPEC.bsloZ, matAlu);

    // 12 cánh chẻ đôi bước 56 mm (khe giữa 16 mm cho lưỡi lược 15 mm)
    const paddleGroups: THREE.Group[] = [];
    const halfBladeLen = 19; // X ∈ [-47..-28] và [-12..+7]
    const bladeReach = F1_SPEC.paddleTipR - F1_SPEC.pulleyPitchR; // ~27.5 mm từ mặt tâm đai
    for (let i = 0; i < F1_SPEC.paddleCount; i++) {
      const grp = new THREE.Group();
      for (const sign of [-1, 1] as const) {
        const xMid = F1_SPEC.laneX + sign * (F1_SPEC.paddleSlotHalfW + halfBladeLen / 2);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(halfBladeLen, 2.8, bladeReach), matPaddle);
        blade.position.set(xMid, 0, bladeReach / 2);
        grp.add(blade);
        // Môi ôm đầu cánh nhẹ giữ bóng không lăn trước
        const lip = new THREE.Mesh(new THREE.BoxGeometry(halfBladeLen, 4.5, 2.6), matPaddle);
        lip.position.set(xMid, 1.8, bladeReach - 1.2);
        grp.add(lip);
      }
      scene.add(grp);
      paddleGroups.push(grp);
    }

    // Lưỡi lược giữa (X ∈ [-27.5..-12.5], rộng 15 mm) dẫn bóng qua đỉnh về cầu ngang 42 mm
    const combPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = F1_CREST_START_ANGLE + 0.3 + (i / 14) * (F1_CREST_END_ANGLE - F1_CREST_START_ANGLE - 0.3);
      const r = F1_SPEC.ballOrbitR - F1_SPEC.ballRadius - 1.4; // sát dưới mặt bóng 1.4 mm
      combPts.push(new THREE.Vector3(F1_SPEC.laneX, F1_SPEC.bshiY + r * Math.sin(a), F1_SPEC.bshiZ + r * Math.cos(a)));
    }
    combPts.push(new THREE.Vector3(F1_SPEC.laneX, F1_SPEC.bridgeEndY - F1_SPEC.ballRadius - 1.4, F1_SPEC.bridgeEndZ));
    const combCurve = new THREE.CatmullRomCurve3(combPts);
    const combTube = new THREE.Mesh(new THREE.TubeGeometry(combCurve, 24, 3.0, 6, false), matComb);
    combTube.scale.set(2.3, 0.7, 1);
    scene.add(combTube);

    // Nắp vòm giữ bóng quanh đỉnh pulley trên & trước thang nâng (trong suốt để nhìn rõ bóng!)
    const hoodPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const a = F1_CREST_START_ANGLE + (i / 18) * (F1_CREST_END_ANGLE - F1_CREST_START_ANGLE);
      const r = F1_SPEC.ballOrbitR + F1_SPEC.ballRadius + 4.5;
      hoodPts.push(new THREE.Vector3(F1_SPEC.laneX, F1_SPEC.bshiY + r * Math.sin(a), F1_SPEC.bshiZ + r * Math.cos(a)));
    }
    hoodPts.push(new THREE.Vector3(F1_SPEC.laneX, F1_SPEC.bridgeEndY + F1_SPEC.ballRadius + 5, F1_SPEC.bridgeEndZ));
    for (let i = 0; i < hoodPts.length - 1; i++) {
      const p0 = hoodPts[i], p1 = hoodPts[i + 1];
      const len = p0.distanceTo(p1);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(50, 2.2, len + 1.5), matHood);
      seg.position.copy(p0.clone().add(p1).multiplyScalar(0.5));
      seg.lookAt(p1);
      scene.add(seg);
    }

    // Dải dẫn chắn mặt trước dọc thang nâng (từ chân lên đến điểm tiếp xúc đỉnh)
    const frontGuard = new THREE.Mesh(new THREE.BoxGeometry(46, 260, 2.2), matHood);
    frontGuard.position.set(
      F1_SPEC.laneX,
      (F1_SPEC.bsloY + F1_SPEC.bshiY) / 2 - 4,
      (F1_SPEC.bsloZ + F1_SPEC.bshiZ) / 2 + F1_SPEC.ballOrbitR + F1_SPEC.ballRadius + 4.2
    );
    frontGuard.rotation.x = Math.atan2(F1_SPEC.bshiZ - F1_SPEC.bsloZ, F1_SPEC.bshiY - F1_SPEC.bsloY);
    scene.add(frontGuard);

    // ---------- 4. CẦU NGANG 42 MM & MÁNG U MỘT LÀN DỐC 9° (394.496 MM) ----------
    const bridgePts = [
      {
        x: F1_SPEC.laneX,
        y: F1_SPEC.crestY,
        z: F1_SPEC.crestZ,
        tx: 0,
        tz: -1,
      },
      {
        x: F1_SPEC.laneX,
        y: F1_SPEC.bridgeEndY,
        z: F1_SPEC.bridgeEndZ,
        tx: 0,
        tz: -1,
      },
    ];
    const uPts: { x: number; y: number; z: number; tx: number; tz: number }[] = [];
    for (let i = 0; i <= 96; i++) {
      const p = evalUTrack((i / 96) * F1_SPEC.uHorizLen);
      uPts.push({ x: p.x, y: p.y, z: p.z, tx: p.tx, tz: p.tz });
    }
    const uChannelMesh = new THREE.Mesh(
      createContinuousChannelGeometry(
        uPts,
        F1_SPEC.uInnerW,
        F1_SPEC.uWallThick,
        F1_SPEC.uWallHeight,
        F1_SPEC.uFloorThick,
        F1_SPEC.ballRadius
      ),
      matTrough
    );
    uChannelMesh.castShadow = true;
    uChannelMesh.receiveShadow = true;
    scene.add(uChannelMesh);

    // Cầu chuyển tiếp 42 mm (đáy hẹp lồng ghép êm + 2 thành hứng bên ngoài cánh chẻ đôi!)
    const bridgeWallGeo = createContinuousChannelGeometry(
      bridgePts,
      58, // rộng hơn cánh chẻ đôi để không đụng cánh!
      1.6,
      26,
      0.1,
      F1_SPEC.ballRadius
    );
    const bridgeMesh = new THREE.Mesh(bridgeWallGeo, matHood);
    scene.add(bridgeMesh);

    // Cột chống đỡ máng U xuống khung gầm (chịu tải thật, không lơ lửng)
    const pRear = evalUTrack(F1_SPEC.uSeg1Len + Math.PI * F1_SPEC.uCurveR * 0.5);
    addStrut(scene, [-108, 300, -135], [pRear.x - 16, pRear.y - 22, pRear.z], 5, matAlu);
    addStrut(scene, [108, 300, -135], [pRear.x + 16, pRear.y - 22, pRear.z], 5, matAlu);
    const pExitSup = evalUTrack(F1_SPEC.uHorizLen - 20);
    addStrut(scene, [108, 285, 70], [pExitSup.x, pExitSup.y - 22, pExitSup.z], 5.5, matAlu);
    addStrut(scene, [108, 22, 95], [100, 285, 114], 5, matAlu);

    // ---------- 5. CƠ CẤU BẬP BÊNH 1 SERVO SG90 DUY NHẤT (CHẶN +40° ↔ XẢ −40°) ----------
    // Trục xoay chung tại (X=100, Y=339.0, Z=86.0) — chỉ 1 servo SG90 + 1 tay đòn lệch tâm (-24..+40 mm) quét sạch không cấn bóng!
    const s3PivotY = 339.0;
    const s3PivotZ = 86.0;
    const matSg90Blue = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35, metalness: 0.15 });
    const matRockerBeam = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.38, metalness: 0.55 });

    // Giá đỡ + bích kẹp SG90 bắt chặt xuống thành ngoài/trong máng U (chịu lực 2 đầu, không bẻ trục nhựa SG90)
    const wallYAtPivot = evalUTrack(F1_U_FIRST_S).y - 10;
    const matS3Bolt = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.85 });
    addStrut(scene, [123.5, wallYAtPivot, s3PivotZ], [123.5, s3PivotY, s3PivotZ], 5, matAlu);
    addStrut(scene, [123.5, wallYAtPivot, s3PivotZ - 14], [123.5, s3PivotY, s3PivotZ - 14], 4, matAlu);
    addStrut(scene, [76.5, wallYAtPivot, s3PivotZ], [76.5, s3PivotY, s3PivotZ], 5, matAlu);
    // Bích kẹp ngàm SG90 + 2 đầu vít M2
    addBox(scene, 4, 28, 36, 123.5, s3PivotY, s3PivotZ - 5, matFrame);
    for (const bz of [s3PivotZ - 19, s3PivotZ + 9]) {
      addBox(scene, 6, 3.5, 3.5, 125.5, s3PivotY, bz, matS3Bolt);
    }
    // Ổ đỡ phụ bên trong (X=75.5) kèm thanh tăng cứng xuống vách
    addBox(scene, 6, 13, 13, 75.5, s3PivotY, s3PivotZ, matFrame);

    // Thân servo SG90 duy nhất gắn phía ngoài thành máng (+X=132)
    addBox(scene, 14, 22, 23, 132, s3PivotY, s3PivotZ - 5, matSg90Blue);
    addBox(scene, 2, 22, 32, 125.5, s3PivotY, s3PivotZ - 5, matSg90Blue); // tai bắt vít

    // Cụm tay đòn bập bênh liền khối xoay quanh 1 trục duy nhất
    const s3RockerGroup = new THREE.Group();
    s3RockerGroup.name = 's3_sg90_rocker';
    s3RockerGroup.position.set(100, s3PivotY, s3PivotZ);

    // Trục thép truyền động ngang từ SG90 (X=130) sang ổ đỡ phụ (X=74)
    const s3Shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 58, 12), matAlu);
    s3Shaft.rotation.z = Math.PI / 2;
    s3Shaft.position.set(2, 0, 0);
    s3RockerGroup.add(s3Shaft);

    // Đòn gánh bập bênh lệch tâm liền khối (sau -24 mm, trước +40 mm => dài 64 mm, giữ tay đòn ngắn cho SG90)
    addBox(s3RockerGroup, 38, 4.5, 67, 0, 1.0, 8, matRockerBeam);
    // Càng chỉ thị nhỏ nối từ trục ra mặt ngoài để dễ thấy góc quay servo
    const horn = new THREE.Mesh(new THREE.BoxGeometry(2.8, 16, 4.5), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 }));
    horn.position.set(26.5, -4, 0);
    s3RockerGroup.add(horn);

    // Chốt SAU (đỏ, l=-24, mũi dy=-4): hạ khóa khe giữa bóng #1 & #2 khi xoay −40° (XẢ)
    const rearFinger = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 38, 14), matGateRear);
    rearFinger.rotation.z = Math.PI / 2;
    rearFinger.position.set(0, -4, -24);
    s3RockerGroup.add(rearFinger);

    // Chốt TRƯỚC (xanh, l=+40, mũi dy=-4): hạ chặn trước bóng #1 khi xoay +40° (CHẶN)
    const frontFinger = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 38, 14), matGateFront);
    frontFinger.rotation.z = Math.PI / 2;
    frontFinger.position.set(0, -4, 40);
    s3RockerGroup.add(frontFinger);

    scene.add(s3RockerGroup);

    // ---------- 6. MÁNG XẢ S1 & KHAY NHẬN NHÌN THẤY ----------
    const chuteFloorTopStartY = evalUTrack(F1_SPEC.uHorizLen).y - F1_SPEC.ballRadius; // 286.97
    const chutePts = [
      { x: 100, y: chuteFloorTopStartY + F1_SPEC.ballRadius, z: 114, tx: 0, tz: 1 },
      { x: 100, y: F1_SPEC.chuteEndFloorY + F1_SPEC.ballRadius, z: F1_SPEC.chuteEndZ, tx: 0, tz: 1 },
    ];
    const chuteMesh = new THREE.Mesh(
      createContinuousChannelGeometry(chutePts, 46, 2.0, 26, 2.8, F1_SPEC.ballRadius),
      matTrough
    );
    chuteMesh.castShadow = true;
    scene.add(chuteMesh);
    // Servo S1 (MG996R) có NGÀM BÍCH BẮT VÍT + TRỤC XUYÊN + 2 THANH GIẰNG KHUNG (bỏ hoàn toàn khối lơ lửng!)
    const s1Y = chuteFloorTopStartY + 4;
    const matS1Bolt = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.85 });
    // Thân servo MG996R nằm gọn X∈[124..143] (ngoài thành máng 125, dư +2 mm trong bao ±145!)
    addBox(scene, 19, 26, 36, 133.5, s1Y, 114, new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 }));
    // Tấm ngàm L áp khít mặt ngoài thành máng S1 (X=125, hở mặt bóng +2,75 mm) + 4 vít M3
    addBox(scene, 4.5, 32, 46, 125.0, s1Y, 114, matFrame);
    for (const [by, bz] of [[s1Y - 10, 95], [s1Y + 10, 95], [s1Y - 10, 133], [s1Y + 10, 133]]) {
      addBox(scene, 6, 3.5, 3.5, 127.0, by, bz, matS1Bolt);
    }
    // Trục xoay bản lề xuyên hai thành máng xả S1 sang ổ đỡ đối diện X=74.5
    const s1Shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 56, 12), matAlu);
    s1Shaft.rotation.z = Math.PI / 2;
    s1Shaft.position.set(100, s1Y - 10, 114);
    scene.add(s1Shaft);
    addBox(scene, 5, 14, 14, 74.5, s1Y - 10, 114, matFrame);
    // Hai thanh giằng chéo neo ngàm S1 cứng vững vào cột đứng X=108 Z=70 và dầm đáy X=108 Y=22 Z=95
    addStrut(scene, [108, 285, 70], [125.0, s1Y, 100], 4.5, matAlu);
    addStrut(scene, [108, 22, 95], [125.0, s1Y - 12, 114], 4.5, matAlu);
    addStrut(scene, [108, 285, 70], [74.5, s1Y - 10, 114], 4.0, matAlu);

    addStrut(scene, [100, F1_SPEC.chuteEndFloorY - 2, F1_SPEC.chuteEndZ], [100, 12, F1_SPEC.chuteEndZ - 8], 4.5, matAlu);
    // Đế trụ đứng của máng S1 gọn trong khay/sàn
    void F1_CHUTE_ANGLE_RAD;
    void F1_CHUTE_LEN;

    // Khay nhận phía trước cửa xả (màu xám sáng có thành viền rõ ràng)
    const trayLen = F1_SPEC.trayMaxZ - F1_SPEC.trayMinZ; // 178
    const trayMidZ = (F1_SPEC.trayMinZ + F1_SPEC.trayMaxZ) / 2;
    const trayFloor = addBox(
      scene,
      F1_SPEC.trayWidth,
      F1_SPEC.trayFloorY,
      trayLen,
      F1_SPEC.trayCenterX,
      F1_SPEC.trayFloorY / 2,
      trayMidZ,
      matTray
    );
    trayFloor.receiveShadow = true;
    addBox(scene, F1_SPEC.trayWidth + 6, F1_SPEC.trayWallH, 4, F1_SPEC.trayCenterX, F1_SPEC.trayWallH / 2, F1_SPEC.trayMinZ, matTrayWall);
    addBox(scene, F1_SPEC.trayWidth + 6, F1_SPEC.trayWallH, 4, F1_SPEC.trayCenterX, F1_SPEC.trayWallH / 2, F1_SPEC.trayMaxZ, matTrayWall);
    addBox(scene, 4, F1_SPEC.trayWallH, trayLen, F1_SPEC.trayCenterX - F1_SPEC.trayWidth / 2, F1_SPEC.trayWallH / 2, trayMidZ, matTrayWall);
    addBox(scene, 4, F1_SPEC.trayWallH, trayLen, F1_SPEC.trayCenterX + F1_SPEC.trayWidth / 2, F1_SPEC.trayWallH / 2, trayMidZ, matTrayWall);

    // ---------- 7. CHÍN QUẢ BÓNG CAM Ø40 ĐÁNH SỐ 1–9 ----------
    const ballGeo = new THREE.SphereGeometry(F1_SPEC.ballRadius, 28, 20);
    const ballMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < F1_SPEC.ballCount; i++) {
      const mat = new THREE.MeshStandardMaterial({
        map: createBallTexture(i + 1),
        roughness: 0.34,
        metalness: 0.04,
      });
      const b = new THREE.Mesh(ballGeo, mat);
      b.castShadow = true;
      scene.add(b);
      ballMeshes.push(b);
    }

    // ---------- CẬP NHẬT KHUNG HÌNH ----------
    const applyFrame = (f: F1FrameState) => {
      // Con lăn trước quay kéo bóng vào (-Z => +rotX) & nhún lên tối đa 6 mm
      frontRollerPivot.position.y = F1_SPEC.frontRollerY + f.rollerLiftMm;
      frontRollerMesh.rotation.x = f.rollerAngleRad;
      assistRollerMesh.rotation.x = f.assistAngleRad;

      // Puly quay đồng bộ dây đai
      const pulAng = f.beltS / F1_SPEC.pulleyPitchR;
      for (const pm of pulleyMeshes) pm.rotation.x = -pulAng;

      // 12 cánh chẻ đôi chạy chính xác dọc đai GT2-672
      for (let i = 0; i < paddleGroups.length; i++) {
        const ps = (f.beltS + i * F1_SPEC.paddlePitch) % F1_SPEC.beltLength;
        const pose = evalF1PaddlePose(ps);
        const grp = paddleGroups[i];
        grp.position.set(0, pose.y, pose.z);
        // Hướng +Z cục bộ của cánh quay ra ngoài theo pháp tuyến (nz, ny)
        grp.rotation.x = Math.atan2(-pose.ny, pose.nz);
      }

      // 1 servo SG90 xoay bập bênh liền khối (+42° CHẶN ↔ -42° XẢ)
      s3RockerGroup.rotation.x = THREE.MathUtils.degToRad(f.s3RockerAngleDeg);

      // 9 bóng Ø40 cập nhật vị trí & góc xoay cộng dồn
      for (let i = 0; i < 9; i++) {
        const st = f.balls[i];
        const m = ballMeshes[i];
        m.position.set(st.x, st.y, st.z);
        m.rotation.set(st.spinX, st.spinY, st.spinZ);
      }
    };

    applyFrame(computeF1Frame(stateRef.current.t, stateRef.current.mode, stateRef.current.manualReleaseTimes));

    // Xử lý co giãn khung — tự fit lại góc nhìn hiện tại theo kích thước canvas thực nếu người dùng chưa kéo xoay tay
    const onResize = () => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (!stateRef.current.userOrbited) {
        fitCameraToPreset(camera, controls, stateRef.current.activeCam);
      }
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);

    // Loop animation ổn định
    let rafId = 0;
    let lastNow = performance.now();
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      const s = stateRef.current;
      if (s.playing) {
        s.t += dt * s.speed;
        const maxT =
          s.mode === 'auto'
            ? F1_AUTO_TOTAL_DURATION
            : Math.max(
                F1_LOAD_COMPLETE_TIME,
                s.manualReleaseTimes.length > 0
                  ? s.manualReleaseTimes[s.manualReleaseTimes.length - 1] + F1_S3_CYCLE_DUR + 1.8
                  : F1_LOAD_COMPLETE_TIME
              );
        if (s.t >= maxT) {
          s.t = maxT;
          s.playing = false;
          setPlaying(false);
        }
      }

      const frame = computeF1Frame(s.t, s.mode, s.manualReleaseTimes);
      applyFrame(frame);
      if (now - s.lastUiPush > 60) {
        s.lastUiPush = now;
        setHud(frame);
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, []);

  const maxScrub =
    mode === 'auto'
      ? F1_AUTO_TOTAL_DURATION
      : Math.max(
          F1_LOAD_COMPLETE_TIME,
          hud.time + 0.01
        );

  const loadPct = (F1_LOAD_COMPLETE_TIME / F1_AUTO_TOTAL_DURATION) * 100;
  const disPct = (F1_DISCHARGE_START_AUTO / F1_AUTO_TOTAL_DURATION) * 100;

  return (
    <div className={`flex h-full w-full flex-col overflow-hidden bg-[#E8EEF5] ${className}`}>
      {/* 1. Thanh tiêu đề & bộ đếm gọn riêng bên TRÊN canvas (KHÔNG che hình 3D!) */}
      <div className="shrink-0 border-b border-slate-300 bg-white px-3 py-1.5 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-xs font-bold tracking-tight text-slate-900 sm:text-sm whitespace-nowrap">
              F1 · 9 bóng Ø40
            </span>
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 whitespace-nowrap">
              Mô phỏng động học · chưa thử vật lý
            </span>
            <span className="text-[11px] font-medium text-slate-600 truncate">
              {hud.phaseLabel}
            </span>
            <button
              onClick={() => setShowSpecs((v) => !v)}
              className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap"
            >
              {showSpecs ? 'Ẩn thông số' : 'Thông số'}
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 sm:gap-3">
            <div className="flex items-baseline gap-1">
              <span className="text-[10px] font-semibold uppercase text-slate-500">Chờ</span>
              <span className="font-mono text-xs font-bold text-slate-800 sm:text-sm">{hud.counts.waiting}</span>
            </div>
            <div className="h-3.5 w-px bg-slate-300" />
            <div className="flex items-baseline gap-1">
              <span className="text-[10px] font-semibold uppercase text-sky-600">Máng U</span>
              <span className="font-mono text-xs font-bold text-sky-700 sm:text-sm">{hud.counts.inU}/9</span>
            </div>
            <div className="h-3.5 w-px bg-slate-300" />
            <div className="flex items-baseline gap-1">
              <span className="text-[10px] font-semibold uppercase text-emerald-600">Đã ra</span>
              <span className="font-mono text-xs font-bold text-emerald-700 sm:text-sm">{hud.counts.discharged}</span>
            </div>
            <div className="h-3.5 w-px bg-slate-300" />
            <div className="flex items-baseline gap-1">
              <span className="text-[10px] font-semibold uppercase text-orange-600">Còn lại</span>
              <span className="font-mono text-xs font-bold text-orange-700 sm:text-sm">{hud.counts.remaining}</span>
            </div>
          </div>
        </div>

        {showSpecs && (
          <div className="mt-1 border-t border-slate-100 pt-1 text-[10px] text-slate-500">
            GT2-672 (36T, C=300, 220 mm/s) · 12 cánh chẻ đôi bước 56 · Con lăn Ø60×160 (nhún +{hud.rollerLiftMm.toFixed(1)} mm) · Miệng 170 → họng 46 (X−20) · Máng U 9° dài 394,5 mm · Tâm bóng min {hud.minBallPairMm === Infinity ? '—' : hud.minBallPairMm.toFixed(1)} mm
          </div>
        )}
      </div>

      {/* 2. Khung WebGL 3D thoáng hoàn toàn (0 overlay che khuất) */}
      <div ref={mountRef} className="relative min-h-0 flex-1 w-full" />

      {/* 3. Thanh góc camera riêng biệt (KHÔNG đè lên tốc độ hay thanh điều khiển) */}
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-slate-300 bg-slate-50 px-3 py-1.5 sm:px-4">
        <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          Góc nhìn
        </span>
        {CAM_ORDER.map((p) => (
          <button
            key={p}
            onClick={() => applyCameraPreset(p)}
            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
              activeCam === p
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {CAM_PRESETS[p].label}
          </button>
        ))}
      </div>

      {/* 4. Bảng điều khiển chu trình + tua thanh thời gian riêng gọn gàng */}
      <div className="shrink-0 border-t border-slate-200 bg-white px-3 py-2 sm:px-4">
        {/* Thanh thời gian */}
        <div className="mb-1.5 flex items-center gap-2">
          <span className="w-11 shrink-0 font-mono text-[11px] font-semibold text-slate-700">
            {hud.time.toFixed(1)}s
          </span>
          <div className="relative flex-1">
            {mode === 'auto' && (
              <>
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-sky-500/70"
                  style={{ left: `${loadPct}%` }}
                  title="Đủ 9/9 trong máng U"
                />
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-emerald-500/70"
                  style={{ left: `${disPct}%` }}
                  title="Bắt đầu xả S3 sau 3s chờ"
                />
              </>
            )}
            <input
              type="range"
              min={0}
              max={maxScrub}
              step={0.02}
              value={Math.min(hud.time, maxScrub)}
              onChange={(e) => handleScrub(parseFloat(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-blue-700"
              aria-label="Tua thanh thời gian chu trình F1"
            />
          </div>
          <span className="w-11 shrink-0 text-right font-mono text-[11px] text-slate-500">
            {maxScrub.toFixed(1)}s
          </span>
        </div>

        {/* Hàng nút thao tác chính */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={handleStartAutoCycle}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
            >
              <Play className="h-3.5 w-3.5" />
              Chạy chu trình
            </button>
            <button
              onClick={handleLoadAndHold}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <Layers className="h-3.5 w-3.5" />
              Nạp 9 rồi chờ
            </button>
            <button
              onClick={handleDischargeOne}
              disabled={hud.counts.discharged >= 9 && hud.counts.inU === 0 && hud.counts.inTransit === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 transition-colors"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              Xả 1
            </button>
            <button
              onClick={handleTogglePlay}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'Tạm dừng' : 'Tiếp tục'}
            </button>
            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          {/* Tốc độ 0.5x / 1x / 2x */}
          <div className="flex items-center gap-1">
            <FastForward className="mr-0.5 h-3.5 w-3.5 text-slate-500" />
            {[0.5, 1, 2].map((sp) => (
              <button
                key={sp}
                onClick={() => setSpeed(sp)}
                className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                  speed === sp
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
