/**
 * A grouped list — the shape that tells you several rows belong together.
 *
 * Rows sit 2px apart and only the group's outer corners are round; the edges
 * facing a neighbour stay at 4. That is what makes three rows read as one
 * block, and it is why position has to be the group's business rather than
 * each row's.
 */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { LX, LXShape, LXType } from '@theme';

import { Icon, type IconName } from './Icon';
import { SpringPressable } from './Pressable';
import { TonalIcon, type TonalTone } from './TonalIcon';

const GAP = 2;

export function ListGroup({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap: GAP }, style]}>{children}</View>;
}

/** Which corners a row rounds, given where it sits in its group. */
export function groupRadius(index: number, total: number) {
  const { md, rowInner } = LXShape;
  const first = index === 0;
  const last = index === total - 1;

  return {
    borderTopLeftRadius: first ? md : rowInner,
    borderTopRightRadius: first ? md : rowInner,
    borderBottomLeftRadius: last ? md : rowInner,
    borderBottomRightRadius: last ? md : rowInner,
  };
}

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  tone?: TonalTone;
  /** Replaces the chevron — a balance, a count. */
  trailing?: ReactNode;
  /** Hides the chevron on rows that are not a way into somewhere else. */
  chevron?: boolean;
  danger?: boolean;
  index?: number;
  total?: number;
  onPress?: () => void;
}

export function ListRow({
  title,
  subtitle,
  icon,
  tone = 'gold',
  trailing,
  chevron = true,
  danger = false,
  index = 0,
  total = 1,
  onPress,
}: ListRowProps) {
  const radius = groupRadius(index, total);
  const titleColor = danger ? LX.onDangerSoft : LX.ink;

  const body = (
    <>
      {icon && <TonalIcon icon={icon} size={40} tone={danger ? 'danger' : tone} iconSize={20} />}
      <View style={styles.text}>
        <Text style={[styles.title, { color: titleColor }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
      {chevron && !trailing && <Icon name="chevronRight" size={20} color={LX.inkMuted} />}
    </>
  );

  if (!onPress) return <View style={[styles.row, radius]}>{body}</View>;

  return (
    <SpringPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      // A full-width row sinking 3% looks like the screen moved; 1% is enough.
      scaleTo={0.99}
      style={[styles.row, radius]}
    >
      {body}
    </SpringPressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 64,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: LX.surfaceSunken,
  },
  text: { flex: 1, minWidth: 0 },
  title: { ...LXType.titleSmall },
  subtitle: { ...LXType.bodySmall, color: LX.inkMuted },
});
