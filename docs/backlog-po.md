# Outra Vida — Backlog do PO

> Rodada seguinte ao commit `a28c87d` (personalidade, sociedade, família, finanças, novo visual).
> Origem: feedback do dono do produto — *"meio sem propósito de vida e bem monótono… não tem nada grandioso… faz concurso e tal e acabou por aí"* e *"não entendi o +1 ano se lá em cima tem um botão para passar o 2x"*.

---

## 1. Diagnóstico

O jogo tem **muito sistema e pouca história**. O conteúdo é grande (9 concursos até desembargador, política até Presidente, redes sociais com fama, empresas com filiais, filhos com vida própria, países), mas nada disso vira **objetivo**, **tensão** ou **memória**. O que vi no código:

1. **Não existe meta dentro da vida.** O jogador nasce e aperta `+1 ano`. O único objetivo é o *desafio* (`modulos/jogo.js`, `DESAFIOS`), que aparece num modal ao nascer e depois some: não aparece na tela principal, não mostra progresso nem marcos. As `CONQUISTAS` (`data.js`) são uma lista de checagem que a vida não acompanha.
2. **O que é grandioso já existe, mas passa sem cerimônia.** Virar Presidente (`sociedade.js`, `CARGOS_POL`) devolve **uma string** (`🗳️ ELEITO(A)! Você virou Presidente…`) que vira toast e uma linha no diário, com o mesmo peso de "você achou R$ 30 no chão". Passar para juiz, chegar a CEO e ter uma empresa de R$ 10 mi seguem o mesmo padrão. O jogador não *sente* que chegou lá, então acha que não tem nada lá.
3. **Os eventos não deixam consequência.** `anoEventos()` sorteia até 2 eventos dos ~80 de `EVENTOS`, cada um resolvido na hora. O amigo que pediu dinheiro emprestado não volta, a paixão da escola some, o rival do recreio nem tem nome fixo (`nomeAleatorio()` novo a cada vez). Sem continuidade não há história, e sem história a vida não tem arco.
4. **Muitos anos vazios.** Quando nenhum evento passa no teste `P(e.p)`, entra `ANO_CALMO` ("Foi um ano tranquilo.", "Nada de especial aconteceu este ano."). Na vida adulta estável (concursado, casado) a maior parte dos anos não pede nenhuma decisão. O "concurso e acabou por aí" vem disso: depois da posse, `anoServidor()` só promove de nível sem pedir nada ao jogador.
5. **A morte é um relatório.** `telaMorte()` mostra cidade, ocupação, patrimônio, filhos e geração. Não há julgamento, título nem lembrança dos melhores momentos. É justamente o ponto em que o jogador mais quer saber se a vida valeu a pena.
6. **Há dois controles de tempo competindo.** Na tabbar fica `#ageBtn` (+1 ano). No HUD ficam `#playBtn` (▶) e `#velBtn` (1x/2x/4x), que só funcionam na aba Vida e param sozinhos em qualquer modal. São três botões para um mesmo conceito, e o feedback mostra que o usuário não entendeu a relação entre eles.
7. **Falta motivo para abrir amanhã.** Não há progressão entre vidas além de selos e conquistas, e não há nada que mude de um dia para o outro. Todas as vidas começam iguais.

**Resumo:** o problema não é falta de conteúdo. Falta **direção** (o que eu quero desta vida?), **memória** (o que já me aconteceu e volta?), **cerimônia** (o momento grande parece grande?) e **veredito** (valeu a pena?).

---

## 2. Visão do produto

**Outra Vida é a máquina de histórias de vida que você conta para os amigos.** Cada vida nasce com um sonho, ganha personagens que voltam, chega a encruzilhadas que mudam tudo e termina com um obituário que resume quem você foi. A promessa é que, em 15 minutos, você viva uma história com começo, meio e fim que nenhuma outra pessoa viveu igual, e que já queira a próxima, de preferência como filho(a) de quem acabou de morrer.

---

## 3. Pilares

