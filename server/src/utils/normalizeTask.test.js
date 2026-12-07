import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTask } from './normalizeTask.js';

test('backlog item loses its time', () => {
  const t = normalizeTask({ date: null, startTime: '09:00', endTime: '10:00' });
  assert.deepEqual([t.startTime, t.endTime, t.allDay], [null, null, true]);
});

test('year goal is pinned to January 1st', () => {
  const t = normalizeTask({ date: new Date('2026-05-09T00:00:00Z'), isGoal: true, goalPeriod: 'year' });
  assert.equal(t.date.toISOString(), '2026-01-01T00:00:00.000Z');
});
