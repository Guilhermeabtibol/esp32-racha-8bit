# Outra Vida · especificação tela por tela

Base: `sistema.md` (componentes e tokens) e `mockups.html` (telas 1 a 8). Para cada tela:
**hero**, **destaque**, **grade**, **resto** e **dados**, ou seja, de onde vem cada número (função/variável atual).
Regra geral: **nenhuma função some**. Tudo o que `app.js` e os `*-ui.js` desenham hoje tem lugar abaixo (ver o mapa de migração no §14).

---

## 0. Esqueleto comum

```
<header class="ov-hero" data-sec="…">   ← cor do assunto
<div class="ov-corpo">
   [sub-abas]  [ov-destaque?]  [ov-grade?]  [listas / cartões]  [hook('secao', tab)]
<nav class="tabbar">
```

- O HUD atual (`.topbar.hud`: dinheiro, renda, ano, idade, chips de atributo, ⚙️) **deixa de ser uma barra fixa**. O conteúdo dele vai para o hero do Início, e os heros das outras abas mostram o que importa naquele assunto. O dinheiro aparece em todas as abas: no hero do Início, no de Finanças e, nas demais, como "💵 R$ 18,4 mil" pequeno no canto superior direito do hero (toque = `BALANCO.abrir()`, como o toque no saldo do HUD hoje).
- `hook('secao', tab)` continua sendo colado no fim da tela. Os módulos que hoje desenham `<h3>` + `.card` passam a ser envolvidos pelo front num `.ov-card` (ver o §14); não é preciso reescrever os módulos de uma vez.

---

## 1. Nova vida (`telaNova` + `topoNova` de destino-ui / lendas-ui / vidadodia / deus-ui)
Sem tabbar. `data-sec="inicio"`. Mockup 6.

| Bloco | Conteúdo | Dados |
|---|---|---|
| Hero alto, centralizado | logo (🌱 ou `icons/icon.svg` em 72px), "Outra Vida" e o slogan atual | estático |
| Destaque | **Vida do Dia**: "🌅 Vida do Dia · 02/01", nome e cidade, sequência 🔥, botão "Viver a Vida do Dia"/"Jogar de novo" | `VIDADODIA.info()` / `cartaoDiaria()` (destino-ui) |
| Cartão | "🏆 Sua melhor vida" (letra + nota + nome) | `topoNova()` → `dv-recorde` |
| Trilho rolável | "🃏 De onde você vem": cartas de origem de 118px | `__lendasUI.blocoOrigens()` / `ORIGENS` |
| Cartão formulário | "Quem você vai ser?": 2 escolhas grandes (👦 Menino / 👧 Menina, selecionada com borda `--primary` + ✓), Nome + 🎲, Sobrenome + 🎲, Cidade (select) | `nomeAleatorio`, `SOBRENOMES`, `CIDADES` |
| Cartão | "✨ Nascer no Modo Deus" (interruptor + corpo) | `DEUS_UI.blocoNascer()` |
| Recolhível | "🪦 Últimas vidas" e "📖 Histórias em andamento" | `topoNova()` |
| Link | "🏛️ Mural de Lendas ›" | `__lendasUI.botaoLendas()` |
| **Rodapé fixo** | "🎲 Aleatória" (1fr) + **"Nascer 👶"** (1.4fr, primária, 54px); acima, "Voltar para a vida atual" quando `V && !V.morto` | `#nascer`, `#aleatoria`, `#voltar` |

Manter os ids `#nascer`, `#aleatoria`, `#nCid`, `#nNome`, `#nSob` e `#sexo [data-s]`: lendas-ui escuta `#nascer, #aleatoria` na fase de captura.

---

## 2. Início (`telaVida`, aba `vida`)
`data-sec="inicio"`. Mockups 1 e 7.

### 2.1 Hero
- Avatar `avatar(V.sexo, V.idade)`, nome `nomeCompleto(V)` e o sub "27 anos · Analista júnior" (`ocupacao()`). Numa 2ª linha do sub: "📍 Curitiba · 2031" (`V.cidade`, `anoAtual()`).
- À direita: "Dinheiro" `fmtCurto(V.dinheiro)` e "↗ +R$ 3,1 mil/mês" (`rendaMensal()`). O toque abre `BALANCO.abrir()`. ⚙️ = Ajustes (`#cfgBtn` muda para cá).
- Barras 2×2: Saúde, Felicidade, Inteligência e Aparência (`V.st`, variação `V.st - V.stAntes`).
- Selos: "✨ Deus" (`deus-ui` `seloPerfil` passa a mirar o hero), "🌅 Vida do Dia".
- O cartão de perfil atual (`.perfil-card`: estado civil, filhos, formação, patrimônio) **sai do Início**. Estado civil e filhos vão para o hero da Família, a formação para o hero de Carreira e o patrimônio para o de Finanças.

