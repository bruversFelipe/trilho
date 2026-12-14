# Outlook junto com o Google Agenda - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Conectar o calendário do Outlook (link ICS publicado) além do Google Agenda, os dois ao mesmo tempo.

**Architecture:** O leitor iCal não muda. O controller passa a ter dois provedores (`google` em `User.gcal`, `outlook` em `User.outlook`), sincronizados um depois do outro com a mesma regra; `planSync` passa a ignorar o que pertence ao outro link conectado. `User.gcal.dismissed` continua sendo a lista única de excluídos.

**Tech Stack:** Node/Express/Mongoose, `ical.js`, React/Vite, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-14-outlook-agenda-design.md`

## Global Constraints

- Mão única: nada escreve no Google ou no Outlook.
- O link é segredo: nunca volta para o client, nem aparece em log ou erro.
- Janela de hoje −7 a +90 dias, fuso `America/Sao_Paulo`.
- Toda query filtra por `userId`; toda `Task` passa por `normalizeTask`.
- Quem já tem o Google conectado não precisa refazer nada (sem migração).
- Testar só contra `trilho_dev`. Nenhuma dependência nova.
- Trabalhar na branch `feat/outlook-agenda`, nunca direto na `main`.

## Review Focus

- A mesma reunião nas duas agendas: uma tarefa só, sem trocar de dono a cada sync (Task 1).
- Uma agenda fora do ar: a outra sincroniza e o erro aparece só no bloco que falhou (Task 2).
- Colar o link HTML da publicação em vez do ICS: "Link inválido" (Task 1).
- Fuso com nome do Windows: o horário não desloca (Task 1).
- Desconectar uma: a outra continua conectada (Task 2).

---

### Task 1: Regras puras (link do Outlook, duplicata, fuso)

**Files:**
- Modify: `server/src/utils/calendarSync.js`
- Test: `server/src/utils/calendarSync.test.js`, `server/src/utils/ical.test.js`

**Interfaces:**
- Produces: `isOutlookIcsUrl(value: unknown): boolean`
- Produces: `planSync({ events, existing, dismissed, source, others = [], from, to })`, com `others: string[]` = hashes dos outros links conectados.

- [ ] **Step 1: Escrever os testes**

Em `calendarSync.test.js` (importar `isOutlookIcsUrl`):

```js
test('accepts only published Outlook ICS links', () => {
  const path = '/owa/calendar/abc%40empresa.com/def123/calendar.ics';
  for (const host of ['outlook.office365.com', 'outlook.office.com', 'outlook.live.com', 'outlook.cloud.microsoft']) {
    assert.equal(isOutlookIcsUrl(`https://${host}${path}`), true, host);
  }
  for (const bad of [
    `http://outlook.office365.com${path}`,
    `https://outlook.office365.com.evil.com${path}`,
    `https://user@outlook.office365.com${path}`,
    `https://outlook.office365.com:8443${path}`,
    'https://outlook.office365.com/owa/calendar/abc/def/calendar.html',
    'https://outlook.office365.com/mail/calendar.ics',
    null,
  ]) assert.equal(isOutlookIcsUrl(bad), false, String(bad));
});

