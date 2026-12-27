import * as THREE from 'three';
import { buildFanrocFieldScene } from './field';
import { paddlePoseV22 } from '../domain/transmission';

export interface RepoPart {
  id: string;
  name: string;
  group: string;
  shape: 'frame' | 'box' | 'cyl' | 'sphere' | 'barrel' | string;
  size: [number, number, number];
  center: [number, number, number];
  rot: [number, number, number];
  material: string;
  color: string;
  provisional: boolean;
  mass_g: number;
  anim: string;
  pivot: [number, number, number] | null;
  axis: string;
  custom?: boolean;
  note?: string;
  barrel?: [number, number, number] | null;
  holes?: [number, number, number, number][] | null;
  plate_axis?: number | null;
  thickness?: number | null;
}

export interface RepoModelData {
  revision: string;
  units: string;
  axes: string;
  pose: string;
  status: string;
  parts: RepoPart[];
}

export interface KinematicsState {
  explode: number; // 0..1
  mast: number; // 0..1
  chuteAngle: number; // -12..82 deg (82 stowed)
  gate: number; // 0..1
  flagArm: number; // -90..0 deg (-90 stowed)
  beltS: number; // 0..512 mm
  wheelAngle: number; // rad
  rollerAngle: number; // rad
}

export interface Partial16Handle {
  root: THREE.Group;
  robot: THREE.Group;
  field: THREE.Group;
  envBox: THREE.LineSegments;
  pickables: THREE.Mesh[];
  totalParts: number;
  revision: string;
  applyKinematics: (state: KinematicsState) => void;
  setGroupVisibility: (opts: {
    shell: boolean;
    field: boolean;
    envelope: boolean;
  }) => void;
  setR07Offset: (dxMm: number, dzMm: number) => void;
  highlightPart: (partId: string | null) => void;
  dispose: () => void;
}

const DEG = Math.PI / 180;
const _tmpVec = new THREE.Vector3();
const _tmpPiv = new THREE.Vector3();
const _axisX = new THREE.Vector3(1, 0, 0);
const _explodeOrigin = new THREE.Vector3(0, 175, -15);

