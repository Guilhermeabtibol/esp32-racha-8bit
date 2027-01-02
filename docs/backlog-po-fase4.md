# Outra Vida: Backlog do PO, Fase 4

> Rodada seguinte ao commit `5d153ae` (Modo Deus). O balanço financeiro do ano e o dashboard (`modulos/balanco.js` e `balanco-ui.js`) estão em andamento.
> As fases 1 a 3 estão em `docs/backlog-po.md` e já foram entregues: sonhos, retrospectiva, arcos, encruzilhadas, metas da década, palco, Vida do Dia, dinastia, origens, promessas, redenção, eras do mundo, cenas, Mural de Lendas e Modo Deus.

---

## 1. Diagnóstico desta rodada

O jogo já tem **direção** (sonho e meta da década), **memória** (arcos, promessas, dinastia) e **veredito** (nota, título, Mural). Faltam três coisas:

1. **O dinheiro é só um número que sobe.** `din()` soma e subtrai, mas nada *cobra* o jogador. Não existe imposto de renda, inflação ou custo de envelhecer. A aposentadoria do INSS é fixa em R$ 18 mil aos 65 (`anoPensao`, `app.js:344`), e a herança corta 15% sem explicar nada (`continuarComo`, `app.js:195`). Com o balanço pronto, o jogador vai **ver** a vida financeira ano a ano, mas ainda não tem **o que fazer** com essa informação.
2. **O mundo acontece ao redor do jogador, e não com ele.** `mundo.js` gera crises, bolhas, epidemia e megaevento, que aparecem no diário como "📰". Mesmo quem é Presidente, médico ou banqueiro só lê a manchete, como os outros.
3. **Os picos são individuais.** Não há nada que o jogador construa e que **fique no mundo** depois que ele morre, nem nada que o compare com outras pessoas do mundo fictício.

**Tese da fase 4:** transformar o balanço em **jogo** (metas, Leão, crises, herança) e deixar o jogador **entrar na História** do mundo fictício.

---

## 2. Top 5 recomendado para a fase 4

Ordem de prioridade: F1 → F2 → F3 → F4 → F5. As quatro primeiras aproveitam diretamente o balanço. A F5 é a ideia grandiosa da rodada.

### F1 · 🗽 Número da Liberdade e metas financeiras

- **O que o jogador sente e faz:** no dashboard aparece um **"Número da Liberdade"**, que é o gasto anual médio dos últimos 3 anos × 25, com uma barra que mostra o quanto do número o patrimônio investido já cobre. Abaixo da barra ficam **metas financeiras em escada** que o jogador fixa: reserva de emergência de 6 meses de gastos, sair das dívidas, casa quitada, primeiro milhão, renda passiva maior que as contas fixas e, no topo, a Liberdade. No dia em que a renda passiva passa os gastos, acontece a **cena "Dia da Liberdade"**, em tela cheia, com uma escolha: *parar tudo*, *trabalhar só com o que ama* (bônus de felicidade e de sonho) ou *dobrar a aposta* (risco e mais patrimônio).
- **Por que melhora o jogo:** dá **propósito ao dinheiro** em qualquer vida, não só no sonho "Liberdade financeira", e transforma o dashboard num placar de progresso. Também ensina de leve educação financeira, que combina com o gênero.
- **Como difere do que existe:** o sonho 🏝️ continua sendo o sonho. A F1 é uma camada que vale para todo mundo e que **alimenta** o sonho: o marco "vivendo de renda" passa a ler o mesmo cálculo.
- **Esforço:** **M**
- **Arquivos:** back em `modulos/balanco.js` (cálculo do número e das metas a partir de `historico()`) e em `modulos/cenas.js` (novo tipo `liberdade`). Front em `modulos/balanco-ui.js` (barra e escada no dashboard, mini-barra no cartão da aba Bens) e `styles.css`.
- **Critério de aceite:** o Número da Liberdade bate com `gastos × 25`, conferido na simulação. Cada meta cumprida gera momento peso 2 ou 3, e a Liberdade gera peso 4 e cena. Com o bot esforçado, entre 20% e 45% das vidas que passam dos 60 alcançam a Liberdade.

### F2 · 🦁 O Leão (Imposto de Renda anual)

