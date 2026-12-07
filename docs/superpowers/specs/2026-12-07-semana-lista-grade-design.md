# Semana: itens sem horário legíveis e visão Lista no celular

## Intenção
Os ToDos e itens "dia todo" ficam escondidos atrás de "+N mais" e, no celular,
não dá para ler nada. Todos devem aparecer e ser legíveis.

## Objetivos
- Nenhum item sem horário escondido: sai "+N mais" / "mostrar menos".
- Cada dia tem a altura do próprio conteúdo.
- No celular, escolha entre **Lista** e **Grade**.

## Fora do escopo
Visão Mês, Pendências, API, rollover ou "atrasado" em ToDo.

## Abordagens consideradas
- **Lista vertical por dia (escolhida):** legível, vários dias por vez; não
  mostra os horários livres.
- Deslizar para o lado, um dia por tela: o modo "Dia" já cobre.
- Colunas largas com rolagem lateral: só uns 3 dias visíveis.

## Grade (desktop e celular)
- Mostra todos os itens; títulos quebram linha em vez de cortar.
- Colunas com largura igual (`minmax(0, 1fr)`), corrigindo o desalinhamento
  atual no celular.
- Cada célula da faixa termina onde acabam seus itens. A grade de horas começa
  abaixo do dia mais cheio.
- Só a linha dos dias fica fixa no topo; a faixa rola junto com a página.

## Lista (só celular, abaixo de 900px)
- Dias um abaixo do outro, com rolagem contínua; abre em hoje.
- Em cada dia: "dia todo", ToDos, depois tarefas com horário em ordem.
- Título completo, com cor da categoria, concluir com um toque e abrir o modal
  ao tocar no item.
- Dia vazio aparece mesmo assim, com "+ todo".
- Metas da semana continuam fora da lista, como hoje na grade.

## Escolha entre Lista e Grade
- Controle no topo da aba Semana, no padrão `.density-option`.
- Salvo em `localStorage`, como a densidade.
- Dia / 3 dias / Semana só aparece na Grade.

## Decisões propostas por mim
- **Lista é o padrão no celular**, porque resolve a leitura sem configurar nada.
- **Sem arrastar na Lista:** para mudar o dia, abre o item e troca a data.
  Arrastar continua na Grade.

## Atualizar
`client/CLAUDE.md`: remover `STRIP_LIMIT` e documentar a Lista.

## Livre para quem implementa
Componentes, estilos e como reaproveitar o `CalendarScroller`.
