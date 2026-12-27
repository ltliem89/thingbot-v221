import React, { useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, ShieldAlert, X, ZapOff } from 'lucide-react';
import {
  QA5_BAR_SECTIONS,
  QA5_SPEC,
  computeQa5BomAndDesign,
  runQa5PowerCutMatrix,
  type Qa5BarSectionId,
  type Qa5SimOptions,
  type Qa5Snapshot,
} from '../domain/qa5ClimbPhysics';
import type { Qa5CollisionAuditReport } from '../domain/f1CollisionAudit';

interface Qa5ClimbPanelProps {
  snap: Qa5Snapshot | null;
  historyLen: number;
  scrubIdx: number | null;
  playing: boolean;
  speed: number;
  barSection: Qa5BarSectionId;
  targetLiftMm: 50 | 100;
  ballLoadCount: 0 | 9;
  ratchetEnabled: boolean;
  autoCutMode: NonNullable<Qa5SimOptions['autoCutMode']>;
  test60sDroop: boolean;
  audit: Qa5CollisionAuditReport | null;
  onClose: () => void;
  onChangeOpts: (patch: Partial<Qa5SimOptions>) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onPowerCut: () => void;
  onChangeSpeed: (spd: number) => void;
  onScrub: (idx: number) => void;
  onRunAudit: () => void;
}

type PanelTab = 'live' | 'matrix' | 'bom' | 'collision';

