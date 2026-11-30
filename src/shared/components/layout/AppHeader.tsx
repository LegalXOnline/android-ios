/**
 * AppHeader — Screen-level navigation header.
 *
 * Used as a custom header replacement on stacked screens (Service Detail,
 * Lawyer Profile, Profile sub-screens, Consultation Booking steps).
 *
 * A Material small top app bar: the title sits after the navigation icon
 * rather than centred between two slots, so it lines up with the content
 * beneath it and has room to be a real title instead of one truncated line.
 *
 * Renders inside the safe area — assumes a parent SafeScreenWrapper.
 */
import { useRouter } from 'expo-router';
import { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { LX, LXShape, LXType } from '@theme';
import { useIdentity } from '@providers/ProfileProvider';
import { Avatar } from '../primitives/Avatar';
import { Icon } from '../primitives/Icon';

interface AppHeaderProps {
  title: string;
  showBack?: boolean;
  onBackPress?: () => void;
  showProfile?: boolean;
  /** Optional element for the right slot (e.g. IconButton for favourite, share) */
  rightElement?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function AppHeader({
  title,
  showBack = false,
  onBackPress,
  showProfile = true,
  rightElement,
  style,
}: AppHeaderProps) {
  const router = useRouter();

  const identity = useIdentity();

  const handleAvatarPress = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.push('/profile' as any);
  };

  return (
    <View style={[styles.container, style]}>
      {showBack && (
        <Pressable
          onPress={onBackPress}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <Icon name="chevronLeft" size={24} color={LX.ink} />
        </Pressable>
      )}

      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>

      <View style={styles.rightSlot}>
        {rightElement ?? (
          showProfile ? (
            <Pressable
              onPress={handleAvatarPress}
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Avatar
                uri={identity.avatarUrl}
                initials={identity.initials}
                size="md"
                accessibilityLabel={identity.name ? `Profile — ${identity.name}` : 'Profile'}
              />
            </Pressable>
          ) : null
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 64,
    paddingLeft: 8,
    paddingRight: 16,
    backgroundColor: LX.bg,
  },
  rightSlot: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: LXShape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  title: {
    ...LXType.title,
    color: LX.ink,
    flex: 1,
    marginLeft: 8,
  },
});