### 2.2 Este ano (diário compacto)
Ver sistema §3.4. Dados: `V.log[V.log.length-1]` (as linhas `k !== 'idade'`), com ordem de prioridade `good` > `bad` > resto. O "⏩ Pular calmaria" fica aqui (`#pularBtn` muda de lugar; `tempo.js` o procura pelo id). "Diário completo ›" abre `tab='diario'`.

### 2.3 Destaque: "o que pede sua atenção agora"
Função nova `destaqueInicio()` (só leitura). Percorre a lista **em ordem** e mostra **só o primeiro** item que valer:

| # | Condição | Etiqueta · título | Botões | Fonte |
|---|---|---|---|---|
| 1 | Há decisão esperando: `fila.length && !modalAberto` | "⏳ DECISÃO PENDENTE" · título do 1º da fila | "Decidir agora" → `proximoModal()` | `fila` (app.js) |
| 2 | Preso | alerta "🔒 PRESÍDIO" · "Faltam N anos" | "Ver opções" → Carreira (`telaPrisao`) | `sociedade` (`preso()`; expor `SOC.preso()`) |
| 3 | `V.doencas.length` ou `V.st.saude < 30` | alerta "🩺 SAÚDE" · nome da doença | "🏥 Médico · R$ 400" → `fazerAtividade('medico')` / "Depois" | `V.doencas`, `DOENCAS` |
| 4 | `V.dinheiro < 0` | alerta "💸 NO VERMELHO" · "Você deve R$ X" | "Ver balanço" → `BALANCO.abrir()` | `V.dinheiro` |
| 5 | Meta da década com prazo ≤ 2 anos e `pct < 100` | "🎯 META DA DÉCADA · faltam N anos" · `meta.nome` + barra `pct` | "Como chegar lá" → abre o painel Agora | `DESTINO.metaDecada()` |
| 6 | Sonho com próximo marco | "🚀 MEU SONHO · ETAPA k DE n" · ação do próximo marco + barra `pct` | **"Ir para X"** (deep link, ver abaixo) / "Ver o sonho" → `abrirSonho()` | `DESTINO.sonhoAtual()`: `marcos[]` (o 1º com `!feito` dá `acao` e `onde`), `pct` |
| 7 | Sem sonho escolhido e idade ≥ 12 | "✨ ESCOLHA UM SONHO" | "Escolher" → folha de sonhos | `DESTINO.SONHOS` |
| 8 | Criança < 6 | "🧸 PRIMEIROS ANOS" · "Toque em +1 ano para crescer" | nenhum | — |
| 9 | Nada acima | o cartão **não aparece** | — | — |

**Deep link do sonho:** `marco.onde` hoje é um texto como "aba Carreira › Estudos" ou "aba Fazer › Política". Fazer um mapa `{Carreira:'carreira', Bens:'bens', Pessoas:'pessoas', Fazer:'fazer', Estudos:'carreira:estudos', Negócios:'carreira:negocios', Concursos:'carreira:concursos', Política:'fazer', Viajar:'fazer', 'Curso de idioma':'fazer', 'Onde você mora':'bens:resumo'}` → `tab` + `SUB[...]`. Se não casar, o botão vira "Ver o sonho". **Pedido ao back (texto):** nos textos de `destino.js`, trocar "aba Bens" por "aba Finanças" e "aba Pessoas" por "aba Família".

Observação: eventos com escolha (encruzilhadas, oportunidades de meta, década em revista) **continuam como modal na hora**, como hoje. O destaque não os substitui; ele só resgata uma decisão que tenha ficado na fila.

### 2.4 Grade de assuntos (2 colunas, 6 fixos + até 2 contextuais)

