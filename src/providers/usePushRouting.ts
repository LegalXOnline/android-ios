import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import { routeFor } from './notificationRoute';

/**
 * Opens what a tapped notification points at.
 *
 * Registering for push only makes a notification arrive. Nothing in
 * expo-notifications navigates on a tap — without this the ring lands, the
 * client taps it, and the app opens on whatever screen it was last showing
 * while the lawyer waits in a channel nobody joins.
 *
 * useLastNotificationResponse covers both routes in: a tap while the app is
 * running, and the tap that launched it from cold, which arrives before any
 * listener could have been attached.
 */

/** @param enabled false until a client session exists — the router has nowhere to send them otherwise. */
export function usePushRouting(enabled: boolean): void {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !response) return;
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

    // The hook replays the same response on every render; without this a call
    // that was tapped once is re-entered every time the tree updates.
    const id = response.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;

    const route = routeFor(response.notification.request.content.data as Record<string, unknown> | undefined);
    if (!route) return;

    router.push(route as Href);
  }, [enabled, response, router]);
}
