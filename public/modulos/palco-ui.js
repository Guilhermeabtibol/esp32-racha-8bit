// =====================================================================
//  Módulo: palco (interface) · E7 carreiras de palco
//  Só desenha. As regras ficam em modulos/palco.js (BACK 2), que expõe
//  globalThis.PALCO = { estado(), acoes(), fazer(id) }.
//  Sem PALCO (ou com estado() nulo e nenhuma ação), o cartão não aparece.
//  Gancho usado: ligar (monta a sub-aba 🎤 Palco em Carreira).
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

  function cartao() {
    if (!V || V.morto) return '';
    const e = tente(() => (typeof P().estado === 'function' ? P().estado() : null), null);
    const acoes = lista(tente(() => (typeof P().acoes === 'function' ? P().acoes() : []), [])).filter((a) => a && a.id !== undefined);
    if (!e && !acoes.length) return '';
    const botoes = acoes.length ? `<div class="acts pc-acoes">${acoes.map((a) => `<button class="btn pc-acao" data-palco="${esc(txt(a.id))}" ${a.off ? 'disabled' : ''}>
        <span class="pc-a-ic" aria-hidden="true">${esc(a.icone || '🎵')}</span><span class="pc-a-t"><b>${esc(txt(a.nome))}</b>${a.desc ? `<small>${esc(txt(a.desc))}</small>` : ''}</span></button>`).join('')}</div>` : '';
    if (!e) {
      // ainda sem trilha: convite com as ações de entrada
      return `<section class="pc-secao"><h3>🎤 Palco</h3><div class="card pc-card pc-convite">
        <p class="mini">Música, atuação, esporte ou internet: a fama de verdade começa com um primeiro passo.</p>${botoes}</div></section>`;
    }
    const t = trilhaDe(e);
    const prox = e.proxPasso && typeof e.proxPasso === 'object' ? (e.proxPasso.nome || e.proxPasso.texto || '') : txt(e.proxPasso);
    return `<section class="pc-secao ativa"><h3>${esc(t.icone)} Palco · ${esc(t.nome)}</h3><div class="card pc-card">
      <div class="pc-topo"><span class="pc-ic" aria-hidden="true">${esc(t.icone)}</span>
        <div class="grow"><span class="mini">Você é</span><b>${esc(txt(e.nomeNivel) || 'Iniciante')}</b></div>
        ${typeof e.fama === 'number' ? `<span class="pc-fama" title="Fama">⭐ ${Math.round(e.fama)}</span>` : ''}</div>
      ${escada(e)}
      ${contratoHtml(e.contrato)}
      ${prox ? `<p class="pc-prox"><em>Próximo degrau:</em> ${esc(prox)}</p>` : ''}
      <h4 class="pc-h">🏆 Estante</h4>${estanteHtml(e.premios)}
      ${botoes}</div></section>`;
  }

  function fazer(id) {
    if (modalAberto || !V || V.morto) return;
    const p = P();
    if (typeof p.fazer !== 'function') return;
    // acao() de app.js registra o texto no diário, salva e redesenha
    if (typeof acao === 'function') acao(() => tente(() => p.fazer(id), ''));
    else { tente(() => p.fazer(id), ''); render(); }
  }

  // sub-aba "🎤 Palco" em Carreira, sem mexer em telaCarreira():
  // a pílula é injetada nas sub-abas e o ligar() de app.js (que roda depois
  // deste gancho) já liga o data-sub="carreira:palco" a SUB.carreira.
  // Sem trilha ainda, o convite fica na sub-aba Trabalho, antes das vagas.
  function montar() {
    const sec = document.querySelector('#view > section.carreira');
    if (!sec || sec.querySelector('.pc-secao')) return;
    const html = cartao();
    if (!html) return;
    const ativa = /pc-secao ativa/.test(html);
    let abas = sec.querySelector(':scope > .sub-abas');
    if (!ativa) {
      const naTrabalho = !abas || !!abas.querySelector('.pilula.sel[data-sub="carreira:trabalho"]');
      if (!naTrabalho) return;
      // antes da lista de vagas (que é longa), para o convite não sumir lá embaixo
      const vagas = sec.querySelector(':scope > details.secao:last-of-type');
      if (vagas) vagas.insertAdjacentHTML('beforebegin', html); else sec.insertAdjacentHTML('beforeend', html);
      return;
    }
    if (!abas) {
      // a carreira tinha uma sub-aba só (ex.: criança na escola), então o app não desenhou pílulas:
      // cria a pílula do conteúdo que já está na tela, senão ele fica inacessível atrás do Palco
      const est = (V.escola || V.edu.facul) && !V.trab;
      const [id, ic, nome] = est ? ['estudos', '🎓', 'Estudos'] : ['trabalho', '💼', 'Trabalho'];
      sec.insertAdjacentHTML('afterbegin', `<div class="sub-abas" role="tablist"><button class="pilula sel" role="tab" aria-selected="true" data-sub="carreira:${id}"><i>${ic}</i><span>${nome}</span></button></div>`);
      abas = sec.firstElementChild;
    }
    // quem está estudando abre nos estudos; o Palco só abre sozinho para quem não tem escola nem emprego
    const mostra = SUB.carreira === 'palco' || (!SUB.carreira && !V.trab && !V.escola && !V.edu.facul);
    abas.insertAdjacentHTML('beforeend', `<button class="pilula pc-pilula${mostra ? ' sel' : ''}" role="tab" aria-selected="${mostra}" data-sub="carreira:palco"><i>🎤</i><span>Palco</span></button>`);
    if (!mostra) return;
    abas.querySelectorAll('.pilula').forEach((b) => { if (b.dataset.sub !== 'carreira:palco') { b.classList.remove('sel'); b.setAttribute('aria-selected', 'false'); } });
    while (abas.nextSibling) abas.nextSibling.remove();
    abas.insertAdjacentHTML('afterend', html);
  }

  MODULOS.push({
    id: 'palco-ui',
    ligar() {
      if (!V || V.morto || tab !== 'carreira') return;
      montar();
      $$('[data-palco]').forEach((b) => (b.onclick = () => fazer(b.dataset.palco)));
    },
  });

  globalThis.__palcoUI = { cartao, escada, montar };
})();