| Cartão | Subtítulo de estado (exemplos) | Toque | Fonte |
|---|---|---|---|
| 💼 Carreira | "Promoção em ~2 anos" / "Cursando Direito · ano 3 de 5" / "Desempregada · 14 vagas" / `🔒 a partir dos 6` | aba Carreira | `V.trab`, `ANOS_POR_NIVEL`, `V.edu.facul`, `ocupacao()` |
| 📈 Finanças | "R$ 42 mil aplicados" / "Nada investido ainda" / selo "! no vermelho" | aba Finanças | `totalInvest()`, `patrimonio()` |
| ❤️ Família | "Casada com Davi" / "Namorando Rui" / "Solteira · 3 amigos" | aba Família | `parceiro()`, `V.pessoas` |
| 🎯 Fazer | "9 atividades livres" + selo "3/12" | tela Fazer | `ATIVIDADES`, `V.acoes` |
| 🏡 Casa e carro | "Aluguel, 2 quartos" / "Mora com os pais" / "Casa própria · 🚗 Gol" | Finanças › Bens | `imoveis()`, `V.moraComPais`, `veiculos()` |
| 🚀 Meu sonho | "Etapa 2 de 5" / "Realizado ✓" / "Escolher um sonho" | painel **Agora** (folha de baixo com `cardSonho`, `metaHtml`, liberdade, promessas, redenção e a era do mundo) | `DESTINO.sonhoAtual()`, destino-ui `topoVida()` |
| *contextual* 🏪 Negócio | "Padaria · lucro R$ 80 mil/ano" | Carreira › Negócios | `V.empresas` (só se houver) |
| *contextual* ✨ Poderes | "Modo Deus" | painel Deus | `deus-ui` `topoVida()` (só com poderes) |
| *contextual* 🎤 Palco / 🏛️ Mandato | nível / popularidade | Carreira › Palco / Política | `PALCO.estado()`, `V.soc.pol` |

O painel "Agora" (`ag-painel`) de destino-ui **deixa de ficar no topo do Início** e passa a abrir pelo cartão "Meu sonho". `hookHtml('topoVida')` continua sendo chamado, mas os blocos conhecidos (Agora, faixa de Poderes, promessas, manchetes) são redistribuídos conforme a tabela. Qualquer `topoVida` **desconhecido** de módulos futuros entra abaixo da grade, num `.ov-card`.

### 2.5 Abaixo da grade
- "📰 Manchetes" (era do mundo, `MUNDO.manchetes()`), em lista compacta de até 3 itens.

---

## 3. Diário completo (`tab='diario'`, subtela do Início)
Hero `inicio` curto: "‹ Início", "📖 Diário de Lia", "27 anos vividos · 143 acontecimentos". Corpo: o `.log` atual, com os **anos em ordem decrescente**, cada um como `<details class="ov-card">` (o ano atual aberto) e os anos calmos agrupados (`RITMO.trechos`). Filtros em pílulas: Tudo · Bons · Ruins · Grandes momentos (`l.k`). Também abre da lápide.

---

## 4. Carreira (`telaCarreira` + palco-ui + sociedade + palco)
`data-sec="carreira"`. Mockup 2.

- **Hero**: com emprego, rótulo "Carreira", "💻 Analista júnior" (`emp.icone` + `t.cargo`), "TechSul · 2 anos na empresa" e à direita "Salário R$ 52 mil/ano". Barras: 📊 Desempenho (`t.desemp`) e 🤝 Chefe (`t.chefe.rel`). Variantes:
  - Estudante: "🎓 Direito · ano 3 de 5" + barra de notas (`V.edu.nota`) ou de progresso do curso.
  - Servidor: "🏛️ Servidor(a)" + "próxima progressão em N anos".
  - Sem trabalho: "Desempregado(a)" + "N vagas para você".
  - < 6 anos: hero + o cartão vazio "🧸 Por enquanto, sua ocupação é brincar" (tela atual), sem pílulas.
  - Preso: `telaPrisao` de sociedade, com hero `memoria` e "🔒 Presídio".
- **Pílulas** (linha rolável; só as que existem): 💼 Trabalho · 🎓 Estudos · 🏛️ Concursos · 🏪 Negócios · 🎤 Palco · 🗳️ Política. **Política vira sub-aba** (hoje o `secao('carreira')` de sociedade gruda Mandato/Política no fim de todas as sub-abas). O palco-ui hoje injeta a pílula por DOM; com o `pilulas()` novo, ele deve **registrar** a sub-aba (`SUB_EXTRA.carreira.push({id:'palco', …})`) em vez de injetá-la.

### 4.1 Trabalho
- **Destaque** "⬆️ PRÓXIMO CARGO": o próximo `emp.cargos[t.nivel+1]`, com requisito em texto (desempenho, anos `ANOS_POR_NIVEL`, pós `bonusPos()`). Botões "💪 Trabalhar duro" / "💰 Pedir aumento" (no público: "⏱️ Hora extra"). No topo da carreira, destaque "🏆 Topo da carreira" sem botões. Topos especiais de palco.js (mérito militar, STF, startup) entram aqui como destaque.
- **Grade `.tres` "Ações do ano"**: ⏱️ Hora extra, 💪 Trabalhar duro, 💰 Aumento, 🏖️ Aposentar (`.bloq` "a partir dos 60"), 🚪 Pedir demissão (texto `--bad`, com confirmação). O selo "usos/limite" vem de `usos(k)`.
- **Lista "Chefe"**: linha do chefe (afinidade) → folha com 💬 Conversar · 🍽️ Almoço · 🙇 Puxar saco · 📝 Feedback (`acaoChefe`). Colegas na sub da linha.
- **Lista "Vagas de emprego"** (recolhível, como hoje): abertas primeiro, com "Candidatar" na linha e "Precisa: …" em `.off`.
- Sem emprego: o destaque vira "📋 N vagas abertas para você" → rola até as vagas.

