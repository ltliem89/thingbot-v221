import { X } from 'lucide-react';
import {
  computeF1Engineering,
  type F1LoadInputs,
  type MeasureCompare,
  type ServoVoltage,
} from '../domain/f1Engineering';
import { F1_M3_RPM_OPTIONS, type F1M3Rpm } from '../domain/f1FullKinematics';

interface AssemblyLoadPanelProps {
  inputs: F1LoadInputs;
  onChange: (next: F1LoadInputs) => void;
  onM3RpmChange: (rpm: F1M3Rpm) => void;
  onClose: () => void;
}

function CompareBadge({ cmp }: { cmp: MeasureCompare }) {
  if (cmp.state === 'UNMEASURED') {
    return <span className="font-mono text-[9px] text-slate-500">{cmp.label}</span>;
  }
  return (
    <span
      className={`font-mono text-[9px] font-semibold ${
        cmp.state === 'OK_MEASURED' ? 'text-emerald-700' : 'text-red-700'
      }`}
    >
      {cmp.label}
    </span>
  );
}

export function AssemblyLoadPanel({
  inputs,
  onChange,
  onM3RpmChange,
  onClose,
}: AssemblyLoadPanelProps) {
  const rep = computeF1Engineering(inputs);

  const setNum = (key: keyof F1LoadInputs, val: string, fallback: number) => {
    const n = Number(val);
    onChange({ ...inputs, [key]: Number.isFinite(n) ? n : fallback });
  };

  const setOptNum = (key: 'measuredT_M12_KgfCm' | 'measuredT_M3_KgfCm' | 'measuredT_M4_KgfCm', val: string) => {
    const trimmed = val.trim();
    if (trimmed === '') {
      onChange({ ...inputs, [key]: null });
      return;
    }
    const n = Number(trimmed);
    onChange({ ...inputs, [key]: Number.isFinite(n) && n > 0 ? n : null });
  };

  return (
    <div className="absolute top-2.5 left-2.5 bottom-[74px] z-30 flex w-[360px] max-w-[calc(100vw-20px)] flex-col rounded-lg border border-slate-300 bg-[#F8FAFC]/98 text-[10px] text-[#0F172A] shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
        <div>
          <div className="text-[11.5px] font-semibold">Lắp ráp &amp; tải · F1 {inputs.variant}×6</div>
          <div className="text-[9.5px] text-slate-500">
            Không giả định tải liên tục TT · Chỉ so sánh khi nhập số đo thực
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
          aria-label="Đóng bảng lắp ráp và tải"
        >
          <X size={14} />
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-2 tabular-nums">
        {/* Editable inputs */}
        <section className="rounded border border-slate-200 bg-white p-2">
          <div className="mb-1.5 font-semibold text-slate-800">Thông số đầu vào (chỉnh trực tiếp)</div>
          <div className="grid grid-cols-3 gap-1.5">
            <label className="block">
              <span className="text-[9px] text-slate-500">Mass (kg)</span>
              <input
                type="number"
                step="0.1"
                min="0.5"
                max="10"
                value={inputs.massKg}
                onChange={(e) => setNum('massKg', e.target.value, 2.4)}
                className="mt-0.5 w-full rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-slate-500">a (m/s²)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={inputs.accelMS2}
                onChange={(e) => setNum('accelMS2', e.target.value, 1.0)}
                className="mt-0.5 w-full rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-slate-500">crr</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max="0.2"
                value={inputs.crr}
                onChange={(e) => setNum('crr', e.target.value, 0.04)}
                className="mt-0.5 w-full rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-slate-500">η bánh</span>
              <input
                type="number"
                step="0.05"
                min="0.3"
                max="1"
                value={inputs.etaDrive}
                onChange={(e) => setNum('etaDrive', e.target.value, 0.8)}
                className="mt-0.5 w-full rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-slate-500">RPM bánh</span>
              <input
                type="number"
                step="5"
                min="10"
                max="200"
                value={inputs.wheelRpm}
                onChange={(e) => setNum('wheelRpm', e.target.value, 90)}
                className="mt-0.5 w-full rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-slate-500">Cách bóng (mm)</span>
              <input
                type="number"
                step="10"
                min="40"
                max="2000"
                value={inputs.ballSpacingMm}
                onChange={(e) => setNum('ballSpacingMm', e.target.value, 250)}
                className="mt-0.5 w-full rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-slate-500">RPM M3</span>
              <select
                value={inputs.m3Rpm}
                onChange={(e) => onM3RpmChange(Number(e.target.value) as F1M3Rpm)}
                className="mt-0.5 w-full rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px]"
              >
                {F1_M3_RPM_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[9px] text-slate-500">RPM M4</span>
              <input
                type="number"
                step="5"
                min="5"
                max="200"
                value={inputs.m4Rpm}
                onChange={(e) => setNum('m4Rpm', e.target.value, 90)}
                className="mt-0.5 w-full rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-slate-500">Áp servo</span>
              <select
                value={inputs.servoVoltage}
                onChange={(e) =>
                  onChange({ ...inputs, servoVoltage: Number(e.target.value) as ServoVoltage })
                }
                className="mt-0.5 w-full rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px]"
              >
                <option value={4.8}>4,8 V</option>
                <option value={6.0}>6,0 V</option>
                <option value={6.6}>6,6 V</option>
              </select>
            </label>
          </div>

          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            <label className="block">
              <span className="text-[9px] text-slate-500">Cản đai (N)</span>
              <input
                type="number"
                step="0.2"
                min="0"
                max="10"
                value={inputs.m3ElevDragN}
                onChange={(e) => setNum('m3ElevDragN', e.target.value, 1.2)}
                className="mt-0.5 w-full rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-slate-500">Cản rulo (N)</span>
              <input
                type="number"
                step="0.2"
                min="0"
                max="10"
                value={inputs.m3RollerDragN}
                onChange={(e) => setNum('m3RollerDragN', e.target.value, 0.6)}
                className="mt-0.5 w-full rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]"
              />
            </label>
            <label className="block">
              <span className="text-[9px] text-slate-500">η tời</span>
              <input
                type="number"
                step="0.05"
                min="0.3"
                max="1"
                value={inputs.etaWinch}
                onChange={(e) => setNum('etaWinch', e.target.value, 0.7)}
                className="mt-0.5 w-full rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px]"
              />
            </label>
          </div>

          {/* Empty-by-default measured TT torque inputs */}
          <div className="mt-2 rounded border border-dashed border-amber-400 bg-amber-50/70 p-1.5">
            <div className="mb-1 text-[9px] font-semibold text-amber-900">
              Mô-men TT khả dụng ĐO THỰC tại RPM tải (kgf·cm — để trống nếu chưa đo)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <label className="block">
                <span className="text-[8.5px] text-slate-600">M1/M2 đo</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.05"
                  placeholder="—"
                  value={inputs.measuredT_M12_KgfCm ?? ''}
                  onChange={(e) => setOptNum('measuredT_M12_KgfCm', e.target.value)}
                  className="mt-0.5 w-full rounded border border-amber-300 bg-white px-1.5 py-0.5 font-mono text-[10px]"
                />
              </label>
              <label className="block">
                <span className="text-[8.5px] text-slate-600">M3 đo</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.05"
                  placeholder="—"
                  value={inputs.measuredT_M3_KgfCm ?? ''}
                  onChange={(e) => setOptNum('measuredT_M3_KgfCm', e.target.value)}
                  className="mt-0.5 w-full rounded border border-amber-300 bg-white px-1.5 py-0.5 font-mono text-[10px]"
                />
              </label>
              <label className="block">
                <span className="text-[8.5px] text-slate-600">M4 đo</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.05"
                  placeholder="—"
                  value={inputs.measuredT_M4_KgfCm ?? ''}
                  onChange={(e) => setOptNum('measuredT_M4_KgfCm', e.target.value)}
                  className="mt-0.5 w-full rounded border border-amber-300 bg-white px-1.5 py-0.5 font-mono text-[10px]"
                />
              </label>
            </div>
          </div>
        </section>

        {/* M1/M2 & Intake speed match */}
        <section className="rounded border border-slate-200 bg-white p-2">
          <div className="flex items-center justify-between font-semibold text-slate-800">
            <span>M1/M2 · Bánh hở Ø65 ({inputs.wheelRpm} RPM)</span>
            <CompareBadge cmp={rep.drive.compare} />
          </div>
          <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5">
            <span>Tốc độ xe:</span>
            <b className="text-right font-mono">{rep.drive.speedMmS.toFixed(1)} mm/s</b>
            <span>Cản lăn + gia tốc:</span>
            <b className="text-right font-mono">
              {rep.drive.fRollN.toFixed(2)} + {rep.drive.fAccelN.toFixed(2)} = {rep.drive.fTotalN.toFixed(2)} N
            </b>
            <span>Mô-men mỗi bánh (/η):</span>
            <b className="text-right font-mono">
              {rep.drive.torquePerWheelNm.toFixed(3)} N·m ({rep.drive.torquePerWheelKgfCm.toFixed(2)} kgf·cm)
            </b>
          </div>

          <div
            className={`mt-1.5 rounded border p-1.5 text-[9px] leading-snug ${
              rep.intakeMatch.needSlowDownForRoller || rep.intakeMatch.needSlowDownForSpacing
                ? 'border-amber-400 bg-amber-50 text-amber-950'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <div className="font-semibold">So sánh khi thu bóng</div>
            <div className="mt-0.5 font-mono">
              Xe {rep.intakeMatch.robotSpeedMmS.toFixed(0)} · Rulo {rep.intakeMatch.rollerSurfMmS.toFixed(0)} mm/s · Nhịp{' '}
              {rep.intakeMatch.pickIntervalS.toFixed(3)} s
            </div>
            <div>
              Cách bóng tối thiểu ở {rep.intakeMatch.robotSpeedMmS.toFixed(0)} mm/s:{' '}
              <b className="font-mono">{rep.intakeMatch.minBallSpacingAtCurSpeedMm.toFixed(0)} mm</b>
            </div>
            <div>
              Tốc độ tiến tham khảo (cách {inputs.ballSpacingMm} mm):{' '}
              <b className="font-mono">
                {rep.intakeMatch.refApproachSpeedMmS.toFixed(1)} mm/s (~{rep.intakeMatch.refWheelRpmForSpacing.toFixed(1)} RPM bánh)
              </b>
            </div>
            <div className="mt-0.5">{rep.intakeMatch.warning}</div>
          </div>
        </section>

        {/* M3 */}
        <section className="rounded border border-slate-200 bg-white p-2">
          <div className="flex items-center justify-between font-semibold text-slate-800">
            <span>M3 · Thang 36T &amp; rulo 16T→40T ({inputs.m3Rpm} RPM)</span>
            <CompareBadge cmp={rep.m3.compare} />
          </div>
          <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5">
            <span>Vận tốc đai (1,2×n):</span>
            <b className="text-right font-mono">{rep.m3.beltSpeedMmS.toFixed(1)} mm/s</b>
            <span>Nhịp nhặt ({rep.m3.pickSpacingMm}/v):</span>
            <b className="text-right font-mono">{rep.m3.pickIntervalS.toFixed(3)} s/quả</b>
            <span>Rulo Ø60 ({rep.m3.rollerRpm.toFixed(1)} RPM):</span>
            <b className="text-right font-mono">
              {rep.m3.rollerSurfMmS.toFixed(1)} mm/s ({rep.m3.rollerRatioToBelt.toFixed(3)}×)
            </b>
            <span>ΔL đai 290 (tĩnh / +6):</span>
            <b className="text-right font-mono">
              {rep.m3.intakeBeltDeltaLRestMm >= 0 ? '+' : ''}
              {rep.m3.intakeBeltDeltaLRestMm.toFixed(3)} / +{rep.m3.intakeBeltDeltaLLift6Mm.toFixed(3)} mm
            </b>
            <span>T nhánh nâng (bóng+cản đai):</span>
            <b className="text-right font-mono">{rep.m3.elevTorqueNm.toFixed(4)} N·m</b>
            <span>T rulo tại TT (×16/40/η):</span>
            <b className="text-right font-mono">{rep.m3.rollerTorqueAtTTNm.toFixed(4)} N·m</b>
            <span>Tổng quy về trục M3 TT:</span>
            <b className="text-right font-mono">
              {rep.m3.totalTorqueAtTTNm.toFixed(4)} N·m ({rep.m3.totalTorqueAtTTKgfCm.toFixed(2)} kgf·cm)
            </b>
            <span>Công suất cơ ước tính:</span>
            <b className="text-right font-mono">{rep.m3.mechPowerW.toFixed(2)} W</b>
          </div>
          <div className="mt-1 text-[8.5px] text-slate-500">
            Rulo Ø60 qua 16T→40T có lợi mô-men 40/16 = 2,5× (nhân 16/40 = 0,4 khi quy về trục TT), tách riêng khỏi cản đai nâng nên KHÔNG tính trùng. Con lăn phụ Ø22 quay bị động.
          </div>
        </section>

        {/* M4 */}
        <section className="rounded border border-slate-200 bg-white p-2">
          <div className="flex items-center justify-between font-semibold text-slate-800">
            <span>M4 · Tời 2 nhánh (η={rep.m4.eta}, SF={rep.m4.safetyFactor}×)</span>
            <span className="font-mono text-[9px] text-red-700">KHÓA LEO</span>
          </div>
          <div className="mt-0.5 text-[9px] text-slate-600">
            Lực mỗi nhánh: <b className="font-mono">{rep.m4.lineForcePerBranchN.toFixed(2)} N</b> · RPM M4 tham khảo:{' '}
            <b className="font-mono">{rep.m4.m4Rpm}</b> (KHÔNG mở khóa)
          </div>

          <div className="mt-1.5 space-y-2">
            {rep.m4.drums.map((drum) => (
              <div key={drum.drumRmm} className="rounded border border-slate-100 bg-slate-50 p-1.5">
                <div className="flex items-center justify-between text-[9.5px] font-semibold text-slate-800">
                  <span>Tang R{drum.drumRmm} mm</span>
                  <span className="font-mono text-[#1D4ED8]">
                    T tĩnh lý tưởng = {drum.idealDrumTorqueNm.toFixed(5)} N·m ({drum.idealDrumTorqueKgfCm.toFixed(2)} kgf·cm)
                  </span>
                </div>
                <div className="text-[8.5px] text-slate-500">
                  Sau η={rep.m4.eta}: <b className="font-mono">{drum.drumAfterEtaNm.toFixed(4)} N·m</b> ({drum.drumAfterEtaKgfCm.toFixed(2)} kgf·cm)
                </div>
                <table className="mt-1 w-full border-collapse text-[9px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-0.5">Tỉ số</th>
                      <th className="py-0.5 text-right">TT (/η·i)</th>
                      <th className="py-0.5 text-right">×SF{rep.m4.safetyFactor}</th>
                      <th className="py-0.5 text-right">v leo</th>
                      <th className="py-0.5 text-right">So đo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drum.rows.map((row) => (
                      <tr key={row.ratio} className="border-b border-slate-100 last:border-0">
                        <td className="py-0.5 font-mono font-semibold">{row.ratio}:1</td>
                        <td className="py-0.5 text-right font-mono">{row.motorBaseKgfCm.toFixed(2)}</td>
                        <td className="py-0.5 text-right font-mono">{row.motorWithSFKgfCm.toFixed(2)}</td>
                        <td className="py-0.5 text-right font-mono">{row.climbSpeedMmS.toFixed(1)}</td>
                        <td className="py-0.5 text-right">
                          <CompareBadge cmp={row.compare} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
          <div className="mt-1 text-[8.5px] text-red-800">{rep.m4.modeledIn3DNote}</div>
          <div className="mt-0.5 text-[8.5px] text-slate-500">{rep.m4.lockNote}</div>
        </section>

        {/* S1-S5 */}
        <section className="rounded border border-slate-200 bg-white p-2">
          <div className="font-semibold text-slate-800">
            S1–S5 · Mô-men tay đòn @ {inputs.servoVoltage.toFixed(1)} V
          </div>
          <div className="mt-0.5 text-[8.5px] text-slate-500">
            MG996R: stall 11 kgf·cm @ 6,0V. MG90S: stall 1,8 @ 4,8V và 2,2 @ 6,6V (KHÔNG công bố @ 6,0V).{' '}
            <b>35% stall chỉ là GIẢ ĐỊNH nội bộ, KHÔNG phải tải liên tục do hãng công bố.</b>
          </div>
          <div className="mt-1.5 space-y-1">
            {rep.servos.map((s) => (
              <div key={s.id} className="rounded border border-slate-100 bg-slate-50 px-1.5 py-1">
                <div className="flex items-center justify-between font-semibold">
                  <span>
                    {s.id} {s.model}
                  </span>
                  <span className="font-mono text-[#1D4ED8]">
                    {s.estTorqueKgfCm.toFixed(2)} kgf·cm
                  </span>
                </div>
                <div className="text-[9px] text-slate-600">
                  {s.role} · Tham chiếu: <b>{s.voltageLabel}</b>
                  {s.assumed35PctKgfCm !== null
                    ? ` (35% GT: ${s.assumed35PctKgfCm.toFixed(2)})`
                    : ''}
                </div>
                <div className="text-[8.5px] text-amber-800">{s.benchNote}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Dedicated Unmeasured Parameters */}
        <section className="rounded border border-red-200 bg-red-50/70 p-2">
          <div className="mb-1 font-semibold text-red-900">Thông số chưa đo / chưa xác nhận</div>
          <ul className="list-disc space-y-0.5 pl-3.5 text-[9px] text-red-950">
            {rep.unmeasuredList.map((u, i) => (
              <li key={i}>{u}</li>
            ))}
          </ul>
        </section>

        {/* Envelope, CG, Power, Wiring, Service */}
        <section className="rounded border border-slate-200 bg-white p-2 space-y-1 text-[9px]">
          <div className="font-semibold text-[10px] text-slate-800">Bao hình, Trọng tâm, Nguồn &amp; Đi dây</div>
          <div>
            <b>Bao thu gọn [ĐO/CAD]:</b> {rep.envelopeMm.widthX}×{rep.envelopeMm.heightY}×
            {rep.envelopeMm.depthZ} mm ({rep.envelopeMm.limit})
          </div>
          <div>
            <b>Trọng tâm:</b> {rep.cgNote}
          </div>
          <div>
            <b>Nguồn:</b> {rep.powerNote}
          </div>
          <ul className="list-disc pl-3.5 space-y-0.5 text-slate-600">
            {[...rep.wiringNotes, ...rep.serviceabilityNotes].map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </section>

        {/* Checklist */}
        <section className="rounded border border-slate-200 bg-white p-2">
          <div className="mb-1 font-semibold text-slate-800">Hướng dẫn lắp &amp; đo bench</div>
          <ul className="space-y-1 text-[9px]">
            {rep.assemblyChecklist.map((c, i) => (
              <li key={i} className="flex items-start gap-1.5">
                <span
                  className={`shrink-0 rounded px-1 py-0.2 font-mono text-[8px] font-bold ${
                    c.tag === 'ĐO/CAD'
                      ? 'bg-emerald-100 text-emerald-800'
                      : c.tag === 'GIẢ ĐỊNH'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-red-100 text-red-800'
                  }`}
                >
                  {c.tag}
                </span>
                <span className="text-slate-700">{c.text}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