- **O que o jogador sente e faz:** a partir dos 18 anos, quando houver renda tributável, no início de cada ano abre a **"Declaração"**: uma folha curta gerada com os dados do balanço (salário, aluguéis, dividendos, lucro de empresa), com faixas progressivas simplificadas. São 3 escolhas, todas com consequência:
  1. **Simplificada:** rápida e sem risco.
  2. **Completa:** o jogador informa as despesas de saúde, educação, dependentes e previdência privada que já aparecem no balanço e recebe uma **restituição** (pequena vitória, com toast 💸).
  3. **"Esquecer" um rendimento:** paga menos agora, mas deixa uma **pendência oculta**. Entre 1 e 5 anos depois, pode cair na **malha fina** como capítulo "o passado volta", com multa, nome sujo, escândalo (se for político, fama −) e, em casos graves, processo que abre `sociedade.js` (crime).

  Quem contrata um contador (ver R2) recebe a melhor escolha automaticamente.
- **Por que melhora o jogo:** cria um **ritual anual** de decisão com dinheiro (combate os anos vazios), dá sentido moral ao karma e faz o balanço ser usado. O político corrupto ganha um inimigo natural.
- **Esforço:** **M**
- **Arquivos:** back em `modulos/leao.js` (novo: faixas, pendências em `V.leao = { pend:[], pagos, restituido }`, evento da malha fina), `balanco.js` (categoria nova `imposto`) e `sociedade.js` (apenas leitura, para ligar ao crime). Front em `modulos/balanco-ui.js` (folha da declaração com 3 botões e linha "🦁 Imposto" no dashboard).
- **Critério de aceite:** a alíquota efetiva fica entre 0% e 27,5% e é mostrada na folha. Em 1000 vidas, quem sonega tem pelo menos 35% de chance acumulada de cair na malha fina em até 5 anos. A folha pode ser pulada com "Declarar como no ano passado", com 1 toque. No auto-avanço, a declaração não pausa mais de uma vez por década quando o jogador usa "como no ano passado".

### F3 · 📉 O Dia em que o Mercado Caiu (crises com cena e inflação)

- **O que o jogador sente e faz:** quando `mundo.js` abre uma crise ou estoura uma febre (bolha), a manchete deixa de ser só uma linha de diário. Vira uma **cena em tela cheia**: o jogo mostra o patrimônio caindo em tempo real (contador animado, de R$ X para R$ Y, −38%) e pede uma decisão: **vender tudo**, **segurar** ou **comprar mais**. Entre 3 e 5 anos depois vem o **desfecho**, com a comparação: "Se você tivesse segurado, teria R$ Z." Junto vem a **inflação por era**: um índice anual (`mundo.js`) que reajusta as contas (`anoContas`). O dashboard mostra o **"poder de compra"**, que revela que a poupança perde para a inflação. Salário sem reajuste negociado também perde valor real.
- **Por que melhora o jogo:** dá um **momento grandioso e temido** com dinheiro, a maior emoção que falta ao gênero. Nascer em 1929 ou em 2008 do mundo fictício passa a pesar. A carteira de investimentos, hoje passiva, ganha tensão.
- **Esforço:** **M**
- **Arquivos:** back em `modulos/mundo.js` (índice de inflação por ano, flags de início e fim de crise), `modulos/crises.js` (novo: cena, decisão, desfecho agendado em `V.crises`) e leitura de `V.carteira` e `anoInvest`. Front em `modulos/balanco-ui.js` (linha "poder de compra", anotação 📉 nos anos de crise no gráfico) e `cenas` (`.sheet.crise` com contador animado).
- **Critério de aceite:** toda vida com carteira acima de R$ 50 mil que atravessa uma crise recebe a cena uma única vez por crise. O desfecho aparece na janela de 3 a 5 anos com a comparação numérica correta (simulada com a outra escolha). A inflação média de longo prazo fica entre 3% e 7% ao ano, e as contas do balanço refletem o reajuste.

### F4 · 📜 Testamento e a leitura da herança

