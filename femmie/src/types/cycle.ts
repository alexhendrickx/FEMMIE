export type CyclePhase = 'period' | 'follicular' | 'fertile' | 'luteal';

export interface Prediction {
  confidence: 'high' | 'medium' | 'low';
  mostLikely?: string;   // YYYY-MM-DD
  windowStart?: string;  // YYYY-MM-DD
  windowEnd?: string;    // YYYY-MM-DD
  /** 'estimate': from the stated cycle length; 'history': from logged cycles. */
  kind: 'estimate' | 'history';
  /** Recent cycle lengths the window is built from, after outliers are dropped. */
  usedCycles: number;
  /** Recent cycles left out as likely missed logs (over 1.8 × the median). */
  excludedCycles: number;
  /** Longest minus shortest used cycle length, in days. */
  spreadDays: number;
  /** True from a spread of 8 days (internal threshold; never quoted in copy). */
  irregular: boolean;
  basis: string;
}
