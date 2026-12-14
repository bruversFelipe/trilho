const FIELDS = ['title', 'date', 'startTime', 'endTime', 'allDay']; // owned by the calendar

const same = (a, b) => (a instanceof Date ? a.getTime() === b?.getTime() : a === b);

/** What has to change so the imported tasks match the feed. `existing` = every
 * imported task of the user; `source` identifies the link being synced and
 * `others` the other connected links, which keep the events they own. */
export function planSync({ events, existing, dismissed, source, others = [], from, to }) {
  const skip = new Set(dismissed);
  const byId = new Map(existing.map((task) => [task.externalId, task]));
  const seen = new Set();
  const create = [];
  const update = [];

  for (const event of events) {
    if (seen.has(event.externalId) || skip.has(event.externalId)) continue;
    seen.add(event.externalId);
    const task = byId.get(event.externalId);
    if (!task) {
      create.push(event);
    } else if (others.includes(task.externalSource)) {
      continue; // same meeting in both calendars: one task, one owner
    } else if (task.externalSource !== source || FIELDS.some((key) => !same(event[key], task[key]))) {
      const fields = Object.fromEntries(FIELDS.map((key) => [key, event[key]]));
      update.push({ id: task._id, fields: { ...fields, externalSource: source } });
    }
  }

  const remove = existing
    .filter((t) => t.externalSource === source && !seen.has(t.externalId))
    .filter((t) => t.date && t.date >= from && t.date <= to)
    .map((t) => t._id);

  // A calendar that suddenly has nothing is more likely a provider hiccup than
  // everything being cancelled at once: keep the tasks and report it.
  if (!events.length && remove.length > 1) return { create, update, remove: [], suspicious: true };

  return { create, update, remove };
}

// HTTPS, one of the known hosts and the provider's feed path: the server fetches
// this address, so nothing else gets through.
function isFeedUrl(value, hosts, path) {
  if (typeof value !== 'string') return false;
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === 'https:' && hosts.includes(url.host) && !url.username && !url.password && path.test(url.pathname);
}

export const isGoogleIcalUrl = (value) =>
  isFeedUrl(value, ['calendar.google.com'], /^\/calendar\/ical\/[^/]+\/(private-[^/]+|public)\/basic\.ics$/);

const OUTLOOK_HOSTS = ['outlook.office365.com', 'outlook.office.com', 'outlook.live.com', 'outlook.cloud.microsoft'];

export const isOutlookIcsUrl = (value) => isFeedUrl(value, OUTLOOK_HOSTS, /^\/owa\/calendar\/(?:[^/]+\/)+[^/]+\.ics$/);
