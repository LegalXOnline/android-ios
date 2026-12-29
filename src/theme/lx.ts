import { Platform } from 'react-native';

import { M3, TypeScale } from './md3';

/**
 * The app's surface language — the names the screens actually import.
 *
 * Every value here is a role from ./md3 rather than a hex of its own. It used
 * to be a second hand-written palette, which is how the app ended up rendering
 * three different creams at once: #FBF7F0 here, #FBF9F6 from M3, and #FEFCF5
 * typed straight into thirteen screens.
 */
export const LX = {
  // Surfaces
  bg: M3.surface,
  surface: M3.surfaceContainerLowest,
  surfaceSunken: M3.surfaceContainerLow,
  surfaceHover: M3.surfaceContainer,
  surfaceRaised: M3.surfaceContainerHigh,
  border: M3.surfaceContainerHighest,
  borderStrong: M3.outlineVariant,

  // Text
  ink: M3.onSurface,
  inkMuted: M3.onSurfaceVariant,
  // Darker than M3.outline, which is 4.3:1 on the page: enough for a border,
  // not for the small text this is used on.
  inkFaint: '#66635C',
  onDark: M3.inverseOnSurface,

  // Brand gold. Dark ink on the fill reads at 7.8:1; goldText is the version
  // that survives on a light background, where the fill itself is only 2.1:1.
  gold: M3.brand,
  goldPressed: '#BE9619',
  goldSoft: M3.secondaryContainer,
  goldSofter: M3.primaryContainer,
  onGold: M3.onBrand,
  goldText: M3.primary,
  onGoldSoft: M3.onSecondaryContainer,
  onGoldSofter: M3.onPrimaryContainer,

  // Inverted surfaces — the selected segment, snackbars.
  dark: M3.inverseSurface,
  darkSoft: '#4A4640',

  success: M3.success,
  successSoft: M3.successContainer,
  onSuccessSoft: M3.onSuccessContainer,
  danger: M3.error,
  dangerSoft: M3.errorContainer,
  onDangerSoft: M3.onErrorContainer,
  info: M3.info,
  infoSoft: M3.infoContainer,
  onInfoSoft: M3.onInfoContainer,
  // A live call is the one screen that is not on the warm ground: video has
  // to sit on near-black or the picture reads as washed out, and the controls
  // float over it. Tokens rather than literals so the three call surfaces
  // agree with each other.
  stage: '#121212',
  onStage: '#FFFFFF',
  onStageMuted: 'rgba(255, 255, 255, 0.7)',
  stageControl: 'rgba(255, 255, 255, 0.14)',
  stageScrim: 'rgba(0, 0, 0, 0.55)',
  stageEdge: 'rgba(255, 255, 255, 0.15)',

  nature: M3.tertiary,
  natureSoft: M3.tertiaryContainer,
  onNatureSoft: M3.onTertiaryContainer,
} as const;

/**
 * Expressive shape scale.
 *
 * `groupInner` and `rowInner` are the small corners a connected group turns
 * towards its neighbours — the shape is what tells you two controls belong
 * together, so they are tokens rather than numbers typed per screen.
 */
export const LXShape = {
  rowInner: 4,
  groupInner: 6,
  xs: 8,
  chip: 10,
  sm: 12,
  md: 20,
  lg: 24,
  xl: 28,
  xxl: 32,
  full: 999,
} as const;


export const LXFont = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
  mono: Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  }),
} as const;

/**
 * Type scale, mapped onto the M3 steps in ./md3.
 *
 * These were custom sizes with negative letter-spacing, which put every screen
 * a step or two off the design and made headings fight the body copy.
 */
export const LXType = {
  display: TypeScale.headlineLargeEmphasized,
  headline: TypeScale.headlineMediumEmphasized,
  headlineSmall: TypeScale.headlineSmallEmphasized,
  title: TypeScale.titleLargeEmphasized,
  /** Section headings inside a screen. */
  sectionTitle: TypeScale.titleMediumEmphasized,
  /** A list row's own name — 500, so it sits under a heading, not beside it. */
  titleSmall: TypeScale.titleMedium,
  body: TypeScale.bodyLarge,
  bodyMedium: TypeScale.bodyMedium,
  bodySmall: TypeScale.bodySmall,
  label: TypeScale.labelLarge,
  labelSmall: TypeScale.labelMedium,
  overline: TypeScale.labelMedium,
} as const;

/** Soft, warm elevation. A grey shadow on a cream ground reads as dirt. */
export const LXShadow = {
  card: {
    shadowColor: '#4A3B1A',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  raised: {
    shadowColor: '#2A2214',
    shadowOpacity: 0.16,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
} as const;
