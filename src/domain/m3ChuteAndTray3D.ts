/**
 * Hình học & va chạm 3D OBB thật cho máng xả S1 (kèm ray nghiêng cố định trên M3 Cải tiến)
 * và khay nhận gốc (giữ NGUYÊN kích thước F1_SPEC: 144×178 mm, lòng 141×175 mm, thành trước/bên 32 mm, thành sau 17.6 mm).
 * Dùng chung 1 nguồn tọa độ cho cả vật lý 3D (m3Full9Physics.ts) và dựng hình Three.js (buildF1FullRobot.ts).
 */
import { getF1BeltConfig } from './f1BeltVariants';
import { F1_SPEC } from './f1Kinematics';

export interface RigidOBB3D {
  id: string;
  label: string;
  cx: number;
  cy: number;
  cz: number;
  /** Trục +X cục bộ đơn vị (trong hệ thế giới) */
  ux: number;
  uy: number;
  uz: number;
  /** Trục +Y cục bộ đơn vị (pháp tuyến mặt máng hướng lên) */
  vx: number;
  vy: number;
  vz: number;
  /** Trục +Z cục bộ đơn vị (dọc hướng trượt xuống) */
  wx: number;
  wy: number;
  wz: number;
  hx: number;
  hy: number;
  hz: number;
  mu: number;
  kind: 'chute_floor' | 'chute_wall' | 'chute_rail' | 'tray_floor' | 'tray_wall';
}

export interface SphereOBBHit3D {
  pen: number;
  nx: number;
  ny: number;
  nz: number;
  /** Điểm tiếp xúc gần nhất trên mặt hộp (thế giới) */
  qx: number;
  qy: number;
  qz: number;
}

/**
 * Thông số cơ khí cố định cho ray nghiêng dẫn hướng tại nửa dưới máng xả S1 (CHỈ áp dụng trên M3 Cải tiến):
 * - Nửa trên s ∈ [0, 72 mm] giữ nguyên lòng 44 mm để né gối đối diện S1 (X=124, Z=114).
 * - Nửa dưới s ∈ [72, 144.27 mm] bẻ hướng song song lệch ngang +10° về +X (lệch tâm cuối +12.74 mm).
 * - Rãnh ray đối diện mở rộng +3 mm tại góc gãy (từ +23 lên +26 mm) nên khe hở tối thiểu ≥ 47 mm (không bao giờ kẹp bóng Ø40).
 * - Cực đại X khi gập vẫn ≤ 140 mm (< 145 mm nửa bề rộng bao thân robot).
 */
export const M3_IMP_S1_RAIL_SPEC = {
  yawDeg: 10,
  yawStartS: 72,
  rightRailX0: -23,
  leftRailX0: 26,
  wallThickMm: 2.0,
  wallHeightMm: 26.0,
  floorThickMm: 2.5,
  floorMu: 0.16,
  railMu: 0.16,
  trayFloorMu: 0.22,
  trayWallMu: 0.22,
  /** Hằng số bao lòng khay gốc (trừ nửa bề dày thành 1.5 mm) */
  trayInnerMinX: F1_SPEC.trayCenterX - F1_SPEC.trayWidth / 2 + 1.5, // 29.5
  trayInnerMaxX: F1_SPEC.trayCenterX + F1_SPEC.trayWidth / 2 - 1.5, // 170.5
  trayInnerMinZ: F1_SPEC.trayMinZ + 1.5, // 245.5
  trayInnerMaxZ: F1_SPEC.trayMaxZ - 1.5, // 420.5
  trayBackWallH: F1_SPEC.trayWallH * 0.55, // 17.6
} as const;

export function getChuteFrame610() {
  const cfg = getF1BeltConfig('610');
  const chX0 = 100;
  const chZ0 = 114;
  const chY0 = cfg.s1PivotY;
  const chZ1 = F1_SPEC.chuteEndZ;
  const chY1 = cfg.chuteEndFloorY;
  const chDz = chZ1 - chZ0;
  const chDy = chY1 - chY0;
  const chLen = Math.hypot(chDz, chDy);
  const chTz = chDz / chLen;
  const chTy = chDy / chLen;
  const chNz = -chTy;
  const chNy = chTz;
  const chSlopeRad = Math.atan2(-chDy, chDz);
  return { chX0, chY0, chZ0, chZ1, chY1, chLen, chTz, chTy, chNz, chNy, chSlopeRad };
}

/**
 * Tạo danh sách hộp cứng 3D OBB cho máng xả S1.
 * @param variant 'original' (máng thẳng gốc) hoặc 'improved' (kèm ray nghiêng 10° cố định tại nửa dưới).
 */
