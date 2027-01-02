// =====================================================================
//  Módulo: testamento e a leitura da herança (fase 4 · F4, motor)
//  A regra oculta dos 85% vira escolha visível:
//    · sem testamento: inventário. 8% de imposto + 7% de custos (advogados,
//      cartório, anos de espera) = os mesmos 15% de sempre, e 40% do que
//      cabe a cada filho fica preso de 2 a 4 anos antes de ser liberado;
//    · com testamento: 8% de imposto + 3% de custos, nada fica preso, e cada
//      herdeiro recebe exatamente a fração escolhida;
//    · holding familiar (custa para montar): 4% de imposto + 1% de custos;
//    · previdência privada e seguro de vida vão direto aos filhos, fora do
//      inventário e sem imposto;
//    · doação em vida: o filho recebe agora (4% de imposto), a relação melhora
//      e, se ele continuar a família, o dinheiro já é dele.
//  Parte para uma causa cria a "Fundação [Sobrenome]" (S.fundacoes, Mural).
//  Divisão injusta com filho de relação < 30 pode abrir a "Briga de herança"
//  na geração seguinte (arco próprio deste módulo, 2 ou 3 capítulos).
//
//  Estado: V.testamento = { feito, idade, partes: {id|'causa': fração}, causa, holding, seguro: {capital, premio}|null,
//    doacoes: {pessoaId: valor}, ofertas: {}, leitura, briga, pend: {valor, libera}|null, arco|null, recebido }
//  Entre vidas: S.fundacoes = [{ nome, causa, valor, ano, de, fam, geracao }]
//
//  API (globalThis.TESTAMENTO):
//    pode() · estado() · herdeiros() → [{ id, nome, rel, tipo, idade }] (inclui { id: 'causa' })
//    definir(partes, { causa }) → texto   (partes: { [id]: peso }; pesos são normalizados)
//    doarEmVida(pessoaId, valor) → texto · holding() → texto · seguro(ativo) → texto
//    previa() → { bruto, imposto, custoInventario, liquido, porHerdeiro: [{ id, nome, valor, rel, tipo, frac }], ... }
//    leitura() → [{ nome, valor, reacao, texto }] | null (só quem fez testamento; calculada na morte)
//    abrir() → modal simples (dividir igualmente / tudo para X / parte para uma causa)
//    abrirPlanejamento() → modal (holding, seguro, doação em vida)
//    CAUSAS, fundacoes(), briga() → arco em andamento ou null
//  Gancho: hook('heranca', velho, herdeiros, base) em app.js continuarComo devolve { valor, linhas }.
// =====================================================================
'use strict';
(function () {
  const TAXAS = {
    sem: { imposto: 0.08, custo: 0.07, preso: 0.4 },
    com: { imposto: 0.08, custo: 0.03, preso: 0 },
    holding: { imposto: 0.04, custo: 0.01, preso: 0 },
  };
  const IMPOSTO_DOACAO = 0.04;
  const CAUSAS = {
    educacao: { ic: '📚', nome: 'educação' }, saude: { ic: '🏥', nome: 'saúde' }, cultura: { ic: '🎭', nome: 'cultura' },
    animais: { ic: '🐾', nome: 'proteção animal' }, ciencia: { ic: '🔬', nome: 'ciência' },
  };
  const g = (m, f, p) => ((p || V) && (p || V).sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const comCatT = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  // a cena entra na fila; se ninguém estiver com modal aberto (chamada pela interface), abre já
  const abrirModalT = (m) => { fila.push(m); Promise.resolve().then(() => { if (!modalAberto && fila.length) proximoModal(); }); };
  const nomeFund = () => `Fundação ${(V.fam && V.fam.sobrenome) || V.sobrenome}`;

  const novo = () => ({ feito: false, idade: null, partes: {}, causa: null, holding: false, seguro: null, doacoes: {}, ofertas: {}, leitura: null, briga: null, pend: null, arco: null, recebido: 0 });
  function T() {
    if (!V) return null;
    if (!V.testamento || typeof V.testamento !== 'object') V.testamento = novo();
    const t = V.testamento;
    for (const [k, v] of Object.entries(novo())) if (t[k] === undefined) t[k] = v;
    if (!t.partes || typeof t.partes !== 'object') t.partes = {};
    if (!t.doacoes || typeof t.doacoes !== 'object') t.doacoes = {};
    if (!t.ofertas || typeof t.ofertas !== 'object') t.ofertas = {};
    return t;
  }

  // ---------- quem pode herdar
  const filhosVivos = () => V.pessoas.filter((p) => p.vivo && p.tipo === 'filho');
  function herdeiros() {
    if (!V) return [];
    const l = V.pessoas.filter((p) => p.vivo && (p.tipo === 'filho' || p.tipo === 'conjuge' || p.tipo === 'neto'))
      .map((p) => ({ id: p.id, nome: p.nome, rel: p.rel, tipo: p.tipo, rotulo: rotulo(p), idade: p.idade }));
    l.push({ id: 'causa', nome: nomeFund(), rel: null, tipo: 'causa', rotulo: 'Causa', idade: null });
    return l;
  }
  const pode = () => !!V && !V.morto && V.idade >= 18 && (V.idade >= 55 || (V.doencas.length > 0 && V.idade >= 35));

  // frações válidas agora (herdeiros que morreram saem; a parte deles é redistribuída)
  function fracoes() {
    const t = T(), fs = filhosVivos();
    if (t.feito) {
      const ok = new Set(herdeiros().map((h) => String(h.id)));
      const ps = Object.entries(t.partes).filter(([k, v]) => ok.has(String(k)) && v > 0);
      const tot = ps.reduce((a, [, v]) => a + v, 0);
      if (tot > 0) return Object.fromEntries(ps.map(([k, v]) => [k, v / tot]));
    }
    return Object.fromEntries(fs.map((p) => [String(p.id), 1 / Math.max(1, fs.length)]));
  }
  function taxas() { const t = T(); return t.holding ? TAXAS.holding : t.feito ? TAXAS.com : TAXAS.sem; }

  function previa() {
    if (!V) return null;
    const t = T(), tx = taxas();
    const priv = globalThis.PREVIDENCIA && PREVIDENCIA.saldoPrivada ? PREVIDENCIA.saldoPrivada() : 0;
    const segCap = t.seguro ? t.seguro.capital : 0;
    const bruto = Math.max(0, Math.round(patrimonio() - valorEmpresas() - priv));
    const imposto = Math.round(bruto * tx.imposto), custoInventario = Math.round(bruto * tx.custo);
    const liquido = bruto - imposto - custoInventario;
    const fr = fracoes(), fs = filhosVivos();
    const extraFilho = fs.length ? Math.round((priv + segCap) / fs.length) : 0;
    const porHerdeiro = herdeiros().filter((h) => h.tipo !== 'causa' && (fr[String(h.id)] || h.tipo === 'filho'))
      .map((h) => {
        const frac = fr[String(h.id)] || 0;
        return { id: h.id, nome: h.nome, rel: h.rel, tipo: h.tipo, frac, valor: Math.round(liquido * frac) + (h.tipo === 'filho' ? extraFilho : 0), doacoes: t.doacoes[h.id] || 0 };
      });
    const fundacao = Math.round(liquido * (fr.causa || 0));
    const notas = [];
    if (!t.feito) notas.push(`Sem testamento: inventário. ${Math.round(tx.preso * 100)}% de cada parte fica preso de 2 a 4 anos.`);
    if (t.holding) notas.push('A holding familiar reduz o imposto e os custos.');
    if (priv) notas.push(`Previdência privada (${fmtCurto(priv)}) vai direto aos filhos, sem inventário.`);
    if (segCap) notas.push(`Seguro de vida (${fmtCurto(segCap)}) vai direto aos filhos.`);
    return { bruto, imposto, custoInventario, liquido, porHerdeiro, fundacao, causa: fundacao ? t.causa : null, privada: priv, seguro: segCap,
      semTestamento: !t.feito, taxas: { ...tx }, nota: notas.join(' ') };
  }

  // ---------- decisões
  function definir(partes, o = {}) {
    const t = T();
    if (!t) return '';
    const ok = new Set(herdeiros().map((h) => String(h.id)));
    const limpas = {};
    for (const [k, v] of Object.entries(partes || {})) if (ok.has(String(k)) && Number(v) > 0) limpas[k] = Number(v);
    const tot = Object.values(limpas).reduce((a, b) => a + b, 0);
    if (!tot) return 'O testamento precisa deixar algo para alguém.';
    const primeiro = !t.feito;
    t.partes = Object.fromEntries(Object.entries(limpas).map(([k, v]) => [k, Math.round((v / tot) * 1000) / 1000]));
    t.feito = true; t.idade = V.idade;
    if (t.partes.causa) { t.causa = CAUSAS[o.causa] ? o.causa : t.causa || pick(Object.keys(CAUSAS)); }
    else t.causa = null;
    if (primeiro) reg({ icone: '📜', texto: 'Fez o testamento e decidiu o destino do que construiu.', peso: 2, tipo: 'testamento' });
    if (t.partes.causa && !t.fundReg) { t.fundReg = 1; reg({ icone: CAUSAS[t.causa].ic, texto: `Deixou parte da fortuna para criar a ${nomeFund()} (${CAUSAS[t.causa].nome}).`, peso: 3, tipo: 'fundacao' }); }
    // quem ficou de fora pode descobrir
    const fs = filhosVivos();
    const fora = fs.filter((p) => !t.partes[p.id]);
    fora.forEach((p) => { if (P(0.5)) p.rel = clamp(p.rel - R(5, 15)); });
    const resumo = Object.entries(t.partes).map(([k, v]) => `${k === 'causa' ? nomeFund() : (V.pessoas.find((p) => String(p.id) === k) || {}).nome} ${Math.round(v * 100)}%`).join(', ');
    return `📜 Testamento registrado em cartório: ${resumo}.${fora.length ? ` ${fora.map((p) => p.nome).join(' e ')} ficou de fora.` : ''}`;
  }

  function doarEmVida(pid, valor) {
    const t = T(), p = V.pessoas.find((x) => x.id === pid);
    valor = Math.round(Number(valor) || 0);
    if (!p || !p.vivo || p.tipo === 'pet') return 'Essa pessoa não pode receber a doação.';
    const imp = Math.round(valor * IMPOSTO_DOACAO);
    if (valor <= 0 || valor + imp > V.dinheiro) return `Você precisa de ${fmt(valor + imp)} (doação + ${Math.round(IMPOSTO_DOACAO * 100)}% de imposto).`;
    comCatT('sucessao', () => din(-(valor + imp)));
    t.doacoes[pid] = (t.doacoes[pid] || 0) + valor;
    p.rel = clamp(p.rel + R(5, 12)); mod({ feliz: 2 });
    return `🎁 Você doou ${fmt(valor)} em vida para ${p.nome} (imposto de doação: ${fmt(imp)}). ${g('Ele', 'Ela', p)} nunca vai esquecer.`;
  }
  function custoHolding() { return Math.max(20000, Math.round(patrimonio() * 0.015)); }
  function holding() {
    const t = T();
    if (t.holding) return 'A holding da família já existe.';
    if (patrimonio() < 500000) return 'Uma holding só compensa com patrimônio acima de R$ 500 mil.';
    const c = custoHolding();
    if (V.dinheiro < c) return `Montar a holding custa ${fmt(c)} (advogados e cartório).`;
    comCatT('sucessao', () => din(-c));
    t.holding = true;
    return `🏛️ Você montou a holding da família por ${fmt(c)}. Imposto e custos da herança caem para ${Math.round((TAXAS.holding.imposto + TAXAS.holding.custo) * 100)}%.`;
  }
  const premioSeguro = (capital, idade) => Math.round(capital * (0.003 + Math.max(0, idade - 30) * 0.0005));
  function seguro(ativo) {
    const t = T();
    if (!ativo) { if (!t.seguro) return 'Você não tem seguro de vida.'; t.seguro = null; return 'Você cancelou o seguro de vida.'; }
    if (t.seguro) return `Seu seguro de vida já cobre ${fmt(t.seguro.capital)}.`;
    if (V.idade > 75) return 'Nenhuma seguradora aceita fazer seguro de vida depois dos 75.';
    const renda = typeof rendaMensal === 'function' ? rendaMensal() * 12 : 0;
    const capital = Math.max(200000, Math.round((renda * 5) / 50000) * 50000);
    t.seguro = { capital, premio: premioSeguro(capital, V.idade) };
    return `🛡️ Seguro de vida contratado: ${fmt(capital)} para os seus filhos. Prêmio de ${fmt(t.seguro.premio)}/ano.`;
  }

  // ---------- modais simples (a folha com sliders é do front)
  function abrir() {
    const fs = filhosVivos().slice().sort((a, b) => b.rel - a.rel);
    if (!fs.length) { abrirModalT({ titulo: '📜 Testamento', texto: 'Sem filhos, o testamento pode deixar tudo para uma causa.', cat: 'sucessao',
      opcoes: [{ t: `Tudo para a ${nomeFund()}`, f: () => definir({ causa: 1 }) }, { t: 'Deixar para depois', f: () => '' }] }); return; }
    const igual = Object.fromEntries(fs.map((p) => [p.id, 1]));
    const causa = pick(Object.keys(CAUSAS));
    const op = [{ t: fs.length > 1 ? 'Dividir igualmente entre os filhos' : `Tudo para ${fs[0].nome}`, f: () => definir(igual) }];
    if (fs.length > 1) op.push({ t: `Tudo para ${fs[0].nome}, ${g('o', 'a', fs[0])} mais próxim${g('o', 'a', fs[0])}`, f: () => definir({ [fs[0].id]: 1 }) });
    op.push({ t: `Um quarto para ${CAUSAS[causa].nome} (${nomeFund()})`, f: () => definir({ ...Object.fromEntries(fs.map((p) => [p.id, 0.75 / fs.length])), causa: 0.25 }, { causa }) });
    op.push({ t: 'Deixar para depois', f: () => 'Você guardou a papelada na gaveta. Fica para outro dia.' });
    const pv = previa();
    abrirModalT({ titulo: '📜 Fazer o testamento', cat: 'sucessao',
      texto: `Hoje, sem testamento, a herança iria para o inventário: ${fmtCurto(pv.imposto + pv.custoInventario)} em impostos e custos, e parte ficaria presa por anos. Com um testamento, os custos caem e você decide quem recebe o quê.`,
      opcoes: op });
  }
  function abrirPlanejamento() {
    const t = T(), fs = filhosVivos();
    const op = [];
    if (!t.holding && patrimonio() >= 500000) op.push({ t: `Montar holding familiar (${fmtCurto(custoHolding())})`, off: V.dinheiro < custoHolding(), f: holding });
    op.push(t.seguro ? { t: 'Cancelar o seguro de vida', f: () => seguro(false) } : { t: 'Contratar seguro de vida', off: V.idade > 75, f: () => seguro(true) });
    const d = Math.round((V.dinheiro * 0.1) / Math.max(1, fs.length) / 100) * 100;
    if (fs.length && d >= 1000) op.push({ t: `Doar ${fmtCurto(d)} em vida para cada filho`, f: () => fs.map((p) => doarEmVida(p.id, d)).slice(-1)[0] });
    op.push({ t: 'Voltar', f: () => '' });
    modal({ titulo: '🗂️ Planejar a sucessão', cat: 'sucessao', texto: 'Ferramentas para a herança custar menos e chegar mais rápido a quem você ama.', opcoes: op });
  }

  // ---------- na morte: leitura, briga e fundação
  function prepararMorte() {
    const t = T(), pv = previa();
    const fs = pv.porHerdeiro.filter((h) => h.tipo === 'filho');
    const media = fs.length ? fs.reduce((a, h) => a + h.valor, 0) / fs.length : 0;
    const maior = fs.slice().sort((a, b) => b.valor - a.valor)[0];
    t.final = { bruto: pv.bruto, imposto: pv.imposto, custo: pv.custoInventario, fundacao: pv.fundacao, sem: pv.semTestamento, porHerdeiro: pv.porHerdeiro.map((h) => ({ id: h.id, nome: h.nome, valor: h.valor, tipo: h.tipo })) };
    t.briga = [];
    if (t.feito && fs.length > 1) {
      for (const h of fs) {
        const injusto = h.valor === 0 || h.valor < media * 0.5;
        if (injusto && h.rel < 30 && P(0.7)) t.briga.push({ nome: h.nome, valor: h.valor, fav: maior && maior.id !== h.id ? maior.nome : null, dif: Math.max(0, (maior ? maior.valor : 0) - h.valor) });
      }
    }
    if (!t.feito) { t.leitura = null; }
    else {
      t.leitura = pv.porHerdeiro.map((h) => {
        let reacao, texto;
        if (h.tipo === 'conjuge') { reacao = 'grato'; texto = `${h.nome} segurou o papel contra o peito e não disse nada.`; }
        else if (h.valor === 0) { reacao = h.rel < 30 ? 'revolta' : 'magoado'; texto = h.rel < 30 ? `${h.nome} levantou, derrubou a cadeira e saiu batendo a porta do cartório.` : `${h.nome} ficou em silêncio, olhando para o chão.`; }
        else if (h.tipo === 'filho' && h.valor < media * 0.5) { reacao = h.rel < 30 ? 'revolta' : 'magoado'; texto = h.rel < 30 ? `"Isso não vai ficar assim", disse ${h.nome}, já procurando um advogado.` : `${h.nome} deu um sorriso amarelo. Doeu, e todo mundo viu.`; }
        else if (h.rel >= 60) { reacao = 'grato'; texto = `${h.nome} chorou e agradeceu em voz baixa.`; }
        else { reacao = 'surpreso'; texto = `${h.nome} não esperava tanto e ficou sem saber o que dizer.`; }
        return { id: h.id, nome: h.nome, valor: h.valor, reacao, texto };
      });
      if (pv.fundacao > 0) t.leitura.push({ id: 'causa', nome: nomeFund(), valor: pv.fundacao, reacao: 'fundacao', texto: `A ${nomeFund()} nasceu com ${fmtCurto(pv.fundacao)} para ${CAUSAS[t.causa || 'educacao'].nome}.` });
    }
    const c = S.cemiterio[0];
    if (c) {
      c.heranca = { bruto: pv.bruto, imposto: pv.imposto, custo: pv.custoInventario, testamento: !!t.feito, fundacao: pv.fundacao || 0 };
      if (t.leitura) c.leitura = t.leitura.map((x) => ({ nome: x.nome, valor: x.valor, reacao: x.reacao, texto: x.texto }));
      if (pv.fundacao > 0) {
        const f = { nome: nomeFund(), causa: t.causa, ic: CAUSAS[t.causa || 'educacao'].ic, valor: pv.fundacao, ano: anoAtual(), de: nomeCompleto(V), fam: V.fam ? V.fam.id : null, geracao: V.geracao || 1 };
        c.fundacao = f;
        if (!V.deus && !c.deus) { if (!Array.isArray(S.fundacoes)) S.fundacoes = []; S.fundacoes.unshift(f); S.fundacoes = S.fundacoes.slice(0, 30); }
      }
    }
  }

  // ---------- gancho de app.js: a parte do herdeiro que continua a família
  let pendente = null;
  function aoHerdar(velho, lista, base) {
    try {
      if (!V || V !== velho) return null;
      const t = T();
      const pv = previa();
      const h = pv.porHerdeiro.find((x) => x.id === base.fid) || { valor: 0, frac: 0 };
      const tx = taxas();
      const preso = Math.round(h.valor * tx.preso), imediato = h.valor - preso;
      const doado = t.doacoes[base.fid] || 0;
      const linhas = [`Patrimônio ${fmtCurto(pv.bruto)}`, `-${fmtCurto(pv.imposto)} de imposto sobre herança (${Math.round(tx.imposto * 100)}%)`,
        `-${fmtCurto(pv.custoInventario)} de ${t.feito ? 'custos do testamento' : 'custos de inventário'} (${Math.round(tx.custo * 100)}%)`];
      if (t.feito) linhas.push(`sua parte no testamento: ${Math.round(h.frac * 100)}%`); else if (lista.length > 1) linhas.push(`÷ ${lista.length} filhos`);
      if (pv.privada || pv.seguro) linhas.push(`+ previdência e seguro fora do inventário`);
      if (preso) linhas.push(`${fmtCurto(preso)} ficam presos no inventário por alguns anos`);
      if (doado) linhas.push(`+ ${fmtCurto(doado)} que você já tinha recebido em vida`);
      pendente = { preso, anos: R(2, 4), recebido: h.valor + doado, briga: (t.briga || []).slice(), pai: velho.nome, paiSexo: velho.sexo, fundacao: pv.fundacao ? nomeFund() : null };
      return { valor: imediato + doado, linhas, bruto: pv.bruto, imposto: pv.imposto, custo: pv.custoInventario, preso };
    } catch (e) { console.error('testamento.heranca', e); return null; }
  }
  function herdar(velho, f) {
    V.testamento = novo();
    const t = T(), pd = pendente;
    pendente = null;
    if (!pd) return;
    t.recebido = pd.recebido;
    if (pd.preso > 0) t.pend = { valor: pd.preso, libera: V.idade + pd.anos };
    // briga de herança: quem foi injustiçado e é irmão(ã) do herdeiro, ou o próprio herdeiro
    const b = pd.briga[0];
    if (!b) return;
    const paiTxt = pd.paiSexo === 'F' ? 'sua mãe' : 'seu pai';
    const inicio = Math.max(V.idade + R(1, 2), 18);
    if (b.nome === f.nome) {
      const alvo = b.fav ? V.pessoas.find((p) => p.tipo === 'irmao' && p.nome === b.fav) : null;
      t.arco = { tipo: 'contestar', pid: alvo ? alvo.id : null, alvo: alvo ? alvo.nome : pd.fundacao || 'o resto da família', dif: b.dif, cap: 1, prox: inicio, pai: paiTxt };
    } else {
      const irm = V.pessoas.find((p) => p.tipo === 'irmao' && p.nome === b.nome);
      if (irm) { irm.rel = Math.min(irm.rel, R(10, 25)); t.arco = { tipo: 'irmao', pid: irm.id, alvo: irm.nome, dif: b.dif, cap: 1, prox: inicio, pai: paiTxt }; }
    }
  }

  // ---------- o arco "Briga de herança"
  function fimArco(a, desfecho, m) {
    const t = T();
    t.arco = null;
    t.brigaFim = { desfecho, idade: V.idade, nome: a.alvo };
    if (m) reg({ icone: '⚖️', texto: m.texto, peso: m.peso || 3, tipo: 'arco' });
  }
  function capitulo(a) {
    const p = a.pid ? V.pessoas.find((x) => x.id === a.pid) : null;
    if (a.pid && (!p || !p.vivo)) { fimArco(a, 'luto', { texto: `A briga de herança com ${a.alvo} acabou sem acordo: ${a.alvo} morreu antes.`, peso: 2 }); return null; }
    const rec = Math.max(0, T().recebido || 0);
    const base = { titulo: '⚖️ Briga de herança', classe: 'capitulo', cat: 'sucessao' };
    const advog = Math.max(5000, Math.round(rec * 0.05));
    if (a.tipo === 'irmao') {
      if (a.cap === 1) {
        const x = Math.round(Math.min(rec * 0.3, Math.max(0, V.dinheiro)));
        return { ...base, capitulo: 'Capítulo 1 de 3', texto: `${p.nome} não aceitou o testamento de ${a.pai}. "Você ficou com tudo", disse no velório. Agora chegou uma notificação do advogado de ${g('dele', 'dela', p)}.`,
          opcoes: [
            { t: x > 0 ? `Dividir com ${p.nome} (${fmtCurto(x)})` : `Chamar ${p.nome} para conversar`, f: () => { if (x > 0) din(-x); p.rel = clamp(p.rel + 25); karma(3); fimArco(a, 'paz', { texto: `Dividiu a herança com ${p.nome} para acabar com a briga. A família voltou a se sentar à mesma mesa.`, peso: 3 }); return `${p.nome} chorou no telefone. A briga acabou antes de começar.`; } },
            { t: `Brigar na justiça (advogado: ${fmtCurto(advog)})`, f: () => { din(-Math.min(advog, Math.max(0, V.dinheiro))); p.rel = clamp(p.rel - 15); a.cap = 2; a.prox = V.idade + R(2, 3); return 'O processo vai levar anos. No Natal, a família se dividiu em duas mesas.'; } },
            { t: 'Ignorar a notificação', f: () => { if (P(0.4)) { p.rel = clamp(p.rel - 10); fimArco(a, 'frio', { texto: `Ignorou a briga de herança. ${p.nome} desistiu do processo, mas nunca mais ligou.`, peso: 2 }); return `${p.nome} desistiu. Mas o silêncio entre vocês ficou.`; } a.revelia = true; a.cap = 2; a.prox = V.idade + R(2, 3); p.rel = clamp(p.rel - 10); return 'Você não respondeu. O processo seguiu sem você.'; } },
          ] };
      }
      if (a.cap === 2) {
        const ch = a.revelia ? 0.2 : Math.max(0.2, Math.min(0.85, 0.55 + (V.st.intel - 50) / 200));
        const perda = Math.round(Math.min(rec * 0.25, Math.max(0, V.dinheiro)));
        return { ...base, capitulo: 'Capítulo 2 de 3', texto: `Saiu a sentença do processo que ${p.nome} moveu contra o testamento de ${a.pai}. O juiz pediu que as duas partes estivessem presentes.`,
          opcoes: [{ t: 'Ouvir a sentença', f: () => {
            if (P(ch)) { p.rel = Math.min(p.rel, 5); a.cap = 3; a.prox = V.idade + R(5, 10); reg({ icone: '⚖️', texto: `Venceu na justiça a briga de herança contra ${p.nome}.`, peso: 3, tipo: 'arco' }); return `O testamento foi mantido. Você ganhou, e ${p.nome} saiu do fórum sem olhar para trás.`; }
            if (perda > 0) din(-perda);
            p.rel = clamp(p.rel - 5); a.cap = 3; a.prox = V.idade + R(5, 10);
            reg({ icone: '⚖️', texto: `Perdeu a briga de herança para ${p.nome}${perda ? ` e teve que pagar ${fmtCurto(perda)}` : ''}.`, peso: 3, tipo: 'arco' });
            return `O juiz deu razão a ${p.nome}.${perda ? ` Você teve que pagar ${fmt(perda)}.` : ''}`;
          } }] };
      }
      if (!P(0.5)) { fimArco(a, 'eterna', null); return null; }
      return { ...base, capitulo: 'Capítulo 3 de 3', texto: `Anos depois da briga, ${p.nome} apareceu no seu aniversário, com um bolo na mão e os olhos vermelhos. "${a.pai === 'sua mãe' ? 'A mãe' : 'O pai'} ia odiar ver a gente assim."`,
        opcoes: [
          { t: `Abraçar ${p.nome}`, f: () => { p.rel = clamp(p.rel + 35); mod({ feliz: 8 }); fimArco(a, 'paz', { texto: `Fez as pazes com ${p.nome} depois da briga de herança.`, peso: 3 }); return 'Vocês choraram abraçados no portão. A herança nunca valeu isso.'; } },
          { t: 'Fechar a porta', ruim: true, f: () => { p.rel = clamp(p.rel - 10); fimArco(a, 'eterna', { texto: `Fechou a porta para ${p.nome}. A briga de herança virou rixa de família.`, peso: 2 }); return 'Você fechou a porta. O bolo ficou no degrau.'; } },
        ] };
    }
    // tipo 'contestar': o herdeiro foi o injustiçado
    if (a.cap === 1) {
      const op = [{ t: `Contestar na justiça (advogado: ${fmtCurto(advog)})`, f: () => { din(-Math.min(advog, Math.max(0, V.dinheiro))); if (p) p.rel = clamp(p.rel - 15); a.cap = 2; a.prox = V.idade + R(2, 3); return 'Você entrou com o processo. Agora é esperar.'; } }];
      if (p) op.push({ t: `Conversar com ${p.nome}`, f: () => {
        if (P(p.rel / 110)) { const x = Math.round(a.dif * 0.3); if (x > 0) comCatT('heranca', () => din(x)); p.rel = clamp(p.rel + 10); fimArco(a, 'paz', { texto: `${p.nome} dividiu a herança com você depois de uma conversa franca.`, peso: 3 }); return `${p.nome} concordou em dividir: ${fmt(x)} para você. E um abraço.`; }
        p.rel = clamp(p.rel - 10); fimArco(a, 'magoa', { texto: `Pediu a ${p.nome} que dividisse a herança e ouviu um não.`, peso: 2 }); return `${p.nome} disse que a vontade de ${a.pai} tem que ser respeitada.`;
      } });
      op.push({ t: 'Aceitar e seguir em frente', f: () => { karma(3); mod({ feliz: -3 }); fimArco(a, 'aceitou', { texto: `Aceitou, sem brigar, ter ficado com menos na herança de ${a.pai}.`, peso: 2 }); return 'Você guardou a mágoa numa gaveta e seguiu em frente.'; } });
      return { ...base, capitulo: 'Capítulo 1 de 2', texto: `O testamento de ${a.pai} te deixou bem menos do que ${a.alvo} recebeu. No cartório, todo mundo evitou olhar para você.`, opcoes: op };
    }
    return { ...base, capitulo: 'Capítulo 2 de 2', texto: `Saiu a sentença do seu processo contra o testamento de ${a.pai}.`,
      opcoes: [{ t: 'Ouvir a sentença', f: () => {
        if (P(0.45)) { const x = Math.round(a.dif * 0.5); if (x > 0) comCatT('heranca', () => din(x)); if (p) p.rel = Math.min(p.rel, 5); fimArco(a, 'venceu', { texto: `Venceu o processo contra o testamento e recebeu ${fmtCurto(x)}.`, peso: 3 }); return `O juiz te deu razão: ${fmt(x)} a mais. ${p ? `${p.nome} nunca te perdoou.` : ''}`.trim(); }
        fimArco(a, 'perdeu', { texto: `Perdeu o processo contra o testamento de ${a.pai}.`, peso: 2 }); mod({ feliz: -5 }); return 'O testamento foi mantido. Você perdeu o processo e as custas.';
      } }] };
  }

  // ---------- o ano
  function ano() {
    const t = T();
    if (!t || V.morto) return;
    if (t.seguro) { t.seguro.premio = premioSeguro(t.seguro.capital, V.idade); comCatT('sucessao', () => din(-t.seguro.premio)); }
    if (t.holding) comCatT('sucessao', () => din(-3000));   // contador da holding
    if (t.pend && V.idade >= t.pend.libera) {
      const v = t.pend.valor; t.pend = null;
      comCatT('heranca', () => din(v));
      add(`🕊️ O inventário terminou: foram liberados ${fmt(v)} da herança.`, 'money');
    }
    if (V.soc && V.soc.preso) return;
    const decidiu = fila.some((m) => (m.opcoes || []).filter((o) => !o.off).length >= 2);
    if (decidiu) return;
    // o arco da briga de herança
    if (t.arco && V.idade >= t.arco.prox && V.idade >= 18) { const m = capitulo(t.arco); if (m) { fila.push(m); return; } }
    // oferta do testamento: aos 60, de novo aos 70, ou após um diagnóstico depois dos 40
    if (!t.feito && filhosVivos().length && V.idade >= 18) {
      const diag = V.doencas.length > 0 && V.idade >= 40 && !t.ofertas.diag;
      const k = V.idade >= 70 && !t.ofertas.a70 ? 'a70' : V.idade >= 60 && !t.ofertas.a60 ? 'a60' : diag ? 'diag' : null;
      if (k) { t.ofertas[k] = V.idade; if (k === 'diag') t.ofertas.a60 = t.ofertas.a60 || (V.idade >= 60 ? V.idade : 0); abrir(); }
    }
  }

  MODULOS.push({
    id: 'testamento',
    migrar() { if (V) T(); if (S && S.fundacoes !== undefined && !Array.isArray(S.fundacoes)) S.fundacoes = []; },
    nascer() { V.testamento = novo(); },
    ano,
    heranca: aoHerdar,
    herdar,
    morrer() { try { if (V) prepararMorte(); } catch (e) { console.error('testamento.morrer', e); } },
  });

  globalThis.TESTAMENTO = {
    CAUSAS, pode, herdeiros, definir, doarEmVida, holding, seguro, previa, abrir, abrirPlanejamento,
    estado() {
      const t = T();
      if (!t) return null;
      return { feito: !!t.feito, idade: t.idade, partes: { ...t.partes }, causa: t.causa, holding: !!t.holding, custoHolding: custoHolding(),
        seguro: t.seguro ? { ...t.seguro, ativo: true } : { ativo: false, capital: 0, premio: 0 }, doacoes: { ...t.doacoes },
        pendente: t.pend ? { ...t.pend } : null, taxas: { ...taxas() } };
    },
    leitura() { const t = V && V.testamento; return t && Array.isArray(t.leitura) ? t.leitura.map((x) => ({ ...x })) : null; },
    briga() { const t = V && V.testamento; return t && t.arco ? { ...t.arco } : null; },
    fundacoes: () => (Array.isArray(S.fundacoes) ? S.fundacoes.slice() : []),
  };
})();
