import { useMemo } from 'react';
import { addDays, dateKey, getDays, isToday, WEEKDAY_LABELS } from '../utils/date.js';
import { useTasksForRange } from '../hooks/useTasksForRange.js';
import { groupByDay } from '../utils/agenda.js';
import NotesIcon from './NotesIcon.jsx';
import TodoQuickAdd from './TodoQuickAdd.jsx';

const monthLabel = (day) => day.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '');

/** One week of the mobile "Lista" layout: days stacked, every item full width.
 * No drag and drop here - the date is changed in the task modal. */
export default function ListView({ weekStart, refreshKey, onEditTask, onToggleComplete, onAddTodo }) {
  const { tasks } = useTasksForRange(weekStart, addDays(weekStart, 6), refreshKey);
  const days = useMemo(() => getDays(weekStart, 7), [weekStart]);
  const byDay = useMemo(() => groupByDay(tasks, days), [tasks, days]);

  function renderItem(task) {
    const isTodo = task.isTodo;
    const base = isTodo ? 'todo' : 'chip';
    const style = isTodo
      ? task.category
        ? { '--todo-color': task.categoryColor }
        : undefined
      : { '--chip-color': task.categoryColor };

    return (
      <li
        key={task.occurrenceId}
        className={`${isTodo ? 'todo-item' : 'chip'}${task.completed ? ' is-done' : ''}`}
        style={style}
      >
        <button
          type="button"
          className={`${base}-check`}
          onClick={() => onToggleComplete(task)}
          aria-label={task.completed ? 'Marcar como nao concluida' : 'Marcar como concluida'}
        >
          {task.completed ? '✓' : ''}
        </button>
        <button type="button" className={`${base}-body`} onClick={() => onEditTask(task)}>
          {!isTodo && !task.allDay && task.startTime && <span className="agenda-time">{task.startTime}</span>}
          <span className={`${base}-title`}>{task.title}</span>
          {task.description && <NotesIcon className="notes-icon" />}
        </button>
      </li>
    );
  }

  return (
    <section className="agenda">
      {days.map((day) => {
        const key = dateKey(day);
        const { allDay, todos, timed } = byDay[key];
        return (
          <div key={key} className={`agenda-day${isToday(day) ? ' is-today' : ''}`} data-day={key}>
            <h2 className="agenda-date">
              {WEEKDAY_LABELS[day.getUTCDay()]}, {day.getUTCDate()} {monthLabel(day)}
              {isToday(day) && <span className="agenda-today">Hoje</span>}
            </h2>
            <ul className="agenda-items">{[...allDay, ...todos, ...timed].map(renderItem)}</ul>
            {onAddTodo && <TodoQuickAdd onAdd={(title) => onAddTodo(day, title)} />}
          </div>
        );
      })}
    </section>
  );
}
