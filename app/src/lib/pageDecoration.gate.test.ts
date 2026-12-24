import { describe, it, expect } from "vitest";
import { visiblePageRange } from "../components/RichEditor";

const PAGE_H = 1056;
const GAP = 24;
const STRIDE = PAGE_H + GAP;
const VIEW = 900;
const N = 500;

describe("visiblePageRange (FLG8 page decoration windowing)", () => {
  it("returns a small window at several scroll positions of a 500-page doc", () => {
    for (const top of [0, 5 * STRIDE + 300, 250 * STRIDE, 250 * STRIDE + 700, 498 * STRIDE]) {
      const r = visiblePageRange(N, PAGE_H, GAP, top, VIEW);
      const count = r.end - r.start + 1;
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThanOrEqual(Math.ceil(VIEW / STRIDE) + 1 + 2);
      expect(r.start).toBeGreaterThanOrEqual(0);
      expect(r.end).toBeLessThanOrEqual(N - 1);
    }
  });

  it("includes the pages actually on screen", () => {
    const top = 250 * STRIDE + 700;
    const r = visiblePageRange(N, PAGE_H, GAP, top, VIEW);
    expect(r.start).toBeLessThanOrEqual(250);
    expect(r.end).toBeGreaterThanOrEqual(251);
  });

  it("covers first and last page edges", () => {
    const first = visiblePageRange(N, PAGE_H, GAP, 0, VIEW);
    expect(first.start).toBe(0);
    const last = visiblePageRange(N, PAGE_H, GAP, N * STRIDE, VIEW);
    expect(last.end).toBe(N - 1);
    expect(last.start).toBeLessThanOrEqual(N - 1);
  });

  it("never returns indices outside 0..pageCount-1", () => {
    for (const top of [-5000, 0, 1e9]) {
      for (const n of [1, 2, 500]) {
        const r = visiblePageRange(n, PAGE_H, GAP, top, VIEW);
        expect(r.start).toBeGreaterThanOrEqual(0);
        expect(r.end).toBeLessThanOrEqual(n - 1);
        expect(r.start).toBeLessThanOrEqual(r.end);
      }
    }
  });
});
