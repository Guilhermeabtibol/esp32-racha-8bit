// =====================================================================
//  Módulo: palco (interface) · E7 carreiras de palco
//  Só desenha. As regras ficam em modulos/palco.js (BACK 2), que expõe
//  globalThis.PALCO = { estado(), acoes(), fazer(id) }.
//  Sem PALCO (ou com estado() nulo e nenhuma ação), o cartão não aparece.
//  Ganchos usados: init (registra a sub-aba 🎤 Palco em SUB_EXTRA.carreira,
//  se o app tiver) e ligar (convite na sub-aba Trabalho; sem registro, injeta a pílula).
// =====================================================================
'use strict';
(function () {
  const STUB = { estado: () => null, acoes: () => [], fazer: () => '' };
  const P = () => globalThis.PALCO || STUB;
  function tente(fn, padrao) {
    try { const r = fn(); return r === undefined || r === null ? padrao : r; } catch (e) { console.warn('[palco-ui]', e); return padrao; }
  }
  const lista = (x) => (Array.isArray(x) ? x : []);
  const num = (x, p = 0) => (typeof x === 'number' && isFinite(x) ? x : p);
  const txt = (x) => (x === undefined || x === null ? '' : String(x));

  // trilhas conhecidas: só para ícone e nome bonito quando o back manda um id
  const TRILHAS = {
    musica: { icone: '🎤', nome: 'Música' }, ator: { icone: '🎬', nome: 'Atuação' }, atuacao: { icone: '🎬', nome: 'Atuação' },
    atleta: { icone: '⚽', nome: 'Esporte' }, esporte: { icone: '⚽', nome: 'Esporte' }, criador: { icone: '📱', nome: 'Conteúdo' },
  };
  function trilhaDe(e) {
    const t = e.trilha;
    if (t && typeof t === 'object') return { icone: t.icone || '🎤', nome: t.nome || 'Palco' };
    const k = txt(t).toLowerCase();
    const base = TRILHAS[k] || Object.entries(TRILHAS).find(([id]) => k.startsWith(id))?.[1];
    return { icone: e.icone || (base && base.icone) || '🎤', nome: base && !TRILHAS[t] ? txt(t) : base ? base.nome : txt(t) || 'Palco' };
  }

  // escada: usa e.degraus (nomes) se o back mandar; senão monta degraus genéricos
  function escada(e) {
    const nivel = Math.max(0, Math.round(num(e.nivel, 0)));
    const doBack = lista(e.degraus || e.niveis).map((d) => (d && typeof d === 'object' ? txt(d.nome) : txt(d)));
    const degraus = doBack.length ? doBack : Array.from({ length: Math.max(nivel + 2, num(e.total, 0), 4) }, () => '');
    const idx = Math.min(nivel, degraus.length - 1);
    const n = degraus.length;
    const nomeAtual = txt(e.nomeNivel) || degraus[idx] || `Degrau ${idx + 1}`;
    // degraus de baixo para cima: o topo fica à direita
    return `<ol class="pc-escada" style="--n:${n}" aria-label="Degrau ${idx + 1} de ${n}: ${esc(nomeAtual)}">${degraus.map((nome, i) => {
      const est = i < idx ? 'feito' : i === idx ? 'agora' : 'falta';
      return `<li class="pc-degrau ${est}" style="--i:${i}"${nome ? ` title="${esc(nome)}"` : ''}><i aria-hidden="true"></i></li>`;
    }).join('')}</ol>`;
  }

  function contratoHtml(c) {
    if (!c) return '';
    if (typeof c === 'string') return `<div class="row-between pc-contrato"><span>📝 Contrato</span><b>${esc(c)}</b></div>`;
    if (typeof c !== 'object') return '';
    const nome = c.nome || c.com || c.empresa || c.gravadora || c.clube || 'Contrato';
    const det = [
      typeof c.valor === 'number' && typeof fmt === 'function' ? `${fmt(c.valor)}/ano` : '',
      typeof c.anos === 'number' ? `${c.anos} ${c.anos === 1 ? 'ano' : 'anos'} restantes` : '',
      c.tipo ? txt(c.tipo) : '',
    ].filter(Boolean).join(' · ');
    return `<div class="row-between pc-contrato"><span>📝 ${esc(txt(nome))}</span>${det ? `<b>${esc(det)}</b>` : ''}</div>`;
  }

  function estanteHtml(premios) {
    const ps = lista(premios).filter(Boolean);
    if (!ps.length) return '<p class="mini pc-sem-premio">🏆 A estante ainda está vazia. O primeiro prêmio vem com o tempo.</p>';
    return `<div class="pc-estante" role="list" aria-label="${ps.length} ${ps.length === 1 ? 'prêmio' : 'prêmios'}">${ps.map((p) => {
      const o = typeof p === 'object' ? p : { nome: txt(p) };
      const quando = typeof o.ano === 'number' ? o.ano : typeof o.idade === 'number' ? `aos ${o.idade}` : '';
      return `<span class="pc-premio" role="listitem" title="${esc(txt(o.nome))}${quando ? ` · ${quando}` : ''}">
        <span class="pc-trofeu" aria-hidden="true">${esc(o.icone || '🏆')}</span><b>${esc(txt(o.nome) || 'Prêmio')}</b>${quando ? `<small>${esc(String(quando))}</small>` : ''}</span>`;
    }).join('')}</div>`;
  }

  // ações do palco como grade .tres (sistema §4.4): cada uma é um cartão com verbo
  function gradeAcoes(acoes) {
    if (!acoes.length) return '';
    return `<div class="ov-grade tres pc-acoes">${acoes.map((a) => `<button class="ov-cartao pc-acao${a.off ? ' bloq' : ''}" data-sec="carreira" data-palco="${esc(txt(a.id))}" ${a.off ? 'disabled' : ''}
        aria-label="${esc(txt(a.nome))}${a.desc ? `: ${esc(txt(a.desc))}` : ''}">
        <span class="c-ic" aria-hidden="true">${esc(a.icone || '🎵')}</span><span class="c-tit">${esc(txt(a.nome))}</span>${a.desc ? `<span class="c-sub">${esc(txt(a.desc))}</span>` : ''}</button>`).join('')}</div>`;
  }
  function dados() {
    if (!V || V.morto) return null;
    const e = tente(() => (typeof P().estado === 'function' ? P().estado() : null), null);
    const acoes = lista(tente(() => (typeof P().acoes === 'function' ? P().acoes() : []), [])).filter((a) => a && a.id !== undefined);
    return !e && !acoes.length ? null : { e, acoes };
  }
  function cartao() {
    const d = dados();
    if (!d) return '';
    const { e, acoes } = d;
    if (!e) {
      // ainda sem trilha: convite com as ações de entrada (fica na sub-aba Trabalho)
      return `<section class="pc-secao pc-convite-s"><h3 class="ov-h">🎤 Palco</h3><div class="ov-card pc-card pc-convite">
        <p class="mini ovl2-p">Música, atuação, esporte ou internet: a fama de verdade começa com um primeiro passo.</p></div>${gradeAcoes(acoes)}</section>`;
    }
    const t = trilhaDe(e);
    const prox = e.proxPasso && typeof e.proxPasso === 'object' ? (e.proxPasso.nome || e.proxPasso.texto || '') : txt(e.proxPasso);
    const nivel = Math.max(0, Math.round(num(e.nivel, 0)));
    const doBack = lista(e.degraus || e.niveis);
    const total = Math.max(doBack.length, num(e.total, 0), nivel + 1);
    const pctN = total > 1 ? Math.round((nivel / (total - 1)) * 100) : 0;
    const fama = typeof e.fama === 'number' ? ` · ⭐ fama ${Math.round(e.fama)}` : '';
    const D = globalThis.OVUI ? OVUI.destaque : null;
    const topo = D ? D({ id: 'pcTit', eti: `${esc(t.icone)} Palco · ${esc(t.nome)} · degrau ${Math.min(total, nivel + 1)} de ${total}`, tit: esc(txt(e.nomeNivel) || 'Iniciante'),
      txt: `${prox ? `<b>Próximo degrau:</b> ${esc(prox)}` : 'Você chegou ao topo.'}${esc(fama)}`, prog: pctN }) : '';
    return `<section class="pc-secao ativa">${topo}
      ${gradeAcoes(acoes).replace('<div class="ov-grade', '<h3 class="ov-h">Ações do ano</h3><div class="ov-grade')}
      <section class="ov-card pc-card" aria-label="Sua escada no palco">
        <h3 class="ovl2-t">🪜 Sua escada</h3>${escada(e)}
        ${contratoHtml(e.contrato)}
        <h4 class="pc-h">🏆 Estante</h4>${estanteHtml(e.premios)}
      </section></section>`;
  }

  function fazer(id) {
    if (modalAberto || !V || V.morto) return;
    const p = P();
    if (typeof p.fazer !== 'function') return;
    // acao() de app.js registra o texto no diário, salva e redesenha
    if (typeof acao === 'function') acao(() => tente(() => p.fazer(id), ''));
    else { tente(() => p.fazer(id), ''); render(); }
  }

  // ---------- sub-aba "🎤 Palco" em Carreira
  // Com o pilulas() novo do app (L1), a sub-aba é REGISTRADA em SUB_EXTRA.carreira
  // (o app desenha a pílula e o conteúdo). Sem o registro, cai no jeito antigo:
  // a pílula é injetada nas sub-abas pelo DOM.
  // Sem trilha ainda, o convite fica na sub-aba Trabalho, antes das vagas.
  const temTrilha = () => { const d = dados(); return !!(d && d.e); };
  const SUBABA = {
    id: 'palco', nome: '🎤 Palco', icone: '🎤', rotulo: 'Palco',
    disponivel: () => tente(temTrilha, false),
    html: () => tente(cartao, ''),
    // o Palco só abre sozinho para quem não tem escola nem emprego
    preferida: () => !!(V && !V.trab && !V.escola && !V.edu.facul),
  };
  let registrado = false;
  function registrar() {
    // o app declara com const no topo (não vira propriedade do globalThis)
    const X = typeof SUB_EXTRA !== 'undefined' ? SUB_EXTRA : globalThis.SUB_EXTRA;
    if (!X || typeof X !== 'object') return false;
    if (!Array.isArray(X.carreira)) X.carreira = [];
    if (!X.carreira.some((x) => x && x.id === 'palco')) X.carreira.push(SUBABA);
    registrado = true;
    return true;
  }
  function convite(sec) {
    // só na sub-aba Trabalho (ou sem pílulas), antes da lista de vagas (que é longa)
    if (sec.querySelector('.pc-secao')) return;
    const selT = sec.querySelector('.pilula.sel[data-sub="carreira:trabalho"]');
    const temPils = !!sec.querySelector('.sub-abas .pilula');
    if (temPils && !selT) return;
    const html = cartao();
    if (!html) return;
    const corpo = sec.querySelector('.ov-corpo') || sec;
    const vagas = corpo.querySelector(':scope > details.secao:last-of-type, :scope > details.ov-card:last-of-type');
    if (vagas) vagas.insertAdjacentHTML('beforebegin', html); else corpo.insertAdjacentHTML('beforeend', html);
  }
  function montar() {
    const sec = document.querySelector('#view > section.carreira') || document.querySelector('#view section.carreira');
    if (!sec || sec.querySelector('.pc-secao')) return;
    const html = cartao();
    if (!html) return;
    const ativa = /pc-secao ativa/.test(html);
    if (!ativa) { convite(sec); return; }
    if (registrado) return;   // o app já desenha a sub-aba registrada
    let abas = sec.querySelector('.sub-abas');
    if (!abas) {
      // a carreira tinha uma sub-aba só (ex.: criança na escola), então o app não desenhou pílulas:
      // cria a pílula do conteúdo que já está na tela, senão ele fica inacessível atrás do Palco
      const est = (V.escola || V.edu.facul) && !V.trab;
      const [id, ic, nome] = est ? ['estudos', '🎓', 'Estudos'] : ['trabalho', '💼', 'Trabalho'];
      const corpo = sec.querySelector('.ov-corpo') || sec;
      corpo.insertAdjacentHTML('afterbegin', `<div class="sub-abas" role="tablist"><button class="pilula sel" role="tab" aria-selected="true" data-sub="carreira:${id}">${ic} ${nome}</button></div>`);
      abas = corpo.querySelector('.sub-abas');
    }
    const mostra = SUB.carreira === 'palco' || (!SUB.carreira && SUBABA.preferida());
    abas.insertAdjacentHTML('beforeend', `<button class="pilula pc-pilula${mostra ? ' sel' : ''}" role="tab" aria-selected="${mostra}" data-sub="carreira:palco">🎤 Palco</button>`);
    if (!mostra) return;
    abas.querySelectorAll('.pilula').forEach((b) => { if (b.dataset.sub !== 'carreira:palco') { b.classList.remove('sel'); b.setAttribute('aria-selected', 'false'); } });
    while (abas.nextSibling) abas.nextSibling.remove();
    abas.insertAdjacentHTML('afterend', html);
  }

  MODULOS.push({
    id: 'palco-ui',
    init() { registrar(); },
    ligar() {
      if (!registrado) registrar();
      if (!V || V.morto || tab !== 'carreira') return;
      montar();
      $$('[data-palco]').forEach((b) => (b.onclick = () => fazer(b.dataset.palco)));
      // a pílula 🎤 Palco é a última: rola ela para a vista quando está aberta
      if (typeof SUB !== 'undefined' && SUB.carreira === 'palco' && globalThis.OVUI) OVUI.pilulaVisivel($('#view'));
    },
  });

  globalThis.__palcoUI = { cartao, escada, montar, SUBABA, registrar };
})();