### 4.2 Estudos
- Destaque: escola em curso ("🏫 Ensino médio · notas 72") com "📖 Estudar mais" / "🏃 Matar aula"; faculdade ("🎓 Direito · ano 3 de 5", barra) com "📖 Estudar" / "Trancar"; adulto sem médio: "Fazer supletivo (1 ano)".
- Lista "🎓 Faculdade" (vestibular na linha), "📜 Pós-graduação" (matricular) e "🗣️ Idiomas" (se houver API). Rodapé "🎓 Formação: …".

### 4.3 Concursos
- Destaque: preparo (barra `V.concurso.preparo`) + "📖 Estudar" / "🏫 Cursinho R$ 4.000". Espera de convocação = destaque `alerta` suave "📋 Aprovado(a) fora das vagas".
- Lista "Editais abertos": chance em texto ("chance hoje ~34%"), botão "Prestar (R$ 180)", `.off` com "Precisa: …".

### 4.4 Negócios
- Destaque: sem empresa, "🏪 Abrir o primeiro negócio" (o mais barato que você pode pagar). Com empresa, a empresa principal (lucro do ano ▲/▼, caixa) → `abrirEmpresa(uid)`.
- Lista de empresas (`data-emp`) e depois a grade "Abrir um negócio" com os `NEGOCIOS` (custo, risco em ●○, `.bloq` "falta R$ X"). Startups: selo "🦄 rodada N".

### 4.5 Palco (palco-ui)
- Hero continua de Carreira. O destaque é o nível atual e o próximo (`PALCO.estado()`); a grade `.tres` mostra as `PALCO.acoes()`. Sem trilha: convite na sub-aba Trabalho (como hoje).

### 4.6 Política (sociedade)
- Com mandato: destaque com cargo, partido, "faltam N anos" e barra de popularidade; grade com `ACOES_MANDATO` (`.bloq` se usada). Sem mandato: destaque "Filiar-se" / "🗳️ Eleições". Depois, "📁 Antecedentes" em lista. **Crimes** continuam em Fazer.

### 4.7 CNH
`secaoCNH()` sai de Finanças e vai para uma linha na sub-aba **Estudos** ("🪪 Carteira de motorista · A ✗ B ✓ · 3/20 pontos" → folha com o cartão atual). Motivo: é um "curso"; em Finanças ela só atrapalhava a leitura do dinheiro.

---

## 5. Família (`telaPessoas` + familia + destino-ui + lendas-ui + personalidade)
`data-sec="familia"`; o id da aba continua `pessoas`. Mockup 4.

- **Hero**: "Família" e:
  - com parceiro(a): 2 avatares sobrepostos, "Lia e Davi" e "Casados há N anos · relação ótima (86%)" (ou "Namorando há…"). Palavra da relação: ≥80 ótima · ≥60 boa · ≥40 morna · ≥20 ruim · <20 péssima. O tempo de casados precisa de `p.desde` (**pedido ao back:** gravar `desde = V.idade` em `casar()`; sem isso, mostrar só a relação).
  - sem parceiro(a): avatar próprio + "Família Duarte" + "Solteira · 2 filhos · 3 amigos".
  - criança: avatares de mãe e pai + "Sua família".
- **Destaque** (o primeiro que valer):
  1. Casado(a), ≤ 50 anos, sem filho nos últimos 2 anos → **checklist "👶 Planejar um filho"** (`.ov-check`):
     - Reserva de dinheiro: `V.dinheiro >= 20000` (ou 6× `rendaMensal()`) → ✓ Pronto / ! Falta
     - Casa com espaço: `!V.moraComPais` → ✓ / !
     - Relação boa: `conj.rel >= 60` → ✓ / !
     - Tempo livre no trabalho: `usos('horaExtra') === 0 && usos('duro') < 2` → ✓ / !
     - Botões: **"Tentar ter um filho agora"** → `terFilho(conj)` (com o mesmo limite `lim()` da ficha). "Planejar data" e "Adotar" **só aparecem se o back criar a API** (`FAMILIA.planejar()`, `FAMILIA.adotar()`); hoje não existem. Registrado como pedido no relatório.
  2. Namorando com rel > 55 e ≥ 18 anos → "💍 Pedir em casamento?" (checklist: relação, idade, dinheiro para a festa).
  3. Adulto sem par → "💞 Conhecer alguém": "App de namoro" / "Balada" (`fazerAtividade`).
  4. Pai/mãe com rel < 30 → alerta "Faz tempo que você não fala com Marta" / "Visitar".
