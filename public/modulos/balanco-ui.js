// =====================================================================
//  BALANÇO FINANCEIRO (interface)
//  Só desenha. O motor (balanco.js) guarda o histórico e expõe
//  globalThis.BALANCO; aqui trocamos BALANCO.cartao() (cartão da aba
//  Bens) e BALANCO.abrir() (dashboard num modal de folha de baixo).
//  Gancho usado: ligar (toque no saldo do HUD e botão do cartão).
//  Fase 4 (tudo com guarda: sem a API, a parte some): Número da
//  Liberdade e escada de metas (BALANCO.liberdade/metas), 🦁 Leão
//  (LEAO.previa), inflação e 📉 crises (CRISES), Ranking (RANKING.top),
//  A receber de pessoas (BALANCO.aReceber/cobrar/perdoar), velhice
//  (PREVIDENCIA.estado) e seguros ativos (SEGUROS.lista).
// =====================================================================
'use strict';
(function () {
  if (!globalThis.BALANCO) return;
  const B = globalThis.BALANCO;

  let periodo = 'ano';   // 'ano' | 'dez' | 'vida' (fica lembrado entre aberturas)

  // ---------- números
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
  // versão curta com bilhões (fmtCurto para em "mi")
  function curto(v) {
    v = num(v);
    const a = Math.abs(v), s = v < 0 ? '-' : '';
    if (a >= 1e9) return `${s}R$ ${(a / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} bi`;
    return fmtCurto(v);
  }
  const sinal = (v) => (v > 0 ? '+' : v < 0 ? '-' : '') + curto(Math.abs(v));
  // rótulo de eixo: sem "R$", bem curto
  function eixo(v) {
    const a = Math.abs(v), s = v < 0 ? '-' : '';
    const f = (x) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    if (a >= 1e9) return `${s}${f(a / 1e9)} bi`;
    if (a >= 1e6) return `${s}${f(a / 1e6)} mi`;
    if (a >= 1e3) return `${s}${Math.round(a / 1e3)} mil`;
    return `${s}${Math.round(a)}`;
  }
  // arredonda para cima num valor "bonito" (1, 2, 2,5, 5 × 10^n)
  function bonito(v) {
    if (!(v > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }
  const pct = (v, t) => (t > 0 ? Math.round((v / t) * 100) : 0);
  const pct100 = (x) => Math.max(0, Math.min(100, Math.round(num(x))));
  const lista = (x) => (Array.isArray(x) ? x : []);
  // chama globalThis[obj][met](...) sem quebrar se a API (fase 4) ainda não existir
  function api(obj, met, ...args) {
    try { const o = globalThis[obj]; return o && typeof o[met] === 'function' ? o[met](...args) : null; } catch (e) { console.warn('[balanco-ui]', obj, met, e); return null; }
  }
  // os backs mandam frações (0.052 = 5,2%); aceita também em % por segurança
  const aPct = (x) => (Math.abs(num(x)) <= 1 ? num(x) * 100 : num(x));
  const pctTxt = (x, d = 1) => `${num(x).toLocaleString('pt-BR', { maximumFractionDigits: d })}%`;
  const nomeCat = (c) => (B.CATS[c] ? B.CATS[c] : { ic: '•', nome: c });

  // ---------- dados de um período
  // junta vários anos num registro só, no mesmo formato que o motor usa
  function juntar(lista) {
    const r = { e: {}, s: {}, nc: { cart: 0, emp: 0 } };
    for (const x of lista) {
      for (const k in x.e || {}) r.e[k] = (r.e[k] || 0) + x.e[k];
      for (const k in x.s || {}) r.s[k] = (r.s[k] || 0) + x.s[k];
      if (x.nc) { r.nc.cart += num(x.nc.cart); r.nc.emp += num(x.nc.emp); }
    }
    if (lista.length) { r.p0 = lista[0].p0; r.p1 = lista[lista.length - 1].p1; r.a = lista[lista.length - 1].a; r.i = lista[lista.length - 1].i; }
    return r;
  }
  function dados(per) {
    const h = B.historico() || [];
    if (!h.length) return null;
    if (per === 'ano') return { r: h[h.length - 1], serie: h.slice(-10), rotulo: `Ano de ${h[h.length - 1].a}` };
    if (per === 'dez') { const s = h.slice(-10); return { r: juntar(s), serie: s, rotulo: s.length > 1 ? `${s[0].a}–${s[s.length - 1].a}` : `Ano de ${s[0].a}` }; }
    // vida toda: categorias dos totais (não têm limite de 30 anos), o resto do histórico
    const r = juntar(h), t = B.totais();
    if (t && t.e && t.s) { r.e = Object.assign({}, t.e); r.s = Object.assign({}, t.s); }
    if (t && t.nc) r.nc = { cart: num(t.nc.cart), emp: num(t.nc.emp) };   // fora do caixa da vida inteira
    return { r, serie: h, rotulo: 'A vida toda', vida: true };
  }

  // categorias de um lado, sem as movimentações, maiores primeiro
  function ranking(o) {
    return Object.entries(o || {}).filter(([k, v]) => !B.TRANSF.has(k) && v > 0).sort((a, b) => b[1] - a[1]);
  }

  // ---------- CARTÃO (aba Bens)
  function cartao() {
    if (!V) return '';
    const r = B.ultimo();
    if (!r) return V.idade >= 16 ? '<section class="ov-card bl-card"><h3 class="ovl2-t">📒 Balanço do ano</h3><p class="mini bl-vazio">O primeiro balanço sai quando o ano virar.</p></section>' : '';
    const z = B.resumo(r);
    if (!z) return '';
    const maxLado = Math.max(z.entrou, z.saiu, 1);
    const top = ranking(r.s).slice(0, 3);
    const dc = B.dica(r);
    const movimentou = B.TRANSF && [...B.TRANSF].some((k) => (r.e[k] || 0) + (r.s[k] || 0) > 0);
    return `<section class="ov-card bl-card" aria-labelledby="blTit">
      <div class="row-between bl-tit"><h3 class="ovl2-t" id="blTit">📒 Balanço de ${esc(r.a)} · ${esc(r.i)} anos</h3></div>
      <div class="bl-tres">
        <div><span class="mini">Entrou</span><b class="bl-ok">▲ +${curto(z.entrou)}</b></div>
        <div><span class="mini">Saiu</span><b class="bl-bad">▼ -${curto(z.saiu)}</b></div>
        <div><span class="mini">${z.saldo >= 0 ? 'Sobrou' : 'Faltou'}</span><b class="${z.saldo >= 0 ? 'bl-ok' : 'bl-bad'}">${z.saldo >= 0 ? '+' : '-'}${curto(Math.abs(z.saldo))}</b></div>
      </div>
      <div class="bl-vs" role="img" aria-label="Entrou ${curto(z.entrou)}, saiu ${curto(z.saiu)}">
        <i class="bl-vs-e" style="width:${pct(z.entrou, maxLado)}%"></i>
        <i class="bl-vs-s" style="width:${pct(z.saiu, maxLado)}%"></i>
      </div>
      ${movimentou ? `<p class="mini bl-sem">Sem contar aplicações, crédito e bens: ${z.resultado >= 0 ? 'sobrou' : 'faltou'} <b class="${z.resultado >= 0 ? 'bl-ok' : 'bl-bad'}">${curto(Math.abs(z.resultado))}</b></p>` : ''}
      ${top.length ? `<div class="bl-top"><span class="mini">Maiores gastos</span>${top.map(([k, v]) => `<div class="bl-top-l"><span>${nomeCat(k).ic} ${esc(nomeCat(k).nome)}</span><b>${curto(v)}</b></div>`).join('')}</div>` : ''}
      ${fase4(miniLib)}
      <button class="ov-bt pri bl-abrir" data-bl="abrir">📊 Ver dashboard</button>
    </section>${dc ? `<div class="ov-dica bl-dica-c" role="note"><b>💡 Dica do balanço</b><p>${esc(dc)}</p></div>` : ''}`;
  }

  // 🗽 mini-barra da Liberdade no cartão
  function miniLib() {
    const l = libDados();
    if (!l) return '';
    const p = l.livre ? 100 : pct100(l.pct);
    return `<div class="bl-minilib"><div class="row-between"><span>🗽 Liberdade financeira</span><b>${l.livre ? '✓ livre' : `${p}%`}</b></div>
      ${barraLib(l, 'mini')}<span class="mini">${curto(l.investido)} de ${curto(l.numero)}</span></div>`;
  }

  // ---------- GRÁFICOS (SVG)
  const W = 340, H = 170, ESQ = 40, DIR = 6, TOPO = 10, BASE = 22;   // área do gráfico dentro do viewBox

  // barra com ponta arredondada só na ponta de fora (a base fica reta no zero)
  function barra(x, w, y0, y1, cls, tip) {
    if (Math.abs(y1 - y0) < 0.5) return '';
    const r = Math.min(3, w / 2, Math.abs(y1 - y0)), up = y1 < y0;
    const d = up
      ? `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`
      : `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
    return `<path class="${cls}" d="${d}"><title>${esc(tip)}</title></path>`;
  }
  // rótulos de ano no eixo x: primeiro, último e um do meio (nunca todos)
  function rotulosX(serie, xc) {
    const n = serie.length, idx = n === 1 ? [0] : n <= 4 ? serie.map((_, i) => i) : [0, Math.floor((n - 1) / 2), n - 1];
    return idx.map((i) => `<text class="bl-ax" x="${xc(i)}" y="${H - 6}" text-anchor="middle">${esc(serie[i].a)}</text>`).join('');
  }
  const tipAno = (r) => `${r.a} · ${r.i} anos${crise(r.a) ? `\n📉 ${crise(r.a).nome || 'Crise'}${crise(r.a).queda ? ` (-${Math.round(Math.abs(aPct(crise(r.a).queda)))}%)` : ''}` : ''}`;
  // 📉 anos de crise (CRISES.historico), lidos uma vez por desenho
  let crisesMapa = {};
  function lerCrises() {
    crisesMapa = {};
    for (const c of lista(api('CRISES', 'historico'))) if (c && c.ano !== undefined) crisesMapa[c.ano] = c;
  }
  const crise = (ano) => crisesMapa[ano] || null;
  // linha tracejada fina + 📉 no topo da coluna do ano de crise
  function marcasCrise(serie, xc) {
    return serie.map((r, i) => (crise(r.a) ? `<line class="bl-crise" x1="${xc(i)}" x2="${xc(i)}" y1="${TOPO}" y2="${H - BASE}"/><text class="bl-crise-t" x="${xc(i)}" y="${TOPO - 1}" text-anchor="middle">📉</text>` : '')).join('');
  }
  const legCrise = (serie) => (serie.some((r) => crise(r.a)) ? '<span class="bl-leg bl-leg-cr">📉 ano de crise</span>' : '');

  // ganhos para cima, gastos para baixo, no mesmo eixo (zero no meio)
  function grafAnos(serie) {
    const zs = serie.map((r) => B.resumo(r));
    const maxE = Math.max(1, ...zs.map((z) => z.ganhos)), maxS = Math.max(1, ...zs.map((z) => z.gastos));
    const topo = bonito(maxE), fundo = bonito(maxS);
    const ph = H - TOPO - BASE, y0 = TOPO + ph * (topo / (topo + fundo));
    const y = (v) => y0 - (v / (topo + fundo)) * ph;
    const n = serie.length, pw = W - ESQ - DIR, banda = pw / Math.max(n, 1);
    const bw = Math.max(2, Math.min(14, banda * 0.36));
    const xc = (i) => ESQ + banda * (i + 0.5);
    let g = `<line class="bl-grid" x1="${ESQ}" x2="${W - DIR}" y1="${TOPO}" y2="${TOPO}"/><line class="bl-grid" x1="${ESQ}" x2="${W - DIR}" y1="${H - BASE}" y2="${H - BASE}"/>`;
    g += marcasCrise(serie, xc);
    g += `<text class="bl-ax" x="${ESQ - 4}" y="${TOPO + 4}" text-anchor="end">${eixo(topo)}</text>`;
    // o "0" só aparece se não encostar nos rótulos de cima/baixo
    if (y0 - TOPO > 12 && H - BASE - y0 > 12) g += `<text class="bl-ax" x="${ESQ - 4}" y="${y0 + 3}" text-anchor="end">0</text>`;
    g += `<text class="bl-ax" x="${ESQ - 4}" y="${H - BASE + 3}" text-anchor="end">${eixo(-fundo)}</text>`;
    serie.forEach((r, i) => {
      const z = zs[i], x = xc(i) - bw / 2;
      const tip = `${tipAno(r)}\nGanhos: +${curto(z.ganhos)}\nGastos: -${curto(z.gastos)}\n${z.resultado >= 0 ? 'Sobrou' : 'Faltou'}: ${curto(Math.abs(z.resultado))}`;
      g += barra(x, bw, y0, y(z.ganhos), 'bl-b-e', tip) + barra(x, bw, y0, y(-z.gastos), 'bl-b-s', tip);
      // marca fina do resultado (quanto sobrou ou faltou)
      g += `<line class="bl-res ${z.resultado >= 0 ? 'pos' : 'neg'}" x1="${x - 2}" x2="${x + bw + 2}" y1="${y(z.resultado)}" y2="${y(z.resultado)}"/>`;
      g += `<rect class="bl-hit" x="${ESQ + banda * i}" y="${TOPO}" width="${banda}" height="${ph}" data-tip="${esc(tip)}"><title>${esc(tip)}</title></rect>`;
    });
    g += `<line class="bl-zero" x1="${ESQ}" x2="${W - DIR}" y1="${y0}" y2="${y0}"/>`;
    g += rotulosX(serie, xc);
    return `<figure class="bl-graf"><figcaption><b>Ganhos e gastos por ano</b>
        <span class="bl-leg"><i class="bl-lq e"></i>Ganhos ▲ <i class="bl-lq s"></i>Gastos ▼ <i class="bl-lq r"></i>Resultado</span>${legCrise(serie)}</figcaption>
      <div class="bl-svgbox"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ganhos e gastos de ${esc(serie[0].a)} a ${esc(serie[n - 1].a)}">${g}</svg><div class="bl-tip" hidden></div></div></figure>`;
  }

  // linha do patrimônio (p1 de cada ano)
  function grafPatrimonio(serie) {
    const vs = serie.map((r) => num(r.p1));
    let lo = Math.min(...vs), hi = Math.max(...vs);
    if (lo > 0 && lo < hi * 0.35) lo = 0;   // perto do zero: mostra o zero
    if (hi === lo) { hi = hi + Math.max(1, Math.abs(hi) * 0.1); lo = Math.min(lo, 0); }
    const passo = bonito((hi - lo) / 3);
    if (lo < 0 && -lo < passo * 0.15) lo = 0;   // um negativo minúsculo (dívida de criança) não vale uma faixa inteira
    lo = Math.floor(lo / passo) * passo; hi = Math.ceil(hi / passo) * passo;
    const ph = H - TOPO - BASE, n = vs.length, pw = W - ESQ - DIR, banda = pw / Math.max(n, 1);
    const xc = (i) => ESQ + banda * (i + 0.5), y = (v) => TOPO + (1 - (Math.max(lo, v) - lo) / (hi - lo)) * ph;
    let g = marcasCrise(serie, xc);
    for (let v = lo; v <= hi + passo / 2; v += passo) {
      g += `<line class="${Math.abs(v) < passo / 2 ? 'bl-zero' : 'bl-grid'}" x1="${ESQ}" x2="${W - DIR}" y1="${y(v)}" y2="${y(v)}"/>`;
      g += `<text class="bl-ax" x="${ESQ - 4}" y="${y(v) + 3}" text-anchor="end">${eixo(v)}</text>`;
    }
    if (n > 1) g += `<polyline class="bl-linha" points="${vs.map((v, i) => `${xc(i)},${y(v)}`).join(' ')}"/>`;
    // ponto só no último ano (e no único, se for um só)
    g += `<circle class="bl-ponto" cx="${xc(n - 1)}" cy="${y(vs[n - 1])}" r="4"/>`;
    serie.forEach((r, i) => {
      const tip = `${tipAno(r)}\nPatrimônio: ${curto(vs[i])}`;
      g += `<rect class="bl-hit" x="${ESQ + banda * i}" y="${TOPO}" width="${banda}" height="${ph}" data-tip="${esc(tip)}" data-cx="${xc(i)}" data-cy="${y(vs[i])}"><title>${esc(tip)}</title></rect>`;
    });
    g += `<circle class="bl-foco" r="4" cx="-20" cy="-20"/>`;
    g += rotulosX(serie, xc);
    return `<figure class="bl-graf"><figcaption><b>Patrimônio ao longo dos anos</b>${legCrise(serie)}</figcaption>
      <div class="bl-svgbox"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Patrimônio: ${curto(vs[0])} em ${esc(serie[0].a)}, ${curto(vs[n - 1])} em ${esc(serie[n - 1].a)}">${g}</svg><div class="bl-tip" hidden></div></div></figure>`;
  }

  // ---------- barras horizontais por categoria
  function categorias(titulo, o, cls) {
    const lista = ranking(o);
    if (!lista.length) return `<h3 class="bl-h">${titulo}</h3><p class="mini">Nada neste período.</p>`;
    const tot = lista.reduce((a, [, v]) => a + v, 0);
    let linhas = lista.slice(0, 8);
    if (lista.length > 8) linhas.push(['_outros', lista.slice(8).reduce((a, [, v]) => a + v, 0)]);
    const max = linhas[0][1];
    return `<h3 class="bl-h">${titulo} <span class="mini">${curto(tot)}</span></h3><div class="bl-cats">${linhas.map(([k, v]) => {
      const c = k === '_outros' ? { ic: '➕', nome: 'Outros' } : nomeCat(k);
      return `<div class="bl-cat"><span class="bl-cat-n">${c.ic} ${esc(c.nome)}</span><b>${curto(v)}</b><em>${pct(v, tot)}%</em>
        <span class="bl-trilho"><i class="${cls}" style="width:${Math.max(2, pct(v, max))}%"></i></span></div>`;
    }).join('')}</div>`;
  }

  // ---------- fora do caixa e movimentações
  function foraDoCaixa(r) {
    const cart = num(r.nc && r.nc.cart), emp = num(r.nc && r.nc.emp);
    const linha = (ic, nome, v) => `<div class="row-between"><span>${ic} ${nome}</span><b class="${v >= 0 ? 'bl-ok' : 'bl-bad'}">${sinal(v)}</b></div>`;
    let h = '<h3 class="bl-h">Fora do caixa</h3><div class="card bl-sec">';
    h += '<p class="mini">Mudou seu patrimônio sem passar pelo saldo.</p>';
    h += linha('📈', 'Valorização da carteira', cart) + linha('🏢', 'Lucro retido nas empresas', emp);
    const movs = [...B.TRANSF].map((k) => ({ k, e: num(r.e[k]), s: num(r.s[k]) })).filter((m) => m.e || m.s);
    if (movs.length) {
      h += '<p class="mini bl-nota">Movimentações trocam a forma do dinheiro, não são ganho nem gasto:</p>';
      const verbos = { invest: ['resgatou', 'aplicou'], credito: ['pegou', 'pagou'], bens: ['vendeu', 'comprou'] };
      for (const m of movs) {
        const c = nomeCat(m.k), vb = verbos[m.k] || ['entrou', 'saiu'];
        h += `<div class="row-between"><span>${c.ic} ${esc(c.nome)}</span><span class="bl-mov">${m.s ? `<span>${vb[1]} <b>-${curto(m.s)}</b></span>` : ''}${m.e ? `<span>${vb[0]} <b>+${curto(m.e)}</b></span>` : ''}</span></div>`;
      }
    }
    return h + '</div>';
  }

  // ---------- tabela (acessibilidade)
  function tabela(serie) {
    return `<details class="bl-tab"><summary>Ver tabela</summary><div class="bl-tab-rolo"><table>
      <thead><tr><th>Ano</th><th>Ganhos</th><th>Gastos</th><th>Resultado</th><th>Patrimônio</th></tr></thead>
      <tbody>${serie.slice().reverse().map((r) => { const z = B.resumo(r); return `<tr><td>${esc(r.a)} <small>${esc(r.i)}a</small></td><td>${curto(z.ganhos)}</td><td>${curto(z.gastos)}</td><td class="${z.resultado >= 0 ? 'bl-ok' : 'bl-bad'}">${sinal(z.resultado)}</td><td>${curto(z.patrimonio)}</td></tr>`; }).join('')}</tbody>
    </table></div></details>`;
  }

  // =====================================================================
  //  FASE 4 · seções extras do dashboard (cada uma some sem a sua API)
  // =====================================================================
  // 🗽 Número da Liberdade: investido ÷ (gasto médio × 25)
  function libDados() {
    if (!V || V.idade < 16) return null;
    const l = api('BALANCO', 'liberdade');
    return l && typeof l === 'object' && num(l.numero) > 0 ? l : null;
  }
  function barraLib(l, cls = '') {
    const p = l.livre ? 100 : pct100(l.pct);
    return `<div class="bl-lib-barra ${cls}" role="img" aria-label="Liberdade financeira: ${p}%, ${curto(l.investido)} de ${curto(l.numero)}">
      <i style="width:${Math.max(p ? 2 : 0, p)}%"></i></div>`;
  }
  function liberdadeHtml() {
    const l = libDados();
    if (!l) return '';
    const p = l.livre ? 100 : pct100(l.pct);
    const gasto = num(l.gastoMedio), passiva = num(l.passiva);
    return `<div class="card bl-sec bl-lib${l.livre ? ' livre' : ''}">
      <div class="bl-lib-cab"><span class="bl-lib-ic" aria-hidden="true">🗽</span>
        <span class="grow"><span class="mini">Número da Liberdade</span><b>${curto(l.numero)}</b></span>
        <b class="bl-lib-p">${p}%</b></div>
      ${barraLib(l)}
      <p class="mini bl-lib-exp">${l.livre ? `<b class="bl-ok">✓ Livre${typeof l.diaLivre === 'number' ? ` desde os ${l.diaLivre} anos` : ''}.</b> A renda passiva paga a vida.`
        : `Investido <b>${curto(l.investido)}</b> · meta = gasto médio de ${curto(gasto)}/ano × 25`}</p>
      ${gasto > 0 ? `<div class="row-between"><span>🔑 Renda passiva <small class="mini">· paga ${pct(passiva, gasto)}% dos gastos</small></span><b>${curto(passiva)}/ano</b></div>` : ''}
      ${metasHtml()}
    </div>`;
  }
  // escada: reserva → sem dívidas → casa → 1º milhão → renda passiva → Liberdade
  function metasHtml() {
    const ms = lista(api('BALANCO', 'metas')).filter((m) => m && m.nome);
    if (!ms.length) return '';
    const prox = ms.find((m) => !m.feita);
    const feitas = ms.filter((m) => m.feita).length;
    return `<h4 class="bl-esc-h">🪜 Escada de metas <span class="mini">${feitas} de ${ms.length}</span></h4>
      <ol class="bl-esc">${ms.map((m, i) => {
        const est = m.feita ? 'feita' : m === prox ? 'agora' : 'falta';
        const p = m.feita ? 100 : pct100(m.pct);
        return `<li class="bl-degrau ${est}"><span class="bl-d-bola" aria-hidden="true">${m.feita ? '✓' : esc(m.ic || String(i + 1))}</span>
          <span class="bl-d-c"><b>${esc(m.nome)}</b>${!m.feita && est === 'agora' ? `<span class="bl-d-barra" aria-hidden="true"><i style="width:${p}%"></i></span>` : ''}</span>
          <em>${m.feita ? (typeof m.idade === 'number' ? `aos ${m.idade}` : 'feita') : `${p}%`}</em></li>`;
      }).join('')}</ol>`;
  }
  // 🦁 Leão: prévia do imposto do ano
  function leaoHtml() {
    const l = api('LEAO', 'previa');
    if (!l || typeof l !== 'object' || !(num(l.rendaTributavel) > 0 || num(l.devido) > 0)) return '';
    const al = Math.max(0, aPct(l.aliquota)), teto = 27.5;
    return `<h3 class="bl-h">🦁 Imposto de renda <span class="mini">prévia do ano</span></h3><div class="card bl-sec bl-leao">
      <div class="row-between"><span>Renda tributável</span><b>${curto(l.rendaTributavel)}</b></div>
      <div class="row-between"><span>Alíquota efetiva</span><b>${pctTxt(al)}</b></div>
      <div class="bl-leao-esc" role="img" aria-label="Alíquota efetiva de ${pctTxt(al)} numa escala de 0 a ${pctTxt(teto)}">
        <span class="bl-trilho"><i class="bl-f-s" style="width:${Math.min(100, (al / teto) * 100)}%"></i></span>
        <span class="bl-leao-ax"><small>0%</small><small>teto ${pctTxt(teto)}</small></span></div>
      <div class="row-between"><span>🦁 Imposto devido</span><b class="bl-bad">-${curto(l.devido)}</b></div>
      ${num(l.deducoes) > 0 ? `<div class="row-between"><span>🧾 Deduções</span><b>${curto(l.deducoes)}</b></div>` : ''}
      ${num(l.restituicao) > 0 ? `<div class="row-between"><span>💸 Restituição</span><b class="bl-ok">+${curto(l.restituicao)}</b></div>` : ''}
    </div>`;
  }
  // 💸 inflação e poder de compra (CRISES)
  function poderCompraHtml() {
    if (!globalThis.CRISES || !V) return '';
    const h = B.historico() || [];
    const inf0 = api('CRISES', 'inflacaoAno'), inf = typeof inf0 === 'number' ? aPct(inf0) : null;
    const anoBase = h.length ? h[0].a : V.anoNasc;
    const patr = num(typeof patrimonio === 'function' ? patrimonio() : 0);
    const pc = api('CRISES', 'poderCompra', patr, anoBase);
    const ec = api('CRISES', 'emCrise'), emCrise = !!ec;
    const hist = lista(api('CRISES', 'historico')).filter((c) => c && c.ano !== undefined);
    if (typeof inf !== 'number' && typeof pc !== 'number' && !emCrise && !hist.length) return '';
    let x = `<h3 class="bl-h">💸 Inflação e crises</h3><div class="card bl-sec bl-infl">`;
    if (emCrise) x += `<p class="bl-crise-aviso" role="note">📉 ${ec && ec.nome ? `Em curso: ${esc(ec.nome)}` : 'O país está em crise agora.'}</p>`;
    if (typeof inf === 'number') x += `<div class="row-between"><span>Inflação deste ano</span><b>${pctTxt(inf)}</b></div>`;
    if (typeof pc === 'number' && patr > 0 && anoBase < anoAtual()) {
      x += `<div class="row-between"><span>Poder de compra <small class="mini">(em R$ de ${esc(anoBase)})</small></span><b>${curto(pc)}</b></div>`;
      x += `<p class="mini bl-nota">Seus ${curto(patr)} de hoje compram o que ${curto(pc)} compravam em ${esc(anoBase)}. Dinheiro parado perde para a inflação.</p>`;
    }
    if (hist.length) {
      x += `<p class="mini bl-nota">Crises que você atravessou:</p>${hist.slice(-5).reverse().map((c) => `<div class="row-between"><span>📉 ${esc(c.ano)} · ${esc(c.nome || c.tipo || 'Crise')}${c.escolha ? ` <small class="mini">· você ${esc(c.escolha === 'vender' ? 'vendeu' : c.escolha === 'comprar' ? 'comprou mais' : c.escolha === 'segurar' ? 'segurou' : c.escolha)}</small>` : ''}</span>${c.queda ? `<b class="bl-bad">-${Math.round(Math.abs(aPct(c.queda)))}%</b>` : ''}</div>${c.desfecho ? `<p class="mini bl-cr-desf">${esc(c.desfecho)}</p>` : ''}`).join('')}`;
    }
    return x + '</div>';
  }
  // 🤝 dívidas de honra (R10)
  function aReceberHtml() {
    const xs = lista(api('BALANCO', 'aReceber')).filter((d) => d && d.pessoaId !== undefined && num(d.valor) > 0);
    if (!xs.length) return '';
    const tot = xs.reduce((a, d) => a + num(d.valor), 0);
    return `<h3 class="bl-h">🤝 A receber de pessoas <span class="mini">${curto(tot)}</span></h3><div class="list bl-rec">${xs.map((d) => `<div class="item bl-rec-i">
      <div class="grow"><b>${esc(d.nome || 'Alguém')}</b><span class="mini">${curto(d.valor)}${typeof d.idade === 'number' ? ` · emprestado aos ${d.idade}` : ''}</span></div>
      <span class="row"><button class="btn small" data-blr="cobrar" data-id="${esc(d.pessoaId)}">Cobrar</button><button class="btn small" data-blr="perdoar" data-id="${esc(d.pessoaId)}">Perdoar</button></span></div>`).join('')}</div>`;
  }
  // 🧓 renda projetada na velhice (R4)
  function previdenciaHtml() {
    const e = api('PREVIDENCIA', 'estado');
    if (!e || typeof e !== 'object') return '';
    const ideal = api('PREVIDENCIA', 'idadeIdeal');
    return `<h3 class="bl-h">🧓 Renda na velhice</h3><div class="card bl-sec bl-prev">
      <div class="row-between"><span>Aposentadoria projetada</span><b>${curto(e.projetada)}/ano</b></div>
      <div class="row-between"><span>Anos de contribuição</span><b>${Math.round(num(e.anosContrib))}</b></div>
      ${num(e.mediaSal) > 0 ? `<div class="row-between"><span>Média salarial</span><b>${curto(e.mediaSal)}/ano</b></div>` : ''}
      ${num(e.privada) > 0 ? `<div class="row-between"><span>Previdência privada</span><b>${curto(e.privada)}</b></div>` : ''}
      ${typeof ideal === 'number' ? `<p class="mini bl-nota">Melhor idade para se aposentar: <b>${ideal} anos</b>.</p>` : ''}
    </div>`;
  }
  // 🛡️ seguros ativos (R5)
  function segurosHtml() {
    const xs = api('SEGUROS', 'lista');
    if (!Array.isArray(xs)) return '';
    const at = xs.filter((x) => x && x.ativo);
    const tot = at.reduce((a, x) => a + num(x.premio), 0);
    return `<h3 class="bl-h">🛡️ Seguros ativos <span class="mini">${at.length ? `${curto(tot)}/ano` : ''}</span></h3><div class="card bl-sec">
      ${at.length ? at.map((x) => `<div class="bl-seg"><span>${esc(x.ic || '🛡️')} ${esc(x.nome || x.id)}</span><b>${curto(x.premio)}/ano</b>${x.cobre ? `<small class="mini">Cobre: ${esc(x.cobre)}</small>` : ''}</div>`).join('')
        : '<p class="mini bl-nota">Nenhum seguro ativo. Sem seguro, acidente, doença ou roubo saem inteiros do seu bolso. Contrate em Finanças › Resumo › Seguros.</p>'}
    </div>`;
  }
  // 📰 Ranking dos mais ricos (R7)
  function rankingHtml() {
    const xs = lista(api('RANKING', 'top', 10)).filter((x) => x && x.nome);
    if (!xs.length) return '';
    const pos = api('RANKING', 'posicao');
    const dentro = xs.some((x) => x.voce);
    return `<details class="bl-tab bl-rank"${dentro ? ' open' : ''}><summary>📰 Os 10 mais ricos do país${typeof pos === 'number' && pos > 0 ? ` · você: ${pos}º` : ''}</summary>
      <ol class="bl-rank-l">${xs.map((x, i) => `<li class="${x.voce ? 'voce' : ''}"><span class="bl-rk-pos">${esc(x.pos || i + 1)}º</span>
        <span class="bl-rk-n"><b>${esc(x.nome)}</b>${x.voce ? ' <span class="tag ok">você</span>' : ''}<small class="mini">${esc(x.setor || '')}</small></span><b class="bl-rk-v">${curto(x.valor)}</b></li>`).join('')}</ol>
      ${!dentro && typeof pos === 'number' && pos > 0 ? `<p class="mini bl-nota">Você está em ${pos}º lugar.</p>` : ''}</details>`;
  }
  function fase4(fn) { try { return fn(); } catch (e) { console.warn('[balanco-ui]', e); return ''; } }

  // ---------- DASHBOARD
  function kpi(rot, val, sub, cls = '') {
    return `<div class="bl-kpi"><span class="mini">${rot}</span><b class="${cls}">${val}</b><small>${sub}</small></div>`;
  }
  function conteudo() {
    const d = dados(periodo);
    const pils = [['ano', 'Último ano'], ['dez', '10 anos'], ['vida', 'Vida toda']];
    let h = `<div class="sub-abas bl-pils" role="group" aria-label="Período">${pils.map(([id, t]) => `<button class="pilula bl-pil${periodo === id ? ' sel' : ''}" data-blp="${id}" aria-pressed="${periodo === id}">${t}</button>`).join('')}</div>`;
    if (!d) return h + '<p class="muted">Ainda não há nenhum ano fechado. O primeiro balanço sai quando o ano virar.</p>';
    const { r, serie } = d, z = B.resumo(r), umAno = periodo === 'ano' || serie.length === 1;
    h += `<p class="mini bl-rot">${esc(d.rotulo)}${d.vida && serie.length >= 30 ? ' · gráficos com os últimos 30 anos' : ''}</p>`;
    const vp = z.varPatrimonio;
    h += '<div class="bl-kpis">';
    h += kpi('Patrimônio', curto(z.patrimonio), `${vp >= 0 ? '▲' : '▼'} ${sinal(vp)} ${umAno ? 'no ano' : 'no período'}`, '');
    // gastar muito mais do que ganha vira "N× a renda" (um -11000% não diz nada)
    const pp = z.poupanca === null ? ['—', 'sem renda', '']
      : z.poupanca < -100 ? [`${(z.gastos / z.ganhos).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}×`, 'gastou isso vezes a renda', 'bl-bad']
        : [`${z.poupanca}%`, z.poupanca >= 0 ? 'do que ganhou sobrou' : 'gastou além da renda', z.poupanca < 0 ? 'bl-bad' : ''];
    h += kpi('Taxa de poupança', pp[0], pp[1], pp[2]);
    h += kpi('Renda passiva', z.cobertura === null ? '—' : `${z.cobertura}%`, z.cobertura === null ? 'sem contas fixas' : 'das contas ela paga', z.cobertura !== null && z.cobertura >= 100 ? 'bl-ok' : '');
    h += kpi(umAno ? 'Resultado do ano' : 'Resultado', `${z.resultado >= 0 ? '+' : '-'}${curto(Math.abs(z.resultado))}`, z.resultado >= 0 ? 'sobrou' : 'faltou', z.resultado >= 0 ? 'bl-ok' : 'bl-bad');
    h += '</div>';
    const dc = B.dica(r);
    if (dc) h += `<div class="ov-dica bl-dica-c" role="note"><b>💡 Dica do balanço</b><p>${esc(dc)}</p></div>`;
    h += fase4(liberdadeHtml);
    lerCrises();
    h += grafAnos(serie) + grafPatrimonio(serie) + tabela(serie);
    h += categorias('Para onde foi o dinheiro', r.s, 'bl-f-s') + categorias('De onde veio', r.e, 'bl-f-e');
    h += fase4(leaoHtml);
    h += foraDoCaixa(r);
    h += fase4(poderCompraHtml) + fase4(aReceberHtml) + fase4(previdenciaHtml) + fase4(segurosHtml) + fase4(rankingHtml);
    return h;
  }

  // tooltip simples: segue o dedo/mouse dentro da caixa do gráfico
  function ligarGraficos(raiz) {
    $$('.bl-svgbox', raiz).forEach((box) => {
      const tip = $('.bl-tip', box), foco = $('.bl-foco', box);
      const mostrar = (ev) => {
        const alvo = ev.target.closest && ev.target.closest('[data-tip]');
        if (!alvo) return esconder();
        tip.textContent = alvo.dataset.tip; tip.hidden = false;
        const bx = box.getBoundingClientRect(), ar = alvo.getBoundingClientRect();
        const cx = ar.left + ar.width / 2 - bx.left;
        tip.style.left = Math.max(4, Math.min(bx.width - tip.offsetWidth - 4, cx - tip.offsetWidth / 2)) + 'px';
        $$('.bl-hit.on', box).forEach((e) => e.classList.remove('on')); alvo.classList.add('on');
        if (foco && alvo.dataset.cx) { foco.setAttribute('cx', alvo.dataset.cx); foco.setAttribute('cy', alvo.dataset.cy); }
      };
      const esconder = () => { tip.hidden = true; $$('.bl-hit.on', box).forEach((e) => e.classList.remove('on')); if (foco) foco.setAttribute('cx', -20); };
      box.onpointermove = mostrar; box.onpointerdown = mostrar;
      box.onpointerleave = (ev) => { if (ev.pointerType === 'mouse') esconder(); };
    });
  }
  function ligarDash(raiz) {
    $$('[data-blp]', raiz).forEach((b) => (b.onclick = () => {
      periodo = b.dataset.blp;
      raiz.innerHTML = conteudo();
      ligarDash(raiz);
    }));
    // 🤝 cobrar ou perdoar uma dívida de honra: o back decide o desfecho
    $$('[data-blr]', raiz).forEach((b) => (b.onclick = () => {
      const id = isNaN(+b.dataset.id) ? b.dataset.id : +b.dataset.id;
      const r = api('BALANCO', b.dataset.blr === 'cobrar' ? 'cobrar' : 'perdoar', id);
      if (typeof r === 'string' && r) { add(r); toast(r); }
      save();
      const sh = raiz.closest('.sheet'), topo = sh ? sh.scrollTop : 0;
      if (V && V.morto) { fecharModal(); return; }
      raiz.innerHTML = conteudo();
      ligarDash(raiz);
      if (sh) sh.scrollTop = topo;
    }));
    ligarGraficos(raiz);
  }

  // fecha a folha do dashboard como o botão Fechar faria
  function fecharModal() { const b = $('#modal [data-o="0"]'); if (b) b.click(); }
  function abrir() {
    if (!V || V.morto || modalAberto) return;
    modal({ titulo: '📊 Dashboard financeiro', html: `<div class="bl-dash" data-sec="financas">${conteudo()}</div>`, opcoes: [{ t: 'Fechar' }], classe: 'bl-folha ovl2-folha fin' });
    const raiz = $('#modal .bl-dash');
    if (raiz) ligarDash(raiz);
  }

  B.cartao = () => { try { return cartao(); } catch (e) { console.warn('[balanco-ui]', e); return ''; } };
  B.abrir = abrir;

  MODULOS.push({
    id: 'balanco-ui',
    ligar() {
      $$('[data-bl="abrir"]').forEach((b) => (b.onclick = abrir));
      // tocar no saldo (ou na renda) do HUD abre o dashboard
      const d = $('#hDin'), box = d && d.parentElement;
      if (box && !box.dataset.bl) {
        box.dataset.bl = '1';
        box.classList.add('bl-hud');
        box.setAttribute('role', 'button'); box.setAttribute('tabindex', '0');
        box.setAttribute('aria-label', 'Abrir dashboard financeiro');
        box.onclick = abrir;
        box.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrir(); } };
      }
    },
  });
})();
