import * as THREE from 'three';
import { COUPON_LAYOUT } from '../data/p17dData';

export type SceneMode = 'coupon' | 'envelope';
export type PlateId = 1 | 2 | 3;

export interface SceneHandles {
  couponGroup: THREE.Group;
  plateGroups: Record<PlateId, THREE.Group>;
  envelopeGroup: THREE.Group;
  openBudgetMesh: THREE.LineSegments;
  defectHighlights: THREE.Mesh[];
  dispose: () => void;
}

function createSlotPath(cx: number, cy0: number, cy1: number, r: number): THREE.Path {
  const path = new THREE.Path();
  path.absarc(cx, cy1, r, 0, Math.PI, false);
  path.absarc(cx, cy0, r, Math.PI, Math.PI * 2, false);
  path.closePath();
  return path;
}

function makeRoundedRectShape(w: number, h: number, r = 0): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  if (r <= 0) {
    s.moveTo(-hw, -hh);
    s.lineTo(hw, -hh);
    s.lineTo(hw, hh);
    s.lineTo(-hw, hh);
    s.closePath();
    return s;
  }
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function makeCircleHole(cx: number, cy: number, r: number): THREE.Path {
  const p = new THREE.Path();
  p.absarc(cx, cy, r, 0, Math.PI * 2, true);
  return p;
}

function createPlateTexture(label: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Textured PEI studio build sheet
  ctx.fillStyle = '#252B33';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle 10mm drafting grid (256mm bed => 4 px/mm)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let mm = 0; mm <= 256; mm += 8) {
    const px = mm * 4;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, px);
    ctx.lineTo(1024, px);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
  ctx.lineWidth = 1.5;
  for (let mm = 0; mm <= 256; mm += 32) {
    const px = mm * 4;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, px);
    ctx.lineTo(1024, px);
    ctx.stroke();
  }

  // Printable 8mm margin outline (240x240)
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.strokeRect(32, 32, 960, 960);
  ctx.setLineDash([]);

  // Bed label
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.fillText(label, 48, 976);
  ctx.font = '400 22px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
  ctx.fillText('256 × 256 mm · lề 8 mm · khe 6 mm', 512, 976);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createStudioFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E5E9EE';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(512, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 512);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.11)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Extrude a XY 2D shape vertically along Three.js +Y (height = zHeight in mm)
function extrudeUp(shape: THREE.Shape, depth: number, bevel = 0.15): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.2, depth - (bevel > 0 ? bevel * 2 : 0)),
    bevelEnabled: bevel > 0 && depth >= 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 24,
  });
  geo.rotateX(-Math.PI / 2);
  if (bevel > 0 && depth >= 2) {
    geo.translate(0, bevel, 0);
  }
  return geo;
}

function buildE01(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const s = makeRoundedRectShape(38, 44, 1.5);
  for (const sx of [-11, 11]) {
    s.holes.push(createSlotPath(sx, -16, -8, 2.2));
    s.holes.push(createSlotPath(sx, 8, 16, 2.2));
  }
  const base = new THREE.Mesh(extrudeUp(s, 6, 0.2), mat);
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Side bridge walls leaving central clearance
  for (const sy of [-19.5, 19.5]) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(38, 6, 5), mat);
    lip.position.set(0, 9, sy);
    lip.castShadow = true;
    lip.receiveShadow = true;
    g.add(lip);
  }
  return g;
}

