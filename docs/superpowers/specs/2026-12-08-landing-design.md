# Landing page do Trilho

## Por quê

Oficializar o Trilho: trilho.me vira a vitrine e o app passa para
app.trilho.me. Um desconhecido deve entender em segundos o que é e criar
conta. O link também vai para a página do LinkedIn.

A ideia central, de quem criou e usa: **um lugar só** para pendências,
tarefas, tarefas com hora e os compromissos da agenda.

## Objetivos

- Moderna, enxuta e bonita, com animações e imagens.
- Encontrável por buscadores e por assistentes de IA.
- Rápida no celular: LCP < 2,5 s, CLS < 0,1, Lighthouse ≥ 95 em
  Performance, SEO e Acessibilidade.

## Não é

- Blog, outros idiomas, modo escuro, preços, analytics.
- Mais um "organize sua vida" genérico. Nada de depoimento, número ou selo
  inventado, mesmo que as skills de GEO sugiram.
- Promessa de sincronização com o Google: a agenda é **só leitura**.

## Como construir

Escolhida: **HTML, CSS e pouco JavaScript com Vite**, em `site/`. Texto pronto
no HTML e carga leve. Descartadas: Astro (ferramenta nova, sobra para uma
página) e React (precisaria pré-renderizar e pesa mais).

## Conteúdo (nesta ordem)

1. **Topo:** H1 "Tudo o que você tem pra fazer, num lugar só." Apoio:
   "Pendências, tarefas e os compromissos do Google Agenda na mesma semana."
   Botões "Criar conta" e "Entrar". Animação: um item entra como pendência,
   ganha um dia, aparece na semana ao lado das reuniões e é concluído.
2. **Pendências:** o que ainda não tem dia, e o que ficou pra trás.
3. **Semana:** horários, arrastar, repetir, e os compromissos do Google.
4. **Metas:** da semana e do ano, com a barra de progresso.
5. **No celular:** a visão em lista.
6. **Perguntas:** é grátis? funciona com Google Agenda? tem app para
   celular? posso recuperar a senha? meus dados são de quem?
7. **Fim:** "Criar conta". Rodapé com Privacidade, LinkedIn (quando existir)
   e contato.

Mais uma página `/privacidade`, curta: o que guardamos (nome, e-mail, senha
protegida, tarefas, link da agenda), para quê, onde, e como pedir exclusão.

Texto em português com acentos, em frases diretas. Toda afirmação precisa
corresponder ao app de hoje (ver `CLAUDE.md`). Antes de publicar, o criador
aprova os textos. O Trilho é grátis; o contato é contato@trilho.me, que
precisa redirecionar para a caixa do criador antes de a página ir ao ar.

## Visual

- Identidade do app: fonte Inter, fundo claro, texto `#1c1917`, e as três
  cores da logo (`#6366f1`, `#22c55e`, `#f59e0b`).
- A semana do topo é desenhada em HTML/CSS. As outras seções usam capturas
  reais do app, com conta de exemplo em `trilho_dev` (nunca dados reais).
- Animações poucas e com função, só `transform` e `opacity`, desligadas com
  `prefers-reduced-motion`. Sem sequestrar a rolagem. A página funciona e se
  lê sem JavaScript.
- Skills em `C:\_bruvers\calendary\.claude\skills`: `design-taste-frontend`,
  `animate`, `emil-design-eng`; revisar com `review-animations`.

## Buscadores e IA

Skills `seo-aeo-best-practices`, `seo-geo`; conferir no fim com `seo-audit`.

- Título, descrição, canonical, Open Graph com imagem 1200×630, favicon.
- `robots.txt` liberando os robôs (inclusive os de IA) e `sitemap.xml`.
- JSON-LD: `SoftwareApplication` e `FAQPage`, iguais ao texto visível.
- `app.trilho.me` com `noindex`.

## Mudança de endereço

- Dois projetos na Vercel: o atual (`client/`) passa para app.trilho.me; um
  novo (`site/`) assume trilho.me.
- Ordem: app.trilho.me funcionando → `APP_URL` da API vira
  `https://app.trilho.me` (deploy) → trilho.me muda para o site.
- O site precisa continuar servindo `/logo-email.png` (usada no e-mail) e
  redirecionar `/?reset=…` para o app, mantendo o código.
- Todos precisam entrar de novo. Antes disso, conferir que as contas ativas já
  têm e-mail.
- Painéis da Vercel e do GoDaddy são feitos pelo criador, com passo a passo.
  A virada só acontece com o ok dele.

## A cargo de quem implementa

Layout das seções, textos além dos fixados acima, ritmo das animações e
estrutura de arquivos.
