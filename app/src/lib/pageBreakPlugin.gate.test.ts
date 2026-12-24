import { describe, expect, it } from "vitest";
import { runSplitPasses } from "./pageBreakPlugin";

describe("runSplitPasses (FLG5)", () => {
  it("performs all 25 required splits, not just ten", () => {
    let remaining = 25;
    let doc = 0;
    let after = 0;
    const n = runSplitPasses(
      () => {
        if (remaining === 0) return false;
        remaining--;
        doc++;
        return true;
      },
      () => doc,
      () => {
        after++;
      },
    );
    expect(n).toBe(25);
    expect(remaining).toBe(0);
    expect(after).toBe(25);
  });

  it("stops after one pass when success reports no progress", () => {
    let calls = 0;
    const n = runSplitPasses(
      () => {
        calls++;
        return true;
      },
      () => 0,
      () => {},
    );
    expect(calls).toBe(1);
    expect(n).toBe(1);
  });

  it("does nothing when no split is needed", () => {
    expect(runSplitPasses(() => false, () => 0, () => {})).toBe(0);
  });
});
