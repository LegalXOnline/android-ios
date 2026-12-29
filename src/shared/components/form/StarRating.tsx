import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LX } from '@theme';

/** Five stars. Without `onChange` it only shows a rating already given. */
export function StarRating({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <View
      style={styles.row}
      accessible={!onChange}
      accessibilityLabel={onChange ? undefined : `Rated ${value} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          onPress={onChange ? () => onChange(n) : undefined}
          disabled={!onChange}
          accessibilityRole={onChange ? 'button' : undefined}
          accessibilityState={onChange ? { selected: n === value } : undefined}
          accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}
          style={styles.star}
        >
          {/* Filled or hollow, so the rating does not rest on colour alone. */}
          <Text allowFontScaling={false} style={[styles.glyph, n <= value && styles.on]}>
            {n <= value ? '★' : '☆'}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  glyph: { fontSize: 32, lineHeight: 40, color: LX.inkFaint },
  on: { color: LX.gold },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
