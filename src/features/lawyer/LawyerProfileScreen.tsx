import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Avatar,
  Badge,
  ConnectedGroup,
  ErrorState,
  FaqAccordion,
  Icon,
  SafeScreenWrapper,
  SkeletonCard,
  SkeletonList,
  TonalIcon,
  type ConnectedOption,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { affordableMinutes } from '@features/consultation/consultationRules';
import { getLawyerBySlug, toDetailRow, type LawyerDetailRow } from '@services/lawyers.service';
import { getPlatformFees } from '@services/config.service';
import { getWalletBalance, toCoins, type WalletSummary } from '@services/profile.service';
import { getSavedLawyers, saveLawyer, unsaveLawyer } from '@services/account.service';
import { initiateConsultation, type ConsultationType } from '@services/consultations.service';

/**
 * The three ways to consult.
 *
 * The fee is the advocate's own per-minute rate, straight from the API. It
 * used to multiply by fifteen and fall back to invented numbers, which printed
 * a price the client was never charged: the server holds credit up front and
 * then bills by the second, one minute at least, for the time actually used.
 */
const MODES: ConnectedOption<ConsultationType>[] = [
  { value: 'chat', label: 'Chat', icon: 'chat' },
  { value: 'voice', label: 'Voice', icon: 'phone' },
  { value: 'video', label: 'Video', icon: 'video' },
];

const MODE_LABELS: Record<ConsultationType, string> = {
  chat: 'Chat session',
  voice: 'Voice call',
  video: 'Video call',
};

function feeFor(lawyer: LawyerDetailRow, mode: ConsultationType): number {
  if (mode === 'chat') return lawyer.fee_chat;
  if (mode === 'voice') return lawyer.fee_voice;
  return lawyer.fee_video;
}

interface LawyerProfileScreenProps {
  lawyerId: string;
  /** Preselected from a directory card's chat / voice / video button. */
  initialMode?: ConsultationType;
  /** The document this consultation is about, if it started from one. */
  topic?: string;
}

