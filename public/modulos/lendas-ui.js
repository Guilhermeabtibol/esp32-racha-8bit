// =====================================================================
//  Módulo: lendas (interface) · Fase 3
//  Só desenha. As regras ficam nos módulos de back:
//    E9  ORIGENS   → cartas de origem na tela Nova vida
//    E8  DINASTIA  → card da família (Pessoas), carta para o herdeiro (morte)
//    💡3 PROMESSAS → bloco "🤞 Promessas" na aba Vida
//    💡5 REDENCAO  → card "🌱 Volta por cima" na aba Vida
//    💡2 MUNDO     → faixa da era + folha de manchetes; linhas "📰" no diário
//    💡6 cenas     → .sheet.cena (m.cena) e .sheet.carta
//    💡8 S.lendas  → tela 🏛️ Mural de Lendas (telas.lendas, tab = 'lendas')
//    Fase 4: linhas do painel Agora (itensAgora), cenas crise/liberdade/
//    historia/capa/leao/testamento (classe na folha), e no Mural
//    "🌍 Você na História" (HISTORIA/MUNDO.feitos) e obras e fundações.
//  Tudo tolerante: back ausente, null ou com erro = a parte não aparece.
//  destino-ui.js monta estes blocos dentro de topoNova, topoVida e da
//  tela de morte (globalThis.__lendasUI); aqui ficam secao('pessoas'),
//  secao('ajustes'), telas.lendas e as decorações de modal.
// =====================================================================
'use strict';
(function () {
  function tente(fn, padrao) {
    try { const r = fn(); return r === undefined || r === null ? padrao : r; } catch (e) { console.warn('[lendas-ui]', e); return padrao; }
  }
  // chama globalThis[obj][metodo](...args) sem quebrar se não existir
  const back = (obj, metodo, ...args) => tente(() => {
    const o = globalThis[obj];
    return o && typeof o[metodo] === 'function' ? o[metodo](...args) : null;
  }, null);
  const lista = (x) => (Array.isArray(x) ? x : []);
  const num = (x, p = 0) => (typeof x === 'number' && isFinite(x) ? x : p);
  const pct = (x) => Math.max(0, Math.min(100, Math.round(num(x))));
  const txt = (x) => (x === undefined || x === null ? '' : String(x));
  const idDe = (x) => (x && typeof x === 'object' ? txt(x.id) : txt(x));
  const anosTxt = (n) => `${n} ${n === 1 ? 'ano' : 'anos'}`;
  const fc = (x) => (typeof fmtCurto === 'function' ? fmtCurto(x) : String(Math.round(x)));
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  // =====================================================================
  //  E9 · cartas de origem (tela Nova vida)
  // =====================================================================
  let origemLocal = '';   // espelho da escolha, caso o back não exponha .escolhida
  // ✨ Modo Deus (deus-ui.js): "usar origens bloqueadas" deixa as cartas trancadas livres
  const cfgDeus = () => tente(() => (globalThis.DEUS && DEUS.nascerConfig && typeof DEUS.nascerConfig === 'object' ? DEUS.nascerConfig : null), null);
  const deusLivre = () => { const c = cfgDeus(); return !!(c && c.ativo && c.origemLivre); };
  function origens() {
    return lista(back('ORIGENS', 'lista')).filter((o) => o && typeof o === 'object' && o.id !== undefined && o.id !== null);
  }
  function origemEscolhida() {
    const o = globalThis.ORIGENS;
    const e = o ? tente(() => (typeof o.escolhida === 'function' ? o.escolhida() : o.escolhida), null) : null;
    return e !== null && e !== '' ? idDe(e) : origemLocal;
  }
  function cartaOrigem(o, sel) {
    const livre = !!o.bloqueada && deusLivre();
    const id = txt(o.id), tranc = !!o.bloqueada && !livre, esc_ = sel === id && !tranc;
    const ef = lista(o.efeitos).map(txt).filter(Boolean).slice(0, 3);
    return `<button class="og-carta${esc_ ? ' sel' : ''}${tranc ? ' trancada' : ''}${livre ? ' dz-livre' : ''}" data-og="${esc(id)}" aria-pressed="${esc_}"
        aria-label="${esc(txt(o.nome))}${tranc ? ', bloqueada' : livre ? ', liberada pelo Modo Deus' : ''}${esc_ ? ', escolhida' : ''}">
      <span class="og-selo" aria-hidden="true">${tranc ? '🔒' : esc_ ? '✓' : livre ? '✨' : '✓'}</span>
      <span class="og-ic" aria-hidden="true">${esc(txt(o.icone) || '🃏')}</span>
      <b class="og-nome">${esc(txt(o.nome) || 'Origem')}</b>
      ${o.desc ? `<span class="og-desc">${esc(txt(o.desc))}</span>` : ''}
      ${tranc ? `<span class="og-como">🔒 ${esc(txt(o.comoDesbloquear) || 'Ainda bloqueada')}</span>`
        : ef.length ? `<span class="og-ef">${ef.map((t) => `<i>${esc(t)}</i>`).join('')}</span>` : ''}
    </button>`;
  }
  function rotuloEscolha(ls, sel) {
    const o = ls.find((x) => txt(x.id) === sel && (!x.bloqueada || deusLivre()));
    return o ? `Você vai nascer como <b>${esc(txt(o.icone))} ${esc(txt(o.nome))}</b>.` : 'Toque numa carta para escolher de onde você vem.';
  }
  function blocoOrigens() {
    const ls = origens();
    if (!ls.length) return '';
    const sel = origemEscolhida();
    const livres = ls.filter((o) => !o.bloqueada || deusLivre()).length;
    return `<section class="og-sec" aria-label="Cartas de origem">
      <div class="og-cab"><h3 class="ov-h">🃏 De onde você vem</h3><span class="mini">${livres}/${ls.length} liberadas</span></div>
      <div class="og-trilho" role="group" aria-label="Escolha uma origem">${ls.map((o) => cartaOrigem(o, sel)).join('')}</div>
      <p class="og-escolha mini" aria-live="polite">${rotuloEscolha(ls, sel)}</p>
    </section>`;
  }
  function escolherOrigem(id, botao) {
    const ls = origens();
    const o = ls.find((x) => txt(x.id) === id);
    if (!o) return;
    const livre = deusLivre();
    if (o.bloqueada && !livre) { toast(`🔒 ${txt(o.comoDesbloquear) || 'Esta origem ainda está bloqueada.'}`); return; }
    const ja = origemEscolhida() === id;
    const novo = ja ? '' : id;           // tocar de novo na escolhida desmarca
    // com origens livres, ORIGENS.escolher aceita as bloqueadas (origens.js)
    tente(() => { if (globalThis.ORIGENS && typeof ORIGENS.escolher === 'function') ORIGENS.escolher(novo || null); }, null);
    origemLocal = novo;
    // atualiza no lugar: render() sortearia outro nome na tela Nova vida
    const sec = botao.closest('.og-sec');
    if (!sec) return;
    const sel = origemEscolhida();
    sec.querySelectorAll('.og-carta').forEach((b) => {
      const on = b.dataset.og === sel && !b.classList.contains('trancada');
      b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on));
      const sl = b.querySelector('.og-selo');
      if (sl && b.classList.contains('dz-livre')) sl.textContent = on ? '✓' : '✨';
    });
    const p = sec.querySelector('.og-escolha');
    if (p) p.innerHTML = rotuloEscolha(ls, sel);
  }
  // garante a escolha no back logo antes de nascer (se ela se perdeu)
  function confirmarOrigemAntesDeNascer() {
    if (!origemLocal || !globalThis.ORIGENS) return;
    const o = globalThis.ORIGENS;
    const atual = tente(() => idDe(typeof o.escolhida === 'function' ? o.escolhida() : o.escolhida), '');
    if (atual !== origemLocal) tente(() => o.escolher(origemLocal), null);
  }

  // =====================================================================
  //  E8 · dinastia
  // =====================================================================
  function dinastia() {
    const i = back('DINASTIA', 'info');
    return i && typeof i === 'object' && (i.sobrenome || num(i.geracoes)) ? i : null;
  }
  const classeRep = (r) => (r >= 70 ? 'alta' : r >= 40 ? 'media' : 'baixa');
  const quando = (x) => (typeof x === 'number' ? (x > 200 ? `desde ${x}` : `há ${plural(x, 'geração', 'gerações')}`) : x ? `desde ${txt(x)}` : '');
  const inicial = (s) => (txt(s).trim()[0] || '?').toUpperCase();

  function metasDinastia(ms) {
    const xs = lista(ms).filter((m) => m && m.nome);
    if (!xs.length) return '';
    const feitas = xs.filter((m) => m.feito).length;
    const ord = xs.slice().sort((a, b) => (b.feito ? 1 : 0) - (a.feito ? 1 : 0) || num(b.pct) - num(a.pct));
    return `<details class="dn-metas"><summary><b>🎯 Metas da dinastia</b><span class="mini">${feitas}/${xs.length}</span></summary>
      <ul>${ord.map((m) => {
        const p = m.feito ? 100 : pct(m.pct);
        return `<li class="dn-meta${m.feito ? ' feito' : ''}"><span class="dn-m-ic" aria-hidden="true">${m.feito ? '✓' : esc(txt(m.icone) || '🎯')}</span>
          <div class="grow"><b>${esc(txt(m.nome))}</b>${m.desc ? `<span class="mini">${esc(txt(m.desc))}</span>` : ''}
            ${m.feito ? '' : `<span class="dv-barra" aria-hidden="true"><i style="width:${p}%"></i></span>`}</div>
          <em>${m.feito ? 'Feito' : `${p}%`}</em></li>`;
      }).join('')}</ul></details>`;
  }
  function cardDinastia() {
    const i = dinastia();
    if (!i) return '';
    const rep = pct(i.reputacao), ger = Math.max(1, Math.round(num(i.geracoes, 1)));
    const temNota = typeof i.notaDinastia === 'number' && isFinite(i.notaDinastia);
    const casa = i.casa && typeof i.casa === 'object' && i.casa.nome ? txt(i.casa.nome) : '';
    const rixa = i.rixa && typeof i.rixa === 'object' && i.rixa.familia ? i.rixa : null;
    return `<section class="dn-sec ovl2-anexo"><div class="ov-card dn-card">
      <div class="dn-topo"><span class="dn-brasao" aria-hidden="true"><span>${esc(inicial(i.sobrenome))}</span></span>
        <div class="grow"><span class="mini">🏰 Dinastia</span><b>Família ${esc(txt(i.sobrenome))}</b></div>
        ${temNota ? `<span class="dn-nota" aria-label="Nota da dinastia: ${Math.round(i.notaDinastia)}"><b>${Math.round(i.notaDinastia)}</b><small>nota</small></span>` : ''}</div>
      <div class="dn-rep ${classeRep(rep)}" role="group" aria-label="Reputação do sobrenome: ${esc(txt(i.rotuloReputacao))} (${rep} de 100)">
        <span class="dn-rep-t"><span class="mini">Reputação do sobrenome</span><b>${esc(txt(i.rotuloReputacao) || '—')}</b><em>${rep}</em></span>
        <span class="dv-barra" aria-hidden="true"><i style="width:${rep}%"></i></span></div>
      <div class="dn-chips"><span class="chip-t">🌳 ${ger}ª geração</span>
        <span class="chip-t${casa ? '' : ' dn-sem'}">🏡 ${casa ? esc(casa) : 'Sem casa da família'}</span></div>
      ${rixa ? `<p class="dn-rixa">⚔️ Rixa com a família <b>${esc(txt(rixa.familia))}</b>${rixa.desde ? ` · ${esc(quando(rixa.desde))}` : ''}</p>` : ''}
      ${metasDinastia(i.metas)}
    </div></section>`;
  }

  // ---------- carta para quem continua (tela de morte)
  let cartaLocal = { chave: '', id: '' };
  const chaveVida = () => (V ? `${V.nome}|${V.sobrenome}|${V.anoNasc}|${V.idade}` : '');
  function cartaPendenteId() {
    const p = back('DINASTIA', 'cartaPendente');
    if (p && (typeof p === 'object' || typeof p === 'string' || typeof p === 'number')) return idDe(p);
    return cartaLocal.chave === chaveVida() ? cartaLocal.id : '';
  }
  function blocoCarta() {
    if (!V || !V.morto) return '';
    const herdeiros = lista(V.pessoas).filter((p) => p.vivo && p.tipo === 'filho');
    const ops = lista(back('DINASTIA', 'cartaOpcoes')).filter((o) => o && o.id !== undefined && o.id !== null).slice(0, 3);
    if (!ops.length || !herdeiros.length) return '';
    const sel = cartaPendenteId();
    const escolhida = ops.find((o) => txt(o.id) === sel);
    return `<section class="ct-sec ov-card ovl2-card" aria-label="Carta para o(a) herdeiro(a)">
      <h3 class="ovl2-t">✉️ Carta para quem continua</h3>
      <p class="mini ct-expl">Escolha uma lição. Ela chega junto com a herança e vira um pequeno empurrão para a próxima geração.</p>
      <div class="ct-ops">${ops.map((o) => {
        const on = txt(o.id) === sel;
        return `<button class="ct-op${on ? ' sel' : ''}" data-ct="${esc(txt(o.id))}" aria-pressed="${on}">
          <span class="ct-ic" aria-hidden="true">${esc(txt(o.icone) || '✉️')}</span>
          <span class="ct-c"><b>${esc(txt(o.titulo) || 'Uma lição')}</b>${o.texto ? `<span>${esc(txt(o.texto))}</span>` : ''}</span>
          <span class="ct-marca" aria-hidden="true">${on ? '✓' : ''}</span></button>`;
      }).join('')}</div>
      <p class="ct-ok${escolhida ? '' : ' hidden'}" role="status">${escolhida ? confirmTxt(escolhida) : ''}</p>
    </section>`;
  }
  const confirmTxt = (o) => `✉️ Carta selada: <b>“${esc(txt(o.titulo))}”</b>. Ela será aberta no começo da próxima vida.`;
  function escolherCarta(id, botao) {
    const ops = lista(back('DINASTIA', 'cartaOpcoes'));
    const o = ops.find((x) => x && txt(x.id) === id);
    if (!o) return;
    tente(() => { if (globalThis.DINASTIA && typeof DINASTIA.escolherCarta === 'function') DINASTIA.escolherCarta(o.id); }, null);
    cartaLocal = { chave: chaveVida(), id };
    if (typeof save === 'function') tente(() => save(), null);
    const sec = botao.closest('.ct-sec');
    if (!sec) return;
    sec.querySelectorAll('.ct-op').forEach((b) => {
      const on = b.dataset.ct === id;
      b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on));
      const mk = b.querySelector('.ct-marca'); if (mk) mk.textContent = on ? '✓' : '';
    });
    const ok = sec.querySelector('.ct-ok');
    if (ok) { ok.innerHTML = confirmTxt(o); ok.classList.remove('hidden'); }
    toast('✉️ Carta selada para quem continua.');
  }
  // nota da dinastia na morte (só com mais de 1 geração)
  function notaDinastiaMorte() {
    const i = dinastia();
    if (!i || num(i.geracoes, 1) < 2) return '';
    const temNota = typeof i.notaDinastia === 'number' && isFinite(i.notaDinastia);
    return `<div class="ov-card dn-morte"><span class="dn-brasao mini-b" aria-hidden="true"><span>${esc(inicial(i.sobrenome))}</span></span>
      <div class="grow"><span class="mini">🏰 Dinastia ${esc(txt(i.sobrenome))} · ${plural(Math.round(num(i.geracoes)), 'geração', 'gerações')}</span>
        <b>${esc(txt(i.rotuloReputacao) || 'Uma família com história')}</b></div>
      ${temNota ? `<span class="dn-nota" aria-label="Nota da dinastia: ${Math.round(i.notaDinastia)}"><b>${Math.round(i.notaDinastia)}</b><small>nota</small></span>` : ''}</div>`;
  }
  function blocoMorte() { return notaDinastiaMorte() + blocoCarta(); }

  // =====================================================================
  //  💡3 promessas · 💡5 volta por cima · 💡2 era do mundo (aba Vida)
  // =====================================================================
  const idadeOuAno = (x, pre) => (typeof x === 'number' && isFinite(x) ? (x > 200 ? `${pre} ${x}` : `${pre} os ${x}`) : txt(x));
  function prazoPromessa(p) {
    if (typeof p === 'number' && isFinite(p)) {
      if (p > 200) return `até ${p}`;
      const falta = V ? p - V.idade : 0;
      return `até os ${p}${falta > 1 ? ` · faltam ${falta} anos` : falta === 1 ? ' · último ano' : ''}`;
    }
    return txt(p);
  }
  const nomeDe = (q) => (q && typeof q === 'object' ? txt(q.nome || q.rotulo) : txt(q));
  function itemPromessa(p) {
    const est = p.estado === 'cumprida' ? 'cumprida' : p.estado === 'quebrada' ? 'quebrada' : 'ativa';
    const a = nomeDe(p.aQuem);
    const det = [a ? `a ${a}` : '', p.desde !== undefined && p.desde !== null ? idadeOuAno(p.desde, 'desde') : '', est === 'ativa' && p.prazo !== undefined && p.prazo !== null ? prazoPromessa(p.prazo) : ''].filter(Boolean).join(' · ');
    const ic = est === 'cumprida' ? '✓' : est === 'quebrada' ? '✗' : txt(p.icone) || '🤞';
    return `<li class="pm-item ${est}"><span class="pm-ic" aria-hidden="true">${esc(ic)}</span>
      <div class="grow"><span class="pm-t">“${esc(txt(p.texto))}”</span>${det ? `<span class="mini">${esc(det)}</span>` : ''}</div>
      ${est !== 'ativa' ? `<span class="pm-est">${est === 'cumprida' ? 'Cumprida' : 'Quebrada'}</span>` : ''}</li>`;
  }
  function blocoPromessas() {
    const ps = lista(back('PROMESSAS', 'lista')).filter((p) => p && typeof p === 'object' && p.texto);
    if (!ps.length) return '';
    const ativas = ps.filter((p) => p.estado !== 'cumprida' && p.estado !== 'quebrada');
    const cump = ps.filter((p) => p.estado === 'cumprida'), queb = ps.filter((p) => p.estado === 'quebrada');
    const velhas = cump.concat(queb);
    const resumo = [cump.length ? `✓ ${cump.length} ${cump.length === 1 ? 'cumprida' : 'cumpridas'}` : '', queb.length ? `✗ ${queb.length} ${queb.length === 1 ? 'quebrada' : 'quebradas'}` : ''].filter(Boolean).join(' · ');
    return `<div class="pm-bloco ov-card" role="group" aria-label="Promessas">
      <div class="pm-cab"><b>🤞 Promessas</b><span class="mini">${ativas.length ? `${ativas.length} de pé` : 'nenhuma de pé'}</span></div>
      ${ativas.length ? `<ul class="pm-lista">${ativas.map(itemPromessa).join('')}</ul>` : ''}
      ${velhas.length ? `<details class="pm-velhas"><summary>${resumo}</summary><ul class="pm-lista">${velhas.map(itemPromessa).join('')}</ul></details>` : ''}
    </div>`;
  }
  function blocoRedencao() {
    const e = back('REDENCAO', 'estado');
    if (!e || typeof e !== 'object' || !e.ativa) return '';
    const ms = lista(e.marcos).filter((m) => m && m.nome);
    let p = e.pct;
    if (typeof p !== 'number' || !isFinite(p)) p = ms.length ? (ms.filter((m) => m.feito).length / ms.length) * 100 : 0;
    p = pct(p);
    return `<div class="rd-card ov-card" role="group" aria-label="Volta por cima: ${p}%">
      <div class="rd-cab"><span class="rd-ic" aria-hidden="true">🌱</span><span class="grow"><b>Volta por cima</b><span class="mini">O fundo do poço também tem saída.</span></span><b class="rd-pct">${p}%</b></div>
      <span class="dv-barra rd-barra" aria-hidden="true"><i style="width:${p}%"></i></span>
      ${ms.length ? `<ul class="rd-marcos">${ms.map((m) => `<li class="${m.feito ? 'feito' : ''}"><i aria-hidden="true">${m.feito ? '✓' : ''}</i>${esc(txt(m.nome))}</li>`).join('')}</ul>` : ''}
    </div>`;
  }
  function era() {
    const e = back('MUNDO', 'eraAtual');
    return e && typeof e === 'object' && e.nome ? e : null;
  }
  const manchetes = () => lista(back('MUNDO', 'manchetes')).filter((m) => m && m.texto);
  function faixaEra() {
    const e = era();
    if (!e) return '';
    const n = manchetes().length;
    return `<button class="mu-faixa" data-mu aria-label="Era atual: ${esc(txt(e.nome))}. Toque para ver as manchetes.">
      <span class="mu-ic" aria-hidden="true">${esc(txt(e.icone) || '🌎')}</span><span class="mu-nome"><span class="mini">Era</span> ${esc(txt(e.nome))}</span>
      ${n ? `<span class="mu-n" aria-hidden="true">📰 ${n}</span>` : ''}<span class="chev" aria-hidden="true">›</span></button>`;
  }
  function abrirMundo() {
    if (modalAberto) return;
    const e = era();
    if (!e) return;
    const ms = manchetes().slice().sort((a, b) => num(b.ano) - num(a.ano));
    modal({
      titulo: `${txt(e.icone) || '🌎'} ${txt(e.nome)}`,
      classe: 'mundo',
      html: `<div class="mu-folha">
        ${e.desde ? `<p class="mini mu-desde">${esc(idadeOuAno(e.desde, 'Desde'))}</p>` : ''}
        ${e.desc ? `<p class="mu-desc">${esc(txt(e.desc))}</p>` : ''}
        <h3>📰 Manchetes da sua vida</h3>
        ${ms.length ? `<ol class="mu-jornal">${ms.map((m) => `<li><span class="mu-ano">${esc(txt(m.ano))}</span><span class="mu-m-ic" aria-hidden="true">${esc(txt(m.icone) || '📰')}</span><p>${esc(txt(m.texto))}</p></li>`).join('')}</ol>`
          : '<p class="muted">Nenhuma manchete marcante ainda. O mundo anda calmo.</p>'}
      </div>`,
      opcoes: [{ t: 'Fechar', f: () => '' }],
    });
  }
  // era do mundo com as últimas manchetes, para a folha "Agora" (lá dentro não dá para abrir outra folha)
  function blocoEra() {
    const e = era();
    if (!e) return '';
    const ms = manchetes().slice().sort((a, b) => num(b.ano) - num(a.ano)).slice(0, 5);
    return `<section class="ov-card ovl2-card mu-bloco"><h3 class="ovl2-t">${esc(txt(e.icone) || '🌎')} Era: ${esc(txt(e.nome))}</h3>
      ${e.desc ? `<p class="mini ovl2-p">${esc(txt(e.desc))}</p>` : ''}
      ${ms.length ? `<ol class="mu-jornal">${ms.map((m) => `<li><span class="mu-ano">${esc(txt(m.ano))}</span><span class="mu-m-ic" aria-hidden="true">${esc(txt(m.icone) || '📰')}</span><p>${esc(txt(m.texto))}</p></li>`).join('')}</ol>` : '<p class="mini ovl2-p">Nenhuma manchete marcante ainda.</p>'}</section>`;
  }
  function blocoVida() {
    if (!V || V.morto) return '';
    return blocoPromessas() + blocoRedencao() + faixaEra();
  }
  // Q1 · linhas curtas para o painel "Agora" recolhido (destino-ui.js monta o painel)
  // formato: { tipo, ic, nome, pct?, det? }
  function prazoCurto(p) {
    if (typeof p === 'number' && isFinite(p)) return p > 200 ? `até ${p}` : `até os ${p}`;
    return txt(p);
  }
  function itensAgora() {
    if (!V || V.morto) return [];
    const out = [];
    const e = back('REDENCAO', 'estado');
    if (e && typeof e === 'object' && e.ativa) {
      const ms = lista(e.marcos).filter((m) => m && m.nome);
      let p = e.pct;
      if (typeof p !== 'number' || !isFinite(p)) p = ms.length ? (ms.filter((m) => m.feito).length / ms.length) * 100 : 0;
      out.push({ tipo: 'redencao', ic: '🌱', nome: 'Volta por cima', pct: pct(p) });
    }
    const ps = lista(back('PROMESSAS', 'lista')).filter((p) => p && typeof p === 'object' && p.texto && p.estado !== 'cumprida' && p.estado !== 'quebrada');
    for (const p of ps) out.push({ tipo: 'promessa', ic: txt(p.icone) || '🤞', nome: `“${txt(p.texto)}”`, det: p.prazo !== undefined && p.prazo !== null ? prazoCurto(p.prazo) : '' });
    const er = era();
    if (er) { const n = manchetes().length; out.push({ tipo: 'era', ic: txt(er.icone) || '🌎', nome: `Era: ${txt(er.nome)}`, det: n ? `📰 ${n}` : '' }); }
    return out;
  }
  // linhas do diário que começam com 📰 ganham cara de manchete
  function marcarManchetes() {
    let feitos = null;
    document.querySelectorAll('#log .ano p:not(.manchete)').forEach((p) => {
      if (!/^\s*📰/.test(p.textContent)) return;
      p.classList.add('manchete');
      // fase 4: manchete que cita um feito do jogador ganha o selo 🌍
      if (feitos === null) feitos = tente(() => feitosHistoria().map((f) => f.manchete).filter((m) => m.length > 8), []);
      if (feitos.some((m) => p.textContent.includes(m))) p.classList.add('historia');
    });
  }

  // =====================================================================
  //  💡6 cenas e carta (modais com classe 'cena' / 'carta')
  // =====================================================================
  const CENAS = {
    casamento: { nome: 'Casamento', icone: '💍', orn: ['💐', '🕊️', '💐'] },
    formatura: { nome: 'Formatura', icone: '🎓', orn: ['📜', '✨', '🎉'] },
    posse: { nome: 'Posse', icone: '🏛️', orn: ['🎖️', '📜', '🎖️'] },
    filho: { nome: 'Nasceu!', icone: '👶', orn: ['🍼', '⭐', '🧸'] },
    nascimento: { nome: 'Nasceu!', icone: '👶', orn: ['🍼', '⭐', '🧸'] },
    eleicao: { nome: 'Eleição', icone: '🗳️', orn: ['📣', '🎉', '📣'] },
    aposentadoria: { nome: 'Aposentadoria', icone: '🌅', orn: ['🪴', '☕', '🎣'] },
    premio: { nome: 'Prêmio', icone: '🏆', orn: ['✨', '🎤', '✨'] },
    show: { nome: 'Show', icone: '🎤', orn: ['🎶', '✨', '🎶'] },
    // fase 4: estas também viram classe da folha (.sheet.crise etc.); o contador
    // da crise, a manchete da História e a capa são montados em fase4-ui.js
    crise: { nome: 'Crise', icone: '📉', orn: [], semPalco: true, classe: 'crise' },
    liberdade: { nome: 'Dia da Liberdade', icone: '🗽', orn: ['🕊️', '☀️', '🏝️'], classe: 'liberdade' },
    historia: { nome: 'Você na História', icone: '🌍', orn: [], semPalco: true, classe: 'historia' },
    capa: { nome: 'Capa de revista', icone: '📰', orn: [], semPalco: true, classe: 'capa' },
    ranking: { nome: 'Capa de revista', icone: '📰', orn: [], semPalco: true, classe: 'capa' },
    leao: { nome: 'Declaração', icone: '🦁', orn: [], semPalco: true, classe: 'leao' },
    testamento: { nome: 'Testamento', icone: '📜', orn: ['🕯️', '✒️', '🕯️'], classe: 'testamento' },
    obra: { nome: 'Inauguração', icone: '🏛️', orn: ['🎀', '✂️', '🎀'] },
    inauguracao: { nome: 'Inauguração', icone: '🏛️', orn: ['🎀', '✂️', '🎀'] },
  };
  function decorarCena(sh, m) {
    if (sh.dataset.cnOk) return;
    sh.dataset.cnOk = '1';
    const c = m && m.cena && typeof m.cena === 'object' ? m.cena : {};
    const tipo = txt(c.tipo).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]/g, '') || 'outro';
    const base = CENAS[tipo] || { nome: 'Grande momento', icone: '✨', orn: ['🎉', '✨', '🎉'] };
    sh.dataset.cena = tipo;
    const ic = txt(c.icone) || (sh.querySelector('.ev-emoji') || {}).textContent || base.icone;
    const h = sh.querySelector('h2');
    if (base.classe) sh.classList.add(base.classe);
    // números da cena (ex.: patrimônio antes e depois da crise) para fase4-ui.js
    const de = c.de !== undefined ? c.de : c.antes, para = c.para !== undefined ? c.para : c.depois;
    if (typeof de === 'number' && isFinite(de)) sh.dataset.de = String(de);
    if (typeof para === 'number' && isFinite(para)) sh.dataset.para = String(para);
    if (base.semPalco) {
      if (h) h.insertAdjacentHTML('beforebegin', `<div class="cn-selo">${esc(base.icone)} ${esc(base.nome)}</div>`);
      if (c.legenda && h) h.insertAdjacentHTML('afterend', `<p class="cn-legenda">${esc(txt(c.legenda))}</p>`);
      return;
    }
    const palco = `<div class="cn-selo">🎬 ${esc(base.nome)}</div>
      <div class="cn-palco" aria-hidden="true"><div class="cn-moldura">
        ${base.orn.map((o, i) => `<span class="cn-orn o${i}">${esc(o)}</span>`).join('')}
        <span class="cn-ic">${esc(ic)}</span></div></div>
      ${c.legenda ? `<p class="cn-legenda">${esc(txt(c.legenda))}</p>` : ''}`;
    if (h) h.insertAdjacentHTML('beforebegin', palco); else sh.insertAdjacentHTML('afterbegin', palco);
  }
  function decorarCarta(sh) {
    if (sh.dataset.ctOk) return;
    sh.dataset.ctOk = '1';
    sh.insertAdjacentHTML('afterbegin', '<div class="ct-lacre" aria-hidden="true"><span>✉️</span></div>');
  }
  function decorar(sh, m) {
    if (!sh) return;
    tente(() => {
      // fase 4: a folha do Leão vem como 'carta' com m.leao; vira .sheet.leao (sem lacre)
      if (m && m.leao && !sh.classList.contains('leao')) sh.classList.add('leao');
      if (sh.classList.contains('cena')) decorarCena(sh, m);
      if (sh.classList.contains('carta') && !sh.classList.contains('leao')) decorarCarta(sh);
    }, null);
  }

  // =====================================================================
  //  💡8 · Mural de Lendas (telas.lendas)
  // =====================================================================
  // chave do recorde → ícone, nome e formato (a ordem importa: "pobre" antes de "fortuna")
  const RECORDES = [
    [/pobre/i, '🪜', 'Mais pobre a chegar ao topo', 'din'],
    [/queda|perd|falen/i, '📉', 'Maior queda', 'din'],
    [/curt/i, '🕯️', 'Vida mais curta', 'anos'],
    [/long|velh|idade|anos/i, '🕰️', 'Vida mais longa', 'anos'],
    [/fortun|rico|patrim|dinheiro|riqueza/i, '💰', 'Maior fortuna', 'din'],
    [/nota|melhor/i, '⭐', 'Maior nota', 'nota'],
    [/filh/i, '👨‍👩‍👧', 'Mais filhos', 'n'],
    [/fama|famos/i, '🌟', 'Mais fama', 'n'],
    [/gera|dinast/i, '🌳', 'Mais gerações', 'n'],
    [/premi|trof/i, '🏆', 'Mais prêmios', 'n'],
    [/casa(m|ou)/i, '💍', 'Mais casamentos', 'n'],
    [/jovem|cedo/i, '⚡', 'Mais jovem no topo', 'anos'],
  ];
  function humano(k) {
    return txt(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
  }
  function valorRecorde(v, formato) {
    if (typeof v !== 'number' || !isFinite(v)) return txt(v);
    if (formato === 'din') return fc(v);
    if (formato === 'anos') return anosTxt(Math.round(v));
    if (formato === 'nota') return `${Math.round(v)}/100`;
    return String(Math.round(v));
  }
  // o back (dinastia.js) já manda o valor formatado em r.texto; o formato por chave é só reserva
  function recordes() {
    const L = S && S.lendas && typeof S.lendas === 'object' ? S.lendas : {};
    const rs = L.recordes && typeof L.recordes === 'object' ? L.recordes : {};
    const out = Object.entries(rs).filter(([, r]) => r && typeof r === 'object' && !r.deus && r.valor !== undefined && r.valor !== null).map(([k, r]) => {
      const m = RECORDES.find(([re]) => re.test(k));
      return { chave: k, icone: txt(r.icone) || (m ? m[1] : '🏅'), rotulo: txt(r.rotulo) || (m ? m[2] : humano(k)), valor: txt(r.texto) || valorRecorde(r.valor, m ? m[3] : 'n'), nome: txt(r.nome), ano: r.ano, titulo: txt(r.titulo) };
    });
    if (out.length) return out;
    // sem S.lendas: monta o básico com o cemitério (vidas no Modo Deus ✨ ficam de fora)
    const cem = lista(S && S.cemiterio).filter((c) => c && typeof c === 'object' && !c.deus);
    if (!cem.length) return [];
    const max = (f) => cem.reduce((m, c) => (typeof f(c) === 'number' && (!m || f(c) > f(m)) ? c : m), null);
    const r = [];
    const lg = max((c) => c.idade), rc = max((c) => c.patrimonio), nt = max((c) => c.nota);
    if (lg) r.push({ chave: 'vidaMaisLonga', icone: '🕰️', rotulo: 'Vida mais longa', valor: anosTxt(lg.idade), nome: txt(lg.nome), ano: lg.morte, titulo: txt(lg.titulo || lg.cargo) });
    if (rc && rc.patrimonio > 0) r.push({ chave: 'maiorFortuna', icone: '💰', rotulo: 'Maior fortuna', valor: fc(rc.patrimonio), nome: txt(rc.nome), ano: rc.morte, titulo: txt(rc.titulo || rc.cargo) });
    if (nt) r.push({ chave: 'maiorNota', icone: '⭐', rotulo: 'Maior nota', valor: `${Math.round(nt.nota)}/100`, nome: txt(nt.nome), ano: nt.morte, titulo: txt(nt.titulo) });
    return r;
  }
  function vidasS() {
    const L = S && S.lendas && typeof S.lendas === 'object' ? S.lendas : {};
    const vs = lista(L.vidasS).filter((v) => v && v.nome && !v.deus);
    if (vs.length) return vs;
    return lista(S && S.cemiterio).filter((c) => c && !c.deus && (c.letra === 'S' || num(c.nota, -1) >= 90))
      .map((c) => ({ nome: c.nome, titulo: c.titulo || c.cargo, nota: c.nota, ano: c.morte, icone: '' }));
  }
  function dinastias() {
    const L = S && S.lendas && typeof S.lendas === 'object' ? S.lendas : {};
    const doBack = lista(L.dinastias).filter((d) => d && d.sobrenome);
    let ds;
    if (doBack.length) ds = doBack.map((d) => ({ id: txt(d.id), sobrenome: txt(d.sobrenome), geracoes: Math.round(num(d.geracoes, 1)), nota: d.nota, rotulo: txt(d.rotulo || d.rotuloReputacao) }));
    else {
      const lin = S && S.linhagem && typeof S.linhagem === 'object' ? S.linhagem : {};
      const fams = (S && S.familias) || {};
      const cem = lista(S && S.cemiterio);
      ds = Object.keys(lin).map((fid) => {
        const gens = lista(lin[fid]);
        if (!gens.length) return null;
        let soma = 0, tem = false;
        for (const g of gens) {
          const c = cem.find((x) => x && !x.deus && x.nome === g.nome && x.nasc === g.nasc && typeof x.nota === 'number');
          if (c) { soma += c.nota; tem = true; }
        }
        const sob = txt(fams[fid] && fams[fid].sobrenome) || txt(gens[0].nome).split(' ').slice(-1)[0];
        return { id: fid, sobrenome: sob, geracoes: Math.max(...gens.map((g) => num(g.geracao, 1))), nota: tem ? Math.round(soma) : null, rotulo: '' };
      }).filter(Boolean);
    }
    // a família da vida atual: os dados vivos do DINASTIA valem mais
    const i = dinastia();
    if (i && V) {
      const fid = V.fam && V.fam.id;
      let d = ds.find((x) => (fid && x.id === fid) || x.sobrenome === txt(i.sobrenome));
      if (!d) { d = { id: fid || '', sobrenome: txt(i.sobrenome), geracoes: 1, nota: null, rotulo: '' }; ds.push(d); }
      d.geracoes = Math.max(d.geracoes, Math.round(num(i.geracoes, 1)));
      if (typeof i.notaDinastia === 'number') d.nota = Math.round(i.notaDinastia);
      d.rotulo = txt(i.rotuloReputacao) || d.rotulo;
      d.atual = !V.morto;
    }
    return ds.sort((a, b) => b.geracoes - a.geracoes || num(b.nota, -1) - num(a.nota, -1));
  }
  // ---------- fase 4 · 🌍 Você na História (HISTORIA.feitos desta vida + MUNDO.feitos do mundo)
  function feitosHistoria() {
    const out = [], vistos = new Set();
    const pega = (xs, voce) => {
      for (const f of lista(xs)) {
        if (!f || typeof f !== 'object' || f.deus || !(f.manchete || f.titulo)) continue;
        const k = `${txt(f.ano)}|${txt(f.manchete || f.titulo)}`;
        if (vistos.has(k)) continue;
        vistos.add(k);
        out.push({ ano: f.ano, ic: txt(f.ic || f.icone) || '📰', titulo: txt(f.titulo), manchete: txt(f.manchete || f.titulo), nome: txt(f.nome || f.quem), voce });
      }
    };
    if (!(V && V.deus)) pega(back('HISTORIA', 'feitos'), true);
    pega(back('MUNDO', 'feitos'), false);
    return out.sort((a, b) => num(b.ano) - num(a.ano));
  }
  function secHistoria() {
    const fs = feitosHistoria();
    if (!fs.length) return '';
    return `<h3 class="ov-h">🌍 Você na História</h3>
      <p class="mini ld-dz-expl">Feitos que entraram nas manchetes do mundo e continuam lá nas vidas seguintes.</p>
      <ol class="hs-jornal ov-card">${fs.slice(0, 30).map((f) => `<li class="${f.voce ? 'voce' : ''}"><span class="mu-ano">${esc(txt(f.ano))}</span><span aria-hidden="true">${esc(f.ic)}</span>
        <div><p>${esc(f.manchete)}</p>${f.nome || (f.titulo && f.titulo !== f.manchete) ? `<small>${esc([f.titulo !== f.manchete ? f.titulo : '', f.nome].filter(Boolean).join(' · '))}</small>` : ''}</div></li>`).join('')}</ol>`;
  }
  // ---------- fase 4 · 🏛️ obras (OBRAS.lista e S.obras[cidade]) e fundações
  function obrasLegado() {
    const out = [], vistos = new Set();
    const pega = (o, cidade) => {
      if (!o || typeof o !== 'object' || o.deus || !o.nome) return;
      const k = `${txt(o.nome)}|${txt(o.cidade || cidade)}`;
      if (vistos.has(k)) return;
      vistos.add(k);
      out.push({ nome: txt(o.nome), ic: txt(o.ic || o.icone) || '🏛️', cidade: txt(o.cidade || cidade), ano: o.ano, pronta: o.inaugurada !== false && (o.inaugurada || num(o.pct, 100) >= 100), fundacao: o.tipo === 'fundacao' || !!o.fundacao, quem: txt(o.dono || o.quem || o.familia || o.de) });
    };
    const so = S && S.obras && typeof S.obras === 'object' ? S.obras : {};
    for (const [cid, xs] of Object.entries(so)) { if (Array.isArray(xs)) xs.forEach((o) => pega(o, cid)); else pega(xs, cid); }
    if (!(V && V.deus)) lista(back('OBRAS', 'lista')).forEach((o) => pega(o, ''));
    const L = S && S.lendas && typeof S.lendas === 'object' ? S.lendas : {};
    lista(L.fundacoes || (S && S.fundacoes)).forEach((f) => pega(Object.assign({ tipo: 'fundacao', ic: '🏛️', inaugurada: true }, f), ''));
    return out;
  }
  function secObras() {
    const os = obrasLegado();
    if (!os.length) return '';
    return `<h3 class="ov-h">🏛️ Obras e fundações</h3><div class="ov-lista ld-obras">${os.slice(0, 30).map((o) => `<div class="ov-item"><span class="i-av" aria-hidden="true">${esc(o.ic)}</span>
      <div class="i-c"><b>${esc(o.nome)}</b><span>${esc([o.fundacao ? 'Fundação' : o.pronta ? 'Inaugurada' : '🏗️ Em obra', o.cidade ? `📍 ${o.cidade}` : '', o.quem, txt(o.ano)].filter(Boolean).join(' · '))}</span></div></div>`).join('')}</div>`;
  }

  function telaLendas() {
    const rs = recordes(), vs = vidasS(), ds = dinastias();
    const nVidas = lista(S && S.cemiterio).length;
    const deuses = lista(S && S.cemiterio).filter((c) => c && c.deus);
    const U = globalThis.OVUI;
    const h3 = (t) => `<h3 class="ov-h">${t}</h3>`;
    const vazio = (t) => `<div class="ov-card ld-vazio"><p class="mini ovl2-p">${t}</p></div>`;
    const vidasDeus = deuses.length ? `${h3('✨ Vidas no Modo Deus')}
      <p class="mini ld-dz-expl">Vividas com poderes: ficam na memória, mas fora dos recordes e da galeria.</p>
      <div class="ov-lista ld-dz">${deuses.slice(0, 20).map((c) => `<div class="ov-item dz-vida"><span class="i-av" aria-hidden="true">✨</span>
        <div class="i-c"><b>${esc(txt(c.nome))}</b><span>${esc([c.nasc && c.morte ? `${c.nasc}–${c.morte}` : '', typeof c.idade === 'number' ? anosTxt(c.idade) : '', txt(c.titulo || c.cargo)].filter(Boolean).join(' · '))}</span></div></div>`).join('')}</div>` : '';
    // destaque: a maior lenda (o recorde de nota, senão o primeiro)
    const top = rs.find((r) => /nota|melhor/i.test(r.chave)) || rs[0];
    const letraTop = vs.length && top && vs.some((v) => v.nome === top.nome) ? 'S' : '';
    const destaque = top ? `<section class="ov-destaque ld-maior" aria-labelledby="ldTop">
      <div class="d-eti">👑 A maior lenda · ${esc(top.rotulo)}</div>
      <div class="ld-m-l">${letraTop ? `<span class="ld-S-grande" aria-label="vida S">S</span>` : `<span class="ld-S-grande" aria-hidden="true">${esc(top.icone)}</span>`}
        <div><h2 id="ldTop">${esc(top.nome || '—')}</h2><p>${esc(top.valor)}${top.titulo ? ` · “${esc(top.titulo)}”` : ''}${top.ano ? ` · ${esc(txt(top.ano))}` : ''}</p></div></div></section>` : '';
    const placas = rs.map((r) => `<div class="ov-cartao ld-placa" role="group" aria-label="${esc(r.rotulo)}: ${esc(r.valor)}, ${esc(r.nome || '—')}">
      <span class="c-ic" aria-hidden="true">${esc(r.icone)}</span><span class="c-sub ld-p-rot">${esc(r.rotulo)}</span><span class="c-tit ld-p-val">${esc(r.valor)}</span>
      <span class="c-sub ld-p-quem">${esc(r.nome || '—')}${r.ano ? ` · ${esc(txt(r.ano))}` : ''}</span></div>`).join('');
    const estatuas = vs.map((v) => `<div class="ld-estatua"><div class="ld-busto" aria-hidden="true"><span>${esc(txt(v.icone) || '🗿')}</span></div>
      <div class="ld-pedestal"><span class="ld-S" aria-hidden="true">S</span><b>${esc(txt(v.nome))}</b>
        ${v.titulo ? `<i>${esc(txt(v.titulo))}</i>` : ''}<span class="mini">${[typeof v.nota === 'number' ? `${Math.round(v.nota)}/100` : '', txt(v.ano)].filter(Boolean).join(' · ')}</span></div></div>`).join('');
    const fams = ds.map((d) => `<div class="ov-item ld-din${d.atual ? ' atual' : ''}"><span class="dn-brasao mini-b" aria-hidden="true"><span>${esc(inicial(d.sobrenome))}</span></span>
      <div class="i-c"><b>Família ${esc(d.sobrenome)}${d.atual ? ' <span class="tag ok">● viva</span>' : ''}</b>
        <span>${plural(d.geracoes, 'geração', 'gerações')}${d.rotulo ? ` · ${esc(d.rotulo)}` : ''}</span>
        <span class="ld-gens" aria-hidden="true">${'<i></i>'.repeat(Math.min(12, Math.max(1, d.geracoes)))}</span></div>
      ${typeof d.nota === 'number' ? `<span class="dn-nota"><b>${d.nota}</b><small>nota</small></span>` : ''}</div>`).join('');
    const hero = U ? U.hero({ sec: 'memoria', cls: 'ld-hero-n', voltar: { attr: 'data-ld-voltar', rot: 'Voltar' }, titulo: '🏛️ Mural de Lendas',
      sub: `${nVidas} ${nVidas === 1 ? 'vida vivida' : 'vidas vividas'} neste aparelho · ${vs.length} ${vs.length === 1 ? 'vida S' : 'vidas S'} · ${ds.length} ${ds.length === 1 ? 'dinastia' : 'dinastias'}` }) : '';
    return `<section class="ld-tela ovl2-tela" data-sec="memoria">${hero}
      <div class="ov-corpo ovl2-corpo">
      ${destaque}
      ${h3('🏅 Recordes')}
      ${placas ? `<div class="ov-grade tres ld-placas">${placas}</div>` : vazio('Nenhum recorde ainda. Viva uma vida inteira e ela entra para a história.')}
      ${h3('🗿 Galeria das vidas S')}
      ${estatuas ? `<div class="ld-galeria">${estatuas}</div>` : vazio('Nenhuma vida S ainda. O primeiro pedestal espera por você.')}
      ${h3('🏰 Dinastias')}
      ${fams ? `<div class="ov-lista ld-dinastias">${fams}</div>` : vazio('Nenhuma família passou de geração ainda. Tenha filhos e continue a história.')}
      ${tente(secHistoria, '')}
      ${tente(secObras, '')}
      ${vidasDeus}
      <button class="ov-bt" data-ld-voltar>‹ Voltar</button>
      </div>
    </section>`;
  }
  let voltaTab = null;
  function abrirLendas() {
    if (modalAberto) return;
    voltaTab = !V || tab === 'nova' ? 'nova' : tab === 'lendas' ? voltaTab : tab;
    tab = 'lendas';
    // render() de app.js força a tela Nova vida sem vida e a de morte com vida acabada:
    // por isso a tela é desenhada direto, como o "Ver o diário" da morte
    const top = document.querySelector('.topbar'), nav = document.querySelector('.tabbar');
    if (top) top.classList.add('hidden');
    if (nav) nav.classList.add('hidden');
    const v = document.getElementById('view');
    if (!v) return;
    v.innerHTML = telaLendas();
    v.scrollTop = 0;
    const b = v.querySelector('[data-ld-voltar]'); if (b) tente(() => b.focus({ preventScroll: true }), null);
  }
  function voltarLendas() {
    tab = voltaTab || (!V ? 'nova' : V.morto ? 'morte' : 'vida');
    voltaTab = null;
    render();
  }
  const temLendas = () => !!(lista(S && S.cemiterio).length || (S && S.lendas && (Object.keys(S.lendas.recordes || {}).length || lista(S.lendas.vidasS).length)));
  const botaoLendas = (cls = '') => {
    if (!temLendas()) return '';
    if (/ld-link/.test(cls)) return `<button class="ov-card ovl2-link ld-abrir ${cls}" data-ld-abrir><span aria-hidden="true">🏛️</span><b>Mural de Lendas</b><span class="chev" aria-hidden="true">›</span></button>`;
    return `<button class="${/ov-bt/.test(cls) ? '' : 'btn '}ld-abrir ${cls}" data-ld-abrir>🏛️ ${/ov-bt/.test(cls) ? 'Lendas' : 'Mural de Lendas'}</button>`;
  };
  // 🏰 cartão compacto para a grade da Família (L1): toque abre a folha da dinastia
  function cartaoDinastia() {
    const i = dinastia();
    if (!i || !globalThis.OVUI) return '';
    const rep = pct(i.reputacao), ger = Math.max(1, Math.round(num(i.geracoes, 1)));
    return OVUI.cartao({ ic: '🏰', tit: 'Dinastia', sub: `Família ${esc(txt(i.sobrenome))} · ${ger}ª geração`, selo: `${rep}`, seloRot: `Reputação ${rep} de 100`, sec: 'familia', attrs: 'data-ld-dinastia' });
  }
  function abrirDinastia() {
    if (modalAberto) return;
    const h = cardDinastia();
    if (h) modal({ titulo: '🏰 Dinastia', html: h, opcoes: [{ t: 'Fechar', f: () => '' }], classe: 'ovl2-folha fam' });
  }


  // =====================================================================
  //  registro
  // =====================================================================
  function aoClicar(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    let b;
    if ((b = t.closest('[data-og]'))) return escolherOrigem(b.dataset.og, b);
    if ((b = t.closest('[data-ct]'))) return escolherCarta(b.dataset.ct, b);
    if (t.closest('[data-mu]')) return abrirMundo();
    if (t.closest('[data-ld-abrir]')) return abrirLendas();
    if (t.closest('[data-ld-dinastia]')) return abrirDinastia();
    if (t.closest('[data-ld-voltar]')) return voltarLendas();
  }
  function aoMudarView() {
    marcarManchetes();
    // carrossel de origens: deixa a escolhida à vista
    const tr = document.querySelector('.og-trilho:not([data-ok])');
    if (tr) {
      tr.dataset.ok = '1';
      const s = tr.querySelector('.og-carta.sel');
      if (s) tr.scrollLeft = Math.max(0, s.offsetLeft - tr.offsetLeft - 16);
    }
  }

  MODULOS.push({
    id: 'lendas-ui',
    telas: { lendas: telaLendas },
    secao(aba) {
      // LENDAS_UI.cartaoDinastia() é a versão compacta para a grade da Família
      if (aba === 'pessoas' && V) return cardDinastia();
      if (aba === 'ajustes') return temLendas() ? `<section class="ld-ajustes ovl2-anexo">${botaoLendas('ld-link')}</section>` : '';
      return '';
    },
    ligar() {
      if (tab === 'vida') marcarManchetes();
    },
    init() {
      const view = document.getElementById('view');
      if (!view) return;
      view.addEventListener('click', aoClicar);
      // antes do onclick de #nascer / #aleatoria (fase de captura)
      view.addEventListener('click', (e) => {
        if (e.target && e.target.closest && e.target.closest('#nascer, #aleatoria')) confirmarOrigemAntesDeNascer();
      }, true);
      if ('MutationObserver' in window) new MutationObserver(aoMudarView).observe(view, { childList: true });
    },
  });

  globalThis.LENDAS_UI = { cartaoDinastia: () => tente(cartaoDinastia, ''), cardDinastia: () => tente(cardDinastia, ''), abrirDinastia, abrirLendas, botaoLendas };

  // usado por destino-ui.js (composição das telas) e pelos testes
  globalThis.__lendasUI = {
    blocoEra, cartaoDinastia, blocoOrigens, blocoMorte, blocoCarta, blocoVida, itensAgora, blocoPromessas, blocoRedencao, faixaEra, cardDinastia,
    botaoLendas, telaLendas, abrirLendas, voltarLendas, abrirMundo, decorar, recordes, vidasS, dinastias, marcarManchetes,
  };
})();
