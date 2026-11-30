/**
 * An icon inside a scalloped tonal container — the pairing the design uses for
 * every quick action, list row and avatar slot.
 *
 * The four tones are the generated container pairs, so a row of them reads as
 * one family rather than four unrelated colours.
 */
import { LX } from '@theme';

import { CookieShape } from './CookieShape';
import { Icon, type IconName } from './Icon';

export type TonalTone = 'gold' | 'amber' | 'green' | 'blue' | 'neutral' | 'danger' | 'white';

const TONES: Record<TonalTone, { bg: string; fg: string }> = {
  gold: { bg: LX.goldSoft, fg: LX.onGoldSoft },
  amber: { bg: LX.goldSofter, fg: LX.onGoldSofter },
  green: { bg: LX.natureSoft, fg: LX.onNatureSoft },
  blue: { bg: LX.infoSoft, fg: LX.onInfoSoft },
  neutral: { bg: LX.surfaceRaised, fg: LX.inkMuted },
  danger: { bg: LX.dangerSoft, fg: LX.onDangerSoft },
  white: { bg: LX.surface, fg: LX.goldText },
};

export interface TonalIconProps {
  icon: IconName;
  size: number;
  tone?: TonalTone;
  /** Defaults to half the container, which is the design's ratio throughout. */
  iconSize?: number;
  strokeWidth?: number;
}

export function TonalIcon({ icon, size, tone = 'gold', iconSize, strokeWidth }: TonalIconProps) {
  const { bg, fg } = TONES[tone];

  return (
    <CookieShape size={size} color={bg}>
      <Icon name={icon} size={iconSize ?? Math.round(size / 2)} color={fg} strokeWidth={strokeWidth} />
    </CookieShape>
  );
}

export function tonalColors(tone: TonalTone) {
  return TONES[tone];
}
