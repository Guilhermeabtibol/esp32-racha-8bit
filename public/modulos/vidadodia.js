// =====================================================================
//  Módulo: Vida do Dia (ideia ousada 1)
//  Uma vida com semente fixa pela data (AAAAMMDD): mesmo nome, cidade,
//  atributos e sorteios iniciais para todo mundo naquele dia, sem servidor.
//  Enquanto a vida atual for a Vida do Dia (V.diaria = 'AAAAMMDD'),
//  Math.random é trocado por um PRNG determinístico, ressemeado no começo
//  de cada ano (data + idade): as escolhas mudam o que acontece dentro do
//  ano, mas o ano seguinte sempre recomeça da mesma semente.
//  Ao sair, morrer, começar uma vida normal ou seguir com um herdeiro,
//  Math.random volta ao normal.
//  Guarda em S.diaria = { ultimoDia, sequencia, melhor: { AAAAMMDD: {nota,letra,titulo} }, ultimo }.
//  Carregar DEPOIS de destino.js (o gancho morrer lê a nota que o destino grava).
// =====================================================================
'use strict';
(function () {
  const RANDOM_ORIG = Math.random;
  let ativo = false, comecando = false;

  function hash(txt) {
    let h = 2166136261;
    for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function semear(chave) { Math.random = mulberry32(hash(chave)); ativo = true; }
  function soltar() { if (ativo) Math.random = RANDOM_ORIG; ativo = false; }

  // ---------- datas (fuso do aparelho)
  const agora = () => (globalThis.VIDADODIA && typeof VIDADODIA.agora === 'function' ? VIDADODIA.agora() : new Date());
  const dois = (n) => String(n).padStart(2, '0');
  const diaDe = (d) => `${d.getFullYear()}${dois(d.getMonth() + 1)}${dois(d.getDate())}`;
  const hoje = () => diaDe(agora());
  function ontemDe(dia) { const d = new Date(+dia.slice(0, 4), +dia.slice(4, 6) - 1, +dia.slice(6, 8)); d.setDate(d.getDate() - 1); return diaDe(d); }
  const dataCurta = (dia) => `${dia.slice(6, 8)}/${dia.slice(4, 6)}`;

  function estado() {
    if (!S.diaria || typeof S.diaria !== 'object') S.diaria = {};
    S.diaria = Object.assign({ ultimoDia: null, sequencia: 0, melhor: {}, ultimo: null }, S.diaria);
    if (!S.diaria.melhor || typeof S.diaria.melhor !== 'object') S.diaria.melhor = {};
    return S.diaria;
  }
  const sequenciaAtual = () => { const d = estado(), h = hoje(); return d.ultimoDia === h || d.ultimoDia === ontemDe(h) ? d.sequencia : 0; };

  // quem nasce hoje (PRNG próprio: não mexe no Math.random do jogo)
  function quem(dia) {
    const r = mulberry32(hash('quem:' + dia));
    const sexo = r() < 0.5 ? 'M' : 'F';
    const nomes = sexo === 'M' ? NOMES_M : NOMES_F;
    return { sexo, nome: nomes[Math.floor(r() * nomes.length)], sobrenome: SOBRENOMES[Math.floor(r() * SOBRENOMES.length)], cidade: CIDADES[Math.floor(r() * CIDADES.length)] };
  }

  function info() {
    const dia = hoje(), d = estado(), q = quem(dia);
    return { data: dataCurta(dia), dia, nome: q.nome, sobrenome: q.sobrenome, sexo: q.sexo, cidade: q.cidade,
      jogadaHoje: d.ultimoDia === dia, melhorHoje: d.melhor[dia] ? { ...d.melhor[dia] } : null, sequencia: sequenciaAtual(),
      emAndamento: !!(V && !V.morto && V.diaria === dia) };
  }

  function comecar() {
    const dia = hoje(), d = estado(), q = quem(dia);
    if (d.ultimoDia !== dia) { d.sequencia = d.ultimoDia === ontemDe(dia) ? (d.sequencia || 0) + 1 : 1; d.ultimoDia = dia; }
    comecando = true;
    semear(`vida:${dia}:0`);
    try { nascer({ nome: q.nome, sobrenome: q.sobrenome, sexo: q.sexo, cidade: q.cidade }); } finally { comecando = false; }
    V.diaria = dia;
    add(`🌅 Esta é a Vida do Dia ${dataCurta(dia)}: hoje todo mundo nasce como ${q.nome} ${q.sobrenome}. Os sorteios são os mesmos para todos; as escolhas são suas.`, 'big');
    save(); render();
    return V;
  }

  function textoCompartilhar(dia) {
    const d = estado();
    const u = dia ? (d.ultimo && d.ultimo.dia === dia ? d.ultimo : d.melhor[dia] ? { dia, ...d.melhor[dia] } : null) : d.ultimo;
    if (!u) { const dd = dia || (V && V.diaria) || hoje(); return `Vida do Dia ${dataCurta(dd)} · ainda vivendo`; }
    return `Vida do Dia ${dataCurta(u.dia)} · ${u.letra} · '${u.titulo}'`;
  }
  function compartilhar() {
    const t = textoCompartilhar();
    try {
      if (navigator.share) { navigator.share({ text: t }).catch(() => {}); return t; }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(() => toast('Copiado! Cole para os amigos.'), () => toast(t)); return t; }
    } catch (_) { /* sem API de compartilhar */ }
    toast(t);
    return t;
  }

  // mantém o PRNG ligado só enquanto a vida atual for a Vida do Dia
  function sincronizar() {
    if (comecando) return;
    const deve = !!(V && V.diaria && !V.morto);
    if (!deve) soltar();
    else if (!ativo) semear(`retomar:${V.diaria}:${V.idade}`);
  }

  globalThis.VIDADODIA = {
    info, comecar, textoCompartilhar, compartilhar,
    ativa: () => !!(V && V.diaria && !V.morto),
    // testes: VIDADODIA.agora = () => new Date(2026, 11, 31)
    agora: null, cartaoPadrao: true, _quem: quem, _hash: hash,
    comecando: () => comecando,   // deus.js: o nascimento da Vida do Dia ignora o nascimento personalizado
  };

  // a tela de verdade fica no front (destino-ui.js); o cartão simples daqui só aparece sem ele
  const temUiPropria = () => MODULOS.some((m) => m.id === 'vidadodia-ui' || m.id === 'destino-ui') || VIDADODIA.cartaoPadrao === false;

  MODULOS.push({
    id: 'vidadodia',
    init() {
      estado();
      const r0 = render;
      render = function () { sincronizar(); return r0.apply(this, arguments); };
      const e0 = envelhecer;
      envelhecer = function () {
        if (V && V.diaria && !V.morto && !modalAberto) semear(`ano:${V.diaria}:${V.idade + 1}`);
        else if (!(V && V.diaria)) soltar();
        return e0.apply(this, arguments);
      };
      const n0 = nascer;
      nascer = function () { if (!comecando) soltar(); return n0.apply(this, arguments); };
      const c0 = continuarComo;
      continuarComo = function () { soltar(); return c0.apply(this, arguments); };   // herdeiro: Math.random normal
      const l0 = ligarNova;
      ligarNova = function () {
        const r = l0.apply(this, arguments);
        $$('[data-vdd="comecar"]').forEach((b) => (b.onclick = () => comecar()));
        return r;
      };
    },
    migrar() { estado(); if (V && V.diaria && !/^\d{8}$/.test(String(V.diaria))) delete V.diaria; },
    herdar() { if (V) delete V.diaria; },
    morrer() {
      if (!V || !V.diaria) return;
      if (V.deus) { soltar(); return; }   // Modo Deus (deus.js): nunca conta como resultado do dia
      const d = estado(), c = S.cemiterio[0] || {};
      const r = { nota: typeof c.nota === 'number' ? c.nota : 0, letra: c.letra || '—', titulo: c.titulo || nomeCompleto(V) };
      c.diaria = V.diaria;
      d.ultimo = { dia: V.diaria, ...r };
      if (!d.melhor[V.diaria] || r.nota > d.melhor[V.diaria].nota) d.melhor[V.diaria] = r;
      const dias = Object.keys(d.melhor).sort();
      while (dias.length > 60) delete d.melhor[dias.shift()];
      soltar();
    },
    topoNova() {
      if (temUiPropria()) return '';
      const i = info();
      return `<div class="card vdd-card"><b>🌅 Vida do Dia · ${i.data}</b>
        <p class="mini">${esc(i.nome)} ${esc(i.sobrenome)}, de ${esc(i.cidade)}. A mesma vida para todo mundo hoje.${i.melhorHoje ? ` Sua melhor nota hoje: ${esc(i.melhorHoje.letra)} (${i.melhorHoje.nota}).` : ''}${i.sequencia ? ` 🔥 ${i.sequencia} ${i.sequencia === 1 ? 'dia' : 'dias'} seguidos.` : ''}</p>
        <button class="btn" data-vdd="comecar">${i.jogadaHoje ? '🌅 Jogar de novo' : '🌅 Viver a Vida do Dia'}</button></div>`;
    },
    secao(aba) {
      if (aba !== 'morte' || !V || !V.diaria || temUiPropria()) return '';
      return `<div class="card vdd-fim"><b>🌅 Vida do Dia ${dataCurta(V.diaria)}</b><p class="mini">${esc(textoCompartilhar(V.diaria))}</p>
        <button class="btn" data-vdd="compartilhar">📤 Compartilhar</button></div>`;
    },
    ligar() {
      $$('[data-vdd="compartilhar"]').forEach((b) => (b.onclick = () => compartilhar()));
      $$('[data-vdd="comecar"]').forEach((b) => (b.onclick = () => comecar()));
    },
  });
})();
