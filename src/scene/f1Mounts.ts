/**
 * F1 · 9 bóng — Thư viện dựng 9 gá động cơ & servo thực tế (mm).
 * Thông số phần cứng chính xác theo yêu cầu chủ xe:
 *  - TT vàng 1:90 trục đơn kim loại (M1–M4):
 *      thân 64.5 × 22.4 × 18.8 mm, trục Ø5.4 dẹt 3.7 nhô 9.1 mm,
 *      hai lỗ bắt Ø3 bước 17.3 mm.
 *      Nôi dày 3 mm có đai ôm tháo được, khớp nối trục ngoài và 2 gối bi có chặn dọc.
 *  - MG996R (S1, S4, S5):
 *      phủ tai 54.1 × 19.9 × 43.9 mm (bắt vít hai tai trên giá chịu lực).
 *  - MG90S (S2, S3):
 *      thân 22.8 × 12.2 × 28.5 mm, phủ tai 32.5 mm, cao cả tay 35.5 mm (bắt vít hai tai).
 */
import * as THREE from 'three';

export type F1MountId = 'M1' | 'M2' | 'M3' | 'M4' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5';

export interface F1MountMeta {
  id: F1MountId;
  shortLabel: string;
  title: string;
  hardwareSpec: string;
  role: string;
  cameraOffset: [number, number, number];
  defaultFocus: [number, number, number];
}

export const TT90_SPEC = {
  bodyLen: 64.5, // dọc chiều dài thân motor
  bodyHeight: 22.4, // chiều cao hộp số
  bodyThick: 18.8, // bề dày hộp số dọc trục ra
  shaftDia: 5.4,
  shaftFlat: 3.7, // chiều dày D-flat
  shaftProtrude: 9.1, // phần nhô ra ngoài mặt hộp số
  holeDia: 3.0,
  holePitch: 17.3,
  cradleThick: 3.0, // thành nôi 3 mm
  strapThick: 2.5, // đai ôm tháo được
  bearingOD: 12.0,
  bearingW: 5.0,
} as const;

export const MG996R_SPEC = {
  earSpan: 54.1, // phủ hai tai bắt vít
  bodyLen: 40.7,
  bodyWidth: 19.9,
  totalHeight: 43.9, // cả đầu ra trục/tay servo
  bodyHeight: 38.0,
  earThick: 2.6,
  earHolePitchX: 48.0,
  earHolePitchZ: 10.0,
  earTopOffset: 10.5, // khoảng từ đáy tai đến đỉnh hộp
} as const;

export const MG90S_SPEC = {
  bodyLen: 22.8,
  bodyWidth: 12.2,
  bodyHeight: 28.5, // chỉ thân
  earSpan: 32.5, // phủ 2 tai
  totalHeight: 35.5, // cả tay horn
  earThick: 2.5,
  earHolePitch: 27.6,
  hornR: 4.5,
} as const;

