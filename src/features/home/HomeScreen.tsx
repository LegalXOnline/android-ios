import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useIdentity } from '@providers/ProfileProvider';
import {
  CookieShape,
  Icon,
  ListGroup,
  ListRow,
  TonalIcon,
  tonalColors,
  type IconName,
  type TonalTone,
} from '@shared/components';
import { LX, LXShape, LXType } from '@theme';
import { entering } from '@/theme/motion';

import { getServices, type ServiceCard as ServiceCardData } from '@services/services.service';
import { getLawyers, toListRow, type LawyerListRow } from '@services/lawyers.service';

interface QuickAction {
  key: string;
  icon: IconName;
  tone: TonalTone;
  label: string;
  href: Href;
}

const QUICK_ACTIONS: QuickAction[] = [
  { key: 'docs', icon: 'document', tone: 'gold', label: 'Documents', href: '/(tabs)/documentation' },
  {
    key: 'rights',
    icon: 'knowledge',
    tone: 'green',
    label: 'Know your rights',
    href: '/(tabs)/knowledge-centre',
  },
  { key: 'orders', icon: 'bookmark', tone: 'blue', label: 'My orders', href: '/profile/orders' },
];

/** Cycled over the advocate rail so adjacent avatars never share a tint. */
const AVATAR_TONES: TonalTone[] = ['gold', 'green', 'blue', 'amber'];

/** The tone a document row's icon takes, by position. */
const DOC_TONES: TonalTone[] = ['gold', 'green', 'blue'];

