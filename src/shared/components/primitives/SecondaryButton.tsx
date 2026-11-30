/**
 * SecondaryButton — the tonal action that sits beside a filled one.
 *
 * Tonal rather than outlined. A 1.5px near-black border is heavier than the
 * primary button beside it, which inverts the hierarchy it is supposed to sit
 * under; the tonal container carries the same weight at a lower emphasis.
 */
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { LX, LXShape, LXType } from '@theme';

interface SecondaryButtonProps extends Pick<PressableProps, 'onPress' | 'testID'> {
  label: string;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SecondaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  style,
  testID,
}: SecondaryButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        isDisabled && styles.disabled,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={LX.onGoldSoft}
          accessibilityLabel="Loading"
        />
      ) : (
        <Text style={[styles.label, isDisabled && styles.labelDisabled]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: LXShape.full,
    paddingHorizontal: 24,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: LX.goldSoft,
  },
  disabled: {
    backgroundColor: LX.border,
  },
  pressed: {
    opacity: 0.85,
  },
  label: {
    ...LXType.label,
    color: LX.onGoldSoft,
  },
  labelDisabled: {
    color: LX.inkFaint,
  },
});
