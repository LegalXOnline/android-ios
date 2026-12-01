import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { LX, LXShadow, LXShape } from '@theme';

/** A white card on the warm ground. The base surface for everything. */
export function LXCard({
  children,
  style,
  onPress,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed, style]}
    >
      {children}
    </Pressable>
  );
}




const styles = StyleSheet.create({
  card: {
    backgroundColor: LX.surface,
    borderRadius: LXShape.lg,
    borderWidth: 1,
    borderColor: LX.border,
    ...LXShadow.card,
  },
  cardPressed: { backgroundColor: LX.surfaceHover },
});
