// =====================================================================
//  Módulo: Dinheiro em casal (fase 4 · R6)
//  O cônjuge ganha um perfil financeiro (gastador, poupador ou controlador)
//  que pesa no balanço (categoria 'casal'), gera brigas nos anos de aperto
//  (a relação varia ±10 ou mais), a escolha entre conta conjunta ou separada
//  (que define a regra da partilha), a surpresa da dívida escondida e, no
//  divórcio, a PARTILHA de verdade (categoria 'partilha'): metade do que o
//  casal juntou desde o casamento (comunhão parcial) ou só um acordo de 10%
//  (separação de bens). Os filhos pedem mesada; quem ensina educação
//  financeira passa o traço para o herdeiro (V.casal.eduFin).
//  Embrulha casar() e terminar() do app.js no init (sem editar o app.js).
//  Estado no cônjuge: p.fin = { perfil, conta, base, desde, divida, brigas, ultBriga }.
//  Estado da vida: V.casal = { eduFin, educou, pediuMesada, partilhas: [{ ano, nome, valor, regra }] }.
//  Expõe globalThis.CASAL = { perfil(pessoaId), estado(), regra(id), previaPartilha() }.
// =====================================================================
'use strict';
(function () {
  const gp = (p, m, f) => (p && p.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const com = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const C = () => (V && V.casal) || null;
  const conj = () => V.pessoas.find((p) => p.vivo && p.tipo === 'conjuge') || null;
  const liquido = () => V.dinheiro + (typeof totalInvest === 'function' ? totalInvest() : 0);
  const imoveisValor = () => V.bens.filter((b) => b.tipo === 'imovel').reduce((s, b) => s + (b.valor || 0), 0);
  const juntado = () => liquido() + imoveisValor();
  const pedir = (p) => { if (globalThis.OV_SUBST) OV_SUBST.pedir(p); };

  const PERFIS = {
    gastador: { ic: '🛍️', nome: (p) => gp(p, 'Gastador', 'Gastadora'), desc: 'Adora uma compra parcelada e acha que dinheiro parado é dinheiro triste.' },
    poupador: { ic: '🐷', nome: (p) => gp(p, 'Poupador', 'Poupadora'), desc: 'Guarda o troco, compara preço de tomate e tem reserva para tudo.' },
    controlador: { ic: '📊', nome: (p) => gp(p, 'Controlador', 'Controladora'), desc: 'Quer ver cada extrato e tem uma planilha para a vida do casal.' },
  };
  const REGRAS = {
    comunhao: { nome: 'Comunhão parcial', texto: 'no divórcio, metade do que o casal juntou desde o casamento (dinheiro, investimentos e imóveis) fica com o outro lado.', pct: 0.5 },
    separacao: { nome: 'Separação de bens', texto: 'cada um fica com o que é seu; no divórcio, só um acordo de 10% do que foi juntado no casamento.', pct: 0.1 },
  };
  const regraDe = (f) => (f && f.conta === 'separada' ? 'separacao' : 'comunhao');

  const novo = () => ({ eduFin: false, educou: false, pediuMesada: false, partilhas: [] });
  function migrar() {
    if (!V) return;
    if (!V.casal || typeof V.casal !== 'object') V.casal = novo();
    V.casal = Object.assign(novo(), V.casal);
    if (!Array.isArray(V.casal.partilhas)) V.casal.partilhas = [];
  }
  function fin(p, casouAgora) {
    if (!p) return null;
    if (!p.fin || typeof p.fin !== 'object' || casouAgora) {
      const r = Math.random();
      p.fin = { perfil: r < 0.36 ? 'gastador' : r < 0.7 ? 'poupador' : 'controlador', conta: null, base: Math.max(0, juntado()), desde: V.idade, divida: null, brigas: 0, ultBriga: -99, corte: 0 };
    }
    return p.fin;
  }

  // ---------- aperto financeiro: dinheiro no vermelho ou ano passado no negativo e pouco caixa
  function aperto() {
    if (V.dinheiro < 0) return true;
    const u = globalThis.BALANCO && BALANCO.ultimo ? BALANCO.ultimo() : null;
    if (!u || u.i < V.idade - 1) return false;
    const z = BALANCO.resumo(u);
    return !!z && z.resultado < 0 && V.dinheiro < -z.resultado * 2;
  }

  function anoCasal() {
    const c = conj();
    if (!c) return;
    const f = fin(c), K = C();
    const anos = V.idade - f.desde;
    const renda = (V.trab && V.trab.salario) || 0;
    // 1) o perfil no balanço (sem linha no diário: aparece no dashboard)
    if (f.perfil === 'gastador' && V.dinheiro > 0) {
      const x = Math.round(Math.min(renda * (f.conta === 'conjunta' ? 0.09 : 0.05) * (f.corte > 0 ? 0.4 : 1) * (K.eduFin ? 0.5 : 1), 40000, V.dinheiro * 0.2));
      if (x > 0) com('casal', () => din(-x));
    } else if (f.perfil === 'poupador' && renda > 0) {
      com('casal', () => din(Math.round(renda * (f.conta === 'conjunta' ? 0.035 : 0.015))));
    }
    if (f.corte > 0) f.corte--;
    // 2) anos de aperto mexem na relação (±10 ou mais) e podem virar briga com decisão
    let linha = false;
    if (aperto() && V.idade >= 18) {
      // educação financeira de berço (eduFin) não diminui a briga: aumenta a chance de o casal se unir no aperto
      const unir = (f.perfil === 'poupador' ? 0.55 : 0.15) + (K.eduFin ? 0.2 : 0);
      const d = P(unir) ? R(10, 14) : -(f.perfil === 'gastador' ? R(11, 16) : R(10, 14));
      c.rel = clamp(c.rel + d);
      if (d < 0) f.brigas++;
      linha = true;
      add(d > 0 ? `💑 Ano apertado, mas ${c.nome} segurou a barra: planilha na geladeira e jantar em casa. Vocês ficaram mais unidos.`
        : `💢 Dinheiro curto, paciência mais curta ainda: ${c.nome} e você brigaram por causa ${f.perfil === 'gastador' ? 'das compras parceladas' : f.perfil === 'controlador' ? 'da planilha e de cada centavo' : 'das contas'}.`, d > 0 ? 'good' : 'bad');
      if (d < 0 && V.idade - f.ultBriga >= 3) briga(c, f);
    }
    // 3) conta conjunta ou separada (1 a 4 anos depois do casamento)
    if (!f.conta && anos >= 1 && anos <= 6) contaConjunta(c, f);
    // 4) a dívida escondida (uma vez por casamento)
    if (!f.divida && anos >= 2 && !linha && P((f.perfil === 'gastador' ? 0.04 : 0.012) * (K.eduFin ? 0.5 : 1))) dividaEscondida(c, f);
    // 5) quem briga demais perde o casamento
    if (c.rel < 8 && f.brigas >= 4 && V.idade - f.ultBriga <= 4 && P(0.15)) {
      const t = terminar(c);
      add(`📄 ${c.nome} pediu o divórcio: "Não dá mais, nem pelo dinheiro nem por nós." ${t}`, 'bad');
      return;
    }
    // 6) mesada e educação financeira dos filhos
    if (!K.pediuMesada) mesada();
  }

  function briga(c, f) {
    pedir({ chave: 'casal_briga', prio: 3, fazer() {
      if (!c.vivo || c.tipo !== 'conjuge') return null;
      f.ultBriga = V.idade;
      return { titulo: '💢 Briga por dinheiro', texto: `A fatura chegou e a discussão começou na cozinha e terminou no quarto, de porta fechada. ${c.nome} (${PERFIS[f.perfil].nome(c).toLowerCase()}) diz que a culpa é sua. Você diz que não é.`,
        opcoes: [
          { t: '📝 Sentar e fazer um orçamento juntos', f: () => { c.rel = clamp(c.rel + 8); if (f.perfil === 'gastador') f.corte = 2; return 'Uma folha de caderno, duas canetas e um acordo: cada um sabe quanto pode gastar.'; } },
          { t: '✂️ Cortar o cartão', ruim: true, f: () => { c.rel = clamp(c.rel - 8); f.corte = 3; return `Você cortou o cartão de ${c.nome} com a tesoura da cozinha. Economia garantida, clima gelado.`; } },
          { t: '🏦 Cada um cuida do seu', f: () => { f.conta = 'separada'; c.rel = clamp(c.rel - 3); return 'Contas separadas a partir de agora. A regra do casamento virou separação de bens.'; } },
        ] };
    } });
  }

  function contaConjunta(c, f) {
    pedir({ chave: 'casal_conta', prio: 2, fazer() {
      if (f.conta || !c.vivo || c.tipo !== 'conjuge') return null;
      return { titulo: '🏦 Conta conjunta ou separada?', texto: `${c.nome} (${PERFIS[f.perfil].nome(c).toLowerCase()}: ${PERFIS[f.perfil].desc.toLowerCase()}) quer decidir como vocês vão cuidar do dinheiro. Vale também para um possível divórcio.`,
        opcoes: [
          { t: '💞 Conta conjunta (comunhão parcial)', f: () => { f.conta = 'conjunta'; c.rel = clamp(c.rel + 5); return `Tudo junto: ${REGRAS.comunhao.nome.toLowerCase()}, ${REGRAS.comunhao.texto}`; } },
          { t: '🏦 Contas separadas (separação de bens)', f: () => { f.conta = 'separada'; c.rel = clamp(c.rel + (f.perfil === 'controlador' ? 2 : -3)); return `Cada um com a sua: ${REGRAS.separacao.nome.toLowerCase()}, ${REGRAS.separacao.texto}`; } },
        ] };
    } });
  }

  function dividaEscondida(c, f) {
    const renda = (V.trab && V.trab.salario) || 30000;
    const v = Math.max(8000, Math.round((renda * (0.2 + Math.random() * 0.5)) / 1000) * 1000);
    f.divida = { v, paga: false };
    const conj_ = f.conta === 'conjunta';
    fila.push({ titulo: '💳 A dívida escondida', texto: `Chegou uma carta de cobrança no nome de ${c.nome}: ${fmt(v)} em cartões e empréstimos que você nunca viu.${conj_ ? ' Como a conta é conjunta, o banco já avisou que vai cobrar dos dois.' : ''}`,
      opcoes: [
        { t: `💸 Pagar tudo (${fmtCurto(v)})`, off: V.dinheiro < v, f: () => { com('casal', () => din(-v)); f.divida.paga = true; c.rel = clamp(c.rel + 6); return `${c.nome} chorou de vergonha e de alívio. Prometeu nunca mais esconder nada.`; } },
        { t: '🤝 Pagar metade e combinar o resto', off: V.dinheiro < v / 2, f: () => { com('casal', () => din(-Math.round(v / 2))); f.divida.paga = true; c.rel = clamp(c.rel - 2); return `Metade agora, metade no suor ${gp(c, 'dele', 'dela')}. Ficou combinado, e meio amargo.`; } },
        { t: `🧊 "A dívida é sua, ${c.nome}"`, f: () => { c.rel = clamp(c.rel - 12); if (conj_) { const x = Math.min(Math.max(0, V.dinheiro), Math.round(v / 2)); com('casal', () => din(-x)); return `O banco bloqueou ${fmt(x)} da conta conjunta mesmo assim. E ${c.nome} dormiu no sofá.`; } return `${c.nome} vai ter que se virar sozinh${gp(c, 'o', 'a')}. O silêncio em casa durou semanas.`; } },
        { t: '📄 Pedir o divórcio', ruim: true, f: () => { reg({ icone: '💳', texto: `A dívida escondida de ${c.nome} acabou com o casamento.`, peso: 3, tipo: 'divorcio' }); return terminar(c); } },
      ] });
  }

  function mesada() {
    const f = V.pessoas.find((p) => p.vivo && p.tipo === 'filho' && p.idade >= 8 && p.idade <= 14);
    if (!f) return;
    const K = C();
    pedir({ chave: 'casal_mesada', prio: 2, fazer() {
      if (K.pediuMesada || !f.vivo) return null;
      K.pediuMesada = true;
      const x = 2400;
      return { titulo: '🪙 A mesada', texto: `${f.nome}, com ${f.idade} anos, apareceu com uma proposta escrita à mão: uma mesada de ${fmt(x / 12)} por mês, "com juros se atrasar".`,
        opcoes: [
          { t: '🐷 Dar a mesada e ensinar a poupar', f: () => { com('casal', () => din(-x)); K.educou = true; f.rel = clamp(f.rel + 5); if (f.fx) f.fx.mesada = true; return `Vocês abriram um cofrinho com três divisões: gastar, guardar e doar. ${f.nome} levou a sério. Educação financeira, de berço.`; } },
          { t: '💵 Dar a mesada, sem regras', f: () => { com('casal', () => din(-x)); f.rel = clamp(f.rel + 8); if (f.fx) f.fx.mesada = true; return `${f.nome} gastou tudo em figurinha na primeira semana. E foi feliz.`; } },
          { t: '🙅 "Dinheiro não nasce em árvore"', f: () => { f.rel = clamp(f.rel - 5); return `${f.nome} fez bico e foi vender limonada na calçada. Vai longe.`; } },
        ] };
    } });
  }

  // ---------- divórcio: partilha pelo balanço, com a regra exibida
  function previa(p) {
    const f = fin(p);
    const rg = regraDe(f), r = REGRAS[rg];
    const comum = Math.max(0, juntado() - (f.base || 0));
    return { regra: rg, nome: r.nome, texto: r.texto, comum, valor: Math.round(comum * r.pct) };
  }
  function divorcio(p) {
    const pv = previa(p);
    let resto = pv.valor;
    const doCaixa = Math.min(resto, Math.max(0, V.dinheiro));
    if (doCaixa > 0) com('partilha', () => din(-doCaixa));
    resto -= doCaixa;
    // depois os investimentos, na proporção
    const cart = typeof totalInvest === 'function' ? totalInvest() : 0;
    if (resto > 0 && cart > 0) {
      const fr = Math.min(1, resto / cart);
      for (const k of Object.keys(V.carteira || {})) V.carteira[k] = Math.round(V.carteira[k] * (1 - fr));
      resto -= Math.round(cart * fr);
    }
    // e, no fim, os imóveis (ficam divididos no papel: cada um perde a fração)
    const im = imoveisValor();
    if (resto > 0 && im > 0) {
      const fr = Math.min(1, resto / im);
      V.bens.filter((b) => b.tipo === 'imovel').forEach((b) => (b.valor = Math.round(b.valor * (1 - fr))));
    }
    p.tipo = 'ex'; p.rel = 20; mod({ feliz: -10 });
    const K = C();
    K.partilhas.push({ ano: anoAtual(), nome: p.nome, valor: pv.valor, regra: pv.regra });
    if (K.partilhas.length > 6) K.partilhas.shift();
    return `Você se divorciou de ${p.nome}. ${pv.nome} (${pv.texto}) Juntaram ${fmtCurto(pv.comum)} no casamento; a partilha levou ${fmt(pv.valor)}.`;
  }

  globalThis.CASAL = {
    perfil(id) {
      const p = V && V.pessoas.find((x) => x.id === id);
      if (!p || !p.fin) return null;
      const f = p.fin, d = PERFIS[f.perfil];
      return { perfil: f.perfil, ic: d.ic, rotulo: d.nome(p), desc: d.desc, conta: f.conta, regra: regraDe(f), regraNome: REGRAS[regraDe(f)].nome, brigas: f.brigas, divida: f.divida ? { valor: f.divida.v, paga: f.divida.paga } : null, casadoHa: V.idade - f.desde };
    },
    regra: (id) => (REGRAS[id] ? { id, nome: REGRAS[id].nome, texto: REGRAS[id].texto, pct: REGRAS[id].pct } : null),
    previaPartilha: () => { const c = V && conj(); return c ? previa(c) : null; },
    estado() {
      if (!V || !C()) return null;
      const c = conj();
      return { conjuge: c ? { ...(c.fin ? CASAL.perfil(c.id) : {}), id: c.id, nome: c.nome } : null, previa: c ? previa(c) : null,
        partilhas: C().partilhas.slice(), eduFin: C().eduFin, educou: C().educou };
    },
  };

  MODULOS.push({
    id: 'casal',
    init() {
      if (globalThis.BALANCO && BALANCO.CATS) {
        BALANCO.CATS.casal = { ic: '💑', nome: 'Dinheiro do casal' };
        BALANCO.CATS.partilha = { ic: '⚖️', nome: 'Partilha do divórcio' };
      }
      const origCasar = casar;
      casar = function (p) {
        const r = origCasar.apply(this, arguments);
        try { if (V && p && p.tipo === 'conjuge') fin(p, true); } catch (e) { console.error('casal', e); }
        return r;
      };
      const origTerminar = terminar;
      terminar = function (p) {
        if (!V || !p || p.tipo !== 'conjuge' || !C()) return origTerminar.apply(this, arguments);
        try { return divorcio(p); } catch (e) { console.error('casal', e); return origTerminar.apply(this, arguments); }
      };
    },
    migrar,
    nascer() { V.casal = novo(); },
    herdar(velho) {
      V.casal = novo();
      if (velho && velho.casal && (velho.casal.educou || velho.casal.eduFin)) {
        V.casal.eduFin = true;
        add('🐷 Você cresceu ouvindo sobre juros compostos e cofrinho com três divisões: educação financeira de berço.', 'good');
      }
    },
    ano() { if (!C() || V.morto) return; try { anoCasal(); } catch (e) { console.error('casal', e); } },
  });
})();
