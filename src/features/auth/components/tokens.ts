import { LX, LXFont } from '@theme';

/**
 * The auth flow's surface, mapped onto the app's.
 *
 * It used to carry its own blue-grey palette — a #F5F6FB page behind #EDF1FA
 * fields — which made signing in look like a different product from the one
 * you landed in. Signing in is the first thing anyone sees, so it is the last
 * place the brand should be absent.
 *
 * The shape of the flow is unchanged: a tinted page behind a raised card.
 * Only the colours now come from the design system.
 */
export const Auth = {
  page: LX.bg,
  card: LX.surface,
  cardBorder: LX.border,
  field: LX.surfaceRaised,
  fieldFocus: LX.goldSoft,
  fieldBorder: LX.borderStrong,

  ink: LX.ink,
  muted: LX.inkMuted,
  hint: LX.inkFaint,

  /** The brand gold, for fills. Dark ink on it reads at 7.8:1. */
  gold: LX.gold,
  onGold: LX.onGold,
  goldPressed: LX.goldPressed,
  /** Gold dark enough to read as text on the page. */
  goldText: LX.goldText,

  danger: LX.danger,
  dangerSurface: LX.dangerSoft,
  onDangerSurface: LX.onDangerSoft,
} as const;

export const AuthFont = LXFont;