- **O que o jogador sente e faz:** depois dos 55 anos, ou após um diagnóstico grave, abre a ação **"Fazer testamento"** na aba Bens. O jogador divide o patrimônio entre filhos, cônjuge, netos, uma **causa** (que cria uma fundação com o sobrenome da família) ou **ninguém** (deserdar alguém, com drama). Há também ferramentas de planejamento: **doação em vida** (os filhos recebem agora e a relação melhora), **holding familiar** (paga para montar e reduz o imposto de herança), **seguro de vida** e **previdência com beneficiário**. Na morte, a retrospectiva ganha a cena **"Leitura do testamento"**: cada herdeiro reage de acordo com a relação e o que recebeu. Uma divisão injusta pode abrir o arco **"Briga de herança"** na próxima geração (gancho com `arcos.js` e `dinastia.js`). Quem morre sem testamento vai para o **inventário**, que consome parte do patrimônio e leva anos para liberar o dinheiro.
- **Por que melhora o jogo:** o fim da vida passa a ser **planejado**, e o jogador joga a velhice em vez de apertar +1 ano até morrer. A regra oculta dos 85% vira uma escolha visível. A dinastia ganha tensão real entre irmãos.
- **Esforço:** **G**
- **Arquivos:** back em `modulos/testamento.js` (novo: `V.testamento`, cálculo do imposto de herança e do custo de inventário, aplicação em `herdar` no lugar da divisão fixa), um **gancho novo em `app.js` `continuarComo`** (pedir ao TL: `hook('heranca', velho, herdeiros)`, que devolve os valores) e `dinastia.js` (fundação como meta de dinastia). Front em uma folha de divisão com sliders por herdeiro (`balanco-ui.js` ou `testamento-ui.js`) e na cena da leitura na tela de morte (`destino-ui.js` via `lendas-ui.js`).
- **Critério de aceite:** sem testamento, o resultado é igual ao de hoje menos o custo do inventário, e saves antigos não quebram. Com testamento, cada herdeiro recebe exatamente a fração escolhida, menos o imposto mostrado na folha. Um filho com relação abaixo de 30 que foi deserdado ou recebeu menos de metade da média dispara "Briga de herança" em pelo menos 50% dos casos. A fundação aparece no Mural de Lendas.

### F5 · 🌍 Protagonista da História

- **O que o jogador sente e faz:** os acontecimentos de `mundo.js` passam a **convocar** o jogador quando ele tem o papel certo. Alguns exemplos:

  | Acontecimento do mundo | Papel do jogador | O que ele decide |
  |---|---|---|
  | Epidemia | Médico(a) | Linha de frente, com risco de saúde e momento de herói |
  | Epidemia | Prefeito(a) ou Presidente | Fechar ou não a cidade |
  | Crise | Ministro(a), Presidente ou dono(a) de banco | Plano de resgate |
  | Megaevento esportivo | Atleta | Convocação e final |
  | Megaevento esportivo | Político(a) | Obras superfaturadas ou limpas |
  | Megaevento esportivo | Empresário(a) | Contrato milionário |
  | Nova era tecnológica | Startup | Pivotar para a onda |

  Cada convocação é uma **mini-campanha de 2 a 3 capítulos** com cena própria e desfecho que **entra no próprio mundo**: as manchetes seguintes citam o jogador ("📰 2034: Plano [Sobrenome] tira o país da recessão"). Nas vidas seguintes da mesma semente, o feito aparece como **fato histórico** nas manchetes de era e no Mural.
- **Por que melhora o jogo:** é o maior ganho de "grandioso" possível com o que já existe. Os cargos de topo (Presidente, STF, General, médico chefe, atleta) deixam de ser ponto final e viram **chave para a História**. Mostra que o personagem mudou o mundo, e não só a própria vida.
- **Esforço:** **G** (o motor é M; o conteúdo, de 6 a 8 convocações, é a parte grande)
- **Arquivos:** back em `modulos/historia.js` (novo: tabela de convocações `{evento, papel, caps}` e estado `V.historia`), `mundo.js` (aceitar "feitos" injetados nas manchetes, em `S.mundoFeitos[semente]`) e leitura de `sociedade.js`, `palco.js`, `V.trab` e `V.empresas`. Front em `lendas-ui.js` (selo 🌍 na manchete, seção "Você na História" no Mural) e em `cenas` (`.sheet.historia`).
- **Critério de aceite:** na simulação, pelo menos 30% das vidas com cargo de topo recebem pelo menos 1 convocação. Cada convocação tem pelo menos 2 desfechos com manchetes diferentes. O feito aparece em manchete do próprio jogo nos anos seguintes e, se a vida seguinte nascer na mesma semente de mundo, também aparece nela.

### Estimativa e paralelismo do Top 5

| | Back | Front |
|---|---|---|
| F1 Liberdade | P-M | **M** (dashboard) |
| F2 Leão | **M** | P-M |
| F3 Crise e inflação | **M** | M (contador animado) |
| F4 Testamento | **G** (e 1 gancho em `app.js` pedido ao TL) | M |
| F5 Protagonista | **G** (conteúdo) | P-M |

