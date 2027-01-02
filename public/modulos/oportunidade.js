// =====================================================================
//  Módulo: A Oportunidade da Década (R8)
//  Uma vez por década (dos 25 aos 74), num ano sorteado da década, aparece
//  uma aposta financeira única: o terreno onde vai passar o metrô, a startup
//  do colega, o imóvel em leilão, comprar parte da empresa onde você
//  trabalha... Três escolhas: apostar tudo o que foi pedido, apostar a
//  metade ou passar. O desfecho sai de 2 a 7 anos depois, sorteado na hora
//  (valor esperado de cada aposta entre −10% e +30%: nenhuma opção domina).
//  Quem passou também fica sabendo o que teria acontecido.
//  Enquanto espera, o valor aplicado conta no patrimônio (pelo custo).
//  Balanço: o dinheiro que entra e volta (até o valor aplicado) é 'aposta'
//  (troca de forma, fora de ganhos e gastos); o lucro é 'oportunidade'.
//  Ritmo: usa a cota de decisões do back-B e espera um ano livre.
//  Estado em V.oport = { alvo:{decada:idade}, feitas:{decada:1}, ativa, hist:[] }.
//  API (globalThis.OPORTUNIDADE):
//    estado() → { ativa: { id, ic, nome, valor, idade, prazo, cenarios:[{ p, mult, txt }], ev } | null,
//                 hist:[{ idade, id, nome, escolha, valor, mult, resultado }], proxima: idade|null }
//    CATALOGO
// =====================================================================
'use strict';
(function () {
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const com = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const decisao = (m) => !!m && (m.opcoes || []).filter((o) => !o.off).length >= 2;
  const cota = () => { const c = globalThis.__bbCota || (globalThis.__bbCota = {}); if (c.idade !== V.idade || c.v !== V) { c.idade = V.idade; c.v = V; c.n = 0; } return c; };
  const livre = () => !fila.some(decisao) && cota().n === 0;
  const arred = (x) => Math.round(x / 1000) * 1000;
  const pctTxt = (m) => `${m >= 1 ? '+' : ''}${Math.round((m - 1) * 100)}%`;

  // cenarios: [chance, multiplicador, texto do desfecho]
  const CATALOGO = [
    { id: 'metro', ic: '🚇', nome: 'O terreno do metrô', prazo: [4, 7],
      texto: () => 'Um corretor conta, baixinho, que a nova linha do metrô vai passar por um terreno baldio no fim da cidade. Ninguém confirma. O dono quer vender rápido.',
      cenarios: [[0.45, 0.5, 'A linha mudou de traçado. O terreno continua baldio e ninguém quer comprar.'], [0.4, 1.5, 'A estação saiu a duas quadras. O terreno valorizou bem.'], [0.15, 2.6, 'A estação saiu NA esquina. Uma construtora pagou uma fortuna pelo terreno.']] },
    { id: 'startup', ic: '🚀', nome: 'A startup do colega', prazo: [3, 6],
      texto: () => 'Um colega dos tempos de escola largou tudo para montar um aplicativo e procura sócios-anjo. O protótipo trava, mas ele tem brilho nos olhos.',
      cenarios: [[0.6, 0, 'O aplicativo não decolou. A startup fechou e sobrou só a camiseta com o logo.'], [0.28, 1.6, 'A startup foi comprada por uma empresa maior. Lucro modesto, mas lucro.'], [0.12, 6, 'O aplicativo virou febre nacional. Sua participação vale uma fortuna.']] },
    { id: 'leilao', ic: '🏚️', nome: 'O imóvel do leilão', prazo: [2, 4],
      texto: () => 'Um imóvel retomado pelo banco vai a leilão por bem menos que o preço de mercado. Tem inquilino dentro e uma goteira suspeita.',
      cenarios: [[0.2, 0.7, 'O inquilino não saía, a reforma foi cara e a revenda decepcionou.'], [0.6, 1.2, 'Reforma rápida, revenda tranquila. Um bom negócio.'], [0.2, 1.5, 'O bairro valorizou e a revenda saiu muito acima do esperado.']] },
    { id: 'empresa', ic: '🏭', nome: 'Um pedaço da empresa onde você trabalha', prazo: [4, 7],
      pode: () => V.trab && !V.trab.publico,
      texto: () => `Os donos de ${(typeof empregoPorId === 'function' && V.trab && empregoPorId(V.trab.id) ? empregoPorId(V.trab.id).nome : 'sua empresa')} vão vender uma parte para os funcionários. Quem conhece a empresa por dentro sabe dos riscos... e das chances.`,
      cenarios: [[0.35, 0.3, 'A empresa entrou em recuperação judicial. As ações viraram quase pó.'], [0.45, 1.3, 'A empresa cresceu devagar e pagou bem a sua parte.'], [0.2, 2.5, 'Um fundo comprou a empresa inteira e pagou caro a parte dos funcionários.']] },
    { id: 'vinhedo', ic: '🍇', nome: 'O vinhedo na serra', prazo: [4, 7],
      texto: () => 'Um casal simpático quer sócios para plantar uvas numa serra onde ninguém nunca fez vinho. Eles juram que o clima é igual ao da Europa.',
      cenarios: [[0.5, 0.6, 'Geada três anos seguidos. O vinho ficou com gosto de vinagre.'], [0.35, 1.3, 'O vinho ficou bom e virou o queridinho dos restaurantes da região.'], [0.15, 2.2, 'O vinho ganhou um prêmio internacional. Fila na porta da vinícola.']] },
    { id: 'minerio', ic: '⛏️', nome: 'O minério no sítio do tio', prazo: [3, 6],
      texto: () => 'Um geólogo achou sinais de um minério raro no sítio de um tio distante. Falta dinheiro para a pesquisa e a licença.',
      cenarios: [[0.5, 0.2, 'A jazida era pequena demais. A licença custou mais que o minério.'], [0.35, 1.5, 'Uma mineradora comprou os direitos de pesquisa.'], [0.15, 3, 'A jazida era enorme. O tio virou celebridade na cidade e você, sócio(a) rico(a).']] },
  ];
  const ev = (c) => c.cenarios.reduce((s, [p, m]) => s + p * m, 0);

  const novo = () => ({ alvo: {}, feitas: {}, ativa: null, hist: [] });
  function O() {
    if (!V) return null;
    if (!V.oport || typeof V.oport !== 'object') V.oport = novo();
    const o = V.oport;
    if (!o.alvo || typeof o.alvo !== 'object') o.alvo = {};
    if (!o.feitas || typeof o.feitas !== 'object') o.feitas = {};
    if (!Array.isArray(o.hist)) o.hist = [];
    return o;
  }

  function oferecer(d) {
    const o = O();
    const usadas = new Set(o.hist.map((h) => h.id));
    const ops = CATALOGO.filter((c) => !usadas.has(c.id) && (!c.pode || c.pode()));
    const c = ops.length ? pick(ops) : pick(CATALOGO.filter((x) => !x.pode || x.pode()));
    const valor = arred(Math.max(10000, Math.min(2000000, V.dinheiro * 0.4)));
    const meia = arred(valor / 2);
    o.feitas[d] = 1;
    const apostar = (v, escolha) => {
      com('aposta', () => din(-v));
      o.ativa = { id: c.id, valor: v, idade: V.idade, prazo: V.idade + R(c.prazo[0], c.prazo[1]), escolha };
      return `${c.ic} Você entrou com ${fmt(v)} em "${c.nome.toLowerCase()}". Agora é esperar.`;
    };
    cota().n++;
    fila.push({
      titulo: `🎯 ${c.nome}`, capitulo: 'A Oportunidade da Década', classe: 'capitulo', oportunidade: { id: c.id, valor, ev: Math.round((ev(c) - 1) * 100) },
      texto: `${c.texto()} Pedem ${fmt(valor)}. O resultado só sai daqui a alguns anos. Pode dar muito certo... ou virar pó.`,
      opcoes: [
        { t: `🎯 Apostar ${fmtCurto(valor)}`, off: V.dinheiro < valor, f: () => apostar(valor, 'tudo') },
        { t: `🤏 Entrar com metade (${fmtCurto(meia)})`, off: V.dinheiro < meia, f: () => apostar(meia, 'metade') },
        { t: '🙅 Passar', f: () => { o.ativa = { id: c.id, valor, idade: V.idade, prazo: V.idade + R(c.prazo[0], c.prazo[1]), escolha: 'passou' }; return 'Você agradeceu e passou. Dinheiro no bolso, dúvida na cabeça.'; } },
      ],
    });
  }

  function desfecho() {
    const o = O(), a = o.ativa;
    if (!a || V.idade < a.prazo) return;
    const c = CATALOGO.find((x) => x.id === a.id);
    o.ativa = null;
    if (!c) return;
    let r = Math.random(), k = 0;
    while (k < c.cenarios.length - 1 && r >= c.cenarios[k][0]) { r -= c.cenarios[k][0]; k++; }
    const [, mult, txt] = c.cenarios[k];
    const res = Math.round(a.valor * mult);
    o.hist.push({ idade: V.idade, id: c.id, nome: c.nome, escolha: a.escolha, valor: a.valor, mult, resultado: a.escolha === 'passou' ? 0 : res });
    if (o.hist.length > 10) o.hist.shift();
    let t;
    if (a.escolha === 'passou') {
      t = `${c.ic} ${c.nome}: ${txt} Você tinha passado. ${mult > 1 ? `Se tivesse entrado com ${fmt(a.valor)}, teria ${fmt(res)}.` : `Se tivesse entrado, teria perdido ${fmt(a.valor - res)}. Ufa.`}`;
      add(t, mult > 1 ? 'bad' : 'good');
      if (mult >= 2) reg({ icone: c.ic, texto: `Passou a chance de ouro: ${c.nome.toLowerCase()} (${pctTxt(mult)}).`, peso: 2, tipo: 'oportunidade' });
      return;
    }
    // devolve até o valor aplicado como troca de forma; o lucro é ganho de verdade
    const principal = Math.min(res, a.valor), lucro = res - principal;
    if (principal) com('aposta', () => din(principal));
    if (lucro) com('oportunidade', () => din(lucro));
    t = `${c.ic} ${c.nome}: ${txt} Os seus ${fmt(a.valor)} viraram ${fmt(res)} (${pctTxt(mult)}).`;
    add(t, mult >= 1 ? 'good' : 'bad');
    mod({ feliz: mult >= 2 ? 10 : mult >= 1 ? 4 : -8 });
    reg({ icone: c.ic, texto: mult >= 1 ? `Acertou a oportunidade da década: ${c.nome.toLowerCase()} (${pctTxt(mult)}).` : `Perdeu na oportunidade da década: ${c.nome.toLowerCase()} (${pctTxt(mult)}).`, peso: mult >= 2 ? 4 : mult >= 1 ? 2 : 2, tipo: 'oportunidade' });
    fila.push({ titulo: `${c.ic} ${mult >= 1 ? 'A aposta deu certo' : 'A aposta não deu certo'}`, texto: t, classe: 'carta', opcoes: [{ t: 'OK', f: () => '' }] });
  }

  function anoOport() {
    if (!V || V.morto || V.idade < 25) return;
    try { desfecho(); } catch (e) { console.error('oport.desfecho', e); }
    if (V.idade > 74 || (globalThis.estaPreso && estaPreso())) return;
    const o = O(), d = Math.floor(V.idade / 10);
    if (o.feitas[d] || o.ativa) return;
    if (o.alvo[d] === undefined) o.alvo[d] = Math.max(25, d * 10 + R(0, 7));
    if (V.idade < o.alvo[d] || V.dinheiro < 15000 || !livre()) return;
    oferecer(d);
  }

  globalThis.OPORTUNIDADE = {
    CATALOGO,
    estado() {
      const o = V && O();
      if (!o) return null;
      const a = o.ativa, c = a && CATALOGO.find((x) => x.id === a.id);
      const d = V ? Math.floor(V.idade / 10) : 0;
      return {
        ativa: a && c ? { id: c.id, ic: c.ic, nome: c.nome, valor: a.valor, idade: a.idade, prazo: a.prazo, escolha: a.escolha, ev: Math.round((ev(c) - 1) * 100), cenarios: c.cenarios.map(([p, m, t]) => ({ p, mult: m, txt: t })) } : null,
        hist: o.hist.map((h) => ({ ...h })),
        proxima: o.feitas[d] ? null : o.alvo[d] !== undefined ? o.alvo[d] : null,
      };
    },
  };

  MODULOS.push({
    id: 'oportunidade',
    init() {
      if (globalThis.BALANCO) {
        if (BALANCO.CATS) { BALANCO.CATS.aposta = { ic: '🎯', nome: 'Oportunidade da década (aplicado e devolvido)' }; BALANCO.CATS.oportunidade = { ic: '🎯', nome: 'Lucro da oportunidade da década' }; }
        if (BALANCO.TRANSF && BALANCO.TRANSF.add) BALANCO.TRANSF.add('aposta');
      }
    },
    migrar() { if (V) O(); },
    nascer() { if (V) V.oport = novo(); },
    herdar() { if (V) V.oport = novo(); },
    ano: anoOport,
    // a aposta em andamento conta no patrimônio pelo valor aplicado
    patrimonio() { const a = V && V.oport && V.oport.ativa; return a && a.escolha !== 'passou' ? a.valor : 0; },
  });
})();
