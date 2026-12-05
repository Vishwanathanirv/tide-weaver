import { describe, expect, it } from "vitest";
import { BOOST_EVERY, BOOST_FROM, BOOST_KINDS, gainOf, orbAt, orbsIn, touches } from "../src/boosts";
import { GAP_MAX, GAP_START, hunterStep, makeHunter } from "../src/hunter";

describe("boosts", () => {
  it("hang in the same place every time and keep their order", () => {
    for (let s = 0; s < 40; s++) {
      expect(orbAt(s)).toEqual(orbAt(s));
      if (s > 0) expect(orbAt(s).x).toBeGreaterThan(orbAt(s - 1).x);
      expect(orbAt(s).x).toBeGreaterThan(BOOST_FROM - 1000);
    }
  });
  it("use every kind over a long run", () => {
    const seen = new Set<string>();
    for (let s = 0; s < 60; s++) seen.add(orbAt(s).kind);
    expect(seen.size).toBe(BOOST_KINDS.length);
  });
  it("lists exactly the orbs in a window", () => {
    const got = orbsIn(0, 100 * BOOST_EVERY).filter((o) => o.kind !== "lamp").map((o) => o.slot);
    const all = Array.from({ length: 110 }, (_, i) => orbAt(i)).filter((o) => o.x <= 100 * BOOST_EVERY).map((o) => o.slot);
    expect(got).toEqual(all);
  });
  it("are caught only inside their ring", () => {
    const o = orbAt(3);
    expect(touches(o, 500, o.x + 10, 520)).toBe(true);
    expect(touches(o, 500, o.x + 400, 500)).toBe(false);
  });
  it("each give something", () => {
    for (const k of BOOST_KINDS) {
      const g = gainOf(k);
      expect(g.light + g.gap + g.echo).toBeGreaterThan(0);
    }
  });
  it("echo makes the Hunter fall behind a rider on the ground", () => {
    const run = (lure: boolean): number => {
      const h = makeHunter();
      h.active = true;
      h.gap = GAP_START;
      h.speed = 700;
      for (let i = 0; i < 300; i++) hunterStep(h, 1 / 60, { x: 20000, speed: 900, grounded: true, under: false, lure });
      return h.gap;
    };
    expect(run(true)).toBeGreaterThan(run(false));
    expect(GAP_MAX).toBeGreaterThan(0);
  });
});

import { Governor } from "../src/governor";
describe("the pixel lock", () => {
  it("keeps the governor from changing a locked scale and returns it afterwards", () => {
    const g = new Governor();
    g.setBudget(0.9);
    g.lock(0.3);
    g.setBudget(0.8);
    expect(g.scale).toBe(0.3);
    for (let i = 0; i < 600; i++) expect(g.sample(40, true)).toBe(false);
    expect(g.scale).toBe(0.3);
    g.unlock();
    expect(g.scale).toBe(0.8);
    expect(g.locked).toBe(false);
  });
});

import { LAMP_LIFT, lampAt } from "../src/boosts";
import { REALM_LEN, realmAt, makeMix } from "../src/realm";
describe("lamps of the Hollow", () => {
  it("hang inside the Hollow, three to a stretch, high up", () => {
    const m = makeMix();
    for (let n = 0; n < 6; n++) {
      const xs = [0, 1, 2].map((j) => lampAt(n, j));
      for (const o of xs) {
        realmAt(o.x, m);
        expect(m.a).toBe(4);
        expect(m.b).toBe(4);
        expect(o.lift).toBe(LAMP_LIFT);
        expect(o.kind).toBe("lamp");
      }
      expect(new Set(xs.map((o) => o.slot)).size).toBe(3);
      expect(xs[0].x).toBeLessThan(xs[1].x);
      expect(xs[2].x).toBeLessThan((n * 5 + 5) * REALM_LEN);
    }
  });
  it("are listed with the boosts and caught only in their wider ring", () => {
    const o = lampAt(0, 1);
    expect(orbsIn(o.x - 10, o.x + 10).some((q) => q.slot === o.slot)).toBe(true);
    expect(touches(o, 3000, o.x + 200, 3000)).toBe(true);
    expect(touches(o, 3000, o.x + 300, 3000)).toBe(false);
  });
});
