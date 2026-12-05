import { describe, expect, it } from "vitest";
import { Terrain } from "../src/terrain";
import { cleanTemper, freshTemper, temperRun, temperScale } from "../src/temper";
import { REALM_LEN } from "../src/realm";
import { decode, encode } from "../src/ghost";

describe("adaptive ground", () => {
  it("eases after two early endings and sharpens after two long rides, within one step", () => {
    const s = freshTemper();
    expect(temperRun(s, 1)).toBe(0);
    expect(temperRun(s, 1)).toBe(-1);
    expect(s.t).toBe(-1);
    temperRun(s, 1);
    temperRun(s, 1);
    expect(s.t).toBe(-1);
    temperRun(s, 7);
    expect(temperRun(s, 7)).toBe(1);
    expect(s.t).toBe(0);
  });
  it("a middling run breaks a streak", () => {
    const s = freshTemper();
    temperRun(s, 1);
    temperRun(s, 4);
    expect(temperRun(s, 1)).toBe(0);
  });
  it("never touches the opening: the first realm is identical at every temper", () => {
    for (const x of [0, 3000, 9000, REALM_LEN - 900]) expect(new Terrain(5, 1).height(x)).toBe(new Terrain(5, -1).height(x));
  });
  it("changes later ground, and slopes agree with heights", () => {
    const a = new Terrain(5, 1);
    const b = new Terrain(5, -1);
    expect(a.height(REALM_LEN * 1.5)).not.toBe(b.height(REALM_LEN * 1.5));
    for (const t of [-1, 0, 1]) {
      const g = new Terrain(9, t);
      for (let x = REALM_LEN * 1.2; x < REALM_LEN * 5.8; x += 337) {
        const fd = (g.height(x + 0.5) - g.height(x - 0.5)) / 1;
        expect(Math.abs(fd - g.slope(x))).toBeLessThan(0.02);
      }
    }
  });
  it("scales by one fifth per step and cleans a save", () => {
    expect(temperScale(0)).toBe(1);
    expect(temperScale(1)).toBeCloseTo(1.2);
    expect(temperScale(-5)).toBeCloseTo(0.8);
    expect(cleanTemper({ t: 9, early: -3, long: "x" })).toEqual({ t: 1, early: 0, long: 0 });
  });
  it("travels in a ghost", () => {
    for (const t of [-1, 0, 1]) {
      const g = decode(encode({ seed: 7, hazards: true, board: "wake", magnet: 1, core: 2, boost: 3, score: 100, end: 600, frames: [3, 9], kinds: [0, 1], temper: t }));
      expect(g?.temper).toBe(t);
    }
  });
});
