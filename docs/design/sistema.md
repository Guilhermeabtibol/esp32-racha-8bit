# Outra Vida · sistema de design "cartões"

Referência visual: `conceito-usuario.png` (3 telas à direita). Mockups navegáveis: `mockups.html`
(seletor de tema e de modo claro/escuro; `?theme=padrao&mode=dark&linha=2` também funciona).
Prints: `mockup-claro.png`/`mockup-claro-2.png` e `mockup-escuro.png`/`mockup-escuro-2.png` (tema Petróleo, o tema inicial).
Tokens prontos para colar: `tokens.css`. Tela por tela: `telas.md`.

## 1. Princípios

1. **Cada tela é um assunto e tem uma cor.** Um *hero* colorido no topo diz onde você está e mostra os 2 ou 3 números que importam. Abaixo dele, tudo é cartão.
2. **Uma coisa pede sua atenção por vez.** Cada tela tem no máximo **um** cartão de destaque (laranja): a decisão ou o próximo passo mais importante. Se não houver nada, ele some: nunca mostrar um destaque vazio.
3. **Grade para navegar, lista para agir.** Os cartões de assunto (2 colunas) levam a lugares. As listas (pessoas, vagas, lojas, ativos) têm ação na própria linha.
4. **O diário continua sendo o coração.** O ano que acabou de passar aparece sempre no Início, logo abaixo do hero (ver §3).
5. **Cor nunca vem sozinha.** Estado = cor + ícone/símbolo + texto (`✓ Pronto`, `! Falta`, `▲ subiu 4%`, `🔒 a partir dos 18`).
6. **DOM leve e offline.** Emoji como ícone (nenhuma imagem nova), só CSS, nada de fonte externa. As animações respeitam `prefers-reduced-motion`.
7. **Os quatro temas continuam.** Tudo sai de variáveis: Petróleo e Padrão ficam arredondados, 8-Bit fica quadrado com sombra dura, e o Minimalista fica monocromático (o assunto é dito pelo ícone e pelo título, não pela cor).

## 2. Tokens

O arquivo `tokens.css` é uma **camada derivada**. Ela vem depois dos blocos de tema de `public/styles.css` e não troca nenhuma variável existente; só acrescenta. Variáveis de base usadas: `--bg --surface --surface-2 --text --muted --line --primary --on-primary --accent --ok --warn --bad --bad-soft --good-soft --bar-bg --field-bg --tabbar-bg --radius --radius-sm --bw --border --shadow --shadow-sm --ink --font --age-a/-b/-ring/-text --c-*`.

### 2.1 Comuns (todos os temas)

| Token | Valor | Uso |
|---|---|---|
| `--s-1 … --s-8` | 4, 8, 12, 16, 20, 24, 32px | espaçamentos |
| `--fs-num` | 28px | número grande do hero (R$ 42.000) |
| `--fs-h1` / `--fs-h2` | 20 / 17px | título do hero / do cartão de destaque e da folha |
| `--fs-card` / `--fs-body` | 15 / 15px | título de cartão e de item / texto |
| `--fs-sub` / `--fs-label` | 12.5 / 11.5px | subtítulo de estado / rótulo de barra e da tabbar |
| `--tap` | 44px | alvo de toque mínimo (já existia) |
| `--tela-pad` | 14px | margem lateral |
| `--card-radius`, `--card-radius-sm` | = `--radius`, `--radius-sm` | 0 no 8-Bit |
| `--card-pad` / `--card-gap` / `--card-min-h` | 14 / 10 / 96px | cartões |
| `--icon-box` | 36px | quadradinho do ícone no cartão |
| `--hero-radius` | 26px (0 no 8-Bit e no Minimalista) | cantos de baixo do hero |
| `--tabbar-h` / `--age-size` | 60 / 62px | tabbar e botão +1 ano |
| `--barra-h` | 8px (10 no 8-Bit) | barras de atributo |
| `--st-feliz/-saude/-intel/-beleza` | `var(--c-*)` com reserva | O 8-Bit ganhou `--c-*` próprios. |

### 2.2 Cor por assunto

Sete pares fundo/texto por tema e modo: `--sec-inicio`, `--sec-carreira`, `--sec-financas`, `--sec-familia`, `--sec-fazer`, `--sec-ajustes` e `--sec-memoria` (lápide, Lendas), cada um com o seu `--on-sec-*`. Além deles: `--destaque-bg/--on-destaque`, `--destaque-btn/--on-destaque-btn`, `--dica-bg/--on-dica` e `--hero-deco` (brilho radial; no 8-Bit, pontinhos).

