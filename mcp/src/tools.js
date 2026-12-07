// Regras das ferramentas, sem nada de MCP: recebem o cliente da API e devolvem texto.
// Datas sao sempre "YYYY-MM-DD", tratadas em UTC (ver CLAUDE.md na raiz).

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];

/** "Hoje" pelo relogio local do usuario - unico lugar que le a hora local. */
export function localToday(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const toDate = (key) => new Date(`${key}T00:00:00.000Z`);
const toKey = (date) => new Date(date).toISOString().slice(0, 10);
const addDays = (key, days) => toKey(toDate(key).getTime() + days * 86400000);
const startOfWeek = (key) => addDays(key, -toDate(key).getUTCDay());
const label = (key) => `${WEEKDAYS[toDate(key).getUTCDay()]} ${key}`;

function checkDate(value) {
  const ok =
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(toDate(value).getTime()) &&
    toKey(toDate(value)) === value;
  if (!ok) throw new Error(`Data invalida: "${value}". Use YYYY-MM-DD.`);
  return value;
}

function checkTime(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Error(`Horario invalido: "${value}". Use HH:mm.`);
  return value;
}

function checkId(value) {
  if (!/^[0-9a-f]{24}$/i.test(value)) throw new Error(`id invalido: "${value}". Use o id mostrado nas listagens.`);
  return value;
}

function oneHourLater(time) {
  const [h, m] = time.split(':').map(Number);
  return h >= 23 ? '23:59' : `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function line(task, note = '') {
  const time = task.startTime ? `${task.startTime}${task.endTime ? `-${task.endTime}` : ''} ` : '';
  const tags = [task.isTodo && 'todo', task.category, task.recurrence?.enabled && 'recorrente'].filter(Boolean);
  return `[${task.completed ? 'x' : ' '}] ${time}${task.title}${note}${tags.length ? ` (${tags.join(', ')})` : ''} - id ${task._id}`;
}

const byTime = (a, b) => (a.startTime || '').localeCompare(b.startTime || '');
const list = (items, empty) => (items.length ? items.join('\n') : empty);

export function createTools(api, today = localToday) {
  return {
    async ver_dia({ data } = {}) {
      const day = checkDate(data ?? today());
      const tasks = await api('GET', `/tasks?start=${day}&end=${day}`);
      const items = tasks.filter((t) => !t.isGoal).sort(byTime).map((t) => line(t));
      return `${label(day)}\n${list(items, 'Nada neste dia.')}`;
    },

    async ver_semana({ data } = {}) {
      const start = startOfWeek(checkDate(data ?? today()));
      const end = addDays(start, 6);
      const tasks = await api('GET', `/tasks?start=${start}&end=${end}`);
      const goals = tasks.filter((t) => t.isGoal).map((t) => line(t));
      const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((day) => {
        const items = tasks.filter((t) => !t.isGoal && toKey(t.date) === day).sort(byTime).map((t) => line(t));
        return `${label(day)}\n${list(items, '-')}`;
      });
      return [`Semana de ${start} a ${end}`, `Metas da semana:\n${list(goals, 'Nenhuma.')}`, ...days].join('\n\n');
    },

    async ver_pendencias() {
      const { pending, overdue } = await api('GET', `/tasks/backlog?today=${today()}`);
      const late = overdue.map((t) => `${toKey(t.date)} ${line(t)}`);
      return `Pendencias:\n${list(pending.map((t) => line(t)), 'Nenhuma.')}\n\nFicou pra tras:\n${list(late, 'Nada.')}`;
    },

    async ver_metas_ano({ ano } = {}) {
      const year = ano ?? Number(today().slice(0, 4));
      const goals = await api('GET', `/goals?year=${year}`);
      const items = goals.map((g) => {
        const linked = (g.linkedTasks || []).map((t) => `    ${t.completed ? '[x]' : '[ ]'} ${t.title}`);
        return [line(g, ` (${g.linkedDone}/${g.linkedTotal})`), ...linked].join('\n');
      });
      return `Metas de ${year}\n${list(items, 'Nenhuma.')}`;
    },

    async anotar({ titulo, tipo, data, horario, fim, categoria, meta_ano_id } = {}) {
      if (!titulo?.trim()) throw new Error('Titulo obrigatorio.');
      if (data !== undefined) checkDate(data);
      if (tipo === 'pendencia' && data) throw new Error('Pendencia nao tem data. Use tipo "tarefa" ou "todo".');
      if ((horario || fim) && tipo !== 'tarefa') throw new Error('Horario so vale para o tipo "tarefa".');
      if (fim && !horario) throw new Error('Informe o horario de inicio junto com o fim.');
      if (horario) checkTime(horario);
      if (fim && checkTime(fim) <= horario) throw new Error('O fim precisa ser depois do inicio.');
      if (meta_ano_id) {
        if (tipo.startsWith('meta_')) throw new Error('Uma meta nao pode ser ligada a outra meta.');
        checkId(meta_ano_id);
      }

      const day = data ?? today();
      const shapes = {
        pendencia: () => ({ date: null }),
        tarefa: () =>
          horario
            ? { date: day, startTime: horario, endTime: fim ?? oneHourLater(horario), allDay: false }
            : { date: day, allDay: true },
        todo: () => ({ date: day, allDay: true, isTodo: true }),
        meta_semana: () => ({ date: day, allDay: true, isGoal: true }),
        meta_ano: () => ({ date: `${day.slice(0, 4)}-01-01`, allDay: true, isGoal: true, goalPeriod: 'year' }),
      };
      if (!shapes[tipo]) throw new Error(`Tipo desconhecido: "${tipo}".`);

      const body = { title: titulo.trim(), ...shapes[tipo]() };
      if (categoria) body.category = categoria;
      if (meta_ano_id) body.goalId = meta_ano_id;

      const created = await api('POST', '/tasks', body);
      const when = body.date ? ` em ${body.date}` : ' nas pendencias';
      const time = body.startTime ? ` ${body.startTime}-${body.endTime}` : '';
      return `Anotado (${tipo})${when}: ${body.title}${time} - id ${created?._id}`;
    },

    async mover({ id, de, para } = {}) {
      checkId(id);
      checkDate(de);
      checkDate(para);
      const tasks = await api('GET', `/tasks?start=${de}&end=${de}`);
      const task = tasks.find((t) => t._id === id && !t.isGoal);
      if (!task) throw new Error(`Item nao encontrado em ${de}.`);

      let body = { date: para };
      // Recorrente: a API cria uma avulsa a partir do body e tira o dia da serie.
      if (task.recurrence?.enabled) {
        const keep = ['title', 'description', 'startTime', 'endTime', 'allDay', 'category', 'categoryId', 'completed'];
        const copy = Object.fromEntries(keep.filter((k) => task[k] !== undefined).map((k) => [k, task[k]]));
        body = { scope: 'single', occurrenceDate: de, ...body, ...copy };
      }
      await api('PUT', `/tasks/${id}`, body);
      return `Movido: ${task.title} de ${de} para ${para}`;
    },

    async concluir({ id, data, concluido } = {}) {
      checkId(id);
      const body = { completed: concluido };
      if (data !== undefined) body.date = checkDate(data);
      const task = await api('PATCH', `/tasks/${id}/complete`, body);
      return `${concluido ? 'Concluido' : 'Reaberto'}: ${task?.title ?? id}${data ? ` (${data})` : ''}`;
    },
  };
}
