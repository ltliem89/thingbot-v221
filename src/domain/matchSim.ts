export interface MatchBudgetSegment {
  phase: string;
  startSec: number;
  endSec: number;
  task: string;
  fallback: string;
}

export const MATCH_BUDGET_165S: MatchBudgetSegment[] = [
  { phase: 'Lượt xanh', startSec: 0, endSec: 55, task: 'Ưu tiên đủ ≥1 bóng mỗi rãnh cùng núi', fallback: 'Không nạp thêm khi nghi lẫn màu' },
  { phase: 'Cắm cờ', startSec: 55, endSec: 75, task: 'Cắm cờ lên núi đã phủ xanh (+40)', fallback: 'Bỏ lặp nếu nguy cơ kéo đổ/trễ xà' },
  { phase: 'Lượt hai', startSec: 75, endSec: 130, task: 'Bù rãnh trống điểm cao hoặc thả cam', fallback: 'Còn 50 s phải rời tuyến nếu định leo' },
  { phase: 'Leo Đất', startSec: 130, endSec: 165, task: 'Tiếp cận xà, móc, nâng & khóa (khi đủ điều kiện)', fallback: 'Nếu KHÓA: giữ tuyến bóng + cờ' },
  { phase: 'Dự phòng', startSec: 165, endSec: 180, task: 'Bảo toàn điểm, thoát đường đồng đội', fallback: 'Dừng ngay theo còi 180 s' },
  { phase: 'Ổn định', startSec: 180, endSec: 185, task: 'Quan sát vật lý thụ động 5 s cuối', fallback: 'Không phát bất kỳ lệnh nào' },
];

export interface TrialSample {
  id: string;
  completed: boolean;
  totalTimeSec: number | null; // null if DNF / missing task -> treated as +Infinity
  score: number;
}

/**
 * Exact T11 definitions:
 * - Median: middle value (or average of two middle values)
 * - P90: ceil(0.9 * n)-th element in ascending order (18th when n=20)
 * - DNF / incomplete tasks keep position as +Infinity (never dropped or set to 0!)
 */
export function computeTrialStats(samples: TrialSample[]) {
  if (samples.length === 0) {
    return { n: 0, completedCount: 0, dnfCount: 0, medianSec: Infinity, p90Sec: Infinity, p90Index1Based: 0, pass165s: false };
  }
  const values = samples
    .map((s) => (s.completed && s.totalTimeSec !== null ? s.totalTimeSec : Infinity))
    .sort((a, b) => a - b);

  const n = values.length;
  const completedCount = values.filter((v) => Number.isFinite(v)).length;
  const dnfCount = n - completedCount;

  const mid = Math.floor(n / 2);
  const medianSec = n % 2 === 1 ? values[mid] : (values[mid - 1] + values[mid]) / 2;

  const p90Index1Based = Math.ceil(0.9 * n);
  const p90Sec = values[p90Index1Based - 1];

  return {
    n,
    completedCount,
    dnfCount,
    medianSec,
    p90Sec,
    p90Index1Based,
    pass165s: Number.isFinite(p90Sec) && p90Sec <= 165,
  };
}

export function leaveBallRouteDeadlineSec(climbP90Sec = 35, budgetEndSec = 165): number {
  return Math.min(130, budgetEndSec - climbP90Sec);
}