| | Início | Carreira | Finanças | Família | Fazer | Ajustes | Destaque | Dica |
|---|---|---|---|---|---|---|---|---|
| Petróleo escuro | #123c3a | #1d4f73 | #1f4aa8 | #ff9166 (texto escuro) | #5a3f9c | #22383a | #ffa36c | #081213 |
| Petróleo claro | #155a50 | #1d5f8f | #1e4fae | #f59a6e (texto escuro) | #6446b8 | #3f5451 | #f7a072 | #142422 |
| Padrão claro | #16233f | #0d6b63 | #1d4ed8 | #f4a261 (texto escuro) | #6d28d9 | #475569 | #f6a35c | #16233f |
| Padrão escuro | #1b2a4a | #115e59 | #1e40af | #e8924f (texto escuro) | #5b21b6 | #334155 | #e8924f | #0b1020 |
| 8-Bit escuro | #2c2658 | #2f4fc0 | #13673d | #ff6b86 (texto escuro) | #6a3fc4 | #3a3470 | #ffcc33 | #000 |
| 8-Bit claro | #24203f | #1f5fd1 | #0f6b3a | #b8213f | #6b3fc4 | #5d5880 | #f4c95d | #24203f |
| Minimalista | cinza neutro em todos (#161616 / #f4f4f4) | | | | | | invertido (#ededed / #111) | #1f1f1f / #f4f4f4 |

**Contraste conferido por script:** todos os pares passam AA (≥ 4,5:1). O pior caso é Padrão claro · Carreira, com 5,5:1. O texto secundário do hero (`--hero-ink-2`, 86% do texto) fica no mínimo em 4,8:1.

### 2.3 Como a tela escolhe a cor

```html
<section class="tela" data-sec="financas"> … </section>
```

`[data-sec=…]` define `--hero-bg`, `--hero-ink`, `--hero-ink-2` (subtítulo), `--hero-track` (trilho de barra no hero), `--sec-cor` (indicador da tabbar, pílula selecionada, filete do cartão) e `--sec-tint` (fundo do ícone). O **cartão da grade** também pode levar `data-sec`: o cartão "Finanças" no Início ganha o ícone tingido de azul. No Minimalista, `--sec-tint` é cinza e `--sec-cor` é a cor do texto.

Dica de implementação: `render()` põe `data-sec` no `#view` (ou no `<body>`) conforme a aba, e a `meta[name=theme-color]` passa a usar `--hero-bg` em vez de `--topbar-bg`, para a barra de status do celular combinar com o hero.

## 3. Navegação

### 3.1 Estrutura final

```
┌──────────────────────────── tabbar (5 posições) ────────────────────────────┐
│  📖 Início   │  💼 Carreira  │   (＋ 1 ano)   │  💰 Finanças  │  👪 Família   │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Início** (era "Vida", `tab='vida'`): hero da pessoa, **Este ano** (diário), destaque e a grade de assuntos. **Fazer** e **Ajustes** saem da barra: *Fazer* vira cartão na grade do Início e *Ajustes* vira o ⚙️ no hero do Início.
- **Carreira** (`'carreira'`), **Finanças** (`'bens'`), **Família** (era "Pessoas", `'pessoas'`).
- **Os ids internos das abas NÃO mudam** (`vida`, `carreira`, `bens`, `pessoas`, `fazer`, `ajustes`, `morte`, `lendas`, `deus`, `arvore`, `perfil`). Os módulos dependem deles: `secao('pessoas')`, `telas.bens`, a `telas.fazer` de `sociedade.js`, a checagem `tab === 'vida'` em `tempo.js`. Só mudam os rótulos e a barra.
- Telas secundárias (Fazer, Ajustes, Diário completo, Árvore, Perfil, Lendas, Modo Deus) abrem **por cima da aba de origem**: hero com "‹ Voltar", e a tabbar continua visível com a aba de origem acesa. Fazer e Ajustes acendem o *Início*. Árvore acende *Família*.

### 3.2 O botão "+1 ano"

Fica no centro da tabbar, redondo, com 62px, elevado 22px acima da barra e com anel da cor do fundo. É o único elemento que sai da barra, e continua sendo o gesto principal. Rótulo "＋ / 1 ano" e `aria-label="Envelhecer um ano (você tem 27)"`. Toque = `envelhecer()` e volta para o Início (como hoje). O pulso de feedback atual fica, exceto com `prefers-reduced-motion`.

### 3.3 "⏩ Pular calmaria"

Sai da tabbar e vai para o **cabeçalho do cartão "Este ano"** no Início. Faz sentido porque `tempo.js` só anda com `tab === 'vida'`. É uma pílula de 36px de altura, com área de toque de 44px por padding/margem invisível, e `aria-pressed`.

- **Ligado**: o botão central vira **"⏸ Parar"** (classe `.correndo`: fundo `--surface`, contorno `--accent`). Assim o jogador para com o polegar no mesmo lugar, mesmo que o cartão tenha rolado para fora da tela. Em `tempo.js`, basta interceptar o clique do `#ageBtn` quando `ligado` e chamar `parar()`.
- A pílula mostra "⏩ Pular calmaria" desligada e "⏸ Pulando…" ligada. Cor + texto + ícone.

### 3.4 O Diário

- **Início › Este ano**: fica logo abaixo do hero e acima do destaque. Mostra o **último ano** (cabeçalho "📖 2031 · 27 anos"), com no máximo 4 linhas (prioridade: `good`, `bad`, linhas com decisão, resto), e o rodapé "+N acontecimentos" e "Diário completo ›". Quando o ano chega, entra com a animação `.novo` de hoje. Anos calmos comprimidos (`RITMO`) aparecem como "🍃 3 anos tranquilos (24–26)".
- **Diário completo** (`tab='diario'`, subtela do Início): a lista atual de `telaVida()` (`.log` / `.ano`), com o **mais recente em cima** e anos recolhíveis (`<details>`, o ano atual aberto). Também abre da lápide ("📖 Diário").
- Por que não abaixo da grade: com hero + destaque + grade 2×3, o ano novo ficaria abaixo da dobra em 844px. O jogador toca "+1 ano" e tem que ver o que aconteceu sem rolar.

## 4. Componentes

Medidas para telas de 360 a 430px de largura. As classes novas levam o prefixo `ov-`. As que já existem (`.sub-abas .pilula`, `.item`, `.sheet`, `.tabbar`, `.btn`) são mantidas e só mudam de estilo. O CSS de referência de cada uma está em `mockups.html` (bloco "COMPONENTES").

### 4.1 Hero da tela · `.ov-hero`
- **Anatomia**: (linha 1) avatar 48px, nome/título (`--fs-h1`, 1 linha com reticências), subtítulo (`--fs-sub`, `--hero-ink-2`, até 2 linhas) e à direita um bloco numérico (rótulo `--fs-label` + valor 18px ou `--fs-num`). Na linha 2, opcional: barras (§4.2), barra de distribuição (§4.6) ou linha de números. Nas subtelas, "‹ Voltar" no topo (44px).
- **Medidas**: padding `safe-area-top + 10px` / 16px / 16px. Cantos de baixo `--hero-radius`. Altura típica de 150 a 210px; **nunca passa de 38% da tela**.
- **Estados**: *alerta* (dinheiro negativo: **não** pintar o valor de `--bad` sobre o fundo colorido, porque o contraste falha; usar o sinal "−" + o selo "⚠ no vermelho" junto do valor); *Modo Deus*: selo "✨ Deus" ao lado do nome; *preso*: subtítulo "🔒 Presídio · faltam N anos".
- **A11y**: é um `<header>`. O valor do dinheiro tem `aria-label` completo ("Dinheiro: 18 mil e 400 reais"). O ⚙️ é um `<button aria-label="Ajustes">` de 44×44.

### 4.2 Barra de status · `.ov-barra`
- **Anatomia**: rótulo com emoji ("❤️ Saúde"), valor em texto ("82%") e, opcionalmente, a variação do ano ("+2" / "−3") e o trilho `--barra-h` com preenchimento `--st-*`. No hero do Início: grade 2×2 (Saúde, Felicidade, Inteligência, Aparência).
- **Estados**: abaixo de 30 = `⚠` antes do valor (classe `.baixo`), não só cor. 8-Bit: preenchimento em blocos. Minimalista: preenchimento na cor do texto.
- **A11y**: `role="meter" aria-valuenow aria-valuemin=0 aria-valuemax=100 aria-label="Saúde"`. A variação vem em texto.

### 4.3 Cartão de destaque / decisão · `.ov-destaque`
- **Anatomia**: etiqueta em caixa alta (`--fs-label`, "🚀 MEU SONHO · ETAPA 2 DE 5"), título (`--fs-h2`), texto de até 2 linhas, barra de progresso opcional e **2 botões lado a lado** (sim = `--destaque-btn`; não/alternativa = contorno de 2px). Com 1 só ação, o botão ocupa a largura toda.
- **Medidas**: padding 14px, botões de 44px com 8px de espaço, raio `--card-radius`.
- **Estados**: *normal* (laranja); *alerta* (`.alerta`: fundo `--bad-soft`, filete esquerdo de 5px `--bad`, botão `--bad` com texto `--bg`, `role="alert"` só quando surge); *bloqueado* (não existe: se a ação não pode ser feita, o destaque mostra o motivo e o botão vira "Ver como"); *vazio* (o cartão não é renderizado).
- **A11y**: `<section aria-labelledby>`. Botões com verbo ("Ver negócios", não "OK").

### 4.4 Grade de cartões de assunto · `.ov-grade` + `.ov-cartao`
- **Anatomia**: ícone num quadrado de 36px (fundo `--sec-tint`), título (`--fs-card`, negrito), subtítulo de estado (`--fs-sub`, `--muted`, até 2 linhas), valor ou ação opcional ("R$ 8.400" / "Começar ›" em `--accent`), **selo** opcional no canto (`3/12`, `! 38%`, `✓ 2/2`) e filete inferior de 3px com `--sec-cor`.
- **Medidas**: 2 colunas (`.tres` = 3 colunas para ações curtas), espaço de 10px, altura mínima de 96px (84px em `.tres`). A partir de 560px: 3 colunas.
- **Estados**: *vazio* (o subtítulo vira convite: "Nenhum ainda · Começar ›"); *bloqueado* `.bloq` (`disabled`, fundo `--surface-2`, ícone cinza, subtítulo "🔒 a partir dos 18", sem filete); *alerta* (selo `.c-selo.alerta` com "!" + número); *feito* (selo `.ok` "✓").
- **A11y**: cada cartão é um `<button>` com nome acessível = título + subtítulo. O selo leva `aria-label` ("3 de 12 atividades usadas").

### 4.5 Cartão-lista com checklist · `.ov-check`
- **Anatomia**: título com emoji, frase de apoio, linhas de 40px (rótulo à esquerda e estado à direita: "✓ Pronto" em `--ok` ou "! Falta" em `--warn`), e depois os botões: o primário ocupa a largura toda e os secundários ficam 2 lado a lado (`.ov-bts`).
- **Estados**: tudo pronto = primário normal; falta algo = o primário continua ativo, mas o texto de apoio avisa ("Dá para tentar, mas vai pesar"); ação inexistente (API ausente) = o botão **não aparece** (nunca desenhar um botão morto).
- **A11y**: `<ul>`, com o estado sempre em texto e símbolo.

### 4.6 Barra de distribuição · `.ov-dist` + `.ov-leg`
- Unifica o `.iv-dist` e o `.iv-legenda` de `investir.css`. Segmentos de 12px com 3px de espaço, cantos redondos e largura por `flex: <pct>`. A legenda em linha tem quadradinho + ícone + nome + %.
- **Dentro do hero**: as cores vêm de `.d1…d4`, calibradas para fundo escuro (branco, pêssego, azul-claro, verde-claro). No Minimalista, opacidades da cor do texto. **Fora do hero**: usar `--iv-c*` como hoje.
- **Estados**: vazio = trilho inteiro `--hero-track` e a legenda "Nada aplicado ainda". Fatias abaixo de 3% juntam-se em "Outros".
- **A11y**: `role="img"` com `aria-label` listando todas as fatias. A legenda é obrigatória.

### 4.7 Cartão escuro de dica · `.ov-dica`
- Fundo `--dica-bg`, título "💡 Dica do analista" e 1 ou 2 frases. É um aviso contextual, nunca uma ação obrigatória: pode ter 1 link discreto. `role="note"`. Minimalista: fundo neutro com filete esquerdo de 4px.
- Usos: humor do mercado (`humorTexto`), dica do `BALANCO`, recado do Leão, aviso de crise.

### 4.8 Pílulas de sub-aba · `.sub-abas` + `.pilula`
- **Muda**: de grade de colunas iguais (ícone em cima) para uma **linha rolável** com ícone e texto na mesma linha, cabendo 6 ou mais (Carreira pode ter Trabalho, Estudos, Concursos, Negócios, Palco e Política). Altura de 44px, raio 999, selecionada com `--sec-cor` + `--hero-ink`.
- **Estados**: selecionada (cor + negrito + `aria-selected=true`); com aviso (ponto "•" + `aria-label` "Concursos, edital novo"); a pílula selecionada rola para ficar visível (`scrollIntoView({inline:'nearest'})`).
- **A11y**: `role="tablist"`/`role="tab"`, rolagem horizontal sem barra visível, mas com *fade* de 16px na borda indicando que há mais.

### 4.9 Lista de itens · `.ov-lista` + `.ov-item`
- Um cartão contendo linhas de 60px separadas por um filete (e não mais um cartão por linha: economiza sombra e DOM). A linha tem avatar/ícone de 42px, título e sub, mini-barra opcional de 5px, valor à direita e **uma** ação (botão-pílula de 36px de altura, com 44px de toque via padding) ou seta ›.
- **Estados**: `.off` (falecido, requisito faltando: opacidade .62 + texto "Precisa: …"); alerta (valor com "!"); vazio (uma linha "Ninguém por aqui ainda" + convite).
- O `.item` antigo continua valendo onde não migrar (módulos de terceiros); `.ov-item` é o padrão novo.

### 4.10 Folha (modal) · `.sheet`
- **Evento/decisão** (`.modal.centro`): cartão central com emoji de 56px, **etiqueta de categoria** ("DECISÃO · CARREIRA", vem do `cat` de `marcarCat`), título de 20px, texto de 16px e opções empilhadas de 52px. Opções com subtítulo (`o.desc`) mostram a 2ª linha. Primária com `--primary`; `ruim` com texto `--bad` e "⚠".
- **Folha de baixo** (menus com html: pessoa, ativo, dashboard): alça, cantos superiores de 22px, altura máxima de 88dvh com rolagem interna e a barra de ações fixa no pé da folha.
- **Cena / capítulo / década** (`.sheet.capitulo`, `.momento`, `.decada`, `.crise`…): mesma folha, com o hero do assunto dentro (faixa colorida de 8px no topo com `--sec-*` do assunto da cena).
- **A11y**: `role="dialog" aria-modal aria-labelledby` (já existe); foco vai para a 1ª opção; Esc/voltar do Android = última opção neutra, quando existir.

### 4.11 Tabbar · `.tabbar`
- 5 colunas iguais e altura de 60px + `safe-area-bottom`. Cada item tem emoji de 20px e rótulo de 11.5px. O item ativo tem texto `--text` + negrito + emoji colorido + **indicador superior** de 28×3px com a `--sec-cor` da aba + `aria-current="page"`. Os inativos ficam em `--muted` com o emoji dessaturado.
- Some na Nova vida, na lápide e durante o "Ver diário" da morte (como hoje).
- 8-Bit: o +1 ano fica quadrado com sombra dura. Minimalista: +1 ano com `--primary` chapado.

### 4.12 Botões
Os existentes (`.btn`, `.primary`, `.danger`, `.small`, `.big`) continuam. Novos: `.ov-bt` (contorno de 2px na cor primária) e `.ov-bt.pri` (cheio). Todos têm no mínimo 44px. O rótulo é sempre um verbo.

## 5. Acessibilidade (checklist para o front)
- Alvo de toque ≥ 44×44 (pílulas de 36px visuais recebem área extra com padding).
- Contraste AA conferido para todos os pares de tokens. Texto sobre `--destaque-bg` é sempre `--on-destaque`, nunca `--text`.
- Cor nunca sozinha: estados com ✓ / ! / ▲ / ▼ / 🔒 e texto.
- `prefers-reduced-motion`: sem pulso no +1 ano, sem entrada animada do ano e sem `transform` no `:active`.
- Foco visível: `outline: 3px solid var(--accent)` (já existe). Em fundo de hero, usar `outline-color: var(--hero-ink)`.
- Leitor de tela: o cartão "Este ano" é `aria-live="polite"` (no lugar do `#log`, que deixa de ficar vivo na tela cheia).

## 6. Performance
- Nenhuma imagem nova: avatares e ícones são emoji, e as formas são CSS.
- A grade do Início tem no máximo 8 cartões. O diário no Início mostra 1 ano; o diário completo recolhe os anos fechados (`<details>`), o que reduz o DOM em vidas longas.
- Sem `backdrop-filter` nem sombras grandes nas listas (uma sombra por `.ov-lista`, não por linha).
- O `color-mix()` já é usado em `investir.css`. Reserva para navegadores antigos: a própria cor sólida (o `tint` cai para `--surface-2`).
