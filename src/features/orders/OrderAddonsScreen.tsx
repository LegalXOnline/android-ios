import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '@services/api';
import {
  declineAddon,
  getAddons,
  payAddon,
  type Addon,
} from '@services/orderRoom.service';
import {
  AppHeader,
  Badge,
  ErrorState,
  LoadingIndicator,
  PrimaryButton,
  SafeScreenWrapper,
  SecondaryButton,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { rupees, shortDateTime } from './orderText';
import { addonStatusText, canPayAddon } from './roomText';

// Add-ons whose card checkout was opened. A closed checkout may still have been
// paid, so coins are not offered for these: that could charge twice. Paying by
// card again is safe, since the server reuses and first checks the same payment.
// Outside the component so that leaving the screen does not forget it.
const cardOpened = new Set<string>();

export function OrderAddonsScreen() {
  const goBack = useGoBack('/profile/orders');
  const router = useRouter();
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();

  const [addons, setAddons] = useState<Addon[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await getAddons(id);
      setAddons(data.addons);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const pay = async (addon: Addon, method: 'coins' | 'razorpay') => {
    setBusyId(addon.id);
    setNotice('');
    try {
      if (method === 'razorpay') cardOpened.add(addon.id);
      const res = await payAddon(id, addon.id, method, addon.amountPaise, title || 'LegalX order');
      if (res.status === 'paid') setNotice('Add-on paid. Your lawyer has been notified.');
      else if (res.status === 'returned') {
        setNotice('This add-on was no longer open, so your payment was returned as LX coins.');
      } else if (res.status === 'pending') setNotice(res.message);
      else if (res.status === 'failed') setNotice(res.reason);
      else setNotice('Payment closed. If you did pay, this updates in a few minutes. Pull down to refresh.');
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      if (code === 'PRICE_CHANGED') setNotice('The price changed. The updated amount is shown below.');
      else if (code === 'INSUFFICIENT_FUNDS') {
        setNotice('Not enough LX coins. Top up, or pay by UPI / card.');
      } else setNotice((e as Error).message);
    }
    await load();
    setBusyId(null);
  };

  const askPay = (addon: Addon) => {
    Alert.alert(`Pay ${rupees(addon.amountPaise)}?`, addon.note ?? 'Extra work quoted by your lawyer.', [
      { text: 'Cancel', style: 'cancel' },
      ...(cardOpened.has(addon.id) ? [] : [{ text: 'LX coins', onPress: () => void pay(addon, 'coins') }]),
      { text: 'UPI / card', onPress: () => void pay(addon, 'razorpay') },
    ]);
  };

  const decline = async (addon: Addon) => {
    setBusyId(addon.id);
    setNotice('');
    try {
      await declineAddon(id, addon.id);
      setNotice('Add-on declined.');
    } catch (e) {
      setNotice((e as Error).message);
    }
    await load();
    setBusyId(null);
  };

  const askDecline = (addon: Addon) => {
    Alert.alert('Decline this add-on?', 'Your lawyer will be told you do not want this extra work.', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Decline', style: 'destructive', onPress: () => void decline(addon) },
    ]);
  };

  const header = <AppHeader title="Add-ons" showBack onBackPress={goBack} showProfile={false} />;

  if (!addons) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        {header}
        {error ? <ErrorState description={error} onRetry={() => void load()} /> : <LoadingIndicator />}
      </SafeScreenWrapper>
    );
  }

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right', 'bottom']}>
      {header}
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      >
        {error ? <Text style={styles.notice}>{error}</Text> : null}
        {notice ? (
          <Text style={styles.notice} accessibilityLiveRegion="polite">
            {notice}
          </Text>
        ) : null}

        {addons.length === 0 ? (
          <Text style={styles.empty}>
            Your lawyer has not quoted any extra work. Anything they add will appear here for you to approve.
          </Text>
        ) : (
          addons.map((a) => {
            const state = addonStatusText(a.status);
            return (
              <View key={a.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.amount}>{rupees(a.amountPaise)}</Text>
                  <Badge label={state.label} variant={state.tone} />
                </View>
                {a.note ? <Text style={styles.body}>{a.note}</Text> : null}
                <Text style={styles.muted}>Quoted {shortDateTime(a.createdAt)}</Text>

                {a.returnedPaise ? (
                  <Text style={styles.muted}>{rupees(a.returnedPaise)} returned to your LX coins.</Text>
                ) : null}

                {canPayAddon(a.status) ? (
                    <View style={styles.actions}>
                      <PrimaryButton
                        label="Pay"
                        onPress={() => askPay(a)}
                        loading={busyId === a.id}
                        disabled={busyId !== null}
                      />
                      <SecondaryButton
                        label="Decline"
                        onPress={() => askDecline(a)}
                        disabled={busyId !== null}
                      />
                    </View>
                ) : null}
              </View>
            );
          })
        )}

        <SecondaryButton
          label="Top up LX coins"
          onPress={() => router.push({ pathname: '/billing/buy-coins' } as Href)}
        />
      </ScrollView>
    </SafeScreenWrapper>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12 },
  card: { backgroundColor: LX.surface, borderRadius: LXShape.md, padding: 16, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  amount: { ...LXType.headlineSmall, color: LX.ink },
  body: { ...LXType.bodyMedium, color: LX.ink },
  muted: { ...LXType.bodySmall, color: LX.inkMuted },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  notice: { ...LXType.bodyMedium, color: LX.ink },
  empty: { ...LXType.bodyMedium, color: LX.inkMuted, textAlign: 'center', paddingVertical: 30, paddingHorizontal: 20 },
});