export function getS1ChuteOBBs3D(variant: 'original' | 'improved'): RigidOBB3D[] {
  const f = getChuteFrame610();
  const sMid = f.chLen / 2;
  const midY = f.chY0 + sMid * f.chTy;
  const midZ = f.chZ0 + sMid * f.chTz;
  const halfFloorT = M3_IMP_S1_RAIL_SPEC.floorThickMm / 2;
  const halfWallT = M3_IMP_S1_RAIL_SPEC.wallThickMm / 2;
  const halfWallH = M3_IMP_S1_RAIL_SPEC.wallHeightMm / 2;
  const wallCenterUp = 12; // khớp addBox(..., 12, ...) trong buildF1FullRobot.ts

  if (variant === 'original') {
    return [
      {
        id: 's1_floor',
        label: 'Đáy máng S1',
        cx: f.chX0,
        cy: midY - halfFloorT * f.chNy,
        cz: midZ - halfFloorT * f.chNz,
        ux: 1, uy: 0, uz: 0,
        vx: 0, vy: f.chNy, vz: f.chNz,
        wx: 0, wy: f.chTy, wz: f.chTz,
        hx: 22, hy: halfFloorT, hz: f.chLen / 2,
        mu: M3_IMP_S1_RAIL_SPEC.floorMu,
        kind: 'chute_floor',
      },
      {
        id: 's1_wall_r',
        label: 'Thành phải máng S1',
        cx: f.chX0 - 23,
        cy: midY + wallCenterUp * f.chNy,
        cz: midZ + wallCenterUp * f.chNz,
        ux: 1, uy: 0, uz: 0,
        vx: 0, vy: f.chNy, vz: f.chNz,
        wx: 0, wy: f.chTy, wz: f.chTz,
        hx: halfWallT, hy: halfWallH, hz: f.chLen / 2,
        mu: M3_IMP_S1_RAIL_SPEC.railMu,
        kind: 'chute_wall',
      },
      {
        id: 's1_wall_l',
        label: 'Thành trái máng S1',
        cx: f.chX0 + 23,
        cy: midY + wallCenterUp * f.chNy,
        cz: midZ + wallCenterUp * f.chNz,
        ux: 1, uy: 0, uz: 0,
        vx: 0, vy: f.chNy, vz: f.chNz,
        wx: 0, wy: f.chTy, wz: f.chTz,
        hx: halfWallT, hy: halfWallH, hz: f.chLen / 2,
        mu: M3_IMP_S1_RAIL_SPEC.railMu,
        kind: 'chute_wall',
      },
    ];
  }

  // M3 Cải tiến: nửa trên giữ nguyên 44 mm, nửa dưới có sàn mở nhẹ & cặp ray nghiêng cố định +10°
  const s0 = M3_IMP_S1_RAIL_SPEC.yawStartS;
  const lLen = f.chLen - s0;
  const rad = (M3_IMP_S1_RAIL_SPEC.yawDeg * Math.PI) / 180;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);
  const xShiftTotal = lLen * Math.tan(rad);
  const xShiftHalf = xShiftTotal / 2;
  const xExtraFloor = xShiftTotal + 12;
  const sU = s0 / 2;
  const sL = s0 + lLen / 2;
  const railHalfLen = lLen / (2 * cs);

  return [
    {
      id: 's1_floor_upper',
      label: 'Đáy máng S1 (trên)',
      cx: f.chX0,
      cy: f.chY0 + sU * f.chTy - halfFloorT * f.chNy,
      cz: f.chZ0 + sU * f.chTz - halfFloorT * f.chNz,
      ux: 1, uy: 0, uz: 0,
      vx: 0, vy: f.chNy, vz: f.chNz,
      wx: 0, wy: f.chTy, wz: f.chTz,
      hx: 22, hy: halfFloorT, hz: s0 / 2,
      mu: M3_IMP_S1_RAIL_SPEC.floorMu,
      kind: 'chute_floor',
    },
    {
      id: 's1_floor_lower',
      label: 'Đáy máng S1 (đỡ ray nghiêng)',
      cx: f.chX0 + xExtraFloor / 2,
      cy: f.chY0 + sL * f.chTy - halfFloorT * f.chNy,
      cz: f.chZ0 + sL * f.chTz - halfFloorT * f.chNz,
      ux: 1, uy: 0, uz: 0,
      vx: 0, vy: f.chNy, vz: f.chNz,
      wx: 0, wy: f.chTy, wz: f.chTz,
      hx: 22 + xExtraFloor / 2, hy: halfFloorT, hz: lLen / 2,
      mu: M3_IMP_S1_RAIL_SPEC.floorMu,
      kind: 'chute_floor',
    },
    {
      id: 's1_wall_r_upper',
      label: 'Thành phải S1 (trên)',
      cx: f.chX0 - 23,
      cy: f.chY0 + sU * f.chTy + wallCenterUp * f.chNy,
      cz: f.chZ0 + sU * f.chTz + wallCenterUp * f.chNz,
      ux: 1, uy: 0, uz: 0,
      vx: 0, vy: f.chNy, vz: f.chNz,
      wx: 0, wy: f.chTy, wz: f.chTz,
      hx: halfWallT, hy: halfWallH, hz: s0 / 2,
      mu: M3_IMP_S1_RAIL_SPEC.railMu,
      kind: 'chute_wall',
    },
    {
      id: 's1_wall_l_upper',
      label: 'Thành trái S1 (trên)',
      cx: f.chX0 + 23,
      cy: f.chY0 + sU * f.chTy + wallCenterUp * f.chNy,
      cz: f.chZ0 + sU * f.chTz + wallCenterUp * f.chNz,
      ux: 1, uy: 0, uz: 0,
      vx: 0, vy: f.chNy, vz: f.chNz,
      wx: 0, wy: f.chTy, wz: f.chTz,
      hx: halfWallT, hy: halfWallH, hz: s0 / 2,
      mu: M3_IMP_S1_RAIL_SPEC.railMu,
      kind: 'chute_wall',
    },
    {
      id: 's1_rail_r',
      label: 'Ray nghiêng phải S1 (+10°)',
      cx: f.chX0 + M3_IMP_S1_RAIL_SPEC.rightRailX0 + xShiftHalf,
      cy: f.chY0 + sL * f.chTy + wallCenterUp * f.chNy,
      cz: f.chZ0 + sL * f.chTz + wallCenterUp * f.chNz,
      ux: cs, uy: -sn * f.chTy, uz: -sn * f.chTz,
      vx: 0, vy: f.chNy, vz: f.chNz,
      wx: sn, wy: cs * f.chTy, wz: cs * f.chTz,
      hx: halfWallT, hy: halfWallH, hz: railHalfLen,
      mu: M3_IMP_S1_RAIL_SPEC.railMu,
      kind: 'chute_rail',
    },
    {
      id: 's1_rail_l',
      label: 'Ray nghiêng trái S1 (+10°)',
      cx: f.chX0 + M3_IMP_S1_RAIL_SPEC.leftRailX0 + xShiftHalf,
      cy: f.chY0 + sL * f.chTy + wallCenterUp * f.chNy,
      cz: f.chZ0 + sL * f.chTz + wallCenterUp * f.chNz,
      ux: cs, uy: -sn * f.chTy, uz: -sn * f.chTz,
      vx: 0, vy: f.chNy, vz: f.chNz,
      wx: sn, wy: cs * f.chTy, wz: cs * f.chTz,
      hx: halfWallT, hy: halfWallH, hz: railHalfLen,
      mu: M3_IMP_S1_RAIL_SPEC.railMu,
      kind: 'chute_rail',
    },
  ];
}

