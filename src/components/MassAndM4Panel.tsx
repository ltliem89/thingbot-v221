import { useState } from 'react';
import { AlertTriangle, Lock, X } from 'lucide-react';
import {
  computeF1MassAndM4,
  type BomSource,
  type F1M4GearConfig,
  type MassAndM4Inputs,
} from '../domain/f1MassAndWinch';

interface MassAndM4PanelProps {
  inputs: MassAndM4Inputs;
  lightweightFrame: boolean;
  isolateWinch: boolean;
  onChange: (next: MassAndM4Inputs) => void;
  onM4GearConfigChange?: (next: F1M4GearConfig) => void;
  onToggleLightweightFrame: (enabled: boolean) => void;
  onFocusChassis: () => void;
  onToggleIsolateWinch: () => void;
  onClose: () => void;
}

type PanelTab = 'mass' | 'frame' | 'm4';

function SourceTag({ source }: { source: BomSource }) {
  if (source === 'WEIGHED') {
    return <span className="rounded bg-emerald-100 px-1 font-mono text-[8.5px] font-semibold text-emerald-800">CÂN</span>;
  }
  if (source === 'USER') {
    return <span className="rounded bg-indigo-100 px-1 font-mono text-[8.5px] font-semibold text-indigo-800">NGƯỜI DÙNG</span>;
  }
  if (source === 'CALC') {
    return <span className="rounded bg-sky-100 px-1 font-mono text-[8.5px] font-semibold text-sky-800">V·ρ</span>;
  }
  return <span className="rounded bg-amber-100 px-1 font-mono text-[8.5px] font-semibold text-amber-800">EST</span>;
}

