import { describe, expect, it } from "vitest";
import { PACE_GLIDE, PACE_TENSION, paceCalm } from "../src/pace";

describe("pacing", () => {
  it("is tense for 45 s, then glides for 20 s, then repeats", () => {
    expect(paceCalm(0)).toBe(false);
    expect(paceCalm(PACE_TENSION - 0.1)).toBe(false);
    expect(paceCalm(PACE_TENSION)).toBe(true);
    expect(paceCalm(PACE_TENSION + PACE_GLIDE - 0.1)).toBe(true);
    expect(paceCalm(PACE_TENSION + PACE_GLIDE)).toBe(false);
    expect(paceCalm(2 * (PACE_TENSION + PACE_GLIDE) + 50)).toBe(true);
  });
});
