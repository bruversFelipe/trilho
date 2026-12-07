# Trilho MCP

Usa o Trilho conversando com o Claude: ver o dia, a semana, as pendências e as
metas do ano, anotar itens, marcar como concluído e mudar de dia (em tarefa
recorrente, só aquela ocorrência). Não faz outras edições nem exclui.

```bash
cd mcp
npm install
npm run login      # usuário e senha do Trilho; a senha não é salva
claude mcp add --scope user trilho -- node "<caminho completo>/mcp/src/server.js"
```

O token fica em `~/.trilho/mcp.json` e não expira: quem copiar o arquivo acessa
a conta. `npm run logout` apaga.

Para apontar para outra API (ex.: a local), defina `TRILHO_API_URL` antes do
`npm run login`. `TRILHO_CONFIG` troca o caminho do arquivo de login.

Testes: `npm test`.
