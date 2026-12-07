import { dateKey, timeToMinutes } from './date.js';

/** Splits the tasks of `days` into what each day shows: all-day chips, ToDos (by
 * creation) and timed tasks (by start). Goals live in the goals panel, not here. */
export function groupByDay(tasks, days) {
  const map = {};
  for (const day of days) map[dateKey(day)] = { timed: [], allDay: [], todos: [] };

  for (const task of tasks) {
    if (task.isGoal) continue;
    const day = map[dateKey(task.date)];
    if (!day) continue;
    if (task.isTodo) day.todos.push(task);
    else if (task.allDay || !task.startTime) day.allDay.push(task);
    else day.timed.push(task);
  }
  for (const day of Object.values(map)) {
    day.todos.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    day.timed.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }
  return map;
}
