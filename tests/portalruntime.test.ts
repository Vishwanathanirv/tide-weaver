import { afterEach, describe, expect, it, vi } from "vitest";

type Settings = { muteAudio?: boolean };
const fakeWindow = (settings: Settings, listeners: ((s: Settings) => void)[]) => ({
  CrazyGames: { SDK: { init: async () => {}, game: { settings, addSettingsChangeListener: (l: (s: Settings) => void) => listeners.push(l) } } },
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("portal runtime", () => {
  it("keeps the host's mute apart from the player's toggle and follows changes", async () => {
    vi.stubEnv("VITE_PORTAL_BUILD", "true");
    const listeners: ((s: Settings) => void)[] = [];
    vi.stubGlobal("window", fakeWindow({ muteAudio: true }, listeners));
    const p = await import("../src/portal");
    let calls = 0;
    await p.initPortal(() => calls++);
    expect(p.PORTAL_BUILD).toBe(true);
    expect(p.forcedMute()).toBe(true);
    listeners[0]({ muteAudio: false });
    expect(p.forcedMute()).toBe(false);
    expect(calls).toBeGreaterThanOrEqual(2);
  });
  it("mutes for the length of an ad", async () => {
    vi.stubEnv("VITE_PORTAL_BUILD", "true");
    vi.stubGlobal("window", fakeWindow({}, []));
    const p = await import("../src/portal");
    await p.initPortal(() => {});
    expect(p.forcedMute()).toBe(false);
    p.setAdPlaying(true);
    expect(p.forcedMute()).toBe(true);
    p.setAdPlaying(false);
    expect(p.forcedMute()).toBe(false);
  });
  it("does nothing outside a portal build, even when an SDK is present", async () => {
    vi.stubEnv("VITE_PORTAL_BUILD", "false");
    vi.stubGlobal("window", fakeWindow({ muteAudio: true }, []));
    const p = await import("../src/portal");
    await p.initPortal(() => {});
    expect(p.PORTAL_BUILD).toBe(false);
    expect(p.forcedMute()).toBe(false);
  });
});
