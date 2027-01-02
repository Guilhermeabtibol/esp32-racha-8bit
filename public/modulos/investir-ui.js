// =====================================================================
//  FINANÇAS (interface) · sistema de design "cartões" (docs/design)
//  A aba 🏠 Bens vira 💰 Finanças, com hero azul por sub-aba e pílulas:
//    📊 Resumo · 📈 Investir · 🏠 Bens · 🛒 Comprar
//  Só desenha: reaproveita partesBens() do app.js (os data-* de lá já são
//  ligados pelo ligar() do app) e lê o motor de modulos/investir.js.
//  Ganchos usados: telas.bens, ligar, init.
//  API: globalThis.INVESTIR = { sub(), classe() } para a fase 4 escolher
//  em que sub-aba mostrar as seções que anexa com hook('secao', 'bens').
//  Também define globalThis.OVUI (peças comuns do front-L2: hero, cartão,
//  dica, distribuição). As funções só rodam no render, então a ordem de
//  carga dos módulos não importa.
// =====================================================================
'use strict';

// ---------- peças comuns (classes ov-* de docs/design/sistema.md)
globalThis.OVUI = globalThis.OVUI || (function () {
  const e = (x) => (typeof esc === 'function' ? esc(x) : String(x === undefined || x === null ? '' : x));
  const curto = (v) => (typeof fmtCurto === 'function' ? fmtCurto(v) : `R$ ${Math.round(v)}`);
  // "💵 R$ 18,4 mil" no canto do hero: toque abre o dashboard (balanco-ui liga [data-bl="abrir"])
  function dinMini() {
    if (!globalThis.V || V.morto) return '';
    const d = V.dinheiro;
    return `<button class="h-din-mini${d < 0 ? ' neg' : ''}" data-bl="abrir" aria-label="Dinheiro: ${e(curto(d))}. Abrir o dashboard financeiro">💵 ${d < 0 ? '−' : ''}${e(curto(Math.abs(d)))}${d < 0 ? ' <small>⚠ no vermelho</small>' : ''}</button>`;
  }
  // hero da tela: { sec, rot, titulo, sub, av, voltar:{attr, rot}, dir, linha2, din, cls, selo }
  function hero(o) {
    const v = o.voltar;
    const dir = o.dir !== undefined && o.dir !== '' ? `<div class="h-dir">${o.dir}</div>` : o.din ? `<div class="h-dir">${dinMini()}</div>` : '';
    return `<header class="ov-hero ovl2-hero ${o.cls || ''}" data-sec="${e(o.sec || 'inicio')}">
      ${v ? `<button class="h-voltar" ${v.attr}>‹ ${e(v.rot || 'Voltar')}</button>` : ''}
      ${o.rot ? `<span class="h-rot">${o.rot}</span>` : ''}
      <div class="h-topo">${o.av ? `<div class="h-av" aria-hidden="true">${o.av}</div>` : ''}
        <div class="h-quem"><h1>${o.titulo}${o.selo ? ` <span class="h-selo">${o.selo}</span>` : ''}</h1>${o.sub ? `<div class="h-sub">${o.sub}</div>` : ''}</div>${dir}</div>
      ${o.linha2 || ''}
    </header>`;
  }
  // cartão da grade: { ic, tit, sub, val, acao, selo, seloCls, seloRot, attrs, sec, bloq, cls, rot }
  function cartao(c) {
    const nome = c.rot || [c.tit, c.sub && String(c.sub).replace(/<[^>]+>/g, '')].filter(Boolean).join(': ');
    return `<button class="ov-cartao ${c.cls || ''}${c.bloq ? ' bloq' : ''}" ${c.sec ? `data-sec="${e(c.sec)}"` : ''} ${c.bloq ? 'disabled' : c.attrs || ''} aria-label="${e(nome)}">
      <span class="c-ic" aria-hidden="true">${c.ic}</span><span class="c-tit">${c.tit}</span>${c.sub ? `<span class="c-sub">${c.sub}</span>` : ''}
      ${c.val ? `<span class="c-val">${c.val}</span>` : ''}${c.acao ? `<span class="c-acao">${c.acao}</span>` : ''}
      ${c.selo ? `<span class="c-selo ${c.seloCls || ''}"${c.seloRot ? ` aria-label="${e(c.seloRot)}"` : ''}>${c.selo}</span>` : ''}</button>`;
  }
  const dica = (tit, txt, extra = '') => `<div class="ov-dica" role="note"><b>${tit}</b><p>${txt}</p>${extra}</div>`;
  // destaque: { eti, tit, txt, prog, sim:{attr, t}, nao:{attr, t}, alerta, id }
  function destaque(d) {
    const id = d.id || `dq${Math.random().toString(36).slice(2, 7)}`;
    const bts = [d.sim ? `<button class="d-sim" ${d.sim.attr}>${d.sim.t}</button>` : '', d.nao ? `<button class="d-nao" ${d.nao.attr}>${d.nao.t}</button>` : ''].filter(Boolean);
    return `<section class="ov-destaque${d.alerta ? ' alerta' : ''}" aria-labelledby="${id}">
      ${d.eti ? `<div class="d-eti">${d.eti}</div>` : ''}<h2 id="${id}">${d.tit}</h2>${d.txt ? `<p>${d.txt}</p>` : ''}
      ${typeof d.prog === 'number' ? `<div class="d-prog"><span class="b-t" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, Math.round(d.prog)))}%"></i></span>${Math.round(d.prog)}%</div>` : ''}
      ${bts.length ? `<div class="d-bts${bts.length === 1 ? ' um' : ''}">${bts.join('')}</div>` : ''}</section>`;
  }
  // barra de distribuição + legenda: itens [{ ic, nome, v }]; no hero usa .d1..d6
  function dist(itens, vazio = 'Nada aplicado ainda') {
    const xs = itens.filter((x) => x.v > 0), tot = xs.reduce((s, x) => s + x.v, 0);
    if (!tot) return `<div class="ov-dist vazio" role="img" aria-label="${e(vazio)}"><i style="flex:1"></i></div><ul class="ov-leg"><li class="d0">${e(vazio)}</li></ul>`;
    // fatias abaixo de 3% juntam-se em "Outros"
    const grandes = xs.filter((x) => x.v / tot >= 0.03), peq = xs.filter((x) => x.v / tot < 0.03);
    const fat = grandes.slice();
    if (peq.length) fat.push({ ic: '➕', nome: 'Outros', v: peq.reduce((s, x) => s + x.v, 0) });
    const p = (x) => Math.round((x.v / tot) * 100);
    return `<div class="ov-dist" role="img" aria-label="${e(fat.map((x) => `${x.nome} ${p(x)}%`).join(', '))}">${fat.map((x, i) => `<i class="d${i + 1}" style="flex:${(x.v / tot * 100).toFixed(1)}"></i>`).join('')}</div>
      <ul class="ov-leg" aria-hidden="true">${fat.map((x, i) => `<li class="d${i + 1}">${x.ic} ${e(x.nome)} ${p(x)}%</li>`).join('')}</ul>`;
  }
  // cartão com título dentro (o h3 de antes vira o cabeçalho do cartão)
  const card = (tit, corpo, cls = '') => `<section class="ov-card ovl2-card ${cls}">${tit ? `<h3 class="ovl2-t">${tit}</h3>` : ''}${corpo}</section>`;
  // rola a pílula selecionada para a vista (sistema §4.8)
  function pilulaVisivel(raiz) {
    const s = (raiz || document).querySelector && (raiz || document).querySelector('.sub-abas .pilula.sel');
    if (s && s.scrollIntoView) { try { s.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } catch (_) { /* sem suporte */ } }
  }
  return { hero, dinMini, cartao, dica, destaque, dist, card, pilulaVisivel };
})();

(function () {
  let classe = null;   // classe aberta na sub-aba Investir (null = grade de cartões)
  const U = () => globalThis.OVUI;

  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
  const seguro = (f, d) => { try { return f(); } catch (e) { console.warn('[investir-ui]', e); return d; } };
  const subAtual = () => {
    const s = typeof SUB !== 'undefined' && SUB.financas;
    return ['resumo', 'investir', 'bens', 'comprar'].includes(s) ? s : 'resumo';
  };
  const pct = (r) => `${Math.abs(Math.round(r * 100))}%`;
  // ▲/▼ sempre com texto: nunca só a cor
  function variacao(r, sufixo = 'no último ano') {
    if (typeof r !== 'number' || !isFinite(r)) return '<span class="iv-var">sem histórico ainda</span>';
    if (Math.round(r * 100) === 0) return `<span class="iv-var">■ estável ${sufixo}</span>`;
    return `<span class="iv-var ${r > 0 ? 'up' : 'down'}">${r > 0 ? '▲ subiu' : '▼ caiu'} ${pct(r)}</span> <span class="iv-var">${sufixo}</span>`;
  }
  const sinalR = (v) => `${v >= 0 ? '+' : '−'} ${fmtCurto(Math.abs(v))}`;
  // risco de 1 a 4, com bolinhas e palavra
  const RISCO = ['', 'baixo', 'médio', 'alto', 'muito alto'];
  const risco = (n) => `<span class="iv-risco r${n}"><i aria-hidden="true">${'●'.repeat(n)}${'○'.repeat(4 - n)}</i> risco ${RISCO[n]}</span>`;
  const NOTA = { comprar: ['👍', 'Comprar'], manter: ['✋', 'Manter'], vender: ['👎', 'Vender'] };

  // ---------- dados das classes
  const M = () => globalThis.INVESTIR_MOTOR;
  const ativosDe = (k) => ATIVOS.filter((a) => (M() ? M().classeDe(a) : 'fixa') === k);
  const imoveisRenda = () => V.bens.map((b, i) => [b, i]).filter(([b]) => b.tipo === 'imovel' && b.alugado && !b.moro);
  const aluguelAno = (b) => Math.round(b.valor * ((imovelInfo(b.id) || {}).com ? 0.08 : 0.06));

  // retorno médio do mercado na classe (quando você não tem nada nela)
  function retMercado(k) {
    const l = ativosDe(k).map((a) => (V.mercado.ret || {})[a.id]).filter((r) => typeof r === 'number');
    return l.length ? l.reduce((s, x) => s + x, 0) / l.length : undefined;
  }
  function classeCarteira(k, info) {
    const tem = ativosDe(k).reduce((s, a) => s + num(V.carteira[a.id]), 0);
    const ia = V.ivAno && V.ivAno.ano === anoAtual() && V.ivAno.cls[k];
    return Object.assign({ id: k, tem, ganho: ia ? ia.g + ia.d : null, r: ia && ia.b ? (ia.g + ia.d) / ia.b : retMercado(k), meu: !!(ia && ia.b) }, info);
  }

  function classes() {
    const out = [
      classeCarteira('fixa', { ic: '🏦', nome: 'Renda fixa', risco: 1, desc: 'Poupança e Tesouro: rende pouco, mas quase nunca perde.' }),
      classeCarteira('bolsa', { ic: '📈', nome: 'Bolsa (ações)', risco: 3, desc: 'Ações de empresas: sobem e caem com o humor do mercado e pagam dividendos.' }),
      classeCarteira('fii', { ic: '🏢', nome: 'Fundos imobiliários', risco: 2, desc: 'Cotas de prédios e galpões: pagam rendimento todo ano.' }),
      classeCarteira('cripto', { ic: '🪙', nome: 'Cripto', risco: 4, desc: 'Pode multiplicar ou virar pó. Só com o que você aceita perder.' }),
    ];
    const im = imoveisRenda(), tem = im.reduce((s, [b]) => s + valorBem(b), 0), renda = im.reduce((s, [b]) => s + aluguelAno(b), 0);
    out.push({ id: 'imoveis', ic: '🏘️', nome: 'Imóveis para renda', risco: 2, tem, ganho: renda || null, aluguel: true,
      r: tem ? renda / tem : undefined, desc: 'Casas e salas alugadas: aluguel todo ano e valorização. Às vezes fica vago.' });
    const emp = V.empresas || [], lucro = emp.reduce((s, e) => s + (e.ultimo ? e.ultimo.lucro : 0), 0);
    const valEmp = seguro(() => (typeof valorEmpresas === 'function' ? valorEmpresas() : 0), 0);
    out.push({ id: 'negocio', ic: '🏪', nome: 'Negócio próprio', risco: 3, tem: valEmp, ganho: emp.some((e) => e.ultimo) ? lucro : null, lucro: true,
      r: undefined, qtd: emp.length, desc: 'Sua empresa: dá trabalho, pode dar muito lucro ou prejuízo.' });
    // fase 4: só aparecem se as APIs existirem
    const pv = globalThis.PREVIDENCIA && seguro(() => PREVIDENCIA.estado(), null);
    if (pv) out.push({ id: 'prev', ic: '🧓', nome: 'Previdência', risco: 1, tem: num(pv.privada), ganho: null, r: undefined, pv,
      desc: 'A aposentadoria do INSS e a previdência privada que você monta.' });
    const sg = globalThis.SEGUROS && seguro(() => SEGUROS.lista(), null);
    if (Array.isArray(sg)) out.push({ id: 'seguros', ic: '🛡️', nome: 'Seguros', risco: 0, tem: null, ganho: null, r: undefined, sg,
      desc: 'Proteção contra o azar: você paga um valor por ano e fica coberto.' });
    const ob = globalThis.OBRAS && seguro(() => OBRAS.lista(), null);
    if (Array.isArray(ob)) out.push({ id: 'obras', ic: '🏛️', nome: 'Obras', risco: 0, tem: null, ganho: null, r: undefined, ob,
      desc: 'Construções e legados que ficam com o seu nome.' });
    return out;
  }

  // ---------- analista
  const A = () => (V.analista && V.analista.recs ? V.analista : null);
  function placarTxt() {
    const a = A(), p = a && a.placar;
    if (!p || !p.total) return 'O analista começa a ser avaliado no ano que vem.';
    const vida = a.vida && a.vida.total > p.total ? ` · na vida: ${Math.round((a.vida.acertos / a.vida.total) * 100)}%` : '';
    return `Acertou ${p.acertos} de ${p.total} no ano passado${vida}.`;
  }
  function seloAtivo(id) {
    const a = A(), r = a && a.recs[id];
    if (!r) return '';
    const [ic, nome] = NOTA[r.nota], ok = a.placar && a.placar.ok ? a.placar.ok[id] : undefined;
    return `<div class="iv-selo n-${r.nota}"><strong>${ic} ${nome}</strong><span>alvo ${r.alvo >= 0 ? '+' : '−'}${Math.abs(r.alvo)}%</span>${ok === undefined ? '' : `<span class="iv-acerto">${ok ? '✓ acertou' : '✗ errou'} no ano passado</span>`}</div>
      <div class="mini iv-frase">“${esc(r.txt)}”</div>`;
  }
  function contaNotas(k) {
    const a = A(), n = { comprar: 0, manter: 0, vender: 0 };
    if (a) ativosDe(k).forEach((x) => a.recs[x.id] && n[a.recs[x.id].nota]++);
    return n;
  }
  function resumoAnalista(k) {
    const n = contaNotas(k);
    if (!n.comprar && !n.manter && !n.vender) return '';
    return `<span class="iv-mini-selo">🧑‍💼 ${['comprar', 'manter', 'vender'].filter((x) => n[x]).map((x) => `${n[x]} ${NOTA[x][1]}`).join(' · ')}</span>`;
  }
  // recomendação curta para o cartão escuro "💡 Dica do analista"
  function dicaAnalista() {
    const h = num(V.mercado && V.mercado.humor);
    const clima = h <= -0.15 ? 'O mercado caiu forte no último ano: quem tem calma costuma comprar barato.'
      : h >= 0.12 ? 'O mercado subiu bem no último ano: cuidado para não comprar no topo.'
        : 'Ano morno no mercado: a renda fixa segura as pontas enquanto a bolsa decide.';
    let rec = '';
    if (A()) {
      const b = contaNotas('bolsa'), f = contaNotas('fii');
      const c = b.comprar + f.comprar, vd = b.vender + f.vender;
      rec = c || vd ? ` Para o ano que vem, ${c} ${c === 1 ? 'papel' : 'papéis'} com 👍 Comprar e ${vd} com 👎 Vender. ${placarTxt()}` : '';
    }
    return U().dica(`💡 Dica do analista · ${humorTexto(h)}`, esc(clima) + esc(rec));
  }

  // ---------- hero de cada sub-aba
  function linhaHero(esq, dir) {
    return `<div class="h-linha ovl2-linha"><div><span class="h-rot">${esq[0]}</span><div class="h-num">${esq[1]}</div></div>${dir ? `<div><span class="h-rot">${dir[0]}</span><b class="h-lado">${dir[1]}</b>${dir[2] ? `<span class="h-rot">${dir[2]}</span>` : ''}</div>` : ''}</div>`;
  }
  const saldoTxt = () => `${V.dinheiro < 0 ? '−' : ''}${fmt(Math.abs(V.dinheiro)).replace('-', '')}`;
  const seloVermelho = () => (V.dinheiro < 0 ? ' <span class="h-alerta">⚠ no vermelho</span>' : '');
  const rendaTxt = () => { const r = rendaMensal(); return r ? `${r > 0 ? '↗ +' : '↘ −'}${fmtCurto(Math.abs(r))}/mês` : 'sem renda'; };
  function heroResumo() {
    const inv = totalInvest(), bens = V.bens.reduce((s, b) => s + valorBem(b), 0), emp = seguro(() => valorEmpresas(), 0);
    return U().hero({ sec: 'financas', titulo: 'Finanças', cls: 'ovl2-fin',
      linha2: `${linhaHero([`Saldo${seloVermelho()}`, saldoTxt()], ['Patrimônio', fmtCurto(patrimonio()), rendaTxt()])}
        ${U().dist([{ ic: '💵', nome: 'Caixa', v: Math.max(0, V.dinheiro) }, { ic: '📈', nome: 'Investido', v: inv }, { ic: '🏠', nome: 'Bens', v: bens }, { ic: '🏪', nome: 'Empresas', v: emp }], 'Nada guardado ainda')}` });
  }
  function heroInvestir(cls) {
    const comValor = cls.filter((c) => num(c.tem) > 0);
    const total = comValor.reduce((s, c) => s + c.tem, 0);
    const rendeu = cls.reduce((s, c) => s + (c.aluguel || c.lucro ? 0 : num(c.ganho)), 0);
    const renda = cls.reduce((s, c) => s + (c.aluguel || c.lucro ? num(c.ganho) : 0), 0);
    const rTxt = rendeu ? `${rendeu > 0 ? '▲' : '▼'} ${sinalR(rendeu)}` : '■ nada ainda';
    return U().hero({ sec: 'financas', titulo: 'Investimentos', cls: 'ovl2-fin',
      linha2: `${linhaHero(['Total aplicado', fmtCurto(total)], ['Rendeu no último ano', rTxt, renda ? `aluguéis e lucros ${sinalR(renda)}/ano` : ''])}
        ${U().dist(comValor.map((c) => ({ ic: c.ic, nome: c.nome.replace(' (ações)', ''), v: c.tem })), 'Nada aplicado ainda')}` });
  }
  function heroDetalhe(c) {
    const rend = c.ganho !== null && c.ganho !== undefined && !c.aluguel && !c.lucro && c.meu
      ? ['No último ano', `${c.ganho >= 0 ? '▲' : '▼'} ${sinalR(c.ganho)} (${pct(c.r)})`] : null;
    return U().hero({ sec: 'financas', cls: 'ovl2-fin', voltar: { attr: 'data-iv-cls=""', rot: 'Todas as classes' },
      titulo: `${c.ic} ${esc(c.nome)}`, sub: esc(c.desc),
      linha2: c.tem ? linhaHero(['Você tem', fmtCurto(c.tem)], rend) : c.risco ? `<p class="h-sub ovl2-risco">${'●'.repeat(c.risco)}${'○'.repeat(4 - c.risco)} risco ${RISCO[c.risco]}</p>` : '' });
  }
  function heroBens() {
    const n = V.bens.length, val = V.bens.reduce((s, b) => s + valorBem(b), 0);
    return U().hero({ sec: 'financas', titulo: 'Seus bens', cls: 'ovl2-fin',
      linha2: linhaHero([n ? `${n} ${n === 1 ? 'bem' : 'bens'} · valem` : 'Nenhum bem ainda', fmtCurto(val)], [`Saldo${seloVermelho()}`, saldoTxt()]) });
  }
  function heroComprar() {
    return U().hero({ sec: 'financas', titulo: 'Lojas', cls: 'ovl2-fin',
      linha2: linhaHero([`Saldo${seloVermelho()}`, saldoTxt()], ['Patrimônio', fmtCurto(patrimonio())]) });
  }

  // ---------- grade de cartões (Investir)
  function cartao(c) {
    let sub = c.risco ? risco(c.risco) : '', val = '', acao = '';
    const vz = (t) => { acao = `${t} ›`; };
    if (c.id === 'seguros') {
      const at = c.sg.filter((s) => s.ativo);
      sub = at.length ? `${at.length} ${at.length === 1 ? 'ativo' : 'ativos'} · ${fmtCurto(at.reduce((s, x) => s + num(x.premio), 0))}/ano` : `${c.sg.length} opções de proteção`;
      if (!at.length) vz('Proteger');
    } else if (c.id === 'obras') {
      sub = 'legado com o seu nome';
      if (c.ob.length) val = `${c.ob.length} ${c.ob.length === 1 ? 'obra' : 'obras'}`; else vz('Começar');
    } else if (c.id === 'prev') {
      sub = num(c.pv.projetada) ? `INSS ~${fmtCurto(c.pv.projetada)}/ano` : `${num(c.pv.anosContrib)} anos de contribuição`;
      if (c.tem) val = fmtCurto(c.tem); else vz('Começar');
    } else if (c.id === 'negocio') {
      sub = `${risco(c.risco)}${c.ganho === null ? '' : `<br><span class="iv-var ${c.ganho >= 0 ? 'up' : 'down'}">${c.ganho >= 0 ? '▲ lucro' : '▼ prejuízo'} ${fmtCurto(Math.abs(c.ganho))}</span>`}`;
      if (c.qtd) val = `${c.qtd} ${c.qtd === 1 ? 'empresa' : 'empresas'}`; else vz('Abrir o seu');
    } else if (c.id === 'imoveis') {
      sub = `${risco(c.risco)} · paga aluguel`;
      if (c.tem) val = `${fmtCurto(c.tem)} <small class="iv-var up">▲ ~${fmtCurto(c.ganho || 0)}/ano</small>`; else vz('Começar');
    } else {
      const rv = typeof c.r !== 'number' ? '' : Math.round(c.r * 100) === 0 ? ' <small class="iv-var">■ estável</small>'
        : ` <small class="iv-var ${c.meu ? (c.r > 0 ? 'up' : 'down') : ''}">${c.meu ? '' : 'mercado '}${c.r > 0 ? '▲ +' : '▼ −'}${pct(c.r)}</small>`;
      if (c.tem) val = `${fmtCurto(c.tem)}${rv}`; else { vz('Começar'); if (rv) sub += `<br>${rv}`; }
      if (c.id === 'bolsa' || c.id === 'fii') sub += resumoAnalista(c.id);
    }
    return U().cartao({ ic: c.ic, tit: esc(c.nome), sub, val, acao, attrs: `data-iv-cls="${c.id}"`, sec: 'financas', cls: 'iv-card',
      rot: `${c.nome}${c.tem ? `: ${fmtCurto(c.tem)}` : ''}. Abrir detalhes` });
  }

  function telaInvestir(p) {
    if (V.idade < 18) return { hero: heroInvestir([]), corpo: `<div class="ov-grade">${U().cartao({ ic: '🐷', tit: 'Investir é para daqui a pouco', sub: '🔒 a partir dos 18. Até lá, cada moeda guardada vira semente.', bloq: true, cls: 'largo' })}</div>` };
    const cls = classes();
    if (classe && cls.some((c) => c.id === classe)) { const c = cls.find((x) => x.id === classe); return { hero: heroDetalhe(c), corpo: detalhe(c, p) }; }
    classe = null;
    return { hero: heroInvestir(cls), corpo: `<h3 class="ov-h">Onde investir</h3><div class="ov-grade">${cls.map(cartao).join('')}</div>${dicaAnalista()}` };
  }

  // ---------- detalhe de uma classe
  function linhaItem(ic, tit, sub, fim, bt) {
    return `<div class="ov-item"><span class="i-av" aria-hidden="true">${ic}</span><div class="i-c"><b>${tit}</b><span>${sub}</span></div>${fim ? `<span class="i-fim">${fim}</span>` : ''}${bt || ''}</div>`;
  }
  function listaAtivos(k) {
    return `<div class="ov-lista iv-ativos">${ativosDe(k).map((a) => {
      const v = num(V.carteira[a.id]), r = (V.mercado.ret || {})[a.id];
      const extra = a.div ? `paga ${(a.div * 100).toFixed(1).replace('.', ',')}%/ano` : a.fixo !== undefined ? `~${Math.round(a.fixo * 100)}%/ano` : 'muito volátil';
      return `<div class="ov-item iv-ativo"><span class="i-av" aria-hidden="true">${a.icone}</span><div class="i-c"><b class="iv-quebra">${esc(a.nome)}</b>
        <span>${v ? `você tem <strong>${fmt(v)}</strong>` : 'nada aplicado'} · ${extra}</span>
        <div class="mini">${variacao(r)}</div>${seloAtivo(a.id)}</div>
        <button class="i-bt" data-inv="${a.id}">${v ? 'Negociar' : 'Comprar'}</button></div>`;
    }).join('')}</div>`;
  }
  function detalheImoveis(p) {
    const im = imoveisRenda();
    const lista = im.length ? `<h3 class="ov-h">Seus imóveis alugados</h3><div class="ov-lista">${im.map(([b, i]) => {
      const d = imovelInfo(b.id) || { icone: '🏠', nome: b.nome };
      return `<div class="ov-item"><span class="i-av" aria-hidden="true">${d.icone}</span><div class="i-c"><b>${esc(d.nome)}</b><span>Vale ${fmtCurto(valorBem(b))} · 🔑 ~${fmtCurto(aluguelAno(b))}/ano</span></div>
        <button class="i-bt" data-iv-bem="${i}">Ações</button></div>`;
    }).join('')}</div>` : '<div class="ov-card"><p class="mini ovl2-p">Nenhum imóvel alugado. Compre um abaixo: se você já tem onde morar, ele vai direto para aluguel.</p></div>';
    return lista + `<div class="iv-lojas">${lojas(p.lojaImoveis + p.lojaComerciais)}</div>`;
  }
  function detalhePrev(c) {
    const pv = c.pv, lin = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
    const ideal = seguro(() => PREVIDENCIA.idadeIdeal(), null);
    const aportes = [1000, 10000, 50000].filter((x) => x <= V.dinheiro);
    return `<div class="ov-card">${lin('Anos de contribuição', num(pv.anosContrib))}${lin('Média salarial', fmtCurto(num(pv.mediaSal)))}
      ${lin('INSS projetado', `${fmtCurto(num(pv.projetada))}/ano`)}${lin('Previdência privada', fmt(num(pv.privada)))}${ideal ? lin('Idade ideal para parar', `${ideal} anos`) : ''}</div>
      ${typeof PREVIDENCIA.aportarPrivada === 'function' ? `<h3 class="ov-h">Aportar na previdência privada</h3>${aportes.length ? `<div class="ov-bts">${aportes.map((x) => `<button class="ov-bt" data-iv-prev="${x}">+ ${fmtCurto(x)}</button>`).join('')}</div>` : '<div class="ov-card"><p class="mini ovl2-p">Sem saldo para aportar agora.</p></div>'}` : ''}`;
  }
  function detalheSeguros(c) {
    return `<div class="ov-lista">${c.sg.map((s) => {
      const trava = !s.ativo && s.pode === false;
      return `<div class="ov-item${trava ? ' off' : ''}"><span class="i-av" aria-hidden="true">${s.ic || '🛡️'}</span><div class="i-c"><b>${esc(s.nome)}</b>
        <span>${fmtCurto(num(s.premio))}/ano${s.cobre ? ` · cobre ${esc(s.cobre)}` : ''}</span>${s.ativo ? '<span class="tag ok">✓ Contratado</span>' : ''}${trava && s.motivo ? `<span class="mini">🔒 ${esc(String(s.motivo))}</span>` : ''}</div>
        ${trava ? '' : `<button class="i-bt" data-iv-seg="${esc(s.id)}:${s.ativo ? 'cancelar' : 'contratar'}">${s.ativo ? 'Cancelar' : 'Contratar'}</button>`}</div>`;
    }).join('')}</div>`;
  }
  function detalheObras(c) {
    const tipos = seguro(() => (typeof OBRAS.tipos === 'function' ? OBRAS.tipos() : []), []) || [];
    const feitas = c.ob.length ? `<div class="ov-lista">${c.ob.map((o) => linhaItem(o.ic || o.icone || '🏛️', esc(o.nome || o.tipo || 'Obra'), o.inaugurada ? `✓ Inaugurada${o.ano ? ` em ${o.ano}` : ''}` : `🏗️ ${Math.round(num(o.pct !== undefined ? o.pct : o.prog))}% pronta`, '', '')).join('')}</div>`
      : '<div class="ov-card"><p class="mini ovl2-p">Você ainda não construiu nada que leve o seu nome.</p></div>';
    const novas = tipos.length ? `<h3 class="ov-h">➕ Começar uma obra</h3><div class="ov-lista">${tipos.map((t) => {
      const id = typeof t === 'string' ? t : t.id, nome = typeof t === 'string' ? t : t.nome || t.id;
      return linhaItem((t && (t.ic || t.icone)) || '🏗️', esc(nome), t && t.custo ? fmtCurto(t.custo) : '', '', `<button class="i-bt" data-iv-obra="${esc(id)}">Iniciar</button>`);
    }).join('')}</div>` : '';
    return feitas + novas;
  }
  function detalhe(c, p) {
    let corpo = '';
    if (['fixa', 'bolsa', 'fii', 'cripto'].includes(c.id)) {
      const ana = (c.id === 'bolsa' || c.id === 'fii') && A() ? U().dica('🧑‍💼 O analista', `Opinião para o ano que vem: acerta mais do que erra, mas não é vidente. ${esc(placarTxt())}`,
        '<p class="ovl2-leg">👍 Comprar acerta se o papel render · ✋ Manter, se ficar entre −12% e +18% · 👎 Vender, se cair (contando os proventos).</p>') : '';
      corpo = `${listaAtivos(c.id)}${ana}`;   // o risco já está no hero
    } else if (c.id === 'imoveis') corpo = detalheImoveis(p);
    else if (c.id === 'negocio') corpo = seguro(() => secaoNegocios(), '');
    else if (c.id === 'prev') corpo = detalhePrev(c);
    else if (c.id === 'seguros') corpo = detalheSeguros(c);
    else if (c.id === 'obras') corpo = detalheObras(c);
    return corpo;
  }

  // ---------- lojas recolhíveis: details.secao → details.ov-card (mesmos data-* do app)
  const lojas = (html) => String(html || '').replace(/<details class="secao"/g, '<details class="secao ov-card ovl2-det"');

  // ---------- Resumo
  function destaqueResumo() {
    const D = U().destaque;
    if (V.dinheiro < 0) return D({ alerta: true, eti: '💸 No vermelho', tit: `Você deve ${fmtCurto(-V.dinheiro)}`, txt: 'Os juros do cheque especial comem a sua renda todo ano. Venda algo ou corte gastos.', sim: { attr: 'data-bl="abrir"', t: 'Ver balanço' } });
    const cr = globalThis.CRISES && seguro(() => (typeof CRISES.emCrise === 'function' ? CRISES.emCrise() : null), null);
    if (cr) return D({ alerta: true, eti: '📉 Crise', tit: esc(cr.nome || 'O país está em crise'), txt: 'Quem vende no pânico costuma perder. Veja como está a sua carteira.', sim: { attr: 'data-sub="financas:investir"', t: 'Ver investimentos' } });
    const le = globalThis.LEAO && seguro(() => (typeof LEAO.previa === 'function' ? LEAO.previa() : null), null);
    if (le && num(le.devido) > 0 && num(le.devido) > V.dinheiro * 0.5) return D({ eti: '🦁 Leão', tit: `Imposto previsto: ${fmtCurto(le.devido)}`, txt: 'Guarde o dinheiro do imposto antes do fim do ano.', sim: { attr: 'data-bl="abrir"', t: 'Ver o dashboard' } });
    const lb = globalThis.BALANCO && V.idade >= 18 && seguro(() => (typeof BALANCO.liberdade === 'function' ? BALANCO.liberdade() : null), null);
    if (lb && num(lb.numero) > 0 && !lb.livre) {
      const p = Math.max(0, Math.min(100, Math.round(num(lb.pct))));
      return D({ eti: '🗽 Número da Liberdade', tit: `${p}% do caminho`, txt: `Investido ${fmtCurto(num(lb.investido))} de ${fmtCurto(num(lb.numero))}: quando a renda passiva pagar a vida, você fica livre.`, prog: p, sim: { attr: 'data-sub="financas:investir"', t: 'Investir mais' }, nao: { attr: 'data-bl="abrir"', t: 'Ver o dashboard' } });
    }
    return '';
  }
  function moradiaTxt() {
    const m = imoveis().find((b) => b.moro);
    if (m) return ['🏡', 'Casa própria', esc(m.nome)];
    if (V.moraComPais) return ['🏠', 'Moradia', `Mora com ${pais().length ? 'os pais' : 'a família'}`];
    return ['🔑', 'Moradia', 'Aluguel · R$ 18 mil/ano'];
  }
  function abrirMoradia() {
    if (modalAberto || !V) return;
    const m = imoveis().find((b) => b.moro), ops = [];
    let txt;
    if (m) txt = `Você mora no seu imóvel: ${m.nome}.`;
    else if (V.moraComPais) { txt = `Você mora com ${pais().length ? 'seus pais' : 'a família'}.`; if (V.idade >= 18) ops.push({ t: '🧳 Sair de casa (aluguel R$ 18 mil/ano)', f: () => { clique('sair'); return ''; } }); }
    else { txt = 'Você mora de aluguel (R$ 18 mil/ano).'; if (pais().length) ops.push({ t: '🏠 Voltar a morar com os pais', f: () => { clique('voltarCasa'); return ''; } }); }
    ops.push({ t: 'Fechar', f: () => '' });
    modal({ titulo: '🏠 Moradia', html: `<p class="ovl2-p">${esc(txt)}</p>`, opcoes: ops, classe: 'ovl2-folha fin' });
  }
  function telaResumo(p) {
    const inv = totalInvest() + imoveisRenda().reduce((s, [b]) => s + valorBem(b), 0);
    const valBens = V.bens.reduce((s, b) => s + valorBem(b), 0);
    const passiva = imoveisRenda().reduce((s, [b]) => s + aluguelAno(b), 0) + ATIVOS.reduce((s, a) => s + num(V.carteira[a.id]) * (a.div || 0), 0);
    const C = U().cartao, maior = V.idade >= 18;
    const [mic, mtit, msub] = moradiaTxt();
    const sg = globalThis.SEGUROS && seguro(() => SEGUROS.lista(), null);
    const sgAt = Array.isArray(sg) ? sg.filter((x) => x && x.ativo) : [];
    const grade = maior ? [
      C({ ic: '📈', tit: 'Investido', sub: inv ? 'ver carteira' : 'Nada investido ainda', val: inv ? fmtCurto(inv) : '', acao: inv ? '' : 'Começar ›', attrs: 'data-sub="financas:investir"', sec: 'financas' }),
      C({ ic: '🏠', tit: 'Bens', sub: V.bens.length ? `${V.bens.length} ${V.bens.length === 1 ? 'bem' : 'bens'}` : 'Nenhum ainda', val: V.bens.length ? fmtCurto(valBens) : '', attrs: 'data-sub="financas:bens"', sec: 'financas' }),
      C({ ic: '💸', tit: 'Renda passiva', sub: 'dividendos e aluguéis', val: `${fmtCurto(Math.round(passiva))}/ano`, attrs: 'data-sub="financas:investir"', sec: 'financas' }),
      C({ ic: '🛒', tit: 'Comprar', sub: 'carros, imóveis e luxo', acao: 'Ver as lojas ›', attrs: 'data-sub="financas:comprar"', sec: 'financas' }),
      C({ ic: mic, tit: mtit, sub: msub, attrs: 'data-iv-moradia', sec: 'financas' }),
      Array.isArray(sg) ? C({ ic: '🛡️', tit: 'Seguros', sub: sgAt.length ? `${sgAt.length} ${sgAt.length === 1 ? 'ativo' : 'ativos'} · ${fmtCurto(sgAt.reduce((s, x) => s + num(x.premio), 0))}/ano` : 'Nenhum ativo', acao: sgAt.length ? '' : 'Proteger ›', selo: sgAt.length ? '✓' : '', seloCls: 'ok', attrs: 'data-iv-ir="seguros"', sec: 'financas' }) : '',
    ].join('') : C({ ic: '🐷', tit: 'Cofrinho', sub: '🔒 comprar e investir a partir dos 18', bloq: true, cls: 'largo' });
    // o cartão do balanço (BALANCO.cartao) e, a seguir, o hook('secao') de financas.js (crédito, empréstimos)
    return `${destaqueResumo()}<div class="ov-grade">${grade}</div>${p.balanco}`;
  }

  // ---------- Bens: lista com as ações numa folha
  function telaBensSub(p) {
    if (!V.bens.length) {
      return `<div class="ov-grade">${U().cartao({ ic: '📦', tit: 'Nenhum bem por enquanto', sub: 'Carros, casas e salas comerciais que você comprar aparecem aqui.', acao: V.idade >= 18 ? '🛒 Ver as lojas ›' : '', attrs: V.idade >= 18 ? 'data-sub="financas:comprar"' : '', bloq: V.idade < 18, cls: 'largo' })}</div>`;
    }
    return `<h3 class="ov-h">📦 Seus bens</h3><div class="ov-lista iv-bens">${V.bens.map((b, i) => {
      const d = (b.tipo === 'veiculo' ? VEICULOS.find((x) => x.id === b.id) : imovelInfo(b.id)) || { icone: '📦', nome: b.nome };
      const situ = b.tipo === 'imovel' ? (b.moro ? '🏡 você mora aqui' : b.alugado ? '🔑 alugado' : '▫️ vazio') : `${b.anos} ${b.anos === 1 ? 'ano' : 'anos'} de uso`;
      return `<button class="ov-item ovl2-linha-bt" data-iv-bem="${i}" aria-label="${esc(d.nome)}, vale ${fmtCurto(valorBem(b))}. Ver ações"><span class="i-av" aria-hidden="true">${d.icone}</span>
        <span class="i-c"><b>${esc(d.nome)}</b><span>Vale ${fmtCurto(valorBem(b))} · ${situ}</span></span><span class="chev" aria-hidden="true">›</span></button>`;
    }).join('')}</div>`;
  }
  function abrirBem(i) {
    const b = V.bens[i];
    if (!b || modalAberto) return;
    const d = (b.tipo === 'veiculo' ? VEICULOS.find((x) => x.id === b.id) : imovelInfo(b.id)) || { icone: '📦', nome: b.nome };
    const ops = [];
    if (b.tipo === 'veiculo') ops.push({ t: '🔁 Trocar por outro', f: () => { trocarCarro(i); return ''; } });
    else if (!b.moro) {
      if (!d.com) ops.push({ t: '🏡 Morar aqui', f: () => { morarEm(i); return ''; } });
      ops.push({ t: b.alugado ? '🚪 Desocupar' : '🔑 Colocar para alugar', f: () => { alternarAluguel(i); return ''; } });
    }
    ops.push({ t: '💰 Vender', ruim: true, f: () => { vender(i); return ''; } });
    ops.push({ t: 'Fechar', f: () => '' });
    const situ = b.tipo === 'imovel' ? (b.moro ? '🏡 Você mora aqui.' : b.alugado ? `🔑 Alugado: rende ~${fmtCurto(aluguelAno(b))}/ano.` : '▫️ Vazio: não rende nada.') : `🚗 ${b.anos} ${b.anos === 1 ? 'ano' : 'anos'} de uso · manutenção 4%/ano.`;
    modal({ titulo: `${d.icone} ${d.nome}`, html: `<div class="ovl2-kvs"><div class="kv"><span>Vale hoje</span><b>${fmt(valorBem(b))}</b></div><p class="ovl2-p">${esc(situ)}</p></div>`, opcoes: ops, classe: 'ovl2-folha fin' });
  }

  function telaComprar(p) {
    if (V.idade < 18) return `<div class="ov-grade">${U().cartao({ ic: '🛒', tit: 'Lojas', sub: '🔒 Você poderá comprar a partir dos 18', bloq: true, cls: 'largo' })}</div>`;
    return `<div class="iv-lojas">${lojas(p.lojaVeiculos + p.lojaImoveis + p.lojaComerciais)}</div>`;
  }

  function tela() {
    if (!V) return '';
    const p = partesBens(), s = subAtual();
    if (typeof SUB !== 'undefined') SUB.financas = s;
    const abas = [['resumo', '📊 Resumo'], ['investir', '📈 Investir'], ['bens', '🏠 Bens'], ['comprar', '🛒 Comprar']];
    let hero, corpo;
    if (s === 'investir') ({ hero, corpo } = telaInvestir(p));
    else if (s === 'bens') { hero = heroBens(); corpo = telaBensSub(p); }
    else if (s === 'comprar') { hero = heroComprar(); corpo = telaComprar(p); }
    else { hero = heroResumo(); corpo = telaResumo(p); }
    // no detalhe de uma classe as pílulas somem: o "‹ Todas as classes" do hero volta
    const pils = s === 'investir' && classe ? '' : pilulas('financas', abas, s);
    return `<section class="bens iv-fin iv-${s} ovl2-tela" data-sec="financas">${hero}<div class="ov-corpo ovl2-corpo">${pils}${corpo}</div></section>`;
  }

  globalThis.INVESTIR = { sub: () => subAtual(), classe: () => (subAtual() === 'investir' ? classe : null) };

  MODULOS.push({
    id: 'investir-ui',
    telas: { bens: () => seguro(tela, '') || (typeof telaBens === 'function' ? telaBens() : '') },
    init() {
      // rótulo do botão da barra de baixo: 🏠 Bens → 💰 Finanças (se o app ainda não renomeou)
      const b = document.querySelector('.tabbar [data-tab="bens"]');
      if (b && !/Finan/.test(b.textContent || '')) { b.innerHTML = '<span>💰</span>Finanças'; if (b.setAttribute) b.setAttribute('aria-label', 'Finanças'); }
    },
    ligar() {
      if (tab !== 'bens') return;
      // trocar de sub-aba volta para a grade de cartões
      $$('[data-sub^="financas:"]').forEach((b) => b.addEventListener('click', () => { classe = null; }));
      $$('[data-iv-cls]').forEach((b) => (b.onclick = () => { classe = b.dataset.ivCls || null; render(); const v = $('#view'); if (v) v.scrollTop = 0; }));
      $$('[data-iv-ir]').forEach((b) => (b.onclick = () => { SUB.financas = 'investir'; classe = b.dataset.ivIr; render(); const v = $('#view'); if (v) v.scrollTop = 0; }));
      $$('[data-iv-moradia]').forEach((b) => (b.onclick = abrirMoradia));
      $$('[data-iv-bem]').forEach((b) => (b.onclick = () => abrirBem(+b.dataset.ivBem)));
      $$('[data-iv-prev]').forEach((b) => (b.onclick = () => acao(() => { const r = PREVIDENCIA.aportarPrivada(+b.dataset.ivPrev); return typeof r === 'string' ? r : `Você aportou ${fmt(+b.dataset.ivPrev)} na previdência privada.`; })));
      $$('[data-iv-seg]').forEach((b) => (b.onclick = () => {
        const [id, op] = b.dataset.ivSeg.split(':');
        acao(() => { const r = op === 'cancelar' ? SEGUROS.cancelar(id) : SEGUROS.contratar(id); return typeof r === 'string' ? r : ''; });
      }));
      $$('[data-iv-obra]').forEach((b) => (b.onclick = () => { const r = OBRAS.iniciar(b.dataset.ivObra); if (typeof r === 'string' && r) toast(r); save(); render(); }));
      U().pilulaVisivel($('#view'));
    },
  });
})();
