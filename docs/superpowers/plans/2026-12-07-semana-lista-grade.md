# Semana Lista/Grade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Todos os itens sem horário visíveis e legíveis, com visão Lista opcional no celular.

**Architecture:** O agrupamento por dia sai do `WeekView` para `utils/agenda.js`, usado pela Grade e pela nova `ListView`. A Lista é um `mode="list"` do `CalendarScroller`, um bloco por semana.

**Tech Stack:** React 19, CSS em `App.css`, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-07-semana-lista-grade-design.md`

## Global Constraints
- Lista só abaixo de 900px; é o padrão; salva em `localStorage` (`trilho:weekLayout`, `list`|`grid`).
- Sem arrastar na Lista. Sem rollover/atrasado em ToDo. Datas sempre UTC.
- Sem dependência nova. Sem commit (o usuário não pediu).

## Review Focus
- Tarefas chegam depois da rolagem inicial: a Lista deve continuar parada em hoje.
- Título longo sem espaços: quebra dentro da coluna, não alarga.
- Dia vazio na Lista: aparece, com "+ todo".
- Janela cruzando 900px: troca para Grade sem recarregar.
- Meta (`isGoal`) não aparece em nenhuma das duas.

### Task 1: `utils/agenda.js`
**Produces:** `groupByDay(tasks, days)` → `{ [dateKey]: { allDay, todos, timed } }`
- [ ] Teste `utils/agenda.test.js`: ignora `isGoal` e dias fora; `todos` por `createdAt`; `timed` por `startTime`; sem `startTime` cai em `allDay`; dia vazio existe.
- [ ] `npm test` falha; implementar; `npm test` passa.

### Task 2: Grade sem limite
**Files:** `WeekView.jsx`, `App.css`, `CalendarScroller.jsx`
- [ ] Remover `STRIP_LIMIT`, `expandedDays`, "+N mais"/"mostrar menos"; usar `groupByDay`.
- [ ] Colunas `minmax(0, 1fr)`; células `align-self: start`; títulos com `overflow-wrap: anywhere`.
- [ ] Só `.week-daybar` fixa; `.week-allday` rola. `scrollToPeriod` desconta a altura do elemento fixo.
- [ ] `npm run build`; conferir no navegador em 390px e 1280px.

### Task 3: Lista
**Files:** criar `ListView.jsx`, `LayoutPicker.jsx`, `hooks/useMediaQuery.js`; modificar `CalendarScroller.jsx`, `App.jsx`, `App.css`, `client/CLAUDE.md`
**Produces:** `<ListView weekStart refreshKey onEditTask onToggleComplete onAddTodo />`, dias marcados com `data-day={dateKey}`; `<LayoutPicker value onChange />`.
- [ ] `ListView`: por dia, `allDay`, `todos`, `timed`.
- [ ] `CalendarScroller mode="list"`: passo de 7 dias, ancorado no domingo; centraliza `[data-day=focusDate]` e mantém ali enquanto o conteúdo carrega, até o primeiro toque/rolagem.
- [ ] `App`: escolha persistida; `DensityPicker` só na Grade.
- [ ] `npm test`, `npm run build`, `npm run lint`; conferir no navegador.
