// =====================================================================
//  Módulo: origens desbloqueáveis (fase 3 · E9)
//  Cartas de origem para a tela "Nova vida". Cada uma muda dinheiro, atributos,
//  família e o começo da história, e oferece um sonho exclusivo (destino.js, s.so).
//  Estado: S.origens = { escolhida, desbloq: { id: ano }, novas: [ids] }.
//  A origem chega pelo app: nascer({ …, origem }) → V.origem; gancho 'nascer' aplica,
//  gancho 'nasceu' narra. Vida do Dia e herdeiros nascem sempre "Comum".
//  Desbloqueio pelos recordes de S.lendas (dinastia.js, que deve carregar antes).
// =====================================================================
'use strict';
(function () {
  const ga = (p, m, f) => (p && p.sexo === 'F' ? f : m);
  const gv = (m, f) => (V && V.sexo === 'F' ? f : m);
  const stats = () => (globalThis.LENDAS ? LENDAS.stats() : ((S.lendas && S.lendas.stats) || {}));
  const pai = () => V.pessoas.find((p) => p.tipo === 'pai');
  const mae = () => V.pessoas.find((p) => p.tipo === 'mae');
  const PAIS_IDIOMA = { es: 'da Bolívia', ja: 'do Japão', de: 'da Alemanha', fr: 'do Haiti', en: 'da Nigéria' };

  // efeitos[]: texto curto para a carta; aplicar(): muda o estado no nascimento; narrar(): diário
  const ORIGENS_DEF = [
    { id: 'comum', icone: '🍼', nome: 'Comum', desc: 'Uma família como tantas outras. O resto é com você.',
      efeitos: ['Sem bônus nem sustos', 'Todos os sonhos de sempre'], livre: true },
    { id: 'feirantes', icone: '🍍', nome: 'Filho(a) de feirantes', desc: 'Berço de caixote de laranja e despertador às 4h da manhã.',
      efeitos: ['+5 saúde, +5 karma, família unida', 'Trocados da banca na infância', 'Sonho: do caixote ao supermercado'],
      como: 'Viva até os 60 anos em alguma vida', teste: (s) => s.maxIdade >= 60,
      aplicar() { mod({ saude: 5, intel: -3 }); karma(5); [pai(), mae()].forEach((p) => p && (p.rel = clamp(p.rel + 10))); },
      narrar() { add(`🍍 Seus pais têm uma banca de frutas na feira de ${V.cidade}. Seu primeiro berço foi um caixote de laranja forrado com toalha.`, 'big'); },
      ano() { if (V.idade >= 8 && V.idade <= 15 && P(0.3)) { const x = R(2, 6) * 100; din(x); mod({ feliz: 1 }); add(`🍍 Você ajudou na banca no fim de semana e ganhou ${fmt(x)} gritando "olha a laranja!".`); } } },
    { id: 'interior', icone: '🌾', nome: 'Nasceu no interior', desc: 'Sítio, jabuticabeira e internet que só pega em cima do muro.',
      efeitos: ['+10 saúde, +5 felicidade, −4 inteligência', 'Um(a) amigo(a) de infância para a vida', 'Sonho: orgulho da cidade natal'],
      como: 'Tire nota B ou melhor numa vida', teste: (s) => s.maxNota >= 50,
      aplicar() {
        mod({ saude: 10, feliz: 5, intel: -4 });
        const a = novaPessoa('amigo', { idade: 0, rel: R(75, 90) });
        a.papel = ['Amigo de infância', 'Amiga de infância'];
      },
      narrar() { const a = V.pessoas.find((p) => p.papel && p.papel[0] === 'Amigo de infância'); add(`🌾 Você nasceu num sítio a duas horas de ${V.cidade}, onde a internet só pega em cima do pé de jabuticaba.${a ? ` No sítio vizinho nasceu, no mesmo mês, ${a.nome}.` : ''}`, 'big'); } },
    { id: 'gemeo', icone: '👯', nome: 'Gêmeo(a)', desc: 'Você chegou com companhia: alguém com a sua cara e o dobro da sua bagunça.',
      efeitos: ['Um(a) irmão(ã) gêmeo(a) com relação altíssima', '+4 felicidade', 'Sonho: unha e carne para sempre'],
      como: 'Tenha 3 filhos numa vida', teste: (s) => s.maxFilhos >= 3,
      aplicar() {
        const p = novaPessoa('irmao', { idade: 0, sobrenome: V.sobrenome, rel: R(82, 95) });
        p.gemeo = true; p.papel = ['Irmão gêmeo', 'Irmã gêmea'];
        mod({ feliz: 4 });
      },
      narrar() { const p = V.pessoas.find((x) => x.gemeo); if (p) add(`👯 ${ga(p, 'Seu irmão gêmeo', 'Sua irmã gêmea')}, ${p.nome}, nasceu ${R(3, 17)} minutos ${P(0.5) ? 'antes' : 'depois'} de você e nunca mais deixou você esquecer disso.`, 'big'); } },
    { id: 'artista', icone: '🎭', nome: 'Filho(a) de artista', desc: 'Cresceu em coxia de teatro, ouvindo aplauso e boleto atrasado.',
      efeitos: ['+8 aparência, +4 felicidade, um pouco de fama', 'Pequenas aparições na infância', 'Sonho: superar a fama dos pais'],
      como: 'Chegue a fama 50 numa vida', teste: (s) => s.maxFama >= 50,
      aplicar() { mod({ beleza: 8, feliz: 4 }); V.fama = clamp((V.fama || 0) + 3); },
      narrar() { const p = P(0.5) ? mae() : pai(); if (p) add(`🎭 ${p.tipo === 'mae' ? 'Sua mãe' : 'Seu pai'}, ${p.nome}, é ${pick(ga(p, ['cantor de bar com um hit nos anos 90', 'ator de novela das seis', 'palhaço de circo de lona'], ['cantora de bar com um hit nos anos 90', 'atriz de novela das seis', 'palhaça de circo de lona']))}. Você estreou no palco no colo, aos três meses.`, 'big'); },
      ano() { if (V.idade >= 6 && V.idade <= 16 && P(0.15)) { V.fama = clamp(V.fama + 1); add(`🎭 Você apareceu ${pick(['num comercial de iogurte', 'numa peça da escola com plateia lotada', 'no clipe de um amigo da família'])}.`); } } },
    { id: 'falido', icone: '🏚️', nome: 'Herdeiro(a) falido(a)', desc: 'Sobrenome de família tradicional, piano desafinado e dívidas no cartório.',
      efeitos: ['+6 inteligência, +4 aparência, −8 felicidade', 'Sobrenome manchado (reputação 40)', 'Sonho: reerguer o sobrenome'],
      como: 'Morra com R$ 1 milhão ou mais numa vida', teste: (s) => s.maxPat >= 1e6,
      aplicar() {
        mod({ intel: 6, beleza: 4, feliz: -8 });
        const p = pai() || mae(); if (p) p.rel = clamp(p.rel - 10);
        const F = globalThis.DINASTIA && DINASTIA._fam ? DINASTIA._fam() : null; if (F && (V.geracao || 1) === 1) F.rep = 40;
      },
      narrar() { add(`🏚️ Você nasceu numa mansão que foi a leilão quando você tinha dois anos. Sobraram o sobrenome ${V.sobrenome}, um piano desafinado e uma pilha de cartas do banco.`, 'big'); } },
    { id: 'imigrante', icone: '🌉', nome: 'Filho(a) de imigrantes', desc: 'Em casa se fala outra língua, se come outra comida e se trabalha em dobro.',
      efeitos: ['Começa com 45% num segundo idioma', '+3 inteligência, +5 karma, −4 felicidade', 'Sonho: uma ponte entre dois mundos'],
      como: 'Tire nota A ou S numa vida', teste: (s) => s.maxNota >= 60,
      aplicar() {
        const k = pick(Object.keys(PAIS_IDIOMA));
        if (V.local && V.local.idiomas) V.local.idiomas[k] = Math.max(V.local.idiomas[k] || 0, 45);
        V.origemDe = k;
        mod({ intel: 3, feliz: -4 }); karma(5);
      },
      narrar() { add(`🌉 Seus pais chegaram ${PAIS_IDIOMA[V.origemDe] || 'de longe'} com duas malas, uma receita de família e muita coragem. Em casa, ninguém fala português no jantar.`, 'big'); } },
    { id: 'cacula', icone: '📣', nome: 'Caçula de uma família enorme', desc: 'Roupa herdada, bicicleta herdada, apelido herdado. Atenção? Disputada.',
      efeitos: ['4 a 6 irmãos mais velhos', '+4 felicidade, −2 inteligência', 'Sonho: ser notado(a) na multidão'],
      como: 'Chegue à 3ª geração de uma família', teste: (s) => s.maxGeracao >= 3,
      aplicar() {
        const alvo = R(4, 6);
        let n = vivos('irmao').length;
        while (n < alvo) { novaPessoa('irmao', { idade: R(2, 17), sobrenome: V.sobrenome, rel: R(50, 85) }); n++; }
        const m = mae(), p = pai();
        if (m && m.idade < 34) m.idade = R(34, 42);
        if (p && m && p.idade < m.idade) p.idade = m.idade + R(0, 5);
        mod({ feliz: 4, intel: -2 });
      },
      narrar() { add(`📣 Você é ${gv('o caçula', 'a caçula')} de ${vivos('irmao').length + 1}. Herdou o berço, a bicicleta e até o apelido de alguém.`, 'big'); } },
  ];
  const defDe = (id) => ORIGENS_DEF.find((o) => o.id === id);

  function estado() {
    if (!S.origens || typeof S.origens !== 'object') S.origens = {};
    const E = S.origens;   // completa no lugar: quem já tem a referência continua válido
    if (E.escolhida === undefined) E.escolhida = 'comum';
    if (!S.origens.desbloq || typeof S.origens.desbloq !== 'object') S.origens.desbloq = { comum: 0 };
    if (!Array.isArray(S.origens.novas)) S.origens.novas = [];
    if (!defDe(S.origens.escolhida)) S.origens.escolhida = 'comum';
    return S.origens;
  }
  const liberada = (o) => !!(o.livre || estado().desbloq[o.id] !== undefined);
  // Modo Deus (deus.js): com DEUS.nascerConfig.ativo + origemLivre, origens bloqueadas podem ser escolhidas
  const deusLivre = () => !!(globalThis.DEUS && DEUS.nascerConfig && DEUS.nascerConfig.ativo && DEUS.nascerConfig.origemLivre);

  // confere desbloqueios novos (depois de cada morte e ao carregar saves antigos)
  function conferir(silencioso) {
    const E = estado(), s = stats(), novas = [];
    for (const o of ORIGENS_DEF) {
      if (liberada(o) || !o.teste) continue;
      let ok = false;
      try { ok = !!o.teste(s); } catch (_) { ok = false; }
      if (ok) { E.desbloq[o.id] = V ? V.anoNasc + V.idade : 0; novas.push(o.id); }   // anoAtual ainda não existe no migrar do carregamento
    }
    if (novas.length && !silencioso) {
      E.novas.push(...novas);
      if (V) add(`🔓 Nova origem desbloqueada: ${novas.map((id) => `${defDe(id).icone} ${nomeO(defDe(id))}`).join(', ')}. Escolha na tela de nova vida.`, 'good');
    }
    return novas;
  }
  const nomeO = (o) => o.nome;

  function lista() {
    return ORIGENS_DEF.map((o) => {
      const sonho = globalThis.DESTINO && DESTINO.sonhoDaOrigem ? DESTINO.sonhoDaOrigem(o.id) : null;
      return { id: o.id, icone: o.icone, nome: o.nome, desc: o.desc, efeitos: o.efeitos.slice(), bloqueada: !liberada(o), comoDesbloquear: o.como || '',
        sonho: sonho ? `${sonho.icone} ${sonho.nome}` : null, nova: estado().novas.includes(o.id) };
    });
  }
  function escolher(id) {
    const E = estado(), o = defDe(id || 'comum');
    if (!o || (!liberada(o) && !deusLivre())) return false;
    E.escolhida = o.id;
    E.novas = E.novas.filter((x) => x !== o.id);
    try { save(); } catch (_) { /* antes do primeiro save */ }
    return true;
  }

  const ORIGENS = { lista, escolher, conferir: () => conferir(false), visto: () => { estado().novas = []; }, DEFS: ORIGENS_DEF.map((o) => ({ id: o.id, nome: o.nome })) };
  Object.defineProperty(ORIGENS, 'escolhida', { get: () => estado().escolhida, enumerable: true });
  globalThis.ORIGENS = ORIGENS;

  const daVida = () => (V && V.origem && V.origem !== 'comum' ? defDe(V.origem) : null);

  MODULOS.push({
    id: 'origens',
    init() { estado(); conferir(true); },   // vale também quando ainda não há vida (o migrar dos módulos só roda com V)
    migrar() { estado(); conferir(true); },
    nascer(opts) {
      const id = (opts && opts.origem) || 'comum';
      const o = defDe(id);
      // origem bloqueada ou desconhecida vira Comum (e a Vida do Dia nunca passa origem)
      if (!o || (!liberada(o) && !deusLivre()) || V.diaria) { V.origem = 'comum'; return; }
      V.origem = o.id;
      if (o.aplicar) { try { o.aplicar(); } catch (e) { console.error('origens.aplicar', o.id, e); } }
    },
    nasceu() { const o = daVida(); if (o && o.narrar) { try { o.narrar(); } catch (e) { console.error('origens.narrar', e); } } },
    ano() { const o = daVida(); if (o && o.ano) { try { o.ano(); } catch (e) { console.error('origens.ano', e); } } },
    morrer() { if (V && V.deus) return; try { conferir(false); } catch (e) { console.error('origens.morrer', e); } },
  });
})();
