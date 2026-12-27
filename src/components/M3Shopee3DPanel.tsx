import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { F1_SPEC } from '../domain/f1Kinematics';
import { pulleyPitchRadius, solveCenterFromBeltLength } from '../domain/transmission';

type MountMode = 'same_tilt' | 'fix_z60';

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

  const outer = trace(r + thick / 2, 18);
  const inner = trace(r - thick / 2, 18);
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

/** Puly GT2 36T mô hình thử (khi thiếu kích thước moay-ơ/vành/lỗ thật từ shop) */
function createProvisional36TPulley(
  rp: number,
  beltWidth: number,
  mats: { alu: THREE.Material; brass: THREE.Material; dark: THREE.Material; steel: THREE.Material }
): THREE.Group {
  const g = new THREE.Group();
  const faceW = beltWidth + 1.0; // 7 mm
  const core = new THREE.Mesh(new THREE.CylinderGeometry(rp, rp, faceW, 36), mats.alu);
  core.rotation.z = Math.PI / 2;
  g.add(core);

  // Vành chống tuột hai bên (provisional OD = rp + 3.0 mm, dày 1.2 mm)
  for (const side of [-1, 1] as const) {
    const flange = new THREE.Mesh(
      new THREE.CylinderGeometry(rp + 3.0, rp + 3.0, 1.2, 36),
      mats.brass
    );
    flange.rotation.z = Math.PI / 2;
    flange.position.x = side * (faceW / 2 + 0.6);
    g.add(flange);
  }

  // Moay-ơ dự kiến (provisional OD = 16 mm, dài 8 mm) + ốc chí M3
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(8.0, 8.0, 8.0, 20), mats.alu);
  hub.rotation.z = Math.PI / 2;
  hub.position.x = faceW / 2 + 5.2;
  g.add(hub);

  const setScrew = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 4.0, 10), mats.steel);
  setScrew.position.set(faceW / 2 + 5.2, 8.2, 0);
  g.add(setScrew);

  // Lỗ trục dự kiến Ø5 (chỉ báo trực quan - khác trục TT Ø5.4/3.7 dẹt!)
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, faceW + 12, 16), mats.dark);
  bore.rotation.z = Math.PI / 2;
  bore.position.x = 3.5;
  g.add(bore);

  // Vạch răng định hướng để nhìn rõ góc quay
  const tick = new THREE.Mesh(new THREE.BoxGeometry(faceW + 0.4, 2.0, rp * 2 + 0.4), mats.dark);
  g.add(tick);

  return g;
}

const RP36 = pulleyPitchRadius(36); // 11.459 mm
const C_672 = solveCenterFromBeltLength(36, 36, 672); // 300.000 mm
const C_610 = solveCenterFromBeltLength(36, 36, 610); // 269.000 mm
const INTAKE_C_REST = Math.hypot(
  F1_SPEC.frontRollerY - F1_SPEC.bsloY,
  F1_SPEC.frontRollerZ - F1_SPEC.bsloZ
); // 116.559 mm
const INTAKE_C_LIFT6 = Math.hypot(
  F1_SPEC.frontRollerY + F1_SPEC.frontRollerMaxLift - F1_SPEC.bsloY,
  F1_SPEC.frontRollerZ - F1_SPEC.bsloZ
); // 117.686 mm

const INTAKE_BELT_OPTIONS = [
  {
    combo: '16T : 40T',
    belt: 'GT2-290×6',
    n1: 16,
    n2: 40,
    L: 290,
    role: 'Khuyến nghị (1:2,5)',
    note: 'Tốc độ rulo trước Ø60 ~73 RPM sát mục tiêu 1,05× băng.',
  },
  {
    combo: '20T : 48T',
    belt: 'GT2-300×6',
    n1: 20,
    n2: 48,
    L: 300,
    role: 'Dự phòng (1:2,4)',
    note: 'Sẵn puly 20T/48T phổ biến, dễ căng bằng puly tỳ lò xo.',
  },
  {
    combo: '20T : 20T',
    belt: 'GT2-272×6',
    n1: 20,
    n2: 20,
    L: 272,
    role: 'Tạm test (1:1)',
    note: 'Rulo trước quay nhanh gấp 2,49× băng nếu kéo thẳng từ trục 36T.',
  },
  {
    combo: '24T : 24T',
    belt: 'GT2-280×6',
    n1: 24,
    n2: 24,
    L: 280,
    role: 'Sát hình vẽ cũ (1:1)',
    note: 'Gần bán kính vẽ hiện tại 7,5 mm (~23,56T không nguyên).',
  },
] as const;

