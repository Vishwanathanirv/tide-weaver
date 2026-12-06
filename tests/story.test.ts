import { describe, expect, it } from "vitest";
import { BEATS, BEAT_IDS, cleanStory, dueBeat, freshStory, lineSeconds } from "../src/story";
import { REALM_LEN } from "../src/realm";

describe("story", () => {
  it("beats are ordered and unique", () => {
    expect(new Set(BEAT_IDS).size).toBe(BEATS.length);
    for (let i = 1; i < BEATS.length; i++) expect(BEATS[i].at).toBeGreaterThan(BEATS[i - 1].at);
  });
  it("each chapter card sits on its realm", () => {
    const cards = BEATS.filter((b) => b.card && b.id.startsWith("c"));
    expect(cards).toHaveLength(5);
    cards.forEach((b, i) => expect(b.at).toBeGreaterThanOrEqual(i * REALM_LEN));
    cards.forEach((b, i) => expect(b.at).toBeLessThan((i + 1) * REALM_LEN));
  });
  it("the finale is last and lies inside the Hollow", () => {
    const e = BEATS[BEATS.length - 1];
    expect(e.finale).toBe(true);
    expect(e.at).toBeGreaterThan(4 * REALM_LEN);
    expect(e.at).toBeLessThan(5 * REALM_LEN);
  });
  it("dueBeat hands out each beat once", () => {
    const fired = new Set<string>();
    expect(dueBeat(100, [], fired)).toBeNull();
    const p = dueBeat(700, [], fired)!;
    expect(p.id).toBe("p");
    fired.add(p.id);
    expect(dueBeat(700, [], fired)).toBeNull();
    expect(dueBeat(700, ["p"], new Set())).toBeNull();
  });
  it("cleans a damaged save", () => {
    expect(cleanStory(null)).toEqual(freshStory());
    expect(cleanStory({ seen: ["p", "p", "zzz", 4], lit: -3, on: false })).toEqual({ seen: ["p"], lit: 0, on: false });
  });
  it("lines stay up long enough to read", () => {
    for (const b of BEATS) for (const l of b.lines) expect(lineSeconds(l)).toBeGreaterThan(2);
  });
});
