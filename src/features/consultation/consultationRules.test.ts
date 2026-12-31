import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  attachmentConsultationId,
  affordableMinutes,
  billedSeconds,
  chargeRupees,
  isConsultationOver,
  needsTopUp,
  nextRenewMs,
  topUpMessage,
} from './consultationRules.ts';

test('the platform fee comes out of the coins, never out of welcome credit alone', () => {
  const at20 = { feePerMinute: 20, platformFeePaise: 700 };
  assert.equal(affordableMinutes({ ...at20, creditPaise: 10_000, walletPaise: 0 }), 5);
  assert.equal(affordableMinutes({ ...at20, creditPaise: 0, walletPaise: 2_600 }), 0);
  assert.equal(affordableMinutes({ ...at20, creditPaise: 0, walletPaise: 2_700 }), 1);
  assert.equal(affordableMinutes({ ...at20, creditPaise: 1_000, walletPaise: 3_700 }), 2);
});

// ── Whole minutes, with ten seconds' grace ──────────────────────────────────

test('a minute is billed once ten seconds of it have passed', () => {
  for (const [seconds, minutes] of [[1, 1], [9, 1], [60, 1], [70, 1], [71, 2], [130, 2], [131, 3]] as const) {
    assert.equal(chargeRupees(seconds, 20), minutes * 20, `${seconds} seconds`);
  }
});

test('nothing is owed before the clock starts or without a rate', () => {
  assert.equal(chargeRupees(0, 20), 0);
  assert.equal(chargeRupees(90, 0), 0);
});

test('time past what was paid for is not billed', () => {
  assert.equal(billedSeconds(200, 2), 120);
  assert.equal(billedSeconds(90, 2), 90);
  assert.equal(chargeRupees(billedSeconds(200, 2), 20), 40);
});

test('an unknown hold does not cap the clock', () => {
  assert.equal(billedSeconds(200, null), 200);
  assert.equal(billedSeconds(200, undefined), 200);
});

// ── BUG-033 ─────────────────────────────────────────────────────────────────

test('a file is asked for under the consultation it was sent in', () => {
  assert.equal(attachmentConsultationId({ consultation_id: 'first' }, 'second'), 'first');
});

test('a message just sent carries no consultation id, so it is this one', () => {
  assert.equal(attachmentConsultationId({}, 'second'), 'second');
  assert.equal(attachmentConsultationId({ consultation_id: null }, 'second'), 'second');
});

// ── BUG-034 ─────────────────────────────────────────────────────────────────

test('running out of paid time does not close the room', () => {
  assert.equal(isConsultationOver({ status: 'in_progress', endedAt: null }), false);
});

test('only the server closing it does', () => {
  assert.equal(isConsultationOver({ status: 'completed', endedAt: null }), true);
  assert.equal(isConsultationOver({ status: 'cancelled', endedAt: null }), true);
  assert.equal(isConsultationOver({ status: 'in_progress', endedAt: '2026-12-30T10:00:00Z' }), true);
});

test('a top-up is offered when low, still offered at zero, and gone once over', () => {
  assert.equal(needsTopUp({ lowBalance: false, exhausted: false, over: false }), false);
  assert.equal(needsTopUp({ lowBalance: true, exhausted: false, over: false }), true);
  assert.equal(needsTopUp({ lowBalance: false, exhausted: true, over: false }), true);
  assert.equal(needsTopUp({ lowBalance: false, exhausted: true, over: true }), false);
});

test('the grace message counts down, and never promises time that is gone', () => {
  assert.match(topUpMessage({ exhausted: true, secondsRemaining: 0, graceSeconds: 120 }), /within 2:00/);
  assert.match(topUpMessage({ exhausted: true, secondsRemaining: 0, graceSeconds: 65 }), /within 1:05/);
  assert.match(topUpMessage({ exhausted: true, secondsRemaining: 0, graceSeconds: 0 }), /now/);
  // An answer without the figure: the server's rule is two minutes.
  assert.match(topUpMessage({ exhausted: true, secondsRemaining: 0, graceSeconds: null }), /within 2 minutes/);
  assert.match(topUpMessage({ exhausted: false, secondsRemaining: 45, graceSeconds: null }), /1 min of credit left/);
});

test('the call checks its balance as the money ends, not up to 30 seconds later', () => {
  assert.equal(nextRenewMs(600), 30_000);
  assert.equal(nextRenewMs(100), 5_000);
  assert.equal(nextRenewMs(3), 4_000);
  assert.equal(nextRenewMs(0), 1_000);
  assert.equal(nextRenewMs(null), 30_000);
  // Lands before a low-balance window begins rather than sailing past it.
  assert.equal(nextRenewMs(130), 10_000);
});
