import { describe, expect, it } from "vitest";
import { NIGHTS, applyRun, campaignDone, cleanNights, endingOf, freshNights, type NightRun } from "../src/nights";

const run = (o: Partial<NightRun> = {}): NightRun => ({ km: 0, hid: 0, outran: 0, boosts: 0, caught: false, ...o });

describe("nights", () => {
  it("has seven nights, each with a goal", () => {
    expect(NIGHTS).toHaveLength(7);
    for (const n of NIGHTS) expect(n.n).toBeGreaterThan(0);
  });
  it("finishes a night only when its goal is met in one run", () => {
    const s = freshNights();
    expect(applyRun(s, run({ km: 1.9 }))).toBe(false);
    expect(s.done).toBe(0);
    expect(applyRun(s, run({ km: 2.1 }))).toBe(true);
    expect(s.done).toBe(1);
  });
  it("counts hides, escapes and being caught across runs", () => {
    const s = freshNights();
    applyRun(s, run({ hid: 1, outran: 2, caught: true }));
    expect(s).toMatchObject({ hid: 1, outran: 2, caught: 1 });
  });
  it("ends after the seventh night and stops counting nights", () => {
    const s = freshNights();
    for (let i = 0; i < 20; i++) applyRun(s, run({ km: 9, hid: 2, outran: 2, boosts: 3 }));
    expect(campaignDone(s)).toBe(true);
    expect(s.done).toBe(7);
  });
  it("picks the ending from how you got away", () => {
    expect(endingOf({ done: 7, hid: 5, outran: 1, caught: 1 })).toBe("unseen");
    expect(endingOf({ done: 7, hid: 1, outran: 5, caught: 1 })).toBe("outrun");
    expect(endingOf({ done: 7, hid: 1, outran: 1, caught: 6 })).toBe("found");
  });
  it("cleans anything odd in a save", () => {
    expect(cleanNights(null)).toEqual(freshNights());
    expect(cleanNights({ done: 99, hid: -4, outran: "x", caught: 2.9 })).toEqual({ done: 7, hid: 0, outran: 0, caught: 2 });
  });
});
