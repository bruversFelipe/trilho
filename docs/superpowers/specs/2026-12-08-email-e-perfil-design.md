# E-mail, reset de senha e Perfil

## Por quê

O Trilho vai ficar mais oficial (landing em trilho.me, app em app.trilho.me).
A mudança de endereço vai desconectar todo mundo, e hoje quem esquece a senha
perde a conta. Antes disso, cada conta precisa de um e-mail.

## Objetivos

- Conta logada sem e-mail vê um modal fixo (como o de login) e só continua
  depois de salvar. Mostra nome (editável), usuário (fixo, "você ainda pode
  entrar com ele, e com seu e-mail também") e e-mail.
- Cadastro novo exige e-mail.
- Login aceita usuário ou e-mail.
- Tela Perfil: mudar nome, e-mail e senha.
- "Esqueci minha senha" por e-mail.

## Fora do escopo

- Landing page e mudança para app.trilho.me (próxima etapa).
- Confirmação de e-mail, 2FA, excluir conta, mudar usuário.

## Abordagens para o envio

- **Resend (escolhida):** sem fila de aprovação, 100 e-mails/dia grátis; mais
  uma chave para guardar.
- Amazon SES: mesma AWS, mas a conta está em sandbox.
- Gmail SMTP: imediato, mas sai do endereço pessoal.

## Regras

- E-mail guardado em minúsculas, único (índice único que ignora contas sem
  e-mail).
- Mudar o nome não muda o usuário.
- No Perfil, mudar e-mail ou senha pede a senha atual. No modal obrigatório,
  não.
- Senha nova: mínimo de 6 caracteres (senhas atuais continuam valendo).
- Reset: link de uso único, vale 1 hora, só o hash do token fica no banco. A
  resposta é a mesma exista ou não a conta. No máximo 1 envio por minuto por
  conta.
- Trocar ou redefinir a senha invalida as outras sessões (inclusive o MCP):
  um número de versão da senha entra no JWT e é conferido a cada request.
  Tokens atuais, sem versão, valem como versão 0. Quem troca a senha recebe um
  token novo e continua logado.
- Remetente: `Trilho <nao-responda@trilho.me>`. O endereço do link vem de
  `APP_URL` (hoje `https://trilho.me`).
- Chave em `RESEND_SECRET` (`server/.env` e a stack da Lambda). Nunca vai
  para o client nem para log.

## Ordem para publicar

1. Domínio verificado no Resend.
2. API (`npm run deploy` em `server/`), compatível com o client atual.
3. Client.

## A cargo de quem implementa

Rotas, nomes de campos, textos, layout do Perfil e onde fica o botão no
cabeçalho (seguindo o que já existe no `App.css`).
