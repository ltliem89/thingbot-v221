import type { RepoModelData, RepoPart } from '../scene/loadPartial16';

export type RevisionTag = 'PARTIAL-16' | 'P17-D-REPORTED' | 'V22-CANDIDATE';

export interface ModelValidationReport {
  ok: boolean;
  errors: string[];
  revision: string;
  units: string;
  axes: string;
  pose: string;
  totalParts: number;
  uniqueIds: number;
  duplicateIds: string[];
  provisionalCount: number;
  envelopeOnlyCount: number;
  totalMassG: number;
  cgMm: [number, number, number];
  hardEnvelopeMm: {
    min: [number, number, number];
    max: [number, number, number];
    size: [number, number, number];
    extremes: Record<string, { id: string; value: number }>;
  };
  frontCasterStaticPct: number;
  tb1Scenario: {
    originalMassG: number;
    targetMassG: number;
    deltaG: number;
    totalMassG: number;
    marginToHardCapG: number;
    cgZMm: number;
    frontCasterPct: number;
  };
}

export const SOURCE_BASELINES = {
  repoUrl: 'https://github.com/ltliem89/thingbot-v22',
  branch: 'main',
  roadmapHandoffCommit: 'b2fa3f675e897f0c80582337343c97c7f7119406',
  currentClonedCommit: 'cc7ede272610824cb81472d2422df6618a4929c9',
  modelJsonPath: '/repo/model.json',
  modelJsonSha256: 'e1ea2aca7c55e06dc10778376eece576a1cc2f34cc41fbe65793b059f3a89a3a',
  rulesPdfSha256: '81aa2a39873f972ab4fca2a525c04203e0b0303f186935457e22e273beb34f9',
  p17dReported: {
    tag: 'P17-D-REPORTED' as RevisionTag,
    partsCount: 362,
    massG: 2370.82,
    cgMm: [0.19, 145.33, -27.94] as [number, number, number],
    foldedXYZMm: [290, 454, 289] as [number, number, number],
    casterLoadSimPct: [28.04, 28.2] as [number, number],
    sourceStatus: 'BLOCKED — thiếu model_p17d.json trong repo (chỉ có Drive ZIP b207dcb1…)',
  },
  partial16Measured: {
    tag: 'PARTIAL-16' as RevisionTag,
    partsCount: 345,
    provisionalCount: 207,
    massG: 2394.03,
    cgMm: [0.726, 141.776, -25.776] as [number, number, number],
    foldedXYZMm: [290, 454, 296] as [number, number, number],
    casterLoadStaticPct: 29.48,
    sourceStatus: 'READ_ONLY — đã xác minh trực tiếp từ public/repo/model.json',
  },
} as const;

export interface ContradictionItem {
  id: string;
  status: 'PASS-SỐ' | 'FAIL' | 'BLOCKED';
  source: string;
  summary: string;
  action: string;
}