function buildE01b(mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.absarc(0, 0, 31, 0, Math.PI * 2, false);
  s.holes.push(makeCircleHole(0, 0, 28));
  const mesh = new THREE.Mesh(extrudeUp(s, 6, 0.2), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildE05(mat: THREE.Material, mirror: boolean): THREE.Group {
  const g = new THREE.Group();
  const s = makeRoundedRectShape(40, 40, 2);
  // Exact STEP holes: (-14,±14), (+14,±10)
  const holes: [number, number][] = [
    [-14, -14],
    [-14, 14],
    [14, -10],
    [14, 10],
  ];
  for (const [hx, hy] of holes) {
    s.holes.push(makeCircleHole(mirror ? -hx : hx, hy, 2.2));
  }
  const plate = new THREE.Mesh(extrudeUp(s, 7.5, 0.2), mat);
  plate.castShadow = true;
  plate.receiveShadow = true;
  g.add(plate);

  // Top collar around 15x15 mast socket (2.5mm recess inside)
  const collarShape = makeRoundedRectShape(22, 22, 1.5);
  collarShape.holes.push(makeRoundedRectShape(15.4, 15.4, 0.4));
  const collar = new THREE.Mesh(extrudeUp(collarShape, 2.5, 0.1), mat);
  collar.position.y = 7.5;
  collar.castShadow = true;
  collar.receiveShadow = true;
  g.add(collar);
  return g;
}

function buildE07(
  height: number,
  mat: THREE.Material,
  defectMat: THREE.Material,
  defectBucket: THREE.Mesh[]
): THREE.Group {
  const g = new THREE.Group();
  const s = makeRoundedRectShape(32, 37, 0.5);
  for (const sx of [-11, 11]) {
    s.holes.push(createSlotPath(sx, -16, -8, 2.2));
    s.holes.push(createSlotPath(sx, 8, 16, 2.2));
  }
  const mesh = new THREE.Mesh(extrudeUp(s, height, 0), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);

  // Exact 0.30 mm thin-wall defect highlights at y = ±18.35 mm, x = ±11 mm
  for (const sx of [-11, 11]) {
    for (const sz of [-18.35, 18.35]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, Math.max(height + 0.6, 1.4), 0.7),
        defectMat
      );
      strip.position.set(sx, Math.max(height, 1.4) / 2, sz);
      g.add(strip);
      defectBucket.push(strip);
    }
  }
  return g;
}

function buildE02CAD(mat: THREE.Material, brassMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // Floor t=3 with 4 lightening windows (38x30 at ±21,±21)
  const floor = makeRoundedRectShape(120, 100, 1);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const win = new THREE.Path();
      const cx = sx * 21;
      const cy = sy * 21;
      win.moveTo(cx - 19, cy - 15);
      win.lineTo(cx + 19, cy - 15);
      win.lineTo(cx + 19, cy + 15);
      win.lineTo(cx - 19, cy + 15);
      win.closePath();
      floor.holes.push(win);
    }
  }
  const floorMesh = new THREE.Mesh(extrudeUp(floor, 3, 0), mat);
  floorMesh.castShadow = true;
  floorMesh.receiveShadow = true;
  g.add(floorMesh);

  // Side walls t=2 h=12
  for (const sx of [-59, 59]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2, 12, 100), mat);
    wall.position.set(sx, 9, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);
  }
  // -Y wall full 116x12
  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(116, 12, 2), mat);
  wallBack.position.set(0, 9, 49);
  wallBack.castShadow = true;
  wallBack.receiveShadow = true;
  g.add(wallBack);

  // +Y wall with 20mm notch at x=0, z=7..15 (sill 4mm above floor)
  const wallFSill = new THREE.Mesh(new THREE.BoxGeometry(20, 4, 2), mat);
  wallFSill.position.set(0, 5, -49);
  g.add(wallFSill);
  for (const sx of [-34, 34]) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(48, 12, 2), mat);
    seg.position.set(sx, 9, -49);
    seg.castShadow = true;
    seg.receiveShadow = true;
    g.add(seg);
  }

  // Cross ribs (3x4)
  const ribX = new THREE.Mesh(new THREE.BoxGeometry(116, 4, 3), mat);
  ribX.position.set(0, 2, 0);
  g.add(ribX);
  const ribY = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 96), mat);
  ribY.position.set(0, 2, 0);
  g.add(ribY);

  // 4 integrated boss pads Ø14 h3 + bosses Ø10 h10 with Ø3.4 hole
  const padGeo = new THREE.CylinderGeometry(7, 7, 3, 24);
  const bossShape = new THREE.Shape();
  bossShape.absarc(0, 0, 5, 0, Math.PI * 2, false);
  bossShape.holes.push(makeCircleHole(0, 0, 1.7));
  const bossGeo = extrudeUp(bossShape, 10, 0.15);

  for (const sx of [-45, 45]) {
    for (const sz of [-35, 35]) {
      const pad = new THREE.Mesh(padGeo, mat);
      pad.position.set(sx, 1.5, sz);
      pad.castShadow = true;
      pad.receiveShadow = true;
      g.add(pad);

      const boss = new THREE.Mesh(bossGeo, mat);
      boss.position.set(sx, 0, sz);
      boss.castShadow = true;
      boss.receiveShadow = true;
      g.add(boss);

      // Visual reference collar showing Ø3.4 insert seat
      const rim = new THREE.Mesh(
        new THREE.RingGeometry(1.75, 2.5, 20),
        brassMat
      );
      rim.rotation.x = -Math.PI / 2;
      rim.position.set(sx, 10.05, sz);
      g.add(rim);
    }
  }
  return g;
}