export const F1_MOUNT_META: Record<F1MountId, F1MountMeta> = {
  M1: {
    id: 'M1',
    shortLabel: 'M1 Bánh T',
    title: 'M1 · Động cơ bánh trái (+X)',
    hardwareSpec: 'TT 1:90 · 64.5×22.4×18.8 · trục Ø5.4/3.7×9.1 · 2×Ø3 bước 17.3',
    role: 'Nôi 3 mm đai tháo được, khớp nối ngoài, 2 gối bi chặn dọc dẫn bánh hở Ø65.',
    cameraOffset: [160, 85, 130],
    defaultFocus: [85, 32.5, -70],
  },
  M2: {
    id: 'M2',
    shortLabel: 'M2 Bánh P',
    title: 'M2 · Động cơ bánh phải (−X)',
    hardwareSpec: 'TT 1:90 · 64.5×22.4×18.8 · trục Ø5.4/3.7×9.1 · 2×Ø3 bước 17.3',
    role: 'Nôi 3 mm đai tháo được, khớp nối ngoài, 2 gối bi chặn dọc dẫn bánh hở Ø65.',
    cameraOffset: [-160, 85, 130],
    defaultFocus: [-85, 32.5, -70],
  },
  M3: {
    id: 'M3',
    shortLabel: 'M3 Nâng/Lăn',
    title: 'M3 · Cụm rulo (16T→40T GT2-290) & thang GT2',
    hardwareSpec: 'TT 1:90 · khớp nối Ø5.4/3.7→Ø5 · cặp răng đảo chiều 20T:20T · tăng đai lò xo',
    role: 'Dẫn trục BSLO thang nâng (36T) và qua cặp bánh răng đảo chiều 1:1 kéo đai kín GT2-290 (16T→40T) quay rulo trước Ø60 đúng chiều cào vào trong.',
    cameraOffset: [145, 95, 145],
    defaultFocus: [-10, 58, 40],
  },
  M4: {
    id: 'M4',
    shortLabel: 'M4 Tời',
    title: 'M4 · Tang tời cột leo (2 trụ khóa cơ)',
    hardwareSpec: 'TT 1:90 · 2 trụ gối đứng + bánh cóc 18T + 2 chốt khóa',
    role: 'Giữ khóa leo cơ học (Nước = FAIL), nôi 3 mm chống xoay gắn sàn chịu lực.',
    cameraOffset: [130, 110, -145],
    defaultFocus: [28, 108, -90],
  },
  S1: {
    id: 'S1',
    shortLabel: 'S1 Máng',
    title: 'S1 · Servo gập máng xả',
    hardwareSpec: 'MG996R · 54.1×19.9×43.9 · bắt vít 2 tai trên giá gân',
    role: 'Gá chịu lực cạnh máng X=100, dẫn chốt xoay máng xả + ổ đỡ đối diện.',
    cameraOffset: [-135, 78, 120],
    defaultFocus: [82, 272, 114],
  },
  S2: {
    id: 'S2',
    shortLabel: 'S2 Kẹp cờ',
    title: 'S2 · Servo kẹp cờ',
    hardwareSpec: 'MG90S · 22.8×12.2×28.5 · tai 32.5 · cao 35.5',
    role: 'Bắt vít 2 tai trên đầu khớp tay cờ giữ thẳng đứng cán cờ.',
    cameraOffset: [-125, 70, 115],
    defaultFocus: [-92, 124, -6],
  },
  S3: {
    id: 'S3',
    shortLabel: 'S3 Chặn kép',
    title: 'S3 · Định lượng 1 servo MG90S (rãnh tinh chỉnh ±3 mm)',
    hardwareSpec: 'MG90S · 22.8×12.2×28.5 · tai 32.5 · cao 35.5 · 2 chốt Ø4 (+40°/−40°)',
    role: 'Bắt vít 2 tai qua rãnh tinh chỉnh trên giá chữ L có gân tam giác; khe hở chốt sau ≥1,8 mm ở cả hai vị trí khóa, nhả đúng 1 bóng FIFO.',
    cameraOffset: [-115, 65, 110],
    defaultFocus: [96, 308, 87],
  },
  S4: {
    id: 'S4',
    shortLabel: 'S4 Tay cờ',
    title: 'S4 · Servo nâng tay cờ (trục đỡ riêng)',
    hardwareSpec: 'MG996R · 54.1×19.9×43.9 · bắt vít 2 tai + gối bi phụ',
    role: 'Giá chịu lực bắt cột cờ X=−104, truyền qua đai 20:30 vào trục đỡ bi riêng.',
    cameraOffset: [-155, 85, 130],
    defaultFocus: [-100, 290, -10],
  },
  S5: {
    id: 'S5',
    shortLabel: 'S5 Nhả cóc',
    title: 'S5 · Servo nhả cóc an toàn',
    hardwareSpec: 'MG996R · 54.1×19.9×43.9 · bắt vít 2 tai trên vách đứng',
    role: 'Kéo liên kết nhả 2 chốt cóc bánh răng 18T; mặc định khóa cơ khi mất điện.',
    cameraOffset: [130, 85, -135],
    defaultFocus: [62, 146, -70],
  },
};