test('an event owned by the other connected calendar is left alone', () => {
  const input = { events: [event({ title: 'Outro nome' })], existing: [task({ externalSource: 'g' })] };
  assert.deepEqual(plan({ ...input, others: ['g'] }), none);
  assert.equal(plan(input).update[0].fields.externalSource, 's'); // other one disconnected: adopt it
});
```

Em `ical.test.js`:

```js
test('reads Outlook time zones named the Windows way', () => {
  const zone = 'E. South America Standard Time';
  const tz = [
    'BEGIN:VTIMEZONE', `TZID:${zone}`, 'BEGIN:STANDARD', 'DTSTART:16010101T000000',
    'TZOFFSETFROM:-0300', 'TZOFFSETTO:-0300', 'END:STANDARD', 'END:VTIMEZONE',
  ].join('\r\n');
  const [e] = parse(tz, vevent(`DTSTART;TZID=${zone}:20261210T150000`, `DTEND;TZID=${zone}:20261210T160000`));
  assert.deepEqual([day(e), e.startTime, e.endTime], ['2026-12-10', '15:00', '16:00']);
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run (em `server/`): `npm test`
Expected: FAIL em `calendarSync.test.js` (`isOutlookIcsUrl` não exportado). O teste de fuso é de caracterização e deve passar; se falhar, corrigir `clock()` em `utils/ical.js` nesta task.

- [ ] **Step 3: Implementar em `calendarSync.js`**

`isOutlookIcsUrl`: mesmas checagens de `isGoogleIcalUrl` (https, sem usuário/senha, `url.host` exato na lista dos 4 hosts), caminho `^/owa/calendar/(?:[^/]+/)+[^/]+\.ics$`. Em `planSync`, pular o evento cuja tarefa existente tem `externalSource` contido em `others`. Trocar "Google hiccup" no comentário por algo neutro.

- [ ] **Step 4: Rodar e ver passar** - `npm test`, Expected: PASS.

- [ ] **Step 5: Commit** - `feat: accept Outlook links and keep shared events single`

### Task 2: API com os dois provedores

**Files:**
- Modify: `server/src/models/User.js`, `server/src/controllers/calendarController.js`, `server/src/routes/calendarRoutes.js`, `server/infra/template.yaml:45`, `README.md:103-106`, `server/CLAUDE.md` (seção Google Agenda)
- Test: `server/src/controllers/calendarController.test.js`

**Interfaces:**
- Consumes: `isOutlookIcsUrl`, `planSync({ ..., others })` (Task 1).
- Produces:
  - `GET /calendar` → `{ google: Status, outlook: Status }`, `Status = { connected, lastSyncAt, lastError }`
  - `PUT /calendar/:provider` `{ url }` → mesmo corpo do GET; `DELETE /calendar/:provider` → 204; provedor desconhecido → 404
  - `POST /calendar/sync` → `{ changed }` (inalterado)
  - `syncUser(userId, fetchImpl): Promise<boolean>`

- [ ] **Step 1: Escrever os testes**

Acrescentar em `calendarController.test.js` (`mock` de `node:test`, `User` e `Task` dos models; `syncUser` e `removeCalendar` do controller):

```js
test('one calendar failing does not stop the other', async () => {
  const user = {
    gcal: { url: 'https://calendar.google.com/x', dismissed: [] },
    outlook: { url: 'https://outlook.office365.com/x' },
  };
  const errors = [];
  let created = [];
  mock.method(User, 'findOneAndUpdate', async () => user);
  mock.method(User, 'updateOne', async (_filter, update) => errors.push(update));
  mock.method(Task, 'find', async () => []);
  mock.method(Task, 'insertMany', async (docs) => { created = docs; });

  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10).replaceAll('-', '');
  const feed = `BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:o1\r\nSUMMARY:Daily\r\nDTSTART:${tomorrow}T130000Z\r\nEND:VEVENT\r\nEND:VCALENDAR`;
  const changed = await syncUser('u1', async (url) =>
    url.includes('google') ? new Response('no', { status: 500 }) : new Response(feed));

  assert.equal(changed, true);
  assert.deepEqual(created.map((t) => t.title), ['Daily']);
  assert.deepEqual(errors, [
    { 'gcal.lastError': 'Não foi possível ler a agenda' },
    { 'outlook.lastError': null },
  ]);
  mock.restoreAll();
});

test('disconnecting one calendar leaves the other', async () => {
  let update;
  mock.method(User, 'updateOne', async (_filter, u) => { update = u; });
  const res = { status() { return this; }, send() {} };
  await removeCalendar({ userId: 'u1', params: { provider: 'outlook' } }, res);
  assert.deepEqual(Object.keys(update).sort(), ['outlook.lastError', 'outlook.lastSyncAt', 'outlook.url']);
  mock.restoreAll();
});
```

- [ ] **Step 2: Rodar e ver falhar** - `npm test`, Expected: FAIL nos dois testes novos.

- [ ] **Step 3: Implementar**

- `User.js`: subdocumento `outlook: { url, lastSyncAt, lastError }`, mesmos tipos e defaults de `gcal`, sem `dismissed`. Mesmo aviso de segredo no comentário.
- Controller: `PROVIDERS = { google: { field: 'gcal', isValid: isGoogleIcalUrl }, outlook: { field: 'outlook', isValid: isOutlookIcsUrl } }`. O corpo atual de `syncUser` vira `syncProvider(userId, provider, fetchImpl)` usando `field`; `others` = sha256 das URLs dos outros provedores do `user`; `dismissed` sempre `user.gcal.dismissed`. `syncUser` chama os dois **em sequência** (nunca `Promise.all`: o segundo precisa enxergar o que o primeiro criou).
- Rotas: `PUT /:provider`, `DELETE /:provider`; `GET /` e `POST /sync` ficam.
- `template.yaml`: `Timeout: 30` (duas buscas de até 8s cada não cabem com folga em 15s).
- `README.md` e `server/CLAUDE.md`: rotas novas e os dois provedores.

- [ ] **Step 4: Rodar e ver passar** - `npm test`, Expected: PASS.

- [ ] **Step 5: Commit** - `feat: sync Google and Outlook side by side`

### Task 3: Tela "Agendas"

**Files:**
- Modify: `client/src/api/api.js:136-150`, `client/src/components/CalendarSettings.jsx`, `client/src/components/BacklogView.jsx:216`, `client/src/components/ProfileModal.jsx:154`, `client/src/App.jsx:108` (comentário), `client/src/App.css` (só se precisar de separador entre os blocos), `client/CLAUDE.md`

**Interfaces:**
- Consumes: rotas da Task 2.
- Produces: `saveCalendar(provider, url)`, `removeCalendar(provider)`; `getCalendar()` e `syncCalendar()` inalterados.

- [ ] **Step 1: `api.js`** - incluir `provider` no caminho de `saveCalendar` e `removeCalendar`.

- [ ] **Step 2: `CalendarSettings.jsx`**

Título e `aria-label`: "Agendas". Um componente interno por bloco, renderizado duas vezes, cada um com seu `url`, `busy` e `error`; o `status` vem de um único `getCalendar()` no pai. Textos (sem acentos, como o resto do arquivo):

- Google: os três passos atuais; campo "Endereco secreto"; "Google Agenda conectada."
- Outlook: "No Outlook na web, abra Configuracoes > Calendario > Calendarios compartilhados." / "Em \"Publicar um calendario\", escolha a agenda e \"Pode exibir todos os detalhes\"." / "Clique em Publicar e copie o link ICS."; campo "Link ICS"; "Outlook conectado."

Em `BacklogView` e `ProfileModal`, o link "Google Agenda" vira "Agendas".

- [ ] **Step 3: Verificar**

Run (em `client/`): `npm test && npm run build`, Expected: PASS e build sem erro.
Com o app local (`DB_NAME=trilho_dev`), em 360px e 1280px: os dois blocos aparecem, o modal rola até o fim, um link errado mostra "Link inválido" só no bloco dele.

- [ ] **Step 4: Commit** - `feat: connect Outlook from the calendar screen`

### Task 4: Teste com o link real

Antes de anunciar no site. **Quem cola o link é o usuário, na tela do app local; o link não vai para o chat, teste ou repositório.**

- [ ] **Step 1:** Usuário conecta o ICS publicado. Expected: "Outlook conectado." e sem erro.
- [ ] **Step 2:** Conferir 3 compromissos (um recorrente, um de dia inteiro, um movido): mesmo dia e horário do Outlook.
- [ ] **Step 3:** Se falhar, usar superpowers:systematic-debugging. Suspeitos: host/caminho diferente do previsto, redirecionamento (`redirect: 'error'`), feed acima de 5 MB. Corrigir com teste, usando um endereço inventado.

### Task 5: Textos do site e do projeto

**Files:**
- Modify: `site/index.html` (linhas 51-54, 147, 179-180), `site/privacidade.html:37`, `CLAUDE.md` (seção Google Agenda)

- [ ] **Step 1: Trocar os textos**

- Pergunta (HTML e JSON-LD iguais): "Funciona com o Google Agenda e o Outlook?"
- Resposta (idem): "Sim, só para leitura. Você cola o endereço iCal (no Google, o endereço secreto; no Outlook, o link ICS publicado) e os compromissos aparecem no Trilho. Nada que você faz no Trilho altera as suas agendas."
- Linha 147: "Com o endereço iCal da sua Google Agenda ou do Outlook, os compromissos aparecem no Trilho. A leitura é de mão única: nada volta para a agenda de origem."
- Privacidade: "Se você conectar o Google Agenda ou o Outlook: o endereço da agenda e os compromissos lidos dela."
- `CLAUDE.md`: os dois provedores, evento repetido vira uma tarefa só, excluídos compartilhados.

- [ ] **Step 2: Verificar** - em `site/`: `npm test`, Expected: PASS.

- [ ] **Step 3: Commit** - `docs: mention Outlook alongside Google Agenda`

## Publicação (fora do plano, só com o ok do usuário)

API e client mudam o contrato juntos: publicar a API (`npm run deploy` em `server/`) e o client em seguida.
