// =====================================================================
//  Módulo: luxo e Vitrine (G10)
//  Lojas de luxo (relógios, joias, arte, moda, barcos, jatinhos e ilha).
//  Os itens ficam em V.luxo.itens (fora de V.bens, para não confundir as
//  telas de veículos e imóveis) e contam no patrimônio (gancho patrimonio).
//  Comprar e vender é troca de forma do dinheiro (categoria 'bens' do
//  balanço); a manutenção e o seguro anuais são gasto (categoria 'luxo').
//  Arte, relógios raros, joias e a ilha valorizam; moda, barcos e jatos
//  desvalorizam. A arte oscila bastante de um ano para o outro.
//
//  Vitrine: até 6 itens expostos. Expor pela primeira vez dá fama e
//  felicidade na hora; depois o efeito decai ano a ano (metade por ano).
//  Conquista 'vitrine' (6 itens ou R$ 20 mi expostos). Modo Deus não ganha
//  conquistas (o app já filtra em checaConquistas).
//
//  API (globalThis.LUXO), sempre com guarda no front:
//    catalogo() → [{ id, cat, ic, nome, preco, precoCheio, manut, dv, desc }]
//    cats() → { relogio: { ic, nome }, ... }
//    itens() → [{ uid, id, cat, ic, nome, compra, valor, var, manutAno, exposto, idade }]
//    comprar(id) → texto   · vender(uid) → texto   · pedirCompra(id) (modal de confirmação)
//    expor(uid) / retirar(uid) → texto
//    vitrine() → { itens, slots, valor, brilho, felizAno }
//    manutencaoAno() → R$ por ano   · total() → valor de tudo
//    adicionar({ cat, ic, nome, dv, vol, manut }, valor, origem) → item (usado pelos leilões)
//    renderLojas() / renderVitrine() → HTML (só desenho, isolado para o redesign)
//  Estado: V.luxo = { seq, itens: [...], vitrineMax } (criado de forma preguiçosa).
// =====================================================================
'use strict';
(function () {
  const SLOTS = 6;
  const CATS = {
    relogio: { ic: '⌚', nome: 'Relógios' },
    joia: { ic: '💍', nome: 'Joias' },
    arte: { ic: '🖼️', nome: 'Arte' },
    moda: { ic: '👗', nome: 'Moda' },
    barco: { ic: '🛥️', nome: 'Barcos' },
    jato: { ic: '🛩️', nome: 'Jatinhos' },
    ilha: { ic: '🏝️', nome: 'Ilha particular' },
  };
  // manut: % do valor por ano (seguro, guarda, tripulação) · dv: valorização média ao ano · vol: oscilação
  const CATALOGO = [
    { id: 'rel_aco', cat: 'relogio', ic: '⌚', nome: 'Relógio suíço de aço', preco: 45000, manut: 0.01, dv: 0.01, vol: 0.03, desc: 'Precisão de relojoeiro e revisão a cada 5 anos.' },
    { id: 'rel_ouro', cat: 'relogio', ic: '⌚', nome: 'Relógio de ouro com complicações', preco: 380000, manut: 0.01, dv: 0.025, vol: 0.05, desc: 'Fases da lua, calendário perpétuo e fila de espera.' },
    { id: 'rel_bolso', cat: 'relogio', ic: '🕰️', nome: 'Relógio de bolso de 1890', preco: 1200000, manut: 0.012, dv: 0.05, vol: 0.08, desc: 'Peça única de um relojoeiro esquecido. Colecionadores babam.' },
    { id: 'joia_perola', cat: 'joia', ic: '📿', nome: 'Colar de pérolas', preco: 60000, manut: 0.005, dv: 0.01, vol: 0.03, desc: 'Clássico que nunca sai de moda.' },
    { id: 'joia_anel', cat: 'joia', ic: '💍', nome: 'Anel de diamante de 3 quilates', preco: 450000, manut: 0.006, dv: 0.015, vol: 0.04, desc: 'Brilha até no escuro (quase).' },
    { id: 'joia_tiara', cat: 'joia', ic: '👑', nome: 'Tiara de uma antiga baronesa', preco: 2500000, manut: 0.008, dv: 0.035, vol: 0.06, desc: 'Tem história, tem certificado e tem fantasma (dizem).' },
    { id: 'arte_grav', cat: 'arte', ic: '🖼️', nome: 'Gravura assinada', preco: 25000, manut: 0.01, dv: 0.03, vol: 0.15, desc: 'Tiragem pequena de um artista local.' },
    { id: 'arte_tela', cat: 'arte', ic: '🎨', nome: 'Tela de pintora em ascensão', preco: 180000, manut: 0.01, dv: 0.05, vol: 0.22, desc: 'Se ela estourar, você acertou. Se não, fica bonito na sala.' },
    { id: 'arte_bronze', cat: 'arte', ic: '🗿', nome: 'Escultura de bronze', preco: 900000, manut: 0.012, dv: 0.04, vol: 0.14, desc: 'Pesa 300 kg. O pedestal vem junto.' },
    { id: 'arte_obra', cat: 'arte', ic: '🖼️', nome: 'Obra-prima modernista', preco: 8000000, manut: 0.015, dv: 0.05, vol: 0.12, desc: 'Já esteve num museu. Agora pode estar na sua parede.' },
    { id: 'moda_grife', cat: 'moda', ic: '👜', nome: 'Guarda-roupa de grife', preco: 80000, manut: 0, dv: -0.35, vol: 0.05, desc: 'Bolsas, sapatos e casacos da estação. Próxima estação, já era.' },
    { id: 'moda_couture', cat: 'moda', ic: '👗', nome: 'Coleção de alta-costura', preco: 400000, manut: 0.01, dv: -0.25, vol: 0.05, desc: 'Peças sob medida de ateliê. Brilha nas festas.' },
    { id: 'barco_lancha', cat: 'barco', ic: '🚤', nome: 'Lancha de 32 pés', preco: 900000, manut: 0.08, dv: -0.09, vol: 0.03, desc: 'Marina, combustível e marinheiro. Fins de semana inesquecíveis.' },
    { id: 'barco_iate', cat: 'barco', ic: '🛥️', nome: 'Iate de 80 pés', preco: 12000000, manut: 0.1, dv: -0.08, vol: 0.03, desc: 'Tripulação de 6 pessoas e uma jacuzzi no convés.' },
    { id: 'jato_exec', cat: 'jato', ic: '🛩️', nome: 'Jatinho executivo', preco: 25000000, manut: 0.12, dv: -0.07, vol: 0.03, desc: 'Sem fila, sem escala. Com piloto, hangar e muita conta.' },
    { id: 'jato_inter', cat: 'jato', ic: '✈️', nome: 'Jato intercontinental', preco: 90000000, manut: 0.12, dv: -0.06, vol: 0.03, desc: 'Cruza o oceano sem parar. Tem quarto e chuveiro.' },
    { id: 'ilha', cat: 'ilha', ic: '🏝️', nome: 'Ilha particular no litoral', preco: 40000000, manut: 0.03, dv: 0.03, vol: 0.05, desc: 'Praia só sua, casa de hóspedes e um caseiro muito bronzeado.' },
  ];
  const porId = (id) => CATALOGO.find((x) => x.id === id);

  // ---------- estado (preguiçoso)
  function L() {
    if (!V) return null;
    if (!V.luxo || typeof V.luxo !== 'object') V.luxo = {};
    const l = V.luxo;
    if (!Array.isArray(l.itens)) l.itens = [];
    if (typeof l.seq !== 'number') l.seq = 0;
    return l;
  }
  const itensV = () => (L() ? L().itens : []);
  const achar = (uid) => itensV().find((x) => x.uid === uid);
  const comCat = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const desconto = () => (globalThis.EPOCAS && typeof EPOCAS.desconto === 'function' ? EPOCAS.desconto('luxo') || 0 : 0);
  const precoDe = (x) => Math.round(x.preco * (1 - desconto()));
  const fc = (v) => { const a = Math.abs(v); return a >= 1e9 ? `${v < 0 ? '-' : ''}R$ ${(a / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} bi` : fmtCurto(v); };
  const manutDe = (it) => Math.round(it.valor * (it.manut || 0));
  // fração que você recebe ao vender (o leilão/marchand fica com uma parte)
  const fracVenda = (it) => (it.cat === 'moda' ? 0.3 : it.cat === 'arte' ? 0.88 : 0.82);
  // peso de prestígio na Vitrine: cresce devagar com o valor
  const prestigio = (it) => Math.max(1, Math.round(Math.log10(Math.max(10000, it.valor)) - 3.5));

  function novoItem(base, valor, origem) {
    const l = L();
    const it = { uid: ++l.seq, id: base.id || null, cat: base.cat || 'arte', ic: base.ic || '💎', nome: String(base.nome || 'Peça de luxo'),
      compra: Math.round(valor), valor: Math.round(valor), dv: typeof base.dv === 'number' ? base.dv : 0, vol: typeof base.vol === 'number' ? base.vol : 0.05,
      manut: typeof base.manut === 'number' ? base.manut : 0.01, idade: V.idade, ant: Math.round(valor) };
    if (origem) it.origem = String(origem);
    l.itens.push(it);
    return it;
  }

  // ---------- ações
  function comprar(id) {
    const x = porId(id);
    if (!V || !x) return '';
    if (V.idade < 18) return 'Lojas de luxo só a partir dos 18 anos.';
    const preco = precoDe(x);
    if (V.dinheiro < preco) return `Você precisa de ${fmt(preco)}.`;
    comCat('bens', () => din(-preco));
    const it = novoItem(x, preco);
    mod({ feliz: R(3, 8) });
    if (x.cat === 'moda') mod({ beleza: R(2, 5) });
    const bf = desconto() ? ' (com desconto da Black Friday!)' : '';
    const m = it.manut ? ` Manutenção e seguro: ~${fc(manutDe(it))}/ano.` : '';
    return `${x.ic} Você comprou: ${x.nome} por ${fmt(preco)}${bf}.${m}`;
  }
  function pedirCompra(id) {
    const x = porId(id);
    if (!x) return;
    const preco = precoDe(x);
    modal({ titulo: `${x.ic} ${x.nome}`, cat: 'bens',
      texto: `${x.desc} Preço: ${fmt(preco)}. ${x.manut ? `Manutenção e seguro: ~${Math.round(x.manut * 1000) / 10}% do valor por ano. ` : ''}${x.dv > 0 ? 'Costuma valorizar.' : 'Desvaloriza com o tempo.'}`,
      opcoes: [{ t: `Comprar (${fc(preco)})`, off: V.dinheiro < preco, f: () => comprar(id) }, { t: 'Cancelar', f: () => '' }] });
  }
  function vender(uid) {
    const it = achar(uid);
    if (!it) return '';
    const v = Math.round(it.valor * fracVenda(it));
    const l = L();
    l.itens.splice(l.itens.indexOf(it), 1);
    comCat('bens', () => din(v));
    if (it.exposto !== undefined) mod({ feliz: -2 });
    return `${it.ic} Você vendeu ${it.nome.toLowerCase()} por ${fmt(v)}.`;
  }
  function pedirVenda(uid) {
    const it = achar(uid);
    if (!it) return;
    const v = Math.round(it.valor * fracVenda(it));
    modal({ titulo: `Vender ${it.nome.toLowerCase()}?`, cat: 'bens', texto: `Avaliado em ${fmt(it.valor)}. Depois da comissão, você recebe ${fmt(v)}.`,
      opcoes: [{ t: 'Vender', ruim: true, f: () => vender(uid) }, { t: 'Cancelar', f: () => '' }] });
  }
  const expostos = () => itensV().filter((x) => x.exposto !== undefined);
  function expor(uid) {
    const it = achar(uid);
    if (!it || it.exposto !== undefined) return '';
    if (expostos().length >= SLOTS) return `A Vitrine está cheia (${SLOTS} lugares). Retire um item antes.`;
    it.exposto = V.idade;
    if (it.jaEx) return `${it.ic} ${it.nome} voltou para a Vitrine.`;
    // efeito inicial: fama e felicidade na hora (decaem nos anos seguintes)
    it.jaEx = 1;
    const p = prestigio(it);
    const fama = Math.min(12, 1 + p * 2), feliz = Math.min(10, 2 + p);
    V.fama = clamp((V.fama || 0) + fama);
    mod({ feliz });
    it.fx = feliz;
    return `${it.ic} ${it.nome} foi para a Vitrine. As visitas não param de comentar (+${fama} de fama).`;
  }
  function retirar(uid) {
    const it = achar(uid);
    if (!it || it.exposto === undefined) return '';
    delete it.exposto;
    return `${it.ic} ${it.nome} saiu da Vitrine e foi para o cofre.`;
  }

  // ---------- leitura
  function felizAnoVitrine() {
    // cada item exposto dá um bônus que cai pela metade a cada ano de exposição
    return Math.min(6, expostos().reduce((s, it) => s + Math.floor((it.fx || 2) * Math.pow(0.5, Math.max(1, V.idade - it.exposto))), 0));
  }
  function vitrine() {
    const ex = expostos();
    return { itens: ex.map(info), slots: SLOTS, valor: ex.reduce((s, x) => s + x.valor, 0), brilho: ex.reduce((s, x) => s + prestigio(x), 0), felizAno: felizAnoVitrine() };
  }
  const info = (it) => ({ uid: it.uid, id: it.id, cat: it.cat, ic: it.ic, nome: it.nome, compra: it.compra, valor: it.valor,
    var: it.ant ? (it.valor - it.ant) / it.ant : 0, manutAno: manutDe(it), exposto: it.exposto !== undefined, idade: it.idade, origem: it.origem || null, venda: Math.round(it.valor * fracVenda(it)) });
  const total = () => itensV().reduce((s, x) => s + (x.valor || 0), 0);
  const manutencaoAno = () => itensV().reduce((s, x) => s + manutDe(x), 0);

  // ---------- o ano passa: valorização, manutenção e efeito da Vitrine
  function anoLuxo() {
    const l = V && V.luxo;
    if (!l || !Array.isArray(l.itens) || !l.itens.length) return;
    const crise = globalThis.CRISES && typeof CRISES.emCrise === 'function' && CRISES.emCrise() ? 1 : 0;
    const manut = manutencaoAno();
    for (const it of l.itens) {
      it.ant = it.valor;
      const choque = (Math.random() * 2 - 1) * (it.vol || 0);
      const f = 1 + (it.dv || 0) + choque - (crise && it.dv > 0 ? 0.06 : 0);
      it.valor = Math.max(Math.round(it.compra * 0.03), Math.round(it.valor * f));
    }
    if (manut > 0) {
      comCat('luxo', () => din(-manut));
      add(`💎 Manutenção, seguro e guarda dos itens de luxo: ${fmt(manut)}.`, 'money');
    }
    const fx = felizAnoVitrine();
    if (fx > 0) mod({ feliz: fx });
    // a fama da Vitrine também esfria: sem itens novos, a novidade passa
    if (expostos().length && expostos().every((x) => V.idade - x.exposto >= 3) && V.fama > 0 && P(0.4)) V.fama = clamp(V.fama - 1);
  }

  // =====================================================================
  //  INTERFACE (só desenho; o front pode trocar estas funções)
  // =====================================================================
  function renderLojas() {
    if (!V) return '';
    if (V.idade < 18) return '';
    const d = desconto();
    const grupos = Object.keys(CATS).map((c) => {
      const lista = CATALOGO.filter((x) => x.cat === c);
      const alcance = lista.filter((x) => V.dinheiro >= precoDe(x)).length;
      return `<details class="secao ov-card ovl2-det lx-loja"><summary><h3>${CATS[c].ic} ${CATS[c].nome}</h3><span class="mini">${alcance ? `${alcance} ao seu alcance` : `a partir de ${fc(Math.min(...lista.map(precoDe)))}`}</span></summary>
        <div class="list">${lista.map((x) => {
          const p = precoDe(x), ok = V.dinheiro >= p;
          return `<div class="item ${ok ? '' : 'off'}"><div class="grow">${ok ? '' : `<span class="mini lx-falta">falta ${fc(p - V.dinheiro)}</span>`}<b>${x.ic} ${esc(x.nome)}</b>
            <div class="mini">${d ? `<s>${fc(x.preco)}</s> ` : ''}${fc(p)} · ${x.dv > 0 ? '▲ valoriza' : '▼ desvaloriza'}${x.manut ? ` · manutenção ${Math.round(x.manut * 1000) / 10}%/ano` : ''}</div>
            <div class="mini">${esc(x.desc)}</div></div>${ok ? `<button class="btn small" data-lx-comprar="${x.id}">Comprar</button>` : ''}</div>`;
        }).join('')}</div></details>`;
    }).join('');
    return `<section class="ovl2-anexo lx-lojas"><h3 class="ov-h">💎 Lojas de luxo</h3>${d ? `<div class="ov-destaque"><div class="d-eti">🛍️ Black Friday</div><h2>${Math.round(d * 100)}% de desconto no luxo</h2><p>Até o fim deste ano.</p></div>` : ''}${grupos}</section>`;
  }
  function renderVitrine() {
    if (!V) return '';
    const todos = itensV();
    if (!todos.length) return '';
    const vt = vitrine();
    const linha = (it) => {
      const x = info(it);
      const vr = Math.round(x.var * 100);
      return `<div class="item"><div class="grow"><b>${x.ic} ${esc(x.nome)}</b>${x.exposto ? ' <span class="tag ok">✨ na Vitrine</span>' : ''}
        <div class="mini">Vale ${fc(x.valor)} ${vr ? `(${vr > 0 ? '▲ +' : '▼ '}${vr}% no ano)` : '(■ estável)'}${x.manutAno ? ` · manutenção ${fc(x.manutAno)}/ano` : ''}${x.origem ? ` · ${esc(x.origem)}` : ''}</div></div>
        <span class="row">${x.exposto ? `<button class="btn small" data-lx-retirar="${x.uid}">Retirar</button>` : vt.itens.length < vt.slots ? `<button class="btn small" data-lx-expor="${x.uid}">Expor</button>` : ''}<button class="btn small" data-lx-vender="${x.uid}">Vender</button></span></div>`;
    };
    return `<section class="ovl2-anexo"><section class="ov-card ovl2-card lx-vitrine"><h3 class="ovl2-t">💎 Vitrine e luxo</h3>
      <div class="row-between"><span>Na Vitrine</span><b>${vt.itens.length} de ${vt.slots}</b></div>
      <div class="row-between"><span>Valor exposto</span><b>${fc(vt.valor)}</b></div>
      <div class="row-between"><span>Tudo o que é luxo</span><b>${fc(total())}</b></div>
      <div class="row-between"><span>Manutenção por ano</span><b>${fc(manutencaoAno())}</b></div>
      <p class="mini">Expor um item pela primeira vez dá fama e felicidade; o encanto cai pela metade a cada ano.${vt.felizAno ? ` Este ano: +${vt.felizAno} de felicidade.` : ''}</p></section>
      <div class="list ovl2-lista">${todos.map(linha).join('')}</div></section>`;
  }

  globalThis.LUXO = {
    catalogo: () => CATALOGO.map((x) => ({ id: x.id, cat: x.cat, ic: x.ic, nome: x.nome, preco: precoDe(x), precoCheio: x.preco, manut: x.manut, dv: x.dv, desc: x.desc })),
    cats: () => ({ ...CATS }),
    itens: () => itensV().map(info),
    comprar, pedirCompra, vender, pedirVenda, expor, retirar, vitrine, manutencaoAno, total,
    adicionar: (base, valor, origem) => (V ? info(novoItem(base || {}, valor, origem)) : null),
    renderLojas, renderVitrine,
  };

  const qualSub = () => (globalThis.INVESTIR && typeof INVESTIR.sub === 'function' ? INVESTIR.sub() : null);
  const fazer = (fn) => { if (!V || V.morto || modalAberto) return; acao(fn, 'bens'); };

  MODULOS.push({
    id: 'luxo',
    init() {
      if (globalThis.BALANCO && BALANCO.CATS) BALANCO.CATS.luxo = { ic: '💎', nome: 'Manutenção do luxo' };
      if (typeof CONQUISTAS !== 'undefined' && Array.isArray(CONQUISTAS) && !CONQUISTAS.some((c) => c.id === 'vitrine')) {
        CONQUISTAS.push({ id: 'vitrine', icone: '💎', nome: 'Vitrine de museu', desc: 'Expor 6 itens na Vitrine ou R$ 20 milhões em peças',
          teste: (v) => !!(v.luxo && Array.isArray(v.luxo.itens)) && (() => { const ex = v.luxo.itens.filter((x) => x.exposto !== undefined); return ex.length >= SLOTS || ex.reduce((s, x) => s + x.valor, 0) >= 2e7; })() });
      }
    },
    migrar() { if (V && V.luxo) L(); },
    ano() { if (V && !V.morto) anoLuxo(); },
    patrimonio() { return V && V.luxo && Array.isArray(V.luxo.itens) ? total() : 0; },
    secao(aba) {
      if (aba !== 'bens' || !V || V.morto) return '';
      const s = qualSub();
      try {
        if (!s) return renderVitrine() + renderLojas();
        if (s === 'comprar') return renderLojas();
        if (s === 'bens') return renderVitrine();
      } catch (e) { console.warn('[luxo]', e); }
      return '';
    },
    ligar() {
      $$('[data-lx-comprar]').forEach((b) => (b.onclick = () => { if (!modalAberto) pedirCompra(b.dataset.lxComprar); }));
      $$('[data-lx-vender]').forEach((b) => (b.onclick = () => { if (!modalAberto) pedirVenda(+b.dataset.lxVender); }));
      $$('[data-lx-expor]').forEach((b) => (b.onclick = () => fazer(() => expor(+b.dataset.lxExpor))));
      $$('[data-lx-retirar]').forEach((b) => (b.onclick = () => fazer(() => retirar(+b.dataset.lxRetirar))));
    },
  });
})();
