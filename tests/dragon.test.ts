import { describe, expect, it } from "vitest";
import { DRAGON_EVERY, DRAGON_FROM, RIDE_TIME, dragonAt, dragonsIn } from "../src/dragon";
import { Terrain } from "../src/terrain";
import { makeEvents, makeSpirit, step } from "../src/physics";

describe("dragons", () => {
  it("coil in the same place every time and keep their order", () => {
    for (let n = 0; n < 30; n++) {
      expect(dragonAt(n)).toEqual(dragonAt(n));
      if (n > 0) expect(dragonAt(n).x).toBeGreaterThan(dragonAt(n - 1).x);
      expect(dragonAt(n).x).toBeGreaterThan(DRAGON_FROM - 1000);
    }
  });
  it("lists exactly the dragons in a window", () => {
    const got = dragonsIn(0, 20 * DRAGON_EVERY).map((d) => d.n);
    const all = Array.from({ length: 24 }, (_, i) => dragonAt(i)).filter((d) => d.x <= 20 * DRAGON_EVERY).map((d) => d.n);
    expect(got).toEqual(all);
  });
  it("carry a rider that flies into one, hold them up, then let go", () => {
    const t = new Terrain(1234, 0);
    const s = makeSpirit(t);
    s.dragonNext = 0;
    const d = dragonAt(0);
    s.x = s.px = d.x - 60;
    s.y = s.py = t.height(d.x) + d.lift;
    s.vx = 900;
    s.vy = 0;
    const ev = makeEvents();
    let on = false;
    let off = false;
    let steps = 0;
    while (!off && steps < 60 * 20) {
      step(s, t, false, ev, 1 / 60, true);
      steps++;
      if (ev.dragonOn) on = true;
      if (ev.dragonOff) off = true;
      if (on && !off) expect(ev.crash).toBe("");
    }
    expect(on).toBe(true);
    expect(off).toBe(true);
    expect(steps / 60).toBeGreaterThan(RIDE_TIME - 1);
    expect(s.dragonNext).toBe(1);
  });
  it("stay off when a run has no dragons", () => {
    const t = new Terrain(5, 0);
    const s = makeSpirit(t);
    const d = dragonAt(0);
    s.x = s.px = d.x - 60;
    s.y = s.py = t.height(d.x) + d.lift;
    const ev = makeEvents();
    step(s, t, false, ev, 1 / 60, true);
    expect(ev.dragonOn).toBe(false);
  });
});