export interface MountMaterials {
  yellowTT: THREE.Material;
  alu: THREE.Material;
  steel: THREE.Material;
  frame: THREE.Material;
  brass: THREE.Material;
  bearing: THREE.Material;
  dark: THREE.Material;
  servoBlk: THREE.Material;
  servoBlu: THREE.Material;
  redLock: THREE.Material;
  belt: THREE.Material;
}

export interface TT90MountResult {
  group: THREE.Group;
  shaftOutputLocal: THREE.Vector3;
  couplingMesh: THREE.Mesh;
  disposables: { dispose: () => void }[];
}

/** Tạo trục D-flat Ø5.4 dẹt 3.7 nhô 9.1 mm (local +X) */
function createDFlatShaftGeometry(
  dia: number,
  flatAcross: number,
  length: number
): THREE.BufferGeometry {
  const r = dia / 2;
  const flatY = flatAcross - r; // phần cắt phẳng cách tâm (3.7 - 2.7 = +1.0 mm)
  const shape = new THREE.Shape();
  const halfAng = Math.acos(Math.max(-1, Math.min(1, flatY / r)));
  const start = halfAng;
  const end = Math.PI * 2 - halfAng;
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const a = start + ((end - start) * i) / steps;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(y, x); // phẳng hướng +Y cục bộ
    else shape.lineTo(y, x);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  // Extrude theo +Z -> xoay sang +X
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function addM3Screw(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  axis: 'x' | 'y' | 'z',
  len: number,
  mat: THREE.Material,
  track: <T extends { dispose: () => void }>(d: T) => T
) {
  const headGeo = track(new THREE.CylinderGeometry(2.6, 2.6, 2.0, 6));
  const stemGeo = track(new THREE.CylinderGeometry(1.5, 1.5, len, 10));
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  const head = new THREE.Mesh(headGeo, mat);
  const stem = new THREE.Mesh(stemGeo, mat);
  head.position.y = len / 2 + 0.8;
  grp.add(head, stem);
  if (axis === 'x') grp.rotation.z = -Math.PI / 2;
  if (axis === 'z') grp.rotation.x = Math.PI / 2;
  parent.add(grp);
  return grp;
}

function addTriGussetX(
  parent: THREE.Object3D,
  thickness: number,
  widthZ: number,
  heightY: number,
  x: number,
  yBase: number,
  zBase: number,
  flipZ: number,
  mat: THREE.Material,
  track: <T extends { dispose: () => void }>(d: T) => T
) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(widthZ * flipZ, 0);
  shape.lineTo(0, heightY);
  shape.closePath();
  const geo = track(new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }));
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, yBase, zBase);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Dựng TT vàng 1:90 trục đơn kim loại (64.5×22.4×18.8, trục Ø5.4/3.7×9.1, 2×Ø3 bước 17.3)
 * kèm nôi 3 mm có đai ôm tháo được, gân tam giác, chốt chống xoay, vít M3,
 * khớp nối trục ngoài và 2 gối bi có vòng chặn dọc (axial retention collars).
 *
 * Hệ cục bộ: tâm trục ra ở (0, 0, 0), trục nhô theo hướng `outDirX` (+1 hoặc −1).
 * Thân motor kéo dài về phía −Z (phía sau trục).
 */