export function MassAndM4Panel({
  inputs,
  lightweightFrame,
  isolateWinch,
  onChange,
  onM4GearConfigChange,
  onToggleLightweightFrame,
  onFocusChassis,
  onToggleIsolateWinch,
  onClose,
}: MassAndM4PanelProps) {
  const [tab, setTab] = useState<PanelTab>('mass');
  const rep = computeF1MassAndM4(inputs);
  const switchConfig = (cfg: F1M4GearConfig) => {
    if (onM4GearConfigChange) onM4GearConfigChange(cfg);
    else onChange({ ...inputs, m4GearConfig: cfg });
  };

  const setNum = <K extends keyof MassAndM4Inputs>(key: K, raw: string, fallback: number) => {
    const n = Number(raw);
    onChange({ ...inputs, [key]: Number.isFinite(n) ? n : fallback } as MassAndM4Inputs);
  };

  const setWeighed = (id: string, raw: string) => {
    const trimmed = raw.trim();
    const next = { ...inputs.weighedOverrideG };
    if (trimmed === '') {
      delete next[id];
    } else {
      const n = Number(trimmed);
      if (Number.isFinite(n) && n >= 0) next[id] = n;
    }
    onChange({ ...inputs, weighedOverrideG: next });
  };

  return (
    <div className="absolute top-2.5 right-2.5 bottom-[74px] z-30 flex w-[400px] max-w-[calc(100vw-20px)] flex-col rounded-lg border border-slate-300 bg-[#F8FAFC]/98 text-[10px] text-[#0F172A] shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
        <div>
          <div className="text-[11.5px] font-semibold">
            Khối lượng &amp; Tời M4 · [{rep.m4.activeConfig}]
          </div>
          <div className="text-[9px] text-slate-500">
            MG996R 60g×3 · MG90S 14g×2 · Chồng cột 130 mm · Cáp 2:1 thật
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
          aria-label="Đóng bảng khối lượng và M4"
        >
          <X size={14} />
        </button>
      </div>

      {/* Sub-tabs & quick camera */}
      <div className="flex items-center justify-between gap-1 border-b border-slate-200 bg-white px-2 py-1.5">
        <div className="flex items-center gap-1">
          {(
            [
              ['mass', 'BOM & CoG'],
              ['frame', 'Khung nhẹ'],
              ['m4', 'Tời M4'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                tab === id
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <div className="flex overflow-hidden rounded border border-slate-300" title="Đổi cấu hình bánh răng tời M4 (B mặc định / A đối chứng)">
            {(['B', 'A'] as const).map((cfg) => (
              <button
                key={cfg}
                onClick={() => switchConfig(cfg)}
                className={`px-1.5 py-0.5 text-[9.5px] font-bold ${
                  rep.m4.activeConfig === cfg
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cfg}
              </button>
            ))}
          </div>
          <button
            onClick={onFocusChassis}
            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[9.5px] font-medium text-slate-700 hover:bg-slate-100"
          >
            Khung
          </button>
          <button
            onClick={onToggleIsolateWinch}
            className={`rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${
              isolateWinch
                ? 'border-amber-600 bg-amber-100 text-amber-950'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {isolateWinch ? 'Hiện xe' : 'Soi tời'}
          </button>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-2 tabular-nums">
        {/* Global KPI strip — Mixed realistic mass put FIRST to avoid confusion with sparse BOM! */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="rounded border border-teal-400 bg-teal-50/90 p-1.5">
            <div className="text-[8.2px] font-semibold text-teal-900">Hỗn hợp +{inputs.ballCount} bóng</div>
            <div className="font-mono text-[11px] font-bold text-teal-950">
              {rep.mass.mixedScenarioLoadedG.toFixed(1)} g
            </div>
            <div className={`font-mono text-[8.2px] font-semibold ${rep.mass.marginMixedScenarioG >= 0 ? 'text-emerald-800' : 'text-red-700'}`}>
              {rep.mass.marginMixedScenarioG >= 0 ? `Dư +${rep.mass.marginMixedScenarioG.toFixed(1)}` : `VƯỢT ${Math.abs(rep.mass.marginMixedScenarioG).toFixed(1)}`} g / {inputs.ruleMaxMassG}
            </div>
          </div>
          <div className="rounded border border-slate-200 bg-white p-1.5">
            <div className="text-[8.2px] text-slate-500">BOM thưa (khô → +{inputs.ballCount})</div>
            <div className="font-mono text-[9.8px] font-bold">
              {rep.mass.dryAfterG.toFixed(1)} → {rep.mass.loadedAfterG.toFixed(1)}
            </div>
            <div className="font-mono text-[8px] text-slate-500">
              Khô hỗn hợp {rep.mass.mixedScenarioDryG.toFixed(1)} g
            </div>
          </div>
          <div className="rounded border border-slate-200 bg-white p-1.5">
            <div className="text-[8.2px] text-slate-500">CoG sau (+{inputs.ballCount} bóng)</div>
            <div className="font-mono text-[9.5px] font-semibold">X {rep.mass.cogLoadedAfterMm[0]}</div>
            <div className="font-mono text-[8.8px] text-slate-700">
              Y {rep.mass.cogLoadedAfterMm[1]} · Z {rep.mass.cogLoadedAfterMm[2]}
            </div>
          </div>
        </div>

        {/* Separate delta breakdown */}
        <div className="grid grid-cols-2 gap-1.5 text-[9px]">
          <div className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-950">
            Chỉ khoét khung: <b className="font-mono">{rep.mass.deltaFrameCutoutsG.toFixed(1)} g</b>
          </div>
          <div className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-amber-950">
            Cột dài + tời/trục/vít: <b className="font-mono">{rep.mass.deltaWinchAndMastG > 0 ? '+' : ''}{rep.mass.deltaWinchAndMastG.toFixed(1)} g</b>
          </div>
        </div>

        {/* Honest uncertainty bounds — RSS vs Mixed vs Linear vs Solid print */}
        <section className="rounded border border-slate-300 bg-white p-2 text-[9px]">
          <div className="mb-1 font-semibold text-slate-800">Biên sai số &amp; kịch bản FDM (so {inputs.ruleMaxMassG} g)</div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
            <div>Sai số ngẫu nhiên (RSS):</div>
            <div className="text-right font-mono">±{rep.mass.tolRssG.toFixed(1)} g <span className="text-slate-400">(không phải max)</span></div>
            <div>Hỗn hợp (tấm mỏng đặc, khối lớn thưa):</div>
            <div className="text-right font-mono font-semibold">
              {rep.mass.mixedScenarioLoadedG.toFixed(0)} g
              <span className={rep.mass.marginMixedScenarioG >= 0 ? ' text-emerald-700' : ' text-red-700'}>
                {' '}({rep.mass.marginMixedScenarioG >= 0 ? `dư ${rep.mass.marginMixedScenarioG.toFixed(0)}` : `VƯỢT ${Math.abs(rep.mass.marginMixedScenarioG).toFixed(0)}`} g)
              </span>
            </div>
            <div>Biên cộng tuyến tính (∑tol):</div>
            <div className="text-right font-mono font-semibold">
              ±{rep.mass.tolLinearG.toFixed(1)} g → max {(rep.mass.loadedAfterG + rep.mass.tolLinearG).toFixed(0)} g
              <span className={rep.mass.marginLinearWorstG >= 0 ? ' text-emerald-700' : ' text-red-700'}>
                {' '}(dư {rep.mass.marginLinearWorstG.toFixed(0)} g)
              </span>
            </div>
            <div>Kịch bản in đặc 100% toàn bộ:</div>
            <div className="text-right font-mono font-semibold">
              {rep.mass.solidScenarioLoadedG.toFixed(0)} g
              <span className={rep.mass.marginSolidScenarioG >= 0 ? ' text-emerald-700' : ' text-red-700'}>
                {' '}({rep.mass.marginSolidScenarioG >= 0 ? `dư ${rep.mass.marginSolidScenarioG.toFixed(0)}` : `VƯỢT ${Math.abs(rep.mass.marginSolidScenarioG).toFixed(0)}`} g)
              </span>
            </div>
          </div>
        </section>

        {/* Before / After 3D frame toggle */}
        <div className="flex items-center justify-between rounded border border-slate-200 bg-white px-2 py-1.5">
          <span className="text-[9.5px] font-medium text-slate-700">Mesh khung 3D đang hiển thị:</span>
          <div className="flex overflow-hidden rounded border border-slate-300">
            <button
              onClick={() => onToggleLightweightFrame(false)}
              className={`px-2 py-0.5 text-[9.5px] font-semibold ${
                !lightweightFrame ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              Trước (đặc)
            </button>
            <button
              onClick={() => onToggleLightweightFrame(true)}
              className={`px-2 py-0.5 text-[9.5px] font-semibold ${
                lightweightFrame ? 'bg-[#0F766E] text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              Sau (khung nhẹ)
            </button>
          </div>
        </div>

        {/* TAB 1: BOM & CoG */}
        {tab === 'mass' && (
          <>
            <section className="rounded border border-slate-200 bg-white p-2">
              <div className="mb-1.5 font-semibold text-slate-800">Mật độ FDM giả định (chỉnh được)</div>
              <div className="grid grid-cols-3 gap-1.5">
                <label className="block">
                  <span className="text-[8.5px] text-slate-500">ρ nhựa (g/cm³)</span>
                  <input
                    type="number"
                    step="0.02"
                    min="0.9"
                    max="1.6"
                    value={inputs.filamentDensityGcm3}
                    onChange={(e) => setNum('filamentDensityGcm3', e.target.value, 1.24)}
                    className="mt-0.5 w-full rounded border border-slate-300 px-1 py-0.5 font-mono text-[10px]"
                  />
                </label>
                <label className="block">
                  <span className="text-[8.5px] text-slate-500">Hệ số đầy</span>
                  <input
                    type="number"
                    step="0.02"
                    min="0.25"
                    max="1.0"
                    value={inputs.printFillFactor}
                    onChange={(e) => setNum('printFillFactor', e.target.value, 0.52)}
                    className="mt-0.5 w-full rounded border border-slate-300 px-1 py-0.5 font-mono text-[10px]"
                  />
                </label>
                <label className="flex flex-col justify-between">
                  <span className="text-[8.5px] text-slate-500">Vỏ PC 2 tấm</span>
                  <input
                    type="checkbox"
                    checked={inputs.includeShell}
                    onChange={(e) => onChange({ ...inputs, includeShell: e.target.checked })}
                    className="mt-1 h-4 w-4 accent-[#1D4ED8]"
                  />
                </label>
              </div>
              <div className="mt-1 text-[9px] text-slate-600">
                ρ hiệu dụng = <b className="font-mono">{rep.mass.effPrintDensityGcm3.toFixed(3)} g/cm³</b> ·
                Cân thật: <b className="font-mono">{rep.mass.weighedCount}/{rep.mass.totalItems}</b> dòng (trống = chưa cân).
              </div>
            </section>

            <section className="rounded border border-slate-200 bg-white p-2">
              <div className="mb-1 font-semibold text-slate-800">Tổng hợp theo nhóm (Trước → Sau)</div>
              <table className="w-full text-[9.5px]">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-0.5">Nhóm</th>
                    <th className="py-0.5 text-right">Trước</th>
                    <th className="py-0.5 text-right">Sau</th>
                    <th className="py-0.5 text-right">Δg</th>
                  </tr>
                </thead>
                <tbody>
                  {rep.mass.groups.map((g) => (
                    <tr key={g.group} className="border-b border-slate-100 last:border-0">
                      <td className="py-0.5 pr-1 text-slate-700">{g.group}</td>
                      <td className="py-0.5 text-right font-mono">{g.massBeforeG.toFixed(1)}</td>
                      <td className="py-0.5 text-right font-mono font-semibold">{g.massAfterG.toFixed(1)}</td>
                      <td className={`py-0.5 text-right font-mono ${g.deltaG < 0 ? 'text-emerald-700' : g.deltaG > 0 ? 'text-amber-700' : 'text-slate-400'}`}>
                        {g.deltaG > 0 ? '+' : ''}{g.deltaG.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="rounded border border-slate-200 bg-white p-2">
              <div className="mb-1 font-semibold text-slate-800">BOM chi tiết &amp; nhập cân thật (g)</div>
              <div className="space-y-1.5">
                {rep.mass.items.map((item) => (
                  <div key={item.id} className="rounded border border-slate-100 bg-slate-50 px-1.5 py-1">
                    <div className="flex items-start justify-between gap-1">
                      <div className="leading-tight">
                        <SourceTag source={item.source} />{' '}
                        <span className="font-medium text-slate-800">{item.name}</span>
                      </div>
                      <div className="shrink-0 font-mono text-[9.5px] font-semibold">
                        {item.massAfterG.toFixed(1)} g
                      </div>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-1 text-[8.5px] text-slate-500">
                      <span className="truncate">{item.note} (±{item.tolG} g)</span>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        placeholder="cân g"
                        value={inputs.weighedOverrideG[item.id] ?? ''}
                        onChange={(e) => setWeighed(item.id, e.target.value)}
                        className="w-[54px] shrink-0 rounded border border-dashed border-amber-400 bg-white px-1 py-0 font-mono text-[9px] text-slate-900"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {/* TAB 2: Lightened frame */}
        {tab === 'frame' && (
          <>
            <section className="rounded border border-slate-200 bg-white p-2">
              <div className="mb-1 font-semibold text-slate-800">Tiết diện yếu nhất dầm biên (Trước vs Sau)</div>
              <div className="mb-1.5 text-[9px] text-slate-500">{rep.frame.label}</div>
              <table className="w-full text-[9.5px]">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-0.5">Chỉ tiêu</th>
                    <th className="py-0.5 text-right">Trước</th>
                    <th className="py-0.5 text-right">Sau</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-100">
                    <td className="py-0.5">I_net 1 dầm (mm⁴)</td>
                    <td className="text-right font-mono">{rep.frame.iRailBeforeMm4.toLocaleString()}</td>
                    <td className="text-right font-mono font-semibold">{rep.frame.iRailAfterMm4.toLocaleString()} ({rep.frame.stiffnessRatioPct}%)</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-0.5">Ứng suất uốn σ_b (MPa)</td>
                    <td className="text-right font-mono">{rep.frame.sigmaRailBeforeMPa}</td>
                    <td className="text-right font-mono font-semibold">{rep.frame.sigmaRailAfterMPa}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-0.5">Độ võng giữa nhịp (mm)</td>
                    <td className="text-right font-mono">{rep.frame.deflectionBeforeMm}</td>
                    <td className="text-right font-mono font-semibold">{rep.frame.deflectionAfterMm}</td>
                  </tr>
                  <tr className="border-b border-slate-100">
                    <td className="py-0.5">Mô-men lệch chân cột (50 mm)</td>
                    <td className="text-right font-mono" colSpan={2}>{rep.frame.mastEccMomentNm} N·m (σ≈{rep.frame.mastRootStressMPa} MPa)</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Lực hướng kính gối tời (danh nghĩa)</td>
                    <td className="text-right font-mono" colSpan={2}>{rep.frame.winchPostRadialLoadN} N/gối ({rep.frame.winchPostStressMPa} MPa)</td>
                  </tr>
                </tbody>
              </table>
            </section>

            <section className="rounded border border-amber-200 bg-amber-50 p-2 text-[9px] text-amber-950">
              <div className="mb-1 font-semibold">Giả thiết dị hướng FDM (chưa thử phá hủy)</div>
              <ul className="list-disc space-y-0.5 pl-4">
                {rep.frame.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </section>
          </>
        )}

        {/* TAB 3: M4 Two-Stage Winch */}
        {tab === 'm4' && (
          <>
            {/* Climb interlock banner */}
            <section className="rounded border border-red-300 bg-red-50 p-2 text-red-950">
              <div className="flex items-center gap-1 font-semibold">
                <Lock size={12} /> KHÓA LEO: {rep.m4.climbInterlock.status}
              </div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[9px]">
                {rep.m4.climbInterlock.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>

            {/* Mast overlap FIXED */}
            <section className={`rounded border p-2 text-[9px] ${rep.m4.mastOverlap.pass120mm ? 'border-emerald-300 bg-emerald-50 text-emerald-950' : 'border-red-300 bg-red-50 text-red-950'}`}>
              <div className="font-semibold">
                Chồng ống cột trên mesh 610 ở +{rep.m4.mastOverlap.strokeMm} mm:{' '}
                <span className="font-mono">{rep.m4.mastOverlap.remainingOverlapMm} mm</span>{' '}
                (≥ {rep.m4.mastOverlap.minRequiredOverlapMm} mm)
              </div>
              <div className="mt-0.5 font-mono text-[8.5px]">
                Ngoài [{rep.m4.mastOverlap.outerTubeRangeMm.join('..')}] (400 mm) · Trong [{rep.m4.mastOverlap.innerTubeAtZeroMm.join('..')}] (410 mm) · Ban đầu {rep.m4.mastOverlap.initialOverlapMm} mm
              </div>
              <div className="mt-0.5">{rep.m4.mastOverlap.fixNote}</div>
              <div className="mt-0.5 text-[8.5px]">
                Khe puly móc ↔ neo chết ở +{rep.m4.mastOverlap.strokeMm} mm: <b className="font-mono">{rep.m4.mastOverlap.hookPulleyClearAtFullMm} mm</b> · Đáy cột ↔ bệ: <b className="font-mono">+{rep.m4.mastOverlap.bottomClearToPadMm} mm</b>.
              </div>
            </section>

            {/* Distinguish extend vs climb 2:1 */}
            <section className="rounded border border-sky-200 bg-sky-50 p-2 text-[8.8px] text-sky-950">
              <div className="font-semibold">Nguyên lý cáp lợi lực 2:1 thật</div>
              <div className="mt-0.5">• {rep.m4.climbPhasesNote.extendPhase}</div>
              <div className="mt-0.5">• {rep.m4.climbPhasesNote.climbPhase}</div>
            </section>

            {/* A vs B direct comparison */}
            <section className="rounded border border-teal-300 bg-teal-50/70 p-2 text-[8.8px] text-slate-900">
              <div className="mb-1 flex items-center justify-between font-semibold text-teal-950">
                <span>So sánh trực tiếp M4: Cấu hình B (mặc định) vs A</span>
                <span className="font-mono text-[8px] text-teal-800">Khe dọc +{rep.m4.axialGapBetweenStagesMm} mm</span>
              </div>
              <table className="w-full text-[8.2px]">
                <thead>
                  <tr className="border-b border-teal-200 text-left text-slate-600">
                    <th className="py-0.5">Bản / Cấp 1</th>
                    <th className="py-0.5 text-right">C1/OD</th>
                    <th className="py-0.5 text-right">ε₁/ε₂</th>
                    <th className="py-0.5 text-right">Răng</th>
                    <th className="py-0.5 text-right">Hỗn hợp +9 (dư)</th>
                  </tr>
                </thead>
                <tbody>
                  {rep.m4.abComparison.map((row) => (
                    <tr
                      key={row.config}
                      onClick={() => switchConfig(row.config)}
                      className={`cursor-pointer border-b border-teal-100 last:border-0 ${
                        rep.m4.activeConfig === row.config ? 'bg-teal-100/90 font-semibold' : 'hover:bg-white/70'
                      }`}
                    >
                      <td className="py-0.5 pr-1">
                        <div>{row.label}</div>
                        <div className="text-[7.8px] text-slate-600">{row.stage1Text}</div>
                      </td>
                      <td className="text-right font-mono">{row.c1Mm}/Ø{row.maxOdMm}</td>
                      <td className="text-right font-mono">{row.eps1}/{row.eps2}</td>
                      <td className="text-right font-mono">{row.gearTrainMassG}g</td>
                      <td className={`text-right font-mono ${row.marginMixedG >= 0 ? 'text-emerald-800' : 'text-red-700'}`}>
                        {row.mixedLoadedG.toFixed(0)} ({row.marginMixedG >= 0 ? `+${row.marginMixedG.toFixed(0)}` : row.marginMixedG.toFixed(0)})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-1 font-mono text-[8px] text-slate-600">
                Trục đang dùng: tang ({rep.m4.shaftCoords.drumYZ.join(', ')}) · giữa ({rep.m4.shaftCoords.midYZ.join(', ')}) · motor ({rep.m4.shaftCoords.motorYZ.join(', ')}) mm
              </div>
            </section>

            {/* Mandatory honest warnings: 16T undercut, 32DP != m0.8, 11188 */}
            <section className="rounded border border-amber-300 bg-amber-50 p-2 text-[8.5px] text-amber-950">
              <div className="mb-0.5 flex items-center gap-1 font-semibold">
                <AlertTriangle size={11} className="text-amber-700" /> Cảnh báo kỹ thuật bắt buộc
              </div>
              <ul className="list-disc space-y-0.5 pl-4">
                {rep.m4.mandatoryWarnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </section>

            {/* Mandatory design check case: 2.4 kg, a=0.5, R18, 2:1, eta=0.7, i=8 => 0.079534 Nm */}
            <section className="rounded border border-indigo-200 bg-indigo-50 p-2 text-[9px] text-indigo-950">
              <div className="font-semibold">{rep.m4.designCase24R18.label}</div>
              <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[8.6px]">
                <div>F_động / nhánh:</div><div className="text-right">{rep.m4.designCase24R18.fDynN} / {rep.m4.designCase24R18.branchDynN} N</div>
                <div>T_tang_động / T_TT_động:</div><div className="text-right">{rep.m4.designCase24R18.drumDynNm} / {rep.m4.designCase24R18.ttDynNm} N·m</div>
                <div className="font-bold">T_TT thiết kế (ĐÃ gồm SF2):</div><div className="text-right font-bold">{rep.m4.designCase24R18.ttDynWithSF2Nm.toFixed(6)} N·m</div>
                <div>Lực động trước SF2 (Ft1/Ft2):</div><div className="text-right">{rep.m4.designCase24R18.toothFtStage1N} / {rep.m4.designCase24R18.toothFtStage2N} N</div>
                <div>v leo (@ 90 RPM TT) / t_260:</div><div className="text-right">{rep.m4.designCase24R18.climbSpeedMmS} mm/s / {rep.m4.designCase24R18.time260Sec} s</div>
                <div>Dây cắt đủ R18 (gồm đường đầu):</div><div className="text-right font-semibold">{rep.m4.designCase24R18.minCutCableMm} mm</div>
              </div>
              <div className="mt-1 text-[8px] text-indigo-800">{rep.m4.designCase24R18.oldStrokeOnlyNote}</div>
            </section>

            {/* NEW: Loss-allocation sensitivity Lewis strength check at EXACT T_tt_SF2 = 0.079534 Nm (NO double SF2!) */}
            <section className="rounded border-2 border-red-400 bg-white p-2 text-[8.4px] text-slate-900">
              <div className="mb-1 flex items-start gap-1 font-semibold text-red-900">
                <AlertTriangle size={12} className="mt-0.5 shrink-0 text-red-600" />
                <span>
                  Bền Lewis ca 2,4 kg · a=0,5 · R18 · SF2 [{rep.m4.activeConfig}] (T_TT = {rep.m4.designCase24R18.ttDynWithSF2Nm.toFixed(6)} N·m — KHÔNG nhân SF2 lần 2!)
                </span>
              </div>
              <div className="mb-1.5 rounded border border-red-300 bg-red-50 px-1.5 py-1 text-[8.2px] text-red-950">
                <b>CẢNH BÁO POM 48T cấp 2 — ca (ii):</b>{' '}
                <span className="font-mono font-bold">
                  {rep.m4.designCase24R18.lossSensitivityCases[1].pom48Stage2SigmaB6MPa.toFixed(2)} MPa
                </span>{' '}
                <b>VƯỢT</b> ngưỡng giả định <b>15,00 MPa</b>! Toán học{' '}
                <span className="font-mono font-semibold">
                  b_min = {rep.m4.designCase24R18.lossSensitivityCases[1].pom48Stage2BMinMm.toFixed(2)} mm
                </span>{' '}
                · Nếu <b>b=8 mm</b> →{' '}
                <span className="font-mono font-semibold">
                  {rep.m4.designCase24R18.lossSensitivityCases[1].pom48Stage2SigmaB8MPa.toFixed(2)} MPa
                </span>{' '}
                (chỉ nghiên cứu, cần bố trí lại — <b>không đổi bản B</b>).
              </div>
              <div className="space-y-1.5">
                {rep.m4.designCase24R18.lossSensitivityCases.map((lc) => (
                  <div key={lc.id} className="rounded border border-slate-200 bg-slate-50 p-1.5">
                    <div className="mb-0.5 font-semibold text-slate-800">{lc.label}</div>
                    <div className="mb-1 font-mono text-[7.8px] text-slate-600">
                      Ft1 = {lc.ft1DesignN.toFixed(2)} N · Ft2 = {lc.ft2DesignN.toFixed(2)} N · Y = 0,484 − 2,87/z · m=0,8 · b=6 mm
                    </div>
                    <table className="w-full text-[7.9px]">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-slate-500">
                          <th className="py-0.5">Bánh / z</th>
                          <th className="py-0.5 text-right">Y</th>
                          <th className="py-0.5 text-right">σ (b=6)</th>
                          <th className="py-0.5 text-right">σ (b=8)*</th>
                          <th className="py-0.5 text-right">b_min</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lc.rows.map((r) => (
                          <tr
                            key={`${lc.id}_${r.role}`}
                            className={`border-b border-slate-100 last:border-0 font-mono ${
                              r.exceedsAssumed ? 'bg-red-100/80 font-bold text-red-900' : ''
                            }`}
                          >
                            <td className="py-0.5 font-sans">
                              {r.role} {r.teeth}T {r.materialCode === 'STEEL' ? 'Thép' : 'POM'}
                            </td>
                            <td className="text-right">{r.lewisYFormula.toFixed(3)}</td>
                            <td className="text-right">
                              {r.sigmaAtB6MPa.toFixed(2)}/{r.assumedAllowableMPa}
                            </td>
                            <td className="text-right">{r.sigmaAtB8MPa.toFixed(2)}</td>
                            <td className="text-right">{r.bMinMathMm.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
              <div className="mt-1 text-[7.8px] text-slate-500">
                *Cột b=8 mm chỉ dùng nghiên cứu (tăng chiều rộng cần dịch trục/má gá, KHÔNG sửa mesh B hiện tại). Không dùng để duyệt tải khi chưa đo.
              </div>
            </section>

            {/* Inputs */}
            <section className="rounded border border-slate-200 bg-white p-2">
              <div className="grid grid-cols-3 gap-1.5">
                <label className="block">
                  <span className="text-[8.5px] text-slate-500">RPM trục TT</span>
                  <input
                    type="number"
                    step="10"
                    min="20"
                    max="250"
                    value={inputs.m4Rpm}
                    onChange={(e) => setNum('m4Rpm', e.target.value, 90)}
                    className="mt-0.5 w-full rounded border border-slate-300 px-1 py-0.5 font-mono text-[10px]"
                  />
                </label>
                <label className="block">
                  <span className="text-[8.5px] text-slate-500">a leo (m/s²)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="3"
                    value={inputs.m4AccelMS2}
                    onChange={(e) => setNum('m4AccelMS2', e.target.value, 0.5)}
                    className="mt-0.5 w-full rounded border border-slate-300 px-1 py-0.5 font-mono text-[10px]"
                  />
                </label>
                <label className="block">
                  <span className="text-[8.5px] text-slate-500">TT M4 đo (kgf·cm)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="để trống"
                    value={inputs.measuredM4KgfCm ?? ''}
                    onChange={(e) => {
                      const t = e.target.value.trim();
                      onChange({ ...inputs, measuredM4KgfCm: t === '' ? null : Number(t) });
                    }}
                    className="mt-0.5 w-full rounded border border-dashed border-amber-400 px-1 py-0.5 font-mono text-[10px]"
                  />
                </label>
              </div>
            </section>

            {/* 4 / 6 / 8:1 comparison */}
            <section className="rounded border border-slate-200 bg-white p-2">
              <div className="mb-1 font-semibold text-slate-800">So sánh 2 cấp m=0.8 α=20° (SF2 nhân tải ĐỘNG)</div>
              <table className="w-full text-[9px]">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-0.5">Tỷ số / Răng</th>
                    <th className="py-0.5 text-right">OD max</th>
                    <th className="py-0.5 text-right">TTđộng×2</th>
                    <th className="py-0.5 text-right">t (s)</th>
                    <th className="py-0.5 text-right">So đo</th>
                  </tr>
                </thead>
                <tbody>
                  {rep.m4.options.map((opt) => (
                    <tr
                      key={opt.ratio}
                      onClick={() => onChange({ ...inputs, selectedM4Ratio: opt.ratio })}
                      className={`cursor-pointer border-b border-slate-100 last:border-0 ${
                        inputs.selectedM4Ratio === opt.ratio ? 'bg-blue-50 font-semibold' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-1 pr-1">
                        <div>
                          {opt.ratio}:1 {opt.recommended && <span className="rounded bg-[#0F766E] px-1 text-[8px] text-white">3D</span>}
                        </div>
                        <div className="font-mono text-[8px] text-slate-500">
                          {opt.stages[0].zDrive}→{opt.stages[0].zDriven} · {opt.stages[1].zDrive}→{opt.stages[1].zDriven}
                        </div>
                      </td>
                      <td className="text-right font-mono">Ø{opt.maxGearOdMm}</td>
                      <td className="text-right font-mono">{opt.ttDynWithSF2Nm.toFixed(4)}</td>
                      <td className="text-right font-mono">{opt.liftTimeSec}</td>
                      <td className={`text-right font-mono ${opt.measuredCompare.state === 'OK_MEASURED' ? 'text-emerald-700' : opt.measuredCompare.state === 'OVER_MEASURED' ? 'text-red-700' : 'text-slate-400'}`}>
                        {opt.measuredCompare.label}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Per-stage meshing check */}
            <section className="rounded border border-slate-200 bg-white p-2 text-[8.5px]">
              <div className="mb-1 font-semibold text-slate-800">
                Kiểm tra ăn khớp theo mặt phẳng [{rep.m4.activeConfig}] (khe dọc +{rep.m4.axialGapBetweenStagesMm} mm)
              </div>
              <table className="w-full text-[8.2px]">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-0.5">Cấp / X</th>
                    <th className="py-0.5 text-right">C / b</th>
                    <th className="py-0.5 text-right">ε_α</th>
                    <th className="py-0.5 text-right">Pha</th>
                    <th className="py-0.5 text-right">Hở đỉnh</th>
                  </tr>
                </thead>
                <tbody>
                  {rep.m4.selected.stages.map((st) => (
                    <tr key={st.stageName} className="border-b border-slate-100 last:border-0 font-mono">
                      <td className="py-0.5 font-sans">
                        <b>{st.stageName}</b> ({st.zDrive}→{st.zDriven}) · X={st.planeXMm}
                      </td>
                      <td className="text-right">{st.centerDistMm}/{st.faceWidthMm}</td>
                      <td className="text-right">{st.contactRatio}</td>
                      <td className="text-right">{st.phaseOffsetDeg}°</td>
                      <td className="text-right">+{st.tipRootClearMm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-1 text-[8px] text-slate-500">
                Rơ giả định: {rep.m4.selected.stages[0].backlashAssumedMm} · Đỉnh–chân 0,25·m = 0,20 mm · Pha 180°/z_bị_dẫn canh đỉnh vào rãnh.
              </div>
            </section>

            {/* Per-gear table (Steel/POM + hub + screw separated) + Lewis bending stress vs assumed allowable */}
            <section className="rounded border border-emerald-300 bg-white p-2">
              <div className="mb-1 flex items-center gap-1 font-semibold text-slate-900">
                <AlertTriangle size={11} className="text-amber-600" /> Tham khảo theo BOM thưa ({(rep.mass.loadedAfterG / 1000).toFixed(2)} kg · R{rep.m4.selected.rOuterEffMm}) [{rep.m4.activeConfig}]
              </div>
              <table className="w-full text-[8px]">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-0.5">Bánh / Vật liệu</th>
                    <th className="py-0.5 text-right">Vành+Moay+Vít</th>
                    <th className="py-0.5 text-right">σ_b (×2)</th>
                    <th className="py-0.5 text-right">Giới hạn*</th>
                    <th className="py-0.5 text-right">Lẹm</th>
                  </tr>
                </thead>
                <tbody>
                  {rep.m4.selected.gearSpecs.map((gs) => (
                    <tr key={gs.role} className="border-b border-slate-100 last:border-0">
                      <td className="py-0.5 pr-1">
                        <div>
                          <b>{gs.teeth}T</b>{' '}
                          <span className={gs.materialCode === 'STEEL' ? 'text-slate-700' : 'text-teal-700'}>
                            {gs.materialCode === 'STEEL' ? 'Thép' : 'POM'}
                          </span>{' '}
                          <span className="font-mono text-[7.6px] text-slate-400">X={gs.planeXMm}</span>
                        </div>
                        <div className="font-mono text-[7.4px] text-slate-500">
                          dp{gs.pitchDiaMm}/da{gs.outerDiaMm}/df{gs.rootDiaMm}
                        </div>
                      </td>
                      <td className="text-right font-mono">
                        <div>{gs.massG.toFixed(1)} g</div>
                        <div className="text-[7.2px] text-slate-400">
                          {gs.faceMassG.toFixed(1)}+{gs.hubMassG.toFixed(1)}+{gs.setScrewMassG.toFixed(1)}
                        </div>
                      </td>
                      <td className={`text-right font-mono ${gs.lewisStressSF2MPa > gs.assumedAllowableMPa ? 'text-amber-700 font-semibold' : ''}`}>
                        <div>{gs.lewisStressMPa}</div>
                        <div className="text-[7.2px]">({gs.lewisStressSF2MPa})</div>
                      </td>
                      <td className="text-right font-mono text-slate-600">{gs.assumedAllowableMPa}</td>
                      <td className={`text-right font-semibold ${gs.undercutRisk ? 'text-red-700' : 'text-emerald-700'}`}>
                        {gs.undercutRisk ? 'CÓ!' : 'Không'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-1 text-[8px] text-slate-600">
                Tổng 4 bánh (đã trừ lỗ Ø5, đã tách vít M3 khỏi mục Ốc vít): <b className="font-mono">{rep.m4.selected.gearTrainMassG} g</b>. *Giới hạn giả định: Thép ~140 MPa, POM ~15 MPa.
              </div>
            </section>

            {/* FULL 3D Cable Breakdown & Drum Wrap Check */}
            <section className="rounded border border-sky-300 bg-sky-50/70 p-2 text-[8.8px] text-slate-900">
              <div className="mb-1 font-semibold text-sky-950">
                Cắt dây thật từ tọa độ 3D (Tang R15, lòng 16 mm, {rep.m4.cableBreakdown.turnsPerLayer} vòng/lớp)
              </div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[8.4px]">
                <div>Đường treo tối thiểu (đỉnh):</div><div className="text-right">{rep.m4.cableBreakdown.minHangingPathMm} mm</div>
                <div>Ôm puly 180° (R{rep.m4.cableBreakdown.pulleyGrooveRadiusMm}):</div><div className="text-right">{rep.m4.cableBreakdown.pulleyWrap180Mm} mm</div>
                <div>Nhả hành trình 2:1 (ΔL):</div><div className="text-right">+{rep.m4.cableBreakdown.strokePayoutMm} mm</div>
                <div>Đường treo cực đại (đáy):</div><div className="text-right">{rep.m4.cableBreakdown.maxHangingPathMm} mm</div>
                <div>{rep.m4.cableBreakdown.deadTurnsCount} vòng chết giữ trên tang:</div><div className="text-right">+{rep.m4.cableBreakdown.deadTurnsCableMm} mm</div>
                <div>Đuôi neo chết + kẹp tang:</div><div className="text-right">+{rep.m4.cableBreakdown.anchorAndDrumTailMm} mm</div>
                <div className="font-bold text-sky-950">Tổng dây cắt tối thiểu:</div><div className="text-right font-bold text-sky-950">{rep.m4.cableBreakdown.totalCutCableMm} mm</div>
                <div className="font-semibold">Khuyến nghị mua cắt sẵn:</div><div className="text-right font-semibold">{rep.m4.cableBreakdown.recommendedBuyMm} mm</div>
              </div>
              <table className="mt-1.5 w-full border-t border-sky-200 pt-1 text-[8.3px]">
                <thead>
                  <tr className="border-b border-sky-200 text-left text-slate-600">
                    <th className="py-0.5">Cao nâng</th>
                    <th className="py-0.5 text-right">Y puly</th>
                    <th className="py-0.5 text-right">Thu dây</th>
                    <th className="py-0.5 text-right">Vòng/Lớp</th>
                  </tr>
                </thead>
                <tbody>
                  {rep.m4.cableBreakdown.wrapStates.map((ws) => (
                    <tr key={ws.liftMm} className="border-b border-sky-100 last:border-0 font-mono">
                      <td className="py-0.5">+{ws.liftMm} mm</td>
                      <td className="text-right">{ws.pulleyLocalYMm}</td>
                      <td className="text-right">{ws.reeledInMm} mm</td>
                      <td className="text-right">{ws.turnsOnDrum} / L{ws.layersUsed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Tooth forces, real 96 mm bearing span & dual-offset ratchet */}
            <section className="rounded border border-slate-200 bg-white p-2 text-[9px]">
              <div className="mb-1 font-semibold text-slate-800">Lực răng, gối nhịp 96 mm lệch tâm &amp; cóc kép 18T</div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
                <div>Lực răng cấp 1 (Ft / Fr):</div><div className="text-right font-mono">{rep.m4.selected.toothFtStage1N} / {rep.m4.selected.toothFrStage1N} N</div>
                <div>Lực răng cấp 2 (Ft / Fr):</div><div className="text-right font-mono">{rep.m4.selected.toothFtStage2N} / {rep.m4.selected.toothFrStage2N} N</div>
                <div>Gối phải / trái (cáp tĩnh lệch):</div><div className="text-right font-mono">{rep.m4.bearingLoads.rRightStaticCableN} / {rep.m4.bearingLoads.rLeftStaticCableN} N</div>
                <div>Gối phải / trái (động + 48T):</div><div className="text-right font-mono font-semibold">{rep.m4.bearingLoads.rRightDynTotalN} / {rep.m4.bearingLoads.rLeftDynTotalN} N</div>
                <div>Ứng suất trục Ø5 / nhịp 96 mm:</div><div className="text-right font-mono">{rep.m4.bearingLoads.drumShaftMaxStressMPa} MPa</div>
                <div>Cóc kép 18T lệch bắt buộc:</div><div className="text-right font-mono">1/2 bước = {rep.m4.drumSpec.dualOffsetAngleDeg}°</div>
                <div>Lùi tối đa / lực chốt:</div><div className="text-right font-mono">{rep.m4.selected.ratchetBacklashMm} mm / {rep.m4.selected.pawlHoldForceN} N</div>
              </div>
              <div className="mt-1 border-t border-slate-100 pt-1 text-[8.4px] text-slate-600">
                <b>An toàn S5:</b> S5 chỉ thử nhả khi đã khóa tải độc lập và dỡ tải hoàn toàn khỏi cóc kép 10°.
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
