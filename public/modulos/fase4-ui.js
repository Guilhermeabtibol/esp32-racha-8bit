// =====================================================================
//  Módulo: fase 4 (interface) · aba Bens e cenas novas
//  Só desenha. Os motores são dos backs e entram com guarda:
//    📜 TESTAMENTO  → folha de divisão (sliders), prévia, doação em vida,
//                     holding e seguro de vida
//    🛡️ SEGUROS     → contratar e cancelar
//    🏛️ OBRAS       → obras em andamento e tipos para iniciar
//    🧓 PREVIDENCIA → previdência privada (aportar) e projeção
//  Com a aba 💰 Finanças (globalThis.INVESTIR, investir-ui.js), cada seção
//  vai para a sua sub-aba: Testamento em 'bens' e Seguros em 'resumo'; Obras
//  e Previdência ficam só como cartões do Investir (investir-ui.js mostra).
//  Sem INVESTIR, tudo aparece em Bens.
//  Cenas: decora .sheet.crise (contador animado do patrimônio caindo),
//  .sheet.historia (edição extra), .sheet.capa (capa de revista),
//  .sheet.leao e .sheet.liberdade. lendas-ui.js põe essas classes a partir
//  de m.cena.tipo; o back também pode mandá-las direto em m.classe.
//  Ganchos usados: secao('bens'), ligar, init.
// =====================================================================
'use strict';
(function () {
  function tente(fn, padrao) {
    try { const r = fn(); return r === undefined || r === null ? padrao : r; } catch (e) { console.warn('[fase4-ui]', e); return padrao; }
  }
  const api = (obj, met, ...args) => tente(() => {
    const o = globalThis[obj];
    return o && typeof o[met] === 'function' ? o[met](...args) : null;
  }, null);
  const lista = (x) => (Array.isArray(x) ? x : []);
  const num = (x, p = 0) => (typeof x === 'number' && isFinite(x) ? x : p);
  const txt = (x) => (x === undefined || x === null ? '' : String(x));
  const pct = (x) => Math.max(0, Math.min(100, Math.round(num(x))));
  function fc(v) {
    v = num(v);
    const a = Math.abs(v), s = v < 0 ? '-' : '';
    if (a >= 1e9) return `${s}R$ ${(a / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} bi`;
    return typeof fmtCurto === 'function' ? fmtCurto(v) : `R$ ${Math.round(v)}`;
  }
  const reduzMov = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const idDe = (s) => (s !== '' && !isNaN(+s) ? +s : s);

  // ---------- seções recolhíveis (o estado aberto sobrevive ao render)
  const abertos = new Set();
  function det(id, ic, titulo, resumo, corpo) {
    return `<details class="secao ov-card ovl2-det f4-sec" data-f4="${id}"${abertos.has(id) ? ' open' : ''}>
      <summary><h3>${ic} ${titulo}</h3>${resumo ? `<span class="mini">${resumo}</span>` : ''}</summary>
      <div class="f4-corpo">${corpo}</div></details>`;
  }
  // executa uma ação do back como as ações do jogo (diário, toast, save, render)
  function fazer(fn) {
    if (!V || V.morto || modalAberto) return;
    if (typeof acao === 'function') { acao(() => tente(fn, '')); return; }
    const r = tente(fn, '');
    if (typeof r === 'string' && r) { add(r); toast(r); }
    save(); render();
  }

  // =====================================================================
  //  📜 Testamento (F4)
  // =====================================================================
  let rasc = null;   // rascunho da divisão: { chave, pesos: { id: 0..100 } }
  const chaveVida = () => (V ? `${V.nome}|${V.anoNasc}` : '');
  function herdeiros() {
    const hs = lista(api('TESTAMENTO', 'herdeiros')).filter((h) => h && h.id !== undefined && h.id !== null)
      .map((h) => ({ id: h.id, nome: txt(h.nome) || 'Herdeiro(a)', rel: h.rel, tipo: txt(h.tipo || h.rel_tipo || ''), causa: h.id === 'causa' || h.tipo === 'causa' }));
    // a causa (vira fundação com o sobrenome) entra mesmo se o back não listar
    if (!hs.some((h) => h.causa)) hs.push({ id: 'causa', nome: `Fundação ${txt(V.sobrenome)}`, causa: true });
    return hs;
  }
  function pesosIniciais(hs, est) {
    const partes = est && est.partes && typeof est.partes === 'object' && Object.keys(est.partes).length ? est.partes : null;
    const p = {};
    const pessoas = hs.filter((h) => !h.causa);
    // o back guarda frações (0,5); a folha trabalha com pesos de 0 a 100
    const fr = partes && Object.values(partes).every((v) => num(v) <= 1);
    for (const h of hs) {
      if (partes && partes[h.id] !== undefined) p[h.id] = pct(fr ? num(partes[h.id]) * 100 : partes[h.id]);
      else if (partes) p[h.id] = 0;
      else p[h.id] = h.causa ? 0 : Math.round(100 / Math.max(1, pessoas.length));
    }
    return p;
  }
  function pesos(hs, est) {
    const ch = chaveVida();
    if (!rasc || rasc.chave !== ch) rasc = { chave: ch, pesos: pesosIniciais(hs, est) };
    for (const h of hs) if (rasc.pesos[h.id] === undefined) rasc.pesos[h.id] = 0;
    return rasc.pesos;
  }
  // partes normalizadas em % inteiros que somam 100
  function partesNorm(ps) {
    const ids = Object.keys(ps), tot = ids.reduce((a, k) => a + num(ps[k]), 0);
    if (!tot) return null;
    const out = {};
    let soma = 0, maior = null;
    for (const k of ids) { out[k] = Math.round((num(ps[k]) / tot) * 100); soma += out[k]; if (!maior || ps[k] > ps[maior]) maior = k; }
    if (maior !== null) out[maior] += 100 - soma;
    return out;
  }
  // o seguro de vida de SEGUROS (R5) já aparece em 🛡️ Seguros: não repete no testamento
  const seguroVidaNoSeguros = () => lista(api('SEGUROS', 'lista')).some((x) => x && (x.id === 'vida' || /vida/i.test(txt(x.nome))));
  const relTxt = (r) => (typeof r === 'number' ? `❤️ ${Math.round(r)}` : '');
  function previa() {
    const p = api('TESTAMENTO', 'previa');
    return p && typeof p === 'object' ? p : null;
  }
  function liquido(p) { return p ? Math.max(0, typeof p.liquido === 'number' ? p.liquido : num(p.bruto) - num(p.imposto) - num(p.custoInventario)) : 0; }
  // causa da fundação (TESTAMENTO.CAUSAS): escolhida na folha quando a causa recebe alguma parte
  function causas() {
    const c = globalThis.TESTAMENTO && TESTAMENTO.CAUSAS;
    return c && typeof c === 'object' ? Object.entries(c).map(([id, x]) => ({ id, ic: txt(x && x.ic), nome: txt(x && x.nome) || id })) : [];
  }
  function linhaHerdeiro(h, peso, share, valor) {
    const deserdado = !h.causa && peso === 0;
    const briga = deserdado && typeof h.rel === 'number' && h.rel < 30;
    return `<div class="tm-h${deserdado ? ' zero' : ''}" data-tm-h="${esc(txt(h.id))}">
      <div class="tm-h-top"><span class="tm-h-ic" aria-hidden="true">${h.causa ? '🏛️' : h.tipo === 'conjuge' ? '💍' : '👤'}</span>
        <span class="grow"><b>${esc(h.nome)}</b><span class="mini">${h.causa ? 'Causa: cria uma fundação com o sobrenome' : esc([h.tipo === 'conjuge' ? 'Cônjuge' : h.tipo === 'filho' ? 'Filho(a)' : h.tipo === 'neto' ? 'Neto(a)' : '', relTxt(h.rel)].filter(Boolean).join(' · '))}</span></span>
        <span class="tm-h-v"><b data-tm-pct>${share}%</b><small data-tm-val>${fc(valor)}</small></span></div>
      <input type="range" class="tm-slider" min="0" max="100" step="5" value="${peso}" data-tm-peso="${esc(txt(h.id))}" aria-label="Parte de ${esc(h.nome)}">
      <span class="tm-aviso mini" data-tm-aviso>${deserdado ? (briga ? '⚠️ Deserdado(a). A relação já é ruim: pode virar briga de herança.' : 'Deserdado(a): não recebe nada.') : ''}</span>
    </div>`;
  }
  function secaoTestamento() {
    if (!globalThis.TESTAMENTO || V.idade < 18) return '';
    const pode = !!api('TESTAMENTO', 'pode');
    const est = api('TESTAMENTO', 'estado') || {};
    if (!pode) {
      if (V.idade < 45) return '';
      return `<section class="ov-card ov-check tm-check bloq"><h2>📜 Testamento</h2><p>🔒 Abre a partir dos 55 anos ou depois de um diagnóstico grave. Sem testamento, a herança vai para o inventário, que consome parte do patrimônio e demora anos.</p></section>`;
    }
    const hs = herdeiros(), ps = pesos(hs, est), norm = partesNorm(ps) || {};
    const p = previa(), liq = liquido(p);
    const folha = `<div class="tm-folha">
      <p class="mini tm-exp">Arraste para dividir. As partes são proporcionais; 0 deserda.</p>
      ${hs.map((h) => linhaHerdeiro(h, ps[h.id], norm[h.id] || 0, (liq * (norm[h.id] || 0)) / 100)).join('')}
      ${causas().length ? `<label class="tm-causa mini">🏛️ Causa da fundação <select data-tm-causa aria-label="Causa da fundação">${causas().map((c) => `<option value="${esc(c.id)}"${est.causa === c.id ? ' selected' : ''}>${esc(c.ic)} ${esc(c.nome)}</option>`).join('')}</select></label>` : ''}
    </div>`;
    const conta = p ? `<div class="tm-conta" aria-label="Prévia da herança">
      <div class="row-between"><span>Patrimônio</span><b>${fc(p.bruto)}</b></div>
      <div class="row-between"><span>🏛️ Imposto de herança</span><b class="bl-bad">-${fc(p.imposto)}</b></div>
      ${num(p.custoInventario) > 0 ? `<div class="row-between"><span>⚖️ Inventário</span><b class="bl-bad">-${fc(p.custoInventario)}</b></div>` : ''}
      <div class="row-between tm-liq"><span>Fica para os herdeiros</span><b>${fc(liq)}</b></div>
      ${!est.feito && num(p.custoInventario) > 0 ? '<p class="mini tm-nota">Sem testamento registrado, o inventário leva anos para liberar o dinheiro.</p>' : ''}
    </div>` : '';
    const filhos = hs.filter((h) => !h.causa);
    const ferramentas = `<h4 class="f4-h4">🧰 Ferramentas</h4>
      <div class="tm-ferr">
        ${filhos.length ? `<div class="tm-f"><b>🎁 Doação em vida</b><span class="mini">O herdeiro recebe agora e a relação melhora.</span>
          <div class="row tm-doar"><select data-tm-doar-quem aria-label="Para quem doar">${filhos.map((h) => `<option value="${esc(txt(h.id))}">${esc(h.nome)}</option>`).join('')}</select>
            <select data-tm-doar-v aria-label="Valor da doação">${[0.05, 0.1, 0.25].map((f) => Math.round((V.dinheiro * f) / 1000) * 1000).filter((v, i, a) => v > 0 && a.indexOf(v) === i).map((v) => `<option value="${v}">${fc(v)}</option>`).join('') || '<option value="0">Sem saldo</option>'}</select>
            <button class="btn small" data-tm="doar" ${V.dinheiro > 1000 ? '' : 'disabled'}>Doar</button></div></div>` : ''}
        <div class="tm-f"><b>🏢 Holding familiar</b><span class="mini">Custa para montar e reduz o imposto de herança.</span>
          ${est.holding ? '<span class="tag ok">✓ Montada</span>' : '<button class="btn small" data-tm="holding">Montar holding</button>'}</div>
        ${seguroVidaNoSeguros() ? '' : `<div class="tm-f"><b>🛡️ Seguro de vida</b><span class="mini">Paga direto aos herdeiros, fora do inventário.</span>
          <button class="btn small" data-tm="seguro" aria-pressed="${!!est.seguro}">${est.seguro ? '✓ Ativo · cancelar' : 'Contratar'}</button></div>`}
      </div>`;
    // cartão-lista com checklist (sistema §4.5): o estado sempre em símbolo e texto
    const segVida = !!est.seguro || lista(api('SEGUROS', 'lista')).some((x) => x && x.ativo && (x.id === 'vida' || /vida/i.test(txt(x.nome))));
    const linha = (rot, ok, sim, nao) => `<li><span>${rot}</span><b class="${ok ? 'ok' : 'falta'}">${ok ? `✓ ${sim}` : `! ${nao}`}</b></li>`;
    const aberto = abertos.has('testamento');
    return `<section class="ov-card ov-check tm-check" aria-labelledby="tmTit">
      <h2 id="tmTit">📜 Testamento</h2>
      <p>${est.feito ? 'Registrado. Dá para mudar a divisão quando quiser.' : 'Sem testamento, a herança vai para o inventário: consome parte do patrimônio e demora anos.'}</p>
      <ul>${linha('Herdeiros definidos', !!est.feito, 'Pronto', 'Falta')}${linha('Holding familiar', !!est.holding, 'Montada', 'Não tem')}${linha('Seguro de vida', segVida, 'Ativo', 'Não tem')}</ul>
      <details class="tm-det" data-f4="testamento"${aberto ? ' open' : ''}><summary class="ov-bt pri">${est.feito ? '📜 Mudar a divisão' : '📜 Fazer o testamento'}</summary>
        <div class="f4-corpo">${folha}${conta}
        <button class="btn primary tm-salvar" data-tm="salvar">📜 ${est.feito ? 'Atualizar testamento' : 'Registrar testamento'}</button>
        ${ferramentas}</div></details>
    </section>`;
  }
  // atualiza % e valores ao arrastar, sem redesenhar a tela
  function aoArrastar(inp) {
    if (!rasc) return;
    rasc.pesos[idDe(inp.dataset.tmPeso)] = +inp.value;
    const norm = partesNorm(rasc.pesos) || {}, liq = liquido(previa());
    const hs = herdeiros();
    document.querySelectorAll('[data-tm-h]').forEach((el) => {
      const id = idDe(el.dataset.tmH), sh = norm[id] || 0, peso = rasc.pesos[id] || 0;
      const h = hs.find((x) => x.id === id) || {};
      el.querySelector('[data-tm-pct]').textContent = `${sh}%`;
      el.querySelector('[data-tm-val]').textContent = fc((liq * sh) / 100);
      const zero = !h.causa && peso === 0;
      el.classList.toggle('zero', zero);
      el.querySelector('[data-tm-aviso]').textContent = zero ? (typeof h.rel === 'number' && h.rel < 30 ? '⚠️ Deserdado(a). A relação já é ruim: pode virar briga de herança.' : 'Deserdado(a): não recebe nada.') : '';
    });
  }
  function acaoTestamento(b) {
    const t = b.dataset.tm;
    if (t === 'salvar') {
      const partes = partesNorm(rasc ? rasc.pesos : {});
      if (!partes) { toast('Dê uma parte para alguém (ou para a causa).'); return; }
      const sc = $('[data-tm-causa]');
      fazer(() => TESTAMENTO.definir(partes, sc && partes.causa ? { causa: sc.value } : undefined) || '📜 Testamento registrado.');
    } else if (t === 'doar') {
      const quem = $('[data-tm-doar-quem]'), v = $('[data-tm-doar-v]');
      if (!quem || !v || !(+v.value > 0)) return;
      fazer(() => TESTAMENTO.doarEmVida(idDe(quem.value), +v.value));
    } else if (t === 'holding') fazer(() => TESTAMENTO.holding());
    else if (t === 'seguro') { const e = api('TESTAMENTO', 'estado') || {}; fazer(() => TESTAMENTO.seguro(!e.seguro)); }
  }

  // =====================================================================
  //  🛡️ Seguros (R5)
  // =====================================================================
  function secaoSeguros() {
    const xs = lista(api('SEGUROS', 'lista')).filter((x) => x && x.id !== undefined);
    if (!xs.length || V.idade < 18) return '';
    const at = xs.filter((x) => x.ativo), tot = at.reduce((a, x) => a + num(x.premio), 0);
    return det('seguros', '🛡️', 'Seguros', at.length ? `${at.length} ${at.length === 1 ? 'ativo' : 'ativos'} · ${fc(tot)}/ano` : 'nenhum ativo',
      `<div class="ov-lista">${xs.map((x) => `<div class="ov-item f4-seg${x.ativo ? ' ativo' : ''}">
        <span class="f4-ic" aria-hidden="true">${esc(txt(x.ic) || '🛡️')}</span>
        <div class="grow"><b>${esc(txt(x.nome) || x.id)}${x.ativo ? ' <span class="tag ok">ativo</span>' : ''}</b>
          <span class="mini">${fc(x.premio)}/ano${x.cobre ? ` · cobre ${esc(txt(x.cobre))}` : ''}</span>
          ${!x.ativo && x.pode === false && x.motivo ? `<span class="mini f4-motivo">🔒 ${esc(txt(x.motivo))}</span>` : ''}</div>
        <button class="btn small" data-f4-seg="${esc(txt(x.id))}" data-on="${x.ativo ? 1 : 0}" ${!x.ativo && x.pode === false ? 'disabled' : ''}>${x.ativo ? 'Cancelar' : 'Contratar'}</button></div>`).join('')}</div>`);
  }

  // =====================================================================
  //  🏛️ Obras (R1)
  // =====================================================================
  function secaoObras() {
    if (!globalThis.OBRAS || V.idade < 18) return '';
    const obras = lista(api('OBRAS', 'lista')).filter((o) => o && typeof o === 'object');
    const tipos = lista(api('OBRAS', 'tipos')).filter((t) => t && t.id !== undefined);
    if (!obras.length && !tipos.length) return '';
    const emObra = obras.filter((o) => !o.inaugurada);
    const minhas = obras.length ? `<div class="ov-lista f4-obras">${obras.map((o) => {
      const p = o.inaugurada ? 100 : pct(o.pct !== undefined ? o.pct : o.prog);
      return `<div class="ov-item f4-obra${o.inaugurada ? ' pronta' : ''}"><span class="f4-ic" aria-hidden="true">${esc(txt(o.ic || o.icone) || '🏗️')}</span>
        <div class="grow"><b>${esc(txt(o.nome) || 'Obra')}</b>
          <span class="mini">${o.inaugurada ? `✓ Inaugurada${o.ano ? ` em ${esc(txt(o.ano))}` : ''}` : esc([o.fase ? txt(o.fase) : '', `${p}% pronta`, typeof o.anos === 'number' ? `faltam ${o.anos} ${o.anos === 1 ? 'ano' : 'anos'}` : ''].filter(Boolean).join(' · '))}${o.cidade ? ` · 📍 ${esc(txt(o.cidade))}` : ''}</span>
          ${o.inaugurada ? '' : `<span class="dv-barra f4-obra-b" aria-hidden="true"><i style="width:${p}%"></i></span>`}</div></div>`;
    }).join('')}</div>` : '';
    const novas = tipos.length ? `<h4 class="f4-h4">Financiar uma obra</h4><p class="mini f4-exp">Parcelas anuais, marcos de obra e, no fim, o seu nome na cidade.</p>
      <div class="ov-lista">${tipos.map((t) => `<div class="ov-item f4-tipo"><span class="f4-ic" aria-hidden="true">${esc(txt(t.ic || t.icone) || '🏗️')}</span>
        <div class="grow"><b>${esc(txt(t.nome))}</b><span class="mini">${esc([t.custo ? fc(t.custo) : '', typeof t.anos === 'number' ? `${t.anos} anos de obra` : '', txt(t.desc)].filter(Boolean).join(' · '))}</span></div>
        <button class="btn small" data-f4-obra="${esc(txt(t.id))}">Iniciar</button></div>`).join('')}</div>` : '';
    return det('obras', '🏛️', 'Obras', emObra.length ? `${emObra.length} em andamento` : obras.length ? `${obras.length} ${obras.length === 1 ? 'pronta' : 'prontas'}` : 'seu legado na cidade', minhas + novas);
  }

  // =====================================================================
  //  🧓 Previdência privada (R4)
  // =====================================================================
  function secaoPrevidencia() {
    const e = api('PREVIDENCIA', 'estado');
    if (!e || typeof e !== 'object' || V.idade < 18) return '';
    const ideal = api('PREVIDENCIA', 'idadeIdeal');
    const valores = [5000, 20000, 50000, Math.round((V.dinheiro * 0.1) / 1000) * 1000].filter((v, i, a) => v >= 1000 && a.indexOf(v) === i).sort((a, b) => a - b);
    return det('previdencia', '🧓', 'Previdência', num(e.privada) > 0 ? `privada ${fc(e.privada)}` : 'renda na velhice',
      `<div class="card f4-prev">
        <div class="row-between"><span>Aposentadoria projetada</span><b>${fc(e.projetada)}/ano</b></div>
        <div class="row-between"><span>Anos de contribuição</span><b>${Math.round(num(e.anosContrib))}</b></div>
        <div class="row-between"><span>Previdência privada</span><b>${fc(e.privada)}</b></div>
        ${typeof ideal === 'number' ? `<p class="mini">Melhor idade para se aposentar: <b>${ideal} anos</b>.</p>` : ''}
      </div>
      <h4 class="f4-h4">Aportar na previdência privada</h4><p class="mini f4-exp">Rende até a velhice e pode ser deduzida na declaração completa do imposto.</p>
      <div class="f4-aportes">${valores.map((v) => `<button class="btn small" data-f4-aporte="${v}" ${V.dinheiro >= v ? '' : 'disabled'}>+ ${fc(v)}</button>`).join('')}</div>`);
  }

  // ---------- onde cada seção aparece
  function secaoBens() {
    if (!V || V.morto) return '';
    const inv = globalThis.INVESTIR && typeof INVESTIR.sub === 'function' ? tente(() => INVESTIR.sub(), null) : null;
    const em = (sub) => !inv || inv === sub;
    let h = '';
    if (em('bens')) h += tente(secaoTestamento, '');
    if (!inv) h += tente(secaoSeguros, '');   // com a aba Finanças: cartão 🛡️ Seguros do Resumo → Investir › Seguros
    // com a aba Finanças, obras e previdência já são cartões do Investir (investir-ui.js)
    if (!inv) h += tente(secaoObras, '') + tente(secaoPrevidencia, '');
    return h ? `<section class="f4-bens ovl2-anexo">${!inv ? '<h3 class="grupo">🧭 Planejamento</h3>' : ''}${h}</section>` : '';
  }

  function ligar() {
    $$('[data-f4-ir="testamento"]').forEach((b) => (b.onclick = abrirTestamento));
    if (!V || tab !== 'bens') return;
    $$('details[data-f4]').forEach((d) => d.addEventListener('toggle', () => { if (d.open) abertos.add(d.dataset.f4); else abertos.delete(d.dataset.f4); }));
    $$('[data-tm-peso]').forEach((i) => (i.oninput = () => aoArrastar(i)));
    $$('[data-tm]').forEach((b) => (b.onclick = () => acaoTestamento(b)));
    $$('[data-f4-seg]').forEach((b) => (b.onclick = () => { const id = idDe(b.dataset.f4Seg); fazer(() => (b.dataset.on === '1' ? SEGUROS.cancelar(id) : SEGUROS.contratar(id))); }));
    $$('[data-f4-obra]').forEach((b) => (b.onclick = () => { if (!modalAberto) tente(() => OBRAS.iniciar(idDe(b.dataset.f4Obra)), null); }));
    $$('[data-f4-aporte]').forEach((b) => (b.onclick = () => fazer(() => PREVIDENCIA.aportarPrivada(+b.dataset.f4Aporte))));
  }

  // =====================================================================
  //  Cenas: crise, História, capa, Leão, Liberdade
  // =====================================================================
  // contador do patrimônio caindo (de → para), com easing; sem animação se reduzir movimento
  function contador(el, de, para) {
    const fim = () => { el.textContent = fc(para); };
    if (reduzMov() || !window.requestAnimationFrame) return fim();
    const t0 = performance.now(), dur = 2200;
    const passo = (t) => {
      if (!el.isConnected) return;
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fc(de + (para - de) * e);
      if (k < 1) requestAnimationFrame(passo); else fim();
    };
    el.textContent = fc(de);
    setTimeout(() => requestAnimationFrame(passo), 450);
  }
  function numerosCrise(sh) {
    let de = parseFloat(sh.dataset.de), para = parseFloat(sh.dataset.para);
    const alvo = sh.querySelector('[data-de][data-para]');
    if ((!isFinite(de) || !isFinite(para)) && alvo) { de = parseFloat(alvo.dataset.de); para = parseFloat(alvo.dataset.para); }
    return isFinite(de) && isFinite(para) ? { de, para } : null;
  }
  function decorarCrise(sh) {
    const h = sh.querySelector('h2');
    if (!sh.querySelector('.cr-faixa')) (sh.querySelector('.cn-selo') || h || sh.firstChild).insertAdjacentHTML('beforebegin', '<div class="cr-faixa" aria-hidden="true"><span>📉 MERCADO EM QUEDA · PREGÃO SUSPENSO · 📉 MERCADO EM QUEDA · PREGÃO SUSPENSO ·</span></div>');
    const n = numerosCrise(sh);
    if (!n || sh.querySelector('.cr-painel')) return;
    const q = n.de ? Math.round(((n.para - n.de) / Math.abs(n.de)) * 100) : 0;
    const html = `<div class="cr-painel" role="img" aria-label="Seu patrimônio: de ${fc(n.de)} para ${fc(n.para)}, ${q}%">
      <span class="cr-rot">Seu patrimônio</span>
      <b class="cr-num" aria-hidden="true">${fc(n.de)}</b>
      <span class="cr-linha" aria-hidden="true"><span>antes ${fc(n.de)}</span><b class="${q < 0 ? 'bl-bad' : 'bl-ok'}">${q < 0 ? '▼' : '▲'} ${q > 0 ? '+' : ''}${q}%</b></span>
    </div>`;
    if (h) h.insertAdjacentHTML('afterend', html); else sh.insertAdjacentHTML('afterbegin', html);
    contador(sh.querySelector('.cr-num'), n.de, n.para);
  }
  function decorarHistoria(sh) {
    if (sh.querySelector('.hs-cab')) return;
    const h = sh.querySelector('h2');
    const ano = typeof anoAtual === 'function' ? tente(anoAtual, '') : '';
    (h || sh.firstChild).insertAdjacentHTML('beforebegin', `<div class="hs-cab"><span>📰 Edição extra</span><b>${esc(txt(ano))}</b></div>`);
  }
  function decorarCapa(sh) {
    if (sh.querySelector('.cp-cab')) return;
    const h = sh.querySelector('h2');
    (h || sh.firstChild).insertAdjacentHTML('beforebegin', `<div class="cp-cab"><b>CIFRA</b><span>A revista do dinheiro · ${esc(txt(typeof anoAtual === 'function' ? tente(anoAtual, '') : ''))}</span></div>
      <div class="cp-foto" aria-hidden="true"><span>${typeof rosto === 'function' && V ? tente(() => rosto(V, 56), '🧑') : typeof avatar === 'function' && V ? tente(() => avatar(V.sexo, V.idade), '🧑') : '🧑'}</span></div>`);
  }
  function decorarLeao(sh) {
    if (sh.querySelector('.le-cab')) return;
    const h = sh.querySelector('h2');
    (h || sh.firstChild).insertAdjacentHTML('beforebegin', `<div class="le-cab"><span aria-hidden="true">🦁</span><span><b>Declaração anual</b><small>Receita do país · exercício ${esc(txt(typeof anoAtual === 'function' ? tente(anoAtual, '') : ''))}</small></span></div>`);
  }
  function decorarModal() {
    const sh = document.querySelector('#modal .sheet');
    if (!sh || sh.dataset.f4Ok) return;
    const cl = sh.classList;
    if (!cl.contains('crise') && !cl.contains('historia') && !cl.contains('capa') && !cl.contains('leao') && !cl.contains('liberdade')) return;
    sh.dataset.f4Ok = '1';
    tente(() => {
      if (cl.contains('crise')) decorarCrise(sh);
      if (cl.contains('historia')) decorarHistoria(sh);
      if (cl.contains('capa')) decorarCapa(sh);
      if (cl.contains('leao')) decorarLeao(sh);
      if (cl.contains('liberdade') && !reduzMov() && navigator.vibrate) { try { navigator.vibrate([30, 40, 80]); } catch (_) { /* sem vibração */ } }
    }, null);
  }

  MODULOS.push({
    id: 'fase4-ui',
    secao(aba) { return aba === 'bens' ? tente(secaoBens, '') : ''; },
    ligar,
    init() {
      const box = document.getElementById('modal');
      // depois do decorar() de destino-ui/lendas-ui (que põem as classes), no mesmo ciclo
      if (box && 'MutationObserver' in window) new MutationObserver(() => Promise.resolve().then(decorarModal)).observe(box, { childList: true });
    },
  });

  // 📜 cartão "Testamento" para a grade da Família (L1) e atalho para a folha
  function cartaoTestamento() {
    if (!V || V.morto || !globalThis.TESTAMENTO || V.idade < 18 || !globalThis.OVUI) return '';
    const est = api('TESTAMENTO', 'estado') || {}, pode = !!api('TESTAMENTO', 'pode');
    const sub = est.feito ? `✓ Feito${typeof est.ano === 'number' ? ` em ${est.ano}` : ''}` : pode ? 'Ainda não feito' : '🔒 a partir dos 55';
    return OVUI.cartao({ ic: '📜', tit: 'Testamento', sub, sec: 'familia', attrs: 'data-f4-ir="testamento"', selo: !est.feito && pode ? '!' : '', seloCls: 'alerta', seloRot: 'Testamento ainda não feito' });
  }
  function abrirTestamento() {
    if (!V || modalAberto) return;
    abertos.add('testamento');
    tab = 'bens';
    if (typeof SUB !== 'undefined') SUB.financas = 'bens';
    render();
    const el = document.querySelector('.tm-check');
    if (el && el.scrollIntoView) tente(() => el.scrollIntoView({ block: 'start' }), null);
  }
  globalThis.FASE4_UI = { cartaoTestamento, abrirTestamento };

  // usado pelos testes
  globalThis.__fase4UI = { secaoBens, secaoTestamento, secaoSeguros, secaoObras, secaoPrevidencia, decorarModal, partesNorm };
})();
