import test from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from './api.js';
import { createTools, localToday } from './tools.js';

const ID = 'a'.repeat(24);
const TODAY = '2026-12-02'; // quarta

function fakeApi(responses = {}) {
  const calls = [];
  const api = async (method, path, body) => {
    calls.push({ method, path, body });
    return responses[path.split('?')[0]] ?? {};
  };
  return { api, calls, tools: createTools(api, () => TODAY) };
}

test('ver_dia pede so o dia e esconde metas', async () => {
  const { tools, calls } = fakeApi({
    '/tasks': [
      { _id: ID, title: 'Daily', date: `${TODAY}T00:00:00.000Z`, startTime: '09:00', endTime: '09:30' },
      { _id: ID, title: 'Meta X', date: `${TODAY}T00:00:00.000Z`, isGoal: true },
    ],
  });
  const out = await tools.ver_dia({});
  assert.equal(calls[0].path, `/tasks?start=${TODAY}&end=${TODAY}`);
  assert.match(out, /\[ \] 09:00-09:30 Daily/);
  assert.match(out, new RegExp(`id ${ID}`));
  assert.doesNotMatch(out, /Meta X/);
});

test('ver_semana vai de domingo a sabado e separa as metas', async () => {
  const { tools, calls } = fakeApi({
    '/tasks': [{ _id: ID, title: 'Meta X', date: '2026-12-01T00:00:00.000Z', isGoal: true, completed: true }],
  });
  const out = await tools.ver_semana({});
  assert.equal(calls[0].path, '/tasks?start=2026-11-29&end=2026-12-05');
  assert.match(out, /Metas da semana:\n\[x\] Meta X/);
});

test('ver_pendencias manda o today local', async () => {
  const { tools, calls } = fakeApi({
    '/tasks/backlog': {
      pending: [{ _id: ID, title: 'Comprar cafe' }],
      overdue: [{ _id: ID, title: 'Contrato', date: '2026-11-30T00:00:00.000Z' }],
    },
  });
  const out = await tools.ver_pendencias({});
  assert.equal(calls[0].path, `/tasks/backlog?today=${TODAY}`);
  assert.match(out, /Comprar cafe/);
  assert.match(out, /2026-11-30.*Contrato/);
});

test('ver_metas_ano usa o ano atual e mostra progresso', async () => {
  const { tools, calls } = fakeApi({
    '/goals': [{ _id: ID, title: 'Correr 10k', linkedDone: 1, linkedTotal: 4, linkedTasks: [] }],
  });
  const out = await tools.ver_metas_ano({});
  assert.equal(calls[0].path, '/goals?year=2026');
  assert.match(out, /Correr 10k \(1\/4\)/);
});

test('anotar monta o corpo de cada tipo', async () => {
  const { tools, calls } = fakeApi();
  await tools.anotar({ titulo: 'P', tipo: 'pendencia' });
  await tools.anotar({ titulo: 'T', tipo: 'tarefa', data: '2026-12-04', horario: '15:00' });
  await tools.anotar({ titulo: 'D', tipo: 'todo' });
  await tools.anotar({ titulo: 'S', tipo: 'meta_semana' });
  await tools.anotar({ titulo: 'A', tipo: 'meta_ano', data: '2027-05-10' });
  assert.deepEqual(calls.map((c) => c.body), [
    { title: 'P', date: null },
    { title: 'T', date: '2026-12-04', startTime: '15:00', endTime: '16:00', allDay: false },
    { title: 'D', date: TODAY, allDay: true, isTodo: true },
    { title: 'S', date: TODAY, allDay: true, isGoal: true },
    { title: 'A', date: '2027-01-01', allDay: true, isGoal: true, goalPeriod: 'year' },
  ]);
  assert.ok(calls.every((c) => c.method === 'POST' && c.path === '/tasks'));
});

test('tarefa tarde da noite termina no maximo 23:59', async () => {
  const { tools, calls } = fakeApi();
  await tools.anotar({ titulo: 'T', tipo: 'tarefa', horario: '23:30' });
  assert.equal(calls[0].body.endTime, '23:59');
});

