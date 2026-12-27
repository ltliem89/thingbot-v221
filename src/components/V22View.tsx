import { useMemo, useRef, useState } from 'react';
import { ACCEPTANCE_43, CheckStatus, summarizeAcceptance } from '../domain/acceptance';
import { V22_CONTRADICTIONS } from '../domain/revisions';
import { scoreMatch, type ClimbOutcome } from '../domain/rules';
import { ThingBotController, type ControlOutput } from '../domain/control';
import { MATCH_BUDGET_165S } from '../domain/matchSim';
import { analyzeGT2Branch, checkPaddleContinuityV22, checkRollerReversalCollision, V22_GT2_BRANCHES } from '../domain/transmission';
import { auditFlagReach } from '../domain/flagArm';
import { computeMastOverlapMm, computeRatchetBacklashMm, computeWinchSizing, evaluateClimbInterlock } from '../domain/winch';

type SubTab = 'k43' | 'rules' | 'ps2' | 'mech' | 'budget';

const STATUS_STYLE: Record<CheckStatus, string> = {
  'PASS-SỐ': 'bg-emerald-50 text-emerald-800 border-emerald-300',
  'ĐẠT THỬ': 'bg-blue-50 text-blue-800 border-blue-300',
  FAIL: 'bg-red-50 text-red-800 border-red-300',
  BLOCKED: 'bg-amber-50 text-amber-800 border-amber-300',
};

