// =====================================================================
//  Módulo: O Leão (F2 · imposto de renda anual, simplificado e fictício)
//  No começo de cada ano (a partir dos 18), o Leão olha o balanço do ano
//  que passou (BALANCO.ultimo()) e monta a declaração:
//   • renda com retenção na fonte: salário (bruto = líquido / 0,85),
//     aposentadoria e salário de mandato. Os 15% que o app.js já desconta
//     do salário contam como "descontos na fonte": a retenção do IR é
//     calculada como se fosse a declaração simplificada;
//   • renda sem retenção: aluguéis, lucro de empresas e cachês do palco;
//   • isentos: dividendos.
//  Tabela progressiva anual (0% a 27,5%), desconto padrão na simplificada,
//  deduções reais na completa (estudo, faculdade, filhos, plano de saúde,
//  previdência privada). Alíquota efetiva = devido ÷ renda tributável.
//  Escolhas: simplificada, completa, "esquecer" um rendimento sem retenção
//  (ou, para quem só tem salário, inflar a completa com recibos médicos
//  "camaradas") — o "jeitinho" deixa uma pendência
//  oculta que pode cair na malha fina de 1 a 5 anos depois — ou "como no
//  ano passado" (1 toque; liga o automático, que só volta a perguntar
//  depois de 10 anos e se a situação mudou). Sem nada a decidir, a declaração vai sozinha.
//  Malha fina: multa, nome sujo, escândalo (político) e, nos casos graves,
//  processo por sonegação (__soc.flagrante, de sociedade.js).
//  Estado em V.leao = { ano, ult, auto, ultModal, repete, aberta, pend:[],
//                       pagos, restituido, malhas, hist:[], contador }.
//
//  API (globalThis.LEAO):
//    estado()          → { ult, auto, contador, pagos, restituido, malhas, pendentes, hist:[{ ano, renda, devido, saldo, modo, aliq }] }
//    previa()          → { ano, rendaTributavel, aliquota, devido, deducoes, restituicao, retido, saldo, isentos,
//                          fontes:{...}, simples:{devido,saldo,aliq}, completa:{devido,saldo,aliq,deducoes},
//                          omitir:{valor,fonte,economia}|null, melhor } | null
//    declarar(modo)    → texto ('simples'|'completa'|'omitir'); só vale se houver declaração aberta
//    comoAnoPassado()  → declara repetindo a última escolha e liga o automático
//    modo(m)           → troca a escolha padrão dos anos sem folha ('simples'|'completa'|'omitir')
//    automatico(bool)  → liga/desliga o "como no ano passado" automático
//    contador(bool)    → com contador, a melhor escolha legal é feita sozinha (usado pelo R2, back-C)
//    TABELA            → faixas [{ ate, aliq }]
//  Modal da folha: { classe: 'carta', leao: previa(), ... } (o front pode decorar).
//  Balanço: imposto pago na categoria 'imposto', restituição em 'restituicao'.
// =====================================================================
'use strict';
(function () {
  const TABELA = [
    { ate: 14000, aliq: 0 },
    { ate: 24000, aliq: 0.075 },
    { ate: 34000, aliq: 0.15 },
    { ate: 44000, aliq: 0.225 },
    { ate: Infinity, aliq: 0.275 },
  ];
  const DESC_PADRAO = 0.1, DESC_TETO = 8000;   // desconto da simplificada
  const ISENCAO = TABELA[0].ate;
  const ANOS_AUTO = 10;                          // o automático só pergunta de novo depois disso, e se a situação mudou
  const NOME = { simples: 'simplificada', completa: 'completa', omitir: 'com um "jeitinho"' };

  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const com = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const pctF = (x) => `${(Math.round(x * 1000) / 10).toLocaleString('pt-BR')}%`;
  const decisao = (m) => !!m && (m.opcoes || []).filter((o) => !o.off).length >= 2;
  // cota de modais do back-B: no máximo 1 decisão por ano somando leao, golpes, seguros e oportunidade
  const cota = () => { const c = globalThis.__bbCota || (globalThis.__bbCota = {}); if (c.idade !== V.idade || c.v !== V) { c.idade = V.idade; c.v = V; c.n = 0; } return c; };
  const livre = () => !fila.some(decisao) && cota().n === 0;

  const novo = () => ({ ano: null, ult: null, auto: false, ultModal: null, repete: 0, aberta: null, pend: [], pagos: 0, restituido: 0, malhas: 0, hist: [], contador: false });
  function L() {
    if (!V) return null;
    if (!V.leao || typeof V.leao !== 'object') V.leao = novo();
    const l = V.leao;
    if (!Array.isArray(l.pend)) l.pend = [];
    if (!Array.isArray(l.hist)) l.hist = [];
    return l;
  }

  // =====================================================================
  //  CÁLCULO
  // =====================================================================
  function imposto(base) {
    let t = 0, de = 0;
    for (const f of TABELA) { if (base > de) t += (Math.min(base, f.ate) - de) * f.aliq; de = f.ate; }
    return Math.round(Math.max(0, t));
  }
  const descPadrao = (x) => Math.min(x * DESC_PADRAO, DESC_TETO);
  const FONTES = { aluguelRec: 'os aluguéis', empresas: 'o lucro da empresa', palco: 'os cachês' };

  function deducoes(r, renda) {
    const s = r.s || {};
    const filhos = typeof vivos === 'function' ? vivos('filho').filter((f) => f.idade < 21).length : 0;
    const estudo = Math.min((s.estudo || 0) + (s.c_facul || 0), 3500 * (1 + filhos));
    const dep = filhos * 3500;
    let saude = (s.saude || 0);
    try { if (globalThis.SEGUROS && SEGUROS.pagoSaude) saude += SEGUROS.pagoSaude(r.a) || 0; } catch (_) { /* sem seguros */ }
    let prev = s.previdencia || 0;
    // previdência privada (PGBL) do ano declarado: V.prev.aporteAno = { idade, v } (previdencia.js, back-A)
    try { const ap = V.prev && V.prev.aporteAno; if (ap && ap.idade === r.i) prev = Math.max(prev, ap.v || 0); } catch (_) { /* sem previdência */ }
    prev = Math.min(prev, renda * 0.12);
    const total = Math.round(estudo + dep + saude + prev);
    return { total, estudo: Math.round(estudo), dependentes: dep, saude: Math.round(saude), previdencia: Math.round(prev) };
  }

  function calcular(r) {
    if (!r) return null;
    const e = r.e || {};
    const salario = Math.round((e.salario || 0) / 0.85);
    const retida = salario + (e.pensao || 0) + (e.politica || 0);
    const fontes = { salario, pensao: e.pensao || 0, politica: e.politica || 0, aluguelRec: e.aluguelRec || 0, empresas: e.empresas || 0, palco: e.palco || 0 };
    const semRet = fontes.aluguelRec + fontes.empresas + fontes.palco;
    const R0 = Math.round(retida + semRet);
    const retido = imposto(retida - descPadrao(retida));
    const d = deducoes(r, R0);
    const devS = imposto(R0 - descPadrao(R0));
    const devC = imposto(Math.max(0, R0 - d.total));
    // o que dá para "esquecer": a maior renda sem retenção (o salário a empresa já informa)
    // sem renda assim, o "jeitinho" é inflar a completa com recibos médicos "camaradas"
    // (o clássico da malha fina: o risco é maior, porque o médico também declara)
    let om = null;
    for (const k of Object.keys(FONTES)) if (fontes[k] > 2000 && (!om || fontes[k] > om.valor)) om = { fonte: FONTES[k], id: k, valor: Math.round(fontes[k]), risco: 0 };
    if (om) {
      const R1 = R0 - om.valor;
      om.devido = imposto(R1 - descPadrao(R1));
    } else if (R0 > 20000) {
      om = { fonte: 'recibos médicos "camaradas"', id: 'recibo', valor: Math.round(R0 * 0.15 / 100) * 100, risco: 0.2 };
      om.devido = imposto(Math.max(0, R0 - d.total - om.valor));
    }
    if (om) {
      om.economia = Math.min(devS, devC) - om.devido;
      if (om.economia < 300) om = null;
    }
    const aliq = (x) => (R0 > 0 ? Math.round((x / R0) * 1000) / 1000 : 0);
    const melhor = devC < devS ? 'completa' : 'simples';
    const dev = Math.min(devS, devC);
    return {
      ano: r.a, idade: r.i, rendaTributavel: R0, retido, isentos: Math.round(e.dividendos || 0), fontes,
      simples: { devido: devS, saldo: devS - retido, aliq: aliq(devS) },
      completa: { devido: devC, saldo: devC - retido, aliq: aliq(devC), deducoes: d },
      omitir: om ? { valor: om.valor, fonte: om.fonte, id: om.id, risco: om.risco, economia: om.economia, devido: om.devido, saldo: om.devido - retido, aliq: aliq(om.devido) } : null,
      melhor,
      // campos do contrato (melhor escolha legal)
      aliquota: aliq(dev), devido: dev, deducoes: d.total, restituicao: Math.max(0, retido - dev), saldo: dev - retido,
    };
  }

  // =====================================================================
  //  DECLARAR
  // =====================================================================
  const saldoTxt = (s) => (s > 0 ? `pagar ${fmt(s)}` : s < 0 ? `restituir ${fmt(-s)}` : 'nada a pagar');

  function aplicar(pv, modo, silencioso) {
    const l = L();
    if (modo === 'omitir' && !pv.omitir) modo = 'simples';
    const o = modo === 'completa' ? pv.completa : modo === 'omitir' ? pv.omitir : pv.simples;
    const saldo = o.saldo;
    let t;
    if (saldo > 0) {
      com('imposto', () => din(-saldo));
      l.pagos += saldo;
      t = `🦁 Imposto de renda ${pv.ano} (${NOME[modo]}): você pagou ${fmt(saldo)} ao Leão. Alíquota efetiva: ${pctF(o.aliq)}.`;
    } else if (saldo < 0) {
      com('restituicao', () => din(-saldo));
      l.restituido += -saldo;
      t = `💸 Imposto de renda ${pv.ano} (${NOME[modo]}): restituição de ${fmt(-saldo)} caiu na conta!`;
    } else t = `🦁 Imposto de renda ${pv.ano} (${NOME[modo]}): nada a pagar. Alíquota efetiva: ${pctF(o.aliq)}.`;
    if (modo === 'omitir') {
      if (typeof karma === 'function') karma(-2);
      const recentes = l.pend.length + l.hist.slice(-5).filter((h) => h.modo === 'omitir').length;
      const p = Math.min(0.85, 0.35 + (pv.omitir.risco || 0) + 0.06 * recentes + (pv.omitir.valor > 100000 ? 0.1 : 0));
      l.pend.push({ ano: pv.ano, idade: V.idade, valor: pv.omitir.valor, fonte: pv.omitir.fonte, recibo: pv.omitir.id === 'recibo', economia: pv.omitir.economia, cai: V.idade + R(1, 5), pega: P(p) });
      t += pv.omitir.id === 'recibo'
        ? ` Você declarou ${fmt(pv.omitir.valor)} em ${pv.omitir.fonte} e economizou ${fmt(pv.omitir.economia)}. Por enquanto.`
        : ` Você "esqueceu" ${pv.omitir.fonte} (${fmt(pv.omitir.valor)}) e economizou ${fmt(pv.omitir.economia)}. Por enquanto.`;
    }
    l.hist.push({ ano: pv.ano, renda: pv.rendaTributavel, devido: o.devido, saldo, modo, aliq: o.aliq });
    if (l.hist.length > 40) l.hist.splice(0, l.hist.length - 40);
    l.repete = l.ult === modo ? l.repete + 1 : 1;
    l.ult = modo; l.ano = pv.ano; l.aberta = null;
    if (silencioso) { if (saldo !== 0 || modo === 'omitir') add(t, saldo < 0 ? 'good' : 'money'); return ''; }
    // quem repete a mesma escolha 3 anos seguidos passa para o automático
    if (!l.auto && l.repete >= 3 && modo !== 'omitir') { l.auto = true; t += ' (Você sempre declara igual: o Leão vai repetir sua escolha sozinho.)'; }
    if (saldo < 0 && typeof toast === 'function') { try { toast(`💸 Restituição de ${fmt(-saldo)}!`); } catch (_) { /* sem tela */ } }
    return t;
  }

  function folha(pv) {
    const l = L();
    const op = [];
    if (l.ult && (l.ult !== 'omitir' || pv.omitir)) {
      const o = l.ult === 'completa' ? pv.completa : l.ult === 'omitir' ? pv.omitir : pv.simples;
      op.push({ t: `↩️ Como no ano passado (${NOME[l.ult]}): ${saldoTxt(o.saldo)}`, ruim: l.ult === 'omitir', f: () => { const x = aplicar(pv, l.ult); l.auto = true; return x; } });
    }
    const d = pv.completa.deducoes;
    const ordem = pv.melhor === 'completa' ? ['completa', 'simples'] : ['simples', 'completa'];
    for (const m of ordem) {
      if (m === 'simples') op.push({ t: `📄 Simplificada: ${saldoTxt(pv.simples.saldo)}`, f: () => aplicar(pv, 'simples') });
      else op.push({ t: `🧾 Completa (deduções de ${fmt(d.total)}): ${saldoTxt(pv.completa.saldo)}`, f: () => aplicar(pv, 'completa') });
    }
    if (pv.omitir) op.push({ t: pv.omitir.id === 'recibo' ? `🙈 Completa com ${pv.omitir.fonte}: ${saldoTxt(pv.omitir.saldo)}` : `🙈 "Esquecer" ${pv.omitir.fonte}: ${saldoTxt(pv.omitir.saldo)}`, ruim: true, f: () => aplicar(pv, 'omitir') });
    const f = pv.fontes, partes = [];
    if (f.salario) partes.push(`salário ${fmtCurto(f.salario)}`);
    if (f.pensao) partes.push(`aposentadoria ${fmtCurto(f.pensao)}`);
    if (f.politica) partes.push(`mandato ${fmtCurto(f.politica)}`);
    if (f.aluguelRec) partes.push(`aluguéis ${fmtCurto(f.aluguelRec)}`);
    if (f.empresas) partes.push(`empresas ${fmtCurto(f.empresas)}`);
    if (f.palco) partes.push(`cachês ${fmtCurto(f.palco)}`);
    const ded = [d.estudo && `estudo ${fmtCurto(d.estudo)}`, d.dependentes && `filhos ${fmtCurto(d.dependentes)}`, d.saude && `saúde ${fmtCurto(d.saude)}`, d.previdencia && `previdência ${fmtCurto(d.previdencia)}`].filter(Boolean);
    const texto = `Renda tributável de ${pv.ano}: ${fmt(pv.rendaTributavel)} (${partes.join(', ')}).${pv.isentos ? ` Dividendos isentos: ${fmtCurto(pv.isentos)}.` : ''} Já retido na fonte: ${fmt(pv.retido)}. ` +
      `Alíquota efetiva: ${pctF(pv.simples.aliq)} na simplificada, ${pctF(pv.completa.aliq)} na completa${ded.length ? ` (${ded.join(', ')})` : ''}.`;
    return { titulo: `🦁 Declaração do Imposto de Renda ${pv.ano}`, texto, classe: 'carta', leao: pv, opcoes: op };
  }

  // malha fina: o passado volta
  function malha() {
    const l = L();
    const vencidas = l.pend.filter((p) => V.idade >= p.cai);
    if (!vencidas.length) return false;
    // quem escapou: a pendência prescreve em silêncio
    l.pend = l.pend.filter((p) => !(V.idade >= p.cai && !p.pega));
    if (!vencidas.some((p) => p.pega)) return false;
    // o fiscal puxa todos os anos "esquecidos" de uma vez
    const pegos = l.pend.filter((p) => p.pega);
    l.pend = l.pend.filter((p) => !p.pega);
    const anos = pegos.map((p) => p.ano).sort();
    const omitido = pegos.reduce((s, p) => s + p.valor, 0);
    const economia = pegos.reduce((s, p) => s + p.economia, 0);
    const multa = Math.round(pegos.reduce((s, p) => s + p.economia * (1.75 + 0.02 * Math.max(0, V.idade - p.idade)), 0));
    const grave = omitido > 150000 || pegos.length >= 3 || l.malhas >= 1;
    const politico = !!(V.soc && V.soc.pol && V.soc.pol.cargo);
    const adv = Math.round(Math.max(3000, multa * 0.15));
    l.malhas++;
    const sujar = () => {
      const f = V.fin;
      if (f && !f.sujo) { f.score = Math.min(f.score || 500, 150); if (f.cartao) f.cartao.bloqueado = true; f.sujo = 5; add('🚫 Com a dívida com a Receita, seu nome foi para o SPC/Serasa.', 'bad'); }
    };
    const escandalo = () => {
      if (!politico) return '';
      V.fama = clamp((V.fama || 0) - 8); if (typeof karma === 'function') karma(-3);
      return ' 📰 A imprensa descobriu: "Político sonegou o Leão". Sua popularidade despencou.';
    };
    const processo = (forcar) => {
      if (!(grave || forcar) || !globalThis.__soc || !__soc.flagrante) return '';
      if (!forcar && !P(0.6)) return '';
      if (V.soc) V.soc.ultimoGanho = economia;
      __soc.flagrante('sonegacao', 2);
      return ' O caso virou processo por sonegação fiscal.';
    };
    const pagar = (valor) => { com('imposto', () => din(-valor)); l.pagos += valor; if (V.dinheiro < 0) sujar(); };
    reg({ icone: '🦁', texto: `Caiu na malha fina: o Leão achou ${fmt(omitido)} em rendimentos omitidos e despesas falsas (${anos.join(', ')}).`, peso: grave ? 3 : 2, tipo: 'malha' });
    cota().n++;
    fila.push({
      titulo: '🦁 Malha fina', capitulo: 'O passado volta', classe: 'capitulo',
      texto: `Uma carta da Receita chegou com o brasão do Leão. O cruzamento de dados achou ${fmt(omitido)} em ${pegos.every((p) => p.recibo) ? 'recibos médicos que nenhum médico confirma' : 'rendimentos omitidos e despesas que não batem'} (${anos.join(', ')}). Imposto, multa de 75% e juros: ${fmt(multa)}.${grave ? ' O fiscal anotou: "indícios de sonegação reiterada".' : ''}`,
      opcoes: [
        { t: `💳 Pagar e regularizar (${fmtCurto(multa)})`, f: () => { pagar(multa); mod({ feliz: -6 }); return `Você pagou ${fmt(multa)} e ficou em dia com o Leão.${escandalo()}${processo(false)}`; } },
        { t: `⚖️ Contestar com advogado (${fmtCurto(adv)})`, off: V.dinheiro < adv, f: () => {
          com('imposto', () => din(-adv));
          if (P(0.4 + (typeof sorte === 'function' ? sorte() : 0))) { const m = Math.round(multa * 0.5); pagar(m); mod({ feliz: -2 }); return `O advogado achou um erro no auto de infração: a multa caiu pela metade (${fmt(m)}).${escandalo()}`; }
          const m = Math.round(multa * 1.3); pagar(m); mod({ feliz: -8 });
          return `Você perdeu o recurso e a conta subiu para ${fmt(m)}.${escandalo()}${processo(false)}`;
        } },
        { t: '🙉 Ignorar a carta', ruim: true, f: () => { pagar(Math.round(multa * 1.2)); sujar(); mod({ feliz: -10 }); return `A Receita não esquece: penhorou ${fmt(multa * 1.2)} da sua conta.${escandalo()}${processo(true)}`; } },
      ],
    });
    return true;
  }

  // o que muda a declaração: surgir (ou sumir) renda sem retenção, ou a completa passar a valer mais
  function situacao(pv) {
    const f = pv.fontes;
    return [Object.keys(FONTES).filter((k) => f[k] > 2000).sort().join(','), pv.melhor].join('|');
  }

  function anoLeao() {
    if (!V || V.morto || V.idade < 18) return;
    if (globalThis.estaPreso && estaPreso()) return;
    const l = L();
    // declaração que ficou aberta (app fechado no meio): vai como simplificada
    if (l.aberta && l.aberta.ano !== l.ano) { try { aplicar(l.aberta, 'simples', true); } catch (_) { l.aberta = null; } }
    let teveMalha = false;
    try { teveMalha = malha(); } catch (e) { console.error('leao.malha', e); }
    const r = globalThis.BALANCO && BALANCO.ultimo ? BALANCO.ultimo() : null;
    if (!r || r.a === undefined || r.a === l.ano || r.i !== V.idade - 1) return;
    const pv = calcular(r);
    if (!pv) return;
    // isento e sem nada para receber de volta: nem aparece
    if (pv.rendaTributavel <= ISENCAO && pv.retido <= 0) { l.ano = pv.ano; return; }
    const difere = Math.abs(pv.simples.saldo - pv.completa.saldo) >= 300;
    const temEscolha = difere || !!pv.omitir;
    const automatico = l.auto && l.ult && (l.ultModal === null || V.idade - l.ultModal < ANOS_AUTO || situacao(pv) === l.sit);
    if (l.contador) return void aplicar(pv, pv.melhor, true);
    if (!temEscolha) return void aplicar(pv, 'simples', true);
    if (automatico) return void aplicar(pv, l.ult === 'omitir' && !pv.omitir ? 'simples' : l.ult, true);
    // sem o automático, o "jeitinho" nunca se repete sozinho: só a escolha legal
    const repetir = () => aplicar(pv, l.ult && l.ult !== 'omitir' ? l.ult : pv.melhor, true);
    if (teveMalha || !livre()) return void repetir();
    // sem o automático, a folha só volta quando a situação muda (com 4 anos de intervalo no mínimo)
    // ou a cada 8 anos; nos outros anos repete a última escolha (o ritmo do jogo agradece).
    // A escolha padrão pode ser trocada a qualquer hora por LEAO.modo() (interface)
    const sit = situacao(pv);
    const desde = l.ultModal === null ? Infinity : V.idade - l.ultModal;
    if (l.ult && !(desde >= 8 || (desde >= 4 && sit !== l.sit))) return void repetir();
    l.sit = sit;
    l.aberta = pv; l.ultModal = V.idade; cota().n++;
    fila.push(folha(pv));
  }

  // =====================================================================
  //  API E GANCHOS
  // =====================================================================
  globalThis.LEAO = {
    TABELA,
    imposto,
    estado() {
      const l = L();
      if (!l) return null;
      return { ult: l.ult, auto: !!l.auto, contador: !!l.contador, pagos: l.pagos, restituido: l.restituido, malhas: l.malhas, pendentes: l.pend.length, hist: l.hist.map((h) => ({ ...h })) };
    },
    previa() {
      const l = L();
      if (!l) return null;
      if (l.aberta) return l.aberta;
      return calcular(globalThis.BALANCO && BALANCO.ultimo ? BALANCO.ultimo() : null);
    },
    declarar(modo) {
      const l = L();
      if (!l || !l.aberta) return 'Não há declaração aberta este ano.';
      return aplicar(l.aberta, ['simples', 'completa', 'omitir'].includes(modo) ? modo : 'simples');
    },
    comoAnoPassado() {
      const l = L();
      if (!l) return '';
      l.auto = true;
      if (!l.aberta) return 'O Leão vai repetir sua última escolha nos próximos anos.';
      return aplicar(l.aberta, l.ult || l.aberta.melhor);
    },
    // troca a escolha padrão sem abrir a folha (vale da próxima declaração em diante)
    modo(m) { const l = L(); if (l && ['simples', 'completa', 'omitir'].includes(m)) { l.ult = m; l.repete = 0; } return l ? l.ult : null; },
    automatico(on) { const l = L(); if (l) { l.auto = !!on; if (on) l.ultModal = V.idade; } return !!(l && l.auto); },
    contador(on) { const l = L(); if (l) l.contador = !!on; return !!(l && l.contador); },
  };

  MODULOS.push({
    id: 'leao',
    init() {
      if (globalThis.BALANCO && BALANCO.CATS) {
        BALANCO.CATS.imposto = { ic: '🦁', nome: 'Imposto de renda' };
        BALANCO.CATS.restituicao = { ic: '💸', nome: 'Restituição do IR' };
      }
    },
    migrar() { if (V) L(); },
    nascer() { if (V) V.leao = novo(); },
    herdar() { if (V) V.leao = novo(); },
    ano() { try { anoLeao(); } catch (e) { console.error('leao', e); } },
  });
})();
