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
    deus: { ic: '✨', nome: 'Modo Deus' },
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
  const TRANSF = new Set(['invest', 'credito', 'bens']);
  // renda que não depende de trabalhar
  const PASSIVA = new Set(['aluguelRec', 'dividendos', 'pensao']);
  const FIXAS = ['c_moradia', 'c_aluguel', 'c_veiculos', 'c_imoveis', 'c_facul', 'c_filhos', 'c_padrao', 'dividas', 'habitos'];

  const pilha = [];
  const cat = () => (pilha.length ? pilha[pilha.length - 1] : 'avulso');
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
    migrar() { if (V) bal(); },
    nasceu() { if (V) { V.bal = null; bal(); } },
  });

  globalThis.BALANCO = {
    CATS, TRANSF, PASSIVA, com, resumo, dica,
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
