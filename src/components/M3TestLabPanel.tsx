import { useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Pause, Play, RotateCcw, StepForward, Video, X } from 'lucide-react';
import {
  createM3SimState,
  DEFAULT_M3_IMPROVED_OPTS,
  getM3Geometry,
  M3_TEST_DIAMETERS,
  runM3PhysicsSweep,
  stepM3Sim,
  type M3ImprovedOptions,
  type M3Outcome,
  type M3SimState,
  type M3Variant,
} from '../domain/m3Physics2D';
import {
  evalPetFlapCurve,
  M3_IMP_CONST,
  solveSecondaryBeltGeometry,
} from '../domain/m3ImprovedMechanics';
import type { F1M3Rpm } from '../domain/f1FullKinematics';

interface M3TestLabPanelProps {
  m3Variant: M3Variant;
  m3ImprovedOpts?: M3ImprovedOptions;
  m3Rpm: F1M3Rpm;
  m3CoverVisible: boolean;
  onVariantChange: (v: M3Variant) => void;
  onImprovedOptsChange?: (patch: Partial<M3ImprovedOptions>) => void;
  onToggleCover: () => void;
  onFocusM3Side: () => void;
  onStartFull9Test?: () => void;
  onClose: () => void;
}

type LabTab = 'sim' | 'matrix' | 'spec';
type ZoomMode = 'all' | 'intake' | 'crest';

