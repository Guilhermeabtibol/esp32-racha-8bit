// =====================================================================
//  Módulo: Pirâmide e golpes sofisticados (R3)
//  • Pirâmide: durante uma "febre" do MUNDO (mundo.js), um amigo ou
//    parente convida para um "clube de investimento" que promete 5% ao mês.
//    Dilema: entrar como investidor (vítima), entrar e recrutar (lucro e
//    karma −, processo por estelionato anos depois), denunciar (karma +,
//    momento) ou recusar. O clube paga "rendimentos" por 1 a 3 anos, dá um
//    sinal de que vai quebrar (pista: sacar ou ficar) e desaba.
//    Desfechos: saiu a tempo com parte do dinheiro · perdeu tudo · a justiça
//    devolveu uma parte · (recrutador) processo, vítimas na porta ou escapou ·
//    (denunciante) a polícia fechou o clube e o amigo agradece (ou não).
//  • Variantes, uma vez por vida cada: falso leilão, falso consórcio e
//    bilhete premiado (a partir dos 60), cada uma com 3 ou mais desfechos.
//  Ritmo: no máximo uma decisão do back-B por ano (cota compartilhada) e
//  nada quando outro módulo já pôs uma decisão na fila.
//  Estado em V.golpes = { vistos:{}, feitos:{}, ativo: null|{...}, hist:[] }.
//  API (globalThis.GOLPES): estado() → { ativo: { clube, modo, aporte, recebido, pessoa } | null, hist:[{ idade, tipo, desfecho, saldo }] }
//  Balanço: tudo na categoria 'golpes'.
// =====================================================================
'use strict';
(function () {
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const com = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const dg = (x) => com('golpes', () => din(x));
  const decisao = (m) => !!m && (m.opcoes || []).filter((o) => !o.off).length >= 2;
  const cota = () => { const c = globalThis.__bbCota || (globalThis.__bbCota = {}); if (c.idade !== V.idade || c.v !== V) { c.idade = V.idade; c.v = V; c.n = 0; } return c; };
  const livre = () => !fila.some(decisao) && cota().n === 0;
  const preso = () => !!(globalThis.estaPreso && estaPreso());
  const gp = (p, m, f) => (p && p.sexo === 'F' ? f : m);
  // "de" + "o Estouro..." = "do Estouro..."; "em" + "a Crise..." = "na Crise..."
  const contrai = (prep, s) => {
    const m = /^(o|a|os|as) (.*)$/i.exec(String(s));
    if (!m) return `${prep} ${s}`;
    const t = { de: { o: 'do', a: 'da', os: 'dos', as: 'das' }, em: { o: 'no', a: 'na', os: 'nos', as: 'nas' } };
    return `${t[prep][m[1].toLowerCase()]} ${m[2]}`;
  };
  const arred = (x) => Math.round(x / 1000) * 1000;

  const novo = () => ({ vistos: {}, feitos: {}, ativo: null, hist: [] });
  function G() {
    if (!V) return null;
    if (!V.golpes || typeof V.golpes !== 'object') V.golpes = novo();
    const s = V.golpes;
    if (!s.vistos || typeof s.vistos !== 'object') s.vistos = {};
    if (!s.feitos || typeof s.feitos !== 'object') s.feitos = {};
    if (!Array.isArray(s.hist)) s.hist = [];
    return s;
  }
  function fim(tipo, desfecho, saldo) {
    const s = G();
    s.hist.push({ idade: V.idade, tipo, desfecho, saldo: Math.round(saldo || 0) });
    if (s.hist.length > 12) s.hist.shift();
  }
  const pessoaPorId = (id) => V.pessoas.find((p) => p.id === id) || null;
  function convidante() {
    const ops = V.pessoas.filter((p) => p.vivo && ['amigo', 'irmao'].includes(p.tipo) && p.idade >= 18);
    if (ops.length && P(0.75)) return pick(ops);
    return novaPessoa('amigo', { idadeBase: V.idade, rel: R(50, 75) });
  }

  // =====================================================================
  //  PIRÂMIDE
  // =====================================================================
  const CLUBES = ['Clube Lua Cheia', 'Clube Capivara de Ouro', 'Clube Prosperar Juntos', 'Grupo Ipê Dourado', 'Grupo Maré Alta', 'Clube do Rendimento Certo'];

  function convitePiramide(febre) {
    const s = G();
    const p = convidante();
    const clube = pick(CLUBES);
    const X = arred(Math.max(3000, Math.min(V.dinheiro * 0.3, 80000)));
    const base = { clube, febre, pessoa: p.id, nome: p.nome, aporte: X, idade: V.idade, recebido: 0, comissao: 0, sinal: V.idade + R(1, 3), colapso: 0, pista: false };
    base.colapso = base.sinal + 1;
    const entrar = (modo) => {
      dg(-X);
      s.ativo = { ...base, modo };
      p.rel = clamp(p.rel + 5);
      if (modo === 'recrutar') {
        if (typeof karma === 'function') karma(-12);
        const c = arred(X * R(40, 90) / 100);
        dg(c); s.ativo.comissao += c;
        return `Você entrou com ${fmt(X)} e já trouxe três primos e a vizinha. Comissão de ${fmt(c)} na primeira semana. O ${clube} te chama de "diamante".`;
      }
      return `Você entrou com ${fmt(X)} no ${clube}. ${p.nome} te mandou um áudio de 4 minutos comemorando.`;
    };
    cota().n++;
    fila.push({
      titulo: '🔺 Clube de investimento', classe: 'capitulo', capitulo: `Em plena febre ${contrai('de', febre)}`,
      texto: `${p.nome}, ${gp(p, 'seu', 'sua')} ${typeof rotulo === 'function' ? rotulo(p).toLowerCase() : 'conhecido(a)'}, chama você para o ${clube}: "Rende 5% ao mês, garantido! É tudo ${contrai('em', febre)}. E se você trouxer mais gente, ganha comissão." O mínimo é ${fmt(X)}.`,
      opcoes: [
        { t: `💰 Entrar com ${fmtCurto(X)}`, off: V.dinheiro < X, f: () => entrar('vitima') },
        { t: '🔺 Entrar e recrutar a família', ruim: true, off: V.dinheiro < X, f: () => entrar('recrutar') },
        { t: '🚨 Denunciar à polícia', f: () => {
          if (typeof karma === 'function') karma(8);
          p.rel = clamp(p.rel - 15);
          s.ativo = { ...base, modo: 'denunciou', aporte: 0 };
          reg({ icone: '🚨', texto: `Denunciou a pirâmide do ${clube}, mesmo com ${p.nome} dentro.`, peso: 2, tipo: 'golpe' });
          return `Você juntou os prints e foi à delegacia. ${p.nome} ficou sem falar com você.`;
        } },
        { t: '🙅 Recusar', f: () => { s.ativo = { ...base, modo: 'recusou', aporte: 0 }; return `"Se é bom demais, é golpe", você respondeu. ${p.nome} revirou os olhos.`; } },
      ],
    });
  }

  function anoPiramide() {
    const s = G(), a = s.ativo;
    if (!a) return false;
    const p = pessoaPorId(a.pessoa);
    const nome = p ? p.nome : a.nome;
    // quem está de fora só acompanha o fim
    if (a.modo === 'recusou' || a.modo === 'denunciou') {
      if (V.idade < a.colapso) return false;
      s.ativo = null;
      if (a.modo === 'denunciou') {
        const grato = P(0.5);
        if (p && grato) p.rel = clamp(p.rel + 25);
        reg({ icone: '🚔', texto: `A polícia fechou o ${a.clube}, que você denunciou.`, peso: 3, tipo: 'golpe' });
        fim('piramide', 'denunciou', 0);
        add(`🚔 A polícia fechou o ${a.clube} com base na sua denúncia. ${grato ? `${nome} recuperou uma parte do dinheiro e veio te agradecer.` : `${nome} perdeu tudo e ainda culpa você.`}`, 'good');
      } else {
        fim('piramide', 'recusou', 0);
        add(`📰 O ${a.clube} quebrou e deixou milhares de pessoas no prejuízo. ${nome} perdeu tudo. Você só pensou: "ainda bem".`, 'dim');
      }
      return false;
    }
    // rendimentos e comissões enquanto o clube "funciona"
    if (V.idade < a.colapso) {
      const r = arred(a.aporte * R(15, 30) / 100);
      let t = `🔺 ${a.clube}: "rendimentos" de ${fmt(r)}`;
      dg(r); a.recebido += r;
      if (a.modo === 'recrutar') { const c = arred(a.aporte * R(30, 70) / 100); dg(c); a.comissao += c; t += ` e comissões de ${fmt(c)}`; }
      add(`${t}.`, 'money');
      // a pista: o clube atrasa e pede paciência
      if (V.idade >= a.sinal && !a.pista) {
        if (!livre()) { a.sinal++; a.colapso++; return false; }
        a.pista = true; cota().n++;
        fila.push({ titulo: '⏳ Pagamento atrasado', texto: `O ${a.clube} atrasou o pagamento pela primeira vez. No grupo, o fundador manda: "É só uma instabilidade do sistema, quem sair agora perde o bônus!". ${nome} jura que está tudo bem.`,
          opcoes: [
            { t: '💸 Pedir o saque de tudo', f: () => {
              s.ativo = null;
              if (P(0.5)) { const v = arred(a.aporte * R(50, 90) / 100); dg(v); fim('piramide', 'saiu a tempo', a.recebido + a.comissao + v - a.aporte); reg({ icone: '💸', texto: `Saiu do ${a.clube} um mês antes de ele quebrar.`, peso: 2, tipo: 'golpe' }); return `O saque caiu: ${fmt(v)}. Três semanas depois, o ${a.clube} sumiu do mapa.${a.modo === 'recrutar' ? recrutadorDepois(a, true) : ''}`; }
              fim('piramide', 'saque bloqueado', a.recebido + a.comissao - a.aporte);
              return `"Saque em análise." Nunca saiu da análise. O ${a.clube} fechou as portas com o seu dinheiro dentro.${a.modo === 'recrutar' ? recrutadorDepois(a, false) : ''}`;
            } },
            { t: '🤞 Ficar e esperar', ruim: true, f: () => 'Você decidiu confiar. Afinal, até agora tinha pago certinho.' },
          ] });
      }
      return false;
    }
    // o colapso
    s.ativo = null;
    const saldo = a.recebido + a.comissao - a.aporte;
    mod({ feliz: -10 });
    if (p) p.rel = clamp(p.rel - 10);
    let t = `💥 O ${a.clube} quebrou. O fundador sumiu com o dinheiro de milhares de pessoas, inclusive os seus ${fmt(a.aporte)}.`;
    if (a.modo === 'recrutar') t += recrutadorDepois(a, false);
    else if (P(0.35)) {
      const v = arred(a.aporte * R(10, 35) / 100);
      a.devolver = V.idade + R(2, 4);
      s.justica = { idade: a.devolver, valor: v, clube: a.clube };
      t += ' Um grupo de vítimas entrou na justiça. Talvez algo volte.';
    }
    fim('piramide', a.modo === 'recrutar' ? 'recrutou' : 'perdeu tudo', saldo);
    reg({ icone: '💥', texto: `Perdeu dinheiro na pirâmide do ${a.clube}.`, peso: 2, tipo: 'golpe' });
    add(t, 'bad');
    return false;
  }
  // o que acontece com quem recrutou (chamado no saque ou no colapso)
  function recrutadorDepois(a) {
    const s = G();
    s.processo = { idade: V.idade + R(0, 3), comissao: a.comissao, clube: a.clube };
    return ' E as pessoas que você trouxe lembram muito bem de quem as convidou.';
  }
  function anoConsequencias() {
    const s = G();
    if (s.justica && V.idade >= s.justica.idade) {
      const j = s.justica; s.justica = null;
      dg(j.valor); fim('piramide', 'justiça devolveu', j.valor);
      add(`⚖️ Anos depois, a justiça devolveu ${fmt(j.valor)} às vítimas do ${j.clube}. Pouco, mas veio.`, 'good');
    }
    if (s.processo && V.idade >= s.processo.idade && !preso()) {
      const pr = s.processo; s.processo = null;
      const politico = !!(V.soc && V.soc.pol && V.soc.pol.cargo);
      if (P(0.55) && globalThis.__soc && __soc.flagrante) {
        if (politico) { V.fama = clamp((V.fama || 0) - 15); add(`🏛️ A CPI das Pirâmides chamou você para depor sobre o ${pr.clube}. As câmeras adoraram.`, 'bad'); }
        add(`🚔 A polícia chegou à sua porta: você é investigado(a) como recrutador(a) do ${pr.clube}.`, 'bad');
        reg({ icone: '🚔', texto: `Foi processado(a) por recrutar para a pirâmide do ${pr.clube}.`, peso: 3, tipo: 'golpe' });
        fim('piramide', 'processo', 0);
        __soc.flagrante('golpe', 3);
      } else if (P(0.5)) {
        const v = arred(pr.comissao * 0.5);
        dg(-Math.min(v, Math.max(0, V.dinheiro))); mod({ feliz: -6 });
        V.pessoas.filter((p) => p.vivo && ['irmao', 'amigo'].includes(p.tipo)).slice(0, 3).forEach((p) => (p.rel = clamp(p.rel - 15)));
        fim('piramide', 'vítimas na porta', -v);
        add(`😡 As vítimas que você recrutou para o ${pr.clube} bateram à sua porta. Você devolveu ${fmt(v)} para não ir parar na delegacia.`, 'bad');
      } else {
        fim('piramide', 'escapou', 0);
        add(`🤫 O caso do ${pr.clube} esfriou e ninguém veio atrás de você. A consciência é outra história.`, 'dim');
      }
    }
  }

  // =====================================================================
  //  VARIANTES (uma vez por vida cada)
  // =====================================================================
  const VARIANTES = [
    { id: 'leilao', pode: () => V.idade >= 25 && V.dinheiro >= 20000, run() {
      const car = pick(['uma caminhonete seminova', 'um SUV de 2 anos', 'um apartamento retomado pelo banco']);
      const imovel = car.includes('apartamento');
      const val = imovel ? arred(R(300, 600) * 1000) : arred(R(90, 180) * 1000);
      const lance = arred(Math.min(V.dinheiro * 0.6, val * 0.38));
      return { titulo: '🔨 Leilão imperdível', texto: `Um site de leilão oferece ${car} de ${fmt(val)} por ${fmt(lance)}. O pagamento é por boleto, antecipado, "para garantir o lote".`,
        opcoes: [
          { t: `Pagar o boleto (${fmtCurto(lance)})`, ruim: true, off: V.dinheiro < lance, f: () => {
            dg(-lance);
            const r = Math.random();
            if (r < 0.1) { if (!imovel) { V.bens.push({ tipo: 'veiculo', id: 'popular', nome: car.replace(/^um[a]? /, ''), compra: val, anos: 1 }); } else dg(val); fim('leilao', 'era verdade', val - lance); return `Para a surpresa de todo mundo, o leilão era real! Você ${imovel ? 'revendeu o apartamento na hora por ' + fmt(val) : 'buscou ' + car + ' no pátio'}.`; }
            if (r < 0.35) { const v = arred(lance * 0.4); dg(v); fim('leilao', 'banco devolveu parte', v - lance); return `O site sumiu. O banco contestou o boleto e devolveu ${fmt(v)}. O resto virou lição.`; }
            fim('leilao', 'perdeu tudo', -lance); mod({ feliz: -8 }); return `O site saiu do ar no dia seguinte. ${fmt(lance)} evaporaram.`;
          } },
          { t: '🔎 Pesquisar o site antes', f: () => { mod({ intel: 1 }); fim('leilao', 'desconfiou', 0); return P(0.85) ? 'O site tinha 3 dias de vida e CNPJ de uma padaria. Era golpe.' : 'Tudo parecia certo, mas quando você voltou o lote já tinha sido vendido. Talvez fosse real.'; } },
          { t: '🚨 Denunciar o site', f: () => { if (typeof karma === 'function') karma(4); fim('leilao', 'denunciou', 0); return 'Você denunciou o anúncio. Uma semana depois, a polícia prendeu a quadrilha do falso leilão.'; } },
        ] };
    } },
    { id: 'consorcio', pode: () => V.idade >= 20 && V.idade <= 70 && V.dinheiro >= 8000, run() {
      const ent = arred(R(5, 15) * 1000);
      return { titulo: '📑 Consórcio contemplado', texto: `Um vendedor simpático garante: "Pague a entrada de ${fmt(ent)} e você é contemplado(a) no mês que vem. Carta de crédito de R$ 120 mil!"`,
        opcoes: [
          { t: `Pagar a entrada (${fmtCurto(ent)})`, ruim: true, off: V.dinheiro < ent, f: () => {
            dg(-ent);
            const r = Math.random();
            if (r < 0.5) { fim('consorcio', 'perdeu tudo', -ent); mod({ feliz: -6 }); return 'O vendedor parou de responder. A "administradora" não existe.'; }
            if (r < 0.85) { const v = arred(ent * 0.6); dg(v); fim('consorcio', 'procon devolveu parte', v - ent); return `Nada de contemplação. Depois de meses brigando no Procon, você recuperou ${fmt(v)}.`; }
            dg(ent); fim('consorcio', 'era lento, mas real', 0); return 'O consórcio existia, mas a "contemplação garantida" era mentira. Você desistiu e, anos depois, recebeu a entrada de volta.';
          } },
          { t: 'Pedir o contrato para ler', f: () => { fim('consorcio', 'leu o contrato', 0); return 'No contrato, nenhuma palavra sobre "contemplação garantida". O vendedor sumiu do WhatsApp.'; } },
          { t: 'Recusar', f: () => 'Você disse que ia pensar. Nunca mais pensou.' },
        ] };
    } },
    { id: 'bilhete', pode: () => V.idade >= 60 && V.dinheiro >= 5000, run() {
      const x = arred(Math.min(V.dinheiro * 0.5, R(5, 40) * 1000));
      return { titulo: '🎟️ Bilhete premiado', texto: `Na porta do banco, um senhor aflito mostra um bilhete de loteria "premiado" de R$ 2 milhões. Ele não pode sacar e vende por ${fmt(x)}. Outro homem, "por acaso", confirma que o bilhete é bom.`,
        opcoes: [
          { t: `Comprar o bilhete (${fmtCurto(x)})`, ruim: true, off: V.dinheiro < x, f: () => {
            dg(-x);
            const r = Math.random();
            if (r < 0.6) { fim('bilhete', 'perdeu tudo', -x); mod({ feliz: -10 }); return `O bilhete era de um concurso de 2011. Os dois homens já tinham sumido com ${fmt(x)}.`; }
            if (r < 0.85) { const v = arred(x / 2); dg(v); fim('bilhete', 'o gerente barrou metade', -v); return `O gerente desconfiou e segurou a segunda transferência. Você perdeu ${fmt(v)}, não ${fmt(x)}.`; }
            dg(x); fim('bilhete', 'polícia recuperou', 0); return 'A polícia estava de olho na dupla e prendeu os dois na esquina. O dinheiro voltou inteiro.';
          } },
          { t: 'Recusar', f: () => { fim('bilhete', 'recusou', 0); return 'Você disse "não, obrigado(a)" e segurou firme a bolsa.'; } },
          { t: '🚓 Chamar a polícia', f: () => { if (typeof karma === 'function') karma(5); if (P(0.5)) { reg({ icone: '🚓', texto: 'Ajudou a prender a dupla do bilhete premiado.', peso: 2, tipo: 'golpe' }); fim('bilhete', 'prendeu os golpistas', 0); return 'A viatura chegou rápido e levou os dois. O delegado te chamou de "cidadão(ã) exemplar".'; } fim('bilhete', 'fugiram', 0); return 'Quando a viatura chegou, os dois já tinham sumido.'; } },
        ] };
    } },
  ];

  function anoGolpes() {
    if (!V || V.morto || V.idade < 18) return;
    const s = G();
    anoConsequencias();
    anoPiramide();
    if (preso() || !livre()) return;
    // pirâmide: uma por febre, enquanto a febre durar
    const ano = globalThis.MUNDO && MUNDO.ano ? MUNDO.ano() : null;
    if (ano && ano.febre && !s.ativo && !s.vistos[ano.febre] && V.idade >= 20 && V.dinheiro >= 5000 && P(0.5)) {
      s.vistos[ano.febre] = V.idade;
      return convitePiramide(ano.febre);
    }
    // variantes, raras
    const ok = VARIANTES.filter((v) => !s.feitos[v.id] && v.pode());
    if (ok.length && P(0.025 * ok.length)) {
      const v = pick(ok);
      s.feitos[v.id] = V.idade;
      cota().n++;
      fila.push(v.run());
    }
  }

  globalThis.GOLPES = {
    estado() {
      const s = V && G();
      if (!s) return null;
      const a = s.ativo;
      return { ativo: a ? { clube: a.clube, modo: a.modo, aporte: a.aporte, recebido: a.recebido + a.comissao, pessoa: a.nome } : null, hist: s.hist.map((h) => ({ ...h })) };
    },
  };

  MODULOS.push({
    id: 'golpes',
    init() { if (globalThis.BALANCO && BALANCO.CATS) BALANCO.CATS.golpes = { ic: '🔺', nome: 'Golpes e pirâmides' }; },
    migrar() { if (V) G(); },
    nascer() { if (V) V.golpes = novo(); },
    herdar() { if (V) V.golpes = novo(); },
    ano() { try { anoGolpes(); } catch (e) { console.error('golpes', e); } },
  });
})();
