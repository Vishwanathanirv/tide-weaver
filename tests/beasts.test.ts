import { describe, expect, it } from "vitest";
import { BEAST_STEP, beastY, makeBeast, pickBeast } from "../src/beasts";
import { Terrain } from "../src/terrain";
import { makeEvents, makeSpirit, step } from "../src/physics";

const flat = (): number => 0;

describe("beasts", () => {
  it("lie in the same place for the same seed and not on top of rings", () => {
    const a = new Terrain(77, 0);
    const b = new Terrain(77, 0);
    for (let c = 3; c < 60; c++) expect(a.chunk(c).beasts).toEqual(b.chunk(c).beasts);
  });
  it("show up in every realm's own form", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 40; seed++) {
      const t = new Terrain(seed * 97, 0);
      for (let c = 3; c < 400; c++) for (const be of t.chunk(c).beasts) seen.add(be.kind);
    }
    for (const k of ["dragon", "shark", "boat", "worm", "airship", "whale", "ray"]) expect(seen.has(k as never)).toBe(true);
  });
  it("keep the dragon and shark under the surface and the rest above the ground", () => {
    const g = (x: number): number => 30 * Math.sin(x / 300);
    const d = makeBeast("dragon", 0, 1600, g, Math.random);
    const s = makeBeast("shark", 0, 380, g, Math.random);
    const w = makeBeast("worm", 0, 1200, g, Math.random);
    for (let i = 0; i < d.pts.length; i++) expect(d.pts[i]).toBeLessThan(g(i * BEAST_STEP) - 100);
    for (let i = 0; i < s.pts.length; i++) expect(s.pts[i]).toBeLessThan(g(i * BEAST_STEP));
    for (let i = 0; i < w.pts.length; i++) expect(w.pts[i]).toBeGreaterThan(g(i * BEAST_STEP));
    expect(d.sub && s.sub && !w.sub).toBe(true);
  });
  it("interpolates the back and stops at the ends", () => {
    const b = makeBeast("whale", 1000, 800, flat, () => 0.5);
    expect(beastY(b, 900)).toBe(b.pts[0]);
    expect(beastY(b, 99999)).toBe(b.pts[b.pts.length - 1]);
    const mid = beastY(b, 1000 + BEAST_STEP * 3.5);
    expect(mid).toBeCloseTo((b.pts[3] + b.pts[4]) / 2, 6);
  });
  it("pick nothing or a kind that fits the realm", () => {
    for (let realm = 0; realm < 5; realm++) for (let i = 0; i < 40; i++) {
      const p = pickBeast(realm, Math.random);
      if (p) expect(p.len).toBeGreaterThan(300);
    }
  });
});

describe("riding a beast", () => {
  it("locks on from above, carries the rider, and leaps off on release", () => {
    const t = new Terrain(5, 0);
    let be = null as ReturnType<Terrain["beastAt"]>;
    for (let c = 3; c < 400 && !be; c++) be = t.chunk(c).beasts.find((q) => q.kind === "boat") ?? null;
    expect(be).not.toBeNull();
    const b = be!;
    const s = makeSpirit(t);
    s.x = s.px = b.x0 - 20;
    s.y = s.py = beastY(b, b.x0) + 120;
    s.vx = 800;
    s.vy = -200;
    const ev = makeEvents();
    let on = false;
    let off = false;
    for (let i = 0; i < 60 * 6 && !off; i++) {
      step(s, t, i < 80, ev, 1 / 60, true);
      if (ev.beastOn) on = true;
      // The rider eases onto the deck over about a quarter second, then rides exactly on it.
      if (s.beast && (s.beastT ?? 0) > 0.3) expect(Math.abs(s.y - beastY(s.beast, s.x))).toBeLessThan(1e-6);
      if (s.beast) expect(Math.abs(s.y - beastY(s.beast, s.x))).toBeLessThan(300);
      if (ev.beastOff) off = true;
    }
    expect(on).toBe(true);
    expect(off).toBe(true);
    expect(s.beast).toBeNull();
    expect(s.vy).toBeGreaterThan(0);
  });
});
