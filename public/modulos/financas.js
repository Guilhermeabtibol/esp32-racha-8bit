// =====================================================================
//  Módulo: crédito, dívidas, financiamentos e mudar de cidade/país
//  V.fin: score, cartão, dívidas (empréstimo e financiamentos), nome sujo
//  V.local: país, idiomas, países onde já morou
// =====================================================================
'use strict';
(function () {
  // ---------- modal seguro (igual ao de familia.js)
  function abrirModal(m) {
    fila.push(m);
    Promise.resolve().then(() => { if (!modalAberto) proximoModal(); });
  }

  // ---------- custo de vida e salários por cidade (x média nacional)
  const CIDADE_MULT = {
    'São Paulo': [1.35, 1.3], 'Rio de Janeiro': [1.3, 1.2], 'Brasília': [1.3, 1.35], 'Florianópolis': [1.25, 1.15],
    'Curitiba': [1.15, 1.1], 'Porto Alegre': [1.15, 1.1], 'Belo Horizonte': [1.1, 1.05], 'Vitória': [1.05, 1.0],
    'Goiânia': [1.0, 1.0], 'Cuiabá': [1.0, 1.0], 'Campo Grande': [0.95, 0.95], 'Manaus': [0.95, 0.95],
    'Belém': [0.9, 0.9], 'Salvador': [0.95, 0.9], 'Recife': [0.95, 0.9], 'Fortaleza': [0.9, 0.88],
    'Natal': [0.9, 0.88], 'Porto Velho': [0.9, 0.9],
  };
  const multCidade = (c) => CIDADE_MULT[c] || [1, 1];

  // ---------- países (custo e salário em reais, x Brasil)
  const PAISES = [
    { id: 'PT', nome: 'Portugal', bandeira: '🇵🇹', cidade: 'Lisboa', idioma: 'pt', custo: 1.6, sal: 1.7, visto: 0.75 },
    { id: 'AR', nome: 'Argentina', bandeira: '🇦🇷', cidade: 'Buenos Aires', idioma: 'es', custo: 0.85, sal: 0.65, visto: 0.95 },
    { id: 'US', nome: 'Estados Unidos', bandeira: '🇺🇸', cidade: 'Orlando', idioma: 'en', custo: 3.2, sal: 4.0, visto: 0.3 },
    { id: 'CA', nome: 'Canadá', bandeira: '🇨🇦', cidade: 'Toronto', idioma: 'en', custo: 2.6, sal: 3.0, visto: 0.5 },
    { id: 'IE', nome: 'Irlanda', bandeira: '🇮🇪', cidade: 'Dublin', idioma: 'en', custo: 2.8, sal: 3.2, visto: 0.5 },
    { id: 'DE', nome: 'Alemanha', bandeira: '🇩🇪', cidade: 'Berlim', idioma: 'de', custo: 2.5, sal: 3.0, visto: 0.45 },
    { id: 'JP', nome: 'Japão', bandeira: '🇯🇵', cidade: 'Tóquio', idioma: 'ja', custo: 2.6, sal: 2.8, visto: 0.35 },
    { id: 'AU', nome: 'Austrália', bandeira: '🇦🇺', cidade: 'Sydney', idioma: 'en', custo: 3.0, sal: 3.4, visto: 0.4 },
  ];
  const IDIOMAS = { en: 'Inglês', es: 'Espanhol', de: 'Alemão', ja: 'Japonês', fr: 'Francês' };
  const paisAtual = () => (V.local && V.local.pais !== 'BR' ? PAISES.find((p) => p.id === V.local.pais) : null);
  const fluencia = (p) => (p.idioma === 'pt' ? 100 : (V.local.idiomas[p.idioma] || 0));

  // ---------- crédito
  const fin = () => V.fin;
  const nomeSujo = () => !!(V && V.fin && V.fin.sujo > 0);
  globalThis.nomeSujo = nomeSujo;
  const totalDividas = () => (V.fin ? V.fin.divs.reduce((s, d) => s + d.saldo, 0) + (V.fin.cartao ? V.fin.cartao.fatura : 0) : 0);
  globalThis.totalDividas = totalDividas;
  function rendaAnual() {
    let r = 0;
    if (V.trab) r += V.trab.salario * 0.85;
    if (V.aposentado) r += V.pensao || 0;
    (V.empresas || []).forEach((e) => { if (e.ultimo && e.ultimo.lucro > 0) r += e.ultimo.lucro * 0.5; });
    return r;
  }
  const price = (L, i, n) => (i <= 0 ? L / n : (L * i) / (1 - Math.pow(1 + i, -n)));
  const taxaDe = (tipo) => {
    const ruim = (1000 - fin().score) / 1000;
    if (tipo === 'imovel') return 0.09 + ruim * 0.06;
    if (tipo === 'veiculo') return 0.18 + ruim * 0.25;
    return 0.30 + ruim * 0.7;
  };
  const pct = (x) => `${Math.round(x * 100)}%`;
  const faixaScore = (s) => (s >= 800 ? 'excelente' : s >= 600 ? 'bom' : s >= 400 ? 'regular' : s >= 200 ? 'baixo' : 'muito baixo');

  function podeCredito() {
    if (V.idade < 18) return 'Só maiores de 18 podem pedir crédito.';
    if (nomeSujo()) return 'Com o nome sujo, nenhum banco te dá crédito.';
    if (fin().score < 300) return `Seu score (${fin().score}) está baixo demais para crédito.`;
    return '';
  }
  function aprova(parcela) {
    const r = rendaAnual() + Math.max(0, V.dinheiro) / 10;
    const ja = fin().divs.reduce((s, d) => s + d.parcela, 0);
    return parcela + ja <= r * 0.35;
  }

  // nome sujo: a negativação dura 5 anos e não se renova; as dívidas atrasadas
  // viram cobrança (sem juros), com penhora de parte do dinheiro, e prescrevem no fim
  function negativar(motivo) {
    const f = fin();
    f.score = Math.min(f.score, 150);
    if (f.cartao) f.cartao.bloqueado = true;
    if (f.sujo) return;
    add(`🚫 Seu nome foi para o SPC/Serasa: ${motivo}.`, 'bad');
    f.sujo = 5;
    mod({ feliz: -8 });
  }

  function pedirCartao() {
    const erro = podeCredito();
    if (erro) return erro;
    const limite = Math.round(Math.max(1000, Math.min(200000, fin().score * 20 + rendaAnual() * 0.15)) / 100) * 100;
    fin().cartao = { limite, fatura: 0, bloqueado: false };
    return `💳 Cartão aprovado com limite de ${fmt(limite)}!`;
  }
  const livreCartao = () => (fin().cartao && !fin().cartao.bloqueado ? Math.max(0, fin().cartao.limite - fin().cartao.fatura) : 0);
  function comprasCartao(v) {
    if (v > livreCartao()) return 'Limite insuficiente.';
    fin().cartao.fatura += v;
    mod({ feliz: v >= 15000 ? 10 : v >= 5000 ? 6 : 3 });
    return `🛍️ Você torrou ${fmt(v)} no cartão em ${pick(['roupas', 'eletrônicos', 'restaurantes', 'presentes', 'uma viagem de fim de semana', 'móveis novos'])}.`;
  }
  function saqueCartao(v) {
    if (v > livreCartao()) return 'Limite insuficiente.';
    fin().cartao.fatura += Math.round(v * 1.12);
    din(v);
    return `🏧 Você sacou ${fmt(v)} no cartão (tarifa de 12% na fatura).`;
  }
  function pagarFatura() {
    const c = fin().cartao;
    const v = Math.min(c.fatura, Math.max(0, V.dinheiro));
    if (v <= 0) return 'Você não tem dinheiro para pagar a fatura.';
    din(-v); c.fatura -= v;
    return c.fatura > 0 ? `Você pagou ${fmt(v)} da fatura. Faltam ${fmt(c.fatura)}.` : `💳 Fatura quitada (${fmt(v)}).`;
  }

  function novaDivida(tipo, nome, L, anos, uid) {
    const f = fin();
    const juros = taxaDe(tipo);
    const d = { id: ++f.seq, tipo, nome, saldo: L, parcela: Math.round(price(L, juros, anos)), anos, juros, atraso: 0, uid: uid || null };
    f.divs.push(d);
    return d;
  }
  function limiteEmprestimo() { return Math.round(Math.max(0, Math.min(fin().score * 80 + rendaAnual() * 0.6, 500000)) / 1000) * 1000; }
  function emprestimo(v, anos) {
    const erro = podeCredito();
    if (erro) return erro;
    const juros = taxaDe('pessoal');
    const parcela = Math.round(price(v, juros, anos));
    if (v > limiteEmprestimo() || !aprova(parcela)) { fin().score = Math.max(0, fin().score - 10); return `❌ O banco negou: a parcela de ${fmt(parcela)}/ano não cabe na sua renda.`; }
    novaDivida('pessoal', 'Empréstimo pessoal', v, anos);
    din(v);
    return `🏦 Empréstimo de ${fmt(v)} aprovado: ${anos} parcelas de ${fmt(parcela)}/ano (juros de ${pct(juros)} ao ano).`;
  }
  function quitar(id) {
    const f = fin();
    const d = f.divs.find((x) => x.id === id);
    if (!d) return '';
    if (V.dinheiro < d.saldo) return `Você precisa de ${fmt(d.saldo)} para quitar.`;
    din(-d.saldo);
    f.divs = f.divs.filter((x) => x !== d);
    f.score = Math.min(1000, f.score + 30);
    return `✅ Você quitou: ${d.nome}.`;
  }

  function itemFinanciavel(chave) {
    const [tipo, id] = chave.split(':');
    const x = tipo === 'veiculo' ? VEICULOS.find((i) => i.id === id) : imovelInfo(id);
    return { tipo, id, x };
  }
  function financiar(chave, entradaPct, anos) {
    const { tipo, id, x } = itemFinanciavel(chave);
    const erro = podeCredito();
    if (erro) return erro;
    const entrada = Math.round(x.preco * entradaPct);
    if (V.dinheiro < entrada) return `Você precisa de ${fmt(entrada)} de entrada.`;
    const L = x.preco - entrada;
    const parcela = Math.round(price(L, taxaDe(tipo), anos));
    if (!aprova(parcela)) { fin().score = Math.max(0, fin().score - 10); return `❌ Financiamento negado: a parcela de ${fmt(parcela)}/ano compromete mais de 35% da sua renda.`; }
    din(-entrada);
    const uid = 'b' + (++fin().seq);
    let extra = '';
    if (tipo === 'veiculo') V.bens.push({ tipo, id, nome: x.nome, compra: x.preco, anos: 0, uid });
    else {
      const moro = !x.com && !imoveis().some((b) => b.moro);
      V.bens.push({ tipo, id, nome: x.nome, valor: x.preco, moro, alugado: !moro, uid });
      if (moro) { V.moraComPais = false; extra = ' Você se mudou para lá.'; } else extra = ' Ele foi colocado para alugar.';
    }
    const d = novaDivida(tipo, `Financiamento: ${x.nome}`, L, anos, uid);
    mod({ feliz: R(4, 10) });
    return `🔑 ${x.nome} financiado(a)! Entrada de ${fmt(entrada)} e ${anos} parcelas de ${fmt(d.parcela)}/ano.${extra}`;
  }

  function anoCredito() {
    const f = fin();
    if (V.idade < 18) return;
    if (!f.score) f.score = 500;
    let teveConta = false, emDia = true;
    const resumo = [];
    // dívidas parceladas
    for (const d of [...f.divs]) {
      teveConta = true;
      if (d.cobranca) continue;
      if (V.dinheiro >= d.parcela) {
        din(-d.parcela);
        d.saldo = Math.max(0, Math.round(d.saldo * (1 + d.juros) - d.parcela));
        d.anos--; d.atraso = 0;
        resumo.push(d.parcela);
      } else {
        emDia = false;
        d.saldo = Math.round(d.saldo * (1 + d.juros));
        d.atraso++;
        f.score = Math.max(0, f.score - 90);
        add(`⚠️ Você não conseguiu pagar a parcela de ${d.nome.toLowerCase()}.`, 'bad');
      }
      if (d.saldo <= 1) { f.divs = f.divs.filter((x) => x !== d); f.score = Math.min(1000, f.score + 40); add(`✅ ${d.nome} quitado!`, 'good'); continue; }
      if (d.anos <= 0) { d.anos = 2; d.parcela = Math.round(price(d.saldo, d.juros, 2)); }
      if (d.atraso >= 2) {
        const bem = d.uid ? V.bens.find((b) => b.uid === d.uid) : null;
        if (bem) {
          const abate = Math.round(valorBem(bem) * 0.7);
          V.bens = V.bens.filter((b) => b !== bem);
          if (bem.moro) V.moraComPais = false;
          d.saldo = Math.max(0, d.saldo - abate);
          d.uid = null;
          add(`🏦 O banco retomou ${bem.nome.toLowerCase()} por falta de pagamento.`, 'bad');
          mod({ feliz: -10 });
        }
        d.cobranca = true; d.parcela = 0; d.anos = 0;
        if (d.saldo <= 1) f.divs = f.divs.filter((x) => x !== d);
        negativar(`atraso em ${d.nome.toLowerCase()}`);
      }
    }
    if (resumo.length) add(`🏦 Parcelas do ano: -${fmt(resumo.reduce((s, x) => s + x, 0))}`, 'money');
    // fatura do cartão
    const c = f.cartao;
    if (c && c.fatura > 0 && !f.sujo) {
      teveConta = true;
      if (V.dinheiro >= c.fatura) { din(-c.fatura); add(`💳 Fatura do cartão paga: -${fmt(c.fatura)}`, 'money'); c.fatura = 0; }
      else {
        emDia = false;
        const pago = Math.max(0, V.dinheiro);
        din(-pago);
        c.fatura = Math.round((c.fatura - pago) * (f.sujo ? 1 : 1.8));   // rotativo do cartão (congela na cobrança)
        f.score = Math.max(0, f.score - 70);
        add(`💳 Você não pagou a fatura toda. Os juros do rotativo levaram o saldo para ${fmt(c.fatura)}.`, 'bad');
        if (c.fatura > c.limite * 1.5) negativar('fatura do cartão atrasada');
      }
    }
    // nome sujo: cobrança penhora parte do dinheiro e, depois de 5 anos, a dívida prescreve
    if (f.sujo > 0) {
      const div = (c ? c.fatura : 0) + f.divs.filter((d) => d.cobranca).reduce((s, d) => s + d.saldo, 0);
      if (div > 0 && V.dinheiro > 0) {
        let v = Math.min(Math.round(V.dinheiro * 0.3), div);
        din(-v);
        add(`⚖️ A cobrança bloqueou ${fmt(v)} da sua conta para pagar dívidas.`, 'bad');
        if (c) { const a = Math.min(v, c.fatura); c.fatura -= a; v -= a; }
        for (const d of f.divs) if (d.cobranca) { const a = Math.min(v, d.saldo); d.saldo -= a; v -= a; }
        f.divs = f.divs.filter((d) => d.saldo > 1);
      }
      mod({ feliz: -3 });
      f.sujo--;
      if (!f.sujo) {
        if (c) { c.fatura = 0; }
        f.divs = f.divs.filter((d) => !d.cobranca);
        add('📄 Suas dívidas antigas prescreveram e seu nome saiu do SPC.', 'good');
      }
    } else if (teveConta && emDia) f.score = Math.min(1000, f.score + R(15, 35));
    else if (!teveConta) f.score = Math.min(1000, f.score + 5);
    if (c && c.bloqueado && !f.sujo && c.fatura <= 0 && f.score >= 400) c.bloqueado = false;
  }

  // ---------- cidade e país
  const CUSTO_MUDANCA = 6000;
  function perdeEmprego(motivo) {
    if (!V.trab) return '';
    const cargo = V.trab.cargo;
    V.trab = null;
    return ` Você deixou o cargo de ${cargo}${motivo ? ' ' + motivo : ''}.`;
  }
  function mudarCidade(cidade) {
    if (V.dinheiro < CUSTO_MUDANCA) return `A mudança custa ${fmt(CUSTO_MUDANCA)}.`;
    din(-CUSTO_MUDANCA);
    let extra = '';
    if (V.trab && !V.trab.publico && P(0.5)) extra = ' A empresa aceitou sua transferência!';
    else extra = perdeEmprego('');
    V.cidade = cidade;
    V.moraComPais = false;
    imoveis().forEach((b) => { if (b.moro) { b.moro = false; b.alugado = true; } });
    mod({ feliz: R(2, 6) });
    return `🚚 Você se mudou para ${cidade}.${extra}`;
  }
  function chanceVisto(p) {
    return clamp((p.visto + fluencia(p) / 250 + (V.edu.form >= 3 ? 0.12 : 0) + (V.dinheiro > 50000 ? 0.08 : 0) - (nomeSujo() ? 0.1 : 0)) * 100, 3, 97) / 100;
  }
  const custoExterior = (p) => Math.round(8000 + p.custo * 6000);
  function emigrar(id) {
    const p = PAISES.find((x) => x.id === id);
    const custo = custoExterior(p);
    if (V.dinheiro < custo) return `Você precisa de ${fmt(custo)} para a mudança.`;
    din(-1500);
    if (!P(chanceVisto(p))) { mod({ feliz: -5 }); return `🛂 O visto para ${p.nome} foi negado. Você perdeu R$ 1.500 de taxas.`; }
    din(-(custo - 1500));
    let extra = '';
    if (V.trab && V.trab.id === 'dev' && P(0.5)) { V.local.remoto = true; extra = ' Você continua trabalhando remoto para o Brasil.'; }
    else extra = perdeEmprego('no Brasil');
    (V.empresas || []).forEach((e) => { e.dedic = 'distante'; });
    if ((V.empresas || []).length) extra += ' Suas empresas ficaram com gerentes.';
    V.local.pais = p.id; V.local.anosFora = 0;
    if (!V.local.paises.includes(p.id)) V.local.paises.push(p.id);
    V.local.cidadeBR = V.local.cidadeBR || V.cidade;
    V.cidade = `${p.cidade} (${p.nome})`;
    V.moraComPais = false;
    imoveis().forEach((b) => { if (b.moro) { b.moro = false; b.alugado = true; } });
    mod({ feliz: R(5, 12) });
    return `✈️ ${p.bandeira} Você se mudou para ${p.cidade}, ${p.nome}!${extra}`;
  }
  function voltarBrasil(cidade) {
    const custo = 8000;
    if (V.dinheiro < custo) return `A volta custa ${fmt(custo)}.`;
    din(-custo);
    let extra = V.local.remoto ? '' : perdeEmprego('lá fora');
    V.local.pais = 'BR'; V.local.remoto = false; V.local.anosFora = 0;
    V.cidade = cidade;
    mod({ feliz: R(4, 10) });
    return `🇧🇷 Você voltou para o Brasil e foi morar em ${cidade}.${extra}`;
  }

  // ---------- modais
  function modalCartao() {
    const c = fin().cartao;
    const livre = livreCartao();
    const op = [];
    [2000, 5000, 15000].forEach((v) => op.push({ t: `🛍️ Gastar ${fmtCurto(v)}`, off: v > livre, f: () => comprasCartao(v) }));
    const saque = Math.min(livre, 20000);
    if (saque >= 500) op.push({ t: `🏧 Sacar ${fmtCurto(Math.round(saque / 1.12 / 100) * 100)}`, f: () => saqueCartao(Math.round(saque / 1.12 / 100) * 100) });
    if (c.fatura > 0) op.push({ t: `Pagar fatura (${fmtCurto(c.fatura)})`, off: V.dinheiro <= 0, f: pagarFatura });
    op.push({ t: 'Fechar', f: () => '' });
    abrirModal({ titulo: '💳 Cartão de crédito', html: `<div class="fin-info"><div class="row-between"><span>Limite</span><b>${fmt(c.limite)}</b></div>
      <div class="row-between"><span>Fatura atual</span><b>${fmt(c.fatura)}</b></div><div class="row-between"><span>Disponível</span><b>${fmt(livre)}</b></div>
      <p class="mini">A fatura vence no fim do ano. O que não for pago vira rotativo, com juros de 80% ao ano.</p></div>`, opcoes: op });
  }
  function modalEmprestimo() {
    const erro = podeCredito();
    if (erro) return toast(erro);
    const max = limiteEmprestimo();
    const vals = [5000, 20000, 50000, 150000].filter((v) => v <= max);
    if (!vals.length) return toast('O banco não liberou empréstimo para você agora.');
    const j = taxaDe('pessoal');
    abrirModal({ titulo: '🏦 Empréstimo pessoal', texto: `Juros de ${pct(j)} ao ano (depende do seu score). Pagamento em 3 anos.`,
      opcoes: [...vals.map((v) => ({ t: `${fmtCurto(v)} · 3x ${fmtCurto(Math.round(price(v, j, 3)))}`, f: () => emprestimo(v, 3) })), { t: 'Cancelar', f: () => '' }] });
  }
  function modalFinanciar() {
    const erro = podeCredito();
    if (erro) return toast(erro);
    const itens = [...VEICULOS.map((v) => 'veiculo:' + v.id), ...IMOVEIS.map((i) => 'imovel:' + i.id), ...IMOVEIS_COM.map((i) => 'imovel:' + i.id)];
    abrirModal({ titulo: '🔑 O que você quer financiar?', texto: 'Entrada mínima de 20%. O bem é seu, mas o banco pode retomá-lo se você atrasar duas parcelas.',
      opcoes: [...itens.map((k) => { const { x } = itemFinanciavel(k); return { t: `${x.icone} ${x.nome} · ${fmtCurto(x.preco)}`, off: V.dinheiro < x.preco * 0.2, f: () => { fila.push(modalPlano(k)); return ''; } }; }),
        { t: 'Cancelar', f: () => '' }] });
  }
  function modalPlano(chave) {
    const { tipo, x } = itemFinanciavel(chave);
    const j = taxaDe(tipo);
    const prazos = tipo === 'veiculo' ? [3, 5] : [15, 30];
    const op = [];
    for (const e of [0.2, 0.5]) for (const n of prazos) {
      const ent = Math.round(x.preco * e);
      const parc = Math.round(price(x.preco - ent, j, n));
      op.push({ t: `Entrada ${fmtCurto(ent)} · ${n}x ${fmtCurto(parc)}`, off: V.dinheiro < ent, f: () => financiar(chave, e, n) });
    }
    op.push({ t: 'Cancelar', f: () => '' });
    return { titulo: `${x.icone} Financiar ${x.nome}`, texto: `Preço: ${fmt(x.preco)}. Juros de ${pct(j)} ao ano. Parcelas anuais.`, opcoes: op };
  }
  function modalCidade() {
    if (V.idade < 18) return toast('Quem decide a mudança são seus pais.');
    abrirModal({ titulo: '🚚 Mudar de cidade', texto: `A mudança custa ${fmt(CUSTO_MUDANCA)}. Você pode perder o emprego.${V.trab && V.trab.publico ? ' Servidor público precisa pedir exoneração.' : ''}`,
      opcoes: [...CIDADES.filter((c) => c !== V.cidade).map((c) => { const [cu, sa] = multCidade(c); return { t: `${c} · custo x${cu.toFixed(2).replace('.', ',')} · salário x${sa.toFixed(2).replace('.', ',')}`, f: () => mudarCidade(c) }; }),
        { t: 'Cancelar', f: () => '' }] });
  }
  function modalExterior() {
    if (V.idade < 18) return toast('Você ainda é menor de idade.');
    abrirModal({ titulo: '✈️ Morar no exterior', texto: 'Salários e custos são bem diferentes. Falar a língua ajuda no visto e no emprego. Você deixa o emprego atual.',
      opcoes: [...PAISES.map((p) => ({ t: `${p.bandeira} ${p.nome} · visto ~${pct(chanceVisto(p))} · ${fmtCurto(custoExterior(p))}`, f: () => emigrar(p.id) })),
        { t: 'Cancelar', f: () => '' }] });
  }
  function modalVoltar() {
    abrirModal({ titulo: '🇧🇷 Voltar ao Brasil', texto: 'Escolha a cidade. A volta custa R$ 8.000.',
      opcoes: [...CIDADES.map((c) => ({ t: c, f: () => voltarBrasil(c) })), { t: 'Cancelar', f: () => '' }] });
  }
  function modalIdioma() {
    const custo = V.idade < 18 ? 0 : 2500;
    abrirModal({ titulo: '🗣️ Curso de idioma', texto: custo ? `Um ano de curso custa ${fmt(custo)}.` : 'Seus pais pagam o curso.',
      opcoes: [...Object.entries(IDIOMAS).map(([id, n]) => ({ t: `${n} (${V.local.idiomas[id] || 0}%)`, off: V.dinheiro < custo, f: () => {
        din(-custo); const g = R(6, 12) + Math.round(V.st.intel / 25);
        V.local.idiomas[id] = clamp((V.local.idiomas[id] || 0) + g);
        mod({ intel: 1 });
        return `🗣️ Seu ${n.toLowerCase()} melhorou: agora ${V.local.idiomas[id]}%.`;
      } })), { t: 'Cancelar', f: () => '' }] });
    return '';
  }

  // ---------- seção em Bens
  function secaoBens() {
    const f = fin();
    const p = paisAtual();
    const [cu, sa] = p ? [p.custo, p.sal] : multCidade(V.cidade);
    const idi = Object.entries(V.local.idiomas).filter(([, v]) => v > 0).map(([k, v]) => `${IDIOMAS[k]} ${v}%`).join(' · ');
    let h = `<section class="fin-secao"><h3>🌎 Onde você mora</h3><div class="card fin-local">
      <div class="row-between"><b>${p ? p.bandeira : '🇧🇷'} ${esc(V.cidade)}</b>${p ? `<span class="tag">${V.local.anosFora || 0} ${V.local.anosFora === 1 ? 'ano' : 'anos'} fora</span>` : ''}</div>
      <div class="mini">Custo de vida x${cu.toFixed(2).replace('.', ',')} · salários x${sa.toFixed(2).replace('.', ',')}${p && p.idioma !== 'pt' ? ` · fluência em ${IDIOMAS[p.idioma].toLowerCase()}: ${fluencia(p)}%` : ''}${V.local.remoto ? ' · trabalho remoto' : ''}</div>
      ${idi ? `<div class="mini">🗣️ ${idi}</div>` : ''}
      ${V.idade >= 18 ? `<div class="acts">${p ? '<button class="btn" data-fin="voltar">🇧🇷 Voltar ao Brasil</button>' : '<button class="btn" data-fin="cidade">🚚 Mudar de cidade</button>'}<button class="btn" data-fin="exterior">✈️ ${p ? 'Outro país' : 'Morar no exterior'}</button></div>` : ''}
    </div>`;
    if (V.idade < 18) return h + '</section>';
    const sc = f.score || 500;
    h += `<h3>🏦 Crédito</h3><div class="card fin-credito">
      <div class="stat"><span>Score ${sc}</span>${barra(sc / 10)}<b>${faixaScore(sc)}</b></div>
      ${f.sujo ? `<div class="tag fin-sujo">🚫 Nome sujo por mais ${f.sujo} ${f.sujo === 1 ? 'ano' : 'anos'}</div>` : ''}
      ${f.cartao ? `<div class="row-between"><span>💳 Cartão${f.cartao.bloqueado ? ' (bloqueado)' : ''}</span><b>fatura ${fmt(f.cartao.fatura)} / ${fmtCurto(f.cartao.limite)}</b></div>` : ''}
      <div class="acts">
        ${f.cartao ? `<button class="btn" data-fin="cartao" ${f.cartao.bloqueado && !f.cartao.fatura ? 'disabled' : ''}>💳 Cartão</button>` : '<button class="btn" data-fin="pedirCartao">💳 Pedir cartão</button>'}
        <button class="btn" data-fin="emprestimo">🏦 Empréstimo</button>
        <button class="btn" data-fin="financiar">🔑 Financiar</button>
      </div></div>`;
    if (f.divs.length) {
      h += `<h3>📉 Dívidas · ${fmt(totalDividas())}</h3><div class="list">${f.divs.map((d) => `<div class="item fin-divida ${d.atraso || d.cobranca ? 'fin-atraso' : ''}">
        <div><b>${esc(d.nome)}</b><div class="mini">Saldo ${fmt(d.saldo)} · ${d.cobranca ? '⚖️ em cobrança' : `${d.anos}x ${fmtCurto(d.parcela)}/ano · juros ${pct(d.juros)}${d.atraso ? ` · ⚠️ ${d.atraso} ${d.atraso === 1 ? 'parcela atrasada' : 'parcelas atrasadas'}` : ''}`}</div></div>
        <button class="btn small" data-fin-quitar="${d.id}" ${V.dinheiro < d.saldo ? 'disabled' : ''}>Quitar</button></div>`).join('')}</div>`;
    }
    return h + '</section>';
  }

  // ---------- eventos de quem mora fora
  const fora = () => V.local && V.local.pais !== 'BR';
  EVENTOS.push(
    { id: 'fin_inverno', min: 18, max: 99, p: 0.15, cond: () => fora() && ['CA', 'DE', 'JP', 'IE', 'US'].includes(V.local.pais),
      run: () => { mod({ feliz: -4, saude: -2 }); return `🥶 O inverno em ${paisAtual().nome} foi brutal. Você sentiu falta do calor do Brasil.`; } },
    { id: 'fin_brasileiros', min: 18, max: 99, p: 0.15, cond: fora,
      run: () => { const a = novaPessoa('amigo', { idadeBase: V.idade }); mod({ feliz: 6 }); return `🇧🇷 Você conheceu ${a.nome}, outro(a) brasileiro(a) em ${paisAtual().cidade}. Viraram amigos na hora.`; } },
    { id: 'fin_comida', min: 18, max: 99, p: 0.12, cond: fora,
      run: () => ({ titulo: '🍲 Saudade de casa', texto: 'Abriu um mercado brasileiro perto de você, mas tudo custa o triplo.',
        opcoes: [
          { t: 'Comprar pão de queijo e guaraná', f: () => { din(-400); mod({ feliz: 6 }); return 'Valeu cada centavo.'; } },
          { t: 'Aguentar firme', f: () => { mod({ feliz: -2 }); return 'Você segurou a saudade.'; } },
        ] }) },
    { id: 'fin_xeno', min: 18, max: 99, p: 0.05, cond: fora,
      run: () => { mod({ feliz: -6 }); return '😞 Você ouviu um comentário preconceituoso por ser estrangeiro(a). Doeu.'; } },
    { id: 'fin_proposta_banco', min: 20, max: 70, p: 0.06, cond: () => V.fin && !nomeSujo() && V.fin.score >= 700 && !V.fin.cartao,
      run: () => ({ titulo: '💳 Cartão pré-aprovado', texto: 'O banco te ofereceu um cartão de crédito sem anuidade.',
        opcoes: [{ t: 'Aceitar', f: pedirCartao }, { t: 'Não, obrigado', f: () => 'Você recusou o cartão.' }] }) },
    { id: 'fin_golpe_emprestimo', min: 30, max: 99, p: 0.04, cond: () => V.fin && V.fin.score < 450,
      run: () => ({ titulo: '📞 Empréstimo fácil', texto: 'Ligaram oferecendo empréstimo "sem consulta ao SPC", só precisa pagar R$ 800 de taxa antes.',
        opcoes: [
          { t: 'Pagar a taxa', f: () => { din(-800); karma(-1); mod({ feliz: -6 }); return 'Era golpe. O dinheiro sumiu e ninguém atendeu mais.'; } },
          { t: 'Desligar', f: () => 'Você desligou na cara. Era golpe.' },
        ] }) },
  );

  // balanço do ano: empréstimos, saques, quitações e faturas entram como "crédito"; financiar entra como compra de bem
  const tag = (c, f) => function (...a) { return globalThis.BALANCO ? BALANCO.com(c, () => f.apply(this, a)) : f.apply(this, a); };
  emprestimo = tag('credito', emprestimo); saqueCartao = tag('credito', saqueCartao); quitar = tag('credito', quitar);
  pagarFatura = tag('credito', pagarFatura); comprasCartao = tag('avulso', comprasCartao); financiar = tag('bens', financiar);

  MODULOS.push({
    id: 'financas',
    init() {
      ATIVIDADES.push({ id: 'idioma', icone: '🗣️', nome: 'Curso de idioma', desc: 'Inglês, espanhol, alemão...', min: 8, custo: 0, max: 2, f: modalIdioma });
      // nome sujo e morar fora mexem nos requisitos
      const origReq = requisitos;
      requisitos = function (emp) {
        const falta = origReq(emp);
        if (nomeSujo() && ['policia', 'advogado', 'gestor'].includes(emp.id)) falta.push('nome limpo');
        return falta;
      };
      const origConc = reqConcurso;
      reqConcurso = function (c) {
        const falta = origConc(c);
        if (V.local && V.local.pais !== 'BR') falta.push('morar no Brasil');
        if (nomeSujo() && ['pf', 'delegado', 'juiz', 'auditor'].includes(c.id)) falta.push('nome limpo');
        return falta;
      };
    },
    migrar() {
      if (!V) return;
      V.fin = Object.assign({ score: V.idade >= 18 ? 500 : 0, cartao: null, divs: [], sujo: 0, seq: 0 }, V.fin || {});
      V.local = Object.assign({ pais: 'BR', idiomas: {}, paises: ['BR'], anosFora: 0, remoto: false }, V.local || {});
      for (const k in IDIOMAS) if (V.local.idiomas[k] === undefined) V.local.idiomas[k] = 0;
    },
    herdar(velho) {
      // o herdeiro começa com crédito limpo, mas mantém o país onde a família vivia
      V.local.pais = velho.local ? velho.local.pais : 'BR';
      V.local.paises = [V.local.pais === 'BR' ? 'BR' : V.local.pais];
      const pv = velho.local && PAISES.find((p) => p.id === velho.local.pais);
      if (pv) { V.local.cidadeBR = velho.local.cidadeBR; if (pv.idioma !== 'pt') V.local.idiomas[pv.idioma] = R(60, 95); }
      if (V.idade >= 18) V.fin.score = 500;
    },
    ano() {
      anoCredito();
      const p = paisAtual();
      if (p) {
        V.local.anosFora++;
        if (p.idioma !== 'pt') V.local.idiomas[p.idioma] = clamp((V.local.idiomas[p.idioma] || 0) + R(4, 10));
        if (V.local.anosFora <= 4) mod({ feliz: -R(0, 4) });
      }
    },
    patrimonio() { return V && V.fin ? -totalDividas() : 0; },
    multSalario() {
      const p = paisAtual();
      if (!p) return multCidade(V.cidade)[1];
      if (V.local.remoto) return 1;
      return p.sal * (0.55 + fluencia(p) / 220);
    },
    multCusto() { const p = paisAtual(); return p ? p.custo : multCidade(V.cidade)[0]; },
    bonusVaga() {
      const p = paisAtual();
      let b = 0;
      if (p) b -= (1 - fluencia(p) / 100) * 0.35;
      if (nomeSujo()) b -= 0.05;
      return b;
    },
    secao(aba) { return aba === 'bens' && (!globalThis.INVESTIR || INVESTIR.sub() === 'resumo') ? secaoBens() : ''; },   // com a aba Finanças, só no Resumo
    ligar() {
      const acoes = {
        pedirCartao: () => acao(pedirCartao), cartao: modalCartao, emprestimo: modalEmprestimo, financiar: modalFinanciar,
        cidade: modalCidade, exterior: modalExterior, voltar: modalVoltar,
      };
      $$('[data-fin]').forEach((b) => (b.onclick = () => acoes[b.dataset.fin] && acoes[b.dataset.fin]()));
      $$('[data-fin-quitar]').forEach((b) => (b.onclick = () => acao(() => quitar(+b.dataset.finQuitar))));
    },
  });

  // para os testes
  globalThis.finAPI = { pedirCartao, comprasCartao, saqueCartao, pagarFatura, emprestimo, financiar, quitar, mudarCidade, emigrar, voltarBrasil, PAISES, taxaDe, modalIdioma };
})();
