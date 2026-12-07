# Google Agenda no Trilho (via link iCal)

Status: aguardando aprovação.

## Intenção
Compromisso novo no Google Agenda aparece sozinho no Trilho, no mesmo dia e
horário, sem digitar duas vezes.

## Objetivos / não-objetivos
- Mão única: Google → Trilho.
- Fora: escrever no Google, botão "Conectar com Google" (OAuth), várias
  agendas por conta, atualização instantânea.
- Anti-objetivos: compromisso duplicado; perder tarefa criada no Trilho; o
  link secreto vazar (log, resposta da API, repositório).

## Abordagens
1. **Link iCal secreto** (escolhida): sem cadastro no Google Cloud; o Google
   pode demorar horas para atualizar o link.
2. OAuth + API do Google: quase na hora, bem mais código e verificação do
   Google para abrir a outras pessoas.

## Como (propostas, corrija o que quiser)
- A pessoa cola o link numa tela de configuração do Trilho; dá para remover.
- O link fica no `User`, nunca volta para o client. Só aceitar
  `https://calendar.google.com/calendar/ical/...` (o servidor não busca URL
  arbitrária).
- Sincroniza ao abrir/consultar a agenda, no máximo a cada 15 minutos. Sem
  agendador novo na AWS. Se o Google falhar, o Trilho abre normalmente.
- Janela: de 7 dias atrás até 90 dias à frente, incluindo o que já está
  marcado.
- Cada ocorrência vira uma `Task` avulsa (inclusive de evento recorrente),
  identificada por um id externo para não duplicar.
- Mudou ou cancelou no Google: muda ou some no Trilho. Título, dia e horário
  vêm do Google (edição feita no Trilho é sobrescrita); concluído, categoria
  e meta anual são do Trilho e ficam.
- Excluída no Trilho: não volta.
- Remover o link: o que já foi importado fica.
- Horários convertidos para `America/Sao_Paulo`; datas seguem o modelo UTC do
  `CLAUDE.md`. Evento de dia inteiro vira tarefa de dia inteiro.

## Restrições
- Toda query filtra por `userId`; toda `Task` passa por `normalizeTask`.
- Testar só contra `trilho_dev`.

## A cargo de quem implementa
Biblioteca de leitura de iCal, formato do id externo, lugar da configuração na
tela, evento que atravessa a meia-noite, testes (`node:test`).