1. **Toda vida tem um porquê.** O jogador sempre sabe o que está perseguindo (um sonho, uma meta da década, uma promessa à família) e quanto falta.
2. **O passado volta.** Pessoas e escolhas têm memória. O que você fez aos 15 aparece aos 40.
3. **Momentos grandes parecem grandes.** Picos e quedas têm cerimônia própria (tela cheia, vibração, registro na retrospectiva). O que é banal passa rápido.
4. **Cada fim abre um começo.** A morte rende uma nota, um título e um legado que mudam a próxima vida: herdeiro, origem desbloqueada, a reputação da família.

---

## 4. Épicos priorizados

### Regras de paralelismo (valem para todos os épicos)

| Dono | Arquivos |
|---|---|
| **Back** | `public/modulos/destino.js` (novo), `public/modulos/arcos.js` (novo), `public/data.js` (só para acrescentar dados), **pontos de gancho em `public/app.js`** (lista fechada abaixo) |
| **Front** | `public/modulos/destino-ui.js` (novo), `public/modulos/tempo.js` (novo), `public/index.html`, `public/styles.css` |
| **TL** | Revisão, simulação automática, `sw.js` (lista de cache dos arquivos novos) |

**Pontos de gancho que o back acrescenta em `app.js`** (o front não mexe em `app.js`):
- `hook('morrer', causa)` dentro de `morrer()`, depois do `S.cemiterio.unshift`, para o módulo completar a entrada com nota, título e momentos.
- `hook('topoVida')` em `telaVida()`: HTML que entra entre o cartão de perfil e o diário (é onde fica o card do sonho). Hoje `secao` não é chamado na aba Vida.
- `hook('topoNova')` em `telaNova()`: HTML acima do cartão de criação (melhor nota e últimas vidas).
- Em `proximoModal()`: aceitar `m.classe` e acrescentá-la ao `.sheet`, para o front estilizar "momento grande" (`classe: 'momento'`).
- Registrar `<script>` dos módulos novos em `index.html`. **Exceção:** essa linha é do front, que é dono do `index.html`. Ordem: `destino.js`, `arcos.js`, `destino-ui.js`, `tempo.js`, antes de `app.js`.

**Contrato back → front** (combinado antes de começar, para trabalharem em paralelo com dados falsos):

```js
// exposto por destino.js
globalThis.DESTINO = {
  sonhoAtual(),        // { id, icone, nome, frase, marcos:[{id,nome,feito,idade}], pct } | null
  metaDecada(),        // { id, nome, desc, prazo, pct } | null
  momentos(),          // [{ idade, ano, icone, texto, peso }]  peso 1..5
  retrospectiva(),     // { nota, letra, titulo, epitafio, top:[momentos], sonho:{nome, cumprido, pct}, caminhosNaoTrilhados:[texto] }
  pedirPausa(),        // true se aconteceu algo que o auto-avanço deve parar para mostrar (consome a flag)
};
// estado: V.destino = { sonho, marcos, momentos:[], decada, pausar:false }
```

---

## MVP — próxima rodada

Ordem de prioridade: **E1 → E2 → E3 → E4**. Se a rodada apertar, corta-se o E4 (arcos) para 2 histórias em vez de 4. Os épicos E1 a E3 não são negociáveis.

### E1 · Um botão só para o tempo (resolve a confusão do usuário)

**Objetivo:** um único controle de tempo, que se entende sem explicação e que faz os anos vazios passarem sozinhos.

**Decisão do PO (substitui a ideia 6 do TL):** o TL sugeriu "segurar para avançar". Segurar é difícil de descobrir no celular e conflita com o menu de toque longo do sistema. Proposta:
- **Toque no botão central** = +1 ano (como hoje).
- **Ao lado dele, um interruptor pequeno ⏩ "Pular calmaria"** (dentro da própria tabbar, colado ao botão central). Ligado, o jogo avança sozinho a cerca de 1 ano a cada 0,6 s e **para sozinho** quando surge uma decisão (modal), um momento marcante, um marco do sonho ou uma mudança de década.
- **Removem-se `#playBtn` e `#velBtn` do HUD.** Sem escolha de velocidade, porque a velocidade certa é "até algo acontecer".

