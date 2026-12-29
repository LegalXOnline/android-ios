import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@services/api';
import { callToken, endCall, getCall, type CallToken } from '@services/orderRoom.service';
import type { AgoraSession } from '@services/consultations.service';
import { Icon } from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { useAgoraEngine } from '../consultation/useAgoraEngine';
import { mmss, secondsLeft, shouldRenewToken } from './roomText';

/**
 * A voice call on an order. The lawyer takes the same call from the website;
 * the channel, token and uid all come from the server, and the free-minutes
 * budget is the server's too — this screen only shows it and keeps the token
 * alive while the call runs.
 */
export function OrderCallScreen() {
  const goBack = useGoBack('/profile/orders');
  // `start` comes only from the Voice call button. A tapped notification has
  // none, so an old one says the call ended instead of ringing the lawyer.
  const { id, name, start } = useLocalSearchParams<{ id: string; name?: string; start?: string }>();

  const [token, setToken] = useState<CallToken | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const { call } = await getCall(id);
        if (cancelled) return;
        if (!call && !start) {
          setProblem('That call has already ended.');
          return;
        }
        const tok = await callToken(id, call?.id);
        // Left while it was connecting: do not leave the lawyer's phone ringing.
        if (cancelled) void endCall(id, tok.callId).catch(() => undefined);
        else setToken(tok);
      } catch (err) {
        if (!cancelled) setProblem(callProblem(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, start]);

  if (loading) {
    return (
      <View style={[styles.stage, styles.centre]}>
        <ActivityIndicator color={LX.gold} size="large" />
        <Text style={styles.body}>Starting the call…</Text>
      </View>
    );
  }

  if (problem || !token) {
    return (
      <View style={[styles.stage, styles.centre]}>
        <Icon name="phone" size={34} color={LX.onStageMuted} />
        <Text style={styles.title}>{token ? 'Call ended' : 'Can’t start the call'}</Text>
        <Text style={styles.body}>{problem ?? 'Please try again from the order.'}</Text>
        <Pressable onPress={goBack} style={styles.secondary}>
          <Text style={styles.secondaryLabel}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <OrderCall orderId={id} first={token} counterpart={name ?? null} onLeave={goBack} onEnded={setProblem} />
  );
}

function callProblem(err: unknown): string {
  const code = err instanceof ApiError ? err.code : undefined;
  switch (code) {
    case 'FREE_MINUTES_USED':
      return 'The free call time for this order has been used up.';
    case 'CALLS_UNAVAILABLE':
      return 'Voice calls are not available right now. Please try again later.';
    case 'CALL_ENDED':
      return 'That call has already ended.';
    case 'ROOM_CLOSED':
      return 'This order is closed, so calls are no longer available.';
    case 'NO_LAWYER_YET':
      return 'A lawyer has not taken this order yet.';
    default:
      return err instanceof Error ? err.message : 'Something went wrong starting the call.';
  }
}

function OrderCall({
  orderId,
  first,
  counterpart,
  onLeave,
  onEnded,
}: {
  orderId: string;
  first: CallToken;
  counterpart: string | null;
  onLeave: () => void;
  /** The call is over for a reason worth saying. */
  onEnded: (reason: string) => void;
}) {
  const insets = useSafeAreaInsets();

  const session: AgoraSession = {
    consultationId: orderId,
    channelName: first.channel,
    agoraAppId: first.agoraAppId,
    token: first.token,
    uid: first.uid,
    role: 'client',
    type: 'voice',
    status: first.status,
    counterpartId: null,
    counterpartName: counterpart,
    feePerMinute: null,
    startedAt: first.startedAt,
    endedAt: null,
    secondsRemaining: first.remainingSeconds,
    lowBalance: false,
    tokenTtlSeconds: first.tokenExpiresInSeconds,
  };

  const { ready, unavailable, joined, remoteUid, remoteLeft, error, muted, toggleMute, renewToken, leave } =
    useAgoraEngine(session);

  const callId = first.callId;
  const startRemaining = first.remainingSeconds;
  const [answered, setAnswered] = useState(first.status === 'active');
  // Counted from the server's seconds, not its clock time: a phone whose clock
  // is a few minutes off would otherwise cut the call short.
  const [endsAt, setEndsAt] = useState(() => Date.now() + startRemaining * 1000);
  const [now, setNow] = useState(() => Date.now());
  const tokenExpiresAtRef = useRef(0);
  useEffect(() => {
    tokenExpiresAtRef.current = Date.now() + first.tokenExpiresInSeconds * 1000;
  }, [first.tokenExpiresInSeconds]);

  // However this screen closes (End, the back button, a finished call), the
  // server is told. Otherwise the lawyer keeps ringing, or free minutes keep going.
  useEffect(
    () => () => {
      void endCall(orderId, callId).catch(() => undefined);
    },
    [orderId, callId],
  );

  const hangUp = () => {
    void leave();
    onLeave();
  };

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Whether it was answered, and whether it is over, are the server's to say.
  useEffect(() => {
    let cancelled = false;
    const t = setInterval(
      async () => {
        try {
          const state = await getCall(orderId);
          if (cancelled) return;
          if (state.call?.id !== callId) {
            onEnded(answered ? 'The call has ended.' : 'Your lawyer did not answer. You can leave a message in the chat.');
          } else if (state.call.status === 'active') {
            setAnswered(true);
            setEndsAt(Date.now() + state.remainingSeconds * 1000);
          }
        } catch {
          // The audio is still up; the next tick asks again.
        }
      },
      answered ? 15_000 : 3_000,
    );
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [answered, orderId, callId, onEnded]);

  // The server drops the call if the token lapses. Renewing the live engine's
  // token avoids a rejoin that would cut the audio.
  useEffect(() => {
    let cancelled = false;
    const t = setInterval(async () => {
      if (!shouldRenewToken(tokenExpiresAtRef.current, Date.now())) return;
      try {
        const fresh = await callToken(orderId, callId);
        if (cancelled) return;
        renewToken(fresh.token);
        tokenExpiresAtRef.current = Date.now() + fresh.tokenExpiresInSeconds * 1000;
      } catch (err) {
        if (!cancelled && err instanceof ApiError && err.status === 409) onEnded(callProblem(err));
        // Anything else: the current token still works, so the next tick retries.
      }
    }, 15_000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [orderId, callId, renewToken, onEnded]);

  const left = answered ? secondsLeft(endsAt, now) : startRemaining;
  const outOfTime = answered && left === 0;
  useEffect(() => {
    if (!outOfTime && !remoteLeft) return;
    const t = setTimeout(
      () => onEnded(outOfTime ? 'The free call time for this order has been used up.' : 'Your lawyer left the call.'),
      1200,
    );
    return () => clearTimeout(t);
  }, [outOfTime, remoteLeft, onEnded]);

  if (unavailable) {
    return (
      <View style={[styles.stage, styles.centre, { paddingTop: insets.top }]}>
        <Icon name="phone" size={34} color={LX.onStageMuted} />
        <Text style={styles.title}>Calls need the installed app</Text>
        <Text style={styles.body}>
          Voice runs on a native module this preview cannot load.
          {Platform.OS === 'web' ? ' Open the build on a device to take the call.' : ' Rebuild the app to include it.'}
        </Text>
        <Pressable onPress={onLeave} style={styles.secondary}>
          <Text style={styles.secondaryLabel}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const status = error
    ? error
    : remoteLeft
      ? 'Your lawyer has left. Ending…'
      : remoteUid !== null
        ? 'Connected'
        : joined
          ? 'Calling your lawyer…'
          : 'Connecting…';

  return (
    <View style={[styles.stage, { paddingTop: insets.top }]}>
      <View style={styles.remote}>
        <View style={styles.waiting}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(counterpart ?? 'LX').slice(0, 2).toUpperCase()}</Text>
          </View>
          <Text style={styles.name}>{counterpart ?? 'Your lawyer'}</Text>
          <Text style={styles.status}>{status}</Text>
          {!ready && !error ? <ActivityIndicator color={LX.gold} style={styles.spinner} /> : null}
        </View>

        <View style={styles.clock}>
          <Text style={styles.clockText}>{mmss(left)}</Text>
          <Text style={styles.clockNote}>{answered ? 'left' : 'free'}</Text>
        </View>
      </View>

      <View style={[styles.controls, { paddingBottom: insets.bottom + 18 }]}>
        <Pressable
          onPress={toggleMute}
          accessibilityRole="button"
          accessibilityLabel={muted ? 'Unmute' : 'Mute'}
          style={[styles.control, muted && styles.controlActive]}
        >
          <Icon name={muted ? 'micOff' : 'mic'} size={22} color={muted ? LX.ink : LX.onStage} />
        </Pressable>
        <Pressable
          onPress={hangUp}
          accessibilityRole="button"
          accessibilityLabel="End call"
          style={styles.hangUp}
        >
          <Icon name="callEnd" size={26} color={LX.onStage} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: LX.stage },
  centre: { alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
  title: { ...LXType.title, color: LX.onStage, textAlign: 'center' },
  body: { ...LXType.body, color: LX.onStageMuted, textAlign: 'center' },
  secondary: {
    marginTop: 10,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: LXShape.full,
    backgroundColor: LX.gold,
  },
  secondaryLabel: { ...LXType.label, color: LX.onGold },

  remote: { flex: 1 },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: LX.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { ...LXType.headline, color: LX.goldText },
  name: { ...LXType.title, color: LX.onStage },
  status: { ...LXType.bodySmall, color: LX.onStageMuted, textAlign: 'center', paddingHorizontal: 30 },
  spinner: { marginTop: 6 },

  clock: {
    position: 'absolute',
    left: 14,
    top: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: LXShape.full,
    backgroundColor: LX.stageScrim,
  },
  clockText: { ...LXType.label, color: LX.onStage, fontVariant: ['tabular-nums'] },
  clockNote: { ...LXType.label, color: LX.gold },

  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    paddingTop: 18,
    backgroundColor: LX.stageScrim,
  },
  control: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: LX.stageControl,
  },
  controlActive: { backgroundColor: LX.onStage },
  hangUp: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: LX.danger,
  },
});
