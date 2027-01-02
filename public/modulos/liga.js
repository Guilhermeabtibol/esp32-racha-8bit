// =====================================================================
//  Módulo: liga (G5 · Liga do Bairro, semanal e offline)
//  Toda semana (ISO, segunda a domingo, relógio do aparelho) o jogador
//  disputa uma chave de 20 contra 19 rivais fictícios, gerados de forma
//  determinística pela semana + divisão + uma semente do aparelho.
//  Os rivais "jogam" ao longo da semana: a pontuação deles cresce com o
//  tempo real (sem sorteio na tela). No fim da semana: os 3 primeiros
//  sobem de divisão, os 4 últimos descem, e as melhores posições ganham
//  baús (selos, um pouco de dinheiro ou felicidade via PRESENTE.dar).
//
//  Pontos da semana (hook 'ano', só vidas normais: Modo Deus e Vida do
//  Dia não pontuam):
//    +5 por ano vivido · momentos novos do DESTINO: peso × 4 ·
//    meta da década cumprida: +25 · patrimônio que cresceu no ano: até +15 (log)
//
//  Estado: S.liga = { semente, semana: 'AAAA-Wss', div: 0..5, pts, stats: { anos, momentos, metas, ganho },
//                     hist: [{ semana, div, pos, pts, res: 'subiu'|'desceu'|'ficou' }], baus: [{ id, tipo, semana }],
//                     aviso: texto do último fechamento ainda não visto }
//          V.ligaVida = { vistos: [hashes de momentos], metas: n, pAnt }
//
//  API globalThis.LIGA:
//    agora: null | () => Date          (testes)
//    DIVS → [{ id, ic, nome }]
//    semanaAtual() → 'AAAA-Wss'
//    checar() → fecha a semana se ela mudou (chamado ao abrir e a cada ano)
//    minha() → { div, pos, pts, semana, faltam: { subir, cair } } | null
//    tabela() → [{ pos, nome, ic, pts, voce: bool, zona: 'sobe'|'desce'|'' }]
//    pontuaVida() → bool   (a vida atual conta?)
//    baus() → [{ id, tipo, nome, ic }] · abrirBau(id) → texto | null
//    historico() → [...] · resumo() → texto para o "enquanto você esteve fora"
//    render*(): renderSecao(), renderTabela(), renderBaus()
// =====================================================================
'use strict';
(function () {
  const N = 20, SOBE = 3, DESCE = 4;
  const DIVS = [
    { id: 'calcada', ic: '🧱', nome: 'Calçada', base: 120 },
    { id: 'varanda', ic: '🪴', nome: 'Varanda', base: 260 },
    { id: 'quintal', ic: '🌳', nome: 'Quintal', base: 480 },
    { id: 'sobrado', ic: '🏘️', nome: 'Sobrado', base: 800 },
    { id: 'cobertura', ic: '🏙️', nome: 'Cobertura', base: 1300 },
    { id: 'ilha', ic: '🏝️', nome: 'Ilha Particular', base: 2100 },
  ];
  const BAUS = {
    ouro: { ic: '🥇', nome: 'Baú de ouro', din: [3000, 6000], feliz: [3, 5], selo: 1 },
    prata: { ic: '🥈', nome: 'Baú de prata', din: [1500, 3000], feliz: [2, 3], selo: 0.4 },
    bronze: { ic: '🥉', nome: 'Baú de bronze', din: [500, 1500], feliz: [1, 2], selo: 0.15 },
  };
  const bauPorPos = (pos) => (pos === 1 ? 'ouro' : pos <= 5 ? 'prata' : pos <= 10 ? 'bronze' : null);

  // ---------- PRNG próprio (não mexe no Math.random: a Vida do Dia depende dele)
  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry32(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- semana ISO (fuso do aparelho)
  const agora = () => (globalThis.LIGA && typeof LIGA.agora === 'function' ? LIGA.agora() : new Date());
  function semanaDe(d) {
    const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + 3);          // quinta-feira da semana
    const ano = t.getFullYear(), jan4 = new Date(ano, 0, 4);
    const n = 1 + Math.round(((t - jan4) / 864e5 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
    return `${ano}-W${String(n).padStart(2, '0')}`;
  }
  const semanaAtual = () => semanaDe(agora());
  // fração da semana que já passou (0..1), de segunda 00:00 a domingo 24:00
  function fracSemana() {
    const d = agora(), ini = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    ini.setDate(ini.getDate() - ((ini.getDay() + 6) % 7));
    return Math.max(0.02, Math.min(1, (d - ini) / (7 * 864e5)));
  }

  // ---------- estado
  function est() {
    if (!S.liga || typeof S.liga !== 'object') S.liga = {};
    const l = S.liga;
    if (typeof l.semente !== 'number') l.semente = hash(`${Date.now()}:${typeof performance !== 'undefined' && performance.now ? performance.now() : 0}`);   // uma vez por aparelho (sem Math.random: não mexe na Vida do Dia)
    if (typeof l.semana !== 'string') l.semana = semanaAtual();
    if (!(l.div >= 0 && l.div < DIVS.length)) l.div = 0;
    if (!(l.pts >= 0)) l.pts = 0;
    if (!l.stats || typeof l.stats !== 'object') l.stats = { anos: 0, momentos: 0, metas: 0, ganho: 0 };
    if (!Array.isArray(l.hist)) l.hist = [];
    if (!Array.isArray(l.baus)) l.baus = [];
    return l;
  }
  const pontuaVida = () => !!(V && !V.morto && !V.deus && !V.diaria);

  // ---------- rivais
  function rivais(semana, div) {
    const l = est(), r = mulberry32(hash(`liga:${l.semente}:${semana}:${div}`));
    const M = typeof NOMES_M !== 'undefined' ? NOMES_M : ['João', 'Pedro', 'Lucas'];
    const F = typeof NOMES_F !== 'undefined' ? NOMES_F : ['Maria', 'Ana', 'Julia'];
    const SB = typeof SOBRENOMES !== 'undefined' ? SOBRENOMES : ['Silva', 'Souza'];
    const ICS = ['🧑', '👩', '👨', '🧔', '👱', '👩‍🦱', '👨‍🦰', '👵', '👴', '🧑‍🦳'];
    const base = DIVS[div].base, out = [];
    for (let i = 0; i < N - 1; i++) {
      const f = r() < 0.5;
      const nome = `${(f ? F : M)[Math.floor(r() * (f ? F : M).length)]} ${SB[Math.floor(r() * SB.length)][0]}.`;
      // alvo da semana: a maioria perto da base, alguns muito ativos, alguns quase parados
      const x = r();
      const alvo = Math.round(base * (x < 0.15 ? 0.1 + r() * 0.3 : x > 0.85 ? 1.6 + r() * 1.2 : 0.5 + r() * 1.1));
      out.push({ nome, ic: ICS[Math.floor(r() * ICS.length)], alvo, ritmo: 0.6 + r() * 0.9 });
    }
    return out;
  }
  const ptsRival = (rv, f) => Math.round(rv.alvo * Math.pow(f, rv.ritmo));

  function tabelaDe(semana, div, meusPts, f) {
    const c = globalThis.PRESENTE && PRESENTE.estado ? PRESENTE.estado().selo : null;
    const linhas = rivais(semana, div).map((rv) => ({ nome: rv.nome, ic: rv.ic, pts: ptsRival(rv, f), voce: false }));
    linhas.push({ nome: 'Você', ic: c ? c.ic : '⭐', pts: meusPts, voce: true });
    // empate: você fica na frente (jogou de verdade)
    linhas.sort((a, b) => b.pts - a.pts || (b.voce ? 1 : 0) - (a.voce ? 1 : 0));
    return linhas.map((x, i) => ({ ...x, pos: i + 1,
      zona: i < SOBE && div < DIVS.length - 1 ? 'sobe' : i >= N - DESCE && div > 0 ? 'desce' : '' }));
  }
  function tabela() { const l = est(); return tabelaDe(l.semana, l.div, l.pts, fracSemana()); }

  // ---------- fechamento da semana
  function fechar() {
    const l = est();
    const t = tabelaDe(l.semana, l.div, l.pts, 1), eu = t.find((x) => x.voce);
    let res = 'ficou', aviso;
    const d0 = DIVS[l.div];
    if (l.pts <= 0) {
      aviso = `A semana ${l.semana.slice(-2)} da liga fechou sem você jogar: você continua na ${d0.nome}.`;
    } else {
      if (eu.zona === 'sobe') { l.div++; res = 'subiu'; } else if (eu.zona === 'desce') { l.div--; res = 'desceu'; }
      const tipo = bauPorPos(eu.pos);
      if (tipo) l.baus.push({ id: `${l.semana}:${tipo}`, tipo, semana: l.semana, div: DIVS.indexOf(d0) });
      const d1 = DIVS[l.div];
      aviso = `A semana da liga fechou: você ficou em ${eu.pos}º na ${d0.nome}` +
        (res === 'subiu' ? ` e subiu para ${d1.ic} ${d1.nome}!` : res === 'desceu' ? ` e caiu para ${d1.ic} ${d1.nome}.` : '.') +
        (tipo ? ` Ganhou um ${BAUS[tipo].nome.toLowerCase()}.` : '');
    }
    l.hist.unshift({ semana: l.semana, div: DIVS.indexOf(d0), pos: eu.pos, pts: l.pts, res });
    l.hist = l.hist.slice(0, 12);
    l.baus = l.baus.slice(-6);
    l.aviso = aviso;
    l.semana = semanaAtual(); l.pts = 0; l.stats = { anos: 0, momentos: 0, metas: 0, ganho: 0 };
  }
  // fecha se a semana mudou. Relógio voltando para trás: mantém a semana guardada.
  function checar() {
    const l = est(), s = semanaAtual();
    if (s > l.semana) { fechar(); return true; }
    return false;
  }

  // ---------- pontos do ano
  function vida() {
    if (!V.ligaVida || typeof V.ligaVida !== 'object') {
      // começa a contar daqui: o que a vida já tinha (save antigo, herdeiro) não vira ponto
      V.ligaVida = { vistos: globalThis.DESTINO && DESTINO.momentos ? DESTINO.momentos().map((m) => hash(`${m.idade}|${m.tipo}|${m.texto}`)) : [], metas: null, pAnt: null };
    }
    if (!Array.isArray(V.ligaVida.vistos)) V.ligaVida.vistos = [];
    return V.ligaVida;
  }
  function pontuarAno() {
    if (!pontuaVida()) return;
    checar();
    const l = est(), lv = vida();
    let p = 5;
    l.stats.anos++;
    // momentos novos
    if (globalThis.DESTINO && DESTINO.momentos) {
      const vis = new Set(lv.vistos);
      for (const m of DESTINO.momentos()) {
        const k = hash(`${m.idade}|${m.tipo}|${m.texto}`);
        if (vis.has(k)) continue;
        vis.add(k); lv.vistos.push(k);
        p += Math.max(1, Math.min(6, Math.round(m.peso || 1))) * 4; l.stats.momentos++;
      }
      if (lv.vistos.length > 300) lv.vistos = lv.vistos.slice(-300);
    }
    // metas da década cumpridas
    if (globalThis.DESTINO && DESTINO.metas) {
      const ok = DESTINO.metas().filter((m) => m.res === 'ok').length;
      if (lv.metas === null) lv.metas = ok;
      if (ok > lv.metas) { p += 25 * (ok - lv.metas); l.stats.metas += ok - lv.metas; lv.metas = ok; }
    }
    // patrimônio que cresceu
    const pat = typeof patrimonio === 'function' ? patrimonio() : V.dinheiro;
    if (typeof lv.pAnt === 'number' && pat > lv.pAnt) {
      const g = pat - lv.pAnt;
      p += Math.min(15, Math.round(Math.log10(g + 1) * 2));
      l.stats.ganho += g;
    }
    lv.pAnt = pat;
    l.pts += p;
  }

  // ---------- baús
  function abrirBau(id) {
    const l = est(), i = l.baus.findIndex((b) => b.id === id);
    if (i < 0) return null;
    const b = l.baus[i], B = BAUS[b.tipo];
    const r = mulberry32(hash(`bau:${l.semente}:${b.id}`));   // conteúdo fixo: abrir de novo não muda nada
    const escala = 1 + 0.15 * (b.div || 0);
    const rec = { din: Math.round((B.din[0] + r() * (B.din[1] - B.din[0])) * escala / 50) * 50, feliz: B.feliz[0] + Math.floor(r() * (B.feliz[1] - B.feliz[0] + 1)), selo: null };
    if (r() < B.selo && globalThis.PRESENTE) {
      const meus = PRESENTE.selosMeus().map((s) => s.id), falta = PRESENTE.SELOS.filter((s) => !meus.includes(s.id));
      if (falta.length) rec.selo = falta[Math.floor(r() * falta.length)].id;
    }
    l.baus.splice(i, 1);
    const t = globalThis.PRESENTE ? PRESENTE.dar(rec, `${B.ic} ${B.nome}`) : '';
    if (typeof save === 'function') save();
    return `${B.ic} ${B.nome}: ${t || 'vazio'}`;
  }

  function minha() {
    const l = est();
    const t = tabela(), eu = t.find((x) => x.voce);
    const alvoSobe = t[SOBE - 1], alvoCai = t[N - DESCE];
    return { div: DIVS[l.div], pos: eu.pos, pts: l.pts, semana: l.semana, stats: { ...l.stats },
      faltam: { subir: l.div < DIVS.length - 1 && eu.pos > SOBE ? Math.max(1, alvoSobe.pts - l.pts + 1) : 0,
        cair: l.div > 0 && eu.pos >= N - DESCE + 1 ? Math.max(1, alvoCai.pts - l.pts + 1) : 0 } };
  }
  function resumo() {
    const l = est();
    if (l.aviso) { const a = l.aviso; l.aviso = null; return a + (l.baus.length ? ` Baús para abrir: ${l.baus.length}.` : ''); }
    if (!l.pts) return null;
    const m = minha();
    return `Liga: você está em ${m.pos}º na ${m.div.nome} com ${m.pts} pontos.`;
  }

  // =====================================================================
  //  INTERFACE (HTML isolado: troque estas funções no redesenho)
  // =====================================================================
  function renderTabela() {
    const t = tabela(), eu = t.find((x) => x.voce);
    // mostra o topo, a vizinhança do jogador e o fim (sem rolar 20 linhas)
    const mostrar = new Set([0, 1, 2, eu.pos - 2, eu.pos - 1, eu.pos, N - DESCE, N - 1]);
    let antes = -1;
    return `<div class="ov-lista lg-tabela">${t.map((x, i) => {
      if (!mostrar.has(i)) return '';
      const gap = antes >= 0 && i - antes > 1 ? '<div class="mini center">⋯</div>' : '';
      antes = i;
      const z = x.zona === 'sobe' ? ' ⬆️' : x.zona === 'desce' ? ' ⬇️' : '';
      return `${gap}<div class="ov-item lg-linha${x.voce ? ' sel' : ''}"><div class="i-c"><b>${x.pos}º ${x.ic} ${esc(x.nome)}${x.voce ? ' · você' : ''}${z}</b></div><b class="i-fim">${x.pts} pts</b></div>`;
    }).join('')}</div>`;
  }
  function renderBaus() {
    const l = est();
    if (!l.baus.length) return '';
    return `<p class="mini">Baús ganhos:</p><div class="ov-lista">${l.baus.map((b) => `<div class="ov-item"><span class="i-av" aria-hidden="true">${BAUS[b.tipo].ic}</span><div class="i-c"><b>${BAUS[b.tipo].nome}</b><span>semana ${esc(b.semana.slice(-2))}</span></div>
      <button class="i-bt" data-lg-bau="${esc(b.id)}">Abrir</button></div>`).join('')}</div>`;
  }
  function renderSecao() {
    checar();
    const m = minha(), l = est();
    const vale = pontuaVida() ? '' : `<p class="mini">${V && V.deus ? 'Vidas no Modo Deus' : V && V.diaria ? 'A Vida do Dia' : 'Sem vida em andamento:'} não pontua${V && (V.deus || V.diaria) ? 'm' : ''} na liga.</p>`;
    const fim = (() => { const f = fracSemana(); const d = Math.ceil(7 * (1 - f)); return d <= 1 ? 'fecha hoje à meia-noite' : `fecha em ${d} dias`; })();
    return `<section class="ov-card ovl2-card lg-card"><h3 class="ovl2-t">🏆 Liga do Bairro</h3>
      <div class="row-between"><b>${m.div.ic} ${m.div.nome}</b><span class="mini">semana ${esc(m.semana.slice(-2))} · ${fim}</span></div>
      <p class="mini">Você: ${m.pos}º com ${m.pts} pontos${m.faltam.subir ? ` · faltam ${m.faltam.subir} para subir` : ''}${m.faltam.cair ? ` · ${m.faltam.cair} para sair da zona de queda` : ''}.
        Esta semana: ${m.stats.anos} anos vividos, ${m.stats.momentos} momentos, ${m.stats.metas} metas.</p>
      ${vale}
      ${renderTabela()}
      ${renderBaus()}
      <details><summary class="mini">Como pontuar</summary><p class="mini">+5 por ano vivido, momentos marcantes valem mais (peso × 4), meta da década cumprida +25 e até +15 quando o patrimônio cresce no ano.
        Os ${SOBE} primeiros sobem, os ${DESCE} últimos descem. 1º ganha baú de ouro, 2º a 5º prata, 6º a 10º bronze.</p>
        ${l.hist.length ? `<p class="mini">Últimas semanas: ${l.hist.slice(0, 5).map((h) => `${DIVS[h.div].ic} ${h.pos}º`).join(' · ')}</p>` : ''}</details>
    </section>`;
  }

  // cartão da grade do Início (L1): divisão e posição; toque abre a tela social
  function renderCartao() {
    if (!V || V.morto || !globalThis.OVUI) return '';
    const m = minha();
    if (!m) return '';
    return OVUI.cartao({ ic: m.div.ic, tit: 'Liga', sub: `${esc(m.div.nome)} · ${m.pos}º lugar`, val: `${m.pts} pts`, sec: 'inicio', attrs: 'data-pr="social"', rot: `Liga: ${m.div.nome}, ${m.pos}º lugar com ${m.pts} pontos` });
  }

  globalThis.LIGA = {
    renderCartao, agora: null, DIVS, BAUS, semanaAtual, semanaDe, checar, fechar, minha, tabela, pontuaVida, resumo,
    baus: () => est().baus.map((b) => ({ id: b.id, tipo: b.tipo, ...BAUS[b.tipo] })), abrirBau,
    historico: () => est().hist.slice(), rivais, renderSecao, renderTabela, renderBaus,
  };

  MODULOS.push({
    id: 'liga',
    init() { est(); },
    migrar() { if (V && V.ligaVida && !Array.isArray(V.ligaVida.vistos)) V.ligaVida.vistos = []; },
    ano() { try { pontuarAno(); } catch (e) { console.error('liga.ano', e); } },
    // herdeiro e vida nova começam a contar do zero (sem pontos pelos momentos da vida anterior)
    nascer() { V.ligaVida = null; },
    herdar() { V.ligaVida = null; },
    ligar() {
      $$('[data-lg-bau]').forEach((b) => (b.onclick = () => { const t = abrirBau(b.dataset.lgBau); if (t) toast(t); render(); }));
    },
  });
})();
