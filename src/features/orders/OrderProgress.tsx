import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@shared/components';
import { LX, LXType } from '@theme';

import { ORDER_STEPS, orderStep } from './orderText';

/** Whose move it is, in the words of the step after this one. */
const NEXT = ['lawyer accepts', 'drafting starts', 'document delivered', 'you approve it'];

/** Where an order is on its way. Nothing for one that was cancelled or refunded. */
export function OrderProgress({ status }: { status: string }) {
  const now = orderStep(status);
  if (now === null) return null;
  const finished = now === ORDER_STEPS.length - 1;

  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`Step ${now + 1} of ${ORDER_STEPS.length}: ${ORDER_STEPS[now]}`}
    >
      <View style={styles.track}>
        {ORDER_STEPS.map((step, i) => {
          const done = i < now || finished;
          return (
            <View key={step} style={[styles.part, i === 0 && styles.first]}>
              {i > 0 ? <View style={[styles.line, i <= now && styles.lineOn]} /> : null}
              <View style={[styles.dot, i <= now && styles.dotOn, i === now && !finished && styles.dotNow]}>
                {done ? <Icon name="check" size={12} color={LX.onGold} strokeWidth={3} /> : null}
              </View>
            </View>
          );
        })}
      </View>
      <Text style={styles.label}>
        {ORDER_STEPS[now]}
        {finished ? '' : `  ·  next: ${NEXT[now]}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  track: { flexDirection: 'row', alignItems: 'center' },
  part: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  first: { flexGrow: 0, flexShrink: 0, flexBasis: 20 },
  line: { flex: 1, height: 2, backgroundColor: LX.borderStrong },
  lineOn: { backgroundColor: LX.gold },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: LX.borderStrong,
    backgroundColor: LX.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: { borderColor: LX.gold, backgroundColor: LX.gold },
  dotNow: { backgroundColor: LX.surface, borderWidth: 6 },
  label: { ...LXType.bodySmall, color: LX.inkMuted },
});
