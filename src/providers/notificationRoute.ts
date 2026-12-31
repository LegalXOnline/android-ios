/** Which screen a notification opens. No imports, so it runs under node --test. */

export interface NotificationRoute {
  pathname: string;
  params?: Record<string, string>;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const ORDER_SCREENS: Record<string, string> = {
  order_chat: '/orders/[id]/chat',
  order_call: '/orders/[id]/call',
  order_addons: '/orders/[id]/addons',
};

/**
 * The payload is server data, so it picks a route rather than supplying one.
 * Pushing a path straight from a notification would let anything that can
 * reach the push endpoint choose a screen. `screen` deep-links within an order;
 * `url` covers everything else.
 */
export function routeFor(data: Record<string, unknown> | null | undefined): NotificationRoute | null {
  const orderId = data?.orderId;
  if (typeof orderId === 'string' && UUID.test(orderId) && typeof data?.screen === 'string') {
    const { requestId } = data;
    if (data.screen === 'offer_request' && typeof requestId === 'string' && UUID.test(requestId)) {
      return { pathname: '/orders/[id]/offers/[requestId]', params: { id: orderId, requestId } };
    }
    return { pathname: ORDER_SCREENS[data.screen] ?? '/orders/[id]', params: { id: orderId } };
  }

  const url = data?.url;
  if (typeof url !== 'string') return null;

  const [, kind, id] = /^\/(consultation|orders)\/([^/?#]+)$/.exec(url) ?? [];
  if (id && UUID.test(id)) return { pathname: `/${kind}/[id]`, params: { id } };

  if (url.startsWith('/notifications')) return { pathname: '/profile/notifications' };
  if (/^\/orders?\b/.test(url)) return { pathname: '/profile/orders' };
  if (/^\/wallet\b|^\/lx-coins\b/.test(url)) return { pathname: '/profile/lx-coins' };
  return null;
}

/**
 * The same, for a row in the inbox. Rows are read hours later, when a call is
 * long over, so those open the order and the consultation list instead of a
 * room that can only say it has ended.
 */
export function inboxRouteFor(row: {
  link: string | null;
  data: Record<string, unknown> | null;
}): NotificationRoute | null {
  const route = routeFor({ ...row.data, url: row.link });
  if (route?.pathname === '/orders/[id]/call') return { ...route, pathname: '/orders/[id]' };
  if (route?.pathname === '/consultation/[id]') return { pathname: '/profile/call-history' };
  return route?.pathname === '/profile/notifications' ? null : route;
}
