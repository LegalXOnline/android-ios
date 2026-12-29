import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import {
  AppHeader,
  Badge,
  ErrorState,
  SafeScreenWrapper,
  TonalIcon,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';
import { entering } from '@/theme/motion';

import { getCoinPacks, topUpWallet, type CoinPack } from '@services/payment.service';
import { getWalletBalance, toCoins } from '@services/profile.service';

import { StickyBottomCTA } from './components/StickyBottomCTA';

export function BuyLxCoinsScreen({
  extendConsultationId,
  extendToMinutes,
}: {
  /** Set when this screen was opened from a running call or chat, so the
   *  same top-up also raises that consultation's held credit. */
  extendConsultationId?: string;
  extendToMinutes?: number;
}) {
  const goBack = useGoBack();

  const [packs, setPacks] = useState<CoinPack[]>([]);
  const [testMode, setTestMode] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [coins, setCoins] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // The packs come from the server that will honour them. The app used to
  // hold its own copy, advertising bonuses nothing would credit.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [list, wallet] = await Promise.all([getCoinPacks(), getWalletBalance()]);
        if (cancelled) return;
        setPacks(list.packs);
        setTestMode(list.testMode);
        setSelectedId((id) => id ?? list.packs.find((p) => p.popular)?.id ?? list.packs[0]?.id ?? null);
        setCoins(toCoins(wallet.spendablePaise));
        setError(null);
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const selected = packs.find((p) => p.id === selectedId) ?? null;

  const buy = useCallback(async () => {
    if (!selected || paying) return;

    setPaying(true);
    setNotice(null);
    try {
      const outcome = await topUpWallet(
        selected.priceRupees * 100,
        selected.id,
        extendConsultationId
          ? { consultationId: extendConsultationId, toMinutes: extendToMinutes ?? 120 }
          : undefined,
      );

      if (outcome.status === 'paid') {
        setCoins(Math.floor(outcome.walletPaise / 100));
        const bonus = outcome.bonusPaise / 100;
        setNotice(
          bonus > 0
            ? `Added ${outcome.creditedPaise / 100} coins, including ${bonus} bonus.`
            : `Added ${outcome.creditedPaise / 100} coins.`,
        );
        // Back to the call or chat rather than leaving the reader stranded on
        // a "coins added" screen with no way back to what they came to pay for.
        if (extendConsultationId) setTimeout(goBack, 1200);
        return;
      }

      // Walking away from a payment screen is not a failure, and saying
      // nothing is better than reporting one.
      if (outcome.status === 'failed') setNotice(outcome.reason);
    } catch (err) {
      setNotice((err as Error).message);
    } finally {
      setPaying(false);
    }
  }, [selected, paying, extendConsultationId, extendToMinutes, goBack]);

  if (loading) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        <AppHeader title="Buy LX Coins" showBack onBackPress={goBack} showProfile={false} />
        <View style={styles.centre}>
          <ActivityIndicator color={LX.goldText} />
        </View>
      </SafeScreenWrapper>
    );
  }

  if (error) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        <AppHeader title="Buy LX Coins" showBack onBackPress={goBack} showProfile={false} />
        <ErrorState
          title="Could not load packs"
          description={error}
          onRetry={() => {
            setLoading(true);
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
      </SafeScreenWrapper>
    );
  }

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      <AppHeader title="Buy LX Coins" showBack onBackPress={goBack} showProfile={false} />

      <View style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Animated.View entering={entering(0)} style={styles.balance}>
            <TonalIcon icon="wallet" size={64} tone="white" iconSize={30} />
            <Text style={styles.balanceLabel}>Your balance</Text>
            <Text style={styles.balanceCoins}>{coins ?? 0} LX coins</Text>
            <Text style={styles.balanceNote}>One coin is ₹1, charged by the minute.</Text>
          </Animated.View>

          {extendConsultationId && (
            <View style={styles.testBanner}>
              <Text style={styles.testText}>
                Topping up now also adds this time to your ongoing consultation.
              </Text>
            </View>
          )}

          {testMode && (
            <View style={styles.testBanner}>
              <Text style={styles.testText}>
                Test mode — use Razorpay&apos;s test cards. No real money moves.
              </Text>
            </View>
          )}

          {notice && (
            <View style={styles.notice}>
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          )}

          <Text style={styles.sectionTitle}>Choose a pack</Text>

          <Animated.View entering={entering(1)} style={styles.packs}>
            {packs.map((pack) => {
              const isSelected = pack.id === selectedId;
              return (
                <Pressable
                  key={pack.id}
                  onPress={() => setSelectedId(pack.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={`${pack.totalCoins} coins for ₹${pack.priceRupees}`}
                  style={[styles.pack, isSelected && styles.packOn]}
                >
                  <View style={styles.packTop}>
                    <Text style={styles.packCoins}>{pack.coins} LX coins</Text>
                    {pack.bonusCoins > 0 && (
                      <Badge label={`+${pack.bonusCoins} bonus`} variant="success" />
                    )}
                    {pack.popular && <Badge label="Most popular" variant="tonal" />}
                  </View>

                  <View style={styles.packBottom}>
                    <Text style={styles.packPrice}>₹{pack.priceRupees.toLocaleString('en-IN')}</Text>
                    <View style={[styles.radio, isSelected && styles.radioOn]}>
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </Animated.View>

          <Text style={styles.fine}>
            Coins never expire and are spent on consultations only. The ₹100 welcome credit is
            separate and is not refundable.
          </Text>
        </ScrollView>

        <StickyBottomCTA
          label={
            paying
              ? 'Opening checkout…'
              : selected
                ? `Pay ₹${selected.priceRupees.toLocaleString('en-IN')} for ${selected.totalCoins} coins`
                : 'Choose a pack'
          }
          onPress={() => void buy()}
          disabled={paying || !selected}
          testID="buy-coins-cta-button"
        />
      </View>
    </SafeScreenWrapper>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: LX.bg },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap: 16 },

  balance: {
    alignItems: 'center',
    gap: 4,
    padding: 20,
    borderRadius: LXShape.xl,
    backgroundColor: LX.goldSofter,
  },
  balanceLabel: { ...LXType.bodySmall, color: LX.onGoldSofter, marginTop: 4 },
  balanceCoins: { ...LXType.headlineSmall, color: LX.onGoldSofter },
  balanceNote: { ...LXType.bodySmall, color: LX.onGoldSofter, textAlign: 'center' },

  testBanner: {
    padding: 12,
    borderRadius: LXShape.md,
    backgroundColor: LX.infoSoft,
  },
  testText: { ...LXType.bodySmall, color: LX.onInfoSoft, textAlign: 'center' },

  notice: {
    padding: 16,
    borderRadius: LXShape.md,
    backgroundColor: LX.successSoft,
  },
  noticeText: { ...LXType.bodyMedium, color: LX.onSuccessSoft },

  sectionTitle: { ...LXType.sectionTitle, color: LX.ink },
  packs: { gap: 12 },
  pack: {
    gap: 12,
    padding: 16,
    borderRadius: LXShape.lg,
    borderWidth: 1,
    borderColor: LX.border,
    backgroundColor: LX.surface,
  },
  packOn: { borderColor: LX.gold, backgroundColor: LX.surfaceSunken },
  packTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  packCoins: { ...LXType.sectionTitle, color: LX.ink },
  packBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  packPrice: { ...LXType.title, color: LX.ink },
  radio: {
    width: 22,
    height: 22,
    borderRadius: LXShape.full,
    borderWidth: 2,
    borderColor: LX.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: LX.gold },
  radioDot: { width: 10, height: 10, borderRadius: LXShape.full, backgroundColor: LX.gold },

  fine: { ...LXType.bodySmall, color: LX.inkMuted },
});
