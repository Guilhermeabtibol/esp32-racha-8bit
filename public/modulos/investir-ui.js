// =====================================================================
//  FINANÇAS (interface)
//  A aba 🏠 Bens vira 💰 Finanças, com sub-abas em pílulas:
//    📊 Resumo · 📈 Investir · 🏠 Bens · 🛒 Comprar
//  Só desenha: reaproveita partesBens() do app.js (os data-* de lá já são
//  ligados pelo ligar() do app) e lê o motor de modulos/investir.js.
//  Ganchos usados: telas.bens, ligar, init.
//  API: globalThis.INVESTIR = { sub(), classe() } para a fase 4 escolher
//  em que sub-aba mostrar as seções que anexa com hook('secao', 'bens').
// =====================================================================
'use strict';
(function () {
  let classe = null;   // classe aberta na sub-aba Investir (null = grade de cartões)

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
  const sinalR = (v) => `${v >= 0 ? '+' : '−'}${fmtCurto(Math.abs(v))}`;
  // risco de 1 a 4, com bolinhas e palavra
  const RISCO = ['', 'baixo', 'médio', 'alto', 'muito alto'];
  const risco = (n) => `<span class="iv-risco r${n}" aria-label="Risco ${RISCO[n]}"><i aria-hidden="true">${'●'.repeat(n)}${'○'.repeat(4 - n)}</i> risco ${RISCO[n]}</span>`;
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
  function resumoAnalista(k) {
    const a = A();
    if (!a) return '';
    const n = { comprar: 0, manter: 0, vender: 0 };
    ativosDe(k).forEach((x) => a.recs[x.id] && n[a.recs[x.id].nota]++);
    if (!n.comprar && !n.manter && !n.vender) return '';
    return `<span class="iv-mini-selo">🧑‍💼 ${['comprar', 'manter', 'vender'].filter((x) => n[x]).map((x) => `${n[x]} ${NOTA[x][1]}`).join(' · ')}</span>`;
  }

  // ---------- topo da sub-aba Investir: total, rendeu no ano e distribuição
  const COR = { fixa: 'c1', bolsa: 'c2', fii: 'c3', cripto: 'c4', imoveis: 'c5', negocio: 'c6', prev: 'c7' };
  function topo(cls) {
    const comValor = cls.filter((c) => num(c.tem) > 0);
    const total = comValor.reduce((s, c) => s + c.tem, 0);
    const rendeu = cls.reduce((s, c) => s + (c.aluguel || c.lucro ? 0 : num(c.ganho)), 0);
    const renda = cls.reduce((s, c) => s + (c.aluguel || c.lucro ? num(c.ganho) : 0), 0);
    const barra = total > 0 ? `<div class="iv-dist" role="img" aria-label="Distribuição: ${comValor.map((c) => `${c.nome} ${Math.round((c.tem / total) * 100)}%`).join(', ')}">${comValor.map((c) => {
      const p = (c.tem / total) * 100;
      return `<i class="${COR[c.id] || 'c7'}" style="width:${p.toFixed(1)}%">${p >= 12 ? c.ic : ''}</i>`;
    }).join('')}</div>
      <ul class="iv-legenda">${comValor.map((c) => `<li><i class="${COR[c.id] || 'c7'}" aria-hidden="true"></i>${c.ic} ${c.nome} <b>${Math.round((c.tem / total) * 100)}%</b></li>`).join('')}</ul>`
      : '<p class="mini">Nada aplicado ainda. Toque numa classe abaixo para começar.</p>';
    return `<div class="card iv-topo">
      <div class="iv-topo-l"><div><span class="mini">Total investido</span><b class="iv-grande">${fmtCurto(total)}</b></div>
        <div><span class="mini">Rendeu no ano</span><b class="${rendeu > 0 ? 'up' : rendeu < 0 ? 'down' : ''}">${rendeu ? `${rendeu > 0 ? '▲' : '▼'} ${sinalR(rendeu)}` : '—'}</b></div></div>
      ${renda ? `<div class="mini">Aluguéis e lucro dos negócios: ${sinalR(renda)}/ano</div>` : ''}
      <div class="mini">${humorTexto(V.mercado.humor || 0)} no mercado no último ano.</div>
      ${barra}</div>`;
  }

  // ---------- grade de cartões
  function cartao(c) {
    let linha2 = '';
    if (c.id === 'seguros') {
      const at = c.sg.filter((s) => s.ativo);
      linha2 = `<span class="iv-tem">${at.length ? `${at.length} ${at.length === 1 ? 'ativo' : 'ativos'}` : 'nenhum ativo'}</span><span class="iv-var">${at.length ? `${fmtCurto(at.reduce((s, x) => s + num(x.premio), 0))}/ano` : `${c.sg.length} opções`}</span>`;
    } else if (c.id === 'obras') {
      linha2 = `<span class="iv-tem">${c.ob.length ? `${c.ob.length} ${c.ob.length === 1 ? 'obra' : 'obras'}` : 'nenhuma obra'}</span><span class="iv-var">legado</span>`;
    } else if (c.id === 'prev') {
      linha2 = `<span class="iv-tem">${c.tem ? fmtCurto(c.tem) : 'sem plano privado'}</span><span class="iv-var">${num(c.pv.projetada) ? `INSS ~${fmtCurto(c.pv.projetada)}/ano` : `${num(c.pv.anosContrib)} anos de contribuição`}</span>`;
    } else if (c.id === 'negocio') {
      linha2 = `<span class="iv-tem">${c.qtd ? `${c.qtd} ${c.qtd === 1 ? 'empresa' : 'empresas'}` : 'nenhum negócio'}</span>${c.ganho === null ? '<span class="iv-var">abra o seu</span>' : `<span class="iv-var ${c.ganho >= 0 ? 'up' : 'down'}">${c.ganho >= 0 ? '▲ lucro' : '▼ prejuízo'} ${fmtCurto(Math.abs(c.ganho))}</span>`}`;
    } else if (c.id === 'imoveis') {
      linha2 = `<span class="iv-tem">${c.tem ? fmtCurto(c.tem) : 'nenhum alugado'}</span><span class="iv-var">${c.ganho ? `▲ aluguel ~${fmtCurto(c.ganho)}/ano` : 'aluga ~6% ao ano'}</span>`;
    } else {
      linha2 = `<span class="iv-tem">${c.tem ? fmtCurto(c.tem) : 'nada aplicado'}</span>${typeof c.r !== 'number' ? '<span class="iv-var">sem histórico</span>' : Math.round(c.r * 100) === 0 ? `<span class="iv-var">■ estável${c.meu ? ' no ano' : ''}</span>` : `<span class="iv-var ${c.meu ? (c.r > 0 ? 'up' : 'down') : ''}">${c.meu ? '' : 'mercado '}${c.r > 0 ? '▲ +' : '▼ −'}${pct(c.r)}${c.meu ? ' no ano' : ''}</span>`}`;
    }
    return `<button class="iv-card ${COR[c.id] || ''}" data-iv-cls="${c.id}" aria-label="${c.nome}: abrir detalhes">
      <span class="iv-ic" aria-hidden="true">${c.ic}</span><b class="iv-nome">${c.nome}</b>${linha2}
      ${c.risco ? risco(c.risco) : ''}${c.id === 'bolsa' || c.id === 'fii' ? resumoAnalista(c.id) : ''}</button>`;
  }

  function telaInvestir(p) {
    if (V.idade < 18) return `<div class="card iv-menor"><span class="iv-ic" aria-hidden="true">🐷</span>
      <b>Investir é coisa para daqui a pouco!</b><p class="mini">Aos 18 anos você vai poder aplicar em renda fixa, ações, fundos, imóveis e até abrir um negócio. Até lá, cada moeda guardada vira semente.</p></div>`;
    const cls = classes();
    if (classe && cls.some((c) => c.id === classe)) return detalhe(cls.find((c) => c.id === classe), p);
    classe = null;
    return `${topo(cls)}<div class="iv-grade">${cls.map(cartao).join('')}</div>`;
  }

  // ---------- detalhe de uma classe
  function listaAtivos(k) {
    return `<div class="list iv-ativos">${ativosDe(k).map((a) => {
      const v = num(V.carteira[a.id]), r = (V.mercado.ret || {})[a.id];
      const extra = a.div ? `paga ${(a.div * 100).toFixed(1).replace('.', ',')}%/ano` : a.fixo !== undefined ? `~${Math.round(a.fixo * 100)}%/ano` : 'muito volátil';
      return `<div class="item iv-ativo"><div class="grow"><b class="iv-quebra">${a.icone} ${esc(a.nome)}</b>
        <div class="mini">${v ? `você tem <strong>${fmt(v)}</strong>` : 'nada aplicado'} · ${extra}</div>
        <div class="mini">${variacao(r)}</div>${seloAtivo(a.id)}</div>
        <button class="btn small" data-inv="${a.id}">${v ? 'Negociar' : 'Comprar'}</button></div>`;
    }).join('')}</div>`;
  }
  function detalheImoveis(p) {
    const im = imoveisRenda();
    const lista = im.length ? `<div class="list">${im.map(([b, i]) => {
      const d = imovelInfo(b.id) || { icone: '🏠', nome: b.nome };
      return `<div class="item iv-ativo"><div class="grow"><b>${d.icone} ${esc(d.nome)}</b><div class="mini">Vale ${fmt(valorBem(b))} · aluguel ~${fmtCurto(aluguelAno(b))}/ano</div></div>
        <span class="row"><button class="btn small" data-alugar="${i}">Desocupar</button><button class="btn small" data-vender="${i}">Vender</button></span></div>`;
    }).join('')}</div>` : '<p class="mini">Nenhum imóvel alugado. Compre um abaixo: se você já tem onde morar, ele vai direto para aluguel.</p>';
    return lista + `<div class="iv-lojas">${p.lojaImoveis}${p.lojaComerciais}</div>`;
  }
  function detalhePrev(c) {
    const pv = c.pv, lin = (k, v) => `<div class="row-between"><span>${k}</span><b>${v}</b></div>`;
    const ideal = seguro(() => PREVIDENCIA.idadeIdeal(), null);
    const aportes = [1000, 10000, 50000].filter((x) => x <= V.dinheiro);
    return `<div class="card">${lin('Anos de contribuição', num(pv.anosContrib))}${lin('Média salarial', fmtCurto(num(pv.mediaSal)))}
      ${lin('INSS projetado', `${fmtCurto(num(pv.projetada))}/ano`)}${lin('Previdência privada', fmt(num(pv.privada)))}${ideal ? lin('Idade ideal para parar', `${ideal} anos`) : ''}
      ${typeof PREVIDENCIA.aportarPrivada === 'function' ? `<div class="acts">${aportes.map((x) => `<button class="btn" data-iv-prev="${x}">Aportar ${fmtCurto(x)}</button>`).join('') || '<p class="mini">Sem saldo para aportar agora.</p>'}</div>` : ''}</div>`;
  }
  function detalheSeguros(c) {
    return `<div class="list">${c.sg.map((s) => `<div class="item iv-ativo"><div class="grow"><b>${s.ic || '🛡️'} ${esc(s.nome)}</b>
      <div class="mini">${fmtCurto(num(s.premio))}/ano${s.cobre ? ` · cobre ${esc(s.cobre)}` : ''}</div>${s.ativo ? '<span class="tag ok">✓ Contratado</span>' : ''}</div>
      <button class="btn small" data-iv-seg="${esc(s.id)}:${s.ativo ? 'cancelar' : 'contratar'}">${s.ativo ? 'Cancelar' : 'Contratar'}</button></div>`).join('')}</div>`;
  }
  function detalheObras(c) {
    const tipos = seguro(() => (typeof OBRAS.tipos === 'function' ? OBRAS.tipos() : []), []) || [];
    const feitas = c.ob.length ? `<div class="list">${c.ob.map((o) => `<div class="item"><div><b>${o.ic || o.icone || '🏛️'} ${esc(o.nome || o.tipo || 'Obra')}</b>${o.ano ? `<div class="mini">${o.ano}</div>` : ''}</div></div>`).join('')}</div>` : '<p class="mini">Você ainda não construiu nada que leve o seu nome.</p>';
    const novas = tipos.length ? `<h3>➕ Começar uma obra</h3><div class="list">${tipos.map((t) => {
      const id = typeof t === 'string' ? t : t.id, nome = typeof t === 'string' ? t : t.nome || t.id;
      return `<div class="item"><div><b>${(t && (t.ic || t.icone)) || '🏗️'} ${esc(nome)}</b>${t && t.custo ? `<div class="mini">${fmtCurto(t.custo)}</div>` : ''}</div><button class="btn small" data-iv-obra="${esc(id)}">Iniciar</button></div>`;
    }).join('')}</div>` : '';
    return feitas + novas;
  }
  function detalhe(c, p) {
    let corpo = '';
    if (['fixa', 'bolsa', 'fii', 'cripto'].includes(c.id)) {
      const ana = (c.id === 'bolsa' || c.id === 'fii') && A() ? `<div class="card iv-analista"><b>🧑‍💼 O analista</b><p class="mini">Opinião para o ano que vem: acerta mais do que erra, mas não é vidente. ${placarTxt()}</p>
        <p class="mini">👍 Comprar acerta se o papel render · ✋ Manter, se ficar entre −12% e +18% · 👎 Vender, se cair (contando os proventos).</p></div>` : '';
      corpo = ana + listaAtivos(c.id);
    } else if (c.id === 'imoveis') corpo = detalheImoveis(p);
    else if (c.id === 'negocio') corpo = seguro(() => secaoNegocios(), '');
    else if (c.id === 'prev') corpo = detalhePrev(c);
    else if (c.id === 'seguros') corpo = detalheSeguros(c);
    else if (c.id === 'obras') corpo = detalheObras(c);
    const resumo = c.tem ? `<div class="row-between"><span>Você tem</span><b>${fmt(c.tem)}</b></div>` : '';
    const rend = c.ganho !== null && c.ganho !== undefined && !c.aluguel && !c.lucro && c.meu ? `<div class="row-between"><span>No último ano</span><b class="${c.ganho >= 0 ? 'up' : 'down'}">${c.ganho >= 0 ? '▲' : '▼'} ${sinalR(c.ganho)} (${pct(c.r)})</b></div>` : '';
    return `<button class="btn iv-voltar" data-iv-cls="">‹ Todas as classes</button>
      <div class="card iv-cab ${COR[c.id] || ''}"><span class="iv-ic" aria-hidden="true">${c.ic}</span><div class="grow"><b class="iv-nome">${c.nome}</b><p class="mini">${c.desc}</p>${c.risco ? risco(c.risco) : ''}</div></div>
      ${resumo || rend ? `<div class="card">${resumo}${rend}</div>` : ''}${corpo}`;
  }

  // ---------- Resumo, Bens e Comprar
  function saldoFino() {
    return `<div class="iv-saldo"><span>💵 Saldo <b class="${V.dinheiro < 0 ? 'down' : ''}">${fmt(V.dinheiro)}</b></span><span class="mini">Patrimônio ${fmtCurto(patrimonio())}</span></div>`;
  }
  function telaResumo(p) {
    const inv = totalInvest() + imoveisRenda().reduce((s, [b]) => s + valorBem(b), 0);
    const valBens = V.bens.reduce((s, b) => s + valorBem(b), 0);
    const passiva = imoveisRenda().reduce((s, [b]) => s + aluguelAno(b), 0) + ATIVOS.reduce((s, a) => s + num(V.carteira[a.id]) * (a.div || 0), 0);
    const tile = (ic, nome, val, sub, alvo) => `<button class="iv-tile" ${alvo ? `data-sub="financas:${alvo}"` : 'disabled'}><span class="iv-ic" aria-hidden="true">${ic}</span><span class="mini">${nome}</span><b>${val}</b>${sub ? `<span class="mini">${sub}</span>` : ''}</button>`;
    const tiles = V.idade >= 18 ? `<div class="iv-tiles">
      ${tile('📈', 'Investido', fmtCurto(inv), 'ver carteira ›', 'investir')}
      ${tile('🏠', 'Bens', `${V.bens.length}`, V.bens.length ? `valem ${fmtCurto(valBens)} ›` : 'nada ainda ›', 'bens')}
      ${tile('💸', 'Renda passiva', `${fmtCurto(Math.round(passiva))}/ano`, 'dividendos e aluguéis', null)}
      ${tile('🛒', 'Comprar', 'Lojas', 'carros e imóveis ›', 'comprar')}</div>` : '';
    return p.resumo + tiles + p.balanco + p.moradia + p.cnh + p.menor;
  }
  function telaBensSub(p) {
    return saldoFino() + (p.bens || `<div class="card iv-vazio"><span class="iv-ic" aria-hidden="true">📦</span><b>Nenhum bem por enquanto</b>
      <p class="mini">Carros, casas e salas comerciais que você comprar aparecem aqui.</p>${V.idade >= 18 ? '<button class="btn" data-sub="financas:comprar">🛒 Ver as lojas</button>' : ''}</div>`);
  }
  function telaComprar(p) {
    if (V.idade < 18) return saldoFino() + p.menor;
    return `${saldoFino()}<div class="iv-lojas">${p.lojaVeiculos}${p.lojaImoveis}${p.lojaComerciais}</div>`;
  }

  function tela() {
    if (!V) return '';
    const p = partesBens(), s = subAtual();
    if (typeof SUB !== 'undefined') SUB.financas = s;
    const abas = [['resumo', '📊 Resumo'], ['investir', '📈 Investir'], ['bens', '🏠 Bens'], ['comprar', '🛒 Comprar']];
    const corpo = s === 'investir' ? telaInvestir(p) : s === 'bens' ? telaBensSub(p) : s === 'comprar' ? telaComprar(p) : telaResumo(p);
    return `<section class="bens iv-fin iv-${s}">${pilulas('financas', abas, s)}${corpo}</section>`;
  }

  globalThis.INVESTIR = { sub: () => subAtual(), classe: () => (subAtual() === 'investir' ? classe : null) };

  MODULOS.push({
    id: 'investir-ui',
    telas: { bens: () => seguro(tela, '') || (typeof telaBens === 'function' ? telaBens() : '') },
    init() {
      // rótulo do botão da barra de baixo: 🏠 Bens → 💰 Finanças
      const b = document.querySelector('.tabbar [data-tab="bens"]');
      if (b) { b.innerHTML = '<span>💰</span>Finanças'; if (b.setAttribute) b.setAttribute('aria-label', 'Finanças'); }
    },
    ligar() {
      // trocar de sub-aba volta para a grade de cartões
      $$('[data-sub^="financas:"]').forEach((b) => b.addEventListener('click', () => { classe = null; }));
      $$('[data-iv-cls]').forEach((b) => (b.onclick = () => { classe = b.dataset.ivCls || null; render(); const v = $('#view'); if (v) v.scrollTop = 0; }));
      $$('[data-iv-prev]').forEach((b) => (b.onclick = () => acao(() => { const r = PREVIDENCIA.aportarPrivada(+b.dataset.ivPrev); return typeof r === 'string' ? r : `Você aportou ${fmt(+b.dataset.ivPrev)} na previdência privada.`; })));
      $$('[data-iv-seg]').forEach((b) => (b.onclick = () => {
        const [id, op] = b.dataset.ivSeg.split(':');
        acao(() => { const r = op === 'cancelar' ? SEGUROS.cancelar(id) : SEGUROS.contratar(id); return typeof r === 'string' ? r : ''; });
      }));
      $$('[data-iv-obra]').forEach((b) => (b.onclick = () => { const r = OBRAS.iniciar(b.dataset.ivObra); if (typeof r === 'string' && r) toast(r); save(); render(); }));
    },
  });
})();
