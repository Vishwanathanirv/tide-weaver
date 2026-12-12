/**
 * Portal runtime. In a portal build (VITE_PORTAL_BUILD=true) the host's SDK is started once, and the
 * host's mute setting is kept apart from the player's own sound toggle: the host wins, and the toggle
 * can never switch sound back on while the host has it off. In every other build all of this does nothing.
 */
interface CgSettings {
  muteAudio?: boolean;
}
interface CgSdk {
  init?: () => Promise<void>;
  game?: { settings?: CgSettings; addSettingsChangeListener?: (l: (s: CgSettings) => void) => void };
}

export const PORTAL_BUILD = import.meta.env.VITE_PORTAL_BUILD === "true";

let hostMuted = false;
let adPlaying = false;
let onChange: () => void = () => {};

/** Sound must be off while the host asks for it or an ad is on screen. */
export const forcedMute = (): boolean => hostMuted || adPlaying;

export function setAdPlaying(on: boolean): void {
  adPlaying = on;
  onChange();
}

/** Starts the host SDK when this is a portal build. `changed` is called whenever forced mute may have changed. */
export async function initPortal(changed: () => void): Promise<void> {
  onChange = changed;
  if (!PORTAL_BUILD || typeof window === "undefined") return;
  const sdk = (window as unknown as { CrazyGames?: { SDK?: CgSdk } }).CrazyGames?.SDK;
  if (!sdk?.init) return;
  try {
    await sdk.init();
    hostMuted = !!sdk.game?.settings?.muteAudio;
    sdk.game?.addSettingsChangeListener?.((s) => {
      hostMuted = !!s.muteAudio;
      onChange();
    });
    onChange();
  } catch {
    /* the game plays without the host SDK */
  }
}
