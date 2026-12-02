# API na AWS Lambda Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Rodar a API do Trilho numa Lambda com Function URL, sem custo relevante.

**Architecture:** O Express vira `src/app.js`; `src/index.js` faz o `listen` local e `src/lambda.js` é o handler. CloudFormation cria função, URL, role e log group; um script Node empacota e publica.

**Tech Stack:** Node 22 (Lambda), Express 4, serverless-http, CloudFormation, AWS CLI 2.0.30.

**Spec:** `docs/superpowers/specs/2026-12-02-api-lambda-design.md`

## Global Constraints
- Região `us-east-1`; stack `trilho-api`.
- Segredos lidos de `server/.env`; produção força `DB_NAME=trilho`.
- Nenhum segredo no git, no pacote da Lambda ou na saída do terminal.
- Mesmo contrato HTTP; `npm run dev` inalterado.
- CORS só no Express.
- Commits somente se o usuário pedir.

## Review Focus
- Falha de conexão com o Mongo não pode ficar em cache: a próxima invocação tenta de novo (teste na Task 1).
- Preflight `OPTIONS` do navegador precisa responder com CORS (teste na Task 1).
- Corpo JSON de POST precisa chegar ao Express (teste na Task 1).
- Function URL pública exige as duas permissões (`InvokeFunctionUrl` e `InvokeFunction` via URL), senão 403 (verificação na Task 2).
- Atlas precisa aceitar o IP dinâmico da Lambda (verificação na Task 2).

### Task 1: Handler Lambda
**Files:** Create `server/src/app.js`, `server/src/lambda.js`, `server/src/lambda.test.js`; Modify `server/src/index.js`, `server/package.json`.

**Interfaces:** Produces `app` (default export de `app.js`); `createHandler(connect = connectDB)` e `handler` em `lambda.js`.

- [ ] Testes: `GET /health` → 200 `{"ok":true}`; `OPTIONS /tasks` → 204 com `access-control-allow-origin: *`; `POST /auth/login` com `{}` → status 400/401 e corpo JSON; `connect` chamado 1x em duas invocações; após rejeição, a invocação seguinte chama `connect` de novo e responde 200.
- [ ] `npm test` → falha (módulo inexistente).
- [ ] `npm install serverless-http`; implementar.
- [ ] `npm test` → tudo passa; `node src/index.js` local responde `/health`.

### Task 2: Infra e deploy
**Files:** Create `server/infra/template.yaml`, `server/infra/deploy.mjs`; Modify `server/.gitignore`, `server/package.json` (script `deploy`).

**Interfaces:** Consumes `src/lambda.handler`. Produces output de stack `ApiUrl`.

- [ ] Template: parâmetros `MongoUri`, `JwtSecret` (NoEcho), `ReservedConcurrency` (0 = sem reserva); Lambda `nodejs22.x`, `arm64`, 256 MB, timeout 15 s; logs com retenção de 7 dias; Function URL `AuthType: NONE` + 2 permissões.
- [ ] Script: staging em `server/.build` com `npm ci --omit=dev`; bucket `trilho-api-artifacts-<accountId>`; `cloudformation package` e `deploy --capabilities CAPABILITY_IAM`; imprime `ApiUrl`.
- [ ] `npm run deploy` → stack criada.
- [ ] `curl <ApiUrl>health` → 200; `GET <ApiUrl>auth/slug-availability?name=zz-teste` → 200 (prova a conexão com o Atlas, sem escrever).

### Task 3: Docs e virada
**Files:** Modify `CLAUDE.md`, `README.md`, `server/.env.example`.

- [ ] Trocar as menções ao Railway; documentar `npm run deploy`.
- [ ] Trocar `VITE_API_URL` na Vercel (URL sem barra final) e redeploy; conferir `trilho.me` chamando a Lambda.
