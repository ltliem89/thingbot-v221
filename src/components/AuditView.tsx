import { useState } from 'react';
import {
  AUDIT_FINDINGS,
  MANIFEST_CHECKS,
  REPO_INFO,
  Severity,
} from '../data/p17dData';

export function AuditView() {
  const [filter, setFilter] = useState<'ALL' | Severity>('ALL');

  const counts = {
    P0: AUDIT_FINDINGS.filter((f) => f.severity === 'P0').length,
    P1: AUDIT_FINDINGS.filter((f) => f.severity === 'P1').length,
    P2: AUDIT_FINDINGS.filter((f) => f.severity === 'P2').length,
  };

  const visible =
    filter === 'ALL'
      ? AUDIT_FINDINGS
      : AUDIT_FINDINGS.filter((f) => f.severity === filter);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-8">
      {/* Baseline KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Baseline duy nhất</div>
          <div className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
            {REPO_INFO.baseline} · {REPO_INFO.partsCount} ct
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-500 truncate">
            commit {REPO_INFO.commitShort}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Bao gập (X × Y × Z)</div>
          <div className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
            {REPO_INFO.foldedMm}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            Bao mở ngân sách: {REPO_INFO.openBudgetMm}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Khối lượng ước</div>
          <div className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
            2.370,82 g
          </div>
          <div className="mt-1 text-[11px] text-amber-700 tabular-nums">
            Trần cứng 2.400 g · dư 29,18 g (TB1=34,25 → dư 4,93 g)
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Caster tĩnh (SIM)</div>
          <div className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
            {REPO_INFO.casterSimPct}
          </div>
          <div className="mt-1 text-[11px] text-red-700">
            Biên trên 28%: 0,04 / 0,20 đpt · chưa cân thật
          </div>
        </div>
      </section>

      {/* Filter & Findings */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Danh mục lỗi kiểm định độc lập
            </h2>
            <p className="text-xs text-slate-600">
              {counts.P0} lỗi P0 · {counts.P1} lỗi P1 · {counts.P2} lỗi P2 — kèm file, số đo STEP và kết quả chạy thử mã nguồn thật
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/80 p-1">
            {(['ALL', 'P0', 'P1', 'P2'] as const).map((k) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === k
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {k === 'ALL' ? `Tất cả (${AUDIT_FINDINGS.length})` : `${k} (${counts[k]})`}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white overflow-hidden">
          {visible.map((item) => (
            <article key={item.id} className="p-5 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2.5 text-sm">
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      item.severity === 'P0'
                        ? 'text-red-700'
                        : item.severity === 'P1'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {item.id}
                  </span>
                  <h3 className="font-semibold text-[#0F172A]">{item.title}</h3>
                </div>
                <span className="text-xs text-slate-500">{item.area}</span>
              </div>

              <div className="font-mono text-[11px] text-slate-500">
                Vị trí: {item.location}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 text-xs leading-relaxed">
                <div>
                  <div className="font-semibold text-slate-700 mb-0.5">Bằng chứng</div>
                  <p className="text-slate-600 tabular-nums">{item.evidence}</p>
                </div>
                <div>
                  <div className="font-semibold text-slate-700 mb-0.5">Hậu quả</div>
                  <p className="text-slate-600">{item.impact}</p>
                </div>
                <div>
                  <div className="font-semibold text-emerald-800 mb-0.5">Cách sửa</div>
                  <p className="text-slate-700">{item.fix}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* SHA256 Manifest Verification */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          Xác minh toàn vẹn SHA256 từ repo
        </h2>
        <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-medium">Phạm vi kiểm</th>
                <th className="px-4 py-2.5 font-medium">Kết quả</th>
                <th className="px-4 py-2.5 font-medium">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {MANIFEST_CHECKS.map((row) => (
                <tr key={row.scope}>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-800">
                    {row.scope}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-emerald-700 whitespace-nowrap">
                    {row.result}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
