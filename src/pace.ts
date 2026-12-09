/** Pacing: 45 s of full tension, then 20 s of open glide with no new hazards, over and over. */
export const PACE_TENSION = 45;
export const PACE_GLIDE = 20;
export const paceCalm = (t: number): boolean => t % (PACE_TENSION + PACE_GLIDE) >= PACE_TENSION;
