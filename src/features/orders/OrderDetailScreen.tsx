import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  cancelDocumentOrder,
  chooseRefund,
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
  ListGroup,
  ListRow,
  LoadingIndicator,
  PrimaryButton,
  SafeScreenWrapper,
  SecondaryButton,
  StarRating,
  type ListRowProps,
} from '@shared/components';
import { refundSplitLine } from '@features/profile/walletText';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { IncomingCallBanner } from './IncomingCallBanner';
import { OrderProgress } from './OrderProgress';
import { canAskRevision, canCancel, canDownload, groupVersions, rupees, shortDateTime, statusText, titleFromSlug } from './orderText';
import { furtherRevisionText, revisionOutcomeText, revisionsLeftText, revisionStatusText } from './roomText';

type Panel = null | 'revision' | 'review' | 'report';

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
  const [showOlder, setShowOlder] = useState(false);

  const [panel, setPanel] = useState<Panel>(null);
  const [noteText, setNoteText] = useState('');
  const [ratingValue, setRatingValue] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setError('');
    try {
      const data = await getDocumentOrder(id);
      setOrder(data.order);
      setTimeline(data.timeline);
      setFiles(canDownload(data.order.status) ? await getDeliverables(id) : []);
      // Last, so a room that will not load still leaves the order on screen,
      // with the error above it rather than buttons quietly missing.
      setRoom((await getRoom(id)).room);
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

  /** Each panel starts empty, so a complaint is never sent as a revision note. */
  const togglePanel = (next: Panel) => {
    setPanel(panel === next ? null : next);
    setNoteText('');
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
  const act = async <T,>(fn: () => Promise<T>, done: string | ((result: T) => string)) => {
    setWorking(true);
    setNotice('');
    try {
      const result = await fn();
      setNotice(typeof done === 'string' ? done : done(result));
      togglePanel(null);
    } catch (e) {
      setNotice((e as Error).message);
    }
    // The message is at the top, and the button may be well below it.
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    await load();
    setWorking(false);
  };

  const refundTo = (method: PayMethod) =>
    act(
      () => chooseRefund(id, method),
      ({ refund }) =>
        refund.ok
          ? method === 'coins' ? 'Refunded to your wallet.' : 'Your refund is on its way to your bank.'
          : (refund.message ?? 'Your refund is being processed.'),
    );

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

  const platformFeePaise = order?.receipt_summary?.platform_fee_paise ?? 0;

  const askCancel = () => {
    if (!order) return;
    const keep = { text: 'Keep order', style: 'cancel' as const };
    const preview = order.refundPreview;
    const fee = platformFeePaise > 0 ? ` The ${rupees(platformFeePaise)} platform fee is not refunded.` : '';
    const back = rupees(preview?.amountPaise ?? order.paidPaise ?? order.pricePaise);
    // Only money that came straight from a bank or card can go back there.
    const byCard = preview ? preview.canChooseBank : order.payMethod === 'razorpay';
    if (byCard) {
      Alert.alert('Cancel this order?', `You get ${back} back.${fee} Where should it go?`, [
        keep,
        { text: 'Wallet (instant)', onPress: () => void cancel('coins') },
        { text: 'Bank (5-7 days)', onPress: () => void cancel('razorpay') },
      ]);
      return;
    }
    const split = preview ? refundSplitLine(preview) : null;
    Alert.alert('Cancel this order?', `${back} goes back to your wallet.${split ? ` ${split}` : ''}${fee}`, [
      keep,
      { text: 'Cancel order', style: 'destructive', onPress: () => void cancel('coins') },
    ]);
  };

  const askApprove = () =>
    Alert.alert('Accept this document?', 'This closes the order for good and releases your lawyer\'s payment. You can still open it afterwards.', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Accept', onPress: () => void act(() => approveOrder(id), 'Document accepted. Thank you!') },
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

  const [latest, ...older] = groupVersions(files);

  const at = { id, ...(name ? { name } : {}) };
  const freeMinutes = Math.floor((room?.call.remainingSeconds ?? 0) / 60);
  const rooms: ListRowProps[] = [
    {
      icon: 'chat',
      title: 'Chat and documents',
      subtitle: room?.chat.unread ? `${room.chat.unread} new` : 'Messages and files with your lawyer',
      onPress: () => go('/orders/[id]/chat', at),
    },
    ...(room?.call.available
      ? [
          {
            icon: 'phone' as const,
            tone: 'green' as const,
            title: 'Voice call',
            subtitle: freeMinutes > 0 ? `${freeMinutes} free min left` : 'Less than a minute left',
            onPress: () => go('/orders/[id]/call', { ...at, start: '1' }),
          },
        ]
      : []),
    {
      icon: 'wallet',
      tone: 'amber',
      title: 'Extra work',
      subtitle: room?.openAddons || room?.furtherRevision?.quote?.status === 'quoted' ? 'Waiting for your answer' : 'Payment requests beyond the order',
      onPress: () => go('/orders/[id]/addons', { id, title }),
    },
  ];

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right', 'bottom']}>
      {header}
      <IncomingCallBanner orderId={id} name={name} enabled={lawyerThere && !room?.readOnly} />
      <ScrollView
        ref={scrollRef}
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
          <OrderProgress status={order.status} />
          <Text style={styles.body}>{order.underReview ? 'An admin is reviewing this order.' : state.hint}</Text>
          {order.status === 'new' && !order.openOffer && order.acceptDeadline ? (
            <Text style={styles.muted}>Lawyer has until {shortDateTime(order.acceptDeadline)} to accept.</Text>
          ) : null}
          {order.openOffer ? (
            <Text style={styles.muted}>Offer open until {shortDateTime(order.openOffer.expiresAt)}.</Text>
          ) : null}
        </View>

        {order.refundChoice ? (
          <View style={styles.card}>
            <Text style={styles.section}>Where should your refund go?</Text>
            <Text style={styles.body}>
              No lawyer could take your order. You get {rupees(order.refundChoice.amountPaise)} back. If you do not choose
              by {shortDateTime(order.refundChoice.until)}, it goes to your wallet.
            </Text>
            <PrimaryButton label="Wallet (instant)" onPress={() => void refundTo('coins')} disabled={working} />
            <SecondaryButton label="Bank (5-7 days)" onPress={() => void refundTo('razorpay')} disabled={working} />
          </View>
        ) : null}

        {(order.offerRequests ?? []).map((r) => (
          <View key={r.id} style={styles.card}>
            <Text style={styles.section}>{r.lawyer.name || 'A verified lawyer'}</Text>
            <Text style={styles.body}>
              {rupees(r.lawyer.pricePaise)} lawyer wants to take your order. Pay {rupees(r.extraPaise)} extra to assign it
              to them.
            </Text>
            <PrimaryButton
              label={`See and pay ${rupees(r.extraPaise)}`}
              onPress={() => go('/orders/[id]/offers/[requestId]', { id, requestId: r.id })}
            />
          </View>
        ))}

        {latest ? (
          <View style={styles.card}>
            <Text style={styles.section}>Your document</Text>
            <Text style={styles.muted}>Version {latest.version}</Text>
            {latest.files.map((f) => (
              <PrimaryButton key={f.id} variant={room?.actions.approve ? 'tonal' : 'filled'} label={`Open ${f.fileName}`} onPress={() => void download(f.id)} />
            ))}
            {older.length > 0 ? (
              <SecondaryButton label={showOlder ? 'Hide older versions' : 'Older versions'} onPress={() => setShowOlder(!showOlder)} />
            ) : null}
            {showOlder
              ? older.map((v) => (
                  <View key={v.version} style={styles.revision}>
                    <Text style={styles.muted}>Version {v.version}</Text>
                    {v.files.map((f) => (
                      <SecondaryButton key={f.id} label={`Open ${f.fileName}`} onPress={() => void download(f.id)} />
                    ))}
                  </View>
                ))
              : null}
          </View>
        ) : null}

        {lawyerThere && room ? (
          <ListGroup>
            {rooms.map((r, i) => (
              <ListRow key={r.title} {...r} index={i} total={rooms.length} />
            ))}
          </ListGroup>
        ) : null}

        {/* The client's decisions on a delivered document. */}
        {room && (room.actions.approve || room.actions.requestRevision || room.actions.requestReview) ? (
          <View style={styles.card}>
            <Text style={styles.section}>Review your document</Text>
            {order.autoAcceptAt ? (
              <Text style={styles.body}>
                If we do not hear from you by {shortDateTime(order.autoAcceptAt)}, it counts as accepted.
              </Text>
            ) : null}
            {room.actions.requestRevision ? (
              <Text style={styles.muted}>
                {revisionsLeftText(room.freeRevisionsLeft ?? room.maxRevisions - room.revisionsUsed, room.maxRevisions)}
              </Text>
            ) : null}
            {room.actions.approve ? (
              <PrimaryButton label="Accept document" onPress={askApprove} disabled={working} />
            ) : null}
            {room.actions.requestRevision ? (
              <SecondaryButton
                label="Request a change"
                onPress={() => togglePanel('revision')}
                disabled={working}
              />
            ) : null}
            {room.actions.requestReview ? (
              <SecondaryButton
                label="Ask an admin to review"
                onPress={() => togglePanel('review')}
                disabled={working}
              />
            ) : null}

            {panel === 'revision' ? (
              <NotePanel
                label="What should be corrected?"
                value={noteText}
                onChange={setNoteText}
                submitLabel="Send revision request"
                working={working}
                disabled={!canAskRevision(noteText)}
                onSubmit={() =>
                  void act(() => requestRevision(id, noteText.trim()), (r) =>
                    r.awaitingLawyerChoice
                      ? 'Sent. Your lawyer will do it free or send you a price.'
                      : 'Revision requested.',
                  )
                }
              />
            ) : null}
            {panel === 'review' ? (
              <NotePanel
                label="Anything the admin should know?"
                optional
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

        {room?.furtherRevision ? (
          <View style={styles.card}>
            <Text style={styles.section}>Further revision</Text>
            <Text style={styles.body}>{furtherRevisionText(room.furtherRevision.quote?.status)}</Text>
            {room.furtherRevision.quote?.status === 'quoted' ? (
              <PrimaryButton
                label={`See the ${rupees(room.furtherRevision.quote.amountPaise)} request`}
                onPress={() => go('/orders/[id]/addons', { id, title })}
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
          {platformFeePaise > 0 ? <Row label="Platform fee" value={rupees(platformFeePaise)} /> : null}
          <Row label="Paid with" value={order.payMethod === 'coins' ? 'LX coins' : 'UPI / Card'} />
          {order.offerExtraPaise ? <Row label="Extra paid for this lawyer" value={rupees(order.offerExtraPaise)} /> : null}
          {order.offerCreditPaise ? <Row label="Returned to your coins" value={rupees(order.offerCreditPaise)} /> : null}
          {order.refund.amountPaise ? (
            <Row
              label={order.refund.method === 'razorpay' ? 'Refunded to your bank' : 'Refunded to your wallet'}
              value={rupees(order.refund.amountPaise + (order.refund.bonusPaise ?? 0))}
            />
          ) : null}
          {order.customerNotes ? <Row label="Your note" value={order.customerNotes} /> : null}
        </View>

        {/* Rating, once delivered. */}
        {order.rating != null ? (
          <View style={styles.card}>
            <Text style={styles.section}>Your rating</Text>
            <StarRating value={order.rating} />
            {order.ratingComment ? <Text style={styles.body}>{order.ratingComment}</Text> : null}
          </View>
        ) : canRate ? (
          <View style={styles.card}>
            <Text style={styles.section}>Rate your lawyer</Text>
            <StarRating value={ratingValue} onChange={setRatingValue} />
            <AppTextInput
              label="A few words"
              optional
              value={ratingComment}
              onChangeText={setRatingComment}
              multiline
            />
            <PrimaryButton
              label="Submit rating"
              disabled={ratingValue < 1 || working}
              onPress={() =>
                void act(
                  () => rateOrder(id, ratingValue, ratingComment.trim() || undefined),
                  'Thanks for your rating.',
                )
              }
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
              onPress={() => togglePanel('report')}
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
  optional,
  value,
  onChange,
  submitLabel,
  onSubmit,
  working,
  disabled,
}: {
  label: string;
  optional?: boolean;
  value: string;
  onChange: (v: string) => void;
  submitLabel: string;
  onSubmit: () => void;
  working: boolean;
  disabled?: boolean;
}) {
  return (
    <View style={styles.panel}>
      <AppTextInput label={label} optional={optional} value={value} onChangeText={onChange} multiline />
      <PrimaryButton label={submitLabel} onPress={onSubmit} loading={working} disabled={working || disabled} />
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
  revision: { gap: 6, borderTopWidth: 1, borderTopColor: LX.border, paddingTop: 10 },
  panel: { gap: 10, marginTop: 4 },
  reportLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8 },
  reportText: { ...LXType.bodySmall, color: LX.inkMuted, textDecorationLine: 'underline' },
  notice: { ...LXType.bodyMedium, color: LX.ink },
  error: { ...LXType.bodyMedium, color: LX.danger },
});
