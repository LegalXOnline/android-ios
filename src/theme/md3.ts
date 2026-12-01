/**
 * Material 3 Expressive tokens.
 *
 * Generated once from the brand source colour #D4A91F (L* 71.2, hue 88.2,
 * chroma 61.2) and shipped static — no colour library in the bundle. Light
 * scheme only; role names follow the M3 spec.
 *
 * Only the roles are kept. The full tonal ramps they were picked from were
 * 195 lines nothing read; each role below names its tone in a comment where
 * the choice is not obvious.
 */

/**
 * The scheme the product uses.
 *
 * Surfaces come from neutralVariant, not neutral. Both are generated from the
 * same gold, but neutral lands on #FBF9F6 — a grey that reads as cold next to
 * the gold it is supposed to carry. neutralVariant keeps the warmth (#FDF9F2),
 * which is the whole point of a branded neutral.
 *
 * On-container colours are tone 30 rather than tone 10. Tone 10 is nearly
 * black and loses the colour's identity; 30 stays legibly tinted and still
 * clears AA on its own container.
 */
export const M3 = {
  // Tone 40, for accent text and icons on a light ground — the fill itself is
  // only 2.1:1 and cannot carry text.
  primary: '#755B00',
  onPrimary: '#FFFFFF',
  primaryContainer: '#FFDF9B',
  onPrimaryContainer: '#594400',

  // The brand gold, used as a fill under dark ink. Not a spec role; the spec
  // has no slot for a colour that works one way round only.
  brand: '#D4A91F',
  onBrand: '#241A00',

  secondary: '#695D44',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#F1E1C4',
  onSecondaryContainer: '#51452E',

  tertiary: '#426748',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#C4EDC9',
  onTertiaryContainer: '#2B4E32',

  error: '#B3261E',
  onError: '#FFFFFF',
  errorContainer: '#F9DEDC',
  onErrorContainer: '#8C1D18',

  surface: '#FDF9F2',
  onSurface: '#1E1B16',
  surfaceVariant: '#E6E2DB',
  onSurfaceVariant: '#4A4640',
  surfaceDim: '#DED9D2',
  surfaceBright: '#FDF9F2',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#F7F3EC',
  surfaceContainer: '#F2EDE6',
  surfaceContainerHigh: '#ECE7E0',
  surfaceContainerHighest: '#E6E2DB',

  outline: '#7A7770',
  outlineVariant: '#CAC6BF',

  inverseSurface: '#34302A',
  inverseOnSurface: '#F7F3EC',
  inversePrimary: '#EFC13B',

  scrim: '#020000',
  shadow: '#020000',

  // Extended roles. The spec has no success, warning or info, so these are
  // built the same way the generated ones are — tone 40 for the colour, 90 and
  // 30 for the container pair — and kept clear of the gold primary.
  success: '#146B4F',
  onSuccess: '#FFFFFF',
  successContainer: '#B1F0D5',
  onSuccessContainer: '#00513A',

  warning: '#8A5100',
  onWarning: '#FFFFFF',
  warningContainer: '#FFDDB6',
  onWarningContainer: '#2C1600',

  info: '#164684',
  onInfo: '#FFFFFF',
  infoContainer: '#DAE2FF',
  onInfoContainer: '#164684',
} as const;

/**
 * M3 Expressive type scale.
 *
 * Expressive pairs each step with an emphasized weight, and headings use it —
 * the contrast between a 700 heading and a 400 body is what gives a screen a
 * reading order. The `*Emphasized` steps below are those; sizes are identical,
 * only the weight moves.
 */
