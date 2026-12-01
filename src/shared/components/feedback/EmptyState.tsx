/**
 * Nothing to show, and why.
 *
 * The icon sits in the same scalloped container the rest of the app uses, so
 * an empty list still looks like part of the product rather than a fault.
 */
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { LX, LXType } from '@theme';

import { Icon, type IconName } from '../primitives/Icon';
import { SecondaryButton } from '../primitives/SecondaryButton';
import { TonalIcon } from '../primitives/TonalIcon';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: IconName;
  actionLabel?: string;
  onActionPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function EmptyState({
  title,
  description,
  icon = 'search',
  actionLabel,
  onActionPress,
  style,
}: EmptyStateProps) {
  const hasAction = Boolean(actionLabel && onActionPress);

  return (
    <View style={[styles.container, style]}>
      <TonalIcon icon={icon} size={72} tone="gold" iconSize={32} />

      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>

      {hasAction && <SecondaryButton label={actionLabel!} onPress={onActionPress!} />}
    </View>
  );
}

/** Kept separate so a caller can reuse the icon without the whole block. */
export function EmptyIcon({ name }: { name: IconName }) {
  return <Icon name={name} size={32} color={LX.onGoldSoft} />;
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  text: { alignItems: 'center', gap: 4 },
  title: { ...LXType.sectionTitle, color: LX.ink, textAlign: 'center' },
  description: { ...LXType.bodyMedium, color: LX.inkMuted, textAlign: 'center' },
});
