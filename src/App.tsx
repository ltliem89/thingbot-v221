import { useState } from 'react';
import { Viewport3D } from './components/Viewport3D';
import { AuditView } from './components/AuditView';
import { CalculatorsView } from './components/CalculatorsView';
import { ProductionView } from './components/ProductionView';
import { ReportModal } from './components/ReportModal';
import { V22View } from './components/V22View';
import { F1View } from './components/F1View';

type TabId = 'f1' | 'studio' | 'v22' | 'audit' | 'calc' | 'prod';

const NAV_TABS: { id: TabId; label: string }[] = [
  { id: 'f1', label: 'F1 · 9 bóng' },
  { id: 'studio', label: '3D Studio' },
  { id: 'v22', label: 'V22 · T00–T11' },
  { id: 'audit', label: 'Lỗi P0–P2' },
  { id: 'calc', label: 'GT2 & W08' },
  { id: 'prod', label: 'Sản xuất & G1' },
];

export default function App() {
  const [tab, setTab] = useState<TabId>('studio');
  const [reportOpen, setReportOpen] = useState(false);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#EEF1F4] text-[#0F172A]">
      {/* Top Bar Contract: 3 zones separated by gap-4..8 */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-300 bg-white px-4 sm:gap-8 sm:px-6">
        {/* Zone 1: single-element brand wordmark */}
        <button
          onClick={() => setTab('studio')}
          className="text-base font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
        >
          ThingBot HG-1
        </button>

        {/* Zone 2: concise single-line nav links */}
        <nav className="flex min-w-0 items-center gap-3 overflow-x-auto text-sm font-medium sm:gap-5">
          {NAV_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`border-b-2 py-1 text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'border-[#1D4ED8] text-[#0F172A]'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden shrink-0 items-center sm:flex">
          <button
            onClick={() => setReportOpen(true)}
            className="rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Báo cáo 6 mục
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-h-0 overflow-auto">
        {tab === 'f1' ? (
          <F1View className="w-full h-full" />
        ) : tab === 'studio' ? (
          <Viewport3D className="w-full h-full" />
        ) : tab === 'v22' ? (
          <V22View />
        ) : tab === 'audit' ? (
          <AuditView />
        ) : tab === 'calc' ? (
          <CalculatorsView />
        ) : (
          <ProductionView />
        )}
      </main>

      <ReportModal open={reportOpen} onClose={() => setReportOpen(false)} />
    </div>
  );
}
