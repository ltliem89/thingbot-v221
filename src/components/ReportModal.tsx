import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { FULL_VIETNAMESE_REPORT } from '../data/p17dData';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
}

export function ReportModal({ open, onClose }: ReportModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(FULL_VIETNAMESE_REPORT);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Báo cáo kỹ sư trưởng — đúng 6 mục (tiếng Việt)
            </h2>
            <p className="text-[11px] text-slate-500">
              P17-D · commit 5b06baa · PARTIAL/DRAFT — SIM_UNCALIBRATED
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Đã sao chép' : 'Sao chép'}
            </button>
            <button
              onClick={onClose}
              aria-label="Đóng"
              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={16} />
            </button>
          </div>
        </div>
        <pre className="flex-1 overflow-auto p-5 font-mono text-[11.5px] leading-relaxed text-slate-800 whitespace-pre-wrap">
          {FULL_VIETNAMESE_REPORT}
        </pre>
      </div>
    </div>
  );
}
