import { createHash } from 'node:crypto';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { parseCalendar, saoPaulo } from '../utils/ical.js';
import { isGoogleIcalUrl, isOutlookIcsUrl, planSync } from '../utils/calendarSync.js';
import { disableRecurrence, normalizeTask } from '../utils/normalizeTask.js';
import { addDays, parseDateOnly } from '../utils/date.js';

const SYNC_INTERVAL_MS = 15 * 60 * 1000;
const MAX_BYTES = 5 * 1024 * 1024;
const READ_ERROR = 'Não foi possível ler a agenda';

// Where each provider's link lives in `User`. The dismissed list is shared and
// stays in `gcal`, where it already was.
const PROVIDERS = {
  google: { field: 'gcal', isValid: isGoogleIcalUrl },
  outlook: { field: 'outlook', isValid: isOutlookIcsUrl },
};
const findProvider = (name) => (Object.hasOwn(PROVIDERS, name) ? PROVIDERS[name] : null);
const notFound = (res) => res.status(404).json({ error: 'Agenda desconhecida' });
const hash = (url) => createHash('sha256').update(url).digest('hex');

// The link is a secret: the original error is dropped on purpose, it may contain it.
export async function fetchFeed(url, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error();
    const chunks = [];
    let size = 0;
    for await (const chunk of res.body) {
      size += chunk.length;
      if (size > MAX_BYTES) throw new Error();
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8').replace(/^\uFEFF/, '');
  } catch {
    throw new Error(READ_ERROR);
  }
}

// 7 days back to 90 days ahead of today in Sao Paulo.
function syncWindow() {
  const today = parseDateOnly(saoPaulo(new Date()).day);
  return { from: addDays(today, -7), to: addDays(today, 90) };
}

const status = (user) =>
  Object.fromEntries(
    Object.entries(PROVIDERS).map(([name, { field }]) => [
      name,
      {
        connected: !!user?.[field]?.url,
        lastSyncAt: user?.[field]?.lastSyncAt ?? null,
        lastError: user?.[field]?.lastError ?? null,
      },
    ])
  );

export async function getCalendar(req, res) {
  res.json(status(await User.findById(req.userId)));
}

export async function saveCalendar(req, res) {
  const provider = findProvider(req.params.provider);
  if (!provider) return notFound(res);
  const { field, isValid } = provider;
  const url = typeof req.body.url === 'string' ? req.body.url.trim() : '';
  if (!isValid(url)) return res.status(400).json({ error: 'Link inválido' });
  try {
    parseCalendar(await fetchFeed(url), syncWindow());
  } catch {
    return res.status(400).json({ error: READ_ERROR });
  }
  const user = await User.findByIdAndUpdate(
    req.userId,
    { [`${field}.url`]: url, [`${field}.lastSyncAt`]: null, [`${field}.lastError`]: null },
    { new: true }
  );
  res.json(status(user));
}

// Imported tasks and the dismissed list stay.
export async function removeCalendar(req, res) {
  const provider = findProvider(req.params.provider);
  if (!provider) return notFound(res);
  const { field } = provider;
  await User.updateOne(
    { _id: req.userId },
    { [`${field}.url`]: null, [`${field}.lastSyncAt`]: null, [`${field}.lastError`]: null }
  );
  res.status(204).send();
}

async function syncProvider(userId, { field }, fetchImpl) {
  // Atomic claim: only one request per interval gets to sync.
  const user = await User.findOneAndUpdate(
    {
      _id: userId,
      [`${field}.url`]: { $type: 'string' },
      $or: [
        { [`${field}.lastSyncAt`]: null },
        { [`${field}.lastSyncAt`]: { $lt: new Date(Date.now() - SYNC_INTERVAL_MS) } },
      ],
    },
    { [`${field}.lastSyncAt`]: new Date() },
    { new: true }
  );
  if (!user) return false;

  const window = syncWindow();
  let events;
  try {
    events = parseCalendar(await fetchFeed(user[field].url, fetchImpl), window);
  } catch {
    // Nothing is written to tasks when the feed can't be read.
    await User.updateOne({ _id: userId }, { [`${field}.lastError`]: READ_ERROR });
    return false;
  }

  const existing = await Task.find({ userId, externalId: { $type: 'string' } });
  const source = hash(user[field].url);
  const others = Object.values(PROVIDERS)
    .filter((p) => p.field !== field && user[p.field]?.url)
    .map((p) => hash(user[p.field].url));
  const { create, update, remove, suspicious } = planSync({
    events,
    existing,
    dismissed: user.gcal.dismissed,
    source,
    others,
    ...window,
  });

  if (create.length) {
    const docs = create.map((event) => normalizeTask({ ...event, userId, externalSource: source }));
    try {
      await Task.insertMany(docs, { ordered: false });
    } catch (err) {
      const errors = err.writeErrors ?? [err];
      if (!errors.every((e) => (e.code ?? e.err?.code) === 11000)) throw err;
    }
  }

  const byId = new Map(existing.map((task) => [String(task._id), task]));
  const changedTasks = update.map(({ id, fields }) => {
    const task = byId.get(String(id));
    Object.assign(task, fields, { isGoal: false, isTodo: false });
    disableRecurrence(task);
    return normalizeTask(task);
  });
  if (changedTasks.length) await Task.bulkSave(changedTasks); // one round trip

  if (remove.length) await Task.deleteMany({ _id: { $in: remove }, userId });

  const lastError = suspicious ? 'A agenda veio vazia; as tarefas importadas foram mantidas' : null;
  await User.updateOne({ _id: userId }, { [`${field}.lastError`]: lastError });
  return create.length + update.length + remove.length > 0;
}

// One after the other on purpose: the second calendar has to see what the first
// one created.
export async function syncUser(userId, fetchImpl) {
  let changed = false;
  for (const provider of Object.values(PROVIDERS)) {
    if (await syncProvider(userId, provider, fetchImpl)) changed = true;
  }
  return changed;
}

export async function syncCalendar(req, res) {
  res.json({ changed: await syncUser(req.userId) });
}
