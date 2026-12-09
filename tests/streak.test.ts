import { describe, expect, it } from "vitest";
import { NO_STREAK, advance } from "../src/streak";

describe("daily streak", () => {
  it("starts at one and ignores a second run the same day", () => {
    const a = advance(NO_STREAK, "2026-12-01");
    expect(a).toEqual({ last: "2026-12-01", days: 1, freezes: 0 });
    expect(advance(a, "2026-12-01")).toBe(a);
  });
  it("grows on consecutive days and earns a freeze every third day", () => {
    let s = NO_STREAK;
    for (const d of ["2026-12-01", "2026-12-02", "2026-12-03"]) s = advance(s, d);
    expect(s).toEqual({ last: "2026-12-03", days: 3, freezes: 1 });
  });
  it("a freeze covers one missed day, and two missed days break it", () => {
    const s = { last: "2026-12-03", days: 3, freezes: 1 };
    expect(advance(s, "2026-12-05")).toEqual({ last: "2026-12-05", days: 4, freezes: 0 });
    expect(advance(s, "2026-12-06")).toEqual({ last: "2026-12-06", days: 1, freezes: 1 });
  });
  it("works across month and year ends and keeps at most two freezes", () => {
    expect(advance({ last: "2026-12-31", days: 5, freezes: 0 }, "2027-01-01").days).toBe(6);
    expect(advance({ last: "2026-12-02", days: 5, freezes: 2 }, "2026-12-03").freezes).toBe(2);
  });
  it("ignores a bad date", () => {
    const s = { last: "2026-12-01", days: 2, freezes: 0 };
    expect(advance(s, "nope")).toBe(s);
  });
});
