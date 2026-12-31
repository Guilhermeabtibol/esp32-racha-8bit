// =====================================================================
//  Módulo: palco (E7 · carreiras de palco) + topos novos
//  · Trilhas de fama: música, atuação e esporte (e a ponte com criador(a)
//    de conteúdo de personalidade.js). Estado em V.palco.
//  · Topos: Ministro(a) do Supremo (indicação + sabatina), General
//    (concurso 'cadete' com estrelas por mérito) e Unicórnio (rodadas de
//    investimento na startup de NEGOCIOS). Estado em V.topos.
//  Expõe globalThis.PALCO = { estado(), acoes(), fazer(id) } para palco-ui.js.
//  Não edita outros módulos: lê o estado deles e embrulha funções globais no init.
// =====================================================================
'use strict';
(function () {
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const temT = (id) => (typeof temTraco === 'function' ? temTraco(id) : false);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const naoTrilhado = (t) => { try { if (globalThis.DESTINO && DESTINO.caminho) DESTINO.caminho(t); } catch (_) { /* sem destino */ } };
  const preso = () => !!(globalThis.estaPreso && estaPreso());
  const rede = () => (V.pers && V.pers.rede) || null;
  const seguidores = () => (rede() ? rede().seg : 0);
  const sorteio = (a, b) => a + Math.random() * (b - a);
  const lim = (k, n) => { if (usos(k) >= n) return false; usar(k); return true; };

  // =====================================================================
  //  DADOS DAS TRILHAS
  // =====================================================================
  const MODALIDADES = {
    futebol:   { icone: '⚽', nome: 'futebol', pico: 'Copa do Mundo', anoPico: 2, lanceA: 'Bater o pênalti decisivo', lanceB: () => g('Deixar o capitão bater', 'Deixar a capitã bater') },
    volei:     { icone: '🏐', nome: 'vôlei', pico: 'Campeonato Mundial', anoPico: 2, lanceA: 'Pedir a bola no match point', lanceB: () => 'Confiar na levantadora e no bloqueio' },
    atletismo: { icone: '🏃', nome: 'atletismo', pico: 'Olimpíada', anoPico: 0, lanceA: 'Sair rasgando para o recorde', lanceB: () => 'Correr com a cabeça e garantir o pódio' },
  };
  const TRILHAS = {
    musica: {
      icone: '🎤', nome: 'Música', residual: 0.08,
      niveis: () => [g('Cantor de barzinho', 'Cantora de barzinho'), 'Artista da cena local', g('Artista contratado', 'Artista contratada'), 'Sucesso nacional', 'Estrela da música', 'Lenda da música'],
      renda: [5e3, 20e3, 90e3, 280e3, 800e3, 2e6],
      premio: { nome: 'Troféu Vitrola de Ouro', icone: '🎙️', cats: () => ['Revelação', 'Música do Ano', 'Álbum do Ano', 'Artista do Ano'] },
      maximo: { nome: 'Grande Prêmio Sabiá de Cristal', icone: '🐦' },
      prox: ['juntar público nos bares até alguém querer te agenciar', 'chamar a atenção de uma gravadora', 'emplacar um sucesso no país inteiro', 'virar estrela: turnês e prêmios', 'o pico: estádio lotado ou turnê internacional', 'você é lenda; agora é cuidar do legado'],
    },
    atuacao: {
      icone: '🎬', nome: 'Atuação', residual: 0.04,
      niveis: () => [g('Ator amador', 'Atriz amadora'), g('Ator de teatro', 'Atriz de teatro'), 'Elenco de apoio', 'Protagonista', 'Estrela das telas', 'Lenda da atuação'],
      renda: [3e3, 18e3, 95e3, 260e3, 750e3, 1.8e6],
      premio: { nome: 'Troféu Holofote', icone: '🎭', cats: () => [g('Ator revelação', 'Atriz revelação'), g('Melhor ator de novela', 'Melhor atriz de novela'), g('Melhor ator de série', 'Melhor atriz de série'), g('Melhor ator de cinema', 'Melhor atriz de cinema')] },
      maximo: { nome: 'Coruja Dourada do Festival Internacional', icone: '🦉' },
      prox: ['ganhar palco no teatro até um(a) agente te notar', 'conseguir o primeiro papel de verdade', 'virar protagonista', 'virar estrela das telas', 'o pico: filme internacional ou a minissérie que para o país', 'você é lenda; agora é escolher os papéis que quiser'],
    },
    esporte: {
      icone: '⚽', nome: 'Esporte', residual: 0,
      niveis: () => ['Craque da várzea', 'Atleta da base', g('Atleta profissional', 'Atleta profissional'), 'Destaque do campeonato', 'Atleta da seleção', 'Lenda do esporte'],
      renda: [2e3, 12e3, 110e3, 350e3, 1e6, 2.4e6],
      premio: { nome: 'Troféu Craque do Ano', icone: '🥈', cats: () => ['Revelação do campeonato', 'Seleção do campeonato', 'Craque do campeonato', 'Atleta do ano'] },
      maximo: { nome: 'Prêmio Astro do Esporte Mundial', icone: '🌍' },
      prox: ['brilhar na várzea até passar numa peneira', 'subir para o time profissional', 'virar destaque do campeonato', 'chegar à seleção', 'o pico: ser campeão(ã) no maior torneio do mundo', 'você é lenda; agora é escolher a hora de parar'],
    },
  };
  // talento mínimo para chegar a cada nível (o treino sobe o talento um pouco)
  const REQ = [0, 24, 36, 46, 54, 61];
  const FAMA = [8, 20, 40, 62, 80, 93];

  const P_ = () => V.palco;
  const trilha = () => TRILHAS[P_().trilha];
  const icone = () => (P_().trilha === 'esporte' && MODALIDADES[P_().mod] ? MODALIDADES[P_().mod].icone : trilha().icone);
  const nomeNivel = (n) => trilha().niveis()[n === undefined ? P_().nivel : n];

  function talentoBase(t) {
    const st = V.st;
    let b;
    if (t === 'musica') b = 18 + (temT('artistico') ? 18 : 0) + (temT('carismatico') ? 9 : 0) + (st.feliz - 50) / 6 + (st.beleza - 50) / 8 - (temT('timido') ? 10 : 0);
    else if (t === 'atuacao') b = 16 + (temT('artistico') ? 14 : 0) + (temT('carismatico') ? 10 : 0) + (st.beleza - 50) / 3 + (st.intel - 50) / 8 - (temT('timido') ? 12 : 0);
    else b = 14 + (st.saude - 60) / 3 + (temT('saudavel') ? 12 : 0) + (temT('aventureiro') ? 4 : 0) + (temT('ambicioso') ? 4 : 0) - (temT('fragil') ? 18 : 0) + Math.max(0, 15 - V.idade);
    if (V.topos && V.topos.sobrenome) b += 6;   // filho(a) de artista
    return clamp(b + R(-12, 14));
  }
  // o talento é sorteado uma vez por trilha (tentar de novo não sorteia outro)
  function talento(t) {
    const tal = V.topos.tal;
    if (tal[t] === undefined) tal[t] = talentoBase(t);
    return tal[t];
  }

  function novoPalco(t, mod, nivel, via) {
    const tal = talento(t);
    V.palco = { trilha: t, mod: mod || null, nivel: nivel || 0, auge: nivel || 0, xp: 0, pop: R(3, 9), talento: tal, talento0: tal,
      contrato: null, emp: null, premios: [], escolhas: {}, ativo: true, aposentado: false, inicio: V.idade, anos: 0,
      mult: 1, prest: 0, xpMult: 1, felizAno: 0, teto: false, decad: 0, ultimaRenda: 0, residual: 0, lesao: 0, revelacao: false,
      semSelecao: false, via: via || 'base', ultimoIndicado: -9 };
    return V.palco;
  }

  // =====================================================================
  //  ENTRADA (começo humilde)
  // =====================================================================
  function tentarEntrada(t, esp) {
    if (!lim('palco_teste', 1)) return 'Você já fez um teste este ano.';
    const tal = talento(t);
    const ok = P(clamp((0.35 + (tal - 25) / 70 + sorte()) * 100, 8, 92) / 100);
    if (!ok) {
      if (t === 'musica') return 'Você desafinou no refrão mais pedido do bar e a plateia percebeu. Fica para o ano que vem.';
      if (t === 'atuacao') return 'No teste de elenco você esqueceu o texto e improvisou um poema sobre a fila do banco. Não passou.';
      return `Você foi à peneira de ${MODALIDADES[esp].nome}, mas o olheiro anotou outro nome. Treine e tente de novo.`;
    }
    novoPalco(t, esp, 0, 'base');
    mod({ feliz: 6 });
    if (t === 'musica') return '🎤 O dono do bar gostou e te chamou para tocar toda sexta. Cachê: uma porção de fritas e uns trocados.';
    if (t === 'atuacao') return '🎭 Você passou no teste de elenco: figurante numa peça amadora e, de bônus, o papel de árvore falante.';
    return `${MODALIDADES[esp].icone} Você passou na peneira! Agora treina ${MODALIDADES[esp].nome} todo dia depois da escola.`;
  }

  function escolherModalidade() {
    modal({ titulo: '🏅 Qual esporte?', texto: 'O professor de educação física diz que você leva jeito. Em qual peneira você vai?',
      opcoes: [...Object.entries(MODALIDADES).map(([id, m]) => ({ t: `${m.icone} ${m.nome.charAt(0).toUpperCase() + m.nome.slice(1)}`, f: () => tentarEntrada('esporte', id) })), { t: 'Deixa pra lá', f: () => '' }] });
    return '';
  }

  // criador(a) de conteúdo com muitos seguidores pode virar artista (personalidade.js)
  function entradaRede() {
    const s = seguidores();
    const pop = clamp((Math.log10(Math.max(1, s)) - 3) * 18);
    modal({ titulo: '📱 Dos stories para o palco', texto: `Com ${fmtCurto(s).replace('R$ ', '')} seguidores, chegaram dois convites: gravar uma música ou atuar numa série.`,
      opcoes: [
        { t: '🎤 Gravar a música', f: () => { novoPalco('musica', null, 1, 'rede'); V.palco.pop = pop; V.palco.talento = clamp(V.palco.talento + 4); return '🎤 Sua primeira música saiu com clipe no seu perfil. Os comentários: metade amou, metade disse que é playback.'; } },
        { t: '🎬 Atuar na série', f: () => { novoPalco('atuacao', null, 1, 'rede'); V.palco.pop = pop; return '🎬 Você estreou numa série. A crítica torceu o nariz para "influencer atuando", mas a audiência veio.'; } },
        { t: 'Continuar só nas redes', f: () => 'Você preferiu seguir criando conteúdo.' },
      ] });
    return '';
  }

  // =====================================================================
  //  DEGRAUS (cada um é uma decisão)
  // =====================================================================
  function aplicar(ef) {
    const p = P_();
    if (!ef) return;
    if (ef.pop) p.pop = clamp(p.pop + ef.pop);
    if (ef.mult) p.mult = Math.round(p.mult * ef.mult * 1000) / 1000;
    if (ef.prest) p.prest += ef.prest;
    if (ef.xpMult) p.xpMult = ef.xpMult;
    if (ef.felizAno !== undefined) p.felizAno = ef.felizAno;
    if (ef.feliz || ef.saude) mod({ feliz: ef.feliz || 0, saude: ef.saude || 0 });
    if (ef.karma) karma(ef.karma);
    if (ef.familia) { const pa = parceiro(); if (pa) pa.rel = clamp(pa.rel + ef.familia); vivos('filho').forEach((f) => (f.rel = clamp(f.rel + ef.familia))); }
    if (ef.contrato) p.contrato = Object.assign({ valor: 0 }, ef.contrato);
    if (ef.emp) p.emp = ef.emp;
    if (ef.esc) p.escolhas[ef.esc[0]] = ef.esc[1];
    if (ef.din) din(ef.din);
  }
  const MOMENTO = [null,
    () => ({ peso: 2, texto: `Virou ${nomeNivel(1).toLowerCase()}.` }),
    () => ({ peso: 3, texto: `Assinou o primeiro contrato de verdade${P_().contrato ? ` (${P_().contrato.nome})` : ''}.` }),
    () => ({ peso: 4, texto: P_().trilha === 'musica' ? 'Virou sucesso nacional: o país inteiro cantou o refrão.' : P_().trilha === 'atuacao' ? 'Virou protagonista.' : 'Virou destaque do campeonato.' }),
    () => ({ peso: 4, texto: P_().trilha === 'esporte' ? `Vestiu a camisa da seleção de ${MODALIDADES[P_().mod].nome}.` : `Virou ${nomeNivel(4).toLowerCase()}.` }),
    () => ({ peso: 5, texto: `Chegou ao topo: ${nomeNivel(5).toLowerCase()}.` }),
  ];
  function subir(n) {
    const p = P_();
    p.nivel = n; p.xp = 0; p.teto = false; p.decad = 0;
    p.auge = Math.max(p.auge, n);
    p.pop = clamp(p.pop + [0, 8, 10, 12, 12, 15][n]);
    const r = rede();
    if (r) r.seg += Math.round([0, 2e3, 3e4, 4e5, 2e6, 6e6][n] * sorteio(0.5, 1.5));
    else if (n >= 2 && V.pers) {
      // a gravadora/agência/clube cria o perfil oficial (mesmo formato de personalidade.js)
      V.pers.rede = { seg: R(5000, 20000), posts: 0, postsAno: 0, cancelado: 0, nome: `@${V.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}oficial` };
      add(`📱 Sua equipe criou o perfil oficial ${V.pers.rede.nome}.`, 'dim');
    }
    famaDoAno();
    mod({ feliz: 4 + n * 2 });
    const m = MOMENTO[n]();
    reg({ icone: icone(), texto: m.texto, peso: m.peso, tipo: n === 5 ? 'topo' : 'palco' });
  }
  // embrulha a opção: confere se a carreira ainda está no mesmo degrau, aplica e sobe
  const sobe = (n, ef, res, extra) => () => {
    const p = P_();
    if (!p || !p.ativo || p.nivel !== n) return '';
    let t = '';
    if (n + 1 >= 2 && V.trab) { t = ` Você deixou o cargo de ${V.trab.cargo} para viver disso.`; V.trab = null; }
    aplicar(ef);
    subir(n + 1);
    if (extra) extra();
    return (typeof res === 'function' ? res() : res) + t;
  };
  const recusar = (n, txt) => () => {
    const p = P_();
    if (p && p.nivel === n) p.xp = 55;
    naoTrilhado(`Aos ${V.idade} você recusou o próximo degrau do palco. ${txt}`);
    return 'Você preferiu esperar. O palco não some, mas também não espera para sempre.';
  };
  // degrau arriscado: sucesso sobe; falha volta o xp
  const arrisca = (n, chance, ok, falha) => () => {
    const p = P_();
    if (!p || !p.ativo || p.nivel !== n) return '';
    if (P(Math.max(0.05, Math.min(0.92, chance())))) return sobe(n, ok.ef, ok.res, ok.extra)();
    aplicar(falha.ef);
    p.xp = 40;
    reg({ icone: '🌧️', texto: falha.momento, peso: 3, tipo: 'palco' });
    return falha.res;
  };

  function empresarios(n, palavra) {
    const s1 = P(0.5) ? 'M' : 'F', s2 = P(0.5) ? 'M' : 'F';
    const e1 = `${nomeAleatorio(s1)} ${pick(SOBRENOMES)}`, e2 = nomeAleatorio(s2);
    const a1 = s1 === 'F' ? 'a' : 'o', a2 = s2 === 'F' ? 'a' : 'o';
    const quem1 = palavra === 'agente' ? 'agente' : s1 === 'F' ? 'empresária' : 'empresário';
    return { titulo: '🤝 Proposta de agenciamento', texto: `Seu nome começou a circular. Duas pessoas querem cuidar da sua carreira: ${e1}, ${quem1} famos${a1} no meio (fica com 30% de tudo), e ${e2}, amig${a2} de longa data que nunca agenciou ninguém (fica com 10%).`,
      classe: 'momento', momento: { peso: 2 },
      opcoes: [
        { t: `🕶️ Assinar com ${e1} (30%)`, f: sobe(n, { emp: { nome: e1, corte: 0.3, bonus: 9, tipo: 'famoso' }, pop: 5 }, `${e1} tem a agenda de meio mundo. Seus cachês dobraram, mas ${s1 === 'F' ? 'ela' : 'ele'} fica com uma fatia gorda.`) },
        { t: `🤝 Ficar com ${e2} (10%)`, f: sobe(n, { emp: { nome: e2, corte: 0.1, bonus: 4, tipo: 'amigo' }, feliz: 3 }, `${e2} não tem contatos, mas acredita em você mais do que sua própria mãe.`) },
        { t: 'Seguir sem ninguém por enquanto', f: recusar(n, 'Talvez um(a) agente tivesse aberto portas.') },
      ] };
  }

  function degrauMusica(n) {
    const tal = () => P_().talento;
    if (n === 0) return empresarios(0, 'empresario');
    if (n === 1) return { titulo: '💿 Duas gravadoras na porta', texto: 'A Sonora Brasil Music oferece adiantamento gordo e rádio no país todo, mas escolhe repertório e figurino. O selo independente Discos Quintal paga pouco e deixa você decidir tudo.', classe: 'momento', momento: { peso: 3 },
      opcoes: [
        { t: '🏢 Sonora Brasil Music (grande)', f: sobe(1, { contrato: { nome: 'Sonora Brasil Music', tipo: 'gravadora grande', anos: 4 }, mult: 1.25, pop: 10, xpMult: 1.2, felizAno: -2, esc: ['selo', 'grande'] }, 'Contrato de 4 anos e uma reunião sobre "o seu visual". Mais dinheiro, menos liberdade.') },
        { t: '🏡 Discos Quintal (independente)', f: sobe(1, { contrato: { nome: 'Discos Quintal', tipo: 'selo independente', anos: 3 }, mult: 0.85, prest: 2, felizAno: 2, esc: ['selo', 'indie'] }, 'Menos dinheiro, mas o disco é seu do primeiro ao último acorde. A crítica adora gente assim.') },
        { t: 'Recusar as duas', f: recusar(1, 'Uma gravadora poderia ter mudado tudo.') },
      ] };
    if (n === 2) return { titulo: '🎶 A música que pode mudar tudo', texto: 'Você tem duas cartas na manga: um refrão chiclete feito para o verão ou um álbum autoral de 14 faixas que você carrega há anos.', classe: 'momento', momento: { peso: 4 },
      opcoes: [
        { t: '🍬 Lançar o chiclete de verão', f: sobe(2, { pop: 14, mult: 1.2, prest: -1, esc: ['hit', 'chiclete'] }, 'A música grudou em todo carro de som do país. A crítica torceu o nariz; sua conta bancária, não.') },
        { t: '💿 Lançar o álbum autoral', f: sobe(2, { pop: 5, prest: 2, esc: ['hit', 'autoral'] }, '"Obra-prima", escreveu um crítico que nunca elogia ninguém. Demorou a pegar, mas pegou.') },
      ] };
    if (n === 3) return { titulo: '🌟 Agenda de estrela', texto: 'O escritório mandou duas propostas: uma turnê nacional de 80 shows ou uma residência fixa na sua cidade, um show grande por mês.', classe: 'momento', momento: { peso: 4 },
      opcoes: [
        { t: '🚌 Turnê nacional de 80 shows', f: sobe(3, { mult: 1.3, saude: -8, familia: -8, pop: 8 }, 'Oitenta cidades, oitenta hotéis iguais. O cansaço é real, o dinheiro também.') },
        { t: '🏠 Residência na sua cidade', f: sobe(3, { mult: 0.95, feliz: 6, familia: 6, prest: 1 }, 'Você dorme em casa e o show virou ponto turístico. Menos dinheiro, mais vida.') },
      ] };
    return { titulo: '🏟️ O pico', texto: 'Chegou a hora do maior passo da carreira: lotar um estádio inteiro ou levar sua música para fora do país.', classe: 'momento', momento: { peso: 5 },
      opcoes: [
        { t: '🏟️ Show na Arena Aurora (70 mil lugares)', f: arrisca(4, () => 0.38 + tal() / 250 + P_().pop / 400 + sorte(),
          { ef: { din: R(8, 20) * 1e5, pop: 12 }, res: 'Setenta mil pessoas cantaram o refrão sem você. Você chorou no bis.' },
          { ef: { din: -R(3, 8) * 1e5, pop: -10 }, res: '⛈️ Choveu granizo, metade do público foi embora e o prejuízo da produção ficou com você. O estádio fica para a próxima.', momento: 'O show no estádio naufragou na chuva.' }) },
        { t: '✈️ Turnê internacional', f: arrisca(4, () => 0.32 + tal() / 220 + sorte(),
          { ef: { din: R(10, 25) * 1e5, prest: 2, familia: -10 }, res: 'Lisboa, Buenos Aires, Tóquio: japoneses cantando em português a letra inteira. A saudade de casa veio junto.' },
          { ef: { pop: -8, din: -R(2, 5) * 1e5 }, res: '🧳 Três datas vazias e a turnê foi cancelada. Você voltou com a mala cheia de camisetas encalhadas.', momento: 'A turnê internacional foi cancelada no meio.' }) },
        { t: 'Ainda não estou pront' + g('o', 'a'), f: recusar(4, 'O estádio ficou vazio de você.') },
      ] };
  }

  function degrauAtuacao(n) {
    const tal = () => P_().talento;
    if (n === 0) return empresarios(0, 'agente');
    if (n === 1) return { titulo: '🎬 O primeiro papel de verdade', texto: 'Dois convites: um papel na novela das nove da TV Horizonte (fama rápida, dinheiro, risco de virar "aquele personagem" para sempre) ou o filme autoral de uma diretora estreante (cachê baixo, prestígio alto).', classe: 'momento', momento: { peso: 3 },
      opcoes: [
        { t: '📺 Novela das nove na TV Horizonte', f: sobe(1, { contrato: { nome: 'TV Horizonte', tipo: 'contrato de novela', anos: 3 }, pop: 12, mult: 1.2, esc: ['estreia', 'novela'] }, 'Seu personagem virou bordão no país. Na padaria, já te chamam pelo nome dele.') },
        { t: '🎞️ Filme autoral', f: sobe(1, { contrato: { nome: 'Produtora Lanterna', tipo: 'cinema autoral', anos: 2 }, mult: 0.7, prest: 3, esc: ['estreia', 'autoral'] }, 'O filme passou em seis cinemas e em todos os festivais. Os críticos decoraram o seu nome.') },
        { t: 'Esperar um papel melhor', f: recusar(1, 'Aquele papel foi parar com outra pessoa, que virou estrela.') },
      ] };
    if (n === 2) return { titulo: '🌟 Protagonista', texto: 'A TV Horizonte quer você como protagonista da próxima novela. Ao mesmo tempo, a plataforma Fluxo+ oferece o papel principal de uma série gravada em três países.', classe: 'momento', momento: { peso: 4 },
      opcoes: [
        { t: '📺 Protagonista da novela', f: sobe(2, { pop: 14, mult: 1.15 }, 'Cento e oitenta capítulos, e o Brasil parou para o seu último.') },
        { t: '🌐 Série internacional na Fluxo+', f: sobe(2, { pop: 6, mult: 1.35, prest: 1 }, 'Você gravou em três idiomas e aprendeu a pedir café em todos eles.') },
      ] };
    if (n === 3) return { titulo: '📝 Contrato de estrela', texto: 'A TV Horizonte oferece exclusividade com salário fixo altíssimo. A alternativa é seguir livre, escolhendo papel por papel.', classe: 'momento', momento: { peso: 4 },
      opcoes: [
        { t: '🔒 Exclusividade com a TV Horizonte', f: sobe(3, { contrato: { nome: 'TV Horizonte', tipo: 'exclusividade', anos: 5 }, mult: 1.3, felizAno: -1 }, 'Salário de diretoria e um camarim com seu nome na porta. Os papéis, a emissora escolhe.') },
        { t: '🎭 Seguir livre', f: sobe(3, { mult: 0.9, prest: 2, felizAno: 2 }, 'Nem sempre tem trabalho, mas todo trabalho é escolha sua.') },
      ] };
    return { titulo: '🎥 O pico', texto: 'Dois convites que só aparecem uma vez: um filme internacional em inglês, de um diretor premiado, ou o papel principal de uma minissérie histórica que promete parar o país.', classe: 'momento', momento: { peso: 5 },
      opcoes: [
        { t: '🎬 Filme internacional em inglês', f: arrisca(4, () => 0.32 + tal() / 220 + sorte(),
          { ef: { pop: 10, prest: 3, din: R(5, 15) * 1e5 }, res: 'O filme estreou em quarenta países. Seu nome entrou na lista dos festivais.', extra: () => cerimonia(true) },
          { ef: { pop: -5 }, res: '🙃 Seu sotaque virou meme e o filme estreou direto no streaming, numa terça-feira.', momento: 'O filme internacional estreou direto no streaming.' }) },
        { t: '📜 Minissérie histórica nacional', f: arrisca(4, () => 0.45 + tal() / 250 + sorte(),
          { ef: { pop: 18, din: R(4, 9) * 1e5 }, res: 'A minissérie parou o país. Escolas passaram o último capítulo na aula de história.' },
          { ef: { pop: -4 }, res: '🗄️ A minissérie foi engavetada por "mudança de estratégia". Ninguém sabe qual.', momento: 'A minissérie histórica foi engavetada.' }) },
        { t: 'Ainda não', f: recusar(4, 'Aquele papel teria entrado para a história.') },
      ] };
  }

  function degrauEsporte(n) {
    const p = P_(), m = MODALIDADES[p.mod], tal = () => p.talento;
    if (n === 0) return { titulo: `${m.icone} Duas portas abertas`, texto: 'Dois clubes querem você nas categorias de base: o Atlético Capital, gigante e concorrido, ou o Ipê do Cerrado EC, do interior, onde você jogaria todo fim de semana.', classe: 'momento', momento: { peso: 2 },
      opcoes: [
        { t: '🏙️ Base do Atlético Capital', f: sobe(0, { contrato: { nome: 'Atlético Capital', tipo: 'categoria de base', anos: 3 }, xpMult: 1.15, pop: 4 }, 'Alojamento com mais vinte sonhadores. Concorrência feroz, estrutura de primeira.') },
        { t: '🌾 Base do Ipê do Cerrado EC', f: sobe(0, { contrato: { nome: 'Ipê do Cerrado EC', tipo: 'categoria de base', anos: 3 }, xpMult: 1.05, feliz: 3, prest: 1 }, 'Campo esburacado, mas você joga todo sábado e a cidade inteira já sabe seu nome.') },
        { t: 'Continuar na várzea', f: recusar(0, 'Um clube de base podia ter mudado sua vida.') },
      ] };
    if (n === 1) {
      const pai = pais()[0];
      return { titulo: '✍️ O primeiro contrato profissional', texto: `Você vai subir para o profissional. Quem negocia? Um empresário poderoso do meio (20%) ou ${pai ? `${pai.tipo === 'mae' ? 'sua mãe' : 'seu pai'}, ${pai.nome}` : 'um primo que entende de planilha'} (10%).`, classe: 'momento', momento: { peso: 3 },
        opcoes: [
          { t: '🕶️ Empresário poderoso (20%)', f: sobe(1, { emp: { nome: `${nomeAleatorio('M')} ${pick(SOBRENOMES)}`, corte: 0.2, bonus: 8, tipo: 'famoso' }, contrato: { nome: p.contrato ? p.contrato.nome : 'Atlético Capital', tipo: 'contrato profissional', anos: 3 } }, 'Contrato assinado com cláusula de multa em euro. Você nem sabia que isso existia.') },
          { t: `👪 ${pai ? (pai.tipo === 'mae' ? 'Sua mãe' : 'Seu pai') : 'O primo'} cuida de tudo (10%)`, f: sobe(1, { emp: { nome: pai ? pai.nome : 'Seu primo', corte: 0.1, bonus: 3, tipo: 'familia' }, contrato: { nome: p.contrato ? p.contrato.nome : 'Ipê do Cerrado EC', tipo: 'contrato profissional', anos: 3 } }, () => { if (pai) pai.rel = clamp(pai.rel + 15); return 'Contrato modesto, revisado na mesa da cozinha. Ninguém vai te passar a perna.'; }) },
        ] };
    }
    if (n === 2) return { titulo: '💼 Proposta de transferência', texto: 'O Metrópole FC, o clube mais rico do país, oferece um salário enorme, mas a posição tem dois titulares. O Tupã FC, de meio de tabela, garante você titular absoluto(a) e vitrine.', classe: 'momento', momento: { peso: 4 },
      opcoes: [
        { t: '💰 Metrópole FC (rico, banco de reservas)', f: sobe(2, { contrato: { nome: 'Metrópole FC', tipo: 'contrato de estrela', anos: 4 }, mult: 1.5, xpMult: 0.8, pop: 3 }, 'Salário de novela e lugar cativo no banco. Quando entra, a torcida canta seu nome.') },
        { t: '👕 Tupã FC (titular absoluto)', f: sobe(2, { contrato: { nome: 'Tupã FC', tipo: 'titular absoluto', anos: 3 }, xpMult: 1.2, pop: 10 }, 'Você joga todas. Os gols viraram vinheta do jornal esportivo.') },
      ] };
    if (n === 3) return { titulo: '🇧🇷 A convocação', texto: `Saiu a lista da seleção de ${m.nome} e o seu nome está lá. No mesmo dia, um clube de uma liga do Golfo oferece um salário de outro planeta, com uma condição: abrir mão da seleção.`, classe: 'momento', momento: { peso: 4 },
      opcoes: [
        { t: '🇧🇷 Aceitar a convocação', f: sobe(3, { pop: 12, prest: 2 }, 'Você chorou ouvindo o hino. A família inteira chorou na sala.') },
        { t: '🏜️ Aceitar a fortuna do Golfo', f: () => { const pp = P_(); if (!pp || pp.nivel !== 3) return ''; pp.semSelecao = true; pp.xp = 0; aplicar({ din: R(15, 40) * 1e5, mult: 2, pop: -10 }); pp.contrato = { nome: 'Al-Duna FC', tipo: 'liga do Golfo', anos: 3, valor: 0 }; reg({ icone: '🏜️', texto: 'Trocou a seleção por uma fortuna no Golfo.', peso: 3, tipo: 'palco' }); naoTrilhado(`Aos ${V.idade} você trocou a seleção pelo dinheiro do Golfo. E se tivesse vestido a camisa?`); return 'Você ficou rico(a) num estádio com ar-condicionado. A seleção seguiu sem você.'; } },
      ] };
    // pico: só no ano do grande torneio
    return { titulo: `🏆 A final da ${m.pico}`, texto: `É a final da ${m.pico}. Último lance, o país inteiro de olho. A decisão é sua.`, classe: 'momento', momento: { peso: 5 },
      opcoes: [
        { t: `🔥 ${m.lanceA}`, f: arrisca(4, () => 0.22 + tal() / 180 + sorte(),
          { ef: { pop: 20 }, res: `🏆 ${g('CAMPEÃO', 'CAMPEÃ')}! Foi você quem decidiu. Seu lance vai passar na TV pelos próximos cinquenta anos.`, extra: () => premiar({ nome: `Campeã${g('o', '')} da ${m.pico}`, icone: '🏆' }, 5) },
          { ef: { pop: -15, feliz: -15 }, res: '💔 Não deu. O lance foi para fora, e o país inteiro sentiu junto com você.', momento: `Perdeu o lance decisivo na final da ${m.pico}.` }) },
        { t: `🤝 ${m.lanceB()}`, f: arrisca(4, () => 0.36 + sorte(),
          { ef: { pop: 8 }, res: `🏆 ${g('CAMPEÃO', 'CAMPEÃ')}! O time decidiu junto e você ergueu a taça no meio da festa.`, extra: () => premiar({ nome: `Campeã${g('o', '')} da ${m.pico}`, icone: '🏆' }, 5) },
          { ef: { pop: -4 }, res: 'Vice. Doeu, mas ninguém pôs a culpa em você.', momento: `Ficou com o vice da ${m.pico}.` }) },
      ] };
  }

  function ofertaDegrau() {
    const p = P_(), n = p.nivel;
    if (p.trilha === 'musica') return degrauMusica(n);
    if (p.trilha === 'atuacao') return degrauAtuacao(n);
    return degrauEsporte(n);
  }
  // pode tentar o próximo degrau agora? (idade, torneio, seleção)
  function janela() {
    const p = P_(), n = p.nivel;
    if (n >= 5) return false;
    if (p.trilha !== 'esporte') return V.idade <= 72;
    if (n === 0) return V.idade <= 19;
    if (n === 1) return V.idade <= 23;
    if (n === 3) return !p.semSelecao && V.idade <= 32;
    if (n === 4) return V.idade <= 35 && anoAtual() % 4 === MODALIDADES[p.mod].anoPico;
    return true;
  }

  // =====================================================================
  //  PRÊMIOS
  // =====================================================================
  function premiar(pr, peso) {
    const p = P_();
    p.premios.push({ nome: pr.nome, icone: pr.icone, ano: anoAtual(), idade: V.idade });
    p.pop = clamp(p.pop + (peso >= 5 ? 12 : 6));
    mod({ feliz: peso >= 5 ? 14 : 8 });
    reg({ icone: pr.icone, texto: `Ganhou: ${pr.nome}.`, peso, tipo: 'premio' });
  }
  function categoria() {
    const p = P_(), cats = trilha().premio.cats();
    if (!p.revelacao && p.nivel <= 3) return 0;
    if (p.trilha === 'musica') return p.nivel >= 4 && P(0.4) ? 3 : p.escolhas.hit === 'autoral' || p.escolhas.selo === 'indie' ? (P(0.6) ? 2 : 1) : (P(0.6) ? 1 : 2);
    if (p.trilha === 'atuacao') return p.escolhas.estreia === 'autoral' ? (P(0.6) ? 3 : 2) : (P(0.6) ? 1 : 2);
    return Math.min(cats.length - 1, Math.max(1, p.nivel - 1));
  }
  function cerimonia(maximo) {
    const p = P_(), t = trilha();
    const pr = maximo ? t.maximo : t.premio;
    const k = maximo ? -1 : categoria();
    const nome = maximo ? pr.nome : `${pr.nome} · ${t.premio.cats()[k]}`;
    if (k === 0) p.revelacao = true;
    p.ultimoIndicado = V.idade;
    const base = (maximo ? 0.18 : 0.26) + (p.talento - 50) / 150 + p.pop / 400 + p.prest * 0.04 + sorte();
    const rival = `${nomeAleatorio(V.sexo)} ${pick(SOBRENOMES)}`;
    const ganhar = (b) => P(Math.max(0.05, Math.min(0.85, base + b)));
    const vence = (txt) => { premiar({ nome, icone: pr.icone }, maximo ? 5 : 4); return txt; };
    fila.push({ titulo: `${pr.icone} ${maximo ? 'Indicação ao ' : ''}${nome}`, classe: 'momento', momento: { peso: maximo ? 5 : 4 },
      texto: `Você foi indicad${g('o', 'a')}${maximo ? '' : ` na categoria ${t.premio.cats()[k]}`}. Na disputa, ${rival} é ${g('o', 'a')} favorit${g('o', 'a')}. A cerimônia é hoje à noite.`,
      opcoes: [
        { t: '📝 Levar um discurso emocionado', f: () => (ganhar(0) ? vence(`🏆 Você ganhou! O discurso agradecendo ${pais().length ? (pais()[0].tipo === 'mae' ? 'à sua mãe' : 'ao seu pai') : 'aos seus avós'} fez a plateia chorar.`) : (mod({ feliz: -3 }), `Deu ${rival}. Você aplaudiu de pé e guardou o discurso para a próxima.`)) },
        { t: '😎 Ir de look ousado e improvisar', f: () => { p.pop = clamp(p.pop + 3); if (ganhar(0.03)) return vence('🏆 Você ganhou e improvisou um agradecimento que virou meme do bem. Seu look foi o mais comentado da noite.'); if (P(0.3)) { p.pop = clamp(p.pop - 6); return `Deu ${rival}, e a sua careta na hora do anúncio virou figurinha nacional.`; } return `Deu ${rival}, mas seu look ganhou a internet.`; } },
        { t: '🏠 Não ir e mandar um vídeo', f: () => (ganhar(-0.06) ? vence('🏆 Você ganhou de pijama! O vídeo de agradecimento com o cachorro no colo viralizou.') : `Deu ${rival}. Pelo menos você estava de pijama.`) },
      ] });
  }

  // =====================================================================
  //  O ANO NO PALCO
  // =====================================================================
  function famaDoAno() {
    const p = P_();
    if (!p) return;
    const alvo = FAMA[p.nivel] * (0.7 + p.pop / 333) * (p.ativo ? 1 : 0.85);
    V.fama = clamp(Math.max(V.fama, alvo));
  }
  function renda() {
    const p = P_(), t = trilha();
    let bruto = t.renda[p.nivel] * (0.55 + p.pop / 90) * p.mult * sorteio(0.85, 1.15);
    if (p.lesao) bruto *= 0.5;
    if (V.trab && p.nivel >= 2) bruto *= 0.4;
    const corte = p.emp ? p.emp.corte : 0;
    const liq = Math.round(bruto * (1 - corte) * (p.nivel >= 2 ? 0.78 : 1) / 100) * 100;
    if (p.contrato) p.contrato.valor = Math.round(bruto / 1000) * 1000;
    p.ultimaRenda = liq;
    if (liq > 0) {
      din(liq);
      const fonte = p.trilha === 'musica' ? (p.nivel >= 3 ? 'Shows, streaming e direitos' : 'Cachês de show') : p.trilha === 'atuacao' ? 'Cachês e contratos' : (p.nivel >= 2 ? 'Salário e prêmios do clube' : 'Ajuda de custo');
      add(`${icone()} ${fonte}${corte ? ` (já sem os ${Math.round(corte * 100)}% de ${p.emp.nome})` : ''}: +${fmt(liq)}`, 'money');
    }
  }

  function anoAtivo() {
    const p = P_(), t = trilha();
    p.anos++;
    // treino do ano (ações) já somou xp; aqui entra o ano corrido
    let ganho = 4 + (p.talento - 28) * 0.4 + (p.emp ? p.emp.bonus : 0) + p.pop * 0.06 + sorte() * 60 + R(-6, 8)
      + (temT('ambicioso') ? 3 : 0) - (temT('preguicoso') ? 4 : 0) + (p.trilha !== 'esporte' && temT('carismatico') ? 2 : 0);
    if (p.trilha === 'esporte' && V.idade > 30) ganho -= (V.idade - 30) * 3;
    ganho *= p.xpMult / Math.pow(p.nivel + 1, 0.35);
    if (V.trab) ganho *= p.nivel >= 2 ? 0.35 : 0.7;
    if (V.edu.facul) ganho *= 0.8;
    if (p.lesao) ganho = Math.min(ganho, 0);
    p.xp = clamp(p.xp + Math.max(-10, ganho));
    renda();
    // popularidade e humor
    p.pop = clamp(p.pop + R(-6, 3) + (p.emp ? 1 : 0) - (V.trab && p.nivel >= 2 ? 4 : 0) - (p.trilha === 'esporte' && V.idade > 32 ? 4 : 0));
    if (p.felizAno) mod({ feliz: p.felizAno });
    if (p.lesao) p.lesao--;
    if (p.contrato && p.contrato.anos !== undefined) {
      p.contrato.anos--;
      if (p.contrato.anos <= 0) {
        if (p.pop < 22 && p.nivel >= 2) { add(`📄 ${p.contrato.nome} não renovou o seu contrato. Você segue por conta própria.`, 'bad'); p.contrato = null; p.mult = Math.min(p.mult, 1); }
        else { p.contrato.anos = R(2, 4); add(`📄 Contrato renovado com ${p.contrato.nome} por mais ${p.contrato.anos} anos.`, 'dim'); }
      }
    }
    famaDoAno();
    if (V.pers && rede() && p.nivel >= 2) rede().seg += Math.round(rede().seg * p.pop / 2500);

    // golpe do empresário famoso
    if (p.emp && p.emp.tipo === 'famoso' && p.ultimaRenda > 0 && P(0.035)) {
      const x = Math.round(p.ultimaRenda * 0.5);
      din(-Math.min(x, Math.max(0, V.dinheiro)));
      add(`🕵️ ${p.emp.nome} sumiu com ${fmt(x)} dos seus cachês. Você está sem empresário(a).`, 'bad');
      reg({ icone: '🕵️', texto: `Levou um golpe de ${p.emp.nome}, seu(sua) próprio(a) empresário(a).`, peso: 3, tipo: 'palco' });
      p.emp = null;
    }
    // decadência
    if (p.nivel >= 3 && p.nivel < 5 && p.pop < 18) {
      if (++p.decad >= 2) {
        p.nivel--; p.decad = 0; p.xp = 30; p.mult = Math.max(0.8, p.mult * 0.9);
        add(`📉 A sua fase passou. Agora você é ${nomeNivel().toLowerCase()}.`, 'bad');
        reg({ icone: '📉', texto: `A fase passou: voltou a ser ${nomeNivel().toLowerCase()}.`, peso: 3, tipo: 'decadencia' });
      }
    } else p.decad = 0;

    // um acontecimento grande por ano: lesão, escândalo, volta por cima ou o próximo degrau
    const vicio = V.pers && V.pers.vicios ? (V.pers.vicios.bebida ? 0.02 : 0) + (V.pers.vicios.apostas ? 0.02 : 0) : 0;
    const pLesao = p.trilha === 'esporte' ? 0.05 + Math.max(0, V.idade - 28) * 0.01 + (temT('fragil') ? 0.04 : 0) - (temT('saudavel') ? 0.025 : 0) : 0.012;
    if (p.nivel >= 1 && !p.lesao && P(pLesao)) return lesao();
    if (p.nivel >= 2 && P(0.02 + V.fama / 1600 + (V.karma < 35 ? 0.03 : 0) + vicio)) return escandalo();
    if (p.auge >= 3 && p.nivel < p.auge && V.idade >= 32 && P(0.08)) return retorno();
    // aposentadoria do atleta
    if (p.trilha === 'esporte' && V.idade >= 39) return aposentarPalco(true);
    if (p.trilha === 'esporte' && V.idade >= 34 && P(0.25)) return perguntaAposentar();
    if (p.trilha === 'esporte' && p.nivel <= 1 && V.idade > 23) {
      p.ativo = false; p.aposentado = true;
      add(`${icone()} A idade da base passou. O ${MODALIDADES[p.mod].nome} virou o seu racha de domingo.`, 'dim');
      naoTrilhado(`Aos ${V.idade} você deixou o sonho de ser atleta profissional de ${MODALIDADES[p.mod].nome}.`);
      return;
    }
    if (p.xp >= 100) {
      if (p.talento < REQ[p.nivel + 1]) {
        p.xp = 85;
        if (!p.teto) { p.teto = true; add(`${icone()} Você sente que bateu num teto. Para o próximo degrau, falta talento: ensaie e treine mais.`, 'dim'); }
      } else if (janela()) { fila.push(ofertaDegrau()); return; }
    }
    // prêmio anual (no máximo uma indicação por ano)
    if (p.nivel >= 2 && !V.trab) {
      const pInd = 0.015 + p.pop / 600 + (p.talento - 45) / 350 + p.prest * 0.02 + (!p.revelacao ? 0.05 : 0);
      if (p.nivel >= 4 && P(pInd * 0.25)) cerimonia(true);
      else if (P(pInd)) cerimonia(false);
    }
  }

  function lesao() {
    const p = P_();
    const nome = p.trilha === 'esporte' ? pick(['uma lesão no joelho', 'uma fratura no tornozelo', 'uma ruptura no tendão']) : p.trilha === 'musica' ? 'um calo nas cordas vocais' : 'uma queda feia numa cena de ação';
    fila.push({ titulo: '🩼 Lesão', texto: `Você sofreu ${nome}. O médico do ${p.trilha === 'esporte' ? 'clube' : 'set'} deu duas opções.`,
      opcoes: [
        { t: '🏥 Operar e parar a temporada', f: () => { const pp = P_(); if (!pp) return ''; pp.lesao = 1; pp.xp = clamp(pp.xp - 25); pp.pop = clamp(pp.pop - 4); mod({ saude: -4 }); reg({ icone: '🩼', texto: `Parou uma temporada por causa de ${nome}.`, peso: 2, tipo: 'lesao' }); return 'Cirurgia feita. Meses de fisioterapia e muita série maratonada.'; } },
        { t: '💉 Seguir no sacrifício', f: () => { const pp = P_(); if (!pp) return ''; if (P(0.6)) { mod({ saude: -6 }); return 'Você aguentou no gelo e no anti-inflamatório. Dessa vez passou.'; } mod({ saude: -15 }); pp.talento = clamp(pp.talento - 8); pp.lesao = 2; reg({ icone: '🩼', texto: `Piorou ${nome} por insistir e nunca mais foi ${g('o mesmo', 'a mesma')}.`, peso: 3, tipo: 'lesao' }); if (pp.trilha === 'esporte' && V.idade >= 30 && P(0.5)) { aposentarPalco(true, 'A lesão encerrou a sua carreira.'); return 'A lesão piorou e encerrou a sua carreira.'; } return 'A lesão piorou. Você perdeu um pouco do que tinha.'; } },
      ] });
  }

  function escandalo() {
    const p = P_();
    const caso = pick(['vazaram fotos suas numa festa que "não aconteceu"', 'um áudio seu falando mal dos fãs caiu na internet', 'você brigou com um fotógrafo na saída de um restaurante', 'descobriram que você "esqueceu" de declarar uns cachês']);
    fila.push({ titulo: '📰 Escândalo!', texto: `Manchete do dia: ${caso}. Seu telefone não para.`,
      opcoes: [
        { t: '🙏 Pedir desculpas em vídeo', f: () => { const pp = P_(); if (!pp) return ''; pp.pop = clamp(pp.pop - 6); karma(2); reg({ icone: '📰', texto: 'Pediu desculpas públicas depois de um escândalo.', peso: 2, tipo: 'escandalo' }); return 'O vídeo de desculpas dividiu a internet, mas o assunto morreu em uma semana.'; } },
        { t: '🙅 Negar tudo', f: () => { const pp = P_(); if (!pp) return ''; if (P(0.5)) return 'Você negou, a imprensa achou outro assunto e a vida seguiu.'; pp.pop = clamp(pp.pop - 20); karma(-4); if (pp.contrato) { add(`📄 ${pp.contrato.nome} rompeu o contrato com você.`, 'bad'); pp.contrato = null; pp.mult = Math.min(1, pp.mult); } reg({ icone: '📰', texto: 'Negou um escândalo, a prova apareceu e o contrato foi para o espaço.', peso: 3, tipo: 'escandalo' }); return 'Apareceu a prova. Contrato rompido e a sua cara em todos os portais.'; } },
        { t: '😎 Transformar em marketing', f: () => { const pp = P_(); if (!pp) return ''; if (temT('carismatico') ? P(0.65) : P(0.3)) { pp.pop = clamp(pp.pop + 6); V.fama = clamp(V.fama + 3); return 'Você fez piada com a própria polêmica e vendeu camiseta com a manchete. Funcionou.'; } pp.pop = clamp(pp.pop - 14); reg({ icone: '📰', texto: 'Tentou lucrar com um escândalo e foi detonad' + g('o', 'a') + ' na internet.', peso: 3, tipo: 'escandalo' }); return 'A piada pegou mal. Foi detonad' + g('o', 'a') + ' por uma semana inteira.'; } },
      ] });
  }

  function retorno() {
    const p = P_();
    const txt = p.trilha === 'musica' ? 'uma turnê de reencontro com os sucessos antigos' : p.trilha === 'atuacao' ? 'o papel principal no remake da novela que te consagrou' : 'uma última temporada no clube que te revelou';
    fila.push({ titulo: '🔁 A volta por cima?', texto: `Depois de anos longe dos holofotes, chegou um convite: ${txt}.`, classe: 'momento', momento: { peso: 4 },
      opcoes: [
        { t: '🔥 Topar o desafio', f: () => { const pp = P_(); if (!pp) return ''; if (P(0.35 + pp.talento / 200 + V.karma / 400 + sorte())) { pp.ativo = true; pp.aposentado = false; pp.nivel = Math.min(pp.auge, pp.trilha === 'esporte' ? 3 : pp.auge); pp.pop = clamp(pp.pop + 35); pp.xp = 0; famaDoAno(); reg({ icone: '🔁', texto: 'Deu a volta por cima: o público voltou em peso.', peso: 4, tipo: 'retorno' }); return '🔁 Ingressos esgotados em uma hora. O público nunca tinha ido embora.'; } pp.pop = clamp(pp.pop - 5); return 'Meia casa e crítica morna. Algumas voltas não acontecem.'; } },
        { t: 'Deixar o passado no passado', f: () => 'Você recusou com carinho. Saudade é bom, mas de longe.' },
      ] });
  }

  function aposentarPalco(forcado, motivo) {
    const p = P_();
    if (!p || !p.ativo) return '';
    p.ativo = false; p.aposentado = true; p.idadeFim = V.idade;
    const t = trilha();
    p.residual = Math.round(t.renda[p.auge] * t.residual);
    const verbo = p.trilha === 'esporte' ? 'Pendurou as chuteiras' : 'Despediu-se dos palcos';
    if (p.auge >= 2) reg({ icone: p.trilha === 'esporte' ? '👟' : '🎭', texto: `${verbo} aos ${V.idade}, como ${nomeNivel(p.auge).toLowerCase()}.`, peso: 3, tipo: 'palco' });
    const txt = `${motivo ? motivo + ' ' : ''}${verbo === 'Pendurou as chuteiras' ? '👟 Você pendurou as chuteiras' : '🎭 Você se despediu dos palcos'} aos ${V.idade}.${p.residual ? ` Os direitos ainda rendem uns ${fmtCurto(p.residual)} por ano.` : ''}`;
    if (forcado) add(txt, 'dim');
    // atleta famoso vira comentarista
    if (p.trilha === 'esporte' && p.auge >= 3) {
      fila.push({ titulo: '🎙️ Convite da TV', texto: 'Um canal de esportes quer você como comentarista.',
        opcoes: [
          { t: '🎙️ Aceitar', f: () => { const pp = P_(); if (!pp) return ''; pp.residual = R(12, 40) * 10000; pp.comentarista = true; return `Você estreou no ar. Seu bordão já virou figurinha. Salário: ${fmt(pp.residual)}/ano.`; } },
          { t: 'Quero sossego', f: () => 'Você recusou. Agora o seu campeonato é o churrasco de domingo.' },
        ] });
    }
    return forcado ? '' : txt;
  }
  function perguntaAposentar() {
    fila.push({ titulo: '👟 Hora de parar?', texto: `Aos ${V.idade}, o corpo começa a cobrar. Ainda dá para mais uma temporada, ou você sai por cima?`,
      opcoes: [
        { t: 'Mais uma temporada!', f: () => (mod({ saude: -2 }), 'Você renovou por mais um ano. O fisioterapeuta suspirou.') },
        { t: '👋 Encerrar a carreira', f: () => aposentarPalco(false) },
      ] });
  }

  function anoPalco() {
    const p = P_();
    if (!p) return;
    if (preso()) { p.pop = clamp(p.pop - 6); return; }
    if (p.ativo) return anoAtivo();
    // aposentado(a): direitos e saudade
    if (p.residual > 0) {
      din(p.residual); p.ultimaRenda = p.residual;
      add(`${icone()} ${p.comentarista ? 'Salário de comentarista' : 'Direitos autorais e reprises'}: +${fmt(p.residual)}`, 'money');
      if (!p.comentarista) p.residual = Math.round(p.residual * 0.94);
      else if (V.idade >= 70) { p.residual = 0; p.comentarista = false; add('🎙️ Você se despediu da bancada da TV.', 'dim'); }
    } else p.ultimaRenda = 0;
    if (p.trilha !== 'esporte' && p.auge >= 3 && V.idade < 75 && P(0.05)) retorno();
  }

  // =====================================================================
  //  AÇÕES (para palco-ui.js)
  // =====================================================================
  function acoes() {
    if (!V || V.morto || preso()) return [];
    const p = P_(), out = [];
    const a = (id, icone, nome, desc, off) => out.push({ id, icone, nome, desc, off: !!off });
    if (!p) {
      const teste = usos('palco_teste') >= 1;
      if (V.idade >= 14) a('entrar:musica', '🎤', 'Cantar num barzinho', 'Começo humilde: um banquinho, um violão e a plateia do bar', teste);
      if (V.idade >= 8) a('entrar:atuacao', '🎭', 'Fazer um teste de elenco', 'Figurante hoje, quem sabe protagonista amanhã', teste);
      if (V.idade >= 10 && V.idade <= 19) a('entrar:esporte', '⚽', 'Ir a uma peneira', 'Futebol, vôlei ou atletismo: só até os 19', teste);
      if (V.idade >= 16 && seguidores() >= 3e5) a('entrar:rede', '📱', 'Transformar seguidores em carreira', 'Gravar uma música ou atuar numa série', teste);
      return out;
    }
    if (p.ativo) {
      const esp = p.trilha === 'esporte';
      a('ensaiar', esp ? '🏋️' : '🎸', esp ? 'Treinar pesado' : 'Ensaiar', 'Sobe o progresso e um pouco do talento', usos('palco_ensaiar') >= 2);
      a('divulgar', '📣', 'Divulgar nas redes', rede() ? 'Popularidade e seguidores' : 'Precisa de um perfil nas redes (aba Fazer)', !rede() || usos('palco_divulgar') >= 1);
      const custo = [300, 800, 2500, 6000, 15000, 30000][p.nivel];
      a('contatos', '🥂', esp ? 'Jantar com dirigentes' : 'Ir a uma festa do meio', `Contatos e popularidade (${fmtCurto(custo)})`, V.dinheiro < custo || usos('palco_contatos') >= 1);
      if (p.nivel <= 2) a('bico', '💵', esp ? 'Fazer publi de chuteira' : p.trilha === 'musica' ? 'Tocar num casamento' : 'Gravar um comercial', 'Dinheiro rápido, a crítica torce o nariz', usos('palco_bico') >= 1);
      a('parar', esp ? '👟' : '🛑', esp ? 'Pendurar as chuteiras' : 'Encerrar a carreira', 'Sair de cena (dá para voltar depois)');
    } else if (p.trilha !== 'esporte' && V.idade < 80) {
      a('voltar', '🔁', 'Voltar aos palcos', 'Recomeçar alguns degraus abaixo', usos('palco_teste') >= 1);
    } else if (p.trilha === 'esporte' && V.idade < 40 && p.nivel <= 1 && V.idade <= 19) {
      a('voltar', '🔁', 'Voltar a treinar', 'Ainda dá tempo de outra peneira', usos('palco_teste') >= 1);
    }
    return out;
  }

  function fazer(id) {
    if (!V || V.morto) return '';
    if (preso()) return 'Você está na prisão.';
    const [k, arg] = String(id).split(':');
    const p = P_();
    if (k === 'entrar') {
      if (p) return '';
      if (arg === 'esporte') { if (V.idade < 10 || V.idade > 19) return 'Peneira é só até os 19.'; if (usos('palco_teste') >= 1) return 'Você já fez um teste este ano.'; return escolherModalidade(); }
      if (arg === 'rede') { if (usos('palco_teste') >= 1) return 'Você já tentou este ano.'; usar('palco_teste'); return entradaRede(); }
      if (arg === 'musica' && V.idade < 14) return 'Você ainda é novo(a) demais para cantar em bar.';
      if (arg === 'atuacao' || arg === 'musica') return tentarEntrada(arg);
      return '';
    }
    if (!p) return '';
    const esp = p.trilha === 'esporte';
    switch (k) {
      case 'ensaiar': {
        if (!p.ativo || !lim('palco_ensaiar', 2)) return 'Você já treinou o bastante este ano.';
        p.xp = clamp(p.xp + R(4, 9));
        if (p.talento < p.talento0 + 10 && P(0.35)) p.talento++;
        mod(esp ? { saude: R(0, 2), feliz: -1 } : { feliz: -1 });
        return esp ? 'Você treinou até a canela pedir arrego. O técnico anotou.' : `Você ensaiou ${pick(['a mesma música até os vizinhos decorarem', 'o texto na frente do espelho', 'até a voz pedir água', 'com o metrônomo no talo'])}.`;
      }
      case 'divulgar': {
        if (!p.ativo || !rede() || !lim('palco_divulgar', 1)) return '';
        const novos = Math.round((R(200, 2000) + rede().seg * R(1, 4) / 100) * (temT('carismatico') ? 1.3 : 1));
        rede().seg += novos; p.pop = clamp(p.pop + R(2, 5)); mod({ feliz: 1 });
        return `📣 Você postou bastidores${esp ? ' do treino' : ' do ensaio'}. +${novos.toLocaleString('pt-BR')} seguidores.`;
      }
      case 'contatos': {
        const custo = [300, 800, 2500, 6000, 15000, 30000][p.nivel];
        if (!p.ativo || V.dinheiro < custo || !lim('palco_contatos', 1)) return '';
        din(-custo); p.xp = clamp(p.xp + 3);
        if (P(0.12)) { p.pop = clamp(p.pop - 3); return 'Você falou demais depois da terceira taça e virou fofoca na coluna social.'; }
        p.pop = clamp(p.pop + R(2, 5));
        return esp ? 'O jantar com os dirigentes rendeu elogios e um tapinha nas costas.' : `Você conheceu ${nomeAleatorio()} ${pick(SOBRENOMES)}, que ${pick(['produz metade dos sucessos do país', 'escala elenco para a TV Horizonte', 'tem o telefone de todo mundo'])}.`;
      }
      case 'bico': {
        if (!p.ativo || p.nivel > 2 || !lim('palco_bico', 1)) return '';
        const x = Math.round(trilha().renda[p.nivel] * sorteio(0.12, 0.25) / 100) * 100 + 300;
        din(x); p.pop = clamp(p.pop - 1);
        return `💵 ${esp ? 'A publi da chuteira' : p.trilha === 'musica' ? 'O casamento (com direito a "Evidências" três vezes)' : 'O comercial de margarina'} rendeu ${fmt(x)}.`;
      }
      case 'parar': {
        if (!p.ativo) return '';
        modal({ titulo: esp ? '👟 Pendurar as chuteiras?' : '🛑 Encerrar a carreira?', texto: `Você é ${nomeNivel().toLowerCase()}. Dá para voltar depois${esp ? ', mas o corpo não espera' : ''}.`,
          opcoes: [{ t: 'Encerrar', ruim: true, f: () => aposentarPalco(false) }, { t: 'Continuar', f: () => '' }] });
        return '';
      }
      case 'voltar': {
        if (p.ativo || !lim('palco_teste', 1)) return '';
        if (!P(0.35 + p.talento / 150 + p.auge * 0.05)) return 'Você tentou voltar, mas as portas estavam fechadas desta vez.';
        p.ativo = true; p.aposentado = false; p.nivel = Math.max(0, Math.min(p.nivel, p.auge - 1)); p.xp = 40; p.pop = clamp(p.pop + 10); p.residual = 0; p.comentarista = false;
        return `🔁 Você voltou! Recomeço como ${nomeNivel().toLowerCase()}.`;
      }
    }
    return '';
  }

  function estado() {
    const p = V && P_();
    if (!p) return null;
    const t = trilha();
    let prox = t.prox[p.nivel];
    if (!p.ativo) prox = p.trilha === 'esporte' ? 'carreira encerrada' : 'fora de cena; dá para voltar aos palcos';
    else if (p.teto) prox = `${prox} (falta talento: ensaie e treine)`;
    else if (p.trilha === 'esporte' && p.nivel === 4) prox = `${prox} (próximo torneio em ${((MODALIDADES[p.mod].anoPico - anoAtual() % 4) + 4) % 4 || 4} anos)`;
    else if (p.semSelecao && p.nivel === 3) prox = 'você trocou a seleção pelo Golfo; o topo ficou para trás';
    if (V.trab && p.ativo && p.nivel >= 2) prox += ' · com emprego fixo, a carreira anda devagar';
    return { trilha: p.trilha, icone: icone(), nomeTrilha: p.trilha === 'esporte' ? `Esporte · ${MODALIDADES[p.mod].nome}` : t.nome,
      nivel: p.nivel, auge: p.auge, nomeNivel: nomeNivel() + (p.ativo ? '' : ' (fora de cena)'), degraus: t.niveis(), total: 6,
      fama: V.fama, pop: p.pop, progresso: p.xp, ativo: p.ativo,
      contrato: p.contrato ? { nome: p.contrato.nome, tipo: p.contrato.tipo, anos: p.contrato.anos, valor: p.contrato.valor || undefined } : null,
      empresario: p.emp ? { nome: p.emp.nome, corte: p.emp.corte } : null,
      premios: p.premios.map((x) => ({ nome: x.nome, icone: x.icone, ano: x.ano, idade: x.idade })),
      proxPasso: prox };
  }

  globalThis.PALCO = { estado, acoes, fazer, TRILHAS, MODALIDADES, REQ };

  // =====================================================================
  //  TOPOS: SUPREMO, GENERAL E UNICÓRNIO
  // =====================================================================
  const novoTopos = () => ({ tal: {}, stf: null, mil: { falhas: 0 }, startups: 0, rodadas: {}, unicornios: 0, quebras: 0, sobrenome: false });

  // ---------- Supremo
  function ligacaoPolitica() {
    const pol = V.soc && V.soc.pol;
    let l = 0;
    if (pol) {
      const nv = Math.max(0, ...(pol.mandatos || []).map((m) => { const c = globalThis.__soc && __soc.cargoPol ? __soc.cargoPol(m) : null; return c ? c.nivel : 0; }));
      l += nv >= 3 ? 0.25 : nv >= 2 ? 0.12 : nv >= 1 ? 0.05 : 0;
      if (pol.partido) l += 0.04;
      if (pol.legado) l += 0.06;
    }
    if (V.fama >= 40) l += 0.05;
    if (V.st.intel >= 80) l += 0.06;
    if (V.karma >= 75) l += 0.05;
    if (V.trab && V.trab.desemp >= 80) l += 0.04;
    if ((V.edu.posFeitas || []).includes('mestrado')) l += 0.04;
    return l;
  }
  function anoSupremo() {
    const t = V.trab, T = V.topos;
    if (!t || T.stf || V.idade < 42 || V.idade > 68) return;
    const desemb = (t.id === 'juiz' || t.id === 'advogado') && t.nivel >= 3;
    if (!desemb || (typeof fichaLimpa === 'function' && !fichaLimpa(30))) return;
    const pol = V.soc && V.soc.pol;
    if (pol && pol.cargo === 'presidente') return;   // não dá para indicar a si mesmo(a)
    if (!P(0.1)) return;                             // abriu uma vaga no Supremo
    const lig = ligacaoPolitica();
    if (!P(0.03 + lig)) return;
    T.stf = { idade: V.idade, res: 'indicado' };
    const pres = `${nomeAleatorio()} ${pick(SOBRENOMES)}`;
    fila.push({ titulo: '📞 Ligação do Palácio', classe: 'momento', momento: { peso: 4 },
      texto: `Um ministro do Supremo se aposentou. Do outro lado da linha, a Presidência da República (${pres} em pessoa): "Queremos indicar ${g('o senhor', 'a senhora')}." Antes da posse, a sabatina no Senado.`,
      opcoes: [
        { t: '🏛️ Aceitar a indicação', f: () => { fila.push(sabatina(lig)); return 'Você aceitou. Começou a maratona de reuniões e gravatas.'; } },
        { t: 'Recusar', f: () => { T.stf.res = 'recusou'; naoTrilhado(`Aos ${V.idade} você recusou uma cadeira no Supremo.`); return 'Você agradeceu e recusou. Prefere a vida longe das câmeras da TV Justiça.'; } },
      ] });
  }
  function sabatina(lig) {
    const T = V.topos;
    const aprovar = (p) => {
      if (P(p)) {
        const c = concursoPorId('stf');
        V.trab = { id: 'stf', cargo: g('Ministro do Supremo', 'Ministra do Supremo'), nivel: 0, salario: c.cargos[0][1], anos: 0, anosCargo: 0, desemp: 70, publico: true };
        T.stf.res = 'ministro';
        V.fama = clamp(V.fama + 15); mod({ feliz: 15 });
        reg({ icone: '🏛️', texto: `${g('Aprovado', 'Aprovada')} pelo Senado: virou ${V.trab.cargo.toLowerCase()}.`, peso: 5, tipo: 'topo' });
        return `🏛️ Aprovad${g('o', 'a')} por 61 votos a 14! Você tomou posse como ${V.trab.cargo}.`;
      }
      T.stf.res = 'reprovado';
      mod({ feliz: -10 });
      reg({ icone: '🏛️', texto: `Foi ${g('reprovado', 'reprovada')} na sabatina do Supremo.`, peso: 3, tipo: 'palco' });
      naoTrilhado(`Aos ${V.idade} você foi ${g('reprovado', 'reprovada')} na sabatina do Supremo. Faltaram poucos votos.`);
      return 'O Senado rejeitou a sua indicação. Você voltou para o tribunal com a cabeça erguida.';
    };
    return { titulo: '🎤 A sabatina no Senado', classe: 'momento', momento: { peso: 5 },
      texto: 'Doze horas de perguntas ao vivo. Como você vai encarar?',
      opcoes: [
        { t: '📚 Responder tudo com a Constituição na ponta da língua', f: () => aprovar(0.3 + V.st.intel / 160) },
        { t: '🤝 Visitar gabinete por gabinete antes', f: () => { karma(-3); return aprovar(0.5 + lig + (temT('carismatico') ? 0.1 : 0)); } },
        { t: '🔥 Ser franc' + g('o', 'a') + ' sobre os temas polêmicos', f: () => { V.fama = clamp(V.fama + 8); return aprovar(0.45 + (V.karma - 50) / 200); } },
      ] };
  }

  // ---------- General (concurso 'cadete' com merito em data.js)
  function anoMilitar() {
    const t = V.trab;
    if (!t || !t.publico) return;
    const c = concursoPorId(t.id);
    if (!c || c.merito === undefined) return;
    if (V.idade >= (c.reserva || 99)) { add(`🎖️ Aos ${V.idade} você passou para a reserva remunerada.`); aposentar(); return; }
    if (t.nivel < c.merito - 1 || t.nivel >= c.cargos.length - 1 || t.anosCargo < 5 || !P(0.7)) return;
    const prox = c.cargos[t.nivel + 1][0];
    const M = V.topos.mil;
    const nota = (b) => t.desemp * 0.35 + V.st.intel * 0.25 + V.karma * 0.15 + V.st.saude * 0.1 + (V.edu.posFeitas || []).length * 5 + R(-12, 12) + b;
    const corte = 68 + (t.nivel - c.merito + 1) * 7;
    const resultado = (b) => {
      if (!V.trab || V.trab !== t) return '';
      if (nota(b) >= corte) {
        t.nivel++; t.anosCargo = 0; t.cargo = c.cargos[t.nivel][0]; t.salario = Math.max(t.salario, c.cargos[t.nivel][1]);
        mod({ feliz: 10 });
        const topo = t.nivel === c.cargos.length - 1;
        reg({ icone: '🎖️', texto: `${g('Promovido', 'Promovida')} a ${t.cargo}${topo ? ': quatro estrelas no ombro.' : '.'}`, peso: topo ? 5 : 4, tipo: topo ? 'topo' : 'promocao' });
        return `🎖️ A comissão aprovou: você agora é ${t.cargo} (${fmt(t.salario)}/ano).`;
      }
      M.falhas++; t.anosCargo = 3;
      if (M.falhas >= 3) {
        const cargo = t.cargo;
        aposentar();
        naoTrilhado(`Aos ${V.idade} você foi para a reserva como ${cargo.toLowerCase()}, sem a estrela que faltava.`);
        return `A comissão te preteriu pela terceira vez. Você foi para a reserva como ${cargo}.`;
      }
      return `A comissão escolheu outro nome para ${prox}. Seu nome volta à lista em dois anos.`;
    };
    fila.push({ titulo: '🎖️ Comissão de Promoções', classe: 'momento', momento: { peso: 4 },
      texto: `Seu nome está na lista para ${prox}. Só tem vaga para poucos: a comissão olha a ficha, os cursos e os comandos. Qual vai ser o seu último trunfo?`,
      opcoes: [
        { t: '🌳 Assumir um comando na fronteira amazônica', f: () => { mod({ saude: -4 }); const pa = parceiro(); if (pa) pa.rel = clamp(pa.rel - 8); return resultado(10); } },
        { t: '🏢 Ficar no Estado-Maior, em Brasília, costurando apoios', f: () => { karma(-2); return resultado(5 + (temT('carismatico') ? 6 : 0)); } },
        { t: '🏖️ Pedir passagem para a reserva', f: () => { aposentar(); return 'Você trocou a farda pela rede na varanda.'; } },
      ] });
  }

  // ---------- Unicórnio (startup de NEGOCIOS)
  const novoSu = () => ({ rodada: 0, part: 1, val: 0, tracao: R(15, 35), runway: 0, aporte: 0, oferta: -9, crises: 0, unicornio: false, ipo: false });
  function anoStartups() {
    const T = V.topos;
    for (const e of [...(V.empresas || [])]) {
      if (e.tipo !== 'startup') continue;
      if (!e.su) { e.su = novoSu(); T.startups++; }
      const s = e.su;
      const humor = (V.mercado && V.mercado.humor) || 0;
      // tração: puxa para perto de 40 (crescer é difícil); talento, foco e dinheiro de fundo empurram para cima
      s.tracao = clamp(s.tracao + R(-9, 8) - (s.tracao - 40) * 0.15 + (V.edu.cursos.includes('comp') ? 1 : 0) + (e.dedic === 'total' ? 2 : e.dedic === 'distante' ? -4 : 0)
        + (V.st.intel - 55) / 15 + (e.rep - 50) / 15 + (s.runway > 0 ? 2 : 0) + humor * 20 + (temT('ambicioso') ? 1 : 0));
      if (s.rodada >= 2 && P(0.07)) { s.tracao = clamp(s.tracao - R(12, 25)); add(`🦈 Um concorrente gringo chegou com dinheiro infinito e roubou clientes de ${e.nome}.`, 'bad'); }
      // dinheiro dos fundos cobre o caixa e acelera
      if (s.runway > 0) {
        if (e.caixa < 0) { const x = Math.min(-e.caixa, s.runway); e.caixa += x; s.runway -= x; }
        const q = Math.min(s.runway, s.aporte * 0.4); s.runway -= q;
        e.rep = clamp(e.rep + 2);
      }
      if (s.rodada >= 1) s.val = Math.min(4e10, Math.max(1e5, Math.round(s.val * (1 + (s.tracao - 62) / 160 + humor * 0.5 + R(-10, 10) / 100))));
      if (s.rodada >= 1 && !s.unicornio && s.val >= UNICORNIO && s.tracao >= 70) { unicornio(e); continue; }
      // crise de caixa: o dinheiro acabou antes da próxima rodada
      const prox = RODADAS_STARTUP[s.rodada];
      if (s.rodada >= 1 && !s.ipo && s.runway <= 0 && (!prox || s.tracao < prox.gate - 12) && P(0.35)) { crise(e); continue; }
      if (prox && s.tracao >= prox.gate && V.idade - s.oferta >= 2 && P(0.55)) oferta(e, prox);
    }
  }
  function oferta(e, r) {
    const s = e.su;
    s.oferta = V.idade;
    const aporte = Math.round(sorteio(r.aporte[0], r.aporte[1]) / 1e4) * 1e4, pct = Math.round(sorteio(r.pct[0], r.pct[1]) * 100) / 100;
    const val = Math.round(aporte / pct), fundo = pick(r.fundos);
    fila.push({ titulo: `${r.icone} ${r.nome} · ${e.nome}`, classe: s.rodada >= 2 ? 'momento' : undefined, momento: s.rodada >= 2 ? { peso: 4 } : undefined,
      texto: `${fundo.charAt(0).toUpperCase() + fundo.slice(1)} quer colocar ${fmt(aporte)} em troca de ${Math.round(pct * 100)}% da empresa (valuation de ${fmtCurto(val)}). Você fica com ${Math.round(s.part * (1 - pct) * 100)}%. Dinheiro de fundo acelera, mas cobra crescimento.`,
      opcoes: [
        { t: `🤝 Aceitar e acelerar`, f: () => { if (!V.empresas.includes(e)) return ''; s.rodada++; s.part *= 1 - pct; s.val = val; s.runway += aporte; s.aporte = aporte; s.tracao = clamp(s.tracao + 5); V.topos.rodadas[r.id] = (V.topos.rodadas[r.id] || 0) + 1;
          reg({ icone: r.icone, texto: `${e.nome} fechou ${r.nome.charAt(0).toLowerCase() + r.nome.slice(1)}: valuation de ${fmtCurto(val)}.`, peso: s.rodada >= 3 ? 4 : 3, tipo: 'negocio' });
          return `${r.icone} Contrato assinado. ${fmtCurto(aporte)} na conta da empresa e uma meta de crescimento pendurada na parede.`; } },
        { t: '🐢 Crescer devagar e continuar dono(a)', f: () => { e.rep = clamp(e.rep + 2); naoTrilhado(`Aos ${V.idade} você recusou ${r.nome.charAt(0).toLowerCase() + r.nome.slice(1)} de ${fundo}. ${e.nome} podia ter voado mais alto (ou caído mais rápido).`); return 'Você recusou o fundo. Cresce no seu ritmo, sem ninguém cobrando planilha.'; } },
      ] });
  }
  function crise(e) {
    const s = e.su;
    s.crises++;
    if (s.crises >= 3) {
      V.empresas = V.empresas.filter((x) => x !== e);
      V.topos.quebras++;
      mod({ feliz: -15 });
      add(`💥 ${e.nome} faliu: o dinheiro dos fundos acabou e ninguém quis colocar mais.`, 'bad');
      return;
    }
    fila.push({ titulo: `🔥 ${e.nome} sem caixa`, texto: `O dinheiro da última rodada acabou e a tração não veio. Os investidores querem uma resposta.`,
      opcoes: [
        { t: '🌉 Rodada-ponte (dilui mais 10%)', f: () => { if (!V.empresas.includes(e)) return ''; s.part *= 0.9; s.runway += Math.round(s.aporte * 0.3); s.val = Math.round(s.val * 0.8); return 'Os fundos colocaram mais um pouco, com cara feia e cláusulas novas.'; } },
        { t: '✂️ Cortar metade da equipe', f: () => { if (!V.empresas.includes(e)) return ''; e.func = Math.ceil(e.func / 2); e.rep = clamp(e.rep - 10); s.val = Math.round(s.val * 0.6); s.tracao = clamp(s.tracao - 6); karma(-2); return 'Dia triste no escritório. A startup sobrevive, mais magra.'; } },
        { t: '🔒 Fechar a startup', ruim: true, f: () => { if (!V.empresas.includes(e)) return ''; V.topos.quebras++; return fecharEmpresa(e); } },
      ] });
  }
  function unicornio(e) {
    const s = e.su;
    s.unicornio = true; V.topos.unicornios++;
    const minha = Math.round(s.part * s.val);
    reg({ icone: '🦄', texto: `${e.nome} virou unicórnio: valuation de ${fmtCurto(s.val)}.`, peso: 5, tipo: 'topo' });
    V.fama = clamp(V.fama + 20);
    fila.push({ titulo: `🦄 ${e.nome} é um unicórnio!`, classe: 'momento', momento: { peso: 5 },
      texto: `A empresa vale ${fmtCurto(s.val)} e a sua parte, ${fmtCurto(minha)}. Três caminhos: abrir capital na bolsa, vender para uma gigante estrangeira ou seguir privada.`,
      opcoes: [
        { t: '🔔 Abrir capital (IPO)', f: () => { if (!V.empresas.includes(e)) return ''; const x = Math.round(s.part * s.val * 0.15); din(x); s.part *= 0.85; s.ipo = true; reg({ icone: '🔔', texto: `Tocou o sino da bolsa no IPO de ${e.nome}.`, peso: 5, tipo: 'topo' }); return `🔔 Você tocou o sino da bolsa e vendeu parte das suas ações: ${fmt(x)} na conta. O resto oscila com o mercado.`; } },
        { t: '💼 Vender para uma gigante', f: () => { if (!V.empresas.includes(e)) return ''; return venderEmpresa(e, Math.round(s.part * s.val * 0.9)); } },
        { t: '🚀 Seguir privada e crescer', f: () => 'Você recusou as duas. Os fundos querem mais, e você também.' },
      ] });
  }

  // =====================================================================
  //  CONQUISTAS
  // =====================================================================
  CONQUISTAS.push(
    { id: 'palco_contrato', icone: '✍️', nome: 'Profissional do palco', desc: 'Chegar ao 3º degrau de uma carreira de palco', teste: (v) => !!(v.palco && v.palco.auge >= 2) },
    { id: 'palco_premio', icone: '🏆', nome: 'E o prêmio vai para...', desc: 'Ganhar um prêmio no palco', teste: (v) => !!(v.palco && v.palco.premios.length) },
    { id: 'palco_lenda', icone: '🌟', nome: 'Lenda', desc: 'Chegar ao topo de uma carreira de palco', teste: (v) => !!(v.palco && v.palco.auge >= 5) },
    { id: 'topo_stf', icone: '🏛️', nome: 'Toga suprema', desc: 'Virar ministro(a) do Supremo', teste: (v) => !!(v.trab && v.trab.id === 'stf') },
    { id: 'topo_general', icone: '🎖️', nome: 'Quatro estrelas', desc: 'Chegar a General de Exército', teste: (v) => !!(v.trab && v.trab.id === 'cadete' && v.trab.nivel >= 8) },
    { id: 'topo_unicornio', icone: '🦄', nome: 'Unicórnio', desc: 'Ter uma startup avaliada em R$ 5 bilhões', teste: (v) => (v.empresas || []).some((e) => e.su && e.su.unicornio) },
  );

  // =====================================================================
  //  GANCHOS
  // =====================================================================
  MODULOS.push({
    id: 'palco',
    init() {
      // patrimônio da startup com investidores: sua fatia do valuation (+ caixa)
      const ve = valorEmpresa;
      valorEmpresa = function (e) { return e && e.su && e.su.rodada >= 1 ? Math.max(0, Math.round(e.su.part * e.su.val) + Math.max(0, e.caixa)) : ve(e); };
      // estrelas de general não saem por tempo de serviço: a comissão (anoMilitar) decide
      const as = anoServidor;
      anoServidor = function (t, c) {
        if (c && c.merito !== undefined && t.nivel >= c.merito - 1 && t.nivel < c.cargos.length - 1) {
          const ac = t.anosCargo; t.anosCargo = Math.min(ac, 4);
          try { return as(t, c); } finally { t.anosCargo = ac; }
        }
        return as(t, c);
      };
      // Supremo não tem prova
      const rc = reqConcurso;
      reqConcurso = function (c) { const f = rc(c); if (c && c.indicacao) f.push('indicação da Presidência (só para desembargadores)'); return f; };
      // o edital publicado nunca é o do Supremo
      const ed = EVENTOS.find((x) => x.id === 'edital');
      if (ed && !ed._palco) {
        ed._palco = true;
        const run0 = ed.run;
        ed.run = function (v) {
          const ocultos = CONCURSOS.filter((c) => c.indicacao);
          ocultos.forEach((c) => CONCURSOS.splice(CONCURSOS.indexOf(c), 1));
          try { return run0(v); } finally { CONCURSOS.push(...ocultos); }
        };
      }
      if (typeof AREAS_EMP === 'object') { AREAS_EMP.cadete = ['seg']; AREAS_EMP.stf = ['dir']; }
      // eventos de descoberta (começo humilde)
      EVENTOS.push(
        { id: 'palco_bar', min: 16, max: 40, p: 0.03, cond: () => !V.palco && (temT('artistico') || temT('carismatico') || V.st.feliz > 70),
          run: () => ({ titulo: '🎤 Microfone aberto', texto: 'No bar da esquina, o dono anunciou: "Alguém aí canta?" Seus amigos apontaram para você.',
            opcoes: [
              { t: 'Subir no palquinho', f: () => { V.acoes.palco_teste = 0; return tentarEntrada('musica'); } },
              { t: 'Fingir que foi ao banheiro', f: () => 'Você sumiu até alguém pegar o microfone.' },
            ] }) },
        { id: 'palco_elenco', min: 9, max: 35, p: 0.025, cond: () => !V.palco && V.st.beleza > 45,
          run: () => ({ titulo: '🎭 Procura-se elenco', texto: 'Um cartaz na padaria: "Teste de elenco para peça e comercial. Sem experiência."',
            opcoes: [
              { t: 'Fazer o teste', f: () => { V.acoes.palco_teste = 0; return tentarEntrada('atuacao'); } },
              { t: 'Comprar o pão e ir embora', f: () => 'Você levou o pão. O cartaz ficou lá.' },
            ] }) },
        { id: 'palco_olheiro', min: 11, max: 17, p: 0.045, cond: () => !V.palco && V.st.saude > 60,
          run: () => { const m = pick(Object.keys(MODALIDADES)); return { titulo: `${MODALIDADES[m].icone} Um olheiro na arquibancada`, texto: `Um olheiro viu você no ${m === 'futebol' ? 'racha da rua' : m === 'volei' ? 'torneio da escola' : 'campeonato do bairro'} e te chamou para uma peneira de ${MODALIDADES[m].nome}.`,
            opcoes: [
              { t: 'Ir à peneira', f: () => { V.acoes.palco_teste = 0; return tentarEntrada('esporte', m); } },
              { t: 'Prefiro estudar', f: () => 'Você agradeceu e voltou para os livros.' },
            ] }; } },
      );
    },
    migrar() {
      if (V.palco === undefined) V.palco = null;
      if (V.palco) {
        V.palco = Object.assign({ mod: null, auge: V.palco.nivel || 0, xp: 0, pop: 10, premios: [], escolhas: {}, ativo: true, aposentado: false, anos: 0, mult: 1, prest: 0, xpMult: 1, felizAno: 0, decad: 0, ultimaRenda: 0, residual: 0, lesao: 0, contrato: null, emp: null }, V.palco);
        if (V.palco.talento0 === undefined) V.palco.talento0 = V.palco.talento || 30;
        if (!TRILHAS[V.palco.trilha]) V.palco = null;
      }
      V.topos = Object.assign(novoTopos(), V.topos || {});
      if (!V.topos.tal || typeof V.topos.tal !== 'object') V.topos.tal = {};
      if (!V.topos.mil) V.topos.mil = { falhas: 0 };
      if (!V.topos.rodadas) V.topos.rodadas = {};
    },
    nascer() { V.palco = null; V.topos = novoTopos(); },
    herdar(velho) {
      V.palco = null; V.topos = novoTopos();
      const vp = velho && velho.palco;
      if (vp && vp.auge >= 3) { V.topos.sobrenome = true; add(`🌟 Filh${V.sexo === 'F' ? 'a' : 'o'} de ${velho.nome}, ${TRILHAS[vp.trilha].niveis()[vp.auge].toLowerCase()}: o sobrenome abre portas no palco.`, 'dim'); }
    },
    ano() {
      if (!V.topos) return;
      try { anoPalco(); } catch (e) { console.error('palco', e); }
      try { anoSupremo(); anoMilitar(); anoStartups(); } catch (e) { console.error('topos', e); }
    },
    rendaAnual() { return V && V.palco ? V.palco.ultimaRenda || 0 : 0; },
    ocupacao() {
      const p = V.palco;
      if (p && p.ativo && p.nivel >= 1 && !V.trab) return `${nomeNivel()} · ${p.trilha === 'esporte' ? MODALIDADES[p.mod].nome : TRILHAS[p.trilha].nome}`;
    },
    secao(aba) {
      if (aba !== 'carreira' || !V || V.morto) return '';
      let h = '';
      const t = V.trab, c = t && t.publico ? concursoPorId(t.id) : null;
      if (c && c.merito !== undefined && t.nivel >= c.merito - 1 && t.nivel < c.cargos.length - 1) h += `<div class="card topo-mil mini">🎖️ ${esc(c.cargos[t.nivel + 1][0])}: só por mérito. A Comissão de Promoções avalia desempenho, inteligência, saúde, karma e pós-graduação${V.topos.mil.falhas ? ` · preterido(a) ${V.topos.mil.falhas}× (3 = reserva)` : ''}.</div>`;
      if (t && (t.id === 'juiz' || t.id === 'advogado') && t.nivel >= 3 && !V.topos.stf) h += '<div class="card topo-stf mini">🏛️ Desembargadores podem ser indicados ao Supremo. Contam: ligação com a política, reputação, inteligência e ficha limpa.</div>';
      const su = (V.empresas || []).filter((e) => e.su && e.su.rodada >= 1);
      if (su.length) h += `<div class="card topo-startup mini">${su.map((e) => `🦄 ${esc(e.nome)}: ${e.su.rodada} ${e.su.rodada === 1 ? 'rodada' : 'rodadas'} · valuation ${fmtCurto(e.su.val)} · sua parte ${Math.round(e.su.part * 100)}% · tração ${e.su.tracao}${e.su.runway > 0 ? ` · caixa dos fundos ${fmtCurto(e.su.runway)}` : ''}`).join('<br>')}</div>`;
      return h;
    },
    morrer() {
      const c = S.cemiterio[0], p = V.palco;
      if (!c || !p || p.auge < 2) return;
      c.palco = { trilha: p.trilha, auge: p.auge, nome: nomeNivel(p.auge), premios: p.premios.length };
      if (!V.trab || c.cargo === '—' || c.cargo === 'Aposentado(a)') c.cargo = nomeNivel(p.auge);
    },
  });
})();
