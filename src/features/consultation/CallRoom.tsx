import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@services/api';
import {
  ConsultationExhaustedError,
  endConsultation,
  getAgoraSession,
  reportMediaConnected,
  type AgoraSession,
} from '@services/consultations.service';
import { Icon, type IconName } from '@shared/components';
import { LX, LXShape, LXType } from '@theme';

import {
  billedSeconds,
  chargeRupees,
  needsTopUp,
  nextRenewMs,
  RENEW_LOW_MS,
  topUpMessage,
} from './consultationRules';
import { useAgoraEngine } from './useAgoraEngine';

/** After a top-up the other side should be straight back. */
const EMPTY_ROOM_MS = 30_000;

function mmss(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Voice and video.
 *
 * The lawyer is on the website in the same Agora channel; neither side knows
 * or cares which client the other is using. The channel name, the token and
 * the uid all come from the server — the App Certificate never reaches a
 * device, so a token cannot be minted here.
 */
export function CallRoom({ session, onLeave }: { session: AgoraSession; onLeave: (talked: boolean) => void }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const video = session.type === 'video';

  const {
    ready,
    unavailable,
    joined,
    remoteUid,
    remoteLeft,
    dropped,
    expectRemote,
    error,
    RemoteView,
    LocalView,
    toggleMute,
    toggleCamera,
    switchCamera,
    renewToken,
    muted,
    cameraOff,
    leave,
  } = useAgoraEngine(session);

  const [ending, setEnding] = useState(false);
  const [startedAt, setStartedAt] = useState<string | null>(session.startedAt);
  const [endedAt, setEndedAt] = useState<string | null>(session.endedAt);
  const [now, setNow] = useState(() => Date.now());
  const [lowBalance, setLowBalance] = useState(false);
  /** Paid time is used up, and the server is holding the call open for a top-up. */
  const [exhausted, setExhausted] = useState(false);
  /** When that grace ends, on this phone's clock. */
  const [graceEndsAt, setGraceEndsAt] = useState<number | null>(null);
  /** Time was added after it had run out. */
  const [resumed, setResumed] = useState(false);
  /** The server has settled it: nothing left to do but leave. */
  const [closed, setClosed] = useState<'out-of-time' | 'ended' | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(session.secondsRemaining ?? null);
  const [heldMinutes, setHeldMinutes] = useState<number | null>(session.heldMinutes ?? null);
  /** Leaving once: the other side going and this side hanging up can coincide. */
  const leaving = useRef(false);
  /** Read by the renewal loop without restarting it. */
  const remainingRef = useRef<number | null>(session.secondsRemaining ?? null);

  /**
   * The billing clock is the server's, not this device's.
   *
   * started_at is stamped when the lawyer accepts. Until then there is nothing
   * to count from, so a client sitting in a room nobody answered is charged
   * nothing. Running a local timer off the arrival of a remote track meant the
   * two sides disagreed, and a reconnect restarted the count.
   */
  /**
   * Both sides are demonstrably in the channel the moment a remote track
   * arrives, so that is when the server is told to start charging. Reporting
   * on our own join would bill a caller sitting alone in a room.
   */
  useEffect(() => {
    if (remoteUid === null || startedAt || endedAt) return;

    let cancelled = false;
    (async () => {
      try {
        const { startedAt: began } = await reportMediaConnected(session.consultationId);
        if (!cancelled && began) setStartedAt(began);
      } catch {
        // The poll below picks it up if this one attempt does not land.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [remoteUid, startedAt, endedAt, session.consultationId]);

  useEffect(() => {
    if (startedAt || endedAt) return;

    let cancelled = false;
    const poll = setInterval(async () => {
      try {
        const fresh = await getAgoraSession(session.consultationId);
        if (cancelled) return;
        if (fresh.startedAt) setStartedAt(fresh.startedAt);
        if (fresh.endedAt) setEndedAt(fresh.endedAt);
      } catch {
        // The call is still up; the clock simply has not started yet.
      }
    }, 4000);

    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [startedAt, endedAt, session.consultationId]);

  /**
   * Keeps the token matching the balance for the life of the call.
   *
   * The server mints a token no longer than the balance can afford at the
   * moment it is asked, not a flat hour — this is what makes that real rather
   * than a number that was true once at the start. Renewing the live engine's
   * credential rather than rejoining means a running call does not glitch
   * audio or video to pick up the fresh window, and a mid-call top-up is
   * honoured within one cycle instead of only on the next consultation.
   *
   * Every 30 seconds while there is plenty, and closely around the end: the
   * server allows two minutes after the money runs out for a top-up to save the
   * call, and both the start of that and the top-up have to be noticed quickly.
   */
  useEffect(() => {
    if (!startedAt || endedAt || closed) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      let next = RENEW_LOW_MS;
      try {
        const fresh = await getAgoraSession(session.consultationId);
        if (cancelled) return;
        renewToken(fresh.token);
        setLowBalance(fresh.lowBalance);
        setSecondsRemaining(fresh.secondsRemaining);
        setHeldMinutes(fresh.heldMinutes ?? null);
        remainingRef.current = fresh.secondsRemaining;
        if (exhausted) {
          expectRemote();
          setResumed(true);
          setExhausted(false);
          setGraceEndsAt(null);
        }
        if (fresh.endedAt) setEndedAt(fresh.endedAt);
        next = nextRenewMs(fresh.secondsRemaining);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ConsultationExhaustedError) {
          if (err.closed) {
            setClosed('out-of-time');
            return;
          }
          setGraceEndsAt(err.graceSeconds === null ? null : Date.now() + err.graceSeconds * 1000);
          setExhausted(true);
        } else if (err instanceof ApiError && err.status === 400) {
          // The one thing this route answers 400 to: it has already ended.
          setClosed('ended');
          return;
        }
        // Any other failure: the existing token is still live until it
        // naturally expires, and the next cycle gets another chance to renew it.
      }
      timer = setTimeout(() => void poll(), next);
    };
    timer = setTimeout(() => void poll(), exhausted ? RENEW_LOW_MS : nextRenewMs(remainingRef.current));

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [startedAt, endedAt, closed, exhausted, session.consultationId, renewToken, expectRemote]);

  useEffect(() => {
    if (!startedAt || endedAt) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [startedAt, endedAt]);

  const seconds = startedAt
    ? billedSeconds(
        Math.max(
          0,
          Math.floor(
            ((endedAt ? new Date(endedAt).getTime() : now) - new Date(startedAt).getTime()) / 1000,
          ),
        ),
        heldMinutes,
      )
    : 0;

  const hangUp = useCallback(
    async (reason?: 'peer_left') => {
      if (leaving.current) return;
      leaving.current = true;
      setEnding(true);
      try {
        // Asked before leaving: when it was only the money that ran out, the
        // server keeps the call open and so must this phone.
        if (reason && (await endConsultation(session.consultationId, reason)).stillOpen) {
          leaving.current = false;
          setExhausted(true);
          setEnding(false);
          return;
        }
      } catch {
        // Unanswered: leave, and the server closes it on its own.
      }
      try {
        await leave();
        if (!reason) await endConsultation(session.consultationId);
      } catch {
        // Leaving locally already happened; a failed settle is the server's
        // problem to reconcile, not a reason to trap the user in the call.
      } finally {
        onLeave(startedAt !== null);
      }
    },
    [leave, session.consultationId, startedAt, onLeave],
  );

  // The moment the other side hangs up, this side follows. A call with one
  // participant is over, and leaving it running keeps billing a dead line.
  // `peer_left` says it was THEIR connection that dropped, not a choice this
  // side made, so the server leaves it open for its grace rather than
  // settling it outright — a flaky network reconnecting mid-drop still gets
  // to save the call with a top-up instead of losing it to a false hang-up.
  //
  // Not while out of paid time: their token has run out as well, so they drop
  // out too, and come back with the top-up.
  useEffect(() => {
    if (!remoteLeft || exhausted || closed) return;
    const t = setTimeout(() => void hangUp('peer_left'), 1200);
    return () => clearTimeout(t);
  }, [remoteLeft, exhausted, closed, hangUp]);

  // If they do not come back, the meter must not run on an empty room.
  useEffect(() => {
    if (!resumed || exhausted || closed || dropped || remoteUid !== null) return;
    const t = setTimeout(() => void hangUp('peer_left'), EMPTY_ROOM_MS);
    return () => clearTimeout(t);
  }, [resumed, exhausted, closed, dropped, remoteUid, hangUp]);

  // The hard stop, once the server has closed it. A short beat so the message
  // in the centre overlay is actually seen rather than the screen vanishing out
  // from under the reader.
  useEffect(() => {
    if (!closed) return;
    const t = setTimeout(() => void hangUp(), 2500);
    return () => clearTimeout(t);
  }, [closed, hangUp]);

  const cost =
    session.feePerMinute && seconds > 0 ? chargeRupees(seconds, session.feePerMinute) : null;

  const topUp = () =>
    router.push({
      pathname: '/billing/buy-coins',
      params: { consultationId: session.consultationId, extendToMinutes: '120' },
    } as Href);

  if (unavailable) {
    return (
      <View style={[styles.stage, styles.centre, { paddingTop: insets.top }]}>
        <Icon name="videoOff" size={34} color={LX.onStageMuted} />
        <Text style={styles.title}>Calls need the installed app</Text>
        <Text style={styles.body}>
          Voice and video run on a native module that this preview cannot load.
          {Platform.OS === 'web'
            ? ' Open the build on a device to take the call.'
            : ' Rebuild the app to include it.'}
        </Text>
        <Pressable onPress={() => onLeave(false)} style={styles.secondary}>
          <Text style={styles.secondaryLabel}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  if (closed) {
    return (
      <View style={[styles.stage, styles.centre, { paddingTop: insets.top }]}>
        <Icon name={closed === 'ended' ? 'callEnd' : 'plusCircle'} size={34} color={LX.gold} />
        <Text style={styles.title}>{closed === 'ended' ? 'Call ended' : 'Balance used up'}</Text>
        <Text style={styles.body}>
          {closed === 'ended'
            ? 'This consultation has ended.'
            : 'This consultation has used all its paid time. The call is ending now. Top up to start another.'}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.stage, { paddingTop: insets.top }]}>
      <View style={styles.remote}>
        {video && remoteUid !== null ? (
          <RemoteView style={StyleSheet.absoluteFill} uid={remoteUid} />
        ) : (
          <View style={styles.waiting}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(session.counterpartName ?? 'LX').slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <Text style={styles.name}>{session.counterpartName ?? 'Advocate'}</Text>
            <Text style={styles.status}>
              {error
                ? error
                : exhausted
                  ? 'On hold until you top up'
                  : dropped || (resumed && remoteUid === null)
                    ? 'Reconnecting…'
                    : remoteLeft
                      ? 'The advocate has left. Ending…'
                      : remoteUid !== null
                        ? session.type === 'voice'
                          ? 'Connected'
                          : 'Camera off'
                        : joined
                          ? 'Waiting for the advocate to join…'
                          : 'Connecting…'}
            </Text>
            {!ready && !error && <ActivityIndicator color={LX.gold} style={styles.spinner} />}
          </View>
        )}

        {video && joined && !cameraOff && (
          <View style={styles.pip}>
            <LocalView style={StyleSheet.absoluteFill} />
          </View>
        )}

        <View style={styles.clock}>
          <Text style={styles.clockText}>{startedAt ? mmss(seconds) : 'Not started'}</Text>
          {cost !== null && <Text style={styles.clockCost}>₹{cost}</Text>}
        </View>

        {needsTopUp({ lowBalance, exhausted, over: endedAt !== null }) && (
          <Pressable
            onPress={topUp}
            accessibilityRole="button"
            style={styles.lowBalance}
          >
            <Icon name="plusCircle" size={16} color={LX.onStage} />
            <Text style={styles.lowBalanceText}>
              {topUpMessage({
                exhausted,
                secondsRemaining,
                graceSeconds: graceEndsAt === null ? null : (graceEndsAt - now) / 1000,
              })}
            </Text>
          </Pressable>
        )}
      </View>

      <View style={[styles.controls, { paddingBottom: insets.bottom + 18 }]}>
        <ControlButton
          label={muted ? 'Unmute' : 'Mute'}
          icon={muted ? 'micOff' : 'mic'}
          active={muted}
          onPress={toggleMute}
        />

        {video && (
          <ControlButton
            label={cameraOff ? 'Camera on' : 'Camera off'}
            icon={cameraOff ? 'videoOff' : 'video'}
            active={cameraOff}
            onPress={toggleCamera}
          />
        )}

        {video && (
          <ControlButton
            label="Flip camera"
            icon="flipCamera"
            onPress={switchCamera}
          />
        )}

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

function ControlButton({
  label,
  icon,
  active = false,
  onPress,
}: {
  label: string;
  icon: IconName;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.control, active && styles.controlActive]}
    >
      <Icon name={icon} size={22} color={active ? LX.ink : LX.onStage} />
    </Pressable>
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

  pip: {
    position: 'absolute',
    right: 14,
    top: 14,
    width: 104,
    height: 150,
    borderRadius: LXShape.md,
    overflow: 'hidden',
    backgroundColor: LX.stage,
    borderWidth: 1,
    borderColor: LX.stageEdge,
  },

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
  clockCost: { ...LXType.label, color: LX.gold },
  lowBalance: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: LXShape.full,
    backgroundColor: LX.stageScrim,
  },
  lowBalanceText: { ...LXType.bodySmall, color: LX.onStage, flexShrink: 1 },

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
