// =====================================================================
//  Módulo: o mundo também envelhece (ideia ousada 2)
//  Linha do tempo de um mundo FICTÍCIO de 1900 a 2300: eras tecnológicas
//  (que abrem profissões novas e encolhem outras), crises e booms de mercado,
//  uma epidemia, um megaevento esportivo sediado no país e "febres" de
//  investimento que podem virar bolha. Notícias entram no diário com "📰".
//  A linha do tempo é DETERMINÍSTICA: sai de um hash da vida (nome, cidade,
//  ano de nascimento, geração) — não consome Math.random, então não mexe nos
//  sorteios da Vida do Dia (que, com o mesmo nome e cidade, tem o mesmo mundo).
//  Integra com o mercado embrulhando sorteiaHumor/retornoAtivo no init.
//  Estado em V.mundo = { sem, manchetes:[], vistos:{}, corte:{} }.
//  Expõe globalThis.MUNDO = { eraAtual(), manchetes(), eras(), ano(y), vagaExiste(emp) }.
// =====================================================================
'use strict';
(function () {
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };

  function hash(txt) {
    let h = 2166136261;
    for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const semDaVida = () => hash(`mundo|${V.nome}|${V.sobrenome}|${V.sexo}|${V.cidade}|${V.anoNasc}|${V.geracao || 1}`);

  // =====================================================================
  //  CATÁLOGO (tudo fictício)
  // =====================================================================
  // em: ano-âncora; j: variação (±anos); p: chance de a era existir neste mundo
  // onda: { novo: [ids de EMPREGOS que nascem], declinio: [ids que encolhem] }
  const ERAS = [
    { id: 'fabricas', em: 1900, j: 0, p: 1, icone: '🏭', nome: 'Era das Chaminés', desc: 'Apito de fábrica às seis, marmita às onze e fuligem na roupa do varal.' },
    { id: 'valvula', em: 1928, j: 4, p: 1, icone: '📻', nome: 'Era do Rádio de Válvula', desc: 'A família inteira em volta de uma caixa de madeira que cantava.' },
    { id: 'asfalto', em: 1952, j: 4, p: 1, icone: '🚗', nome: 'Era do Asfalto Novo', desc: 'Estrada para todo lado e um fusca imaginário em cada sonho.' },
    { id: 'antena', em: 1974, j: 4, p: 1, icone: '📺', nome: 'Era da Antena no Telhado', desc: 'Bombril na antena e a novela das oito parando o país.' },
    { id: 'discada', em: 1996, j: 3, p: 1, icone: '💾', nome: 'Era do Barulhinho da Conexão', desc: 'Internet só depois da meia-noite, para a conta não vir alta.' },
    { id: 'bolso', em: 2009, j: 2, p: 1, icone: '📱', nome: 'Era da Tela no Bolso', desc: 'Ninguém mais se perde; todo mundo se distrai.' },
    { id: 'assistentes', em: 2023, j: 2, p: 1, icone: '🤖', nome: 'Era dos Assistentes Falantes', desc: 'Toda geladeira dá opinião e todo e-mail se escreve sozinho.', onda: { novo: ['treinador_ia'], declinio: ['recepcao'] } },
    { id: 'drones', em: 2036, j: 5, p: 0.9, icone: '🛸', nome: 'Era dos Céus Zumbindo', desc: 'Pizza chega voando e o passarinho reclama do trânsito.', onda: { novo: ['drone'], declinio: ['entrega'] } },
    { id: 'verde', em: 2046, j: 6, p: 0.9, icone: '☀️', nome: 'Era do Telhado Solar', desc: 'Cada casa vende luz para a vizinha; a conta de energia vira lenda.', onda: { novo: ['solar'], declinio: [] }, setor: { serr3: -0.03, cerr3: 0.02 } },
    { id: 'robos', em: 2058, j: 6, p: 0.85, icone: '🦾', nome: 'Era dos Robôs de Bairro', desc: 'O robô da padaria sabe seu pedido e erra seu nome com muita confiança.', onda: { novo: ['robotica'], declinio: ['lanche'] } },
    { id: 'bio', em: 2071, j: 7, p: 0.8, icone: '🧬', nome: 'Era dos Órgãos de Impressora', desc: 'Rim novo sai em três dias úteis. Os velhinhos ficaram mais animados.', onda: { novo: ['bioimpressao'], declinio: [] }, saude: 1 },
    { id: 'imersiva', em: 2086, j: 7, p: 0.75, icone: '🥽', nome: 'Era da Vida Imersiva', desc: 'Metade do país passa as férias dentro dos óculos. A outra metade aluga os óculos.', onda: { novo: ['memorias'], declinio: ['loja'] } },
    { id: 'reparo', em: 2100, j: 8, p: 0.85, icone: '🌱', nome: 'Era do Grande Reparo', desc: 'O século resolveu consertar o clima que o anterior quebrou.', onda: { novo: ['climatico'], declinio: [] } },
    { id: 'orbita', em: 2117, j: 8, p: 0.8, icone: '🚀', nome: 'Era dos Hotéis Orbitais', desc: 'Lua de mel agora é literal. A fila do embarque tem gente de chinelo.', onda: { novo: ['orbital'], declinio: [] } },
    { id: 'tresdias', em: 2138, j: 8, p: 0.85, icone: '🛋️', nome: 'Era da Semana de Três Dias', desc: 'Trabalha-se de terça a quinta. O resto do tempo é para inventar hobbies.' },
    { id: 'flutuantes', em: 2160, j: 9, p: 0.8, icone: '🌊', nome: 'Era das Cidades Flutuantes', desc: 'Bairros inteiros boiando na costa. O CEP muda conforme a maré.' },
    { id: 'bisavos', em: 2185, j: 9, p: 0.85, icone: '🧓', nome: 'Era dos Bisavós Maratonistas', desc: 'Aos 110, o pessoal ainda corre a São Silvestre (e reclama do joelho).' },
  ];
  const ERAS_TARDIAS = [
    { icone: '🌙', nome: 'Era das Luas Alugadas', desc: 'Qualquer um aluga um pedacinho de lua para o fim de semana.' },
    { icone: '🤫', nome: 'Era do Silêncio Digital', desc: 'Desligar tudo virou o luxo mais caro do mercado.' },
    { icone: '🌳', nome: 'Era das Cidades-Árvore', desc: 'Prédio agora se planta. Demora, mas dá sombra.' },
    { icone: '☕', nome: 'Era do Café Sintético', desc: 'Ninguém sabe de onde vem o café, mas todo mundo concorda que está bom.' },
    { icone: '🎻', nome: 'Era da Grande Calmaria', desc: 'Pouca novidade, muita música na praça e gente sem pressa.' },
  ];
  const NOMES_CRISE = ['a Crise das Prateleiras Vazias', 'o Estouro do Crédito Fácil', 'o Apagão dos Bancos Digitais', 'a Recessão do Pão de Queijo Caro', 'a Crise do Frete Sumido',
    'o Tombo das Bolsas de Terça', 'a Seca de Investimentos', 'o Inverno dos Juros Altos', 'a Crise do Cheque Voador', 'o Sumiço do Troco'];
  const NOMES_BOOM = ['o Milagre do Porto Seco', 'a Década Dourada do Cerrado', 'a Farra das Exportações', 'o Boom da Construção', 'a Onda de Otimismo', 'o Verão do Emprego'];
  const NOMES_EPIDEMIA = ['Gripe Andorinha', 'Febre Lilás', 'Tosse do Cerrado', 'Virose Saltitante', 'Gripe do Ventilador', 'Febre Bocejo'];
  const FEBRES = [
    { ativo: 'cripto', nome: 'as Fichas Lunares', icone: '🪙' }, { ativo: 'cripto', nome: 'a Moeda-Capivara', icone: '🪙' },
    { ativo: 'tuca3', nome: 'as ações da Tucano Tech', icone: '🦜' }, { ativo: 'serr3', nome: 'a corrida das terras raras da Serra Azul', icone: '⛏️' },
    { ativo: 'fiilog', nome: 'os galpões logísticos', icone: '📦' }, { ativo: 'ipe3', nome: 'as Lojas Ipê e seu aplicativo mágico', icone: '🛒' },
  ];
  const ESPORTES = [{ nome: 'o Mundial de Futebol', icone: '⚽' }, { nome: 'o Mundial de Futebol', icone: '⚽' }, { nome: 'os Jogos Mundiais', icone: '🏅' }, { nome: 'o Mundial de Vôlei', icone: '🏐' }];

  // =====================================================================
  //  LINHA DO TEMPO (determinística pela semente)
  // =====================================================================
  const cache = {};
  function linha(sem) {
    if (cache[sem]) return cache[sem];
    const r = mulberry32(sem);
    const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
    const pk = (a) => a[Math.floor(r() * a.length)];
    // eras
    const eras = [];
    for (const e of ERAS) {
      const presente = r() < e.p;
      const jit = Math.round((r() * 2 - 1) * e.j);
      const bias = Math.round((r() * 2 - 1) * 300) / 10000;   // humor médio da era: ±0,03
      if (!presente) continue;
      const desde = Math.max(e.em + jit, eras.length ? eras[eras.length - 1].desde + 7 : 1900);
      eras.push({ ...e, desde, bias });
    }
    let y = eras[eras.length - 1].desde + ri(18, 28);
    const tard = ERAS_TARDIAS.slice();
    while (y < 2300) {
      const t = tard.length ? tard.splice(Math.floor(r() * tard.length), 1)[0] : { icone: '🕰️', nome: `Era Sem Nome nº ${eras.length}`, desc: 'Os historiadores ainda estão discutindo o nome.' };
      eras.push({ id: 'tardia' + eras.length, ...t, desde: y, bias: Math.round((r() * 2 - 1) * 300) / 10000 });
      y += ri(20, 32);
    }
    eras.forEach((e, i) => (e.ate = i + 1 < eras.length ? eras[i + 1].desde - 1 : 9999));
    // ciclos de mercado
    const crises = [], booms = [];
    y = 1900 + ri(3, 10);
    while (y < 2300) {
      const dur = ri(1, 3);
      crises.push({ de: y, ate: y + dur - 1, forca: -(0.08 + r() * 0.1), nome: pk(NOMES_CRISE) });
      let prox = y + dur + ri(6, 14);
      if (r() < 0.9) { const b = y + dur + ri(1, 3), bd = ri(1, 3); if (b + bd < prox) booms.push({ de: b, ate: b + bd - 1, forca: 0.08 + r() * 0.06, nome: pk(NOMES_BOOM) }); }
      y = prox;
    }
    // epidemias
    const epidemias = [];
    y = 2027 + ri(3, 45);
    const nomesEp = NOMES_EPIDEMIA.slice();
    for (let k = 0; y < 2300 && k < 6; k++) { epidemias.push({ de: y, ate: y + 1, nome: nomesEp.splice(Math.floor(r() * nomesEp.length), 1)[0] }); y += ri(55, 90); }
    // megaeventos
    const megas = [];
    y = 2028 + ri(2, 30);
    while (y < 2300) { megas.push({ ano: y, ...pk(ESPORTES) }); y += ri(28, 55); }
    // febres de investimento (bolhas)
    const febres = [];
    y = 2026 + ri(2, 14);
    while (y < 2300) { const f = pk(FEBRES), sobe = ri(2, 4); febres.push({ de: y, ate: y + sobe - 1, estouro: y + sobe, estoura: r() < 0.65, ...f }); y += sobe + ri(16, 32); }
    return (cache[sem] = { eras, crises, booms, epidemias, megas, febres });
  }
  const L = () => linha(V.mundo && V.mundo.sem !== undefined ? V.mundo.sem : semDaVida());
  const dentro = (lista, y) => lista.find((x) => y >= x.de && y <= x.ate) || null;
  const eraDe = (y) => { const e = L().eras; let a = e[0]; for (const x of e) if (x.desde <= y) a = x; return a; };
  const ondaChegou = (id) => L().eras.find((e) => e.id === id && e.desde <= anoAtual()) || null;
  const ondaNoMundo = (id) => L().eras.find((e) => e.id === id) || null;

  // tudo o que o mundo faz num ano
  function noAno(y) {
    const l = L();
    return { era: eraDe(y), crise: dentro(l.crises, y), boom: dentro(l.booms, y), epidemia: dentro(l.epidemias, y),
      mega: l.megas.find((m) => m.ano === y) || null, febre: dentro(l.febres, y), estouro: l.febres.find((f) => f.estouro === y) || null };
  }
  function humorExtra(y) {
    const a = noAno(y);
    let h = 0.008 + (a.era ? a.era.bias : 0);   // +0,008: compensa a média negativa das crises (linha do tempo neutra no longo prazo)
    if (a.crise) h += a.crise.forca;
    if (a.boom) h += a.boom.forca;
    if (a.epidemia && a.epidemia.de === y) h -= 0.12;
    if (a.estouro && a.estouro.estoura) h -= 0.08;
    if (a.mega) h += 0.03;
    return h;
  }

  // =====================================================================
  //  MANCHETES
  // =====================================================================
  const MAX_MANCHETES = 40;
  function manchete(ano, icone, texto, chave) {
    const m = V.mundo;
    if (chave) { if (m.vistos[chave]) return; m.vistos[chave] = 1; }
    m.manchetes.push({ ano, icone, texto });
    if (m.manchetes.length > MAX_MANCHETES) m.manchetes.shift();
    add(`📰 ${ano} · ${icone} ${texto}`, 'dim');
  }
  const nomeVaga = (id) => { const e = EMPREGOS.find((x) => x.id === id); return e ? e.cargos[Math.min(1, e.cargos.length - 1)][0].toLowerCase() : id; };
  function noticiasDoAno(y) {
    const a = noAno(y), i = V.idade;
    if (a.era && a.era.desde === y && i > 0) {
      const o = a.era.onda;
      const extra = [o && o.novo.length ? `Nasce uma profissão: ${o.novo.map(nomeVaga).join(', ')}.` : '',
        o && o.declinio.length ? `${o.declinio.map((id) => (EMPREGOS.find((e) => e.id === id) || { nome: id }).nome).join(' e ')} começa a encolher.` : ''].filter(Boolean).join(' ');
      manchete(y, a.era.icone, `Começa a ${a.era.nome}. ${a.era.desc}${extra ? ' ' + extra : ''}`, 'era:' + a.era.id);
    }
    if (a.crise && a.crise.de === y && (a.crise.ate > y || a.crise.forca < -0.13)) manchete(y, '📉', `Economistas batizam o ano: ${a.crise.nome}. ${a.crise.ate > y ? 'Dizem que vai durar.' : 'Dizem que passa logo.'}`, 'crise:' + y);
    if (a.boom && a.boom.de === y && a.boom.ate > y) manchete(y, '🚀', `Começa ${a.boom.nome}: vaga sobrando e churrasco toda sexta.`, 'boom:' + y);
    if (a.epidemia && a.epidemia.de === y) manchete(y, '😷', `Epidemia de ${a.epidemia.nome}: máscaras voltam às ruas e as escolas fecham por um tempo.`, 'epi:' + y);
    if (a.epidemia && a.epidemia.ate === y) manchete(y, '💉', `A ${a.epidemia.nome} perde força. Abraço volta a ser permitido.`, 'fimepi:' + y);
    if (a.mega) manchete(y, a.mega.icone, `O país sedia ${a.mega.nome}! Estádios novos, feriado em dia de jogo e bandeirinha em toda janela.`, 'mega:' + y);
    if (a.febre && a.febre.de === y) manchete(y, a.febre.icone, `Nova febre: todo mundo quer ${a.febre.nome}. Até o porteiro tem palpite, e seu tio jura que "dessa vez é diferente".`, 'febre:' + y);
    if (a.estouro) manchete(y, a.estouro.estoura ? '💥' : '😮‍💨', a.estouro.estoura ? `Estourou a bolha: ${a.estouro.nome} despencam do dia para a noite.` : `A febre por ${a.estouro.nome} esfriou devagar, sem estouro.`, 'estouro:' + y);
    if (i === 0) manchete(y, a.era.icone, `Você chegou ao mundo em plena ${a.era.nome}.`, 'nasc:' + y);
  }

  // =====================================================================
  //  EFEITOS NO ANO
  // =====================================================================
  function efeitos(y) {
    const a = noAno(y), m = V.mundo, t = V.trab;
    // profissões em declínio: salário encolhe (até -30%) e há demissões nos primeiros 15 anos da onda
    if (t && !t.publico) {
      const er = L().eras.find((e) => e.onda && e.onda.declinio.includes(t.id) && e.desde <= y && y - e.desde < 15);
      if (er) {
        const c = m.corte[t.id] || 1;
        if (c > 0.7) { t.salario = Math.round(t.salario * 0.97); m.corte[t.id] = c * 0.97; }
        if (P(0.06)) {
          add(`🤖 Sua função de ${t.cargo} foi trocada por ${er.id === 'drones' ? 'um enxame de drones' : er.id === 'robos' ? 'um robô que não pede férias' : er.id === 'imersiva' ? 'uma loja dentro dos óculos' : 'um assistente que fala sozinho'}. Você foi ${g('dispensado', 'dispensada')}.`, 'bad');
          mod({ feliz: -10 }); V.trab = null;
        }
      }
    }
    // era da bioimpressão: o corpo agradece
    if (a.era && a.era.saude && V.idade > 50 && P(0.5)) mod({ saude: a.era.saude });
    // epidemia
    if (a.epidemia && V.idade >= 1) {
      if (!V.doencas.includes('epidemia') && P(V.idade >= 60 ? 0.45 : 0.3)) { V.doencas.push('epidemia'); add(`😷 Você pegou a ${a.epidemia.nome}. Repouso, chá e médico se piorar.`, 'bad'); }
      if (V.trab && !V.trab.publico && ['medico', 'enfermeiro', 'bioimpressao'].includes(V.trab.id)) { V.trab.desemp = clamp(V.trab.desemp + 6); }
      if (V.trab && !V.trab.publico && ['lanche', 'loja', 'recepcao'].includes(V.trab.id) && P(0.08)) { add(`📦 Com a ${a.epidemia.nome}, o movimento sumiu e você perdeu o emprego de ${V.trab.cargo}.`, 'bad'); mod({ feliz: -8 }); V.trab = null; }
    }
    // megaevento: o país inteiro de bom humor
    if (a.mega) mod({ feliz: 3 });
    if (a.estouro && a.estouro.estoura && (V.carteira[a.estouro.ativo] || 0) > 20000) reg({ icone: '💥', texto: `Estava dentro quando estourou a bolha de ${a.estouro.nome}.`, peso: 2, tipo: 'bolha' });
  }

  // =====================================================================
  //  ESTADO, API E GANCHOS
  // =====================================================================
  const novo = () => ({ sem: semDaVida(), manchetes: [], vistos: {}, corte: {} });
  function migrar() {
    if (!V) return;
    if (!V.mundo || typeof V.mundo !== 'object') V.mundo = novo();
    V.mundo = Object.assign(novo(), V.mundo);
    if (!Array.isArray(V.mundo.manchetes)) V.mundo.manchetes = [];
    if (!V.mundo.vistos || typeof V.mundo.vistos !== 'object') V.mundo.vistos = {};
    if (!V.mundo.corte || typeof V.mundo.corte !== 'object') V.mundo.corte = {};
    if (typeof V.mundo.sem !== 'number') V.mundo.sem = semDaVida();
  }

  globalThis.MUNDO = {
    eraAtual() { if (!V) return null; const e = eraDe(anoAtual()); return { id: e.id, nome: e.nome, icone: e.icone, desc: e.desc, desde: e.desde }; },
    manchetes() { return V && V.mundo ? V.mundo.manchetes.map((m) => ({ ...m })) : []; },
    // eras que esta vida atravessa (do nascimento a +110 anos)
    eras() { if (!V) return []; const de = V.anoNasc, ate = V.anoNasc + 110; return L().eras.filter((e) => e.ate >= de && e.desde <= ate).map((e) => ({ id: e.id, nome: e.nome, icone: e.icone, desc: e.desc, desde: e.desde, ate: e.ate === 9999 ? null : e.ate })); },
    ano(y) {
      if (!V) return null;
      const a = noAno(y === undefined ? anoAtual() : y);
      return { era: a.era && a.era.nome, crise: a.crise && a.crise.nome, boom: a.boom && a.boom.nome, epidemia: a.epidemia && a.epidemia.nome, mega: a.mega && a.mega.nome, febre: a.febre && a.febre.nome, estouro: a.estouro ? { nome: a.estouro.nome, estoura: a.estouro.estoura } : null, humorExtra: Math.round(humorExtra(y === undefined ? anoAtual() : y) * 1000) / 1000 };
    },
    mega() { if (!V) return null; const m = noAno(anoAtual()).mega; return m ? { nome: m.nome, icone: m.icone } : null; },
    epidemia() { if (!V) return null; const e = noAno(anoAtual()).epidemia; return e ? e.nome : null; },
    // a vaga existe neste mundo e neste ano? (para a aba Carreira esconder profissões do futuro)
    vagaExiste(emp) { return !emp || !emp.era || !V || !!ondaChegou(emp.era); },
  };

  MODULOS.push({
    id: 'mundo',
    init() {
      // humor do mercado: o sorteio original continua igual; o mundo só empurra para cima ou para baixo
      const sh = sorteiaHumor;
      sorteiaHumor = function () {
        const h = sh.apply(this, arguments);
        try { return V && V.mundo ? Math.max(-0.45, Math.min(0.4, h + humorExtra(anoAtual()))) : h; } catch (_) { return h; }
      };
      // febres: o ativo da moda sobe forte e pode despencar no estouro; eras puxam alguns setores
      const ra = retornoAtivo;
      retornoAtivo = function (a, humor) {
        let x = ra.apply(this, arguments);
        try {
          if (!V || !V.mundo || !a) return x;
          const y = anoAtual(), q = noAno(y);
          if (q.febre && q.febre.ativo === a.id) x += 0.25 + (y - q.febre.de) * 0.08;
          if (q.estouro && q.estouro.ativo === a.id) x = q.estouro.estoura ? Math.min(x, -0.5 - (a.cripto ? 0.25 : 0)) : Math.min(x, -0.05);
          if (q.era && q.era.setor && q.era.setor[a.id]) x += q.era.setor[a.id];
        } catch (_) { /* segue */ }
        return Math.max(-0.95, x);
      };
      // profissões do futuro só existem depois que a onda chega
      const rq = requisitos;
      requisitos = function (emp) {
        const f = rq.apply(this, arguments);
        try {
          if (emp && emp.era && V) {
            const o = ondaNoMundo(emp.era);
            if (!o) f.push('essa profissão não existe neste mundo');
            else if (o.desde > anoAtual()) f.push(`só existe a partir da ${o.nome} (${o.desde})`);
          }
        } catch (_) { /* segue */ }
        return f;
      };
      if (typeof AREAS_EMP === 'object') Object.assign(AREAS_EMP, { treinador_ia: ['comp'], drone: ['rua'], solar: ['mec'], robotica: ['mec'], bioimpressao: ['enf', 'saude'], memorias: ['atend'], climatico: ['eng', 'mec'], orbital: ['atend'] });
      CONQUISTAS.push({ id: 'mundo_eras', icone: '🕰️', nome: 'Testemunha da história', desc: 'Viver 4 eras diferentes do mundo', teste: (v) => !!(v.mundo && v.idade > 0 && MUNDO.eras().filter((e) => e.desde <= v.anoNasc + v.idade).length >= 4) });
    },
    migrar,
    nascer() { V.mundo = novo(); try { noticiasDoAno(anoAtual()); } catch (e) { console.error('mundo', e); } },
    herdar() {
      V.mundo = novo();
      try { const e = eraDe(anoAtual()); manchete(anoAtual(), e.icone, `O mundo que ${g('o herdeiro', 'a herdeira')} encontra: ${e.nome}. ${e.desc}`, 'herdar'); } catch (e) { console.error('mundo', e); }
    },
    ano() {
      if (!V || !V.mundo || V.morto) return;
      try { const y = anoAtual(); noticiasDoAno(y); efeitos(y); } catch (e) { console.error('mundo', e); }
    },
    morrer() {
      const c = S.cemiterio[0];
      if (!c || !V.mundo) return;
      try { c.eras = MUNDO.eras().filter((e) => e.desde <= anoAtual()).map((e) => e.icone + ' ' + e.nome).slice(-6); } catch (_) { /* segue */ }
    },
  });
})();
