import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  cancelDocumentOrder,
  getDeliverables,
  getDocumentOrder,
  type Deliverable,
  type DocumentOrderDetail,
  type PayMethod,
  type TimelineEntry,
} from '@services/documentOrders.service';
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

import { canCancel, canDownload, rupees, shortDateTime, statusText, titleFromSlug } from './orderText';

export function OrderDetailScreen() {
  const goBack = useGoBack('/profile/orders');
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<DocumentOrderDetail | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [files, setFiles] = useState<Deliverable[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setError('');
    try {
      const data = await getDocumentOrder(id);
      setOrder(data.order);
      setTimeline(data.timeline);
      setFiles(canDownload(data.order.status) ? await getDeliverables(id) : []);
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

  /** Links are signed and short-lived, so a fresh one is fetched on each tap. */
  const download = async (fileId: string) => {
    try {
      const url = (await getDeliverables(id)).find((f) => f.id === fileId)?.url;
      if (!url) throw new Error('That file is not available right now.');
      await Linking.openURL(url);
    } catch (e) {
      setNotice((e as Error).message);
    }
  };

  const cancel = async (method: PayMethod) => {
    setWorking(true);
    setNotice('');
    try {
      const res = await cancelDocumentOrder(id, method);
      setNotice(res.refund.ok ? 'Order cancelled and refunded.' : (res.refund.message ?? 'Order cancelled.'));
    } catch (e) {
      setNotice((e as Error).message);
    }
    await load();
    setWorking(false);
  };

  const askCancel = () => {
    if (!order) return;
    const keep = { text: 'Keep order', style: 'cancel' as const };
    Alert.alert(
      'Cancel this order?',
      `You get a full refund of ${rupees(order.paidPaise ?? order.pricePaise)}.`,
      order.payMethod === 'razorpay'
        ? [
            keep,
            { text: 'Refund to LX coins', onPress: () => void cancel('coins') },
            { text: 'Refund to UPI / card', onPress: () => void cancel('razorpay') },
          ]
        : [keep, { text: 'Cancel order', style: 'destructive', onPress: () => void cancel('coins') }],
    );
  };

  const header = <AppHeader title="Order" showBack onBackPress={goBack} showProfile={false} />;

  if (!order) {
    return (
      <SafeScreenWrapper edges={['top', 'left', 'right']}>
        {header}
        {error ? <ErrorState description={error} onRetry={() => void load()} /> : <LoadingIndicator />}
      </SafeScreenWrapper>
    );
  }

  const state = statusText(order.status, order.openOffer != null);

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right', 'bottom']}>
      {header}
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      >
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? (
          <Text style={styles.notice} accessibilityLiveRegion="polite">
            {notice}
          </Text>
        ) : null}

        <View style={styles.card}>
          <Badge label={state.label} variant={state.tone} />
          <Text style={styles.title}>{titleFromSlug(order.serviceSlug)}</Text>
          <Text style={styles.muted}>{order.orderNumber}</Text>
          <Text style={styles.body}>{order.underReview ? 'An admin is reviewing this order.' : state.hint}</Text>
          {order.status === 'new' && !order.openOffer && order.acceptDeadline ? (
            <Text style={styles.muted}>Lawyer has until {shortDateTime(order.acceptDeadline)} to accept.</Text>
          ) : null}
          {order.openOffer ? (
            <Text style={styles.muted}>Offer open until {shortDateTime(order.openOffer.expiresAt)}.</Text>
          ) : null}
        </View>

        {files.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.section}>Your document</Text>
            {files.map((f) => (
              <PrimaryButton key={f.id} label={`Download ${f.fileName}`} onPress={() => void download(f.id)} />
            ))}
          </View>
        ) : null}

        <View style={styles.card}>
          <Row label="Lawyer" value={order.counterpartyName ?? 'Not assigned yet'} />
          <Row label="Order price" value={rupees(order.pricePaise)} />
          <Row label="Paid with" value={order.payMethod === 'coins' ? 'LX coins' : 'UPI / Card'} />
          {order.offerCreditPaise ? <Row label="Returned to your coins" value={rupees(order.offerCreditPaise)} /> : null}
          {order.refund.amountPaise ? (
            <Row
              label={order.refund.method === 'razorpay' ? 'Refunded to UPI / card' : 'Refunded to coins'}
              value={rupees(order.refund.amountPaise + (order.refund.bonusPaise ?? 0))}
            />
          ) : null}
          {order.customerNotes ? <Row label="Your note" value={order.customerNotes} /> : null}
        </View>

        {timeline.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.section}>History</Text>
            {timeline.map((t, i) => (
              <View key={`${t.createdAt}-${i}`}>
                <Text style={styles.body}>{t.note ?? statusText(t.status, false).label}</Text>
                <Text style={styles.muted}>{shortDateTime(t.createdAt)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {canCancel(order.status) ? (
          <SecondaryButton label="Cancel order" onPress={askCancel} loading={working} disabled={working} />
        ) : null}
      </ScrollView>
    </SafeScreenWrapper>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={[styles.body, styles.value]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12 },
  card: { backgroundColor: LX.surface, borderRadius: LXShape.md, padding: 16, gap: 10 },
  title: { ...LXType.headlineSmall, color: LX.ink },
  section: { ...LXType.sectionTitle, color: LX.ink },
  body: { ...LXType.bodyMedium, color: LX.ink },
  muted: { ...LXType.bodySmall, color: LX.inkMuted },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  value: { flex: 1, textAlign: 'right' },
  notice: { ...LXType.bodyMedium, color: LX.ink },
  error: { ...LXType.bodyMedium, color: LX.danger },
});
