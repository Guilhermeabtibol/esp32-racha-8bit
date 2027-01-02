// =====================================================================
//  Módulo: carros raros, leilões e garagem (G6)
//
//  🏁 Raro da semana: a cada semana ISO do relógio do aparelho, um modelo
//     exclusivo aparece na loja (escolhido por hash da semana, sem sorteio).
//     Estoque de 2 a 4 unidades que vai acabando ao longo da semana (o preço
//     sobe um pouco a cada unidade vendida). Cada aparelho leva no máximo 1
//     raro por semana (S.garagem.sem). O carro entra em V.bens como veículo
//     comum ({ tipo:'veiculo', id:'r_...', compra, anos }) com raro:1 e val
//     (valor de mercado próprio, que valoriza ou oscila todo ano).
//     Compatibilidade: valorBem é embrulhado (raro vale b.val) e
//     VEICULOS.find também procura no catálogo raro, então partesBens,
//     catVeiculo, trocarCarro, vender e financas.js continuam funcionando.
//  🔨 Leilões: 1 lote por ano de jogo (gerado no ano, nunca no render).
//     Modal em rodadas: lance +5%, lance +10%, esperar ou desistir, contra 3
//     NPCs com personalidade (🐂 teimoso, 🃏 blefador, 🎩 colecionador rico).
//     O martelo bate depois de 3 rodadas sem lance novo. Comissão de 5%.
//     O preço final pode passar do valor de mercado (arrependimento) ou sair
//     barato (pechincha). Lotes de arte/relógio vão para LUXO (se existir).
//  🚗 Garagem: coleção de modelos raros que já passaram pelo aparelho.
//  Dinheiro: compra, venda, lance e comissão → categoria 'bens' do balanço.
//
//  API (globalThis.LEILOES):
//    raroSemana() → { id, nome, icone, preco, estoque, restam, semana, comprado, dv, desc }
//    comprarRaro() → texto · pedirRaro() (modal de confirmação)
//    raros() → catálogo [{ id, nome, icone, preco, cat, dv, desc }]
//    garagem() → { carros: [{ i, id, nome, icone, val, compra, var, anos }], colecao: [ids], total }
//    lote() → { tipo, nome, ic, mercado, abertura, feito } | null (o lote deste ano)
//    entrar() → abre o leilão do lote do ano · emLeilao() → bool
//    estado() → { ganhos, perdidos, gastoTotal, melhor }
//    semanaISO(data?) → 'AAAA-Wss'
//    renderRaro() / renderLeilao() / renderGaragem() → HTML
//  Estado: V.gar = { lote, ganhos, perdidos, gasto, convite } · S.garagem = { sem, vistos: [ids] }
// =====================================================================
'use strict';
(function () {
  const RAROS = [
    { id: 'r_furacao', nome: 'Furacão GT 1972 "Prata"', icone: '🏎️', preco: 1800000, cat: 'B', dv: 0.06, vol: 0.08, desc: 'Só 40 foram feitos. O ronco do motor é patrimônio cultural.' },
    { id: 'r_condor', nome: 'Condor Conversível 1958', icone: '🚗', preco: 1200000, cat: 'B', dv: 0.05, vol: 0.06, desc: 'Capota de lona, cromados e cheiro de época.' },
    { id: 'r_jaguatirica', nome: 'Jaguatirica V12 Série Limitada', icone: '🏎️', preco: 4500000, cat: 'B', dv: 0.04, vol: 0.07, desc: 'Doze cilindros, doze unidades e uma lista de espera enorme.' },
    { id: 'r_vagalume', nome: 'Vagalume Elétrico (protótipo)', icone: '🚙', preco: 2200000, cat: 'B', dv: 0.02, vol: 0.16, desc: 'O futuro que não foi lançado. Pode virar peça de museu ou encalhar.' },
    { id: 'r_tubarao', nome: 'Tubarão Rally 1986', icone: '🚙', preco: 950000, cat: 'B', dv: 0.07, vol: 0.09, desc: 'Campeão de rali com lama original no para-lama.' },
    { id: 'r_sabia', nome: 'Sabiá Coupê 1964', icone: '🚘', preco: 680000, cat: 'B', dv: 0.05, vol: 0.06, desc: 'Pequeno, charmoso e restaurado peça por peça.' },
    { id: 'r_trovao', nome: 'Trovão Hipercarro Nº 7', icone: '🏎️', preco: 12000000, cat: 'B', dv: 0.03, vol: 0.06, desc: 'De 0 a 100 antes de você terminar de ler isto.' },
    { id: 'r_carcara', nome: 'Carcará Picape 1979', icone: '🛻', preco: 420000, cat: 'B', dv: 0.06, vol: 0.07, desc: 'Carregou a fazenda inteira por 40 anos e ainda pega de primeira.' },
    { id: 'r_maraja', nome: 'Marajá Limusine 1961', icone: '🚖', preco: 1500000, cat: 'B', dv: 0.04, vol: 0.05, desc: 'Levou presidentes e noivas. Tem até telefone (que não funciona).' },
    { id: 'r_queroquero', nome: 'Moto Quero-Quero 1948', icone: '🏍️', preco: 350000, cat: 'A', dv: 0.06, vol: 0.07, desc: 'A primeira moto montada no país. Barulhenta e orgulhosa.' },
    { id: 'r_onca', nome: 'Onça-Pintada Roadster', icone: '🏎️', preco: 3200000, cat: 'B', dv: 0.05, vol: 0.08, desc: 'Pintura artesanal que leva 6 meses para ficar pronta.' },
    { id: 'r_bandeirante', nome: 'Bandeirante Expedição', icone: '🚙', preco: 800000, cat: 'B', dv: 0.03, vol: 0.06, desc: 'Atravessou a Amazônia e o Atacama. Faltou só a Lua.' },
  ];
  const raroPorId = (id) => RAROS.find((x) => x.id === id);
  // lotes que não são carros (vão para LUXO, se o módulo existir)
  const LOTES_LUXO = [
    { cat: 'arte', ic: '🖼️', nome: 'Tela perdida de um mestre do barroco', base: 2500000, dv: 0.05, vol: 0.16, manut: 0.012 },
    { cat: 'arte', ic: '🎨', nome: 'Painel modernista redescoberto num porão', base: 900000, dv: 0.05, vol: 0.2, manut: 0.012 },
    { cat: 'arte', ic: '🗿', nome: 'Escultura de um artista do sertão', base: 300000, dv: 0.04, vol: 0.18, manut: 0.01 },
    { cat: 'relogio', ic: '🕰️', nome: 'Relógio de um aviador pioneiro', base: 700000, dv: 0.05, vol: 0.08, manut: 0.012 },
    { cat: 'joia', ic: '💎', nome: 'Broche de esmeralda de uma imperatriz', base: 1600000, dv: 0.035, vol: 0.06, manut: 0.008 },
  ];
  const NPC_NOMES = {
    teimoso: ['Seu Ademar', 'Dona Celeste', 'Seu Bento', 'Dona Neusa'],
    blefador: ['Rodrigão', 'Vivi Fontana', 'Juca Lero', 'Madame Sol'],
    rico: ['Dr. Albuquerque', 'Baronesa Leopoldina', 'Sr. Von Kessel', 'Dona Isaura Prado'],
  };
  const NPC_TIPO = { teimoso: { ic: '🐂', t: 'o teimoso' }, blefador: { ic: '🃏', t: 'o blefador' }, rico: { ic: '🎩', t: 'o colecionador rico' } };
  const COMISSAO = 0.05;

  // ---------- utilidades
  const comCat = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const fc = (v) => { const a = Math.abs(v); return a >= 1e9 ? `${v < 0 ? '-' : ''}R$ ${(a / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} bi` : fmtCurto(v); };
  const agora = () => (globalThis.VIDADODIA && typeof VIDADODIA.agora === 'function' ? VIDADODIA.agora() : new Date());
  function hash(txt) {
    let h = 2166136261;
    for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function semanaISO(d) {
    const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dia = x.getUTCDay() || 7;
    x.setUTCDate(x.getUTCDate() + 4 - dia);
    const ini = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
    const n = Math.ceil(((x - ini) / 86400000 + 1) / 7);
    return `${x.getUTCFullYear()}-W${String(n).padStart(2, '0')}`;
  }
  function abrirModal(m) {
    fila.push(m);
    Promise.resolve().then(() => { if (!modalAberto && fila.length) proximoModal(); });
  }
  const G = () => {
    if (!V) return null;
    if (!V.gar || typeof V.gar !== 'object') V.gar = {};
    const g = V.gar;
    for (const k of ['ganhos', 'perdidos', 'gasto']) if (typeof g[k] !== 'number') g[k] = 0;
    return g;
  };
  const SG = () => {
    if (!S.garagem || typeof S.garagem !== 'object') S.garagem = {};
    if (!Array.isArray(S.garagem.vistos)) S.garagem.vistos = [];
    return S.garagem;
  };
  const desconto = () => (globalThis.EPOCAS && typeof EPOCAS.desconto === 'function' ? EPOCAS.desconto('veiculo') || 0 : 0);
  const raroComoVeiculo = (x) => ({ id: x.id, nome: x.nome, icone: x.icone, preco: x.preco, cat: x.cat, raro: true });
  const RAROS_V = RAROS.map(raroComoVeiculo);

  // ---------- raro da semana (determinístico pela semana; pode ser lido no render)
  function raroSemana() {
    const d = agora(), sem = semanaISO(d), h = hash('raro:' + sem);
    const x = RAROS[h % RAROS.length];
    const estoque = 2 + (h >>> 8) % 3;
    const diaSem = d.getDay() || 7;   // 1 = segunda ... 7 = domingo
    const vendidos = Math.floor(((diaSem - 1) * (estoque - 1)) / 6);
    const fator = 0.95 + ((h >>> 12) % 21) / 100 + vendidos * 0.04;
    const preco = Math.round((x.preco * fator * (1 - desconto())) / 1000) * 1000;
    return { id: x.id, nome: x.nome, icone: x.icone, cat: x.cat, dv: x.dv, desc: x.desc, preco, estoque, restam: estoque - vendidos, semana: sem, comprado: SG().sem === sem };
  }
  function comprarRaro() {
    if (!V || V.idade < 18) return 'Só a partir dos 18 anos.';
    const r = raroSemana();
    if (r.comprado) return 'Você já levou o raro desta semana. Volte na semana que vem!';
    if (V.dinheiro < r.preco) return `Você precisa de ${fmt(r.preco)}.`;
    comCat('bens', () => din(-r.preco));
    V.bens.push({ tipo: 'veiculo', id: r.id, nome: r.nome, compra: r.preco, anos: 0, raro: 1, val: r.preco, sem: r.semana });
    SG().sem = r.semana;
    colecionar(r.id);
    mod({ feliz: R(6, 12) });
    V.fama = clamp((V.fama || 0) + 1);
    const cnh = typeof podeDirigir === 'function' && !podeDirigir(r.cat) ? ` Cuidado: você não tem CNH categoria ${r.cat}.` : '';
    return `🏁 Você levou o raro da semana: ${r.nome}, por ${fmt(r.preco)}! Restavam só ${r.restam}.${cnh}`;
  }
  function pedirRaro() {
    const r = raroSemana();
    modal({ titulo: `${r.icone} ${r.nome}`, cat: 'bens',
      texto: `${r.desc} Preço: ${fmt(r.preco)}. Restam ${r.restam} de ${r.estoque} unidades nesta semana. Carros raros têm valor de mercado próprio: costumam valorizar, mas oscilam. Manutenção de 4% do valor por ano.`,
      opcoes: [{ t: `Comprar (${fc(r.preco)})`, off: r.comprado || V.dinheiro < r.preco, f: () => comprarRaro() }, { t: 'Cancelar', f: () => '' }] });
  }
  function colecionar(id) {
    if (V && V.deus) return;   // Modo Deus não entra na coleção (recordes)
    const sg = SG();
    if (!sg.vistos.includes(id)) sg.vistos.push(id);
  }

  // ---------- garagem
  const rarosV = () => (V ? V.bens.map((b, i) => [b, i]).filter(([b]) => b.tipo === 'veiculo' && b.raro) : []);
  function garagem() {
    const carros = rarosV().map(([b, i]) => { const x = raroPorId(b.id) || {}; return { i, id: b.id, nome: b.nome, icone: x.icone || '🏎️', val: b.val, compra: b.compra, var: b.compra ? (b.val - b.compra) / b.compra : 0, anos: b.anos }; });
    return { carros, colecao: SG().vistos.slice(), total: RAROS.length };
  }
  function anoRaros() {
    const crise = globalThis.CRISES && typeof CRISES.emCrise === 'function' && CRISES.emCrise() ? 0.05 : 0;
    for (const [b] of rarosV()) {
      const x = raroPorId(b.id) || { dv: 0.03, vol: 0.06 };
      if (typeof b.val !== 'number') b.val = b.compra;
      b.val = Math.max(Math.round(b.compra * 0.3), Math.round(b.val * (1 + x.dv - crise + (Math.random() * 2 - 1) * x.vol)));
    }
  }

  // =====================================================================
  //  LEILÕES
  // =====================================================================
  function gerarLote() {
    const g = G();
    const pat = Math.max(0, typeof patrimonio === 'function' ? patrimonio() : V.dinheiro);
    const teto = Math.max(500000, pat * 0.5);
    const temLuxo = !!globalThis.LUXO && typeof LUXO.adicionar === 'function';
    let lote;
    if (temLuxo && P(0.35)) {
      const ok = LOTES_LUXO.filter((x) => x.base <= teto);
      const x = ok.length ? pick(ok) : LOTES_LUXO.reduce((a, b) => (b.base < a.base ? b : a));
      lote = { tipo: 'luxo', ref: LOTES_LUXO.indexOf(x), nome: x.nome, ic: x.ic, mercado: Math.round(x.base * R(80, 125) / 100) };
    } else {
      const ok = RAROS.filter((x) => x.preco <= teto);
      const x = ok.length ? pick(ok) : RAROS.reduce((a, b) => (b.preco < a.preco ? b : a));
      lote = { tipo: 'carro', ref: x.id, nome: x.nome, ic: x.icone, mercado: Math.round(x.preco * R(75, 125) / 100) };
    }
    lote.abertura = Math.round((lote.mercado * R(50, 70)) / 100 / 1000) * 1000;
    lote.ano = V.idade;
    g.lote = lote;
    return lote;
  }
  const loteDoAno = () => { const g = V && V.gar; return g && g.lote && g.lote.ano === V.idade ? g.lote : null; };

  let LE = null;   // leilão em andamento (só na memória: fechar o app cancela o leilão)
  function novosNpcs(m) {
    return ['teimoso', 'blefador', 'rico'].map((tipo) => {
      let max;
      if (tipo === 'teimoso') max = m * R(100, 130) / 100;
      else if (tipo === 'blefador') max = m * R(75, 105) / 100;
      else max = P(0.35) ? m * R(80, 95) / 100 : m * R(105, 155) / 100;
      return { nome: pick(NPC_NOMES[tipo]), tipo, max: Math.round(max), fora: false };
    });
  }
  const nomeNpc = (n) => `${NPC_TIPO[n.tipo].ic} ${n.nome}`;
  const proxLance = (step) => (LE.lider === null ? LE.lote.abertura : Math.round((LE.p * (1 + step)) / 1000) * 1000);
  const FALAS = {
    teimoso: ['"Não saio daqui sem ele."', '"Cubro. Sempre cubro."', '"Pode subir, eu acompanho."'],
    blefador: ['"Isso aqui vale o dobro, gente!"', '"Eu pago o que for!"', '"Ninguém me segura hoje."'],
    rico: ['"Mais um para a coleção."', '"Trocado."', '"Continue, por favor."'],
    fora: { teimoso: 'bufou e cruzou os braços: está fora.', blefador: 'de repente achou o celular muito interessante: está fora.', rico: 'guardou a plaquinha com elegância: está fora.' },
  };
  function vezDosNpcs() {
    const vontade = [];
    LE.npcs.forEach((n, i) => {
      if (n.fora || LE.lider === i) return;
      const step = n.tipo === 'blefador' && LE.rod <= 3 ? 0.1 : n.tipo === 'rico' && LE.lider === 'voce' && P(0.5) ? 0.1 : 0.05;
      const v = proxLance(step);
      if (v > n.max) {
        // o blefador às vezes dá um lance acima do que pode... e some na rodada seguinte
        if (n.tipo === 'blefador' && !n.blefou && v <= n.max * 1.1 && P(0.35)) { n.blefou = true; vontade.push([i, v]); return; }
        n.fora = true; LE.hist.push(`${nomeNpc(n)} ${FALAS.fora[n.tipo]}`);
        return;
      }
      if (n.blefou) { n.fora = true; LE.hist.push(`${nomeNpc(n)} ${FALAS.fora[n.tipo]}`); return; }
      const p = n.tipo === 'teimoso' ? 0.9 : n.tipo === 'blefador' ? (LE.rod <= 3 ? 0.9 : 0.5) : (LE.rod < 2 ? 0.3 : 0.85);
      if (P(p)) vontade.push([i, v]);
    });
    if (vontade.length) {
      const [i, v] = pick(vontade);
      LE.p = v; LE.lider = i; LE.martelo = 0;
      LE.hist.push(`${nomeNpc(LE.npcs[i])} deu ${fc(v)}. ${pick(FALAS[LE.npcs[i].tipo])}`);
    } else {
      LE.martelo++;
      if (LE.martelo < 3) LE.hist.push(LE.lider === null ? 'Silêncio na sala...' : LE.martelo === 1 ? '🔨 "Dou-lhe uma..."' : '🔨 "Dou-lhe duas..."');
    }
    LE.rod++;
  }
  function entrar() {
    const lote = loteDoAno();
    if (!V || !lote || lote.feito || LE) return '';
    if (V.idade < 18) return 'Leilões só a partir dos 18 anos.';
    lote.feito = true;
    LE = { lote, p: 0, lider: null, martelo: 0, rod: 0, npcs: novosNpcs(lote.mercado), hist: [] };
    LE.hist.push(`O leiloeiro abre o lote em ${fc(lote.abertura)}. Na sala: ${LE.npcs.map((n) => `${nomeNpc(n)}, ${NPC_TIPO[n.tipo].t}`).join('; ')}.`);
    vezDosNpcs();
    abrirModal(modalRodada());
    return '';
  }
  function podeCobrir(v) { return V.dinheiro >= Math.round(v * (1 + COMISSAO)); }
  function agir(tipo) {
    if (!LE) return '';
    if (tipo === 'lance5' || tipo === 'lance10') {
      const v = proxLance(tipo === 'lance5' ? 0.05 : 0.1);
      if (!podeCobrir(v)) return '';
      LE.p = v; LE.lider = 'voce'; LE.martelo = 0;
      LE.hist.push(`Você levantou a plaquinha: ${fc(v)}.`);
      vezDosNpcs();
    } else if (tipo === 'esperar') {
      LE.hist.push('Você esperou.');
      vezDosNpcs();
    } else if (tipo === 'desistir') {
      if (LE.lider === 'voce') return '';
      LE.desistiu = true;
      LE.hist.push('Você baixou a plaquinha e saiu da disputa.');
      let k = 0;
      while (LE.martelo < 3 && k++ < 60) vezDosNpcs();
    }
    if (LE.martelo >= 3) return fechar();
    abrirModal(modalRodada());
    return '';
  }
  function fechar() {
    const L = LE, g = G(), lote = L.lote;
    LE = null;
    if (L.lider === null) return `🔨 Leilão: ${lote.nome} saiu sem lances e foi retirado.`;
    const ratio = L.p / lote.mercado, pct = Math.round(Math.abs(ratio - 1) * 100);
    if (L.lider !== 'voce') {
      g.perdidos++;
      return `🔨 ${lote.nome} foi arrematado por ${nomeNpc(L.npcs[L.lider])} por ${fmt(L.p)} (${ratio >= 1 ? `${pct}% acima` : `${pct}% abaixo`} do valor de mercado).`;
    }
    const total = Math.round(L.p * (1 + COMISSAO));
    comCat('bens', () => din(-total));
    g.ganhos++; g.gasto += total;
    if (!g.melhor || lote.mercado - total > g.melhor.ganho) g.melhor = { nome: lote.nome, ganho: lote.mercado - total, idade: V.idade };
    if (lote.tipo === 'carro') {
      const x = raroPorId(lote.ref) || RAROS[0];
      V.bens.push({ tipo: 'veiculo', id: x.id, nome: x.nome, compra: total, anos: 0, raro: 1, val: lote.mercado, leilao: 1 });
      colecionar(x.id);
    } else if (globalThis.LUXO && LUXO.adicionar) {
      const x = LOTES_LUXO[lote.ref] || LOTES_LUXO[0];
      LUXO.adicionar({ cat: x.cat, ic: x.ic, nome: x.nome, dv: x.dv, vol: x.vol, manut: x.manut }, lote.mercado, 'arrematado em leilão');
    }
    if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar({ icone: '🔨', texto: `Arrematou ${lote.nome} num leilão.`, peso: 2, tipo: 'leilao' });
    let sent;
    if (ratio > 1.15) { mod({ feliz: -R(3, 6) }); sent = `Na volta para casa bateu o arrependimento: você pagou ${pct}% acima do valor de mercado.`; }
    else if (ratio < 0.85) { mod({ feliz: R(5, 9) }); sent = `Pechincha! Saiu ${pct}% abaixo do valor de mercado.`; }
    else { mod({ feliz: R(2, 4) }); sent = 'Preço justo, coração acelerado.'; }
    return `🔨 Vendido para você! ${lote.ic} ${lote.nome} por ${fmt(L.p)} + ${fmt(total - L.p)} de comissão. ${sent}`;
  }
  function modalRodada() {
    const L = LE, lote = L.lote;
    const lider = L.lider === null ? 'ninguém ainda' : L.lider === 'voce' ? 'você 🙋' : nomeNpc(L.npcs[L.lider]);
    const v5 = proxLance(0.05), v10 = proxLance(0.1);
    return { titulo: `🔨 Leilão · ${lote.nome}`, cat: 'bens', html: renderRodada(L, lider),
      opcoes: [
        { t: L.lider === null ? `Abrir com ${fc(v5)}` : `Lance +5% (${fc(v5)})`, off: L.lider === 'voce' || !podeCobrir(v5), f: () => agir('lance5') },
        ...(L.lider === null ? [] : [{ t: `Lance +10% (${fc(v10)})`, off: L.lider === 'voce' || !podeCobrir(v10), f: () => agir('lance10') }]),
        { t: L.lider === 'voce' ? 'Segurar o lance' : 'Esperar', f: () => agir('esperar') },
        { t: 'Desistir', ruim: true, off: L.lider === 'voce', f: () => agir('desistir') },
      ] };
  }

  // convite para o leilão (no máximo 1 a cada 4 anos; só se não houver outra decisão no ano)
  function talvezConvidar() {
    const g = G(), lote = loteDoAno();
    if (!lote || V.idade < 25 || (g.convite !== undefined && V.idade - g.convite < 4)) return;
    if (V.dinheiro < lote.abertura * 1.3) return;
    if (typeof temEscolha === 'function' && fila.some(temEscolha)) return;
    const dec = (V.ritmo && V.ritmo.dec) || [];
    if (dec.includes(V.idade - 1) && dec.includes(V.idade - 2)) return;
    if (!P(0.25)) return;
    g.convite = V.idade;
    fila.push({ titulo: '🔨 Convite para um leilão', cat: 'bens',
      texto: `Uma casa de leilões te convidou: ${lote.nome} vai a martelo, com lance inicial de ${fmt(lote.abertura)}. Valor de mercado estimado: ${fmt(lote.mercado)}.`,
      opcoes: [{ t: 'Ir ao leilão', f: () => entrar() }, { t: 'Agora não', f: () => '' }] });
  }

  // =====================================================================
  //  INTERFACE (só desenho, isolada para o redesign)
  // =====================================================================
  function renderRodada(L, lider) {
    const lin = (a, b) => `<div class="row-between"><span>${a}</span><b>${b}</b></div>`;
    return `<div class="ov-card lei-rodada">${lin('Lance atual', L.lider === null ? `abertura ${fc(L.lote.abertura)}` : fc(L.p))}${lin('Na frente', esc(lider))}
      ${lin('Valor de mercado (estimado)', fc(L.lote.mercado))}${lin('Seu saldo', fc(V.dinheiro))}
      <p class="mini">Comissão do leiloeiro: 5% sobre o lance. ${L.martelo === 1 ? '🔨 Dou-lhe uma...' : L.martelo === 2 ? '🔨🔨 Dou-lhe duas... última chance!' : ''}</p></div>
      <div class="list">${L.npcs.map((n) => `<div class="item"><div><b>${esc(nomeNpc(n))}</b><div class="mini">${NPC_TIPO[n.tipo].t}${n.fora ? ' · fora' : ''}</div></div></div>`).join('')}</div>
      <div class="ov-card lei-hist">${L.hist.slice(-4).map((h) => `<p class="mini">${esc(h)}</p>`).join('')}</div>`;
  }
  function renderRaro() {
    if (!V || V.idade < 18) return '';
    const r = raroSemana();
    const dv = r.dv >= 0.05 ? 'costuma valorizar bem' : r.dv > 0 ? 'valoriza devagar' : 'oscila';
    return `<section class="ovl2-anexo"><section class="ov-card ovl2-card lei-raro"><h3 class="ovl2-t">🏁 Raro da semana</h3>
      <div class="row-between"><b>${r.icone} ${esc(r.nome)}</b><span class="mini">semana ${r.semana.slice(-2)}</span></div>
      <p class="mini">${esc(r.desc)}</p>
      <div class="row-between"><span>Preço</span><b>${fc(r.preco)}</b></div>
      <div class="row-between"><span>Estoque</span><b>${r.comprado ? 'você já levou o seu' : `restam ${r.restam} de ${r.estoque}`}</b></div>
      <p class="mini">CNH ${r.cat} · ${dv} · manutenção 4%/ano. Um raro por semana por aparelho.</p>
      ${r.comprado ? '' : `<button class="btn ${V.dinheiro >= r.preco ? 'primary' : ''}" data-lei-raro="1" ${V.dinheiro >= r.preco ? '' : 'disabled'}>${V.dinheiro >= r.preco ? 'Quero este' : `Faltam ${fc(r.preco - V.dinheiro)}`}</button>`}</section></section>`;
  }
  function renderLeilao() {
    if (!V || V.idade < 18) return '';
    const l = loteDoAno();
    const corpo = !l ? '<p class="mini">A casa de leilões anuncia um lote novo a cada ano.</p>'
      : l.feito ? `<p class="mini">O lote deste ano (${esc(l.nome)}) já foi a martelo. Volte no ano que vem.</p>`
      : `<div class="row-between"><b>${l.ic} ${esc(l.nome)}</b></div>
        <div class="row-between"><span>Lance inicial</span><b>${fc(l.abertura)}</b></div>
        <div class="row-between"><span>Valor de mercado (estimado)</span><b>${fc(l.mercado)}</b></div>
        <p class="mini">Você disputa lance a lance com 3 colecionadores. O preço pode passar do valor de mercado... ou sair barato.</p>
        <button class="btn" data-lei-entrar="1" ${V.dinheiro >= l.abertura * (1 + COMISSAO) ? '' : 'disabled'}>🔨 Entrar no leilão</button>`;
    const g = G();
    return `<section class="ovl2-anexo"><section class="ov-card ovl2-card lei-lote"><h3 class="ovl2-t">🔨 Leilão do ano</h3>${corpo}${g.ganhos || g.perdidos ? `<p class="mini">Seu histórico: ${g.ganhos} arrematados, ${g.perdidos} perdidos.</p>` : ''}</section></section>`;
  }
  function renderGaragem() {
    if (!V) return '';
    const gr = garagem();
    if (!gr.carros.length && !gr.colecao.length) return '';
    const carros = gr.carros.length ? `<div class="list">${gr.carros.map((c) => {
      const p = Math.round(c.var * 100);
      return `<div class="item"><div class="grow"><b>${c.icone} ${esc(c.nome)}</b><div class="mini">Vale ${fc(c.val)} · ${p ? `${p > 0 ? '▲ +' : '▼ '}${p}% desde a compra` : '■ igual à compra'} · ${c.anos} ${c.anos === 1 ? 'ano' : 'anos'} na garagem</div></div>
        <button class="btn small" data-vender="${c.i}">Vender</button></div>`;
    }).join('')}</div>` : '<p class="mini">Nenhum raro na garagem agora.</p>';
    const col = RAROS.map((x) => `<span title="${esc(x.nome)}" aria-label="${esc(x.nome)}${gr.colecao.includes(x.id) ? '' : ' (falta)'}" style="${gr.colecao.includes(x.id) ? '' : 'opacity:.25;filter:grayscale(1)'}">${x.icone}</span>`).join(' ');
    return `<section class="ovl2-anexo"><section class="ov-card ovl2-card lei-garagem"><h3 class="ovl2-t">🏁 Garagem de raros</h3>${carros}
      <div class="row-between"><span>Coleção do aparelho</span><b>${gr.colecao.length} de ${gr.total} modelos</b></div><p class="lei-col">${col}</p></section></section>`;
  }

  globalThis.LEILOES = {
    raroSemana, comprarRaro, pedirRaro, garagem, semanaISO: (d) => semanaISO(d || agora()),
    raros: () => RAROS.map((x) => ({ id: x.id, nome: x.nome, icone: x.icone, preco: x.preco, cat: x.cat, dv: x.dv, desc: x.desc })),
    lote: () => { const l = loteDoAno(); return l ? { tipo: l.tipo, nome: l.nome, ic: l.ic, mercado: l.mercado, abertura: l.abertura, feito: !!l.feito } : null; },
    entrar, emLeilao: () => !!LE,
    // usado pelo teste/bot: joga uma rodada como se tocasse no botão
    agir,
    estado: () => { const g = V && V.gar; return g ? { ganhos: g.ganhos || 0, perdidos: g.perdidos || 0, gastoTotal: g.gasto || 0, melhor: g.melhor || null } : { ganhos: 0, perdidos: 0, gastoTotal: 0, melhor: null }; },
    renderRaro, renderLeilao, renderGaragem,
  };

  const qualSub = () => (globalThis.INVESTIR && typeof INVESTIR.sub === 'function' ? INVESTIR.sub() : null);

  MODULOS.push({
    id: 'leiloes',
    init() {
      // raro vale o próprio valor de mercado (b.val), não a tabela de depreciação
      if (typeof valorBem === 'function') {
        const orig = valorBem;
        valorBem = function (b) { if (b && b.raro && typeof b.val === 'number') return b.val; return orig.apply(this, arguments); };
      }
      // quem procura o modelo em VEICULOS (telas, CNH, financiamento) também acha os raros
      if (typeof VEICULOS !== 'undefined' && Array.isArray(VEICULOS) && !VEICULOS.__raros) {
        const f0 = Array.prototype.find;
        Object.defineProperty(VEICULOS, 'find', { configurable: true, writable: true, value: function (fn, t) { return f0.call(this, fn, t) || f0.call(RAROS_V, fn, t); } });
        Object.defineProperty(VEICULOS, '__raros', { value: true });
      }
      if (typeof CONQUISTAS !== 'undefined' && Array.isArray(CONQUISTAS) && !CONQUISTAS.some((c) => c.id === 'garagem')) {
        CONQUISTAS.push({ id: 'garagem', icone: '🏁', nome: 'Garagem de colecionador', desc: 'Ter 3 carros raros ao mesmo tempo', teste: (v) => v.bens.filter((b) => b.tipo === 'veiculo' && b.raro).length >= 3 });
        CONQUISTAS.push({ id: 'martelo', icone: '🔨', nome: 'Dou-lhe três!', desc: 'Arrematar 3 lotes em leilões', teste: (v) => !!(v.gar && v.gar.ganhos >= 3) });
      }
    },
    ano() {
      if (!V || V.morto) return;
      LE = null;
      anoRaros();
      if (V.idade >= 18 && !(V.soc && V.soc.preso)) { gerarLote(); talvezConvidar(); }
    },
    secao(aba) {
      if (aba !== 'bens' || !V || V.morto) return '';
      const s = qualSub();
      try {
        if (!s) return renderGaragem() + renderRaro() + renderLeilao();
        if (s === 'comprar') return renderRaro() + renderLeilao();
        if (s === 'bens') return renderGaragem();
      } catch (e) { console.warn('[leiloes]', e); }
      return '';
    },
    ligar() {
      $$('[data-lei-raro]').forEach((b) => (b.onclick = () => { if (!modalAberto) pedirRaro(); }));
      $$('[data-lei-entrar]').forEach((b) => (b.onclick = () => { if (!modalAberto) { entrar(); save(); } }));
    },
  });
})();
