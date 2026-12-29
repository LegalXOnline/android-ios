import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addonStatusText,
  callCountdown,
  canPayAddon,
  mmss,
  revisionOutcomeText,
  revisionStatusText,
  shouldRenewToken,
} from './roomText.ts';

test('mmss pads minutes and seconds and never goes negative', () => {
  assert.equal(mmss(0), '00:00');
  assert.equal(mmss(9), '00:09');
  assert.equal(mmss(75), '01:15');
  assert.equal(mmss(-5), '00:00');
});

test('call countdown is the whole seconds left, floored at zero', () => {
  const now = Date.UTC(2026, 0, 1, 0, 0, 0);
  assert.equal(callCountdown(new Date(now + 90_000).toISOString(), now), 90);
  assert.equal(callCountdown(new Date(now - 10_000).toISOString(), now), 0);
  assert.equal(callCountdown(null, now), 0);
});

test('a token is renewed once it is within the lead window of expiry', () => {
  const now = 1_000_000;
  // 90s of life left, 60s lead → not yet.
  assert.equal(shouldRenewToken(now + 90_000, now, 60), false);
  // 30s of life left → renew.
  assert.equal(shouldRenewToken(now + 30_000, now, 60), true);
});

test('only a quote can be paid', () => {
  assert.equal(canPayAddon('quoted'), true);
  assert.equal(canPayAddon('paid'), false);
  assert.equal(canPayAddon('declined'), false);
});

test('add-on and revision statuses carry a matching tone', () => {
  assert.equal(addonStatusText('quoted').tone, 'warning');
  assert.equal(addonStatusText('paid').tone, 'success');
  assert.equal(revisionStatusText('resolved').tone, 'success');
  assert.equal(revisionStatusText('in_review').label, 'With admin');
});

test('a revision outcome reads in plain words, or nothing when unknown', () => {
  assert.equal(revisionOutcomeText('refund'), 'An admin ordered a refund.');
  assert.equal(revisionOutcomeText(null), null);
  assert.equal(revisionOutcomeText('something-else'), null);
});