O front começa pelo dashboard da F1, que depende só de `BALANCO.historico()`. Se a rodada apertar, a F5 sai com 4 convocações em vez de 8, e a F4 sai sem holding nem seguro (fica só a divisão, a leitura e o inventário).

---

## 3. Ideias de reserva

### R1 · 🏛️ A Obra da Vida
- **O que o jogador faz:** financia um **megaprojeto de vários anos**: hospital, escola, estádio, biblioteca ou fundação. Ele paga parcelas anuais (que aparecem no balanço), passa por marcos de obra e pode enfrentar atrasos e desvios. Na inauguração há uma cena, e o nome da obra fica **na cidade**: herdeiros e vidas futuras na mesma cidade veem "Hospital [Sobrenome]" nas manchetes e nos eventos.
- **Por que melhora o jogo:** é um legado físico, a resposta para quem já é rico e pergunta "e agora?".
- **Esforço:** M
- **Arquivos:** `modulos/obra.js` e `S.obras[cidade]` no back; `lendas-ui.js` no front.
- **Aceite:** a obra fica salva entre vidas e aparece em pelo menos 1 evento de uma vida futura na mesma cidade.

### R2 · 🧑‍💼 O(a) consultor(a) financeiro(a)
- **O que o jogador faz:** contrata um NPC fixo (uma pessoa real de `V.pessoas`) que dá **recomendações anuais** a partir do balanço ("Seu gasto com carros é 31% da renda") e cobra uma taxa. Com uma chance escondida, o consultor é um **golpista**: rende muito por 3 anos e depois some com o dinheiro. É um arco com pistas que o jogador atento percebe.
- **Por que melhora o jogo:** dá voz ao dashboard e cria um "o passado volta" financeiro.
- **Esforço:** M
- **Arquivos:** `arcos.js` (arco novo) e `balanco.js` (dica) no back; `balanco-ui.js` no front.
- **Aceite:** pelo menos 2 pistas aparecem antes do golpe, e quem demite o consultor a tempo não perde nada.

### R3 · 🔺 Pirâmide e golpes sofisticados
- **O que o jogador faz:** durante as febres de `mundo.js`, um amigo ou parente convida o jogador para um "clube de investimento". Ele pode **entrar como vítima**, **entrar e recrutar outras pessoas** (lucro e karma −, possível CPI e prisão anos depois) ou **denunciar** (karma +, momento). Há também variantes: falso leilão, falso consórcio e "bilhete premiado".
- **Por que melhora o jogo:** troca o golpe único do Pix (`data.js:490`) por dilemas morais com consequência.
- **Esforço:** M
- **Arquivos:** `modulos/golpes.js` e `sociedade.js` (leitura) no back.
- **Aceite:** quem recruta tem pelo menos 40% de chance de processo em até 6 anos. Cada golpe tem pelo menos 3 desfechos.

### R4 · 🧓 Previdência de verdade
- **O que o jogador faz:** a aposentadoria do INSS passa a depender dos **anos de contribuição e da média salarial**, em vez dos R$ 18 mil fixos. Entra também a **previdência privada** (PGBL/VGBL, que conversa com o Leão da F2) e a escolha de quando se aposentar (antes com desconto, depois com bônus). O dashboard mostra a **"renda projetada na velhice"**.
- **Por que melhora o jogo:** dá motivo para o trabalho formal e cria um planejamento de longo prazo.
- **Esforço:** M
- **Arquivos:** `app.js` (`anoPensao` e `aposentar`, via tarefa com o TL) ou `modulos/previdencia.js` embrulhando as funções; front em `balanco-ui.js`.
- **Aceite:** quem passou 35 anos registrado recebe pelo menos 3 vezes mais que quem nunca contribuiu. Saves antigos mantêm a pensão que já tinham.

### R5 · 🛡️ Seguros
- **O que o jogador faz:** contrata seguros de vida, saúde, carro e residencial. Eventos que hoje só tiram dinheiro (acidente, doença, roubo, enchente) passam a mostrar "🛡️ O seguro cobriu R$ X". Quem não tem seguro leva o golpe inteiro.
- **Por que melhora o jogo:** cria uma decisão de risco contra custo e torna os gastos fixos do dashboard uma escolha.
- **Esforço:** P-M
- **Arquivos:** `modulos/seguros.js` (embrulha `din` negativo em eventos marcados) no back; Bens no front.
- **Aceite:** pelo menos 6 eventos existentes passam a respeitar os seguros. O prêmio anual aparece na categoria própria do balanço.

