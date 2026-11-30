/**
 * Connected buttons — the chat / voice / video group.
 *
 * Same idea as ListGroup, horizontally: the outer corners are round and the
 * edges facing a neighbour are not, so three buttons read as one control. The
 * selected one takes the inverse surface, which is how Expressive shows a
 * choice without a border.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LX, LXShape, LXType } from '@theme';

import { Icon, type IconName } from './Icon';

export interface ConnectedOption<T extends string> {
  value: T;
  label?: string;
  icon: IconName;
  disabled?: boolean;
}

interface ConnectedGroupProps<T extends string> {
  options: ConnectedOption<T>[];
  value?: T;
  onChange: (value: T) => void;
  /** `segmented` fills the width and shows labels; `compact` is icon-only. */
  variant?: 'segmented' | 'compact';
  accessibilityLabelFor?: (option: ConnectedOption<T>) => string;
}

function corners(index: number, total: number, outer: number) {
  const inner = LXShape.groupInner;
  const first = index === 0;
  const last = index === total - 1;

  return {
    borderTopLeftRadius: first ? outer : inner,
    borderBottomLeftRadius: first ? outer : inner,
    borderTopRightRadius: last ? outer : inner,
    borderBottomRightRadius: last ? outer : inner,
  };
}

export function ConnectedGroup<T extends string>({
  options,
  value,
  onChange,
  variant = 'segmented',
  accessibilityLabelFor,
}: ConnectedGroupProps<T>) {
  const segmented = variant === 'segmented';
  const outer = segmented ? LXShape.lg : 24;

  return (
    <View style={styles.group}>
      {options.map((option, index) => {
        const selected = option.value === value;
        const shape = corners(index, options.length, outer);

        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            disabled={option.disabled}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled: option.disabled }}
            accessibilityLabel={accessibilityLabelFor?.(option) ?? option.label ?? option.value}
            style={({ pressed }) => [
              segmented ? styles.segment : styles.compact,
              shape,
              selected ? styles.selected : segmented ? styles.restSegment : styles.restCompact,
              option.disabled && styles.disabled,
              pressed && !option.disabled && styles.pressed,
            ]}
          >
            <Icon
              name={option.icon}
              size={segmented ? 18 : 20}
              color={selected ? LX.onDark : segmented ? LX.inkMuted : LX.onGoldSoft}
            />
            {segmented && option.label ? (
              <Text style={[styles.label, { color: selected ? LX.onDark : LX.inkMuted }]}>
                {option.label}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', gap: 2 },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
  },
  compact: {
    width: 52,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: LX.dark },
  /** A segmented choice rests on a neutral; a card's action buttons are tonal. */
  restSegment: { backgroundColor: LX.surfaceRaised },
  restCompact: { backgroundColor: LX.goldSoft },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.85 },
  label: { ...LXType.label },
});
