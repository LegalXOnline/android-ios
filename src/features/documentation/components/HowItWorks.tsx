/**
 * The three steps an application actually takes.
 *
 * Replaces the video and verification cards that promised features the
 * backend does not have. Shown on the catalogue and again on a service page,
 * so it lives here rather than being written twice.
 */
import { StyleSheet, Text, View } from 'react-native';

import { LX, LXShape, LXType } from '@theme';

const STEPS = ['Fill the form', 'Upload documents', 'We take over'];

export function HowItWorks() {
  return (
    <View style={styles.row} accessibilityLabel="How it works: fill the form, upload documents, we take over">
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
