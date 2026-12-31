import * as DocumentPicker from 'expo-document-picker';
import * as Linking from 'expo-linking';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  attachmentUrl,
  endConsultation,
  getChargedPaise,
  getMessages,
  sendMessage,
  uploadChatAttachment,
  type ChatMessage,
} from '@services/consultations.service';
import { useGoBack } from '@shared/hooks/useGoBack';
import { useKeyboardHeight } from '@shared/hooks/useKeyboardHeight';
import { Icon } from '@shared/components';
import { LX, LXShape, LXType, M3 } from '@theme';

import {
  attachmentConsultationId,
  billedSeconds,
  chargeRupees,
  isConsultationOver,
  mergeTranscript,
  needsTopUp,
  topUpMessage,
  withOlder,
} from './consultationRules';
import { RateLawyerCard } from './RateLawyerCard';

/** How often the transcript is re-read. Matches the website's chat room. */
const POLL_MS = 4000;

function clockFrom(startedAt: string | null, endedAt: string | null, now: number): number {
  if (!startedAt) return 0;
  const end = endedAt ? new Date(endedAt).getTime() : now;
  return Math.max(0, Math.floor((end - new Date(startedAt).getTime()) / 1000));
}

function mmss(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ChatRoomScreen({
  consultationId,
  counterpartName,
  feePerMinute,
  topic,
  lawyerId,
}: {
  consultationId: string;
  counterpartName?: string;
  feePerMinute?: number | null;
  /** The document this consultation started from, if any. */
  topic?: string;
  /** Whom to rate once it is over. */
  lawyerId?: string | null;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const goBack = useGoBack('/(tabs)/talk-to-lawyer');
  /** What the poll compares with, so it can tell a fresh start from an addition. */
  const transcript = useRef<ChatMessage[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [selfId, setSelfId] = useState('');
  const [status, setStatus] = useState('');
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [endedAt, setEndedAt] = useState<string | null>(null);
  const [lowBalance, setLowBalance] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
  const [heldMinutes, setHeldMinutes] = useState<number | null>(null);
  /** When the server closes the room for good, on this phone's clock. */
  const [graceEndsAt, setGraceEndsAt] = useState<number | null>(null);
  /** What the server adds to the time so far: nothing while welcome credit covers it. */
  const [platformFeePaise, setPlatformFeePaise] = useState(0);
  /** The server's own bill, once it has settled. */
  const [chargedPaise, setChargedPaise] = useState<number | null>(null);

  const [draft, setDraft] = useState(
    // Written once, at mount. A consultation that began on a document page
    // opens with the question in the box rather than a blank one the client
    // has to restate — and the advocate is not left guessing what it is about.
    topic ? `I need help with ${topic}.` : '',
  );
  const [sending, setSending] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Out of paid time is not ended: the server holds the room open for two more
  // minutes so a top-up can save it. As on the website, only the server closing
  // it takes the composer and the top-up away.
  const ended = isConsultationOver({ status, endedAt });

  const show = useCallback((next: ChatMessage[]) => {
    transcript.current = next;
    setMessages(next);
  }, []);

  // Polled rather than pushed: the transcript is the row, and a poll that
  // misses once recovers on the next tick. A dropped socket does not.
  useEffect(() => {
    let cancelled = false;

    const read = async () => {
      try {
        const state = await getMessages(consultationId);
        if (cancelled) return;
        const merged = mergeTranscript(transcript.current, state.messages);
        show(merged.messages);
        if (merged.restarted) setHasMore(state.hasMore ?? false);
        setSelfId(state.selfId);
        setStatus(state.status);
        setStartedAt(state.startedAt);
        setEndedAt(state.endedAt);
        setLowBalance(state.lowBalance);
        setExhausted(state.exhausted);
        setSecondsRemaining(state.secondsRemaining);
        setHeldMinutes(state.heldMinutes ?? null);
        setPlatformFeePaise(state.platform_fee_paise ?? 0);
        setGraceEndsAt(
          state.exhausted && typeof state.graceSecondsRemaining === 'number'
            ? Date.now() + state.graceSecondsRemaining * 1000
            : null,
        );
        setError(null);
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void read();
    const timer = setInterval(read, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [consultationId, show]);

  const loadOlder = async () => {
    const oldest = transcript.current[0]?.id;
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await getMessages(consultationId, oldest);
      show(withOlder(transcript.current, page.messages));
      setHasMore(page.hasMore ?? false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoadingOlder(false);
    }
  };

  // The clock runs off the server's started_at, never a local start time, so
  // both sides of the call show the same number.
  useEffect(() => {
    if (!startedAt || ended) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [startedAt, ended]);

  // Closed by the other side or by the server: the bill is in the history.
  useEffect(() => {
    if (!ended || !startedAt || chargedPaise !== null) return;
    let cancelled = false;
    getChargedPaise(consultationId)
      .then((paise) => {
        if (!cancelled) setChargedPaise(paise);
      })
      // The figure below, worked out the same way, stays on screen.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [ended, startedAt, chargedPaise, consultationId]);

  const elapsed = billedSeconds(clockFrom(startedAt, endedAt, now), heldMinutes);
  const cost =
    chargedPaise !== null
      ? chargedPaise / 100
      : startedAt && feePerMinute && elapsed > 0
        ? chargeRupees(elapsed, feePerMinute) + platformFeePaise / 100
        : null;

  const send = useCallback(async () => {
    const content = draft.trim();
    if (!content || sending || ended) return;

    setDraft('');
    setSending(true);
    try {
      const { message } = await sendMessage(consultationId, { content });
      show(withOlder(transcript.current, [message]));
    } catch (err) {
      setDraft(content);
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }, [draft, sending, ended, consultationId, show]);

  /**
   * Sends a document into the conversation.
   *
   * Uploaded through the same endpoint the service checklist uses, so the file
   * lands in the private client-docs bucket and the message carries only its
   * path — the transcript never holds a URL that would outlive its signature.
   */
  const attach = useCallback(async () => {
    if (attaching || sending || ended) return;

    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'application/pdf'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;

    const asset = res.assets[0];
    setAttaching(true);
    setError(null);
    try {
      const up = await uploadChatAttachment(consultationId, {
        uri: asset.uri,
        name: asset.name || 'document',
        type: asset.mimeType || 'application/pdf',
      });

      const { message } = await sendMessage(consultationId, {
        attachmentUrl: up.path,
        attachmentName: up.name,
        attachmentSize: up.size,
      });
      show(withOlder(transcript.current, [message]));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAttaching(false);
    }
  }, [attaching, sending, ended, consultationId, show]);

  const openAttachment = useCallback(
    async (message: ChatMessage) => {
      if (!message.attachment_url) return;
      try {
        const owner = attachmentConsultationId(message, consultationId);
        await Linking.openURL(await attachmentUrl(owner, message.attachment_url));
      } catch (err) {
        setError((err as Error).message);
      }
    },
    [consultationId],
  );

  const finish = async () => {
    try {
      const bill = await endConsultation(consultationId);
      setChargedPaise(bill.creditsChargedPaise ?? null);
      setEndedAt(new Date().toISOString());
      setStatus('completed');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {needsTopUp({ lowBalance, exhausted, over: ended }) && (
        <View style={styles.lowBalance}>
          <Icon name="plusCircle" size={20} color={M3.onWarningContainer} />
          <Text style={styles.lowBalanceText}>
            {topUpMessage({
              exhausted,
              secondsRemaining,
              graceSeconds: graceEndsAt === null ? null : (graceEndsAt - now) / 1000,
            })}
          </Text>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/billing/buy-coins',
                // Without these the top-up still pays into the wallet, but
                // leaves this consultation's own hold untouched — the server
                // only raises it when a top-up is opened carrying them.
                params: { consultationId, extendToMinutes: '120' },
              } as Href)
            }
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.lowBalanceCta}>Top up</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.bar}>
        <Pressable onPress={goBack} hitSlop={12} accessibilityLabel="Back" style={styles.barBtn}>
          <Icon name="chevronLeft" size={24} color={LX.ink} />
        </Pressable>

        <View style={styles.barText}>
          <Text style={styles.barTitle} numberOfLines={1}>
            {counterpartName || 'Consultation'}
          </Text>
          <Text style={styles.barMeta}>
            {ended
              ? `Ended · ${mmss(elapsed)}`
              : startedAt
                ? `${mmss(elapsed)}${cost !== null ? ` · ₹${cost}` : ''}`
                : 'Waiting for the advocate to join'}
          </Text>
        </View>

        {!ended && (
          <Pressable onPress={finish} accessibilityRole="button" style={styles.endBtn}>
            <Text style={styles.endLabel}>End</Text>
          </Pressable>
        )}
      </View>

      {loading ? (
        <View style={styles.centre}>
          <ActivityIndicator color={LX.gold} size="large" />
        </View>
      ) : (
        <View style={[styles.flex, { paddingBottom: keyboard }]}>
          {messages.length === 0 ? (
            <View style={styles.flex}>
              <Text style={styles.empty}>
                No messages yet. Describe your situation and the advocate will reply here.
              </Text>
            </View>
          ) : null}
          {/* Inverted, so it opens on the newest message and stays put when older ones load. */}
          <FlatList
            inverted
            style={messages.length === 0 ? styles.hidden : undefined}
            data={[...messages].reverse()}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.list}
            ListFooterComponent={
              hasMore ? (
                <Pressable
                  onPress={() => void loadOlder()}
                  disabled={loadingOlder}
                  accessibilityRole="button"
                  style={styles.older}
                >
                  <Text style={styles.olderText}>{loadingOlder ? 'Loading…' : 'Load older messages'}</Text>
                </Pressable>
              ) : null
            }
            renderItem={({ item }) => {
              const mine = item.sender_id === selfId;
              return (
                <View style={[styles.row, mine ? styles.rowMine : styles.rowTheirs]}>
                  <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                    {item.content && (
                      <Text style={[styles.msg, mine && styles.msgMine]}>{item.content}</Text>
                    )}
                    {item.attachment_name && (
                      <Pressable
                        onPress={() => void openAttachment(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${item.attachment_name}`}
                        style={styles.attachRow}
                      >
                        <Icon
                          name="paperclip"
                          size={14}
                          color={mine ? LX.onGold : LX.inkMuted}
                        />
                        <Text style={[styles.attachment, mine && styles.msgMine]}>
                          {item.attachment_name}
                        </Text>
                      </Pressable>
                    )}
                    <Text style={[styles.time, mine && styles.timeMine]}>
                      {new Date(item.created_at).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                </View>
              );
            }}
          />

          {error && (
            <Text style={styles.error} accessibilityRole="alert">
              {error}
            </Text>
          )}

          {ended ? (
            <View style={[styles.endedBar, { paddingBottom: (keyboard ? 0 : insets.bottom) + 12 }]}>
              <Text style={styles.endedText}>
                This consultation has ended{cost !== null ? ` · ₹${cost} charged` : ''}.
              </Text>
              {startedAt && lawyerId ? <RateLawyerCard lawyerId={lawyerId} lawyerName={counterpartName} /> : null}
            </View>
          ) : (
            <View style={[styles.composer, { paddingBottom: (keyboard ? 0 : insets.bottom) + 10 }]}>
              <Pressable
                onPress={attach}
                disabled={attaching || sending}
                accessibilityRole="button"
                accessibilityLabel="Attach a document"
                style={[styles.attach, attaching && styles.sendOff]}
              >
                {attaching ? (
                  <ActivityIndicator color={LX.gold} size="small" />
                ) : (
                  <Icon name="paperclip" size={20} color={LX.inkMuted} />
                )}
              </Pressable>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Write a message"
                placeholderTextColor={LX.inkFaint}
                style={styles.input}
                multiline
                maxLength={4000}
                onSubmitEditing={send}
              />
              <Pressable
                onPress={send}
                disabled={!draft.trim() || sending}
                accessibilityRole="button"
                accessibilityLabel="Send message"
                style={[styles.send, (!draft.trim() || sending) && styles.sendOff]}
              >
                <Icon name="arrowUp" size={18} color={LX.onGold} />
              </Pressable>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: LX.bg },
  // Sits above the title bar, not inside the transcript: a warning that
  // scrolls away with the messages is one nobody sees in time.
  lowBalance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: M3.warningContainer,
  },
  lowBalanceText: { flex: 1, ...LXType.bodySmall, color: M3.onWarningContainer },
  lowBalanceCta: { ...LXType.label, color: M3.onWarningContainer },
  flex: { flex: 1 },
  hidden: { display: 'none' },
  older: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16 },
  olderText: { ...LXType.label, color: LX.goldText },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 56,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: LX.border,
    backgroundColor: LX.surface,
  },
  barBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  barText: { flex: 1 },
  barTitle: { ...LXType.titleSmall, color: LX.ink },
  barMeta: { ...LXType.bodySmall, fontSize: 12, color: LX.inkMuted },
  endBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: LXShape.full,
    backgroundColor: LX.dangerSoft,
  },
  endLabel: { ...LXType.label, fontSize: 13, color: LX.danger },

  list: { padding: 14, gap: 8, flexGrow: 1 },
  empty: {
    ...LXType.bodySmall,
    color: LX.inkFaint,
    textAlign: 'center',
    marginTop: 40,
    paddingHorizontal: 30,
  },
  row: { flexDirection: 'row' },
  rowMine: { justifyContent: 'flex-end' },
  rowTheirs: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '82%', borderRadius: LXShape.md, paddingHorizontal: 13, paddingVertical: 9, gap: 3 },
  bubbleMine: { backgroundColor: LX.gold, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: LX.surface, borderWidth: 1, borderColor: LX.border, borderBottomLeftRadius: 4 },
  msg: { ...LXType.body, color: LX.ink },
  msgMine: { color: LX.onGold },
  attachment: { ...LXType.bodySmall, color: LX.inkMuted, textDecorationLine: 'underline' },
  attachRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 2 },
  attach: {
    width: 40,
    height: 40,
    borderRadius: LXShape.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  time: { ...LXType.bodySmall, fontSize: 10.5, color: LX.inkFaint, alignSelf: 'flex-end' },
  timeMine: { color: LX.onGold, opacity: 0.7 },

  error: { ...LXType.bodySmall, color: LX.danger, paddingHorizontal: 16, paddingBottom: 6 },

  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: LX.border,
    backgroundColor: LX.surface,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: LXShape.xl,
    backgroundColor: LX.surfaceSunken,
    ...LXType.body,
    color: LX.ink,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: LXShape.full,
    backgroundColor: LX.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOff: { opacity: 0.4 },

  endedBar: {
    paddingHorizontal: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: LX.border,
    backgroundColor: LX.surface,
  },
  endedText: { ...LXType.bodySmall, color: LX.inkMuted, textAlign: 'center' },
});