### R6 · 💑 Dinheiro em casal
- **O que o jogador faz:** o cônjuge ganha um **perfil financeiro** (gastador, poupador ou controlador). Isso gera **brigas por dinheiro**, a escolha entre conta conjunta ou separada, surpresas (dívida escondida do cônjuge) e, no divórcio, **partilha de bens** de verdade, pelo balanço. Os filhos pedem mesada, e "ensinar educação financeira" vira um traço que passa para o herdeiro.
- **Por que melhora o jogo:** o dinheiro vira relação e drama familiar.
- **Esforço:** M
- **Arquivos:** `familia.js` (leitura) e `modulos/casal.js` no back.
- **Aceite:** a relação com o cônjuge varia pelo menos ±10 em anos de aperto financeiro. O divórcio divide o patrimônio segundo a regra exibida.

### R7 · 📰 Ranking dos Mais Ricos
- **O que o jogador faz:** todo ano sai a lista dos **10 mais ricos do país fictício**: NPCs persistentes por semente de mundo, com nome, setor e história. O jogador entra no ranking e sobe, com cena de **capa de revista** ao entrar no Top 10 e ao chegar em 1º lugar. Um NPC do ranking vira **rival bilionário**, reaproveitando o arco do rival.
- **Por que melhora o jogo:** põe o patrimônio em comparação com outros, dá uma meta de topo a quem fica rico e cria um recorde no Mural.
- **Esforço:** M
- **Arquivos:** `modulos/ranking.js` e `mundo.js` (NPCs por semente) no back; `balanco-ui.js` (aba Ranking) no front.
- **Aceite:** os NPCs mudam de patrimônio com as crises e booms. Entrar no Top 10 gera momento peso 4.

### R8 · 🎯 A Oportunidade da Década
- **O que o jogador faz:** uma vez por década aparece **uma aposta financeira única**, com projeção no dashboard: o terreno onde vai passar o metrô, a startup do colega, o imóvel em leilão, comprar a empresa onde o jogador trabalha. A decisão vale tudo ou nada, e o desfecho sai anos depois.
- **Por que melhora o jogo:** cria um pico financeiro previsível por década e combina com a "Década em revista".
- **Esforço:** P-M
- **Arquivos:** `encruzilhadas.js` (tipo financeiro) ou `modulos/oportunidade.js` no back.
- **Aceite:** o valor esperado fica entre −10% e +30%, nenhuma opção domina e pelo menos 25% dos jogadores escolhem cada lado.

### R9 · 📈 A curva da vida
- **O que o jogador vê:** na morte e no Mural aparece um **gráfico do patrimônio e da felicidade da vida inteira**, com os momentos marcantes anotados nos picos e vales ("💍 28", "📉 crise 41", "🗽 Liberdade 52"). Ele pode ser compartilhado no cartão em canvas que já existe.
- **Por que melhora o jogo:** mostra a história num relance e aproveita o balanço. Hoje `MAX_HIST = 30` corta a vida, então é preciso guardar uma série compacta (1 ponto por ano, 2 números).
- **Esforço:** P-M
- **Arquivos:** `balanco.js` (série compacta `V.curva`) no back; `destino-ui.js` e `lendas-ui.js` (SVG) no front.
- **Aceite:** a curva cobre 100% dos anos vividos, custa menos de 3 KB por vida no `localStorage` e mostra pelo menos os 5 momentos da retrospectiva.

### R10 · 🤝 Dívida de honra
- **O que o jogador faz:** o dinheiro emprestado a pessoas (amigo, irmão, filho) vira um **registro persistente** no dashboard, em "A receber de pessoas". Cobrar mexe na relação, perdoar gera karma e momento, e o devedor pode voltar rico anos depois para pagar com juros ("O passado volta").
- **Por que melhora o jogo:** costura finanças com pessoas, um dos pilares do jogo.
- **Esforço:** P
- **Arquivos:** `arcos.js` e `balanco.js` no back.
- **Aceite:** todo empréstimo a uma pessoa aparece no dashboard e tem pelo menos 3 desfechos possíveis.

---

## 4. Melhorias de qualidade e UX no que já existe

