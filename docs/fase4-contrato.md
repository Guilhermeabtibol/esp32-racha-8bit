# Fase 4: contrato entre os agentes (TL)

Backlog: `docs/backlog-po-fase4.md`, tudo aprovado pelo usuário (Top 5 + R1–R10 + Q1–Q3).
Jogo: `public/`, JS puro, sem build, módulos em `public/modulos/` registrados em `MODULOS.push({ id, ...hooks })`.
Leia `public/modulos/balanco.js` (exemplo recente de módulo, API `BALANCO`) e o começo de `public/app.js` (hooks).

## Regras para todos
- **Só edite os arquivos que são seus** (tabela abaixo). Se precisar de algo num arquivo de outra pessoa, exponha uma API no seu módulo, ou peça no relatório final.
- `index.html` e `sw.js` são do TL: liste no relatório final os arquivos novos e a ordem em que precisam ser carregados. Os scripts novos entram **depois de `modulos/balanco.js` e antes de `balanco-ui.js`** (backs) e **antes de `app.js`** (uis).
- Tudo em português do Brasil, com comentários em português como os outros módulos. Nada de copiar jogos existentes.
- Saves antigos não podem quebrar. Crie o estado de forma preguiçosa (ex.: `V.leao = V.leao || {...}` em `migrar` e quando usar).
- Vidas no Modo Deus (`V.deus === true`) não contam para recordes e Mural (veja como `dinastia.js` filtra).
- **Vida do Dia:** o módulo `vidadodia.js` troca `Math.random` por um PRNG. Use sempre `R`, `P`, `pick` ou `Math.random` (nunca `crypto`), e não sorteie nada na renderização.
- **Dinheiro:** sempre via `din(x)`. Para a categoria aparecer certa no balanço, embrulhe: `BALANCO.com('minhaCat', () => din(-x))`, e registre a categoria no init: `BALANCO.CATS.minhaCat = { ic: '🦁', nome: 'Imposto de renda' }`. Se for só troca de forma do dinheiro (não é ganho nem gasto), faça também `BALANCO.TRANSF.add('minhaCat')`.
- **Momentos da vida** (nota final): use a API `DESTINO` de `modulos/destino.js` (veja como outros módulos registram momentos com `peso`).
- **Cenas** de tela cheia: veja `modulos/cenas.js` (`modal({ ..., classe: 'cena' })`). O front pode criar classes novas, mas o back deve usar só classes que já existem: `cena`, `momento`, `capitulo`, `carta`.
- **Diário:** `add(texto, tipo)`, onde tipo é `'good'|'bad'|'money'|'dim'|'big'`. Nada de spam: no máximo 1 ou 2 linhas por ano por módulo.
- Modais: `modal({ titulo, texto, opcoes: [{ t, f, ruim, off }] })`. Opções são decisões. Evite abrir mais de 1 modal obrigatório por ano por módulo, e nenhum enquanto `V.idade < 16`, salvo quando fizer sentido.
- Teste com `node --check` e, se quiser, com o simulador `/tmp/ov-test/h.js N rand|bom` (roda N vidas com bot). Ele lê os `<script>` do `index.html`; para incluir o seu módulo antes do TL ligar, rode com `PUB=<cópia de public/ com o seu script no index.html>`.
- Não faça commit nem push.

## Donos dos arquivos

| Agente | Arquivos (criar/editar) | Itens |
|---|---|---|
| **back-A** (finanças da vida) | `app.js`, `modulos/balanco.js`, `modulos/testamento.js` (novo), `modulos/previdencia.js` (novo, opcional: pode ficar em app.js) | Q2, Q3, F1, F4 (motor), R4, R9, R10 |
| **back-B** (mundo do dinheiro) | `modulos/leao.js`, `modulos/crises.js`, `modulos/golpes.js`, `modulos/seguros.js`, `modulos/oportunidade.js` (todos novos) | F2, F3 (incl. inflação, em `crises.js` lendo `MUNDO`), R3, R5, R8 |
| **back-C** (História e pessoas) | `modulos/mundo.js`, `modulos/historia.js`, `modulos/obra.js`, `modulos/ranking.js`, `modulos/casal.js` (novos), `modulos/arcos.js` | F5, R1, R7, R6, R2 (arco do consultor em `arcos.js`) |
| **front** | `styles.css`, `modulos/balanco-ui.js`, `modulos/destino-ui.js`, `modulos/lendas-ui.js`, `modulos/fase4-ui.js` (novo) | Q1 e toda a interface dos itens acima |

