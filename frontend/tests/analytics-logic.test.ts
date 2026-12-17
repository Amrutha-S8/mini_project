import { describe, expect, test } from "bun:test";
import { busiestHour, change, labelIndexes, monotonePath, niceScale, share } from "../src/analytics/logic";

/** Every y value the cubic segments of a path pass through, sampled finely. */
function sampleY(d: string): number[] {
  const nums = d.replace(/[MC]/g, " ").trim().split(/[\s,]+/).map(Number);
  const ys: number[] = [];
  let y0 = nums[1];
  for (let i = 2; i + 5 < nums.length; i += 6) {
    const [, c1, , c2, , y1] = nums.slice(i, i + 6);
    for (let k = 0; k <= 50; k++) {
      const t = k / 50, u = 1 - t;
      ys.push(u * u * u * y0 + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t * y1);
    }
    y0 = y1;
  }
  return ys;
}

describe("niceScale", () => {
  test("no data gives a 0..1 axis", () => {
    expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] });
  });
  test("top is a round number at or above the max", () => {
    for (const m of [1, 3, 7, 14, 23, 99, 101, 640]) {
      const s = niceScale(m);
      expect(s.max).toBeGreaterThanOrEqual(m);
      expect(s.ticks[0]).toBe(0);
      expect(s.ticks.at(-1)).toBe(s.max);
    }
    expect(niceScale(14).max).toBe(15);
  });
  test("ticks are whole numbers", () => {
    for (const m of [1, 2, 3, 5]) expect(niceScale(m, 4).ticks.every(Number.isInteger)).toBe(true);
  });
});

describe("monotonePath", () => {
  test("empty and single point", () => {
    expect(monotonePath([])).toBe("");
    expect(monotonePath([{ x: 5, y: 9 }])).toBe("M5,9");
  });
  test("never goes below zero (larger y in SVG) or above the highest point", () => {
    // y = 100 is the zero line; values 0,0,10,0,0,14,1
    const vals = [0, 0, 10, 0, 0, 14, 1];
    const pts = vals.map((v, i) => ({ x: i * 40, y: 100 - v * 5 }));
    const ys = sampleY(monotonePath(pts));
    expect(Math.max(...ys)).toBeLessThanOrEqual(100 + 1e-6);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(100 - 14 * 5 - 1e-6);
  });
  test("passes through every point", () => {
    const pts = [{ x: 0, y: 10 }, { x: 10, y: 30 }, { x: 20, y: 5 }];
    const d = monotonePath(pts);
    expect(d.startsWith("M0,10")).toBe(true);
    expect(d).toContain("10,30");
    expect(d.endsWith("20,5")).toBe(true);
  });
});

describe("labelIndexes", () => {
  test("labels everything when it fits", () => {
    expect(labelIndexes(4, 6)).toEqual([0, 1, 2, 3]);
  });
  test("thins labels, always keeps the last, stays within the limit", () => {
    const idx = labelIndexes(31, 8);
    expect(idx.at(-1)).toBe(30);
    expect(idx.length).toBeLessThanOrEqual(8);
    const gaps = idx.slice(1).map((v, i) => v - idx[i]);
    expect(new Set(gaps).size).toBe(1);
  });
});

describe("change vs previous period", () => {
  test("percent change from real counts", () => {
    expect(change(34, 13)).toEqual({ text: "+162%", dir: "up" });
    expect(change(5, 10)).toEqual({ text: "-50%", dir: "down" });
    expect(change(4, 4)).toEqual({ text: "0%", dir: "flat" });
  });
  test("no made-up percentage when the previous period was empty", () => {
    expect(change(7, 0)).toEqual({ text: "None in previous period", dir: "none" });
    expect(change(0, 0)).toEqual({ text: "No change", dir: "flat" });
  });
  test("no comparison for all time", () => {
    expect(change(10, null).dir).toBe("none");
    expect(change(10, undefined).text).toBe("");
  });
});

describe("share and busiestHour", () => {
  test("share is null for an empty period", () => {
    expect(share(0, 0)).toBeNull();
    expect(share(22, 34)).toBe(65);
  });
  test("busiest hour", () => {
    expect(busiestHour([{ hour: 3, total: 0 }])).toBeNull();
    expect(busiestHour([{ hour: 4, total: 8 }, { hour: 18, total: 8 }, { hour: 9, total: 2 }])).toEqual({ hour: 4, total: 8 });
  });
});

describe("ranges and durations", () => {
  test("every range has a comparison text; durations read as hours and minutes", async () => {
    const { RANGE_TEXT, hoursText, bucketLabel } = await import("../src/analytics/logic");
    for (const r of ["today", "24h", "7d", "30d", "90d", "custom"] as const) expect(RANGE_TEXT[r].length).toBeGreaterThan(0);
    expect(hoursText(3600 + 5 * 60)).toBe("1 h 05 min");
    expect(hoursText(59)).toBe("0 min");
    expect(bucketLabel(new Date(2026, 9, 1).getTime() / 1000, "month", "all")).toBe("Oct 26");
  });
});
