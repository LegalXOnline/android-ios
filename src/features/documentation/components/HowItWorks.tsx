/**
 * The three steps an application actually takes.
 *
 * Shown on the catalogue only: a service page has the server's own, longer
 * steps, and two versions of the same list disagree sooner or later.
 */
import { StyleSheet, Text, View } from 'react-native';

import { LX, LXShape, LXType } from '@theme';

const STEPS = ['Choose a lawyer', 'Share details in chat', 'Get your document'];

export function HowItWorks() {
  return (
    <View style={styles.row} accessible
      accessibilityLabel={`How it works: ${STEPS.join(', ')}`}>
      {STEPS.map((label, i) => (
        <View key={label} style={styles.step}>
          <View style={styles.number}>
            <Text style={styles.numberText}>{i + 1}</Text>
          </View>
          <Text style={styles.label} numberOfLines={2}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
    padding: 16,
    borderRadius: LXShape.md,
    backgroundColor: LX.surfaceSunken,
  },
  step: { flex: 1, alignItems: 'center', gap: 8 },
  number: {
    width: 28,
    height: 28,
    borderRadius: LXShape.full,
    backgroundColor: LX.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { ...LXType.labelSmall, color: LX.onGoldSoft },
  label: { ...LXType.bodySmall, color: LX.inkMuted, textAlign: 'center' },
});
