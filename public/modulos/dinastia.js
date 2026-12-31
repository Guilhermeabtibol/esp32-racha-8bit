// =====================================================================
//  Módulo: dinastia (fase 3 · E8) + carta para o(a) próximo(a) + Mural de Lendas
//  Estado entre gerações, por família (V.fam.id):
//    S.dinastia[fid] = { sobrenome, rep (0–100), repAntes, ultDelta, casa: {id, nome, desde, geracao}|null,
//                        quebras, metas: { id: {ano, geracao, nome} }, gens: [{chave, geracao, nome, sexo, ano,
//                        idade, pat, poder, nota, letra, titulo}], rixa: {familia, nome, sexo, de, deSexo, desde,
//                        geracoes}|null, rixaFim, anunciar: [texto] }
//    S.cartaPendente = { fam, de, geracao, id } (escolhida na tela de morte, aplicada em herdar)
//    S.lendas = { recordes: { id: {valor, nome, ano, titulo, extra} }, vidasS: [{nome, titulo, nota, ano, icone}],
//                 stats: {vidas, maxIdade, maxNota, maxFilhos, maxFama, maxPat, maxGeracao, sonhos}, novos: [ids] }
//  Na vida: V.dinastia = { herdouCasa, pico: {pat, idade}, pat18, carta, portaAte, eventos, repVida }
//  Expõe globalThis.DINASTIA e globalThis.LENDAS. Carregar depois de familia/destino/arcos.
// =====================================================================
'use strict';
(function () {
  const g = (m, f, p) => ((p || V) && (p || V).sexo === 'F' ? f : m);
  const cap1 = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) return DESTINO.registrar(m); } catch (_) { /* sem destino */ } return null; };
  const abrir = (m) => { if (globalThis.abrirModal) abrirModal(m); else fila.push(m); };
  function semente(txt) {
    let h = 2166136261;
    for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }

  // ---------- leituras (todas toleram módulos ausentes)
  const mandatos = () => (V.soc && V.soc.pol && V.soc.pol.mandatos) || [];
  const momentos = () => (V.destino && V.destino.momentos) || [];
  const temMom = (tipo) => momentos().some((m) => m.tipo === tipo);
  const contaMom = (tipo) => momentos().filter((m) => m.tipo === tipo).length;
  const seguidores = () => (V.pers && V.pers.rede && V.pers.rede.seg) || 0;
  const chave = () => `${V.geracao || 1}|${nomeCompleto(V)}|${V.anoNasc}`;
  const residencial = (b) => b && b.tipo === 'imovel' && IMOVEIS.some((x) => x.id === b.id);
  const casaAtual = () => (V ? V.bens.find((b) => b.casaFamilia) : null);
  const sonhoCumprido = () => {
    const d = V.destino, s = d && d.sonho && globalThis.DESTINO && DESTINO.SONHOS.find((x) => x.id === d.sonho);
    return !!(s && s.marcos.every((m) => d.marcos[m.id] !== undefined));
  };
  const noPoder = () => mandatos().length > 0 || temMom('topo') || temMom('presidente') || !!(V.exp && V.exp.juiz);

  // =====================================================================
  //  ESTADO
  // =====================================================================
  function famDe(fid, sobrenome) {
    S.dinastia = S.dinastia || {};
    if (!fid) return null;
    let F = S.dinastia[fid];
    if (!F) {
      F = S.dinastia[fid] = { sobrenome: sobrenome || '', rep: 50, repAntes: 50, ultDelta: 0, casa: null, quebras: 0, metas: {}, gens: [], rixa: null, rixaFim: null, anunciar: [] };
      // saves antigos: as gerações que a árvore já tinha entram na conta (sem nota, se não houver)
      const lin = (S.linhagem || {})[fid] || [];
      lin.forEach((x) => F.gens.push({ chave: `${x.geracao}|${x.nome}|${x.nasc}`, geracao: x.geracao, nome: x.nome, sexo: x.sexo, ano: x.morte, idade: x.idade,
        pat: x.patrimonio || 0, poder: false, nota: typeof x.nota === 'number' ? x.nota : null, letra: x.letra || null, titulo: x.titulo || null }));
    }
    F.metas = F.metas || {}; F.gens = F.gens || []; F.anunciar = F.anunciar || [];
    if (typeof F.rep !== 'number') F.rep = 50;
    return F;
  }
  const fam = () => (V && V.fam ? famDe(V.fam.id, V.fam.sobrenome || V.sobrenome) : null);
  const novoV = () => ({ herdouCasa: false, pico: { pat: 0, idade: 0 }, pat18: null, carta: null, portaAte: -1, eventos: 0, repVida: 0, metasVida: [] });

  // =====================================================================
  //  REPUTAÇÃO DO SOBRENOME
  // =====================================================================
  const ROTULOS = [[85, 'Lendário'], [70, 'Respeitado'], [56, 'Bem-visto'], [45, 'Desconhecido'], [31, 'Falado'], [16, 'Malvisto'], [0, 'Infame']];
  const rotuloRep = (r) => ROTULOS.find(([n]) => r >= n)[1];
  const fatorRep = () => { const F = fam(); return F ? (F.rep - 50) / 50 : 0; };   // -1..+1

  // o que a vida que acabou deixou para o nome (positivo e negativo); a reputação antiga regride à média
  function deltaDaVida(nota) {
    const linhas = [];
    let d = 0;
    const soma = (v, t) => { d += v; linhas.push([v, t]); };
    if (mandatos().includes('presidente')) soma(12, 'Presidência');
    else if (Math.max(0, ...mandatos().map((m) => { const c = globalThis.__soc && __soc.cargoPol ? __soc.cargoPol(m) : null; return c ? c.nivel : 0; })) >= 2) soma(5, 'Mandato importante');
    else if (mandatos().length) soma(2, 'Mandato');
    if (temMom('topo')) soma(6, 'Topo da carreira');
    if (temMom('posse')) soma(2, 'Concurso público');
    if (sonhoCumprido()) soma(6, 'Sonho realizado');
    if (V.fama >= 75) soma(5, 'Fama'); else if (V.fama >= 50) soma(2, 'Fama');
    if (V.karma >= 75) soma(4, 'Bom coração'); else if (V.karma <= 25) soma(-6, 'Má fama');
    const t = globalThis.ENCRUZ && ENCRUZ.tags ? (ENCRUZ.tags() || {}) : {};
    if (t.partilha === 'doar' || t.partilha === 'ensinar') soma(5, 'Filantropia');
    if (typeof nota === 'number') { if (nota >= 71) soma(4, 'Vida lendária'); else if (nota >= 60) soma(2, 'Vida memorável'); else if (nota < 39) soma(-2, 'Vida apagada'); }
    const presos = contaMom('preso') || (V.soc && V.soc.preso ? 1 : 0);
    if (presos) soma(-Math.min(15, presos * 10), 'Prisão');
    const fal = contaMom('falencia');
    if (fal) soma(-Math.min(8, fal * 4), 'Falência');
    if (temMom('cancelado')) soma(-6, 'Cancelamento');
    const arcosFim = (V.arcos && V.arcos.fim) || [];
    if (arcosFim.some((f) => ['escandalo', 'traicao_sua'].includes(f.desfecho))) soma(-4, 'Escândalo');
    if (V.soc && V.soc.pol && V.soc.pol.cassado) soma(-6, 'Mandato cassado');
    if (patrimonio() < -50000) soma(-3, 'Dívidas');
    return { d: Math.max(-25, Math.min(25, d + (V.dinastia ? V.dinastia.repVida : 0))), linhas };
  }

  // =====================================================================
  //  METAS DE DINASTIA
  //  quando: 'vida' (confere todo ano), 'morte' (confere antes da retrospectiva), 'rep' (depois da nova reputação)
  // =====================================================================
  function trilhaPoder(F) {
    let n = 0;
    for (let i = F.gens.length - 1; i >= 0 && F.gens[i].poder; i--) n++;
    return n;
  }
  function fortuna(F) {
    // alguém milionário → uma geração depois perde 70% → outra volta ao patamar
    const gs = F.gens;
    let melhor = 0;
    for (let i = 0; i < gs.length; i++) {
      if (gs[i].pat < 1e6) continue;
      for (let j = i + 1; j < gs.length; j++) {
        if (gs[j].pat > gs[i].pat * 0.3) continue;
        for (let k = j + 1; k < gs.length; k++) if (gs[k].pat >= gs[i].pat) return 1;
        const depois = Math.max(0, ...gs.slice(j + 1).map((x) => x.pat), V && !V.morto ? patrimonio() : 0);
        melhor = Math.max(melhor, Math.min(0.99, depois / gs[i].pat));
      }
    }
    return melhor;
  }
  const METAS = [
    { id: 'doutor', icone: '🎓', nome: 'Primeiro(a) doutor(a) da família', desc: 'Alguém da família se forma em Medicina ou Direito e exerce: médico(a), advogado(a), delegado(a) ou juiz(a)', quando: 'vida', peso: 4,
      ok: () => V.edu.cursos.some((c) => c === 'med' || c === 'dir') && ['medico', 'medsus', 'advogado', 'delegado', 'juiz'].some((id) => (V.trab && V.trab.id === id) || (V.exp && V.exp[id])),
      pct: () => (V.edu.facul && ['med', 'dir'].includes(V.edu.facul.curso) ? V.edu.facul.ano / 6 : V.edu.cursos.length ? 0.5 : 0) },
    { id: 'poder', icone: '🏛️', nome: 'Três gerações no poder', desc: 'Três gerações seguidas com mandato político ou no topo da carreira', quando: 'morte', peso: 5,
      ok: (F) => trilhaPoder(F) >= 3, pct: (F) => trilhaPoder(F) / 3 },
    { id: 'fortuna', icone: '💸', nome: 'Recuperar a fortuna perdida', desc: 'Uma geração milionária, outra que perde tudo e uma terceira que volta ao topo', quando: 'morte', peso: 5,
      ok: (F) => fortuna(F) >= 1, pct: (F) => fortuna(F) },
    { id: 'foto', icone: '📸', nome: 'Quatro gerações na mesma foto', desc: 'Estar vivo(a) ao mesmo tempo que um dos seus pais, um filho e um neto', quando: 'vida', peso: 5,
      ok: () => pais().length > 0 && vivos('filho').length > 0 && vivos('neto').length > 0,
      pct: () => ((pais().length ? 1 : 0) + (vivos('filho').length ? 1 : 0) + (vivos('neto').length ? 1 : 0)) / 3 },
    { id: 'aluguel', icone: '🔑', nome: 'Sair do aluguel para sempre', desc: 'A casa da família passa por três gerações sem ser vendida', quando: 'morte', peso: 4,
      ok: (F) => !!(F.casa && casaAtual() && (V.geracao || 1) - F.casa.geracao >= 2),
      pct: (F) => (F.casa && casaAtual() ? ((V.geracao || 1) - F.casa.geracao + 1) / 3 : 0) },
    { id: 'centenario', icone: '🎂', nome: 'Um(a) centenário(a) na família', desc: 'Alguém da família chega aos 100 anos', quando: 'morte', peso: 4,
      ok: () => V.idade >= 100, pct: (F) => Math.max(V.idade, ...F.gens.map((x) => x.idade || 0)) / 100 },
    { id: 'cinco', icone: '🌳', nome: 'Cinco gerações de história', desc: 'A família chega à 5ª geração', quando: 'vida', peso: 4,
      ok: () => (V.geracao || 1) >= 5, pct: () => (V.geracao || 1) / 5 },
    { id: 'sonho', icone: '🕯️', nome: 'O sonho que atravessou gerações', desc: 'Realizar o sonho herdado da mãe ou do pai', quando: 'vida', peso: 5,
      ok: () => !!(V.destino && V.destino.herdado) && sonhoCumprido(), pct: () => (V.destino && V.destino.herdado && globalThis.DESTINO && DESTINO.sonhoAtual() ? DESTINO.sonhoAtual().pct / 100 : 0) },
    { id: 'mesa', icone: '🍝', nome: 'Mesa de domingo lotada', desc: 'Ter 8 filhos e netos vivos ao mesmo tempo', quando: 'vida', peso: 4,
      ok: () => vivos('filho').length + vivos('neto').length >= 8, pct: () => (vivos('filho').length + vivos('neto').length) / 8 },
    { id: 'sobrenome', icone: '👑', nome: 'Sobrenome de respeito', desc: 'Levar a reputação da família a 85', quando: 'rep', peso: 4,
      ok: (F) => F.rep >= 85, pct: (F) => F.rep / 85 },
  ];
  const nomeMeta = (m) => m.nome.replace('Primeiro(a) doutor(a)', g('Primeiro doutor', 'Primeira doutora')).replace('Um(a) centenário(a)', g('Um centenário', 'Uma centenária'));

  function conquistar(F, m, celebrar) {
    F.metas[m.id] = { ano: anoAtual(), geracao: V.geracao || 1, nome: nomeCompleto(V) };
    if (V.dinastia) V.dinastia.metasVida.push(m.id);
    const t = `Meta da dinastia ${F.sobrenome}: ${nomeMeta(m).charAt(0).toLowerCase() + nomeMeta(m).slice(1)}.`;
    reg({ icone: m.icone, texto: t, peso: m.peso, tipo: 'dinastia' });
    if (celebrar && !V.morto) abrir({ titulo: `${m.icone} Conquista da família!`, texto: `${nomeMeta(m)}. ${m.desc}. ${pick(['Os retratos na parede da sala estão sorrindo.', 'Alguém liga para a tia contar, que liga para o bairro inteiro.', 'Isso vai ser contado em todo almoço de Natal daqui para a frente.'])}`,
      classe: 'momento', momento: { peso: m.peso }, opcoes: [{ t: 'Viva a família! 🎉' }] });
    return t;
  }
  function checarMetas(quando, celebrar) {
    const F = fam();
    if (!F || (V && V.deus)) return [];   // Modo Deus (deus.js): metas da dinastia não contam
    const novas = [];
    for (const m of METAS) {
      if (m.quando !== quando || F.metas[m.id]) continue;
      let ok = false;
      try { ok = !!m.ok(F); } catch (_) { ok = false; }
      if (ok) novas.push(conquistar(F, m, celebrar));
    }
    return novas;
  }

  // =====================================================================
  //  CASA DA FAMÍLIA
  // =====================================================================
  function marcarCasa(i) {
    const F = fam(), b = V && V.bens[i];
    if (!F || !residencial(b) || V.morto) return 'Só um imóvel residencial pode virar a casa da família.';
    const atual = casaAtual();
    if (atual && atual !== b) return `A casa da família já é ${atual.nome.toLowerCase()}.`;
    b.casaFamilia = true;
    if (!F.casa) F.casa = { id: b.id, nome: b.nome, desde: anoAtual(), geracao: V.geracao || 1 };
    return `🏡 ${b.nome} agora é a casa da família ${F.sobrenome}: vai passar de geração em geração.`;
  }

  function venderCasa(b) {
    const F = fam();
    const valor = Math.round(valorBem(b) * 0.95);
    const ger = F && F.casa ? (V.geracao || 1) - F.casa.geracao + 1 : 1;
    modal({ titulo: '🏚️ Vender a casa da família?', texto: `${b.nome} está com os ${F ? F.sobrenome : V.sobrenome} ${ger > 1 ? `há ${ger} gerações` : 'desde sempre'}. Você recebe ${fmt(valor)}, mas a tradição acaba aqui.`, opcoes: [
      { t: 'Vender mesmo assim', ruim: true, f: () => {
        const k = V.bens.indexOf(b); if (k < 0) return '';
        V.bens.splice(k, 1); din(valor); if (b.moro) V.moraComPais = false;
        if (F) { F.casa = null; F.quebras = (F.quebras || 0) + 1; }
        V.dinastia.repVida -= 3; karma(-2); mod({ feliz: -8 });
        reg({ icone: '🏚️', texto: `Vendeu a casa da família${ger > 1 ? `, que atravessou ${ger} gerações` : ''}.`, peso: 4, tipo: 'casa_vendida' });
        return `Você vendeu ${b.nome.toLowerCase()} por ${fmt(valor)}. Na hora de entregar a chave, lembrou ${pick(['das marcas de altura na porta da cozinha', 'do cheiro de bolo de domingo', 'do pé de goiaba que ninguém deixava subir'])}. A culpa veio junto no caminhão de mudança.`;
      } },
      { t: 'Não, a casa fica', f: () => 'Você guardou a escritura de volta na gaveta. Tem coisa que não tem preço.' }] });
  }

  // =====================================================================
  //  CARTA PARA O(A) PRÓXIMO(A)
  //  peso(F) = coerência com a vida que acabou (0 = não faz sentido); texto(): a frase de quem escreveu
  // =====================================================================
  const eixosVida = () => { try { const r = V.destino && V.destino.retro; return (r && r.eixos) || (DESTINO.nota() || {}).eixos || {}; } catch (_) { return {}; } };
  const viciou = () => !!(V.pers && (Object.keys(V.pers.vicios || {}).some((k) => V.pers.vicios[k]) || Object.keys(V.pers.remissao || {}).length));
  const CARTAS = [
    { id: 'estude', icone: '📚', titulo: 'Estude', efeito: '+5 inteligência e notas melhores',
      peso: () => (V.edu.cursos.length ? 1.4 : 3),
      texto: () => (V.edu.cursos.length ? 'O diploma abriu portas que eu nem sabia que existiam. Estude, mesmo quando der preguiça.' : 'Eu nunca peguei um diploma e passei a vida explicando isso em entrevista. Estude por nós dois.'),
      aplicar: () => { mod({ intel: 5 }); V.edu.nota = clamp(V.edu.nota + 6); } },
    { id: 'saude', icone: '🥦', titulo: 'Cuide da saúde', efeito: '+8 saúde',
      peso: () => (V.idade < 70 ? 3 : 1) + (V.doencas.length || viciou() ? 1.5 : 0),
      texto: () => (V.idade < 70 ? 'Eu achava que tinha todo o tempo do mundo. Não tinha. Vá ao médico, durma cedo, coma salada (de vez em quando).' : 'Cheguei longe porque caminhava todo dia. Mexa esse corpo.'),
      aplicar: () => mod({ saude: 8 }) },
    { id: 'aproveite', icone: '🏖️', titulo: 'Aproveite mais', efeito: '+8 felicidade',
      peso: () => { const e = eixosVida(); return (patrimonio() >= 1e6 && (e.paz || 50) < 55 ? 3 : 1) + (V.trab && V.idade >= 60 ? 1.2 : 0); },
      texto: () => (patrimonio() >= 1e6 ? 'Juntei muito e aproveitei pouco. O dinheiro ficou; as férias que eu não tirei, não.' : 'Ria alto, viaje quando der e não deixe o domingo passar em branco.'),
      aplicar: () => mod({ feliz: 8 }) },
    { id: 'socio', icone: '🤝', titulo: 'Não confie em sócio de guardanapo', efeito: '+3 inteligência e R$ 3 mil guardados',
      peso: () => ((V.arcos && V.arcos.fim || []).some((f) => f.id === 'socio' && /traicao/.test(f.desfecho)) || temMom('falencia') ? 3 : 0),
      texto: () => (temMom('falencia') ? 'Eu vi um negócio meu afundar. Contrato no papel, contas conferidas, e nunca empreste o que não pode perder.' : 'Eu confiei num sócio que sumiu com o caixa. Amizade é amizade, contrato é contrato.'),
      aplicar: () => { mod({ intel: 3 }); din(3000); } },
    { id: 'poupe', icone: '🐷', titulo: 'Guarde um pouco de tudo', efeito: 'um envelope com R$ 8 mil',
      peso: () => (patrimonio() < 50000 ? 3 : 0.5) + (patrimonio() < 0 ? 1 : 0),
      texto: () => (patrimonio() < 50000 ? 'Eu nunca consegui guardar. Este envelope foi o que deu. Guarde dez por cento de tudo, sempre.' : 'Guardei de pouquinho em pouquinho, e foi assim que a vida ficou leve.'),
      aplicar: () => din(8000) },
    { id: 'ame', icone: '❤️', titulo: "Diga 'eu te amo' mais vezes", efeito: '+8 de relação com a família e +3 felicidade',
      peso: () => { const e = eixosVida(); return ((e.pessoas || 50) < 50 || temMom('divorcio') ? 3 : 1); },
      texto: () => (temMom('divorcio') ? 'Eu deixei gente boa ir embora por orgulho. Peça desculpas cedo e diga o que sente.' : 'As pessoas foram a melhor parte. Cuide delas como quem rega planta.'),
      aplicar: () => { V.pessoas.forEach((p) => { if (p.vivo && ['mae', 'pai', 'irmao', 'conjuge'].includes(p.tipo)) p.rel = clamp(p.rel + 8); }); mod({ feliz: 3 }); } },
    { id: 'arrisque', icone: '🪂', titulo: 'Arrisque mais cedo', efeito: 'mais chance nas vagas de emprego até os 35',
      peso: () => ((V.destino && V.destino.caminhos || []).length >= 2 ? 2.5 : 0.8),
      texto: () => ((V.destino && V.destino.caminhos || []).length >= 2 ? 'Eu disse "não" para muita coisa por medo. Diga "sim" antes dos 30 e descubra depois.' : 'Eu me arrisquei e não me arrependo. Coragem é um músculo: treine.'),
      aplicar: () => {} },
    { id: 'nome', icone: '🧼', titulo: 'Nome limpo vale mais que dinheiro', efeito: '+6 karma',
      peso: () => (temMom('preso') || V.karma <= 30 ? 3 : V.karma >= 75 ? 1.5 : 0.4),
      texto: () => (temMom('preso') || V.karma <= 30 ? 'Eu fiz besteira e a família pagou junto. Não vale a pena. Não vale mesmo.' : 'Nunca precisei olhar para trás na rua. Isso não tem preço.'),
      aplicar: () => karma(6) },
    { id: 'vicio', icone: '🚭', titulo: 'Fuja do primeiro trago', efeito: '+5 saúde e +2 felicidade',
      peso: () => (viciou() ? 3 : 0),
      texto: () => 'O vício me levou mais do que eu gosto de admitir. O primeiro é o único que dá para recusar fácil.',
      aplicar: () => mod({ saude: 5, feliz: 2 }) },
    { id: 'casa', icone: '🏡', titulo: 'Nunca venda a casa da família', efeito: '+4 felicidade',
      peso: () => (casaAtual() ? 2 : 0),
      texto: () => 'Essa casa viu a gente nascer, brigar e fazer as pazes. Ela é mais família do que imóvel.',
      aplicar: () => mod({ feliz: 4 }) },
    { id: 'sonhe', icone: '✨', titulo: 'Sonhe o seu próprio sonho', efeito: '+2 inteligência e +4 felicidade',
      peso: () => (sonhoCumprido() ? 3 : V.destino && V.destino.abandonado ? 2 : 0.8),
      texto: () => (sonhoCumprido() ? 'Eu realizei o meu sonho, e foi a melhor coisa que fiz. Ache o seu e não solte.' : 'Eu larguei o meu sonho no meio do caminho. Não largue o seu.'),
      aplicar: () => mod({ intel: 2, feliz: 4 }) },
    { id: 'amigos', icone: '🍻', titulo: 'Amigo de verdade é patrimônio', efeito: 'já começa com um amigo de confiança',
      peso: () => { const n = V.pessoas.filter((p) => p.vivo && p.tipo === 'amigo' && p.rel >= 60).length; return n === 0 ? 2.5 : n >= 3 ? 1.5 : 0.6; },
      texto: () => (V.pessoas.some((p) => p.vivo && p.tipo === 'amigo' && p.rel >= 60) ? 'Meus amigos seguraram a minha mão nas piores horas. Pedi a um deles que cuide de você.' : 'Eu fui ficando sozinho(a) sem perceber. Ligue para os amigos, mesmo sem motivo.'),
      aplicar: () => { const p = novaPessoa('amigo', { idadeBase: Math.max(8, V.idade), rel: R(66, 80) }); add(`🤝 ${p.nome} apareceu dizendo que prometeu cuidar de você.`); } },
  ];
  const cartaPorId = (id) => CARTAS.find((c) => c.id === id);
  const fixarTexto = (s) => s.replace('sozinho(a)', g('sozinho', 'sozinha'));

  function cartaOpcoes() {
    if (!V || !V.morto || !V.pessoas.some((p) => p.vivo && p.tipo === 'filho')) return [];
    const rnd = semente(`carta|${chave()}`);
    const pool = CARTAS.map((c) => { let w = 0; try { w = +c.peso() || 0; } catch (_) { w = 0; } return { c, w }; }).filter((x) => x.w > 0);
    const out = [];
    while (out.length < 3 && pool.length) {
      const tot = pool.reduce((a, x) => a + x.w, 0);
      let r = rnd() * tot, k = 0;
      while (k < pool.length - 1 && (r -= pool[k].w) > 0) k++;
      out.push(pool.splice(k, 1)[0].c);
    }
    return out.map((c) => ({ id: c.id, icone: c.icone, titulo: c.titulo, texto: fixarTexto(c.texto()), efeito: c.efeito }));
  }
  function escolherCarta(id) {
    if (!V || !V.morto || !V.fam) return false;
    const op = cartaOpcoes().find((c) => c.id === id);
    if (!op) return false;
    S.cartaPendente = { fam: V.fam.id, de: nomeCompleto(V), geracao: V.geracao || 1, id, icone: op.icone, titulo: op.titulo, texto: op.texto, efeito: op.efeito, deSexo: V.sexo, deNome: V.nome };
    save();
    return true;
  }
  function cartaPendente() {
    const c = S.cartaPendente;
    if (!c || !V || !V.morto || !V.fam || c.fam !== V.fam.id || c.de !== nomeCompleto(V) || c.geracao !== (V.geracao || 1)) return null;
    return { id: c.id, icone: c.icone, titulo: c.titulo, texto: c.texto, efeito: c.efeito };
  }
  function aplicarCarta(velho, f) {
    const c = S.cartaPendente;
    S.cartaPendente = null;
    if (!c || !velho.fam || c.fam !== velho.fam.id || c.de !== nomeCompleto(velho) || c.geracao !== (velho.geracao || 1)) return;
    const def = cartaPorId(c.id);
    if (!def) return;
    try { def.aplicar(); } catch (e) { console.error('dinastia.carta', e); }
    V.dinastia.carta = { id: c.id, icone: c.icone, titulo: c.titulo, texto: c.texto, efeito: c.efeito, de: velho.nome, deSexo: velho.sexo, ano: anoAtual() };
    const quem = velho.sexo === 'F' ? 'sua mãe' : 'seu pai';
    add(`✉️ Uma carta de ${quem}, ${velho.nome}: "${c.titulo}."`, 'big');
    abrir({ titulo: `✉️ Uma carta de ${velho.nome}`, classe: 'carta', carta: { ...V.dinastia.carta, para: f.nome },
      texto: `${f.sexo === 'F' ? 'Querida' : 'Querido'} ${f.nome}, se você está lendo isto, é porque eu já fui. ${c.texto} ${c.titulo}. Com amor, ${velho.nome}. (${c.efeito})`,
      opcoes: [{ t: 'Guardar a carta no peito 💌' }] });
  }

  // =====================================================================
  //  EVENTOS DO SOBRENOME (só para herdeiros: o nome já tem história)
  // =====================================================================
  function ilustre(F) {
    const gs = F.gens.filter((x) => typeof x.nota === 'number').sort((a, b) => b.nota - a.nota);
    return gs[0] || F.gens[F.gens.length - 1] || null;
  }
  function eventoSobrenome() {
    const F = fam(), d = V.dinastia;
    if (!F || !d || (V.geracao || 1) < 2 || V.idade < 18 || V.idade > 65 || d.eventos >= 2) return;
    if (F.rep < 70 && F.rep > 30) return;
    if (V.soc && V.soc.preso) return;
    if (fila.some((m) => (m.opcoes || []).filter((o) => !o.off).length >= 2)) return;
    if (!P(0.05)) return;
    d.eventos++;
    const anc = ilustre(F);
    const ancNome = anc ? anc.nome : `os ${F.sobrenome}`;
    const daquele = anc && anc.sexo === 'F' ? 'DAQUELA' : 'DAQUELE';
    if (F.rep >= 70) {
      fila.push({ titulo: '🚪 O sobrenome abriu a porta', classe: 'dinastia',
        texto: `${V.trab ? 'Na reunião com a diretoria' : 'Na entrevista de emprego'}, alguém leu seu sobrenome duas vezes: "${F.sobrenome}? Parente de ${ancNome}? Minha mãe ${pick(['guardava o recorte do jornal', 'votou a vida inteira', 'tinha uma foto na parede'])}!"`,
        opcoes: [
          { t: 'Aproveitar a porta aberta', f: () => {
            if (V.trab) { V.trab.desemp = clamp((V.trab.desemp || 50) + 12); if (V.trab.chefe) V.trab.chefe.rel = clamp(V.trab.chefe.rel + 10); return 'A conversa virou almoço, o almoço virou elogio na frente da chefia. O nome trabalhou por você hoje.'; }
            d.portaAte = V.idade + 2; return 'Saiu com um cartão de visitas e um "me liga". Nos próximos anos, as vagas vão olhar para você com outros olhos.'; } },
          { t: 'Preferir o próprio mérito', f: () => { karma(3); mod({ feliz: 3, intel: 1 }); return `Você sorriu e disse: "Sou só ${g('o', 'a')} ${V.nome}". Saiu de lá com o peito estufado e nenhuma vantagem.`; } },
        ] });
      return;
    }
    fila.push({ titulo: `👀 "Ah, você é ${g('filho', 'filha')} ${daquele}…"`, classe: 'dinastia',
      texto: `${V.trab && V.trab.chefe ? V.trab.chefe.nome : 'A gerente do banco'} viu seu sobrenome e fechou a cara: "${F.sobrenome}... da família de ${ancNome}? Sei bem quem são vocês."`,
      opcoes: [
        { t: 'Explicar que você não é sua família', f: () => { if (P(0.5)) { mod({ feliz: 2 }); return 'Depois de dez minutos de conversa, a cara feia virou um "desculpa, é que a fama corre". Ponto para você.'; } if (V.trab && V.trab.chefe) V.trab.chefe.rel = clamp(V.trab.chefe.rel - 8); mod({ feliz: -3 }); return 'Não adiantou. Tem fama que entra na sala antes da gente.'; } },
        { t: 'Limpar o nome com trabalho voluntário', f: () => { const x = Math.min(Math.max(0, V.dinheiro), 1000); din(-x); karma(5); if (d.repVida < 3) d.repVida += 1; mod({ feliz: 2 }); return 'Você passou os sábados do ano no mutirão do bairro. Aos poucos, o sobrenome foi ganhando outra história.'; } },
        { t: 'Ignorar e seguir em frente', f: () => { mod({ feliz: -3 }); return 'Você respirou fundo e seguiu. Por dentro, xingou três gerações de antepassados.'; } },
      ] });
  }

  // =====================================================================
  //  MURAL DE LENDAS (recordes de todas as vidas; o cemitério guarda só 50)
  // =====================================================================
  const RECORDES = [
    { id: 'maisLonga', icone: '🐢', nome: 'Vida mais longa', fmt: (v) => `${v} anos` },
    { id: 'maisRica', icone: '💰', nome: 'Maior fortuna', fmt: (v) => fmtCurto(v) },
    { id: 'maisPobreAoTopo', icone: '🪜', nome: 'Mais pobre a chegar ao topo', menor: true, fmt: (v) => `começou com ${fmtCurto(v)}` },
    { id: 'maiorQueda', icone: '🎢', nome: 'Maior tombo financeiro', fmt: (v, r) => `${fmtCurto(v)} a menos${r && r.extra ? ` (${r.extra})` : ''}` },
    { id: 'maisFilhos', icone: '🍼', nome: 'Mais filhos', fmt: (v) => `${v} ${v === 1 ? 'filho' : 'filhos'}` },
    { id: 'maisSeguidores', icone: '📱', nome: 'Mais seguidores', fmt: (v) => `${v.toLocaleString('pt-BR')} seguidores` },
    { id: 'maisCasamentos', icone: '💍', nome: 'Mais casamentos', fmt: (v) => `${v} ${v === 1 ? 'casamento' : 'casamentos'}` },
    { id: 'curriculoLongo', icone: '📇', nome: 'Currículo mais longo', fmt: (v) => `${v} profissões` },
    { id: 'maisViagens', icone: '🧳', nome: 'Mais carimbos no passaporte', fmt: (v) => `${v} viagens` },
    { id: 'freguesCadeia', icone: '🔒', nome: 'Freguês(a) da delegacia', fmt: (v) => `${v} ${v === 1 ? 'prisão' : 'prisões'}` },
    { id: 'diplomaTardio', icone: '🎓', nome: 'Diploma mais tardio', fmt: (v) => `formou-se aos ${v}` },
    { id: 'felizSemTostao', icone: '🎈', nome: 'Feliz sem um tostão', fmt: (v) => `paz ${v} com menos de R$ 30 mil` },
    { id: 'maiorNota', icone: '🏆', nome: 'Maior nota', fmt: (v) => `nota ${v}` },
    { id: 'dinastiaLonga', icone: '🌳', nome: 'Dinastia mais longa', fmt: (v) => `${v}ª geração` },
  ];
  function novoLendas() { return { recordes: {}, vidasS: [], dinastias: [], stats: { vidas: 0, maxIdade: 0, maxNota: 0, maxFilhos: 0, maxFama: 0, maxPat: 0, maxGeracao: 1, sonhos: 0 }, novos: [] }; }
  function lendas() {
    if (!S.lendas || typeof S.lendas !== 'object') S.lendas = novoLendas();
    const L = S.lendas, b = novoLendas();
    if (!L.recordes || typeof L.recordes !== 'object') L.recordes = {};
    if (!Array.isArray(L.vidasS)) L.vidasS = [];
    L.stats = Object.assign(b.stats, L.stats || {});
    if (!Array.isArray(L.novos)) L.novos = [];
    if (!Array.isArray(L.dinastias)) L.dinastias = [];
    return L;
  }
  function bater(L, id, valor, quem, extra) {
    if (typeof valor !== 'number' || !isFinite(valor)) return false;
    const def = RECORDES.find((r) => r.id === id), r = L.recordes[id];
    if (r && (def.menor ? valor >= r.valor : valor <= r.valor)) return false;
    L.recordes[id] = { valor, nome: quem.nome, ano: quem.ano, titulo: quem.titulo || '', ...(extra ? { extra } : {}), icone: def.icone, rotulo: def.nome.replace('Freguês(a)', 'Freguês'), texto: def.fmt(valor, { extra }) };
    return true;
  }
  function statsDe(L, c) {
    const s = L.stats;
    s.vidas++;
    s.maxIdade = Math.max(s.maxIdade, c.idade || 0);
    if (typeof c.nota === 'number') s.maxNota = Math.max(s.maxNota, c.nota);
    s.maxFilhos = Math.max(s.maxFilhos, c.filhos || 0);
    s.maxPat = Math.max(s.maxPat, c.patrimonio || 0);
    s.maxGeracao = Math.max(s.maxGeracao, c.geracao || 1);
    if (c.sonhoOk) s.sonhos++;
    if (c.letra === 'S' && L.vidasS.length < 300) L.vidasS.push({ nome: c.nome, titulo: c.titulo || '', nota: c.nota, ano: c.morte, icone: c.icone || '🌟' });
  }
  // saves antigos: o que dá para tirar do cemitério
  function reconstruirLendas() {
    const L = S.lendas = novoLendas();
    [...(S.cemiterio || [])].reverse().forEach((c) => {
      if (c && c.deus) return;   // vidas no Modo Deus não entram no Mural
      const quem = { nome: c.nome, ano: c.morte, titulo: c.titulo };
      statsDe(L, c);
      bater(L, 'maisLonga', c.idade, quem);
      if (c.patrimonio > 0) bater(L, 'maisRica', c.patrimonio, quem);
      if (c.filhos > 0) bater(L, 'maisFilhos', c.filhos, quem);
      if (typeof c.nota === 'number') bater(L, 'maiorNota', c.nota, quem);
      if ((c.geracao || 1) > 1) bater(L, 'dinastiaLonga', c.geracao, quem);
    });
    L.reconstruido = true;
    return L;
  }
  function atualizarLendas() {
    const L = lendas(), c = S.cemiterio[0];
    if (!c) return;
    const d = V.dinastia || novoV();
    const quem = { nome: c.nome, ano: c.morte, titulo: c.titulo };
    const novos = [];
    const b = (id, v, extra) => { if (bater(L, id, v, quem, extra)) novos.push(id); };
    statsDe(L, c);
    L.stats.maxFama = Math.max(L.stats.maxFama, V.fama || 0);
    const pat = c.patrimonio;
    b('maisLonga', V.idade);
    if (pat > 0) b('maisRica', pat);
    if (temMom('presidente') || temMom('topo')) b('maisPobreAoTopo', Math.max(0, d.pat18 === null ? 0 : d.pat18));
    if (d.pico.pat > 0 && d.pico.pat - pat >= 1e5) b('maiorQueda', d.pico.pat - pat, `de ${fmtCurto(d.pico.pat)} aos ${d.pico.idade} para ${fmtCurto(pat)}`);
    const nf = V.pessoas.filter((p) => p.tipo === 'filho').length;
    if (nf > 0) b('maisFilhos', nf);
    if (seguidores() > 0) b('maisSeguidores', seguidores());
    const nc = contaMom('casou');
    if (nc > 0) b('maisCasamentos', nc);
    const ne = Object.keys(V.exp || {}).length;
    if (ne > 0) b('curriculoLongo', ne);
    if ((V.marcos.viagens || 0) > 0) b('maisViagens', V.marcos.viagens);
    const np = contaMom('preso');
    if (np > 0) b('freguesCadeia', np);
    const form = momentos().filter((m) => m.tipo === 'formou').map((m) => m.idade);
    if (form.length) b('diplomaTardio', Math.max(...form));
    const e = (V.destino && V.destino.retro && V.destino.retro.eixos) || {};
    if (pat < 30000 && typeof e.paz === 'number' && V.idade >= 30) b('felizSemTostao', e.paz);
    if (typeof c.nota === 'number') b('maiorNota', c.nota);
    if ((V.geracao || 1) > 1) b('dinastiaLonga', V.geracao);
    L.novos = novos;
    // resumo das dinastias para o mural: [{ id, sobrenome, geracoes, nota (soma), media, rep, rotulo }]
    L.dinastias = Object.keys(S.dinastia || {}).map((fid) => {
      const F = S.dinastia[fid], ns = F.gens.map((x) => x.nota).filter((n) => typeof n === 'number');
      return { id: fid, sobrenome: F.sobrenome, geracoes: Math.max(1, ...F.gens.map((x) => x.geracao || 1)), nota: ns.reduce((a, n) => a + n, 0), media: ns.length ? Math.round(ns.reduce((a, n) => a + n, 0) / ns.length) : null,
        rep: F.rep, rotulo: rotuloRep(F.rep), metas: Object.keys(F.metas || {}).length };
    }).sort((a, b) => b.nota - a.nota).slice(0, 40);
    if (novos.length) add(`🏆 Novo recorde no Mural de Lendas: ${novos.map((id) => RECORDES.find((r) => r.id === id).nome.toLowerCase()).join(', ')}!`, 'good');
  }

  // =====================================================================
  //  MORTE: geração registrada, metas, reputação, casa e rixa
  // =====================================================================
  function genAtual(F) {
    const k = chave();
    let x = F.gens.find((y) => y.chave === k);
    if (!x) { x = { chave: k, geracao: V.geracao || 1, nome: nomeCompleto(V), sexo: V.sexo }; F.gens.push(x); }
    Object.assign(x, { ano: anoAtual(), idade: V.idade, pat: patrimonio(), poder: noPoder() });
    return x;
  }
  function antesRetro() {
    const F = fam();
    if (!F || !V.morto) return;
    // a casa da família some se ninguém a tem mais (vendida por outro caminho, tomada pelo banco…)
    if (F.casa && !casaAtual() && V.dinastia && V.dinastia.herdouCasa) F.casa = null;
    genAtual(F);
    checarMetas('vida', false);
    checarMetas('morte', false);
  }
  function aoMorrer() {
    const F = fam();
    if (!F) return;
    const c = S.cemiterio[0] || {};
    const x = genAtual(F);
    Object.assign(x, { nota: typeof c.nota === 'number' ? c.nota : null, letra: c.letra || null, titulo: c.titulo || null });
    // Modo Deus (deus.js): a geração fica na árvore, mas sem nota, sem mexer na reputação e fora do Mural de Lendas
    if (V.deus) {
      Object.assign(x, { nota: null, deus: true });
      F.repAntes = F.rep; F.ultDelta = 0; F.ultLinhas = [{ v: 0, t: 'Vida no Modo Deus: a reputação não muda' }];
      Object.assign(c, { fam: V.fam.id, familia: F.sobrenome, reputacao: F.rep, origem: V.origem || 'comum' });
      return;
    }
    // reputação
    const { d, linhas } = deltaDaVida(x.nota);
    F.repAntes = F.rep;
    F.rep = clamp(50 + (F.rep - 50) * 0.8 + d);   // a fama antiga desbota 20% por geração
    F.ultDelta = F.rep - F.repAntes;
    F.ultLinhas = linhas.slice(0, 6).map(([v, t]) => ({ v, t }));
    checarMetas('rep', false).forEach((t) => F.anunciar.push(t));
    // casa: se ainda não há, a residência atual vira a casa da família
    if (!casaAtual()) {
      const res = V.bens.filter(residencial).sort((a, b) => (b.moro ? 1 : 0) - (a.moro ? 1 : 0) || b.valor - a.valor)[0];
      if (res) { res.casaFamilia = true; F.casa = { id: res.id, nome: res.nome, desde: anoAtual(), geracao: V.geracao || 1 }; }
    } else if (!F.casa) { const b = casaAtual(); F.casa = { id: b.id, nome: b.nome, desde: anoAtual(), geracao: V.geracao || 1 }; }
    // rixa entre famílias
    let r = null;
    try { r = globalThis.ARCOS && ARCOS.rixaDestaVida ? ARCOS.rixaDestaVida() : null; } catch (_) { r = null; }
    if (r && r.clima === 'paz') { F.rixaFim = { familia: r.familia, ano: anoAtual(), por: nomeCompleto(V) }; F.rixa = null; }
    else if (r && r.familia) F.rixa = { familia: r.familia, nome: r.nome, sexo: r.sexo, de: V.nome, deSexo: V.sexo, desde: (F.rixa && F.rixa.desde) || r.desde || anoAtual(), geracoes: r.herdada ? (F.rixa ? F.rixa.geracoes || 1 : 1) + 1 : 1 };
    Object.assign(c, { fam: V.fam.id, familia: F.sobrenome, reputacao: F.rep, origem: V.origem || 'comum' });
    atualizarLendas();
  }

  // =====================================================================
  //  HERANÇA
  // =====================================================================
  function aoHerdar(velho, f) {
    V.dinastia = novoV();
    const F = fam();
    if (!F) return;
    // casa da família: fica com quem continua a família, fora da partilha
    const b = (velho.bens || []).find((x) => x.casaFamilia);
    if (b) {
      const adulto = f.idade >= 18 && !(V.local && V.local.pais && V.local.pais !== 'BR');
      V.bens.push({ tipo: 'imovel', id: b.id, nome: b.nome, valor: b.valor, moro: adulto, alugado: !adulto, casaFamilia: true });
      if (adulto) V.moraComPais = false;
      const n = Math.max(1, velho.pessoas.filter((p) => p.vivo && p.tipo === 'filho').length);
      const parte = Math.min(Math.max(0, V.dinheiro), Math.round((b.valor * 0.85) / n));
      din(-parte);
      V.dinastia.herdouCasa = true;
      if (!F.casa) F.casa = { id: b.id, nome: b.nome, desde: anoAtual(), geracao: velho.geracao || 1 };
      const ger = (V.geracao || 1) - F.casa.geracao + 1;
      add(`🏡 A casa da família (${b.nome.toLowerCase()}) ficou com você, fora da partilha${parte > 0 ? `: a sua parte em dinheiro encolheu ${fmt(parte)}` : ''}${ger >= 3 ? `. Já são ${ger} gerações debaixo do mesmo telhado` : ''}.${adulto ? '' : ' Fica alugada até você crescer.'}`);
    }
    // reputação do sobrenome
    const anc = velho.nome, quem = velho.sexo === 'F' ? 'sua mãe' : 'seu pai';
    if (F.rep >= 70) add(`👑 O sobrenome ${F.sobrenome} é ${rotuloRep(F.rep).toLowerCase()} (${F.rep}): portas costumam se abrir para você.`, 'good');
    else if (F.rep <= 30) add(`👀 O sobrenome ${F.sobrenome} anda ${rotuloRep(F.rep).toLowerCase()} (${F.rep}). Tem gente que torce o nariz quando lembra de ${quem}, ${anc}.`, 'bad');
    if (V.soc && V.soc.pol) { if (F.rep >= 65) V.soc.pol.legado = true; else if (F.rep <= 30) V.soc.pol.legado = false; }
    F.anunciar.splice(0).forEach((t) => add(`🌳 ${t}`, 'good'));
    // rixa: o filho do rival entra na história
    if (F.rixa) { try { if (globalThis.ARCOS && ARCOS.semearRixa) ARCOS.semearRixa(F.rixa); } catch (_) { /* sem arcos */ } }
    V.dinastia.pat18 = V.idade >= 18 ? patrimonio() : null;
    aplicarCarta(velho, f);
    checarMetas('vida', true);
  }

  // =====================================================================
  //  API
  // =====================================================================
  function info() {
    const F = fam();
    if (!F) return null;
    const notas = F.gens.map((x) => x.nota).filter((n) => typeof n === 'number');
    const casa = casaAtual();
    return {
      sobrenome: F.sobrenome, reputacao: F.rep, rotuloReputacao: rotuloRep(F.rep), variacao: V.morto ? F.ultDelta || 0 : null, motivos: V.morto ? (F.ultLinhas || []) : [],
      geracoes: V.geracao || 1, notaDinastia: notas.length ? Math.round(notas.reduce((a, n) => a + n, 0) / notas.length) : null,
      notaSoma: notas.reduce((a, n) => a + n, 0), vidasComNota: notas.length,
      casa: casa ? { nome: casa.nome, desde: F.casa ? F.casa.desde : null, geracoes: F.casa ? (V.geracao || 1) - F.casa.geracao + 1 : 1 } : F.casa && V.morto ? { nome: F.casa.nome, desde: F.casa.desde, geracoes: (V.geracao || 1) - F.casa.geracao + 1 } : null,
      metas: METAS.map((m) => { const feito = !!F.metas[m.id]; let pct = 0; try { pct = feito ? 1 : Math.max(0, Math.min(0.99, +m.pct(F) || 0)); } catch (_) { pct = 0; }
        return { id: m.id, icone: m.icone, nome: nomeMeta(m), desc: m.desc, feito, pct: Math.round(pct * 100), por: feito ? F.metas[m.id].nome : null, ano: feito ? F.metas[m.id].ano : null }; }),
      rixa: F.rixa ? { familia: F.rixa.familia, desde: F.rixa.desde, geracoes: F.rixa.geracoes || 1 } : null,
      geracoesLista: F.gens.map((x) => ({ geracao: x.geracao, nome: x.nome, nota: x.nota, letra: x.letra, titulo: x.titulo, ano: x.ano })),
    };
  }

  globalThis.DINASTIA = {
    info, cartaOpcoes, escolherCarta, cartaPendente,
    cartaRecebida: () => (V && V.dinastia && V.dinastia.carta ? { ...V.dinastia.carta } : null),
    marcarCasa: (i) => { const r = marcarCasa(i); save(); return r; },
    rotuloReputacao: rotuloRep, METAS: METAS.map((m) => ({ id: m.id, icone: m.icone, nome: m.nome, desc: m.desc })),
    _fam: fam,
  };
  globalThis.LENDAS = {
    // recordes prontos para exibir, na ordem do mural
    recordes: () => { const L = lendas(); return RECORDES.map((r) => { const x = L.recordes[r.id]; return { id: r.id, icone: r.icone, nome: r.nome.replace('Freguês(a)', 'Freguês'), ...(x ? { ...x, texto: r.fmt(x.valor, x) } : { valor: null, texto: '—' }) }; }); },
    vidasS: () => lendas().vidasS.slice(),
    novosRecordes: () => lendas().novos.slice(),
    stats: () => ({ ...lendas().stats }),
    reconstruir: reconstruirLendas,
  };

  MODULOS.push({
    id: 'dinastia',
    init() {
      // sem vida em andamento o migrar dos módulos não roda: o estado global nasce aqui
      if (!S.dinastia || typeof S.dinastia !== 'object') S.dinastia = {};
      if (!S.lendas) reconstruirLendas(); else lendas();
      const v0 = vender;
      vender = function (i) { const b = V && V.bens[i]; if (b && b.casaFamilia) return venderCasa(b); return v0.apply(this, arguments); };
    },
    migrar() {
      if (!S.dinastia || typeof S.dinastia !== 'object') S.dinastia = {};
      if (!S.lendas) reconstruirLendas(); else lendas();
      if (!V) return;
      V.dinastia = Object.assign(novoV(), V.dinastia || {});
      if (!V.dinastia.pico || typeof V.dinastia.pico !== 'object') V.dinastia.pico = { pat: 0, idade: 0 };
      if (!Array.isArray(V.dinastia.metasVida)) V.dinastia.metasVida = [];
    },
    nascer() { V.dinastia = novoV(); fam(); if (S.cartaPendente) S.cartaPendente = null; },
    herdar: aoHerdar,
    ano() {
      const d = V.dinastia;
      if (!d) return;
      const pat = patrimonio();
      if (pat > d.pico.pat) d.pico = { pat, idade: V.idade };
      if (V.idade === 18 && d.pat18 === null) d.pat18 = pat;
      checarMetas('vida', true);
      eventoSobrenome();
    },
    antesRetro,
    morrer() { try { aoMorrer(); } catch (e) { console.error('dinastia.morrer', e); } },
    bonusVaga() {
      if (!V || !V.dinastia) return 0;
      let b = fatorRep() * 0.08;
      if (V.dinastia.portaAte >= V.idade) b += 0.12;
      if (V.dinastia.carta && V.dinastia.carta.id === 'arrisque' && V.idade < 35) b += 0.04;
      return b;
    },
    bonusProva() { return V && V.dinastia ? fatorRep() * 0.04 : 0; },
  });
})();
