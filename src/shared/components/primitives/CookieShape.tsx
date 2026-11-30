/**
 * The scalloped container every tinted icon and avatar sits in.
 *
 * M3 Expressive puts shape where a baseline theme would put a border. The path
 * is the design's own, lifted verbatim so the lobes line up at every size, and
 * drawn in a 0–100 box so one copy scales from a 40px list icon to a 104px
 * profile avatar.
 */
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const COOKIE =
  'M98.5 50.0 L97.9 53.4 L96.3 56.5 L94.2 59.4 L92.3 62.1 L90.8 64.9 L90.2 67.9 L89.9 71.2 ' +
  'L89.7 74.8 L88.9 78.2 L87.2 81.2 L84.6 83.4 L81.3 84.8 L77.8 85.6 L74.6 86.4 L71.7 87.6 ' +
  'L69.3 89.5 L66.9 91.9 L64.5 94.5 L61.6 96.6 L58.4 97.8 L55.0 97.8 L51.6 96.8 L48.4 95.2 ' +
  'L45.4 93.7 L42.5 92.8 L39.4 92.6 L36.0 93.0 L32.5 93.4 L28.9 93.2 L25.7 92.0 L23.1 89.8 ' +
  'L21.2 86.9 L19.7 83.6 L18.4 80.5 L16.7 77.9 L14.4 75.8 L11.7 74.0 L8.7 72.0 L6.1 69.5 ' +
  'L4.4 66.6 L3.8 63.2 L4.2 59.7 L5.2 56.3 L6.2 53.1 L6.5 50.0 L6.2 46.9 L5.2 43.7 L4.2 40.3 ' +
  'L3.8 36.8 L4.4 33.4 L6.1 30.5 L8.7 28.0 L11.7 26.0 L14.4 24.2 L16.7 22.1 L18.4 19.5 ' +
  'L19.7 16.4 L21.2 13.1 L23.1 10.2 L25.7 8.0 L28.9 6.8 L32.5 6.6 L36.0 7.0 L39.4 7.4 ' +
  'L42.5 7.2 L45.4 6.3 L48.4 4.8 L51.6 3.2 L55.0 2.2 L58.4 2.2 L61.6 3.4 L64.5 5.5 L66.9 8.1 ' +
  'L69.3 10.5 L71.7 12.4 L74.6 13.6 L77.8 14.4 L81.3 15.2 L84.6 16.6 L87.2 18.8 L88.9 21.8 ' +
  'L89.7 25.2 L89.9 28.8 L90.2 32.1 L90.8 35.1 L92.3 37.9 L94.2 40.6 L96.3 43.5 L97.9 46.6Z';

export interface CookieShapeProps {
  size: number;
  /** Fill of the scalloped container. */
  color: string;
  /** Centred on top of the shape — an icon, or initials. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function CookieShape({ size, color, children, style }: CookieShapeProps) {
  return (
    <View style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={COOKIE} fill={color} />
      </Svg>
      {children ? <View style={styles.centre}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centre: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
