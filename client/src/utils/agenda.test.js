import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByDay } from './agenda.js';

const days = [new Date('2026-12-07T00:00:00Z'), new Date('2026-12-08T00:00:00Z')];
const task = (title, extra) => ({ title, date: '2026-12-07T00:00:00.000Z', ...extra });
const titles = (list) => list.map((t) => t.title);

test('groupByDay separa dia todo, ToDos e tarefas com horario, em ordem', () => {
  const map = groupByDay(
    [
      task('tarde', { startTime: '14:00' }),
      task('cedo', { startTime: '08:00' }),
      task('todo novo', { isTodo: true, createdAt: '2026-12-02' }),
      task('todo velho', { isTodo: true, createdAt: '2026-12-01' }),
      task('sem hora'),
      task('dia todo', { allDay: true, startTime: '09:00' }),
      task('meta', { isGoal: true }),
      task('fora', { date: '2026-12-20T00:00:00.000Z' }),
    ],
    days
  );

  assert.deepEqual(titles(map['2026-12-07'].timed), ['cedo', 'tarde']);
  assert.deepEqual(titles(map['2026-12-07'].todos), ['todo velho', 'todo novo']);
  assert.deepEqual(titles(map['2026-12-07'].allDay), ['sem hora', 'dia todo']);
  assert.deepEqual(map['2026-12-08'], { timed: [], allDay: [], todos: [] });
  assert.deepEqual(Object.keys(map), ['2026-12-07', '2026-12-08']);
});
