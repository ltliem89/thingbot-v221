import type { RepoModelData, RepoPart } from '../scene/loadPartial16';

export interface CandidateDelta {
  id: string;
  action: 'MOVE' | 'RESIZE' | 'ADD';
  reason: string;
  checkId: string;
  before: string;
  after: string;
}

export interface CandidateBuildResult {
  revision: 'V22-CANDIDATE';
  model: RepoModelData;
  deltas: CandidateDelta[];
  deltaMassG: number;
  totalMassG: number;
  cgMm: [number, number, number];
}

/**
 * Generates an isolated, non-destructive V22-CANDIDATE model derived from read-only partial-16.
 * NEVER mutates public/repo/model.json and NEVER labels itself P17-D.
 */
export function buildV22CandidateModel(base: RepoModelData): CandidateBuildResult {
  const parts: RepoPart[] = base.parts.map((p) => ({
    ...p,
    center: [...p.center] as [number, number, number],
    size: [...p.size] as [number, number, number],
    rot: [...p.rot] as [number, number, number],
  }));

  const byId = new Map(parts.map((p) => [p.id, p]));
  const deltas: CandidateDelta[] = [];

  // 1. V02: Shift caster wheels + keepout envelopes inward X=±124 -> ±116 for Ø56 inside 290 mm
  for (const id of ['CAST1', 'CAST2']) {
    const p = byId.get(id);
    if (p) {
      const sign = Math.sign(p.center[0]);
      const oldX = p.center[0];
      p.center[0] = sign * 116;
      p.note = '[V22-CANDIDATE] Dời vào X=±116 để vùng quay Ø56 nằm trong bao 290 mm (dư 1 mm mỗi bên).';
      deltas.push({
        id,
        action: 'MOVE',
        reason: 'V02: Giữ vùng quay caster Ø56 trong biên rộng 290 mm',
        checkId: 'K09',
        before: `X=${oldX}`,
        after: `X=${p.center[0]} (Ø56 → biên ±144, tổng 288 mm)`,
      });
    }
  }
  for (const id of ['CENV1', 'CENV2']) {
    const p = byId.get(id);
    if (p) {
      const sign = Math.sign(p.center[0]);
      p.center[0] = sign * 116;
      p.size = [56, 35, 56];
      p.note = '[V22-CANDIDATE] Vùng bảo lưu Ø56×35 mm.';
      deltas.push({
        id,
        action: 'RESIZE',
        reason: 'V02: Nâng vùng bảo lưu caster từ Ø42 lên Ø56',
        checkId: 'K09',
        before: 'Ø42 tại ±124',
        after: 'Ø56 tại ±116',
      });
    }
  }

  // 2. V03: Shift BSLO Y=40 -> 42.2415 so C(BSLO, BSHI) = 220.000 mm EXACT for GT2 36T:36T L=512
  const bslo = byId.get('BSLO');
  if (bslo) {
    const oldY = bslo.center[1];
    bslo.center[1] = 42.2415;
    bslo.note = '[V22-CANDIDATE] Hiệu chỉnh Y=42,2415 để C(BSLO–BSHI) = 220,000 mm chuẩn đai 512 mm / 36T.';
    deltas.push({
      id: 'BSLO',
      action: 'MOVE',
      reason: 'V03: Khép tâm 36T:36T đai 512 mm (C=220,000 mm chính xác)',
      checkId: 'K19',
      before: `Y=${oldY} (C=221,977 mm)`,
      after: 'Y=42,2415 (C=220,000 mm)',
    });
  }

  // 3. V09: Bridge the 14.5 mm gap between DRSH (Xmax=36) and WP2 (Xmin=50.5)
  const drsh = byId.get('DRSH');
  if (drsh) {
    drsh.size[0] = 119; // spans -59.5..+59.5 through WP2
    drsh.mass_g = Number((drsh.mass_g + 7.2).toFixed(2));
    drsh.note = '[V22-CANDIDATE] Kéo dài trục thép Ø5 qua mặt ngoài WP2 (+59,5 mm) khép kín khe 14,5 mm.';
    deltas.push({
      id: 'DRSH',
      action: 'RESIZE',
      reason: 'V09: Xóa khe hở 14,5 mm giữa đầu trục DRSH và puly WP2',
      checkId: 'K31',
      before: 'L=72 mm (Xmax=+36,0, hở 14,5 mm)',
      after: 'L=119 mm (Xmax=+59,5, qua hết moay-ơ WP2; +7,2 g ước tính)',
    });
  }

  // 4. Add dual-pawl visual safety indicator marker next to RATCH1
  const ratch = byId.get('RATCH1');
  if (ratch) {
    parts.push({
      id: 'PAW2_CAND',
      name: 'Lẫy cóc thứ 2 lệch nửa bước (V22)',
      group: 'winch',
      shape: 'box',
      size: [6, 18, 8],
      center: [ratch.center[0], ratch.center[1] - 18, ratch.center[2] + 14],
      rot: [0, 0, 0],
      material: 'Steel',
      color: '#dc2626',
      provisional: true,
      mass_g: 4.5,
      anim: '',
      pivot: null,
      axis: 'X',
      note: '[V22-CANDIDATE] Hai lẫy lệch nửa bước trên bánh 18T giảm tụt cực đại 2,62 → 1,31 mm.',
    });
    deltas.push({
      id: 'PAW2_CAND',
      action: 'ADD',
      reason: 'V10: Giảm độ lùi 1 răng cóc từ 2,62 mm xuống 1,31 mm',
      checkId: 'K32',
      before: '1 lẫy (2,62 mm)',
      after: '2 lẫy lệch nửa bước (1,31 mm; +4,5 g ước tính)',
    });
  }

  // 5. Add parallelogram link visual marker for S4 upright flag linkage
  const f02 = byId.get('F02');
  if (f02) {
    parts.push({
      id: 'FPAR_CAND',
      name: 'Thanh song song giữ thẳng đế cờ (V22)',
      group: 'flag',
      shape: 'box',
      size: [5, 230, 6],
      center: [f02.center[0] + 10, f02.center[1], f02.center[2] - 12],
      rot: [0, 0, 0],
      material: 'Alu 6061',
      color: '#0284c7',
      provisional: true,
      mass_g: 6.0,
      anim: 'flagarm',
      pivot: [-115, 330, -10],
      axis: 'X',
      note: '[V22-CANDIDATE] Đề xuất giữ đế cờ thẳng đứng — CHƯA giải quyết thiếu tầm vươn 114,54 mm.',
    });
    deltas.push({
      id: 'FPAR_CAND',
      action: 'ADD',
      reason: 'V08: Khảo sát hình bình hành giữ cờ thẳng đứng',
      checkId: 'K29',
      before: 'Tay đơn xoay cứng cùng cờ',
      after: 'Thanh song song mô phỏng (+6,0 g ước tính)',
    });
  }

  const baseMass = base.parts.reduce((s, p) => s + p.mass_g, 0);
  const totalMass = parts.reduce((s, p) => s + p.mass_g, 0);
  const cg: [number, number, number] = [
    parts.reduce((s, p) => s + p.mass_g * p.center[0], 0) / totalMass,
    parts.reduce((s, p) => s + p.mass_g * p.center[1], 0) / totalMass,
    parts.reduce((s, p) => s + p.mass_g * p.center[2], 0) / totalMass,
  ];

  return {
    revision: 'V22-CANDIDATE',
    model: {
      ...base,
      revision: 'V22-CANDIDATE-from-partial-16',
      status: 'CANDIDATE_SIM_ONLY — NOT_P17D — NOT_APPROVED',
      parts,
    },
    deltas,
    deltaMassG: Number((totalMass - baseMass).toFixed(2)),
    totalMassG: Number(totalMass.toFixed(2)),
    cgMm: [Number(cg[0].toFixed(3)), Number(cg[1].toFixed(3)), Number(cg[2].toFixed(3))],
  };
}

