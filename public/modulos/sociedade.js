// Módulo: crime/justiça e política
// Registra ganchos em MODULOS (veja o comentário no topo de data.js).
// Funções do app.js só são usadas dentro dos ganchos e cliques.
'use strict';
(() => {
  const F = () => V.sexo === 'F';
  const g = (m, f) => (F() ? f : m);

  // =================================================================
  //  CRIME E JUSTIÇA (tom leve)
  // =================================================================
  const CRIMES = [
    { id: 'furto', icone: '🛒', nome: 'Furtar algo numa loja', min: 12, grav: 1, pega: 0.25,
      f: () => { const x = R(2, 30) * 10; din(x); return `Você saiu da loja com um produto de ${fmt(x)} escondido na mochila.`; } },
    { id: 'pichacao', icone: '🎨', nome: 'Pichar um muro', min: 12, grav: 1, pega: 0.2,
      f: () => { mod({ feliz: 4 }); return 'Você deixou sua "arte" num muro da cidade.'; } },
    { id: 'pirataria', icone: '💿', nome: 'Vender produtos piratas', min: 16, grav: 1, pega: 0.2,
      f: () => { const x = R(5, 30) * 100; din(x); return `Você vendeu produtos piratas na feira e lucrou ${fmt(x)}.`; } },
    { id: 'sonegacao', icone: '🧾', nome: 'Sonegar imposto de renda', min: 18, grav: 2, pega: 0.18,
      cond: () => V.trab || (V.empresas && V.empresas.length),
      f: () => { const base = V.trab ? V.trab.salario : 60000; const x = Math.round(base * R(5, 12) / 100); din(x); V.soc.ultimoGanho = x; return `Você "esqueceu" de declarar uma parte da renda e economizou ${fmt(x)} de imposto.`; } },
    { id: 'golpe', icone: '📞', nome: 'Aplicar um golpe por telefone', min: 16, grav: 3, pega: 0.3,
      f: () => { const x = R(10, 150) * 100; din(x); return `Você fingiu ser do banco e enganou uma pessoa: ${fmt(x)}.`; } },
  ];
  const NOME_CRIME = { furto: 'furto', pichacao: 'pichação', pirataria: 'venda de pirataria', sonegacao: 'sonegação fiscal',
    golpe: 'estelionato', transito: 'dirigir sem habilitação', briga: 'lesão corporal', corrupcao: 'corrupção' };

  const soc = () => V.soc;
  const condenacoes = () => soc().ficha.filter((f) => f.condenado);
  globalThis.fichaLimpa = (anos = 8) => !V.soc || !V.soc.ficha.some((f) => f.condenado && V.idade - f.idade < anos);
  const preso = () => !!(V && V.soc && V.soc.preso);
  globalThis.estaPreso = preso;

  function cometer(c) {
    usar('crime');
    karma(-R(3, 8));
    let t = c.f();
    let pega = c.pega + (temTraco('azarado') ? 0.1 : 0) - (temTraco('sortudo') ? 0.08 : 0) - sorte();
    if (soc().condicional) pega += 0.1;
    if (P(pega)) {
      t += ' 🚨 Mas você foi pego(a)!';
      add(t, 'bad');
      flagrante(c.id, c.grav);
      return '';
    }
    soc().crimes++;
    return t;
  }

  function flagrante(crime, grav) {
    const s = soc();
    if (V.idade < 18) {
      mod({ feliz: -6 });
      pais().forEach((p) => (p.rel = clamp(p.rel - 12)));
      add(`👮 Como você é menor de idade, recebeu medida socioeducativa por ${NOME_CRIME[crime]}: serviço comunitário. Seus pais ficaram furiosos.`, 'bad');
      return;
    }
    const reinc = condenacoes().length;
    const custoAdv = Math.round([0, 4000, 12000, 30000][grav] * (1 + reinc * 0.3));
    const julgar = (adv, confessou) => {
      let pena = grav + reinc * 0.8 + R(-10, 10) / 10 - (adv ? 1 : 0) - (confessou ? 0.6 : 0) - sorte() * 5;
      if (s.condicional) pena += 1.5;
      let r;
      const reg = (tipo) => s.ficha.push({ crime, idade: V.idade, condenado: true, pena: tipo });
      if (pena < 0.6) { r = '⚖️ O juiz te absolveu por falta de provas. Ufa!'; mod({ feliz: 6 }); }
      else if (pena < 1.6) { const m = [0, 2000, 8000, 15000][grav] + (crime === 'sonegacao' ? (s.ultimoGanho || 0) * 2 : 0); din(-m); reg('multa'); r = `⚖️ Você foi condenado(a) por ${NOME_CRIME[crime]} a pagar ${fmt(m)} de multa.`; mod({ feliz: -5 }); }
      else if (pena < 2.6) { reg('serviço comunitário'); s.servico = 1; r = `⚖️ Você foi condenado(a) por ${NOME_CRIME[crime]} a um ano de serviço comunitário.`; mod({ feliz: -7 }); }
      else { const anos = Math.max(1, Math.round(pena - 1.5 + R(0, grav))); reg(`${anos} ${anos === 1 ? 'ano' : 'anos'} de prisão`); r = prender(anos, crime); }
      s.condicional = 0;
      V.fama = clamp(V.fama + (V.fama > 20 ? 5 : 0));
      return r;
    };
    modal({ titulo: '⚖️ Processo', texto: `Você vai responder na justiça por ${NOME_CRIME[crime]}${reinc ? ` (e já tem ${reinc} ${reinc === 1 ? 'condenação' : 'condenações'} na ficha)` : ''}. Quem vai te defender?`,
      opcoes: [
        { t: 'Defensor(a) público(a) (grátis)', f: () => julgar(false, false) },
        { t: `Contratar advogado (${fmt(custoAdv)})`, off: V.dinheiro < custoAdv, f: () => (din(-custoAdv), julgar(true, false)) },
        ...(temTraco('honesto') ? [{ t: '😇 Confessar tudo e pedir desculpas', f: () => (karma(5), julgar(false, true)) }] : []),
      ] });
  }

  function prender(anos, crime) {
    const s = soc();
    s.preso = { total: anos, cumpridos: 0, remicao: 0, comport: 50, crime, pediu: false };
    let t = `🔒 Você foi condenado(a) por ${NOME_CRIME[crime] || crime} a ${anos} ${anos === 1 ? 'ano' : 'anos'} de prisão.`;
    if (V.trab) { t += ` Você perdeu o emprego de ${V.trab.cargo}.`; V.trab = null; }
    if (V.edu.facul) { t += ' A faculdade foi trancada.'; V.edu.facul = null; }
    if (s.pol && s.pol.cargo) t += ' ' + perderMandato('Seu mandato foi cassado.');
    (V.empresas || []).forEach((e) => (e.dedic = 'distante'));
    const p = parceiro();
    if (p) { p.rel = clamp(p.rel - 25); if (p.rel < 30 && P(0.5)) t += ' ' + terminarPorEle(p); }
    imoveis().forEach((b) => (b.moro = false));
    V.moraComPais = true;   // sem aluguel enquanto estiver preso(a)
    mod({ feliz: -20 });
    return t;
  }

  function soltar(cond) {
    const s = soc(), pr = s.preso;
    s.preso = null;
    s.condicional = cond ? Math.max(1, pr.total - pr.cumpridos - Math.floor(pr.remicao)) : 0;
    V.moraComPais = !imoveis().length && pais().length > 0;
    mod({ feliz: 15 });
    return cond ? `🚪 Você ganhou liberdade condicional! Fique longe de problemas por ${s.condicional} ${s.condicional === 1 ? 'ano' : 'anos'}.` : '🚪 Você cumpriu a pena e saiu da prisão. Vida nova!';
  }

  function anoPrisao() {
    const s = soc(), pr = s.preso;
    if (V.trab) V.trab = null;
    mod({ feliz: -6, saude: -1 });
    pr.cumpridos++;
    pr.comport = clamp(pr.comport + R(-5, 5) + (temTraco('esquentado') ? -6 : 0));
    if (P(0.04)) {
      mod({ saude: -R(8, 25) });
      add('🔥 Teve uma rebelião no presídio e você saiu machucado(a).', 'bad');
      if (P(0.03)) { morrer('ferimentos numa rebelião no presídio'); return; }
    }
    if (pr.cumpridos + Math.floor(pr.remicao) >= pr.total) { add(soltar(false), 'good'); return; }
    if (!pr.pediu && pr.cumpridos >= Math.ceil(pr.total / 3) && pr.comport >= 55) {
      pr.pediu = true;
      fila.push({ titulo: '📄 Liberdade condicional', texto: 'Seu bom comportamento permite pedir a liberdade condicional. O juiz vai analisar.',
        opcoes: [
          { t: 'Pedir a condicional', f: () => (P(0.35 + pr.comport / 150 + sorte()) ? soltar(true) : (mod({ feliz: -5 }), 'O pedido foi negado. Você vai tentar de novo mais tarde.')) },
          { t: 'Cumprir a pena inteira', f: () => 'Você preferiu cumprir a pena até o fim.' },
        ] });
    }
    if (pr.pediu && pr.cumpridos % 2 === 0) pr.pediu = false;   // pode pedir de novo
  }

  const ATIV_PRISAO = [
    { id: 'estudar', icone: '📚', nome: 'Estudar na cela', desc: 'Inteligência e reduz a pena', f: (pr) => { mod({ intel: R(2, 4) }); pr.remicao += 0.25; pr.comport = clamp(pr.comport + 3); return 'Você leu e estudou. Cada livro conta como remição de pena.'; } },
    { id: 'trabalhar', icone: '🧹', nome: 'Trabalhar na cozinha', desc: 'Um trocado e reduz a pena', f: (pr) => { const x = R(3, 9) * 100; din(x); pr.remicao += 0.25; pr.comport = clamp(pr.comport + 4); return `Você trabalhou na cozinha do presídio e ganhou ${fmt(x)}.`; } },
    { id: 'malhar', icone: '💪', nome: 'Malhar no pátio', desc: 'Saúde e aparência', f: () => { mod({ saude: R(2, 5), beleza: R(0, 2) }); return 'Você fez flexões e barras no pátio.'; } },
    { id: 'quieto', icone: '🤐', nome: 'Ficar na sua', desc: 'Bom comportamento', f: (pr) => { pr.comport = clamp(pr.comport + 8); return 'Você evitou confusão e os agentes repararam.'; } },
    { id: 'visita', icone: '☎️', nome: 'Ligar para a família', desc: 'Relacionamentos', f: () => { const ps = vivos().filter((p) => p.tipo !== 'pet' && p.tipo !== 'ex'); if (!ps.length) return 'Ninguém atendeu.'; const p = pick(ps); p.rel = clamp(p.rel + R(4, 10)); mod({ feliz: 4 }); return `Você conversou com ${p.nome} e matou a saudade.`; } },
    { id: 'briga', icone: '👊', nome: 'Arrumar briga', desc: 'Respeito... e problemas', f: (pr) => { pr.comport = clamp(pr.comport - 20); if (P(0.4)) { mod({ saude: -R(8, 15) }); return 'Você levou a pior na briga.'; } mod({ feliz: temTraco('esquentado') ? 5 : 1 }); return 'Você ganhou respeito no pavilhão, mas foi para a solitária.'; } },
  ];
  function atividadePrisao(id) {
    const a = ATIV_PRISAO.find((x) => x.id === id);
    if (usos('pr_' + id) >= 1) return toast('Você já fez isso este ano.');
    usar('pr_' + id);
    acao(() => a.f(soc().preso));
  }
  function telaPrisao() {
    const pr = soc().preso;
    const resta = Math.max(0, pr.total - pr.cumpridos - Math.floor(pr.remicao));
    return `<section class="soc-prisao"><h3>🔒 Presídio</h3>
      <div class="card soc-pena"><div class="row-between"><span>Pena</span><b>${pr.total} ${pr.total === 1 ? 'ano' : 'anos'} por ${esc(NOME_CRIME[pr.crime] || pr.crime)}</b></div>
        <div class="row-between"><span>Falta cumprir</span><b>${resta} ${resta === 1 ? 'ano' : 'anos'}${pr.remicao ? ` (−${pr.remicao.toLocaleString('pt-BR')} de remição)` : ''}</b></div>
        <div class="stat"><span>Comportamento</span>${barra(pr.comport)}<b>${pr.comport}</b></div>
        <p class="mini">Estudar e trabalhar reduzem a pena. Com bom comportamento você pode pedir a condicional.</p></div>
      <div class="list menu">${ATIV_PRISAO.map((a) => `<button class="item linha" data-soc="prisao:${a.id}"><span class="ic">${a.icone}</span><span class="grow"><b>${a.nome}</b><span class="mini">${a.desc}</span></span><span class="chev" aria-hidden="true">›</span></button>`).join('')}</div>
      ${V.doencas.length ? `<div class="list menu"><button class="item linha" data-at="medico"><span class="ic">🏥</span><span class="grow"><b>Enfermaria</b><span class="mini">Tratar doenças</span></span><span class="chev">›</span></button></div>` : ''}
    </section>`;
  }

  function abrirCrimes() {
    const ok = CRIMES.filter((c) => V.idade >= c.min && (!c.cond || c.cond()));
    modal({ titulo: '🦹 Vida do crime', texto: `Pequenos delitos dão dinheiro rápido, mas a polícia pode te pegar. ${soc().condicional ? '⚠️ Você está em condicional: se for pego(a), volta para a prisão.' : ''}`,
      opcoes: [
        { t: 'Melhor não', f: () => 'Você pensou melhor e desistiu.' },
        ...ok.map((c) => ({ t: `${c.icone} ${c.nome}`, ruim: true, f: () => (temTraco('honesto') && P(0.5) ? (mod({ feliz: -2 }), 'Sua consciência pesou e você desistiu na última hora.') : cometer(c)) })),
      ] });
    return '';
  }

  // vítima: golpes e processos
  function processoCivil(motivo, valor) {
    const adv = Math.round(valor * 0.2 + 2000);
    const perder = (mult) => { din(-Math.round(valor * mult)); mod({ feliz: -6 }); return `⚖️ Você perdeu o processo e teve que pagar ${fmt(valor * mult)}.`; };
    return { titulo: '📨 Você foi processado(a)', texto: `${motivo} O pedido de indenização é de ${fmt(valor)}.`,
      opcoes: [
        { t: `Contratar advogado (${fmt(adv)})`, off: V.dinheiro < adv, f: () => { din(-adv); return P(0.65 + sorte()) ? (mod({ feliz: 5 }), '⚖️ Seu advogado provou que você tinha razão. Processo arquivado.') : perder(0.6); } },
        { t: 'Fazer um acordo (metade)', f: () => { din(-Math.round(valor / 2)); return `🤝 Vocês fecharam acordo por ${fmt(valor / 2)}.`; } },
        { t: 'Defensor público', f: () => (P(0.45 + sorte()) ? '⚖️ O defensor público conseguiu derrubar o processo.' : perder(1)) },
      ] };
  }

  EVENTOS.push(
    { id: 'soc_golpe_pix', min: 16, max: 95, p: 0.06, cond: () => V.dinheiro > 500,
      run: () => ({ titulo: '📱 Mensagem estranha', texto: `"Oi, troquei de número! Me empresta ${fmt(1500)} no Pix? Te devolvo amanhã." – diz alguém com a foto de um parente.`,
        opcoes: [
          { t: 'Ligar para o parente antes', f: () => (mod({ intel: 1 }), 'Era golpe! O parente nem tinha trocado de número.') },
          { t: 'Mandar o Pix', ruim: true, f: () => { din(-1500); mod({ feliz: -6 }); return `💸 Era golpe. Você perdeu ${fmt(1500)}.`; } },
        ] }) },
    { id: 'soc_cartao', min: 18, max: 95, p: 0.04,
      run: () => { const x = R(5, 40) * 100; if (P(0.5 + sorte())) return `💳 Seu cartão foi clonado, mas o banco devolveu os ${fmt(x)} gastos pelos golpistas.`; din(-x); mod({ feliz: -4 }); return `💳 Seu cartão foi clonado e você levou um prejuízo de ${fmt(x)}.`; } },
    { id: 'soc_assalto', min: 14, max: 90, p: 0.04,
      run: () => { mod({ feliz: -6 }); if (P(0.15)) mod({ saude: -R(3, 10) }); din(-R(1, 5) * 300); return '🏃 Você foi assaltado(a) na rua e levaram seu celular e a carteira.'; } },
    { id: 'soc_processo_vizinho', min: 20, max: 90, p: 0.03,
      run: () => processoCivil(pick(['Um vizinho diz que o vazamento do seu banheiro estragou o teto dele.', 'Um cliente insatisfeito diz que você não cumpriu um acordo.', 'Uma pessoa diz que você riscou o carro dela no estacionamento.']), R(5, 40) * 1000) },
    { id: 'soc_falso_emprego', min: 18, max: 60, p: 0.03, cond: () => !V.trab,
      run: () => ({ titulo: '💼 Vaga dos sonhos', texto: `Uma "empresa" ofereceu um emprego incrível, mas pede ${fmt(800)} para o "crachá e uniforme".`,
        opcoes: [
          { t: 'Desconfiar e recusar', f: () => 'Era golpe do falso emprego. Você escapou.' },
          { t: 'Pagar', ruim: true, f: () => (din(-800), mod({ feliz: -5 }), 'A empresa sumiu com seu dinheiro.') },
        ] }) },
    { id: 'soc_briga_bar', min: 18, max: 70, p: 0.05, cond: () => temTraco('esquentado') && !preso(),
      run: () => ({ titulo: '🍺 Confusão no bar', texto: 'Um sujeito derrubou cerveja em você e ainda riu.',
        opcoes: [
          { t: 'Deixar pra lá', f: () => (mod({ feliz: -2 }), 'Você contou até dez e foi embora.') },
          { t: '👊 Partir para cima', ruim: true, f: () => { karma(-4); mod({ saude: -R(2, 10) }); if (P(0.35)) { add('🚔 A polícia chegou e levou todo mundo para a delegacia.', 'bad'); flagrante('briga', 2); return ''; } return 'Vocês trocaram uns socos e a turma do deixa-disso separou.'; } },
        ] }) },
    { id: 'soc_achado', min: 10, max: 90, p: 0.04,
      run: () => { const x = R(2, 20) * 100; return { titulo: '👛 Carteira perdida', texto: `Você achou uma carteira com ${fmt(x)} e documentos.`,
        opcoes: [
          { t: 'Devolver ao dono', f: () => (karma(6), mod({ feliz: 4 }), 'O dono ficou tão grato que postou sobre você.') },
          { t: 'Ficar com o dinheiro', ruim: true, f: () => (din(x), karma(-6), temTraco('honesto') ? (mod({ feliz: -6 }), 'Você ficou com o dinheiro, mas a culpa não deixou você dormir.') : 'Você embolsou o dinheiro e jogou a carteira fora.') },
        ] }; } },
  );

  // =================================================================
  //  POLÍTICA
  // =================================================================
  const PARTIDOS = [
    { id: 'pva', sigla: 'PVA', nome: 'Partido da Vida Agora', icone: '🌅' },
    { id: 'alc', sigla: 'ALC', nome: 'Aliança Cidadã', icone: '🤝' },
    { id: 'pfr', sigla: 'PFR', nome: 'Partido do Futuro Real', icone: '🚀' },
    { id: 'mps', sigla: 'MPS', nome: 'Movimento Progresso e Sabedoria', icone: '🦉' },
  ];
  // nivel: degrau na carreira; base: chance de quem não tem nada; exp: mandatos exigidos (ou fama)
  const CARGOS_POL = [
    { id: 'vereador',   m: 'Vereador',            f: 'Vereadora',            idade: 18, anos: 4, sal: 180000, custo: 15000,   base: 0.32, nivel: 1, fama: 0 },
    { id: 'dep_est',    m: 'Deputado estadual',   f: 'Deputada estadual',    idade: 21, anos: 4, sal: 400000, custo: 80000,   base: 0.16, nivel: 2, fama: 40 },
    { id: 'prefeito',   m: 'Prefeito',            f: 'Prefeita',             idade: 21, anos: 4, sal: 300000, custo: 120000,  base: 0.12, nivel: 2, fama: 40 },
    { id: 'dep_fed',    m: 'Deputado federal',    f: 'Deputada federal',     idade: 21, anos: 4, sal: 560000, custo: 200000,  base: 0.12, nivel: 3, fama: 55 },
    { id: 'governador', m: 'Governador',          f: 'Governadora',          idade: 30, anos: 4, sal: 420000, custo: 900000,  base: 0.05, nivel: 4, fama: 70 },
    { id: 'senador',    m: 'Senador',             f: 'Senadora',             idade: 35, anos: 8, sal: 560000, custo: 600000,  base: 0.06, nivel: 4, fama: 70 },
    { id: 'presidente', m: 'Presidente',          f: 'Presidenta',           idade: 35, anos: 4, sal: 460000, custo: 3000000, base: 0.02, nivel: 5, fama: 85 },
  ];
  const cargoPol = (id) => CARGOS_POL.find((c) => c.id === id);
  const nomeCargo = (c) => g(c.m, c.f);
  const CAMPANHAS = [{ nome: 'Modesta', mult: 0.3, bonus: 0 }, { nome: 'Normal', mult: 1, bonus: 0.08 }, { nome: 'Pesada', mult: 3, bonus: 0.16 }];

  const pol = () => soc().pol;
  const nivelMax = () => Math.max(0, ...pol().mandatos.map((m) => cargoPol(m).nivel));

  function reqPol(c) {
    const falta = [];
    if (V.idade < c.idade) falta.push(`idade mínima ${c.idade}`);
    if (!fichaLimpa(8)) falta.push('ficha limpa');
    if (!pol().partido) falta.push('filiação a um partido');
    if (c.nivel > 1 && nivelMax() < c.nivel - 1 && V.fama < c.fama) falta.push(`experiência em cargo menor ou fama ${c.fama}+`);
    if (c.id === 'presidente' && nivelMax() < 3) falta.push('ter sido deputado(a) federal, senador(a) ou governador(a)');
    return falta;
  }
  function chanceEleicao(c, camp, reeleicao) {
    const p = pol();
    let bonus = CAMPANHAS[camp].bonus + V.fama * 0.003 + (V.st.beleza - 50) / 400 + (V.karma - 50) / 300 + sorte()
      + Math.min(0.2, p.mandatos.length * 0.04) + (p.legado ? 0.05 : 0);
    if (temTraco('carismatico')) bonus += 0.1;
    if (temTraco('timido')) bonus -= 0.08;
    // quanto mais alto o cargo, menos fama e dinheiro sozinhos resolvem
    let ch = c.base + bonus * [1, 1, 0.7, 0.5, 0.35, 0.25][c.nivel];
    if (reeleicao) ch += (p.pop - 50) / 150 + 0.1;
    return clamp(ch * 100, 1, 90) / 100;
  }
  function custoCampanha(c, camp) { return Math.round(c.custo * CAMPANHAS[camp].mult); }

  function disputar(c, camp, reeleicao) {
    const custo = custoCampanha(c, camp);
    if (V.dinheiro < custo) return `Você não tem ${fmt(custo)} para a campanha.`;
    din(-custo);
    mod({ saude: -2 });
    usar('eleicao');
    const p = pol();
    p.campanhas++;
    if (P(chanceEleicao(c, camp, reeleicao))) {
      const votos = Math.round([0, R(2, 9) * 1000, R(40, 200) * 1000, R(80, 400) * 1000, R(2, 8) * 1e6, R(30, 70) * 1e6][c.nivel] * (c.id === 'prefeito' ? 0.4 : 1));
      if (!reeleicao && V.trab) { p.licenca = V.trab; V.trab = null; }
      p.cargo = c.id; p.anos = c.anos; p.pop = reeleicao ? p.pop : R(50, 65); p.reeleito = reeleicao ? (p.reeleito || 0) + 1 : 0;
      p.mandatos.push(c.id);
      mod({ feliz: 15 });
      V.fama = clamp(V.fama + c.nivel * 4);
      return `🗳️ ${reeleicao ? 'REELEITO(A)!' : 'ELEITO(A)!'} Você virou ${nomeCargo(c)} com ${votos.toLocaleString('pt-BR')} votos. Salário: ${fmt(c.sal)}/ano.${p.licenca && !reeleicao ? ' Você pediu licença do emprego.' : ''}`;
    }
    mod({ feliz: -8 });
    V.fama = clamp(V.fama + 1);
    if (reeleicao) fimMandato();
    return `🗳️ Você não foi ${reeleicao ? 'reeleito(a)' : 'eleito(a)'} para ${nomeCargo(c).toLowerCase()}. ${pick(['Faltaram poucos votos.', 'A campanha não decolou.', 'O adversário tinha mais tempo de TV.'])}`;
  }

  function fimMandato() {
    const p = pol();
    p.cargo = null; p.anos = 0; p.propinas = 0;
    if (p.licenca && !V.trab && !preso()) { V.trab = p.licenca; add(`💼 Você voltou ao seu emprego de ${V.trab.cargo}.`); }
    p.licenca = null;
  }
  function perderMandato(txt) {
    const c = cargoPol(pol().cargo);
    fimMandato();
    pol().cassado++;
    return `${txt} Você deixou de ser ${nomeCargo(c).toLowerCase()}.`;
  }

  function anoPolitica() {
    const p = pol();
    if (!p.cargo) return;
    const c = cargoPol(p.cargo);
    din(c.sal);
    mod({ feliz: 2 });
    p.pop = clamp(p.pop + R(-6, 3));
    p.anos--;
    // escândalo: quanto pior o karma e mais propinas, maior o risco
    if (P(0.03 + Math.max(0, 50 - V.karma) / 500 + p.propinas * 0.06)) {
      p.pop = clamp(p.pop - R(20, 40));
      V.fama = clamp(V.fama + 5);
      mod({ feliz: -12 });
      const grave = p.propinas > 0 && P(0.35 + p.propinas * 0.1);
      add(`📰 ESCÂNDALO! ${pick(['Vazou um áudio comprometedor seu.', 'Uma reportagem mostrou gastos estranhos do seu gabinete.', 'Um ex-assessor contou tudo à imprensa.'])}`, 'bad');
      if (grave) {
        add(perderMandato('🏛️ O plenário votou pela sua cassação.'), 'bad');
        soc().ficha.push({ crime: 'corrupcao', idade: V.idade, condenado: true, pena: 'cassação' });
        if (P(0.5)) flagrante('corrupcao', 3);
        return;
      }
    }
    if (p.anos <= 0) {
      const reelegivel = !(c.id === 'presidente' && p.reeleito >= 1) && !(c.id === 'governador' && p.reeleito >= 1) && !(c.id === 'prefeito' && p.reeleito >= 1);
      fila.push({ titulo: `🗳️ Fim do mandato de ${nomeCargo(c)}`, texto: `Seu mandato acabou. Popularidade: ${p.pop}%.${reelegivel ? ' Quer tentar a reeleição?' : ' Você não pode mais se reeleger para este cargo.'}`,
        opcoes: [
          ...(reelegivel ? CAMPANHAS.map((x, i) => ({ t: `Reeleição: campanha ${x.nome.toLowerCase()} (${fmtCurto(custoCampanha(c, i))})`, off: V.dinheiro < custoCampanha(c, i), f: () => disputar(c, i, true) })) : []),
          { t: 'Encerrar o mandato', f: () => (fimMandato(), `Você encerrou o mandato de ${nomeCargo(c).toLowerCase()}.`) },
        ] });
    }
  }

  const ACOES_MANDATO = {
    projeto: { nome: '📜 Propor um projeto', f: () => { if (P(0.25 + V.st.intel / 160)) { const g2 = R(5, 12); pol().pop = clamp(pol().pop + g2); pol().projetos++; return `📜 Seu projeto ${pick(['de ciclovias', 'de creches', 'contra buracos', 'de hortas comunitárias', 'de saúde na escola'])} foi aprovado! Popularidade +${g2}.`; } pol().pop = clamp(pol().pop - 2); return '📜 Seu projeto foi engavetado.'; } },
    visitar: { nome: '🚶 Visitar bairros', f: () => { mod({ saude: -2 }); pol().pop = clamp(pol().pop + R(2, 6)); return 'Você apertou mãos e ouviu os moradores.'; } },
    entrevista: { nome: '🎙️ Dar entrevista', f: () => { V.fama = clamp(V.fama + 2); if (P(0.75 + (temTraco('carismatico') ? 0.15 : 0) - (temTraco('esquentado') ? 0.2 : 0))) { pol().pop = clamp(pol().pop + 4); return 'A entrevista repercutiu bem.'; } pol().pop = clamp(pol().pop - 6); return 'Você falou uma besteira ao vivo e virou meme.'; } },
    propina: { nome: '💼 Aceitar "ajuda" de um empresário', ruim: true, f: () => { const c = cargoPol(pol().cargo); const x = Math.round(c.sal * R(20, 80) / 100); din(x); karma(-10); pol().propinas++; return `💼 Você aceitou ${fmt(x)} por fora. Ninguém precisa saber... por enquanto.`; } },
    renunciar: { nome: '🚪 Renunciar', ruim: true, f: () => (pol().pop = clamp(pol().pop - 10), perderMandato('Você renunciou.')) },
  };

  function abrirPolitica() {
    const p = pol();
    if (p.cargo) {
      const c = cargoPol(p.cargo);
      modal({ titulo: `🏛️ ${nomeCargo(c)}`, texto: `Faltam ${p.anos} ${p.anos === 1 ? 'ano' : 'anos'} de mandato. Popularidade: ${p.pop}%.`,
        opcoes: [{ t: 'Voltar', f: () => '' }, ...Object.entries(ACOES_MANDATO).map(([id, a]) => ({ t: a.nome, ruim: a.ruim, off: usos('man_' + id) >= 1, f: () => (usar('man_' + id), a.f()) }))] });
      return '';
    }
    if (!p.partido) {
      modal({ titulo: '🏛️ Política', texto: 'Para se candidatar você precisa se filiar a um partido.',
        opcoes: [{ t: 'Agora não', f: () => '' }, ...PARTIDOS.map((x) => ({ t: `${x.icone} ${x.sigla} – ${x.nome}`, off: V.idade < 16, f: () => { p.partido = x.id; return `🏛️ Você se filiou ao ${x.sigla} (${x.nome}).`; } }))] });
      return '';
    }
    const ok = CARGOS_POL.filter((c) => !reqPol(c).length);
    const falta = CARGOS_POL.find((c) => reqPol(c).length);
    modal({ titulo: '🗳️ Eleições', texto: ok.length ? 'Para qual cargo você quer se candidatar? A campanha custa caro, mas aumenta as chances.' : `Você ainda não pode se candidatar: falta ${reqPol(falta).join(', ')}.`,
      opcoes: [
        { t: 'Agora não', f: () => '' },
        ...(usos('eleicao') ? [] : ok.map((c) => ({ t: `${nomeCargo(c)} · chance ~${Math.round(chanceEleicao(c, 1, false) * 100)}%`, f: () => {
          modal({ titulo: `🗳️ Campanha para ${nomeCargo(c)}`, texto: 'Qual vai ser o tamanho da campanha?',
            opcoes: CAMPANHAS.map((x, i) => ({ t: `${x.nome} (${fmt(custoCampanha(c, i))})`, off: V.dinheiro < custoCampanha(c, i), f: () => disputar(c, i, false) })).concat([{ t: 'Desistir', f: () => '' }]) });
          return '';
        } }))),
        { t: 'Trocar de partido', f: () => { const x = pick(PARTIDOS.filter((y) => y.id !== p.partido)); p.partido = x.id; V.fama = clamp(V.fama - 1); return `Você trocou de partido e foi para o ${x.sigla}.`; } },
      ] });
    return '';
  }

  // =================================================================
  //  SEÇÕES
  // =================================================================
  function secaoCarreira() {
    const s = soc(), p = s.pol;
    let h = '';
    if (p.cargo) {
      const c = cargoPol(p.cargo);
      h += `<h3>🏛️ Mandato</h3><div class="card soc-mandato"><div class="row-between"><b>${nomeCargo(c)}</b><span class="tag">${esc(PARTIDOS.find((x) => x.id === p.partido).sigla)}</span></div>
        <div class="row-between"><span>Salário</span><b>${fmt(c.sal)}/ano</b></div>
        <div class="row-between"><span>Mandato</span><b>falta${p.anos === 1 ? '' : 'm'} ${p.anos} ${p.anos === 1 ? 'ano' : 'anos'}</b></div>
        <div class="stat"><span>Popularidade</span>${barra(p.pop)}<b>${p.pop}</b></div>
        <div class="acts">${Object.entries(ACOES_MANDATO).map(([id, a]) => `<button class="btn small${a.ruim ? ' danger' : ''}" data-soc="mandato:${id}" ${usos('man_' + id) ? 'disabled' : ''}>${a.nome}</button>`).join('')}</div></div>`;
    } else if (V.idade >= 16) {
      const part = PARTIDOS.find((x) => x.id === p.partido);
      h += `<h3>🏛️ Política</h3><div class="card soc-politica"><p class="mini">${part ? `Filiado(a) ao ${part.sigla} · ${p.mandatos.length} ${p.mandatos.length === 1 ? 'mandato' : 'mandatos'}` : 'Sem partido.'}${fichaLimpa(8) ? '' : ' · ⚠️ ficha suja: não pode se candidatar.'}</p>
        <button class="btn" data-soc="politica">${part ? '🗳️ Eleições' : 'Filiar-se a um partido'}</button></div>`;
    }
    if (s.ficha.length) {
      h += `<h3>📁 Antecedentes</h3><div class="list soc-ficha">${s.ficha.map((f) => `<div class="item"><span>${esc(NOME_CRIME[f.crime] || f.crime)}</span><span class="mini">aos ${f.idade} · ${esc(f.pena)}</span></div>`).join('')}
        ${s.condicional ? `<div class="item"><span class="mini">⚠️ Em liberdade condicional por mais ${s.condicional} ${s.condicional === 1 ? 'ano' : 'anos'}.</span></div>` : ''}</div>`;
    }
    return h;
  }

  function clique(a) {
    const [k, arg] = a.split(':');
    if (k === 'prisao') return atividadePrisao(arg);
    if (k === 'politica') return abrirPolitica();
    if (k === 'mandato') {
      if (usos('man_' + arg)) return toast('Você já fez isso este ano.');
      usar('man_' + arg);
      return acao(ACOES_MANDATO[arg].f);
    }
  }

  // =================================================================
  //  CONQUISTAS
  // =================================================================
  CONQUISTAS.push(
    { id: 'soc_eleito', icone: '🗳️', nome: 'Eleito(a)', desc: 'Vencer uma eleição', teste: (v) => !!(v.soc && v.soc.pol.mandatos.length) },
    { id: 'soc_presidente', icone: '🇧🇷', nome: 'Chefe da nação', desc: 'Ser eleito(a) presidente', teste: (v) => !!(v.soc && v.soc.pol.mandatos.includes('presidente')) },
    { id: 'soc_preso', icone: '🔒', nome: 'Atrás das grades', desc: 'Ir para a prisão', teste: (v) => !!(v.soc && v.soc.ficha.some((f) => /prisão/.test(f.pena))) },
    { id: 'soc_ficha_limpa', icone: '😇', nome: 'Ficha limpa', desc: 'Chegar aos 80 sem nenhuma condenação', teste: (v) => v.idade >= 80 && !!v.soc && !v.soc.ficha.length },
  );

  // =================================================================
  //  GANCHOS
  // =================================================================
  const novoSoc = () => ({ ficha: [], crimes: 0, preso: null, condicional: 0, servico: 0,
    pol: { partido: null, cargo: null, anos: 0, pop: 50, mandatos: [], campanhas: 0, propinas: 0, projetos: 0, cassado: 0, reeleito: 0, licenca: null, legado: false } });

  MODULOS.push({
    id: 'sociedade',
    // salário do mandato entra na renda mensal do topo
    rendaAnual() { const p = V && V.soc && V.soc.pol; const c = p && p.cargo && cargoPol(p.cargo); return c ? c.sal : 0; },
    init() {
      ATIVIDADES.push(
        { id: 'crime', icone: '🦹', nome: 'Crimes', desc: 'Dinheiro fácil (e arriscado)', min: 12, custo: 0, max: 2, f: abrirCrimes },
        { id: 'politica', icone: '🏛️', nome: 'Política', desc: 'Partidos, eleições e mandatos', min: 16, custo: 0, max: 20, f: abrirPolitica },
      );
      // na prisão só dá para ir à enfermaria
      const fa = fazerAtividade;
      fazerAtividade = (id) => (preso() && id !== 'medico' ? toast('Você está na prisão.') : fa(id));
      const ca = candidatar;
      candidatar = (id) => {
        if (preso()) return toast('Você está na prisão.');
        if (!fichaLimpa(5) && usos('vaga') < 3 && P(0.4)) { usar('vaga'); return acao(() => (mod({ feliz: -3 }), `A empresa puxou seus antecedentes criminais e recusou você.`)); }
        return ca(id);
      };
      const rc = reqConcurso;
      reqConcurso = (c) => { const f = rc(c); if (!fichaLimpa(5)) f.push('ficha limpa'); if (preso()) f.push('estar em liberdade'); return f; };
      const rq = requisitos;
      requisitos = (e) => { const f = rq(e); if (preso()) f.push('estar em liberdade'); return f; };
      // dirigir sem habilitação pode virar processo
      const bz = blitz;
      blitz = (b, cat) => {
        const t = bz(b, cat);
        if (!(V.hab.A || V.hab.B) && P(0.3)) { soc().ficha.push({ crime: 'transito', idade: V.idade, condenado: true, pena: 'serviço comunitário' }); soc().servico = 1; return t + ' Além disso, você vai prestar serviço comunitário por dirigir sem habilitação.'; }
        return t;
      };
    },
    migrar() {
      if (!V.soc) V.soc = novoSoc();
      const n = novoSoc();
      V.soc = Object.assign(n, V.soc);
      V.soc.pol = Object.assign(novoSoc().pol, V.soc.pol);
    },
    nascer() { V.soc = novoSoc(); },
    herdar(velho) {
      V.soc = novoSoc();
      if (velho.soc && velho.soc.pol.mandatos.length) { V.soc.pol.legado = true; add(`🏛️ O sobrenome político de ${velho.nome} pode ajudar numa eleição.`, 'dim'); }
    },
    ano() {
      const s = soc();
      if (s.preso) { anoPrisao(); return; }
      if (s.servico) { s.servico = 0; mod({ feliz: -3 }); add('🧹 Você terminou o serviço comunitário.', 'dim'); }
      if (s.condicional) { s.condicional--; if (!s.condicional) add('✅ Sua liberdade condicional terminou. Você está quite com a justiça.', 'good'); }
      anoPolitica();
    },
    ocupacao() {
      if (preso()) return 'Presidiário(a)';
      const p = V.soc && V.soc.pol;
      if (p && p.cargo) return `${nomeCargo(cargoPol(p.cargo))} · ${PARTIDOS.find((x) => x.id === p.partido).sigla}`;
    },
    telas: {
      get fazer() { return () => (preso() ? telaPrisao() : telaFazer()); },
      get carreira() { return () => (preso() ? telaPrisao() : telaCarreira()); },
    },
    secao(aba) {
      if (preso()) return '';
      if (aba === 'carreira') return secaoCarreira();
      return '';
    },
    ligar() {
      $$('[data-soc]').forEach((b) => (b.onclick = () => clique(b.dataset.soc)));
    },
  });

  globalThis.__soc = { abrirCrimes, abrirPolitica, flagrante, prender, disputar, CARGOS_POL, CAMPANHAS, cargoPol, reqPol, chanceEleicao, atividadePrisao, ACOES_MANDATO, CRIMES, cometer };
})();