export const Qa5ClimbPanel: React.FC<Qa5ClimbPanelProps> = ({
  snap,
  historyLen,
  scrubIdx,
  playing,
  speed,
  barSection,
  targetLiftMm,
  ballLoadCount,
  ratchetEnabled,
  autoCutMode,
  test60sDroop,
  audit,
  onClose,
  onChangeOpts,
  onTogglePlay,
  onRestart,
  onPowerCut,
  onChangeSpeed,
  onScrub,
  onRunAudit,
}) => {
  const [tab, setTab] = useState<PanelTab>('live');
  const [matrixRows, setMatrixRows] = useState<ReturnType<typeof runQa5PowerCutMatrix> | null>(null);

  const design = useMemo(() => computeQa5BomAndDesign(barSection), [barSection]);

  const handleRunMatrix = () => {
    setMatrixRows(runQa5PowerCutMatrix(barSection));
  };

  const activeIdx = scrubIdx !== null ? scrubIdx : Math.max(0, historyLen - 1);
  const phaseLabel: Record<string, string> = {
    idle: 'Chờ',
    extend_spring: 'Duỗi lò xo',
    hook_latch: 'Móc tự khép',
    m4_pickup: 'M4 lấy tải',
    lifting: 'Đang kéo lên',
    holding: 'Đang giữ trên xà',
    power_cut: 'CẮT ĐIỆN',
    controlled_lower: 'Hạ có kiểm soát',
    done: 'Hoàn tất',
  };

  return (
    <div className="pointer-events-auto absolute top-3 right-3 z-30 flex max-h-[calc(100vh-88px)] w-[372px] flex-col rounded-lg border border-slate-300 bg-white text-slate-900 shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2">
        <div>
          <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-slate-900">
            <span>QA5 Đu xà (Toàn xe F1-610)</span>
          </div>
          <div className="text-[10px] text-slate-600">
            Xà Y={QA5_SPEC.barCenterY} · Tang rỗng Ø24 (R_eff 12.6) · Cóc kép 18T lệch 10° · Giữ M4 cũ &amp; QA4
          </div>
        </div>
        <button
          onClick={onClose}
          title="Đóng QA5 (khôi phục M4 cũ)"
          className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
        >
          <X size={14} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 bg-white text-[10.5px] font-semibold">
        {(
          [
            ['live', 'Trực tiếp'],
            ['matrix', 'Cắt nguồn'],
            ['bom', 'BOM & Bền'],
            ['collision', 'Va chạm'],
          ] as [PanelTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              setTab(id);
              if (id === 'matrix' && !matrixRows) handleRunMatrix();
              if (id === 'collision' && !audit) onRunAudit();
            }}
            className={`flex-1 border-b-2 py-1.5 ${
              tab === id
                ? 'border-rose-700 bg-rose-50/60 text-rose-900'
                : 'border-transparent text-slate-600 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-3 py-2 text-[11px] leading-snug">
        {tab === 'live' && (
          <div className="space-y-2">
            {/* Controls: bar section, target lift, load, ratchet */}
            <div className="rounded border border-slate-200 bg-slate-50 p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-slate-600">Tiết diện xà [Giả định]</span>
                <div className="flex gap-0.5">
                  {(['round25', 'sq25', 'sq30', 'sq40'] as Qa5BarSectionId[]).map((id) => (
                    <button
                      key={id}
                      onClick={() => onChangeOpts({ barSection: id })}
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                        barSection === id
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {id === 'round25' ? 'Ø25' : id === 'sq25' ? '□25' : id === 'sq30' ? '□30' : '□40'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-slate-600">Nâng thử / Tải</span>
                <div className="flex gap-1">
                  {([50, 100] as const).map((h) => (
                    <button
                      key={h}
                      onClick={() => onChangeOpts({ targetLiftMm: h })}
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                        targetLiftMm === h
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      {h}mm
                    </button>
                  ))}
                  {([0, 9] as const).map((cnt) => (
                    <button
                      key={cnt}
                      onClick={() => onChangeOpts({ ballLoadCount: cnt })}
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                        ballLoadCount === cnt
                          ? 'border-amber-700 bg-amber-700 text-white'
                          : 'border-slate-300 bg-white text-slate-700'
                      }`}
                    >
                      {cnt === 0 ? 'Rỗng' : '+9'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-slate-600">Khóa cóc kép 18T</span>
                <button
                  onClick={() => onChangeOpts({ ratchetEnabled: !ratchetEnabled })}
                  className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                    ratchetEnabled
                      ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                      : 'border-red-700 bg-red-600 text-white'
                  }`}
                >
                  {ratchetEnabled ? 'BẬT (khóa cơ)' : 'TẮT (đối chứng rơi!)'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-slate-600">Tự cắt nguồn / 60s</span>
                <div className="flex items-center gap-1">
                  <select
                    value={autoCutMode}
                    onChange={(e) =>
                      onChangeOpts({ autoCutMode: e.target.value as Qa5SimOptions['autoCutMode'] })
                    }
                    className="rounded border border-slate-300 bg-white px-1 py-0.5 text-[10px]"
                  >
                    <option value="none">Thủ công</option>
                    <option value="mid_lift">Giữa nâng</option>
                    <option value="near_top">Gần đỉnh</option>
                    <option value="hold_1s">Giữ 1s</option>
                    <option value="random">Ngẫu nhiên</option>
                  </select>
                  <button
                    onClick={() => onChangeOpts({ test60sDroop: !test60sDroop })}
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                      test60sDroop
                        ? 'border-indigo-700 bg-indigo-700 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    60s
                  </button>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-1">
              <button
                onClick={onPowerCut}
                disabled={!snap || snap.cutTriggered}
                className="flex flex-1 items-center justify-center gap-1 rounded border border-red-800 bg-red-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-red-700 disabled:opacity-40"
              >
                <ZapOff size={12} /> Cắt nguồn
              </button>
              <button
                onClick={onTogglePlay}
                className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold hover:bg-slate-100"
              >
                {playing ? <Pause size={12} /> : <Play size={12} />} {playing ? 'Dừng' : 'Chạy'}
              </button>
              <button
                onClick={onRestart}
                className="flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold hover:bg-slate-100"
              >
                <RotateCcw size={12} /> Lại
              </button>
            </div>

            {/* Speed & scrubber */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-semibold text-slate-600">
                  Tua ({snap ? `${snap.t.toFixed(2)} s` : '0.00 s'})
                </span>
                <div className="flex gap-0.5">
                  {[0.1, 0.25, 0.5, 1, 2].map((s) => (
                    <button
                      key={s}
                      onClick={() => onChangeSpeed(s)}
                      className={`rounded border px-1 py-0.5 text-[9.5px] font-semibold ${
                        speed === s
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {s}×
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, historyLen - 1)}
                value={activeIdx}
                onChange={(e) => onScrub(Number(e.target.value))}
                className="w-full accent-rose-700"
              />
            </div>

            {/* Status banner */}
            {snap && (
              <div
                className={`rounded border px-2 py-1.5 text-[10.5px] font-semibold ${
                  snap.hitFloorAfterCut
                    ? 'border-red-500 bg-red-50 text-red-900'
                    : snap.catchState === 'CAUGHT'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                      : snap.cutTriggered
                        ? 'border-amber-500 bg-amber-50 text-amber-900'
                        : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>{phaseLabel[snap.phase] ?? snap.phase}</span>
                  <span>
                    {snap.hitFloorAfterCut
                      ? 'RƠI CHẠM SÀN'
                      : snap.powerOn
                        ? 'ĐIỆN BẬT'
                        : snap.catchState}
                  </span>
                </div>
                <div className="mt-0.5 text-[10px] font-normal text-slate-700">{snap.statusText}</div>
              </div>
            )}

            {/* Live telemetry */}
            {snap && (
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <div className="rounded border border-slate-200 p-1.5">
                  <div className="text-slate-500">Cao độ xe / Đích</div>
                  <div className="font-mono font-bold text-slate-900">
                    {snap.liftMm.toFixed(2)} / {snap.targetLiftMm} mm
                  </div>
                </div>
                <div className="rounded border border-slate-200 p-1.5">
                  <div className="text-slate-500">v / a</div>
                  <div className="font-mono font-bold text-slate-900">
                    {snap.liftVelMmS.toFixed(1)} mm/s · {snap.liftAccMmS2.toFixed(0)}
                  </div>
                </div>
                <div className="rounded border border-slate-200 p-1.5">
                  <div className="text-slate-500">Duỗi / Chồng (≥130)</div>
                  <div
                    className={`font-mono font-bold ${
                      snap.mastOverlapMm < 130 ? 'text-red-700' : 'text-emerald-800'
                    }`}
                  >
                    {snap.mastExtMm.toFixed(0)} / {snap.mastOverlapMm.toFixed(0)} mm
                  </div>
                </div>
                <div className="rounded border border-slate-200 p-1.5">
                  <div className="text-slate-500">Lệch / Nghiêng CoG</div>
                  <div className="font-mono font-bold text-slate-900">
                    {snap.pitchDeg.toFixed(2)}° / {snap.rollDeg.toFixed(2)}°
                  </div>
                </div>
                <div className="rounded border border-slate-200 p-1.5">
                  <div className="text-slate-500">Phản lực móc Fy / M</div>
                  <div className="font-mono font-bold text-slate-900">
                    {snap.hookReactionY_N.toFixed(1)} N · {snap.hookMomentNm.toFixed(3)} Nm
                  </div>
                </div>
                <div className="rounded border border-slate-200 p-1.5">
                  <div className="text-slate-500">Cáp / Lò xo / M4</div>
                  <div className="font-mono font-bold text-slate-900">
                    {snap.cableTensionN.toFixed(1)} / {snap.springForceN.toFixed(1)} N
                  </div>
                </div>
                <div className="rounded border border-slate-200 p-1.5">
                  <div className="text-slate-500">Pha bắt cóc / Lẫy</div>
                  <div className="font-mono font-bold text-slate-900">
                    {snap.catchPhaseDeg.toFixed(2)}° ({snap.pawlEngagedIndex})
                  </div>
                </div>
                <div className="rounded border border-slate-200 p-1.5">
                  <div className="text-slate-500">Tụt sau cắt / Đỉnh bắt</div>
                  <div
                    className={`font-mono font-bold ${
                      snap.hitFloorAfterCut || snap.postCutDroopMm > 2
                        ? 'text-red-700'
                        : 'text-emerald-800'
                    }`}
                  >
                    {snap.postCutDroopMm.toFixed(2)} mm · {snap.catchImpactFactor.toFixed(2)}×
                  </div>
                </div>
                <div className="col-span-2 rounded border border-slate-200 p-1.5 flex items-center justify-between">
                  <span className="text-slate-500">Khoảng cách cáp ↔ tâm tang (R_core=12, R_eff=12.6)</span>
                  <span
                    className={`font-mono font-bold ${
                      snap.cablePenetratesCore ? 'text-red-700' : 'text-emerald-800'
                    }`}
                  >
                    {snap.cableMinDistDrumMm.toFixed(2)} mm {snap.cablePenetratesCore ? 'XUYÊN!' : 'OK'}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'matrix' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-semibold text-slate-700">
                Thử cắt điện thật ({QA5_BAR_SECTIONS[barSection].label}, +9 bóng)
              </span>
              <button
                onClick={handleRunMatrix}
                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold hover:bg-slate-100"
              >
                Chạy lại
              </button>
            </div>
            {matrixRows && (
              <div className="overflow-x-auto rounded border border-slate-200">
                <table className="w-full text-left text-[9.5px]">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-1.5 py-1">Kịch bản</th>
                      <th className="px-1 py-1 text-right">Cắt Y</th>
                      <th className="px-1 py-1 text-right">Pha</th>
                      <th className="px-1 py-1 text-right">Tụt</th>
                      <th className="px-1 py-1 text-right">DAF</th>
                      <th className="px-1 py-1 text-right">KQ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matrixRows.map((r) => (
                      <tr key={r.caseLabel} className="border-t border-slate-200">
                        <td className="px-1.5 py-1 font-medium">{r.caseLabel}</td>
                        <td className="px-1 py-1 text-right font-mono">{r.cutLiftMm.toFixed(1)}</td>
                        <td className="px-1 py-1 text-right font-mono">
                          {r.ratchetEnabled ? `${r.catchPhaseDeg.toFixed(1)}°` : '—'}
                        </td>
                        <td
                          className={`px-1 py-1 text-right font-mono font-bold ${
                            r.hitFloor || r.droop60sMm > 2 ? 'text-red-700' : 'text-emerald-800'
                          }`}
                        >
                          {r.droop60sMm.toFixed(2)}
                        </td>
                        <td className="px-1 py-1 text-right font-mono">
                          {r.ratchetEnabled ? `${r.catchImpactFactor.toFixed(2)}×` : `${r.impactSpeedMmS.toFixed(0)}mm/s`}
                        </td>
                        <td className="px-1 py-1 text-right font-bold">
                          {r.hitFloor ? (
                            <span className="text-red-700">RƠI</span>
                          ) : r.passDroop2mm ? (
                            <span className="text-emerald-800">GIỮ</span>
                          ) : (
                            <span className="text-amber-700">TỤT</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="text-[9.5px] text-slate-600">
              * Kịch bản CÓ cóc chạy đủ 60 s sau cắt để đo tụt vi mô; kịch bản TẮT cóc là đối chứng bắt buộc rơi chạm sàn Y=0.
            </div>
          </div>
        )}

        {tab === 'bom' && (
          <div className="space-y-2 text-[10px]">
            <div className="rounded border border-slate-200 bg-slate-50 p-2 space-y-1">
              <div className="font-bold text-slate-800">BOM QA4+QA5 &amp; Căn CoG (0 đối trọng)</div>
              <div>
                Rỗng: <b>{design.qa5DryMassG} g</b> · +9 bóng: <b>{design.qa5Loaded9MassG} g</b>{' '}
                <span className={design.withinRule2400gLoaded9 ? 'text-emerald-800' : 'text-red-700'}>
                  ({design.withinRule2400gLoaded9 ? '≤ 2400 g' : 'VƯỢT!'})
                </span>
              </div>
              <div>
                CoG rỗng: [{design.cogDryMm.join(', ')}] · +9: [{design.cogLoaded9Mm.join(', ')}] mm
              </div>
              <div>
                Móc treo: ({design.hookPivotX}, {design.hookPivotZ}) · Lệch rỗng:{' '}
                <b>{design.hookOffsetDryTotalMm} mm</b> · +9: <b>{design.hookOffset9TotalMm} mm</b> (≤15 mm)
              </div>
              <div>
                Chồng cột khi móc: <b>{design.latchOverlapMm} mm</b> · ở +50: {design.lift50OverlapMm} · +100:{' '}
                {design.lift100OverlapMm} mm
              </div>
            </div>

            <div className="rounded border border-slate-200 p-2 space-y-1">
              <div className="font-bold text-slate-800">Công thức mô-men yêu cầu M4</div>
              <div className="font-mono text-[9.5px] text-slate-700">
                T = 2×(2.4×(9.81+0.5)+F_phụ)×0.0126 / (2×8×0.70)
              </div>
              <div>
                Không F_phụ: <b>{design.torqueFormulaNoAuxNm} N·m</b> ({design.torqueFormulaNoAuxKgfCm} kgf·cm)
              </div>
              <div>
                Có F_phụ ({design.fAuxTotalN} N): <b>{design.torqueFormulaWithAuxNm} N·m</b> (
                {design.torqueFormulaWithAuxKgfCm} kgf·cm)
              </div>
              <div>
                Hệ số dự phòng so với TT giả định ({design.motorAssumedStallNm} N·m):{' '}
                <b>{design.motorMarginFactorWithAux}×</b>
              </div>
            </div>

            <div className="rounded border border-slate-200 p-2 space-y-1">
              <div className="font-bold text-slate-800">Kiểm bền trục Ø5, bánh răng Lewis &amp; 1 lẫy chịu toàn tải</div>
              <div>
                Trục Ø5 (96 mm): σ_vm=<b>{design.shaftVonMisesMPa} MPa</b> · võng=<b>{design.shaftDeflectionMm} mm</b>
              </div>
              <div>
                Lewis (m=0.8 b=6): C1 {design.gearStage1PinionSteelMPa}/{design.gearStage1WheelPomMPa} MPa · C2{' '}
                {design.gearStage2PinionSteelMPa}/{design.gearStage2WheelPomMPa} MPa
              </div>
              <div className="text-amber-800 flex items-start gap-1">
                <ShieldAlert size={11} className="mt-0.5 shrink-0" />
                <span>{design.gearWarning}</span>
              </div>
              <div>
                1 lẫy cóc (DAF=3.6): <b>{design.pawlSingleLoadCatchPeakN} N</b> · cắt chốt Ø4=
                <b>{design.pawlPinShearCatchMPa} MPa</b> · uốn răng=<b>{design.pawlToothBendCatchMPa} MPa</b>
              </div>
              <div>{design.drumTurnSlackCheck} · Cắt cáp ~{design.cableCutLenMm} mm</div>
            </div>

            <div className="rounded border border-amber-200 bg-amber-50 p-2 space-y-0.5">
              <div className="font-bold text-amber-900">Phân tách GIẢ ĐỊNH vs ĐO/TÍNH</div>
              {design.assumedNotes.map((n) => (
                <div key={n} className="text-[9.5px] text-amber-900">
                  • [GIẢ ĐỊNH] {n}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'collision' && (
          <div className="space-y-2 text-[10px]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700">Quét va chạm QA5 toàn hành trình</span>
              <button
                onClick={onRunAudit}
                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-semibold hover:bg-slate-100"
              >
                Quét lại
              </button>
            </div>
            {audit && (
              <>
                <div
                  className={`rounded border p-2 ${
                    audit.clashes.length > 0 || !audit.stowedWithin500Y
                      ? 'border-red-400 bg-red-50 text-red-900'
                      : 'border-emerald-400 bg-emerald-50 text-emerald-900'
                  }`}
                >
                  <div>
                    Trạng thái: <b>{audit.status}</b> · Va chạm thật: <b>{audit.clashes.length}</b>
                  </div>
                  <div>
                    Đỉnh thu gọn maxY: <b>{audit.stowedMaxYMm} mm</b> ({audit.stowedWithin500Y ? '≤500' : 'VƯỢT 500!'}) · Bao:{' '}
                    {audit.stowedBbox.widthX}×{audit.stowedBbox.heightY}×{audit.stowedBbox.depthZ}
                  </div>
                  <div>
                    Cáp ↔ tâm tang: <b>{audit.cableMinDistToDrumMm} mm</b> (
                    {audit.cableZeroCorePenetration ? '0 xuyên lõi' : 'XUYÊN!'}) · Chồng khi móc:{' '}
                    <b>{audit.minOverlapAtLatchMm} mm</b>
                  </div>
                </div>
                <div className="space-y-0.5">
                  {audit.findings.slice(0, 8).map((f) => (
                    <div
                      key={f.pair}
                      className="flex items-center justify-between rounded border border-slate-200 px-1.5 py-1 font-mono text-[9.5px]"
                    >
                      <span className="truncate pr-2 font-sans">{f.pair}</span>
                      <span
                        className={
                          f.severity === 'clash'
                            ? 'font-bold text-red-700'
                            : f.severity === 'tight'
                              ? 'text-amber-700'
                              : 'text-emerald-800'
                        }
                      >
                        {f.minGapMm} mm
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
