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
 * Selection is an indicator behind the icon, so the row never reflows.
 */
import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs/types';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@shared/components/primitives/Icon';
import { LX, LXType } from '@theme';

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
        const focused = state.index === index;
        const icon = ICONS[route.name];
        if (!icon) return null;
        const label = LABELS[route.name] ?? route.name;

        const press = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
        };

        return (
          <Pressable
            key={route.key}
            onPress={press}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            style={styles.item}
          >
            <View style={[styles.indicator, focused && styles.indicatorOn]}>
              <Icon name={icon} size={24} color={focused ? LX.onGoldSoft : LX.inkMuted} />
            </View>
            <Text style={[styles.label, focused && styles.labelOn]} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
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
  indicator: {
    width: 64,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorOn: { backgroundColor: LX.goldSoft },
  label: { ...LXType.labelSmall, color: LX.inkMuted },
  labelOn: { color: LX.ink },
});
