/**
 * "Consult a lawyer before you file", on a service page.
 *
 * A filing is not a form. The wrong entity type on a GST registration, the
 * wrong class on a trademark, a notice that misses a limitation period — each
 * is cheap to get right beforehand and expensive to undo afterwards, and
 * somebody filling in a questionnaire has no way to know which applies to them.
 *
 * The service travels with the tap: the directory says what the consultation
 * is about and the chat opens with it already written, so the advocate is not
 * asked to guess what document brought the client to them.
 */
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@shared/components/primitives/Icon';
import { SpringPressable } from '@shared/components/primitives/Pressable';
import { TonalIcon } from '@shared/components/primitives/TonalIcon';
import { LX, LXShape, LXType } from '@theme';

import { getLawyers } from '@services/lawyers.service';

export function ConsultBeforeFiling({
  serviceTitle,
  variant = 'section',
}: {
  serviceTitle: string;
  /** `section` on the service page; `inline` once they are already filling it in. */
  variant?: 'section' | 'inline';
}) {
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
      ? null
      : online > 0
        ? `${online} advocate${online === 1 ? '' : 's'} available now`
        : 'Nobody is online this minute — you can still browse';

  const inline = variant === 'inline';

  return (
    <View style={[styles.card, inline && styles.cardInline]}>
      <View style={styles.head}>
        <TonalIcon icon="scales" size={inline ? 40 : 48} tone="amber" iconSize={inline ? 20 : 24} />
        <View style={styles.text}>
          <Text style={[styles.title, inline && styles.titleInline]}>
            Consult a lawyer before you file
          </Text>
          <Text style={styles.body}>
            {inline
              ? `Unsure which details ${serviceTitle} needs? An advocate can check before you submit.`
              : `${serviceTitle} has choices that are hard to reverse once submitted — the entity type, the category you register under, the dates you declare. A few minutes with an advocate first is cheaper than an amendment later.`}
          </Text>

          {availability && (
            <View style={styles.availability}>
              <View style={[styles.dot, online && online > 0 ? styles.dotOn : styles.dotOff]} />
              <Text style={styles.availabilityText}>{availability}</Text>
            </View>
          )}
        </View>
      </View>

      <SpringPressable
        onPress={() =>
          router.push({
            pathname: '/(tabs)/talk-to-lawyer',
            params: { topic: serviceTitle },
          } as Href)
        }
        accessibilityRole="button"
        accessibilityLabel={`Talk to an advocate about ${serviceTitle}`}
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
  cardInline: { padding: 16, borderRadius: LXShape.md, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  text: { flex: 1, gap: 4, minWidth: 0 },
  title: { ...LXType.title, color: LX.onGoldSofter },
  titleInline: { ...LXType.sectionTitle, color: LX.onGoldSofter },
  body: { ...LXType.bodyMedium, color: LX.onGoldSofter },

  availability: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotOn: { backgroundColor: LX.success },
  dotOff: { backgroundColor: LX.inkFaint },
  availabilityText: { ...LXType.bodySmall, color: LX.onGoldSofter },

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
