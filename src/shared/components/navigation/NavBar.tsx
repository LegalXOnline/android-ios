/**
 * Material 3 navigation bar.
 *
 * The bar sits in the layout rather than floating over it, and every label is
 * always visible. The previous one was a dark pill that hid itself on scroll
 * and only labelled the selected tab, which meant the other three destinations
 * were unlabelled icons on a bar that was often not there — and because it
 * floated, every screen had to reserve space for it by hand and most got the
 * number wrong.
 *
 * Selection is an indicator behind the icon, so the row never reflows. It
 * grows into place on the UI thread, which is why the tab change still looks
 * right while the screen behind it is still fetching.
 */
import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs/types';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@shared/components/primitives/Icon';
import { LX, LXType } from '@theme';
import { Spring } from '@/theme/motion';

const ICONS: Record<string, IconName> = {
  index: 'home',
  documentation: 'document',
  'knowledge-centre': 'knowledge',
  'talk-to-lawyer': 'scales',
};

const LABELS: Record<string, string> = {
  index: 'Home',
  documentation: 'Documents',
  'knowledge-centre': 'Knowledge',
  'talk-to-lawyer': 'Lawyers',
};

/** The bar's own height, before the system's bottom inset. */
export const NAV_BAR_HEIGHT = 80;

export function NavBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: 16 + insets.bottom }]}>
      {state.routes.map((route, index) => {
        const icon = ICONS[route.name];
        if (!icon) return null;

        return (
          <NavItem
            key={route.key}
            icon={icon}
            label={LABELS[route.name] ?? route.name}
            focused={state.index === index}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (state.index !== index && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            }}
          />
        );
      })}
    </View>
  );
}

function NavItem({
  icon,
  label,
  focused,
  onPress,
}: {
  icon: IconName;
  label: string;
  focused: boolean;
  onPress: () => void;
}) {
  // One driver for the whole item, so the pill, the icon and the label can
  // never land a frame apart.
  const progress = useDerivedValue(() => withSpring(focused ? 1 : 0, Spring.spatial), [focused]);

  const pill = useAnimatedStyle(() => ({
    transform: [{ scaleX: 0.6 + progress.value * 0.4 }],
    opacity: progress.value,
  }));

  // Two icons stacked and cross-faded. react-native-svg takes a plain colour
  // prop, so animating the tint would mean reading the value back on the JS
  // thread every frame; opacity stays on the UI thread.
  const restIcon = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const activeIcon = useAnimatedStyle(() => ({ opacity: progress.value }));

  const labelTint = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [LX.inkMuted, LX.ink]),
  }));

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      style={styles.item}
    >
      <View style={styles.indicatorSlot}>
        <Animated.View style={[styles.pill, pill]} />
        <Animated.View style={[styles.icon, restIcon]}>
          <Icon name={icon} size={24} color={LX.inkMuted} />
        </Animated.View>
        <Animated.View style={[styles.icon, activeIcon]}>
          <Icon name={icon} size={24} color={LX.onGoldSoft} />
        </Animated.View>
      </View>
      <Animated.Text style={[styles.label, labelTint]} numberOfLines={1}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}


const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: LX.surfaceHover,
    paddingTop: 12,
    paddingHorizontal: 8,
  },
  item: { flex: 1, alignItems: 'center', gap: 4 },
  indicatorSlot: {
    width: 64,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    ...StyleSheet.absoluteFill,
    borderRadius: 16,
    backgroundColor: LX.goldSoft,
  },
  icon: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  label: { ...LXType.labelSmall },
});
