// =====================================================================
//  Módulo: previdência de verdade (fase 4 · R4)
//  A aposentadoria do INSS depende dos anos de contribuição (todo ano com
//  emprego conta) e da média salarial (até o teto). Idade conta: antes dos
//  65 tem desconto, depois tem bônus (até os 70). Quem contribuiu menos de
//  15 anos não se aposenta pelo INSS: recebe o benefício assistencial
//  (se tiver pouco patrimônio) ou nada.
//  Previdência privada: aportes viram saldo que rende; na aposentadoria o
//  saldo é resgatado aos poucos. O saldo conta no patrimônio e vai direto
//  para os filhos (beneficiários) na morte, sem inventário (testamento.js).
//
//  Estado: V.prev = { anos, soma, privada, aportado, aporteAno: {idade, v}, esperar, semDireito, v: 1 }
//  Saves antigos: quem já é aposentado mantém V.pensao; quem não é ganha
//  uma estimativa a partir do histórico de empregos (V.exp).
//
//  API (globalThis.PREVIDENCIA):
//    estado() → { anosContrib, mediaSal, projetada, privada, aportadoAno, idadeMinima, teto, piso }
//    aportarPrivada(v) → texto        (categoria 'previd' no balanço, é troca de forma do dinheiro)
//    idadeIdeal() → idade em que vale a pena se aposentar (35 anos de contribuição, entre 65 e 70)
//    beneficio({ publico, salario, idade }) → { valor, nome, explica, piso }
//    aoFicarSemTrabalho() → benefício que começa agora (ou null), usado por app.js anoPensao
//    Leão (back-B): o aporte do ano está em estado().aportadoAno (dedução de PGBL).
// =====================================================================
'use strict';
(function () {
  const TETO = 100000;        // maior salário anual que conta para a média
  const PISO = 18000;         // aposentadoria mínima do INSS
  const ASSISTENCIAL = 12000; // benefício para idoso sem contribuição e sem patrimônio
  const MIN_ANOS = 15;
  const IDADE = 65, IDADE_MIN = 60, IDADE_MAX = 70;

  function st() {
    if (!V) return null;
    if (!V.prev || typeof V.prev !== 'object') {
      // estimativa para saves antigos (e vidas novas: tudo zero)
      const anos = V.exp ? Object.values(V.exp).reduce((a, e) => a + ((e && e.anos) || 0), 0) : 0;
      const sal = V.trab && V.trab.salario ? Math.min(TETO, V.trab.salario) : 30000;
      V.prev = { anos, soma: anos * sal, privada: 0, aportado: 0, aporteAno: null, esperar: false, semDireito: false, v: 1 };
    }
    const p = V.prev;
    for (const k of ['anos', 'soma', 'privada', 'aportado']) if (typeof p[k] !== 'number' || !isFinite(p[k])) p[k] = 0;
    return p;
  }
  const media = (p) => (p.anos > 0 ? Math.round(p.soma / p.anos) : 0);
  const coef = (anos) => Math.min(1, 0.6 + 0.02 * Math.max(0, anos - 20));   // 20 anos: 60% · 35: 90% · 40: 100%
  const fatorIdade = (i) => (i < IDADE ? Math.max(0.6, 1 - 0.06 * (IDADE - i)) : 1 + 0.06 * Math.min(IDADE_MAX, i) - 0.06 * IDADE);

  // benefício se a pessoa se aposentar agora (o = { publico, salario, idade })
  function beneficio(o = {}) {
    const p = st(), idade = o.idade || V.idade;
    const m = media(p);
    const fat = fatorIdade(idade);
    const idTxt = idade < IDADE ? ` Aposentou antes dos ${IDADE}: desconto de ${Math.round((1 - fat) * 100)}%.` : idade > IDADE ? ` Esperou depois dos ${IDADE}: bônus de ${Math.round((fat - 1) * 100)}%.` : '';
    if (o.publico && o.salario) {
      const v = Math.max(PISO, Math.round(o.salario * 0.8));
      return { valor: v, nome: 'a aposentadoria do serviço público', explica: `Servidor(a) se aposenta com 80% do último salário (${fmtCurto(o.salario)}).`, piso: v === PISO };
    }
    if (p.anos < MIN_ANOS) {
      const pobre = (typeof patrimonio === 'function' ? patrimonio() : 0) < 300000;
      const v = pobre ? ASSISTENCIAL : 0;
      return { valor: v, nome: 'o benefício assistencial ao idoso', piso: true,
        explica: `${p.anos ? `Você contribuiu só ${p.anos} ${p.anos === 1 ? 'ano' : 'anos'} para o INSS` : 'Você nunca contribuiu para o INSS'} (o mínimo são ${MIN_ANOS} anos).${pobre ? ` Sem aposentadoria, resta o benefício assistencial de ${fmtCurto(ASSISTENCIAL)}/ano.` : ' Com o patrimônio que tem, não há benefício assistencial.'}` };
    }
    const calc = Math.round(m * coef(p.anos) * fat);
    const v = Math.max(PISO, calc);
    return { valor: v, nome: 'a aposentadoria do INSS', piso: v === PISO,
      explica: v === PISO
        ? `Aposentadoria mínima do INSS: ${p.anos} anos de contribuição com média de ${fmtCurto(m)} dariam ${fmtCurto(calc)}, abaixo do piso de ${fmtCurto(PISO)}.${idTxt}`
        : `${p.anos} anos de contribuição, média salarial de ${fmtCurto(m)} (${Math.round(coef(p.anos) * 100)}% da média).${idTxt}` };
  }

  // chamado por app.js anoPensao quando a pessoa não tem emprego e não é aposentada
  function aoFicarSemTrabalho() {
    const p = st();
    if (V.idade < IDADE_MIN) return null;
    if (V.idade < IDADE) {
      // 60 a 64 sem emprego: pergunta uma vez se quer antecipar (com desconto) ou esperar os 65
      if (V.idade === 62 && p.anos >= MIN_ANOS && !p.perguntou && !(V.soc && V.soc.preso)) { p.perguntou = true; perguntarAntecipar(); }
      return null;
    }
    if (p.esperar && V.idade < p.esperar) return null;   // escolheu esperar o bônus
    const b = beneficio({ idade: V.idade });
    if (!b.valor) { if (!p.semDireito) { p.semDireito = true; add(`🧓 ${b.explica}`, 'dim'); } return null; }
    return b;
  }
  function perguntarAntecipar() {
    const ja = beneficio({ idade: V.idade }), aos65 = beneficio({ idade: IDADE }), aos70 = beneficio({ idade: IDADE_MAX });
    fila.push({ titulo: '🧓 Quando se aposentar?', cat: 'pensao',
      texto: `Você tem ${st().anos} anos de contribuição. Se aposentar agora: ${fmt(ja.valor)}/ano. Aos 65: ${fmt(aos65.valor)}/ano. Aos 70: ${fmt(aos70.valor)}/ano.`,
      opcoes: [
        { t: `Aposentar agora (${fmtCurto(ja.valor)}/ano)`, f: () => { V.aposentado = true; V.pensao = ja.valor; return `🏖️ Você pediu a aposentadoria antecipada: ${fmt(ja.valor)}/ano. ${ja.explica}`; } },
        { t: 'Esperar os 65', f: () => { st().esperar = IDADE; return 'Você decidiu esperar os 65 para se aposentar com o valor cheio.'; } },
        { t: 'Esperar os 70 (bônus)', f: () => { st().esperar = IDADE_MAX; return 'Você decidiu segurar até os 70: cada ano a mais aumenta a aposentadoria.'; } },
      ] });
  }

  function aportarPrivada(v) {
    const p = st();
    v = Math.round(Number(v) || 0);
    if (!p || V.idade < 18) return 'A previdência privada é a partir dos 18 anos.';
    if (v <= 0 || v > V.dinheiro) return `Você não tem ${fmt(v)} disponíveis.`;
    BALANCO.com('previd', () => din(-v));
    p.privada += v; p.aportado += v;
    p.aporteAno = { idade: V.idade, v: ((p.aporteAno && p.aporteAno.idade === V.idade) ? p.aporteAno.v : 0) + v };
    return `🧓 Você aplicou ${fmt(v)} na previdência privada. Saldo: ${fmt(p.privada)}.`;
  }

  // renda que a previdência pagaria aos 65 se a pessoa seguir no emprego atual até lá
  function projetada() {
    const p = st();
    if (V.aposentado) return V.pensao || 0;
    const falta = Math.max(0, IDADE - V.idade);
    const sal = V.trab && V.trab.salario ? Math.min(TETO, V.trab.salario) : 0;
    const anos = p.anos + (sal ? falta : 0), soma = p.soma + (sal ? falta * sal : 0);
    if (V.trab && V.trab.publico) return Math.max(PISO, Math.round(V.trab.salario * 0.8));
    if (anos < MIN_ANOS) return ASSISTENCIAL;
    return Math.max(PISO, Math.round((soma / anos) * coef(anos)));
  }
  function idadeIdeal() {
    const p = st();
    const trabalhando = !!(V.trab && !V.aposentado);
    const anos65 = p.anos + (trabalhando ? Math.max(0, IDADE - V.idade) : 0);
    if (anos65 >= 35) return IDADE;
    return Math.min(IDADE_MAX, IDADE + (trabalhando ? 35 - anos65 : 0));
  }
  function estado() {
    const p = st();
    if (!p) return null;
    const rPriv = p.privada > 0 ? Math.round(p.privada / 20) : 0;
    return { anosContrib: p.anos, mediaSal: media(p), projetada: projetada(), privada: Math.round(p.privada), rendaPrivada: rPriv,
      aportado: p.aportado, aportadoAno: p.aporteAno && p.aporteAno.idade === V.idade ? p.aporteAno.v : 0,
      idadeMinima: IDADE_MIN, idadeCheia: IDADE, teto: TETO, piso: PISO, minAnos: MIN_ANOS, aposentado: !!V.aposentado, pensao: V.pensao || 0 };
  }

  function ano() {
    const p = st();
    if (!p || V.morto) return;
    // contribuição: todo ano com emprego (inclusive servidor) conta
    if (V.trab && V.trab.salario && !V.aposentado) { p.anos++; p.soma += Math.min(TETO, V.trab.salario); }
    if (p.privada > 0) {
      const h = (V.mercado && V.mercado.humor) || 0;
      p.privada = Math.max(0, Math.round(p.privada * (1 + 0.05 + h * 0.08 - 0.01)));   // rende, menos a taxa do fundo
      // aposentado: resgata aos poucos (o saldo vira renda)
      if (V.aposentado || V.idade >= 70) {
        const r = Math.min(p.privada, Math.round(p.privada / Math.max(5, 90 - V.idade)));
        if (r > 0) { p.privada -= r; BALANCO.com('previd', () => din(r)); if (!p.avisouResgate) { p.avisouResgate = true; add(`🧓 A previdência privada começou a pagar: ${fmt(r)} este ano.`, 'money'); } }
      }
    }
  }

  MODULOS.push({
    id: 'previdencia',
    migrar() { if (V) st(); },
    nascer() { V.prev = null; st(); },
    herdar() { V.prev = null; st(); },
    ano,
    patrimonio() { return V && V.prev ? Math.round(V.prev.privada || 0) : 0; },
  });

  globalThis.PREVIDENCIA = {
    estado, aportarPrivada, idadeIdeal, beneficio, aoFicarSemTrabalho, projetada,
    // testamento.js: o saldo vai para os beneficiários na morte
    saldoPrivada: () => (V && V.prev ? Math.round(V.prev.privada || 0) : 0),
  };
})();
