// =====================================================================
//  Módulo: presente (G9 · todo dia tem algo)
//  Presente diário num calendário de 28 dias (recompensas crescentes e
//  leves) e o resumo "enquanto você esteve fora" ao abrir o app.
//  Também monta a tela "Encontro" (tab 'social'), que junta Presente,
//  Liga (liga.js) e Amigos (amigos.js), e a faixa de atalho no topo da Vida.
//
//  Estado (no aparelho, vale para todas as vidas):
//    S.presente = { n: presentes já pegos (0..∞), ultimo: 'AAAAMMDD' do último,
//                   trava: 'AAAAMMDD' (só libera depois deste dia), pendente: { din, feliz } }
//    S.cosmeticos = { selos: [ids], ativo: id|null }
//    S.relogio = { visto: ms da última vez que o app esteve aberto }
//
//  Relógio: só libera o presente num dia de calendário POSTERIOR ao último.
//  Se o relógio voltou mais de 2 dias para trás (ou foi adiantado e depois
//  corrigido), o dia atual e o seguinte contam como já pegos: adiantar o
//  relógio só antecipa presentes, nunca dá presentes a mais.
//
//  API globalThis.PRESENTE:
//    agora: null | () => Date        (testes: troca o relógio)
//    estado() → { dia: 1..28 (próximo), disponivel: bool, motivo, pegos, ciclo, selo }
//    calendario() → [{ dia, ic, t, pego: bool, hoje: bool }] (28 itens do ciclo atual)
//    coletar() → recompensa | null   (aplica na vida atual ou guarda para a próxima)
//    dar({ din, feliz, selo }, origem) → texto   (usado também pelos baús da Liga)
//    SELOS, selo(id), selosMeus(), usarSelo(id)
//    resumoFora(forcar) → abre o modal "enquanto você esteve fora" (se houver o que contar)
//    vidaValida() → true se a vida atual pode receber bônus (não é Deus nem Vida do Dia)
//    render*(): renderSecao(), renderCalendario(), renderFaixa(), renderTela(), renderResumo(linhas)
// =====================================================================
'use strict';
(function () {
  const FORA_MIN_H = 4;           // horas fora para mostrar o resumo
  const CICLO = 28;

  // ---------- relógio e datas (fuso do aparelho)
  const agora = () => (globalThis.PRESENTE && typeof PRESENTE.agora === 'function' ? PRESENTE.agora() : new Date());
  const dois = (n) => String(n).padStart(2, '0');
  const diaDe = (d) => `${d.getFullYear()}${dois(d.getMonth() + 1)}${dois(d.getDate())}`;
  const dataDe = (k) => new Date(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8));
  const somaDias = (k, n) => { const d = dataDe(k); d.setDate(d.getDate() + n); return diaDe(d); };
  const difDias = (a, b) => Math.round((dataDe(a) - dataDe(b)) / 864e5);   // a - b em dias
  const valido = (k) => typeof k === 'string' && /^\d{8}$/.test(k);

  // ---------- cosméticos: selos (emoji ao lado do nome na Liga e no código da vida)
  const SELOS = [
    { id: 'broto', ic: '🌱', nome: 'Broto' }, { id: 'girassol', ic: '🌻', nome: 'Girassol' },
    { id: 'arco', ic: '🌈', nome: 'Arco-íris' }, { id: 'estrela', ic: '⭐', nome: 'Estrela' },
    { id: 'chama', ic: '🔥', nome: 'Chama' }, { id: 'joia', ic: '💎', nome: 'Joia' },
    { id: 'coroa', ic: '👑', nome: 'Coroa' }, { id: 'arara', ic: '🦜', nome: 'Arara' },
    { id: 'jabuti', ic: '🐢', nome: 'Jabuti' }, { id: 'foguete', ic: '🚀', nome: 'Foguete' },
    { id: 'cartola', ic: '🎩', nome: 'Cartola' }, { id: 'planeta', ic: '🪐', nome: 'Planeta' },
  ];
  const selo = (id) => SELOS.find((s) => s.id === id) || null;

  function cosm() {
    if (!S.cosmeticos || typeof S.cosmeticos !== 'object') S.cosmeticos = {};
    const c = S.cosmeticos;
    if (!Array.isArray(c.selos)) c.selos = [];
    c.selos = c.selos.filter((id) => selo(id));
    if (c.ativo && !c.selos.includes(c.ativo)) c.ativo = null;
    return c;
  }
  function ganharSelo(id) {
    const c = cosm();
    if (!selo(id)) return null;
    if (!c.selos.includes(id)) c.selos.push(id);
    if (!c.ativo) c.ativo = id;
    return selo(id);
  }
  // o próximo selo que o jogador ainda não tem (ou um repetido, se já tem todos)
  function proximoSelo(k) {
    const c = cosm();
    const falta = SELOS.filter((s) => !c.selos.includes(s.id));
    return (falta.length ? falta[k % falta.length] : SELOS[k % SELOS.length]).id;
  }

  // ---------- estado
  function est() {
    if (!S.presente || typeof S.presente !== 'object') S.presente = {};
    const p = S.presente;
    if (!(p.n >= 0)) p.n = 0;
    p.n = Math.floor(p.n);
    if (!valido(p.ultimo)) p.ultimo = null;
    if (!valido(p.trava)) p.trava = null;
    if (!p.pendente || typeof p.pendente !== 'object') p.pendente = { din: 0, feliz: 0 };
    return p;
  }
  function relogio() {
    if (!S.relogio || typeof S.relogio !== 'object') S.relogio = {};
    return S.relogio;
  }

  // Confere saltos do relógio. Devolve o motivo de estar travado (ou null).
  function conferirRelogio() {
    const p = est(), h = diaDe(agora());
    if (p.ultimo && h < p.ultimo) {
      // voltou para antes do último presente
      if (difDias(p.ultimo, h) > 2) { p.ultimo = h; p.trava = somaDias(h, 1); }   // relógio corrigido: hoje e amanhã já contam
      else return 'relogio';
    }
    if (p.trava && h <= p.trava) return 'relogio';
    if (p.trava && h > p.trava) p.trava = null;
    return null;
  }

  // ---------- recompensas do calendário (dia 1..28 do ciclo)
  function recompensaDoDia(dia, ciclo) {
    const r = { din: 0, feliz: 0, selo: null };
    if (dia % 7 === 0) { r.din = 100 * dia; r.feliz = dia === 28 ? 5 : 2; r.selo = proximoSelo(ciclo * 4 + dia / 7 - 1); }
    else if (dia % 2) r.din = Math.round((150 + dia * dia * 6) / 50) * 50;
    else r.feliz = dia < 14 ? 1 : 2;
    return r;
  }
  function textoRecompensa(r, curto) {
    const p = [];
    if (r.din) p.push(curto ? fmtCurto(r.din) : fmt(r.din));
    if (r.feliz) p.push(`+${r.feliz} 😊`);
    if (r.selo && selo(r.selo)) p.push(curto ? selo(r.selo).ic : `selo ${selo(r.selo).ic} ${selo(r.selo).nome}`);
    return p.join(' · ');
  }
  const icoRecompensa = (r) => (r.selo ? '🎁' : r.din ? '💰' : '😊');

  // vidas que recebem bônus: normal e viva (Modo Deus e Vida do Dia ficam de fora)
  const vidaValida = () => !!(V && !V.morto && !V.deus && !V.diaria);

  // Aplica uma recompensa. Dinheiro e felicidade vão para a vida atual
  // (categoria 'presentes' do balanço) ou ficam guardados para a próxima vida válida.
  function dar(r, origem) {
    if (!r) return '';
    const partes = [];
    if (r.selo) { const s = ganharSelo(r.selo); if (s) partes.push(`selo ${s.ic} ${s.nome}`); }
    let valor = Math.max(0, Math.round(r.din || 0)), feliz = Math.max(0, Math.round(r.feliz || 0));
    if (valor || feliz) {
      if (vidaValida()) {
        if (V.idade < 18) valor = Math.round(valor / 2 / 50) * 50;   // criança ganha "mesada": metade
        if (valor) { if (globalThis.BALANCO && BALANCO.com) BALANCO.com('presentes', () => din(valor)); else din(valor); }
        if (feliz) mod({ feliz });
        if (valor) partes.push(fmt(valor));
        if (feliz) partes.push(`+${feliz} de felicidade`);
      } else {
        const p = est().pendente;
        p.din = Math.min(20000, (p.din || 0) + valor); p.feliz = Math.min(10, (p.feliz || 0) + feliz);
        partes.push(`${[valor ? fmt(valor) : '', feliz ? `+${feliz} 😊` : ''].filter(Boolean).join(' e ')} guardados para a próxima vida`);
      }
    }
    const t = partes.join(', ');
    if (t && vidaValida() && origem) add(`${origem}: ${t}.`, 'money');
    return t;
  }
  function aplicarPendente() {
    if (!vidaValida()) return;
    const p = est().pendente;
    if (!p.din && !p.feliz) return;
    const r = { din: p.din, feliz: p.feliz };
    est().pendente = { din: 0, feliz: 0 };
    dar(r, '🎁 Presentes guardados chegaram');
  }

  function estado() {
    const p = est(), motivo = conferirRelogio();
    const h = diaDe(agora());
    const jaHoje = p.ultimo === h;
    return {
      dia: (p.n % CICLO) + 1, ciclo: Math.floor(p.n / CICLO), pegos: p.n,
      disponivel: !motivo && !jaHoje && (!p.ultimo || h > p.ultimo),
      motivo: motivo || (jaHoje ? 'hoje' : null),
      selo: cosm().ativo ? selo(cosm().ativo) : null,
      proxima: recompensaDoDia((p.n % CICLO) + 1, Math.floor(p.n / CICLO)),
    };
  }

  function calendario() {
    const p = est(), ciclo = Math.floor(p.n / CICLO), feitos = p.n % CICLO, e = estado();
    const out = [];
    for (let d = 1; d <= CICLO; d++) {
      const r = recompensaDoDia(d, ciclo);
      out.push({ dia: d, ic: icoRecompensa(r), t: textoRecompensa(r, true), pego: d <= feitos, hoje: d === feitos + 1 && e.disponivel });
    }
    return out;
  }

  function coletar() {
    const e = estado();
    if (!e.disponivel) return null;
    const p = est();
    const r = recompensaDoDia(e.dia, e.ciclo);
    p.n++; p.ultimo = diaDe(agora());
    const t = dar(r, `🎁 Presente do dia ${e.dia}`);
    if (typeof save === 'function') save();
    return { dia: e.dia, ...r, texto: t };
  }

  // ---------- resumo "enquanto você esteve fora"
  let abriuResumo = false;
  let pronto = false;   // só marca "visto" depois do 1º resumo (o 1º render vem antes dele)
  function resumoFora(forcar) {
    const rl = relogio(), t = +agora();
    const antes = typeof rl.visto === 'number' ? rl.visto : null;
    rl.visto = t;
    const foraH = antes === null ? 0 : (t - antes) / 36e5;
    if (!forcar && (antes === null || foraH < FORA_MIN_H)) return null;   // 1ª vez no aparelho, pouco tempo fora ou relógio voltou
    const linhas = [];
    // 1) o tempo real andou? (temporeal.js avança os anos antes de contar)
    const tr = globalThis.TEMPOREAL && TEMPOREAL.aoAbrir ? TEMPOREAL.aoAbrir() : null;
    if (tr && tr.anos) linhas.push({ ic: '⏳', t: tr.texto });
    // 2) presente
    const e = estado();
    if (e.disponivel) linhas.push({ ic: '🎁', t: `Seu presente do dia ${e.dia} está esperando: ${textoRecompensa(e.proxima)}.`, acao: 'presente' });
    // 3) liga
    const lg = globalThis.LIGA && LIGA.resumo ? LIGA.resumo() : null;
    if (lg) linhas.push({ ic: '🏆', t: lg, acao: 'liga' });
    if (!linhas.length) return null;
    const horas = Math.round(foraH);
    const m = {
      titulo: '👋 Enquanto você esteve fora',
      html: renderResumo(linhas, horas),
      opcoes: [
        ...(e.disponivel ? [{ t: '🎁 Pegar o presente', f: () => { const r = coletar(); return r ? `🎁 Presente do dia ${r.dia}: ${r.texto}.` : ''; } }] : []),
        { t: '🏆 Ver Liga e amigos', f: () => { tab = 'social'; return ''; } },
        { t: 'Continuar', f: () => '' },
      ],
    };
    // o resumo vem antes dos modais que o tempo real deixou na fila
    if (typeof fila !== 'undefined' && Array.isArray(fila)) {
      fila.unshift(m);
      if (!modalAberto && typeof proximoModal === 'function') proximoModal();
    } else modal(m);
    abriuResumo = true;
    return linhas;
  }
  // abrir / voltar ao app
  function aoVoltar(forcar) {
    pronto = true;
    try {
      if (globalThis.LIGA && LIGA.checar) LIGA.checar();
      if (!resumoFora(forcar) && globalThis.TEMPOREAL && TEMPOREAL.aoAbrir) {
        const tr = TEMPOREAL.aoAbrir();   // pouco tempo fora, mas o tempo real pode ter andado
        if (tr && tr.anos && typeof toast === 'function') toast(`⏳ ${tr.texto}`);
      }
      // decisões que o tempo real deixou na fila
      if (typeof fila !== 'undefined' && fila.length && !modalAberto && typeof proximoModal === 'function') proximoModal();
      else if (typeof render === 'function' && !modalAberto) render();
    } catch (e) { console.error('presente.aoVoltar', e); }
  }

  // =====================================================================
  //  INTERFACE (HTML isolado: troque estas funções no redesenho)
  // =====================================================================
  function renderResumo(linhas, horas) {
    return `<div class="list fora">${horas ? `<p class="mini">Você ficou fora por ${horas >= 48 ? `${Math.round(horas / 24)} dias` : `${horas} horas`}.</p>` : ''}
      ${linhas.map((l) => `<div class="item"><div><b>${l.ic}</b> ${esc(l.t)}</div></div>`).join('')}</div>`;
  }
  function renderCalendario() {
    return `<div class="pr-cal">${calendario().map((c) =>
      `<div class="mini pr-dia${c.pego ? ' pego' : ''}${c.hoje ? ' hoje' : ''}" title="Dia ${c.dia}: ${esc(c.t)}">
        <b>${c.pego ? '✅' : c.ic}</b><div>${c.dia}</div></div>`).join('')}</div>`;
  }
  function renderSecao() {
    const e = estado();
    const txt = e.disponivel ? `Dia ${e.dia} de ${CICLO}: ${textoRecompensa(e.proxima)}`
      : e.motivo === 'relogio' ? 'O relógio do aparelho voltou no tempo. O próximo presente sai quando a data real passar do último.'
      : `Você já pegou o presente de hoje. Amanhã: ${textoRecompensa(e.proxima)}.`;
    const c = cosm();
    return `<section class="ov-card ovl2-card pr-card"><h3 class="ovl2-t">🎁 Presente diário</h3>
      <p class="mini">${esc(txt)}</p>
      ${renderCalendario()}
      ${e.disponivel ? '<button class="btn primary" data-pr="pegar">🎁 Pegar o presente</button>' : ''}
      ${est().pendente.din || est().pendente.feliz ? `<p class="mini">Guardado para a próxima vida: ${esc(textoRecompensa(est().pendente))}</p>` : ''}
      ${c.selos.length ? `<p class="mini">Seus selos (toque para usar):</p><div class="seg">${c.selos.map((id) => { const s = selo(id); return `<button data-pr-selo="${id}" class="${c.ativo === id ? 'sel' : ''}" title="${esc(s.nome)}" aria-label="${esc(s.nome)}${c.ativo === id ? ', em uso' : ''}" aria-pressed="${c.ativo === id}">${s.ic}</button>`; }).join('')}</div>` : ''}
    </section>`;
  }
  // atalho no topo da aba Vida
  function renderFaixa() {
    if (!V || V.morto) return '';
    const e = estado();
    const lg = globalThis.LIGA && LIGA.minha ? LIGA.minha() : null;
    const partes = [];
    if (e.disponivel) partes.push('🎁 presente disponível');
    if (lg) partes.push(`${lg.div.ic} ${lg.div.nome} · ${lg.pos}º`);
    if (!partes.length) return '';
    return `<button class="item pr-faixa" data-pr="social" aria-label="Abrir Liga, presente e amigos"><div class="grow"><b>${esc(partes.join(' · '))}</b>
      <div class="mini">Liga da semana, presente e amigos</div></div><span>›</span></button>`;
  }
  function renderTela() {
    const sec = [renderSecao()];
    if (globalThis.LIGA && LIGA.renderSecao) sec.push(LIGA.renderSecao());
    if (globalThis.AMIGOS && AMIGOS.renderSecao) sec.push(AMIGOS.renderSecao());
    const e = estado(), lg = globalThis.LIGA && LIGA.minha ? LIGA.minha() : null;
    const sub = [e.disponivel ? '🎁 presente disponível' : '✓ presente de hoje pego', lg ? `${lg.div.ic} ${lg.div.nome} · ${lg.pos}º` : ''].filter(Boolean).join(' · ');
    const hero = globalThis.OVUI ? OVUI.hero({ sec: 'inicio', voltar: { attr: 'data-pr="voltar"', rot: 'Início' }, titulo: '🏆 Liga, presente e amigos', sub: esc(sub), din: true }) : '';
    return `<section class="social ovl2-tela" data-sec="inicio">${hero}<div class="ov-corpo ovl2-corpo">${sec.join('')}<button class="ov-bt" data-pr="voltar">‹ Voltar</button></div></section>`;
  }
  // cartão da grade do Início (L1): presente do dia + liga; toque abre a tela social
  function renderCartao() {
    if (!V || V.morto || !globalThis.OVUI) return '';
    const e = estado(), lg = globalThis.LIGA && LIGA.minha ? LIGA.minha() : null;
    return OVUI.cartao({ ic: '🎁', tit: 'Presente e Liga', sub: esc([e.disponivel ? 'Presente disponível' : 'Presente de hoje pego', lg ? `${lg.div.nome} · ${lg.pos}º` : ''].filter(Boolean).join(' · ')),
      selo: e.disponivel ? '! 1' : '', seloCls: 'alerta', seloRot: 'Um presente para pegar', sec: 'inicio', attrs: 'data-pr="social"' });
  }


  globalThis.PRESENTE = {
    agora: null, estado, calendario, coletar, dar, vidaValida, resumoFora, aoVoltar,
    SELOS, selo, selosMeus: () => cosm().selos.map(selo), usarSelo(id) { const c = cosm(); if (c.selos.includes(id)) { c.ativo = id; return true; } return false; },
    recompensaDoDia, textoRecompensa, renderCartao, renderSecao, renderCalendario, renderFaixa, renderTela, renderResumo,
    _datas: { diaDe, somaDias, difDias }, get abriuResumo() { return abriuResumo; },
  };

  MODULOS.push({
    id: 'presente',
    init() {
      est(); cosm(); relogio();
      if (globalThis.BALANCO && BALANCO.CATS) BALANCO.CATS.presentes = { ic: '🎁', nome: 'Presentes e baús' };
      // depois do primeiro render do app.js (o harness não roda timers)
      setTimeout(() => aoVoltar(false), 0);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { relogio().visto = +agora(); try { if (typeof save === 'function') save(); } catch (_) { /* sem espaço */ } }
        else if (!modalAberto) aoVoltar(false);
      });
    },
    migrar() { est(); },
    telas: { social: () => renderTela() },
    // no Início novo, o topoVida fica abaixo da grade; PRESENTE.renderCartao() é a versão em cartão
    topoVida: () => renderFaixa(),
    ano() { aplicarPendente(); if (pronto) relogio().visto = +agora(); },
    nascer() { setTimeout(aplicarPendente, 0); },
    ligar() {
      if (pronto) relogio().visto = +agora();
      $$('[data-pr]').forEach((b) => (b.onclick = () => {
        const a = b.dataset.pr;
        if (a === 'social') { tab = 'social'; render(); }
        else if (a === 'voltar') { tab = 'vida'; render(); }
        else if (a === 'pegar') { const r = coletar(); if (r) toast(`🎁 Dia ${r.dia}: ${r.texto}`); render(); }
      }));
      $$('[data-pr-selo]').forEach((b) => (b.onclick = () => { PRESENTE.usarSelo(b.dataset.prSelo); save(); render(); }));
    },
  });
})();
