/**
 * Motion, in one place.
 *
 * Everything here runs on the UI thread through Reanimated, so a busy JS
 * thread — a list fetching, a profile parsing — cannot drop a frame of it.
 * Screens import these rather than inventing durations, which is what keeps
 * two lists on two screens from sliding in at two different speeds.
 *
 * Moti and Legend Motion wrap this same engine in a Framer-style API; the
 * entering props below already give that, so the app stays on the Reanimated
 * it already ships rather than adding a layer for the sugar.
 */
import { FadeIn, type WithSpringConfig } from 'react-native-reanimated';

import { Motion } from './md3';

/**
 * M3 gives a damping *ratio*; withSpring wants the coefficient.
 *
 * c = ratio × 2√(k·m). Passing the ratio straight through — which is what the
 * token shape invited — reads as 0.9 against a stiffness of 700, roughly
 * undamped, and rings for seconds instead of settling.
 */
function spring({
  dampingRatio,
  stiffness,
  mass,
}: {
  dampingRatio: number;
  stiffness: number;
  mass: number;
}): WithSpringConfig {
  return { damping: dampingRatio * 2 * Math.sqrt(stiffness * mass), stiffness, mass };
}

/** Spring configs, ready for withSpring. */
export const Spring = {
  /** Things that move position or size. Slightly bouncy, per the spec. */
  spatial: spring(Motion.spatialDefault),
  spatialFast: spring(Motion.spatialFast),
  /** Things that only change colour or opacity. Never overshoots. */
  effect: spring(Motion.effectsDefault),
  effectFast: spring(Motion.effectsFast),
} as const;

/**
 * A list or section arriving: a short fade, staggered so a screen resolves top
 * to bottom. It does not move, because content that shifts while it is loading
 * is what gets mis-tapped. Capped, because past a few rows a stagger reads as
 * lag. Follows the phone's reduced-motion setting, Reanimated's default.
 */
export function entering(index = 0) {
  return FadeIn.duration(220).delay(Math.min(index, 5) * 35);
}

/** How far a pressable sinks under a thumb. */
export const PRESS_SCALE = 0.97;
