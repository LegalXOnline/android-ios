import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '@services/api';
import { getOfferRequest, type PayMethod } from '@services/documentOrders.service';
import { payAddon } from '@services/orderRoom.service';
import {
  AppHeader,
  Avatar,
  ErrorState,
  LoadingIndicator,
  PrimaryButton,
  SafeScreenWrapper,
  SecondaryButton,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { rupees } from './orderText';

type Loaded = Awaited<ReturnType<typeof getOfferRequest>>;

// Requests whose card checkout was opened. A closed checkout may still have been
// paid, so coins are not offered for these: that could charge twice. Outside the
// component so that leaving the screen does not forget it.
const cardOpened = new Set<string>();

/**
 * One lawyer's request for the difference between their price and what was paid.
 * The notification outlives the offer, so the screen always opens: once another
 * lawyer has the order it says so and nothing can be paid.
 */
export function OfferRequestScreen() {
  const { id, requestId } = useLocalSearchParams<{ id: string; requestId: string }>();
  const goBack = useGoBack('/profile/orders');
  const router = useRouter();
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [paying, setPaying] = useState<PayMethod | null>(null);
  /** Taken by the bank and not confirmed yet: never offer to pay again. */
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await getOfferRequest(id, requestId));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id, requestId]);

  useFocusEffect(
    useCallback(() => {
      void load();
      // Another lawyer may take the order at any moment.
      const t = setInterval(() => void load(), 15_000);
      return () => clearInterval(t);
    }, [load]),
  );

  const openOrder = () => router.replace({ pathname: '/orders/[id]', params: { id } } as unknown as Href);

  const pay = async (method: PayMethod) => {
    if (!data || paying) return;
    setPaying(method);
    setNotice('');
    try {
      if (method === 'razorpay') cardOpened.add(requestId);
      const res = await payAddon(id, requestId, method, data.request.extraPaise, data.serviceTitle);
      if (res.status === 'paid') {
        openOrder();
        return;
      }
      if (res.status === 'returned') setNotice(`This offer had already closed, so ${rupees(data.request.extraPaise)} is now in your wallet.`);
      else if (res.status === 'pending') {
        setConfirming(true);
        setNotice('Payment received. It is being confirmed and will show here shortly. Do not pay again.');
      } else if (res.status === 'failed') setNotice(res.reason);
      else setNotice('Payment closed. If you did pay, this updates in a few minutes.');
    } catch (e) {
      setNotice(e instanceof ApiError && e.code === 'INSUFFICIENT_FUNDS' ? 'Not enough LX coins. Top up, or pay by UPI / card.' : (e as Error).message);
    }
    await load();
    setPaying(null);
  };

  const header = <AppHeader title="A lawyer for your order" showBack onBackPress={goBack} showProfile={false} />;
  if (!data) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        {header}
        {error ? <ErrorState description={error} onRetry={() => void load()} /> : <LoadingIndicator />}
      </SafeScreenWrapper>
    );
  }

  const { order, serviceTitle, request } = data;
  const { lawyer } = request;
  const open = request.state === 'open';
  const off = !open || confirming || paying !== null;
  const facts = [
    lawyer.experience > 0 ? `${lawyer.experience} yrs` : null,
    lawyer.reviewCount > 0 ? `${lawyer.rating.toFixed(1)} (${lawyer.reviewCount})` : 'No reviews yet',
    lawyer.turnaroundDays ? `${lawyer.turnaroundDays} days` : null,
  ].filter(Boolean);

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right', 'bottom']}>
      {header}
      <ScrollView contentContainerStyle={styles.content}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.card}>
          <Text style={styles.muted}>
            {serviceTitle} · {order.orderNumber}
          </Text>
          <View style={styles.lawyer}>
            <Avatar uri={lawyer.photoUrl} initials={lawyer.initials} />
            <View style={styles.fill}>
              <Text style={styles.name}>{lawyer.name || 'A verified lawyer'}</Text>
              <Text style={styles.muted}>{facts.join(' · ')}</Text>
              {lawyer.languages.length > 0 ? <Text style={styles.muted}>{lawyer.languages.join(', ')}</Text> : null}
            </View>
          </View>
          {open ? (
            <>
              <Row label="This lawyer's price" value={rupees(lawyer.pricePaise)} />
              <Row label="You have already paid" value={rupees(order.pricePaise)} />
              <Row label="To pay now" value={rupees(request.extraPaise)} strong />
            </>
          ) : null}
        </View>

        {request.message ? <Text style={styles.name}>{request.message}</Text> : null}
        {request.returnedPaise ? <Text style={styles.body}>{rupees(request.returnedPaise)} was returned to your wallet.</Text> : null}
        {notice && (open || confirming || !request.message) ? (
          <Text style={styles.body} accessibilityLiveRegion="polite">
            {notice}
          </Text>
        ) : null}

        {request.state === 'paid' ? (
          <>
            <Text style={styles.name}>This lawyer has your order.</Text>
            <PrimaryButton label="Open your order" onPress={openOrder} />
          </>
        ) : (
          <>
            <PrimaryButton
              label={`Pay ${rupees(request.extraPaise)} by UPI / card`}
              onPress={() => void pay('razorpay')}
              loading={paying === 'razorpay'}
              disabled={off}
            />
            {cardOpened.has(requestId) ? null : (
              <SecondaryButton
                label={`Pay ${rupees(request.extraPaise)} with LX coins`}
                onPress={() => void pay('coins')}
                loading={paying === 'coins'}
                disabled={off}
              />
            )}
            {open ? (
              <Text style={styles.muted}>
                Paying gives this lawyer your order straight away, and it can no longer be cancelled. There is no second
                platform fee. If another lawyer gets it first, a payment already on its way goes to your wallet in full.
              </Text>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeScreenWrapper>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={strong ? styles.name : styles.body}>{label}</Text>
      <Text style={strong ? styles.name : styles.body}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: 20, gap: 12 },
  card: { backgroundColor: LX.surface, borderRadius: LXShape.md, padding: 16, gap: 10 },
  lawyer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  name: { ...LXType.titleSmall, color: LX.ink },
  body: { ...LXType.bodyMedium, color: LX.ink },
  muted: { ...LXType.bodySmall, color: LX.inkMuted },
  error: { ...LXType.bodySmall, color: LX.danger },
});
