import { describe, expect, it } from "vitest";
import { Damp, Spring, approach, flow, inOutCubic, outBack, outCubic, outElastic } from "../src/ease";

describe("ease", () => {
  it("curves start at 0 and end at 1", () => {
    for (const f of [outCubic, inOutCubic, outBack, outElastic]) {
      expect(f(0)).toBeCloseTo(0, 5);
      expect(f(1)).toBeCloseTo(1, 5);
    }
    expect(outBack(0.7)).toBeGreaterThan(1);
  });
  it("approach is frame-rate independent", () => {
    const a = 1 - (1 - approach(1 / 60, 5)) ** 60;
    expect(a).toBeCloseTo(approach(1, 5), 6);
  });
  it("Damp reaches the target without overshoot", () => {
    const d = new Damp(0);
    let max = 0;
    for (let i = 0; i < 600; i++) max = Math.max(max, d.step(10, 1 / 60, 0.3));
    expect(d.x).toBeCloseTo(10, 2);
    expect(max).toBeLessThanOrEqual(10.0001);
  });
  it("Spring settles and survives a long frame", () => {
    const s = new Spring(0);
    s.step(1, 0.5);
    for (let i = 0; i < 300; i++) s.step(1, 1 / 60);
    expect(s.x).toBeCloseTo(1, 3);
  });
  it("flow stays in range", () => {
    for (let i = 0; i < 500; i++) expect(Math.abs(flow(i * 0.013, 2))).toBeLessThanOrEqual(1);
  });
});
