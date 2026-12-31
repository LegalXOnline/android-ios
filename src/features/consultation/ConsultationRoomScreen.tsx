import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '@services/api';
import {
  ConsultationExhaustedError,
  getAgoraSession,
  type AgoraSession,
  type ConsultationType,
} from '@services/consultations.service';
import { PrimaryButton } from '@shared/components';
import { useGoBack } from '@shared/hooks/useGoBack';
import { LX, LXShape, LXType } from '@theme';

import { CallRoom } from './CallRoom';
import { ChatRoomScreen } from './ChatRoomScreen';
import { RENEW_LOW_MS } from './consultationRules';
import { RateLawyerCard } from './RateLawyerCard';

/**
 * Routes a consultation to the right room.
 *
 * The type comes from the server rather than the link: a session that was
 * booked as video is a video call whatever the caller navigated with.
 */
export function ConsultationRoomScreen({
  consultationId,
  counterpartName,
  feePerMinute,
  initialType,
  topic,
}: {
  consultationId: string;
  counterpartName?: string;
  feePerMinute?: number | null;
  initialType: ConsultationType;
  /** The document that brought them here, if a service page did. */
  topic?: string;
}) {
  const insets = useSafeAreaInsets();
  const goBack = useGoBack('/(tabs)/talk-to-lawyer');

  const [session, setSession] = useState<AgoraSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(consultationId));
  const [talked, setTalked] = useState(false);
  /** Opened with no paid time left, while a top-up can still save it. */
  const [waiting, setWaiting] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!consultationId) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let saveable = false;
    const open = async () => {
      try {
        const s = await getAgoraSession(consultationId);
        if (cancelled) return;
        setSession(s);
        setWaiting(false);
      } catch (err) {
        if (cancelled) return;
        // One missed check while waiting is not the end of the wait.
        const missed = err instanceof ApiError && (err.status === 0 || err.status >= 500);
        saveable =
          (err instanceof ConsultationExhaustedError && !err.closed) || (saveable && missed);
        setWaiting(saveable);
        setError((err as Error).message);
        // Until it is topped up, or the server closes it.
        if (saveable) timer = setTimeout(() => void open(), RENEW_LOW_MS);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void open();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [consultationId]);

  if (loading) {
    return (
      <View style={[styles.centre, { paddingTop: insets.top }]}>
        <ActivityIndicator color={LX.gold} size="large" />
        <Text style={styles.wait}>Joining…</Text>
      </View>
    );
  }

  if (waiting && !session) {
    return (
      <View style={[styles.centre, { paddingTop: insets.top }]}>
        <Text style={styles.errorTitle}>Paid time used up</Text>
        <Text style={styles.errorBody}>
          Top up within 2 minutes of it running out and this consultation carries on.
        </Text>
        <PrimaryButton
          label="Top up"
          onPress={() =>
            router.push({
              pathname: '/billing/buy-coins',
              params: { consultationId, extendToMinutes: '120' },
            } as Href)
          }
        />
        <PrimaryButton label="Go back" variant="text" onPress={goBack} />
      </View>
    );
  }

  if (!consultationId || !session) {
    return (
      <View style={[styles.centre, { paddingTop: insets.top }]}>
        <Text style={styles.errorTitle}>Could not join</Text>
        <Text style={styles.errorBody}>
          {!consultationId
            ? 'That link is missing a consultation.'
            : (error ?? 'This consultation is no longer available.')}
        </Text>
        <Text onPress={goBack} style={styles.back}>
          Go back
        </Text>
      </View>
    );
  }

  const type = session.type ?? initialType;

  if (type === 'chat') {
    return (
      <ChatRoomScreen
        topic={topic}
        consultationId={consultationId}
        counterpartName={session.counterpartName ?? counterpartName}
        feePerMinute={session.feePerMinute ?? feePerMinute}
        lawyerId={session.counterpartId}
      />
    );
  }

  if (talked && session.counterpartId) {
    return (
      <ScrollView
        style={styles.after}
        contentContainerStyle={[styles.afterContent, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text style={styles.errorTitle}>Call ended</Text>
        <RateLawyerCard lawyerId={session.counterpartId} lawyerName={session.counterpartName ?? counterpartName} />
        <PrimaryButton label="Done" variant="text" onPress={goBack} />
      </ScrollView>
    );
  }

  return (
    <CallRoom
      session={session}
      onLeave={(started) => {
        if (started && session.counterpartId) setTalked(true);
        else goBack();
      }}
    />
  );
}

const styles = StyleSheet.create({
  after: { flex: 1, backgroundColor: LX.bg },
  afterContent: { flexGrow: 1, justifyContent: 'center', gap: 16, paddingHorizontal: 20 },
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 30,
    backgroundColor: LX.bg,
  },
  wait: { ...LXType.bodySmall, color: LX.inkMuted },
  errorTitle: { ...LXType.title, color: LX.ink },
  errorBody: { ...LXType.body, color: LX.inkMuted, textAlign: 'center' },
  back: {
    ...LXType.label,
    color: LX.onGold,
    backgroundColor: LX.gold,
    borderRadius: LXShape.full,
    overflow: 'hidden',
    paddingHorizontal: 22,
    paddingVertical: 12,
    marginTop: 8,
  },
});