export function M3Shopee3DPanel() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [mountMode, setMountMode] = useState<MountMode>('same_tilt');
  const [tensionMm, setTensionMm] = useState(0); // rãnh trượt gối chỉnh căng: -6 .. +6 mm
  const [showGhost672, setShowGhost672] = useState(true);
  const [spin, setSpin] = useState(true);
  const camPresetRef = useRef<(key: 'iso' | 'tensioner' | 'bottom' | 'side') => void>(() => {});
  const stateRef = useRef({ mountMode, tensionMm, showGhost672, spin });
  stateRef.current = { mountMode, tensionMm, showGhost672, spin };

  const geom = useMemo(() => {
    const bsloY = F1_SPEC.bsloY; // 48
    const bsloZ = F1_SPEC.bsloZ; // 0
    const dZ672 = F1_SPEC.bshiZ - bsloZ; // 60
    const dY672 = F1_SPEC.bshiY - bsloY; // 293.94
    const len672 = Math.hypot(dZ672, dY672); // 300
    const uZ = dZ672 / len672;
    const uY = dY672 / len672;

    const effC = C_610 + tensionMm;
    let bshiZ610 = 0;
    let bshiY610 = 0;
    let tiltDeg610 = 0;
    if (mountMode === 'same_tilt') {
      bshiZ610 = bsloZ + effC * uZ;
      bshiY610 = bsloY + effC * uY;
      tiltDeg610 = (Math.atan2(uZ, uY) * 180) / Math.PI;
    } else {
      bshiZ610 = F1_SPEC.bshiZ; // 60
      bshiY610 = bsloY + Math.sqrt(Math.max(100, effC * effC - (bshiZ610 - bsloZ) ** 2));
      tiltDeg610 = (Math.atan2(bshiZ610 - bsloZ, bshiY610 - bsloY) * 180) / Math.PI;
    }
    const crestZ610 = bshiZ610;
    const crestY610 = bshiY610 + F1_SPEC.ballOrbitR;
    const dYvs672 = bshiY610 - F1_SPEC.bshiY;
    const dZvs672 = bshiZ610 - F1_SPEC.bshiZ;
    const dYtoU = crestY610 - F1_SPEC.bridgeEndY;
    const dZtoU = crestZ610 - F1_SPEC.bridgeEndZ;

    return {
      bsloY,
      bsloZ,
      bshiY610,
      bshiZ610,
      crestY610,
      crestZ610,
      tiltDeg610,
      dYvs672,
      dZvs672,
      dYtoU,
      dZtoU,
      effC,
    };
  }, [mountMode, tensionMm]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe6ebf0);

    const w = el.clientWidth || 640;
    const h = el.clientHeight || 380;
    const camera = new THREE.PerspectiveCamera(36, w / h, 1, 3000);
    camera.position.set(340, 250, 310);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    el.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(-20, 195, 28);
    controls.update();

    scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.15));
    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(260, 420, 280);
    scene.add(dir);

    const grid = new THREE.GridHelper(520, 26, 0x94a3b8, 0xcbd5e1);
    grid.position.set(-20, 0, 20);
    scene.add(grid);

    const mats = {
      alu: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 }),
      brass: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.82 }),
      steel: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.24, metalness: 0.92 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82, metalness: 0.08 }),
      belt610: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.72, metalness: 0.05 }),
      rail: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.4 }),
      tensioner: new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.2 }),
      trough610: new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.36,
        metalness: 0.1,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      }),
      ghost: new THREE.MeshBasicMaterial({
        color: 0x64748b,
        wireframe: false,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
      ghostEdge: new THREE.MeshBasicMaterial({
        color: 0x0f766e,
        wireframe: true,
        transparent: true,
        opacity: 0.35,
      }),
      ball: new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.32,
        transparent: true,
        opacity: 0.85,
      }),
    };

    const laneX = F1_SPEC.laneX; // -20
    const beltX = [laneX - F1_SPEC.beltHalfSpanX, laneX + F1_SPEC.beltHalfSpanX]; // -47, +7

    // --- 672 / C300 baseline ghost group (control reference) ---
    const ghostGroup = new THREE.Group();
    for (const bx of beltX) {
      const gb = createClosedBeltMesh(
        F1_SPEC.bsloY,
        F1_SPEC.bsloZ,
        F1_SPEC.bshiY,
        F1_SPEC.bshiZ,
        RP36,
        F1_SPEC.beltWidth,
        F1_SPEC.beltThickness,
        mats.ghost
      );
      gb.position.x = bx;
      ghostGroup.add(gb);
      const gp = new THREE.Mesh(
        new THREE.CylinderGeometry(RP36 + 2.5, RP36 + 2.5, 8, 24),
        mats.ghostEdge
      );
      gp.rotation.z = Math.PI / 2;
      gp.position.set(bx, F1_SPEC.bshiY, F1_SPEC.bshiZ);
      ghostGroup.add(gp);
    }
    // Original F1 U-trough entry block (Z=28, Y=369.45 center -> floor Y=349.45)
    const ghostU = new THREE.Mesh(new THREE.BoxGeometry(47, 30, 56), mats.ghostEdge);
    ghostU.position.set(laneX, F1_SPEC.bridgeEndY - 5, F1_SPEC.bridgeEndZ - 28);
    ghostGroup.add(ghostU);
    const ghostBall = new THREE.Mesh(new THREE.SphereGeometry(20, 18, 14), mats.ghost);
    ghostBall.position.set(laneX, F1_SPEC.crestY, F1_SPEC.crestZ);
    ghostGroup.add(ghostBall);
    scene.add(ghostGroup);

    // --- Dynamic 610×6 assembly group ---
    const dynGroup = new THREE.Group();
    scene.add(dynGroup);

    let pulleysToSpin: THREE.Object3D[] = [];
    let builtKey = '';

    const rebuild610 = (mode: MountMode, tMm: number) => {
      while (dynGroup.children.length > 0) {
        const ch = dynGroup.children.pop()!;
        ch.traverse((o) => {
          if (o instanceof THREE.Mesh && o.geometry) o.geometry.dispose();
        });
      }
      pulleysToSpin = [];

      const bsloY = F1_SPEC.bsloY;
      const bsloZ = F1_SPEC.bsloZ;
      const uZ = (F1_SPEC.bshiZ - bsloZ) / 300;
      const uY = (F1_SPEC.bshiY - bsloY) / 300;
      const effC = C_610 + tMm;
      const bshiZ = mode === 'same_tilt' ? bsloZ + effC * uZ : F1_SPEC.bshiZ;
      const bshiY =
        mode === 'same_tilt'
          ? bsloY + effC * uY
          : bsloY + Math.sqrt(Math.max(100, effC * effC - (bshiZ - bsloZ) ** 2));

      // 4× puly 36T GT2 (bản 6, lỗ dự kiến Ø5) + 2× dây kín 610×6
      for (const bx of beltX) {
        const belt = createClosedBeltMesh(
          bsloY,
          bsloZ,
          bshiY,
          bshiZ,
          RP36,
          F1_SPEC.beltWidth,
          F1_SPEC.beltThickness,
          mats.belt610
        );
        belt.position.x = bx;
        dynGroup.add(belt);

        const pLo = createProvisional36TPulley(RP36, F1_SPEC.beltWidth, mats);
        pLo.position.set(bx, bsloY, bsloZ);
        if (bx < laneX) pLo.rotation.y = Math.PI;
        dynGroup.add(pLo);
        pulleysToSpin.push(pLo);

        const pHi = createProvisional36TPulley(RP36, F1_SPEC.beltWidth, mats);
        pHi.position.set(bx, bshiY, bshiZ);
        if (bx < laneX) pHi.rotation.y = Math.PI;
        dynGroup.add(pHi);
        pulleysToSpin.push(pHi);

        // Thanh ray hông & gối chỉnh căng trượt dọc trục đai (±6 mm)
        const dirV = new THREE.Vector3(0, bshiY - bsloY, bshiZ - bsloZ);
        const rLen = dirV.length() + 26;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(6, rLen, 14), mats.rail);
        rail.position.set(
          bx + (bx > laneX ? 11 : -11),
          (bsloY + bshiY) / 2,
          (bsloZ + bshiZ) / 2 - 4
        );
        rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV.clone().normalize());
        dynGroup.add(rail);

        // Khối gối chỉnh căng (rãnh trượt màu cam + vít hãm + lò xo căng)
        const slide = new THREE.Group();
        slide.position.set(bx + (bx > laneX ? 11 : -11), bshiY, bshiZ);
        slide.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV.clone().normalize());
        const blk = new THREE.Mesh(new THREE.BoxGeometry(10, 32, 20), mats.tensioner);
        slide.add(blk);
        const slot = new THREE.Mesh(new THREE.BoxGeometry(11, 18, 5), mats.dark);
        slide.add(slot);
        const spring = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 14, 12), mats.brass);
        spring.position.set(0, 21, 0);
        slide.add(spring);
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 14, 10), mats.steel);
        bolt.rotation.z = Math.PI / 2;
        slide.add(bolt);
        dynGroup.add(slide);
      }

      // 2 trục Ø5 dự kiến nối liền 2 puly dưới / trên
      const axLo = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 86, 14), mats.steel);
      axLo.rotation.z = Math.PI / 2;
      axLo.position.set(laneX, bsloY, bsloZ);
      dynGroup.add(axLo);

      const axHi = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 86, 14), mats.steel);
      axHi.rotation.z = Math.PI / 2;
      axHi.position.set(laneX, bshiY, bshiZ);
      dynGroup.add(axHi);

      // Máng U hạ theo đỉnh 610 + bóng Ø40 ở đỉnh
      const crestY = bshiY + F1_SPEC.ballOrbitR;
      const uEntryY = crestY - 6.65;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(48, 2.5, 28), mats.trough610);
      bridge.position.set(laneX, (crestY + uEntryY) / 2 - 21, (bshiZ + 28) / 2);
      bridge.rotation.x = -Math.atan2(crestY - uEntryY, Math.max(8, bshiZ - 28));
      dynGroup.add(bridge);

      const uNew = new THREE.Mesh(new THREE.BoxGeometry(47, 2.5, 60), mats.trough610);
      uNew.position.set(laneX, uEntryY - 21.2, 28 - 30);
      dynGroup.add(uNew);

      const crestBall = new THREE.Mesh(new THREE.SphereGeometry(20, 20, 16), mats.ball);
      crestBall.position.set(laneX, crestY, bshiZ);
      dynGroup.add(crestBall);

      // Mô phỏng đai con lăn trước (Y=67, Z=115) từ trục M3 (Y=48, Z=0)
      const intakeBelt = createClosedBeltMesh(
        bsloY,
        bsloZ,
        F1_SPEC.frontRollerY,
        F1_SPEC.frontRollerZ,
        7.64, // 24T gần nhất hình vẽ R7.5
        6,
        1.6,
        mats.brass
      );
      intakeBelt.position.x = 20;
      dynGroup.add(intakeBelt);
    };

    camPresetRef.current = (key) => {
      if (key === 'iso') {
        camera.position.set(340, 250, 310);
        controls.target.set(-20, 195, 28);
      } else if (key === 'tensioner') {
        camera.position.set(115, 345, 130);
        controls.target.set(-20, 322, 50);
      } else if (key === 'bottom') {
        camera.position.set(145, 85, 155);
        controls.target.set(-10, 52, 42);
      } else {
        camera.position.set(420, 210, 30);
        controls.target.set(-20, 200, 30);
      }
      controls.update();
    };

    const ro = new ResizeObserver(() => {
      const nw = el.clientWidth;
      const nh = el.clientHeight;
      if (nw < 10 || nh < 10) return;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(el);

    let raf = 0;
    let last = performance.now();
    let angle = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      const key = `${st.mountMode}_${st.tensionMm.toFixed(1)}`;
      if (key !== builtKey) {
        builtKey = key;
        rebuild610(st.mountMode, st.tensionMm);
      }
      ghostGroup.visible = st.showGhost672;
      if (st.spin) angle += dt * 3.0;
      for (const p of pulleysToSpin) {
        p.rotation.x = angle;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, []);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Phương án 3D M3 mua sẵn Shopee (2× dây kín GT2 610×6 · C269)
          </h2>
          <p className="text-xs text-slate-600">
            4 puly 36T GT2 bước 2 bản 6 lỗ trục dự kiến Ø5 (mã tham chiếu Shopee{' '}
            <span className="font-mono font-medium">971933543</span> /{' '}
            <span className="font-mono font-medium">42029469519</span>).{' '}
            <b className="text-amber-800">Chỉ mô hình thử</b> do thiếu kích thước moay-ơ/vành/lỗ thật từ shop; giữ nguyên{' '}
            <b>F1 toàn xe (672 · C300)</b> làm đối chứng.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            onClick={() => setMountMode('same_tilt')}
            className={`rounded-md border px-2.5 py-1 font-medium whitespace-nowrap ${
              mountMode === 'same_tilt'
                ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            Giữ nghiêng 11,54°
          </button>
          <button
            onClick={() => setMountMode('fix_z60')}
            className={`rounded-md border px-2.5 py-1 font-medium whitespace-nowrap ${
              mountMode === 'fix_z60'
                ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            Giữ Z trên = 60 (12,89°)
          </button>
          <button
            onClick={() => setShowGhost672((v) => !v)}
            className={`rounded-md border px-2.5 py-1 font-medium whitespace-nowrap ${
              showGhost672
                ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                : 'border-slate-300 bg-white text-slate-600'
            }`}
          >
            Đối chứng 672
          </button>
          <button
            onClick={() => setSpin((v) => !v)}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 whitespace-nowrap"
          >
            {spin ? 'Tạm dừng' : 'Quay thử'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-4">
        {/* 3D viewport */}
        <div className="relative h-[380px] overflow-hidden rounded-lg border border-slate-300 bg-[#E6EBF0]">
          <div ref={hostRef} className="w-full h-full" />
          <div className="pointer-events-none absolute top-2.5 left-2.5 rounded-md border border-amber-300 bg-amber-50/95 px-2.5 py-1 text-[10.5px] font-medium text-amber-900 shadow-sm">
            CHỈ MÔ HÌNH THỬ · thiếu OD moay-ơ / vành / dung sai lỗ Ø5 thật
          </div>
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white/92 px-3 py-1.5 text-[11px] shadow-sm">
            <label className="flex items-center gap-2 font-medium text-slate-700">
              <span>Gối chỉnh căng</span>
              <input
                type="range"
                min={-6}
                max={6}
                step={0.5}
                value={tensionMm}
                onChange={(e) => setTensionMm(Number(e.target.value))}
                className="w-24"
              />
              <span className="font-mono tabular-nums text-[#EA580C]">
                {tensionMm >= 0 ? '+' : ''}
                {tensionMm.toFixed(1)} mm (C={geom.effC.toFixed(1)})
              </span>
            </label>
            <div className="flex items-center gap-1">
              {(
                [
                  ['iso', 'Tổng thể'],
                  ['tensioner', 'Gối căng trên'],
                  ['bottom', 'Chân & đai rulo'],
                  ['side', 'Ngang Z-Y'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  onClick={() => camPresetRef.current(k)}
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10.5px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Comparison delta table vs F1 672 C300 */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 text-xs tabular-nums">
          <div className="font-semibold text-slate-900">
            Chênh lệch 610×6 (C269) so với F1 đối chứng 672 (C300)
          </div>
          <table className="w-full text-left text-[11.5px]">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-1.5 font-medium">Thông số</th>
                <th className="py-1.5 font-medium">F1 672</th>
                <th className="py-1.5 font-medium">Shopee 610</th>
                <th className="py-1.5 font-medium">Chênh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              <tr>
                <td className="py-1.5 font-sans text-slate-700">Tâm trục C</td>
                <td>{C_672.toFixed(1)}</td>
                <td>{geom.effC.toFixed(1)}</td>
                <td className="text-red-700 font-semibold">{(geom.effC - C_672).toFixed(1)}</td>
              </tr>
              <tr>
                <td className="py-1.5 font-sans text-slate-700">Trục trên BSHI Y</td>
                <td>{F1_SPEC.bshiY.toFixed(2)}</td>
                <td>{geom.bshiY610.toFixed(2)}</td>
                <td className="text-red-700 font-semibold">{geom.dYvs672.toFixed(2)}</td>
              </tr>
              <tr>
                <td className="py-1.5 font-sans text-slate-700">Trục trên BSHI Z</td>
                <td>{F1_SPEC.bshiZ.toFixed(2)}</td>
                <td>{geom.bshiZ610.toFixed(2)}</td>
                <td className="text-amber-800">{geom.dZvs672.toFixed(2)}</td>
              </tr>
              <tr>
                <td className="py-1.5 font-sans text-slate-700">Đỉnh tâm bóng Y</td>
                <td>{F1_SPEC.crestY.toFixed(2)}</td>
                <td>{geom.crestY610.toFixed(2)}</td>
                <td className="text-red-700 font-semibold">{geom.dYvs672.toFixed(2)}</td>
              </tr>
              <tr>
                <td className="py-1.5 font-sans text-slate-700">Giao đầu máng U cũ</td>
                <td className="text-emerald-700">+6,65</td>
                <td className="text-red-700 font-semibold">{geom.dYtoU.toFixed(2)}</td>
                <td className="text-red-700">Hụt cao</td>
              </tr>
              <tr>
                <td className="py-1.5 font-sans text-slate-700">Góc nghiêng thang</td>
                <td>11,54°</td>
                <td>{geom.tiltDeg610.toFixed(2)}°</td>
                <td>{(geom.tiltDeg610 - 11.537).toFixed(2)}°</td>
              </tr>
              <tr>
                <td className="py-1.5 font-sans text-slate-700">Số cánh @ bước 56</td>
                <td className="text-emerald-700">12 chẵn</td>
                <td className="text-amber-800">10,89 lẻ</td>
                <td>Đổi 10/11</td>
              </tr>
              <tr>
                <td className="py-1.5 font-sans text-slate-700">Số răng đai (p=2)</td>
                <td>336</td>
                <td>305</td>
                <td>−31 răng</td>
              </tr>
            </tbody>
          </table>
          <p className="rounded-md bg-amber-50 border border-amber-200 px-2.5 py-2 text-[11px] leading-relaxed text-amber-950">
            <b>Tác động giao máng U:</b> nếu giữ nguyên máng U của F1 tại{' '}
            <span className="font-mono">(Z=28, Y=369,45)</span>, bóng từ đỉnh 610 sẽ hụt{' '}
            <b>{Math.abs(geom.dYtoU).toFixed(1)} mm</b>. Muốn dùng đai 610 phải hạ cả máng U, S3 và S1
            xuống ~<b>{Math.abs(geom.dYvs672).toFixed(1)} mm</b> (khi đó cửa xả đáy máng S1 tụt còn
            ~257 mm thay vì 287 mm).
          </p>
        </div>
      </div>

      {/* Inventory & shopping suggestions for intake roller belt + M3 pulleys + M4 warning */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="font-semibold text-slate-900">
            Kiểm kê đai con lăn trước &amp; puly M3 theo hình học F1 hiện tại
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Trục M3 <span className="font-mono">(Y=48, Z=0)</span> → rulo trước Ø60{' '}
            <span className="font-mono">(Y=67, Z=115)</span>: tâm{' '}
            <b className="font-mono">{INTAKE_C_REST.toFixed(2)} mm</b> (nhún +6 mm lên{' '}
            <b className="font-mono">{INTAKE_C_LIFT6.toFixed(2)} mm</b>, ΔL ≈ <b>+2,25 mm</b>).
            Bản vẽ 3D hiện vẽ puly <span className="font-mono">R=7,5 mm</span> (~23,56T không nguyên),
            dây ≈ 280,2 mm bản 4 mm. Đề xuất size GT2 mua sẵn (bản 6 mm):
          </p>
          <table className="w-full text-left text-[11px] tabular-nums">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-1 font-medium">Cặp puly</th>
                <th className="py-1 font-medium">Đai kín</th>
                <th className="py-1 font-medium">C (mm)</th>
                <th className="py-1 font-medium">Vai trò</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {INTAKE_BELT_OPTIONS.map((opt) => {
                const c = solveCenterFromBeltLength(opt.n1, opt.n2, opt.L);
                const dc = c - INTAKE_C_REST;
                return (
                  <tr key={opt.combo}>
                    <td className="py-1.5 font-mono font-medium">{opt.combo}</td>
                    <td className="py-1.5 font-mono">{opt.belt}</td>
                    <td className="py-1.5 font-mono">
                      {c.toFixed(2)} ({dc >= 0 ? '+' : ''}
                      {dc.toFixed(2)})
                    </td>
                    <td className="py-1.5 text-slate-700">
                      <b>{opt.role}</b>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-red-200 bg-red-50/60 p-4 space-y-2 text-[11.5px] leading-relaxed text-red-950">
          <div className="font-semibold text-red-900">
            Điểm chưa khớp cần khóa trước khi đặt mua &amp; cảnh báo M4
          </div>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              <b>Lỗ puly vs trục TT 1:90:</b> puly Shopee dự kiến lỗ tròn <b>Ø5,0 mm</b>, trong khi
              trục kim loại TT 1:90 là <b>Ø5,4 mm dẹt 3,7 mm (dài 9,1 mm)</b> — không lắp thẳng, cần
              khớp nối/bạc chuyển hoặc doa có gân.
            </li>
            <li>
              <b>Tốc độ M3:</b> băng 220 mm/s trên 36T (72 mm/vòng) đòi hỏi <b>183,3 RPM</b>; TT 1:90
              vàng tải thực chỉ ~76–100 RPM (~91–120 mm/s nếu kéo trực tiếp 1:1).
            </li>
            <li>
              <b>Con lăn phụ Ø22 (Z=72,5, trượt 8 mm):</b> hiện chưa có đai truyền động nối từ M3 hay
              rulo trước; rulo trước nhún +6 mm làm ΔL +2,25 mm nên cần puly tỳ lò xo để không tuột răng.
            </li>
            <li>
              <b>Chênh lệch bước cánh 610:</b> 610/56 = 10,89 (lẻ). Dùng 610 phải chia lại 10 cánh
              (61,0 mm) hoặc 11 cánh (55,45 mm) và kiểm lại pha nhặt bóng.
            </li>
            <li>
              <b>M4 tời leo chưa đủ tải để chốt:</b> chưa bench dòng/mô-men W03, còn mâu thuẫn{' '}
              <b>20:80</b> (MUA-KIT) vs <b>20:60</b> (đối chứng Con 5), thiếu puly 60T/80T trong W09;
              chỉ giữ mô phỏng cơ cấu.
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