Histórias:
- Como jogador, quero um único botão para passar o tempo, para não precisar entender três controles.
- Como jogador, quero pular os anos em que nada acontece, para chegar logo à próxima decisão.
- Como jogador, quero que o avanço automático pare sozinho quando algo importante acontecer, para não perder o momento.

Critérios de aceite:
- [ ] O HUD não tem mais ▶ nem 1x/2x/4x. Nada quebra (`app.js` já testa `if ($('#playBtn'))`).
- [ ] Um toque no botão central avança exatamente 1 ano, em qualquer aba (mantém o comportamento atual de ir para a aba Vida).
- [ ] Com ⏩ ligado, o avanço para em até 1 tick quando: abre um modal, `DESTINO.pedirPausa()` devolve `true`, a vida termina ou o jogador troca de aba.
- [ ] O estado do ⏩ fica visível: botão aceso e o botão central com animação sutil enquanto avança.
- [ ] Funciona com o polegar em tela de 360 px, com área de toque de pelo menos 44 px.
- [ ] Os temas existentes (petróleo, padrão, 8-bit, minimalista) e os modos claro/escuro continuam funcionando.

Divisão:
- **Front:** `modulos/tempo.js` (novo). Reaproveita `AUTO`, `autoPara`, `envelhecer` globais e faz seu próprio `setInterval`, que consulta `modalAberto`, `DESTINO.pedirPausa()` e `tab`. Mexe também em `index.html` (tira os botões do HUD e põe o ⏩ na tabbar) e em `styles.css`.
- **Back:** expõe `pedirPausa()` em `destino.js` e liga a flag ao registrar momento com peso ≥ 3, marco de sonho e virada de década.

---

### E2 · Sonhos de vida (o "porquê")

**Objetivo:** cada vida tem uma ambição clara, visível o tempo todo, com marcos que dão metas de médio prazo. Reaproveita os sistemas que já existem e hoje estão escondidos.

**Como funciona:**
- Dos **12 aos 16 anos**, um evento de "descoberta" oferece **3 sonhos**, escolhidos com base nos traços (`V.pers`), atributos e no que a pessoa já viveu (feira de ciências ganha → Cientista ou Doutor(a); foi bem na festa → Ícone). Também dá para escolher "Ainda não sei", e a pergunta volta aos 18 e aos 22.
- **Crise dos 40:** um evento único permite **trocar de sonho uma vez**. O progresso do sonho antigo vale como "sonho abandonado" na retrospectiva, o que é dramático de propósito.
- Cada sonho tem **4 a 5 marcos**. Cada marco cumprido gera momento peso 3, e o último gera peso 5, com tela cheia.

**Sonhos do MVP (8)**, todos sobre sistemas que já existem:

| Sonho | Marcos (resumo) | Sistemas usados |
|---|---|---|
| 🏛️ Mudar o país | vereador → prefeito/deputado → governador/senador → **Presidente** | `sociedade.js` política |
| ⚖️ Fazer justiça | Direito → OAB/analista → delegado ou juiz → **Desembargador** | `CONCURSOS`, `CURSOS` |
| 🏙️ Construir um império | 1º negócio → 3 unidades → R$ 1 mi → **empresa de R$ 10 mi** | `NEGOCIOS`, empresas |
| 🌟 Ser conhecido(a) por todos | 10 mil → 1 mi → 10 mi seguidores → **fama 90** | `personalidade.js` redes |
| 🩺 Salvar vidas | Medicina → SUS ou clínica → pós → **chefe ou referência (topo)** | cursos, `POS` |
| 👨‍👩‍👧‍👦 Uma família grande e unida | casar → 3 filhos → todos formados → **6 netos com relação alta** | `familia.js` |
| 🌍 Ver o mundo | 5 viagens → morar fora → 2 idiomas → **3 países** | `financas.js` países |
| 🏝️ Liberdade financeira | sem dívida → R$ 500 mil → vivendo de renda → **aposentar antes dos 45** | investimentos, `marcos.vivendoDeRenda` |