/**
 * Tạo 5 hộp cứng 3D AABB đúng NGUYÊN kích thước khay sân gốc (buildF1FullRobot.ts dòng 1699–1706).
 */
export function getOriginalTrayOBBs3D(): RigidOBB3D[] {
  const tW = F1_SPEC.trayWidth;
  const tLen = F1_SPEC.trayMaxZ - F1_SPEC.trayMinZ;
  const tMidZ = (F1_SPEC.trayMinZ + F1_SPEC.trayMaxZ) / 2;
  const cx = F1_SPEC.trayCenterX;
  const fH = F1_SPEC.trayFloorY;
  const wH = F1_SPEC.trayWallH;
  const bH = M3_IMP_S1_RAIL_SPEC.trayBackWallH;

  return [
    {
      id: 'tray_floor',
      label: 'Đáy khay gốc',
      cx, cy: fH / 2, cz: tMidZ,
      ux: 1, uy: 0, uz: 0,
      vx: 0, vy: 1, vz: 0,
      wx: 0, wy: 0, wz: 1,
      hx: tW / 2, hy: fH / 2, hz: tLen / 2,
      mu: M3_IMP_S1_RAIL_SPEC.trayFloorMu,
      kind: 'tray_floor',
    },
    {
      id: 'tray_wall_r',
      label: 'Thành khay phải (X−)',
      cx: cx - tW / 2, cy: wH / 2, cz: tMidZ,
      ux: 1, uy: 0, uz: 0,
      vx: 0, vy: 1, vz: 0,
      wx: 0, wy: 0, wz: 1,
      hx: 1.5, hy: wH / 2, hz: tLen / 2,
      mu: M3_IMP_S1_RAIL_SPEC.trayWallMu,
      kind: 'tray_wall',
    },
    {
      id: 'tray_wall_l',
      label: 'Thành khay trái (X+)',
      cx: cx + tW / 2, cy: wH / 2, cz: tMidZ,
      ux: 1, uy: 0, uz: 0,
      vx: 0, vy: 1, vz: 0,
      wx: 0, wy: 0, wz: 1,
      hx: 1.5, hy: wH / 2, hz: tLen / 2,
      mu: M3_IMP_S1_RAIL_SPEC.trayWallMu,
      kind: 'tray_wall',
    },
    {
      id: 'tray_wall_f',
      label: 'Thành khay trước (Z+)',
      cx, cy: wH / 2, cz: F1_SPEC.trayMaxZ,
      ux: 1, uy: 0, uz: 0,
      vx: 0, vy: 1, vz: 0,
      wx: 0, wy: 0, wz: 1,
      hx: tW / 2, hy: wH / 2, hz: 1.5,
      mu: M3_IMP_S1_RAIL_SPEC.trayWallMu,
      kind: 'tray_wall',
    },
    {
      id: 'tray_wall_b',
      label: 'Thành khay sau (Z−, thấp 17.6mm)',
      cx, cy: bH / 2, cz: F1_SPEC.trayMinZ,
      ux: 1, uy: 0, uz: 0,
      vx: 0, vy: 1, vz: 0,
      wx: 0, wy: 0, wz: 1,
      hx: tW / 2, hy: bH / 2, hz: 1.5,
      mu: M3_IMP_S1_RAIL_SPEC.trayWallMu,
      kind: 'tray_wall',
    },
  ];
}

