// =====================================================================
//  Módulo: destino (interface) · E2 sonho, E3 retrospectiva, E4 arcos
//  Só desenha. As regras ficam em modulos/destino.js e modulos/arcos.js,
//  que expõem globalThis.DESTINO e globalThis.ARCOS (contrato no backlog).
//  Se eles ainda não existirem, um stub vazio entra no lugar e a interface
//  se esconde ou cai para o que dá para mostrar com o estado do motor.
//  Ganchos usados: topoVida, topoNova, telas.morte, secao('pessoas'),
//  ligar, init.
// =====================================================================
'use strict';
(function () {
  // ---------- acesso tolerante ao back
  const STUB_DESTINO = {
    sonhoAtual: () => null, metaDecada: () => null, momentos: () => [], retrospectiva: () => null, pedirPausa: () => false,
  };
  const STUB_ARCOS = { ativos: () => [] };
  const D = () => globalThis.DESTINO || STUB_DESTINO;
  const A = () => globalThis.ARCOS || STUB_ARCOS;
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
  function topoVida() {
    if (!V) return '';
    const s = sonhoNormal();
    const meta = chama(D, 'metaDecada', null);
    const linhaMeta = meta && meta.nome
      ? `<div class="dv-meta"><span>🎯 ${esc(meta.nome)}</span>${typeof meta.pct === 'number' ? `<b>${pct(meta.pct)}%</b>` : ''}</div>` : '';
    if (!s) {
      const txt = V.idade < 12 ? 'Ainda é cedo para sonhar. A vida vai te mostrar o caminho.' : 'Você ainda não sabe o que quer da vida…';
      return `<div class="dv-sonho vazio" role="note"><span class="dv-ic" aria-hidden="true">🌫️</span><span class="dv-txt">${txt}</span></div>${linhaMeta}`;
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
    </button>${linhaMeta}`;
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
    { id: 'sonho', nome: 'Sonho', icone: '✨', peso: '40%' },
    { id: 'pessoas', nome: 'Pessoas', icone: '🫂', peso: '20%' },
    { id: 'marca', nome: 'Marca no mundo', icone: '🌎', peso: '20%' },
    { id: 'paz', nome: 'Paz', icone: '🕊️', peso: '20%' },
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

  // ---------- E3 · tela de morte (substitui telaMorte de app.js)
  let animouMorte = '';
  function telaMorte() {
    const r = retro();
    const filhos = V.pessoas.filter((p) => p.vivo && p.tipo === 'filho');
    const c = S.cemiterio[0] && S.cemiterio[0].nome === nomeCompleto(V) ? S.cemiterio[0] : null;
    const chave = `${nomeCompleto(V)}|${V.anoNasc}|${V.idade}`;
    const anima = animouMorte !== chave;
    animouMorte = chave;
    const temNota = typeof r.nota === 'number' || !!r.letra;
    const frase = r.epitafio || (typeof fraseKarma === 'function' ? fraseKarma(V.karma) : '');
    const ficha = [
      `📍 ${esc(V.cidade)}`,
      c && c.cargo && c.cargo !== '—' ? `💼 ${esc(c.cargo)}` : '',
      `💰 ${fmtCurto(patrimonio())}`,
      `👶 ${V.pessoas.filter((p) => p.tipo === 'filho').length} ${V.pessoas.filter((p) => p.tipo === 'filho').length === 1 ? 'filho(a)' : 'filhos'}`,
      `🌳 ${V.geracao || 1}ª geração`,
    ].filter(Boolean).map((x) => `<span class="chip-t">${x}</span>`).join('');
    const top = r.top.slice(0, 5).slice().sort((a, b) => num(a.idade) - num(b.idade));
    const letra = r.letra || '';
    let d = 0; const prox = (passo = 0.25) => `style="--d:${(d += passo).toFixed(2)}s"`;

    return `<section class="morte dv-morte${anima ? ' anima' : ''}">
      <div class="lapide dv-in" style="--d:0s"><div class="cruz">🕊️</div><div class="rip">Aqui descansa</div><h2>${esc(nomeCompleto(V))}</h2>
        <p class="datas">${V.anoNasc} – ${anoAtual()}</p><p class="muted">Viveu ${anosTxt(V.idade)} · ${esc(V.causa)}</p>
        ${frase ? `<p class="frase">“${esc(frase)}”</p>` : ''}
        <div class="dv-ficha">${ficha}</div></div>

      ${temNota ? `<div class="dv-veredito">
        <div class="dv-letra ${classeLetra(letra)}${letra.length > 2 ? ' longa' : ''}" ${prox(0.35)} aria-label="Nota da vida: ${esc(letra)}${typeof r.nota === 'number' ? `, ${Math.round(r.nota)} de 100` : ''}">
          <span>${esc(letra)}</span>${typeof r.nota === 'number' ? `<small>${Math.round(r.nota)}/100</small>` : ''}</div>
        ${r.titulo ? `<p class="dv-titulo dv-in" ${prox(0.45)}>${esc(r.titulo)}</p>` : ''}
        ${r.sonho && r.sonho.nome ? `<p class="dv-sonho-fim dv-in" ${prox()}>${r.sonho.cumprido ? '🏆 Realizou o sonho' : '✨ Sonho'}: <b>${esc(r.sonho.nome)}</b>${r.sonho.cumprido ? '' : ` · ${pct(r.sonho.pct)}%`}</p>` : ''}
      </div>` : ''}

      ${r.eixos ? `<h3 class="dv-in" ${prox()}>⚖️ O que pesou</h3><div class="card dv-eixos dv-in" style="--d:${d.toFixed(2)}s">${r.eixos.map((x, i) => `<div class="dv-eixo">
          <span>${x.icone} ${x.nome}<em>${x.peso}</em></span><span class="dv-barra"><i style="width:${x.v}%;--d:${(d + 0.15 * (i + 1)).toFixed(2)}s"></i></span><b>${x.v}</b></div>`).join('')}</div>` : ''}

      ${top.length ? `<h3 class="dv-in" ${prox(0.5)}>🌟 Os maiores momentos</h3><ol class="dv-momentos">${top.map((m) => `<li class="dv-in" ${prox(0.15)}>
          <span class="dv-m-ic" aria-hidden="true">${esc(m.icone || '⭐')}</span>
          <div><span class="mini">${typeof m.idade === 'number' ? `Aos ${anosTxt(m.idade)}` : ''}${m.ano ? ` · ${m.ano}` : ''}</span><p>${esc(m.texto || '')}</p></div>
          ${num(m.peso) >= 4 ? '<span class="dv-peso" aria-label="momento enorme">★</span>' : ''}</li>`).join('')}</ol>` : ''}

      ${r.caminhos.length ? `<h3 class="dv-in" ${prox(0.3)}>🛤️ Caminhos não trilhados</h3><div class="card dv-caminhos dv-in" style="--d:${d.toFixed(2)}s">${r.caminhos.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : ''}

      <div class="dv-fim dv-in" ${prox(0.3)}>
        ${temNota ? '<button class="btn dv-share" data-dv="compartilhar">📤 Compartilhar esta vida</button>' : ''}
        ${filhos.length ? `<h3>Continuar a família</h3><div class="list">${filhos.map((f) => `<button class="item pessoa" data-herdeiro="${f.id}">
          <div class="av">${avatarPessoa(f)}</div><div class="grow"><b>${esc(f.nome)}</b><div class="mini">${rotulo(f)} · ${anosTxt(f.idade)}</div></div><span>›</span></button>`).join('')}</div>` : ''}
        <button class="btn primary big" data-a="novaVida">🌱 Começar uma nova vida</button>
        <button class="btn" data-a="verDiario">📖 Ver o diário desta vida</button>
      </div>
    </section>`;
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
    const nomeArq = `outra-vida-${(V.nome || 'vida').toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.png`;
    const texto = `${nomeCompleto(V)} (${V.anoNasc}–${anoAtual()})${r.letra ? ` · ${r.letra}` : ''}${r.titulo ? ` · “${r.titulo}”` : ''} — Outra Vida`;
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

  // ---------- E3 · topo da tela "Nova vida": melhor nota e últimas vidas
  function topoNova() {
    const cem = lista(S && S.cemiterio).filter((c) => c && typeof c === 'object');
    if (!cem.length) return '';
    const comNota = cem.filter((c) => typeof c.nota === 'number');
    const melhor = comNota.reduce((m, c) => (!m || c.nota > m.nota ? c : m), null);
    const ult = cem.slice(0, 5);
    const letraDeC = (c) => c.letra || (typeof c.nota === 'number' ? letraDe(c.nota) : '');
    return `<div class="dv-nova">
      ${melhor ? `<div class="card dv-recorde"><div class="dv-letra mini-l ${classeLetra(letraDeC(melhor))}${letraDeC(melhor).length > 2 ? ' longa' : ''}"><span>${esc(letraDeC(melhor))}</span></div>
        <div class="grow"><span class="mini">🏆 Sua melhor vida · ${Math.round(melhor.nota)}/100</span><b>${esc(melhor.nome || '')}</b>${melhor.titulo ? `<span class="dv-t">${esc(melhor.titulo)}</span>` : ''}</div></div>` : ''}
      <details class="secao dv-ultimas"><summary><h3>🪦 Últimas vidas</h3><span class="dv-letrinhas" aria-hidden="true">${ult.map((c) => {
        const l = letraDeC(c);
        return `<span class="dv-letra micro ${l ? classeLetra(l) : 'l-sem'}"><span>${esc(l && l.length <= 2 ? l : l ? '·' : '–')}</span></span>`;
      }).join('')}</span></summary>
      <div class="list dv-vidas">${ult.map((c) => {
        const l = letraDeC(c);
        return `<div class="item dv-vida"><span class="dv-letra mini-l ${l ? classeLetra(l) : 'l-sem'}${l.length > 2 ? ' longa' : ''}"><span>${esc(l || '–')}</span></span>
          <div class="grow"><b>${esc(c.nome || '')}</b><span class="mini">${esc(c.titulo || c.cargo || '—')}</span></div>
          <span class="mini dv-anos">${c.nasc || ''}–${c.morte || ''}<br>${typeof c.idade === 'number' ? anosTxt(c.idade) : ''}</span></div>`;
      }).join('')}</div></details>
    </div>`;
  }

  // ---------- E4 · histórias em andamento (aba Pessoas)
  function arcosAtivos() {
    return lista(chama(A, 'ativos', [])).filter((a) => a && typeof a === 'object');
  }
  function secaoPessoas() {
    const arcos = arcosAtivos();
    if (!arcos.length) return '';
    return `<section class="dv-arcos"><h3>📖 Histórias em andamento</h3><div class="list">${arcos.map((a) => {
      const p = V.pessoas.find((x) => x.id === a.pessoaId);
      const total = Math.max(1, num(a.total, 1)), cap = Math.max(0, Math.min(total, num(a.cap, 0)));
      const pontos = Array.from({ length: total }, (_, i) => `<i class="${i < cap ? 'ok' : ''}"></i>`).join('');
      const pode = p && p.vivo;
      return `<${pode ? 'button' : 'div'} class="item dv-arco" ${pode ? `data-dv-p="${p.id}"` : ''}>
        <span class="dv-a-ic" aria-hidden="true">${esc(a.icone || '📖')}</span>
        <div class="grow"><b>${esc(a.nome || 'Uma história')}</b>
          <span class="mini">${p ? `${esc(nomeCompleto(p))} · ` : ''}Capítulo ${cap} de ${total}</span>
          ${a.resumo ? `<span class="dv-a-res">${esc(a.resumo)}</span>` : ''}
          <span class="dv-cap" aria-hidden="true">${pontos}</span></div>
        ${pode ? '<span class="chev" aria-hidden="true">›</span>' : ''}</${pode ? 'button' : 'div'}>`;
    }).join('')}</div></section>`;
  }
  // selo "📖 história" nas pessoas da lista (sem mexer em telaPessoas)
  function seloArcos() {
    const ids = new Set(arcosAtivos().map((a) => a.pessoaId));
    $$('.pessoas [data-p]').forEach((b) => {
      const p = V.pessoas.find((x) => x.id === +b.dataset.p);
      if (!p || !(p.arco || ids.has(p.id)) || b.querySelector('.dv-selo')) return;
      const nome = b.querySelector('.grow b');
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
    if (sh.classList.contains('momento')) {
      if (!sh.querySelector('.dv-confete')) sh.insertAdjacentHTML('afterbegin', '<div class="dv-confete" aria-hidden="true"><i></i><i></i><i></i></div>');
      if (!reduzMov() && navigator.vibrate) { try { navigator.vibrate([40, 60, 120]); } catch (_) { /* sem vibração */ } }
    }
  }

  MODULOS.push({
    id: 'destino-ui',
    topoVida,
    topoNova,
    telas: { morte: telaMorte },
    secao(aba) { return aba === 'pessoas' && V ? secaoPessoas() : ''; },
    ligar() {
      $$('[data-dv="sonho"]').forEach((b) => (b.onclick = () => { if (!modalAberto) abrirSonho(); }));
      $$('[data-dv="compartilhar"]').forEach((b) => (b.onclick = () => compartilhar()));
      $$('[data-dv-p]').forEach((b) => (b.onclick = () => { if (!modalAberto) abrirPessoa(+b.dataset.dvP); }));
      if (V && tab === 'pessoas') seloArcos();
    },
    init() {
      const box = document.getElementById('modal');
      if (box && 'MutationObserver' in window) new MutationObserver(enfeitarModal).observe(box, { childList: true });
    },
  });

  // usado pelos testes automatizados
  globalThis.__destinoUI = { topoVida, topoNova, telaMorte, secaoPessoas, desenharCartao, retro, abrirSonho };
})();
