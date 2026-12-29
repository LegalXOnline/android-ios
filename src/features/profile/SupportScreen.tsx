import { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getTickets,
  openTicket,
  replyToTicket,
  TICKET_CATEGORIES,
  type SupportTicket,
  type TicketCategory,
  type TicketStatus,
} from '@services/account.service';
import { openEmail, openWhatsApp, SUPPORT_EMAIL } from '@services/contact';
import {
  AppHeader,
  AppTextInput,
  Badge,
  Chip,
  EmptyState,
  ErrorState,
  FaqAccordion,
  Icon,
  ListGroup,
  ListRow,
  LoadingIndicator,
  PrimaryButton,
  SafeScreenWrapper,
  type BadgeVariant,
} from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { useKeyboardHeight } from '@shared/hooks/useKeyboardHeight';
import { LX, LXShape, LXType } from '@theme';

const TONE: Record<TicketStatus, BadgeVariant> = {
  Open: 'warning',
  'In Progress': 'info',
  Resolved: 'success',
  Closed: 'offline',
};

const FAQ_ITEMS = [
  {
    id: 'download',
    question: 'Where do I download my document?',
    answer:
      'Open Account, then My Orders, and choose the order. The download button appears once your lawyer has delivered it, and stays there after you approve it.',
  },
  {
    id: 'consultation',
    question: 'How is a consultation charged?',
    answer:
      "By the minute, at the rate on the advocate's profile, from your LX coins. The clock starts when the advocate joins. If nobody answers, you are not charged.",
  },
  {
    id: 'cancel',
    question: 'Can I cancel a document order?',
    answer:
      'Yes, for a full refund, until a lawyer accepts it. After delivery you can ask for a change, and if you still disagree, ask an admin to review it.',
  },
  {
    id: 'problem',
    question: 'Something went wrong with a payment or an order',
    answer:
      'For an order, open it and tap Report a problem. For anything else, write to us here or on WhatsApp, with the date and amount if it is about money.',
  },
];

const day = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

type Tab = 'help' | 'new' | 'tickets';

