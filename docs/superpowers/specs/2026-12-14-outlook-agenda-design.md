# Outlook junto com o Google Agenda

Status: aprovado em 2026-12-14.

## Intenção
O Trilho como centralizador: compromissos do Google Agenda **e** do calendário
do Outlook aparecem sozinhos, sem digitar duas vezes.

## Objetivos / não-objetivos
- Google e Outlook conectados ao mesmo tempo, mão única (agenda → Trilho).
- Fora: escrever no Google/Outlook, OAuth, mais de um link por provedor.
- Anti-objetivos: os mesmos de `2026-12-07-google-agenda-design.md`
  (duplicar, perder tarefa criada no Trilho, vazar o link), mais: uma agenda
  apagar ou derrubar o que veio da outra.

## Abordagens
1. **Link iCal publicado do Outlook** (escolhida): reaproveita leitura e sync;
   pode demorar horas para atualizar; a empresa pode bloquear a publicação.
2. Login Microsoft (OAuth + Graph): atualiza mais rápido, bem mais código,
   pode exigir aprovação do TI.

## Como
- Tela "Agenda" com um bloco para Google e outro para Outlook (link, conectar,
  desconectar, último sync e erro de cada um), com o passo a passo do Outlook:
  Configurações → Calendário → Calendários compartilhados → Publicar um
  calendário → copiar o link ICS.
- Sync independente: falha em um não impede o outro.
- Mesmo identificador nas duas agendas → uma tarefa só, sem ficar alternando
  de dono a cada sync. Identificadores diferentes → aparece duas vezes.
- Mesmas regras do Google: janela −7/+90, fuso `America/Sao_Paulo`, campos que
  vêm da agenda, excluído no Trilho não volta, desconectar mantém o importado.
- Link é segredo. Servidor só busca HTTPS nos hosts conhecidos do Outlook
  (`outlook.office365.com`, `outlook.office.com`, `outlook.live.com`, `outlook.cloud.microsoft`, caminho
  de calendário publicado `.ics`).
- Quem já tem o Google conectado continua sem precisar refazer nada.

## Restrições
- Toda query filtra por `userId`; toda `Task` passa por `normalizeTask`.
- Testar só contra `trilho_dev`.

## A confirmar com o link real
- Formato exato do endereço (host e caminho) e se ele redireciona (a busca
  atual recusa redirecionamento).
- Fusos com nome do Windows (ex.: "E. South America Standard Time") lidos certo.
- `CLAUDE.md` e a landing/privacidade citam só o Google: atualizar.
