import assert from 'node:assert/strict';
import { test } from 'node:test';

import { inboxRouteFor, routeFor } from './notificationRoute.ts';

const id = '11111111-1111-4111-8111-111111111111';

test('a push opens the part of the order it is about', () => {
  assert.deepEqual(routeFor({ orderId: id, screen: 'order_chat', url: `/orders/${id}` }), {
    pathname: '/orders/[id]/chat',
    params: { id },
  });
  assert.equal(routeFor({ orderId: id, screen: 'something_new' })?.pathname, '/orders/[id]');
  assert.equal(routeFor({ url: `/consultation/${id}` })?.pathname, '/consultation/[id]');
});

test('a lawyer asking for more opens the page to pay them', () => {
  const requestId = '22222222-2222-4222-8222-222222222222';
  const data = { orderId: id, screen: 'offer_request', requestId };
  const page = { pathname: '/orders/[id]/offers/[requestId]', params: { id, requestId } };
  assert.deepEqual(routeFor(data), page);
  assert.deepEqual(inboxRouteFor({ link: `/orders/${id}/offers/${requestId}`, data }), page);
  assert.equal(routeFor({ ...data, requestId: '../x' })?.pathname, '/orders/[id]');
});

test('a payload cannot name a screen of its own', () => {
  assert.equal(routeFor({ url: '/billing/buy-coins' }), null);
  assert.equal(routeFor({ url: 'https://example.com' }), null);
  assert.equal(routeFor({ orderId: '../x', screen: 'order_chat' }), null);
  assert.equal(routeFor(null), null);
});

test('the inbox never opens a call that is over', () => {
  const call = { link: `/orders/${id}`, data: { orderId: id, screen: 'order_call' } };
  assert.equal(inboxRouteFor(call)?.pathname, '/orders/[id]');
  assert.equal(inboxRouteFor({ link: `/consultation/${id}`, data: null })?.pathname, '/profile/call-history');
  assert.equal(inboxRouteFor({ link: null, data: null }), null);
});
