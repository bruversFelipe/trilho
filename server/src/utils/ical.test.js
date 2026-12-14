import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCalendar } from './ical.js';

const window = { from: new Date('2026-12-01T00:00:00Z'), to: new Date('2027-03-07T00:00:00Z') };
const vevent = (...lines) => ['BEGIN:VEVENT', 'UID:u', ...lines, 'END:VEVENT'].join('\r\n');
const cal = (...events) => ['BEGIN:VCALENDAR', 'VERSION:2.0', ...events, 'END:VCALENDAR'].join('\r\n');
const parse = (...events) => parseCalendar(cal(...events), window);
const day = (e) => e.date.toISOString().slice(0, 10);
const weekly = (...extra) =>
  vevent('SUMMARY:Aula', 'DTSTART:20261208T130000Z', 'DTEND:20261208T140000Z', 'RRULE:FREQ=WEEKLY;COUNT=3', ...extra);

test('converts to Sao Paulo time without shifting the day', () => {
  const [e] = parse(vevent('SUMMARY:Jantar', 'DTSTART:20261211T010000Z', 'DTEND:20261211T020000Z'));
  assert.deepEqual(
    [e.externalId, e.title, day(e), e.startTime, e.endTime, e.allDay],
    ['u', 'Jantar', '2026-12-10', '22:00', '23:00', false]
  );
});

test('multi-day all-day event becomes one item per day', () => {
  const events = parse(vevent('DTSTART;VALUE=DATE:20261214', 'DTEND;VALUE=DATE:20261217'));
  assert.deepEqual(events.map(day), ['2026-12-14', '2026-12-15', '2026-12-16']);
  assert.deepEqual(events.map((e) => e.externalId), ['u', 'u|2026-12-15', 'u|2026-12-16']);
  assert.ok(events.every((e) => e.allDay && e.startTime === null && e.endTime === null));
  assert.equal(events[0].title, '(sem título)');
});

test('event crossing midnight ends at 23:59 on the start day', () => {
  const events = parse(vevent('DTSTART:20261211T020000Z', 'DTEND:20261211T040000Z'));
  assert.deepEqual(events.map((e) => [day(e), e.startTime, e.endTime]), [['2026-12-10', '23:00', '23:59']]);
});

test('series honours EXDATE and gives each occurrence its own id', () => {
  const events = parse(weekly('EXDATE:20261215T130000Z'));
  assert.deepEqual(events.map(day), ['2026-12-08', '2026-12-22']);
  assert.equal(new Set(events.map((e) => e.externalId)).size, 2);
});

test('moved occurrence shows only on the new day, with the same id', () => {
  const original = parse(weekly())[1];
  const events = parse(
    weekly(),
    vevent('SUMMARY:Aula', 'RECURRENCE-ID:20261215T130000Z', 'DTSTART:20261217T130000Z', 'DTEND:20261217T140000Z')
  );
  assert.deepEqual(events.map(day).sort(), ['2026-12-08', '2026-12-17', '2026-12-22']);
  assert.equal(events.find((e) => day(e) === '2026-12-17').externalId, original.externalId);
});

test('cancelled occurrence is left out', () => {
  const events = parse(
    weekly(),
    vevent('RECURRENCE-ID:20261215T130000Z', 'DTSTART:20261215T130000Z', 'STATUS:CANCELLED')
  );
  assert.deepEqual(events.map(day), ['2026-12-08', '2026-12-22']);
});

test('old endless series only yields the window', () => {
  const events = parse(vevent('DTSTART:20200106T120000Z', 'DTEND:20200106T130000Z', 'RRULE:FREQ=WEEKLY'));
  assert.equal(day(events[0]), '2026-12-07');
  assert.equal(day(events.at(-1)), '2027-03-01');
});

test('events outside the window are ignored', () => {
  assert.deepEqual(parse(vevent('DTSTART:20250101T120000Z', 'DTEND:20250101T130000Z')), []);
});

test('uses the VTIMEZONE of the file', () => {
  const tz = [
    'BEGIN:VTIMEZONE', 'TZID:Europe/Lisbon', 'BEGIN:STANDARD', 'DTSTART:19701025T020000',
    'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0000', 'END:STANDARD', 'END:VTIMEZONE',
  ].join('\r\n');
  const [e] = parse(tz, vevent('DTSTART;TZID=Europe/Lisbon:20261210T150000', 'DTEND;TZID=Europe/Lisbon:20261210T160000'));
  assert.deepEqual([e.startTime, e.endTime], ['12:00', '13:00']);
});

test('rejects text that is not a calendar', () => {
  assert.throws(() => parseCalendar('<html>erro</html>', window));
});

test('changing the time of a whole series keeps the occurrence ids', () => {
  const at = (hour) =>
    parse(vevent(`DTSTART:20261208T${hour}0000Z`, 'RRULE:FREQ=WEEKLY;COUNT=2')).map((e) => e.externalId);
  assert.deepEqual(at('14'), at('13'));
});

test('times without a known timezone are read as Sao Paulo, whatever the server zone', () => {
  for (const start of ['DTSTART:20261210T220000', 'DTSTART;TZID=Foo/Bar:20261210T220000']) {
    const [e] = parse(vevent(start));
    assert.deepEqual([day(e), e.startTime], ['2026-12-10', '22:00']);
  }
});

test('occurrences long before the window are not expanded', () => {
  let formatted = 0;
  const original = Intl.DateTimeFormat.prototype.formatToParts;
  Intl.DateTimeFormat.prototype.formatToParts = function (...args) {
    formatted++;
    return original.apply(this, args);
  };
  try {
    parse(vevent('DTSTART:20160101T120000Z', 'RRULE:FREQ=DAILY'));
  } finally {
    Intl.DateTimeFormat.prototype.formatToParts = original;
  }
  assert.ok(formatted < 500, `formatted ${formatted} times`);
});

test('reads Outlook time zones named the Windows way', () => {
  const zone = 'Pacific Standard Time'; // -0800 here, unlike the Sao Paulo fallback
  const tz = [
    'BEGIN:VTIMEZONE', `TZID:${zone}`, 'BEGIN:STANDARD', 'DTSTART:16010101T000000',
    'TZOFFSETFROM:-0800', 'TZOFFSETTO:-0800', 'END:STANDARD', 'END:VTIMEZONE',
  ].join('\r\n');
  const [e] = parse(tz, vevent(`DTSTART;TZID=${zone}:20261210T150000`, `DTEND;TZID=${zone}:20261210T160000`));
  assert.deepEqual([day(e), e.startTime, e.endTime], ['2026-12-10', '20:00', '21:00']);
});