Histórias:
- Como jogador, quero escolher um sonho na adolescência, para ter um objetivo para esta vida.
- Como jogador, quero ver na tela principal quanto falta para o próximo marco, para saber o que fazer agora.
- Como jogador, quero que cumprir um marco seja uma celebração, para sentir que conquistei algo.
- Como jogador, quero poder mudar de sonho na meia-idade, para a vida poder dar uma virada.

Critérios de aceite:
- [ ] Na simulação, mais de 95% das vidas que passam dos 16 anos recebem a oferta de sonho. A escolha é guardada em `V.destino.sonho`.
- [ ] Os 3 sonhos ofertados variam com traços e atributos: em 1000 simulações, nenhum sonho aparece em mais de 60% ou menos de 15% das ofertas.
- [ ] O card do sonho aparece no topo da aba Vida (via `hook('topoVida')`) com ícone, nome, barra de progresso e o **próximo marco escrito como ação** ("Próximo: candidatar-se a vereador(a) — aba Fazer › Política").
- [ ] Tocar no card abre uma folha com todos os marcos (feito/pendente, idade em que foi feito).
- [ ] Cumprir marco gera modal `classe: 'momento'`, entrada em `V.destino.momentos` e pausa do auto-avanço.
- [ ] Migração: saves antigos sem `V.destino` não quebram. Uma vida já adulta recebe a oferta no próximo ano.
- [ ] Herdeiro (`herdar`) recebe nova oferta de sonho, e uma das 3 opções pode ser "Continuar o sonho de [pai/mãe]" (gancho para o épico de dinastia).

Divisão:
- **Back:** `modulos/destino.js` (dados `SONHOS`, checagem de marcos no hook `ano` e depois de ações, eventos de descoberta e crise dos 40, `migrar`, `nascer`, `herdar`) e os ganchos em `app.js` listados acima.
- **Front:** `modulos/destino-ui.js` (card no `topoVida`, folha de marcos, visual do modal de momento grande com `.sheet.momento`, confete em CSS e `navigator.vibrate` quando houver) e `styles.css`.

---

### E3 · Retrospectiva e obituário (o veredito)

**Objetivo:** a morte vira o clímax. O jogador recebe uma nota, um título e a lista dos seus melhores momentos, e fica com vontade de jogar de novo para ir melhor.

**Como funciona:**
- **Momentos marcantes:** o back registra momentos com peso 1 a 5. Fontes: marcos de sonho, cargos de topo (eleição, posse de juiz, CEO), casamento, nascimento de filho, morte de pais e cônjuge, prisão, falência, loteria, ser cancelado(a), capítulos finais de arcos (E4). Para isso, as strings de retorno existentes são interceptadas **sem editar os módulos alheios**: depois de cada ano, `destino.js` compara o estado antes e depois (cargo, `soc.pol.mandatos`, `V.trab.id`, número de filhos, `V.empresas`). Comparar estados é mais robusto que procurar texto no log.
- **Nota da vida (0–100)** em 4 eixos visíveis: **Sonho** (progresso, 40%), **Pessoas** (relações e família, 20%), **Marca no mundo** (fama, cargo, patrimônio em escala logarítmica, 20%) e **Paz** (felicidade média ao longo da vida e karma, 20%). A letra vai de S, A, B, C, D até "Vida em branco".
- **Título** gerado por regra, original e com humor: "O(a) Presidente que nunca largou o pastel de feira", "Juíza de escola pública", "Milionário solitário", "O(a) avô/avó mais amado(a) de Cuiabá". O título junta um **substantivo** (vem do maior eixo ou do sonho) com um **qualificador** (vem de um contraste: traço, vício, karma, cidade).
- **Epitáfio:** uma frase escolhida pelo maior momento.
- **"Caminhos não trilhados":** 2 ou 3 linhas sobre o que poderia ter sido ("Você recusou a bolsa em Portugal aos 19. Quem sabe?"), tiradas das encruzilhadas e ofertas recusadas.