export function V22View() {
  const [sub, setSub] = useState<SubTab>('k43');
  const [filter, setFilter] = useState<'ALL' | 'P0' | CheckStatus>('ALL');

  const summary = useMemo(() => summarizeAcceptance(ACCEPTANCE_43), []);
  const filteredChecks = useMemo(() => {
    if (filter === 'ALL') return ACCEPTANCE_43;
    if (filter === 'P0') return ACCEPTANCE_43.filter((c) => c.priority === 'P0');
    return ACCEPTANCE_43.filter((c) => c.simStatus === filter);
  }, [filter]);

  // T01 Interactive Scorer
  const [baseS, setBaseS] = useState(180);
  const [c1, setC1] = useState<ClimbOutcome>('earth_hang');
  const [c2, setC2] = useState<ClimbOutcome>('none');
  const [c3, setC3] = useState<ClimbOutcome>('none');
  const [c4, setC4] = useState<ClimbOutcome>('none');
  const [faults, setFaults] = useState(0);
  const [yellows, setYellows] = useState(0);
  const scoreRes = useMemo(
    () =>
      scoreMatch({
        overrideBaseS: baseS,
        balls: [],
        flags: [],
        robotsClimb: [c1, c2, c3, c4],
        teams: [{ teamId: 'HG-1', faults, yellowCards: yellows, redCard: false }],
      }),
    [baseS, c1, c2, c3, c4, faults, yellows]
  );

  // T03 Interactive PS2 Simulator
  const ctrlRef = useRef<ThingBotController>(new ThingBotController());
  const seqRef = useRef(1);
  const timeRef = useRef(0);
  const [leftY, setLeftY] = useState(0);
  const [rightX, setRightX] = useState(0);
  const [creep, setCreep] = useState(false);
  const [lastOut, setLastOut] = useState<ControlOutput | null>(null);

  const runPs2Step = (opts: { start?: boolean; select?: boolean; dropPacket?: boolean; neutralBurst?: boolean } = {}) => {
    const dt = opts.dropPacket ? 160_000 : opts.neutralBurst ? 320_000 : 10_000;
    timeRef.current += dt;
    if (!opts.dropPacket) seqRef.current += 1;
    const out = ctrlRef.current.step(
      timeRef.current,
      {
        timestampUs: opts.dropPacket ? timeRef.current - 160_000 : timeRef.current,
        seq: seqRef.current,
        valid: true,
        leftY: opts.neutralBurst ? 0 : leftY,
        rightX: opts.neutralBurst ? 0 : rightX,
        start: Boolean(opts.start),
        select: Boolean(opts.select),
        l1Creep: creep,
        r1Intake: false,
        r2Discharge: false,
        l2ClimbPrep: false,
        squareGrip: false,
        triangleFlagArm: false,
        circleReleaseFlag: false,
      },
      {
        waterStatus: 'FAIL',
        refereeStop: false,
        matchElapsedUs: timeRef.current,
        chuteMoving: false,
        chuteStowed: true,
        ballCountKnown: true,
        colorMixedSuspect: false,
        jamDetected: false,
        climbLatchedConfirmed: true,
        barIdentityConfirmed: true,
        safetySignoff: false,
      }
    );
    setLastOut(out);
  };

  // T05-T08 Computed tables
  const gt2Rows = useMemo(() => V22_GT2_BRANCHES.map(analyzeGT2Branch), []);
  const paddleCont = useMemo(() => checkPaddleContinuityV22(), []);
  const revCheck = useMemo(() => checkRollerReversalCollision(), []);
  const reachAudit = useMemo(() => auditFlagReach([330, -10], -230, 26, 136, -160, 200), []);
  const winch4 = useMemo(() => computeWinchSizing(20, 80), []);
  const winch3 = useMemo(() => computeWinchSizing(20, 60), []);
  const interlock = useMemo(() => evaluateClimbInterlock('FAIL', false, false), []);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Lộ trình ThingBot HG-1 V22 · T00–T11 &amp; 43 phép kiểm
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Mô hình gốc <span className="font-mono">partial-16</span> được giữ nguyên chỉ đọc.
            Mọi số liệu đo thật hiện ở trạng thái <span className="font-semibold text-amber-700">BLOCKED (43/43)</span>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-mono tabular-nums">
          <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-emerald-800">
            PASS-SỐ: {summary.counts['PASS-SỐ']}
          </div>
          <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-red-800">
            FAIL: {summary.counts.FAIL}
          </div>
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-amber-800">
            BLOCKED: {summary.counts.BLOCKED}
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-300 pb-2 text-xs font-medium">
        {(
          [
            ['k43', '43 phép kiểm (K01–K43)'],
            ['rules', 'T01 · Chấm điểm FANROC'],
            ['ps2', 'T03 · Giả lập PS2 & Khóa'],
            ['mech', 'T05–T08 · GT2, Cờ & Tời'],
            ['budget', 'T10–T11 · Ngân sách 165 s'],
          ] as [SubTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSub(id)}
            className={`rounded-md px-3 py-1.5 transition-colors ${
              sub === id
                ? 'bg-[#0F172A] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {sub === 'k43' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(['ALL', 'P0', 'PASS-SỐ', 'FAIL', 'BLOCKED'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-md border px-2.5 py-1 font-medium ${
                  filter === f
                    ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                    : 'border-slate-300 bg-white text-slate-600'
                }`}
              >
                {f}
              </button>
            ))}
            <span className="ml-auto text-slate-500">
              Lỗi P0 số đang mở: <span className="font-mono text-red-700">{summary.p0SimFails.join(', ')}</span>
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">ID</th>
                  <th className="px-3 py-2 font-semibold">Phiên</th>
                  <th className="px-3 py-2 font-semibold">Mức</th>
                  <th className="px-3 py-2 font-semibold">Nội dung</th>
                  <th className="px-3 py-2 font-semibold">Số</th>
                  <th className="px-3 py-2 font-semibold">Thật</th>
                  <th className="px-3 py-2 font-semibold">Bằng chứng / Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredChecks.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-mono font-semibold text-slate-900">{c.id}</td>
                    <td className="px-3 py-2 font-mono text-slate-600">{c.session}</td>
                    <td className="px-3 py-2 font-mono font-semibold">{c.priority}</td>
                    <td className="px-3 py-2 text-slate-800">{c.condition}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] ${STATUS_STYLE[c.simStatus]}`}>
                        {c.simStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] ${STATUS_STYLE[c.realStatus]}`}>
                        {c.realStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-slate-600">{c.evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-slate-300 bg-white p-4">
            <h2 className="text-sm font-bold text-slate-900">Đối chiếu 14 vấn đề V01–V14 (02_DOI_CHIEU_V22.md)</h2>
            <div className="mt-3 grid gap-2 md:grid-cols-2 text-xs">
              {V22_CONTRADICTIONS.map((v) => (
                <div key={v.id} className="rounded-lg border border-slate-200 p-2.5">
                  <div className="flex items-center justify-between font-mono font-semibold">
                    <span>{v.id}</span>
                    <span className={v.status === 'FAIL' ? 'text-red-700' : 'text-amber-700'}>{v.status}</span>
                  </div>
                  <p className="mt-1 text-slate-700">{v.summary}</p>
                  <p className="mt-0.5 text-slate-500">→ {v.action}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {sub === 'rules' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-300 bg-white p-4 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Bộ chấm điểm thuần · FANROC 08/12/2026</h2>
            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Tổng điểm nhiệm vụ S (trước hệ số): {baseS}</span>
              <input type="range" min={0} max={300} value={baseS} onChange={(e) => setBaseS(Number(e.target.value))} className="w-full" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              {([
                ['Robot 1', c1, setC1],
                ['Robot 2', c2, setC2],
                ['Robot 3', c3, setC3],
                ['Robot 4', c4, setC4],
              ] as [string, ClimbOutcome, (v: ClimbOutcome) => void][]).map(([label, val, setVal]) => (
                <label key={label} className="space-y-1">
                  <span className="font-medium text-slate-600">{label}</span>
                  <select
                    value={val}
                    onChange={(e) => setVal(e.target.value as ClimbOutcome)}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1"
                  >
                    <option value="none">Không (+0%)</option>
                    <option value="touch_while_floor">Chạm xà chạm sàn (+5%)</option>
                    <option value="earth_hang">Treo Đất (+10%)</option>
                    <option value="water_hang_from_earth">Treo Nước hợp lệ (+20%)</option>
                    <option value="direct_water_illegal">Nhảy thẳng Nước (+0%)</option>
                    <option value="wrong_bar">Sai xà (+0%)</option>
                  </select>
                </label>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Lỗi (−5/lỗi)</span>
                <input type="number" min={0} max={10} value={faults} onChange={(e) => setFaults(Number(e.target.value))} className="w-full rounded border border-slate-300 px-2 py-1" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Thẻ vàng (2 vàng → đỏ)</span>
                <input type="number" min={0} max={2} value={yellows} onChange={(e) => setYellows(Number(e.target.value))} className="w-full rounded border border-slate-300 px-2 py-1" />
              </label>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-300 bg-white p-4">
            <div className="space-y-2 text-xs">
              <div className="text-sm font-bold text-slate-900">Kết quả chấm sau ổn định</div>
              <div className="flex justify-between border-b border-slate-200 py-1.5">
                <span className="text-slate-600">Hệ số K nguyên phần trăm</span>
                <span className="font-mono font-bold">{scoreRes.multiplierPercentK}%</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 py-1.5">
                <span className="text-slate-600">Điểm chung ceil(S × K / 100)</span>
                <span className="font-mono text-base font-bold text-[#1D4ED8]">{scoreRes.commonScore}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-600">Điểm đội HG-1</span>
                <span className="font-mono text-base font-bold text-slate-900">{scoreRes.teamScores[0].score}</span>
              </div>
              {scoreRes.teamScores[0].effectiveRedCard && (
                <div className="rounded border border-red-300 bg-red-50 px-2.5 py-1.5 text-red-800">
                  Áp dụng Thẻ đỏ (2 thẻ vàng cùng trận): điểm đội = 0, điểm chung vẫn giữ {scoreRes.commonScore}.
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <button
                onClick={() => { setBaseS(205); setC1('water_hang_from_earth'); setC2('water_hang_from_earth'); setC3('earth_hang'); setC4('touch_while_floor'); setFaults(0); setYellows(0); }}
                className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 hover:bg-slate-100"
              >
                Nạp ca chuẩn A1 (→318)
              </button>
              <button
                onClick={() => { setFaults(0); setYellows(2); }}
                className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 hover:bg-slate-100"
              >
                Thử ca A8 (2 vàng)
              </button>
            </div>
          </div>
        </div>
      )}

      {sub === 'ps2' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-slate-300 bg-white p-4 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Lõi điều khiển PS2 · src/domain/control.ts</h2>
            <label className="block space-y-1">
              <span className="font-mono">Cần trái Y (tiến/lùi): {leftY.toFixed(2)}</span>
              <input type="range" min={-1} max={1} step={0.01} value={leftY} onChange={(e) => setLeftY(Number(e.target.value))} className="w-full" />
            </label>
            <label className="block space-y-1">
              <span className="font-mono">Cần phải X (quay): {rightX.toFixed(2)}</span>
              <input type="range" min={-1} max={1} step={0.01} value={rightX} onChange={(e) => setRightX(Number(e.target.value))} className="w-full" />
            </label>
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={creep} onChange={(e) => setCreep(e.target.checked)} />
              Giữ L1 Creep (≤ 0,15 sau trộn &amp; ramp)
            </label>
            <div className="flex flex-wrap gap-2 pt-1">
              <button onClick={() => runPs2Step({ neutralBurst: true })} className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium hover:bg-slate-100">
                1. Giữ Neutral ≥300 ms
              </button>
              <button onClick={() => runPs2Step({ start: true })} className="rounded bg-emerald-700 px-2.5 py-1.5 font-medium text-white hover:bg-emerald-800">
                2. Bấm Start (ARM)
              </button>
              <button onClick={() => runPs2Step()} className="rounded bg-[#1D4ED8] px-2.5 py-1.5 font-medium text-white hover:bg-blue-800">
                3. Bước +10 ms
              </button>
              <button onClick={() => runPs2Step({ dropPacket: true })} className="rounded bg-red-700 px-2.5 py-1.5 font-medium text-white hover:bg-red-800">
                Tiêm mất sóng &gt;150 ms
              </button>
              <button onClick={() => runPs2Step({ select: true })} className="rounded border border-red-300 bg-red-50 px-2.5 py-1.5 font-medium text-red-800">
                STOP (Select)
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-300 bg-white p-4 text-xs">
            <div className="text-sm font-bold text-slate-900">Trạng thái đầu ra (khóa cứng Nước = FAIL)</div>
            {lastOut ? (
              <dl className="mt-3 grid grid-cols-2 gap-y-2 font-mono tabular-nums">
                <dt className="text-slate-500">State</dt>
                <dd className="font-bold">{lastOut.state}</dd>
                <dt className="text-slate-500">M1 (Trái)</dt>
                <dd>{lastOut.m1.toFixed(4)}</dd>
                <dt className="text-slate-500">M2 (Phải)</dt>
                <dd>{lastOut.m2.toFixed(4)}</dd>
                <dt className="text-slate-500">Neutral (µs)</dt>
                <dd>{lastOut.neutralUs.toLocaleString('en-US')}</dd>
                <dt className="text-slate-500">Packet Age (µs)</dt>
                <dd>{lastOut.packetAgeUs.toLocaleString('en-US')}</dd>
                <dt className="text-slate-500">Cho phép leo Đất?</dt>
                <dd className="font-bold text-red-700">{lastOut.climbArmAllowed ? 'YES' : 'NO (LOCKED)'}</dd>
                <dt className="text-slate-500">Lý do khóa</dt>
                <dd className="text-red-700">{lastOut.climbBlockReason ?? '—'}</dd>
              </dl>
            ) : (
              <p className="mt-3 text-slate-500">Bấm &ldquo;1. Giữ Neutral ≥300 ms&rdquo; → &ldquo;2. Bấm Start&rdquo; → &ldquo;3. Bước +10 ms&rdquo; để kiểm thử ramp độc lập M1/M2.</p>
            )}
          </div>
        </div>
      )}

      {sub === 'mech' && (
        <div className="space-y-4 text-xs">
          <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white">
            <div className="border-b border-slate-200 px-4 py-2.5 text-sm font-bold">
              T05 · 8 nhánh đai GT2 (bước 2 mm) · C_LAI_THU.md
            </div>
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2">Nhánh</th>
                  <th className="px-3 py-2">L mm / Răng</th>
                  <th className="px-3 py-2">C giải (mm)</th>
                  <th className="px-3 py-2">C doc (mm)</th>
                  <th className="px-3 py-2">Ôm nhỏ</th>
                  <th className="px-3 py-2">Răng ăn khớp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {gt2Rows.map((b) => (
                  <tr key={b.id}>
                    <td className="px-3 py-2 font-sans font-medium">{b.label}</td>
                    <td className="px-3 py-2">{b.beltLengthMm} / {b.beltTeeth}T</td>
                    <td className="px-3 py-2 font-semibold">{b.centerMm}</td>
                    <td className="px-3 py-2 text-slate-500">{b.docCenterMm}</td>
                    <td className="px-3 py-2">{b.wrapSmallDeg}°</td>
                    <td className="px-3 py-2">{b.teethInMeshSmall}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-slate-700">
              Liên tục 8 cánh đai 512: C = {paddleCont.belt512CenterMm} mm · Bước nhảy nối = {paddleCont.maxSeamJumpMm} mm · {paddleCont.teethPerPaddle512} răng/cánh (516 → {paddleCont.teethPerPaddle516} FAIL). Đảo chiều m0,6 khe 625ZZ = {revCheck.m06.bearingGapMm} mm (FAIL) vs m1,0 = +{revCheck.m10.bearingGapMm} mm.
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-300 bg-white p-4 space-y-1.5">
              <div className="text-sm font-bold text-slate-900">T07 · Kiểm tầm vươn tay cờ</div>
              <div>Chiều dài vươn cực đại từ trục (330, −10): <span className="font-mono font-bold">{reachAudit.armLengthMm} mm</span></div>
              <div>Nhô tối đa qua mép trước Z=136: <span className="font-mono font-bold">{reachAudit.maxOverhangPastFrontMm} mm</span></div>
              <div className="text-red-700 font-semibold">Thiếu so với lỗ giả định 200 mm: {reachAudit.shortfallMm} mm (FAIL)</div>
              <div className="text-slate-600">Phương án hình bình hành giữ đế cờ 0° thẳng đứng, nhưng bắt buộc dời khớp hoặc thiết kế tay gập trong bao mở ≤500 mm.</div>
            </div>
            <div className="rounded-xl border border-slate-300 bg-white p-4 space-y-1.5">
              <div className="text-sm font-bold text-slate-900">T08 · Tời, Cóc &amp; Khóa an toàn</div>
              <div>20→80 (i=4): T_TT tĩnh = <span className="font-mono">{winch4.ttStaticTorqueNm} N·m</span> · ×2 = <span className="font-mono font-semibold text-red-700">{winch4.ttReserve2xNm} N·m</span> · {winch4.liftSpeedAt70RpmMmS} mm/s ({winch4.timeFor260MmSec} s / 260 mm)</div>
              <div>20→60 (i=3): T_TT tĩnh = <span className="font-mono">{winch3.ttStaticTorqueNm} N·m</span> · ×2 = <span className="font-mono font-semibold text-red-700">{winch3.ttReserve2xNm} N·m</span> · {winch3.liftSpeedAt70RpmMmS} mm/s</div>
              <div>Cóc 18T 1 lẫy tụt <span className="font-mono">{computeRatchetBacklashMm(18, 15, 2, false).backlashMm} mm</span> · 2 lẫy nửa bước <span className="font-mono">{computeRatchetBacklashMm(18, 15, 2, true).backlashMm} mm</span> · Chồng ống @260 = <span className="font-mono">{computeMastOverlapMm(260).overlapMm} mm</span></div>
              <div className="font-semibold text-red-700">{interlock.reason}</div>
            </div>
          </div>
        </div>
      )}

      {sub === 'budget' && (
        <div className="overflow-x-auto rounded-xl border border-slate-300 bg-white">
          <div className="border-b border-slate-200 px-4 py-2.5 text-sm font-bold">
            Ngân sách 165 s toàn trận (15 s dự phòng + 5 s ổn định thụ động)
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2">Giai đoạn</th>
                <th className="px-4 py-2">Khoảng (s)</th>
                <th className="px-4 py-2">Mục tiêu</th>
                <th className="px-4 py-2">Quyết định khi chậm / khóa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {MATCH_BUDGET_165S.map((seg) => (
                <tr key={seg.phase}>
                  <td className="px-4 py-2 font-semibold">{seg.phase}</td>
                  <td className="px-4 py-2 font-mono tabular-nums">{seg.startSec}–{seg.endSec} s</td>
                  <td className="px-4 py-2">{seg.task}</td>
                  <td className="px-4 py-2 text-slate-600">{seg.fallback}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