export function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const identity = useIdentity();

  const [refreshing, setRefreshing] = useState(false);
  const [services, setServices] = useState<ServiceCardData[]>([]);
  const [lawyers, setLawyers] = useState<LawyerListRow[]>([]);
  const [attempt, setAttempt] = useState(0);

  // Both rails are read from the same endpoints the rest of the app uses. A
  // failure leaves the rail empty rather than showing invented advocates.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [svc, law] = await Promise.allSettled([getServices(), getLawyers()]);
      if (cancelled) return;
      if (svc.status === 'fulfilled') setServices(svc.value.slice(0, 4));
      if (law.status === 'fulfilled') setLawyers(law.value.map(toListRow));
      setRefreshing(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setAttempt((n) => n + 1);
  }, []);

  // Online advocates lead the rail; nobody online is a real state, not an
  // empty one, so the whole directory still shows.
  const rail = [...lawyers].sort(
    (a, b) => Number(b.is_available_now) - Number(a.is_available_now),
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={LX.goldText} />
        }
      >
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <View style={styles.mark}>
              <Text style={styles.markText}>LX</Text>
            </View>
            <Text style={styles.brandName}>LegalX</Text>
          </View>

          <Pressable
            onPress={() => router.push('/profile/notifications' as Href)}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            style={({ pressed }) => [styles.iconButton, pressed && styles.iconButtonPressed]}
          >
            <Icon name="bell" size={24} color={LX.inkMuted} />
          </Pressable>
        </View>

        <Animated.View entering={entering(0)} style={styles.intro}>
          <Text style={styles.headline}>
            {identity.firstName ? `Legal help, ${identity.firstName}` : 'Legal help, when you need it'}
          </Text>
          <Text style={styles.subhead}>
            Talk to a verified advocate, order documents, or learn your rights in plain language.
          </Text>
        </Animated.View>

        <Pressable
          onPress={() => router.push('/(tabs)/talk-to-lawyer')}
          accessibilityRole="search"
          accessibilityLabel="Search advocates, documents and guides"
          style={({ pressed }) => [styles.search, pressed && styles.searchPressed]}
        >
          <Icon name="search" size={24} color={LX.inkMuted} />
          <Text style={styles.searchText}>Search advocates, documents, guides</Text>
        </Pressable>

        <Animated.View entering={entering(1)} style={styles.hero}>
          <View style={styles.heroBody}>
            <Text style={styles.heroEyebrow}>CHAT · VOICE · VIDEO</Text>
            <Text style={styles.heroTitle}>Talk to a verified advocate</Text>
            <Pressable
              onPress={() => router.push('/(tabs)/talk-to-lawyer')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.heroCta, pressed && styles.heroCtaPressed]}
            >
              <Text style={styles.heroCtaText}>Start consultation</Text>
            </Pressable>
          </View>

          <CookieShape size={96} color={LX.surface}>
            <Icon name="scales" size={44} color={LX.goldText} strokeWidth={1.8} />
          </CookieShape>
        </Animated.View>

        <Animated.View entering={entering(2)} style={styles.actions}>
          {QUICK_ACTIONS.map((action) => (
            <Pressable
              key={action.key}
              onPress={() => router.push(action.href)}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <TonalIcon icon={action.icon} size={48} tone={action.tone} iconSize={24} />
              <Text style={styles.actionLabel}>{action.label}</Text>
            </Pressable>
          ))}
        </Animated.View>

        <Section
          title="Online advocates"
          onSeeAll={() => router.push('/(tabs)/talk-to-lawyer')}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.rail}
          >
            {rail.map((lawyer, i) => (
              <Pressable
                key={lawyer.id}
                onPress={() => router.push(`/lawyer/${lawyer.id}` as Href)}
                accessibilityRole="button"
                accessibilityLabel={lawyer.name}
                style={styles.railItem}
              >
                <View>
                  <CookieShape size={64} color={tonalColors(AVATAR_TONES[i % AVATAR_TONES.length]).bg}>
                    <Text
                      style={[
                        styles.railInitials,
                        { color: tonalColors(AVATAR_TONES[i % AVATAR_TONES.length]).fg },
                      ]}
                    >
                      {lawyer.initials}
                    </Text>
                  </CookieShape>
                  {lawyer.is_available_now && <View style={styles.onlineDot} />}
                </View>
                <Text style={styles.railName} numberOfLines={1}>
                  {shortName(lawyer.name)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </Section>

        <Section
          title="Popular documents"
          onSeeAll={() => router.push('/(tabs)/documentation')}
        >
          <ListGroup>
            {services.map((service, i) => (
              <ListRow
                key={service.id}
                index={i}
                total={services.length}
                icon="document"
                tone={DOC_TONES[i % DOC_TONES.length]}
                title={service.title}
                subtitle={service.tag}
                onPress={() => router.push(`/(tabs)/documentation/${service.slug}` as Href)}
              />
            ))}
          </ListGroup>
        </Section>
      </ScrollView>
    </View>
  );
}

function Section({
  title,
  onSeeAll,
  children,
}: {
  title: string;
  onSeeAll: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Pressable onPress={onSeeAll} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.seeAll}>See all</Text>
        </Pressable>
      </View>
      {children}
    </View>
  );
}

/** "Adv. Meera Rao" reads as "Adv. Meera" under a 72px avatar. */
function shortName(name: string): string {
  const [first, ...rest] = name.replace(/^Adv\.?\s*/i, '').split(' ');
  return rest.length ? `Adv. ${first}` : name;
}


const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: LX.bg },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 20 },

  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: LX.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: { fontSize: 16, fontWeight: '700', color: LX.onGold },
  brandName: { ...LXType.title, color: LX.ink },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: LXShape.full,
    backgroundColor: LX.surfaceHover,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonPressed: { backgroundColor: LX.surfaceRaised },

  intro: { gap: 4 },
  headline: { ...LXType.headline, color: LX.ink },
  subhead: { ...LXType.bodyMedium, color: LX.inkMuted },

  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 56,
    paddingHorizontal: 16,
    borderRadius: LXShape.xl,
    backgroundColor: LX.surfaceRaised,
  },
  searchPressed: { backgroundColor: LX.border },
  searchText: { ...LXType.body, color: LX.inkMuted },

  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 20,
    borderRadius: LXShape.xl,
    backgroundColor: LX.goldSofter,
    overflow: 'hidden',
  },
  heroBody: { flex: 1, gap: 12, alignItems: 'flex-start' },
  heroEyebrow: { ...LXType.labelSmall, color: LX.onGoldSofter },
  heroTitle: { ...LXType.title, color: LX.onGoldSofter },
  heroCta: {
    height: 48,
    paddingHorizontal: 20,
    borderRadius: LXShape.full,
    backgroundColor: LX.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCtaPressed: { backgroundColor: LX.goldPressed },
  heroCtaText: { ...LXType.label, color: LX.onGold },

  actions: { flexDirection: 'row', gap: 12 },
  action: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 4,
    borderRadius: LXShape.md,
    backgroundColor: LX.surfaceSunken,
  },
  actionPressed: { backgroundColor: LX.surfaceHover },
  actionLabel: { ...LXType.labelSmall, color: LX.ink, textAlign: 'center' },

  section: { gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { ...LXType.title, color: LX.ink },
  seeAll: { ...LXType.label, color: LX.goldText, paddingHorizontal: 12, paddingVertical: 10 },

  rail: { gap: 16, paddingRight: 4 },
  railItem: { width: 72, alignItems: 'center', gap: 8 },
  railInitials: { fontSize: 22, fontWeight: '500' },
  onlineDot: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: LX.success,
    borderWidth: 2,
    borderColor: LX.bg,
  },
  railName: { ...LXType.labelSmall, color: LX.ink },
});