Histórias:
- Como jogador, quero receber uma nota e um título ao morrer, para saber se a vida valeu a pena.
- Como jogador, quero rever os 5 maiores momentos da vida, para lembrar da história que vivi.
- Como jogador, quero comparar esta vida com as anteriores, para querer bater meu recorde.

Critérios de aceite:
- [ ] `telaMorte` é substituída via `telas.morte` em `destino-ui.js` (os módulos sobrescrevem a base no `Object.assign` do `render()`). Ela mantém herdeiros, "Nova vida" e "Ver diário".
- [ ] A ordem da tela é: lápide → **letra grande animada** → título → os 4 eixos em barras → os 5 maiores momentos (ícone, idade, texto) → caminhos não trilhados → herdeiros e botões.
- [ ] `S.cemiterio[0]` passa a guardar `{ nota, letra, titulo, sonho }`. A tela "Nova vida" mostra a **melhor nota** e as **últimas 5 vidas** com título.
- [ ] **Compartilhar:** botão que gera um cartão em `<canvas>` (nome, datas, letra, título, 3 momentos) e usa `navigator.share` quando houver, ou baixa o PNG quando não houver. Tudo no aparelho.
- [ ] Na simulação (1000 vidas com bot aleatório), a distribuição das letras fica aproximadamente em D 20%, C 30%, B 30%, A 15%, S até 5%. O bot "esforçado" do TL tem média pelo menos 15 pontos acima do bot aleatório, o que prova que a nota responde às escolhas.
- [ ] Os títulos não se repetem demais: em 1000 vidas, pelo menos 40 títulos distintos e nenhum acima de 8%.

Divisão:
- **Back:** em `destino.js`, `retrospectiva()`, registro de momentos, cálculo da nota, gerador de títulos e epitáfios, `hook('morrer')` e `S.cemiterio`.
- **Front:** em `destino-ui.js`, nova `telas.morte`, cartão em canvas, lista de vidas anteriores na tela nova (via `secao` ou, como alternativa, um `topoVida`-like da tela nova: **o back adiciona `hook('topoNova')` em `telaNova()`**). Também `styles.css`.

---

### E4 · Histórias em capítulos (o passado volta)

**Objetivo:** personagens fixos que reaparecem ao longo dos anos com consequência, para que a vida tenha enredo e não só sorteio.

**Motor (back):** `V.arcos = [{ id, cap, proxIdade, dados }]`. Cada arco tem uma condição de início e capítulos, que são funções iguais às de `EVENTOS` (devolvem string ou modal), cada um com intervalo de anos até o próximo. O arco guarda o `id` de uma pessoa real de `V.pessoas` (criada com `novaPessoa`), para que o personagem apareça na aba Pessoas. No máximo **2 arcos ativos** ao mesmo tempo e **1 capítulo por ano**. Capítulos de arco têm prioridade sobre `EVENTOS` comuns.

**Arcos do MVP (4)**, com textos originais:
1. **O(a) rival** (começa entre 7 e 14 anos, numa briga ou prova). Volta no vestibular (disputa a mesma vaga), na carreira (vira seu chefe ou concorrente) e no fim (pede ajuda falido(a), ou aparece no seu velório). As escolhas acumulam *rancor* ou *respeito*, e o desfecho depende disso.
2. **O amor que ficou** (a paixão da escola, ou o ex). Reaparece entre 10 e 25 anos depois: num aeroporto, numa rede social, num hospital. Se você estiver casado(a), é um dilema. Se estiver solteiro(a), é uma segunda chance.
3. **O sócio** (quem abre negócio ou empresta dinheiro a um amigo). Capítulos de confiança, um momento de tentação para os dois lados e um desfecho de traição, redenção ou fortuna dividida.
4. **O segredo da família** (um dos pais revela algo depois dos 18: um irmão ou irmã desconhecido(a), uma dívida antiga, um terreno no interior). Rende de 3 a 4 capítulos com encontro, desconfiança e reconciliação ou disputa de herança.

