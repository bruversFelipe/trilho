# MCP local do Trilho

Status: aprovado e implementado em 2026-12-02.

## Intenção
Consultar e anotar no Trilho conversando com o Claude: tarefas do dia,
pendências, metas da semana e do ano. Primeira versão para testar.

## Objetivos / não-objetivos
- Ver, anotar e marcar como concluído (concluir é proposta, não pedido).
- Fora: editar (exceto mover de dia), excluir, criar tarefa recorrente, claude.ai/celular, cadastro.
- Anti-objetivos: senha passar pelo chat; mudar o backend; furar o
  isolamento por usuário.

## Restrições
- Só a API HTTP existente; nunca o MongoDB direto.
- Datas são `YYYY-MM-DD` (ver modelo de datas no `CLAUDE.md`); "hoje" é a data
  local do computador; semana começa no domingo.
- Desenvolvimento e testes contra API local (`trilho_dev`), nunca escrevendo
  em produção.

## Abordagens
1. **MCP local por stdio, em `mcp/`** (escolhida pelo usuário): simples, nada
   novo na AWS; só funciona neste computador.
2. MCP publicado com OAuth: funciona no claude.ai e celular; muito mais código
   e uma tela de login exposta.
3. Direto no MongoDB: descartada, contorna as regras da API.

## Como
Node (ESM) com `@modelcontextprotocol/sdk`.

| Ferramenta | O que faz | API |
|---|---|---|
| `ver_dia(data?)` | tarefas e ToDos do dia | `GET /tasks?start&end` |
| `ver_semana(data?)` | tarefas e metas da semana | `GET /tasks?start&end` |
| `ver_pendencias()` | pendências e o que ficou pra trás | `GET /tasks/backlog?today` |
| `ver_metas_ano(ano?)` | metas anuais com progresso | `GET /goals?year` |
| `anotar(titulo, tipo, ...)` | pendência, tarefa (com ou sem horário), ToDo, meta da semana ou do ano; categoria e meta anual opcionais | `POST /tasks` |
| `concluir(id, data?, concluido)` | marca ou desmarca; `data` obrigatória em recorrente | `PATCH /tasks/:id/complete` |
| `mover(id, de, para)` | muda o dia; em recorrente, só aquela ocorrência (adicionada em 2026-12-07) | `PUT /tasks/:id` |

- **Login:** `npm run login` em `mcp/` pede usuário e senha no terminal (senha
  oculta), chama `POST /auth/login` e salva URL da API e token em
  `~/.trilho/mcp.json`. A senha não é salva. `npm run logout` apaga o arquivo.
- O token não expira; só deixa de valer se o `JWT_SECRET` mudar.
- Sem login ou com 401, a ferramenta responde pedindo para rodar o login.
- API padrão: a URL da Lambda; `TRILHO_API_URL` troca no login.
- **Instalação:** `claude mcp add --scope user trilho -- node <caminho>`.

## A cargo de quem implementa
Estrutura dos arquivos, formato do texto das respostas, testes (`node:test`).