- **Grade**: 👵 Meus pais ("Visitar este ano", selo "! 38%" se a relação estiver baixa; → folha com os dois), 🌳 Árvore (`telas.arvore`, "Nª geração"), 📸 Álbum (`DESTINO.momentos().length` + " momentos" → folha com a linha do tempo dos momentos), 📜 Testamento ("Ainda não feito" / "Feito em 2051" → Finanças › Bens › Testamento, fase4-ui), 🧬 Você (traços; → `telas.perfil`, era o `secao('pessoas')` de personalidade), 🏰 Dinastia (se houver; `__lendasUI.cardDinastia()`).
- **Pílulas + lista**: 👪 Família · 🤝 Amigos · 🐾 Bichos · 💔 Ex (as mesmas de hoje) e uma `.ov-lista` com avatar, nome, "Marido · 29 anos", mini-barra de relação, "86%" e ›. Falecidos em `.off` com 🪦. A pílula "🌳 Árvore" sai daqui (vai para a grade).
- `secao('pessoas')` de destino-ui (histórias/arcos) entra abaixo da lista como "📖 Histórias em andamento".

### 5.1 Ficha de uma pessoa (folha de baixo, `abrirPessoa`)
- Topo da folha com faixa `familia`: anel de relação com o avatar (o `anel()` de hoje), nome, rótulo ("Mãe · 58 anos") e "relação 38% · morna".
- Ações em **grade 2 colunas** de botões de 52px (o `.opts` com ≥ 5 já faz isso): Conversar, Passar tempo, Presente (R$ 200), Pedir dinheiro, Casamento, Ter um filho, Dívidas (BALANCO) e Discutir. **As destrutivas** (Terminar, Divorciar) vão para o fim, separadas por um filete, em `--bad` com ⚠. "Fechar" vira o X no canto (44px) + a alça.
- Contador "2 de 3 interações este ano" (`usos('p'+id)`), em texto.

### 5.2 Casal e filhos
- Casal = o hero da Família + o destaque. Filhos: na lista, cada filho com a idade e o selo da fase ("🍼 bebê", "🎒 escola", "🎓 faculdade"; familia.js `anoFilho`). Tocar = ficha.

---

## 6. Finanças (aba `bens`: investir-ui + fase4-ui + financas + balanco-ui)
`data-sec="financas"`. Mockup 3. As 4 sub-abas continuam (`SUB.financas`): 📊 Resumo · 📈 Investir · 🏠 Bens · 🛒 Comprar.

- **Hero por sub-aba**:
  - Resumo: "Finanças", "Saldo R$ 18.400" (`--fs-num`), à direita "Patrimônio R$ 312 mil" e "↗ +R$ 3,1 mil/mês". Barra de distribuição do **patrimônio**: 💵 Caixa · 📈 Investido · 🏠 Bens · 🏪 Empresas (`V.dinheiro`, `totalInvest()`, `valorBem`, `valorEmpresas()`).
  - Investir: "Investimentos", "Total aplicado" (`totalInvest()` + imóveis de renda) e à direita "**Rendeu no último ano**" ▲/▼ (soma de `V.ivAno.cls[k].g + .d`). Distribuição por classe com legenda (o `topo()` de investir-ui vira hero). O jogo é anual: **não** usar "no mês" como no conceito.
  - Bens: "Seus bens", "N bens · valem R$ X".
  - Comprar: "Lojas", "Saldo R$ X" (o `saldoFino()` vira o hero).
