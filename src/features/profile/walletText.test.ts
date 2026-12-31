import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bucketLine, customTopUp, refundSplitLine } from './walletText.ts';

const none = { paise: 0, expiresAt: null };

test('the three buckets on one line, each credit with its date', () => {
  assert.equal(
    bucketLine({
      purchasedPaise: 50_000,
      welcome: { paise: 10_000, expiresAt: '2027-03-31T06:00:00Z' },
      bonus: { paise: 2_550, expiresAt: '2027-01-30T06:00:00Z', lastExpiresAt: '2027-01-30T08:00:00Z' },
    }),
    'Purchased ₹500 · Welcome ₹100 (expires 31 Mar) · Bonus ₹25.50 (expires 30 Jan)',
  );
});

test('an empty bucket is not mentioned, and mixed dates say so', () => {
  assert.equal(bucketLine({ purchasedPaise: 700, welcome: none, bonus: none }), 'Purchased ₹7');
  assert.equal(bucketLine({ purchasedPaise: 0, welcome: none, bonus: none }), '');
  assert.equal(
    bucketLine({ purchasedPaise: 0, welcome: none, bonus: { paise: 100, expiresAt: '2027-01-10T06:00:00Z', lastExpiresAt: '2027-01-30T06:00:00Z' } }),
    'Bonus ₹1 (expires from 10 Jan)',
  );
});

test('the date is the one in India', () => {
  const b = { purchasedPaise: 0, bonus: none, welcome: { paise: 100, expiresAt: '2027-03-30T20:00:00Z' } };
  assert.equal(bucketLine(b), 'Welcome ₹1 (expires 31 Mar)');
});

test('a refund to more than one bucket is explained; a plain one is not', () => {
  const p = { amountPaise: 20_000, canChooseBank: false, purchasedPaise: 5_000, bonusPaise: 5_000, welcomePaise: 10_000 };
  assert.match(refundSplitLine(p)!, /₹50 purchased, ₹50 bonus, ₹100 welcome credit/);
  assert.equal(refundSplitLine({ ...p, purchasedPaise: 20_000, bonusPaise: 0, welcomePaise: 0 }), null);
});

test('a typed amount is a whole ₹100 to ₹1,00,000', () => {
  assert.deepEqual(customTopUp(' 100 '), { rupees: 100 });
  assert.deepEqual(customTopUp('100000'), { rupees: 100_000 });
  for (const bad of ['', '99', '100001', '1e3', '150.5', '-200']) assert.ok('error' in customTopUp(bad), bad);
});
