/**
 * "Consult a lawyer before you file", on a service page.
 *
 * A wrong filing costs more to undo than it does to get right, and the people
 * on this screen are the ones least able to tell which they are about to do.
 * The advocate count is live: offering a consultation when nobody is on is
 * worse than not offering one.
 */
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@shared/components/primitives/Icon';
import { SpringPressable } from '@shared/components/primitives/Pressable';
import { TonalIcon } from '@shared/components/primitives/TonalIcon';
import { LX, LXShape, LXType } from '@theme';

import { getLawyers } from '@services/lawyers.service';

export function ConsultBeforeFiling() {
  const router = useRouter();
  const [online, setOnline] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    getLawyers()
      .then((list) => {
        if (!cancelled) setOnline(list.filter((l) => l.online).length);
      })
      // The section still stands without a count; it just says less.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const availability =
    online === null
      ? 'Verified advocates are available by chat, voice or video.'
      : online > 0
        ? `${online} verified ${online === 1 ? 'advocate is' : 'advocates are'} online now.`
        : 'No advocate is online right now — you can still browse and start when one is.';

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <TonalIcon icon="scales" size={48} tone="amber" iconSize={24} />
        <View style={styles.text}>
          <Text style={styles.title}>Consult a lawyer before you file</Text>
          <Text style={styles.body}>
            A few minutes with an advocate is cheaper than correcting a filing afterwards. Ask what
            this service covers, and whether it is the right one for your situation.
          </Text>
        </View>
      </View>

      <Text style={styles.availability}>{availability}</Text>

      <SpringPressable
        onPress={() => router.push('/(tabs)/talk-to-lawyer')}
        accessibilityRole="button"
        accessibilityLabel="Talk to an advocate"
        style={styles.cta}
      >
        <Text style={styles.ctaText}>Talk to an advocate</Text>
        <Icon name="arrowRight" size={18} color={LX.onGold} />
      </SpringPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 20,
    borderRadius: LXShape.xl,
    backgroundColor: LX.goldSofter,
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  text: { flex: 1, gap: 4, minWidth: 0 },
  title: { ...LXType.title, color: LX.onGoldSofter },
  body: { ...LXType.bodyMedium, color: LX.onGoldSofter },
  availability: { ...LXType.bodySmall, color: LX.onGoldSofter },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    height: 48,
    paddingHorizontal: 20,
    borderRadius: LXShape.full,
    backgroundColor: LX.gold,
  },
  ctaText: { ...LXType.label, color: LX.onGold },
});