- **Resumo**: destaque = a dica mais urgente (no vermelho, Leão a pagar, crise, "Número da Liberdade 34%": `BALANCO.liberdade()`). Grade: 📈 Investido, 🏠 Bens, 💸 Renda passiva, 🛒 Comprar (os `iv-tile` viram `.ov-cartao`), 🏡 Moradia ("Aluguel R$ 18 mil/ano" → folha com os botões Sair de casa/Voltar), 🛡️ Seguros (fase4). Depois o **cartão do Balanço** (`BALANCO.cartao()`, botão "Ver dashboard") e `financas.js secaoBens()` (cartão de crédito, empréstimos) em `.ov-card`.
- **Investir**: grade "Onde investir" = `cartao()` de investir-ui (ícone, nome, risco ●○ + palavra, valor ou "Começar ›"). Classes: Renda fixa, Bolsa, Fundos imobiliários, Cripto, Imóveis para renda, Negócio, Previdência, Obras (fase4). **Cartão escuro "💡 Dica do analista"** = `humorTexto(V.mercado.humor)` + a recomendação do analista de investir-ui. Detalhe de uma classe: hero continua, com "‹ Todas as classes" no hero; a lista de ativos vira `.ov-lista` com "Negociar" na linha; o selo 👍/✋/👎 continua.
- **Bens**: `.ov-lista` dos bens (Vale R$ X · 🏡 você mora aqui / 🔑 alugado) com as ações na folha do bem (Morar, Alugar/Desocupar, Trocar, Vender), em vez de 3 botões pequenos na linha. **Testamento** (fase4, sub 'bens') como `.ov-check`: herdeiros definidos ✓, holding, seguro de vida. Vazio: cartão "📦 Nenhum bem por enquanto" + "🛒 Ver as lojas".
- **Comprar**: 3 cartões recolhíveis (🚗 Veículos, 🏡 Imóveis, 🏬 Comerciais), como em `iv-lojas`; a linha tem preço e "Comprar", e `.off` mostra "falta R$ X". Menor de 18: cartão `.bloq` "🔒 Você poderá comprar a partir dos 18".
- **Dashboard** (`BALANCO.abrir()`): folha de baixo de 88dvh com faixa `financas`, as pílulas de período Ano · Década · Vida (já existe `periodo`) e as seções de balanco-ui (entradas/saídas, fora do caixa, 🦁 Leão, inflação e crises, a receber, velhice, seguros), cada uma num `.ov-card`, e a dica em `.ov-dica`.

---

## 7. Fazer (`telaFazer`, subtela aberta pelo Início)
`data-sec="fazer"`. O id da aba continua `fazer`. Mockup 5.

- **Hero**: "‹ Início", "🎯 Fazer", "O que você faz com o tempo livre deste ano" e à direita "Este ano 3 de 12" (soma de `usos(a.id)` / soma de `a.max` das liberadas).
- **Destaque**: doença → alerta "🩺 Você está com X" + "🏥 Médico · R$ 400" / "Depois" (substitui o `card bad-soft` do fim). Sem doença: nenhum.
- **Grades agrupadas** (cartões com custo e selo de uso `usos/max`, `✓` quando no limite):
  - Corpo e mente: 🏋️ Academia · 📚 Biblioteca · 🧘 Meditar · 🏥 Médico · 🗣️ Curso de idioma
  - Vida social: 🪩 Balada · 💞 App de namoro · 🤲 Voluntariado · 📱 Perfil e redes · ✈️ Viajar · 🛣️ Dar uma volta
  - Sorte e risco: 🎟️ Loteria · 🎰 Cassino · 💉 Plástica · 🦹 Crimes
  - Documentos e poder: 🚦 Autoescola · 🏛️ Política
  - Regra de grupo: uma atividade de módulo desconhecido cai em "Outras".
- Bloqueadas: `.bloq` + "🔒 a partir de N anos", **no fim do grupo**, como hoje.
- Preso: `telaPrisao` (sociedade) no lugar, com hero `memoria`.

---

## 8. Ajustes (`telaAjustes` + jogo + deus-ui + lendas-ui)
`data-sec="ajustes"`, aberta pelo ⚙️ do hero do Início (ou pela lápide). Hero: "‹ Voltar", "⚙️ Ajustes" e "Tudo fica salvo só neste aparelho".

- **Aparência**: grade 2×2 de **cartões de tema** com uma miniatura só de CSS (3 faixas: hero, cartão, destaque nas cores do tema) e o nome, com ✓ no selecionado. Abaixo, um segmento 🌙 Escuro / ☀️ Claro.
- **🎯 Desafio desta vida / 🏅 Selos** (`jogo.js secaoAjustes`) em `.ov-card`.
- **✨ Modo Deus** (`deus-ui blocoAjustes`) em `.ov-card`.
- **💾 Progresso**: lista com ⬇️ Exportar save · ⬆️ Importar save · (em `--bad`) "Começar outra vida".
- **🏆 Conquistas**: grade `.tres` de medalhas (🔒 nas não ganhas) + contador no título; toque = folha com a descrição.
- **🏛️ Lendas** → Mural. **🪦 Cemitério** → `.ov-lista` (o selo ✨ de deus-ui continua funcionando se a lista mantiver o `<h3>` "Cemitério" seguido de `.list`; **atenção**, porque `seloCemiterio()` procura exatamente essa estrutura).