Histórias:
- Como jogador, quero reencontrar pessoas do meu passado, para sentir que minha vida tem enredo.
- Como jogador, quero que minhas escolhas antigas mudem como a história termina, para sentir que elas importaram.

Critérios de aceite:
- [ ] Na simulação, pelo menos 70% das vidas que passam dos 50 anos têm pelo menos 1 arco iniciado e pelo menos 40% têm pelo menos 1 arco concluído.
- [ ] O personagem do arco é a mesma pessoa (mesmo `id` e nome) em todos os capítulos e aparece na aba Pessoas com um selo "📖 história".
- [ ] Cada arco tem pelo menos 2 desfechos diferentes, ligados a escolhas feitas em capítulos anteriores (verificável forçando escolhas na simulação).
- [ ] O desfecho registra momento peso 4 ou mais e entra em "caminhos não trilhados" quando o arco é abandonado.
- [ ] Se o personagem morrer fora do arco (`anoPessoas`), o arco encerra com um capítulo de luto em vez de quebrar.

Divisão:
- **Back:** `modulos/arcos.js` (motor e os 4 arcos, hook `ano`, `migrar`) e o registro de momentos via `DESTINO`.
- **Front:** selo "história" e linha do tempo do arco na ficha da pessoa. Como `abrirPessoa` fica em `app.js`, o front usa a `secao('pessoas')`: um bloco "📖 Histórias em andamento" no fim da aba Pessoas, em `destino-ui.js`. Também o visual dos capítulos (subtítulo "Capítulo 2 de 4" no modal, via `classe: 'capitulo'`).

---

### Estimativa do MVP

| | Back | Front |
|---|---|---|
| E1 Tempo | pequeno (flag) | **médio** |
| E2 Sonhos | **grande** | médio |
| E3 Retrospectiva | **médio-grande** | **médio-grande** |
| E4 Arcos | **grande** (2 arcos obrigatórios, 4 desejáveis) | pequeno |

O front começa pelo E1 enquanto o back monta o `DESTINO` com dados reais. A partir do E2, o front usa um `DESTINO` falso (stub) até a integração.

---

## Próximas rodadas

### E5 · Encruzilhadas (decisões que mudam a vida) — rodada 2, prioridade alta
De 3 a 5 vezes por vida, uma **escolha irreversível em tela cheia**, com o futuro descrito em duas colunas: aos 17, "fazer faculdade fora do estado ou ficar perto da família"; aos 25, "a vaga segura ou a proposta arriscada"; aos 35, "aceitar a transferência para outro país"; aos 50, "vender a empresa ou passar para o filho". Cada escolha cria tags que liberam eventos, arcos e sonhos e que alimentam "caminhos não trilhados".
- Aceite: toda vida que passa dos 40 tem pelo menos 2 encruzilhadas, e as duas opções de cada uma têm taxa de escolha entre 25% e 75% nos testes com jogadores (nenhuma opção é óbvia).
- Back: `modulos/encruzilhadas.js`. Front: layout de duas colunas, `classe: 'encruzilhada'`.

### E6 · Metas da década (curto e médio prazo) — rodada 2
Aos 20, 30, 40… um cartão **"Década em revista"**: resumo dos 10 anos (dinheiro, pessoas, melhor momento) e a escolha de **1 meta de 3** para a próxima década ("Comprar a casa própria", "Reatar com seu pai", "Correr uma maratona"). Cumprir a meta dá bônus no eixo Paz e um momento.
- Aceite: na simulação, a taxa de conclusão de metas fica entre 35% e 65%. Toda meta é alcançável com as ações que já existem.

### E7 · Carreiras de palco (fama de verdade) — rodada 2–3
A ideia 2 do TL, com ajuste: em vez de criar carreiras do zero, criar **trilhas de fama com shows, contratos e prêmios**: música, ator/atriz, atleta e criador(a) de conteúdo (essa já existe em redes). Cada degrau é uma decisão: gravadora grande × independente, papel na novela × filme autoral, clube rico × seleção. Prêmios anuais ("Troféu Outra Vida" e similares, todos com nomes originais) com cerimônia própria. O pico é escolher entre um show num estádio e uma turnê internacional.
- Também acrescentar topos às carreiras existentes: **Ministro(a) do Supremo** por indicação, para quem é desembargador(a) e conhece o(a) presidente; **General**, com nova trilha militar via concurso; **Unicórnio**, com startup por rodadas de investimento em `NEGOCIOS`.

