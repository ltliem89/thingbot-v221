import * as THREE from 'three';
import { FIELD_SPEC } from '../domain/rules';

export interface FanrocFieldHandle {
  group: THREE.Group;
  setR07Offset: (dxMm: number, dzMm: number) => void;
  dispose: () => void;
}

/**
 * Full parameterized FANROC 2026–2027 arena (T01):
 * - 2400 x 2400 mm EVA floor with 600 x 600 tile seams
 * - 300 mm walls
 * - 2 start zones (700 x 300), 2 supply zones (375 x 375)
 * - 2 fire zones (600 x 600, no lips)
 * - 4 terraced mountains A-D (15 / 50 decor / 95 / 130 / 160 peak + Ø45 flag socket)
 * - 2 diagonal bars (1300 mm long, Y=650 mm, Earth 430 / Water 870 mm)
 */
export function buildFanrocFieldScene(): FanrocFieldHandle {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const group = new THREE.Group();
  const dynamicGroup = new THREE.Group();
  group.add(dynamicGroup);

  const half = FIELD_SPEC.sizeMm / 2; // 1200 mm

  // Floor canvas texture (EVA 600x600 tile grid)
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d1ddd4';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      const p = (i * 512) / 4;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.stroke();
    }
  }
  const floorTex = track(new THREE.CanvasTexture(canvas));
  floorTex.colorSpace = THREE.SRGBColorSpace;

  const floor = new THREE.Mesh(
    track(new THREE.BoxGeometry(FIELD_SPEC.sizeMm, 8, FIELD_SPEC.sizeMm)),
    track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, metalness: 0.02 }))
  );
  floor.position.set(0, -4, 0);
  floor.receiveShadow = true;
  group.add(floor);

  // Walls 300 mm tall (front wall slightly translucent so camera sees inside clearly)
  const wallMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.1 }));
  const wallFrontMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.65,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    })
  );
  const wallT = 18;
  const addWall = (w: number, d: number, x: number, z: number, front = false) => {
    const m = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, FIELD_SPEC.wallHeightMm, d)),
      front ? wallFrontMat : wallMat
    );
    m.position.set(x, FIELD_SPEC.wallHeightMm / 2, z);
    m.receiveShadow = true;
    group.add(m);
  };
  addWall(FIELD_SPEC.sizeMm + wallT * 2, wallT, 0, -half - wallT / 2, false);
  addWall(FIELD_SPEC.sizeMm + wallT * 2, wallT, 0, half + wallT / 2, true);
  addWall(wallT, FIELD_SPEC.sizeMm, -half - wallT / 2, 0, false);
  addWall(wallT, FIELD_SPEC.sizeMm, half + wallT / 2, 0, false);

  // Flat zone markings helper
  const addZone = (w: number, d: number, x: number, z: number, color: number, opacity = 0.85) => {
    const m = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, 2, d)),
      track(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.78,
          transparent: opacity < 1,
          opacity,
        })
      )
    );
    m.position.set(x, 1, z);
    m.receiveShadow = true;
    group.add(m);
  };

  // Start zones (700 x 300) for Red / Blue alliances
  addZone(700, 300, -550, -half + 150, 0x2563eb, 0.42);
  addZone(700, 300, 550, -half + 150, 0xdc2626, 0.42);

  // Supply zones (375 x 375)
  addZone(375, 375, -half + 187.5, -500, 0x3b82f6, 0.35);
  addZone(375, 375, half - 187.5, -500, 0xef4444, 0.35);

  // 2 Fire zones (600 x 600, no lips)
  addZone(600, 600, -550, 820, 0xf97316, 0.48);
  addZone(600, 600, 550, 820, 0xf97316, 0.48);

  // 4 Terraced Mountains A-D (400x400 base, R1=15, decor=50, R2=95, R3=130, peak=160, Ø45 socket)
  const mountainMat = track(new THREE.MeshStandardMaterial({ color: 0x6b7f53, roughness: 0.82 }));
  const r1Mat = track(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 }));
  const r2Mat = track(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 }));
  const r3Mat = track(new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.65 }));
  const decorMat = track(new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.85 }));
  const socketMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }));

  const mountainCoords: [string, number, number][] = [
    ['A', -700, 120],
    ['B', -240, 120],
    ['C', 240, 120],
    ['D', 700, 120],
  ];

  for (const [, mx, mz] of mountainCoords) {
    const mGroup = new THREE.Group();
    mGroup.position.set(mx, 0, mz);

    // Base plinth
    const base = new THREE.Mesh(track(new THREE.BoxGeometry(400, 15, 400)), mountainMat);
    base.position.y = 7.5;
    base.castShadow = true;
    base.receiveShadow = true;
    mGroup.add(base);

    // Decor step (50 mm)
    const decor = new THREE.Mesh(track(new THREE.BoxGeometry(330, 35, 330)), decorMat);
    decor.position.y = 15 + 17.5;
    mGroup.add(decor);

    // R1 ledge (15 mm)
    const r1 = new THREE.Mesh(track(new THREE.BoxGeometry(360, 8, 44)), r1Mat);
    r1.position.set(0, 15, -175);
    mGroup.add(r1);

    // R2 tier (95 mm)
    const r2Box = new THREE.Mesh(track(new THREE.BoxGeometry(260, 45, 260)), mountainMat);
    r2Box.position.y = 50 + 22.5;
    r2Box.castShadow = true;
    mGroup.add(r2Box);
    const r2Ledge = new THREE.Mesh(track(new THREE.BoxGeometry(260, 8, 44)), r2Mat);
    r2Ledge.position.set(0, 95, -135);
    mGroup.add(r2Ledge);

    // R3 tier (130 mm)
    const r3Box = new THREE.Mesh(track(new THREE.BoxGeometry(190, 35, 190)), mountainMat);
    r3Box.position.y = 95 + 17.5;
    mGroup.add(r3Box);
    const r3Ledge = new THREE.Mesh(track(new THREE.BoxGeometry(190, 8, 44)), r3Mat);
    r3Ledge.position.set(0, 130, -98);
    mGroup.add(r3Ledge);

    // Peak (160 mm)
    const peak = new THREE.Mesh(track(new THREE.BoxGeometry(120, 30, 120)), mountainMat);
    peak.position.y = 130 + 15;
    mGroup.add(peak);

    // Flag socket Ø45 x 45 mm
    const socket = new THREE.Mesh(track(new THREE.CylinderGeometry(22.5, 22.5, 45, 20)), socketMat);
    socket.position.y = 160 - 20;
    mGroup.add(socket);

    dynamicGroup.add(mGroup);
  }

  // 2 Diagonal climbing bars (1300 mm long, Y=650 mm, Earth 430 / Water 870 mm)
  const postMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 }));
  const earthMat = track(new THREE.MeshStandardMaterial({ color: 0x92400e, metalness: 0.45, roughness: 0.4 }));
  const waterMat = track(new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.55, roughness: 0.32 }));

  const addDiagonalBar = (centerX: number, centerZ: number, yawRad: number) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(centerX, 0, centerZ);
    bGroup.rotation.y = yawRad;

    const len = FIELD_SPEC.barLengthMm; // 1300
    const earthLen = FIELD_SPEC.barEarthMm; // 430
    const waterLen = FIELD_SPEC.barWaterMm; // 870
    const h = FIELD_SPEC.barHeightMm; // 650

    // Two support posts
    const pL = new THREE.Mesh(track(new THREE.BoxGeometry(26, h, 26)), postMat);
    pL.position.set(-len / 2, h / 2, 0);
    pL.castShadow = true;
    const pR = new THREE.Mesh(track(new THREE.BoxGeometry(26, h, 26)), postMat);
    pR.position.set(len / 2, h / 2, 0);
    pR.castShadow = true;
    bGroup.add(pL, pR);

    // Earth segment (430 mm, closer to wall)
    const earthSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(10, 10, earthLen, 20)), earthMat);
    earthSeg.rotation.z = Math.PI / 2;
    earthSeg.position.set(-len / 2 + earthLen / 2, h, 0);
    earthSeg.castShadow = true;

    // Water segment (870 mm)
    const waterSeg = new THREE.Mesh(track(new THREE.CylinderGeometry(10, 10, waterLen, 20)), waterMat);
    waterSeg.rotation.z = Math.PI / 2;
    waterSeg.position.set(len / 2 - waterLen / 2, h, 0);
    waterSeg.castShadow = true;

    // Approach marker zone 375x375
    const approach = new THREE.Mesh(
      track(new THREE.BoxGeometry(375, 2, 375)),
      track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.28 }))
    );
    approach.position.set(-len / 2 + earthLen / 2, 1.5, 0);

    bGroup.add(earthSeg, waterSeg, approach);
    dynamicGroup.add(bGroup);
  };

  addDiagonalBar(-520, -640, Math.PI * 0.16);
  addDiagonalBar(520, -640, -Math.PI * 0.16);

  // Sample orange & green Ø40 balls for visual scale
  const orangeMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 }));
  const greenMat = track(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.35 }));
  const ballGeo = track(new THREE.SphereGeometry(20, 16, 12));
  for (let i = 0; i < 6; i++) {
    const ob = new THREE.Mesh(ballGeo, orangeMat);
    ob.position.set(-650 + i * 50, 20, 740);
    const gb = new THREE.Mesh(ballGeo, greenMat);
    gb.position.set(-760 + i * 52, 20, -180);
    group.add(ob, gb);
  }

  return {
    group,
    setR07Offset: (dxMm: number, dzMm: number) => {
      const lim = FIELD_SPEC.r07ToleranceMm;
      dynamicGroup.position.set(
        Math.max(-lim, Math.min(lim, dxMm)),
        0,
        Math.max(-lim, Math.min(lim, dzMm))
      );
    },
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
