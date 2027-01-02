// =====================================================================
//  Módulo: O Dia em que o Mercado Caiu (F3) + inflação por era
//  • Inflação: cada ano do mundo fictício tem um índice de preços que sai
//    da semente do mundo (MUNDO) e da era: base por era (2,8% a 6,8%),
//    crise, boom, epidemia e, às vezes, um "Dragão da Inflação" de 2 a 4
//    anos. É DETERMINÍSTICA (hash da semente), então não consome
//    Math.random e não mexe nos sorteios da Vida do Dia.
//    Os valores do jogo já embutem um reajuste "normal" de 4,5% ao ano
//    (salário sobe, aluguel sobe...). O que pesa é a inflação ACIMA disso:
//    o custo de vida relativo (custoVida) sobe nos anos de inflação alta e
//    volta devagar ao normal. Ele entra nas contas pelo gancho multCusto.
//    Em ano de inflação alta, salário privado sem promoção perde valor real.
//  • Crises: quando o MUNDO abre uma crise (ou estoura uma bolha) e a
//    carteira passa de R$ 50 mil, abre UMA cena por crise com a queda
//    (de R$ X para R$ Y) e a decisão: segurar, comprar mais ou vender tudo.
//    Entre 3 e 5 anos depois vem o desfecho com a comparação "se tivesse…",
//    calculada com uma carteira-sombra que rende o mesmo que o mercado real.
//  Estado em V.crises = { vistas:{chave:1}, hist:[...], avisoInfl }.
//
//  API (globalThis.CRISES):
//    inflacaoAno(ano?)      → inflação do ano (0.052 = 5,2%)
//    indice(ano?)           → índice de preços acumulado (1 = ano em que a vida nasceu)
//    poderCompra(valor, anoBase) → quanto `valor` guardado parado desde anoBase compra hoje,
//                             em dinheiro de anoBase (valor × índice(anoBase) / índice(hoje))
//    custoVida()            → multiplicador das contas (1 = normal; 1,2 = 20% mais caro)
//    emCrise()              → { nome, tipo: 'crise'|'bolha'|'dragao' } ou null
//    historico()            → [{ ano, idade, tipo, nome, queda, c0, c1, escolha, desfecho }]
//    serie(de?, ate?)       → [{ ano, inflacao, indice, crise: bool }] (para o gráfico)
//    mediaInflacao(de, ate) → média geométrica do período
//  Modal da cena: { classe: 'cena', cena: { tipo: 'crise', icone, legenda, de, para, pct } }.
// =====================================================================
'use strict';
(function () {
  const REF = 0.045;          // reajuste "normal" que os valores do jogo já embutem
  const MIN_CARTEIRA = 50000;
  const ESPACO = 10;          // anos entre duas cenas de crise

  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const com = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  // "de" + "o Estouro..." = "do Estouro..."; "em" + "a Crise..." = "na Crise..."
  const contrai = (prep, s) => {
    const m = /^(o|a|os|as) (.*)$/i.exec(String(s));
    if (!m) return `${prep} ${s}`;
    const t = { de: { o: 'do', a: 'da', os: 'dos', as: 'das' }, em: { o: 'no', a: 'na', os: 'nos', as: 'nas' } };
    return `${t[prep][m[1].toLowerCase()]} ${m[2]}`;
  };
  const pct = (x) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`;
  const pctInfl = (x) => `${(Math.round(x * 1000) / 10).toLocaleString('pt-BR')}%`;

  function hash(txt) {
    let h = 2166136261;
    for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  const u = (txt) => hash(txt) / 4294967296;   // [0, 1) determinístico
  const sem = () => (V && V.mundo && typeof V.mundo.sem === 'number' ? V.mundo.sem : V ? hash(`${V.nome}|${V.anoNasc}`) : 0);
  const mundoAno = (y) => { try { return globalThis.MUNDO && MUNDO.ano ? MUNDO.ano(y) : null; } catch (_) { return null; } };

  // =====================================================================
  //  INFLAÇÃO
  // =====================================================================
  const cachePi = new Map();
  function eraDoAno(y) {
    try {
      const es = globalThis.MUNDO && MUNDO.eras ? MUNDO.eras() : [];
      let a = null;
      for (const e of es) if (e.desde <= y) a = e;
      return a;
    } catch (_) { return null; }
  }
  // "Dragão da Inflação": em cada bloco de 50 anos, 30% de chance de um surto de 2 a 4 anos
  function dragao(s, y) {
    const b = Math.floor(y / 50);
    if (u(`drag|${s}|${b}`) >= 0.3) return null;
    const de = b * 50 + Math.floor(u(`dragI|${s}|${b}`) * 44), dur = 2 + Math.floor(u(`dragD|${s}|${b}`) * 3);
    if (y < de || y >= de + dur) return null;
    return { de, ate: de + dur - 1, forca: 0.07 + u(`dragF|${s}|${b}`) * 0.1 };
  }
  function piAno(y) {
    const s = sem(), k = `${s}|${y}`;
    if (cachePi.has(k)) return cachePi.get(k);
    const e = eraDoAno(y);
    let p = e ? 0.028 + u(`inflE|${s}|${e.id}`) * 0.04 : REF;
    const a = mundoAno(y);
    if (a) {
      if (a.crise) p += u(`estag|${s}|${a.crise}|${Math.floor(y / 20)}`) < 0.3 ? 0.03 : -0.012;   // estagflação ou recessão que derruba preços
      if (a.boom) p += 0.01;
      if (a.epidemia) p += 0.01;
      if (a.estouro && a.estouro.estoura) p -= 0.005;
    }
    const d = dragao(s, y);
    if (d) p += d.forca;
    p += (u(`ruido|${s}|${y}`) - 0.5) * 0.02;
    p = Math.max(-0.015, Math.min(0.35, Math.round(p * 1000) / 1000));
    if (cachePi.size > 4000) cachePi.clear();
    cachePi.set(k, p);
    return p;
  }
  // índice acumulado desde o nascimento (1 no ano em que nasceu)
  function indice(y) {
    if (!V) return 1;
    y = y === undefined ? anoAtual() : y;
    let i = 1;
    if (y >= V.anoNasc) for (let k = V.anoNasc + 1; k <= y; k++) i *= 1 + piAno(k);
    else for (let k = y + 1; k <= V.anoNasc; k++) i /= 1 + piAno(k);
    return i;
  }
  // custo de vida relativo: acumula a inflação acima do normal e volta 15% por ano ao equilíbrio
  function custoVida(y) {
    if (!V) return 1;
    y = y === undefined ? anoAtual() : y;
    let cv = 1;
    for (let k = V.anoNasc + 18; k <= y; k++) {
      cv = 1 + (cv * (1 + piAno(k)) / (1 + REF) - 1) * 0.85;
      cv = Math.max(0.88, Math.min(1.4, cv));
    }
    return Math.round(cv * 1000) / 1000;
  }
  function mediaInflacao(de, ate) {
    if (!V) return REF;
    let i = 1, n = 0;
    for (let k = de; k <= ate; k++) { i *= 1 + piAno(k); n++; }
    return n ? Math.pow(i, 1 / n) - 1 : REF;
  }

  // =====================================================================
  //  CRISES: detecção, cena, carteira-sombra e desfecho
  // =====================================================================
  const C = () => {
    if (!V) return null;
    if (!V.crises || typeof V.crises !== 'object') V.crises = novo();
    if (!V.crises.vistas || typeof V.crises.vistas !== 'object') V.crises.vistas = {};
    if (!Array.isArray(V.crises.hist)) V.crises.hist = [];
    return V.crises;
  };
  const novo = () => ({ vistas: {}, hist: [], avisoInfl: null, ultCena: null });
  const arriscados = () => (typeof ATIVOS !== 'undefined' ? ATIVOS.filter((a) => a.fixo === undefined) : []);
  const totalCart = () => (typeof totalInvest === 'function' ? totalInvest() : 0);

  // crise em curso no ano y: { chave, nome, tipo, fim }
  function criseDoAno(y) {
    const a = mundoAno(y);
    if (!a) return null;
    if (a.estouro && a.estouro.estoura) return { chave: 'bolha:' + y, nome: `o estouro da bolha ${contrai('de', a.estouro.nome)}`, tipo: 'bolha', fim: true };
    if (a.crise) {
      let de = y;
      for (let k = 1; k < 6; k++) { const b = mundoAno(y - k); if (b && b.crise === a.crise) de = y - k; else break; }
      const prox = mundoAno(y + 1);
      return { chave: 'crise:' + de, nome: a.crise, tipo: 'crise', fim: !(prox && prox.crise === a.crise) };
    }
    return null;
  }

  // números da carteira em volta do anoInvest (ficam só em memória durante o ano)
  let antes = null;
  function depoisInvest() {
    const c = C();
    if (!c) return;
    // a sombra rende o mesmo que o mercado (sem dividendos)
    const ret = (V.mercado && V.mercado.ret) || {};
    for (const h of c.hist) {
      if (h.desfecho) continue;
      for (const id in h.sombra) h.sombra[id] = Math.round(h.sombra[id] * (1 + (ret[id] || 0)));
      if (h.sombraX) h.sombraX = Math.round(h.sombraX * (1 + (ret.etf || 0)));
    }
  }

  function abrirCena(cr, c0, c1) {
    const c = C();
    c.vistas[cr.chave] = 1;
    const queda = c0 > 0 ? (c1 - c0) / c0 : 0;
    const sombra = {};
    for (const a of arriscados()) if ((V.carteira[a.id] || 0) > 0) sombra[a.id] = V.carteira[a.id];
    const risco = Object.values(sombra).reduce((s, x) => s + x, 0);
    const h = { ano: anoAtual(), idade: V.idade, tipo: cr.tipo, nome: cr.nome, queda: Math.round(queda * 1000) / 1000, c0: Math.round(c0), c1: Math.round(c1),
      risco: Math.round(risco), escolha: null, vendido: 0, comprado: 0, sombra, sombraX: 0, cai: V.idade + R(3, 5), desfecho: null };
    c.hist.push(h);
    if (c.hist.length > 12) c.hist.splice(0, c.hist.length - 12);
    const caiu = queda <= -0.02;
    const podeComprar = Math.max(0, Math.round(Math.min(V.dinheiro * 0.5, Math.max(risco, 20000)) / 1000) * 1000);
    const titulo = cr.tipo === 'bolha' ? '💥 A bolha estourou' : `📉 ${cr.nome.charAt(0).toUpperCase() + cr.nome.slice(1)}`;
    const texto = caiu
      ? `As telas ficaram vermelhas. Em poucos meses sua carteira caiu de ${fmt(c0)} para ${fmt(c1)} (${pct(queda)}). No grupo da família, alguém manda "VENDE TUDO!" em caixa alta. O que você faz?`
      : `O país inteiro fala ${contrai('em', cr.nome)}. Sua carteira (${fmt(c1)}) balançou, mas ainda não desabou. Os especialistas dizem que o pior vem agora. O que você faz?`;
    fila.push({
      titulo, texto, classe: 'cena',
      cena: { tipo: 'crise', icone: cr.tipo === 'bolha' ? '💥' : '📉', legenda: caiu ? `${fmtCurto(c0)} → ${fmtCurto(c1)} (${pct(queda)})` : 'O mercado treme', de: Math.round(c0), para: Math.round(c1), pct: Math.round(queda * 100) },
      opcoes: [
        { t: '🧘 Segurar e não olhar o extrato', f: () => { h.escolha = 'segurar'; mod({ feliz: -2 }); return 'Você desinstalou o app da corretora por uns meses e foi cuidar da vida.'; } },
        { t: `🛒 Comprar mais na baixa (${fmtCurto(podeComprar)})`, off: podeComprar < 1000 || V.dinheiro < podeComprar, f: () => {
          const x = Math.min(podeComprar, Math.max(0, V.dinheiro));
          if (x < 1000) { h.escolha = 'segurar'; return 'Na hora de comprar, faltou dinheiro livre. Você só segurou.'; }
          aplicar('etf', x); h.escolha = 'comprar'; h.comprado = x; h.sombraX = x;
          return `Com a mão tremendo, você comprou ${fmt(x)} do índice enquanto todo mundo vendia.`;
        } },
        { t: '🏃 Vender tudo antes que piore', ruim: true, off: risco <= 0, f: () => {
          let v = 0;
          for (const id in sombra) { const x = V.carteira[id] || 0; if (x > 0) { resgatar(id); v += x; } }
          h.escolha = 'vender'; h.vendido = Math.round(v); mod({ feliz: 2 });
          return `Você vendeu ${fmt(v)} em ações e dormiu aliviado(a). Pelo menos por uma noite.`;
        } },
      ],
    });
  }

  function desfechos() {
    const c = C();
    for (const h of c.hist) {
      if (h.desfecho || V.idade < h.cai) continue;
      const S = Object.values(h.sombra).reduce((s, x) => s + x, 0);
      const anos = V.idade - h.idade;
      let t, peso = 2;
      if (h.escolha === 'vender') {
        const dif = S - h.vendido;
        t = dif >= 0
          ? `${anos} anos depois ${contrai('de', h.nome)}: você vendeu tudo por ${fmt(h.vendido)}. Se tivesse segurado, hoje teria ${fmt(S)} (${fmt(dif)} a mais).`
          : `${anos} anos depois ${contrai('de', h.nome)}: você vendeu por ${fmt(h.vendido)} e acertou. Quem segurou hoje tem ${fmt(S)} (${fmt(-dif)} a menos).`;
        if (dif > h.vendido * 0.3) peso = 3;
      } else if (h.escolha === 'comprar') {
        const lucro = h.sombraX - h.comprado;
        t = `${anos} anos depois ${contrai('de', h.nome)}: os ${fmt(h.comprado)} que você comprou na baixa viraram ${fmt(h.sombraX)} (${lucro >= 0 ? '+' : ''}${fmt(lucro)}). A carteira que você segurou vale ${fmt(S)}. Se tivesse vendido no pânico, teria só ${fmt(h.risco)}.`;
        if (lucro > h.comprado * 0.3) peso = 3;
      } else {
        t = `${anos} anos depois ${contrai('de', h.nome)}: você segurou. A carteira que valia ${fmt(h.risco)} no fundo do poço hoje vale ${fmt(S)}. Se tivesse vendido no pânico, teria ${fmt(h.risco)} parados.`;
        if (S > h.risco * 1.3) peso = 3;
      }
      h.desfecho = { texto: t, S: Math.round(S), anos };
      h.sombra = {};   // não precisa mais
      const bom = h.escolha === 'vender' ? S < h.vendido : S >= h.risco;
      reg({ icone: bom ? '📈' : '📉', texto: h.escolha === 'vender' ? `Vendeu tudo ${contrai('em', h.nome)}${bom ? ' e escapou do pior' : ' e viu o mercado voltar sem você'}.` : h.escolha === 'comprar' ? `Comprou na baixa ${contrai('de', h.nome)}${bom ? ' e colheu a virada' : ', mas a virada não veio'}.` : `Segurou firme ${contrai('em', h.nome)}${bom ? ' e o tempo deu razão' : ', e ainda espera a volta'}.`, peso, tipo: 'crise' });
      fila.push({ titulo: '🧾 Desfecho da crise', texto: t, classe: 'carta', opcoes: [{ t: 'OK', f: () => '' }] });
      add(`🧾 ${t}`, bom ? 'good' : 'bad');
      return;   // um desfecho por ano
    }
  }

  // aviso de inflação alta e salário que não acompanha
  function inflacaoNoAno(y) {
    const p = piAno(y), c = C();
    if (V.idade < 18) return;
    const d = dragao(sem(), y);
    if (d && d.de === y && c.avisoInfl !== y) { c.avisoInfl = y; add(`📰 ${y} · 🐉 O Dragão da Inflação acordou: preços sobem toda semana e a maquininha de remarcar não para.`, 'dim'); }
    if (p < 0.08) return;
    const t = V.trab;
    if (t && !t.publico && t.salario > 0) {
      const perda = Math.min(0.12, (p - REF) * 0.5);
      t.salario = Math.round(t.salario * (1 - perda));
      if (c.avisoInfl !== y || d) { c.avisoInfl = y; add(`🏷️ Inflação de ${pctInfl(p)} no ano: as contas subiram e o salário não acompanhou (perda real de ${Math.round(perda * 100)}%).`, 'bad'); }
    }
  }

  function anoCrises() {
    if (!V || V.morto) return;
    const y = anoAtual();
    try { inflacaoNoAno(y); } catch (e) { console.error('crises.infl', e); }
    const c = C();
    try { desfechos(); } catch (e) { console.error('crises.desfecho', e); }
    const cr = criseDoAno(y);
    if (!cr || c.vistas[cr.chave] || V.idade < 18 || (globalThis.estaPreso && estaPreso())) { antes = null; return; }
    const c0 = antes ? antes.c0 : totalCart(), c1 = antes ? antes.c1 : totalCart();
    antes = null;
    if (c0 <= MIN_CARTEIRA) return;
    // a cena é para o tombo de verdade: a carteira caiu 8% ou mais (ou o último ano da crise, com alguma queda),
    // e no máximo uma a cada 10 anos (quem viveu uma crise de perto lembra dela por uma década)
    if (c.ultCena !== undefined && c.ultCena !== null && V.idade - c.ultCena < ESPACO) return;
    const caiu = c1 <= c0 * 0.92 || (cr.fim && c1 < c0 * 0.97);
    if (!caiu) return;
    c.ultCena = V.idade;
    abrirCena(cr, c0, c1);
  }

  // =====================================================================
  //  API E GANCHOS
  // =====================================================================
  globalThis.CRISES = {
    inflacaoAno: (y) => (V ? piAno(y === undefined ? anoAtual() : y) : REF),
    indice: (y) => Math.round(indice(y) * 10000) / 10000,
    poderCompra: (valor, anoBase) => (V ? Math.round((valor || 0) * indice(anoBase) / indice()) : valor),
    custoVida: () => (V && V.idade >= 18 ? custoVida() : 1),
    emCrise() {
      if (!V) return null;
      const y = anoAtual(), d = dragao(sem(), y);
      const cr = criseDoAno(y);
      if (cr) return { nome: cr.nome, tipo: cr.tipo };
      if (d) return { nome: 'o Dragão da Inflação', tipo: 'dragao' };
      return null;
    },
    historico: () => (V && V.crises ? V.crises.hist.map((h) => ({ ano: h.ano, idade: h.idade, tipo: h.tipo, nome: h.nome, queda: h.queda, c0: h.c0, c1: h.c1, escolha: h.escolha, desfecho: h.desfecho ? h.desfecho.texto : null })) : []),
    serie(de, ate) {
      if (!V) return [];
      de = de === undefined ? V.anoNasc : de; ate = ate === undefined ? anoAtual() : ate;
      const out = [];
      let i = indice(de);
      for (let y = de; y <= ate; y++) { if (y > de) i *= 1 + piAno(y); out.push({ ano: y, inflacao: piAno(y), indice: Math.round(i * 1000) / 1000, crise: !!criseDoAno(y) }); }
      return out;
    },
    mediaInflacao,
  };

  MODULOS.push({
    id: 'crises',
    init() {
      const orig = anoInvest;
      anoInvest = function () {
        const c0 = V ? totalCart() : 0;
        const r = orig.apply(this, arguments);
        try { if (V) { antes = { c0, c1: totalCart() }; depoisInvest(); } } catch (e) { console.error('crises.invest', e); }
        return r;
      };
    },
    migrar() { if (V) C(); },
    nascer() { if (V) V.crises = novo(); },
    herdar() { if (V) V.crises = novo(); },
    ano: anoCrises,
    // contas do ano: custo de vida relativo (inflação acima do normal)
    multCusto() { return V && V.idade >= 18 ? custoVida() : 1; },
  });
})();
