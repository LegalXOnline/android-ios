import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { endCall, getCall } from '@services/orderRoom.service';
import { PrimaryButton } from '@shared/components';
import { LX, LXType } from '@theme';

/** A ring lasts 60 seconds, so this leaves most of it to answer in. */
const POLL_MS = 6000;

/**
 * The lawyer calling, while the order or its chat is open. Anywhere else in the
 * app a call arrives only as a push notification.
 */
export function IncomingCallBanner({
  orderId,
  name,
  enabled,
}: {
  orderId: string;
  name?: string;
  enabled: boolean;
}) {
  const router = useRouter();
  const [callId, setCallId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!enabled || !orderId) return;
      let cancelled = false;
      const check = () => {
        if (AppState.currentState === 'background') return;
        getCall(orderId)
          .then(({ call }) => {
            if (!cancelled) setCallId(call?.status === 'ringing' && !call.startedByMe ? call.id : null);
          })
          .catch(() => undefined);
      };
      check();
      const t = setInterval(check, POLL_MS);
      return () => {
        cancelled = true;
        clearInterval(t);
        setCallId(null);
      };
    }, [enabled, orderId]),
  );

  if (!callId) return null;

  const answer = () =>
    router.push({ pathname: '/orders/[id]/call', params: { id: orderId, ...(name ? { name } : {}) } } as unknown as Href);
  const decline = () => {
    setCallId(null);
    void endCall(orderId, callId).catch(() => undefined);
  };

  return (
    <View style={styles.banner} accessibilityLiveRegion="assertive">
      <Text style={styles.text}>{name ?? 'Your lawyer'} is calling</Text>
      <PrimaryButton label="Decline" variant="text" onPress={decline} />
      <PrimaryButton label="Answer" onPress={answer} />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: LX.goldSoft,
  },
  text: { ...LXType.titleSmall, color: LX.ink, flex: 1 },
});
