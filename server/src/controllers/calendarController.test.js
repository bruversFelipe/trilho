import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchFeed } from './calendarController.js';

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
