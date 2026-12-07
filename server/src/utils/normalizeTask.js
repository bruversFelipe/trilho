// Turns recurrence off but keeps excludedDates (past detached occurrences).
export function disableRecurrence(task) {
  task.recurrence = {
    enabled: false,
    daysOfWeek: [],
    endDate: null,
    excludedDates: task.recurrence?.excludedDates || [],
  };
}

// A backlog item ("pendencia") has no day yet, so it can't have a time, repeat,
// be a ToDo or be a goal. Works on both a plain object (before create) and a
// Mongoose document (before save), like normalizeTodo.
function normalizeBacklog(task) {
  if (task.date) return task;
  task.date = null;
  task.allDay = true;
  task.startTime = null;
  task.endTime = null;
  task.isGoal = false;
  task.isTodo = false;
  task.goalPeriod = 'week';
  task.scheduledFromBacklog = false;
  disableRecurrence(task);
  return task;
}

// A ToDo is always a one-off, time-less note on a day - enforce that here so no
// client payload can turn one into a timed, recurring or goal task. Works on both
// a plain object (before create) and a Mongoose document (before save).
function normalizeTodo(task) {
  if (!task.isTodo) return task;
  task.allDay = true;
  task.startTime = null;
  task.endTime = null;
  task.isGoal = false;
  disableRecurrence(task);
  return task;
}

// A year goal lives on Jan 1 UTC of its year, all day, never repeats.
// Anything that isn't a goal is a 'week' period (the default) so the field
// can't leak into regular tasks.
function normalizeGoal(task) {
  if (!task.isGoal) task.goalPeriod = 'week';
  if (task.goalPeriod !== 'year') return task;
  task.date = new Date(Date.UTC(new Date(task.date).getUTCFullYear(), 0, 1));
  task.allDay = true;
  task.startTime = null;
  task.endTime = null;
  task.isTodo = false;
  disableRecurrence(task);
  return task;
}

// Every path that creates/saves a Task goes through here. Goals and recurring
// tasks can't be linked to a year goal nor sit in "Ficou pra tras".
export function normalizeTask(task) {
  normalizeBacklog(task);
  normalizeTodo(task);
  normalizeGoal(task);
  if (task.isGoal || task.recurrence?.enabled) {
    task.scheduledFromBacklog = false;
    task.goalId = null;
  }
  return task;
}
