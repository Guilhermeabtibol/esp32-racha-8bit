// =====================================================================
//  Módulo: A Obra da Vida (fase 4 · R1)
//  Quem ficou rico pode financiar um megaprojeto de vários anos: hospital,
//  escola, estádio, biblioteca ou fundação. A obra cobra parcelas anuais
//  (categoria 'obra' do balanço), passa por marcos, pode atrasar e sofrer
//  desvio (modal com escolha) e termina numa cena de inauguração, em que o
//  jogador escolhe o nome. A obra pronta fica NA CIDADE (S.obras[cidade]) e
//  aparece nas vidas futuras na mesma cidade (nasceu no hospital, estudou na
//  escola, jogo no estádio, livro na biblioteca, bolsa da fundação).
//  Obra em andamento passa para o herdeiro. No Modo Deus a obra não fica na cidade.
//  Estado em V.obras = { lista: [obra], ofertou, vistas: {} }.
//    obra = { uid, tipo, nome, custo, pago, anos, feito, inicio, estado: 'obra'|'parada'|'pronta'|'abandonada', parada, desvio, atrasos, marcos }
//  Expõe globalThis.OBRAS = { lista(), iniciar(tipo), tipos(), cidade(nomeCidade?) }.
//    lista() → [{ uid, tipo, ic, nome, estado, inaugurada, custo, pago, parcela, anos (faltam), anosTotal, feito, pct, marco, fase, atrasos, ano, cidade, quem }]
//    tipos() → [{ id, ic, nome, custo, anos, parcela, pode, falta }]
//    cidade() → [{ tipo, ic, nome, quem, fam, ano }] obras prontas na cidade atual (de todas as vidas)
//  S.obras[cidade] = [{ tipo, nome, quem, fam, ano }] (no máximo 12 por cidade)
//    iniciar(tipo) abre o modal de confirmação (devolve '' ou o motivo de não poder)
// =====================================================================
'use strict';
(function () {
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const com = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const O = () => (V && V.obras) || null;
  const abrir = (m) => { fila.push(m); Promise.resolve().then(() => { if (!modalAberto && fila.length) proximoModal(); }); };
  const MAX_CIDADE = 12;

  const TIPOS = {
    hospital: { ic: '🏥', nome: 'Hospital', custo: 12e6, anos: 6, fama: 8, karma: 8, marcos: ['a fundação', 'a estrutura', 'as alas e os equipamentos'] },
    escola: { ic: '🏫', nome: 'Escola', custo: 3e6, anos: 4, fama: 5, karma: 7, marcos: ['a fundação', 'as salas de aula', 'a quadra e a biblioteca'] },
    estadio: { ic: '🏟️', nome: 'Estádio', custo: 25e6, anos: 7, fama: 12, karma: 3, marcos: ['a terraplanagem', 'as arquibancadas', 'o gramado e a cobertura'] },
    biblioteca: { ic: '📚', nome: 'Biblioteca', custo: 1.5e6, anos: 3, fama: 3, karma: 6, marcos: ['a fundação', 'as estantes', 'o acervo'] },
    fundacao: { ic: '🕊️', nome: 'Fundação', custo: 5e6, anos: 5, fama: 5, karma: 10, marcos: ['o estatuto', 'o fundo', 'os primeiros bolsistas'] },
  };
  // artigo: hospital e estádio são 'o'; escola, biblioteca e fundação, 'a'
  const FEM = { escola: 1, biblioteca: 1, fundacao: 1 };
  const A = (tipo) => (FEM[tipo] ? 'a' : 'o');
  const DO = (tipo) => 'd' + A(tipo);
  const NOMES_PREFIXO = { hospital: 'Hospital', escola: 'Escola', estadio: 'Estádio', biblioteca: 'Biblioteca', fundacao: 'Fundação' };

  const novo = () => ({ lista: [], ofertou: false, vistas: {}, seq: 0 });
  function migrar() {
    if (!V) return;
    if (!V.obras || typeof V.obras !== 'object' || Array.isArray(V.obras)) V.obras = novo();
    V.obras = Object.assign(novo(), V.obras);
    if (!Array.isArray(V.obras.lista)) V.obras.lista = [];
    if (!V.obras.vistas || typeof V.obras.vistas !== 'object') V.obras.vistas = {};
  }
  function banco() {
    if (!S.obras || typeof S.obras !== 'object' || Array.isArray(S.obras)) S.obras = {};
    return S.obras;
  }
  const daCidade = (cid) => { const b = S && S.obras; const l = b && b[cid]; return Array.isArray(l) ? l : []; };

  const parcela = (o) => Math.round(o.custo / o.anos);
  const emAndamento = () => (O() ? O().lista.filter((o) => o.estado === 'obra' || o.estado === 'parada') : []);
  const liquido = () => V.dinheiro + (typeof totalInvest === 'function' ? totalInvest() : 0);

  function faltaPara(tipo) {
    const t = TIPOS[tipo];
    if (!t) return 'tipo desconhecido';
    if (V.idade < 25) return 'idade mínima 25';
    if (emAndamento().length) return 'já existe uma obra em andamento';
    if (O().lista.some((o) => o.tipo === tipo && o.estado === 'pronta')) return `você já ergueu ${FEM[tipo] ? 'uma' : 'um'} ${t.nome.toLowerCase()}`;
    if (liquido() < t.custo * 0.5) return `precisa de ${fmtCurto(t.custo * 0.5)} entre dinheiro e investimentos`;
    if (V.dinheiro < parcela({ custo: t.custo, anos: t.anos })) return `precisa de ${fmtCurto(parcela({ custo: t.custo, anos: t.anos }))} em dinheiro para a 1ª parcela`;
    return '';
  }

  function criar(tipo) {
    const t = TIPOS[tipo], ob = O();
    const o = { uid: ++ob.seq, tipo, nome: `${NOMES_PREFIXO[tipo]} ${V.sobrenome}`, custo: t.custo, pago: 0, anos: t.anos, feito: 0, inicio: anoAtual(),
      estado: 'obra', parada: 0, desvio: 0, atrasos: 0, marcos: 0, cidade: V.cidade };
    ob.lista.push(o);
    // a 1ª parcela sai na hora
    pagar(o);
    reg({ icone: t.ic, texto: `Lançou a pedra fundamental ${DO(tipo)} ${o.nome} em ${V.cidade}.`, peso: 3, tipo: 'obra' });
    return `${t.ic} Pedra fundamental lançada: ${o.nome}, em ${V.cidade}. Parcela de ${fmtCurto(parcela(o))} por ano durante ${o.anos} anos.`;
  }
  function pagar(o) {
    const v = Math.min(parcela(o), o.custo - o.pago);
    if (v <= 0) return true;
    if (V.dinheiro < v) return false;
    com('obra', () => din(-v));
    o.pago += v; o.feito++;
    return true;
  }

  function iniciar(tipo) {
    if (!V || !O()) return 'Sem vida em andamento.';
    const t = TIPOS[tipo];
    const f = faltaPara(tipo);
    if (f) return `Não dá para começar: ${f}.`;
    abrir({ titulo: `${t.ic} A Obra da Vida: ${t.nome.toLowerCase()}`,
      texto: `Custo total de ${fmt(t.custo)}, em ${t.anos} parcelas anuais de ${fmt(parcela({ custo: t.custo, anos: t.anos }))}. Obras atrasam, construtoras desviam e parcela sem dinheiro para a obra. Se ficar pronta, o nome fica em ${V.cidade} para sempre.`,
      opcoes: [
        { t: '🧱 Lançar a pedra fundamental', f: () => (faltaPara(tipo) ? `Não deu: ${faltaPara(tipo)}.` : criar(tipo)) },
        { t: 'Ainda não', f: () => '' },
      ] });
    return '';
  }

  // ---------- o ano da obra: 1 linha no diário no máximo
  function anoObra(o) {
    const t = TIPOS[o.tipo];
    if (o.estado === 'parada') {
      if (pagar(o)) { o.estado = 'obra'; o.parada = 0; add(`${t.ic} ${o.nome}: a obra voltou a andar.`, 'good'); return fimOuMarco(o, true); }
      o.parada++;
      if (o.parada >= 4) {
        o.estado = 'abandonada';
        mod({ feliz: -8 }); karma(-2);
        reg({ icone: '🏚️', texto: `${A(o.tipo).toUpperCase()} ${o.nome} virou esqueleto de concreto: obra abandonada.`, peso: 3, tipo: 'obra' });
        add(`🏚️ ${o.nome}: sem dinheiro há ${o.parada} anos, a obra foi abandonada. Virou esqueleto de concreto e ponto de pichação.`, 'bad');
      }
      return;
    }
    // atraso: mais um ano e mais custo
    let extra = '';
    if (o.feito >= 1 && o.feito < o.anos - 1 && P(0.12)) { o.anos++; o.custo = Math.round(o.custo * 1.08); o.atrasos++; extra = ` Atrasou: mais um ano e ${fmtCurto(o.custo * 0.08 / 1.08)} a mais.`; }
    if (!pagar(o)) {
      o.estado = 'parada'; o.parada = 1;
      add(`🚧 ${o.nome}: faltou dinheiro para a parcela de ${fmtCurto(parcela(o))}. A obra parou.`, 'bad');
      return;
    }
    // desvio: uma vez por obra, como decisão (só se não houver outra decisão na fila)
    const escolha = fila.some((m) => (m.opcoes || []).filter((x) => !x.off).length >= 2);
    if (!o.desvio && o.feito >= 2 && o.feito < o.anos && !escolha && P(0.18)) { o.desvio = 1; desvio(o); return; }
    fimOuMarco(o, false, extra);
  }
  function fimOuMarco(o, silencio, extra) {
    const t = TIPOS[o.tipo];
    if (o.pago >= o.custo || o.feito >= o.anos) return inaugurar(o);
    const alvo = Math.floor((o.feito / o.anos) * 3);   // 0..2
    if (alvo > o.marcos && alvo >= 1) { o.marcos = alvo; if (!silencio) add(`${t.ic} ${o.nome}: ${t.marcos[alvo - 1]} ${alvo === 1 ? 'ficou pronta' : 'de pé'} (${o.feito}/${o.anos}).${extra || ''}`, 'good'); return; }
    if (extra && !silencio) add(`${t.ic} ${o.nome}: parcela paga (${o.feito}/${o.anos}).${extra}`, 'dim');
  }

  function desvio(o) {
    const t = TIPOS[o.tipo];
    const x = Math.round(o.custo * (0.1 + Math.random() * 0.1) / 1e4) * 1e4;
    const audit = Math.round(o.custo * 0.02 / 1000) * 1000;
    fila.push({ titulo: `${t.ic} Desvio na obra`, texto: `Um engenheiro te procurou escondido: a construtora ${DO(o.tipo)} ${o.nome} está superfaturando. Sumiram uns ${fmt(x)} em notas de cimento que nunca chegou.`,
      opcoes: [
        { t: `🔍 Auditar tudo (${fmtCurto(audit)})`, off: V.dinheiro < audit, f: () => { com('obra', () => din(-audit)); o.anos++; o.atrasos++; karma(3); o.desvio = 2; return `A auditoria achou o rombo e a construtora devolveu. A obra atrasou um ano, mas o dinheiro voltou.`; } },
        { t: '🏗️ Trocar de construtora', f: () => { o.anos += 2; o.atrasos += 2; o.desvio = 2; return 'Contrato rompido e canteiro parado por meses. Atraso de dois anos, mas sem mais rombo.'; } },
        { t: '🙈 Fingir que não viu', ruim: true, f: () => { o.custo += x; o.desvio = 3; karma(-4); return `Você deixou passar. A obra ficou ${fmtCurto(x)} mais cara, e todo mundo no canteiro sabe.`; } },
      ] });
  }

  function inaugurar(o) {
    const t = TIPOS[o.tipo];
    o.estado = 'pronta'; o.fim = anoAtual();
    const pai = V.pessoas.find((p) => p.tipo === 'pai' || p.tipo === 'mae');
    const pre = NOMES_PREFIXO[o.tipo], cidade = o.cidade || V.cidade;
    const nomes = [
      { t: `🏷️ "${pre} ${V.sobrenome}"`, nome: `${pre} ${V.sobrenome}`, fx: () => { V.fama = clamp((V.fama || 0) + 3); } },
      pai ? { t: `💐 Homenagear ${pai.tipo === 'mae' ? 'sua mãe' : 'seu pai'}: "${pre} ${pai.nome} ${pai.sobrenome || V.sobrenome}"`, nome: `${pre} ${pai.nome} ${pai.sobrenome || V.sobrenome}`, fx: () => { mod({ feliz: 4 }); pai.rel = clamp((pai.rel || 50) + 10); } } : null,
      { t: `🤲 Deixar sem sobrenome: "${pre} da Cidade"`, nome: `${pre} da Cidade de ${cidade}`, fx: () => { karma(5); } },
    ].filter(Boolean);
    fila.push({ titulo: `${t.ic} Inauguração`, classe: 'cena', cena: { tipo: 'obra', icone: t.ic, legenda: `${cidade} · ${anoAtual()}` },
      texto: `Fita vermelha, banda da escola e o prefeito querendo aparecer na foto. Depois de ${o.anos} anos${o.atrasos ? ` (e ${o.atrasos} de atraso)` : ''} e ${fmt(o.pago)}, a obra está pronta. Falta só o nome na fachada.`,
      opcoes: nomes.map((n) => ({ t: n.t, f: () => {
        o.nome = n.nome; n.fx();
        V.fama = clamp((V.fama || 0) + t.fama); karma(t.karma); mod({ feliz: 12 });
        const cid = o.cidade || V.cidade;   // a obra herdada fica onde foi começada
        reg({ icone: t.ic, texto: `Inaugurou ${A(o.tipo)} ${o.nome} em ${cid}.`, peso: 5, tipo: 'obra' });
        if (!V.deus) {
          const b = banco(), l = Array.isArray(b[cid]) ? b[cid] : (b[cid] = []);
          l.push({ tipo: o.tipo, nome: o.nome, quem: nomeCompleto(V), fam: V.sobrenome, ano: anoAtual() });
          if (l.length > MAX_CIDADE) l.shift();
        }
        try { if (globalThis.MUNDO && MUNDO.registrarFeito && o.tipo !== 'biblioteca') MUNDO.registrarFeito({ ic: t.ic, titulo: o.nome, manchete: `${cid} ganha ${A(o.tipo)} ${o.nome}, erguid${A(o.tipo)} por ${nomeCompleto(V)} em ${o.anos} anos.`, tipo: 'obra' }); } catch (_) { /* segue */ }
        return `${t.ic} ${A(o.tipo).toUpperCase()} ${o.nome} está abert${A(o.tipo)}. A placa de bronze tem o ano: ${anoAtual()}.`;
      } })) });
  }

  // ---------- vidas futuras na mesma cidade: a obra faz parte da vida (no máximo 1 linha por ano)
  const ECOS = [
    { tipo: 'hospital', idade: [0, 0], f: (o) => { add(`🏥 Você nasceu no ${o.nome}, erguido por ${o.por}. A enfermeira disse que toda criança da cidade nasce lá.`, 'dim'); } },
    { tipo: 'escola', idade: [6, 8], f: (o) => { mod({ intel: 2 }); add(`🏫 Primeiro dia de aula na ${o.nome}. Tem um retrato de ${o.por} no corredor, com cara de quem vai cobrar a lição.`, 'good'); } },
    { tipo: 'biblioteca', idade: [10, 14], f: (o) => { mod({ intel: 3 }); add(`📚 Você tirou a primeira carteirinha da ${o.nome}. Leu escondido na seção de adultos.`, 'good'); } },
    { tipo: 'estadio', idade: [9, 16], f: (o) => { mod({ feliz: 5 }); add(`🏟️ Seu primeiro jogo no ${o.nome}. Você gritou tanto que ficou rouco(a) por dois dias.`, 'good'); } },
    { tipo: 'fundacao', idade: [17, 19], f: (o) => { const x = R(5, 15) * 1000; com('eventos', () => din(x)); add(`🕊️ Você ganhou uma bolsa da ${o.nome}: ${fmt(x)} para estudar. No verso do cheque, a assinatura de ${o.por}.`, 'money'); } },
    { tipo: 'hospital', idade: [30, 90], p: 0.04, f: (o) => { mod({ saude: 4 }); add(`🏥 Você foi atendido(a) no ${o.nome}. A ala nova leva o nome de quem construiu: ${o.por}.`, 'dim'); } },
  ];
  function ecosDaCidade() {
    const ob = O();
    const l = daCidade(V.cidade);
    if (!l.length) return;
    for (const e of ECOS) {
      const k = e.tipo + ':' + e.idade[0];
      if (ob.vistas[k] || V.idade < e.idade[0] || V.idade > e.idade[1]) continue;
      const x = l.filter((y) => y.tipo === e.tipo && (y.quem || y.por) !== nomeCompleto(V)).pop();
      if (!x) continue;
      const o = { ...x, por: x.quem || x.por };
      if (e.p ? !P(e.p) : V.idade < e.idade[1] && !P(0.5)) continue;
      ob.vistas[k] = 1;
      e.f(o);
      return;
    }
  }

  // ---------- oferta: quem é rico recebe a ideia (troca um evento do ano, não soma modal)
  function oferta() {
    const ob = O();
    if (ob.ofertou || V.idade < 35 || V.idade > 80 || emAndamento().length || V.deus) return;
    const tipos = Object.keys(TIPOS).filter((k) => !faltaPara(k));
    if (!tipos.length || !P(0.2)) return;
    const k = pick(tipos), t = TIPOS[k];
    const pedido = { chave: 'obra_oferta', prio: 3, fazer() {
      if (ob.ofertou || faltaPara(k)) return null;
      ob.ofertou = true;
      return { titulo: `${t.ic} A cidade precisa de você`, texto: `A associação de moradores de ${V.cidade} marcou uma reunião com você: falta ${k === 'escola' || k === 'biblioteca' || k === 'fundacao' ? 'uma' : 'um'} ${t.nome.toLowerCase()} na cidade. ${fmtCurto(t.custo)} em ${t.anos} anos e o seu nome na fachada para sempre.`,
        opcoes: [
          { t: `🧱 Bancar ${k === 'escola' || k === 'biblioteca' || k === 'fundacao' ? 'a' : 'o'} ${t.nome.toLowerCase()}`, f: () => (faltaPara(k) ? `Não deu: ${faltaPara(k)}.` : criar(k)) },
          { t: 'Agradecer e recusar', f: () => { try { if (globalThis.DESTINO && DESTINO.caminho) DESTINO.caminho(`Aos ${V.idade} você podia ter erguido ${k === 'escola' || k === 'biblioteca' || k === 'fundacao' ? 'uma' : 'um'} ${t.nome.toLowerCase()} em ${V.cidade}.`); } catch (_) { /* segue */ } return 'Você agradeceu. A associação disse que vai bater em outra porta.'; } },
        ] };
    } };
    if (globalThis.OV_SUBST) OV_SUBST.pedir(pedido); else ob.ofertou = true;
  }

  globalThis.OBRAS = {
    // anos = anos que faltam (anosTotal = duração com atrasos); inaugurada/fase/ano para a interface
    lista: () => (O() ? O().lista.map((o) => ({ uid: o.uid, tipo: o.tipo, ic: TIPOS[o.tipo].ic, nome: o.nome, estado: o.estado, inaugurada: o.estado === 'pronta', custo: o.custo, pago: o.pago, parcela: parcela(o),
      anos: Math.max(0, o.anos - o.feito), anosTotal: o.anos, feito: o.feito, pct: o.estado === 'pronta' ? 100 : Math.min(99, Math.round((o.pago / o.custo) * 100)),
      marco: o.marcos ? TIPOS[o.tipo].marcos[o.marcos - 1] : null, fase: o.estado === 'parada' ? '🚧 parada por falta de verba' : o.estado === 'abandonada' ? '🏚️ abandonada' : o.marcos ? `${TIPOS[o.tipo].marcos[o.marcos - 1]} pronta` : 'começando',
      atrasos: o.atrasos, inicio: o.inicio, fim: o.fim || null, ano: o.fim || o.inicio, cidade: o.cidade, quem: nomeCompleto(V) })) : []),
    tipos: () => Object.entries(TIPOS).map(([id, t]) => ({ id, ic: t.ic, nome: t.nome, desc: `${fmtCurto(parcela({ custo: t.custo, anos: t.anos }))} por ano`, custo: t.custo, anos: t.anos, parcela: parcela({ custo: t.custo, anos: t.anos }), falta: V && O() ? faltaPara(id) : 'sem vida', pode: !!(V && O() && !faltaPara(id)) })),
    iniciar,
    cidade: (cid) => (V || cid ? daCidade(cid || V.cidade).map((o) => ({ ...o, ic: (TIPOS[o.tipo] || { ic: '🏛️' }).ic })) : []),
  };

  MODULOS.push({
    id: 'obra',
    init() {
      if (globalThis.BALANCO && BALANCO.CATS) BALANCO.CATS.obra = { ic: '🏛️', nome: 'Obra da Vida' };
    },
    migrar,
    nascer() { V.obras = novo(); },
    nasceu() { try { ecosDaCidade(); } catch (e) { console.error('obra', e); } },
    herdar(velho) {
      V.obras = novo();
      // a obra em andamento passa para o herdeiro (com o nome da família)
      try {
        const l = velho && velho.obras && Array.isArray(velho.obras.lista) ? velho.obras.lista : [];
        for (const o of l) if (o.estado === 'obra' || o.estado === 'parada') { V.obras.lista.push({ ...o, uid: ++V.obras.seq }); add(`${TIPOS[o.tipo].ic} Você herdou a obra ${DO(o.tipo)} ${o.nome} (${o.feito}/${o.anos}). As parcelas agora são suas.`, 'big'); }
        V.obras.ofertou = V.obras.lista.length > 0;
      } catch (e) { console.error('obra', e); }
    },
    ano() {
      if (!O() || V.morto) return;
      try {
        let linha = false;
        for (const o of O().lista) if (o.estado === 'obra' || o.estado === 'parada') { anoObra(o); linha = true; }
        if (!linha) ecosDaCidade();
        oferta();
      } catch (e) { console.error('obra', e); }
    },
    morrer() {
      const c = S.cemiterio[0], ob = O();
      if (!c || !ob || V.deus) return;
      const prontas = ob.lista.filter((o) => o.estado === 'pronta');
      if (prontas.length) c.obras = prontas.map((o) => ({ ic: TIPOS[o.tipo].ic, nome: o.nome, ano: o.fim }));
    },
  });
})();
