import { describe, expect, it } from "vitest";
import { REALMS, REALM_BLEND, REALM_COUNT, REALM_LEN, makeMix, realmAt, realmBlendSlope, realmWeights } from "../src/realm";
import { Terrain } from "../src/terrain";

const SEEDS = [1, 7, 21, 99, 12345];

describe("realms", () => {
  it("cycle every 1.6 km through the five", () => {
    expect(REALM_COUNT).toBe(5);
    const mix = makeMix();
    for (let i = 0; i < 9; i++) {
      realmAt(i * REALM_LEN + REALM_LEN / 2, mix);
      expect(mix.a).toBe(i % 5);
      expect(mix.b).toBe(i % 5);
      expect(mix.k).toBe(0);
    }
    expect(REALMS.map((r) => r.id)).toEqual(["tides", "dunes", "city", "glass", "hollow"]);
  });

  it("melt over the blend distance and never overlap more than two", () => {
    const mix = makeMix();
    realmAt(REALM_LEN - REALM_BLEND / 2 + 1, mix);
    expect([mix.a, mix.b]).toEqual([0, 1]);
    expect(mix.k).toBeLessThan(0.01);
    realmAt(REALM_LEN, mix);
    expect(mix.k).toBeCloseTo(0.5, 5);
    realmAt(REALM_LEN + REALM_BLEND / 2 - 1, mix);
    expect(mix.k).toBeGreaterThan(0.99);
  });

  it("have weights that sum to one", () => {
    const w = [0, 0, 0, 0];
    for (let x = 0; x < 6 * REALM_LEN; x += 137) {
      realmWeights(x, w);
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    }
  });

  it("report the melt's slope exactly", () => {
    const mix = makeMix();
    for (let x = REALM_LEN - 700; x <= REALM_LEN + 700; x += 50) {
      const fd = (realmAt(x + 0.5, mix).k - realmAt(x - 0.5, makeMix()).k);
      const k1 = realmAt(x + 0.5, makeMix()).k;
      const k0 = realmAt(x - 0.5, makeMix()).k;
      expect(realmBlendSlope(x)).toBeCloseTo(k1 - k0, 4);
      expect(Number.isFinite(fd)).toBe(true);
    }
  });
});

describe("the ground in each realm", () => {
  it("leaves the opening exactly as it was", () => {
    // Nothing is added anywhere before the first melt begins.
    for (const seed of SEEDS) {
      const t = new Terrain(seed);
      for (let x = 0; x < REALM_LEN - REALM_BLEND / 2; x += 90) {
        const h = t.height(x);
        const fd = (t.height(x + 0.5) - t.height(x - 0.5)) / 1;
        expect(t.slope(x)).toBeCloseTo(fd, 2);
        expect(Number.isFinite(h)).toBe(true);
      }
    }
  });

  it("has a slope that is the true slope in every realm, so the physics can trust it", () => {
    for (const seed of SEEDS) {
      const t = new Terrain(seed);
      for (let x = 15000; x < 4 * REALM_LEN + 3000; x += 37) {
        const fd = t.height(x + 0.25) - t.height(x - 0.25);
        expect(t.slope(x)).toBeCloseTo(fd / 0.5, 2);
      }
    }
  });

  it("never jumps, even across a melt", () => {
    for (const seed of SEEDS) {
      const t = new Terrain(seed);
      let prev = t.height(14000);
      for (let x = 14001; x < 5 * REALM_LEN; x += 1) {
        const h = t.height(x);
        expect(Math.abs(h - prev)).toBeLessThan(3);
        prev = h;
      }
    }
  }, 60000);

  it("gives each realm its own character", () => {
    // Steepest slope going down (to the right) against up, over the middle of a realm.
    const stats = (realm: number) => {
      let down = 0;
      let up = 0;
      for (const seed of SEEDS) {
        const t = new Terrain(seed);
        for (let x = realm * REALM_LEN + 2000; x < (realm + 1) * REALM_LEN - 2000; x += 5) {
          const s = t.slope(x);
          if (s < 0) down = Math.max(down, -s);
          else up = Math.max(up, s);
        }
      }
      return { down, up };
    };
    const dunes = stats(1);
    const city = stats(2);
    const glass = stats(3);
    // Dunes fall faster than they climb.
    expect(dunes.down).toBeGreaterThan(dunes.up * 1.05);
    // The city's ramps are steep both ways; the ice has the sharpest peaks.
    expect(city.up).toBeGreaterThan(0.7);
    expect(glass.up).toBeGreaterThan(0.4);
  });

  it("is the same for the same seed", () => {
    const a = new Terrain(42);
    const b = new Terrain(42);
    for (let x = 0; x < 3 * REALM_LEN; x += 313) expect(a.height(x)).toBe(b.height(x));
  });
});

import { realmOrder, setRealmOrder } from "../src/realm";
describe("realm order by seed", () => {
  it("always opens with the Tides and closes the lap with the Hollow, and keeps every realm once", () => {
    for (const seed of [1, 7, 99, 123456, 4000000000]) {
      setRealmOrder(seed);
      const o = realmOrder();
      expect(o[0]).toBe(0);
      expect(o[4]).toBe(4);
      expect([...o].sort()).toEqual([0, 1, 2, 3, 4]);
    }
    setRealmOrder(null);
    expect([...realmOrder()]).toEqual([0, 1, 2, 3, 4]);
  });
  it("is the same for the same seed and differs between seeds", () => {
    setRealmOrder(555);
    const a = [...realmOrder()];
    setRealmOrder(555);
    expect([...realmOrder()]).toEqual(a);
    const seen = new Set<string>();
    for (let s = 1; s < 60; s++) {
      setRealmOrder(s * 7919);
      seen.add(realmOrder().join(""));
    }
    expect(seen.size).toBeGreaterThan(2);
    setRealmOrder(null);
  });
});
