// Pure summary statistics for the perf-baseline harness (perf-baseline.spec.ts).
// Extracted so the reporting rules are testable without running the 300s browser
// benchmark — see src/lib/perfStats.test.ts.

/**
 * Nearest-rank percentile needs enough samples for the requested rank to land
 * somewhere other than the last one. For p95 that is n >= 20: at n = 19 the
 * nearest rank is ceil(0.95 * 19) = 19, i.e. the maximum. Below this threshold a
 * "p95" is the maximum wearing a different name, so the harness refuses to
 * publish one.
 */
export const P95_MIN_SAMPLES = 20;

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Nearest-rank percentile (`p` in 0..1) over `values`. */
export function nearestRankPercentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

/** True only when a nearest-rank p95 over `n` samples is distinct from the max. */
export function p95IsMeaningful(n: number): boolean {
  return n >= P95_MIN_SAMPLES && nearestRankIndex(n, 0.95) < n - 1;
}

function nearestRankIndex(n: number, p: number): number {
  return Math.min(n - 1, Math.ceil(p * n) - 1);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export interface MetricStats {
  iterations: number;
  median_ms: number;
  min_ms: number;
  max_ms: number;
  /** Null when the sample is too small for a p95 that is not simply the max. */
  p95_ms: number | null;
  /** Always states how p95_ms was derived, or why it is absent. */
  p95_basis: string;
  raw_ms: number[];
}

export function stats(values: number[]): MetricStats {
  const n = values.length;
  const meaningful = p95IsMeaningful(n);
  return {
    iterations: n,
    median_ms: round2(median(values)),
    min_ms: round2(Math.min(...values)),
    max_ms: round2(Math.max(...values)),
    p95_ms: meaningful ? round2(nearestRankPercentile(values, 0.95)) : null,
    p95_basis: meaningful
      ? `nearest-rank p95 over ${n} samples`
      : `unavailable: the nearest-rank p95 of ${n} samples is the maximum ` +
        `(needs n >= ${P95_MIN_SAMPLES}); read max_ms instead`,
    raw_ms: values.map(round2),
  };
}