export function createTT90MotorWithMount(
  name: string,
  outDirX: 1 | -1,
  mats: MountMaterials,
  opts?: {
    withOuterBearingSpan?: number; // khoảng cách từ mặt trục motor đến gối bi ngoài (mm)
    withInnerBearing?: boolean;
    extraBaseDropY?: number; // chiều cao chân đỡ xuống mặt sàn (mm)
    includeBeltFlange?: boolean;
    includeTensioner?: boolean;
    bodyDirZ?: 1 | -1; // -1: thân hướng về -Z (mặc định), +1: thân hướng về +Z
  }
): TT90MountResult {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };
  const S = TT90_SPEC;
  const g = new THREE.Group();
  g.name = `mount_${name}`;
  const zSign = opts?.bodyDirZ ?? -1;

  const addLocalBox = (
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    partName?: string
  ) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(sx, sy, sz)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (partName) m.name = partName;
    g.add(m);
    return m;
  };

  // Thân TT 1:90 chính xác 64.5 × 22.4 × 18.8 mm (hộp số phía trước + bầu motor trắng/bạc ở đuôi)
  // Trục đầu ra ở z = 0, thân kéo dài về zSign * [53.5 .. -11.0] (tổng = 64.5 mm)
  const bodyCenterZ = zSign * 21.25;
  addLocalBox(
    S.bodyThick,
    S.bodyHeight,
    S.bodyLen - 22,
    0,
    0,
    bodyCenterZ - zSign * 11,
    mats.yellowTT,
    `${name}_gearbox_body`
  );
  // Phần motor DC trụ dẹt nối liền đuôi hộp số (đủ đúng tổng dài 64.5 mm)
  const dcBody = addLocalBox(
    S.bodyThick - 1.0,
    S.bodyHeight - 2.0,
    22,
    0,
    0,
    bodyCenterZ + zSign * ((S.bodyLen - 22) / 2),
    mats.steel,
    `${name}_dc_can`
  );
  dcBody.name = `${name}_dc_can`;
  // 2 tai chống xoay đúc sẵn & 2 lỗ bắt Ø3 bước 17.3 mm
  const holeZ = zSign * 18.5;
  for (const dy of [-S.holePitch / 2, S.holePitch / 2]) {
    const holeBoss = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.8, 2.8, S.bodyThick + 0.6, 14)),
      mats.yellowTT
    );
    holeBoss.rotation.z = Math.PI / 2;
    holeBoss.position.set(0, dy, holeZ);
    g.add(holeBoss);
    // Vít M3 xuyên qua cả nôi 3 mm + thân motor + đai ốc khóa bên kia
    addM3Screw(g, 0, dy, holeZ, 'x', S.bodyThick + S.cradleThick * 2 + 2.5, mats.brass, track);
  }
  // Nút chốt chống xoay phía trước hộp số
  const antiRotBoss = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.2, 2.2, 4.0, 12)),
    mats.dark
  );
  antiRotBoss.rotation.z = Math.PI / 2;
  antiRotBoss.position.set(-outDirX * (S.bodyThick / 2 + 1.5), 0, zSign * 29.5);
  g.add(antiRotBoss);

  // Trục kim loại Ø5.4 dẹt 3.7 nhô 9.1 mm từ mặt hộp số
  const shaftGeo = track(createDFlatShaftGeometry(S.shaftDia, S.shaftFlat, S.shaftProtrude));
  const shaft = new THREE.Mesh(shaftGeo, mats.steel);
  shaft.name = `${name}_dflat_shaft`;
  if (outDirX === 1) {
    shaft.position.set(S.bodyThick / 2, 0, 0);
  } else {
    shaft.rotation.y = Math.PI;
    shaft.position.set(-S.bodyThick / 2, 0, 0);
  }
  g.add(shaft);

  // Nôi dày 3.0 mm (đáy + mặt bên chịu lực + 2 vách chặn chống xoay)
  const ct = S.cradleThick;
  const cradleBackX = -outDirX * (S.bodyThick / 2 + ct / 2);
  addLocalBox(ct, S.bodyHeight + 6, S.bodyLen + 4, cradleBackX, 0, bodyCenterZ, mats.alu, `${name}_cradle_plate`);
  // Đáy nôi & gờ chặn đầu/đuôi chống trượt & chống xoay
  addLocalBox(S.bodyThick + ct, ct, S.bodyLen + 4, -outDirX * (ct / 2), -(S.bodyHeight / 2 + ct / 2), bodyCenterZ, mats.alu, `${name}_cradle_floor`);
  addLocalBox(S.bodyThick + ct, 12, ct, -outDirX * (ct / 2), -S.bodyHeight / 2 + 6, bodyCenterZ - zSign * (S.bodyLen / 2 + ct / 2), mats.frame, `${name}_stop_front`);
  addLocalBox(S.bodyThick + ct, 12, ct, -outDirX * (ct / 2), -S.bodyHeight / 2 + 6, bodyCenterZ + zSign * (S.bodyLen / 2 + ct / 2), mats.frame, `${name}_stop_rear`);

  // Đai ôm tháo được (removable clamp strap) phía trên & mặt ngoài, bắt 2 vít M3
  const strapX = outDirX * (S.bodyThick / 2 + S.strapThick / 2);
  const strapTopY = S.bodyHeight / 2 + S.strapThick / 2;
  const strapZ = zSign * 34;
  addLocalBox(S.strapThick, S.bodyHeight + 2, 14, strapX, 0, strapZ, mats.frame, `${name}_clamp_strap_side`);
  addLocalBox(S.bodyThick + ct + S.strapThick, S.strapThick, 14, 0, strapTopY, strapZ, mats.frame, `${name}_clamp_strap_top`);
  addM3Screw(g, -outDirX * 1.5, strapTopY + 1.2, strapZ, 'y', 5.5, mats.brass, track);
  addM3Screw(g, strapX + outDirX * 0.8, 0, strapZ, 'x', 5.5, mats.brass, track);

  // Gân tam giác tăng cứng dưới nôi
  addTriGussetX(
    g,
    3.0,
    18,
    16,
    cradleBackX,
    -(S.bodyHeight / 2 + ct),
    bodyCenterZ - zSign * 18,
    zSign,
    mats.alu,
    track
  );
  addTriGussetX(
    g,
    3.0,
    18,
    16,
    cradleBackX,
    -(S.bodyHeight / 2 + ct),
    bodyCenterZ + zSign * 18,
    -zSign,
    mats.alu,
    track
  );

  // Khớp nối kẹp tháo được (TT Ø5.40 dẹt 3.70 × 9.10 -> trục thép ngoài Ø5.00 mm)
  // KHÔNG ép trực tiếp puly hoặc bánh xe lên trục TT!
  const couplerLen = 14.0;
  const couplingX = outDirX * (S.bodyThick / 2 + S.shaftProtrude + 1.5);
  const couplingGeo = track(new THREE.CylinderGeometry(5.7, 5.7, couplerLen, 20));
  couplingGeo.rotateZ(Math.PI / 2);
  const couplingMesh = new THREE.Mesh(couplingGeo, mats.brass);
  couplingMesh.name = `${name}_coupling`;
  couplingMesh.position.set(couplingX, 0, 0);
  g.add(couplingMesh);
  // Rãnh kẹp xẻ dọc + vòng khóa chống trượt dọc trục
  addLocalBox(couplerLen + 0.4, 1.0, 12.2, couplingX, 0, 0, mats.dark, `${name}_coupler_split_slot`);
  const lockRing = new THREE.Mesh(
    track(new THREE.CylinderGeometry(6.3, 6.3, 2.2, 18)),
    mats.redLock
  );
  lockRing.rotation.z = Math.PI / 2;
  lockRing.position.set(couplingX + outDirX * (couplerLen / 2 - 1.2), 0, 0);
  lockRing.name = `${name}_coupler_lock_ring`;
  g.add(lockRing);
  // 2 vít chí / vít kẹp M3 tháo được (1 kẹp mặt dẹt 3.70 TT, 1 kẹp trục ngoài Ø5.00)
  addM3Screw(g, couplingX - outDirX * 3.8, 4.8, 0, 'y', 4.6, mats.dark, track);
  addM3Screw(g, couplingX + outDirX * 3.8, 4.8, 0, 'y', 4.6, mats.dark, track);

  const addAxialBearingBlock = (bx: number, tag: string) => {
    const housing = addLocalBox(6.0, 22.0, 20.0, bx, 0, 0, mats.frame, `${name}_bearing_${tag}`);
    housing.name = `${name}_bearing_${tag}`;
    const race = new THREE.Mesh(
      track(new THREE.CylinderGeometry(S.bearingOD / 2, S.bearingOD / 2, S.bearingW + 1.4, 20)),
      mats.bearing
    );
    race.rotation.z = Math.PI / 2;
    race.position.set(bx, 0, 0);
    g.add(race);
    // 2 vòng chặn dọc (axial retention collars) hai bên gối bi
    for (const side of [-1, 1] as const) {
      const collar = new THREE.Mesh(
        track(new THREE.CylinderGeometry(5.0, 5.0, 2.2, 16)),
        mats.redLock
      );
      collar.rotation.z = Math.PI / 2;
      collar.position.set(bx + side * 4.4, 0, 0);
      g.add(collar);
    }
    // 2 vít bắt chân gối bi
    addM3Screw(g, bx, -11.0, 7.0, 'y', 6.0, mats.brass, track);
    addM3Screw(g, bx, -11.0, -7.0, 'y', 6.0, mats.brass, track);
  };

  const innerBrgX = outDirX * (S.bodyThick / 2 + S.shaftProtrude + 12.5);
  if (opts?.withInnerBearing !== false) {
    addAxialBearingBlock(innerBrgX, 'inner');
  }
  const outerSpan = opts?.withOuterBearingSpan ?? 26;
  const outerBrgX = outDirX * (S.bodyThick / 2 + S.shaftProtrude + outerSpan);
  addAxialBearingBlock(outerBrgX, 'outer');

  // Trục thép ngoài Ø5.00 mm liên tục đi từ khớp nối qua cả 2 gối bi có chặn dọc
  const extStart = couplingX + outDirX * 1.0;
  const extEnd = outerBrgX + outDirX * 10.5;
  const extLen = Math.abs(extEnd - extStart);
  const extShaft = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.5, 2.5, extLen, 16)),
    mats.steel
  );
  extShaft.rotation.z = Math.PI / 2;
  extShaft.position.set((extStart + extEnd) / 2, 0, 0);
  extShaft.name = `${name}_ext_shaft_5mm`;
  g.add(extShaft);

  // Nẹp liên kết nôi motor với 2 gối bi thành khối chuẩn đồng trục
  if ((opts?.extraBaseDropY ?? 0) > 0) {
    const drop = opts!.extraBaseDropY!;
    addLocalBox(
      Math.abs(outerBrgX - cradleBackX) + 8,
      ct,
      S.bodyLen + 6,
      (outerBrgX + cradleBackX) / 2,
      -(S.bodyHeight / 2 + ct / 2 + drop),
      bodyCenterZ - zSign * 12,
      mats.frame,
      `${name}_base_plate`
    );
  }

  // Tùy chọn cho M3: vành chống tuột (flange) + con lăn tăng đai (belt tensioner slot)
  if (opts?.includeBeltFlange) {
    for (const fx of [innerBrgX + outDirX * 5.8, innerBrgX + outDirX * 12.6]) {
      const flange = new THREE.Mesh(
        track(new THREE.CylinderGeometry(14.5, 14.5, 1.4, 24)),
        mats.alu
      );
      flange.rotation.z = Math.PI / 2;
      flange.position.set(fx, 0, 0);
      flange.name = `${name}_belt_flange`;
      g.add(flange);
    }
  }
  if (opts?.includeTensioner) {
    const tSlot = addLocalBox(4.0, 12.0, 26.0, innerBrgX + outDirX * 9.0, 14, 14, mats.alu, `${name}_tensioner_plate`);
    tSlot.name = `${name}_tensioner_plate`;
    const idler = new THREE.Mesh(
      track(new THREE.CylinderGeometry(7.0, 7.0, 7.0, 18)),
      mats.brass
    );
    idler.rotation.z = Math.PI / 2;
    idler.position.set(innerBrgX + outDirX * 9.0, 14, 21);
    idler.name = `${name}_tensioner_idler`;
    g.add(idler);
    // Vít khóa rãnh tăng đai
    addM3Screw(g, innerBrgX + outDirX * 11.2, 14, 8, 'x', 7.0, mats.redLock, track);
  }

  return {
    group: g,
    shaftOutputLocal: new THREE.Vector3(couplingX, 0, 0),
    couplingMesh,
    disposables,
  };
}