export const V22_CONTRADICTIONS: ContradictionItem[] = [
  { id: 'V01', status: 'BLOCKED', source: 'Viewport3D.tsx / buildScene.ts', summary: 'Mặc định tải P16 (345); P17-D & E07 chỉ là primitive; bao mở 466 chưa trùm tư thế leo.', action: 'Tách rõ chế độ Repo gốc, Sân T01, V22-CANDIDATE.' },
  { id: 'V02', status: 'FAIL', source: 'CENV1/2, CAST1/2', summary: 'P16 giữ Ø42 quanh X=±124. Với Ø56 biên ra ±152 (rộng 304 > 290).', action: 'Trong V22-CANDIDATE dời caster X=±116 (rộng 288, dư 1 mm mỗi bên).' },
  { id: 'V03', status: 'FAIL', source: 'BSLO, BSHI, loadPartial16.ts', summary: 'C=221,977 mm → 36T cần 515,953 mm; code cũ dùng r=10,823 (34T).', action: 'Sửa BSLO → (Y=42,2415, Z=20) hoặc Z=15,720 cho C=220,000, rp=11,459 mm.' },
  { id: 'V04', status: 'BLOCKED', source: 'JP1, GR1/2, JBD1', summary: 'Tâm jack cách BSLO 90,454 mm (220,9 mm vs 200 mm). Bỏ GR1/2 nối đai hở không đảo chiều.', action: 'Chốt phương án đảo chiều (m1.0 C=24 hoặc bánh ma sát) trên bệ trước khi khóa jack.' },
  { id: 'V05', status: 'FAIL', source: 'ROL1, PET1', summary: 'ROL1 Y=68,65 R=30 → δ=1,35 mm trên sàn, 6,00 mm trên mặt PET Y=4,65.', action: 'Đo bệ δ=2/4/6 mm, xác định rõ mặt đỡ và độ lún foam.' },
  { id: 'V06', status: 'FAIL', source: 'CH0/CH3/S3', summary: 'Hai cửa biểu diễn cách 120 mm vs W05 ngón cách 51 dày 6 (khe 45).', action: 'Tách khớp cửa hai ngón tuần tự trong logic T06.' },
  { id: 'V07', status: 'BLOCKED', source: 'CH1 pivot (0,190,90)', summary: 'Quét +82° → −12° chỉ 94° (mục tiêu 139,61°). Đầu máng Y=152,6.', action: 'Chạy quét 4 đích (cam/R1/R2/R3) kiểm tra góc mở tới −57,61°.' },
  { id: 'V08', status: 'BLOCKED', source: 'F02/F03, FP1/2, S4', summary: 'Tầm nhô max 85,46 mm (Z=221,46 vs 136); nếu lỗ sâu 200 mm thì thiếu ≥114,54 mm.', action: 'Dùng mặt cắt T07 khảo sát tay hình bình hành / gập giữ đế cờ thẳng.' },
  { id: 'V09', status: 'FAIL', source: 'DRSH, WP2', summary: 'DRSH X_max=+36,00, WP2 X_min=+50,50 → HỞ 14,50 mm không nối lực.', action: 'V22-CANDIDATE kéo dài cầu nối đồng trục & dời puly sát gối 625ZZ.' },
  { id: 'V10', status: 'BLOCKED', source: 'C01/C02, RATCH1, PAW1', summary: 'Trượt 260 còn chồng 60 mm; cóc 18T lùi 1 răng = 2,62 mm tụt xe.', action: 'Dùng 2 lẫy lệch nửa bước (1,31 mm) hoặc vành 24T; khóa leo khi Nước≠PASS.' },
  { id: 'V11', status: 'FAIL', source: 'W08 skeleton', summary: 'M2 không ramp (0,02 vs 1), deadband đảo dấu ±0,07, int(dt*1000) cắt sub-ms.', action: 'Đã sửa hoàn chỉnh trong src/domain/control.ts + test tự động.' },
  { id: 'V12', status: 'BLOCKED', source: 'E07a, E02, BOM-45', summary: 'E07a biên 0,30 mm; E02 gân 0,5 mm; BOM-45 lệch #19/#20/#21/#22/#34.', action: 'Giữ chặn in mặt 1 & đặt hàng cho tới khi sửa biên ≥2 mm và chốt SKU.' },
  { id: 'V13', status: 'FAIL', source: 'Viewport3D.tsx', summary: 'Tốc độ hiển thị (băng 115 mm/s, bánh 1,4 rad/s) không phải vận tốc hiệu chuẩn.', action: 'Gắn nhãn rõ "MINH HỌA" và tách biệt tính toán động lực T04/T05.' },
  { id: 'V14', status: 'BLOCKED', source: 'loadPartial16.ts field', summary: 'Sân cũ chỉ 1 núi, 1 ô cam, 1 xà.', action: 'Đã thay bằng src/scene/field.ts: 4 núi, 2 xà chéo, 2 ô cam, vùng nạp & R07.' },
];

const DEG = Math.PI / 180;

function absRotMatrix(rx: number, ry: number, rz: number): number[][] {
  const cx = Math.cos(rx * DEG);
  const sx = Math.sin(rx * DEG);
  const cy = Math.cos(ry * DEG);
  const sy = Math.sin(ry * DEG);
  const cz = Math.cos(rz * DEG);
  const sz = Math.sin(rz * DEG);
  // R = Rz * Ry * Rx
  const r00 = cz * cy;
  const r01 = cz * sy * sx - sz * cx;
  const r02 = cz * sy * cx + sz * sx;
  const r10 = sz * cy;
  const r11 = sz * sy * sx + cz * cx;
  const r12 = sz * sy * cx - cz * sx;
  const r20 = -sy;
  const r21 = cy * sx;
  const r22 = cy * cx;
  return [
    [Math.abs(r00), Math.abs(r01), Math.abs(r02)],
    [Math.abs(r10), Math.abs(r11), Math.abs(r12)],
    [Math.abs(r20), Math.abs(r21), Math.abs(r22)],
  ];
}

