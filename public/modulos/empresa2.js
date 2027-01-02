// =====================================================================
//  Módulo: empresa2 (fase 5 · G3) — negócio mais profundo
//  Lê V.empresas depois do anoEmpresas() do app.js (no gancho ano) e
//  acrescenta, em cada empresa, e.g2 = {
//    hist: [{ ano, fat, lucro, share }] (últimos 10 anos),
//    conc: [{ nome, share }] (3 ou 4 concorrentes com nome, por setor),
//    share, lider, liderAno, conselho: { desde, confianca, atas: [{ ano, pedido, resultado, sim, nao }] } | null,
//    ceoProf: { nome } | null }.
//  • Participação de mercado: o mercado local de cada setor vale 10×
//    o faturamento-base de uma unidade (NEGOCIOS.fat).
//    Os concorrentes oscilam todo ano; quem passa de todos vira líder
//    do setor (momento no DESTINO + linha no diário).
//  • Conselho: a partir de 3 unidades, R$ 3 mi de faturamento, sócio ou
//    startup com rodada B. Uma reunião por ano com um pedido (expandir,
//    cortar custos, pagar dividendos, trocar o CEO). Você vota; os outros
//    conselheiros votam pela confiança que têm em você. Se o modal não
//    couber no ano (ritmo), o conselho decide sozinho e fica na ata.
//  • Startup (palco.js): as rodadas e o IPO continuam lá; aqui a startup
//    só ganha mercado, relatório e conselho (investidores no board).
//  API (globalThis.EMPRESA2):
//    relatorio(uid) → { uid, nome, setor, ic, anos: [{ ano, fat, lucro, share }], share, posicao, lider,
//      conselho: { tem, confianca, atas } , ceoProf, concorrentes: [...] } | null
//    concorrentes(uid) → [{ nome, share, voce, pos }] (ordenado, inclui "Outros")
//    temConselho(uid) → bool
// =====================================================================
'use strict';
(function () {
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const com = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const hs = (t) => { let h = 2166136261; const s = String(t); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const cota = () => globalThis.__F5 || { podeModal: () => false, usarCota() {} };

  // concorrentes por setor (NEGOCIOS)
  const RIVAIS = {
    foodtruck: ['Rodas do Sabor', 'Truck do Tião', 'Chapa Quente Móvel', 'Sobre Rodas Gourmet'],
    barbearia: ['Navalha de Ouro', 'Studio Madeixas', 'Corte & Prosa', 'Salão Espelho Meu'],
    agencia: ['Pixel Caju', 'Agência Faísca', 'Clique Certo Digital', 'Murmúrio Mídia'],
    lanchonete: ['Lanche do Bairro', 'Bom Bocado', 'Chapa & Cia', 'Esquina do X-Tudo'],
    oficina: ['Auto Center Pistão', 'Graxa Fina', 'Mecânica Dois Irmãos', 'Oficina Roda Viva'],
    roupas: ['Moda Varal', 'Tecido & Tal', 'Boutique Alinhavo', 'Vitrine Popular'],
    startup: ['Nuvem Tucano', 'Bytejá', 'Sabiá Labs', 'Algoritmo Caboclo'],
    padaria: ['Pão Nosso de Cada Dia', 'Forno de Lenha Central', 'Trigo Dourado', 'Padaria Aurora'],
    academia: ['Fôlego Fitness', 'Academia Supino', 'Corpo em Movimento', 'Rede Pulsar'],
    franquia: ['Açaí do Norte', 'Tigela Roxa', 'Point do Açaí', 'Bacuri & Cia'],
    construtora: ['Alicerce Engenharia', 'Construtora Prumo', 'Tijolo Forte', 'Concreto Vivo'],
  };
  const MULT_MERCADO = 10;
  const rivaisDe = (tipo) => RIVAIS[tipo] || ['Concorrente Alfa', 'Grupo Beta', 'Rede Gama', 'Casa Delta'];

  const G = (e) => {
    if (!e.g2 || typeof e.g2 !== 'object') e.g2 = {};
    const x = e.g2;
    if (!Array.isArray(x.hist)) x.hist = [];
    if (!Array.isArray(x.conc)) x.conc = null;
    if (x.conselho === undefined) x.conselho = null;
    if (x.ceoProf === undefined) x.ceoProf = null;
    return x;
  };
  function iniciarConc(e) {
    const x = G(e), nomes = rivaisDe(e.tipo), h = hs(`${e.uid}|${e.nome}`);
    const n = 3 + (h % 2);
    const base = [0.2, 0.14, 0.1, 0.07];
    x.conc = nomes.slice(0, n).map((nome, i) => ({ nome, share: Math.round((base[i] + ((h >> (i * 3)) % 7) / 100) * 1000) / 1000 }));
  }
  const mercadoTotal = (e) => { const n = negocioPorId(e.tipo); return n.fat * MULT_MERCADO; };   // o faturamento do app.js não corrige pela inflação, o mercado também não
  const temConselho = (e) => !!e && (e.filiais >= 3 || (e.ultimo && e.ultimo.fat >= 3e6) || !!e.socio || !!(e.su && (e.su.rodada >= 2 || e.su.ipo)));

  function anoMercado(e) {
    const x = G(e);
    if (!e.ultimo) return;
    if (!x.conc) iniciarConc(e);
    const n = negocioPorId(e.tipo);
    // concorrentes oscilam; num setor aquecido, o maior cresce mais
    x.conc.forEach((c) => (c.share = Math.max(0.02, Math.min(0.45, c.share * (1 + R(-8, 8) / 100)))));
    let share = Math.max(0, e.ultimo.fat) / mercadoTotal(e);
    share = Math.min(0.6, share);
    // a soma não passa de 95% (sobra espaço para os pequenos)
    const soma = x.conc.reduce((a, c) => a + c.share, 0) + share;
    if (soma > 0.95) { const k = (0.95 - share) / (soma - share); x.conc.forEach((c) => (c.share *= k)); }
    x.conc.forEach((c) => (c.share = Math.round(c.share * 1000) / 1000));
    x.share = Math.round(share * 1000) / 1000;
    x.hist.push({ ano: anoAtual(), fat: e.ultimo.fat, lucro: e.ultimo.lucro, share: x.share });
    if (x.hist.length > 10) x.hist.splice(0, x.hist.length - 10);
    const era = !!x.lider;
    x.lider = x.conc.every((c) => x.share > c.share);
    if (x.lider && !era) {
      x.liderAno = anoAtual();
      if (!x.jaLiderou) {
        x.jaLiderou = true;
        reg({ icone: '🏆', texto: `${e.nome} virou líder do setor (${n.nome.toLowerCase()}), com ${Math.round(x.share * 100)}% do mercado.`, peso: 4, tipo: 'negocio' });
      }
      add(`🏆 ${e.nome} passou ${x.conc.slice().sort((a, b) => b.share - a.share)[0].nome} e agora lidera o setor com ${Math.round(x.share * 100)}% do mercado!`, 'good');
      mod({ feliz: 4 });
      e.rep = clamp(e.rep + 2);
    } else if (!x.lider && era) {
      const top = x.conc.slice().sort((a, b) => b.share - a.share)[0];
      add(`📉 ${top.nome} tomou de ${e.nome} a liderança do setor.`, 'bad');
    }
  }

  // ---------- conselho
  const PEDIDOS = {
    expandir: { ic: '🏬', t: 'abrir uma nova unidade com o caixa da empresa' },
    cortar: { ic: '✂️', t: 'cortar custos e enxugar a equipe' },
    dividendos: { ic: '💰', t: 'distribuir 30% do caixa em dividendos' },
    ceo: { ic: '👔', t: 'contratar um CEO profissional e tirar você do dia a dia' },
    marketing: { ic: '📣', t: 'investir pesado em marca para brigar pela liderança' },
  };
  function escolherPedido(e) {
    const n = negocioPorId(e.tipo), x = G(e), h = x.hist;
    const ruins = h.slice(-2).filter((a) => a.lucro < 0).length;
    const custoFilial = Math.round(n.abertura * 0.8);
    if (ruins >= 2 && e.dedic === 'total' && !x.ceoProf) return 'ceo';
    if (ruins >= 1 || e.func > n.func * e.filiais * 1.15) return 'cortar';
    if (e.caixa >= custoFilial * 1.3 && e.filiais < (typeof MAX_UNIDADES === 'number' ? MAX_UNIDADES : 6)) return 'expandir';
    if (e.caixa > n.fat * 0.3) return 'dividendos';
    if (!x.lider) return 'marketing';
    return e.caixa > 0 ? 'dividendos' : 'cortar';
  }
  function aplicarPedido(e, id) {
    const n = negocioPorId(e.tipo), x = G(e);
    switch (id) {
      case 'expandir': { const c = Math.round(n.abertura * 0.8); if (e.caixa < c || e.filiais >= (typeof MAX_UNIDADES === 'number' ? MAX_UNIDADES : 6)) return 'Faltou caixa para a nova unidade.'; e.caixa -= c; e.filiais++; e.func += n.func; return `🏬 ${e.nome} abriu a ${e.filiais}ª unidade com dinheiro do caixa.`; }
      case 'cortar': { const ideal = n.func * e.filiais; const antes = e.func; e.func = Math.max(1, Math.min(e.func, Math.round(ideal * 0.9))); e.rep = clamp(e.rep - 2); e.caixa += Math.round(n.fat * 0.02 * e.filiais); return `✂️ ${e.nome} enxugou custos${antes > e.func ? ` (${antes - e.func} demissões)` : ''}.`; }
      case 'dividendos': { const v = Math.max(0, Math.round(e.caixa * 0.3)); if (!v) return 'Não havia caixa para dividendos.'; e.caixa -= v; const meu = Math.round(v * (e.su ? e.su.part : 1)); com('empresas', () => din(meu)); return `💰 ${e.nome} pagou dividendos: ${fmt(meu)} para você.`; }
      case 'ceo': { const s = P(0.5) ? 'M' : 'F'; x.ceoProf = { nome: `${nomeAleatorio(s)} ${pick(SOBRENOMES)}`, sexo: s, desde: anoAtual() }; e.dedic = 'distante'; return `👔 ${x.ceoProf.nome} assumiu como CEO de ${e.nome}. Você fica no conselho.`; }
      case 'marketing': { const c = Math.round(n.fat * e.filiais * 0.05); if (e.caixa < c) return 'Faltou caixa para a campanha.'; e.caixa -= c; e.mkt = (e.mkt || 0) + c; e.rep = clamp(e.rep + R(3, 6)); return `📣 ${e.nome} lançou uma campanha de ${fmtCurto(c)}.`; }
    }
    return '';
  }
  // votos: 5 cadeiras. Você tem as cadeiras da sua fatia; os outros votam pela confiança
  function votar(e, voceAFavor) {
    const x = G(e), c = x.conselho;
    const part = e.su ? e.su.part : e.socio ? 1 - (e.socio.parte || 0.3) : 1;
    const minhas = Math.max(1, Math.min(4, Math.round(part * 5) - (e.su || e.socio ? 0 : 2)));   // empresa só sua: independentes no board
    let sim = voceAFavor ? minhas : 0, nao = voceAFavor ? 0 : minhas;
    for (let i = minhas; i < 5; i++) {
      // conselheiro: apoia o pedido (que veio dele) e segue você se confia muito
      const segue = P(c.confianca / 140);
      if (segue ? voceAFavor : true) sim++; else nao++;
    }
    return { sim, nao, aprovado: sim > nao };
  }
  function ata(e, pedido, resultado, v) {
    const c = G(e).conselho;
    c.atas.push({ ano: anoAtual(), pedido, resultado, sim: v.sim, nao: v.nao });
    if (c.atas.length > 10) c.atas.shift();
  }
  function reuniao(e, comModal) {
    const x = G(e), c = x.conselho, p = escolherPedido(e), d = PEDIDOS[p];
    c.ultima = anoAtual();
    if (!comModal) {
      // sem espaço para decisão neste ano: o conselho vota com você a favor do que é razoável
      const v = votar(e, true);
      const r = v.aprovado ? aplicarPedido(e, p) : 'rejeitado';
      ata(e, p, v.aprovado ? 'aprovado' : 'rejeitado', v);
      return v.aprovado && r ? `🏛️ Conselho de ${e.nome}: ${r}` : '';
    }
    const decidir = (aFavor) => () => {
      if (!V.empresas.includes(e)) return '';
      const v = votar(e, aFavor);
      let r;
      if (v.aprovado) r = aplicarPedido(e, p);
      c.confianca = clamp(c.confianca + (aFavor ? 3 : v.aprovado ? -8 : -3));
      ata(e, p, v.aprovado ? 'aprovado' : 'rejeitado', v);
      const placar = `Votação: ${v.sim} a ${v.nao}.`;
      if (v.aprovado) return `${placar} ${aFavor ? '' : 'Você perdeu a votação. '}${r || ''}`.trim();
      return `${placar} O pedido foi rejeitado${aFavor ? ' (nem com o seu voto passou)' : ': você manteve o rumo'}.`;
    };
    fila.push({ titulo: `🏛️ Reunião do conselho · ${e.nome}`, cat: 'empresas',
      texto: `Relatório do ano: faturamento ${fmtCurto(e.ultimo.fat)}, ${e.ultimo.lucro >= 0 ? 'lucro' : 'prejuízo'} de ${fmtCurto(Math.abs(e.ultimo.lucro))}, ${Math.round((x.share || 0) * 100)}% do mercado${x.lider ? ' (líder do setor)' : ''}. Confiança do conselho em você: ${c.confianca}%. O conselho pede: ${d.ic} ${d.t}.`,
      opcoes: [{ t: `✅ Votar a favor`, f: decidir(true) }, { t: '✋ Votar contra', ruim: true, f: decidir(false) }] });
    return '';
  }
  function anoConselho(e, vagaModal) {
    const x = G(e);
    if (!temConselho(e)) return false;
    if (!x.conselho) {
      x.conselho = { desde: anoAtual(), confianca: 60, atas: [], ultima: null };
      add(`🏛️ ${e.nome} cresceu e agora tem conselho de administração: uma reunião por ano.`, 'dim');
      return false;
    }
    const c = x.conselho;
    c.confianca = clamp(c.confianca + (e.ultimo && e.ultimo.lucro > 0 ? 2 : -4) + (x.lider ? 2 : 0));
    if (c.ultima === anoAtual()) return false;
    const txt = reuniao(e, vagaModal);
    if (txt) add(txt, 'dim');
    return vagaModal;
  }

  MODULOS.push({
    id: 'empresa2',
    migrar() { if (V && Array.isArray(V.empresas)) V.empresas.forEach(G); },
    ano() {
      if (!V || V.morto || !Array.isArray(V.empresas) || !V.empresas.length) return;
      try {
        V.empresas.forEach(anoMercado);
        // CEO profissional: segura a reputação que a gestão distante deixaria cair
        V.empresas.forEach((e) => { if (G(e).ceoProf && e.dedic === 'distante') e.rep = clamp(e.rep + R(0, 3)); });
        // só a maior empresa com conselho pode abrir modal (cota de 1 por ano com familia2)
        const com_ = V.empresas.filter(temConselho).sort((a, b) => (b.ultimo ? b.ultimo.fat : 0) - (a.ultimo ? a.ultimo.fat : 0));
        let usou = false;
        for (const e of com_) {
          const pode = !usou && cota().podeModal();
          if (anoConselho(e, pode)) { usou = true; cota().usarCota(); }
        }
      } catch (err) { console.error('empresa2', err); }
    },
  });

  const porUid = (uid) => (V && V.empresas ? V.empresas.find((e) => e.uid === uid || String(e.uid) === String(uid)) : null);
  function concorrentes(uid) {
    const e = porUid(uid);
    if (!e) return [];
    const x = G(e);
    if (!x.conc) iniciarConc(e);
    const l = x.conc.map((c) => ({ nome: c.nome, share: c.share, voce: false }));
    l.push({ nome: e.nome, share: x.share || 0, voce: true });
    l.sort((a, b) => b.share - a.share);
    l.forEach((c, i) => (c.pos = i + 1));
    const resto = Math.max(0, Math.round((1 - l.reduce((a, c) => a + c.share, 0)) * 1000) / 1000);
    if (resto > 0) l.push({ nome: 'Outros', share: resto, voce: false, pos: null, outros: true });
    return l;
  }
  globalThis.EMPRESA2 = {
    concorrentes,
    temConselho: (uid) => temConselho(porUid(uid)),
    relatorio(uid) {
      const e = porUid(uid);
      if (!e) return null;
      const x = G(e), n = negocioPorId(e.tipo), l = concorrentes(uid);
      const c = x.conselho;
      return { uid: e.uid, nome: e.nome, setor: n.nome, ic: n.icone, anos: x.hist.map((a) => ({ ...a })), share: x.share || 0,
        posicao: (l.find((a) => a.voce) || {}).pos || null, lider: !!x.lider, liderAno: x.liderAno || null,
        conselho: { tem: !!c, confianca: c ? c.confianca : null, atas: c ? c.atas.map((a) => ({ ...a, nome: PEDIDOS[a.pedido] ? `${PEDIDOS[a.pedido].ic} ${PEDIDOS[a.pedido].t}` : a.pedido })) : [] },
        ceoProf: x.ceoProf ? { ...x.ceoProf } : null, concorrentes: l };
    },
  };
})();
