# API do Trilho: Railway → AWS Lambda

Aprovado em 2026-12-02.

## Intenção
O Railway deixou de ser pago. A API precisa voltar a funcionar sem custo.
Front (Vercel, `trilho.me`) e banco (MongoDB Atlas) não mudam.

## Objetivos / não-objetivos
- API em Lambda, mesmo contrato HTTP; `npm run dev` continua igual.
- Não muda: endpoints, modelos, regras, front (só a `VITE_API_URL`).
- Anti-objetivo: qualquer recurso que gere cobrança relevante.

## Restrições
- AWS CLI 2.0.30, `us-east-1`. Sem SAM/Serverless instalados.
- Segredos vêm de `server/.env`; produção usa `DB_NAME=trilho`.
- Segredos nunca vão para o git nem para o pacote da Lambda.

## Abordagens
1. **Lambda + Function URL via CloudFormation** (escolhida): sem ferramenta
   nova, URL gratuita, funciona com o CLI antigo.
2. API Gateway: pode ser cobrado.
3. SAM / Serverless Framework: exigem instalar ferramentas.

## Como
- `src/app.js` (Express) separado do `listen`; `src/lambda.js` com
  `serverless-http` e conexão Mongo reaproveitada entre invocações.
- `infra/template.yaml` + script de deploy; segredos como parâmetros `NoEcho`
  → variáveis de ambiente da Lambda.
- Custo: Lambda dentro do always-free; S3 do pacote < US$ 0,01; retenção de
  logs curta; concorrência reservada se a conta permitir.
- CORS fica no Express (não duplicar na Function URL).

## Virada
Testar a URL nova → trocar `VITE_API_URL` na Vercel → redeploy.
`JWT_SECRET` diferente do antigo implica um novo login.

## A cargo de quem implementa
Nomes dos recursos, memória/timeout, formato do script.
