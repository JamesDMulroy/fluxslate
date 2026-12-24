import { describe, expect, it } from "vitest";
// The harness module lives in e2e/ (it is Playwright-run support code, not app
// code); the test lives here because vitest only collects under src/.
import {
  P95_MIN_SAMPLES,
  median,
  nearestRankPercentile,
  p95IsMeaningful,
  stats,
} from "../../e2e/perf-stats";

// Regression guard for the perf evidence artifact: at the harness's 7-iteration
// sample size the nearest-rank p95 index is the last one, so publishing a
// "p95_ms" beside "max_ms" reported the same number twice under two names.

const seven = [10, 20, 30, 40, 50, 60, 700];

describe("median", () => {
  it("handles odd and even sample counts", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe("nearestRankPercentile", () => {
  it("collapses onto the maximum below P95_MIN_SAMPLES", () => {
    for (let n = 1; n < P95_MIN_SAMPLES; n++) {
      const values = Array.from({ length: n }, (_, i) => i + 1);
      expect(nearestRankPercentile(values, 0.95), `n=${n}`).toBe(Math.max(...values));
      expect(p95IsMeaningful(n), `n=${n} must not claim a p95`).toBe(false);
    }
  });

  it("is distinct from the maximum at and above P95_MIN_SAMPLES", () => {
    const values = Array.from({ length: P95_MIN_SAMPLES }, (_, i) => i + 1);
    expect(p95IsMeaningful(P95_MIN_SAMPLES)).toBe(true);
    expect(nearestRankPercentile(values, 0.95)).toBeLessThan(Math.max(...values));
  });
});

describe("stats", () => {
  it("refuses to publish a p95 at the harness's 7-iteration sample size", () => {
    const s = stats(seven);
    expect(s.iterations).toBe(7);
    expect(s.p95_ms).toBeNull();
    expect(s.p95_basis).toMatch(/unavailable/);
    expect(s.p95_basis).toContain("max_ms");
  });

  it("never reports a p95 equal to the max under a p95 name", () => {
    for (let n = 1; n <= 40; n++) {
      const values = Array.from({ length: n }, (_, i) => (i + 1) * 3);
      const s = stats(values);
      if (s.p95_ms !== null) {
        expect(s.p95_ms, `n=${n} published a p95 that is just the max`).not.toBe(s.max_ms);
        expect(s.p95_basis).toMatch(/nearest-rank/);
      }
    }
  });

  it("reports median/min/max and the raw sample, rounded to 2dp", () => {
    const s = stats([1.234, 2, 3.456]);
    expect(s.min_ms).toBe(1.23);
    expect(s.max_ms).toBe(3.46);
    expect(s.median_ms).toBe(2);
    expect(s.raw_ms).toEqual([1.23, 2, 3.46]);
  });

  it("publishes a real p95 once the sample is large enough", () => {
    const values = Array.from({ length: 20 }, (_, i) => i + 1);
    const s = stats(values);
    expect(s.p95_ms).toBe(19);
    expect(s.max_ms).toBe(20);
    expect(s.p95_basis).toBe("nearest-rank p95 over 20 samples");
  });
});

describe("perf evidence artifact", () => {
  it("stamps its date at runtime instead of hardcoding one", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const here = path.dirname(fileURLToPath(import.meta.url));
    const spec = fs.readFileSync(
      path.resolve(here, "..", "..", "e2e", "perf-baseline.spec.ts"),
      "utf8",
    );
    expect(spec).not.toMatch(/generated_at_label:\s*"\d{4}-\d{2}-\d{2}"/);
    expect(spec).toMatch(/generated_at_label:\s*generatedAt/);
    expect(spec).toMatch(/generated_at_utc:\s*generatedAt\.toISOString\(\)/);
  });
});
