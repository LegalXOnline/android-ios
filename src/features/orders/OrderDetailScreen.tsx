import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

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
  approveOrder,
  getRoom,
  rateOrder,
  reportProblem,
  requestRevision,
  requestReview,
  type RoomState,
} from '@services/orderRoom.service';
import {
  AppHeader,
  AppTextInput,
  Badge,
  ErrorState,
  Icon,
  LoadingIndicator,
  PrimaryButton,
  SafeScreenWrapper,
  SecondaryButton,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { canCancel, canDownload, rupees, shortDateTime, statusText, titleFromSlug } from './orderText';
import { revisionOutcomeText, revisionStatusText } from './roomText';

type Panel = null | 'revision' | 'review' | 'report' | 'rate';

export function OrderDetailScreen() {
  const goBack = useGoBack('/profile/orders');
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<DocumentOrderDetail | null>(null);
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [files, setFiles] = useState<Deliverable[]>([]);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [working, setWorking] = useState(false);

  const [panel, setPanel] = useState<Panel>(null);
  const [noteText, setNoteText] = useState('');
  const [ratingValue, setRatingValue] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    setError('');
    try {
      const data = await getDocumentOrder(id);
      setOrder(data.order);
      setTimeline(data.timeline);
      setFiles(canDownload(data.order.status) ? await getDeliverables(id) : []);
      // The room read fails for a brand-new order with no lawyer; that is fine.
      try {
        const r = await getRoom(id);
        setRoom(r.room);
      } catch {
        setRoom(null);
      }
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

  const closePanel = () => {
    setPanel(null);
    setNoteText('');
    setRatingValue(0);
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

  /** Runs a room action, then reloads so the buttons reflect the new state. */
  const act = async (fn: () => Promise<unknown>, done: string) => {
    setWorking(true);
    setNotice('');
    try {
      await fn();
      setNotice(done);
      closePanel();
    } catch (e) {
      setNotice((e as Error).message);
    }
    await load();
    setWorking(false);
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

  const askApprove = () =>
    Alert.alert('Approve this document?', 'This marks the order complete. You can still download it afterwards.', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Approve', onPress: () => void act(() => approveOrder(id), 'Document approved. Thank you!') },
    ]);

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
  const name = order.counterpartyName ?? undefined;
  const title = titleFromSlug(order.serviceSlug);
  const lawyerThere = room != null && !room.awaitingLawyer;
  const canRate = (order.status === 'delivered' || order.status === 'completed') && order.rating == null;
  const canReport = order.status !== 'cancelled' && order.status !== 'refunded' && !order.underReview;

  const go = (pathname: string, params: Record<string, string>) =>
    router.push({ pathname, params } as unknown as Href);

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
          <Text style={styles.title}>{title}</Text>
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

        {/* Talk to the lawyer, call, and pay add-ons — only once there is a lawyer. */}
        {lawyerThere ? (
          <View style={styles.card}>
            <Text style={styles.section}>Order room</Text>
            <View style={styles.actions}>
              <PrimaryButton
                label="Open chat"
                variant="tonal"
                onPress={() => go('/orders/[id]/chat', { id, ...(name ? { name } : {}) })}
                style={styles.grow}
              />
              {room?.call.available ? (
                <PrimaryButton
                  label="Voice call"
                  variant="tonal"
                  onPress={() => go('/orders/[id]/call', { id, ...(name ? { name } : {}) })}
                  style={styles.grow}
                />
              ) : null}
            </View>
            {room && room.openAddons > 0 ? (
              <SecondaryButton
                label={`Extra work to approve (${room.openAddons})`}
                onPress={() => go('/orders/[id]/addons', { id, title })}
              />
            ) : null}
          </View>
        ) : null}

        {/* The client's decisions on a delivered document. */}
        {room && (room.actions.approve || room.actions.requestRevision || room.actions.requestReview) ? (
          <View style={styles.card}>
            <Text style={styles.section}>Review your document</Text>
            {room.actions.requestRevision ? (
              <Text style={styles.muted}>
                {room.maxRevisions - room.revisionsUsed} of {room.maxRevisions} revisions left.
              </Text>
            ) : null}
            {room.actions.approve ? (
              <PrimaryButton label="Approve document" onPress={askApprove} disabled={working} />
            ) : null}
            {room.actions.requestRevision ? (
              <SecondaryButton
                label="Request a change"
                onPress={() => setPanel(panel === 'revision' ? null : 'revision')}
                disabled={working}
              />
            ) : null}
            {room.actions.requestReview ? (
              <SecondaryButton
                label="Ask an admin to review"
                onPress={() => setPanel(panel === 'review' ? null : 'review')}
                disabled={working}
              />
            ) : null}

            {panel === 'revision' ? (
              <NotePanel
                label="What should be corrected? (optional)"
                value={noteText}
                onChange={setNoteText}
                submitLabel="Send revision request"
                working={working}
                onSubmit={() =>
                  void act(() => requestRevision(id, noteText.trim() || undefined), 'Revision requested.')
                }
              />
            ) : null}
            {panel === 'review' ? (
              <NotePanel
                label="Anything the admin should know? (optional)"
                value={noteText}
                onChange={setNoteText}
                submitLabel="Send to admin"
                working={working}
                onSubmit={() =>
                  void act(() => requestReview(id, noteText.trim() || undefined), 'Sent to an admin for review.')
                }
              />
            ) : null}
          </View>
        ) : null}

        {/* Revisions so far, with the lawyer's reply where there is one. */}
        {room && room.revisions.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.section}>Revisions</Text>
            {room.revisions.map((r) => {
              const rs = revisionStatusText(r.status);
              const outcome = revisionOutcomeText(r.outcome);
              return (
                <View key={r.id} style={styles.revision}>
                  <Badge label={rs.label} variant={rs.tone} />
                  {r.note ? <Text style={styles.body}>You asked: {r.note}</Text> : null}
                  {r.reply ? <Text style={styles.body}>Lawyer: {r.reply}</Text> : null}
                  {outcome ? <Text style={styles.muted}>{outcome}</Text> : null}
                  <Text style={styles.muted}>{shortDateTime(r.createdAt)}</Text>
                </View>
              );
            })}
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

        {/* Rating, once delivered. */}
        {order.rating != null ? (
          <View style={styles.card}>
            <Text style={styles.section}>Your rating</Text>
            <Stars value={order.rating} />
            {order.ratingComment ? <Text style={styles.body}>{order.ratingComment}</Text> : null}
          </View>
        ) : canRate ? (
          <View style={styles.card}>
            <Text style={styles.section}>Rate your lawyer</Text>
            <Stars value={ratingValue} onChange={setRatingValue} />
            <AppTextInput
              label="A few words (optional)"
              optional
              value={noteText}
              onChangeText={setNoteText}
              multiline
            />
            <PrimaryButton
              label="Submit rating"
              disabled={ratingValue < 1 || working}
              loading={working && panel === 'rate'}
              onPress={() => {
                setPanel('rate');
                void act(() => rateOrder(id, ratingValue, noteText.trim() || undefined), 'Thanks for your rating.');
              }}
            />
          </View>
        ) : null}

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

        {canReport ? (
          <>
            <Pressable
              onPress={() => setPanel(panel === 'report' ? null : 'report')}
              accessibilityRole="button"
              style={styles.reportLink}
            >
              <Icon name="warning" size={16} color={LX.inkMuted} />
              <Text style={styles.reportText}>Report a problem</Text>
            </Pressable>
            {panel === 'report' ? (
              <NotePanel
                label="Tell us what went wrong"
                value={noteText}
                onChange={setNoteText}
                submitLabel="Report problem"
                working={working}
                disabled={noteText.trim().length < 5}
                onSubmit={() =>
                  void act(() => reportProblem(id, noteText.trim()), 'Reported. An admin will look into it.')
                }
              />
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeScreenWrapper>
  );
}

function NotePanel({
  label,
  value,
  onChange,
  submitLabel,
  onSubmit,
  working,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  submitLabel: string;
  onSubmit: () => void;
  working: boolean;
  disabled?: boolean;
}) {
  return (
    <View style={styles.panel}>
      <AppTextInput label={label} value={value} onChangeText={onChange} multiline />
      <PrimaryButton label={submitLabel} onPress={onSubmit} loading={working} disabled={working || disabled} />
    </View>
  );
}

function Stars({ value, onChange }: { value: number; onChange?: (v: number) => void }) {
  return (
    <View style={styles.stars}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          onPress={onChange ? () => onChange(n) : undefined}
          disabled={!onChange}
          accessibilityRole={onChange ? 'button' : 'image'}
          accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`}
          hitSlop={6}
        >
          <Icon name="star" size={30} color={n <= value ? LX.gold : LX.inkFaint} />
        </Pressable>
      ))}
    </View>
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
  actions: { flexDirection: 'row', gap: 10 },
  grow: { flex: 1 },
  revision: { gap: 6, borderTopWidth: 1, borderTopColor: LX.border, paddingTop: 10 },
  panel: { gap: 10, marginTop: 4 },
  stars: { flexDirection: 'row', gap: 8 },
  reportLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8 },
  reportText: { ...LXType.bodySmall, color: LX.inkMuted, textDecorationLine: 'underline' },
  notice: { ...LXType.bodyMedium, color: LX.ink },
  error: { ...LXType.bodyMedium, color: LX.danger },
});
