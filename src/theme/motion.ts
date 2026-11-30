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
import {
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  type WithSpringConfig,
  type WithTimingConfig,
} from 'react-native-reanimated';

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

/** The one duration for a plain cross-fade. */
export const Timing = {
  quick: { duration: 150 } satisfies WithTimingConfig,
  standard: { duration: 250 } satisfies WithTimingConfig,
} as const;

/** How far a card travels as it arrives. Enough to read as motion, not a jump. */
const RISE = 12;

/**
 * A list or section arriving.
 *
 * `index` staggers the rows so a screen resolves top to bottom instead of
 * everything appearing at once. Capped, because past about eight rows the
 * stagger stops reading as sequence and starts reading as lag.
 */
export function entering(index = 0) {
  return FadeInDown.springify()
    .damping(18)
    .stiffness(160)
    .delay(Math.min(index, 7) * 45)
    .withInitialValues({ transform: [{ translateY: RISE }] });
}

/** A section heading or a block with nothing to stagger against. */
export const fadeIn = FadeIn.duration(Timing.standard.duration);
export const fadeOut = FadeOut.duration(Timing.quick.duration);

/**
 * Rows re-ordering under a filter.
 *
 * Without this a filter change teleports every surviving row to its new
 * position; with it they slide, which is what tells you the list was sorted
 * rather than replaced.
 */
export const reorder = LinearTransition.springify().damping(20).stiffness(180);

/** How far a pressable sinks under a thumb. */
export const PRESS_SCALE = 0.97;
