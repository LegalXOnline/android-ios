import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canCancel,
  newRequestId,
  orderStep,
  rupees,
  statusText,
  tagText,
  titleFromSlug,
  withLawyerPrice,
} from './orderText.ts';

test('money is shown from paise without losing any', () => {
  assert.equal(rupees(20000), '₹200');
  assert.equal(rupees(20050), '₹200.50');
  assert.equal(rupees(null), '—');
});

test('an open offer reads differently from a fresh order', () => {
  assert.equal(statusText('new', true).label, 'Finding a lawyer');
  assert.equal(statusText('new', false).label, 'Waiting for lawyer');
});

test('cancel is offered only before acceptance', () => {
  assert.equal(canCancel('new'), true);
  assert.equal(canCancel('accepted'), false);
});

test('request ids are uuid v4 and differ', () => {
  const v4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const a = newRequestId();
  assert.match(a, v4);
  assert.notEqual(a, newRequestId());
});

test('the catalogue never shows the old package price', () => {
  const base = { priceLine: '₹999', priceNumeric: 999 };
  assert.equal(withLawyerPrice({ ...base, fromPriceRupees: 200 }).priceLine, 'From ₹200');
  assert.equal(withLawyerPrice({ ...base, fromPriceRupees: null, lawyerCount: 0 }).priceLine, 'No lawyer yet');
  assert.equal(withLawyerPrice(base).priceLine, 'See lawyer prices');
});

test('names keep their acronyms and tags do not shout', () => {
  assert.equal(titleFromSlug('gst-registration'), 'GST Registration');
  assert.equal(titleFromSlug('rent-agreement'), 'Rent Agreement');
  assert.equal(tagText('LEGAL SERVICE'), 'Legal service');
});

test('a cancelled order is not shown part way along the path', () => {
  assert.equal(orderStep('awaiting_client'), 2);
  assert.equal(orderStep('completed'), 4);
  assert.equal(orderStep('refunded'), null);
});