function buildE03(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const s = makeRoundedRectShape(80, 61, 2);
  // 4 mounting holes at (±34, ±24) r=2.2
  for (const hx of [-34, 34]) {
    for (const hy of [-24, 24]) {
      s.holes.push(makeCircleHole(hx, hy, 2.2));
    }
  }
  // Switch cutout 31x26
  const cut = new THREE.Path();
  cut.moveTo(-15.5, -13);
  cut.lineTo(15.5, -13);
  cut.lineTo(15.5, 13);
  cut.lineTo(-15.5, 13);
  cut.closePath();
  s.holes.push(cut);

  const plate = new THREE.Mesh(extrudeUp(s, 4, 0.2), mat);
  plate.castShadow = true;
  plate.receiveShadow = true;
  g.add(plate);

  // Raised bezel ribs around switch pocket
  const bezel = new THREE.Shape();
  bezel.moveTo(-20.5, -17.5);
  bezel.lineTo(20.5, -17.5);
  bezel.lineTo(20.5, 17.5);
  bezel.lineTo(-20.5, 17.5);
  bezel.closePath();
  bezel.holes.push(cut);
  const bezelMesh = new THREE.Mesh(extrudeUp(bezel, 5, 0.15), mat);
  bezelMesh.position.y = 4;
  bezelMesh.castShadow = true;
  bezelMesh.receiveShadow = true;
  g.add(bezelMesh);
  return g;
}

function buildE04(mat: THREE.Material, supportMat: THREE.Material, showSupport: boolean): THREE.Group {
  const g = new THREE.Group();
  // End feet resting on bed (140 - 81)/2 = 29.5 each side, height 10.5 underneath bridge
  for (const sx of [-55.25, 55.25]) {
    const footS = makeRoundedRectShape(29.5, 16, 1);
    footS.holes.push(makeCircleHole(sx > 0 ? 4.75 : -4.75, 0, 2.2));
    const foot = new THREE.Mesh(extrudeUp(footS, 10.5, 0.15), mat);
    foot.position.x = sx;
    foot.castShadow = true;
    foot.receiveShadow = true;
    g.add(foot);
  }
  // Top deck 140x16x3 at y=10.5..13.5
  const topS = makeRoundedRectShape(140, 16, 1);
  topS.holes.push(makeCircleHole(-60, 0, 2.2));
  topS.holes.push(makeCircleHole(60, 0, 2.2));
  const top = new THREE.Mesh(extrudeUp(topS, 3, 0.15), mat);
  top.position.y = 10.5;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  if (showSupport) {
    // Organic support columns beneath 81mm bridge
    for (let x = -32; x <= 32; x += 16) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 3.0, 10.2, 8),
        supportMat
      );
      col.position.set(x, 5.1, 0);
      g.add(col);
    }
  }
  return g;
}

