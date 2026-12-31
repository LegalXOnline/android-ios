import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addonStatusText,
  canDecline,
  canPayAddon,
  furtherRevisionText,
  mergeBySeq,
  mmss,
  revisionOutcomeText,
  revisionStatusText,
  revisionsLeftText,
  secondsLeft,
  shouldRenewToken,
} from './roomText.ts';

test('mmss pads minutes and seconds and never goes negative', () => {
  assert.equal(mmss(0), '00:00');
  assert.equal(mmss(9), '00:09');
  assert.equal(mmss(75), '01:15');
  assert.equal(mmss(-5), '00:00');
});

test('the countdown never goes below zero', () => {
  assert.equal(secondsLeft(90_000, 0), 90);
  assert.equal(secondsLeft(0, 10_000), 0);
});

test('a lawyer message that arrives after my own reply still lands before it', () => {
  const mine = { id: 'mine', seq: 12 };
  const theirs = { id: 'theirs', seq: 11 };
  assert.deepEqual(mergeBySeq([{ id: 'a', seq: 5 }, mine], [theirs, mine]).map((m) => m.id), ['a', 'theirs', 'mine']);
  const same = [mine];
  assert.equal(mergeBySeq(same, [mine]), same);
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

test('declining takes a real reason', () => {
  assert.equal(canDecline('   too dear '), false);
  assert.equal(canDecline('Not needed now'), true);
});

test('a further revision: what is left, and where it stands', () => {
  assert.equal(revisionsLeftText(1, 2), '1 of 2 free revisions left.');
  assert.match(revisionsLeftText(0, 2), /used your 2 free revisions/);
  assert.match(furtherRevisionText(undefined), /free or send you a price/);
  assert.match(furtherRevisionText('quoted'), /accept and pay/);
  assert.match(furtherRevisionText('declined'), /declined the price/);
  assert.equal(revisionStatusText('extra_requested').label, 'Awaiting lawyer');
});
