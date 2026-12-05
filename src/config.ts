/**
 * The tuning manifest: the numbers that decide how the game feels, in one place. Change one here
 * and every system that reads it follows. Nothing in here touches the physics, so seeds and ghosts
 * are unaffected.
 */
export const MASTER_CONFIG = {
  camera: {
    /** How much the view widens for each flow tier (0 to 3), so a clean ride opens up the picture. */
    flowWiden: 0.018,
  },
  telegraph: {
    /** Frames of warning (60 a second) before a spike rises. About a quarter of a second. */
    frames: 15,
  },
  shadow: {
    /** Strongest alpha of the contact shadow under an airborne rider. */
    maxAlpha: 0.34,
  },
  blooms: {
    /** How long a bloom planted by a perfect landing stays, in seconds. */
    lifetime: 90,
  },
  hunter: {
    /** The distance from which a hunt can start, in world units. */
    from: 12000,
  },
} as const;
