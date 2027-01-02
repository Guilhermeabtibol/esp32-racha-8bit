// =====================================================================
//  Módulo: Álbum da família (G7)
//  60 momentos colecionáveis que atravessam gerações: primeiros passos,
//  formatura, casamento, filhos, netos, aposentadoria, viagens, carros
//  raros, Natal em família... Cada momento entra uma vez por família, com
//  emoji, título, ano, idade e quem era o personagem (e a geração dele).
//  Detecção sem sorteio (pode rodar no render): comparação do estado de
//  agora (como destino.js faz) + os momentos registrados no DESTINO
//  (tipo → id do álbum) + ganchos nascer, herdar e morrer.
//  Vidas no Modo Deus (V.deus) não colam fotos no álbum.
//  Tamanho: S.album guarda só a família atual (cada foto = [ano, idade, pessoa])
//  e um resumo das últimas 8 famílias: fica bem abaixo de 20 KB.
//
//  API (globalThis.ALBUM):
//    lista() → [{ id, ic, t, tem, ano, idade, quem, geracao, cor }] (os 60, na ordem)
//    progresso() → { n, total }
//    geracoes() → [{ geracao, nome, cor, rotulo, n }]
//    familias() → [{ sobrenome, n, fim }] (famílias anteriores)
//    marcar(id) → bool (para outros módulos colarem um momento do catálogo)
//    abrir() → mostra a tela do álbum
//    renderAlbum() / renderCartao() → HTML (só desenho)
//  Estado: S.album = { fam, sob, p: [[nome, geracao]], m: { id: [ano, idade, pIdx] }, ant: [...] }
//          V.alb = { casou, casouId, linhas, ano } (auxiliar da vida atual)
// =====================================================================
'use strict';
(function () {
  const CORES = ['#e4a853', '#5fb3a1', '#8e7cc3', '#e07a5f', '#4f9bd9', '#c06c84', '#81b29a', '#d4a373'];
  const cor = (g) => CORES[(Math.max(1, g) - 1) % CORES.length];
  const qtd = (t) => V.pessoas.filter((p) => p.tipo === t).length;
  const vivo = (t) => V.pessoas.some((p) => p.vivo && p.tipo === t);
  const lux = (f) => !!(V.luxo && Array.isArray(V.luxo.itens) && V.luxo.itens.some(f));
  const epoca = (id) => !!(V.ep && Array.isArray(V.ep.hist) && V.ep.hist.some((h) => h[0] === id));
  const mandatos = () => (V.soc && V.soc.pol && Array.isArray(V.soc.pol.mandatos) ? V.soc.pol.mandatos : []);
  const pat = () => { try { return patrimonio(); } catch (_) { return V.dinheiro; } };
  const anosCasado = () => { const a = V.alb, c = a && V.pessoas.find((p) => p.vivo && p.tipo === 'conjuge' && p.id === a.casouId); return c && typeof a.casou === 'number' ? V.idade - a.casou : -1; };

  // ok(): teste no estado (sem sorteio). Sem ok = só por DESTINO/ganchos. em: idade fixa do marco.
  const MOMENTOS = [
    { id: 'nasceu', ic: '👶', t: 'Chegou ao mundo', em: 0, ok: () => true },
    { id: 'passos', ic: '🚶', t: 'Primeiros passos', em: 1, ok: () => V.idade >= 1 },
    { id: 'palavra', ic: '🗣️', t: 'A primeira palavra', em: 2, ok: () => V.idade >= 2 },
    { id: 'escola', ic: '🎒', t: 'Primeiro dia de aula', ok: () => V.escola === 'fund' || V.edu.form >= 1 },
    { id: 'dente', ic: '🦷', t: 'Caiu o primeiro dente', em: 6, ok: () => V.idade >= 6 },
    { id: 'bike', ic: '🚲', t: 'Bicicleta sem rodinhas', em: 7, ok: () => V.idade >= 7 },
    { id: 'pet', ic: '🐾', t: 'Um bichinho em casa', ok: () => qtd('pet') > 0 },
    { id: 'amizade', ic: '🤝', t: 'Amizade para a vida', ok: () => V.pessoas.some((p) => p.vivo && p.tipo === 'amigo' && p.rel >= 85) },
    { id: 'quinze', ic: '🎂', t: 'Festa de 15 anos', em: 15, ok: () => V.idade >= 15 },
    { id: 'medio', ic: '📜', t: 'Terminou a escola', ok: () => V.edu.form >= 2 },
    { id: 'cnh', ic: '🪪', t: 'Carteira de motorista', ok: () => !!(V.hab && (V.hab.A || V.hab.B)) },
    { id: 'carro', ic: '🚗', t: 'O primeiro carro', ok: () => V.bens.some((b) => b.tipo === 'veiculo') },
    { id: 'namoro', ic: '💘', t: 'Primeiro namoro', ok: () => V.pessoas.some((p) => ['parceiro', 'conjuge', 'ex'].includes(p.tipo)) },
    { id: 'facul', ic: '🏫', t: 'Entrou na faculdade', ok: () => !!V.edu.facul || V.edu.cursos.length > 0 },
    { id: 'formatura', ic: '🎓', t: 'Formatura', ok: () => V.edu.cursos.length > 0 },
    { id: 'pos', ic: '📚', t: 'Pós-graduação', ok: () => Array.isArray(V.edu.posFeitas) && V.edu.posFeitas.length > 0 },
    { id: 'emprego', ic: '💼', t: 'Primeiro emprego', ok: () => !!V.trab },
    { id: 'promocao', ic: '📈', t: 'A primeira promoção', ok: () => !!(V.trab && V.trab.nivel >= 1 && !V.trab.publico) },
    { id: 'topo', ic: '🧗', t: 'Topo da carreira' },
    { id: 'posse', ic: '🏛️', t: 'Posse no serviço público', ok: () => !!(V.trab && V.trab.publico) },
    { id: 'sozinho', ic: '🧳', t: 'Saiu da casa dos pais', ok: () => V.idade >= 16 && !V.moraComPais },
    { id: 'casa', ic: '🏡', t: 'A casa própria', ok: () => V.bens.some((b) => b.tipo === 'imovel') },
    { id: 'casou', ic: '💍', t: 'Casamento', ok: () => vivo('conjuge') },
    { id: 'filho', ic: '🍼', t: 'Nasceu o primeiro filho', ok: () => qtd('filho') >= 1 },
    { id: 'filho2', ic: '👧', t: 'Mais um na família', ok: () => qtd('filho') >= 2 },
    { id: 'casacheia', ic: '👨‍👩‍👧‍👦', t: 'Casa cheia: 3 filhos', ok: () => qtd('filho') >= 3 },
    { id: 'neto', ic: '👵', t: 'O primeiro neto', ok: () => qtd('neto') >= 1 },
    { id: 'aposentou', ic: '🏖️', t: 'Aposentadoria', ok: () => !!V.aposentado },
    { id: 'viagem', ic: '✈️', t: 'A primeira viagem', ok: () => (V.marcos.viagens || 0) >= 1 },
    { id: 'mundo', ic: '🌍', t: 'Rodou o mundo', ok: () => (V.marcos.viagens || 0) >= 5 },
    { id: 'exterior', ic: '🗺️', t: 'Morar em outro país', ok: () => !!(V.local && Array.isArray(V.local.paises) && V.local.paises.length > 1) },
    { id: 'negocio', ic: '🏪', t: 'O próprio negócio', ok: () => (V.marcos.negocios || 0) > 0 || (V.empresas || []).length > 0 },
    { id: 'milhao', ic: '💰', t: 'O primeiro milhão', ok: () => pat() >= 1e6 },
    { id: 'dezmi', ic: '🤑', t: 'Dez milhões', ok: () => pat() >= 1e7 },
    { id: 'loteria', ic: '🎟️', t: 'Ganhou na loteria', ok: () => !!V.marcos.loteria },
    { id: 'fama', ic: '🌟', t: 'Rosto conhecido', ok: () => (V.fama || 0) >= 75 },
    { id: 'eleito', ic: '🗳️', t: 'Eleição vencida', ok: () => mandatos().length > 0 },
    { id: 'presidente', ic: '🇧🇷', t: 'Presidência da República', ok: () => mandatos().includes('presidente') },
    { id: 'sonho', ic: '🌠', t: 'Realizou o sonho' },
    { id: 'meta', ic: '🎯', t: 'Meta da década cumprida' },
    { id: 'palco', ic: '🎤', t: 'Brilhou no palco', ok: () => !!(V.palco && V.palco.auge >= 2) },
    { id: 'prata', ic: '💒', t: 'Bodas de prata', ok: () => anosCasado() >= 25 },
    { id: 'ouro', ic: '🥇', t: 'Bodas de ouro', ok: () => anosCasado() >= 50 },
    { id: 'cinquenta', ic: '🎉', t: '50 anos de vida', em: 50, ok: () => V.idade >= 50 },
    { id: 'oitenta', ic: '🧁', t: '80 anos bem vividos', em: 80, ok: () => V.idade >= 80 },
    { id: 'cem', ic: '💯', t: 'Centenário', em: 100, ok: () => V.idade >= 100 },
    { id: 'raro', ic: '🏎️', t: 'Um carro raro na garagem', ok: () => V.bens.some((b) => b.raro) },
    { id: 'leilao', ic: '🔨', t: 'Arrematou num leilão', ok: () => !!(V.gar && V.gar.ganhos > 0) },
    { id: 'arte', ic: '🖼️', t: 'A primeira obra de arte', ok: () => lux((x) => x.cat === 'arte') },
    { id: 'iate', ic: '🛥️', t: 'Barco ou jatinho', ok: () => lux((x) => x.cat === 'barco' || x.cat === 'jato') },
    { id: 'vitrine', ic: '💎', t: 'A Vitrine da família', ok: () => lux((x) => x.exposto !== undefined) },
    { id: 'natal', ic: '🎄', t: 'Natal em família', ok: () => epoca('natal') },
    { id: 'carnaval', ic: '🎭', t: 'Carnaval', ok: () => epoca('carnaval') },
    { id: 'junina', ic: '🌽', t: 'Arraiá', ok: () => epoca('junina') },
    { id: 'criancas', ic: '🪁', t: 'Dia das Crianças', ok: () => epoca('criancas') },
    { id: 'luto', ic: '🕯️', t: 'Uma despedida difícil' },
    { id: 'recomeco', ic: '🔓', t: 'Recomeço' },
    { id: 'herdeiro', ic: '🌳', t: 'Assumiu a família' },
    { id: 'praia', ic: '🐚', t: 'A casa de praia', ok: () => V.bens.some((b) => b.tipo === 'imovel' && b.id === 'praia') },
    { id: 'despedida', ic: '🕊️', t: 'A última página' },
  ];
  const TOTAL = MOMENTOS.length;   // 60
  const porId = (id) => MOMENTOS.find((m) => m.id === id);
  // tipos de momento do DESTINO → id do álbum
  const DO_DESTINO = { topo: 'topo', sonho: 'sonho', meta: 'meta', mundo: 'exterior', luto_pais: 'luto', luto_conj: 'luto', luto_filho: 'luto',
    solto: 'recomeco', leilao: 'leilao', presidente: 'presidente', eleito: 'eleito', loteria: 'loteria', casou: 'casou', filho: 'filho',
    neto: 'neto', formou: 'formatura', aposentou: 'aposentou', emprego: 'emprego', negocio: 'negocio', posse: 'posse' };

  // ---------- estado
  const famId = () => (V && V.fam && V.fam.id) || (S.album && S.album.fam) || 'f0';
  function A() {
    if (!S.album || typeof S.album !== 'object') S.album = {};
    const a = S.album;
    if (!Array.isArray(a.p)) a.p = [];
    if (!a.m || typeof a.m !== 'object') a.m = {};
    if (!Array.isArray(a.ant)) a.ant = [];
    return a;
  }
  // começa o álbum de uma família nova (o da anterior vira resumo)
  function novaFamilia() {
    const a = A();
    const n = Object.keys(a.m).length;
    if (a.fam && n) { a.ant.unshift({ sob: a.sob || '', n, fim: a.fim || null }); a.ant = a.ant.slice(0, 8); }
    S.album = { fam: famId(), sob: V.sobrenome, p: [], m: {}, ant: a.ant };
  }
  function pessoa() {
    const a = A(), nome = nomeCompleto(V), g = V.geracao || 1;
    let k = a.p.findIndex((x) => x[0] === nome && x[1] === g);
    if (k < 0) { a.p.push([nome, g]); k = a.p.length - 1; }
    return k;
  }
  function AV() { if (!V.alb || typeof V.alb !== 'object') V.alb = {}; return V.alb; }

  function colar(id, idade, ano) {
    const a = A();
    if (a.m[id] || !porId(id)) return false;
    a.m[id] = [ano !== undefined ? ano : anoAtual(), idade !== undefined ? idade : V.idade, pessoa()];
    a.fim = anoAtual();
    // no máximo 2 linhas por ano no diário (sem spam)
    const av = AV();
    if (av.ano !== V.idade) { av.ano = V.idade; av.linhas = 0; }
    if (av.linhas < 2 && id !== 'nasceu') { av.linhas++; add(`📸 Álbum da família: ${porId(id).ic} ${porId(id).t} (${Object.keys(a.m).length} de ${TOTAL}).`, 'dim'); }
    return true;
  }
  const podeColar = () => !!(V && !V.deus && (A().fam === famId()));

  let checando = false;
  function checar() {
    if (!V || checando) return;
    const a = A();
    if (!a.fam) { a.fam = famId(); a.sob = V.sobrenome; }
    if (!podeColar()) return;
    checando = true;
    try {
      // casamento: guarda com quem e quando (para as bodas)
      const av = AV(), conj = V.pessoas.find((p) => p.vivo && p.tipo === 'conjuge');
      if (conj && av.casouId !== conj.id) { av.casouId = conj.id; av.casou = V.idade; }
      // momentos do DESTINO (com a idade e o ano em que aconteceram)
      const ms = globalThis.DESTINO && typeof DESTINO.momentos === 'function' ? DESTINO.momentos() : [];
      for (const m of ms) { const id = DO_DESTINO[m.tipo]; if (id && !a.m[id]) colar(id, m.idade, m.ano); }
      for (const m of MOMENTOS) {
        if (a.m[m.id] || !m.ok) continue;
        let ok = false;
        try { ok = !!m.ok(); } catch (_) { ok = false; }
        // marcos de idade levam a idade certa (ex.: herdeiro que já chega com 50 anos)
        if (ok) { if (typeof m.em === 'number') colar(m.id, m.em, V.anoNasc + m.em); else colar(m.id); }
      }
    } finally { checando = false; }
  }

  // ---------- leitura
  function lista() {
    const a = A();
    return MOMENTOS.map((m) => {
      const x = a.m[m.id], p = x ? a.p[x[2]] : null;
      return { id: m.id, ic: m.ic, t: m.t, tem: !!x, ano: x ? x[0] : null, idade: x ? x[1] : null, quem: p ? p[0] : null, geracao: p ? p[1] : null, cor: p ? cor(p[1]) : null };
    });
  }
  const progresso = () => ({ n: Object.keys(A().m).filter((k) => porId(k)).length, total: TOTAL });
  function geracoes() {
    const a = A(), cont = {};
    Object.values(a.m).forEach((x) => (cont[x[2]] = (cont[x[2]] || 0) + 1));
    return a.p.map((p, i) => ({ geracao: p[1], nome: p[0], cor: cor(p[1]), rotulo: `${p[1]}ª geração`, n: cont[i] || 0 }));
  }

  // =====================================================================
  //  INTERFACE (só desenho; o front redesenha à vontade)
  // =====================================================================
  function renderCartao() {
    if (!V) return '';
    const pr = progresso();
    return `<section class="ov-card ovl2-card ovl2-anexo alb-cartao"><div class="row-between"><h3 class="ovl2-t">📸 Álbum da família</h3><span class="mini">${pr.n} de ${pr.total}</span></div>
      ${typeof barra === 'function' ? barra(Math.round((pr.n / pr.total) * 100), 'ok') : ''}
      <p class="mini">Os grandes momentos de todas as gerações${V.deus ? ' (vidas no Modo Deus não colam fotos)' : ''}.</p>
      <button class="ov-bt" data-alb-abrir="1">📸 Abrir o álbum</button></section>`;
  }
  // cartão da grade da Família (L1)
  function cartao() {
    if (!V || !globalThis.OVUI) return '';
    const pr = progresso();
    return OVUI.cartao({ ic: '📸', tit: 'Álbum', sub: `${pr.n} de ${pr.total} momentos`, sec: 'familia', attrs: 'data-alb-abrir="1"' });
  }
  function renderAlbum() {
    if (!V) return '';
    const pr = progresso(), gs = geracoes(), a = A();
    const leg = gs.length ? `<div class="ov-lista alb-leg">${gs.map((g) => `<div class="ov-item"><span class="i-av alb-cor" style="--alb:${g.cor}" aria-hidden="true">📷</span><div class="i-c"><b>${esc(g.nome)}</b><span>${g.rotulo} · ${g.n} ${g.n === 1 ? 'momento' : 'momentos'}</span></div></div>`).join('')}</div>` : '';
    const grade = lista().map((m) => m.tem
      ? `<div class="ov-card alb-foto" style="--alb:${m.cor}"><span class="alb-ic" aria-hidden="true">${m.ic}</span><b>${esc(m.t)}</b>
          <span class="mini">${m.ano} · ${esc(m.quem || '')} · ${m.idade} ${m.idade === 1 ? 'ano' : 'anos'} · ${m.geracao}ª geração</span></div>`
      : `<div class="ov-card alb-foto off"><span class="alb-ic" aria-hidden="true">❔</span><b>${esc(m.t)}</b><span class="mini">🔒 ainda não aconteceu</span></div>`).join('');
    const ant = a.ant.length ? `<details class="secao ov-card ovl2-det"><summary><h3>📚 Álbuns de outras famílias</h3><span class="mini">${a.ant.length}</span></summary><div class="list">${a.ant.map((f) => `<div class="item"><div><b>Família ${esc(f.sob || '')}</b><div class="mini">${f.n} de ${TOTAL} momentos${f.fim ? ` · até ${f.fim}` : ''}</div></div></div>`).join('')}</div></details>` : '';
    const p = Math.round((pr.n / pr.total) * 100);
    const hero = globalThis.OVUI ? OVUI.hero({ sec: 'familia', voltar: { attr: 'data-alb-voltar="1"', rot: 'Voltar' }, titulo: `📸 Álbum da família ${esc(a.sob || V.sobrenome)}`, sub: `${pr.n} de ${pr.total} momentos colecionados · ${p}%`,
      linha2: `<div class="ov-barra ovl2-barra"><div class="b-t" role="meter" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="Momentos colecionados"><i style="width:${p}%"></i></div></div>` }) : '';
    return `<section class="alb ovl2-tela" data-sec="familia">${hero}<div class="ov-corpo ovl2-corpo">
      ${leg}<div class="alb-grade">${grade}</div>${ant}<button class="ov-bt" data-alb-voltar="1">‹ Voltar</button></div></section>`;
  }

  let volta = 'pessoas';
  function abrir() {
    if (!V) return;
    volta = tab === 'album' ? volta : tab;
    if (V.morto) { $('#view').innerHTML = renderAlbum(); ligarAlbum(); return; }
    tab = 'album'; render();
  }
  function ligarAlbum() {
    $$('[data-alb-voltar]').forEach((b) => (b.onclick = () => { tab = V && V.morto ? 'morte' : volta || 'pessoas'; render(); }));
  }

  globalThis.ALBUM = {
    lista, progresso, geracoes,
    familias: () => A().ant.map((f) => ({ sobrenome: f.sob, n: f.n, fim: f.fim })),
    marcar: (id) => (podeColar() ? colar(id) : false),
    abrir, renderAlbum, renderCartao, cartao, total: TOTAL,
  };

  MODULOS.push({
    id: 'album',
    telas: { album: () => renderAlbum() },
    init() {
      const orig = render;
      render = function () {
        try { if (V && !V.morto) checar(); } catch (e) { console.error('album', e); }
        return orig.apply(this, arguments);
      };
    },
    migrar() { if (V && !S.album) { A().fam = famId(); S.album.sob = V.sobrenome; } },
    nascer() { novaFamilia(); },
    nasceu() { checar(); },
    herdar() {
      // o herdeiro continua a mesma família (o id vem do familia.js); se não for, começa outro álbum
      if (A().fam !== famId()) novaFamilia();
      V.alb = {};
      if (podeColar()) colar('herdeiro');
      checar();
    },
    ano() { if (V && !V.morto) checar(); },
    morrer() {
      try {
        if (!podeColar()) return;
        checar();
        colar('despedida');
      } catch (e) { console.error('album.morrer', e); }
    },
    secao(aba) {
      if (!V) return '';
      if (aba === 'pessoas' || aba === 'arvore' || aba === 'morte') return renderCartao();
      return '';
    },
    ligar() {
      $$('[data-alb-abrir]').forEach((b) => (b.onclick = () => abrir()));
      ligarAlbum();
    },
  });
})();
