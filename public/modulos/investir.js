// =====================================================================
//  INVESTIR (motor pequeno)
//  1) Analista: todo ano, no gancho `ano` (depois de anoInvest), dá uma
//     recomendação Comprar / Manter / Vender para cada ação e FII, com
//     preço-alvo em % e uma frase. No ano seguinte confere se acertou.
//  2) Rendimento do ano por classe (para os cartões da aba Finanças).
//
//  Como o analista "sabe" alguma coisa sem mudar o balanceamento:
//  os dois números aleatórios que sorteiaHumor() vai usar no ano que vem
//  são tirados com antecedência (mesma distribuição, mesmo gerador) e
//  guardados em V.analista.u. O analista enxerga o regime do mercado
//  (crise / morno / alta) com 60% de chance; no resto, chuta. Com isso
//  ele acerta ~60% das recomendações (simulado com 20 mil anos).
//  Se outro módulo embrulhar sorteiaHumor depois, a fila só vira número
//  aleatório comum: nada quebra, o analista só fica menos certeiro.
//
//  Estado (criado preguiçosamente):
//    V.analista = { ano, u: [u1, u2] | null,
//                   recs: { id: { nota: 'comprar'|'manter'|'vender', alvo: %, txt } },
//                   placar: { ano, acertos, total, ok: { id: bool } } | null,
//                   vida: { acertos, total } }
//    V.ivAno = { ano, cls: { fixa|bolsa|fii|cripto: { g: ganho, b: base, d: dividendos } } }
//
//  API: globalThis.INVESTIR_MOTOR = { classeDe(a), ALVOS(), acertou(nota, total) }
// =====================================================================
'use strict';
(function () {
  // classes de ativos da data.js (grupo → chave curta)
  const CLASSE = { 'Renda fixa': 'fixa', Bolsa: 'bolsa', 'Fundos imobiliários': 'fii', Cripto: 'cripto' };
  const classeDe = (a) => CLASSE[a.grupo] || 'fixa';
  const ALVOS = () => ATIVOS.filter((a) => a.grupo === 'Bolsa' || a.grupo === 'Fundos imobiliários');

  // regras de acerto (retorno total = variação + dividendos)
  //   Comprar acerta se o ativo rendeu; Vender acerta se perdeu;
  //   Manter acerta se não houve nem tombo nem disparada (entre -12% e +18%)
  function acertou(nota, total) {
    if (nota === 'comprar') return total > 0;
    if (nota === 'vender') return total < 0;
    return total > -0.12 && total < 0.18;
  }

  const estado = () => (V.analista = V.analista || { ano: 0, u: null, recs: {}, placar: null, vida: { acertos: 0, total: 0 } });

  // ~normal(0, 1), igual ao ruído do app (não dá para usar o const de lá antes dele existir)
  const ruido = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;

  const FRASES = {
    comprar: {
      alta: ['O mercado deve esquentar e este papel sobe junto.', 'Vejo ventos a favor para o setor.', 'Bom momento para entrar, antes da alta.'],
      queda: ['Caiu demais: está barato.', 'O tombo do ano passado virou oportunidade.'],
      div: ['Paga bons proventos e deve seguir firme.', 'Renda que pinga todo ano, com preço justo.'],
      base: ['Fundamentos sólidos para os próximos meses.', 'Empresa bem gerida, espaço para subir.'],
    },
    manter: {
      base: ['Sem pressa: nem caro, nem barato.', 'Segue no preço justo. Quem tem, fica.', 'Cenário neutro para o papel.', 'Nada de novo no horizonte.'],
      sobe: ['Já subiu bastante; daqui pra frente, devagar.'],
    },
    vender: {
      crise: ['Sinto cheiro de crise. Melhor proteger.', 'O mercado deve azedar e este papel sofre mais.', 'Papel sensível demais para o ano que vem.'],
      sobe: ['Subiu além da conta: hora de embolsar o lucro.'],
      base: ['Os números não me convencem.', 'Vejo riscos demais no curto prazo.'],
    },
  };

  // confere as recomendações do ano passado com o que o mercado fez
  function conferir(A) {
    const ids = Object.keys(A.recs || {});
    if (!ids.length || !V.mercado || !V.mercado.ret) return;
    const ok = {};
    let acertos = 0, total = 0;
    for (const id of ids) {
      const a = ativoPorId(id), r = V.mercado.ret[id];
      if (!a || typeof r !== 'number') continue;
      ok[id] = acertou(A.recs[id].nota, r + (a.div || 0));
      total++; if (ok[id]) acertos++;
    }
    if (!total) return;
    A.placar = { ano: anoAtual() - 1, acertos, total, ok };
    A.vida.acertos += acertos; A.vida.total += total;
  }

  // gera as recomendações para o ano que vem
  function gerar(A) {
    // números que o sorteio do humor do ano que vem vai usar
    A.u = [Math.random(), Math.random()];
    const leitura = P(0.6) ? A.u[0] : Math.random();   // o analista enxerga o regime... às vezes
    const hPrev = leitura < 0.13 ? -0.25 : leitura < 0.33 ? 0.18 : 0.01;
    const humorPassado = (V.mercado && V.mercado.humor) || 0;
    A.recs = {};
    for (const a of ALVOS()) {
      const passado = (V.mercado.ret || {})[a.id] || 0;
      const mu = (a.ret || 0) + (a.div || 0);
      const s = mu + (a.beta || 0) * hPrev + 0.03 * humorPassado - 0.05 * passado + ruido() * 0.3 * (a.vol || 0.1);
      const nota = s > 0.09 ? 'comprar' : s < 0 ? 'vender' : 'manter';
      const alvo = Math.max(-40, Math.min(60, Math.round(s * 100)));
      // a frase explica o motivo mais forte
      let motivo = 'base';
      if (nota === 'comprar') motivo = passado < -0.15 ? 'queda' : hPrev > 0.1 && a.beta >= 0.9 ? 'alta' : a.div >= 0.055 ? 'div' : 'base';
      else if (nota === 'vender') motivo = hPrev < -0.1 ? 'crise' : passado > 0.25 ? 'sobe' : 'base';
      else motivo = passado > 0.2 ? 'sobe' : 'base';
      A.recs[a.id] = { nota, alvo, txt: pick(FRASES[nota][motivo]) };
    }
    A.ano = anoAtual();
  }

  // quanto cada classe rendeu neste ano (anoInvest acabou de rodar)
  function rendimentoDoAno() {
    const cls = {};
    for (const a of ATIVOS) {
      const v = (V.carteira || {})[a.id] || 0, r = (V.mercado.ret || {})[a.id];
      if (v <= 0 || typeof r !== 'number' || r <= -1) continue;
      const base = v / (1 + r), k = classeDe(a);
      const c = (cls[k] = cls[k] || { g: 0, b: 0, d: 0 });
      c.g += v - base; c.b += base; c.d += base * (a.div || 0);
    }
    for (const k in cls) for (const x of ['g', 'b', 'd']) cls[k][x] = Math.round(cls[k][x]);
    V.ivAno = { ano: anoAtual(), cls };
  }

  globalThis.INVESTIR_MOTOR = { classeDe, ALVOS, acertou, CLASSE };

  MODULOS.push({
    id: 'investir',
    migrar() { if (V && V.analista && !V.analista.vida) V.analista.vida = { acertos: 0, total: 0 }; },
    init() {
      // entrega ao sorteio do humor os números que o analista já espiou
      if (typeof sorteiaHumor !== 'function') return;
      const sh = sorteiaHumor;
      sorteiaHumor = function () {
        const fila = V && V.analista && Array.isArray(V.analista.u) ? V.analista.u.slice() : null;
        if (!fila) return sh.apply(this, arguments);
        V.analista.u = null;
        const mr = Math.random;
        Math.random = () => (fila.length ? fila.shift() : mr());
        try { return sh.apply(this, arguments); } finally { Math.random = mr; }
      };
    },
    ano() {
      if (!V || !V.mercado) return;
      try { rendimentoDoAno(); } catch (_) { /* segue */ }
      const A = estado();
      conferir(A);
      gerar(A);
    },
  });
})();
