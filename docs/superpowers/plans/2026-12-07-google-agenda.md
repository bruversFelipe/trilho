# Google Agenda via link iCal: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** compromisso do Google Agenda aparece sozinho no Trilho (mão única).

**Architecture:** o servidor baixa o link iCal secreto, transforma em ocorrências (função pura), compara com as `Task` importadas (função pura) e aplica a diferença. O client chama `POST /calendar/sync` ao abrir o app e ao voltar para a aba, sem bloquear a tela.

**Tech Stack:** Express, Mongoose, `ical.js` ^2.2.1 (nova dependência do server), React, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-07-google-agenda-design.md`

## Global Constraints

- Só `https://calendar.google.com/calendar/ical/<agenda>/<private-…|public>/basic.ics`.
- O link nunca volta para o client, nunca vai para log, mensagem de erro ou repositório.
- Intervalo mínimo entre sincronizações: 15 minutos. Janela: hoje −7 a hoje +90 dias.
- Fuso: `America/Sao_Paulo`. Datas guardadas como meia-noite UTC (ver `CLAUDE.md`).
- Toda query filtra por `userId`; toda `Task` criada ou salva passa por `normalizeTask`.
- Rodar e testar só com `DB_NAME=trilho_dev`. Não fazer deploy sem o usuário pedir.
- Branch `feat/google-agenda`, criada a partir da atual (`feat/mcp-local`).

## Review Focus

1. Google fora do ar, link revogado ou resposta que não é um calendário: nada é apagado (testes nas Tasks 1 e 3).
2. Ocorrência de evento recorrente movida ou cancelada: aparece só no lugar novo, ou some (Task 1).
3. Evento às 22h de São Paulo: fica no mesmo dia, não no dia seguinte em UTC (Task 1).
4. Duas abas sincronizando juntas: sem duplicata (índice único e reserva atômica, Task 3).
5. Trocar o link por outra agenda: o que veio da anterior fica (Task 2).

## Arquivos

- `server/src/utils/ical.js`: texto iCal → ocorrências.
- `server/src/utils/calendarSync.js`: diferença entre ocorrências e tarefas.
- `server/src/utils/normalizeTask.js`: regras movidas de `taskController.js`.
- `server/src/controllers/calendarController.js`, `server/src/routes/calendarRoutes.js`.
- `client/src/components/CalendarSettings.jsx`.

---

### Task 1: Ler o iCal

**Files:** Create `server/src/utils/ical.js`, `server/src/utils/ical.test.js`; Modify `server/package.json`.

**Interfaces — Produces:**
- `parseCalendar(text: string, { from: Date, to: Date }): Event[]`, com `from`/`to` em meia-noite UTC, inclusivos.
- `Event = { externalId: string, title: string, description: string, date: Date, startTime: "HH:mm"|null, endTime: "HH:mm"|null, allDay: boolean }`
- Lança `Error` se o texto não for um `VCALENDAR`.

Regras:
- `externalId`: `UID` (evento simples); `UID|<recurrence-id>` (ocorrência de série, o mesmo id mesmo se movida); dia inteiro com vários dias vira um item por dia, com sufixo `|YYYY-MM-DD` a partir do segundo.
- Evento que atravessa a meia-noite fica no dia de início, com `endTime: "23:59"`.
- Sem `SUMMARY`: título `(sem título)`. `STATUS:CANCELLED` fica de fora.
- Registrar os `VTIMEZONE` do arquivo antes de converter. Exceção sem evento-mãe é tratada como evento simples. Limitar a iteração de cada série a 20000 passos.

- [ ] **Step 1:** `cd server && npm install ical.js@^2.2.1`
- [ ] **Step 2: testes.** Montar os fixtures com um helper `cal(...vevents)`; janela `2026-12-01` a `2027-03-07`.