## APIs que os backs expõem (o front programa contra isto, sempre com guarda `globalThis.X && ...`)
Os backs podem **acrescentar** campos, mas não mudar os nomes abaixo. Cada back documenta a sua API no topo do arquivo.

- **back-A**
  - `BALANCO.liberdade()` → `{ numero, investido, pct, gastoMedio, passiva, livre: bool, diaLivre: idade|null }`
  - `BALANCO.metas()` → `[{ id, ic, nome, feita: bool, idade|null, pct }]` (escada: reserva, sem dívidas, casa quitada, 1º milhão, renda passiva > contas fixas, Liberdade)
  - `BALANCO.curva()` → `[{ i: idade, p: patrimonio, f: feliz }]` (vida inteira), e `BALANCO.marcosCurva()` → `[{ i, ic, t }]`
  - `BALANCO.aReceber()` → `[{ pessoaId, nome, valor, idade }]` (dívidas de honra, R10), `BALANCO.cobrar(pessoaId)`, `BALANCO.perdoar(pessoaId)`, `BALANCO.emprestarA(pessoaId, valor)`
  - `TESTAMENTO` = `{ pode(), estado(), herdeiros(), definir(partes), doarEmVida(pessoaId, valor), holding(), seguro(ativo), previa() → { bruto, imposto, custoInventario, porHerdeiro: [{ id, nome, valor, rel }] }, leitura(): [{ nome, valor, reacao, texto }] | null }`
  - `PREVIDENCIA` = `{ estado() → { anosContrib, mediaSal, projetada, privada }, aportarPrivada(v), idadeIdeal() }`
  - app.js: `hook('heranca', velho, herdeiros, base)` em `continuarComo` (módulos podem devolver a divisão); a herança entra como categoria `heranca` no 1º balanço do herdeiro; `acao(fn, cat)` com categoria opcional.
- **back-B**
  - `LEAO` = `{ estado(), previa() → { rendaTributavel, aliquota, devido, deducoes, restituicao }, declarar(modo: 'simples'|'completa'|'omitir'), comoAnoPassado() }`. A folha da declaração é um modal aberto pelo back com 3 opções + "como no ano passado"; o front pode decorar com `classe`.
  - `CRISES` = `{ inflacaoAno(), indice(), poderCompra(valor, anoBase), emCrise(), historico() → [{ ano, tipo, queda, escolha, desfecho }] }`
  - `SEGUROS` = `{ lista() → [{ id, ic, nome, premio, ativo, cobre }], contratar(id), cancelar(id) }`
  - `GOLPES` e `OPORTUNIDADE`: só modais e eventos; exponha `estado()` para o dashboard.
- **back-C**
  - `HISTORIA` = `{ feitos() → [{ ano, ic, titulo, manchete }], convocacoes() }` e `MUNDO.feitos()` (o `mundo.js` injeta os feitos nas manchetes)
  - `OBRAS` = `{ lista(), iniciar(tipo), tipos() → [...] }` (o back abre os modais; o front mostra na aba Bens e no Mural)
  - `RANKING` = `{ top(n) → [{ nome, setor, valor, voce: bool, pos }], posicao() }`
  - `CASAL` = `{ perfil(pessoaId), estado() }`

## Onde a interface entra (front)
- **Q1:** painel "Agora" recolhível em `destino-ui.js` `topoVida()` (e `lendas-ui.js` `blocoVida`).
- **Dashboard** (`balanco-ui.js`): barra do Número da Liberdade e escada de metas; linha 🦁 Imposto; "poder de compra"; anotação 📉 nos anos de crise; aba ou seção Ranking; "A receber de pessoas"; renda projetada na velhice; seguros.
- **Aba Bens** (`fase4-ui.js`, via hook `secao(aba)` para 'bens'): Testamento (folha de divisão), Seguros, Obras, Previdência privada.
- **Morte e Mural** (`destino-ui.js` e `lendas-ui.js`): leitura do testamento, curva da vida, "Você na História", obras e fundação.
