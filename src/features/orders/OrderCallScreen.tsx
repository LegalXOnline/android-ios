import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@services/api';
import { callToken, endCall, type CallToken } from '@services/orderRoom.service';
import type { AgoraSession } from '@services/consultations.service';
import { Icon } from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { useAgoraEngine } from '../consultation/useAgoraEngine';
import { callCountdown, mmss, shouldRenewToken } from './roomText';

/**
 * A voice call on an order. The lawyer takes the same call from the website;
 * the channel, token and uid all come from the server, and the free-minutes
 * budget is the server's too — this screen only shows it and keeps the token
 * alive while the call runs.
 */
export function OrderCallScreen() {
  const goBack = useGoBack('/profile/orders');
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();

  const [token, setToken] = useState<CallToken | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const tok = await callToken(id);
        if (!cancelled) setToken(tok);
      } catch (err) {
        if (!cancelled) setProblem(callProblem(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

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
        <Text style={styles.title}>Can’t start the call</Text>
        <Text style={styles.body}>{problem ?? 'Please try again from the order.'}</Text>
        <Pressable onPress={goBack} style={styles.secondary}>
          <Text style={styles.secondaryLabel}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return <OrderCall orderId={id} first={token} counterpart={name ?? null} onLeave={goBack} />;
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
}: {
  orderId: string;
  first: CallToken;
  counterpart: string | null;
  onLeave: () => void;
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
  const [expiresAt, setExpiresAt] = useState<string | null>(first.expiresAt);
  const [remainingTotal, setRemainingTotal] = useState(first.remainingSeconds);
  const [now, setNow] = useState(() => Date.now());
  const [ending, setEnding] = useState(false);
  const [ended, setEnded] = useState(false);
  const tokenExpiresAtRef = useRef(0);
  useEffect(() => {
    tokenExpiresAtRef.current = Date.now() + first.tokenExpiresInSeconds * 1000;
  }, [first.tokenExpiresInSeconds]);

  const hangUp = useCallback(async () => {
    if (ending) return;
    setEnding(true);
    try {
      await leave();
    } finally {
      try {
        await endCall(orderId, callId);
      } catch {
        // Leaving locally already happened; the server reaps a stray call itself.
      }
      onLeave();
    }
  }, [ending, leave, orderId, callId, onLeave]);

  // One ticking clock for the whole screen.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Keep the token alive. The server mints a short-lived token and drops the
  // call if it is not renewed before it lapses; renewing the live engine's
  // credential avoids a rejoin that would cut the audio.
  useEffect(() => {
    if (ended) return;
    let cancelled = false;
    const poll = setInterval(async () => {
      if (!shouldRenewToken(tokenExpiresAtRef.current, Date.now())) return;
      try {
        const fresh = await callToken(orderId, callId);
        if (cancelled) return;
        renewToken(fresh.token);
        tokenExpiresAtRef.current = Date.now() + fresh.tokenExpiresInSeconds * 1000;
        setExpiresAt(fresh.expiresAt);
        setRemainingTotal(fresh.remainingSeconds);
      } catch (err) {
        if (cancelled) return;
        const code = err instanceof ApiError ? err.code : undefined;
        if (code === 'FREE_MINUTES_USED' || code === 'CALL_ENDED' || code === 'ROOM_CLOSED') {
          setEnded(true);
        }
        // Any other failure: the current token is still valid; the next cycle retries.
      }
    }, 15_000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [ended, orderId, callId, renewToken]);

  const left = expiresAt ? callCountdown(expiresAt, now) : remainingTotal;

  // The free budget ran out, the other side hung up, or the server closed the
  // call: leave once, cleanly. Deferred a tick so the hang-up's own state
  // change does not run inside the effect body.
  useEffect(() => {
    if (!(expiresAt && left <= 0) || ending) return;
    const t = setTimeout(() => void hangUp(), 0);
    return () => clearTimeout(t);
  }, [expiresAt, left, ending, hangUp]);

  useEffect(() => {
    if (!remoteLeft || ending) return;
    const t = setTimeout(() => void hangUp(), 1200);
    return () => clearTimeout(t);
  }, [remoteLeft, ending, hangUp]);

  useEffect(() => {
    if (!ended || ending) return;
    const t = setTimeout(() => void hangUp(), 0);
    return () => clearTimeout(t);
  }, [ended, ending, hangUp]);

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
          <Text style={styles.clockNote}>{expiresAt ? 'left' : 'free'}</Text>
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
          onPress={() => void hangUp()}
          disabled={ending}
          accessibilityRole="button"
          accessibilityLabel="End call"
          style={[styles.hangUp, ending && { opacity: 0.6 }]}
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