export function LawyerProfileScreen({ lawyerId, initialMode, topic }: LawyerProfileScreenProps) {
  const router = useRouter();
  const goBack = useGoBack();
  const insets = useSafeAreaInsets();

  const [mode, setMode] = useState<ConsultationType>(initialMode ?? 'chat');
  const [starting, setStarting] = useState(false);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [platformFeePaise, setPlatformFeePaise] = useState(0);
  const coins = wallet ? toCoins(wallet.spendablePaise) : null;
  const [startError, setStartError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [lawyer, setLawyer] = useState<LawyerDetailRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getWalletBalance()
      .then((w) => {
        if (!cancelled) setWallet(w);
      })
      .catch(() => undefined);
    getPlatformFees()
      .then((f) => {
        if (!cancelled) setPlatformFeePaise(f.consultation);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Whether this advocate is already saved. The heart used to start empty
  // every time, so saving one and coming back showed it unsaved.
  useEffect(() => {
    if (!lawyerId) return;
    let cancelled = false;
    getSavedLawyers()
      .then((list) => {
        if (!cancelled) setSaved(list.some((l) => l.slug === lawyerId));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [lawyerId]);

  useEffect(() => {
    if (!lawyerId) return;
    let cancelled = false;
    (async () => {
      const found = await getLawyerBySlug(lawyerId);
      if (!cancelled) {
        setLawyer(found ? toDetailRow(found) : null);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lawyerId, attempt]);

  // While the profile is still arriving, show that it is loading. This used to
  // fall straight through to "not found" because only `lawyer` was checked, so
  // every open flashed an error for as long as the request took.
  if (loading) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        <View style={styles.loadingWrap}>
          <SkeletonCard />
          <SkeletonList count={3} />
        </View>
      </SafeScreenWrapper>
    );
  }

  if (!lawyer) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        <ErrorState
          title="Advocate not found"
          description="That profile could not be loaded. Check your connection and try again."
          onRetry={() => {
            setLoading(true);
            setAttempt((n) => n + 1);
          }}
        />
      </SafeScreenWrapper>
    );
  }

  /** Local first, then written; reverted if the write fails. */
  const toggleSaved = async () => {
    const next = !saved;
    setSaved(next);
    try {
      if (next) await saveLawyer(lawyerId);
      else await unsaveLawyer(lawyerId);
    } catch {
      setSaved(!next);
    }
  };

  const initials =
    lawyer.name
      .replace(/^Adv\.?\s*/i, '')
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'LX';

  const online = lawyer.is_available_now;
  const currentPrice = feeFor(lawyer, mode);

  // What the balance actually buys at this advocate's rate. The server holds
  // credit on the same arithmetic, so the two agree.
  const minutes =
    wallet !== null && currentPrice > 0
      ? affordableMinutes({
          creditPaise: wallet.freeCreditPaise,
          walletPaise: wallet.walletPaise,
          feePerMinute: currentPrice,
          platformFeePaise,
        })
      : null;

  // The server bills a whole minute the moment a call connects, so anything
  // under one minute's rate cannot start at all.
  const shortOfCoins = minutes === 0;

  /**
   * Starting a consultation is not a checkout.
   *
   * The server holds credit and opens the channel in one call, and answers
   * whether the balance covered it. Only when it did not does money come into
   * it, and then the top-up screen is one tap away rather than a dead end.
   */
  const startNow = async () => {
    setStarting(true);
    setStartError(null);
    try {
      // A short balance never reaches here as a result — the server now
      // refuses it outright (402 OUT_OF_CREDIT / 409 BALANCE_IN_USE), with a
      // message specific enough to show as-is, caught below.
      const result = await initiateConsultation({ lawyerId: lawyer.id, type: mode });

      router.push({
        pathname: '/consultation/[id]',
        params: {
          id: result.consultationId,
          name: result.lawyerName ?? lawyer.name,
          fee: String(currentPrice),
          type: mode,
          // Carried the whole way from the document page, so the room opens
          // with the question already written rather than a blank box.
          ...(topic ? { topic } : {}),
        },
      });
    } catch (err) {
      setStartError((err as Error).message);
    } finally {
      setStarting(false);
    }
  };

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topBar}>
            <Pressable
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={styles.topButton}
            >
              <Icon name="chevronLeft" size={24} color={LX.ink} />
            </Pressable>
            <Pressable
              onPress={() => void toggleSaved()}
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Remove saved advocate' : 'Save advocate'}
              style={styles.topButton}
            >
              <Icon name="heart" size={24} color={saved ? LX.danger : LX.ink} filled={saved} />
            </Pressable>
          </View>

          <View style={styles.identity}>
            <Avatar uri={lawyer.photo_url} initials={initials} size="hero" />

            <View style={styles.names}>
              <Text style={styles.name}>{lawyer.name}</Text>
              <Text style={styles.title}>{lawyer.title}</Text>
            </View>

            <View style={styles.badges}>
              {lawyer.verified && <Badge label="Bar Council verified" variant="verified" />}
              <Badge label={online ? 'Online' : 'Offline'} variant={online ? 'online' : 'offline'} />
            </View>
          </View>

          <View style={styles.stats}>
            <Stat value={`₹${currentPrice}`} label="Fee per minute" />
            <View style={styles.statDivider} />
            <Stat value={`${lawyer.experience_years} yrs`} label="Experience" />
            <View style={styles.statDivider} />
            <Stat value={online ? 'Online' : 'Offline'} label="Status" />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Choose how to talk</Text>
            <ConnectedGroup
              options={online ? MODES : MODES.map((m) => ({ ...m, disabled: true }))}
              value={mode}
              onChange={setMode}
            />
          </View>

          <Pressable
            onPress={() => router.push('/profile/lx-coins' as Href)}
            accessibilityRole="button"
            accessibilityLabel="Your LX coin balance"
            style={({ pressed }) => [styles.balance, pressed && styles.balancePressed]}
          >
            <TonalIcon icon="plusCircle" size={44} tone="white" iconSize={22} />
            <View style={styles.balanceText}>
              <Text style={styles.balanceLabel}>Your balance</Text>
              <Text style={styles.balanceValue}>
                {coins === null ? 'Checking…' : `${coins} LX coins`}
              </Text>
            </View>
            <Text style={styles.balanceNote}>
              {shortOfCoins
                ? `Not enough for a minute at ₹${currentPrice}`
                : minutes !== null
                  ? `About ${minutes} min at this rate`
                  : '1 coin = ₹1, charged by the minute'}
            </Text>
          </Pressable>

          {!online && (
            <View style={styles.offline}>
              <Text style={styles.offlineText}>
                {lawyer.name} is not taking consultations right now. Booking a slot for later is
                not supported yet, so rather than take a time we cannot honour, try an advocate who
                is online.
              </Text>
              <Pressable
                onPress={() => router.replace('/(tabs)/talk-to-lawyer')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.offlineCta, pressed && styles.balancePressed]}
              >
                <Text style={styles.offlineCtaText}>See advocates online now</Text>
              </Pressable>
            </View>
          )}

          <ChipSection title="Practice areas" items={lawyer.practice_areas} />
          <ChipSection title="Languages" items={lawyer.languages} />

          {lawyer.courts.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Court practice locations</Text>
              {lawyer.courts.map((court) => (
                <View key={court} style={styles.bulletRow}>
                  <Icon name="check" size={16} color={LX.goldText} />
                  <Text style={styles.bulletText}>{court}</Text>
                </View>
              ))}
            </View>
          )}

          {lawyer.about ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.body}>{lawyer.about}</Text>
            </View>
          ) : null}

          {lawyer.education.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Education</Text>
              {lawyer.education.map((edu) => (
                <View key={edu} style={styles.bulletRow}>
                  <Icon name="check" size={16} color={LX.goldText} />
                  <Text style={styles.bulletText}>{edu}</Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Frequently asked</Text>
            <FaqAccordion
              items={[
                {
                  id: 'faq-l1',
                  question: 'How do I connect after starting?',
                  answer:
                    'The room opens as soon as the advocate accepts. Billing starts when you are both in it, not when you tap Start.',
                },
                {
                  id: 'faq-l2',
                  question: 'What does a consultation cost?',
                  answer:
                    'The advocate’s per-minute rate, charged in LX coins for the time you actually use. One coin is ₹1, and new accounts start with 100 free coins.',
                },
              ]}
            />
          </View>
        </ScrollView>

        {startError && (
          <View style={styles.error}>
            <Text style={styles.errorText}>{startError}</Text>
            <Pressable
              onPress={() => router.push('/billing/buy-coins' as Href)}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text style={styles.errorAction}>Add coins</Text>
            </Pressable>
          </View>
        )}

        <View style={[styles.actionBar, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.actionText}>
            <Text style={styles.actionLabel}>{MODE_LABELS[mode]}</Text>
            <Text style={styles.actionPrice}>₹{currentPrice}/min</Text>
            {platformFeePaise > 0 ? (
              <Text style={styles.actionLabel}>+ ₹{platformFeePaise / 100} platform fee when your own coins are used</Text>
            ) : null}
          </View>

          <Pressable
            onPress={() => (shortOfCoins ? router.push('/billing/buy-coins' as Href) : void startNow())}
            disabled={starting || !online}
            accessibilityRole="button"
            testID="lawyer-continue-button"
            style={({ pressed }) => [
              styles.startButton,
              (starting || !online) && styles.startDisabled,
              pressed && styles.startPressed,
            ]}
          >
            <Text style={styles.startText}>
              {starting
                ? 'Connecting…'
                : !online
                  ? 'Offline'
                  : shortOfCoins
                    ? 'Add coins'
                    : 'Start now'}
            </Text>
            {!starting && online && !shortOfCoins && (
              <Icon name="arrowRight" size={18} color={LX.onGold} />
            )}
          </Pressable>
        </View>
      </View>
    </SafeScreenWrapper>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function ChipSection({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.chips}>
        {items.map((item) => (
          <Badge key={item} label={item} variant="tonal" />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: LX.bg },
  loadingWrap: { padding: 20, gap: 16 },
  content: { paddingBottom: 24, gap: 20 },

  topBar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 8 },
  topButton: {
    width: 48,
    height: 48,
    borderRadius: LXShape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },

  identity: { alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  names: { alignItems: 'center', gap: 2 },
  name: { ...LXType.headlineSmall, color: LX.ink, textAlign: 'center' },
  title: { ...LXType.bodyMedium, color: LX.inkMuted },
  badges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },

  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderRadius: LXShape.lg,
    backgroundColor: LX.surfaceSunken,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { ...LXType.sectionTitle, color: LX.ink },
  statLabel: { ...LXType.bodySmall, color: LX.inkMuted },
  statDivider: { width: 1, alignSelf: 'stretch', backgroundColor: LX.borderStrong },

  section: { paddingHorizontal: 20, gap: 12 },
  sectionTitle: { ...LXType.sectionTitle, color: LX.ink },
  body: { ...LXType.bodyMedium, color: LX.inkMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletText: { flex: 1, ...LXType.bodyMedium, color: LX.inkMuted },

  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    padding: 16,
    borderRadius: LXShape.md,
    backgroundColor: LX.surfaceHover,
  },
  balancePressed: { opacity: 0.85 },
  balanceText: { flex: 1 },
  balanceLabel: { ...LXType.bodySmall, color: LX.inkMuted },
  balanceValue: { ...LXType.sectionTitle, color: LX.ink },
  balanceNote: { ...LXType.bodySmall, color: LX.inkMuted, width: 120, textAlign: 'right' },

  offline: {
    marginHorizontal: 20,
    padding: 16,
    borderRadius: LXShape.md,
    backgroundColor: LX.surfaceSunken,
    gap: 12,
  },
  offlineText: { ...LXType.bodyMedium, color: LX.inkMuted },
  offlineCta: {
    alignSelf: 'flex-start',
    height: 40,
    paddingHorizontal: 20,
    borderRadius: LXShape.full,
    backgroundColor: LX.goldSoft,
    justifyContent: 'center',
  },
  offlineCtaText: { ...LXType.label, color: LX.onGoldSoft },

  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 20,
    marginBottom: 8,
    padding: 16,
    borderRadius: LXShape.md,
    backgroundColor: LX.dangerSoft,
  },
  errorText: { flex: 1, ...LXType.bodyMedium, color: LX.onDangerSoft },
  errorAction: { ...LXType.label, color: LX.onDangerSoft },

  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopLeftRadius: LXShape.xl,
    borderTopRightRadius: LXShape.xl,
    backgroundColor: LX.surfaceSunken,
  },
  actionText: { flex: 1 },
  actionLabel: { ...LXType.bodySmall, color: LX.inkMuted },
  actionPrice: { ...LXType.title, color: LX.ink },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 56,
    paddingHorizontal: 28,
    borderRadius: LXShape.full,
    backgroundColor: LX.gold,
  },
  startDisabled: { backgroundColor: LX.borderStrong },
  startPressed: { backgroundColor: LX.goldPressed },
  startText: { ...LXType.label, color: LX.onGold },
});
