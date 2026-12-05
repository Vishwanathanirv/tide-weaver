import { describe, expect, it } from "vitest";
import { TRIALS, cleanTrials, freshTrials, nextTrial, recordTrial, starText, starsFor, totalStars } from "../src/trials";

describe("trials", () => {
  it("have unique ids, sane limits and pars that get looser", () => {
    expect(new Set(TRIALS.map((t) => t.id)).size).toBe(TRIALS.length);
    for (const t of TRIALS) {
      expect(t.target).toBeGreaterThan(0);
      expect(t.par[0]).toBeLessThan(t.par[1]);
      expect(t.par[1]).toBeLessThan(t.limit);
    }
  });
  it("give stars by finish time", () => {
    const t = TRIALS[1];
    expect(starsFor(t, t.par[0])).toBe(3);
    expect(starsFor(t, t.par[0] + 0.1)).toBe(2);
    expect(starsFor(t, t.par[1])).toBe(2);
    expect(starsFor(t, t.par[1] + 1)).toBe(1);
  });
  it("keep the best stars and the best time, never worse", () => {
    const s = freshTrials();
    expect(recordTrial(s, 0, 20)).toEqual({ stars: 2, fastest: true });
    expect(recordTrial(s, 0, 30)).toEqual({ stars: 2, fastest: false });
    expect(recordTrial(s, 0, 10)).toEqual({ stars: 3, fastest: true });
    expect(s.best[0]).toBe(100);
    expect(totalStars(s)).toBe(3);
  });
  it("cleans odd saves", () => {
    expect(cleanTrials(null)).toEqual(freshTrials());
    const c = cleanTrials({ stars: [9, -1, "x"], best: [1e9] });
    expect(c.stars.slice(0, 3)).toEqual([3, 0, 0]);
    expect(c.best[0]).toBe(36000);
    expect(c.stars).toHaveLength(TRIALS.length);
  });
  it("steps through and draws stars", () => {
    expect(nextTrial(0)).toBe(1);
    expect(nextTrial(TRIALS.length - 1)).toBe(-1);
    expect(starText(2)).toBe("★★☆");
  });
});