/**
 * Dựng servo MG996R (phủ tai 54.1 × 19.9 × 43.9 mm) bắt vít 2 tai trên giá chịu lực có gân tam giác.
 * Hệ cục bộ: trục output tại (0, 0, 0) nhô theo +X (xoay quanh trục X).
 */
export function createMG996RWithMount(
  name: string,
  outDirX: 1 | -1,
  mats: MountMaterials,
  opts?: { withOppositeSupport?: boolean }
): { group: THREE.Group; disposables: { dispose: () => void }[] } {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };
  const S = MG996R_SPEC;
  const g = new THREE.Group();
  g.name = `mount_${name}`;

  const addLocalBox = (
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    partName?: string
  ) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(sx, sy, sz)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (partName) m.name = partName;
    g.add(m);
    return m;
  };

  // Trục output lệch về 1 đầu hộp (offset Z = +10 mm theo chuẩn MG996R thật)
  const bodyCenterZ = -10;
  const bodyCenterX = -outDirX * (S.bodyHeight / 2);
  // Thân chính: 40.7 (Z) × 19.9 (Y) × 38.0 (X)
  addLocalBox(S.bodyHeight, S.bodyWidth, S.bodyLen, bodyCenterX, 0, bodyCenterZ, mats.servoBlk, `${name}_body`);
  // Hai tai bắt vít phủ 54.1 mm theo Z
  const earX = -outDirX * S.earTopOffset;
  addLocalBox(S.earThick, S.bodyWidth, S.earSpan, earX, 0, bodyCenterZ, mats.servoBlk, `${name}_ears`);
  // 4 vít bắt qua 2 tai (2 vít mỗi tai)
  for (const ez of [bodyCenterZ - S.earHolePitchX / 2, bodyCenterZ + S.earHolePitchX / 2]) {
    for (const ey of [-S.earHolePitchZ / 2, S.earHolePitchZ / 2]) {
      addM3Screw(g, earX + outDirX * 1.5, ey, ez, 'x', 7.5, mats.brass, track);
    }
  }
  // Cổ & tay servo (tổng cao 43.9 mm)
  const hornLen = S.totalHeight - S.bodyHeight; // 5.9 mm phần cổ + đĩa
  const horn = new THREE.Mesh(
    track(new THREE.CylinderGeometry(8.5, 8.5, hornLen, 20)),
    mats.alu
  );
  horn.rotation.z = Math.PI / 2;
  horn.position.set(outDirX * (hornLen / 2), 0, 0);
  horn.name = `${name}_horn`;
  g.add(horn);

  // Giá chữ U chịu lực ôm mặt trong 2 tai + gân tam giác
  const brkX = earX - outDirX * (S.earThick / 2 + 1.5);
  addLocalBox(3.0, S.bodyWidth + 8, S.earSpan + 8, brkX, 0, bodyCenterZ, mats.alu, `${name}_bracket`);
  // Gân tăng cứng trên/dưới
  addTriGussetX(g, 3.0, 20, 14, brkX, -(S.bodyWidth / 2 + 4), bodyCenterZ + 18, -1, mats.alu, track);
  addTriGussetX(g, 3.0, 20, 14, brkX, -(S.bodyWidth / 2 + 4), bodyCenterZ - 18, 1, mats.alu, track);
  // Tùy chọn trục đỡ bi đối diện (dành cho S4 tay cờ & S1 máng xả!)
  if (opts?.withOppositeSupport) {
    const oppX = -outDirX * (S.bodyHeight + 8);
    addLocalBox(4.0, 24.0, 22.0, oppX, 0, 0, mats.frame, `${name}_support_post`);
    const brg = new THREE.Mesh(
      track(new THREE.CylinderGeometry(6.5, 6.5, 5.0, 18)),
      mats.bearing
    );
    brg.rotation.z = Math.PI / 2;
    brg.position.set(oppX, 0, 0);
    brg.name = `${name}_support_bearing`;
    g.add(brg);
  }

  return { group: g, disposables };
}

