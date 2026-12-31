// =====================================================================
//  Módulo: Modo Deus (sandbox / trapaça)
//  O jogador manipula a própria vida: atributos, dinheiro, saúde, pessoas,
//  traços, carreira, sonho, eventos e o tempo. Expõe globalThis.DEUS
//  (a interface fica em deus-ui.js, do front). Cada ação devolve uma
//  string curta de feedback e nunca deixa o estado quebrado.
//
//  Estado na vida:
//    V.deus    = true para sempre nesta vida assim que o modo é ligado (ou nasceu com ele)
//    V.deusOn  = false quando os poderes foram desligados (a vida continua marcada)
//    V.imortal = true: não morre por idade, saúde ou acidente até TETO_IMORTAL anos
//  Consequências (vidas com V.deus não contam): app.js (conquistas globais, cemitério ganha
//  deus: true), dinastia.js (recordes, vidas S, metas e reputação), origens.js (desbloqueios),
//  jogo.js (desafios/selos), vidadodia.js (melhor/último do dia; e aqui: ligar() recusa na Vida do Dia).
//  Herdeiro de uma vida Deus continua marcado (a herança veio da trapaça).
//  Nascimento personalizado: DEUS.nascerConfig (objeto mutável), aplicado no gancho 'nascer'
//  (nunca na Vida do Dia). Carregar depois de vidadodia.js/origens.js/destino.js.
// =====================================================================
'use strict';
(function () {
  const TETO_IMORTAL = 150;    // nem os deuses aguentam mais que isso
  const MAX_TRACOS = 5;
  const MAX_DINHEIRO = 1e12;
  const MAX_PULO = 20;
  const STATS_OK = ['feliz', 'saude', 'intel', 'beleza'];
  const NOMES_STAT = { feliz: 'Felicidade', saude: 'Saúde', intel: 'Inteligência', beleza: 'Aparência' };
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const num = (x) => (typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN);
  const finito = (x) => Number.isFinite(num(x));
  const cap1 = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

  // ---------- nascimento personalizado (a tela Nova vida mexe direto neste objeto)
  const NASCER_PADRAO = () => ({ ativo: false, st: { feliz: null, saude: null, intel: null, beleza: null }, dinheiro: null, origemLivre: false });
  const nascerConfig = NASCER_PADRAO();
  function resetNascer() {
    const b = NASCER_PADRAO();
    nascerConfig.ativo = b.ativo; nascerConfig.dinheiro = b.dinheiro; nascerConfig.origemLivre = b.origemLivre;
    nascerConfig.st = b.st;
    return '🔄 Nascimento personalizado desfeito. A próxima vida vem do jeito que o destino quiser.';
  }

  // ---------- estado
  const ativo = () => !!(V && V.deus === true);
  const poderes = () => !!(V && V.deus === true && V.deusOn !== false);
  const vidaDoDia = () => !!(V && V.diaria);
  // devolve texto de erro (ou '') para ações que exigem vida em andamento com poderes
  function bloqueio() {
    if (!V) return 'Não há vida em andamento.';
    if (V.morto) return 'Essa vida já acabou. Nem os céus desfazem um enterro.';
    if (!ativo()) return 'O Modo Deus não está ligado nesta vida.';
    if (V.deusOn === false) return 'Os poderes estão desligados. Ligue o Modo Deus de novo.';
    return '';
  }
  function salvar() {
    try { save(); } catch (e) { console.error('deus.save', e); }
    try { render(); } catch (e) { console.error('deus.render', e); }
  }
  // embrulha cada ação: valida, captura exceções e salva
  function acaoDeus(fn, opts = {}) {
    return function () {
      const b = opts.semPoder ? '' : bloqueio();
      if (b) return b;
      let r;
      try { r = fn.apply(null, arguments); } catch (e) { console.error('deus', e); return `⚠️ Os céus tropeçaram: ${e && e.message ? e.message : e}`; }
      if (!opts.semSalvar) salvar();
      return typeof r === 'string' ? r : '';
    };
  }
  // fotografia do estado para desfazer um evento que explodiu no meio
  function foto() { return { v: JSON.stringify(V), n: fila.length }; }
  function restaurar(f) {
    const velho = JSON.parse(f.v);
    for (const k of Object.keys(V)) delete V[k];
    Object.assign(V, velho);   // mantém a mesma referência de V
    fila.length = Math.min(fila.length, f.n);
  }

  // ---------- ligar / desligar
  function ligar() {
    if (!V) return 'Não há vida em andamento.';
    if (V.morto) return 'Essa vida já acabou.';
    if (vidaDoDia()) return '🌅 Na Vida do Dia todo mundo joga com as mesmas cartas. O Modo Deus fica de fora.';
    if (ativo() && V.deusOn !== false) return '✨ O Modo Deus já está ligado.';
    const primeira = !ativo();
    V.deus = true; V.deusOn = true;
    if (primeira) add('✨ Você ativou o Modo Deus.', 'big');
    else add('✨ Os poderes do Modo Deus voltaram.');
    salvar();
    return primeira ? '✨ Modo Deus ligado. Os céus ouviram você. (Esta vida não conta mais para recordes, selos e conquistas.)' : '✨ Poderes de volta. Os céus estavam só no intervalo.';
  }
  function desligar() {
    if (!V) return 'Não há vida em andamento.';
    if (!ativo()) return 'O Modo Deus nem estava ligado.';
    if (V.deusOn === false) return 'Os poderes já estão desligados.';
    V.deusOn = false;
    add('🌥️ Você desligou os poderes do Modo Deus. A vida segue marcada, mas agora no braço.');
    salvar();
    return '🌥️ Poderes desligados. Esta vida continua fora dos recordes.';
  }

  // ---------- atributos
  const setStat = acaoDeus((chave, valor) => {
    if (!STATS_OK.includes(chave)) return `Atributo desconhecido: use ${STATS_OK.join(', ')}.`;
    if (!finito(valor)) return 'Valor inválido: use um número de 0 a 100.';
    let v = clamp(num(valor));
    if (chave === 'saude' && V.imortal && v < 1) v = 1;
    V.st[chave] = v;
    return `${NOMES_STAT[chave]} agora é ${v}. Os céus ouviram você.`;
  });
  const setKarma = acaoDeus((valor) => {
    if (!finito(valor)) return 'Valor inválido: use um número de 0 a 100.';
    V.karma = clamp(num(valor));
    return V.karma >= 80 ? `😇 Karma em ${V.karma}. Até os pombos desviam de você.` : V.karma <= 20 ? `😈 Karma em ${V.karma}. Cuidado com escadas.` : `☯️ Karma em ${V.karma}.`;
  });
  const setFama = acaoDeus((valor) => {
    if (!finito(valor)) return 'Valor inválido: use um número de 0 a 100.';
    V.fama = clamp(num(valor));
    return `🌟 Fama em ${V.fama}.${V.fama >= 80 ? ' Óculos escuros no mercado a partir de agora.' : ''}`;
  });

  // ---------- dinheiro
  const limDin = (x) => Math.round(Math.max(-MAX_DINHEIRO, Math.min(MAX_DINHEIRO, x)));
  const setDinheiro = acaoDeus((valor) => {
    if (!finito(valor)) return 'Valor inválido.';
    V.dinheiro = limDin(num(valor));
    return `💰 Saldo agora: ${fmt(V.dinheiro)}. O gerente do banco desmaiou.`;
  });
  const addDinheiro = acaoDeus((valor) => {
    if (!finito(valor) || num(valor) === 0) return 'Valor inválido.';
    const antes = V.dinheiro;
    V.dinheiro = limDin(V.dinheiro + num(valor));
    const d = V.dinheiro - antes;
    return d >= 0 ? `💸 Caiu do céu: +${fmt(d)}. Saldo: ${fmt(V.dinheiro)}.` : `🕳️ Sumiram ${fmt(-d)}. Saldo: ${fmt(V.dinheiro)}.`;
  });
  const quitarDividas = acaoDeus(() => {
    const f = V.fin;
    let n = 0, total = 0;
    if (f) {
      for (const d of f.divs || []) { n++; total += Math.max(0, d.saldo || 0); }
      f.divs = [];   // bens financiados continuam seus (o vínculo uid só servia para a retomada)
      if (f.cartao) { total += Math.max(0, f.cartao.fatura || 0); if (f.cartao.fatura > 0) n++; f.cartao.fatura = 0; f.cartao.bloqueado = false; }
      if (f.sujo) n++;
      f.sujo = 0;
      if (V.idade >= 18) f.score = Math.max(f.score || 0, 700);
    }
    if (V.dinheiro < 0) { total += -V.dinheiro; n++; V.dinheiro = 0; }
    return n ? `🧾 Dívidas perdoadas (${fmt(total)}). Seu nome está limpinho como roupa de anúncio.` : 'Você não devia nada a ninguém. Os céus conferiram duas vezes.';
  });

  // ---------- saúde
  const curarTudo = acaoDeus(() => {
    const nd = V.doencas.length;
    V.doencas = [];
    let nv = 0;
    if (V.pers) {
      nv = Object.values(V.pers.vicios || {}).filter(Boolean).length + Object.keys(V.pers.remissao || {}).length;
      V.pers.vicios = {}; V.pers.remissao = {};   // remissão = abstinência com risco de recaída
    }
    if (!nd && !nv) return 'Você já estava tinindo. Os céus mandaram um copo d\'água mesmo assim.';
    return `🩺 Milagre! ${nd ? `${nd} ${nd === 1 ? 'doença curada' : 'doenças curadas'}` : ''}${nd && nv ? ' e ' : ''}${nv ? `${nv} ${nv === 1 ? 'vício apagado' : 'vícios apagados'}` : ''}.`;
  });
  const imortal = acaoDeus((on) => {
    const v = on === undefined ? !V.imortal : !!on;
    V.imortal = v;
    if (v && V.st.saude < 1) V.st.saude = 1;
    return v ? `♾️ Imortalidade ativada: nada de morrer até os ${TETO_IMORTAL}. Vampiros morrem de inveja.` : '⏳ Você voltou a ser mortal. Use protetor solar.';
  });

  // ---------- pessoas
  const pessoaPorId = (id) => V.pessoas.find((p) => p.id === num(id));
  const podeReviver = (p) => !!p && !p.vivo && (p.tipo === 'pet' ? p.idade < 20 : p.idade < 110);
  function pessoas() {
    if (!V) return [];
    return V.pessoas.map((p) => ({ id: p.id, nome: nomeCompleto(p), tipo: p.tipo, rotulo: rotulo(p), idade: p.idade, vivo: !!p.vivo, rel: p.rel, podeReviver: podeReviver(p) }));
  }
  const setRel = acaoDeus((pid, valor) => {
    const p = pessoaPorId(pid);
    if (!p) return 'Pessoa não encontrada.';
    if (!p.vivo) return `${p.nome} já faleceu. Tente reviver primeiro.`;
    if (!finito(valor)) return 'Valor inválido: use um número de 0 a 100.';
    p.rel = clamp(num(valor));
    return p.rel >= 80 ? `💞 ${p.nome} agora te adora (${p.rel}%).` : p.rel <= 20 ? `🧊 ${p.nome} agora mal te cumprimenta (${p.rel}%).` : `🤝 Relação com ${p.nome}: ${p.rel}%.`;
  });
  // Regra: qualquer pessoa morta pode voltar se tiver menos de 110 anos (pets: menos de 20), inclusive pais.
  // Cônjuge/namorado(a) só volta se você não estiver com outra pessoa.
  const reviver = acaoDeus((pid) => {
    const p = pessoaPorId(pid);
    if (!p) return 'Pessoa não encontrada.';
    if (p.vivo) return `${p.nome} está vivinho(a) da silva.`.replace('vivinho(a)', p.sexo === 'F' ? 'vivinha' : 'vivinho');
    if (!podeReviver(p)) return `${p.nome} já descansou tempo demais (${p.idade} anos). Melhor deixar em paz.`;
    if ((p.tipo === 'conjuge' || p.tipo === 'parceiro') && parceiro()) return `Você já está com ${parceiro().nome}. Ressuscitar ${p.nome} agora daria um climão.`;
    p.vivo = true;
    p.rel = Math.max(p.rel || 0, 60);
    if (p.tipo !== 'pet' && V.st) V.st.feliz = clamp(V.st.feliz + 10);
    add(`✨ ${p.nome} voltou à vida. O velório virou festa surpresa.`, 'good');
    return `✨ ${p.nome} voltou! Ninguém sabe explicar, e ninguém quer.`;
  });
  const novoParceiro = acaoDeus(() => {
    if (V.idade < 18) return 'Os céus só arrumam par para maiores de 18.';
    const pa = parceiro();
    if (pa) return `Você já está com ${pa.nome}. Um de cada vez.`;
    const sexo = V.sexo === 'F' ? (P(0.85) ? 'M' : 'F') : (P(0.85) ? 'F' : 'M');
    const p = novaPessoa('parceiro', { sexo, idade: Math.max(18, V.idade + R(-4, 4)), rel: R(80, 95) });
    add(`💘 Do nada, ${p.nome} apareceu na sua vida. Parece coisa do destino (e é).`, 'good');
    return `💘 ${p.nome}, ${p.idade} anos, agora namora você.`;
  });
  const novoFilho = acaoDeus(() => {
    const pa = parceiro();
    if (!pa) return 'Para ter um filho(a) você precisa de um(a) parceiro(a). Os céus são tradicionais nisso.';
    if (V.idade < 18) return 'Calma: filhos só depois dos 18.';
    const sexo = P(0.5) ? 'M' : 'F';
    const f = novaPessoa('filho', { sexo, idade: 0, sobrenome: V.sobrenome, rel: R(85, 100) });
    pa.rel = clamp(pa.rel + 8);
    V.st.feliz = clamp(V.st.feliz + 10);
    add(`👶 Nasceu ${sexo === 'M' ? 'seu filho' : 'sua filha'}: ${f.nome}! A cegonha veio de jatinho.`, 'good');
    return `👶 Nasceu ${f.nome}!`;
  });
  const novoAmigo = acaoDeus(() => {
    const a = novaPessoa('amigo', { idadeBase: Math.max(5, V.idade), rel: R(72, 90) });
    add(`🤝 Você conheceu ${a.nome} e parece que se conhecem há anos.`, 'good');
    return `🤝 ${a.nome} virou ${a.sexo === 'F' ? 'sua amiga' : 'seu amigo'}.`;
  });

  // ---------- personalidade
  const PERS = () => globalThis.__pers || null;
  const compat = (lista, id) => {
    const P0 = PERS();
    if (P0 && P0.compativel) return P0.compativel(lista, id);
    return !lista.includes(id);
  };
  const opostoDe = (lista, id) => {
    const P0 = PERS();
    const par = P0 && P0.OPOSTOS ? P0.OPOSTOS.find(([a, b]) => (a === id && lista.includes(b)) || (b === id && lista.includes(a))) : null;
    return par ? (par[0] === id ? par[1] : par[0]) : null;
  };
  function tracos() {
    const P0 = PERS();
    if (!P0 || !V || !V.pers) return [];
    const lista = V.pers.tracos || [];
    return P0.TRACOS.map((t) => {
      const tem = lista.includes(t.id), op = tem ? null : opostoDe(lista, t.id);
      return { id: t.id, icone: t.icone, nome: t.nome, desc: t.desc, tem, conflito: op, podeAdicionar: !tem && !op && lista.length < MAX_TRACOS, podeRemover: tem && lista.length > 1 };
    });
  }
  const alternarTraco = acaoDeus((id) => {
    const P0 = PERS();
    if (!P0 || !V.pers) return 'Os traços de personalidade não estão disponíveis.';
    const t = P0.TRACOS.find((x) => x.id === id);
    if (!t) return 'Traço desconhecido.';
    const lista = V.pers.tracos;
    if (lista.includes(id)) {
      if (lista.length <= 1) return 'Ninguém vive sem nenhum traço. Escolha outro antes de tirar este.';
      V.pers.tracos = lista.filter((x) => x !== id);
      return `${t.icone} Você deixou de ser ${t.nome.toLowerCase()}.`;
    }
    if (lista.length >= MAX_TRACOS) return `Personalidade lotada: no máximo ${MAX_TRACOS} traços.`;
    if (!compat(lista, id)) { const op = P0.TRACOS.find((x) => x.id === opostoDe(lista, id)); return `${t.nome} briga com ${op ? op.nome.toLowerCase() : 'um traço seu'}. Tire o outro antes.`; }
    lista.push(id);
    return `${t.icone} Agora você é ${t.nome.toLowerCase()}.`;
  });

  // ---------- carreira e educação
  const ehConcurso = (e) => CONCURSOS.includes(e);
  function empregos() {
    const m = (e, fonte) => ({ id: e.id, nome: e.nome, icone: e.icone || '', fonte, topo: !!(e.indicacao || e.merito !== undefined),
      atual: !!(V && V.trab && V.trab.id === e.id), nivelAtual: V && V.trab && V.trab.id === e.id ? V.trab.nivel : null,
      cargos: (e.cargos || []).map(([nome, salario], nivel) => ({ nivel, nome, salario })) });
    return [...EMPREGOS.map((e) => m(e, 'emprego')), ...CONCURSOS.map((e) => m(e, 'concurso'))];
  }
  const setEmprego = acaoDeus((id, nivel) => {
    const e = empregoPorId(id);
    if (!e || !Array.isArray(e.cargos) || !e.cargos.length) return 'Emprego desconhecido.';
    if (V.idade < 14) return 'Nem os céus assinam carteira de criança.';
    const n = Math.max(0, Math.min(e.cargos.length - 1, Math.floor(finito(nivel) ? num(nivel) : 0)));
    let [cargo, sal] = e.cargos[n];
    if (e.id === 'stf') cargo = n === 0 ? g('Ministro do Supremo', 'Ministra do Supremo') : g('Presidente do Supremo', 'Presidenta do Supremo');
    const pub = ehConcurso(e);
    V.trab = { id: e.id, cargo, nivel: n, salario: sal, anos: 0, anosCargo: 0, desemp: 60, ...(pub ? { publico: true } : {}) };
    if (!pub) criarChefe(V.trab);
    else if (V.concurso) V.concurso.espera = null;
    V.aposentado = false;
    if (typeof notarExp === 'function') notarExp(V.trab, false);
    return `💼 Pronto: você é ${cargo} em ${e.nome} (${fmt(sal)}/ano). Ninguém pediu currículo.`;
  });
  const demitir = acaoDeus(() => {
    if (!V.trab) return 'Você não tem emprego para largar.';
    const c = V.trab.cargo;
    V.trab = null;
    add(`🚪 Você saiu do cargo de ${c}. Um raio caiu, simbolicamente, na sua mesa.`);
    return `🚪 Você não é mais ${c}.`;
  });
  const formar = acaoDeus((cursoId) => {
    const c = cursoPorId(cursoId);
    if (!c) return 'Curso desconhecido.';
    if (V.idade < 16) return 'Diploma antes dos 16 assusta até a reitoria celestial.';
    if (V.edu.cursos.includes(c.id)) return `Você já é formado(a) em ${c.nome}.`.replace('formado(a)', g('formado', 'formada'));
    V.edu.cursos.push(c.id);
    V.edu.form = Math.max(V.edu.form, 3);
    if (V.edu.facul && V.edu.facul.curso === c.id) V.edu.facul = null;
    if (['fund', 'medio', 'eja'].includes(V.escola)) V.escola = null;
    add(`🎓 Você se formou em ${c.nome}! O diploma chegou pelo correio, com cheirinho de incenso.`, 'good');
    return `🎓 Formado(a) em ${c.nome}.`.replace('Formado(a)', g('Formado', 'Formada'));
  });
  const formarEnsinoMedio = acaoDeus(() => {
    if (V.edu.form >= 2) return 'Você já tem o ensino médio.';
    if (V.idade < 14) return 'Ensino médio antes dos 14? Calma, prodígio.';
    V.edu.form = 2;
    if (['fund', 'medio', 'eja'].includes(V.escola)) V.escola = null;
    add('🎓 Você concluiu o ensino médio de uma vez só. A professora de química chorou.', 'good');
    return '🎓 Ensino médio concluído.';
  });
  const tirarCNH = acaoDeus((cat) => {
    const k = String(cat || 'B').toUpperCase();
    if (!['A', 'B', 'AB'].includes(k)) return 'Categoria inválida: use A, B ou AB.';
    if (V.idade < 18) return 'Só aos 18. Até os céus respeitam o Detran.';
    V.hab = Object.assign({ A: false, B: false, pontos: 0, susp: 0, recicl: false, matric: null }, V.hab || {});
    if (k.includes('A')) V.hab.A = true;
    if (k.includes('B')) V.hab.B = true;
    V.hab.pontos = 0; V.hab.susp = 0; V.hab.recicl = false; V.hab.matric = null;
    if (typeof syncCnh === 'function') syncCnh(); else V.cnh = true;
    return `🚗 CNH categoria ${k} na mão, sem baliza e sem prova.`;
  });

  // ---------- destino
  function sonhos() {
    if (!globalThis.DESTINO || !DESTINO.SONHOS) return [];
    const atual = V && V.destino ? V.destino.sonho : null;
    return DESTINO.SONHOS.map((s) => ({ id: s.id, icone: s.icone, nome: s.nome, frase: s.frase, origem: s.so || null, atual: s.id === atual }));
  }
  const setSonho = acaoDeus((id) => {
    if (!globalThis.DESTINO || !DESTINO.escolherSonho) return 'Os sonhos não estão disponíveis.';
    if (!V.destino) return 'Esta vida ainda não tem destino.';
    if (V.destino.sonho === id) return 'Esse já é o seu sonho.';
    const r = DESTINO.escolherSonho(id);
    return r ? `✨ ${r}` : 'Sonho desconhecido.';
  });
  const completarMarco = acaoDeus(() => {
    if (!globalThis.DESTINO || !DESTINO.forcarMarco) return 'Os sonhos não estão disponíveis.';
    if (!V.destino || !V.destino.sonho) return 'Você ainda não tem um sonho. Escolha um primeiro.';
    const m = DESTINO.forcarMarco();
    if (!m) return 'Seu sonho já está todo realizado. Sonhe outro!';
    return m.ultimo ? `🌟 Sonho realizado (${m.nome})! Os céus aplaudiram de pé.` : `✨ Marco cumprido: ${m.nome}.`;
  });

  // ---------- eventos
  const NOMES_ENCRUZ = { estrada: 'Fazer as malas?', proposta: 'Duas propostas na mesma semana', amorLonge: 'O amor vai embora?', exterior: 'Transferência internacional',
    recomeco: 'Recomeçar', cuidar: 'Alguém precisa de você', legado: 'O futuro do negócio', litoral: 'Cidade grande ou vida simples?', partilha: 'O que fazer com o que juntou?' };
  const nomeCache = new Map();
  function nomeEvento(e) {
    if (nomeCache.has(e)) return nomeCache.get(e);
    let n = '';
    const m = String(e.run).match(/titulo:\s*[`'"]([^`'"]+)[`'"]/);
    if (m && !/\$\{/.test(m[1])) n = m[1].replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '').trim();
    if (!n) n = cap1(String(e.id).replace(/_/g, ' ').replace(/([a-z])([A-Z0-9])/g, '$1 $2').toLowerCase());
    nomeCache.set(e, n);
    return n;
  }
  const tenta = (f) => { try { return !!f(); } catch (_) { return false; } };
  function eventos() {
    const out = [];
    const vivo = !!(V && !V.morto);
    for (const e of EVENTOS) {
      if (!e || !e.id || out.some((x) => x.fonte === 'evento' && x.id === e.id)) continue;
      const disp = vivo && V.idade >= e.min && V.idade <= e.max && (!e.once || !V.feitos.includes(e.id)) && (!e.cond || tenta(() => e.cond(V)));
      out.push({ id: e.id, nome: nomeEvento(e), fonte: 'evento', disponivel: disp });
    }
    if (globalThis.ENCRUZ && Array.isArray(ENCRUZ.DEFS)) {
      const E = V && V.encruz;
      for (const d of ENCRUZ.DEFS) {
        const feita = !!(E && (E.feitas.some((x) => x.id === d.id) || (E.abertas || []).includes(d.id)));
        out.push({ id: d.id, nome: NOMES_ENCRUZ[d.id] || cap1(d.id), fonte: 'encruzilhada', feita,
          disponivel: vivo && !feita && V.idade >= d.de && V.idade <= d.ate && tenta(() => d.pode()) });
      }
    }
    if (globalThis.ARCOS && typeof ARCOS.defs === 'function') {
      for (const d of ARCOS.defs()) out.push({ id: d.id, nome: d.nome, icone: d.icone, fonte: 'arco', disponivel: vivo && !!(ARCOS.podeIniciar && ARCOS.podeIniciar(d.id)) });
    }
    return out;
  }
  const abrirFila = () => { if (!modalAberto && fila.length) proximoModal(); };
  const disparar = acaoDeus((id, fonte) => {
    const src = fonte || 'evento';
    if (src === 'evento') {
      const e = EVENTOS.find((x) => x && x.id === id);
      if (!e) return 'Evento desconhecido.';
      const f = foto();
      let r;
      try { r = e.run(V); } catch (err) {
        restaurar(f);
        return `⚠️ "${nomeEvento(e)}" não cabe na sua vida agora (${err && err.message ? err.message : 'erro'}). Nada mudou.`;
      }
      if (e.once && !V.feitos.includes(e.id)) V.feitos.push(e.id);
      if (typeof r === 'string' && r) { add(r); salvar(); return `⚡ ${r}`; }
      if (r && typeof r === 'object') { salvar(); modal(r); return `⚡ ${nomeEvento(e)}: os céus mandaram uma escolha.`; }
      salvar(); abrirFila();
      return `⚡ ${nomeEvento(e)} aconteceu.`;
    }
    if (src === 'encruzilhada') {
      if (!globalThis.ENCRUZ || !ENCRUZ.abrir) return 'Encruzilhadas não estão disponíveis.';
      const d = (ENCRUZ.DEFS || []).find((x) => x.id === id);
      if (!d) return 'Encruzilhada desconhecida.';
      const E = V.encruz;
      if (E && (E.feitas.some((x) => x.id === id) || (E.abertas || []).includes(id))) return 'Essa encruzilhada já apareceu nesta vida. Não tem volta.';
      const f = foto();
      let ok;
      try { ok = ENCRUZ.abrir(id); } catch (err) { restaurar(f); return `⚠️ "${NOMES_ENCRUZ[id] || id}" não cabe na sua vida agora. Nada mudou.`; }
      if (!ok) return 'Essa encruzilhada não tem como acontecer agora.';
      salvar(); abrirFila();
      return `🔀 Encruzilhada aberta: ${NOMES_ENCRUZ[id] || id}`;
    }
    if (src === 'arco') {
      if (!globalThis.ARCOS || !ARCOS.iniciar) return 'Arcos não estão disponíveis.';
      const f = foto();
      let r;
      try { r = ARCOS.iniciar(id); } catch (err) { restaurar(f); return '⚠️ Essa história não cabe na sua vida agora. Nada mudou.'; }
      if (r) return r;
      salvar(); abrirFila();
      return '📖 Uma nova história começou.';
    }
    return 'Fonte inválida: use evento, encruzilhada ou arco.';
  }, { semSalvar: true });

  // ---------- tempo
  const pularAnos = acaoDeus((n) => {
    if (!finito(n)) return `Quantos anos? De 1 a ${MAX_PULO}.`;
    const alvo = Math.floor(num(n));
    if (alvo < 1 || alvo > MAX_PULO) return `Só dá para pular de 1 a ${MAX_PULO} anos por vez.`;
    if (modalAberto || fila.length) return 'Resolva a decisão na tela antes de pular o tempo.';
    let k = 0;
    while (k < alvo) {
      if (!V || V.morto || modalAberto || fila.length) break;
      const antes = V.idade;
      envelhecer();
      if (V.idade === antes) break;   // nada passou (modal aberto)
      k++;
      if (V.morto || modalAberto || fila.length) break;
    }
    DEUS.ultimoPulo = k;
    const motivo = V.morto ? ' e a vida acabou' : (modalAberto || fila.length) && k < alvo ? '; parou numa decisão' : '';
    return `⏩ ${k} ${k === 1 ? 'ano passou' : 'anos passaram'}${motivo}. Agora você tem ${V.idade}.`;
  }, { semSalvar: true });

  // ---------- informações para o front
  function info() {
    return { ativo: ativo(), poderes: poderes(), imortal: !!(V && V.imortal), bloqueadoVidaDoDia: vidaDoDia(), teto: TETO_IMORTAL, maxTracos: MAX_TRACOS, maxPulo: MAX_PULO };
  }

  // ---------- nascimento personalizado (gancho 'nascer')
  function aplicarNascer() {
    const c = nascerConfig;
    if (!c || !c.ativo) return false;
    if (globalThis.VIDADODIA && typeof VIDADODIA.comecando === 'function' && VIDADODIA.comecando()) return false;   // Vida do Dia: nunca
    const st = c.st || {};
    for (const k of STATS_OK) if (st[k] !== null && st[k] !== undefined && finito(st[k])) V.st[k] = clamp(num(st[k]));
    if (c.dinheiro !== null && c.dinheiro !== undefined && finito(c.dinheiro)) V.dinheiro = limDin(num(c.dinheiro));
    V.deus = true; V.deusOn = true;
    return true;
  }

  globalThis.DEUS = {
    ativo, poderes, ligar, desligar, info,
    setStat, setKarma, setFama,
    setDinheiro, addDinheiro, quitarDividas,
    curarTudo, imortal,
    pessoas, setRel, reviver, novoParceiro, novoFilho, novoAmigo,
    tracos, alternarTraco,
    empregos, setEmprego, demitir, formar, formarEnsinoMedio, tirarCNH,
    sonhos, setSonho, completarMarco,
    eventos, disparar,
    pularAnos, ultimoPulo: 0,
    nascerConfig, resetNascer,
    TETO_IMORTAL,
  };

  let nasceuDeus = false;
  MODULOS.push({
    id: 'deus',
    init() {
      // imortal: morrer() vira um "hoje não" (vale para qualquer causa: idade, saúde, rebelião...)
      const m0 = morrer;
      morrer = function (causa) {
        if (V && !V.morto && poderes() && V.imortal && V.idade < TETO_IMORTAL) {
          if (V.st.saude < 1) V.st.saude = 1;
          if (V.deusSalvo !== V.idade) { V.deusSalvo = V.idade; add(`✨ A morte bateu na porta (${causa}), mas os céus mandaram voltar outro dia.`, 'dim'); }
          return false;
        }
        return m0.apply(this, arguments);
      };
      const c0 = checaMorte;
      checaMorte = function () {
        if (V && !V.morto && poderes() && V.imortal && V.idade < TETO_IMORTAL) { if (V.st.saude < 1) V.st.saude = 1; return false; }
        return c0.apply(this, arguments);
      };
    },
    migrar() {
      if (!V) return;
      if (V.deus !== true) { delete V.deus; delete V.deusOn; delete V.imortal; return; }
      if (V.deusOn !== false) V.deusOn = true;
      V.imortal = !!V.imortal;
    },
    nascer() { nasceuDeus = false; delete V.deus; delete V.deusOn; delete V.imortal; nasceuDeus = aplicarNascer(); },
    nasceu() {
      if (nasceuDeus && V.deus) {
        add('✨ Você nasceu com o Modo Deus ligado. Os céus estão de olho (e de bom humor).', 'big');
        nascerConfig.ativo = false;   // vale para uma vida só: a próxima precisa ligar de novo (sliders ficam)
      }
      nasceuDeus = false;
    },
    herdar(velho) {
      // herdeiro de vida Deus continua marcado: a herança veio da trapaça
      if (velho && velho.deus === true) {
        V.deus = true; V.deusOn = velho.deusOn !== false; V.imortal = false;
        add('✨ O Modo Deus segue na família: esta vida também não conta para recordes.', 'dim');
      }
    },
    ano() { if (poderes() && V.imortal && V.st.saude < 1) V.st.saude = 1; },
  });
})();