export function validateAndSummarizeModel(data: RepoModelData): ModelValidationReport {
  const errors: string[] = [];
  if (!data || typeof data !== 'object') {
    throw new Error('Schema model.json không hợp lệ: không phải object.');
  }
  if (!Array.isArray(data.parts) || data.parts.length === 0) {
    errors.push('Thiếu mảng parts hoặc mảng rỗng.');
  }
  const seen = new Set<string>();
  const duplicates: string[] = [];
  let provisionalCount = 0;
  let envelopeOnlyCount = 0;
  let totalMass = 0;
  let mx = 0;
  let my = 0;
  let mz = 0;

  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const extremes: Record<string, { id: string; value: number }> = {};
  const skipEnv = new Set(['FLAG1', 'FLAG2', 'CENV1', 'CENV2']);
  const axesNames = ['X', 'Y', 'Z'] as const;

  let tb1: RepoPart | undefined;

  for (const p of data.parts ?? []) {
    if (!p.id || typeof p.id !== 'string') errors.push('Phát hiện chi tiết thiếu id.');
    if (seen.has(p.id)) duplicates.push(p.id);
    seen.add(p.id);
    if (!Array.isArray(p.center) || p.center.length !== 3) errors.push(`${p.id}: center không đủ 3 trục.`);
    if (!Array.isArray(p.size) || p.size.length !== 3) errors.push(`${p.id}: size không đủ 3 trục.`);
    if (typeof p.mass_g !== 'number' || Number.isNaN(p.mass_g)) errors.push(`${p.id}: mass_g không hợp lệ.`);

    if (p.provisional) provisionalCount++;
    if (p.group === 'envelope') envelopeOnlyCount++;
    if (p.id === 'TB1') tb1 = p;

    totalMass += p.mass_g;
    mx += p.mass_g * p.center[0];
    my += p.mass_g * p.center[1];
    mz += p.mass_g * p.center[2];

    if (p.group !== 'envelope' && !skipEnv.has(p.id)) {
      const R = absRotMatrix(p.rot[0], p.rot[1], p.rot[2]);
      const he = [0, 1, 2].map((i) => (R[i][0] * p.size[0] + R[i][1] * p.size[1] + R[i][2] * p.size[2]) / 2);
      for (let i = 0; i < 3; i++) {
        const lo = p.center[i] - he[i];
        const hi = p.center[i] + he[i];
        if (lo < min[i]) {
          min[i] = lo;
          extremes[`${axesNames[i]}_min`] = { id: p.id, value: Number(lo.toFixed(3)) };
        }
        if (hi > max[i]) {
          max[i] = hi;
          extremes[`${axesNames[i]}_max`] = { id: p.id, value: Number(hi.toFixed(3)) };
        }
      }
    }
  }

  if (duplicates.length > 0) errors.push(`Trùng ID: ${duplicates.join(', ')}`);

  const cg: [number, number, number] = totalMass > 0 ? [mx / totalMass, my / totalMass, mz / totalMass] : [0, 0, 0];
  const frontCasterStaticPct = ((cg[2] - -70) / (80 - -70)) * 100;

  const origTb1Mass = tb1?.mass_g ?? 10;
  const targetTb1Mass = 34.25;
  const dm = targetTb1Mass - origTb1Mass;
  const tb1Total = totalMass + dm;
  const tb1CgZ = (totalMass * cg[2] + dm * (tb1?.center[2] ?? 35)) / tb1Total;

  return {
    ok: errors.length === 0,
    errors,
    revision: data.revision,
    units: data.units,
    axes: data.axes,
    pose: data.pose,
    totalParts: data.parts.length,
    uniqueIds: seen.size,
    duplicateIds: duplicates,
    provisionalCount,
    envelopeOnlyCount,
    totalMassG: Number(totalMass.toFixed(2)),
    cgMm: [Number(cg[0].toFixed(3)), Number(cg[1].toFixed(3)), Number(cg[2].toFixed(3))],
    hardEnvelopeMm: {
      min: [Number(min[0].toFixed(2)), Number(min[1].toFixed(2)), Number(min[2].toFixed(2))],
      max: [Number(max[0].toFixed(2)), Number(max[1].toFixed(2)), Number(max[2].toFixed(2))],
      size: [Number((max[0] - min[0]).toFixed(2)), Number((max[1] - min[1]).toFixed(2)), Number((max[2] - min[2]).toFixed(2))],
      extremes,
    },
    frontCasterStaticPct: Number(frontCasterStaticPct.toFixed(2)),
    tb1Scenario: {
      originalMassG: origTb1Mass,
      targetMassG: targetTb1Mass,
      deltaG: Number(dm.toFixed(2)),
      totalMassG: Number(tb1Total.toFixed(2)),
      marginToHardCapG: Number((2400 - tb1Total).toFixed(2)),
      cgZMm: Number(tb1CgZ.toFixed(3)),
      frontCasterPct: Number((((tb1CgZ - -70) / 150) * 100).toFixed(2)),
    },
  };
}
