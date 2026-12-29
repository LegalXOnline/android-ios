import * as DocumentPicker from 'expo-document-picker';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getMessages,
  getRoom,
  markRead,
  sendMessage,
  uploadAttachment,
  type RoomMessage,
} from '@services/orderRoom.service';
import { Icon } from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { useKeyboardHeight } from '@shared/hooks/useKeyboardHeight';
import { LX, LXShape, LXType } from '@theme';

import { IncomingCallBanner } from './IncomingCallBanner';
import { newRequestId } from './orderText';
import { mergeBySeq } from './roomText';

/** The interval the backend asks for. A missed tick recovers on the next. */
const POLL_MS = 5000;

export function OrderChatScreen() {
  const goBack = useGoBack('/profile/orders');
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();

  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Apart from `error`, or the next good poll would wipe a failed send's message.
  const [pollError, setPollError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [callAvailable, setCallAvailable] = useState(false);

  // Kept after a failed send: the same words retried keep their key, so they
  // cannot post twice. Edited words are a new message and get a new one.
  const failedRef = useRef<{ content: string; id: string } | null>(null);
  // How far the poll has read. Never moved by a sent message, whose seq can be
  // past a lawyer's message that has not been fetched yet.
  const cursorRef = useRef<number | null>(null);

  // One read of the room on open tells us whether the composer is live and
  // whether a call can be placed; the message poll keeps readOnly fresh after.
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const { room } = await getRoom(id);
        if (cancelled) return;
        setReadOnly(room.readOnly);
        setCallAvailable(room.call.available);
      } catch {
        // The message poll still works; only the call button waits.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let reading = false;

    const read = async () => {
      if (reading || AppState.currentState === 'background') return;
      reading = true;
      try {
        const cursor = cursorRef.current;
        const page = await getMessages(id, cursor === null ? { limit: 50 } : { after: cursor, limit: 50 });
        if (cancelled) return;
        setReadOnly(page.readOnly);
        if (cursor === null) setHasMore(page.hasMore);
        setMessages((prev) => mergeBySeq(prev, page.messages));
        const top = page.messages.at(-1)?.seq;
        cursorRef.current = top ?? cursor ?? 0;
        if (top) void markRead(id, top).catch(() => undefined);
        setPollError(null);
      } catch (err) {
        if (!cancelled) setPollError((err as Error).message);
      } finally {
        reading = false;
        if (!cancelled) setLoading(false);
      }
    };

    void read();
    const timer = setInterval(read, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [id]);

  const loadEarlier = async () => {
    const oldest = messages[0]?.seq;
    if (!oldest) return;
    try {
      const page = await getMessages(id, { before: oldest, limit: 50 });
      setMessages((prev) => mergeBySeq(prev, page.messages));
      setHasMore(page.hasMore);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const send = useCallback(async () => {
    const content = draft.trim();
    if (!content || sending || readOnly) return;
    const failed = failedRef.current;
    const clientMessageId = failed?.content === content ? failed.id : newRequestId();

    setDraft('');
    setSending(true);
    setNotice(null);
    setError(null);
    try {
      const res = await sendMessage(id, { content, clientMessageId });
      failedRef.current = null;
      setMessages((prev) => mergeBySeq(prev, [res.message]));
      if (res.warning) setNotice(res.warning);
    } catch (err) {
      failedRef.current = { content, id: clientMessageId };
      setDraft(content);
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }, [draft, sending, readOnly, id]);

  const attach = useCallback(async () => {
    if (attaching || sending || readOnly) return;
    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/jpeg', 'image/png', 'application/pdf'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];

    setAttaching(true);
    setNotice(null);
    setError(null);
    try {
      const up = await uploadAttachment(id, {
        uri: asset.uri,
        name: asset.name || 'document',
        type: asset.mimeType || 'application/pdf',
      });
      const clientMessageId = newRequestId();
      const sent = await sendMessage(id, { fileId: up.fileId, clientMessageId });
      setMessages((prev) => mergeBySeq(prev, [sent.message]));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAttaching(false);
    }
  }, [attaching, sending, readOnly, id]);

  /** Links last an hour and a chat can stay open longer, so each tap asks for a new one. */
  const openAttachment = async (message: RoomMessage) => {
    try {
      const page = await getMessages(id, { after: message.seq - 1, limit: 1 });
      const url = page.messages.find((m) => m.id === message.id)?.attachment?.url;
      if (!url) throw new Error('That file is not available right now.');
      await Linking.openURL(url);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.bar}>
        <Pressable onPress={goBack} hitSlop={12} accessibilityLabel="Back" style={styles.barBtn}>
          <Icon name="chevronLeft" size={24} color={LX.ink} />
        </Pressable>
        <View style={styles.barText}>
          <Text style={styles.barTitle} numberOfLines={1}>
            {name || 'Order chat'}
          </Text>
          <Text style={styles.barMeta}>{readOnly ? 'Closed' : 'Messages are kept on-platform'}</Text>
        </View>
        {callAvailable ? (
          <Pressable
            onPress={() =>
              router.push({ pathname: '/orders/[id]/call', params: { id, start: '1', ...(name ? { name } : {}) } } as unknown as Href)
            }
            accessibilityLabel="Voice call"
            accessibilityRole="button"
            style={styles.barBtn}
          >
            <Icon name="phone" size={22} color={LX.goldText} />
          </Pressable>
        ) : null}
      </View>

      <IncomingCallBanner orderId={id} name={name} enabled={!readOnly} />

      {loading ? (
        <View style={styles.centre}>
          <ActivityIndicator color={LX.gold} size="large" />
        </View>
      ) : (
        <View style={[styles.flex, { paddingBottom: keyboard }]}>
          {messages.length === 0 ? (
            <View style={styles.flex}>
              <Text style={styles.empty}>
                No messages yet. Share details and documents with your lawyer here.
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
                <Pressable onPress={() => void loadEarlier()} accessibilityRole="button" style={styles.earlier}>
                  <Text style={styles.earlierText}>Load earlier messages</Text>
                </Pressable>
              ) : null
            }
            renderItem={({ item }) => (
              <View style={[styles.row, item.mine ? styles.rowMine : styles.rowTheirs]}>
                <View style={[styles.bubble, item.mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  {item.body ? (
                    <Text style={[styles.msg, item.mine && styles.msgMine]}>{item.body}</Text>
                  ) : null}
                  {item.attachment ? (
                    <Pressable
                      onPress={() => void openAttachment(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${item.attachment.name}`}
                      style={styles.attachRow}
                    >
                      <Icon name="paperclip" size={14} color={item.mine ? LX.onGold : LX.inkMuted} />
                      <Text style={[styles.attachment, item.mine && styles.msgMine]}>
                        {item.attachment.name}
                      </Text>
                    </Pressable>
                  ) : null}
                  <Text style={[styles.time, item.mine && styles.timeMine]}>
                    {new Date(item.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              </View>
            )}
          />

          {notice ? (
            <Text style={styles.noticeText} accessibilityLiveRegion="polite">
              {notice}
            </Text>
          ) : null}
          {error || pollError ? (
            <Text style={styles.error} accessibilityRole="alert">
              {error ?? pollError}
            </Text>
          ) : null}

          {readOnly ? (
            <View style={[styles.endedBar, { paddingBottom: (keyboard ? 0 : insets.bottom) + 12 }]}>
              <Text style={styles.endedText}>
                This conversation is closed. You can still read it and download your document.
              </Text>
            </View>
          ) : (
            <View style={[styles.composer, { paddingBottom: (keyboard ? 0 : insets.bottom) + 10 }]}>
              <Pressable
                onPress={() => void attach()}
                disabled={attaching || sending}
                accessibilityRole="button"
                accessibilityLabel="Attach a document"
                style={[styles.attach, (attaching || sending) && styles.sendOff]}
              >
                {attaching ? (
                  <ActivityIndicator color={LX.inkMuted} />
                ) : (
                  <Icon name="paperclip" size={22} color={LX.inkMuted} />
                )}
              </Pressable>
              <TextInput
                style={styles.input}
                value={draft}
                onChangeText={setDraft}
                placeholder="Type a message"
                placeholderTextColor={LX.inkFaint}
                multiline
                editable={!sending}
              />
              <Pressable
                onPress={() => void send()}
                disabled={!draft.trim() || sending}
                accessibilityRole="button"
                accessibilityLabel="Send"
                style={[styles.send, (!draft.trim() || sending) && styles.sendOff]}
              >
                {sending ? (
                  <ActivityIndicator color={LX.onGold} />
                ) : (
                  <Icon name="arrowUp" size={22} color={LX.onGold} />
                )}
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
  flex: { flex: 1 },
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

  hidden: { display: 'none' },
  list: { padding: 14, gap: 8 },
  earlier: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 16 },
  earlierText: { ...LXType.label, color: LX.goldText },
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
  time: { ...LXType.bodySmall, fontSize: 10.5, color: LX.inkFaint, alignSelf: 'flex-end' },
  timeMine: { color: LX.onGold, opacity: 0.7 },

  noticeText: { ...LXType.bodySmall, color: LX.inkMuted, paddingHorizontal: 16, paddingBottom: 4 },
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
  attach: { width: 44, height: 44, borderRadius: LXShape.md, alignItems: 'center', justifyContent: 'center' },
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
