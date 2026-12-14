import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { fetchFeed, removeCalendar, syncUser } from './calendarController.js';

const URL_ = 'https://calendar.google.com/calendar/ical/a/private-secret/basic.ics';
const rejectsWithoutLeaking = (fetchImpl) =>
  assert.rejects(fetchFeed(URL_, fetchImpl), (err) => {
    assert.equal(err.message, 'Não foi possível ler a agenda');
    assert.equal(err.cause, undefined);
    return true;
  });

test('returns the feed text and refuses redirects', async () => {
  let options;
  const text = await fetchFeed(URL_, async (url, o) => {
    options = o;
    return new Response('BEGIN:VCALENDAR');
  });
  assert.equal(text, 'BEGIN:VCALENDAR');
  assert.equal(options.redirect, 'error');
});

test('failures never carry the secret link', async () => {
  await rejectsWithoutLeaking(async () => { throw new Error(`failed ${URL_}`); });
  await rejectsWithoutLeaking(async () => new Response('no', { status: 404 }));
  await rejectsWithoutLeaking(async () => new Response('x'.repeat(6 * 1024 * 1024)));
});

test('one calendar failing does not stop the other', async () => {
  const user = {
    gcal: { url: 'https://calendar.google.com/x', dismissed: [] },
    outlook: { url: 'https://outlook.office365.com/x' },
  };
  const errors = [];
  let created = [];
  mock.method(User, 'findOneAndUpdate', async () => user);
  mock.method(User, 'updateOne', async (_filter, update) => errors.push(update));
  mock.method(Task, 'find', async () => []);
  mock.method(Task, 'insertMany', async (docs) => { created = docs; });

  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10).replaceAll('-', '');
  const feed = `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:o1\r\nSUMMARY:Daily\r\nDTSTART:${tomorrow}T130000Z\r\nEND:VEVENT\r\nEND:VCALENDAR`;
  const changed = await syncUser('u1', async (url) =>
    url.includes('google') ? new Response('no', { status: 500 }) : new Response(feed));

  assert.equal(changed, true);
  assert.deepEqual(created.map((t) => t.title), ['Daily']);
  assert.deepEqual(errors, [
    { 'gcal.lastError': 'Não foi possível ler a agenda' },
    { 'outlook.lastError': null },
  ]);
  mock.restoreAll();
});

test('disconnecting one calendar leaves the other', async () => {
  let update;
  mock.method(User, 'updateOne', async (_filter, u) => { update = u; });
  const res = { status() { return this; }, send() {} };
  await removeCalendar({ userId: 'u1', params: { provider: 'outlook' } }, res);
  assert.deepEqual(Object.keys(update).sort(), ['outlook.lastError', 'outlook.lastSyncAt', 'outlook.url']);
  mock.restoreAll();
});

test('unknown provider is a 404 and writes nothing', async () => {
  const update = mock.method(User, 'updateOne', async () => {});
  let code;
  const res = { status(c) { code = c; return this; }, json() {}, send() {} };
  await removeCalendar({ userId: 'u1', params: { provider: 'toString' } }, res);
  assert.equal(code, 404);
  assert.equal(update.mock.callCount(), 0);
  mock.restoreAll();
});

test('drops the byte-order mark that would make the feed unreadable', async () => {
  const text = await fetchFeed(URL_, async () => new Response('\uFEFFBEGIN:VCALENDAR'));
  assert.equal(text, 'BEGIN:VCALENDAR');
});
