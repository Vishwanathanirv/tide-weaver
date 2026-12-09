import { describe, expect, it } from "vitest";
import { BEACON_EVERY, BEACON_FROM, beaconIndexAt, beaconX, beaconsIn } from "../src/beacons";
import { MAST_H, beastY } from "../src/beasts";
import { Terrain } from "../src/terrain";
import { makeEvents, makeSpirit, step } from "../src/physics";

describe("beacons", () => {
  it("stand at fixed, evenly spaced places", () => {
    expect(beaconX(0)).toBe(BEACON_FROM);
    expect(beaconX(3) - beaconX(2)).toBe(BEACON_EVERY);
  });
  it("count the newest one passed", () => {
    expect(beaconIndexAt(0)).toBe(-1);
    expect(beaconIndexAt(BEACON_FROM - 1)).toBe(-1);
    expect(beaconIndexAt(BEACON_FROM)).toBe(0);
    expect(beaconIndexAt(BEACON_FROM + BEACON_EVERY * 2.5)).toBe(2);
  });
  it("list exactly the towers in a window", () => {
    expect(beaconsIn(0, 14000)).toEqual([]);
    expect(beaconsIn(BEACON_FROM - 10, BEACON_FROM + BEACON_EVERY + 10)).toEqual([0, 1]);
  });
});

describe("dangers", () => {
  const find = (kind: string, seed: number) => {
    const t = new Terrain(seed, 0);
    for (let c = 3; c < 600; c++) {
      const b = t.chunk(c).beasts.find((q) => q.kind === kind);
      if (b) return { t, b };
    }
    throw new Error("none");
  };
  it("a shark bites a swimmer who passes beside it, but not when hazards are off", () => {
    const { t, b } = find("shark", 11);
    for (const hazards of [true, false]) {
      const s = makeSpirit(t);
      const x = (b.x0 + b.x1) / 2;
      s.under = true;
      s.x = s.px = x - 30;
      s.y = s.py = beastY(b, x) - 40;
      s.vx = 500;
      s.vy = 0;
      const ev = makeEvents();
      let crashed = "";
      for (let i = 0; i < 20 && !crashed; i++) {
        step(s, t, true, ev, 1 / 60, hazards);
        if (ev.crash) crashed = ev.crash;
      }
      expect(crashed).toBe(hazards ? "shark" : "");
    }
  });
  it("a boat's mast stops a flier at deck height, and not one far above it", () => {
    const { t, b } = find("boat", 21);
    const mx = (b.x0 + b.x1) / 2;
    const run = (dy: number): string => {
      const s = makeSpirit(t);
      s.x = s.px = mx - 12;
      s.y = s.py = beastY(b, mx) + dy;
      s.vx = 700;
      s.vy = 0;
      const ev = makeEvents();
      for (let i = 0; i < 6; i++) {
        step(s, t, false, ev, 1 / 60, true);
        if (ev.crash) return ev.crash;
      }
      return "";
    };
    expect(run(MAST_H / 2)).toBe("mast");
    expect(run(MAST_H + 400)).toBe("");
  });
});

describe("close calls", () => {
  it("skimming a shark just above its bite pays once and is not a crash", () => {
    const t = new Terrain(11, 0);
    let b;
    for (let c = 3; c < 600 && !b; c++) b = t.chunk(c).beasts.find((q) => q.kind === "shark");
    const x = (b!.x0 + b!.x1) / 2;
    const s = makeSpirit(t);
    s.under = true;
    s.x = s.px = x - 30;
    s.y = s.py = beastY(b!, x) - 140;
    s.vx = 400;
    s.vy = 0;
    const ev = makeEvents();
    let grazes = 0;
    for (let i = 0; i < 3; i++) {
      step(s, t, true, ev, 1 / 60, true);
      expect(ev.crash).toBe("");
      if (ev.graze) grazes++;
    }
    expect(grazes).toBe(1);
  });
});
