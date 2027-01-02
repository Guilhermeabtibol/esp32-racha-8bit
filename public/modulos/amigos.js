// =====================================================================
//  Módulo: amigos (G11 · amigos offline)
//  "Código da vida": um texto compacto (OV1. + base64url de um JSON
//  mínimo + hash de conferência) que o jogador copia e manda para quem
//  quiser. Quem cola o código vê a vida (nome, idade, nota, título,
//  conquistas, patrimônio) e compara num ranking local entre amigos.
//  Sem servidor: tudo fica em S.amigos neste aparelho.
//
//  Segurança: o código é texto colado pelo usuário. Só JSON.parse (nunca
//  eval), tamanho limitado, cada campo conferido e recortado, hash
//  conferido, e tudo passa por esc() ao ser mostrado.
//
//  Estado: S.amigos = [{ k, n, i, a, g, l, t, c: [ids], p, s, m, d, x, em }]  (máx. 30)
//    k: id curto do aparelho · n: nome · i: idade · a: ano de nascimento · g: nota 0..100 · l: letra
//    t: título · c: conquistas · p: patrimônio · s: selo (emoji) · m: já morreu · d: Modo Deus · x: divisão da liga · em: quando foi colado
//
//  API globalThis.AMIGOS:
//    meuCodigo() → texto | null            (vida atual, viva ou recém-terminada)
//    meuResumo() → objeto do código (sem hash)
//    ler(texto) → { ok: true, amigo } | { ok: false, erro }
//    adicionar(texto) → { ok, amigo?, erro?, novo? }
//    remover(i) · lista() → [...] · ranking() → [{ pos, nome, nota, letra, patrimonio, voce, idx }]
//    copiar(texto) → Promise<bool>          (clipboard com guarda; sem clipboard, devolve false)
//    b64: { codificar(texto), decodificar(b64) }   (UTF-8 seguro; usado por backup.js)
//    render*(): renderSecao(), renderRanking(), renderAmigo(amigo)
// =====================================================================
'use strict';
(function () {
  const PREFIXO = 'OV1.';
  const MAX_CODIGO = 4000, MAX_AMIGOS = 30;

  // ---------- base64 UTF-8 (sem depender de btoa/atob/TextEncoder)
  const ALF = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function utf8(s) {
    const out = [];
    for (const ch of String(s)) {
      let c = ch.codePointAt(0);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function deUtf8(b) {
    let s = '', i = 0;
    while (i < b.length) {
      const c = b[i++];
      let cp;
      if (c < 0x80) cp = c;
      else if (c >= 0xf0) cp = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
      else if (c >= 0xe0) cp = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
      else cp = ((c & 31) << 6) | (b[i++] & 63);
      if (!(cp >= 0 && cp <= 0x10ffff)) throw new Error('utf8');
      s += String.fromCodePoint(cp);
    }
    return s;
  }
  function codificar(texto, url) {
    const b = utf8(texto);
    const partes = [];
    let s = '';
    for (let i = 0; i < b.length; i += 3) {
      const n = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0);
      s += ALF[(n >> 18) & 63] + ALF[(n >> 12) & 63] + (i + 1 < b.length ? ALF[(n >> 6) & 63] : '=') + (i + 2 < b.length ? ALF[n & 63] : '=');
      if (s.length > 8192) { partes.push(s); s = ''; }
    }
    partes.push(s);
    const r = partes.join('');
    return url ? r.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : r;
  }
  function decodificar(b64) {
    const s = String(b64).replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
    if (/[^A-Za-z0-9+/]/.test(s) || s.length % 4 === 1) throw new Error('base64');
    const b = [];
    for (let i = 0; i < s.length; i += 4) {
      const n = (ALF.indexOf(s[i]) << 18) | (ALF.indexOf(s[i + 1]) << 12) | ((i + 2 < s.length ? ALF.indexOf(s[i + 2]) : 0) << 6) | (i + 3 < s.length ? ALF.indexOf(s[i + 3]) : 0);
      b.push((n >> 16) & 255);
      if (i + 2 < s.length) b.push((n >> 8) & 255);
      if (i + 3 < s.length) b.push(n & 255);
    }
    return deUtf8(b);
  }
  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const assinatura = (corpo) => hash('outra-vida|' + JSON.stringify(corpo)).toString(36);

  // ---------- estado
  function lista() {
    if (!Array.isArray(S.amigos)) S.amigos = [];
    S.amigos = S.amigos.filter((a) => a && typeof a === 'object' && typeof a.n === 'string').slice(0, MAX_AMIGOS);
    return S.amigos;
  }
  const idAparelho = () => (S.liga && typeof S.liga.semente === 'number' ? S.liga.semente : hash(String(S.cemiterio && S.cemiterio.length))).toString(36).slice(0, 6);

  // ---------- meu código
  function meuResumo() {
    if (!V) return null;
    let nota = null, letra = '', titulo = '';
    try {
      const c = V.morto && S.cemiterio[0] && S.cemiterio[0].nome === nomeCompleto(V) ? S.cemiterio[0] : null;
      if (c && typeof c.nota === 'number') { nota = c.nota; letra = c.letra || ''; titulo = c.titulo || ''; }
      else if (globalThis.DESTINO && DESTINO.retrospectiva) { const r = DESTINO.retrospectiva(); if (r) { nota = r.nota; letra = r.letra; titulo = r.titulo; } }
    } catch (_) { /* sem destino: código sem nota */ }
    const sel = globalThis.PRESENTE && PRESENTE.estado ? PRESENTE.estado().selo : null;
    const conq = Object.keys(S.conquistas || {}).filter((id) => /^[\w-]{1,30}$/.test(id)).slice(0, 80);
    const corpo = { v: 1, k: idAparelho(), n: nomeCompleto(V).slice(0, 40), i: V.idade | 0, a: V.anoNasc | 0,
      g: typeof nota === 'number' ? Math.round(nota) : null, l: String(letra || '').slice(0, 24), t: String(titulo || '').slice(0, 60),
      c: conq, p: Math.round(typeof patrimonio === 'function' ? patrimonio() : V.dinheiro), s: sel ? sel.ic : '', m: V.morto ? 1 : 0, d: V.deus ? 1 : 0,
      x: S.liga && S.liga.div >= 0 ? S.liga.div | 0 : 0 };
    return corpo;
  }
  function meuCodigo() {
    const corpo = meuResumo();
    if (!corpo) return null;
    return PREFIXO + codificar(JSON.stringify({ ...corpo, h: assinatura(corpo) }), true);
  }

  // ---------- ler o código de um amigo (entrada não confiável)
  const txt = (x, n) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n) : '');
  const num = (x, a, b) => (typeof x === 'number' && isFinite(x) ? Math.max(a, Math.min(b, Math.round(x))) : null);
  function ler(texto) {
    if (typeof texto !== 'string') return { ok: false, erro: 'Cole um código de vida.' };
    let t = texto.trim();
    const i = t.indexOf(PREFIXO);
    if (i < 0) return { ok: false, erro: 'Isso não parece um código do Outra Vida (começa com OV1.).' };
    t = t.slice(i + PREFIXO.length).split(/\s/)[0];
    if (!t || t.length > MAX_CODIGO) return { ok: false, erro: 'Código vazio ou grande demais.' };
    let d;
    try { d = JSON.parse(decodificar(t)); } catch (_) { return { ok: false, erro: 'Código corrompido: confira se copiou inteiro.' }; }
    if (!d || typeof d !== 'object' || Array.isArray(d) || d.v !== 1) return { ok: false, erro: 'Versão de código desconhecida.' };
    const { h, ...corpo } = d;
    if (typeof h !== 'string' || h !== assinatura(corpo)) return { ok: false, erro: 'O código foi alterado ou está incompleto.' };
    const amigo = {
      k: txt(d.k, 8), n: txt(d.n, 40), i: num(d.i, 0, 130) || 0, a: num(d.a, 0, 9999) || 0,
      g: num(d.g, 0, 100), l: txt(d.l, 24), t: txt(d.t, 60),
      c: Array.isArray(d.c) ? d.c.filter((x) => typeof x === 'string' && /^[\w-]{1,30}$/.test(x)).slice(0, 80) : [],
      p: num(d.p, -1e12, 1e12) || 0, s: txt(d.s, 8), m: d.m ? 1 : 0, d: d.d ? 1 : 0, x: num(d.x, 0, 9) || 0,
    };
    if (!amigo.n) return { ok: false, erro: 'O código não tem nome.' };
    return { ok: true, amigo };
  }
  function adicionar(texto) {
    const r = ler(texto);
    if (!r.ok) return r;
    const a = { ...r.amigo, em: Date.now() };
    if (a.k && a.k === idAparelho() && V && a.n === nomeCompleto(V).slice(0, 40)) return { ok: false, erro: 'Esse é o código da sua própria vida.' };
    const l = lista();
    const j = l.findIndex((x) => x.k === a.k && x.n === a.n && x.a === a.a);
    if (j >= 0) l[j] = a; else { l.unshift(a); if (l.length > MAX_AMIGOS) l.pop(); }
    if (typeof save === 'function') save();
    return { ok: true, amigo: a, novo: j < 0 };
  }
  function remover(i) { const l = lista(); if (i >= 0 && i < l.length) { l.splice(i, 1); if (typeof save === 'function') save(); return true; } return false; }

  // ranking: nota da vida, depois patrimônio. Vidas no Modo Deus ficam fora.
  function ranking() {
    const eu = meuResumo();
    const itens = lista().map((a, idx) => ({ nome: a.n, selo: a.s, nota: a.g, letra: a.l, patrimonio: a.p, idade: a.i, deus: !!a.d, voce: false, idx }));
    if (eu) itens.push({ nome: eu.n, selo: eu.s, nota: eu.g, letra: eu.l, patrimonio: eu.p, idade: eu.i, deus: !!eu.d, voce: true, idx: -1 });
    const validos = itens.filter((x) => !x.deus).sort((a, b) => (b.nota ?? -1) - (a.nota ?? -1) || b.patrimonio - a.patrimonio);
    return validos.map((x, i) => ({ ...x, pos: i + 1 })).concat(itens.filter((x) => x.deus).map((x) => ({ ...x, pos: null })));
  }

  // ---------- área de transferência (o harness e navegadores antigos não têm)
  function copiar(texto) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(texto).then(() => true, () => false);
    } catch (_) { /* sem permissão */ }
    return Promise.resolve(false);
  }

  // =====================================================================
  //  INTERFACE (HTML isolado: troque estas funções no redesenho)
  // =====================================================================
  const nomeConq = (id) => { const c = typeof CONQUISTAS !== 'undefined' ? CONQUISTAS.find((x) => x.id === id) : null; return c ? `${c.icone} ${c.nome}` : null; };
  function renderAmigo(a) {
    const cs = a.c.map(nomeConq).filter(Boolean);
    return `<div class="ov-card am-vida">
      <div class="row-between"><b>${esc(a.s || '')} ${esc(a.n)}</b><span class="mini">${a.m ? 'viveu' : 'tem'} ${a.i} anos${a.d ? ' · ✨ Modo Deus' : ''}</span></div>
      ${a.g !== null ? `<div class="row-between"><span>Nota da vida</span><b>${a.g}${a.l ? ` · ${esc(a.l)}` : ''}</b></div>` : ''}
      ${a.t ? `<p class="mini">“${esc(a.t)}”</p>` : ''}
      <div class="row-between"><span>Patrimônio</span><b>${esc(fmtCurto(a.p))}</b></div>
      ${globalThis.LIGA ? `<div class="row-between"><span>Liga</span><b>${esc(LIGA.DIVS[a.x] ? LIGA.DIVS[a.x].ic + ' ' + LIGA.DIVS[a.x].nome : '—')}</b></div>` : ''}
      <p class="mini">🏆 ${a.c.length} conquistas${cs.length ? `: ${esc(cs.slice(0, 12).join(', '))}${cs.length > 12 ? '…' : ''}` : ''}</p></div>`;
  }
  function renderRanking() {
    const r = ranking();
    if (r.length < 2) return '<p class="mini">Cole o código de um amigo para comparar as vidas.</p>';
    return `<div class="ov-lista am-ranking">${r.map((x) => `<${x.voce ? 'div' : 'button'} class="ov-item${x.voce ? ' sel' : ' ovl2-linha-bt'}" ${x.voce ? '' : `data-am-ver="${x.idx}"`}>
      <div class="i-c"><b>${x.pos ? x.pos + 'º ' : '✨ '}${esc(x.selo || '')} ${esc(x.voce ? `Você (${x.nome})` : x.nome)}</b>
      <div class="mini">${x.idade} anos · ${esc(fmtCurto(x.patrimonio))}${x.deus ? ' · Modo Deus, fora do ranking' : ''}</div></div>
      <b>${x.nota === null || x.nota === undefined ? '—' : x.nota}</b></${x.voce ? 'div' : 'button'}>`).join('')}</div>`;
  }
  function renderSecao() {
    const cod = meuCodigo();
    return `<section class="ov-card ovl2-card am-card"><h3 class="ovl2-t">👥 Amigos</h3>
      ${cod ? `<p class="mini">O código da sua vida. Mande para alguém colar no Outra Vida:</p>
        <textarea id="amMeu" class="ovl2-cod" readonly rows="3" aria-label="Código da sua vida">${esc(cod)}</textarea>
        <button class="btn" data-am="copiar">📋 Copiar meu código</button>` : '<p class="mini">Comece uma vida para ter um código.</p>'}
      <p class="mini">Colou o código de um amigo?</p>
      <textarea id="amColar" class="ovl2-cod" rows="3" placeholder="OV1.…" autocomplete="off" spellcheck="false" aria-label="Código de um amigo"></textarea>
      <button class="btn primary" data-am="colar">➕ Adicionar amigo</button>
      ${renderRanking()}
    </section>`;
  }

  function verAmigo(idx) {
    const a = lista()[idx];
    if (!a) return;
    modal({ titulo: `👥 ${a.n}`, html: renderAmigo(a), opcoes: [{ t: 'Fechar', f: () => '' }, { t: '🗑️ Remover', ruim: true, f: () => (remover(idx), 'Amigo removido da lista.') }] });
  }

  globalThis.AMIGOS = {
    meuCodigo, meuResumo, ler, adicionar, remover, lista: () => lista().map((a) => ({ ...a })), ranking, copiar,
    b64: { codificar, decodificar }, renderSecao, renderRanking, renderAmigo, PREFIXO,
  };

  MODULOS.push({
    id: 'amigos',
    init() { lista(); },
    ligar() {
      $$('[data-am]').forEach((b) => (b.onclick = () => {
        if (b.dataset.am === 'copiar') {
          const c = meuCodigo(), ta = $('#amMeu');
          copiar(c || '').then((ok) => {
            if (ok) return toast('📋 Código copiado!');
            if (ta && ta.select) { ta.focus(); ta.select(); }
            toast('Selecione o texto e copie manualmente.');
          });
        } else if (b.dataset.am === 'colar') {
          const ta = $('#amColar'), r = adicionar(ta ? ta.value : '');
          if (!r.ok) return toast(r.erro);
          toast(r.novo ? `👥 ${r.amigo.n} entrou no seu ranking!` : `👥 Vida de ${r.amigo.n} atualizada.`);
          render();
        }
      }));
      $$('[data-am-ver]').forEach((b) => (b.onclick = () => verAmigo(+b.dataset.amVer)));
    },
  });
})();