/**
 * Dựng servo MG90S (thân 22.8×12.2×28.5, phủ tai 32.5, cao cả tay 35.5 mm) bắt vít 2 tai.
 * Hệ cục bộ: trục output tại (0, 0, 0) nhô theo `outDirX` (+1 hoặc −1).
 */
export function createMG90SWithMount(
  name: string,
  outDirX: 1 | -1,
  mats: MountMaterials,
  opts?: { adjustableSlots?: boolean }
): { group: THREE.Group; disposables: { dispose: () => void }[] } {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };
  const S = MG90S_SPEC;
  const g = new THREE.Group();
  g.name = `mount_${name}`;

  const addLocalBox = (
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    partName?: string
  ) => {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(sx, sy, sz)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (partName) m.name = partName;
    g.add(m);
    return m;
  };

  // Trục output lệch về đầu +Z theo chuẩn MG90S
  const bodyCenterZ = -5.6;
  const bodyCenterX = -outDirX * (S.bodyHeight / 2);
  addLocalBox(S.bodyHeight, S.bodyWidth, S.bodyLen, bodyCenterX, 0, bodyCenterZ, mats.servoBlu, `${name}_body`);
  // Hai tai bắt vít phủ 32.5 mm
  const earX = -outDirX * 8.0;
  addLocalBox(S.earThick, S.bodyWidth, S.earSpan, earX, 0, bodyCenterZ, mats.servoBlu, `${name}_ears`);
  // 2 vít M2.5 bắt chặt cả 2 tai
  for (const ez of [bodyCenterZ - S.earHolePitch / 2, bodyCenterZ + S.earHolePitch / 2]) {
    addM3Screw(g, earX + outDirX * 1.4, 0, ez, 'x', 6.5, mats.brass, track);
  }
  // Tay horn nhô đến tổng chiều cao 35.5 mm
  const hornH = S.totalHeight - S.bodyHeight; // 7.0 mm
  const hornBoss = new THREE.Mesh(
    track(new THREE.CylinderGeometry(S.hornR, S.hornR, hornH, 16)),
    mats.alu
  );
  hornBoss.rotation.z = Math.PI / 2;
  hornBoss.position.set(outDirX * (hornH / 2), 0, 0);
  hornBoss.name = `${name}_horn`;
  g.add(hornBoss);

  // Giá chữ L bắt tai + gân tam giác chống xoay
  const brkX = earX - outDirX * (S.earThick / 2 + 1.5);
  const brkSpanZ = opts?.adjustableSlots ? S.earSpan + 14 : S.earSpan + 6;
  addLocalBox(3.0, S.bodyWidth + 6, brkSpanZ, brkX, 0, bodyCenterZ, mats.alu, `${name}_bracket`);
  if (opts?.adjustableSlots) {
    // Rãnh tinh chỉnh ±3 mm trên tai gá để căn chốt trước/sau trên bàn thử
    for (const sz of [bodyCenterZ - S.earHolePitch / 2, bodyCenterZ + S.earHolePitch / 2]) {
      addLocalBox(3.4, 3.0, 8.0, brkX, 0, sz, mats.dark, `${name}_adjust_slot`);
      const washer = new THREE.Mesh(
        track(new THREE.CylinderGeometry(3.2, 3.2, 0.8, 12)),
        mats.brass
      );
      washer.rotation.z = Math.PI / 2;
      washer.position.set(brkX - outDirX * 1.9, 0, sz);
      g.add(washer);
    }
    // Gá kẹp chữ U có rãnh dọc điều chỉnh chiều cao ±3 mm
    addLocalBox(3.0, 12.0, brkSpanZ + 4, brkX - outDirX * 3.2, -(S.bodyWidth / 2 + 4), bodyCenterZ, mats.frame, `${name}_adjust_rail`);
    addLocalBox(3.4, 7.5, 3.0, brkX - outDirX * 3.2, -(S.bodyWidth / 2 + 4), bodyCenterZ - 14, mats.dark, `${name}_height_slot_r`);
    addLocalBox(3.4, 7.5, 3.0, brkX - outDirX * 3.2, -(S.bodyWidth / 2 + 4), bodyCenterZ + 14, mats.dark, `${name}_height_slot_l`);
  }
  addTriGussetX(g, 2.5, 14, 10, brkX, -(S.bodyWidth / 2 + 3), bodyCenterZ + 12, -1, mats.alu, track);
  addTriGussetX(g, 2.5, 14, 10, brkX, -(S.bodyWidth / 2 + 3), bodyCenterZ - 12, 1, mats.alu, track);

  return { group: g, disposables };
}
