// Módulo: traços de personalidade, saúde/vícios e fama/redes sociais
// Registra ganchos em MODULOS (veja o comentário no topo de data.js).
// Funções do app.js (mod, din, acao, modal...) só são usadas dentro dos ganchos e cliques.
'use strict';
(() => {
  // ---------------------------------------------------------------
  //  TRAÇOS
  // ---------------------------------------------------------------
  const TRACOS = [
    { id: 'ambicioso',   icone: '🚀', nome: 'Ambicioso(a)',  desc: 'Rende mais no trabalho, mas se cobra demais.' },
    { id: 'preguicoso',  icone: '🦥', nome: 'Preguiçoso(a)', desc: 'Vive mais tranquilo(a), rende menos.' },
    { id: 'sortudo',     icone: '🍀', nome: 'Sortudo(a)',    desc: 'Coisas boas aparecem do nada.' },
    { id: 'azarado',     icone: '🐈‍⬛', nome: 'Azarado(a)',   desc: 'Se algo pode dar errado...' },
    { id: 'romantico',   icone: '💘', nome: 'Romântico(a)',  desc: 'Relacionamentos amorosos mais fortes.' },
    { id: 'esquentado',  icone: '😡', nome: 'Esquentado(a)', desc: 'Briga fácil e se arrepende depois.' },
    { id: 'genio',       icone: '🧠', nome: 'Gênio',         desc: 'Aprende tudo muito rápido.' },
    { id: 'carismatico', icone: '😎', nome: 'Carismático(a)', desc: 'Todo mundo gosta de você.' },
    { id: 'timido',      icone: '🙈', nome: 'Tímido(a)',     desc: 'Sofre com plateia e redes sociais.' },
    { id: 'saudavel',    icone: '💪', nome: 'Saudável',      desc: 'Corpo resistente, adoece menos.' },
    { id: 'fragil',      icone: '🤧', nome: 'Frágil',        desc: 'Saúde mais delicada.' },
    { id: 'gastador',    icone: '🛍️', nome: 'Gastador(a)',   desc: 'O dinheiro some da carteira.' },
    { id: 'economico',   icone: '🐷', nome: 'Econômico(a)',  desc: 'Guarda um pouco todo ano.' },
    { id: 'aventureiro', icone: '🧗', nome: 'Aventureiro(a)', desc: 'Mais diversão, mais riscos.' },
    { id: 'caseiro',     icone: '🏠', nome: 'Caseiro(a)',    desc: 'Feliz em casa e com a família.' },
    { id: 'honesto',     icone: '😇', nome: 'Honesto(a)',    desc: 'Karma sobe, mas mentir pesa.' },
    { id: 'artistico',   icone: '🎨', nome: 'Artístico(a)',  desc: 'Conteúdo criativo faz sucesso.' },
  ];
  const OPOSTOS = [['ambicioso', 'preguicoso'], ['sortudo', 'azarado'], ['saudavel', 'fragil'], ['gastador', 'economico'],
    ['aventureiro', 'caseiro'], ['timido', 'carismatico']];
  const traco = (id) => TRACOS.find((t) => t.id === id);
  const tem = (id) => !!(V && V.pers && V.pers.tracos.includes(id));
  globalThis.temTraco = tem;   // outros módulos podem consultar

  function compativel(lista, id) {
    if (lista.includes(id)) return false;
    return !OPOSTOS.some(([a, b]) => (a === id && lista.includes(b)) || (b === id && lista.includes(a)));
  }
  function sortearTracos(base = []) {
    const lista = [...base];
    const alvo = Math.max(lista.length, R(2, 3));
    let guard = 0;
    while (lista.length < alvo && guard++ < 50) {
      const t = pick(TRACOS).id;
      if (compativel(lista, t)) lista.push(t);
    }
    return lista;
  }
  function aplicarTracosAoNascer() {
    if (tem('genio')) mod({ intel: 15 });
    if (tem('fragil')) mod({ saude: -10 });
    if (tem('saudavel')) mod({ saude: 8 });
    if (tem('carismatico')) mod({ beleza: 5 });
  }

  // ---------------------------------------------------------------
  //  SAÚDE: dieta, sono, plano, vícios e doenças crônicas
  // ---------------------------------------------------------------
  const DIETAS = { ruim: '🍟 Besteiras', normal: '🍽️ Normal', saudavel: '🥗 Saudável' };
  const SONOS = { pouco: '😵 Dorme pouco', normal: '😴 Normal', bem: '🛌 Dorme bem' };
  const PLANOS = { nenhum: { nome: 'Sem plano', custo: 0 }, basico: { nome: 'Plano básico', custo: 4800 }, premium: { nome: 'Plano premium', custo: 13200 } };
  const VICIOS = {
    cigarro: { nome: 'Cigarro', icone: '🚬', clinica: 3000 },
    bebida:  { nome: 'Bebida', icone: '🍺', clinica: 18000 },
    apostas: { nome: 'Apostas', icone: '🎲', clinica: 12000 },
    celular: { nome: 'Celular', icone: '📱', clinica: 2000 },
  };
  // doenças ligadas a vícios (min alto: o sorteio comum do app não escolhe)
  DOENCAS.push(
    { id: 'enfisema', nome: 'Enfisema', dano: 9, cura: 0.25, sozinha: 0, min: 999 },
    { id: 'cirrose', nome: 'Cirrose', dano: 10, cura: 0.3, sozinha: 0, min: 999 },
    { id: 'colesterol', nome: 'Colesterol alto', dano: 3, cura: 0.6, sozinha: 0, min: 30 },
    { id: 'artrite', nome: 'Artrite', dano: 3, cura: 0.35, sozinha: 0, min: 50 },
    { id: 'asma', nome: 'Asma', dano: 3, cura: 0.5, sozinha: 0.05 },
  );
  function adoecer(id) {
    if (V.doencas.includes(id)) return;
    V.doencas.push(id);
    add(`🩺 Você foi diagnosticado(a) com ${DOENCAS.find((d) => d.id === id).nome.toLowerCase()}.`, 'bad');
  }
  function pegarVicio(v) {
    if (V.pers.vicios[v]) return '';
    V.pers.vicios[v] = 1;
    delete V.pers.remissao[v];
    return ` ${VICIOS[v].icone} Você ficou viciado(a) em ${VICIOS[v].nome.toLowerCase()}.`;
  }
  const chanceVicio = (base) => base * (tem('aventureiro') ? 1.5 : 1) * (tem('caseiro') ? 0.7 : 1) * (tem('saudavel') ? 0.7 : 1);

  function anoSaudePers() {
    const p = V.pers;
    // dieta e sono
    if (p.dieta === 'ruim') { mod({ saude: -2, beleza: -1, feliz: 1 }); din(-600); if (V.idade > 30 && P(0.03)) adoecer('colesterol'); }
    if (p.dieta === 'saudavel') { mod({ saude: 2, feliz: -1 }); if (V.idade >= 18) din(-3000); }
    if (p.sono === 'pouco') { mod({ saude: -2, feliz: -2 }); if (V.trab) V.trab.desemp = clamp(V.trab.desemp + 2); }
    if (p.sono === 'bem') { mod({ saude: 1, feliz: 2 }); if (V.trab) V.trab.desemp = clamp(V.trab.desemp - 1); }
    // plano de saúde
    if (p.plano !== 'nenhum') {
      const c = PLANOS[p.plano].custo;
      if (V.idade >= 18 && V.dinheiro < c) { add(`🏥 Você não conseguiu pagar o ${PLANOS[p.plano].nome.toLowerCase()} e ele foi cancelado.`, 'bad'); p.plano = 'nenhum'; }
      else {
        if (V.idade >= 18) din(-c);
        mod({ saude: p.plano === 'premium' ? 2 : 1 });
        if (V.doencas.length && P(p.plano === 'premium' ? 0.3 : 0.15)) {
          const d = pick(V.doencas); V.doencas = V.doencas.filter((x) => x !== d);
          add(`🏥 O plano de saúde cobriu o tratamento e você se curou de ${DOENCAS.find((x) => x.id === d).nome.toLowerCase()}.`, 'good');
        }
      }
    }
    // vícios
    const linhas = [];
    for (const v in p.vicios) {
      if (!p.vicios[v]) continue;
      p.vicios[v]++;
      const anos = p.vicios[v];
      if (v === 'cigarro') { mod({ saude: -2, beleza: -1 }); din(-3600); if (V.idade > 35 && P(0.004 * anos)) adoecer(P(0.5) ? 'enfisema' : 'cancer'); }
      if (v === 'bebida') { mod({ saude: -1, feliz: 1 }); din(-2400); if (anos > 8 && P(0.02)) adoecer('cirrose'); if (P(0.05)) { mod({ saude: -8 }); linhas.push('Você bebeu demais e se machucou numa queda.'); } }
      if (v === 'apostas') {
        if (P(0.15)) { const g = R(5, 40) * 100; din(g); linhas.push(`Você ganhou ${fmt(g)} nas apostas e achou que estava com sorte.`); }
        else { const x = Math.round(Math.min(Math.max(0, V.dinheiro) * R(2, 6) / 100, 40000) + 1000); din(-x); mod({ feliz: -2 }); linhas.push(`Você perdeu ${fmt(x)} em apostas este ano.`); }
      }
      if (v === 'celular') { mod({ intel: -1, feliz: -1 }); if (p.sono === 'bem') p.sono = 'normal'; }
    }
    for (const v in p.remissao) if (P(tem('aventureiro') ? 0.1 : 0.07)) { delete p.remissao[v]; p.vicios[v] = 1; linhas.push(`Você teve uma recaída: voltou ${v === 'celular' ? 'a viver no celular' : 'ao vício em ' + VICIOS[v].nome.toLowerCase()}.`); }
    linhas.forEach((l) => add(l, 'bad'));
  }

  function tratarVicio(v, clinica) {
    const p = V.pers, info = VICIOS[v];
    if (!p.vicios[v]) return '';
    if (clinica) {
      if (V.dinheiro < info.clinica) return `O tratamento custa ${fmt(info.clinica)}.`;
      din(-info.clinica);
    }
    const chance = (clinica ? 0.55 : 0.18) + sorte() + (tem('saudavel') ? 0.1 : 0) + (tem('ambicioso') ? 0.05 : 0);
    if (P(chance)) { p.vicios[v] = 0; p.remissao[v] = true; mod({ feliz: 8, saude: 3 }); return `✅ Você largou ${v === 'celular' ? 'o vício em celular' : info.nome.toLowerCase()}! Fique atento(a) às recaídas.`; }
    mod({ feliz: -3 });
    return clinica ? 'O tratamento não funcionou desta vez.' : 'Você tentou parar sozinho(a), mas não aguentou.';
  }

  // ---------------------------------------------------------------
  //  REDES SOCIAIS
  // ---------------------------------------------------------------
  const POSTS = {
    humor:   { nome: '😂 Vídeo de humor', stat: 'feliz' },
    fitness: { nome: '🏋️ Treino e beleza', stat: 'beleza' },
    estudo:  { nome: '📚 Dicas e conhecimento', stat: 'intel' },
    vida:    { nome: '🤳 Vida pessoal', stat: null },
    polemica: { nome: '🔥 Opinião polêmica', stat: null },
  };
  const fmtSeg = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : n >= 1e3 ? `${(n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : String(n));
  const famaDeSeg = (s) => clamp((Math.log10(Math.max(1, s)) - 2) * 20);

  function postar(tipo) {
    const r = V.pers.rede, info = POSTS[tipo];
    let mult = info.stat ? V.st[info.stat] / 50 : 1;
    if (tem('carismatico')) mult *= 1.3;
    if (tem('artistico')) mult *= 1.3;
    if (tem('timido')) mult *= 0.7;
    if (r.cancelado) mult *= 0.5;
    if (tipo === 'polemica') mult *= 2;
    const sat = Math.max(0.02, 1 - r.seg / 8e7);   // satura perto de 80 mi de seguidores
    let novos = Math.round((R(20, 200) + r.seg * R(1, 5) / 100 * sat) * mult);
    let txt = `Você postou: ${info.nome.slice(info.nome.indexOf(' ') + 1).toLowerCase()}.`;
    if (P(0.03 + (tem('artistico') ? 0.02 : 0) + (tipo === 'polemica' ? 0.03 : 0))) {
      novos += Math.round((Math.min(r.seg, 2e6) * R(30, 150) / 100 + R(5000, 50000)) * sat);
      txt = `🚀 VIRALIZOU! Seu post de ${info.nome.slice(info.nome.indexOf(' ') + 1).toLowerCase()} foi parar em todo lugar.`;
      mod({ feliz: 8 });
    }
    r.seg += novos; r.posts++; r.postsAno++;
    if (tipo === 'polemica' && P(0.3)) return txt + ' ' + cancelar();
    return `${txt} +${fmtSeg(novos)} seguidores (total ${fmtSeg(r.seg)}).`;
  }
  function cancelar() {
    const r = V.pers.rede;
    const perda = Math.round(r.seg * R(20, 50) / 100);
    r.seg -= perda; r.cancelado = R(1, 2);
    V.fama = clamp(V.fama - 10);
    mod({ feliz: -12 });
    let t = `🚫 Você foi CANCELADO(A) na internet e perdeu ${fmtSeg(perda)} seguidores.`;
    if (V.trab && !V.trab.publico) {
      V.trab.desemp = clamp(V.trab.desemp - 15);
      if (P(0.2)) { t += ` A empresa demitiu você do cargo de ${V.trab.cargo}.`; V.trab = null; }
    }
    return t;
  }
  function publi(aposta) {
    const r = V.pers.rede;
    let x = Math.round(Math.min(r.seg * R(8, 20) / 100, 600000));
    if (aposta) { x = Math.round(x * 2.5); karma(-5); }
    din(x);
    let t = `💰 Você fechou uma publi${aposta ? ' de casa de apostas' : ''} e ganhou ${fmt(x)}.`;
    if (aposta && P(0.25)) t += ' ' + cancelar();
    return t;
  }
  function anoRede() {
    const r = V.pers.rede;
    if (!r) return;
    if (!r.postsAno && r.seg > 0) r.seg = Math.round(r.seg * (1 - R(2, 6) / 100));
    if (r.cancelado) r.cancelado--;
    r.postsAno = 0;
    V.fama = clamp(Math.max(V.fama * 0.97, famaDeSeg(r.seg)));
  }

  // ---------------------------------------------------------------
  //  EFEITOS ANUAIS DOS TRAÇOS
  // ---------------------------------------------------------------
  function anoTracos() {
    if (tem('ambicioso') && V.trab) { V.trab.desemp = clamp(V.trab.desemp + R(1, 4)); if (V.trab.nivel === 0 && V.trab.anos > 4) mod({ feliz: -2 }); }
    if (tem('preguicoso')) { mod({ feliz: 1 }); if (V.trab) V.trab.desemp = clamp(V.trab.desemp - R(1, 4)); if (V.escola) V.edu.nota = clamp(V.edu.nota - 2); }
    if (tem('sortudo') && P(0.06)) { const x = R(2, 40) * 50; din(x); add(`🍀 Sorte: você ganhou ${fmt(x)} numa promoção de supermercado.`, 'good'); }
    if (tem('azarado') && P(0.07)) { mod({ saude: -R(2, 6) }); add(pick(['🐈‍⬛ Você tropeçou num degrau que nem existia.', '🐈‍⬛ Um pombo escolheu você. De novo.', '🐈‍⬛ Seu celular caiu na privada.']), 'bad'); }
    if (tem('romantico')) { const p = parceiro(); if (p) { p.rel = clamp(p.rel + 3); mod({ feliz: 1 }); } }
    if (tem('esquentado') && P(0.12)) {
      const alvo = pick(vivos().filter((x) => x.tipo !== 'pet'));
      if (alvo) { alvo.rel = clamp(alvo.rel - R(6, 14)); add(`😡 Você explodiu com ${alvo.nome} por um motivo bobo.`, 'bad'); }
    }
    if (tem('genio') && (V.escola || V.edu.facul)) mod({ intel: 1 });
    if (tem('carismatico')) { vivos().forEach((x) => { if (x.tipo !== 'pet') x.rel = clamp(x.rel + 1); }); if (V.trab && V.trab.chefe) V.trab.chefe.rel = clamp(V.trab.chefe.rel + 2); }
    if (tem('timido')) vivos('amigo').forEach((x) => (x.rel = clamp(x.rel - 1)));
    if (tem('saudavel')) { mod({ saude: 1 }); if (V.doencas.length && P(0.08)) { const d = pick(V.doencas); V.doencas = V.doencas.filter((x) => x !== d); add('💪 Seu corpo resistente venceu a doença sozinho.', 'good'); } }
    if (tem('fragil')) { mod({ saude: -1 }); if (P(0.03)) { const ok = DOENCAS.filter((d) => V.idade >= (d.min || 0) && !V.doencas.includes(d.id) && d.dano <= 8); if (ok.length) adoecer(pick(ok).id); } }
    const preso = globalThis.estaPreso && estaPreso();
    if (tem('gastador') && !preso && V.idade >= 18 && V.dinheiro > 0) { din(-Math.round(Math.min(V.dinheiro * 0.04, 30000))); mod({ feliz: 1 }); }
    if (tem('economico') && V.trab) din(Math.round(V.trab.salario * 0.02));
    if (tem('aventureiro')) { mod({ feliz: 1 }); if (P(0.03)) { mod({ saude: -R(5, 12) }); add('🧗 Você se machucou numa trilha radical.', 'bad'); } }
    if (tem('caseiro')) { mod({ feliz: pais().length || parceiro() ? 2 : 0 }); }
    if (tem('honesto')) karma(1);
  }

  // ---------------------------------------------------------------
  //  EVENTOS (alguns com opção exclusiva por traço)
  // ---------------------------------------------------------------
  const op = (cond, o) => (cond ? [o] : []);
  EVENTOS.push(
    { id: 'pers_cigarro', min: 13, max: 30, p: 0.08, cond: () => !V.pers.vicios.cigarro && !V.pers.remissao.cigarro,
      run: () => ({ titulo: '🚬 Só um', texto: 'Um amigo ofereceu um cigarro: "Só um, pra experimentar."',
        opcoes: [
          { t: 'Recusar', f: () => 'Você recusou numa boa.' },
          { t: 'Experimentar', f: () => { mod({ feliz: 1 }); return 'Você tossiu muito.' + (P(chanceVicio(0.35)) ? pegarVicio('cigarro') : ' Não gostou.'); } },
          ...op(tem('saudavel'), { t: '💪 Fazer um sermão sobre saúde', f: () => (karma(1), 'Você explicou os malefícios do cigarro. Seu amigo apagou o dele.') }),
        ] }) },
    { id: 'pers_sexta', min: 18, max: 60, p: 0.08, cond: () => !V.pers.vicios.bebida,
      run: () => ({ titulo: '🍻 Sextou', texto: 'A turma combinou de beber todo fim de semana no bar da esquina.',
        opcoes: [
          { t: 'Ir só de vez em quando', f: () => (mod({ feliz: 2 }), 'Você aparece de vez em quando, com moderação.') },
          { t: 'Virar frequentador(a)', f: () => { mod({ feliz: 5 }); const amg = novaPessoa('amigo', { idadeBase: V.idade }); return `Você virou parte da mesa cativa e fez amizade com ${amg.nome}.` + (P(chanceVicio(0.15)) ? pegarVicio('bebida') : ''); } },
          ...op(tem('caseiro'), { t: '🏠 Chamar todos para a sua casa', f: () => (mod({ feliz: 4 }), vivos('amigo').forEach((a) => (a.rel = clamp(a.rel + 5))), 'Você fez um churrasco em casa. Bem melhor que o bar.') }),
        ] }) },
    { id: 'pers_bet', min: 18, max: 75, p: 0.08, cond: () => !V.pers.vicios.apostas,
      run: () => ({ titulo: '🎲 Aplicativo de apostas', texto: 'Apareceu um anúncio: "Ganhe dinheiro fácil apostando no futebol! Bônus de R$ 100."',
        opcoes: [
          { t: 'Ignorar', f: () => 'Você bloqueou o anúncio.' },
          { t: 'Testar o bônus', f: () => { const ganhou = P(0.45); if (ganhou) din(R(1, 5) * 100); return (ganhou ? 'Você ganhou umas apostas!' : 'Você perdeu o bônus rapidinho.') + (P(chanceVicio(tem('gastador') ? 0.35 : 0.2)) ? pegarVicio('apostas') : ''); } },
          ...op(tem('economico'), { t: '🐷 Fazer as contas e desistir', f: () => (mod({ intel: 1 }), 'Você calculou que a casa sempre ganha e passou longe.') }),
        ] }) },
    { id: 'pers_tela', min: 10, max: 50, p: 0.06, cond: () => !V.pers.vicios.celular && !V.pers.remissao.celular,
      run: () => { if (P(tem('timido') ? 0.4 : 0.25)) { return 'Você percebeu que passou 9 horas por dia no celular este ano.' + pegarVicio('celular'); } return 'Você ficou um ano rolando a tela, mas conseguiu se controlar.'; } },
    { id: 'pers_paraquedas', min: 18, max: 65, p: 0.05,
      run: () => ({ titulo: '🪂 Desafio', texto: 'Seus amigos marcaram um salto de paraquedas e te desafiaram a ir junto.',
        opcoes: [
          { t: 'Ficar no chão', f: () => 'Você filmou tudo lá de baixo.' },
          { t: 'Pular (R$ 900)', f: () => { din(-900); if (tem('aventureiro') || P(0.6)) { mod({ feliz: 12 }); return 'Que adrenalina! Você quer pular de novo.'; } mod({ feliz: -4 }); return 'Você travou na porta do avião e desceu de carro.'; } },
          ...op(tem('aventureiro'), { t: '🧗 Pular e ainda fazer manobras', f: () => { din(-900); if (P(0.85)) { mod({ feliz: 16 }); V.fama = clamp(V.fama + 2); return 'Você fez um mortal no ar e o vídeo rodou o grupo da família.'; } mod({ saude: -20 }); return 'O pouso foi torto e você quebrou o tornozelo.'; } }),
        ] }) },
    { id: 'pers_transito', min: 18, max: 80, p: 0.07, cond: () => veiculos().length,
      run: () => ({ titulo: '🚗 Fechada no trânsito', texto: 'Um motorista te fechou e ainda buzinou como se a culpa fosse sua.',
        opcoes: [
          { t: 'Respirar fundo', f: () => (tem('esquentado') ? (mod({ feliz: -3 }), 'Você respirou fundo... umas 40 vezes.') : 'Você deixou pra lá e seguiu.') },
          { t: 'Buzinar de volta', f: () => (mod({ feliz: 1 }), 'Vocês fizeram um dueto de buzinas no meio da avenida.') },
          ...op(tem('esquentado'), { t: '😡 Descer do carro para discutir', ruim: true, f: () => { karma(-3); if (P(0.4)) { mod({ saude: -12 }); return 'A discussão virou empurra-empurra. Você saiu machucado(a).'; } return 'Vocês gritaram um com o outro e cada um foi para um lado.'; } }),
        ] }) },
    { id: 'pers_serenata', min: 16, max: 70, p: 0.06, cond: () => parceiro(),
      run: () => { const p = parceiro(); return { titulo: '💘 Data especial', texto: `É aniversário de namoro com ${p.nome}.`,
        opcoes: [
          { t: 'Jantar fora (R$ 300)', f: () => (din(-300), p.rel = clamp(p.rel + 6), 'Foi uma noite ótima.') },
          { t: 'Mandar só uma mensagem', f: () => (p.rel = clamp(p.rel - 3), `${p.nome} esperava mais.`) },
          ...op(tem('romantico'), { t: '🎻 Fazer uma serenata', f: () => (p.rel = clamp(p.rel + 15), mod({ feliz: 6 }), `Você cantou na janela de ${p.nome}. Os vizinhos aplaudiram!`) }),
        ] }; } },
    { id: 'pers_troco', min: 12, max: 90, p: 0.05,
      run: () => { const x = R(2, 20) * 10; return { titulo: '🧾 Troco errado', texto: `O caixa do mercado te deu ${fmt(x)} de troco a mais.`,
        opcoes: [
          { t: 'Devolver', f: () => (karma(4), 'O caixa agradeceu aliviado.') },
          { t: 'Ficar quieto(a)', f: () => (din(x), karma(-3), tem('honesto') ? (mod({ feliz: -6 }), 'Você não conseguiu dormir de culpa.') : 'Você saiu rapidinho.') },
          ...op(tem('honesto'), { t: '😇 Devolver e elogiar o atendimento', f: () => (karma(6), mod({ feliz: 3 }), 'O gerente ouviu e o caixa ganhou um elogio no mural.') }),
        ] }; } },
    { id: 'pers_genio', min: 10, max: 70, p: 0.05, cond: () => tem('genio'),
      run: () => { mod({ feliz: 6, intel: 2 }); V.fama = clamp(V.fama + 3); return pick(['🧠 Você resolveu de cabeça um problema que travava a turma inteira.', '🧠 Você inventou um aplicativo no fim de semana, por diversão.', '🧠 Um professor disse que nunca viu alguém aprender tão rápido.']); } },
    { id: 'pers_timido', min: 12, max: 60, p: 0.05, cond: () => tem('timido'),
      run: () => ({ titulo: '🎤 Falar em público', texto: 'Você foi escolhido(a) para apresentar um trabalho na frente de todo mundo.',
        opcoes: [
          { t: 'Encarar o medo', f: () => P(0.5) ? (mod({ feliz: 8 }), 'Sua voz tremeu no começo, mas você foi muito bem!') : (mod({ feliz: -6 }), 'Deu branco. Você leu os slides olhando para o chão.') },
          { t: 'Pedir para outra pessoa apresentar', f: () => (mod({ feliz: -2 }), 'Um colega apresentou no seu lugar.') },
        ] }) },
    { id: 'pers_maratona', min: 18, max: 70, p: 0.05, cond: () => tem('saudavel') || tem('aventureiro'),
      run: () => ({ titulo: '🏃 Maratona', texto: 'Abriram inscrições para a maratona da cidade.',
        opcoes: [
          { t: 'Correr (R$ 150)', f: () => { din(-150); if (P(0.7)) { mod({ saude: 4, feliz: 8 }); return 'Você completou os 42 km e chorou na chegada.'; } mod({ saude: -4 }); return 'Você parou no km 30 com câimbra.'; } },
          { t: 'Torcer de longe', f: () => 'Você levou água para os corredores.' },
        ] }) },
    { id: 'pers_fa', min: 12, max: 99, p: 0.12, cond: () => V.fama >= 35,
      run: () => ({ titulo: '🤩 Reconhecido(a)', texto: 'No shopping, uma pessoa gritou seu nome e pediu uma foto.',
        opcoes: [
          { t: 'Tirar a foto', f: () => { mod({ feliz: 4 }); if (V.pers.rede) V.pers.rede.seg += R(50, 500); return 'Você posou sorrindo. A foto rendeu seguidores novos.'; } },
          { t: 'Fingir que não é você', f: () => (V.fama = clamp(V.fama - 1), 'Você disse "devo ter um sósia" e saiu rápido.') },
          ...op(tem('carismatico'), { t: '😎 Fazer uma live com o fã', f: () => { mod({ feliz: 6 }); if (V.pers.rede) V.pers.rede.seg += R(2000, 20000); return 'A live improvisada bombou!'; } }),
        ] }) },
    { id: 'pers_convite_rede', min: 13, max: 50, p: 0.08, cond: () => !V.pers.rede,
      run: () => ({ titulo: '📱 Rede social', texto: 'Todo mundo da sua turma está criando perfil para postar vídeos.',
        opcoes: [
          { t: 'Criar meu perfil', f: () => criarPerfil() },
          { t: 'Não é pra mim', f: () => 'Você prefere a vida offline.' },
        ] }) },
  );

  function criarPerfil() {
    if (V.pers.rede) return '';
    V.pers.rede = { seg: R(10, 80), posts: 0, postsAno: 0, cancelado: 0, nome: `@${V.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}${R(1, 99)}` };
    return `📱 Você criou o perfil ${V.pers.rede.nome}.`;
  }

  // ---------------------------------------------------------------
  //  TELA "PERFIL" E SEÇÕES
  // ---------------------------------------------------------------
  const tagTraco = (id) => { const t = traco(id); return t ? `<span class="tag pers-traco" title="${esc(t.desc)}">${t.icone} ${t.nome}</span>` : ''; };
  const seg3 = (grupo, atual, opcoes) => `<div class="seg pers-seg">${Object.entries(opcoes).map(([id, n]) => `<button data-pers="${grupo}:${id}" class="${atual === id ? 'sel' : ''}">${typeof n === 'string' ? n : n.nome}</button>`).join('')}</div>`;

  function telaPerfil() {
    const p = V.pers;
    let h = `<section class="pers"><button class="btn" data-pers="voltar">‹ Voltar</button>
      <h3>🧬 Personalidade</h3><div class="card pers-tracos">${p.tracos.map((id) => `<div class="pers-traco-linha">${tagTraco(id)}<span class="mini">${esc(traco(id).desc)}</span></div>`).join('')}</div>`;
    h += `<h3>🍎 Hábitos e saúde</h3><div class="card pers-saude">
      <label>Alimentação</label>${seg3('dieta', p.dieta, DIETAS)}
      <label>Sono</label>${seg3('sono', p.sono, SONOS)}
      ${V.idade >= 18 ? `<label>Plano de saúde</label>${seg3('plano', p.plano, Object.fromEntries(Object.entries(PLANOS).map(([k, x]) => [k, `${x.nome}${x.custo ? ` · ${fmtCurto(x.custo)}/ano` : ''}`])))}<p class="mini">O plano melhora a saúde, deixa o médico mais barato e às vezes cura doenças sozinho.</p>` : ''}
    </div>`;
    const ativos = Object.keys(VICIOS).filter((v) => p.vicios[v]);
    const remis = Object.keys(p.remissao);
    h += `<h3>⚠️ Vícios</h3><div class="list pers-vicios">${ativos.length ? ativos.map((v) => `<div class="item pers-vicio"><div><b>${VICIOS[v].icone} ${VICIOS[v].nome}</b><div class="mini">há ${p.vicios[v] - 1} ${p.vicios[v] - 1 === 1 ? 'ano' : 'anos'}</div></div>
      <span class="row"><button class="btn small" data-pers="parar:${v}">Parar sozinho(a)</button><button class="btn small" data-pers="clinica:${v}">${v === 'celular' ? 'Detox' : 'Clínica'} ${fmtCurto(VICIOS[v].clinica)}</button></span></div>`).join('') : '<div class="item"><span class="mini">Nenhum vício. 🎉</span></div>'}
      ${remis.length ? `<div class="item"><span class="mini">Em recuperação: ${remis.map((v) => VICIOS[v].nome).join(', ')}</span></div>` : ''}</div>`;
    h += `<h3>📱 Redes sociais</h3>`;
    if (V.idade < 12) h += '<div class="card"><p class="mini">Você poderá criar um perfil aos 12 anos.</p></div>';
    else if (!p.rede) h += '<div class="card"><button class="btn primary" data-pers="criar">Criar perfil</button></div>';
    else {
      const r = p.rede;
      h += `<div class="card pers-rede"><div class="row-between"><b>${esc(r.nome)}</b><span class="tag">${fmtSeg(r.seg)} seguidores</span></div>
        <div class="stat"><span>Fama</span>${barra(V.fama)}<b>${Math.round(V.fama)}</b></div>
        ${r.cancelado ? '<p class="mini">🚫 Você está cancelado(a): o alcance caiu pela metade.</p>' : ''}
        <div class="pers-posts grid">${Object.entries(POSTS).map(([id, x]) => `<button class="tile" data-pers="post:${id}"><b>${x.nome}</b></button>`).join('')}</div>
        ${r.seg >= 5000 ? `<div class="acts"><button class="btn" data-pers="publi:0">💰 Fechar publi</button><button class="btn danger" data-pers="publi:1">🎲 Publi de apostas</button></div>` : '<p class="mini">Com 5 mil seguidores você pode fechar publicidades.</p>'}
      </div>`;
    }
    return h + '</section>';
  }

  function clique(acaoId) {
    const [a, arg] = acaoId.split(':');
    const p = V.pers;
    const lim = (k, n) => { if (usos(k) >= n) { toast('Você já fez isso o bastante este ano.'); return false; } usar(k); return true; };
    switch (a) {
      case 'abrir': tab = 'perfil'; render(); break;
      case 'voltar': tab = 'pessoas'; render(); break;
      case 'dieta': p.dieta = arg; save(); render(); break;
      case 'sono': p.sono = arg; save(); render(); break;
      case 'plano': p.plano = arg; acao(() => (arg === 'nenhum' ? 'Você cancelou o plano de saúde.' : `🏥 Você contratou o ${PLANOS[arg].nome.toLowerCase()}.`)); break;
      case 'parar': if (lim('parar_' + arg, 1)) acao(() => tratarVicio(arg, false)); break;
      case 'clinica': if (lim('clinica_' + arg, 1)) acao(() => tratarVicio(arg, true)); break;
      case 'criar': acao(criarPerfil); break;
      case 'post': if (lim('post', 3)) acao(() => postar(arg)); break;
      case 'publi': if (lim('publi', 2)) acao(() => publi(arg === '1')); break;
    }
  }

  // ---------------------------------------------------------------
  //  GANCHOS
  // ---------------------------------------------------------------
  MODULOS.push({
    id: 'personalidade',
    init() {
      ATIVIDADES.push({ id: 'redes', icone: '📱', nome: 'Perfil e redes sociais', desc: 'Postar, hábitos, vícios e plano de saúde', min: 10, custo: 0, max: 99,
        f: () => { tab = 'perfil'; return ''; } });
      // médico: plano de saúde barateia a consulta e ajuda na cura
      const med = ATIVIDADES.find((x) => x.id === 'medico');
      if (med && !med._pers) {
        med._pers = true;
        const fOrig = med.f;
        Object.defineProperty(med, 'custo', { get: () => (V && V.pers && V.pers.plano === 'premium' ? 0 : V && V.pers && V.pers.plano === 'basico' ? 150 : 400), configurable: true });
        med.f = () => {
          let r = fOrig();
          if (V.pers.plano !== 'nenhum' && V.doencas.length && P(V.pers.plano === 'premium' ? 0.35 : 0.2)) {
            const d = pick(V.doencas); V.doencas = V.doencas.filter((x) => x !== d);
            r += ` O plano cobriu um tratamento extra e você se curou de ${DOENCAS.find((x) => x.id === d).nome.toLowerCase()}.`;
          }
          return r;
        };
      }
    },
    migrar() {
      if (!V.pers) V.pers = { tracos: sortearTracos(), dieta: 'normal', sono: 'normal', plano: 'nenhum', vicios: {}, remissao: {}, rede: null };
      V.pers = Object.assign({ dieta: 'normal', sono: 'normal', plano: 'nenhum', vicios: {}, remissao: {}, rede: null }, V.pers);
      if (!Array.isArray(V.pers.tracos) || !V.pers.tracos.length) V.pers.tracos = sortearTracos();
      if (V.pers.rede && V.pers.rede.postsAno === undefined) V.pers.rede.postsAno = 0;
    },
    nascer() {
      V.pers.tracos = sortearTracos();
      aplicarTracosAoNascer();
      add(`Dizem que você tem jeito de ${V.pers.tracos.map((t) => traco(t).nome.toLowerCase()).join(', ')}.`, 'dim');
    },
    herdar(velho) {
      // cada traço do pai/mãe tem 40% de chance de passar para o filho
      const herdados = ((velho.pers && velho.pers.tracos) || []).filter(() => P(0.4)).slice(0, 2);
      V.pers.tracos = sortearTracos(herdados);
      V.pers.rede = null;
      if (herdados.length) add(`Você herdou de ${velho.nome} o jeito ${herdados.map((t) => traco(t).nome.toLowerCase()).join(' e ')}.`, 'dim');
    },
    ano() {
      anoTracos();
      anoSaudePers();
      anoRede();
    },
    telas: { perfil: telaPerfil },
    secao(aba) {
      if (aba === 'pessoas') return `<h3>🧬 Você</h3><div class="card pers-resumo"><div class="pers-tags">${V.pers.tracos.map(tagTraco).join(' ')}</div>
        <p class="mini">${DIETAS[V.pers.dieta]} · ${SONOS[V.pers.sono]}${Object.keys(V.pers.vicios).some((v) => V.pers.vicios[v]) ? ' · ⚠️ com vícios' : ''}${V.pers.rede ? ` · 📱 ${fmtSeg(V.pers.rede.seg)} seguidores` : ''}</p>
        <button class="btn" data-pers="abrir">Abrir meu perfil, hábitos e redes</button></div>`;
      return '';
    },
    ligar() {
      $$('[data-pers]').forEach((b) => (b.onclick = () => clique(b.dataset.pers)));
    },
  });

  CONQUISTAS.push(
    { id: 'pers_influencer', icone: '🤳', nome: 'Influencer', desc: 'Ter 1 milhão de seguidores', teste: (v) => !!(v.pers && v.pers.rede && v.pers.rede.seg >= 1e6) },
    { id: 'pers_cancelado', icone: '🚫', nome: 'Cancelado(a)', desc: 'Ser cancelado(a) na internet', teste: (v) => !!(v.pers && v.pers.rede && v.pers.rede.cancelado) },
    { id: 'pers_superou', icone: '🌱', nome: 'Superação', desc: 'Largar um vício', teste: (v) => !!(v.pers && Object.keys(v.pers.remissao).length) },
  );

  // usado pelos testes automatizados
  globalThis.__pers = { clique, postar, publi, tratarVicio, criarPerfil, pegarVicio, TRACOS, VICIOS, OPOSTOS, compativel };   // OPOSTOS/compativel: deus.js
})();