export const TypeScale = {
  displayLarge:   { fontSize: 57, lineHeight: 64, letterSpacing: -0.25, fontWeight: '400' },
  displayMedium:  { fontSize: 45, lineHeight: 52, letterSpacing: 0, fontWeight: '400' },
  displaySmall:   { fontSize: 36, lineHeight: 44, letterSpacing: 0, fontWeight: '400' },
  headlineLarge:  { fontSize: 32, lineHeight: 40, letterSpacing: 0, fontWeight: '600' },
  headlineMedium: { fontSize: 28, lineHeight: 36, letterSpacing: 0, fontWeight: '600' },
  headlineSmall:  { fontSize: 24, lineHeight: 32, letterSpacing: 0, fontWeight: '600' },
  titleLarge:     { fontSize: 22, lineHeight: 28, letterSpacing: 0, fontWeight: '500' },
  titleMedium:    { fontSize: 16, lineHeight: 24, letterSpacing: 0.15, fontWeight: '500' },
  titleSmall:     { fontSize: 14, lineHeight: 20, letterSpacing: 0.1, fontWeight: '500' },
  bodyLarge:      { fontSize: 16, lineHeight: 24, letterSpacing: 0.5, fontWeight: '400' },
  bodyMedium:     { fontSize: 14, lineHeight: 20, letterSpacing: 0.25, fontWeight: '400' },
  bodySmall:      { fontSize: 12, lineHeight: 16, letterSpacing: 0.4, fontWeight: '400' },
  labelLarge:     { fontSize: 14, lineHeight: 20, letterSpacing: 0.1, fontWeight: '500' },
  labelMedium:    { fontSize: 12, lineHeight: 16, letterSpacing: 0.5, fontWeight: '500' },
  labelSmall:     { fontSize: 11, lineHeight: 16, letterSpacing: 0.5, fontWeight: '500' },

  headlineLargeEmphasized:  { fontSize: 32, lineHeight: 40, letterSpacing: 0, fontWeight: '700' },
  headlineMediumEmphasized: { fontSize: 28, lineHeight: 36, letterSpacing: 0, fontWeight: '700' },
  headlineSmallEmphasized:  { fontSize: 24, lineHeight: 32, letterSpacing: 0, fontWeight: '700' },
  titleLargeEmphasized:     { fontSize: 22, lineHeight: 28, letterSpacing: 0, fontWeight: '700' },
  titleMediumEmphasized:    { fontSize: 16, lineHeight: 24, letterSpacing: 0, fontWeight: '700' },
} as const;

/** Expressive shape scale — rounder than baseline M3. */
export const Shape = {
  none: 0,
  extraSmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  largeIncreased: 20,
  extraLarge: 28,
  extraLargeIncreased: 32,
  extraExtraLarge: 48,
  full: 9999,
} as const;

/**
 * Expressive motion is spring-based.
 *
 * The spec publishes these as damping *ratios* — 0.9 is slightly bouncy, 1.0
 * settles without overshoot. Both Animated.spring and Reanimated's withSpring
 * read `damping` as an absolute coefficient, so passing 0.9 there is close to
 * undamped and rings for seconds. The field is named for what the number is,
 * and theme/motion.ts is what feeds it to Reanimated.
 */
export const Motion = {
  spatialFast:      { dampingRatio: 0.9, stiffness: 1400, mass: 1 },
  spatialDefault:   { dampingRatio: 0.9, stiffness: 700, mass: 1 },
  spatialSlow:      { dampingRatio: 0.9, stiffness: 300, mass: 1 },
  effectsFast:      { dampingRatio: 1, stiffness: 3800, mass: 1 },
  effectsDefault:   { dampingRatio: 1, stiffness: 1600, mass: 1 },
  effectsSlow:      { dampingRatio: 1, stiffness: 800, mass: 1 },
} as const;

/** Opacity of the state layer drawn over a component. */
export const StateLayer = {
  hover: 0.08,
  focus: 0.1,
  pressed: 0.1,
  dragged: 0.16,
  disabledContent: 0.38,
  disabledContainer: 0.12,
} as const;

/** M3 elevation mapped to React Native shadow props. */
export const Elevation = {
  level0: { elevation: 0, shadowColor: M3.shadow, shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 } },
  level1: { elevation: 1, shadowColor: M3.shadow, shadowOpacity: 0.15, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  level2: { elevation: 3, shadowColor: M3.shadow, shadowOpacity: 0.16, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  level3: { elevation: 6, shadowColor: M3.shadow, shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  level4: { elevation: 8, shadowColor: M3.shadow, shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } },
  level5: { elevation: 12, shadowColor: M3.shadow, shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 8 } },
} as const;