| Teste | Entrada | Esperado |
|---|---|---|
| horário de SP | `DTSTART:20261211T010000Z`, `DTEND:20261211T020000Z` | `date` 2026-12-10, `22:00`, `23:00` |
| dia inteiro de 3 dias | `DTSTART;VALUE=DATE:20261214`, `DTEND;VALUE=DATE:20261217` | 3 itens (14, 15, 16), `allDay`, horários `null`, ids `u`, `u\|2026-12-15`, `u\|2026-12-16` |
| atravessa meia-noite | 23:00 a 01:00 de SP | 1 item, `endTime` `23:59` |
| série com EXDATE | `RRULE:FREQ=WEEKLY;COUNT=3` + 1 `EXDATE` | 2 itens, ids distintos |
| ocorrência movida | série + `VEVENT` com `RECURRENCE-ID` em outro dia | só no dia novo, id igual ao original |
| ocorrência cancelada | `RECURRENCE-ID` + `STATUS:CANCELLED` | ausente |
| série antiga sem fim | início em 2020, semanal | só itens dentro da janela |
| fora da janela | evento em 2025 | `[]` |
| não é calendário | `'<html>erro</html>'` | `assert.throws` |

- [ ] **Step 3:** `npm test` deve falhar (módulo inexistente).
- [ ] **Step 4:** implementar `parseCalendar`.
- [ ] **Step 5:** `npm test` tudo passando.
- [ ] **Step 6:** commit `feat: parse Google Calendar iCal feeds` (incluir spec e plano).

### Task 2: Calcular o que muda

**Files:** Create `server/src/utils/calendarSync.js`, `calendarSync.test.js`.

**Interfaces:**
- Consumes: `Event` da Task 1.
- Produces: `planSync({ events, existing, dismissed, source, from, to }): { create: Event[], update: { id, fields }[], remove: id[] }`
  - `existing`: tarefas com `externalId` do usuário (todas as datas): `{ _id, externalId, externalSource, title, description, date, startTime, endTime, allDay }`.
  - `dismissed: string[]` (externalIds excluídos no Trilho); `source: string` (identifica o link atual).
  - `fields` = `title, date, startTime, endTime, allDay, externalSource`. `description` só entra na criação (anotação feita no Trilho fica).
- `isGoogleIcalUrl(url: unknown): boolean`

- [ ] **Step 1: testes**
  - evento novo → `create`; evento em `dismissed` → nada.
  - igual ao existente → três listas vazias.
  - título ou horário mudou → `update`, e `fields` não tem `completed`, `category*`, `goalId`, `description`.
  - existente com mesmo `source`, data na janela, fora do feed → `remove`.
  - existente fora do feed com data anterior a `from`, ou de outro `source` → não remove.
  - `isGoogleIcalUrl`: aceita `https://calendar.google.com/calendar/ical/a%40b.com/private-abc/basic.ics`; recusa `http://`, `https://calendar.google.com.evil.com/...`, `https://evil.com/calendar/ical/x/private-a/basic.ics`, URL com usuário ou porta, outro caminho, `null`.
- [ ] **Step 2:** `npm test` falha.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** `npm test` passa.
- [ ] **Step 5:** commit `feat: diff calendar events against imported tasks`.

### Task 3: API

**Files:** Create `server/src/utils/normalizeTask.js` (+ teste), `controllers/calendarController.js` (+ teste), `routes/calendarRoutes.js`; Modify `models/User.js`, `models/Task.js`, `controllers/taskController.js`, `app.js`, `README.md`, `CLAUDE.md`, `server/CLAUDE.md`.

**Interfaces:**
- `User.gcal = { url: String|null, lastSyncAt: Date|null, lastError: String|null, dismissed: [String] }`
- `Task.externalId`, `Task.externalSource` (String, default `null`); índice único `{ userId, externalId }` com `partialFilterExpression: { externalId: { $type: 'string' } }`.
- `normalizeTask(task)`: mover `disableRecurrence`, `normalizeBacklog`, `normalizeTodo`, `normalizeGoal`, `normalizeTask` sem mudar comportamento; exportar `normalizeTask` e `disableRecurrence`.
- `fetchFeed(url, fetchImpl = fetch): Promise<string>`: `redirect: 'error'`, timeout 8 s, máximo 5 MB; qualquer falha vira `Error('Não foi possível ler a agenda')`, sem o erro original.
- Rotas (todas com `requireAuth`):
  - `GET /calendar` → `{ connected, lastSyncAt, lastError }`
  - `PUT /calendar { url }` → valida (400 `Link inválido`), baixa e faz o parse antes de salvar, zera `lastSyncAt`, mesmo corpo do GET.
  - `DELETE /calendar` → 204; apaga o link, mantém as tarefas e `dismissed`.
  - `POST /calendar/sync` → `{ changed: boolean }`