export function SupportScreen() {
  const goBack = useGoBack('/profile');
  const [tab, setTab] = useState<Tab>('help');
  const [tickets, setTickets] = useState<SupportTicket[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(
    () =>
      getTickets().then(
        (rows) => {
          setTickets(rows);
          setError('');
        },
        (e: Error) => setError(e.message),
      ),
    [],
  );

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

  const go = (next: Tab) => {
    setNotice('');
    setTab(next);
  };

  const contact = async (opening: Promise<boolean>, other: string) => {
    setNotice('');
    if (!(await opening)) setNotice(`Could not open that on this phone. ${other}`);
  };

  const open = tickets?.find((t) => t.id === openId) ?? null;

  return (
    <SafeScreenWrapper edges={['top', 'left', 'right']}>
      <AppHeader title="Help & support" showBack onBackPress={goBack} showProfile={false} />

      <View style={styles.tabs}>
        <Chip label="Help" selected={tab === 'help'} onPress={() => go('help')} />
        <Chip label="Write to us" selected={tab === 'new'} onPress={() => go('new')} />
        <Chip
          label={tickets?.length ? `My tickets (${tickets.length})` : 'My tickets'}
          selected={tab === 'tickets'}
          onPress={() => go('tickets')}
        />
      </View>

      {notice ? (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          {notice}
        </Text>
      ) : null}

      {tab === 'help' ? (
        <ScrollView contentContainerStyle={styles.content}>
          <ListGroup>
            <ListRow
              icon="chat"
              tone="green"
              title="WhatsApp us"
              subtitle="Send a screenshot or voice note"
              index={0}
              total={2}
              onPress={() => void contact(openWhatsApp(), `Email ${SUPPORT_EMAIL} instead.`)}
            />
            <ListRow
              icon="mail"
              title="Email"
              subtitle={SUPPORT_EMAIL}
              index={1}
              total={2}
              onPress={() => void contact(openEmail(), `Our address is ${SUPPORT_EMAIL}.`)}
            />
          </ListGroup>
          <Text style={styles.section}>Common questions</Text>
          <FaqAccordion items={FAQ_ITEMS} />
        </ScrollView>
      ) : null}

      {tab === 'new' ? (
        <NewTicket
          onSent={async () => {
            await load();
            setTab('tickets');
            setNotice('Sent. We will reply here.');
          }}
        />
      ) : null}

      {tab === 'tickets' ? (
        tickets ? (
          <FlatList
            data={tickets}
            keyExtractor={(t) => t.id}
            contentContainerStyle={styles.content}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
            ListHeaderComponent={error ? <Text style={styles.error}>{error}</Text> : null}
            ListEmptyComponent={
              <EmptyState
                icon="chat"
                title="No tickets yet"
                description="Questions you send us, and our replies, stay here."
                actionLabel="Write to us"
                onActionPress={() => go('new')}
              />
            }
            renderItem={({ item }) => (
              <Pressable
                onPress={() => setOpenId(item.id)}
                accessibilityRole="button"
                accessibilityLabel={`${item.subject}, ${item.status}`}
                style={({ pressed }) => [styles.ticket, pressed && styles.pressed]}
              >
                <View style={styles.ticketTop}>
                  <Text style={styles.ticketTitle} numberOfLines={2}>
                    {item.subject}
                  </Text>
                  <Badge label={item.status} variant={TONE[item.status]} />
                </View>
                <Text style={styles.muted} numberOfLines={2}>
                  {item.messages.at(-1)?.text ?? item.description}
                </Text>
                <Text style={styles.muted}>
                  {item.category} · {day(item.date)}
                </Text>
              </Pressable>
            )}
          />
        ) : error ? (
          <ErrorState description={error} onRetry={() => void load()} />
        ) : (
          <LoadingIndicator />
        )
      ) : null}

      <Modal visible={open !== null} animationType="slide" onRequestClose={() => setOpenId(null)}>
        {open ? <Conversation ticket={open} onClose={() => setOpenId(null)} onReplied={load} /> : null}
      </Modal>
    </SafeScreenWrapper>
  );
}

function NewTicket({ onSent }: { onSent: () => Promise<void> }) {
  const [category, setCategory] = useState<TicketCategory>('Payments');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  // The server's own minimums.
  const shortSubject = subject.trim().length < 3;
  const shortText = description.trim().length < 10;

  const send = async () => {
    setTried(true);
    if (shortSubject || shortText) return;
    setSending(true);
    setError('');
    try {
      await openTicket({ category, subject: subject.trim(), description: description.trim() });
      await onSent();
    } catch (e) {
      setError((e as Error).message);
      setSending(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={styles.section}>What is it about?</Text>
      <View style={styles.chips}>
        {TICKET_CATEGORIES.map((c) => (
          <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </View>
      <AppTextInput
        label="Subject"
        value={subject}
        onChangeText={setSubject}
        error={tried && shortSubject ? 'Add a short subject' : undefined}
        maxLength={140}
        testID="support-subject-input"
      />
      <AppTextInput
        label="What happened?"
        supporting="To send a screenshot, use WhatsApp from the Help tab."
        value={description}
        onChangeText={setDescription}
        error={tried && shortText ? 'Tell us a little more' : undefined}
        maxLength={4000}
        multiline
        testID="support-description-input"
      />
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <PrimaryButton label="Send" onPress={() => void send()} loading={sending} testID="support-submit-button" />
    </ScrollView>
  );
}

function Conversation({
  ticket,
  onClose,
  onReplied,
}: {
  ticket: SupportTicket;
  onClose: () => void;
  onReplied: () => Promise<void>;
}) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const send = async () => {
    setSending(true);
    setError('');
    try {
      await replyToTicket(ticket.id, reply.trim());
      setReply('');
      await onReplied();
    } catch (e) {
      setError((e as Error).message);
    }
    setSending(false);
  };

  return (
    <View style={[styles.sheet, { paddingTop: insets.top, paddingBottom: keyboard || insets.bottom }]}>
      <View style={styles.sheetHead}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
          <Icon name="close" size={24} color={LX.ink} />
        </Pressable>
        <Text style={styles.sheetTitle} numberOfLines={2}>
          {ticket.subject}
        </Text>
        <Badge label={ticket.status} variant={TONE[ticket.status]} />
      </View>
      <ScrollView contentContainerStyle={styles.content} style={styles.grow} keyboardShouldPersistTaps="handled">
        {/* The first message is the ticket itself unless the server already lists it. */}
        {ticket.messages.some((m) => m.text === ticket.description) ? null : (
          <Bubble mine text={ticket.description} time={day(ticket.date)} />
        )}
        {ticket.messages.map((m, i) => (
          <Bubble key={i} mine={m.sender === 'User'} text={m.text} time={day(m.time)} />
        ))}
      </ScrollView>
      {ticket.status !== 'Closed' ? (
        <View style={styles.reply}>
          <AppTextInput label="Reply" value={reply} onChangeText={setReply} multiline error={error || undefined} />
          <PrimaryButton
            label="Send reply"
            onPress={() => void send()}
            loading={sending}
            disabled={!reply.trim()}
            testID="send-reply-button"
          />
        </View>
      ) : null}
    </View>
  );
}

function Bubble({ mine, text, time }: { mine: boolean; text: string; time: string }) {
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
      <Text style={styles.who}>{mine ? 'You' : 'LegalX support'}</Text>
      <Text style={styles.body}>{text}</Text>
      <Text style={styles.muted}>{time}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, paddingVertical: 8 },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40, gap: 16 },
  section: { ...LXType.sectionTitle, color: LX.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  notice: { ...LXType.bodyMedium, color: LX.ink, paddingHorizontal: 20, paddingVertical: 8 },
  error: { ...LXType.bodyMedium, color: LX.danger },
  body: { ...LXType.bodyMedium, color: LX.ink },
  muted: { ...LXType.bodySmall, color: LX.inkMuted },
  pressed: { opacity: 0.7 },
  grow: { flex: 1 },

  ticket: { backgroundColor: LX.surface, borderRadius: LXShape.md, padding: 16, gap: 8 },
  ticketTop: { flexDirection: 'row', gap: 12 },
  ticketTitle: { ...LXType.titleSmall, color: LX.ink, flex: 1 },

  sheet: { flex: 1, backgroundColor: LX.bg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, paddingLeft: 8, paddingRight: 20 },
  sheetTitle: { ...LXType.titleSmall, color: LX.ink, flex: 1 },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  bubble: { maxWidth: '86%', borderRadius: LXShape.md, padding: 14, gap: 4 },
  mine: { alignSelf: 'flex-end', backgroundColor: LX.goldSoft },
  theirs: { alignSelf: 'flex-start', backgroundColor: LX.surface, borderWidth: 1, borderColor: LX.border },
  who: { ...LXType.labelSmall, color: LX.inkMuted },
  reply: { gap: 10, paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1, borderTopColor: LX.border },
});
