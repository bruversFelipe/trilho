import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isGoogleIcalUrl, planSync } from './calendarSync.js';

const d = (s) => new Date(`${s}T00:00:00Z`);
const event = (extra) => ({
  externalId: 'a', title: 'Dentista', description: 'x', date: d('2026-12-10'),
  startTime: '09:00', endTime: '10:00', allDay: false, ...extra,
});
const task = (extra) => ({ _id: 't1', externalSource: 's', ...event(), ...extra });
const plan = (input) =>
  planSync({ events: [], existing: [], dismissed: [], source: 's', from: d('2026-12-01'), to: d('2027-03-07'), ...input });
const none = { create: [], update: [], remove: [] };

test('creates new events and skips dismissed ones', () => {
  assert.deepEqual(plan({ events: [event()] }).create, [event()]);
  assert.deepEqual(plan({ events: [event()], dismissed: ['a'] }), none);
});

test('unchanged event does nothing', () => {
  assert.deepEqual(plan({ events: [event()], existing: [task()] }), none);
});

test('changes only touch the fields that belong to Google', () => {
  const { update } = plan({ events: [event({ title: 'Novo', description: 'outra' })], existing: [task()] });
  assert.equal(update[0].id, 't1');
  assert.deepEqual(Object.keys(update[0].fields).sort(), ['allDay', 'date', 'endTime', 'externalSource', 'startTime', 'title']);
  assert.equal(update[0].fields.title, 'Novo');
});

test('removes what disappeared from the same feed inside the window', () => {
  assert.deepEqual(plan({ existing: [task()] }).remove, ['t1']);
});

test('keeps past tasks and tasks from another calendar', () => {
  assert.deepEqual(plan({ existing: [task({ date: d('2026-11-01') })] }), none);
  assert.deepEqual(plan({ existing: [task({ externalSource: 'old' })] }), none);
});

test('accepts only Google iCal links', () => {
  const path = '/calendar/ical/a%40b.com/private-abc/basic.ics';
  assert.equal(isGoogleIcalUrl(`https://calendar.google.com${path}`), true);
  for (const bad of [
    `http://calendar.google.com${path}`,
    `https://calendar.google.com.evil.com${path}`,
    `https://evil.com${path}`,
    `https://user@calendar.google.com${path}`,
    `https://calendar.google.com:8443${path}`,
    'https://calendar.google.com/calendar/embed?src=a',
    null,
  ]) assert.equal(isGoogleIcalUrl(bad), false, String(bad));
});

test('an empty feed does not wipe the imported tasks', () => {
  const existing = [task(), task({ _id: 't2', externalId: 'b' })];
  assert.deepEqual(plan({ existing }), { ...none, suspicious: true });
});