Sincronização:
- Reserva atômica: `User.findOneAndUpdate` com `_id`, `gcal.url` presente e `lastSyncAt` nulo ou com mais de 15 min, gravando `lastSyncAt`. Sem reserva → `{ changed: false }`.
- "Hoje" = data atual em `America/Sao_Paulo`.
- `externalSource` = sha256 do link.
- Baixar e fazer o parse antes de qualquer escrita; falhou → grava `lastError`, responde `{ changed: false }` com 200.
- Criar com `normalizeTask`, `ordered: false`, ignorando erro 11000. Atualizar carregando o documento, desligando `isGoal`, `isTodo` e recorrência, e passando por `normalizeTask`.
- `deleteTask`: se a tarefa tem `externalId`, `$addToSet` em `gcal.dismissed` do usuário antes de apagar.

- [ ] **Step 1: testes** (sem banco)
  - `normalizeTask`: pendência perde horário; meta anual vai para 1º de janeiro.
  - `fetchFeed` com `fetchImpl` que rejeita com a URL na mensagem, devolve 404 ou 6 MB → rejeita com `Não foi possível ler a agenda`, mensagem sem a URL.
- [ ] **Step 2:** `npm test` falha.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** `npm test` passa.
- [ ] **Step 5: verificação com banco.** Script temporário no scratchpad, `DB_NAME=trilho_dev`, usuário descartável, `fetch` substituído por um fixture: sincronizar duas vezes em paralelo (sem duplicata), concluir uma tarefa e mudar o título no fixture (conclusão fica), excluir outra (não volta), feed com erro (nada some). Apagar os dados no fim.
- [ ] **Step 6:** documentar rotas no `README.md` e as regras (o que vem do Google, o que é do Trilho) nos `CLAUDE.md`.
- [ ] **Step 7:** commit `feat: sync Google Calendar into tasks`.

### Task 4: Tela

**Files:** Create `client/src/components/CalendarSettings.jsx`; Modify `client/src/api/api.js`, `App.jsx`, `App.css`, `client/CLAUDE.md`.

**Interfaces:**
- `api.js`: `getCalendar()`, `saveCalendar(url)`, `removeCalendar()`, `syncCalendar()`.
- `<CalendarSettings onClose onSynced />`: modal no mesmo estilo do `TaskModal`.

Comportamento:
- Botão `Agenda` ao lado de `Sair`, só logado.
- Desconectado: passo a passo (Configurações → sua agenda → Integrar agenda → Endereço secreto no formato iCal), campo `type="password"`, botão `Conectar`; ao salvar, sincroniza na hora.
- Conectado: `Google Agenda conectada`, última atualização, `lastError` se houver, botão `Desconectar`.
- `App`: `syncCalendar()` ao autenticar e em `visibilitychange` para visível; se `changed`, `bump()` e `loadCategories()` não é necessário. Falha só vai para o console.

- [ ] **Step 1:** implementar.
- [ ] **Step 2:** `cd client && npm test && npm run build`, sem erro.
- [ ] **Step 3:** com API e client locais, abrir em 360, 480 e 1280 px: o header não quebra, o modal abre, link inválido mostra `Link inválido`.
- [ ] **Step 4:** commit `feat: connect Google Calendar from the app`.
- [ ] **Step 5:** pedir ao usuário para colar o próprio link na tela local e conferir os compromissos. Deploy só depois do ok.
