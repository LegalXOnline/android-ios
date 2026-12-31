import { useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useFocusEffect } from 'expo-router';

import {
  AppHeader,
  Badge,
  groupRadius,
  Icon,
  PrimaryButton,
  SafeScreenWrapper,
  TonalIcon,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';
import { entering } from '@/theme/motion';

import {
  getWalletBalance,
  toCoins,
  type WalletSummary,
  type WalletTransaction,
} from '@services/profile.service';

export function LxCoinsScreen() {
  const router = useRouter();
  const goBack = useGoBack();

  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Re-read on focus so a top-up taken on the next screen is reflected the
  // moment the client comes back, rather than after a restart.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getWalletBalance()
        .then((w) => {
          if (cancelled) return;
          setWallet(w);
          setError('');
        })
        .catch((e: Error) => {
          if (!cancelled) setError(e.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const transactions = wallet?.transactions ?? [];

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      <AppHeader title="LX Coins" showBack onBackPress={goBack} showProfile={false} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Animated.View entering={entering(0)} style={styles.card}>
          <TonalIcon icon="wallet" size={64} tone="white" iconSize={30} />

          <Text style={styles.label}>Available balance</Text>
          <Text style={styles.amount}>
            {wallet ? `${toCoins(wallet.spendablePaise)} coins` : '—'}
          </Text>
          <Text style={styles.sub}>1 coin = ₹1, for consultations and documents.</Text>

          {/* A failed read is not a balance of zero. */}
          {error ? <Text style={styles.sub}>{error}</Text> : null}

          {wallet && wallet.freeCreditPaise > 0 && (
            <Text style={styles.breakdown}>
              {toCoins(wallet.freeCreditPaise)} welcome credit · {toCoins(wallet.walletPaise)}{' '}
              purchased
            </Text>
          )}

          <PrimaryButton
            label="Buy LX Coins"
            onPress={() => router.push('/billing/buy-coins' as Href)}
            style={styles.buy}
            testID="lx-coins-buy-button"
          />
        </Animated.View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About LX Coins</Text>
          <Point text="Every account starts with ₹100 of welcome credit. It is a promotion, not money, so it cannot be refunded or withdrawn." />
          <Point text="Coins you buy never expire and are refundable while unspent." />
          <Point text="A consultation is charged by the minute at the advocate's rate, from the welcome credit first. Documents and add-ons use the welcome credit first too." />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent activity</Text>

          {loading ? (
            <ActivityIndicator color={LX.goldText} style={styles.spinner} />
          ) : !wallet ? null : transactions.length === 0 ? (
            // Said plainly. This used to show a fabricated "Welcome Bonus
            // Credits +250 LX" row dated to a day that never happened.
            <Text style={styles.empty}>
              Nothing yet. Top-ups and consultation charges appear here.
            </Text>
          ) : (
            <View style={styles.ledger}>
              {transactions.map((txn, i) => (
                <Row key={txn.id} txn={txn} index={i} total={transactions.length} />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeScreenWrapper>
  );
}

function Point({ text }: { text: string }) {
  return (
    <View style={styles.point}>
      <Icon name="check" size={16} color={LX.goldText} />
      <Text style={styles.pointText}>{text}</Text>
    </View>
  );
}

function Row({ txn, index, total }: { txn: WalletTransaction; index: number; total: number }) {
  const credit = txn.type === 'credit';

  return (
    <Animated.View entering={entering(index)} style={[styles.row, groupRadius(index, total)]}>
      <TonalIcon
        icon={credit ? 'plusCircle' : txn.reference_type?.includes('order') ? 'document' : 'phone'}
        size={40}
        tone={credit ? 'green' : 'gold'}
        iconSize={20}
      />
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {txn.note || (credit ? 'Top-up' : 'Consultation charge')}
        </Text>
        <Text style={styles.rowDate}>
          {new Date(txn.created_at).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </Text>
      </View>
      <Badge
        label={`${credit ? '+' : '−'}${Math.round(txn.amount)} LX`}
        variant={credit ? 'success' : 'tonal'}
        style={styles.rowAmount}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 20 },

  card: {
    alignItems: 'center',
    gap: 4,
    padding: 20,
    borderRadius: LXShape.xl,
    backgroundColor: LX.goldSofter,
  },
  label: { ...LXType.bodySmall, color: LX.onGoldSofter, marginTop: 4 },
  amount: { ...LXType.headlineSmall, color: LX.onGoldSofter },
  sub: { ...LXType.bodySmall, color: LX.onGoldSofter, textAlign: 'center' },
  breakdown: { ...LXType.bodySmall, color: LX.onGoldSofter },
  buy: { alignSelf: 'stretch', marginTop: 12 },

  section: { gap: 12 },
  sectionTitle: { ...LXType.sectionTitle, color: LX.ink },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pointText: { flex: 1, ...LXType.bodyMedium, color: LX.inkMuted },

  spinner: { alignSelf: 'flex-start' },
  empty: { ...LXType.bodyMedium, color: LX.inkMuted },

  ledger: { gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: LX.surfaceSunken,
  },
  rowText: { flex: 1, minWidth: 0 },
  rowAmount: { alignSelf: 'center' },
  rowTitle: { ...LXType.titleSmall, color: LX.ink },
  rowDate: { ...LXType.bodySmall, color: LX.inkMuted },
});
