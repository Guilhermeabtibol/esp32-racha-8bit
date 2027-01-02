// =====================================================================
//  BALANÇO FINANCEIRO DO ANO (motor)
//  Registra cada movimento de dinheiro (din) com uma categoria, fecha o
//  ano ao envelhecer e guarda o histórico da vida (últimos 30 anos).
//  A interface (cartão na aba Bens e dashboard) fica em balanco-ui.js.
//
//  Como a categoria é descoberta: uma pilha. As funções do ciclo do ano
//  (salário, contas, investimentos...) e os ano() de cada módulo são
//  embrulhados com com(cat, fn); o que acontece fora disso (ações,
//  escolhas de eventos) cai em "avulso". No fechamento, o que não foi
//  visto por din() (Modo Deus, acordos) vira "ajuste", então a soma
//  sempre bate com o saldo real.
// =====================================================================
(function () {
  'use strict';

  const MAX_HIST = 30;

  // categorias: lado e = entrada típica, s = saída típica (ambas aceitam os dois sinais)
  const CATS = {
    salario: { ic: '💼', nome: 'Salário' },
    pensao: { ic: '🏖️', nome: 'Aposentadoria' },
    aluguelRec: { ic: '🔑', nome: 'Aluguéis recebidos' },
    dividendos: { ic: '📈', nome: 'Dividendos' },
    empresas: { ic: '🏢', nome: 'Empresas' },
    palco: { ic: '🎤', nome: 'Palco e esporte' },
    politica: { ic: '🏛️', nome: 'Política e justiça' },
    familia: { ic: '👨‍👩‍👧', nome: 'Família' },
    habitos: { ic: '🍔', nome: 'Hábitos e vícios' },
    dividas: { ic: '💳', nome: 'Parcelas e juros' },
    credito: { ic: '🏦', nome: 'Empréstimos e cartão' },
    invest: { ic: '🔁', nome: 'Aplicações e resgates' },
    bens: { ic: '🚗', nome: 'Compra e venda de bens' },
    estudo: { ic: '🎓', nome: 'Estudos' },
    eventos: { ic: '🎲', nome: 'Acontecimentos' },
    avulso: { ic: '✨', nome: 'Decisões e atividades' },
    ajuste: { ic: '🔧', nome: 'Outros ajustes' },
    deus: { ic: '🪄', nome: 'Modo Deus' },
    // fase 4 (Q3, Q2, R10, R4, F4): categorias com nome próprio no lugar de "avulso"
    atividades: { ic: '🎯', nome: 'Atividades e lazer' },
    arcos: { ic: '📖', nome: 'Histórias da vida' },
    destino: { ic: '🧭', nome: 'Escolhas e encruzilhadas' },
    heranca: { ic: '🕊️', nome: 'Herança recebida' },
    sucessao: { ic: '📜', nome: 'Testamento e sucessão' },
    honra: { ic: '🤝', nome: 'Empréstimos a pessoas' },
    honraJuros: { ic: '🤝', nome: 'Juros de dívidas de honra' },
    previd: { ic: '🧓', nome: 'Previdência privada' },
    // partes das contas do ano (anoContas)
    c_moradia: { ic: '🏠', nome: 'Casa e comida' },
    c_aluguel: { ic: '🏘️', nome: 'Aluguel' },
    c_veiculos: { ic: '🔧', nome: 'Manutenção de veículos' },
    c_imoveis: { ic: '🏡', nome: 'IPTU e manutenção' },
    c_facul: { ic: '🎓', nome: 'Faculdade' },
    c_filhos: { ic: '🧸', nome: 'Filhos' },
    c_padrao: { ic: '🥂', nome: 'Padrão de vida' },
  };
  // o que é movimentação de dinheiro (troca de forma), não ganho nem gasto de verdade
  const TRANSF = new Set(['invest', 'credito', 'bens', 'honra', 'previd']);
  // renda que não depende de trabalhar
  const PASSIVA = new Set(['aluguelRec', 'dividendos', 'pensao']);
  const FIXAS = ['c_moradia', 'c_aluguel', 'c_veiculos', 'c_imoveis', 'c_facul', 'c_filhos', 'c_padrao', 'dividas', 'habitos'];

  const pilha = [];
  const cat = () => (pilha.length ? pilha[pilha.length - 1] : 'avulso');
  const catAtual = () => (pilha.length && pilha[pilha.length - 1].charAt(0) !== '_' ? pilha[pilha.length - 1] : null);
  function com(c, fn) { pilha.push(c); try { return fn(); } finally { pilha.pop(); } }
  const embrulha = (c, fn) => function (...a) { return com(c, () => fn.apply(this, a)); };

  const carteira = () => (typeof totalInvest === 'function' ? totalInvest() : Object.values(V.carteira || {}).reduce((a, b) => a + (b || 0), 0));
  const caixas = () => (V.empresas || []).reduce((a, e) => a + (e.caixa || 0), 0);
  const pat = () => { try { return Math.round(patrimonio()); } catch (e) { return V.dinheiro; } };

  function novoPeriodo() { return { e: {}, s: {}, nc: { cart: 0, emp: 0 }, d0: V.dinheiro, p0: pat() }; }
  function bal() {
    if (!V) return null;
    if (!V.bal || typeof V.bal !== 'object') V.bal = {};
    const b = V.bal;
    if (!b.cur || typeof b.cur !== 'object') b.cur = novoPeriodo();
    if (!Array.isArray(b.hist)) b.hist = [];
    if (!b.tot || typeof b.tot !== 'object') b.tot = { e: {}, s: {} };
    return b;
  }
  function soma(reg, c, v) {
    if (!v) return;
    const lado = v > 0 ? reg.e : reg.s;
    lado[c] = (lado[c] || 0) + Math.abs(v);
  }
  function registrar(c, v) { const b = bal(); if (b) soma(b.cur, c, v); }

  const total = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const semTransf = (o) => Object.entries(o || {}).reduce((a, [k, v]) => a + (TRANSF.has(k) ? 0 : v), 0);

  // números prontos de um ano (ou do período em andamento)
  function resumo(r) {
    if (!r) return null;
    const entrou = total(r.e), saiu = total(r.s);
    const ganhos = semTransf(r.e), gastos = semTransf(r.s);
    const passiva = [...PASSIVA].reduce((a, k) => a + (r.e[k] || 0), 0) + Math.max(0, (r.nc && r.nc.cart) || 0);
    const fixas = FIXAS.reduce((a, k) => a + (r.s[k] || 0), 0);
    const resultado = ganhos - gastos;   // o que sobrou de verdade, sem contar troca de forma do dinheiro
    return {
      entrou, saiu, saldo: entrou - saiu, ganhos, gastos, resultado,
      poupanca: ganhos > 0 ? Math.round((resultado / ganhos) * 100) : null,   // % da renda que sobrou
      passiva, fixas, cobertura: fixas > 0 ? Math.round((passiva / fixas) * 100) : null,   // % das contas que a renda passiva paga
      patrimonio: r.p1 !== undefined ? r.p1 : pat(), varPatrimonio: (r.p1 !== undefined ? r.p1 : pat()) - r.p0,
      maiorGasto: maior(r.s), maiorGanho: maior(r.e),
    };
  }
  function maior(o) {
    let k = null, v = 0;
    for (const [c, x] of Object.entries(o || {})) if (!TRANSF.has(c) && c !== 'ajuste' && c !== 'deus' && x > v) { k = c; v = x; }
    return k ? { cat: k, valor: v } : null;
  }

  // uma dica curta e acionável sobre o ano
  function dica(r) {
    const z = resumo(r);
    if (!z || (!z.entrou && !z.saiu)) return '';
    const s = r.s || {};
    const pesa = (k, f) => (s[k] || 0) >= Math.max(1, z.gastos) * f;
    if (z.cobertura !== null && z.cobertura >= 100) return '🏆 Sua renda passiva já paga todas as contas. Você é livre para trabalhar só no que quiser.';
    if (!z.ganhos && z.gastos) return 'Sem renda, o dinheiro só sai. Um emprego, um aluguel ou investimentos mudam isso.';
    if (pesa('dividas', 0.25)) return `Parcelas e juros comeram ${fmtCurto(s.dividas)} este ano. Quitar a dívida mais cara libera dinheiro.`;
    if (pesa('habitos', 0.15)) return `Hábitos e vícios custaram ${fmtCurto(s.habitos)}. É dinheiro que poderia render.`;
    if (pesa('c_aluguel', 0.3)) return `O aluguel levou ${fmtCurto(s.c_aluguel)}. Um imóvel próprio (ou financiado) acaba com esse gasto.`;
    const apertado = z.poupanca === null || z.poupanca < 30;   // dicas de corte só fazem sentido se sobrou pouco
    if (apertado && pesa('c_padrao', 0.3)) return 'O padrão de vida sobe junto com a riqueza. Mais patrimônio também custa mais para manter.';
    if (apertado && pesa('c_veiculos', 0.2)) return 'Carros custam 4% do valor todo ano em manutenção.';
    if (z.resultado < 0) return `Você gastou ${fmtCurto(-z.resultado)} a mais do que ganhou. O maior gasto foi ${CATS[z.maiorGasto ? z.maiorGasto.cat : 'avulso'].nome.toLowerCase()}.`;
    if (z.poupanca !== null && z.poupanca >= 30) return `Você guardou ${z.poupanca}% do que ganhou. Investir essa sobra faz o dinheiro trabalhar por você.`;
    if (z.poupanca !== null && z.poupanca < 10) return 'Sobrou pouco no fim do ano. Cortar um gasto fixo faz diferença ano após ano.';
    return '';
  }

  // =====================================================================
  //  F1 · NÚMERO DA LIBERDADE E ESCADA DE METAS
  //  Número = gasto médio dos últimos 3 anos adultos × 25 (regra dos 4%).
  //  Investido = carteira + imóveis alugados + previdência privada.
  //  Renda passiva sustentável = 4% do investido; livre quando ela paga o gasto médio.
  //  A aposentadoria (pensão) aparece à parte: não conta para a Liberdade.
  // =====================================================================
  const gastosReais = (r) => Object.entries(r.s || {}).reduce((a, [k, v]) => a + (TRANSF.has(k) || k === 'ajuste' || k === 'deus' ? 0 : v), 0);
  const privada = () => { try { return globalThis.PREVIDENCIA ? PREVIDENCIA.estado().privada || 0 : 0; } catch (_) { return 0; } };
  const alugados = () => (V.bens || []).filter((b) => b.tipo === 'imovel' && b.alugado && !b.moro).reduce((a, b) => a + (b.valor || 0), 0);
  function gastoMedio() {
    const h = (bal() ? bal().hist : []).filter((r) => r.i >= 18).slice(-3);
    if (!h.length) return 0;
    return Math.round(h.reduce((a, r) => a + gastosReais(r), 0) / h.length);
  }
  function liberdade() {
    if (!V) return null;
    const b = bal();
    const gm = gastoMedio();
    const investido = Math.round(carteira() + alugados() + privada());
    const numero = gm * 25;
    const passiva = Math.round(investido * 0.04);
    const pct = numero > 0 ? Math.min(100, Math.round((investido / numero) * 100)) : 0;
    return { numero, investido, pct, gastoMedio: gm, passiva, livre: V.idade >= 18 && gm > 0 && passiva >= gm,
      diaLivre: b && typeof b.livre === 'number' ? b.livre : null, pensao: V.aposentado ? V.pensao || 0 : 0 };
  }

  const dividas = () => (V.fin ? (V.fin.divs || []).reduce((a, d) => a + (d.saldo || 0), 0) + (V.fin.cartao ? V.fin.cartao.fatura || 0 : 0) : 0);
  const liquido = () => Math.max(0, V.dinheiro) + ((V.carteira && V.carteira.poupanca) || 0) + ((V.carteira && V.carteira.selic) || 0);
  function casaInfo() {
    const c = (V.bens || []).find((x) => x.tipo === 'imovel' && x.moro);
    if (!c) return { tem: false, pct: 0 };
    const d = c.uid && V.fin ? (V.fin.divs || []).find((x) => x.uid === c.uid) : null;
    return { tem: true, quitada: !d, pct: d ? Math.max(0, Math.min(99, Math.round((1 - d.saldo / Math.max(1, c.valor)) * 100))) : 100 };
  }
  const METAS = [
    { id: 'reserva', ic: '🛟', nome: 'Reserva de emergência (6 meses de gastos)', peso: 2,
      prog: (L) => (L.gastoMedio > 0 ? liquido() / (L.gastoMedio / 2) : 0) },
    { id: 'semDividas', ic: '✂️', nome: 'Sair das dívidas', peso: 2,
      prog: () => { const b = bal(), d = dividas(); if (d > 0) { b.maxDiv = Math.max(b.maxDiv || 0, d); return 1 - d / b.maxDiv; } return b.maxDiv ? 1 : null; } },
    { id: 'casa', ic: '🏡', nome: 'Casa própria quitada', peso: 3, prog: () => { const c = casaInfo(); return c.tem && c.quitada ? 1 : c.pct / 100; } },
    { id: 'milhao', ic: '💰', nome: 'Primeiro milhão', peso: 3, prog: () => pat() / 1e6 },
    { id: 'passiva', ic: '🌱', nome: 'Renda passiva maior que as contas fixas', peso: 3,
      prog: () => { const u = (bal().hist || []).slice(-1)[0]; if (!u || u.i < 18) return 0; const z = resumo(u); return z.fixas > 0 ? z.passiva / z.fixas : 0; } },
    { id: 'liberdade', ic: '🗽', nome: 'Liberdade financeira', peso: 4, prog: (L) => (L.livre ? 1 : L.pct / 100) },
  ];
  function metas() {
    if (!V) return [];
    const b = bal(), L = liberdade(), feitas = b.metas || {};
    return METAS.map((m) => {
      let pr = 0;
      try { pr = m.prog(L); } catch (_) { pr = 0; }
      const f = feitas[m.id] !== undefined;
      // "sair das dívidas" para quem nunca se endividou: já está feita, sem data
      const nunca = m.id === 'semDividas' && pr === null;
      return { id: m.id, ic: m.ic, nome: m.nome, feita: f || (nunca && V.idade >= 18), idade: f && feitas[m.id] >= 0 ? feitas[m.id] : null,
        pct: f || nunca ? 100 : Math.max(0, Math.min(99, Math.round((pr || 0) * 100))) };
    });
  }
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  // fim do ano: confere metas novas e o Dia da Liberdade (no máximo 1 linha de diário)
  function checarMetas() {
    if (!V || V.idade < 18 || V.morto) return;
    const b = bal();
    if (!b.metas) b.metas = {};
    const L = liberdade();
    const novas = [];
    for (const m of METAS) {
      if (b.metas[m.id] !== undefined) continue;
      let pr = 0;
      try { pr = m.prog(L); } catch (_) { pr = 0; }
      if (m.id === 'liberdade') continue;
      if (pr !== null && pr >= 1) { b.metas[m.id] = V.idade; novas.push(m); }
    }
    if (novas.length) {
      novas.forEach((m) => reg({ icone: m.ic, texto: `Meta financeira: ${m.nome.charAt(0).toLowerCase() + m.nome.slice(1)}.`, peso: m.peso, tipo: 'metaFin' }));
      add(`${novas.map((m) => m.ic).join('')} Meta financeira cumprida: ${novas.map((m) => m.nome.toLowerCase()).join(', ')}.`, 'good');
    }
    if (L.livre && b.livre === undefined) {
      b.livre = V.idade; b.metas.liberdade = V.idade;
      V.marcos.vivendoDeRenda = true;
      reg({ icone: '🗽', texto: `Dia da Liberdade: aos ${V.idade} anos, o que você investiu passou a pagar a sua vida.`, peso: 4, tipo: 'liberdade' });
      add(`🗽 Dia da Liberdade! Seus investimentos (${fmtCurto(L.investido)}) já pagam os seus gastos de ${fmtCurto(L.gastoMedio)} por ano.`, 'big');
      cenaLiberdade(L);
    }
  }
  function cenaLiberdade(L) {
    const trab = V.trab;
    fila.push({ titulo: '🗽 Dia da Liberdade', classe: 'cena', cena: { tipo: 'liberdade', icone: '🗽', legenda: `${V.nome} · ${anoAtual()} · ${fmtCurto(L.investido)}` }, cat: 'destino',
      texto: `Você fez as contas duas vezes. ${fmtCurto(L.investido)} investidos rendem ${fmtCurto(L.passiva)} por ano, mais do que os ${fmtCurto(L.gastoMedio)} que a sua vida custa. A partir de hoje, trabalhar é opcional. E agora?`,
      opcoes: [
        { t: trab ? 'Parar tudo e viver de renda' : 'Parar tudo e curtir a vida', f: () => {
          if (V.trab) { if (V.idade >= 60 && typeof aposentar === 'function') aposentar(); else V.trab = null; }
          mod({ feliz: 12, saude: 3 }); bal().escolha = 'parar';
          return 'Você entregou o crachá, desligou o despertador e dormiu até as dez. Sem culpa.'; } },
        { t: 'Trabalhar só com o que eu amo', f: () => {
          mod({ feliz: 8 }); karma(2); bal().escolha = 'amor';
          try { if (V.destino) V.destino.felizSoma = (V.destino.felizSoma || 0) + 40; } catch (_) { /* sem destino */ }
          return 'O trabalho virou escolha, não obrigação. Você nunca acordou tão leve para trabalhar.'; } },
        { t: 'Dobrar a aposta', f: () => {
          bal().escolha = 'dobrar';
          const x = Math.round(Math.max(0, V.dinheiro) * 0.6);
          if (x > 0 && typeof aplicar === 'function') { const a = ATIVOS.find((y) => y.id === 'tuca3') || ATIVOS[0]; aplicar(a.id, x); }
          mod({ feliz: 3 });
          return x > 0 ? `Você pôs ${fmtCurto(x)} a mais na bolsa, nas ações mais arriscadas. Liberdade é pouco: você quer o império.` : 'Você decidiu que liberdade é pouco: quer o império.'; } },
      ] });
  }

  // =====================================================================
  //  R9 · A CURVA DA VIDA
  //  V.curva = { i0, p: [patrimônio em R$ mil], f: [felicidade] }, 1 ponto por ano.
  //  Vida de 100 anos ≈ 1 KB. Na morte vai junto para S.cemiterio[0].curva.
  // =====================================================================
  function pontoCurva() {
    if (!V) return;
    if (!V.curva || !Array.isArray(V.curva.p)) V.curva = { i0: V.idade, p: [], f: [] };
    const c = V.curva, k = V.idade - c.i0;
    if (k < 0) return;
    while (c.p.length < k) { c.p.push(c.p.length ? c.p[c.p.length - 1] : 0); c.f.push(c.f.length ? c.f[c.f.length - 1] : V.st.feliz); }
    c.p[k] = Math.round(pat() / 1000); c.f[k] = V.st.feliz;
    c.p.length = k + 1; c.f.length = k + 1;
  }
  function curva(c) {
    const cv = c ? c.curva : V && V.curva;
    if (!cv || !Array.isArray(cv.p)) return [];
    return cv.p.map((p, k) => ({ i: cv.i0 + k, p: p * 1000, f: cv.f[k] }));
  }
  function marcosCurva(c) {
    if (c) return Array.isArray(c.marcosCurva) ? c.marcosCurva : [];
    if (!V) return [];
    const ms = ((V.destino && V.destino.momentos) || []).map((m) => ({ i: m.idade, ic: m.icone, t: m.texto, peso: m.peso || 1 }));
    const b = bal();
    if (b.heranca) ms.push({ i: b.heranca.i, ic: '🕊️', t: `Herança de ${fmtCurto(b.heranca.v)}`, peso: 3 });
    try { if (globalThis.CRISES && CRISES.historico) CRISES.historico().forEach((x) => ms.push({ i: x.ano - V.anoNasc, ic: '📉', t: `Crise de ${x.ano}`, peso: 3 })); } catch (_) { /* sem crises */ }
    const vistos = new Set();
    return ms.filter((m) => m.i >= 0 && m.i <= V.idade).sort((a, b2) => b2.peso - a.peso || a.i - b2.i)
      .filter((m) => { const k = m.i + m.ic; if (vistos.has(k)) return false; vistos.add(k); return true; })
      .slice(0, 8).sort((a, b2) => a.i - b2.i)
      .map((m) => ({ i: m.i, ic: m.ic, t: String(m.t).length > 48 ? String(m.t).slice(0, 46) + '…' : String(m.t) }));
  }

  // =====================================================================
  //  R10 · DÍVIDAS DE HONRA (dinheiro emprestado a pessoas)
  //  V.honra = { lista: [{ pid, nome, valor, idade }], fim: [{ pid, nome, valor, desfecho, idade }] }
  //  Desfechos: paga, some (calote), morre com a dívida, volta rico anos depois, cobrada, perdoada.
  //  O que está a receber conta no patrimônio (gancho patrimonio).
  // =====================================================================
  function honra() {
    if (!V) return null;
    if (!V.honra || typeof V.honra !== 'object') V.honra = { lista: [], fim: [] };
    if (!Array.isArray(V.honra.lista)) V.honra.lista = [];
    if (!Array.isArray(V.honra.fim)) V.honra.fim = [];
    return V.honra;
  }
  const pessoaPor = (id) => (V ? V.pessoas.find((p) => p.id === id) : null);
  const dividaDe = (id) => (honra() ? honra().lista.find((d) => d.pid === id) : null);
  function encerrarHonra(d, desfecho) {
    const H = honra();
    H.lista = H.lista.filter((x) => x !== d);
    H.fim.push({ pid: d.pid, nome: d.nome, valor: d.valor, desfecho, idade: V.idade });
    if (H.fim.length > 20) H.fim.splice(0, H.fim.length - 20);
  }
  function emprestarA(pid, valor) {
    const p = pessoaPor(pid);
    valor = Math.round(Number(valor) || 0);
    if (!p || !p.vivo || p.tipo === 'pet') return 'Essa pessoa não pode pegar dinheiro emprestado.';
    if (valor <= 0 || valor > V.dinheiro) return `Você não tem ${fmt(valor)} disponíveis.`;
    com('honra', () => din(-valor));
    const d = dividaDe(pid);
    if (d) d.valor += valor; else honra().lista.push({ pid, nome: p.nome, valor, idade: V.idade });
    p.rel = clamp(p.rel + R(3, 8));
    return `🤝 Você emprestou ${fmt(valor)} para ${p.nome}. "Te pago assim que der", prometeu.`;
  }
  function receber(d, v) {
    const principal = Math.min(v, d.valor);
    com('honra', () => din(principal));
    if (v > principal) com('honraJuros', () => din(v - principal));
  }
  function cobrar(pid) {
    const d = dividaDe(pid), p = pessoaPor(pid);
    if (!d || !p) return 'Ninguém te deve nada aqui.';
    if (!p.vivo) { encerrarHonra(d, 'morreu'); return `${d.nome} já se foi. A dívida foi junto.`; }
    if (usos('cobrar' + pid) >= 1) return `Você já cobrou ${p.nome} este ano.`;
    usar('cobrar' + pid);
    const ch = Math.max(0.1, Math.min(0.85, 0.2 + p.rel / 200 + (p.idade >= 25 ? 0.1 : 0)));
    if (P(ch)) {
      receber(d, d.valor); encerrarHonra(d, 'cobrada');
      p.rel = clamp(p.rel - R(2, 8));
      return `💰 ${p.nome} ficou sem graça, mas pagou os ${fmt(d.valor)} que devia.`;
    }
    if (P(0.45) && d.valor >= 200) {
      const v = Math.round(d.valor / 2);
      receber(d, v); d.valor -= v; p.rel = clamp(p.rel - R(4, 10));
      return `${p.nome} pagou metade (${fmt(v)}) e pediu mais um tempo para o resto.`;
    }
    p.rel = clamp(p.rel - R(8, 18));
    return `😬 ${p.nome} disse que não tem como pagar agora e ficou ofendido(a) com a cobrança.`;
  }
  function perdoar(pid) {
    const d = dividaDe(pid), p = pessoaPor(pid);
    if (!d) return 'Ninguém te deve nada aqui.';
    encerrarHonra(d, 'perdoada');
    karma(4); mod({ feliz: 3 });
    if (p && p.vivo) p.rel = clamp(p.rel + R(8, 15));
    if (d.valor >= 5000) reg({ icone: '🕊️', texto: `Perdoou a dívida de ${fmt(d.valor)} de ${d.nome}.`, peso: 2, tipo: 'honra' });
    return `🕊️ Você disse a ${d.nome} que esquecesse a dívida de ${fmt(d.valor)}. ${p && p.vivo ? 'Teve abraço e choro.' : ''}`.trim();
  }
  function aReceber() {
    const H = honra();
    return H ? H.lista.map((d) => ({ pessoaId: d.pid, nome: d.nome, valor: d.valor, idade: d.idade })) : [];
  }
  // a cada ano, no máximo um desfecho espontâneo (e de vez em quando alguém pede dinheiro)
  function anoHonra() {
    const H = honra();
    if (!H || V.morto) return;
    for (const d of H.lista.slice()) {
      const p = pessoaPor(d.pid), anos = V.idade - d.idade;
      if (anos < 1) continue;
      if (!p || !p.vivo) { encerrarHonra(d, 'morreu'); add(`🤝 ${d.nome} se foi devendo ${fmt(d.valor)}. A dívida foi junto.`, 'dim'); return; }
      if (anos >= 5 && P(0.05)) { voltaRico(d, p); return; }
      if (P(0.1 + p.rel / 700)) { receber(d, d.valor); encerrarHonra(d, 'paga'); p.rel = clamp(p.rel + 5); add(`🤝 ${p.nome} apareceu com os ${fmt(d.valor)} que te devia. Palavra cumprida.`, 'good'); return; }
      if (P(p.rel < 30 ? 0.12 : 0.04)) { encerrarHonra(d, 'sumiu'); p.rel = clamp(p.rel - 20); mod({ feliz: -3 }); add(`👻 ${p.nome} mudou de número e sumiu com os ${fmt(d.valor)} que você emprestou.`, 'bad'); return; }
    }
    if (V.idade >= 20 && V.dinheiro >= 5000 && !(V.soc && V.soc.preso) && P(0.05) && !fila.some((m) => (m.opcoes || []).filter((o) => !o.off).length >= 2)) pedido();
  }
  function voltaRico(d, p) {
    const mult = R(2, 4), v = d.valor * mult;
    fila.push({ titulo: `🤝 O passado volta: ${p.nome}`, classe: 'momento', cat: 'honraJuros',
      texto: `${V.idade - d.idade} anos depois, ${p.nome} bate à sua porta de carro novo. "Nunca esqueci os ${fmt(d.valor)} que você me emprestou quando ninguém acreditava em mim." E estende um cheque de ${fmt(v)}.`,
      opcoes: [
        { t: 'Aceitar, com juros e tudo', f: () => { receber(d, v); encerrarHonra(d, 'rico'); p.rel = clamp(p.rel + 10); reg({ icone: '🤝', texto: `${p.nome} voltou rico(a) e pagou ${fmt(v)} por um empréstimo antigo.`, peso: 3, tipo: 'honra' }); return `Vocês brindaram. ${fmt(v)} a mais na conta e uma amizade de volta.`; } },
        { t: 'Aceitar só o que emprestei', f: () => { receber(d, d.valor); encerrarHonra(d, 'rico'); karma(3); p.rel = clamp(p.rel + 20); reg({ icone: '🤝', texto: `${p.nome} voltou rico(a) para pagar. Você aceitou só os ${fmt(d.valor)} que emprestou.`, peso: 3, tipo: 'honra' }); return `"O resto é seu, foi um prazer." ${p.nome} não esqueceu esse gesto nunca.`; } },
      ] });
  }
  function pedido() {
    const cands = V.pessoas.filter((p) => p.vivo && ['amigo', 'irmao', 'filho', 'neto'].includes(p.tipo) && p.idade >= 18 && !dividaDe(p.id));
    if (!cands.length) return;
    const p = pick(cands);
    const valor = Math.max(1000, Math.round(Math.min(50000, V.dinheiro * R(5, 20) / 100) / 500) * 500);
    const motivo = pick(['para pagar o aluguel atrasado', 'para abrir um negócio', 'para uma cirurgia', 'para sair de uma dívida no cartão', 'para a entrada de um carro']);
    fila.push({ titulo: `🤝 ${p.nome} pediu dinheiro`, cat: 'honra',
      texto: `${p.nome} (${rotulo(p).toLowerCase()}) pediu ${fmt(valor)} emprestados ${motivo}. Prometeu pagar "assim que der".`,
      opcoes: [
        { t: `Emprestar ${fmtCurto(valor)}`, f: () => emprestarA(p.id, valor) },
        { t: `Emprestar só ${fmtCurto(Math.round(valor / 2))}`, f: () => emprestarA(p.id, Math.round(valor / 2)) },
        { t: 'Negar', f: () => { p.rel = clamp(p.rel - R(3, 10)); return `${p.nome} disse que entendia. Não pareceu entender.`; } },
      ] });
  }
  // ações para o menu da pessoa (app.js abrirPessoa)
  function opcoesPessoa(p) {
    if (!V || !p || !p.vivo || p.tipo === 'pet' || V.idade < 18 || p.idade < 14) return [];
    const op = [], d = dividaDe(p.id);
    if (d) {
      op.push({ t: `💰 Cobrar a dívida (${fmtCurto(d.valor)})`, f: () => cobrar(p.id) });
      op.push({ t: '🕊️ Perdoar a dívida', f: () => perdoar(p.id) });
    }
    op.push({ t: '🤝 Emprestar dinheiro', off: V.dinheiro < 500, f: () => {
      const vs = [500, 2000, 10000, 50000, Math.round(V.dinheiro * 0.2 / 100) * 100].filter((x, i, a) => x >= 500 && x <= V.dinheiro && a.indexOf(x) === i).sort((a, b2) => a - b2);
      modal({ titulo: `🤝 Emprestar para ${p.nome}`, cat: 'honra', texto: `Quanto você quer emprestar? ${d ? `${p.nome} já te deve ${fmt(d.valor)}.` : 'Dívida de honra: sem contrato, só a palavra.'}`,
        opcoes: [...vs.map((x) => ({ t: fmtCurto(x), f: () => emprestarA(p.id, x) })), { t: 'Cancelar', f: () => '' }] });
      return '';
    } });
    return op;
  }

  // fecha o período e guarda no histórico
  function fecharAno() {
    const b = bal();
    if (!b || b.fechou === V.idade) return;   // nunca fecha o mesmo ano duas vezes
    b.fechou = V.idade;
    const r = b.cur;
    // o que mudou o saldo sem passar por din() (ex.: Modo Deus) entra como ajuste
    const dif = (V.dinheiro - r.d0) - (total(r.e) - total(r.s));
    const deus = globalThis.DEUS && typeof DEUS.ativo === 'function' && DEUS.ativo();
    if (Math.abs(dif) >= 1) soma(r, deus ? 'deus' : 'ajuste', dif);
    r.i = V.idade; r.a = anoAtual(); r.d1 = V.dinheiro; r.p1 = pat();
    const temAlgo = total(r.e) || total(r.s) || r.nc.cart || r.nc.emp;
    if (temAlgo) {
      for (const k in r.e) b.tot.e[k] = (b.tot.e[k] || 0) + r.e[k];
      for (const k in r.s) b.tot.s[k] = (b.tot.s[k] || 0) + r.s[k];
      if (!b.tot.nc) b.tot.nc = { cart: 0, emp: 0 };
      b.tot.nc.cart += r.nc.cart || 0; b.tot.nc.emp += r.nc.emp || 0;
      b.hist.push(r);
      if (b.hist.length > MAX_HIST) b.hist.splice(0, b.hist.length - MAX_HIST);
      if (V.idade >= 16) {
        const z = resumo(r);
        add(`📒 Balanço do ano: entrou +${fmtCurto(z.entrou)}, saiu -${fmtCurto(z.saiu)} · ${z.saldo >= 0 ? 'sobrou +' : 'faltou -'}${fmtCurto(Math.abs(z.saldo))}`, z.saldo >= 0 ? 'money' : 'bad');
        // alerta: dois anos seguidos gastando mais do que ganha, com o dinheiro acabando
        const ant = b.hist.length > 1 ? resumo(b.hist[b.hist.length - 2]) : null;
        if (z.resultado < 0 && ant && ant.resultado < 0 && V.dinheiro > 0 && V.dinheiro < -z.resultado * 3) {
          add(`⚠️ Segundo ano seguido no vermelho. Nesse ritmo, seu dinheiro acaba em ${Math.max(1, Math.round(V.dinheiro / -z.resultado))} ${Math.round(V.dinheiro / -z.resultado) <= 1 ? 'ano' : 'anos'}.`, 'bad');
        }
      }
    }
    b.cur = novoPeriodo();
    try { pontoCurva(); checarMetas(); } catch (e) { console.error('balanco.metas', e); }
  }

  MODULOS.push({
    id: 'balanco',
    init() {
      // registra cada movimento com a categoria do momento (valor real, já arredondado)
      const origDin = din;
      din = function (x) { if (!V) return origDin(x); const a = V.dinheiro; origDin(x); registrar(cat(), V.dinheiro - a); };

      // ciclo do ano
      const envolver = (nome, c) => { if (typeof globalThis[nome] === 'function') globalThis[nome] = embrulha(c, globalThis[nome]); };
      envolver('anoPessoas', 'familia'); envolver('anoEstudo', 'estudo'); envolver('anoTrabalho', 'salario');
      envolver('anoPensao', 'pensao'); envolver('anoPos', 'estudo'); envolver('anoConcurso', 'estudo');
      envolver('anoCNH', 'estudo'); envolver('anoEventos', 'eventos'); envolver('anoAlugueis', 'aluguelRec');
      envolver('anoInvest', 'dividendos');
      // ações do jogador que só trocam a forma do dinheiro
      envolver('aplicar', 'invest'); envolver('resgatar', 'invest');
      envolver('comprar', 'bens'); envolver('vender', 'bens'); envolver('trocarCarro', 'bens');
      envolver('abrirEmpresa', 'empresas'); envolver('venderEmpresa', 'empresas'); envolver('fecharEmpresa', 'empresas');

      // contas: separa em partes (app.js deixa as partes em CONTAS_PARTES)
      const origContas = anoContas;
      anoContas = function () {
        globalThis.CONTAS_PARTES = null;
        const a = V.dinheiro;
        com('_contas', () => origContas());
        const b = bal(), pago = a - V.dinheiro;
        if (!b) return;
        delete b.cur.s._contas; delete b.cur.e._contas;
        const pt = globalThis.CONTAS_PARTES;
        if (!pago) return;
        if (!pt) return soma(b.cur, 'c_moradia', -pago);
        let resto = pago;
        const ks = Object.keys(pt).filter((k) => pt[k] > 0);
        ks.forEach((k, i) => { const v = i === ks.length - 1 ? resto : Math.min(resto, pt[k]); resto -= v; soma(b.cur, 'c_' + k, -v); });
      };

      // valorização da carteira e lucro das empresas ficam fora do caixa
      const origInvest = anoInvest;
      anoInvest = function () {
        const c0 = carteira();
        const r = origInvest.apply(this, arguments);
        const b = bal(); if (b) b.cur.nc.cart += carteira() - c0;
        return r;
      };
      const origEmp = anoEmpresas;
      anoEmpresas = function () {
        const c0 = caixas();
        const r = com('empresas', () => origEmp.apply(this, arguments));
        const b = bal(); if (b) b.cur.nc.emp += caixas() - c0;
        return r;
      };

      // o ano() de cada módulo ganha a categoria do assunto dele
      const MAPA = { financas: 'dividas', familia: 'familia', personalidade: 'habitos', palco: 'palco', sociedade: 'politica' };
      for (const m of MODULOS) {
        if (m.id === 'balanco' || typeof m.ano !== 'function') continue;
        m.ano = embrulha(MAPA[m.id] || 'eventos', m.ano);
      }

      // fecha o balanço antes da tela do fim do ano ser desenhada
      const origEnv = envelhecer;
      let noAno = false;
      envelhecer = function () {
        if (!V || V.morto || modalAberto) return origEnv.apply(this, arguments);
        bal(); noAno = true;
        try { return origEnv.apply(this, arguments); } finally { if (noAno && V) fecharAno(); noAno = false; }
      };
      const origFim = fimDoAno;
      fimDoAno = function () { if (noAno && V) { noAno = false; fecharAno(); } return origFim.apply(this, arguments); };
    },
    migrar() { if (V) { bal(); honra(); } },
    nasceu() { if (V) { V.bal = null; bal(); V.curva = null; V.honra = null; } },
    ano() { if (V) com('honra', anoHonra); },
    patrimonio() { const H = V && V.honra; return H && Array.isArray(H.lista) ? H.lista.reduce((a, d) => a + (d.valor || 0), 0) : 0; },
    morrer() {
      // a curva e os marcos vão junto para o cemitério (Mural e tela de morte)
      try {
        pontoCurva();
        const c = S.cemiterio[0];
        if (c && V.curva) { c.curva = { i0: V.curva.i0, p: V.curva.p.slice(), f: V.curva.f.slice() }; c.marcosCurva = marcosCurva(); const L = liberdade(); if (L && L.diaLivre !== null) c.diaLivre = L.diaLivre; }
      } catch (e) { console.error('balanco.morrer', e); }
    },
  });

  globalThis.BALANCO = {
    CATS, TRANSF, PASSIVA, com, resumo, dica, catAtual,
    // F1
    liberdade, metas,
    // R9: curva(c?) e marcosCurva(c?) aceitam uma entrada de S.cemiterio (vida passada)
    curva, marcosCurva,
    // R10
    aReceber, cobrar, perdoar, emprestarA, opcoesPessoa, honraFim: () => (honra() ? honra().fim.slice() : []),
    // Q2: a herança entra como categoria própria no 1º período do herdeiro
    registrarHeranca(v, linhas) {
      if (!V) return;
      com('heranca', () => din(v));
      const b = bal(); b.heranca = { i: V.idade, v, linhas: linhas || [] };
    },
    heranca: () => (bal() ? bal().heranca || null : null),
    ligado: () => !!V,
    atual: () => (bal() ? bal().cur : null),
    historico: () => (bal() ? bal().hist : []),
    ultimo: () => { const h = bal() ? bal().hist : []; return h.length ? h[h.length - 1] : null; },
    totais: () => (bal() ? bal().tot : { e: {}, s: {} }),
    nomeCat: (c) => (CATS[c] ? `${CATS[c].ic} ${CATS[c].nome}` : c),
    // a interface (balanco-ui.js) troca estes dois
    cartao: () => '',
    abrir: () => {},
  };
})();
