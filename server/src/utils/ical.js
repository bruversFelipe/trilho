import ICAL from 'ical.js';
import { addDays, parseDateOnly, toDateOnlyString } from './date.js';

const MAX_STEPS = 20000; // per series
const spFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

// Instant -> { day: "YYYY-MM-DD", time: "HH:mm" } on the Sao Paulo clock.
export function saoPaulo(date) {
  const p = Object.fromEntries(spFormat.formatToParts(date).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

const dayOf = (time) => time.toString().slice(0, 10); // all-day values have no timezone
const keyOf = (time) => (time.isDate ? dayOf(time) : time.toJSDate().toISOString());

// Times with no timezone (or one the file doesn't define) are wall-clock Sao Paulo:
// toJSDate() would read them in the server's zone, which is UTC on Lambda.
function clock(time) {
  if (time.zone !== ICAL.Timezone.localTimezone) return saoPaulo(time.toJSDate());
  const text = time.toString();
  return { day: text.slice(0, 10), time: text.slice(11, 16) };
}

// Day of the original occurrence, not its instant: changing the time of a whole
// series must not look like new events (that would lose what was marked here).
const occurrenceDay = (time) => (time.isDate ? dayOf(time) : clock(time).day);

// One calendar entry -> the item(s) it puts on the Trilho grid.
function toItems(event, externalId, start, end) {
  if (event.component.getFirstPropertyValue('status') === 'CANCELLED') return [];
  const base = {
    externalId,
    title: event.summary?.trim() || '(sem título)',
    description: event.description || '',
  };

  if (start.isDate) {
    const first = parseDateOnly(dayOf(start));
    const after = end ? parseDateOnly(dayOf(end)) : addDays(first, 1); // DTEND is exclusive
    const items = [];
    for (let date = first; date < after || date === first; date = addDays(date, 1)) {
      const id = items.length ? `${externalId}|${toDateOnlyString(date)}` : externalId;
      items.push({ ...base, externalId: id, date, startTime: null, endTime: null, allDay: true });
      if (items.length >= 366) break;
    }
    return items;
  }

  const from = clock(start);
  const to = clock(end || start);
  return [{
    ...base,
    date: parseDateOnly(from.day),
    startTime: from.time,
    endTime: to.day === from.day ? to.time : '23:59',
    allDay: false,
  }];
}

function seriesItems(master, exceptions) {
  return (earliest, limit) => {
    const items = [];
    const iterator = master.iterator();
    for (let step = 0; step < MAX_STEPS; step++) {
      const next = iterator.next();
      if (!next || next.toJSDate() > limit) break;
      if (next.toJSDate() < earliest) continue; // cheap skip: feeds hold years of history
      if (exceptions.has(keyOf(next))) continue; // handled below, wherever it was moved to
      const { startDate, endDate } = master.getOccurrenceDetails(next);
      items.push(...toItems(master, `${master.uid}|${occurrenceDay(next)}`, startDate, endDate));
    }
    return items;
  };
}

/** iCal text -> items between `from` and `to` (UTC-midnight days, inclusive).
 * Throws if the text isn't a calendar, so a broken feed never looks "empty". */
export function parseCalendar(text, { from, to }) {
  const root = new ICAL.Component(ICAL.parse(text));
  if (root.name !== 'vcalendar') throw new Error('Not a VCALENDAR');

  const events = root
    .getAllSubcomponents('vevent')
    .map((component) => new ICAL.Event(component, { exceptions: [] }))
    .filter((event) => event.uid && event.startDate);

  const overrides = new Map(); // uid -> Map(recurrence key -> event)
  for (const event of events) {
    if (!event.recurrenceId) continue;
    if (!overrides.has(event.uid)) overrides.set(event.uid, new Map());
    overrides.get(event.uid).set(keyOf(event.recurrenceId), event);
  }

  const earliest = addDays(from, -32); // margin for long all-day occurrences
  const limit = addDays(to, 2); // margin for timezone offsets
  const items = [];
  for (const event of events) {
    if (event.recurrenceId) {
      const id = `${event.uid}|${occurrenceDay(event.recurrenceId)}`;
      items.push(...toItems(event, id, event.startDate, event.endDate));
    } else if (event.isRecurring()) {
      items.push(...seriesItems(event, overrides.get(event.uid) || new Map())(earliest, limit));
    } else {
      items.push(...toItems(event, event.uid, event.startDate, event.endDate));
    }
  }

  return items.filter((item) => item.date >= from && item.date <= to);
}