### E8 · Dinastia (legado entre gerações) — rodada 3
A ideia 5 do TL, ampliada: **reputação do sobrenome** (S.linhagem já existe em `familia.js`), que abre ou fecha portas para os herdeiros; **casa da família** que passa de geração em geração; **metas de dinastia** ("Primeiro(a) doutor(a) da família", "3 gerações no poder", "Recuperar a fortuna perdida pelo avô"); **rixa entre famílias**, em que o filho do seu rival vira rival do seu filho (reaproveita E4); e a nota da dinastia como soma das notas das gerações.

### E9 · Origens desbloqueáveis (meta-progressão) — rodada 3
Na tela "Nova vida", **cartas de origem**: "Filho(a) de feirantes", "Herdeiro(a) falido(a)", "Nasceu no interior", "Filho(a) de artista", "Imigrante", "Gêmeo(a)". Cada origem muda dinheiro, atributos e eventos iniciais e oferece um sonho exclusivo. As origens se desbloqueiam por selos e notas, por exemplo tirar S em qualquer vida ou completar um sonho de cada tipo.

### E10 · Ritmo e compressão do diário — rodada 2 (pequeno)
A ideia 4 do TL: anos sem nada viram uma linha só no diário ("28–31 · anos tranquilos em Curitiba"). Nos anos calmos, o sorteio prioriza eventos com escolha e arcos. A meta é ter decisão relevante em pelo menos 60% dos anos adultos, e não em todos: um pouco de calmaria faz parte do contraste.

---

## 5. Ideias ousadas (diferenciais)

1. **🌅 Vida do Dia (motivo para abrir amanhã).** Todo dia, uma vida com **semente fixa** pela data: mesmo nome, cidade, traços e eventos sorteados para todo mundo que jogar naquele dia. Tudo no aparelho: um PRNG com semente `AAAAMMDD` substitui o `Math.random` só durante essa vida. O jogo guarda a melhor nota do dia e uma **sequência de dias jogados**, e o resultado pode ser compartilhado pelo cartão do E3 ("Vida do Dia 31/12: A, 'A vereadora que fugiu para Lisboa'"). Amigos comparam a mesma vida sem servidor nenhum.
2. **📰 O mundo também envelhece (eras históricas).** Uma linha do tempo do mundo fictício que muda com o ano de nascimento: booms e crises de mercado (o `sorteiaHumor` já existe), ondas tecnológicas que criam profissões novas e matam outras, uma epidemia fictícia, uma Copa sediada no país, uma "febre" de investimento que pode ser bolha. Notícias aparecem no diário ("📰 1998"). Nascer em 1960 ou em 2010 vira outro jogo, o que aumenta muito a rejogabilidade.
3. **🫂 Promessas.** Em momentos-chave, o jogo pede uma promessa: à mãe no leito de morte ("cuide do seu irmão"), ao filho ("eu vou estar na sua formatura"), a si mesmo(a) aos 18 ("nunca vou trabalhar com o que odeio"). Promessa cumprida vale muito no eixo Pessoas e Paz. Promessa quebrada volta como capítulo de culpa. Custa pouco a implementar (tags + checagem) e tem muito peso emocional.
4. **🪞 Carta para o(a) próximo(a).** Ao morrer, o jogador escolhe 1 de 3 "lições" para deixar ao herdeiro ("Não confie em sócio", "Estude", "Aproveite mais"). A lição vira um pequeno bônus ou traço herdado e aparece como carta no nascimento seguinte. Fecha o ciclo e dá vontade de continuar a família.
5. **💀 Fundo do poço → volta por cima.** Quando a vida desaba (dívida pesada, prisão, divórcio e vício juntos), abre um **arco de redenção** com marcos próprios. Uma recuperação completa gera momento peso 5 e o título "Renascido(a)". Transforma a pior vida na melhor história e evita que o jogador desista no meio.
6. **🎂 Os grandes momentos têm cena.** Casamento, formatura, posse, nascimento de filho e eleição ganham um mini-ritual de 1 tela com uma escolha simbólica e barata: o discurso da posse (humilde, ousado ou emocionado), a música da festa de casamento, o nome do primeiro filho escolhido entre 3 sugestões ligadas à família. Cada escolha muda pouco nos números, mas faz o jogador participar do pico.
7. **🔮 Vidas paralelas ("e se...").** Ao fim da vida, num botão "Ver o outro caminho", o jogo resimula em 1 segundo a vida a partir da maior encruzilhada, escolhendo a outra opção com um bot, e mostra o resultado: "Na outra vida você seria B, 'Gerente de banco em Curitiba'". Dá para fazer no navegador porque o motor já roda sozinho. É um gancho forte de curiosidade e reflexão.
8. **🏆 Mural de Lendas.** Um "museu" das suas vidas: estátuas, ou cartões, das vidas S, a árvore de dinastias e recordes ("vida mais longa", "maior queda", "mais pobre a chegar a Presidente"). Os recordes absurdos são metas que o próprio jogador cria.

