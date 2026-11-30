/**
 * A pressable that sinks under the thumb.
 *
 * Opacity is the usual shortcut and it reads as a flicker — the surface
 * blinks rather than responding. A scale spring on the UI thread tracks the
 * finger instead, and because it is a worklet it keeps up while the JS thread
 * is busy fetching, which is exactly when taps happen.
 */
import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { PRESS_SCALE, Spring } from '@/theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface SpringPressableProps extends Omit<PressableProps, 'style' | 'children'> {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** How far it sinks. Large surfaces move less, or the whole screen shifts. */
  scaleTo?: number;
}

export function SpringPressable({
  children,
  style,
  scaleTo = PRESS_SCALE,
  disabled,
  ...rest
}: SpringPressableProps) {
  const pressed = useSharedValue(0);

  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(1 - pressed.value * (1 - scaleTo), Spring.spatialFast) }],
  }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        if (!disabled) pressed.value = 1;
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.value = 0;
        rest.onPressOut?.(e);
      }}
      style={[style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}