---

## 9. Lápide / morte (`telaMorte` de destino-ui sobrepõe a do app.js)
`data-sec="memoria"`, sem tabbar. Mockup 8.

- **Hero**: lápide de CSS (120×140, arredondada; quadrada no 8-Bit), "Aqui descansa", nome, "2004 – 2087 · viveu 83 anos · de velhice" e a **letra da vida** num círculo `--destaque-bg` (`DESTINO.nota()` / `classeLetra`). Frase do karma em itálico.
- `.ov-card` de ficha com linhas chave-valor (Ocupação, Patrimônio, Filhos, Geração, Sonho ✓/✗).
- Seções de destino-ui, cada uma em `.ov-card`: ⚖️ O que pesou · 📈 A curva da vida · 🌟 Os maiores momentos · 🛤️ Caminhos não trilhados · 📜 A leitura do testamento / 🕊️ A herança (`cartaoHeranca`) · ✉️ Carta para quem continua (lendas-ui) · 🌅 Vida do Dia (compartilhar).
- **Continuar a família**: `.ov-lista` de filhos com "herda R$ X" (`data-herdeiro`).
- Botões: **"🌱 Começar uma nova vida"** (primário, largura toda), "📖 Diário", "🏛️ Lendas" e "🌳 Árvore" (familia `secao('morte')`).

---

## 10. Mural de Lendas (`telas.lendas`, lendas-ui)
`data-sec="memoria"`, abre sem vida (Nova vida) ou com vida (Ajustes/lápide). Hero: "‹ Voltar", "🏛️ Mural de Lendas" e "N vidas vividas neste aparelho".
- Destaque: a **maior lenda** (recorde principal) com a letra.
- Grade `.tres` "🏅 Recordes" (as placas `ld-placa` viram cartões: ícone, rótulo, valor e quem).
- "🗿 Galeria das vidas S" (trilho horizontal de bustos), "🏰 Dinastias" em lista, "🌍 Você na História" e "🏛️ Obras e fundações" em lista, e "✨ Vidas no Modo Deus" por último, com a explicação.

## 11. Modo Deus (`telas.deus`, deus-ui)
`data-sec="fazer"` com selo ✨ (o roxo combina com "poderes"). Hero: "‹ Voltar", "✨ Modo Deus" e "Esta vida não conta para recordes". As seções `secao(id, …)` de deus-ui (Atributos, Dinheiro, Saúde, Pessoas, Personalidade, Carreira e estudos, Destino, Eventos, Tempo) viram **`<details class="ov-card">`** com ícone, título e resumo à direita, como já são hoje, só com o estilo novo. Sliders de 44px de altura de toque.

## 12. Perfil · você (`telas.perfil`, personalidade)
`data-sec="familia"`. Hero: avatar + "Você" + as tags de traços. Cartões: 🧬 Personalidade, 🍎 Hábitos e saúde, ⚠️ Vícios (alerta se houver) e 📱 Redes sociais (seguidores no destaque quando houver perfil).

## 13. Modais

| Tipo | Como fica | Fonte |
|---|---|---|
| **Evento simples** (`!m.html`, 1 opção) | cartão central: emoji de 56px, etiqueta da categoria, título, texto de 16px, "OK" primário | `modal()` / `proximoModal()` |
| **Decisão** (`temEscolha(m)`) | o mesmo cartão central; opções empilhadas de 52px com `o.icone` à esquerda e `o.desc` como 2ª linha; `ruim` em `--bad` + ⚠ | `fila`, encruzilhadas, `oportunidadeMeta` |
| **Cena** (`m.cena`, `.sheet.crise/.historia/.capa/.leao/.liberdade`) | folha grande com faixa de 8px na cor do assunto; as animações de fase4-ui continuam, menos com reduced-motion | lendas-ui, fase4-ui, cenas.js |
| **Capítulo / momento / década** (`m.capitulo`, `.momento`, `.decada`) | cartão central com `cap-sub` virando a etiqueta; a década mostra as metas como **cartões de escolha** (ícone, nome, prazo) em vez de botões | destino.js / destino-ui |
| **Menu com html** (pessoa, ativo, empresa, dashboard) | folha de baixo com alça, rolagem interna e ações no pé | `m.html` |

