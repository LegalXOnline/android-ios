/**
 * Avatar — a photo, or the initials monogram when there is none.
 *
 * Initials sit in the scalloped container the design uses everywhere; a photo
 * stays a circle, because clipping a remote image to that path costs an SVG
 * mask and the tonal fill is what carries the family resemblance anyway.
 */
import { Image } from 'expo-image';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { LX } from '@theme';

import { CookieShape } from './CookieShape';
import { tonalColors, type TonalTone } from './TonalIcon';

type AvatarSize = 'sm' | 'md' | 'lg' | 'rail' | 'xl' | 'hero';

const SIZE_MAP: Record<AvatarSize, number> = {
  sm: 32,
  md: 44,
  lg: 56,
  rail: 64,
  xl: 96,
  hero: 104,
};

/** Kept at the design's ratio — a third of the container, give or take. */
const FONT_MAP: Record<AvatarSize, number> = {
  sm: 12,
  md: 16,
  lg: 19,
  rail: 22,
  xl: 33,
  hero: 35,
};

interface AvatarProps {
  /** Remote image URI */
  uri?: string | null;
  /** 1–2 character initials shown when no image is available */
  initials?: string;
  size?: AvatarSize;
  tone?: TonalTone;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Avatar({
  uri,
  initials = '?',
  size = 'md',
  tone = 'gold',
  style,
  accessibilityLabel,
}: AvatarProps) {
  const dimension = SIZE_MAP[size];
  const { bg, fg } = tonalColors(tone);

  if (uri) {
    return (
      <View
        style={[
          styles.photo,
          { width: dimension, height: dimension, borderRadius: dimension / 2 },
          style,
        ]}
        accessibilityLabel={accessibilityLabel}
        accessible={Boolean(accessibilityLabel)}
      >
        {/* Under the photo, so a slow or missing one is a person, not a grey disc. */}
        <Text style={[styles.initials, styles.behind, { fontSize: FONT_MAP[size], lineHeight: dimension }]}>
          {initials.slice(0, 2).toUpperCase()}
        </Text>
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
          accessibilityLabel={accessibilityLabel}
        />
      </View>
    );
  }

  return (
    <CookieShape size={dimension} color={bg} style={style}>
      <Text
        style={[styles.initials, { fontSize: FONT_MAP[size], color: fg }]}
        accessibilityLabel={accessibilityLabel}
      >
        {initials.slice(0, 2).toUpperCase()}
      </Text>
    </CookieShape>
  );
}

const styles = StyleSheet.create({
  photo: {
    backgroundColor: LX.surfaceRaised,
    overflow: 'hidden',
  },
  initials: {
    fontWeight: '500',
  },
  behind: { textAlign: 'center', color: LX.inkMuted },
});
