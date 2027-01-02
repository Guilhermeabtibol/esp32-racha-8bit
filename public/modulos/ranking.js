// =====================================================================
//  Módulo: Ranking dos Mais Ricos (fase 4 · R7)
//  Todo ano sai a lista dos mais ricos do país fictício: 30 NPCs que nascem
//  da semente do mundo (mesma semente = mesmos bilionários, com nome, setor
//  e história). O patrimônio deles anda com o humor do mercado desta vida
//  (V.mercado.humor), com as crises e as eras do MUNDO (tecnologia sobe na
//  era dos robôs, construção sofre na crise...), e os velhos passam a fortuna
//  para herdeiros. O herdeiro do jogador continua no mesmo país (mesmos NPCs).
//  O jogador entra na lista pelo patrimônio. Diário calado: no máximo 1 linha
//  por ano, só quando a posição muda. Capa de revista (cena) ao entrar no
//  Top 10 e ao chegar em 1º; ao entrar no Top 10, um NPC vira rival
//  bilionário (arco 'magnata' em arcos.js). Modo Deus: fora do ranking.
//  Persistência por semente em S.ranking[sem] = { rec: { nome, pos, ano }, fam: [{ n, sb, v, s }] }:
//  famílias de vidas passadas que entraram na lista aparecem como NPCs nas vidas futuras.
//  Estado em V.ranking = { sem, y, npcs: [{ n, sb, sx, s, v, h, i, her }], pos, melhor, capa10, capa1, rival, rivalPend, hist }.
//  Expõe globalThis.RANKING = { top(n), posicao(), estado(), npc(i), ajustar(i, mult), rival(), recorde() }.
//    top(n) → [{ nome, setor, ic, valor, voce: bool, pos, historia }]
// =====================================================================
'use strict';
(function () {
  const N_NPC = 30;
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const RK = () => (V && V.ranking) || null;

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
  // ruído determinístico por NPC e ano (não consome Math.random: não mexe na Vida do Dia)
  const ruido = (sem, i, y) => { const r = mulberry32(hash(`rk|${sem}|${i}|${y}`)); return (r() + r() + r() - 1.5) * 2; };

  // setores: beta (quanto o humor do mercado pesa), eras que empurram, crise extra
  const SETORES = [
    { id: 'bancos', ic: '🏦', nome: 'Bancos', beta: 1.3, crise: -0.05 },
    { id: 'varejo', ic: '🛒', nome: 'Varejo', beta: 1.0, eras: { imersiva: -0.04 } },
    { id: 'agro', ic: '🌾', nome: 'Agronegócio', beta: 0.6, boom: 0.03 },
    { id: 'mineracao', ic: '⛏️', nome: 'Mineração', beta: 1.1 },
    { id: 'tecnologia', ic: '💻', nome: 'Tecnologia', beta: 1.5, eras: { assistentes: 0.07, drones: 0.05, robos: 0.06, imersiva: 0.06 } },
    { id: 'midia', ic: '📺', nome: 'Mídia', beta: 0.9, eras: { assistentes: -0.03, imersiva: -0.03 } },
    { id: 'construcao', ic: '🏗️', nome: 'Construção', beta: 1.2, crise: -0.05, mega: 0.05 },
    { id: 'bebidas', ic: '🍺', nome: 'Bebidas', beta: 0.5, mega: 0.04 },
    { id: 'saude', ic: '💊', nome: 'Saúde', beta: 0.6, eras: { bio: 0.07 }, epidemia: 0.08 },
    { id: 'logistica', ic: '🚚', nome: 'Logística', beta: 1.0, eras: { drones: 0.06 }, epidemia: 0.04 },
    { id: 'energia', ic: '⚡', nome: 'Energia', beta: 0.8, eras: { verde: 0.07, reparo: 0.05 } },
    { id: 'moda', ic: '👗', nome: 'Moda', beta: 1.1 },
  ];
  const HERANCA = { id: 'heranca', ic: '🏛️', nome: 'Herança de família', beta: 0.8 };
  const setor = (k) => (k === -1 ? HERANCA : SETORES[k] || SETORES[0]);
  const HISTORIAS = [
    'Começou vendendo {x} numa barraca de feira e hoje tem {y}.',
    'Herdou {y} do avô e triplicou o tamanho em dez anos.',
    'Largou a faculdade para abrir {y}. Diz que nunca leu um livro de administração.',
    'Comprou {y} falida num leilão e transformou na maior do país.',
    'Ganhou o primeiro milhão com {x} e nunca mais parou.',
    'Fez fortuna discreta com {y}. Ninguém sabe a cara, só o sobrenome.',
    'Casou com a herdeira de {y}, divorciou e ficou com metade. Depois, com tudo.',
    'Ex-entregador, fundou {y} no quarto dos fundos da casa da mãe.',
  ];
  const COISAS = { bancos: ['empréstimo para vizinho', 'um banco digital'], varejo: ['bala no semáforo', 'uma rede de lojas'], agro: ['muda de café', 'um império de soja'], mineracao: ['cascalho', 'três minas na serra'],
    tecnologia: ['conserto de celular', 'um aplicativo que todo mundo usa'], midia: ['rádio comunitária', 'uma rede de TV'], construcao: ['reforma de banheiro', 'uma construtora de arranha-céus'],
    bebidas: ['caldo de cana', 'uma cervejaria nacional'], saude: ['farmácia de bairro', 'uma rede de hospitais'], logistica: ['frete de kombi', 'uma frota de caminhões'],
    energia: ['placa solar de telhado', 'três hidrelétricas'], moda: ['camiseta estampada', 'uma grife famosa'] };
  function historia(n) {
    if (n.her) return `Herdeiro${n.sx === 'F' ? 'a' : ''} da fortuna de ${n.her}.`;
    if (n.s === -1) return `A família de ${n.de || 'alguém'} que já esteve nesta lista, em outra vida deste mundo.`;
    const s = setor(n.s), c = COISAS[s.id] || ['pouca coisa', 'uma empresa'];
    return HISTORIAS[n.h % HISTORIAS.length].replace('{x}', c[0]).replace('{y}', c[1]);
  }

  // ---------- criação (determinística pela semente; a fortuna inicial depende do ano em que a lista nasce)
  function gerar(sem, y) {
    const r = mulberry32(hash(`ranking|${sem}`));
    const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
    const nm = typeof NOMES_M !== 'undefined' ? NOMES_M : ['João'], nf = typeof NOMES_F !== 'undefined' ? NOMES_F : ['Maria'];
    const sbs = typeof SOBRENOMES !== 'undefined' ? SOBRENOMES : ['Silva'];
    const out = [];
    for (let k = 0; k < N_NPC; k++) {
      const sx = r() < 0.38 ? 'F' : 'M';
      // Top 10: de ~R$ 3 bi a ~R$ 120 mi; do 11º ao 30º: de ~R$ 110 mi a ~R$ 10 mi
      const base = k < 10 ? 3e9 * Math.pow(0.70, k) : 1.1e8 * Math.pow(0.885, k - 10);
      const v = Math.round(base * (0.85 + r() * 0.3) * Math.pow(1.035, Math.max(0, y - 2027)));
      out.push({ n: (sx === 'F' ? nf : nm)[Math.floor(r() * (sx === 'F' ? nf : nm).length)], sb: sbs[Math.floor(r() * sbs.length)], sx, s: ri(0, SETORES.length - 1), v, b: v, y0: y, h: ri(0, 99), i: ri(42, 84) });
    }
    // famílias de vidas passadas nesta semente
    const b = S && S.ranking && S.ranking[sem];
    if (b && Array.isArray(b.fam)) for (const f of b.fam.slice(-2)) out.push({ n: 'Família', sb: f.sb, sx: 'M', s: -1, v: Math.round(f.v * 0.8), b: Math.round(f.v * 0.8), y0: y, h: 0, i: 70, de: f.de });
    return out;
  }

  const novo = (sem, y) => ({ sem, y, npcs: gerar(sem, y), pos: null, melhor: null, capa10: false, capa1: false, rival: null, rivalPend: false, hist: [] });
  function migrar() {
    if (!V) return;
    if (!V.ranking || typeof V.ranking !== 'object' || !Array.isArray(V.ranking.npcs)) {
      const sem = V.mundo && typeof V.mundo.sem === 'number' ? V.mundo.sem : hash(`${V.nome}|${V.sobrenome}|${V.cidade}`);
      V.ranking = novo(sem, anoAtual());
    }
    if (!Array.isArray(V.ranking.hist)) V.ranking.hist = [];
  }

  // ---------- o ano dos bilionários
  function evoluir(y) {
    const rk = RK();
    const humor = (V.mercado && typeof V.mercado.humor === 'number') ? V.mercado.humor : 0;
    const M = globalThis.MUNDO;
    let I = null, era = null;
    try { I = M && M.inicios ? M.inicios(y) : null; era = M && M.eraAtual ? M.eraAtual() : null; } catch (_) { /* sem mundo */ }
    const eraRecente = era && y - era.desde < 12 ? era.id : null;
    let infl = 0.035;
    try { if (globalThis.CRISES && CRISES.inflacaoAno) { let x = Number(CRISES.inflacaoAno()); if (x > 1) x /= 100; if (isFinite(x) && x > -0.2 && x < 0.5) infl = x; } } catch (_) { /* sem inflação (back-B) */ }
    rk.npcs.forEach((n, k) => {
      const s = setor(n.s);
      let gr = infl * 0.6 + 0.01 + humor * s.beta + ruido(rk.sem, k, y) * 0.04;
      if (I && I.crise && s.crise) gr += s.crise;
      if (I && I.boom && s.boom) gr += s.boom;
      if (I && I.epidemia && s.epidemia) gr += s.epidemia;
      if (I && I.mega && s.mega) gr += s.mega;
      if (eraRecente && s.eras && s.eras[eraRecente]) gr += s.eras[eraRecente];
      let v = n.v * (1 + Math.max(-0.5, Math.min(0.6, gr)));
      // volta devagar para a tendência de cada fortuna (~4% ao ano): o ranking não explode nem some
      if (!n.b || !n.y0) { n.b = n.v; n.y0 = y; }
      const alvo = n.b * Math.pow(1.04, y - n.y0);
      v *= Math.pow(alvo / Math.max(1, v), 0.1);
      n.v = Math.max(5e6, Math.round(v));
      n.i++;
      // sucessão: a fortuna passa (dividida) para um herdeiro
      if (n.i > 86 + (hash(`${rk.sem}|${k}|${n.n}`) % 12)) {
        const r = mulberry32(hash(`her|${rk.sem}|${k}|${y}`));
        const sx = r() < 0.45 ? 'F' : 'M', l = sx === 'F' ? NOMES_F : NOMES_M;
        n.her = `${n.n} ${n.sb}`; n.n = l[Math.floor(r() * l.length)]; n.sx = sx; n.i = 48 + Math.floor(r() * 14); n.v = Math.round(n.v * 0.65); n.b = Math.round((n.b || n.v) * 0.65);
      }
    });
    rk.y = y;
  }

  const pat = () => { try { return Math.round(patrimonio()); } catch (_) { return V.dinheiro; } };
  const ordenados = () => RK().npcs.map((n, i) => ({ n, i })).sort((a, b) => b.n.v - a.n.v);
  function posicaoDe(v) {
    const rk = RK();
    if (!rk || V.deus || v <= 0) return null;
    const p = 1 + rk.npcs.filter((n) => n.v > v).length;
    return p <= N_NPC ? p : null;
  }
  const ord = (p) => `${p}º`;

  function anoRanking() {
    const rk = RK(), y = anoAtual();
    if (rk.y >= y) return;
    evoluir(y);
    if (V.deus) { rk.pos = null; return; }
    if (V.idade < 16) return;
    const v = pat(), p = posicaoDe(v), antes = rk.pos;
    rk.pos = p;
    if (p) { rk.hist.push({ a: y, p }); if (rk.hist.length > 12) rk.hist.shift(); }
    if (p && (rk.melhor === null || p < rk.melhor)) rk.melhor = p;
    // diário: só quando muda de posição (1 linha)
    if (p !== antes && (p || antes)) {
      const t = !p ? `📰 Ranking dos Mais Ricos de ${y}: você saiu da lista (era ${ord(antes)}).`
        : !antes ? `📰 Ranking dos Mais Ricos de ${y}: você entrou na lista, em ${ord(p)}, com ${fmtCurto(v)}.`
          : `📰 Ranking dos Mais Ricos de ${y}: você ${p < antes ? 'subiu' : 'caiu'} para ${ord(p)} (${fmtCurto(v)}).`;
      add(t, p && (!antes || p < antes) ? 'money' : 'dim');
    }
    // capas de revista
    if (p === 1 && !rk.capa1) { rk.capa1 = true; rk.capa10 = true; capa(1, v); marcarRival(p); }
    else if (p && p <= 10 && !rk.capa10) { rk.capa10 = true; capa(p, v); marcarRival(p); }
  }

  function marcarRival(p) {
    const rk = RK();
    if (rk.rival !== null) return;
    const l = ordenados().filter((x) => x.n.s !== -1);
    // quem está logo acima (ou o 2º, se o jogador é o 1º)
    const alvo = p === 1 ? l[0] : l[Math.max(0, p - 2)];
    if (!alvo) return;
    rk.rival = alvo.i; rk.rivalPend = true;
  }

  function capa(p, v) {
    const rev = pick(['Fortuna & Poder', 'Revista Cifrão', 'Os Donos do País', 'Capital Semanal']);
    const um = p === 1;
    const fam = V.pessoas.filter((x) => x.vivo && ['conjuge', 'filho'].includes(x.tipo));
    fila.push({ titulo: um ? '👑 A pessoa mais rica do país' : '📰 Capa de revista', classe: 'cena', cena: { tipo: 'capa', icone: um ? '👑' : '📰', legenda: `${rev} · ${anoAtual()}` },
      texto: um ? `A ${rev} quer você na capa: "${nomeCompleto(V)}, a fortuna número 1 do país", com ${fmtCurto(v)}. O fotógrafo pergunta como você quer aparecer.`
        : `A ${rev} publicou o Top 10 dos mais ricos, e você está lá: ${ord(p)}, com ${fmtCurto(v)}. Querem você na capa da edição especial.`,
      opcoes: [
        fam.length ? { t: '👨‍👩‍👧 Posar com a família', f: () => { mod({ feliz: 6 }); fam.forEach((x) => (x.rel = clamp(x.rel + 5))); V.fama = clamp((V.fama || 0) + 3); fim(um, rev, 'com a família'); return `A capa saiu com a família toda no sofá. ${fam[0].nome} comprou dez exemplares.`; } } : null,
        { t: '🕶️ Sozinh' + g('o', 'a') + ', de braços cruzados', f: () => { V.fama = clamp((V.fama || 0) + 6); mod({ feliz: 4 }); fim(um, rev, 'de braços cruzados'); return 'Terno escuro, olhar de quem manda. A capa virou meme e papel de parede ao mesmo tempo.'; } },
        { t: '🙅 Recusar a capa', f: () => { karma(2); V.fama = clamp((V.fama || 0) + 2); fim(um, rev, 'sem foto: recusou a capa'); return `A ${rev} saiu com uma silhueta e a frase "quem é ${nomeCompleto(V)}?". Vendeu mais ainda.`; } },
      ].filter(Boolean) });
  }
  function fim(um, rev, como) {
    reg({ icone: um ? '👑' : '📰', texto: um ? `Fortuna número 1 do país, capa da ${rev} (${como}).` : `Entrou no Top 10 dos mais ricos do país, capa da ${rev} (${como}).`, peso: um ? 5 : 4, tipo: 'ranking' });
  }

  function top(n) {
    const rk = RK();
    if (!rk) return [];
    n = n || 10;
    const l = ordenados().map((x) => ({ nome: x.n.s === -1 ? `Família ${x.n.sb}` : `${x.n.n} ${x.n.sb}`, setor: setor(x.n.s).nome, ic: setor(x.n.s).ic, valor: x.n.v, voce: false, historia: historia(x.n), idx: x.i, rival: rk.rival === x.i }));
    if (!V.deus && V.idade >= 16) {
      const v = pat(), p = posicaoDe(v);
      if (p) l.splice(p - 1, 0, { nome: nomeCompleto(V), setor: 'Você', ic: '⭐', valor: v, voce: true, historia: '', idx: -1, rival: false });
    }
    return l.slice(0, n).map((x, k) => ({ ...x, pos: k + 1 }));
  }

  globalThis.RANKING = {
    top,
    posicao: () => (RK() && !V.deus ? posicaoDe(pat()) : null),
    estado: () => { const rk = RK(); return rk ? { pos: rk.pos, melhor: rk.melhor, ano: rk.y, capa10: rk.capa10, capa1: rk.capa1, rival: rk.rival !== null ? RANKING.npc(rk.rival) : null, hist: rk.hist.slice(), deus: !!V.deus } : null; },
    npc: (i) => { const rk = RK(), n = rk && rk.npcs[i]; if (!n) return null; const pos = 1 + rk.npcs.filter((x) => x.v > n.v).length; return { idx: i, nome: n.s === -1 ? `Família ${n.sb}` : n.n, sobrenome: n.sb, sexo: n.sx, idade: n.i, setor: setor(n.s).nome, ic: setor(n.s).ic, valor: n.v, pos, historia: historia(n) }; },
    ajustar: (i, mult) => { const rk = RK(), n = rk && rk.npcs[i]; if (n && isFinite(mult) && mult > 0) n.v = Math.max(5e6, Math.round(n.v * mult)); },
    rival: () => (RK() && RK().rival !== null ? RANKING.npc(RK().rival) : null),
    // usado pelo arco 'magnata' (arcos.js)
    rivalPendente: () => !!(RK() && RK().rivalPend && !V.deus),
    rivalIniciado: () => { if (RK()) RK().rivalPend = false; },
    recorde: () => { const b = S.ranking && V && RK() && S.ranking[RK().sem]; return b && b.rec ? { ...b.rec } : null; },
  };

  MODULOS.push({
    id: 'ranking',
    init() {
      CONQUISTAS.push(
        { id: 'rank_top10', icone: '📰', nome: 'Capa de revista', desc: 'Entrar no Top 10 do Ranking dos Mais Ricos', teste: (v) => !!(v.ranking && !v.deus && v.ranking.melhor && v.ranking.melhor <= 10) },
        { id: 'rank_1', icone: '👑', nome: 'A maior fortuna do país', desc: 'Chegar ao 1º lugar do Ranking dos Mais Ricos', teste: (v) => !!(v.ranking && !v.deus && v.ranking.melhor === 1) },
      );
    },
    migrar,
    nascer() { V.ranking = null; migrar(); },
    herdar(velho) {
      // o herdeiro continua no mesmo país: mesmos bilionários, mesmo rival
      const r = velho && velho.ranking;
      if (r && Array.isArray(r.npcs)) V.ranking = { ...r, npcs: r.npcs.map((n) => ({ ...n })), pos: null, melhor: null, capa10: false, capa1: false, rivalPend: false, hist: [] };
      else { V.ranking = null; migrar(); }
    },
    ano() { if (!RK() || V.morto) return; try { anoRanking(); } catch (e) { console.error('ranking', e); } },
    morrer() {
      const rk = RK(), c = S.cemiterio[0];
      if (!rk || V.deus) return;
      if (c && rk.melhor) c.ranking = rk.melhor;
      if (!rk.melhor) return;
      // o mundo lembra: recorde da semente e a família vira NPC nas próximas vidas
      if (!S.ranking || typeof S.ranking !== 'object') S.ranking = {};
      const b = S.ranking[rk.sem] || (S.ranking[rk.sem] = {});
      if (!b.rec || rk.melhor < b.rec.pos) b.rec = { nome: nomeCompleto(V), pos: rk.melhor, ano: (rk.hist.find((h) => h.p === rk.melhor) || { a: anoAtual() }).a };
      const v = pat();
      if (v > 0) {
        b.fam = (Array.isArray(b.fam) ? b.fam : []).filter((f) => f.sb !== V.sobrenome);
        b.fam.push({ sb: V.sobrenome, v, de: nomeCompleto(V) });
        if (b.fam.length > 2) b.fam.shift();
      }
      const ks = Object.keys(S.ranking);
      if (ks.length > 24) delete S.ranking[ks[0]];
    },
  });
})();