### Q1 · O topo da aba Vida está lotado
- **Problema:** `destino-ui.js` `topoVida()` empilha, acima do diário, o selo da Vida do Dia, o card do sonho, a meta da década e o `LU('blocoVida')` (promessas, volta por cima e faixa da era). Em vidas no Modo Deus ainda entra a faixa "✨ Poderes" (`deus-ui.js`). Numa tela de 360 px, o diário, que é o coração do jogo, começa abaixo da dobra, e a fase 4 vai querer pôr mais coisas ali (Liberdade e Leão).
- **Proposta:** trocar a pilha por um **painel "Agora" recolhível**. Recolhido, ele ocupa **1 linha por objetivo** (ícone, nome curto e %), com no máximo 3 linhas visíveis e "+2" para o resto. O sonho fica sempre em primeiro. O toque expande. O estado recolhido fica salvo em `S.prefs`.
- **Esforço:** P-M (front)
- **Aceite:** em 360 × 640, com sonho, meta, 2 promessas e era ativos, a primeira linha do diário fica visível sem rolar.

### Q2 · Regras financeiras ocultas que o balanço vai expor
- **Problema:** a herança usa uma regra fixa de 85% (`app.js:195`) que não é explicada em nenhum lugar. A aposentadoria do INSS é fixa em R$ 18 mil aos 65 para quem não tem emprego (`app.js:347`). Quando o balanço mostrar o dinheiro ano a ano, essas quebras vão parecer bug. A herança também não entra como linha no balanço do herdeiro: `continuarComo` cria um `V` novo com `dinheiro: heranca`, e o primeiro ano do herdeiro começa sem mostrar de onde veio o saldo.
- **Proposta (antes da F4 e da R4):** mostrar na tela de morte e no primeiro ano do herdeiro a **decomposição da herança** (patrimônio, −15% de "custos e impostos de inventário" e divisão por N filhos). Registrar a herança como entrada `heranca` no primeiro período do balanço. Escrever no diário "Aposentadoria mínima do INSS" quando for o piso.
- **Esforço:** P
- **Aceite:** no primeiro dashboard do herdeiro, a soma das entradas bate com o saldo inicial, sem cair em "🔧 Outros ajustes".

### Q3 · "Decisões e atividades" e "Outros ajustes" engolem o balanço
- **Problema:** em `balanco.js`, tudo o que acontece fora da pilha `com()` cai em `avulso`, e o que não passa por `din()` cai em `ajuste`. Isso inclui as ações da aba Fazer, as escolhas de eventos, as cenas, os arcos, as encruzilhadas, o palco fora do `ano()` e o Modo Deus. Numa vida ativa, a maior fatia do gráfico pode ficar sem nome, e o jogador não aprende nada com ela.
- **Proposta:** (a) fazer `acao(fn)` em `app.js` e os modais de `EVENTOS` e `ARCOS` empilharem uma categoria a partir de um campo opcional `cat` ou do tipo do modal (eventos, arcos, encruzilhadas), o que exige 1 gancho pedido ao TL; (b) separar `deus` de `ajuste`; (c) no dashboard, se `avulso` passar de 25% do total, mostrar os 3 maiores lançamentos avulsos com o texto do diário do ano.
- **Esforço:** P-M (back)
- **Aceite:** em 100 vidas simuladas, `avulso + ajuste` fica abaixo de 15% do volume movimentado em média, e o Modo Deus aparece com nome próprio.

---

## 5. Métricas novas para a simulação do TL

| Métrica | Alvo |
|---|---|
| % de vidas (> 60 anos) que chegam à Liberdade (bot esforçado / aleatório) | 20–45% / 3–12% |
| Alíquota efetiva média do Leão (assalariado médio) | 7–15% |
| % de anos adultos com decisão, com o Leão contado | 60–80% (não pode passar disso: a opção "como no ano passado" existe para evitar cansaço) |
| Cenas de crise por vida que passa dos 60 | mediana 1–2 |
| % de vidas (> 60 anos) com testamento feito (bot esforçado) | ≥ 50% |
| Convocações da F5 por vida com cargo de topo | mediana ≥ 1 |
| `localStorage` depois de 50 vidas com balanço, curva e testamento | < 2,5 MB |

## Fora do escopo (mantido)
- Servidor, ranking online e dados reais de mercado. A F3 e a R7 usam só o mundo fictício por semente.
- Regras tributárias reais e detalhadas. O Leão é **simplificado e inspirado** no real, com faixas e nomes próprios do jogo.
