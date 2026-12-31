// =====================================================================
//  Módulo: os grandes momentos têm cena (ideia ousada 6)
//  Casamento, nascimento, formatura, posse em concurso, eleição e
//  aposentadoria ganham um mini-ritual de 1 tela com uma escolha simbólica
//  (votos, nome do bebê, discurso…). Efeito pequeno nos números; o momento
//  que o destino.js registra ganha o texto enriquecido da cena.
//  Modal: { classe: 'cena', cena: { tipo, icone, legenda }, titulo, texto, opcoes }.
//  Tipos: casamento, filho, formatura, posse, eleicao, aposentadoria.
//  Embrulha casar, terFilho, tomarPosse e aposentar no init (sem editar app.js);
//  formatura e eleição são detectadas pela mudança de estado.
//  Estado em V.cenas = { feitas:{tipo:n}, pend:[], mand, cursos }.
// =====================================================================
'use strict';
(function () {
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const gp = (p, m, f) => (p && p.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const prometer = (tipo, ctx) => { try { return globalThis.PROMESSAS && PROMESSAS.prometer ? PROMESSAS.prometer(tipo, ctx) : null; } catch (_) { return null; } };
  const temPromessas = () => !!(globalThis.PROMESSAS && PROMESSAS.prometer && V && V.prom);
  const mandatos = () => (V && V.soc && V.soc.pol && Array.isArray(V.soc.pol.mandatos) ? V.soc.pol.mandatos.length : 0);
  const C = () => (V && V.cenas) || null;

  const novo = () => ({ feitas: {}, pend: [], mand: mandatos(), cursos: V ? V.edu.cursos.length : 0 });
  function migrar() {
    if (!V) return;
    if (!V.cenas || typeof V.cenas !== 'object') V.cenas = novo();
    V.cenas = Object.assign(novo(), V.cenas);
    if (!V.cenas.feitas || typeof V.cenas.feitas !== 'object') V.cenas.feitas = {};
    if (!Array.isArray(V.cenas.pend)) V.cenas.pend = [];
  }

  // a cena entra na fila logo depois do modal que a disparou (ou no fim do ano)
  function abrir(m) {
    fila.push(m);
    Promise.resolve().then(() => { if (!modalAberto && fila.length) proximoModal(); });
  }
  function cena(tipo, icone, legenda, titulo, texto, opcoes) {
    const c = C();
    if (c) c.feitas[tipo] = (c.feitas[tipo] || 0) + 1;
    abrir({ titulo: `${icone} ${titulo}`, texto, classe: 'cena', cena: { tipo, icone, legenda }, opcoes });
  }
  // o momento que o destino registra (casou, filho, posse…) ganha o texto da cena
  function enriquecer(tipo, icone, texto) {
    const c = C();
    if (!c || !texto) return;
    c.pend.push({ tipo, icone, texto, idade: V.idade });
    aplicarPendentes();
  }
  function aplicarPendentes(forcar) {
    const c = C();
    if (!c || !c.pend.length || !V.destino || !Array.isArray(V.destino.momentos)) return;
    const ms = V.destino.momentos;
    c.pend = c.pend.filter((p) => {
      for (let i = ms.length - 1; i >= 0; i--) {
        const m = ms[i];
        if (m.tipo === p.tipo && !m.cena && m.idade >= p.idade && m.idade <= p.idade + 1) { m.texto = p.texto; if (p.icone) m.icone = p.icone; m.cena = 1; return false; }
      }
      // o destino não registrou (ou já passou do ano): registra direto
      if (forcar || V.idade > p.idade + 1) { reg({ icone: p.icone, texto: p.texto, peso: 2, tipo: 'cena', idade: p.idade }); return false; }
      return true;
    });
  }

  // =====================================================================
  //  CASAMENTO · os votos
  // =====================================================================
  const MUSICAS = ['o forró do trio do seu tio', 'uma valsa que ninguém sabia dançar', 'o pagode da banda do primo', 'um sertanejo de sofrência que fez o padrinho chorar',
    'a música que tocava no primeiro encontro', 'um samba-enredo com a família inteira no trenzinho'];
  function cenaCasamento(p) {
    const musica = pick(MUSICAS);
    const leg = `${V.nome} & ${p.nome} · ${anoAtual()}`;
    const texto = `No altar improvisado, com ${musica} esperando para tocar na festa, chegou a hora dos votos. ${p.nome} te olha, nervos${gp(p, 'o', 'a')}. O que você promete?`;
    const fim = (voto) => { enriquecer('casou', '💍', `Casou com ${p.nome} ao som de ${musica}. Votos: ${voto}`); };
    const ops = temPromessas() ? [
      { t: '"A gente nunca vai dormir brigados."', f: () => { prometer('casamento_paz', { pessoaId: p.id }); p.rel = clamp(p.rel + 3); fim('"nunca vamos dormir brigados".'); return `${p.nome} riu e chorou ao mesmo tempo. A igreja inteira fez "own".`; } },
      { t: '"Vamos conhecer o mundo juntos."', f: () => { prometer('casamento_mundo', { pessoaId: p.id, d: { base: V.marcos.viagens || 0 } }); mod({ feliz: 2 }); fim('"vamos conhecer o mundo juntos".'); return 'O mapa-múndi virou o painel de fotos da festa.'; } },
      { t: 'Só um "sim" emocionado, sem discurso', f: () => { mod({ feliz: 3 }); fim('um "sim" que saiu tremendo.'); return 'Você mal conseguiu falar. Foi o "sim" mais bonito da história da família.'; } },
    ] : [
      { t: 'Votos engraçados', f: () => { mod({ feliz: 3 }); fim('arrancaram gargalhada até do padre.'); return 'Os convidados riram até a hora do bolo.'; } },
      { t: 'Votos emocionados', f: () => { p.rel = clamp(p.rel + 4); fim('fizeram até o garçom chorar.'); return `${p.nome} guardou o papel dos votos na carteira.`; } },
    ];
    cena('casamento', '💒', leg, 'Os votos', texto, ops);
  }

  // =====================================================================
  //  NASCIMENTO · o nome
  // =====================================================================
  function sugestoes(f, conj) {
    const sx = f.sexo, out = [], usados = new Set(vivos('filho').filter((x) => x.id !== f.id).map((x) => x.nome));
    const addS = (nome, motivo, pid, efeito) => { if (nome && !usados.has(nome) && !out.some((o) => o.nome === nome) && out.length < 3) out.push({ nome, motivo, pid, efeito }); };
    const avo = V.pessoas.find((p) => p.tipo === (sx === 'F' ? 'mae' : 'pai'));
    if (avo) addS(avo.nome, `como ${gp(avo, 'o avô', 'a avó')}${avo.vivo ? '' : ` (em memória)`}`, avo.id, 'avo');
    if (V.sexo === sx) addS(V.nome, sx === 'M' ? 'como você (Júnior!)' : 'como você', null, 'eu');
    else if (conj && conj.sexo === sx) addS(conj.nome, `como ${gp(conj, 'o pai', 'a mãe')}`, conj.id, 'conj');
    const tio = vivos('irmao').find((p) => p.sexo === sx);
    if (tio) addS(tio.nome, `como ${gp(tio, 'o tio', 'a tia')}`, tio.id, 'tio');
    addS(f.nome, 'porque é lindo e pronto', null, 'moda');
    for (let k = 0; out.length < 3 && k < 12; k++) addS(nomeAleatorio(sx), 'nome da moda', null, 'moda');
    return out;
  }
  function cenaNascimento(f, conj) {
    const ops = sugestoes(f, conj);
    const bebe = gp(f, 'seu filho', 'sua filha');
    cena('filho', '👶', `${anoAtual()} · ${f.sexo === 'F' ? 'menina' : 'menino'}`, 'Como vai se chamar?',
      `Na maternidade, com ${bebe} no colo pela primeira vez, a enfermeira pergunta o nome para a pulseirinha. ${conj ? `${conj.nome} olha para você: "Decide você."` : 'A caneta está na sua mão.'}`,
      ops.map((o) => ({ t: `"${o.nome}", ${o.motivo}`, f: () => {
        f.nome = o.nome;
        const p = o.pid ? V.pessoas.find((x) => x.id === o.pid) : null;
        if (o.efeito === 'avo') { if (p && p.vivo) p.rel = clamp(p.rel + 6); else { mod({ feliz: 2 }); karma(1); } }
        else if (o.efeito === 'conj' || o.efeito === 'tio') { if (p) p.rel = clamp(p.rel + 5); }
        else if (o.efeito === 'eu') mod({ feliz: 3 });
        else mod({ feliz: 1 });
        const hom = o.efeito === 'avo' && p ? `, em homenagem ${gp(p, 'ao avô', 'à avó')} ${p.nome}` : o.efeito === 'eu' ? ', com o seu nome' : o.efeito === 'conj' && p ? `, com o nome ${gp(p, 'do pai', 'da mãe')}` : o.efeito === 'tio' && p ? `, como ${gp(p, 'o tio', 'a tia')} ${p.nome}` : '';
        enriquecer('filho', '👶', `Nasceu ${o.nome}${hom}.`);
        return `${f.nome} chegou chorando alto. Combina com o nome.`;
      } })));
  }

  // =====================================================================
  //  FORMATURA · a colação
  // =====================================================================
  function cenaFormatura() {
    const c = cursoPorId(V.edu.cursos[V.edu.cursos.length - 1]);
    const nome = c ? c.nome : 'faculdade';
    const fim = (como) => enriquecer('formou', '🎓', `Formou-se em ${nome} ${como}.`);
    cena('formatura', '🎓', `${nome} · turma de ${anoAtual()}`, 'Colação de grau',
      `Beca alugada, capelo torto e a família na arquibancada com faixa de cartolina. Chamam seu nome: ${nomeCompleto(V)}, ${nome}.`,
      [
        { t: g('Discursar como orador da turma', 'Discursar como oradora da turma'), f: () => { mod({ intel: 1, feliz: 2 }); V.fama = clamp(V.fama + 1); fim(g('e foi o orador da turma', 'e foi a oradora da turma')); return 'O discurso teve três piadas, uma citação e um "mãe, consegui". Aplaudiram de pé.'; } },
        { t: 'Jogar o capelo mais alto que todo mundo', f: () => { mod({ feliz: 4 }); fim('com o capelo mais alto da foto'); return 'O capelo subiu tanto que nunca mais foi encontrado. A foto ficou perfeita.'; } },
        { t: 'Pegar o microfone e agradecer à família', f: () => { const ps = pais(); ps.forEach((p) => (p.rel = clamp(p.rel + 6))); if (!ps.length) { mod({ feliz: 3 }); karma(1); } fim(ps.length ? 'agradecendo à família no microfone' : 'dedicando o diploma a quem não pôde estar lá'); return ps.length ? `${ps.map((p) => p.nome).join(' e ')} choraram mais que você.` : 'Você olhou para o céu antes de pegar o diploma.'; } },
      ]);
  }

  // =====================================================================
  //  POSSE EM CONCURSO · o discurso
  // =====================================================================
  function cenaPosse() {
    const t = V.trab;
    if (!t) return;
    const fim = (como) => enriquecer('posse', null, `Tomou posse como ${t.cargo} ${como}.`);
    cena('posse', '🏛️', `${t.cargo} · ${anoAtual()}`, 'A cerimônia de posse',
      `Auditório com cheiro de cera, bandeira no canto e um microfone que chia. Antes de assinar o termo, pedem que cada empossado diga umas palavras.`,
      [
        { t: '🙏 Humilde: "Vim para servir"', f: () => { karma(2); t.desemp = clamp(t.desemp + 5); fim('com um discurso humilde'); return 'Os colegas antigos aprovaram. Ninguém gosta de novato que chega cantando de galo.'; } },
        { t: '🔥 Ousado: "Vou mudar este lugar"', f: () => { t.desemp = clamp(t.desemp + 10); mod({ feliz: 2 }); V.fama = clamp(V.fama + 1); fim('prometendo mudar a repartição inteira'); return 'Metade da plateia aplaudiu; a outra metade anotou seu nome.'; } },
        { t: '😭 Emocionado: agradecer quem te ajudou', f: () => { mod({ feliz: 5 }); pais().forEach((p) => (p.rel = clamp(p.rel + 4))); fim('com a voz embargada'); return 'Você chorou no segundo parágrafo. Foi o discurso mais curto e mais lembrado do dia.'; } },
      ]);
  }

  // =====================================================================
  //  ELEIÇÃO · o discurso de posse política
  // =====================================================================
  function cenaEleicao() {
    const p = V.soc && V.soc.pol;
    if (!p || !p.cargo) return;
    const cp = globalThis.__soc && __soc.cargoPol ? __soc.cargoPol(p.cargo) : null;
    const cargo = cp ? g(cp.m, cp.f) : 'Eleito(a)';
    const fim = (como) => enriquecer(p.cargo === 'presidente' ? 'presidente' : 'eleito', null, `${g('Eleito', 'Eleita')} ${cargo.toLowerCase()} ${como}.`);
    const pop = (x) => { p.pop = clamp((p.pop || 50) + x); };
    cena('eleicao', p.cargo === 'presidente' ? '🇧🇷' : '🗳️', `${cargo} · ${anoAtual()}`, 'O discurso da vitória',
      'Confete no chão, marqueteiro rouco e a imprensa esperando. Você sobe no palanque para o primeiro discurso como autoridade eleita.',
      [
        { t: '🙏 Humilde: "O mandato é de vocês"', f: () => { pop(3); karma(1); fim('com um discurso humilde'); return 'Os eleitores gostaram de ver alguém sem salto alto.'; } },
        temPromessas()
          ? { t: '🔥 Ousado: "Nenhum centavo desviado no meu mandato"', f: () => { prometer('mandato_limpo', { d: { cargo: p.cargo, cass: p.cassado || 0, fim: V.idade + (p.anos || 4) } }); pop(6); fim('prometendo em rede nacional um mandato limpo'); return 'A frase virou manchete. Agora é cumprir.'; } }
          : { t: '🔥 Ousado: "Vamos mudar tudo"', f: () => { pop(5); fim('prometendo mudar tudo'); return 'O discurso viralizou. A oposição já está de olho.'; } },
        { t: '😭 Emocionado: lembrar de onde você veio', f: () => { mod({ feliz: 5 }); pop(2); fim(`lembrando ${V.cidade} de onde saiu`); return 'Você falou do bairro, da escola pública e da avó. Teve gente chorando na praça.'; } },
      ]);
  }

  // =====================================================================
  //  APOSENTADORIA · a despedida
  // =====================================================================
  function cenaAposentadoria(cargo) {
    const fim = (como) => enriquecer('aposentou', null, `Aposentou-se como ${cargo} ${como}.`);
    cena('aposentadoria', '🏖️', `${cargo} · ${anoAtual()}`, 'A festa de despedida',
      'Bolo de padaria, balão murcho e um cartão assinado por gente que você nem sabia que sabia seu nome. Último dia.',
      [
        { t: 'Discursar agradecendo a equipe', f: () => { karma(2); mod({ feliz: 3 }); fim('com um discurso de agradecimento'); return 'Teve abraço coletivo e promessa de churrasco mensal (aconteceu duas vezes).'; } },
        { t: 'Sair sem olhar para trás', f: () => { mod({ feliz: 5 }); fim('sem olhar para trás'); return 'Você atravessou a porta assobiando. A segunda-feira nunca mais foi a mesma.'; } },
        { t: 'Levar o grampeador de lembrança', f: () => { mod({ feliz: 2 }); fim('levando o grampeador da firma de lembrança'); return 'O grampeador ganhou lugar de honra na estante. Ninguém da firma teve coragem de pedir de volta.'; } },
      ]);
  }

  // detecções por mudança de estado (formatura acontece dentro do anoEstudo; eleição dentro do sociedade.js)
  function detectar() {
    const c = C();
    if (!c || V.morto) return;
    const n = V.edu.cursos.length;
    if (n > c.cursos) { c.cursos = n; cenaFormatura(); } else if (n < c.cursos) c.cursos = n;
    const m = mandatos();
    if (m > c.mand) { c.mand = m; cenaEleicao(); } else if (m < c.mand) c.mand = m;
  }

  MODULOS.push({
    id: 'cenas',
    init() {
      const c0 = casar;
      casar = function (p) {
        const r = c0.apply(this, arguments);
        try { if (V && C() && p && p.tipo === 'conjuge') cenaCasamento(p); } catch (e) { console.error('cenas.casar', e); }
        return r;
      };
      const t0 = terFilho;
      terFilho = function (p) {
        const antes = new Set(V.pessoas.map((x) => x.id));
        let r = t0.apply(this, arguments);
        try {
          const f = V.pessoas.find((x) => x.tipo === 'filho' && !antes.has(x.id) && x.idade === 0);
          if (f && C() && (C().feitas.filho || 0) < 4 && typeof r === 'string') {
            r = r.replace(`: ${f.nome}!`, '!') + ' Agora falta o nome.';
            cenaNascimento(f, p);
          }
        } catch (e) { console.error('cenas.filho', e); }
        return r;
      };
      const p0 = tomarPosse;
      tomarPosse = function (c) {
        const r = p0.apply(this, arguments);
        try { if (C() && V.trab && V.trab.publico) cenaPosse(); } catch (e) { console.error('cenas.posse', e); }
        return r;
      };
      const a0 = aposentar;
      aposentar = function () {
        const cargo = V && V.trab && !V.aposentado ? V.trab.cargo : null;
        const r = a0.apply(this, arguments);
        try { if (cargo && V.aposentado && C() && !C().feitas.aposentadoria) cenaAposentadoria(cargo); } catch (e) { console.error('cenas.apos', e); }
        return r;
      };
      // depois do render (o destino.js compara o estado e registra os momentos): eleições novas e textos das cenas
      const r0 = render;
      render = function () {
        const out = r0.apply(this, arguments);
        try { if (V && C()) { if (!V.morto) { const m = mandatos(); if (m > C().mand) { C().mand = m; cenaEleicao(); } } aplicarPendentes(); } } catch (e) { console.error('cenas.render', e); }
        return out;
      };
    },
    migrar,
    nascer() { V.cenas = novo(); },
    herdar() { V.cenas = novo(); },
    ano() { try { detectar(); } catch (e) { console.error('cenas', e); } },
    morrer() { try { aplicarPendentes(true); } catch (e) { console.error('cenas.morrer', e); } },
  });
})();