export interface InterferencePair {
  a: string;
  b: string;
  overlapMm: [number, number, number];
  minAxisOverlapMm: number;
  note: string;
}

/**
 * Coarse pairwise AABB interference scan for critical forbidden couples.
 * Excludes intentional contacts (shaft/bearing, fastener/plate, envelope volumes).
 */
export function scanCriticalInterferences(parts: RepoPart[]): InterferencePair[] {
  const forbiddenCouples: [string, string, string][] = [
    ['CENV1', 'A01L', 'Keepout caster phải vs vách gầm phải'],
    ['CENV2', 'A01R', 'Keepout caster trái vs vách gầm trái'],
    ['CENV1', 'BEL', 'Keepout caster phải vs băng cánh'],
    ['CENV2', 'BER', 'Keepout caster trái vs băng cánh'],
    ['M3', 'M4', 'Động cơ M3 vs M4'],
    ['TB1', 'ROL1', 'Khay mạch ThingBot vs con lăn thu'],
    ['FLAG1', 'C01', 'Lá cờ vs cột leo'],
  ];
  const byId = new Map(parts.map((p) => [p.id, p]));
  const hits: InterferencePair[] = [];

  for (const [idA, idB, note] of forbiddenCouples) {
    const a = byId.get(idA);
    const b = byId.get(idB);
    if (!a || !b) continue;
    const ov: [number, number, number] = [0, 0, 0];
    let collided = true;
    for (let i = 0; i < 3; i++) {
      const dist = Math.abs(a.center[i] - b.center[i]);
      const sumHalf = (a.size[i] + b.size[i]) / 2;
      ov[i] = Number((sumHalf - dist).toFixed(2));
      if (ov[i] <= 0) collided = false;
    }
    if (collided) {
      hits.push({
        a: idA,
        b: idB,
        overlapMm: ov,
        minAxisOverlapMm: Math.min(...ov),
        note,
      });
    }
  }
  return hits;
}
