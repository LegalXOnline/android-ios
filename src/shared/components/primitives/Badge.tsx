/**
 * Badge — the small status chip used on lawyer cards and profiles.
 *
 * Tonal container plus its own on-colour, 24 high with an 8px corner. The
 * variants used to carry invented tints (#E8F8F3 and friends) that belonged to
 * no palette; each one is now a generated container pair.
 */
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { LX, LXShape, LXType, M3 } from '@theme';

import { Icon, type IconName } from './Icon';

export type BadgeVariant =
  | 'online'
  | 'offline'
  | 'tonal'
  | 'verified'
  | 'info'
  /** Semantic names, kept because status is computed in several screens. */
  | 'success'
  | 'warning'
  | 'danger'
  | 'default';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
  style?: StyleProp<ViewStyle>;
}

const TONES: Record<BadgeVariant, { bg: string; fg: string; dot?: boolean; icon?: IconName }> = {
  online: { bg: LX.successSoft, fg: LX.onSuccessSoft, dot: true },
  offline: { bg: LX.border, fg: LX.inkMuted, dot: true },
  tonal: { bg: LX.goldSoft, fg: LX.onGoldSoft },
  verified: { bg: LX.successSoft, fg: LX.onSuccessSoft, icon: 'shieldCheck' },
  info: { bg: LX.infoSoft, fg: LX.onInfoSoft },
  success: { bg: LX.successSoft, fg: LX.onSuccessSoft },
  warning: { bg: M3.warningContainer, fg: M3.onWarningContainer },
  danger: { bg: LX.dangerSoft, fg: LX.onDangerSoft },
  default: { bg: LX.goldSoft, fg: LX.onGoldSoft },
};

export function Badge({ label, variant = 'tonal', style }: BadgeProps) {
  const tone = TONES[variant];

  return (
    <View style={[styles.base, { backgroundColor: tone.bg }, style]} accessibilityLabel={label} accessible>
      {tone.dot && <View style={[styles.dot, { backgroundColor: tone.fg }]} />}
      {tone.icon && <Icon name={tone.icon} size={14} color={tone.fg} strokeWidth={2.2} />}
      <Text style={[styles.label, { color: tone.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: LXShape.xs,
    alignSelf: 'flex-start',
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { ...LXType.labelSmall },
});