---

## 6. Métricas para a simulação automática do TL

Rodar pelo menos 1000 vidas por bot. Os bots são **aleatório** (escolhe opções ao acaso, faz ações ao acaso) e **esforçado** (sempre persegue o próximo marco do sonho). Reportar média, mediana, p10 e p90.

| Métrica | Alvo | Por quê |
|---|---|---|
| % de vidas (> 20 anos) com sonho escolhido | ≥ 90% | Pilar 1 |
| Momentos marcantes (peso ≥ 3) por vida que passa dos 60 | mediana ≥ 6, p10 ≥ 3 | Pilar 3: ninguém tem vida sem pico |
| Maior sequência de anos adultos sem decisão (modal com escolha) | mediana ≤ 3, p90 ≤ 6 | Monotonia |
| % de anos adultos (18+) com pelo menos 1 decisão | 55–75% | Ritmo, nem vazio nem cansativo |
| Linhas `ANO_CALMO` por vida | queda de pelo menos 50% contra o `a28c87d` | Monotonia |
| Distribuição das letras (bot aleatório) | D ~20 / C ~30 / B ~30 / A ~15 / S ≤ 5% | Nota com significado |
| Diferença de nota média esforçado − aleatório | ≥ 15 pontos | A nota responde a escolhas |
| % de sonhos cumpridos (bot esforçado) | 30–60% por sonho; nenhum sonho abaixo de 15% ou acima de 80% | Equilíbrio entre sonhos |
| % de vidas (> 50 anos) com arco iniciado / concluído | ≥ 70% / ≥ 40% | Pilar 2 |
| Títulos distintos em 1000 vidas | ≥ 40, nenhum acima de 8% | Variedade da retrospectiva |
| Tempo real estimado por vida (toques × 1 s + modais × 4 s) | 10–20 min | Sessão cabe no ônibus |
| Erros no console / exceções na simulação | 0 | Qualidade |
| Saves antigos (`a28c87d`) carregados e jogados por 30 anos | 100% sem erro | Migração |
| Tamanho de `localStorage` depois de 50 vidas | < 2 MB | Momentos e cemitério não estouram |
| Auto-avanço do E1: % de paradas causadas por momento ou decisão (e não por troca de aba) | ≥ 90% | O ⏩ para no lugar certo |

---

## Fora do escopo (decidido)
- Servidor, contas, ranking online e push notification. A "Vida do Dia" e o compartilhamento cobrem o social sem servidor.
- Monetização e anúncios.
- Reescrever os módulos existentes. Os módulos novos **leem** o estado deles. Quando uma regra antiga precisar mudar, o back abre uma tarefa separada com o TL.