test('concluir manda PATCH com data', async () => {
  const { tools, calls } = fakeApi();
  await tools.concluir({ id: ID, data: TODAY, concluido: true });
  assert.deepEqual(calls[0], { method: 'PATCH', path: `/tasks/${ID}/complete`, body: { completed: true, date: TODAY } });
});

test('data invalida e recusada sem chamar a API', async () => {
  const { tools, calls } = fakeApi();
  for (const data of ['2026-02-30', '04/12/2026', 'sexta']) {
    await assert.rejects(tools.ver_dia({ data }), /data invalida/i);
  }
  await assert.rejects(tools.anotar({ titulo: 'T', tipo: 'tarefa', horario: '25:00' }), /horario invalido/i);
  assert.equal(calls.length, 0);
});

test('opcao incompativel e recusada, nao descartada', async () => {
  const { tools, calls } = fakeApi();
  await assert.rejects(tools.anotar({ titulo: 'P', tipo: 'pendencia', data: TODAY }), /pendencia/i);
  await assert.rejects(tools.anotar({ titulo: 'D', tipo: 'todo', horario: '10:00' }), /horario/i);
  await assert.rejects(tools.anotar({ titulo: 'T', tipo: 'tarefa', fim: '10:00' }), /horario/i);
  await assert.rejects(tools.anotar({ titulo: 'T', tipo: 'tarefa', horario: '10:00', fim: '09:00' }), /depois/i);
  await assert.rejects(tools.anotar({ titulo: 'M', tipo: 'meta_ano', meta_ano_id: ID }), /meta/i);
  assert.equal(calls.length, 0);
});

test('id malformado e recusado antes da API', async () => {
  const { tools, calls } = fakeApi();
  await assert.rejects(tools.concluir({ id: '123', concluido: true }), /id invalido/i);
  assert.equal(calls.length, 0);
});

test('sem login ou com 401 manda rodar o login', async () => {
  await assert.rejects(createApi(null)('GET', '/goals'), /npm run login/);
  const denied = async () => new Response('{"error":"Token invalido"}', { status: 401 });
  await assert.rejects(createApi({ apiUrl: 'http://x', token: 't' }, denied)('GET', '/goals'), /npm run login/);
});

test('hoje usa a data local, mesmo tarde da noite', () => {
  assert.equal(localToday(new Date(2026, 11, 2, 23, 30)), '2026-12-02');
});

test('mover destaca so a ocorrencia do dia, sem perder os campos', async () => {
  const series = {
    _id: ID, title: 'Lavar roupas', allDay: true, category: 'Casa', categoryId: 'c1', completed: false,
    recurrence: { enabled: true },
  };
  const { tools, calls } = fakeApi({ '/tasks': [series] });
  await tools.mover({ id: ID, de: TODAY, para: '2026-12-03' });
  assert.equal(calls[0].path, `/tasks?start=${TODAY}&end=${TODAY}`);
  assert.deepEqual(calls[1], {
    method: 'PUT',
    path: `/tasks/${ID}`,
    body: {
      scope: 'single', occurrenceDate: TODAY, date: '2026-12-03', title: 'Lavar roupas',
      allDay: true, category: 'Casa', categoryId: 'c1', completed: false,
    },
  });
});

test('mover tarefa avulsa so troca a data', async () => {
  const { tools, calls } = fakeApi({ '/tasks': [{ _id: ID, title: 'T' }] });
  await tools.mover({ id: ID, de: TODAY, para: '2026-12-03' });
  assert.deepEqual(calls[1].body, { date: '2026-12-03' });
});

test('mover recusa item que nao esta no dia de origem', async () => {
  const { tools, calls } = fakeApi({ '/tasks': [] });
  await assert.rejects(tools.mover({ id: ID, de: TODAY, para: '2026-12-03' }), /nao encontrado/i);
  assert.equal(calls.length, 1);
});