/** Va chạm hình cầu (px, py, pz, r) với hộp định hướng 3D bất kỳ (OBB). */
export function sphereVsOBB3D(
  px: number,
  py: number,
  pz: number,
  r: number,
  box: RigidOBB3D
): SphereOBBHit3D | null {
  const rx = px - box.cx;
  const ry = py - box.cy;
  const rz = pz - box.cz;
  const lx = rx * box.ux + ry * box.uy + rz * box.uz;
  const ly = rx * box.vx + ry * box.vy + rz * box.vz;
  const lz = rx * box.wx + ry * box.wy + rz * box.wz;

  const qxL = Math.max(-box.hx, Math.min(box.hx, lx));
  const qyL = Math.max(-box.hy, Math.min(box.hy, ly));
  const qzL = Math.max(-box.hz, Math.min(box.hz, lz));

  const dx = lx - qxL;
  const dy = ly - qyL;
  const dz = lz - qzL;
  const dist = Math.hypot(dx, dy, dz);

  let lnx = 0;
  let lny = 0;
  let lnz = 0;
  let pen = 0;
  if (dist < 1e-7) {
    // Tâm cầu lọt bên trong hộp: đẩy theo mặt gần nhất
    const pxp = box.hx - Math.abs(lx);
    const pyp = box.hy - Math.abs(ly);
    const pzp = box.hz - Math.abs(lz);
    if (pxp <= pyp && pxp <= pzp) {
      lnx = lx >= 0 ? 1 : -1;
      pen = r + pxp;
    } else if (pyp <= pzp) {
      lny = ly >= 0 ? 1 : -1;
      pen = r + pyp;
    } else {
      lnz = lz >= 0 ? 1 : -1;
      pen = r + pzp;
    }
  } else if (dist < r) {
    lnx = dx / dist;
    lny = dy / dist;
    lnz = dz / dist;
    pen = r - dist;
  } else {
    return null;
  }

  return {
    pen,
    nx: lnx * box.ux + lny * box.vx + lnz * box.wx,
    ny: lnx * box.uy + lny * box.vy + lnz * box.wy,
    nz: lnx * box.uz + lny * box.vz + lnz * box.wz,
    qx: box.cx + qxL * box.ux + qyL * box.vx + qzL * box.wx,
    qy: box.cy + qxL * box.uy + qyL * box.vy + qzL * box.wy,
    qz: box.cz + qxL * box.uz + qyL * box.vz + qzL * box.wz,
  };
}

/** Kiểm tra tâm bóng hiện có nằm trong lòng khay gốc hay không (không khóa trạng thái!). */
export function isBallInsideTrayVolume(x: number, y: number, z: number, r = F1_SPEC.ballRadius): boolean {
  return (
    x >= M3_IMP_S1_RAIL_SPEC.trayInnerMinX &&
    x <= M3_IMP_S1_RAIL_SPEC.trayInnerMaxX &&
    z >= M3_IMP_S1_RAIL_SPEC.trayInnerMinZ &&
    z <= M3_IMP_S1_RAIL_SPEC.trayInnerMaxZ &&
    y >= F1_SPEC.trayFloorY + r - 2.5 &&
    y <= F1_SPEC.trayWallH + 2 * r
  );
}

/** Kiểm tra bóng có đang nằm ở lớp phẳng sát đáy khay (không bị chồng tầng 2) hay không. */
export function isBallFlatOnTrayFloor(x: number, y: number, z: number, r = F1_SPEC.ballRadius): boolean {
  return isBallInsideTrayVolume(x, y, z, r) && y <= F1_SPEC.trayFloorY + r + 8.0;
}
