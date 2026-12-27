import { useMemo, useState } from 'react';
import { BOM_MISMATCHES } from '../data/p17dData';
import { M3Shopee3DPanel } from './M3Shopee3DPanel';

function gt2Length(z1: number, z2: number, C: number, p = 2): number {
  const D1 = (z1 * p) / Math.PI;
  const D2 = (z2 * p) / Math.PI;
  return 2 * C + (Math.PI * (D1 + D2)) / 2 + Math.pow(D2 - D1, 2) / (4 * C);
}

function solveCenterDistance(z1: number, z2: number, L: number, p = 2): number {
  let lo = 1;
  let hi = L / 2;
  for (let i = 0; i < 64; i++) {
    const mid = (lo + hi) / 2;
    if (gt2Length(z1, z2, mid, p) < L) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const GT2_PRESETS = [
  { label: 'M3 Shopee · 36:36 đai 610', z1: 36, z2: 36, L: 610, note: 'C = 269,0 mm (Shopee 971933543/42029469519)' },
  { label: 'F1 đối chứng · 36:36 đai 672', z1: 36, z2: 36, L: 672, note: 'C = 300,0 mm (12 cánh @56 mm)' },
  { label: 'Con lăn F1 · 16:40 đai 290', z1: 16, z2: 40, L: 290, note: 'C = 116,75 mm (tỷ số 1:2,5)' },
  { label: 'M3 · 48:20 đai 190', z1: 48, z2: 20, L: 190, note: 'Doc: C = 60,34 mm' },
  { label: 'Băng · 36:36 đai 512', z1: 36, z2: 36, L: 512, note: 'Doc: C = 220,0 mm (đúng pha 8 cánh)' },
  { label: 'Jack · 20:20 đai 200', z1: 20, z2: 20, L: 200, note: 'Thay m0,6 · thiếu trong W09 #19' },
  { label: 'S1 · 25:20 đai 106', z1: 25, z2: 20, L: 106, note: 'Doc: C = 30,46 mm' },
  { label: 'S1 dự phòng · 20:16 đai 96', z1: 20, z2: 16, L: 96, note: 'Doc: C = 29,97 mm' },
];

// Direct port of original w08_firmware_skeleton.py vs fixed logic
function origDeadband(x: number, active: boolean): number {
  const d = 0.08 - (active ? 0.02 : 0);
  if (Math.abs(x) <= d) return 0;
  return ((Math.abs(x) - 0.08) / (1 - 0.08)) * (x > 0 ? 1 : -1);
}

function fixedDeadband(x: number, active: boolean): number {
  const d = 0.08 - (active ? 0.02 : 0);
  if (Math.abs(x) <= d) return 0;
  const scaled = (Math.abs(x) - d) / (1 - d);
  return scaled * (x > 0 ? 1 : -1);
}

export function CalculatorsView() {
  const [z1, setZ1] = useState(48);
  const [z2, setZ2] = useState(20);
  const [beltL, setBeltL] = useState(190);
  const [ttRpm, setTtRpm] = useState(76.4);

  // W08 simulator controls
  const [stickVal, setStickVal] = useState(0.07);
  const [throttle, setThrottle] = useState(1.0);
  const [dtMs, setDtMs] = useState(0.5);

  const gt2 = useMemo(() => {
    const C = solveCenterDistance(z1, z2, beltL);
    const D1 = (z1 * 2) / Math.PI;
    const D2 = (z2 * 2) / Math.PI;
    const sinVal = Math.min(1, Math.abs(D2 - D1) / (2 * C));
    const wrapDeg = 180 - 2 * ((Math.asin(sinVal) * 180) / Math.PI);
    const teethEngaged = (Math.min(z1, z2) * wrapDeg) / 360;
    const shaftRpm = ttRpm * (z1 / z2);
    const vM3 = (shaftRpm * (36 * 0.002)) / 60;
    const torqueNm = 0.0980665 * (z2 / z1) * 0.85;
    const forceN = torqueNm / ((36 * 0.002) / (2 * Math.PI));
    return { C, wrapDeg, teethEngaged, shaftRpm, vM3, torqueNm, forceN };
  }, [z1, z2, beltL, ttRpm]);

  // W08 side-by-side bug reproduction
  const w08OrigDb = origDeadband(stickVal, true);
  const w08FixedDb = fixedDeadband(stickVal, true);
  const w08OrigM1 = Number(Math.min(throttle, 2.0 * 0.01).toFixed(4));
  const w08OrigM2 = Number(throttle.toFixed(4)); // NEVER ramped in original!
  const w08FixedM1 = Number(Math.min(throttle, 2.0 * 0.01).toFixed(4));
  const w08FixedM2 = w08FixedM1;
  const stepsIn300ms = Math.floor(300 / dtMs);
  const origNeutralCount = stepsIn300ms * Math.floor(dtMs); // int(dt*1000) truncation!
  const fixedNeutralCount = stepsIn300ms * dtMs;

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-10">
      {/* Section 0: 3D M3 Shopee GT2 610×6 (C269) vs F1 672 (C300) */}
      <M3Shopee3DPanel />

      {/* Section 1: W04 / W05 GT2 Calculator */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Kiểm toán độc lập truyền động GT2 (W04 / W05)
          </h2>
          <p className="text-xs text-slate-600">
            Tính chính xác tâm trục C, góc ôm, số răng ăn khớp và vận tốc băng 36T (chu vi bước 72 mm) theo bước đai 2 mm.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {GT2_PRESETS.map((p) => (
            <button
              key={p.label}
              onClick={() => {
                setZ1(p.z1);
                setZ2(p.z2);
                setBeltL(p.L);
              }}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                z1 === p.z1 && z2 === p.z2 && beltL === p.L
                  ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 rounded-lg border border-slate-200 bg-white p-5">
          <div className="grid grid-cols-2 gap-4 text-xs">
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">Puly chủ động Z1 (răng)</span>
              <input
                type="number"
                min={12}
                max={100}
                value={z1}
                onChange={(e) => setZ1(Math.max(12, Number(e.target.value) || 12))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono tabular-nums focus:border-[#1D4ED8] focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">Puly bị động Z2 (răng)</span>
              <input
                type="number"
                min={12}
                max={100}
                value={z2}
                onChange={(e) => setZ2(Math.max(12, Number(e.target.value) || 12))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono tabular-nums focus:border-[#1D4ED8] focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">Chu vi đai kín L (mm)</span>
              <input
                type="number"
                min={60}
                max={1000}
                step={2}
                value={beltL}
                onChange={(e) => setBeltL(Math.max(60, Number(e.target.value) || 60))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono tabular-nums focus:border-[#1D4ED8] focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-600 font-medium">TT rpm tải (M3 giả định)</span>
              <input
                type="number"
                min={30}
                max={120}
                step={0.5}
                value={ttRpm}
                onChange={(e) => setTtRpm(Math.max(1, Number(e.target.value) || 60))}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono tabular-nums focus:border-[#1D4ED8] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6 tabular-nums">
            <div>
              <div className="text-[11px] text-slate-500">Tâm trục C</div>
              <div className="text-lg font-semibold font-mono">{gt2.C.toFixed(3)} mm</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Góc ôm puly nhỏ</div>
              <div className="text-lg font-semibold font-mono">{gt2.wrapDeg.toFixed(1)}°</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Răng ăn khớp</div>
              <div className="text-lg font-semibold font-mono">{gt2.teethEngaged.toFixed(1)} răng</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Vận tốc băng 36T</div>
              <div className={`text-lg font-semibold font-mono ${gt2.vM3 >= 0.2 ? 'text-emerald-700' : 'text-red-700'}`}>
                {gt2.vM3.toFixed(4)} m/s
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Mô-men trục (η=0,85)</div>
              <div className="text-lg font-semibold font-mono">{gt2.torqueNm.toFixed(4)} N·m</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Lực kéo lý thuyết</div>
              <div className="text-lg font-semibold font-mono">{gt2.forceN.toFixed(2)} N</div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: W08 Live Bug Reproducer */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Tái hiện trực tiếp 3 lỗi trong w08_firmware_skeleton.py
          </h2>
          <p className="text-xs text-slate-600">
            Test gốc báo 34/34 PASS vì không kiểm M2 ramp, không truyền active vào deadband(), và chỉ thử dt=0,01 s.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-800">
              1. Lỗi ramp lệch bánh M1 / M2
            </div>
            <label className="block text-[11px] text-slate-600">
              Ga throttle (yaw = 0, dt = 10 ms): <span className="font-mono font-semibold">{throttle.toFixed(2)}</span>
              <input
                type="range"
                min={0.1}
                max={1.0}
                step={0.05}
                value={throttle}
                onChange={(e) => setThrottle(Number(e.target.value))}
                className="mt-1 w-full"
              />
            </label>
            <div className="space-y-1 text-xs font-mono tabular-nums pt-1 border-t border-slate-100">
              <div className="text-red-700">Gốc: M1={w08OrigM1} · M2={w08OrigM2}</div>
              <div className="text-emerald-700">Sửa: M1={w08FixedM1} · M2={w08FixedM2}</div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-800">
              2. Lỗi đảo dấu deadband(active=True)
            </div>
            <label className="block text-[11px] text-slate-600">
              Đầu vào cần lái x: <span className="font-mono font-semibold">{stickVal > 0 ? '+' : ''}{stickVal.toFixed(2)}</span>
              <input
                type="range"
                min={-0.12}
                max={0.12}
                step={0.01}
                value={stickVal}
                onChange={(e) => setStickVal(Number(e.target.value))}
                className="mt-1 w-full"
              />
            </label>
            <div className="space-y-1 text-xs font-mono tabular-nums pt-1 border-t border-slate-100">
              <div className={Math.sign(w08OrigDb) !== 0 && Math.sign(w08OrigDb) !== Math.sign(stickVal) ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                Gốc: {w08OrigDb.toFixed(5)} {Math.sign(w08OrigDb) !== 0 && Math.sign(w08OrigDb) !== Math.sign(stickVal) ? '(ĐẢO DẤU)' : ''}
              </div>
              <div className="text-emerald-700">
                Sửa: {w08FixedDb.toFixed(5)}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-800">
              3. Cắt bỏ bước dt &lt; 1 ms (neutral_ms)
            </div>
            <label className="block text-[11px] text-slate-600">
              Chu kỳ vòng lặp (ms): <span className="font-mono font-semibold">{dtMs} ms</span>
              <input
                type="range"
                min={0.5}
                max={5.0}
                step={0.5}
                value={dtMs}
                onChange={(e) => setDtMs(Number(e.target.value))}
                className="mt-1 w-full"
              />
            </label>
            <div className="space-y-1 text-xs font-mono tabular-nums pt-1 border-t border-slate-100">
              <div className={origNeutralCount < 300 ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                Gốc sau 300 ms: {origNeutralCount} ms {origNeutralCount < 300 ? '(KHÔNG ARM)' : ''}
              </div>
              <div className="text-emerald-700">
                Sửa sau 300 ms: {fixedNeutralCount.toFixed(0)} ms
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: W09 vs MUA-KIT Conflict Matrix */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Đối chiếu mâu thuẫn W09 (04-W09-BOM-PARTMAP) vs Giỏ MUA-KIT-45-MON
          </h2>
          <p className="text-xs text-slate-600">
            Tiểu tổng các dòng có đơn giá ghi trong MUA-KIT: 2.346.000 đ (chưa gồm ship, TT/bánh/puly/vật liệu/món nhỏ).
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">#</th>
                <th className="px-4 py-2.5 font-medium">Món</th>
                <th className="px-4 py-2.5 font-medium">Quyết định W09</th>
                <th className="px-4 py-2.5 font-medium">SL giỏ MUA-KIT</th>
                <th className="px-4 py-2.5 font-medium">Chi tiết W09</th>
                <th className="px-4 py-2.5 font-medium">Chi tiết MUA-KIT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {BOM_MISMATCHES.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 font-mono text-slate-500">
                    {String(m.id).padStart(2, '0')}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{m.name}</td>
                  <td
                    className={`px-4 py-2.5 font-semibold whitespace-nowrap ${
                      m.status === 'CONFLICT'
                        ? 'text-red-700'
                        : m.status === 'MISSING'
                          ? 'text-amber-700'
                          : 'text-slate-700'
                    }`}
                  >
                    {m.w09Decision}
                  </td>
                  <td className="px-4 py-2.5 font-mono">{m.muaQty}</td>
                  <td className="px-4 py-2.5 text-slate-600">{m.w09Detail}</td>
                  <td className="px-4 py-2.5 text-slate-600">{m.muaDetail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