A etiqueta de categoria vem de `catDoModal(m)` (app.js), que já existe e devolve `m.cat`, 'destino', 'arcos', 'eventos' ou a categoria do BALANCO. Mapa sugerido: 'familia' → "FAMÍLIA" (`--sec-familia`), 'destino' → "DESTINO" (`--sec-inicio`), 'arcos' → "HISTÓRIA" (`--sec-fazer`) e categorias de dinheiro do BALANCO → "DINHEIRO" (`--sec-financas`). Sem categoria (`null`), não há etiqueta e a faixa fica `--line`. Os módulos podem passar `m.cat` para acertar.

---

## 14. Mapa de migração (componente atual → novo)

| Hoje | Passa a ser | Observação |
|---|---|---|
| `.topbar.hud` (dinheiro, renda, ano, idade, chips, ⚙️) | hero de cada tela (`.ov-hero`); chips → `.ov-barra` 2×2 no Início | `hud()` passa a preencher o hero do Início; `#cfgBtn` vai para o hero |
| `.perfil-card` do Início | distribuído: hero do Início / Família / Carreira / Finanças | — |
| `#log .ano` (tela Vida) | "Este ano" (`.ov-card.ov-ano`) + tela Diário completo | `aria-live` vai para o "Este ano" |
| `ag-painel` (Agora, destino-ui) | cartão "🚀 Meu sonho" na grade + folha Agora; destaque do Início | — |
| `dz-faixa` (Poderes) | cartão contextual "✨ Poderes" | — |
| tabbar de 6 posições + `tempo-grupo` | tabbar de 5: Início · Carreira · (+1 ano) · Finanças · Família | Fazer → cartão do Início; Pessoas → Família; Bens → Finanças (o investir-ui já renomeia) |
| `#pularBtn` na tabbar | pílula no cabeçalho do "Este ano"; +1 ano vira "⏸ Parar" quando ligado | `tempo.js`: interceptar `#ageBtn` |
| `.sub-abas` em grade (ícone em cima) | `.sub-abas` em linha rolável (ícone ao lado) | mesma marcação `data-sub`, só muda o CSS |
| `.card` genérico com `<h3>` fora | `.ov-card` com o título dentro | os módulos seguem gerando `<h3>`+`.card`; um wrapper do front junta os dois |
| `.list` + `.item` (um cartão por linha) | `.ov-lista` + `.ov-item` (linhas num cartão só) | `.item` antigo continua estilizado |
| `details.secao` (vagas, cursos, lojas) | `details.ov-card` com `summary` de 56px | — |
| `.iv-tile` / `.iv-card` / `.iv-grade` | `.ov-cartao` / `.ov-grade` | investir-ui: trocar as classes, manter os `data-*` |
| `.iv-topo` + `.iv-dist` + `.iv-legenda` | hero de Finanças + `.ov-dist` + `.ov-leg` | — |
| `.iv-saldo` (saldoFino) | número do hero (Bens/Comprar) | — |
| `.iv-analista`, `bl-dica` | `.ov-dica` | — |
| `.iv-menor`, `.iv-vazio` | `.ov-cartao.bloq` / estado vazio do cartão | — |
| `card bad-soft` (doença em Fazer) | `.ov-destaque.alerta` | — |
| `.acts .btn` (ações de trabalho/escola) | grade `.ov-grade.tres` com selo de uso, ou botões do destaque | — |
| `secaoCNH()` em Bens | linha em Carreira › Estudos | — |
| `secao('carreira')` de sociedade (Mandato/Política no fim de tudo) | sub-aba 🗳️ Política | — |
| pílula "Árvore" em Pessoas | cartão "🌳 Árvore" na grade da Família | — |
| `secao('pessoas')` de personalidade ("🧬 Você") | cartão "🧬 Você" na grade da Família | — |
| seletor de tema `.seg` | cartões de tema com miniatura | — |
| `.lapide` | hero `memoria` com lápide de CSS | — |
| `.modal.centro .sheet` / `.sheet` | mesmos, + etiqueta de categoria e faixa de cor | — |

## 15. Ordem sugerida de implementação (para o front)
1. `tokens.css` + `data-sec` no `#view` + estilos novos de `.sub-abas`, `.ov-card` e `.ov-lista` (ganho visual em tudo, sem mudar HTML).
2. Tabbar de 5 + Fazer/Ajustes como subtelas + `#pularBtn` no Início + "⏸ Parar".
3. Início: hero, Este ano, `destaqueInicio()`, grade e Diário completo.
4. Finanças (as classes de investir-ui já são quase iguais), Família (checklist) e Carreira (pílulas registradas, Política).
5. Modais, lápide, Lendas, Deus e Ajustes.
6. Conferir cada tema × modo (os 4 × 2) com o seletor de `mockups.html` como referência.