const OUTCOME_META: Record<M3Outcome, { label: string; cls: string }> = {
  RUNNING: { label: 'Đang chạy', cls: 'bg-sky-100 text-sky-800 border-sky-300' },
  REACHED_U: { label: 'Sang U', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  STALLED_INTAKE: { label: 'Kẹt / Chết lực', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
  ROLLED_BACK: { label: 'Lăn ngược', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  DROPPED_GAP: { label: 'Rơi hụt khe', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
  JAMMED_CREST: { label: 'Kẹt đỉnh', cls: 'bg-rose-100 text-rose-800 border-rose-300' },
  TIMEOUT: { label: 'Quá giờ 7.5s', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
};

const ZOOM_BOXES: Record<ZoomMode, { minZ: number; maxZ: number; minY: number; maxY: number }> = {
  all: { minZ: -55, maxZ: 178, minY: -12, maxY: 382 },
  intake: { minZ: -10, maxZ: 170, minY: -10, maxY: 112 },
  crest: { minZ: -40, maxZ: 125, minY: 268, maxY: 376 },
};

export function M3TestLabPanel({
  m3Variant,
  m3ImprovedOpts = DEFAULT_M3_IMPROVED_OPTS,
  m3Rpm,
  m3CoverVisible,
  onVariantChange,
  onImprovedOptsChange,
  onToggleCover,
  onFocusM3Side,
  onStartFull9Test,
  onClose,
}: M3TestLabPanelProps) {
  const [tab, setTab] = useState<LabTab>('sim');
  const [zoom, setZoom] = useState<ZoomMode>('intake');
  const [playing, setPlaying] = useState(true);
  const [slowMo, setSlowMo] = useState<number>(0.5);
  const [ballDia, setBallDia] = useState<number>(40.0);
  const [phaseMm, setPhaseMm] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<M3SimState>(
    createM3SimState(m3Variant, {
      m3Rpm,
      ballDiameterMm: ballDia,
      initialPhaseMm: phaseMm,
      improvedOpts: m3ImprovedOpts,
    })
  );
  const [hud, setHud] = useState<M3SimState>(() => ({ ...simRef.current }));

  const geom = useMemo(
    () => getM3Geometry(m3Variant, m3ImprovedOpts),
    [m3Variant, m3ImprovedOpts]
  );

  // Chạy ma trận quét 2D thật mỗi khi đổi phương án, thông số cải tiến hoặc RPM
  const sweep = useMemo(
    () => runM3PhysicsSweep(m3Variant, { m3Rpm, phaseCount: 6, improvedOpts: m3ImprovedOpts }),
    [m3Variant, m3Rpm, m3ImprovedOpts]
  );

  const resetSim = (
    v = m3Variant,
    r = m3Rpm,
    d = ballDia,
    p = phaseMm,
    imp = m3ImprovedOpts
  ) => {
    simRef.current = createM3SimState(v, {
      m3Rpm: r,
      ballDiameterMm: d,
      initialPhaseMm: p,
      improvedOpts: imp,
    });
    setHud({ ...simRef.current, contacts: [...simRef.current.contacts], rollers: [...simRef.current.rollers] });
  };

  useEffect(() => {
    resetSim(m3Variant, m3Rpm, ballDia, phaseMm, m3ImprovedOpts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m3Variant, m3Rpm, ballDia, phaseMm, m3ImprovedOpts.wedgeClearanceMm, m3ImprovedOpts.secondaryRatio, m3ImprovedOpts.tubeMaterial]);

  // Vòng lặp mô phỏng & vẽ mặt cắt 2D (độc lập 100% với hoạt cảnh 9 bóng!)
  useEffect(() => {
    let raf = 0;
    let lastTs = performance.now();
    let uiAccum = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = canvas.clientWidth || 380;
      const ch = canvas.clientHeight || 260;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const box = ZOOM_BOXES[zoom];
      const pad = 12;
      const spanZ = box.maxZ - box.minZ;
      const spanY = box.maxY - box.minY;
      const scale = Math.min((cw - pad * 2) / spanZ, (ch - pad * 2) / spanY);
      const offX = pad + (cw - pad * 2 - spanZ * scale) / 2;
      const offY = pad + (ch - pad * 2 - spanY * scale) / 2;

      // Nhìn từ +X: +Z sang PHẢI, +Y lên TRÊN (khớp trực tiếp hệ tọa độ 3D!)
      const toX = (z: number) => offX + (z - box.minZ) * scale;
      const toY = (y: number) => offY + (box.maxY - y) * scale;

      // Nền & lưới tọa độ mm
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, cw, ch);

      ctx.strokeStyle = 'rgba(148,163,184,0.12)';
      ctx.lineWidth = 1;
      const gridStep = zoom === 'all' ? 50 : 20;
      for (let z = Math.floor(box.minZ / gridStep) * gridStep; z <= box.maxZ; z += gridStep) {
        ctx.beginPath();
        ctx.moveTo(toX(z), 0);
        ctx.lineTo(toX(z), ch);
        ctx.stroke();
      }
      for (let y = Math.floor(box.minY / gridStep) * gridStep; y <= box.maxY; y += gridStep) {
        ctx.beginPath();
        ctx.moveTo(0, toY(y));
        ctx.lineTo(cw, toY(y));
        ctx.stroke();
      }

      const st = simRef.current;
      const g = getM3Geometry(st.variant, st.improvedOpts);

      // 1) Vẽ dây đai GT2-610 kín & 2 puly 36T
      ctx.strokeStyle = 'rgba(203,213,225,0.45)';
      ctx.lineWidth = Math.max(2, 2.2 * scale);
      ctx.beginPath();
      const bN = g.elevNZ;
      const bNy = g.elevNY;
      const rp = g.pulleyR;
      ctx.moveTo(toX(g.bsloZ + bN * rp), toY(g.bsloY + bNy * rp));
      ctx.lineTo(toX(g.bshiZ + bN * rp), toY(g.bshiY + bNy * rp));
      ctx.moveTo(toX(g.bsloZ - bN * rp), toY(g.bsloY - bNy * rp));
      ctx.lineTo(toX(g.bshiZ - bN * rp), toY(g.bshiY - bNy * rp));
      ctx.stroke();

      for (const [pz, py, label] of [
        [g.bsloZ, g.bsloY, 'BSLO 36T'],
        [g.bshiZ, g.bshiY, 'BSHI 36T'],
      ] as const) {
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(toX(pz), toY(py), Math.max(2, rp * scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fcd34d';
        ctx.lineWidth = 1;
        ctx.stroke();
        if (zoom !== 'all') {
          ctx.fillStyle = '#fde68a';
          ctx.font = '9px monospace';
          ctx.fillText(label, toX(pz) - 18, toY(py) + 3);
        }
      }

      // 2) Vẽ các đoạn sàn, môi, scoop, ray, vách, lược, cầu đỉnh, máng U
      for (const seg of g.segments) {
        if (!m3CoverVisible && (seg.kind === 'guide' || seg.kind === 'wall')) continue;
        const isFlap = seg.kind === 'flap';
        ctx.save();
        if (isFlap) {
          if (st.variant === 'improved') {
            // Vẽ chính xác đường cong uốn lá PET 0.15 mm có bảo toàn L = 24 mm
            const curve = evalPetFlapCurve(st.petAngleRad, 12, 'cantilever');
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = Math.max(1.8, 0.5 * scale);
            ctx.beginPath();
            ctx.moveTo(toX(curve[0].z), toY(curve[0].y));
            for (let k = 1; k < curve.length; k++) {
              ctx.lineTo(toX(curve[k].z), toY(curve[k].y));
            }
            ctx.stroke();
            ctx.restore();
            continue;
          }
          const closed = Boolean(st.flapClosed[seg.id]);
          ctx.strokeStyle = closed ? '#38bdf8' : 'rgba(56,189,248,0.45)';
          ctx.setLineDash(closed ? [] : [4, 3]);
          ctx.lineWidth = Math.max(1.5, 1.5 * scale);
        } else if (seg.kind === 'scoop') {
          ctx.strokeStyle = '#2dd4bf';
          ctx.lineWidth = Math.max(2, seg.halfThick * 2 * scale);
        } else if (seg.kind === 'comb' || seg.kind === 'bridge') {
          ctx.strokeStyle = seg.kind === 'comb' ? '#fbbf24' : '#38bdf8';
          ctx.lineWidth = Math.max(2, seg.halfThick * 2 * scale);
        } else if (seg.kind === 'u_trough') {
          ctx.strokeStyle = '#a78bfa';
          ctx.lineWidth = Math.max(2, seg.halfThick * 2 * scale);
        } else if (seg.kind === 'guide' || seg.kind === 'wall') {
          ctx.strokeStyle = 'rgba(226,232,240,0.55)';
          ctx.lineWidth = Math.max(1.5, seg.halfThick * 2 * scale);
        } else if (seg.kind === 'ramp') {
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = Math.max(2, seg.halfThick * 2 * scale);
        } else {
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = Math.max(2, seg.halfThick * 2 * scale);
        }
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(toX(seg.z0), toY(seg.y0));
        ctx.lineTo(toX(seg.z1), toY(seg.y1));
        ctx.stroke();
        ctx.restore();
      }

      // Đánh dấu lỗi thật trên bản gốc khi zoom miệng
      if (st.variant === 'original' && zoom === 'intake') {
        // Khe hở 2 mm ở Z=98..100
        ctx.fillStyle = '#f43f5e';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText('Hở 2mm', toX(95), toY(-3));
        // Mất sàn từ Z=48 tới Z=33.3
        ctx.strokeStyle = 'rgba(244,63,94,0.8)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(toX(48), toY(5));
        ctx.lineTo(toX(33.3), toY(20.4));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText('Hụt +15.4mm', toX(20), toY(12));
      }

      // 3) Vẽ rulo (kèm vạch quay & dấu nhún/bị động)
      for (let i = 0; i < g.rollers.length; i++) {
        const rd = g.rollers[i];
        const rs = st.rollers[i];
        const cy = rd.baseY + rs.liftMm;
        const rr = rd.radius * scale;
        ctx.save();
        ctx.translate(toX(rd.z), toY(cy));
        ctx.fillStyle = !rd.driven
          ? 'rgba(16,185,129,0.28)'
          : rs.activeContact
          ? 'rgba(56,189,248,0.45)'
          : 'rgba(37,99,235,0.32)';
        ctx.strokeStyle = !rd.driven ? '#34d399' : '#60a5fa';
        ctx.lineWidth = !rd.driven ? 1.5 : 2;
        if (!rd.driven) ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(3, rr), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        // Vạch quay theo omega thực
        ctx.rotate(-rs.angleRad);
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(rr * 0.85, 0);
        ctx.stroke();
        ctx.restore();

        if (zoom === 'intake') {
          ctx.fillStyle = !rd.driven ? '#fda4af' : '#93c5fd';
          ctx.font = '8.5px monospace';
          ctx.fillText(
            !rd.driven ? 'Ø22 BỊ ĐỘNG!' : `${rd.id === 'front_roller' ? 'Ø60' : 'Ø32'} CHỦ ĐỘNG`,
            toX(rd.z) - 24,
            toY(cy + rd.radius) - 4
          );
        }
      }

      // 4) Vẽ đường đai phụ GT2 THẬT & puly tăng đai bù 2 trục trên M3 Cải tiến
      if (st.variant === 'improved' && g.rollers.length === 2) {
        const r0 = st.rollers[0];
        const r1 = st.rollers[1];
        const beltPose = solveSecondaryBeltGeometry(
          (st.improvedOpts ?? DEFAULT_M3_IMPROVED_OPTS).secondaryRatio,
          r0.liftMm,
          r1.liftMm
        );
        ctx.strokeStyle = beltPose.valid ? 'rgba(250,204,21,0.85)' : 'rgba(248,113,113,0.9)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let k = 0; k < beltPose.outerLoopZY.length; k++) {
          const [pz, py] = beltPose.outerLoopZY[k];
          if (k === 0) ctx.moveTo(toX(pz), toY(py));
          else ctx.lineTo(toX(pz), toY(py));
        }
        ctx.closePath();
        ctx.stroke();

        // Puly tăng đai lưng trơn Ø10 mm
        ctx.fillStyle = beltPose.valid ? '#f59e0b' : '#ef4444';
        ctx.beginPath();
        ctx.arc(
          toX(beltPose.idlerZ),
          toY(beltPose.idlerY),
          Math.max(2.5, M3_IMP_CONST.secondaryIdlerR * scale),
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // 5) Vẽ các cánh GT2-610
      for (const p of st.paddles) {
        ctx.strokeStyle = st.variant === 'improved' ? '#fb923c' : '#f97316';
        ctx.lineCap = 'round';
        for (const seg of g.paddleProfile) {
          const z0 = p.z + seg.n0 * p.nz + seg.t0 * p.tz;
          const y0 = p.y + seg.n0 * p.ny + seg.t0 * p.ty;
          const z1 = p.z + seg.n1 * p.nz + seg.t1 * p.tz;
          const y1 = p.y + seg.n1 * p.ny + seg.t1 * p.ty;
          ctx.lineWidth = Math.max(2, seg.halfThick * 2 * scale);
          ctx.beginPath();
          ctx.moveTo(toX(z0), toY(y0));
          ctx.lineTo(toX(z1), toY(y1));
          ctx.stroke();
        }
      }

      // 6) Vẽ bóng bàn Ø39.5/40.0/40.5 dưới trọng lực & xoay thật
      const bx = toX(st.z);
      const by = toY(st.y);
      const br = Math.max(4, st.ballRadiusMm * scale);
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = '#ea580c';
      ctx.strokeStyle = '#ffedd5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(-st.thetaX);
      ctx.strokeStyle = '#fff7ed';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-br * 0.65, 0);
      ctx.lineTo(br * 0.65, 0);
      ctx.stroke();
      ctx.restore();

      // 7) Vẽ điểm tiếp xúc & mũi tên phản lực thật
      for (const c of st.contacts) {
        const cx = toX(c.z);
        const cy = toY(c.y);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
        ctx.fill();
        const arrowLen = Math.min(34, c.fnN * 80);
        if (arrowLen > 2) {
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + c.nz * arrowLen, cy - c.ny * arrowLen);
          ctx.stroke();
        }
      }

      // Nhãn hướng trục
      ctx.fillStyle = 'rgba(203,213,225,0.65)';
      ctx.font = '9px monospace';
      ctx.fillText('← −Z (Máng U)     +Z (Miệng) →', 8, ch - 6);
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      if (playing && simRef.current.outcome === 'RUNNING') {
        stepM3Sim(simRef.current, rawDt * slowMo);
      }
      draw();
      uiAccum += rawDt;
      if (uiAccum > 0.08) {
        uiAccum = 0;
        setHud({
          ...simRef.current,
          contacts: [...simRef.current.contacts],
          rollers: [...simRef.current.rollers],
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, slowMo, zoom, m3CoverVisible]);

  const handleStep = () => {
    setPlaying(false);
    stepM3Sim(simRef.current, 0.02);
    setHud({
      ...simRef.current,
      contacts: [...simRef.current.contacts],
      rollers: [...simRef.current.rollers],
    });
  };

  const outMeta = OUTCOME_META[hud.outcome];
  const uniqueContactIds = Array.from(new Set(hud.contacts.map((c) => c.sourceId)));

  return (
    <div className="absolute top-2.5 left-2.5 bottom-[74px] z-30 flex w-[410px] max-w-[calc(100vw-20px)] flex-col rounded-lg border border-slate-300 bg-[#F8FAFC]/98 text-[10px] text-[#0F172A] shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold">
            <span>Thử M3 · Vật lý 2D độc lập</span>
            <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-700">
              {m3Rpm} rpm
            </span>
          </div>
          <div className="text-[9px] text-slate-500">
            Trọng lực −9.81 m/s² · ma sát Coulomb · KHÔNG ép Bezier (tách riêng cảnh 9 bóng)
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
          aria-label="Đóng Thử M3"
        >
          <X size={14} />
        </button>
      </div>

      {/* Variant switcher & Cover toggle */}
      <div className="flex items-center justify-between gap-1.5 border-b border-slate-200 bg-white px-2.5 py-1.5">
        <div className="flex items-center gap-1">
          <button
            onClick={() => onVariantChange('original')}
            className={`rounded border px-2 py-0.5 text-[9.5px] font-semibold ${
              m3Variant === 'original'
                ? 'border-rose-600 bg-rose-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            M3 Gốc (đối chứng)
          </button>
          <button
            onClick={() => onVariantChange('improved')}
            className={`rounded border px-2 py-0.5 text-[9.5px] font-semibold ${
              m3Variant === 'improved'
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            M3 Cải tiến
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onToggleCover}
            title="Ẩn/hiện vách phễu, ray trước và vách che để soi rõ bên trong"
            className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-medium ${
              !m3CoverVisible
                ? 'border-amber-500 bg-amber-100 text-amber-900'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {m3CoverVisible ? <Eye size={11} /> : <EyeOff size={11} />}
            <span>{m3CoverVisible ? 'Ẩn che' : 'Hiện che'}</span>
          </button>
          <button
            onClick={onFocusM3Side}
            title="Xoay camera 3D sang góc mặt cắt bên M3"
            className="flex items-center gap-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[9px] font-medium text-slate-700 hover:bg-slate-100"
          >
            <Video size={11} />
          </button>
        </div>
      </div>

      {/* M3 Improved inline mechanical config + quick jump to full 3D 9-ball test */}
      {m3Variant === 'improved' && (
        <div className="flex flex-wrap items-center justify-between gap-1 border-b border-slate-200 bg-emerald-50/70 px-2.5 py-1 text-[8.8px]">
          <div className="flex items-center gap-1">
            {onImprovedOptsChange && (
              <>
                <button
                  onClick={() =>
                    onImprovedOptsChange({
                      wedgeClearanceMm: m3ImprovedOpts.wedgeClearanceMm === 0.5 ? 1.0 : 0.5,
                    })
                  }
                  className="rounded border border-emerald-300 bg-white px-1.5 py-0.5 font-mono font-semibold text-emerald-900"
                >
                  Nêm {m3ImprovedOpts.wedgeClearanceMm.toFixed(1)}
                </button>
                <button
                  onClick={() =>
                    onImprovedOptsChange({
                      secondaryRatio: m3ImprovedOpts.secondaryRatio === '38_16' ? '32_16' : '38_16',
                    })
                  }
                  className="rounded border border-blue-300 bg-white px-1.5 py-0.5 font-mono font-semibold text-blue-900"
                >
                  {m3ImprovedOpts.secondaryRatio === '38_16' ? '38T/16T' : '32T/16T'}
                </button>
                <button
                  onClick={() =>
                    onImprovedOptsChange({
                      tubeMaterial: m3ImprovedOpts.tubeMaterial === 'alu' ? 'steel' : 'alu',
                    })
                  }
                  className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-semibold text-slate-800"
                >
                  {m3ImprovedOpts.tubeMaterial === 'alu' ? 'Ống Nhôm' : 'Ống Thép'}
                </button>
              </>
            )}
          </div>
          {onStartFull9Test && (
            <button
              onClick={onStartFull9Test}
              className="rounded bg-emerald-700 px-2 py-0.5 font-semibold text-white hover:bg-emerald-800"
            >
              Thử thực 9 bóng 3D
            </button>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-200 bg-slate-100 px-2 pt-1">
        {(
          [
            ['sim', 'Mặt cắt 2D'],
            ['matrix', `Đa pha × 3Ø (${sweep.reachedU}/${sweep.totalRuns})`],
            ['spec', 'Kích thước & Giới hạn'],
          ] as [LabTab, string][]
        ).map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-t border-x border-t px-2.5 py-1 text-[9.5px] font-semibold ${
              tab === k
                ? 'border-slate-300 bg-white text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-2.5">
        {tab === 'sim' && (
          <div className="flex flex-col gap-2">
            {/* Zoom switcher & Outcome badge */}
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1">
                {(
                  [
                    ['intake', 'Miệng & Chân'],
                    ['crest', 'Đỉnh sang U'],
                    ['all', 'Toàn thang'],
                  ] as [ZoomMode, string][]
                ).map(([zKey, lbl]) => (
                  <button
                    key={zKey}
                    onClick={() => setZoom(zKey)}
                    className={`rounded border px-1.5 py-0.5 text-[9px] ${
                      zoom === zKey
                        ? 'border-slate-800 bg-slate-800 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <span className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold ${outMeta.cls}`}>
                {outMeta.label}
              </span>
            </div>

            {/* Canvas mặt cắt 2D phóng lớn */}
            <div className="overflow-hidden rounded border border-slate-300 bg-slate-900">
              <canvas ref={canvasRef} className="block h-[250px] w-full" />
            </div>

            {/* Playback controls */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 rounded border border-slate-200 bg-white px-2 py-1.5">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPlaying((p) => !p)}
                  className="flex items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[9.5px] font-semibold text-white hover:bg-slate-700"
                >
                  {playing ? <Pause size={11} /> : <Play size={11} />}
                  <span>{playing ? 'Tạm dừng' : 'Chạy'}</span>
                </button>
                <button
                  onClick={handleStep}
                  className="flex items-center gap-0.5 rounded border border-slate-300 bg-white px-1.5 py-1 text-[9.5px] font-medium hover:bg-slate-100"
                  title="Tiến 1 bước +20 ms"
                >
                  <StepForward size={11} />
                  <span>+20ms</span>
                </button>
                <button
                  onClick={() => resetSim()}
                  className="rounded border border-slate-300 bg-white p-1 hover:bg-slate-100"
                  title="Đặt lại từ miệng thu"
                >
                  <RotateCcw size={11} />
                </button>
              </div>
              <div className="flex items-center gap-1">
                {[0.1, 0.25, 0.5, 1].map((sp) => (
                  <button
                    key={sp}
                    onClick={() => setSlowMo(sp)}
                    className={`rounded border px-1.5 py-0.5 font-mono text-[8.5px] ${
                      slowMo === sp
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-300 bg-white text-slate-600'
                    }`}
                  >
                    {sp}×
                  </button>
                ))}
              </div>
            </div>

            {/* Ball diameter & Phase controls */}
            <div className="grid grid-cols-2 gap-2 rounded border border-slate-200 bg-white p-2">
              <div>
                <div className="mb-1 text-[9px] font-semibold text-slate-600">Đường kính bóng</div>
                <div className="flex gap-1">
                  {M3_TEST_DIAMETERS.map((d) => (
                    <button
                      key={d}
                      onClick={() => setBallDia(d)}
                      className={`flex-1 rounded border py-0.5 font-mono text-[9px] font-semibold ${
                        ballDia === d
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      {d.toFixed(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[9px] font-semibold text-slate-600">
                  <span>Pha cánh đầu</span>
                  <span className="font-mono">{phaseMm.toFixed(0)} mm</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={122}
                  step={2}
                  value={phaseMm}
                  onChange={(e) => setPhaseMm(Number(e.target.value))}
                  className="w-full accent-slate-800"
                />
              </div>
            </div>

            {/* Live telemetry / contact states */}
            <div className="rounded border border-slate-200 bg-white p-2 font-mono text-[9px]">
              <div className="grid grid-cols-3 gap-1 text-slate-700">
                <div>t: <b>{hud.t.toFixed(2)}s</b></div>
                <div>Z: <b>{hud.z.toFixed(1)}</b></div>
                <div>Y: <b>{hud.y.toFixed(1)}</b></div>
                <div>vZ: <b>{hud.vz.toFixed(0)}</b></div>
                <div>vY: <b>{hud.vy.toFixed(0)}</b></div>
                <div>Xuyên max: <b className={hud.maxPenMm > 2.2 ? 'text-rose-600' : ''}>{hud.maxPenMm.toFixed(2)}mm</b></div>
              </div>
              <div className="mt-1.5 border-t border-slate-100 pt-1 text-[8.5px] text-slate-600">
                <b>Tiếp xúc hiện tại:</b>{' '}
                {uniqueContactIds.length > 0 ? uniqueContactIds.join(', ') : 'Đang bay tự do / không chạm'}
              </div>
              {hud.outcomeReason && (
                <div className="mt-1 text-[8.5px] font-sans text-slate-700">
                  <b>Kết luận lượt chạy:</b> {hud.outcomeReason}
                </div>
              )}
              {hud.variant === 'improved' && hud.rollers.length === 2 && (
                <div className="mt-1.5 border-t border-slate-100 pt-1 text-[8.2px] text-slate-700">
                  <div>
                    <b>Cân bằng nối tiếp (KHÔNG cộng):</b> PET={(((hud.petAngleRad ?? 0) * 180) / Math.PI).toFixed(1)}°
                  </div>
                  <div>
                    Ø60: W={(hud.rollers[0].gravityN ?? 0).toFixed(2)} đai↓={(hud.rollers[0].beltDownN ?? 0).toFixed(2)} lx={(hud.rollers[0].springN ?? 0).toFixed(2)} ⇒ mút={(hud.rollers[0].foamN ?? 0).toFixed(2)}N (|Δ|={(hud.rollers[0].balanceErrorN ?? 0).toFixed(4)})
                  </div>
                  <div>
                    Ø32: W={(hud.rollers[1].gravityN ?? 0).toFixed(2)} đai↓={(hud.rollers[1].beltDownN ?? 0).toFixed(2)} lx={(hud.rollers[1].springN ?? 0).toFixed(2)} ⇒ mút={(hud.rollers[1].foamN ?? 0).toFixed(2)}N (|Δ|={(hud.rollers[1].balanceErrorN ?? 0).toFixed(4)})
                  </div>
                </div>
              )}
            </div>

            <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[9px] text-amber-900">
              <b>Lưu ý mô hình:</b> {geom.shortNote} Khác hoàn toàn hoạt cảnh 9 bóng (chỉ minh họa quỹ đạo),
              bài thử này thả bóng tự do với trọng lực &amp; ma sát thật — bóng sẽ đứng lại hoặc rơi nếu thiết kế hụt lực.
            </div>
          </div>
        )}

        {tab === 'matrix' && (
          <div className="flex flex-col gap-2">
            <div className="rounded border border-slate-200 bg-white p-2">
              <div className="flex items-center justify-between text-[10px] font-semibold">
                <span>{geom.name} · {m3Rpm} rpm</span>
                <span className={sweep.reachedU === sweep.totalRuns ? 'text-emerald-700' : 'text-rose-700'}>
                  Đạt U: {sweep.reachedU}/{sweep.totalRuns}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-5 gap-1 text-center font-mono text-[8.5px]">
                <div className="rounded bg-emerald-50 p-1 text-emerald-800">Sang U<br /><b>{sweep.reachedU}</b></div>
                <div className="rounded bg-rose-50 p-1 text-rose-800">Kẹt thu<br /><b>{sweep.stalledIntake}</b></div>
                <div className="rounded bg-amber-50 p-1 text-amber-800">Lăn ra<br /><b>{sweep.rolledBack}</b></div>
                <div className="rounded bg-rose-50 p-1 text-rose-800">Rơi khe<br /><b>{sweep.droppedGap}</b></div>
                <div className="rounded bg-amber-50 p-1 text-amber-800">Quá giờ<br /><b>{sweep.timeout}</b></div>
              </div>
            </div>

            <div className="overflow-x-auto rounded border border-slate-200 bg-white">
              <table className="w-full border-collapse text-[8.5px]">
                <thead>
                  <tr className="bg-slate-100 text-left font-semibold text-slate-700">
                    <th className="border-b border-slate-200 px-1.5 py-1">Ø</th>
                    <th className="border-b border-slate-200 px-1.5 py-1">Pha</th>
                    <th className="border-b border-slate-200 px-1.5 py-1">Kết quả</th>
                    <th className="border-b border-slate-200 px-1.5 py-1 text-right">t(s)</th>
                    <th className="border-b border-slate-200 px-1.5 py-1 text-right">Y max</th>
                    <th className="border-b border-slate-200 px-1.5 py-1 text-right">Xuyên</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {sweep.cases.map((c, idx) => {
                    const meta = OUTCOME_META[c.outcome];
                    return (
                      <tr
                        key={idx}
                        onClick={() => {
                          setBallDia(c.ballDiameterMm);
                          setPhaseMm(c.phaseMm);
                          setTab('sim');
                        }}
                        className="cursor-pointer border-b border-slate-100 hover:bg-slate-50"
                        title="Bấm để xem lại ca này trên mặt cắt 2D"
                      >
                        <td className="px-1.5 py-0.5">{c.ballDiameterMm.toFixed(1)}</td>
                        <td className="px-1.5 py-0.5">{c.phaseMm.toFixed(0)}</td>
                        <td className="px-1.5 py-0.5">
                          <span className={`rounded border px-1 py-0 text-[8px] font-sans font-semibold ${meta.cls}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-1.5 py-0.5 text-right">{c.timeS.toFixed(2)}</td>
                        <td className="px-1.5 py-0.5 text-right">{c.maxY.toFixed(0)}</td>
                        <td className="px-1.5 py-0.5 text-right">{c.maxPenMm.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="text-[8.5px] text-slate-500">
              * Bấm vào bất kỳ dòng nào để mở lại đúng Ø bóng và pha cánh đó trong tab Mặt cắt 2D.
              * Với bản Cải tiến, tốc độ <b>60 rpm</b> vẫn dừng ở dốc thu (0/48 ở 16 pha) — chỉ ổn định từ <b>≥90 rpm</b> giả định.
            </div>
          </div>
        )}

        {tab === 'spec' && (
          <div className="flex flex-col gap-2">
            <div className="rounded border border-slate-200 bg-white p-2">
              <div className="mb-1.5 text-[10px] font-semibold">Kích thước chính · {geom.name}</div>
              <div className="space-y-1">
                {geom.dimensions.map((d, i) => (
                  <div key={i} className="flex items-start justify-between gap-2 border-b border-slate-100 pb-1 last:border-none">
                    <div>
                      <div className="font-semibold text-slate-800">{d.label}</div>
                      {d.note && <div className="text-[8.5px] text-slate-500">{d.note}</div>}
                    </div>
                    <div className="shrink-0 font-mono text-[9px] font-semibold text-slate-900">{d.value}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded border border-amber-200 bg-amber-50 p-2">
              <div className="mb-1 text-[10px] font-semibold text-amber-900">
                Giới hạn trung thực &amp; điểm chưa chứng minh
              </div>
              <ul className="list-disc space-y-1 pl-4 text-[9px] text-amber-950">
                {geom.limitations.map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
