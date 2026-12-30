import assert from 'node:assert/strict';
import { test } from 'node:test';

import { onlineFirst } from './onlineFirst.ts';

const row = (id: string, is_available_now: boolean, rating_avg: number) => ({ id, is_available_now, rating_avg });
// As the API sends them: highest rating first.
const rows = [row('d', false, 5), row('c', true, 4.5), row('a', false, 4), row('b', true, 0)];
const ids = (list: { id: string }[]) => list.map((l) => l.id).join('');

test('online advocates lead, and rating does not decide the order within a group', () => {
  assert.equal(ids(onlineFirst(rows)), 'bcad');
  assert.equal(ids(onlineFirst([...rows].reverse())), 'bcad');
});

test('the input is not reordered in place', () => {
  onlineFirst(rows);
  assert.equal(ids(rows), 'dcab');
});
