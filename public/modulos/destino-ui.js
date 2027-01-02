// =====================================================================
//  Módulo: destino (interface) · E2 sonho, E3 retrospectiva, E4 arcos
//  Só desenha. As regras ficam em modulos/destino.js e modulos/arcos.js,
//  que expõem globalThis.DESTINO e globalThis.ARCOS (contrato no backlog).
//  Se eles ainda não existirem, um stub vazio entra no lugar e a interface
//  se esconde ou cai para o que dá para mostrar com o estado do motor.
//  Fase 2: E5 encruzilhada (.sheet.encruzilhada + m.lados), E6 década em
//  revista (.sheet.decada + m.revista) e meta da década, 🌅 Vida do Dia
//  (globalThis.VIDADODIA) na tela Nova vida, na aba Vida e na morte.
//  Fase 3: compõe os blocos de modulos/lendas-ui.js (globalThis.__lendasUI)
//  em topoNova (origens, botão do Mural), topoVida (promessas, volta por
//  cima, era) e na morte (dinastia, carta); repassa .sheet.cena/.carta.
//  Ganchos usados: topoVida, topoNova, telas.morte, secao('pessoas'),
//  ligar, init (embrulha proximoModal para ler m.lados / m.revista).
//  Fase 4: painel "Agora" recolhível no topo da aba Vida (Q1, estado em
//  S.settings.agoraAberto), curva da vida (BALANCO.curva/marcosCurva) e
//  leitura do testamento (TESTAMENTO.leitura) na tela de morte.
// =====================================================================
'use strict';
(function () {
  // ---------- acesso tolerante ao back
  const STUB_DESTINO = {
    sonhoAtual: () => null, metaDecada: () => null, momentos: () => [], retrospectiva: () => null, pedirPausa: () => false,
  };
  const STUB_ARCOS = { ativos: () => [] };
  const STUB_VD = { info: () => null, comecar: () => {}, textoCompartilhar: () => '' };
  const D = () => globalThis.DESTINO || STUB_DESTINO;
  const A = () => globalThis.ARCOS || STUB_ARCOS;
  const VD = () => globalThis.VIDADODIA || STUB_VD;
  // fase 3: blocos de modulos/lendas-ui.js (origens, dinastia, promessas, mundo, cenas, lendas)
  const LU = (nome, ...args) => tente(() => (globalThis.__lendasUI && typeof __lendasUI[nome] === 'function' ? __lendasUI[nome](...args) : ''), '');
  function tente(fn, padrao) {
    try { const r = fn(); return r === undefined || r === null ? padrao : r; } catch (e) { console.warn('[destino-ui]', e); return padrao; }
  }
  const chama = (obj, nome, padrao) => tente(() => (typeof obj()[nome] === 'function' ? obj()[nome]() : padrao), padrao);
  const lista = (x) => (Array.isArray(x) ? x : []);
  const num = (x, p = 0) => (typeof x === 'number' && isFinite(x) ? x : p);
  const pct = (x) => Math.max(0, Math.min(100, Math.round(num(x))));
  const anosTxt = (n) => `${n} ${n === 1 ? 'ano' : 'anos'}`;
  const reduzMov = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  function sonhoNormal() {
    const s = chama(D, 'sonhoAtual', null);
    if (!s || typeof s !== 'object') return null;
    const marcos = lista(s.marcos).filter(Boolean);
    let p = s.pct;
    if (typeof p !== 'number' || !isFinite(p)) p = marcos.length ? (marcos.filter((m) => m.feito).length / marcos.length) * 100 : 0;
    return { ...s, marcos, pct: pct(p), icone: s.icone || '✨', nome: s.nome || 'Seu sonho' };
  }

  // ---------- E2 · card do sonho (topo da aba Vida)
  function cardSonho(s) {
    if (!s) {
      const txt = V.idade < 12 ? 'Ainda é cedo para sonhar. A vida vai te mostrar o caminho.' : 'Você ainda não sabe o que quer da vida…';
      return `<div class="dv-sonho vazio" role="note"><span class="dv-ic" aria-hidden="true">🌫️</span><span class="dv-txt">${txt}</span></div>`;
    }
    const prox = s.marcos.find((m) => !m.feito);
    const feito = !prox && s.marcos.length;
    const acao = prox ? (prox.acao || prox.dica || prox.nome || '') : '';
    const onde = prox && prox.onde ? ` — ${prox.onde}` : '';
    return `<button class="dv-sonho${feito ? ' cumprido' : ''}" data-dv="sonho" aria-label="Seu sonho: ${esc(s.nome)}, ${s.pct}%. Toque para ver os marcos.">
      <span class="dv-ic" aria-hidden="true">${esc(s.icone)}</span>
      <span class="dv-corpo">
        <span class="dv-topo"><b>${esc(s.nome)}</b><span class="dv-pct">${s.pct}%</span></span>
        <span class="dv-barra" aria-hidden="true"><i style="width:${s.pct}%"></i></span>
        <span class="dv-prox">${feito ? '🏆 Sonho realizado!' : `<em>Próximo:</em> ${esc(acao)}${esc(onde)}`}</span>
      </span>
      <span class="chev" aria-hidden="true">›</span>
    </button>`;
  }

  // ---------- Q1 · painel "Agora" (recolhível) no topo da aba Vida
  // Recolhido: 1 linha por objetivo (máx. 3 + "+N"), sonho sempre primeiro.
  // Aberto: os cartões completos (sonho, meta, promessas, volta por cima, era).
  // Estado em S.settings.agoraAberto (padrão: recolhido).
  const MAX_LINHAS = 3;
  const agoraAberto = () => !!(S && S.settings && S.settings.agoraAberto);
  // 🗽 Liberdade financeira (BALANCO.liberdade, fase 4): só depois dos 18 e com número calculado
  function liberdade() {
    if (!V || V.idade < 18 || !globalThis.BALANCO || typeof BALANCO.liberdade !== 'function') return null;
    const l = tente(() => BALANCO.liberdade(), null);
    return l && typeof l === 'object' && num(l.numero) > 0 ? l : null;
  }
  function linhaLiberdade(l) {
    if (!l) return '';
    const p = l.livre ? 100 : pct(l.pct);
    const fc = (x) => (typeof fmtCurto === 'function' ? fmtCurto(x) : String(Math.round(x)));
    return `<div class="dv-meta ag-lib${l.livre ? ' ok' : ''}" role="group" aria-label="Liberdade financeira: ${p}%">
      <span class="dv-meta-ic" aria-hidden="true">🗽</span>
      <span class="dv-meta-c"><span class="dv-meta-t"><b>Liberdade financeira</b><em>${l.livre ? (typeof l.diaLivre === 'number' ? `✓ livre desde os ${l.diaLivre}` : '✓ livre') : `${esc(fc(num(l.investido)))} de ${esc(fc(num(l.numero)))}`}</em></span>
        <span class="dv-barra" aria-hidden="true"><i style="width:${p}%"></i></span></span>
      <b class="dv-meta-p">${p}%</b></div>`;
  }
  function itensAgora(s, meta, lib) {
    const it = [];
    if (s) it.push({ tipo: 'sonho', ic: s.icone, nome: s.nome, pct: s.pct, det: !s.marcos.find((m) => !m.feito) && s.marcos.length ? '🏆' : '' });
    else it.push({ tipo: 'sonho vazio', ic: '🌫️', nome: V.idade < 12 ? 'Cedo para sonhar' : 'Ainda sem um sonho' });
    if (meta && typeof meta === 'object' && meta.nome) {
      const temPct = typeof meta.pct === 'number' && isFinite(meta.pct);
      const ok = meta.cumprida || meta.feita || (temPct && pct(meta.pct) >= 100);
      it.push({ tipo: 'meta', ic: meta.icone || '🎯', nome: meta.nome, pct: temPct ? pct(meta.pct) : null, det: ok ? '✓' : '' });
    }
    const outros = lista(LU('itensAgora')).filter((x) => x && x.nome);
    // ordem: sonho, meta, volta por cima, promessas, Liberdade, era
    const red = outros.filter((x) => x.tipo === 'redencao'), resto = outros.filter((x) => x.tipo !== 'redencao');
    it.push(...red, ...resto.filter((x) => x.tipo !== 'era'));
    // a Liberdade só entra na lista curta quando já começou (0% é ruído)
    if (lib && (lib.livre || pct(lib.pct) > 0)) it.push({ tipo: 'liberdade', ic: '🗽', nome: 'Liberdade financeira', pct: lib.livre ? 100 : pct(lib.pct), det: lib.livre ? '✓' : '' });
    it.push(...resto.filter((x) => x.tipo === 'era'));
    return it;
  }
  function linhaAgora(x) {
    const temPct = typeof x.pct === 'number';
    return `<span class="ag-l ${esc(x.tipo || '')}"><span class="ag-ic" aria-hidden="true">${esc(x.ic || '•')}</span>
      <span class="ag-n">${esc(x.nome)}</span>
      ${temPct ? `<span class="ag-mb" aria-hidden="true"><i style="width:${x.pct}%"></i></span><b class="ag-p">${x.pct}%</b>` : ''}
      ${x.det ? `<em class="ag-d">${esc(x.det)}</em>` : ''}</span>`;
  }
  // o painel "Agora": no Início novo (L1) o topoVida fica abaixo da grade (#agoraBox) e o cartão
  // "Meu sonho" abre o painel e rola até ele. DESTINO_UI.abrirAgora() é a versão em folha.
  function topoVida() {
    if (!V) return '';
    return painelAgora();
  }
  function painelAgora() {
    const s = sonhoNormal();
    const meta = chama(D, 'metaDecada', null);
    const lib = liberdade();
    const selo = seloDiaria();
    const itens = itensAgora(s, meta, lib);
    if (agoraAberto()) {
      return `<div class="ag-painel aberto">
        <button class="ag-cab" data-ag aria-expanded="true" aria-label="Recolher o painel Agora">
          <b>Agora</b><span class="mini">${itens.length} ${itens.length === 1 ? 'coisa em jogo' : 'coisas em jogo'}</span><span class="ag-rec">Recolher <i aria-hidden="true">⌃</i></span></button>
        <div class="ag-corpo">${selo}${cardSonho(s)}${metaHtml(meta)}${linhaLiberdade(lib)}${LU('blocoVida')}</div>
      </div>`;
    }
    const vis = itens.slice(0, MAX_LINHAS), resto = itens.length - vis.length;
    const rot = itens.map((x) => `${x.nome}${typeof x.pct === 'number' ? ` ${x.pct}%` : ''}`).join('; ');
    return `<button class="ag-painel" data-ag aria-expanded="false" aria-label="Agora: ${esc(rot)}. Toque para ver tudo.">
      <span class="ag-linhas">${vis.map(linhaAgora).join('')}</span>
      <span class="ag-lado" aria-hidden="true">${V.diaria ? '<span class="ag-vd" title="Vida do Dia">🌅</span>' : ''}${resto > 0 ? `<span class="ag-mais">+${resto}</span>` : ''}<span class="ag-chev">⌄</span></span>
    </button>`;
  }

  // ---------- cartão "🚀 Meu sonho" da grade do Início (L1 chama DESTINO_UI.cartaoSonho())
  function cartaoSonho() {
    if (!V || V.morto || !globalThis.OVUI) return '';
    const s = sonhoNormal();
    const n = itensAgora(s, chama(D, 'metaDecada', null), liberdade()).length;
    let sub, selo = '', seloCls = '', seloRot = '';
    if (!s) sub = V.idade < 12 ? 'Cedo para sonhar' : 'Ainda sem um sonho';
    else {
      const feitos = s.marcos.filter((m) => m.feito).length, tot = s.marcos.length;
      const cumprido = tot && feitos >= tot;
      sub = cumprido ? `${esc(s.nome)} · ✓ Realizado` : `${esc(s.nome)}${tot ? ` · etapa ${Math.min(tot, feitos + 1)} de ${tot}` : ''}`;
      selo = cumprido ? '✓' : `${s.pct}%`; seloCls = cumprido ? 'ok' : ''; seloRot = cumprido ? 'Sonho realizado' : `${s.pct}% do sonho`;
    }
    return OVUI.cartao({ ic: s ? esc(s.icone) : '🚀', tit: 'Meu sonho', sub, selo, seloCls, seloRot, sec: 'inicio', attrs: 'data-dv-agora',
      acao: n > 1 ? `Agora: ${n} coisas ›` : 'Ver ›', rot: `Meu sonho: ${s ? `${s.nome}, ${s.pct}%` : 'ainda sem um sonho'}. Abrir o painel Agora` });
  }
  // folha "Agora": sonho com os marcos, meta da década, Liberdade, promessas, volta por cima e a era
  function abrirAgora() {
    if (!V || V.morto || modalAberto) return;
    const s = sonhoNormal(), meta = chama(D, 'metaDecada', null), lib = liberdade();
    let sonho;
    if (!s) sonho = cardSonho(null);
    else {
      const prox = s.marcos.find((m) => !m.feito);
      sonho = `<section class="ov-card ovl2-card ag-sonho" aria-label="Seu sonho: ${esc(s.nome)}, ${s.pct}%">
        <div class="ag-s-topo"><span class="c-ic" aria-hidden="true">${esc(s.icone)}</span><span class="grow"><span class="mini">🚀 Meu sonho</span><b>${esc(s.nome)}</b></span><b class="ag-s-pct">${s.pct}%</b></div>
        ${s.frase ? `<p class="dv-frase">${esc(s.frase)}</p>` : ''}
        <span class="dv-barra" aria-hidden="true"><i style="width:${s.pct}%"></i></span>
        ${s.marcos.length ? `<ol class="dv-marcos">${s.marcos.map((m, i) => {
          const estado = m.feito ? 'feito' : m === prox ? 'agora' : 'falta';
          const sub = m.feito ? (typeof m.idade === 'number' ? `✓ Feito aos ${anosTxt(m.idade)}` : '✓ Feito')
            : m === prox ? `➜ ${m.acao || m.dica || 'É o próximo passo'}${m.onde ? ` — ${m.onde}` : ''}` : 'Ainda não';
          return `<li class="dv-marco ${estado}"><span class="dv-bola" aria-hidden="true">${m.feito ? '✓' : i + 1}</span><div><b>${esc(m.nome || `Marco ${i + 1}`)}</b><span class="mini">${esc(sub)}</span></div></li>`;
        }).join('')}</ol>` : ''}</section>`;
    }
    const resto = [metaHtml(meta), linhaLiberdade(lib)].filter(Boolean).join('');
    const html = `<div class="ag-folha" data-sec="inicio">${seloDiaria()}${sonho}
      ${resto ? `<section class="ov-card ovl2-card ag-metas">${resto}</section>` : ''}
      ${LU('blocoPromessas')}${LU('blocoRedencao')}${LU('blocoEra')}</div>`;
    modal({ titulo: '🧭 Agora', html, opcoes: [{ t: 'Fechar', f: () => '' }], classe: 'ovl2-folha ini ag-sheet' });
  }
  // destaque do sonho para o Início (telas.md §2.3 · item 6): { eti, tit, pct, onde, acao } ou null
  function destaqueSonho() {
    const s = sonhoNormal();
    if (!s) return null;
    const i = s.marcos.findIndex((m) => !m.feito);
    if (i < 0) return null;
    const m = s.marcos[i];
    return { eti: `🚀 Meu sonho · etapa ${i + 1} de ${s.marcos.length}`, tit: m.acao || m.nome || s.nome, pct: s.pct, onde: m.onde || '', sonho: s.nome, icone: s.icone };
  }
  function alternarAgora() {
    if (!S.settings) S.settings = {};
    S.settings.agoraAberto = !agoraAberto();
    if (typeof save === 'function') tente(() => save(), null);
    render();
    const b = document.querySelector('[data-ag]');
    if (b) tente(() => b.focus({ preventScroll: true }), null);
  }

  // ---------- E6 · meta da década (linha com barra, logo abaixo do sonho)
  // DESTINO.metaDecada() → { id, nome, desc, prazo, pct }; prazo = idade-limite (ou texto)
  function prazoTxt(prazo) {
    if (typeof prazo === 'number' && isFinite(prazo)) {
      if (prazo > 200) return `até ${prazo}`;
      const falta = V ? prazo - V.idade : 0;
      return `até os ${prazo}${V ? (falta > 1 ? ` · faltam ${falta} anos` : falta === 1 ? ' · último ano' : falta <= 0 ? ' · prazo esgotado' : '') : ''}`;
    }
    return typeof prazo === 'string' ? prazo : '';
  }
  function metaHtml(meta) {
    if (!meta || typeof meta !== 'object' || !meta.nome) return '';
    const temPct = typeof meta.pct === 'number' && isFinite(meta.pct);
    const p = temPct ? pct(meta.pct) : 0;
    const ok = meta.cumprida || meta.feita || (temPct && p >= 100);
    const prazo = ok ? '✓ Meta cumprida' : prazoTxt(meta.prazo);
    return `<div class="dv-meta${ok ? ' ok' : ''}" role="group" aria-label="Meta da década: ${esc(meta.nome)}${temPct ? `, ${p}%` : ''}">
      <span class="dv-meta-ic" aria-hidden="true">${esc(meta.icone || '🎯')}</span>
      <span class="dv-meta-c"><span class="dv-meta-t"><b>${esc(meta.nome)}</b>${prazo ? `<em>${esc(prazo)}</em>` : ''}</span>
        ${temPct ? `<span class="dv-barra" aria-hidden="true"><i style="width:${p}%"></i></span>` : ''}
        ${meta.desc && !ok ? `<span class="dv-meta-d">${esc(meta.desc)}</span>` : ''}</span>
      ${temPct ? `<b class="dv-meta-p">${p}%</b>` : ''}</div>`;
  }

  // ---------- 🌅 Vida do Dia
  function vdInfo() {
    const i = chama(VD, 'info', null);
    return i && typeof i === 'object' ? i : null;
  }
  // '2026-12-31', '20261231', '31/12/2026', Date ou número AAAAMMDD → '31/12'
  function dataCurta(d) {
    if (d instanceof Date && !isNaN(d)) return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    const t = String(d === undefined || d === null ? '' : d).trim();
    let m = t.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
    if (m) return `${m[3]}/${m[2]}`;
    m = t.match(/^(\d{1,2})\/(\d{1,2})/);
    if (m) return `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}`;
    return t;
  }
  // data da Vida do Dia desta vida (V.diaria pode ser true, a data, ou um objeto com .data)
  function dataDiaria() {
    if (!V || !V.diaria) return '';
    const d = V.diaria;
    if (typeof d === 'string' || typeof d === 'number' || d instanceof Date) return dataCurta(d);
    if (typeof d === 'object' && d.data) return dataCurta(d.data);
    const i = vdInfo();
    return i && i.data ? dataCurta(i.data) : '';
  }
  function seloDiaria() {
    if (!V || !V.diaria) return '';
    const d = dataDiaria();
    return `<div class="vd-selo" role="note">🌅 Vida do Dia${d ? ` · ${esc(d)}` : ''}</div>`;
  }
  // 🌅 Vida do Dia como cartão de destaque (o único da tela Nova vida)
  function cartaoDiaria() {
    const i = vdInfo();
    if (!i) return '';
    const d = dataCurta(i.data || new Date());
    const nome = [i.nome, i.sobrenome].filter(Boolean).join(' ');
    const seq = Math.max(0, Math.round(num(i.sequencia)));
    const mh = i.melhorHoje && typeof i.melhorHoje === 'object' ? i.melhorHoje : null;
    const l = mh ? (mh.letra || (typeof mh.nota === 'number' ? letraDe(mh.nota) : '')) : '';
    const av = typeof rosto === 'function' ? rosto({ nome: i.nome, sobrenome: i.sobrenome, sexo: i.sexo === 'F' ? 'F' : 'M', idade: 30 }, 40) : typeof avatar === 'function' ? avatar(i.sexo === 'F' ? 'F' : 'M', 30) : i.sexo === 'F' ? '👩' : '👨';
    return `<section class="ov-destaque vd-card ovl2-vd" aria-labelledby="vdTit">
      <div class="d-eti">🌅 Vida do Dia${d ? ` · ${esc(d)}` : ''}${seq ? ` · <span aria-label="Sequência de ${seq} ${seq === 1 ? 'dia' : 'dias'}">🔥 ${seq} ${seq === 1 ? 'dia' : 'dias'}</span>` : ''}</div>
      <div class="vd-quem"><span class="vd-av" aria-hidden="true">${av}</span>
        <div class="grow"><span class="vd-hoje">Hoje, todo mundo nasce como</span><h2 id="vdTit">${esc(nome || 'Alguém')}</h2>${i.cidade ? `<span class="vd-hoje">📍 ${esc(i.cidade)}</span>` : ''}</div></div>
      ${mh ? `<p class="vd-melhor">🏅 Seu melhor hoje: <b>${esc(l && l.length <= 2 ? l : '·')}</b>${typeof mh.nota === 'number' ? ` · ${Math.round(mh.nota)}/100` : ''}${mh.titulo ? ` · <i>${esc(mh.titulo)}</i>` : ''}</p>`
        : '<p>A mesma vida, com a mesma sorte, para todo mundo que jogar hoje. Compare com os amigos.</p>'}
      <div class="d-bts um"><button class="d-sim vd-jogar" data-vd="jogar">${i.jogadaHoje ? '🔁 Jogar de novo' : '🌅 Viver a Vida do Dia'}</button></div>
    </section>`;
  }
  function comecarDiaria() {
    if (modalAberto) return;
    const vd = VD();
    if (typeof vd.comecar !== 'function') return;
    tente(() => vd.comecar(), null);
    // se o back não trocou de tela, vai para a vida nova
    if (V && !V.morto && tab === 'nova') { tab = 'vida'; render(); }
  }

  function abrirSonho() {
    const s = sonhoNormal();
    if (!s) return;
    const prox = s.marcos.find((m) => !m.feito);
    const itens = s.marcos.map((m, i) => {
      const estado = m.feito ? 'feito' : m === prox ? 'agora' : 'falta';
      const sub = m.feito ? (typeof m.idade === 'number' ? `Feito aos ${anosTxt(m.idade)}` : 'Feito')
        : m === prox ? (m.acao || m.dica ? `${m.acao || m.dica}${m.onde ? ` — ${m.onde}` : ''}` : 'É o próximo passo') : 'Ainda não';
      return `<li class="dv-marco ${estado}"><span class="dv-bola" aria-hidden="true">${m.feito ? '✓' : i + 1}</span>
        <div><b>${esc(m.nome || `Marco ${i + 1}`)}</b><span class="mini">${esc(sub)}</span></div></li>`;
    }).join('');
    modal({
      titulo: `${s.icone} ${s.nome}`,
      html: `<div class="dv-folha">
        ${s.frase ? `<p class="dv-frase">${esc(s.frase)}</p>` : ''}
        <div class="dv-folha-pct"><span class="dv-barra" aria-hidden="true"><i style="width:${s.pct}%"></i></span><b>${s.pct}%</b></div>
        ${itens ? `<ol class="dv-marcos">${itens}</ol>` : '<p class="muted">Os marcos deste sonho aparecem aqui.</p>'}
      </div>`,
      opcoes: [{ t: 'Fechar', f: () => '' }],
    });
  }

  // ---------- E3 · nota, letra e título
  const LETRAS = [[90, 'S'], [75, 'A'], [55, 'B'], [35, 'C'], [15, 'D']];
  const letraDe = (n) => { for (const [min, l] of LETRAS) if (n >= min) return l; return 'Vida em branco'; };
  const classeLetra = (l) => (/^[SABCD]$/.test(l) ? `l-${l}` : 'l-branco');

  function retro() {
    const r = Object.assign({}, chama(D, 'retrospectiva', null) || {});
    const c = S.cemiterio && S.cemiterio[0];
    if (c && V && c.nome === nomeCompleto(V) && c.nasc === V.anoNasc) {
      if (r.nota === undefined) r.nota = c.nota;
      if (!r.letra) r.letra = c.letra;
      if (!r.titulo) r.titulo = c.titulo;
      if (!r.sonho && c.sonho && typeof c.sonho === 'object') r.sonho = c.sonho;
    }
    if (typeof r.nota === 'number' && !r.letra) r.letra = letraDe(r.nota);
    r.top = lista(r.top).length ? lista(r.top) : lista(chama(D, 'momentos', [])).slice().sort((a, b) => num(b.peso) - num(a.peso)).slice(0, 5);
    r.caminhos = lista(r.caminhosNaoTrilhados).filter((x) => typeof x === 'string' && x);
    r.eixos = eixos(r);
    return r;
  }

  // 4 eixos: usa r.eixos do back quando houver ({sonho, pessoas, marca, paz} ou lista);
  // senão estima com o que o motor tem, para a tela não ficar vazia
  const EIXOS = [
    // mesmos pesos de calcNota() em destino.js
    { id: 'sonho', nome: 'Sonho', icone: '✨', peso: '25%' },
    { id: 'pessoas', nome: 'Pessoas', icone: '🫂', peso: '20%' },
    { id: 'marca', nome: 'Marca no mundo', icone: '🌎', peso: '15%' },
    { id: 'paz', nome: 'Paz', icone: '🕊️', peso: '20%' },
    { id: 'trajetoria', nome: 'Trajetória', icone: '🧭', peso: '20%' },
  ];
  function eixos(r) {
    const e = r.eixos;
    const val = {};
    if (Array.isArray(e)) for (const x of e) { if (x && x.id) val[x.id] = x.v !== undefined ? x.v : x.valor !== undefined ? x.valor : x.pct; }
    else if (e && typeof e === 'object') Object.assign(val, e);
    const temBack = EIXOS.some((x) => typeof val[x.id] === 'number');
    if (!temBack) {
      if (!V || typeof r.nota !== 'number') return null;   // sem nota não inventa eixos
      const rels = V.pessoas.filter((p) => p.tipo !== 'pet' && p.tipo !== 'ex' && typeof p.rel === 'number').map((p) => p.rel);
      val.sonho = r.sonho ? num(r.sonho.pct) : 0;
      val.pessoas = rels.length ? rels.reduce((a, b) => a + b, 0) / rels.length : 0;
      val.marca = Math.min(100, num(V.fama) * 0.6 + Math.max(0, Math.log10(Math.max(1, typeof patrimonio === 'function' ? patrimonio() : 0)) - 3) * 10);
      val.paz = (num(V.st && V.st.feliz) + num(V.karma, 50)) / 2;
    }
    return EIXOS.map((x) => ({ ...x, v: pct(val[x.id]) }));
  }

  // ---------- E3 · tela de morte (substitui telaMorte de app.js) · hero "memória" com lápide de CSS
  let animouMorte = '';
  const secMorte = (tit, corpo, p, cls = '') => `<section class="ov-card ovl2-card dv-in ${cls}" ${p}><h3 class="ovl2-t">${tit}</h3>${corpo}</section>`;
  function telaMorte() {
    const r = retro();
    const filhos = V.pessoas.filter((p) => p.vivo && p.tipo === 'filho');
    const c = S.cemiterio[0] && S.cemiterio[0].nome === nomeCompleto(V) ? S.cemiterio[0] : null;
    const chave = `${nomeCompleto(V)}|${V.anoNasc}|${V.idade}`;
    const anima = animouMorte !== chave;
    animouMorte = chave;
    const temNota = typeof r.nota === 'number' || !!r.letra;
    const frase = r.epitafio || (typeof fraseKarma === 'function' ? fraseKarma(V.karma) : '');
    const nFilhos = V.pessoas.filter((p) => p.tipo === 'filho').length;
    const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
    const ficha = [
      c && c.cargo && c.cargo !== '—' ? kv('💼 Ocupação', esc(c.cargo)) : '',
      kv('💰 Patrimônio', fmtCurto(patrimonio())),
      kv('👶 Filhos', String(nFilhos)),
      kv('🌳 Geração', `${V.geracao || 1}ª`),
      kv('📍 Cidade', esc(V.cidade)),
      r.sonho && r.sonho.nome ? kv(`${r.sonho.cumprido ? '🏆' : '✨'} Sonho`, `${esc(r.sonho.nome)} · ${r.sonho.cumprido ? '✓ realizado' : `✗ ${pct(r.sonho.pct)}%`}`) : '',
      V.diaria ? kv('🌅 Vida do Dia', esc(dataDiaria() || 'sim')) : '',
      V.deus ? kv('✨ Modo Deus', 'fora dos recordes') : '',
    ].join('');
    const top = r.top.slice(0, 5).slice().sort((a, b) => num(a.idade) - num(b.idade));
    const letra = r.letra || '';
    let d = 0; const prox = (passo = 0.25) => `style="--d:${(d += passo).toFixed(2)}s"`;
    const cv = tente(curvaHtml, '');
    const he = tente(() => leituraHtml(prox), '');

    return `<section class="morte dv-morte ovl2-tela ovl2-morte${anima ? ' anima' : ''}${V.deus ? ' dz-morte' : ''}" data-sec="memoria">
      <header class="ov-hero ovl2-hero ovl2-lapide" data-sec="memoria">
        ${V.deus ? '<p class="dz-faixa-morte" role="note">✨ Vida no Modo Deus · não entra nos recordes</p>' : ''}
        <div class="l-pedra dv-in" style="--d:0s" aria-hidden="true"><span>🕊️</span></div>
        <span class="h-rot">Aqui descansa</span>
        <h1>${esc(nomeCompleto(V))}</h1>
        <p class="h-sub">${V.anoNasc} – ${anoAtual()} · viveu ${anosTxt(V.idade)} · ${esc(V.causa)}</p>
        ${temNota ? `<div class="dv-letra ovl2-letra ${classeLetra(letra)}${letra.length > 2 ? ' longa' : ''}" ${prox(0.35)} role="img" aria-label="Nota da vida: ${esc(letra)}${typeof r.nota === 'number' ? `, ${Math.round(r.nota)} de 100` : ''}">
          <span>${esc(letra)}</span>${typeof r.nota === 'number' ? `<small>${Math.round(r.nota)}/100</small>` : ''}</div>` : ''}
        ${r.titulo ? `<p class="dv-titulo dv-in" ${prox(0.45)}>${esc(r.titulo)}</p>` : ''}
        ${frase ? `<p class="l-frase">“${esc(frase)}”</p>` : ''}
      </header>
      <div class="ov-corpo ovl2-corpo">
        <section class="ov-card ovl2-ficha dv-in" ${prox(0.2)} aria-label="Ficha da vida">${ficha}</section>

        ${r.eixos ? secMorte('⚖️ O que pesou', `<div class="dv-eixos">${r.eixos.map((x, i) => `<div class="dv-eixo">
            <span>${x.icone} ${x.nome}<em>${x.peso}</em></span><span class="dv-barra"><i style="width:${x.v}%;--d:${(d + 0.15 * (i + 1)).toFixed(2)}s"></i></span><b>${x.v}</b></div>`).join('')}</div>`, prox()) : ''}

        ${cv ? secMorte('📈 A curva da vida', cv, prox(0.4), 'ovl2-curva') : ''}

        ${top.length ? secMorte('🌟 Os maiores momentos', `<ol class="dv-momentos">${top.map((m) => `<li>
            <span class="dv-m-ic" aria-hidden="true">${esc(m.icone || '⭐')}</span>
            <div><span class="mini">${typeof m.idade === 'number' ? `Aos ${anosTxt(m.idade)}` : ''}${m.ano ? ` · ${m.ano}` : ''}</span><p>${esc(m.texto || '')}</p></div>
            ${num(m.peso) >= 4 ? '<span class="dv-peso" role="img" aria-label="momento enorme">★</span>' : ''}</li>`).join('')}</ol>`, prox(0.5)) : ''}

        ${he}

        ${r.caminhos.length ? secMorte('🛤️ Caminhos não trilhados', `<div class="dv-caminhos">${r.caminhos.map((t) => `<p>${esc(t)}</p>`).join('')}</div>`, prox(0.3)) : ''}

        <div class="dv-fim dv-in" ${prox(0.3)}>
          ${LU('blocoMorte')}
          ${filhos.length ? `<h3 class="ov-h">👪 Continuar a família</h3><div class="ov-lista">${filhos.map((f) => `<button class="ov-item ovl2-linha-bt" data-herdeiro="${f.id}">
            <span class="i-av" aria-hidden="true">${avatarPessoa(f)}</span><span class="i-c"><b>${esc(f.nome)}</b><span>${rotulo(f)} · ${anosTxt(f.idade)}</span></span><span class="chev" aria-hidden="true">›</span></button>`).join('')}</div>` : ''}
          <button class="ov-bt pri ovl2-grande" data-a="novaVida">🌱 Começar uma nova vida</button>
          <div class="ov-bts ovl2-bts">
            <button class="ov-bt" data-a="verDiario">📖 Diário</button>
            ${temNota ? '<button class="ov-bt dv-share" data-dv="compartilhar">📤 Compartilhar</button>' : ''}
            ${LU('botaoLendas', 'ov-bt')}
          </div>
        </div>
      </div>
    </section>`;
  }

  // ---------- fase 4 · R9 curva da vida (patrimônio e felicidade, dois gráficos, um eixo cada)
  const fcB = (v) => {
    v = num(v);
    const a = Math.abs(v), s = v < 0 ? '-' : '';
    if (a >= 1e9) return `${s}R$ ${(a / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} bi`;
    return typeof fmtCurto === 'function' ? fmtCurto(v) : String(Math.round(v));
  };
  function eixoCurto(v) {
    const a = Math.abs(v), s = v < 0 ? '-' : '', f = (x) => x.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    if (a >= 1e9) return `${s}${f(a / 1e9)} bi`;
    if (a >= 1e6) return `${s}${f(a / 1e6)} mi`;
    if (a >= 1e3) return `${s}${Math.round(a / 1e3)} mil`;
    return `${s}${Math.round(a)}`;
  }
  function bonitoC(v) {
    if (!(v > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }
  function curvaDados() {
    if (!globalThis.BALANCO || typeof BALANCO.curva !== 'function') return null;
    const c = lista(tente(() => BALANCO.curva(), [])).filter((x) => x && typeof x.i === 'number').sort((a, b) => a.i - b.i);
    if (c.length < 3) return null;
    const ms = lista(tente(() => (typeof BALANCO.marcosCurva === 'function' ? BALANCO.marcosCurva() : []), [])).filter((m) => m && typeof m.i === 'number');
    return { c, ms };
  }
  function curvaHtml() {
    const d = curvaDados();
    if (!d) return '';
    const { c } = d;
    const W = 340, ESQ = 40, DIR = 8, i0 = c[0].i, i1 = Math.max(c[c.length - 1].i, i0 + 1);
    const x = (i) => ESQ + ((i - i0) / (i1 - i0)) * (W - ESQ - DIR);
    // marcos: no máximo 7, os rótulos que encostam descem uma linha
    const ms = d.ms.filter((m) => m.i >= i0 && m.i <= i1).slice(0, 7);
    let ultX = [-99, -99];
    const linhaM = ms.map((m) => { const mx = x(m.i); const r = mx - ultX[0] >= 16 ? 0 : mx - ultX[1] >= 16 ? 1 : 0; ultX[r] = mx; return r; });
    const TOPO_P = ms.length ? (linhaM.some((r) => r) ? 34 : 20) : 8;
    const marcas = (topo, base, comRotulo) => ms.map((m, k) => {
      const mx = x(m.i).toFixed(1);
      let g = `<line class="cv-marco" x1="${mx}" x2="${mx}" y1="${comRotulo ? topo - 4 : topo}" y2="${base}"/>`;
      if (comRotulo) g += `<text class="cv-marco-t" x="${mx}" y="${topo - 8 - linhaM[k] * 14}" text-anchor="middle">${esc(m.ic || '•')}<title>${esc(`${m.t || ''} · ${m.i} anos`)}</title></text>`;
      return g;
    }).join('');
    // 1) patrimônio
    const Hp = 120, BASEp = 6;
    const ps = c.map((p) => num(p.p));
    let lo = Math.min(0, ...ps), hi = Math.max(...ps, 1);
    const passo = bonitoC((hi - lo) / 2);
    if (lo < 0 && -lo < passo * 0.15) lo = 0;   // dívida miúda de criança não vale uma faixa
    lo = Math.floor(lo / passo) * passo; hi = Math.ceil(hi / passo) * passo;
    const yp = (v) => TOPO_P + (1 - (v - lo) / (hi - lo || 1)) * (Hp - TOPO_P - BASEp);
    let gp = '';
    for (let v = lo; v <= hi + passo / 2; v += passo) gp += `<line class="${Math.abs(v) < passo / 2 ? 'bl-zero' : 'bl-grid'}" x1="${ESQ}" x2="${W - DIR}" y1="${yp(v).toFixed(1)}" y2="${yp(v).toFixed(1)}"/><text class="bl-ax" x="${ESQ - 4}" y="${(yp(v) + 3).toFixed(1)}" text-anchor="end">${eixoCurto(v)}</text>`;
    gp += marcas(TOPO_P, Hp - BASEp, true);
    const ptsP = c.map((p) => `${x(p.i).toFixed(1)},${yp(num(p.p)).toFixed(1)}`).join(' ');
    gp += `<polyline class="cv-linha" points="${ptsP}"/>`;
    const maxI = ps.indexOf(Math.max(...ps));
    gp += `<circle class="cv-ponto" cx="${x(c[maxI].i).toFixed(1)}" cy="${yp(ps[maxI]).toFixed(1)}" r="3.5"><title>Pico: ${esc(fcB(ps[maxI]))} aos ${c[maxI].i}</title></circle>`;
    // 2) felicidade (0 a 100)
    const Hf = 96, TOPO_F = 6, BASE_F = 20;
    const yf = (v) => TOPO_F + (1 - Math.max(0, Math.min(100, v)) / 100) * (Hf - TOPO_F - BASE_F);
    let gf = '';
    for (const v of [0, 50, 100]) gf += `<line class="bl-grid" x1="${ESQ}" x2="${W - DIR}" y1="${yf(v)}" y2="${yf(v)}"/><text class="bl-ax" x="${ESQ - 4}" y="${yf(v) + 3}" text-anchor="end">${v}</text>`;
    gf += marcas(TOPO_F, Hf - BASE_F, false);
    gf += `<polyline class="cv-linha f" points="${c.map((p) => `${x(p.i).toFixed(1)},${yf(num(p.f)).toFixed(1)}`).join(' ')}"/>`;
    const meio = Math.round((i0 + i1) / 2);
    gf += [i0, meio, i1].map((i) => `<text class="bl-ax" x="${x(i).toFixed(1)}" y="${Hf - 6}" text-anchor="middle">${i}${i === i1 ? ' anos' : ''}</text>`).join('');
    const fs = c.map((p) => num(p.f)), fMed = Math.round(fs.reduce((a, b) => a + b, 0) / fs.length);
    return `<div class="cv-card">
      <figure class="cv-graf"><figcaption><b>💰 Patrimônio</b><span class="mini">pico ${esc(fcB(ps[maxI]))} aos ${c[maxI].i}</span></figcaption>
        <svg viewBox="0 0 ${W} ${Hp}" role="img" aria-label="Patrimônio ao longo da vida: de ${esc(fcB(ps[0]))} a ${esc(fcB(ps[ps.length - 1]))}, pico de ${esc(fcB(ps[maxI]))} aos ${c[maxI].i} anos">${gp}</svg></figure>
      <figure class="cv-graf"><figcaption><b>😊 Felicidade</b><span class="mini">média ${fMed} de 100</span></figcaption>
        <svg viewBox="0 0 ${W} ${Hf}" role="img" aria-label="Felicidade ao longo da vida, média ${fMed} de 100">${gf}</svg></figure>
      ${ms.length ? `<ul class="cv-marcos">${ms.map((m) => `<li>${esc(m.ic || '•')} <b>${m.i}</b> ${esc(m.t || '')}</li>`).join('')}</ul>` : ''}
    </div>`;
  }

  // ---------- fase 4 · F4 leitura do testamento (TESTAMENTO.leitura)
  function leituraHtml(prox) {
    if (!globalThis.TESTAMENTO || typeof TESTAMENTO.leitura !== 'function') return '';
    const ls = lista(tente(() => TESTAMENTO.leitura(), null)).filter((l) => l && l.nome);
    if (!ls.length) return '';
    return `<section class="ov-card ovl2-card dv-in" ${prox(0.4)}><h3 class="ovl2-t">📜 A leitura do testamento</h3>
      <div class="tm-leitura"><p class="tm-l-intro">O tabelião abre o envelope lacrado e lê em voz alta.</p>
      ${ls.map((l) => `<div class="tm-l dv-in" ${prox(0.35)}><span class="tm-l-re" aria-hidden="true">${esc(l.reacao || '🙂')}</span>
        <b>${esc(l.nome)}</b><span class="tm-l-v">${typeof l.valor === 'number' ? (l.valor > 0 ? esc(fcB(l.valor)) : 'nada') : ''}</span>
        ${l.texto ? `<p>“${esc(l.texto)}”</p>` : ''}</div>`).join('')}</div></section>`;
  }

  // ---------- E3 · cartão para compartilhar (canvas, tudo no aparelho)
  function quebra(ctx, texto, larg) {
    const pal = String(texto).split(/\s+/), linhas = [];
    let l = '';
    for (const p of pal) {
      const t = l ? `${l} ${p}` : p;
      if (ctx.measureText(t).width > larg && l) { linhas.push(l); l = p; } else l = t;
    }
    if (l) linhas.push(l);
    return linhas;
  }
  function cor(nome, padrao) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
    return v || padrao;
  }
  // cor com transparência (as variáveis dos temas são #rrggbb)
  const alfa = (c, a) => (/^#[0-9a-f]{6}$/i.test(c) ? c + a : c);
  function desenharCartao() {
    const r = retro();
    const W = 1080, H = 1350, M = 84;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const fonte = getComputedStyle(document.body).fontFamily || 'sans-serif';
    const bg = cor('--bg', '#0e1a1b'), sup = cor('--surface', '#152426'), txt = cor('--text', '#e8f1ef'),
      mut = cor('--muted', '#9db3b0'), pri = cor('--primary', '#ff7d5c'), ac = cor('--accent', '#5fe0b5');
    // fundo
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, alfa(ac, '33')); g.addColorStop(1, alfa(pri, '22'));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = sup;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(M - 24, M - 24, W - 2 * (M - 24), H - 2 * (M - 24), 48); ctx.fill(); }
    else ctx.fillRect(M - 24, M - 24, W - 2 * (M - 24), H - 2 * (M - 24));
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    let y = M + 50;
    ctx.fillStyle = ac; ctx.font = `800 34px ${fonte}`;
    ctx.fillText('OUTRA VIDA', W / 2, y);
    if (V.deus) { ctx.fillStyle = '#e0a92a'; ctx.font = `800 28px ${fonte}`; ctx.fillText('✨ MODO DEUS', W / 2, y + 40); y += 40; }
    if (V.diaria) {
      // faixa "Vida do Dia 31/12"
      const d = dataDiaria();
      const rot = `🌅 VIDA DO DIA${d ? ` ${d}` : ''}`;
      ctx.font = `900 32px ${fonte}`;
      const lw = ctx.measureText(rot).width + 64, fy = y + 26, fh = 58;
      ctx.fillStyle = '#f6a609';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(W / 2 - lw / 2, fy, lw, fh, 29); ctx.fill(); } else ctx.fillRect(W / 2 - lw / 2, fy, lw, fh);
      ctx.fillStyle = '#1a1200'; ctx.textBaseline = 'middle';
      ctx.fillText(rot, W / 2, fy + fh / 2 + 2);
      ctx.textBaseline = 'alphabetic';
      y += fh + 30;
    }
    y += 90;
    ctx.fillStyle = txt; ctx.font = `900 64px ${fonte}`;
    for (const l of quebra(ctx, nomeCompleto(V), W - 2 * M)) { ctx.fillText(l, W / 2, y); y += 72; }
    ctx.fillStyle = mut; ctx.font = `600 36px ${fonte}`;
    ctx.fillText(`${V.anoNasc} – ${anoAtual()} · ${anosTxt(V.idade)} · ${V.cidade}`, W / 2, y);
    y += 60;
    // letra
    const letra = r.letra || '?';
    const cl = { S: '#ffc857', A: ac, B: cor('--c-intel', '#6cb8ff'), C: cor('--c-beleza', cor('--warn', '#d68cff')), D: cor('--bad', '#ff7b7b') }[letra] || mut;
    const R0 = 125, cy = y + R0;
    ctx.beginPath(); ctx.arc(W / 2, cy, R0, 0, Math.PI * 2); ctx.fillStyle = alfa(cl, '26'); ctx.fill();
    ctx.lineWidth = 12; ctx.strokeStyle = cl; ctx.stroke();
    ctx.fillStyle = cl; ctx.textBaseline = 'middle';
    ctx.font = `900 ${letra.length > 2 ? 48 : 160}px ${fonte}`;
    if (letra.length > 2) { const ls = quebra(ctx, letra, R0 * 1.6); ls.forEach((l, i) => ctx.fillText(l, W / 2, cy + (i - (ls.length - 1) / 2) * 60)); }
    else ctx.fillText(letra, W / 2, cy + 8);
    ctx.textBaseline = 'alphabetic';
    y = cy + R0 + 52;
    if (typeof r.nota === 'number') { ctx.fillStyle = mut; ctx.font = `700 34px ${fonte}`; ctx.fillText(`${Math.round(r.nota)} de 100`, W / 2, y); y += 64; }
    else y += 30;
    // título
    if (r.titulo) {
      ctx.fillStyle = txt; ctx.font = `italic 800 46px ${fonte}`;
      for (const l of quebra(ctx, `“${r.titulo}”`, W - 2 * M - 40).slice(0, 3)) { ctx.fillText(l, W / 2, y); y += 58; }
      y += 30;
    }
    // 3 momentos
    const top = r.top.slice().sort((a, b) => num(b.peso) - num(a.peso)).slice(0, 3).sort((a, b) => num(a.idade) - num(b.idade));
    if (top.length) {
      ctx.textAlign = 'left';
      ctx.strokeStyle = alfa(mut, '55'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(M + 20, y - 20); ctx.lineTo(W - M - 20, y - 20); ctx.stroke();
      y += 30;
      for (const m of top) {
        if (y > H - M - 60) break;
        ctx.font = `44px ${fonte}`; ctx.fillStyle = txt;
        ctx.fillText(m.icone || '⭐', M + 20, y + 6);
        ctx.font = `800 28px ${fonte}`; ctx.fillStyle = ac;
        ctx.fillText(typeof m.idade === 'number' ? `AOS ${m.idade}` : '', M + 100, y - 20);
        ctx.font = `600 34px ${fonte}`; ctx.fillStyle = txt;
        const ls = quebra(ctx, m.texto || '', W - 2 * M - 120).slice(0, 2);
        ls.forEach((l, i) => ctx.fillText(l, M + 100, y + 22 + i * 42));
        y += 66 + ls.length * 42;
      }
      ctx.textAlign = 'center';
    }
    // rodapé
    ctx.fillStyle = mut; ctx.font = `600 28px ${fonte}`;
    ctx.fillText('Outra Vida · uma vida por toque', W / 2, H - M + 30);
    return cv;
  }
  async function compartilhar() {
    let cv;
    try { cv = desenharCartao(); } catch (e) { console.warn(e); toast('Não deu para montar o cartão.'); return; }
    const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
    if (!blob) { toast('Não deu para montar o cartão.'); return; }
    const r = retro();
    const nomeArq = `outra-vida-${V.diaria ? 'do-dia-' : ''}${(V.nome || 'vida').toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.png`;
    const txtDia = V.diaria ? chama(VD, 'textoCompartilhar', '') : '';
    const texto = typeof txtDia === 'string' && txtDia.trim() ? txtDia.trim()
      : `${V.diaria ? `Vida do Dia ${dataDiaria()}: ` : ''}${V.deus ? '✨ (Modo Deus) ' : ''}${nomeCompleto(V)} (${V.anoNasc}–${anoAtual()})${r.letra ? ` · ${r.letra}` : ''}${r.titulo ? ` · “${r.titulo}”` : ''} — Outra Vida`;
    try {
      const arq = new File([blob], nomeArq, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [arq] }) && navigator.share) {
        await navigator.share({ files: [arq], title: 'Outra Vida', text: texto });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = nomeArq; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1500);
    toast('🖼️ Cartão salvo como imagem.');
  }

  // ---------- E3 · tela "Nova vida": Vida do Dia, melhor vida, origens (topo) e últimas vidas (rodapé)
  function novaPartes() {
    const cem = lista(S && S.cemiterio).filter((c) => c && typeof c === 'object');
    const dia = cartaoDiaria();
    const og = LU('blocoOrigens');   // cartas de origem logo acima do formulário de nascer
    if (!cem.length) return { topo: dia + og, rodape: '' };
    // vidas no Modo Deus (✨) aparecem na lista, mas não disputam a melhor vida
    const comNota = cem.filter((c) => typeof c.nota === 'number' && !c.deus);
    const melhor = comNota.reduce((m, c) => (!m || c.nota > m.nota ? c : m), null);
    const ult = cem.slice(0, 5);
    const letraDeC = (c) => c.letra || (typeof c.nota === 'number' ? letraDe(c.nota) : '');
    const recorde = melhor ? `<section class="ov-card dv-recorde" aria-label="Sua melhor vida"><div class="dv-letra mini-l ${classeLetra(letraDeC(melhor))}${letraDeC(melhor).length > 2 ? ' longa' : ''}"><span>${esc(letraDeC(melhor))}</span></div>
        <div class="grow"><span class="mini">🏆 Sua melhor vida · ${Math.round(melhor.nota)}/100</span><b>${esc(melhor.nome || '')}</b>${melhor.titulo ? `<span class="dv-t">${esc(melhor.titulo)}</span>` : ''}</div></section>` : '';
    const ultimas = `<details class="secao ov-card ovl2-det dv-ultimas"><summary><h3>🪦 Últimas vidas</h3><span class="dv-letrinhas" aria-hidden="true">${ult.map((c) => {
        const l = letraDeC(c);
        return `<span class="dv-letra micro ${l ? classeLetra(l) : 'l-sem'}${c.deus ? ' dz-l' : ''}"><span>${esc(l && l.length <= 2 ? l : l ? '·' : '–')}</span></span>`;
      }).join('')}</span></summary>
      <div class="ov-lista dv-vidas">${ult.map((c) => {
        const l = letraDeC(c);
        return `<div class="ov-item dv-vida${c.deus ? ' dz-vida' : ''}"><span class="dv-letra mini-l ${l ? classeLetra(l) : 'l-sem'}${l.length > 2 ? ' longa' : ''}${c.deus ? ' dz-l' : ''}"><span>${esc(l || '–')}</span></span>
          <div class="i-c"><b>${esc(c.nome || '')}${c.deus ? ' <span class="dz-marca" title="Vida no Modo Deus">✨</span>' : ''}</b><span>${c.deus ? '✨ Modo Deus · ' : ''}${esc(c.titulo || c.cargo || '—')}</span></div>
          <span class="i-fim dv-anos">${c.nasc || ''}–${c.morte || ''}<br>${typeof c.idade === 'number' ? anosTxt(c.idade) : ''}</span></div>`;
      }).join('')}</div></details>`;
    return { topo: dia + recorde + og, rodape: ultimas + LU('botaoLendas', 'ld-nova ld-link') };
  }
  function topoNova() {
    const p = novaPartes();
    // DESTINO_UI.novaTopo()/novaRodape() separam as partes, se o Nova vida quiser o rodapé depois do formulário
    const h = p.topo + p.rodape;
    return h ? `<div class="dv-nova ovl2-nova">${h}</div>` : '';
  }

  // ---------- E4 · histórias em andamento (aba Pessoas)
  function arcosAtivos() {
    return lista(chama(A, 'ativos', [])).filter((a) => a && typeof a === 'object');
  }
  function secaoPessoas() {
    const arcos = arcosAtivos();
    if (!arcos.length) return '';
    return `<section class="dv-arcos ovl2-anexo"><h3 class="ov-h">📖 Histórias em andamento</h3><div class="ov-lista">${arcos.map((a) => {
      const p = V.pessoas.find((x) => x.id === a.pessoaId);
      const total = Math.max(1, num(a.total, 1)), cap = Math.max(0, Math.min(total, num(a.cap, 0)));
      const pontos = Array.from({ length: total }, (_, i) => `<i class="${i < cap ? 'ok' : ''}"></i>`).join('');
      const pode = p && p.vivo;
      return `<${pode ? 'button' : 'div'} class="ov-item dv-arco${pode ? ' ovl2-linha-bt' : ''}" ${pode ? `data-dv-p="${p.id}"` : ''}>
        <span class="i-av" aria-hidden="true">${esc(a.icone || '📖')}</span>
        <span class="i-c"><b>${esc(a.nome || 'Uma história')}</b>
          <span>${p ? `${esc(nomeCompleto(p))} · ` : ''}Capítulo ${cap} de ${total}</span>
          ${a.resumo ? `<span class="dv-a-res">${esc(a.resumo)}</span>` : ''}
          <span class="dv-cap" aria-hidden="true">${pontos}</span></span>
        ${pode ? '<span class="chev" aria-hidden="true">›</span>' : ''}</${pode ? 'button' : 'div'}>`;
    }).join('')}</div></section>`;
  }
  // selo "📖 história" nas pessoas da lista (sem mexer em telaPessoas)
  function seloArcos() {
    const ids = new Set(arcosAtivos().map((a) => a.pessoaId));
    $$('#view [data-p]').forEach((b) => {
      const p = V.pessoas.find((x) => x.id === +b.dataset.p);
      if (!p || !(p.arco || ids.has(p.id)) || b.querySelector('.dv-selo')) return;
      const nome = b.querySelector('.grow b, .i-c b, b');
      if (nome) nome.insertAdjacentHTML('afterend', '<span class="dv-selo">📖 história</span>');
    });
  }

  // ---------- modais especiais: .sheet.momento e .sheet.capitulo
  const RE_CAP = /\s*[·•—–\-|(]?\s*cap[íi]tulo\s+(\d+)\s*(?:de|\/)\s*(\d+)\s*\)?\s*/i;
  function enfeitarModal() {
    const sh = document.querySelector('#modal .sheet');
    if (!sh || sh.dataset.dvOk) return;
    sh.dataset.dvOk = '1';
    if (sh.classList.contains('capitulo')) {
      const h = sh.querySelector('h2');
      let cap = sh.dataset.capitulo || '';
      if (h) {
        const m = h.textContent.match(RE_CAP);
        if (m) { cap = `Capítulo ${m[1]} de ${m[2]}`; h.textContent = h.textContent.replace(RE_CAP, ' ').trim(); }
      }
      // o back pode mandar m.capitulo (vira <p class="cap-sub">): esse vira o selo
      const sub = sh.querySelector('.cap-sub');
      if (sub) { sub.classList.add('dv-cap-selo'); if (!/^📖/.test(sub.textContent)) sub.textContent = `📖 ${sub.textContent}`; }
      else if (cap && h && !sh.querySelector('.dv-cap-selo')) h.insertAdjacentHTML('beforebegin', `<div class="dv-cap-selo">📖 ${esc(cap)}</div>`);
    }
    // sem o embrulho de proximoModal, ao menos o selo e o aviso aparecem
    if (sh.classList.contains('encruzilhada')) tente(() => decorarEncruzilhada(sh, null), null);
    if (sh.classList.contains('decada')) tente(() => decorarDecada(sh, null), null);
    if (sh.classList.contains('cena') || sh.classList.contains('carta')) LU('decorar', sh, null);
    if (sh.classList.contains('momento')) {
      if (!sh.querySelector('.dv-confete')) sh.insertAdjacentHTML('afterbegin', '<div class="dv-confete" aria-hidden="true"><i></i><i></i><i></i></div>');
      if (!reduzMov() && navigator.vibrate) { try { navigator.vibrate([40, 60, 120]); } catch (_) { /* sem vibração */ } }
    }
  }

  // ---------- E5 · encruzilhada: "dois futuros" lado a lado
  // m.lados = [{ titulo, futuro:[linhas] }, { … }]; a opção i vai para baixo da coluna i
  function itensTexto(x) {
    if (Array.isArray(x)) return x.map((l) => (l && typeof l === 'object' ? l.texto || l.t || '' : String(l || ''))).filter(Boolean);
    return typeof x === 'string' && x ? [x] : [];
  }
  function decorarEncruzilhada(sh, m) {
    if (sh.dataset.ezOk) return;
    sh.dataset.ezOk = '1';
    const h = sh.querySelector('h2');
    if (h && !sh.querySelector('.ez-selo')) h.insertAdjacentHTML('beforebegin', '<div class="ez-selo">🔀 Encruzilhada</div>');
    const opts = sh.querySelector('.opts');
    const lados = lista(m && m.lados).filter((l) => l && typeof l === 'object').slice(0, 2);
    if (lados.length === 2 && opts && !sh.querySelector('.ez-cols, .encz')) {
      const cols = lados.map((l, i) => {
        const fut = itensTexto(l.futuro || l.linhas);
        return `<div class="ez-col ez-${i ? 'b' : 'a'}" data-ez="${i}">
          ${l.icone ? `<span class="ez-ic" aria-hidden="true">${esc(l.icone)}</span>` : ''}
          <h3>${esc(l.titulo || l.nome || (i ? 'O outro caminho' : 'Um caminho'))}</h3>
          ${fut.length ? `<ul class="ez-futuro">${fut.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          <div class="ez-pe"></div></div>`;
      }).join('<span class="ez-ou" aria-hidden="true">ou</span>');
      opts.insertAdjacentHTML('beforebegin', `<div class="ez-cols" role="group" aria-label="Dois futuros possíveis">${cols}</div>`);
      // move os botões (com o onclick já ligado por proximoModal) para debaixo de cada coluna
      sh.querySelectorAll('.ez-col').forEach((c, i) => {
        const b = opts.querySelector(`[data-o="${i}"]`);
        if (b) { b.classList.add('ez-btn'); c.querySelector('.ez-pe').appendChild(b); }
      });
      if (!opts.children.length) opts.remove();
      // com as colunas na tela, o texto longo de reserva vira só a introdução
      const p = sh.querySelector('h2 + p');
      if (p && m && m.intro) p.textContent = m.intro;
      if (h) h.textContent = h.textContent.replace(/^\s*Encruzilhada\s*·\s*/, '');
    }
    const alvo = sh.querySelector('.ez-cols') || sh.querySelector('.opts');
    if (alvo && !sh.querySelector('.ez-aviso')) {
      alvo.insertAdjacentHTML('beforebegin', '<p class="ez-aviso" role="note">⚠️ Escolha sem volta</p>');
    }
  }

  // ---------- E6 · década em revista
  // m.revista = { de, ate, dinheiro:{antes,depois}, pessoas:{ganhou:[], perdeu:[]}, melhor }
  function periodoTxt(de, ate) {
    if (typeof de === 'number' && typeof ate === 'number') return de > 200 ? `${de}–${ate}` : `dos ${de} aos ${ate} anos`;
    return [de, ate].filter((x) => x !== undefined && x !== null && x !== '').join('–');
  }
  function nomeGente(p) {
    if (!p) return '';
    if (typeof p === 'string') return p;
    if (typeof p === 'object') {
      const n = p.nome || (typeof nomeCompleto === 'function' && p.sobrenome ? nomeCompleto(p) : '');
      const r = p.rotulo || p.papel || p.tipo || '';
      return n ? `${n}${r && typeof r === 'string' && r !== 'filho' ? ` (${r})` : ''}` : String(r || '');
    }
    return '';
  }
  function gentes(arr, sinal) {
    const xs = lista(arr).map(nomeGente).filter(Boolean);
    if (!xs.length) return '';
    const vis = xs.slice(0, 4), resto = xs.length - vis.length;
    return `<ul class="dz-gente ${sinal === '+' ? 'ganhou' : 'perdeu'}" aria-label="${sinal === '+' ? 'Chegaram' : 'Partiram'}">${vis.map((n) => `<li><i aria-hidden="true">${sinal === '+' ? '＋' : '−'}</i>${esc(n)}</li>`).join('')}${resto > 0 ? `<li class="mais">e mais ${resto}</li>` : ''}</ul>`;
  }
  function revistaHtml(rv) {
    if (!rv || typeof rv !== 'object') return '';
    const per = periodoTxt(rv.de, rv.ate);
    const dn = rv.dinheiro && typeof rv.dinheiro === 'object' ? rv.dinheiro : null;
    const fc = (x) => (typeof fmtCurto === 'function' ? fmtCurto(x) : String(Math.round(x)));
    let din = '';
    if (dn && typeof dn.antes === 'number' && typeof dn.depois === 'number') {
      const dif = dn.depois - dn.antes, cl = dif > 0 ? 'sobe' : dif < 0 ? 'cai' : 'igual';
      din = `<div class="dz-box dz-din ${cl}"><span class="mini">💰 Patrimônio</span>
        <span class="dz-de-para"><span>${esc(fc(dn.antes))}</span><i aria-hidden="true">→</i><b>${esc(fc(dn.depois))}</b></span>
        <small>${dif > 0 ? '▲ +' : dif < 0 ? '▼ −' : '= '}${esc(fc(Math.abs(dif)))}</small></div>`;
    }
    const pe = rv.pessoas && typeof rv.pessoas === 'object' ? rv.pessoas : {};
    const g = gentes(pe.ganhou, '+'), pd = gentes(pe.perdeu, '-');
    const pes = g || pd ? `<div class="dz-box dz-pes"><span class="mini">🫂 Pessoas</span>${g}${pd}</div>`
      : '<div class="dz-box dz-pes vazio"><span class="mini">🫂 Pessoas</span><small>Ninguém chegou, ninguém partiu.</small></div>';
    const ml = rv.melhor;
    const mo = ml && typeof ml === 'object' ? ml : ml ? { texto: String(ml) } : null;
    const melhor = mo && (mo.texto || mo.nome) ? `<div class="dz-melhor"><span class="dz-m-ic" aria-hidden="true">${esc(mo.icone || '⭐')}</span>
      <div><span class="mini">Melhor momento${typeof mo.idade === 'number' ? ` · aos ${mo.idade}` : ''}</span><p>${esc(mo.texto || mo.nome)}</p></div></div>` : '';
    return `<div class="dz-revista">
      <div class="dz-faixa"><span>📼 Década em revista</span>${per ? `<b>${esc(per)}</b>` : ''}</div>
      <div class="dz-grade">${din}${pes}</div>${melhor}</div>
      <p class="dz-escolha">🎯 Escolha <b>uma</b> meta para a próxima década</p>`;
  }
  function decorarDecada(sh, m) {
    if (sh.dataset.dzOk) return;
    sh.dataset.dzOk = '1';
    const opts = sh.querySelector('.opts');
    if (m && m.revista && opts && !sh.querySelector('.dz-revista')) opts.insertAdjacentHTML('beforebegin', revistaHtml(m.revista));
    // metas viram cartões: ícone e descrição opcionais (o.icone, o.desc)
    const ops = lista(m && m.opcoes);
    if (opts) opts.querySelectorAll('[data-o]').forEach((b) => {
      const o = ops[+b.dataset.o] || {};
      b.classList.add('dz-meta');
      if (o.desc && !b.querySelector('small')) b.insertAdjacentHTML('beforeend', `<small>${esc(o.desc)}</small>`);
    });
  }

  // decora o modal que acabou de abrir com os dados que só existem no objeto m
  function decorar(m) {
    const sh = document.querySelector('#modal .sheet');
    if (!sh) return;
    tente(() => {
      if (sh.classList.contains('encruzilhada')) decorarEncruzilhada(sh, m);
      if (sh.classList.contains('decada')) decorarDecada(sh, m);
    }, null);
    if (sh.classList.contains('cena') || sh.classList.contains('carta')) LU('decorar', sh, m);
  }
  function embrulharModal() {
    const orig = globalThis.proximoModal;
    if (typeof orig !== 'function' || orig.__dv) return false;
    const novo = function () {
      const m = typeof fila !== 'undefined' && Array.isArray(fila) ? fila[0] : null;
      const r = orig.apply(this, arguments);
      if (m && modalAberto) decorar(m);
      return r;
    };
    novo.__dv = true;
    globalThis.proximoModal = novo;
    return globalThis.proximoModal === novo;
  }

  MODULOS.push({
    id: 'destino-ui',
    topoVida,
    topoNova,
    telas: { morte: telaMorte },
    secao(aba) { return aba === 'pessoas' && V ? secaoPessoas() : ''; },
    ligar() {
      $$('[data-dv="sonho"]').forEach((b) => (b.onclick = () => { if (!modalAberto) abrirSonho(); }));
      $$('[data-ag]').forEach((b) => (b.onclick = () => { if (!modalAberto) alternarAgora(); }));
      $$('[data-dv-agora]').forEach((b) => (b.onclick = () => abrirAgora()));
      $$('[data-dv="compartilhar"]').forEach((b) => (b.onclick = () => compartilhar()));
      $$('[data-dv-p]').forEach((b) => (b.onclick = () => { if (!modalAberto) abrirPessoa(+b.dataset.dvP); }));
      if (V && tab === 'pessoas') seloArcos();
    },
    init() {
      embrulharModal();
      const box = document.getElementById('modal');
      if (box && 'MutationObserver' in window) new MutationObserver(enfeitarModal).observe(box, { childList: true });
      // a tela Nova vida não passa pelo ligar(): o botão da Vida do Dia vai por delegação
      const view = document.getElementById('view');
      if (view) view.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-vd="jogar"]')) comecarDiaria(); });
    },
  });

  // API do front-L2 para o Início e a Nova vida do L1
  globalThis.DESTINO_UI = {
    cartaoSonho: () => tente(cartaoSonho, ''), abrirAgora, abrirSonho, destaqueSonho: () => tente(destaqueSonho, null),
    painelAgora: () => tente(() => (V ? painelAgora() : ''), ''), cartaoDiaria: () => tente(cartaoDiaria, ''),
    novaTopo: () => tente(() => novaPartes().topo, ''), novaRodape: () => tente(() => novaPartes().rodape, ''),
  };

  // usado pelos testes automatizados
  globalThis.__destinoUI = { curvaHtml, topoVida, topoNova, telaMorte, secaoPessoas, desenharCartao, retro, abrirSonho, metaHtml, cartaoDiaria, revistaHtml, decorar, dataCurta };
})();
