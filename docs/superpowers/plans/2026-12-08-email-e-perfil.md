# E-mail, reset de senha e Perfil: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Toda conta ganha e-mail, troca e reset de senha e uma tela Perfil.

**Architecture:** Regras puras em `server/src/utils/account.js`, envio em `utils/mailer.js` (API HTTP do Resend via `fetch`, sem SDK), endpoints novos no `authController`. `requireAuth` passa a conferir a versão da senha no banco. No client, três modais novos que reusam o CSS do `AuthModal`.

**Tech Stack:** Express 4, Mongoose 8, `node:test`, React 19. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-08-email-e-perfil-design.md`

## Global Constraints

- Branch `feat/email-e-perfil`; o primeiro commit leva spec e plano.
- E-mail em minúsculas e único. Usuário (slug) nunca muda.
- Senha nova: mínimo 6 caracteres. Senhas atuais continuam valendo no login.
- Reset: uso único, vale 1 hora, só o SHA-256 do token no banco, 1 envio por minuto por conta, resposta igual exista ou não a conta.
- Remetente `Trilho <nao-responda@trilho.me>`; link `${APP_URL}/?reset=<token>`, `APP_URL` padrão `https://trilho.me`.
- `RESEND_SECRET` nunca vai para client, log ou mensagem de erro.
- Senha atual errada responde **400**, nunca 401 (o `api.js` desloga em 401).
- O login continua recebendo `{ username, password }` (o MCP usa); `username` aceita usuário ou e-mail.
- Textos do client seguem o padrão atual (sem acentos).
- Dev local usa `DB_NAME=trilho_dev`.

## Review Focus

1. Tokens emitidos antes do deploy (sem versão) continuam válidos: ninguém cai no deploy (Task 2).
2. Duas contas sem e-mail não podem colidir no índice único (Task 1).
3. E-mail com maiúsculas e espaços é o mesmo e-mail no cadastro, login e reset (Task 1).
4. Link de reset usado duas vezes ou vencido falha com mensagem clara (Task 3).
5. Resend fora do ar: o "esqueci" responde igual e a pessoa pode tentar de novo (Task 3).

---

### Task 1: E-mail na conta, cadastro e login

**Files:**
- Create: `server/src/utils/account.js`, `server/src/utils/account.test.js`
- Modify: `server/src/models/User.js`, `server/src/controllers/authController.js`

**Interfaces (Produces):**
- `normalizeEmail(value): string | null` (trim, minúsculas; `null` se não for `algo@algo.algo`)
- `isValidNewPassword(value): boolean`
- `loginFilter(identifier): { email } | { username }` (com `@` → e-mail)
- `User`: `email: String` (sem `default`), `passwordVersion: { type: Number, default: 0 }`, `reset: { tokenHash, expiresAt, sentAt }`; índice `{ email: 1 }`, `unique`, `partialFilterExpression: { email: { $type: 'string' } }`
- `publicUser(user) → { id, username, name, email }` (`email: null` se não houver)

- [ ] **Step 1: Teste**

```js
assert.equal(normalizeEmail('  Ana@Exemplo.COM '), 'ana@exemplo.com');
for (const bad of ['', undefined, 'ana', 'ana@x', 'a b@x.com', {}]) assert.equal(normalizeEmail(bad), null);
assert.equal(isValidNewPassword('12345'), false);
assert.equal(isValidNewPassword('123456'), true);
assert.deepEqual(loginFilter(' Ana@Exemplo.com '), { email: 'ana@exemplo.com' });
assert.deepEqual(loginFilter(' Ana-Souza '), { username: 'ana-souza' });
const [, options] = User.schema.indexes().find(([fields]) => fields.email);
assert.deepEqual(options.partialFilterExpression, { email: { $type: 'string' } });
assert.equal(new User({ name: 'a', username: 'a', passwordHash: 'h' }).email, undefined);
```

- [ ] **Step 2:** `npm test` em `server/` → FALHA (módulo não existe).
- [ ] **Step 3:** Implementar. No `register`, validar nesta ordem: nome/senha, slug (o teste da Lambda espera `nome invalido`), e-mail (400 `E-mail invalido`), senha curta (400), usuário em uso (409), e-mail em uso (409 `Esse e-mail ja esta em uso`). Erro Mongo 11000 também vira 409. `login` usa `loginFilter`.
- [ ] **Step 4:** `npm test` → PASSA.
- [ ] **Step 5:** Commit `feat: add email to accounts and accept it at login`.

### Task 2: Versão da sessão e Perfil na API

**Files:**
- Modify: `server/src/middleware/auth.js`, `server/src/controllers/authController.js`, `server/src/routes/authRoutes.js`
- Test: `server/src/middleware/auth.test.js`, `server/src/controllers/authController.test.js` (usar `mock.method(User, ...)`, sem banco)

**Interfaces (Produces):**
- JWT `{ sub, username, v: user.passwordVersion }`
- `createRequireAuth(findVersion: (userId) => Promise<number | null>)`; `requireAuth` é a instância com `User.findById(id).select('passwordVersion')`. Token sem `v` vale 0. Conta inexistente ou versão diferente → 401. Erro do banco → `next(err)` (500), **não** 401.
- `GET /auth/me` → `publicUser`
- `PATCH /auth/me { name?, email?, currentPassword? }` → `publicUser`. `currentPassword` obrigatória só quando a conta já tem e-mail e ele vai mudar. Nome vazio → 400; e-mail inválido → 400; em uso → 409. Nunca grava `username`.
- `PUT /auth/password { currentPassword, newPassword }` → `{ token }`; incrementa `passwordVersion` e apaga `reset`.