// Exact windowed frame plate generator matching repo's builder/STEP
function createFrameGeometry(p: RepoPart): THREE.BufferGeometry {
  const size = p.size;
  const a = p.plate_axis ?? size.indexOf(Math.min(...size));
  const [b, c] = [0, 1, 2].filter((i) => i !== a);
  const holes = p.holes || [];

  const uSet = new Set<number>([-size[b] / 2, size[b] / 2]);
  const vSet = new Set<number>([-size[c] / 2, size[c] / 2]);
  for (const h of holes) {
    uSet.add(h[0] - h[2] / 2);
    uSet.add(h[0] + h[2] / 2);
    vSet.add(h[1] - h[3] / 2);
    vSet.add(h[1] + h[3] / 2);
  }
  const ue = Array.from(uSet).sort((x, y) => x - y);
  const ve = Array.from(vSet).sort((x, y) => x - y);

  const cells = new Set<string>();
  const pos: number[] = [];
  const pt = (t: number, u: number, v: number): [number, number, number] => {
    const q: [number, number, number] = [0, 0, 0];
    q[a] = t;
    q[b] = u;
    q[c] = v;
    return q;
  };
  const tri = (...qs: [number, number, number][]) => {
    for (const q of qs) pos.push(q[0], q[1], q[2]);
  };

  for (let i = 0; i < ue.length - 1; i++) {
    for (let j = 0; j < ve.length - 1; j++) {
      const cu = (ue[i] + ue[i + 1]) / 2;
      const cv = (ve[j] + ve[j + 1]) / 2;
      const inside = holes.some(
        (h) =>
          Math.abs(cu - h[0]) < h[2] / 2 - 1e-6 &&
          Math.abs(cv - h[1]) < h[3] / 2 - 1e-6
      );
      if (!inside) cells.add(`${i},${j}`);
    }
  }

  const halfT = size[a] / 2;
  for (const key of cells) {
    const [i, j] = key.split(',').map(Number);
    const u0 = ue[i];
    const u1 = ue[i + 1];
    const v0 = ve[j];
    const v1 = ve[j + 1];
    tri(
      pt(halfT, u0, v0),
      pt(halfT, u1, v0),
      pt(halfT, u1, v1),
      pt(halfT, u0, v0),
      pt(halfT, u1, v1),
      pt(halfT, u0, v1)
    );
    tri(
      pt(-halfT, u0, v0),
      pt(-halfT, u1, v1),
      pt(-halfT, u1, v0),
      pt(-halfT, u0, v0),
      pt(-halfT, u0, v1),
      pt(-halfT, u1, v1)
    );
    const edges: [string, [number, number], [number, number]][] = [
      [`${i - 1},${j}`, [u0, v0], [u0, v1]],
      [`${i + 1},${j}`, [u1, v1], [u1, v0]],
      [`${i},${j - 1}`, [u1, v0], [u0, v0]],
      [`${i},${j + 1}`, [u0, v1], [u1, v1]],
    ];
    for (const [nb, A, B] of edges) {
      if (cells.has(nb)) continue;
      tri(
        pt(-halfT, A[0], A[1]),
        pt(halfT, A[0], A[1]),
        pt(halfT, B[0], B[1]),
        pt(-halfT, A[0], A[1]),
        pt(halfT, B[0], B[1]),
        pt(-halfT, B[0], B[1])
      );
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// Authentic paddle path along 512 mm GT2 belt loop (pitch 64 × 8)
function paddlePose(s: number): { y: number; z: number; rot: number } {
  const A: [number, number] = [40, 20];
  const B: [number, number] = [236, -84.2];
  const L = 222;
  const r = 20.823;
  const rp = 10.823;
  const d: [number, number] = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  const n: [number, number] = [-d[1], d[0]];
  const sm = ((s % 512) + 512) % 512;

  let y = 0;
  let z = 0;
  let ny = 0;
  let nz = 0;
  if (sm < L) {
    y = A[0] + n[0] * r + d[0] * sm;
    z = A[1] + n[1] * r + d[1] * sm;
    ny = n[0];
    nz = n[1];
  } else if (sm < L + 34) {
    const phi = (sm - L) / rp;
    ny = n[0] * Math.cos(phi) + d[0] * Math.sin(phi);
    nz = n[1] * Math.cos(phi) + d[1] * Math.sin(phi);
    y = B[0] + ny * r;
    z = B[1] + nz * r;
  } else if (sm < 2 * L + 34) {
    const u = sm - L - 34;
    y = B[0] - n[0] * r - d[0] * u;
    z = B[1] - n[1] * r - d[1] * u;
    ny = -n[0];
    nz = -n[1];
  } else {
    const phi = (sm - 2 * L - 34) / rp;
    ny = -n[0] * Math.cos(phi) - d[0] * Math.sin(phi);
    nz = -n[1] * Math.cos(phi) - d[1] * Math.sin(phi);
    y = A[0] + ny * r;
    z = A[1] + nz * r;
  }
  return { y, z, rot: (Math.atan2(-ny, nz) * 180) / Math.PI };
}

function getPbrProps(p: RepoPart): {
  roughness: number;
  metalness: number;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
} {
  const m = (p.material || '').toLowerCase();
  if (m.includes('pet sheet')) {
    return {
      roughness: 0.14,
      metalness: 0.04,
      opacity: 0.34,
      transparent: true,
      depthWrite: false,
    };
  }
  if (m.includes('bearing') || m.includes('steel') || m.includes('socket')) {
    return {
      roughness: 0.24,
      metalness: 0.88,
      opacity: p.provisional ? 0.85 : 1,
      transparent: p.provisional,
      depthWrite: true,
    };
  }
  if (m.includes('alu')) {
    return {
      roughness: 0.28,
      metalness: 0.82,
      opacity: p.provisional ? 0.85 : 1,
      transparent: p.provisional,
      depthWrite: true,
    };
  }
  if (m.includes('brass')) {
    return {
      roughness: 0.26,
      metalness: 0.85,
      opacity: 1,
      transparent: false,
      depthWrite: true,
    };
  }
  if (m.includes('belt') || m.includes('foam') || m.includes('tpu') || m.includes('eva')) {
    return {
      roughness: 0.88,
      metalness: 0.02,
      opacity: p.provisional ? 0.86 : 1,
      transparent: p.provisional,
      depthWrite: true,
    };
  }
  if (m.includes('pcb')) {
    return {
      roughness: 0.42,
      metalness: 0.18,
      opacity: 1,
      transparent: false,
      depthWrite: true,
    };
  }
  if (m.includes('tt yellow') || m.includes('combo wheel')) {
    return {
      roughness: 0.38,
      metalness: 0.06,
      opacity: 1,
      transparent: false,
      depthWrite: true,
    };
  }
  return {
    roughness: 0.56,
    metalness: 0.06,
    opacity: p.provisional ? 0.82 : 1,
    transparent: p.provisional,
    depthWrite: true,
  };
}

export async function loadPartial16Assembly(
  useCandidateTransform?: (base: RepoModelData) => RepoModelData
): Promise<Partial16Handle> {
  const res = await fetch('/repo/model.json');
  if (!res.ok) {
    throw new Error(`Không tải được /repo/model.json (${res.status})`);
  }
  const rawData = (await res.json()) as RepoModelData;
  const data = useCandidateTransform ? useCandidateTransform(rawData) : rawData;
  const isCandidate = Boolean(useCandidateTransform);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const root = new THREE.Group();
  const robot = new THREE.Group();
  root.add(robot);

  const fanrocField = buildFanrocFieldScene();
  const field = fanrocField.group;
  field.visible = false;
  root.add(field);
  track(fanrocField);

  const meshes = new Map<string, THREE.Mesh>();
  const basePos = new Map<string, THREE.Vector3>();
  const partMap = new Map<string, RepoPart>();
  const origColors = new Map<string, THREE.Color>();
  const pickables: THREE.Mesh[] = [];
  const matCache = new Map<string, THREE.MeshStandardMaterial>();

  const edgeLineMat = track(
    new THREE.LineBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.22,
    })
  );

  for (const p of data.parts) {
    if (p.group === 'envelope') continue; // drawn cleanly via envBox below

    let geo: THREE.BufferGeometry;
    if (p.shape === 'frame') {
      geo = track(createFrameGeometry(p));
    } else if (p.shape === 'box') {
      geo = track(new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]));
    } else if (p.shape === 'sphere') {
      geo = track(new THREE.SphereGeometry(p.size[0] / 2, 24, 18));
    } else if (p.shape === 'barrel') {
      const pts: THREE.Vector2[] = [];
      const bb = p.barrel || [25, 30, 0.7071];
      for (let i = 0; i <= 10; i++) {
        const x = -p.size[0] / 2 + (p.size[0] * i) / 10;
        const rr = Math.min(
          p.size[1] / 2,
          Math.sqrt(Math.max(0, bb[1] ** 2 - (x * bb[2]) ** 2)) - bb[0]
        );
        pts.push(new THREE.Vector2(Math.max(0.5, rr), x));
      }
      geo = track(new THREE.LatheGeometry(pts, 28));
      geo.rotateZ(Math.PI / 2);
    } else {
      geo = track(
        new THREE.CylinderGeometry(p.size[1] / 2, p.size[1] / 2, p.size[0], 24)
      );
      geo.rotateZ(Math.PI / 2);
    }

    const pbr = getPbrProps(p);
    const cacheKey = `${p.color}|${pbr.roughness}|${pbr.metalness}|${pbr.opacity}|${pbr.depthWrite}`;
    let mat = matCache.get(cacheKey);
    if (!mat) {
      mat = track(
        new THREE.MeshStandardMaterial({
          color: p.color || '#64748b',
          roughness: pbr.roughness,
          metalness: pbr.metalness,
          transparent: pbr.transparent,
          opacity: pbr.opacity,
          depthWrite: pbr.depthWrite,
        })
      );
      matCache.set(cacheKey, mat);
    }

    // Clone material lazily only when highlighting; store reference
    const m = new THREE.Mesh(geo, mat);
    m.position.set(p.center[0], p.center[1], p.center[2]);
    m.rotation.set(p.rot[0] * DEG, p.rot[1] * DEG, p.rot[2] * DEG);
    m.castShadow = !pbr.transparent;
    m.receiveShadow = true;
    m.userData.part = p;
    m.userData.baseMat = mat;

    // Subtle CAD edge lines on structural frames for crisp drafting feel
    if (p.shape === 'frame') {
      const edges = new THREE.LineSegments(
        track(new THREE.EdgesGeometry(geo, 22)),
        edgeLineMat
      );
      m.add(edges);
    }

    robot.add(m);
    meshes.set(p.id, m);
    basePos.set(p.id, new THREE.Vector3(p.center[0], p.center[1], p.center[2]));
    partMap.set(p.id, p);
    origColors.set(p.id, new THREE.Color(p.color || '#64748b'));
    pickables.push(m);
  }

  // Envelope wireframe (300×500×300 stowed reference from repo)
  const envGeo = track(new THREE.BoxGeometry(300, 500, 300));
  const envBox = new THREE.LineSegments(
    track(new THREE.EdgesGeometry(envGeo)),
    track(new THREE.LineBasicMaterial({ color: 0xdc2626 }))
  );
  envBox.position.set(0, 250, -14.25);
  envBox.visible = false;
  robot.add(envBox);

  // Full T01 FANROC 2026-2027 arena is attached via buildFanrocFieldScene() above.

  // Selected part highlight material
  const highlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.38,
      roughness: 0.3,
      metalness: 0.15,
    })
  );
  let activeHighlightId: string | null = null;

  const highlightPart = (partId: string | null) => {
    if (activeHighlightId) {
      const prev = meshes.get(activeHighlightId);
      if (prev) prev.material = prev.userData.baseMat;
    }
    activeHighlightId = partId;
    if (partId) {
      const next = meshes.get(partId);
      if (next) next.material = highlightMat;
    }
  };

  const setGroupVisibility = (opts: {
    shell: boolean;
    field: boolean;
    envelope: boolean;
  }) => {
    for (const [id, m] of meshes) {
      const p = partMap.get(id)!;
      if (p.group === 'shell') m.visible = opts.shell;
    }
    field.visible = opts.field;
    envBox.visible = opts.envelope;
  };

  const applyKinematics = (st: KinematicsState) => {
    for (const [id, m] of meshes) {
      const p = partMap.get(id)!;
      const base = basePos.get(id)!;
      m.position.copy(base);
      m.rotation.set(p.rot[0] * DEG, p.rot[1] * DEG, p.rot[2] * DEG);

      if (st.explode > 0.001) {
        _tmpVec.copy(base).sub(_explodeOrigin);
        if (_tmpVec.lengthSq() > 1) {
          _tmpVec.normalize().multiplyScalar(st.explode * 165);
          m.position.add(_tmpVec);
        }
      }

      if (p.anim === 'wheel0' || p.anim === 'wheel1') {
        m.rotation.x = st.wheelAngle;
      } else if (p.anim === 'caster0' || p.anim === 'caster1') {
        m.rotation.x = (st.wheelAngle * 32.5) / 12.5;
      } else if (p.anim === 'roller') {
        m.rotation.x = -st.rollerAngle;
      } else if (p.anim?.startsWith('paddle')) {
        const idx = Number(p.anim.slice(6));
        if (isCandidate) {
          const pose = paddlePoseV22((st.beltS + idx * 64) % 512);
          m.position.set(0, pose.y, pose.z);
          m.rotation.x = pose.rotDeg * DEG;
        } else {
          const pose = paddlePose((st.beltS + idx * 64) % 512);
          m.position.set(0, pose.y, pose.z);
          m.rotation.x = pose.rot * DEG;
        }
      } else if ((p.anim === 'chute' || p.anim === 'gate') && p.pivot) {
        _tmpPiv.set(p.pivot[0], p.pivot[1], p.pivot[2]);
        const ang = (82 - st.chuteAngle) * DEG;
        m.position.copy(base).sub(_tmpPiv).applyAxisAngle(_axisX, ang).add(_tmpPiv);
        m.rotation.x = p.rot[0] * DEG + ang;
        if (p.anim === 'gate') m.rotation.x += st.gate * 1.1;
      } else if (p.anim === 'flagarm' && p.pivot) {
        _tmpPiv.set(p.pivot[0], p.pivot[1], p.pivot[2]);
        const ang = (st.flagArm + 90) * DEG;
        m.position.copy(base).sub(_tmpPiv).applyAxisAngle(_axisX, -ang).add(_tmpPiv);
        m.rotation.x = p.rot[0] * DEG - ang;
      } else if (p.anim === 'flag') {
        _tmpPiv.set(-115, 330, -10);
        const ang = (st.flagArm + 90) * DEG;
        m.position.copy(base).sub(_tmpPiv).applyAxisAngle(_axisX, -ang).add(_tmpPiv);
        m.rotation.x = p.rot[0] * DEG - ang;
      } else if (p.anim === 'mast') {
        m.position.y += st.mast * 260;
      }
    }
  };

  return {
    root,
    robot,
    field,
    envBox,
    pickables,
    totalParts: pickables.length,
    revision: data.revision,
    applyKinematics,
    setGroupVisibility,
    setR07Offset: (dxMm: number, dzMm: number) => fanrocField.setR07Offset(dxMm, dzMm),
    highlightPart,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