function buildE06Duct(w: number, h: number, mat: THREE.Material): THREE.Group {
  // L-shaped R30 wire duct with ≥11.5x13 inner channel
  const g = new THREE.Group();
  const r = Math.min(30, Math.min(w, h) * 0.45);
  const segX = Math.max(20, w - r - 12);
  const segZ = Math.max(20, h - r - 12);

  const pts = [
    new THREE.Vector3(-w / 2 + 8, 7.5, -h / 2 + 8),
    new THREE.Vector3(-w / 2 + 8 + segX * 0.5, 7.5, -h / 2 + 8),
    new THREE.Vector3(-w / 2 + 8 + segX, 7.5, -h / 2 + 8 + r * 0.25),
    new THREE.Vector3(w / 2 - 8, 7.5, -h / 2 + 8 + r),
    new THREE.Vector3(w / 2 - 8, 7.5, h / 2 - 8),
  ];
  const curve = new THREE.CatmullRomCurve3(pts);

  // Outer U-channel approximation via 3 offset rails (floor + 2 walls)
  const tubeGeo = new THREE.TubeGeometry(curve, 28, 7.2, 12, false);
  tubeGeo.scale(1, 0.92, 1);
  const body = new THREE.Mesh(tubeGeo, mat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Flat base contact strip to sit cleanly at y=0
  const basePts = pts.map((p) => new THREE.Vector3(p.x, 1.5, p.z));
  const baseCurve = new THREE.CatmullRomCurve3(basePts);
  const baseGeo = new THREE.TubeGeometry(baseCurve, 24, 2.2, 8, false);
  baseGeo.scale(1, 0.6, 1);
  const base = new THREE.Mesh(baseGeo, mat);
  g.add(base);

  // Suppress unused variable warning cleanly
  void segZ;
  return g;
}

export function buildThingBotScene(
  scene: THREE.Scene,
  maxAniso: number
): SceneHandles {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Studio Floor (infinite feel with horizon fog)
  const floorTex = track(createStudioFloorTexture(maxAniso));
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(4000, 4000)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -4.2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Materials — varied roughness/metalness per skill standards
  const plaSlate = track(
    new THREE.MeshStandardMaterial({ color: 0x3b6e9c, roughness: 0.56, metalness: 0.05 })
  );
  const plaAmber = track(
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.48, metalness: 0.04 })
  );
  const plaTeal = track(
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.52, metalness: 0.05 })
  );
  const plaGraphite = track(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.62, metalness: 0.1 })
  );
  const plaShim = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.08 })
  );
  const supportMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.72,
      metalness: 0.0,
      transparent: true,
      opacity: 0.65,
    })
  );
  const defectMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.1,
    })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.25, metalness: 0.88 })
  );
  const rubberMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.02 })
  );
  const yellowWheelMat = track(
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.38, metalness: 0.08 })
  );
  const alumMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.24, metalness: 0.86 })
  );
  const pcbMat = track(
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.46, metalness: 0.18 })
  );
  const ballOrangeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.32, metalness: 0.02 })
  );
  const ballWhiteMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.30, metalness: 0.02 })
  );
  const shadowTex = track(createContactShadowTexture());
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );

  // ============== COUPON P17-E (3 × 256×256 PLATES) ==============
  const couponGroup = new THREE.Group();
  const plateGroups: Record<PlateId, THREE.Group> = {
    1: new THREE.Group(),
    2: new THREE.Group(),
    3: new THREE.Group(),
  };
  const defectHighlights: THREE.Mesh[] = [];

  const createPlateBase = (pid: PlateId, title: string) => {
    const pg = plateGroups[pid];
    const bedGeo = track(new THREE.BoxGeometry(256, 4, 256));
    const bedTex = track(createPlateTexture(title, maxAniso));
    const sideMat = track(
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 })
    );
    const topMat = track(
      new THREE.MeshStandardMaterial({
        map: bedTex,
        roughness: 0.68,
        metalness: 0.12,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const bed = new THREE.Mesh(bedGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    bed.position.y = -2;
    bed.receiveShadow = true;
    bed.castShadow = true;
    pg.add(bed);

    const cs = new THREE.Mesh(track(new THREE.PlaneGeometry(330, 330)), shadowMat);
    cs.rotation.x = -Math.PI / 2;
    cs.position.y = -4.1;
    pg.add(cs);

    couponGroup.add(pg);
  };

  createPlateBase(1, 'MẶT 1 · FIT CASTER (14 thân)');
  createPlateBase(2, 'MẶT 2 · KHAY / CÔNG TẮC / CẦU (4 thân)');
  createPlateBase(3, 'MẶT 3 · MÁNG DÂY R30 (4 thân)');

  // Populate Plate 1 (exact layout_3mat_256.json coordinates shifted by -128)
  for (const item of COUPON_LAYOUT.plate1) {
    const cx = item.x + item.w / 2 - 128;
    const cz = item.y + item.h / 2 - 128;
    let obj: THREE.Object3D;
    if (item.kind === 'E01') {
      obj = buildE01(plaAmber);
    } else if (item.kind === 'E01b') {
      obj = buildE01b(plaTeal);
    } else if (item.kind === 'E05') {
      obj = buildE05(plaSlate, item.part.includes('mirror'));
    } else if (item.kind === 'E07a') {
      obj = buildE07(item.z, plaAmber, defectMat, defectHighlights);
    } else {
      obj = buildE07(item.z, plaShim, defectMat, defectHighlights);
    }
    obj.position.set(cx, 0, cz);
    if (item.rot) obj.rotation.y = THREE.MathUtils.degToRad(item.rot);
    plateGroups[1].add(obj);
  }

  // Populate Plate 2
  for (const item of COUPON_LAYOUT.plate2) {
    const cx = item.x + item.w / 2 - 128;
    const cz = item.y + item.h / 2 - 128;
    let obj: THREE.Object3D;
    if (item.kind === 'E02') {
      obj = buildE02CAD(plaSlate, brassMat);
    } else if (item.kind === 'E03') {
      obj = buildE03(plaTeal);
    } else {
      obj = buildE04(plaAmber, supportMat, item.part.includes('support'));
    }
    obj.position.set(cx, 0, cz);
    if (item.rot) obj.rotation.y = THREE.MathUtils.degToRad(item.rot);
    plateGroups[2].add(obj);
  }

  // Populate Plate 3
  for (const item of COUPON_LAYOUT.plate3) {
    const cx = item.x + item.w / 2 - 128;
    const cz = item.y + item.h / 2 - 128;
    const obj = buildE06Duct(item.w, item.h, plaGraphite);
    obj.position.set(cx, 0, cz);
    plateGroups[3].add(obj);
  }

  plateGroups[2].visible = false;
  plateGroups[3].visible = false;
  scene.add(couponGroup);

  // ============== P17-D ENVELOPE MOCKUP (290 × 454 × 289 mm) ==============
  const envelopeGroup = new THREE.Group();
  envelopeGroup.visible = false;

  const csEnv = new THREE.Mesh(track(new THREE.PlaneGeometry(420, 420)), shadowMat);
  csEnv.rotation.x = -Math.PI / 2;
  csEnv.position.y = -4.1;
  envelopeGroup.add(csEnv);

  // Folded envelope wireframe (X=290, Y=454, Z=289)
  const foldedBox = new THREE.BoxGeometry(290, 454, 289);
  const foldedWire = new THREE.LineSegments(
    track(new THREE.EdgesGeometry(foldedBox)),
    track(new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.48 }))
  );
  foldedWire.position.y = 454 / 2 - 4;
  envelopeGroup.add(foldedWire);
  foldedBox.dispose();

  // Open budget wireframe (290 × 466 × 498 mm)
  const openBox = new THREE.BoxGeometry(290, 466, 498);
  const openBudgetMesh = new THREE.LineSegments(
    track(new THREE.EdgesGeometry(openBox)),
    track(new THREE.LineBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.55 }))
  );
  openBudgetMesh.position.set(0, 466 / 2 - 4, 104);
  openBudgetMesh.visible = false;
  envelopeGroup.add(openBudgetMesh);
  openBox.dispose();

  // Aluminum square-tube chassis frame rails (15mm profile)
  const frameGroup = new THREE.Group();
  for (const sx of [-102, 102]) {
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(15, 15, 250)), alumMat);
    rail.position.set(sx, 39, 0);
    rail.castShadow = true;
    rail.receiveShadow = true;
    frameGroup.add(rail);
  }
  for (const sz of [-115, 0, 115]) {
    const cross = new THREE.Mesh(track(new THREE.BoxGeometry(219, 15, 15)), alumMat);
    cross.position.set(0, 39, sz);
    cross.castShadow = true;
    cross.receiveShadow = true;
    frameGroup.add(cross);
  }
  // Vertical mast posts (square 15mm)
  for (const sx of [-102, 102]) {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(15, 360, 15)), alumMat);
    post.position.set(sx, 219, -95);
    post.castShadow = true;
    post.receiveShadow = true;
    frameGroup.add(post);
  }
  const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(219, 15, 15)), alumMat);
  topBar.position.set(0, 399, -95);
  frameGroup.add(topBar);
  envelopeGroup.add(frameGroup);

  // 2 × Yellow Ø65 rear drive wheels + TT 1:120 blocks
  const tireGeo = track(new THREE.CylinderGeometry(32.5, 32.5, 26, 36));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(23, 23, 27, 24));
  rimGeo.rotateZ(Math.PI / 2);
  const motorGeo = track(new THREE.BoxGeometry(22, 22, 65));
  for (const sx of [-125, 125]) {
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    wheel.add(tire);
    const rim = new THREE.Mesh(rimGeo, yellowWheelMat);
    rim.castShadow = true;
    wheel.add(rim);
    wheel.position.set(sx, 28.5, -80);
    envelopeGroup.add(wheel);

    const motor = new THREE.Mesh(motorGeo, yellowWheelMat);
    motor.position.set(sx > 0 ? sx - 32 : sx + 32, 30, -68);
    motor.castShadow = true;
    envelopeGroup.add(motor);
  }

  // 2 × Front mini casters (35mm tall, 37×32 plate, Ø56 keepout ring)
  const plateGeo = track(new THREE.BoxGeometry(37, 3, 32));
  const cWheelGeo = track(new THREE.CylinderGeometry(12.5, 12.5, 10, 20));
  cWheelGeo.rotateZ(Math.PI / 2);
  const keepoutGeo = track(new THREE.RingGeometry(27, 28.5, 48));
  keepoutGeo.rotateX(-Math.PI / 2);
  const keepoutMat = track(
    new THREE.MeshBasicMaterial({ color: 0x0d9488, side: THREE.DoubleSide })
  );
  for (const sx of [-90, 90]) {
    const caster = new THREE.Group();
    const cp = new THREE.Mesh(plateGeo, alumMat);
    cp.position.y = 31;
    caster.add(cp);
    const fork = new THREE.Mesh(track(new THREE.BoxGeometry(16, 20, 14)), alumMat);
    fork.position.set(0, 19, -5);
    caster.add(fork);
    const cw = new THREE.Mesh(cWheelGeo, rubberMat);
    cw.position.set(0, 8.5, -10);
    cw.castShadow = true;
    caster.add(cw);
    caster.position.set(sx, 0, 95);
    envelopeGroup.add(caster);

    const ring = new THREE.Mesh(keepoutGeo, keepoutMat);
    ring.position.set(sx, -3.4, 95);
    envelopeGroup.add(ring);
  }

  // ThingBot bay (120×100 tray mock + green PCB)
  const tbTray = new THREE.Mesh(track(new THREE.BoxGeometry(120, 12, 100)), plaSlate);
  tbTray.position.set(0, 52, -70);
  tbTray.castShadow = true;
  envelopeGroup.add(tbTray);
  const tbPcb = new THREE.Mesh(track(new THREE.BoxGeometry(90, 16, 90)), pcbMat);
  tbPcb.position.set(0, 66, -70);
  envelopeGroup.add(tbPcb);

  // 2 × 18650 Battery cells (Ø18×65)
  const batGeo = track(new THREE.CylinderGeometry(9, 9, 65, 20));
  batGeo.rotateZ(Math.PI / 2);
  for (const sz of [-115, -93]) {
    const cell = new THREE.Mesh(batGeo, plaTeal);
    cell.position.set(0, 58, sz);
    envelopeGroup.add(cell);
  }

  // 2×4 FIFO Ball Tray (172×92 mm) + 8 × Ø40 balls
  const fifoTray = new THREE.Mesh(track(new THREE.BoxGeometry(176, 8, 96)), plaGraphite);
  fifoTray.position.set(0, 105, 18);
  fifoTray.castShadow = true;
  envelopeGroup.add(fifoTray);
  const ballGeo = track(new THREE.SphereGeometry(20, 24, 20));
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 2; row++) {
      const bx = -66 + col * 44;
      const bz = 18 + (row === 0 ? -26 : 26);
      const ball = new THREE.Mesh(ballGeo, row === 0 ? ballOrangeMat : ballWhiteMat);
      ball.position.set(bx, 129, bz);
      ball.castShadow = true;
      envelopeGroup.add(ball);
    }
  }

  // M3 conveyor side rails (C=220 mm, 36T:36T indicator)
  const beltSideGeo = track(new THREE.BoxGeometry(8, 28, 220));
  for (const sx of [-88, 88]) {
    const beltRail = new THREE.Mesh(beltSideGeo, plaAmber);
    beltRail.position.set(sx, 145, -10);
    beltRail.rotation.x = 0.22;
    beltRail.castShadow = true;
    envelopeGroup.add(beltRail);
  }

  // CG [0.19, 145.33, -27.94] marker + plumb line
  const cgMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.7,
      roughness: 0.25,
    })
  );
  const cgSphere = new THREE.Mesh(track(new THREE.SphereGeometry(7.5, 20, 16)), cgMat);
  cgSphere.position.set(0.19, 145.33 - 4, -27.94);
  envelopeGroup.add(cgSphere);

  const plumbGeo = track(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0.19, -3.5, -27.94),
      new THREE.Vector3(0.19, 145.33 - 4, -27.94),
    ])
  );
  const plumb = new THREE.Line(
    plumbGeo,
    track(new THREE.LineBasicMaterial({ color: 0xef4444 }))
  );
  envelopeGroup.add(plumb);

  scene.add(envelopeGroup);

  return {
    couponGroup,
    plateGroups,
    envelopeGroup,
    openBudgetMesh,
    defectHighlights,
    dispose: () => {
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      disposables.forEach((d) => d.dispose());
    },
  };
}