- [ ] **Step 1: Testes**
  - `token antigo sem v passa quando a versao e 0`
  - `token com versao antiga recebe 401`
  - `erro do banco nao vira 401`
  - `primeiro email nao pede senha` / `trocar email sem senha atual → 400`
  - `mudar o nome nao muda o username`
  - `senha atual errada → 400`; `nova com 5 caracteres → 400`; sucesso devolve token com `v: 1`
- [ ] **Step 2:** `npm test` → FALHA.
- [ ] **Step 3:** Implementar; as três rotas novas usam `requireAuth` e `asyncHandler`.
- [ ] **Step 4:** `npm test` → PASSA.
- [ ] **Step 5:** Commit `feat: add profile endpoints and revoke sessions on password change`.

### Task 3: Reset por e-mail e deploy

**Files:**
- Create: `server/src/utils/mailer.js`, `server/src/utils/mailer.test.js`
- Modify: `authController.js`, `authRoutes.js`, `authController.test.js`, `server/infra/template.yaml`, `server/infra/deploy.mjs`, `server/.env.example`, `server/.env` (só acrescentar `APP_URL=http://localhost:5173`)

**Interfaces (Produces):**
- `sendResetEmail({ to, name, link }, fetchImpl = fetch): Promise<void>`: `POST https://api.resend.com/emails`, `Authorization: Bearer ${process.env.RESEND_SECRET}`, assunto `Redefinir sua senha do Trilho`, corpo em texto com o link e a validade de 1 hora (sem HTML, o nome não precisa de escape). Resposta não ok → `Error('Falha ao enviar e-mail (<status>)')`.
- `POST /auth/forgot-password { identifier }` → sempre `{ ok: true }`. Reserva o envio com um `findOneAndUpdate` atômico (`reset.sentAt` ausente ou há mais de 60 s, e conta com e-mail). Aguardar o envio (a Lambda congela depois da resposta). Se falhar: logar só a mensagem e limpar `reset`.
- `POST /auth/reset-password { token, password }` → `{ token, user }`. Um único `findOneAndUpdate` por `reset.tokenHash` e `reset.expiresAt > agora` que grava a senha, incrementa a versão e remove `reset`. Sem resultado → 400 `Link invalido ou expirado`.

- [ ] **Step 1: Testes**
  - mailer: URL, header, `from` = `Trilho <nao-responda@trilho.me>`, link no corpo; status 500 rejeita sem a chave na mensagem
  - `forgot responde ok para conta inexistente sem enviar`
  - `forgot responde ok quando o envio falha e limpa reset`
  - `reset com token desconhecido, usado ou vencido → 400` (conferir que o filtro tem o hash SHA-256 e `expiresAt: { $gt }`)
- [ ] **Step 2:** `npm test` → FALHA.
- [ ] **Step 3:** Implementar (token: `crypto.randomBytes(32).toString('hex')`). Template: parâmetro `ResendSecret` (`NoEcho`), variáveis `RESEND_SECRET` e `APP_URL: https://trilho.me`. `deploy.mjs`: exigir `RESEND_SECRET` e passar o parâmetro. `APP_URL` do `.env` local **não** vai para o deploy.
- [ ] **Step 4:** `npm test` → PASSA.
- [ ] **Step 5:** Commit `feat: add password reset by email`.

### Task 4: Client

**Files:**
- Create: `client/src/components/CompleteAccountModal.jsx`, `ProfileModal.jsx`, `ResetPasswordModal.jsx`
- Modify: `client/src/api/api.js`, `AuthModal.jsx`, `App.jsx`, `App.css` (só o que faltar)

**Interfaces:**
- `api.js`: `register(name, email, password)`, `getMe()`, `updateMe(patch)`, `changePassword(currentPassword, newPassword)`, `forgotPassword(identifier)`, `resetPassword(token, password)`

- [ ] **Step 1:** `AuthModal`: campo E-mail no cadastro; login rotulado `Usuario ou e-mail`; link `Esqueci minha senha` que mostra um campo e responde `Se existir uma conta com e-mail, enviamos um link.`
- [ ] **Step 2:** `CompleteAccountModal` (fixo, sem fechar): nome, `@usuario` somente leitura com `Voce ainda pode entrar com ele, e agora com seu e-mail tambem.`, e-mail, `Salvar`, e um link `Sair`. `App` chama `getMe()` ao autenticar e mostra o modal só se a resposta vier com `email: null` (se a chamada falhar, não trava); o shell fica `is-locked`.
- [ ] **Step 3:** `ProfileModal` (padrão do `CalendarSettings`): dados (nome, usuário fixo, e-mail; pede senha atual se o e-mail mudou), troca de senha (atual, nova; salva o token novo) e `Sair`. No cabeçalho, o botão `Perfil` substitui o `Sair`.
- [ ] **Step 4:** `ResetPasswordModal`: com `?reset=` na URL ele tem prioridade sobre os outros; senha nova; no sucesso `saveSession` e `history.replaceState` para tirar o token; no erro, mensagem e botão para voltar ao login.
- [ ] **Step 5:** `npm test`, `npm run lint`, `npm run build` em `client/` → sem erro. Rodar os dois servidores e percorrer no navegador, em largura de celular e desktop: cadastro, conta antiga sem e-mail, perfil, troca de senha, esqueci + reset (e-mail real em `trilho_dev`).
- [ ] **Step 6:** Atualizar a seção de autenticação do `CLAUDE.md` e os `CLAUDE.md` de `server/` e `client/`; commit `feat: add account completion, profile and password reset screens`.

### Publicação (só com o ok do usuário)

1. Domínio `trilho.me` como Verified no Resend.
2. `npm run deploy` em `server/`.
3. Merge em `main` e push (Vercel publica o client).
