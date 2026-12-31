// =====================================================================
//  Módulo: promessas (ideia ousada 3)
//  Em momentos-chave o jogo pede uma promessa (sempre dá para não prometer).
//  Cada promessa tem uma condição verificável no estado do jogo:
//  cumprida → momento peso 3–4 + bônus nos eixos Pessoas/Paz (hook eixoExtra);
//  quebrada → capítulo de culpa (modal) + penalidade.
//  Estado em V.prom. Expõe globalThis.PROMESSAS = { lista(), prometer(tipo, ctx), TIPOS }.
//
//  Também define globalThis.OV_SUBST, o coordenador de ritmo usado por
//  promessas.js, redencao.js e cenas.js: um pedido "não urgente" só vira modal
//  num ano em que o sorteio de EVENTOS já tirou um evento com escolha, e toma
//  o lugar dele (o % de anos com decisão não muda). Pedidos urgentes (o último
//  pedido no leito de morte, a formatura) entram direto, antes do anoEventos.
// =====================================================================
'use strict';
(function () {
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const gp = (p, m, f) => (p && p.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const naoTrilhado = (t) => { try { if (globalThis.DESTINO && DESTINO.caminho) DESTINO.caminho(t); } catch (_) { /* sem destino */ } };
  const preso = () => !!(globalThis.estaPreso && estaPreso());
  const escolhaNaFila = () => fila.some((m) => (m.opcoes || []).filter((o) => !o.off).length >= 2);
  const pessoa = (id) => (id ? V.pessoas.find((p) => p.id === id) : null) || null;

  // =====================================================================
  //  COORDENADOR DE RITMO (compartilhado com redencao.js e cenas.js)
  // =====================================================================
  let pedidos = [];
  const OV_SUBST = {
    // pedido: { chave, prio, fazer() → modal | null }. Vale só para o ano corrente (refaça a cada ano).
    pedir(p) { if (p && typeof p.fazer === 'function' && !pedidos.some((x) => x.chave === p.chave)) pedidos.push(p); },
    // modal que não pode esperar: entra já (antes do anoEventos, que então limita os eventos)
    urgente(m) { if (m) fila.push(m); },
    pendentes: () => pedidos.map((p) => p.chave),
  };
  globalThis.OV_SUBST = OV_SUBST;

  function marcarEventos() {
    for (const e of EVENTOS) {
      if (e.__ovTag || typeof e.run !== 'function') continue;
      const run0 = e.run;
      // o app decide "evento com escolha" lendo o texto de run(): guarda a resposta antes de embrulhar
      if (e.__esc === undefined) e.__esc = /opcoes\s*:/.test(String(run0));
      e.run = function (v) { const r = run0.call(this, v); if (r && typeof r === 'object') { try { Object.defineProperty(r, '__ev', { value: e.id, enumerable: false }); } catch (_) { /* congelado */ } } return r; };
      e.__ovTag = true;
    }
  }
  function substituir(inicio, feitosAntes) {
    if (!pedidos.length || !V || V.morto) return;
    // o primeiro modal com escolha que veio de EVENTOS neste ano
    let k = -1;
    for (let i = inicio; i < fila.length; i++) {
      const m = fila[i];
      if (m && m.__ev && (m.opcoes || []).filter((o) => !o.off).length >= 2) { k = i; break; }
    }
    if (k < 0) return;
    pedidos.sort((a, b) => (b.prio || 0) - (a.prio || 0));
    for (const p of pedidos) {
      let m = null;
      try { m = p.fazer(); } catch (e) { console.error('ov_subst', p.chave, e); }
      if (!m) continue;
      const ev = fila[k].__ev;
      fila.splice(k, 1, m);
      // o evento "once" que perdeu a vez pode voltar outro ano
      const e = EVENTOS.find((x) => x.id === ev);
      if (e && e.once) { const j = V.feitos.lastIndexOf(ev); if (j >= feitosAntes) V.feitos.splice(j, 1); }
      return;
    }
  }

  // =====================================================================
  //  CATÁLOGO DE PROMESSAS
  // =====================================================================
  const artigo = (p) => gp(p, 'o', 'a');
  const aoA = (p) => gp(p, 'ao', 'à');
  const nomeRel = (p) => {
    const t = { mae: 'mãe', pai: 'pai', irmao: gp(p, 'irmão', 'irmã'), conjuge: gp(p, 'marido', 'esposa'), parceiro: gp(p, 'namorado', 'namorada'),
      filho: gp(p, 'filho', 'filha'), amigo: gp(p, 'amigo', 'amiga'), neto: gp(p, 'neto', 'neta') }[p.tipo];
    return t || 'pessoa querida';
  };
  const VICIO_TXT = { cigarro: 'Nunca mais um cigarro.', bebida: 'Nunca mais um copo além da conta.', apostas: 'Nunca mais uma aposta.', celular: 'Nunca mais a vida inteira dentro do celular.' };

  // checar(pr, alvo, anos) → 'ok' | 'q' | 'anula' | null.  reforco: a promessa lembra de ligar (+1 de relação por ano)
  const TIPOS = {
    irmao: { icone: '🕯️', peso: 4, reforco: true,
      texto: (a) => `Eu cuido ${a && a.sexo === 'F' ? 'da' : 'do'} ${a ? a.nome : 'caçula'}. Pode ir em paz.`,
      checar: (pr, a, anos) => { if (!a) return 'anula'; if (!a.vivo) return a.rel >= 55 ? 'ok' : 'q'; if (anos >= 2 && a.rel < 30) return 'q'; if (anos >= 10) return a.rel >= 55 ? 'ok' : 'q'; return null; },
      ok: (pr, a) => `🫂 Dez anos depois do último pedido, você e ${a.nome} continuam ${gp(a, 'unha e carne', 'unha e carne')}. Promessa cumprida.`,
      culpa: (pr, a) => `${a.nome} ${a.vivo ? 'parou de atender suas ligações' : 'se foi sem que vocês tivessem feito as pazes'}. Você lembra da mão de quem pediu "cuide ${a.sexo === 'F' ? 'dela' : 'dele'}" e do seu "pode deixar".` },
    pais_velhice: { icone: '🧓', peso: 4, reforco: true,
      texto: (a) => `Você nunca vai ficar ${gp(a, 'sozinho', 'sozinha')}.`,
      checar: (pr, a, anos) => { if (!a) return 'anula'; if (!a.vivo) return a.rel >= 55 ? 'ok' : 'q'; if (anos >= 2 && a.rel < 30) return 'q'; if (anos >= 15) return 'ok'; return null; },
      ok: (pr, a) => `🫂 Domingo sim, domingo também: ${a.nome} nunca ficou ${gp(a, 'sozinho', 'sozinha')}. Promessa cumprida.`,
      culpa: (pr, a) => `${a.vivo ? `A vizinha contou que ${a.nome} passa os domingos olhando o portão.` : `No velório de ${a.nome}, alguém comentou: "fazia tempo que não te via por lá".`} Doeu mais que qualquer conta atrasada.` },
    formatura_filho: { icone: '🎓', peso: 4, reforco: true,
      texto: () => 'Eu vou estar na sua formatura, na primeira fila.',
      checar: (pr, a) => { if (!a || !a.vivo) return 'anula'; if (a.idade >= 18) return !preso() && a.rel >= 50 ? 'ok' : 'q'; if (a.rel < 22) return 'q'; return null; },
      ok: (pr, a) => `🫂 Na formatura de ${a.nome}, você estava na primeira fila, chorando mais que a família inteira junta. Promessa cumprida.`,
      culpa: (pr, a) => `Na formatura de ${a.nome}, a cadeira da primeira fila ficou vazia. Ou pior: ocupada por alguém que ${a.sexo === 'F' ? 'ela' : 'ele'} mal olhou.` },
    odeio: { icone: '✉️', peso: 3,
      texto: () => 'Nunca vou passar cinco anos num trabalho que me faz infeliz.',
      checar: (pr) => { const d = pr.d; if (V.trab && V.st.feliz < 35) d.inf = (d.inf || 0) + 1; else d.inf = 0; if (d.inf >= 5) return 'q'; if (V.idade >= 45) return 'ok'; return null; },
      ok: () => `🫂 Aos 45 você releu a carta dos 18 e pôde dizer: nunca se vendeu para um trabalho que odiava. Promessa cumprida.`,
      culpa: () => 'Cinco anos acordando com um nó no estômago para ir ao mesmo lugar. A carta dos 18 anos continua na gaveta, olhando para você.' },
    diploma30: { icone: '✉️', peso: 3,
      texto: () => 'Vou ter um diploma antes dos 30.',
      checar: () => { if (V.edu.cursos.length) return 'ok'; if (V.idade >= 33 || (V.idade >= 30 && !V.edu.facul)) return 'q'; return null; },
      ok: () => '🫂 O diploma chegou antes dos 30, como a carta dos 18 anos mandava. Promessa cumprida.',
      culpa: () => 'Fez 30 anos sem diploma. O "eu" de 18 anos ficaria decepcionado. Ou talvez só dissesse: ainda dá tempo.' },
    casa35: { icone: '✉️', peso: 3,
      texto: () => 'Vou ter a minha casa antes dos 35.',
      checar: () => { if (imoveis().length) return 'ok'; if (V.idade >= 35) return 'q'; return null; },
      ok: () => '🫂 Chave na mão antes dos 35. A carta dos 18 anos foi a primeira coisa pendurada na parede nova. Promessa cumprida.',
      culpa: () => 'Fez 35 anos pagando aluguel (ou no quarto de infância). A carta dos 18 anos ainda fala da casa com varanda.' },
    casamento_paz: { icone: '💞', peso: 3, reforco: true,
      texto: () => 'A gente nunca vai dormir brigados.',
      checar: (pr, a, anos) => { if (!a) return 'anula'; if (a.tipo === 'ex') return 'q'; if (!a.vivo) return a.rel >= 50 ? 'ok' : 'q'; if (a.rel < 30) return 'q'; if (anos >= 10) return a.rel >= 50 ? 'ok' : 'q'; return null; },
      ok: (pr, a) => `🫂 Dez anos de casamento e nenhuma noite de costas um para o outro. ${a.nome} ainda ri do voto no altar. Promessa cumprida.`,
      culpa: (pr, a) => `${a.tipo === 'ex' ? `O casamento com ${a.nome} acabou.` : `Faz semanas que você e ${a.nome} dormem de costas.`} O voto do altar ficou ecoando: "nunca vamos dormir brigados".` },
    casamento_mundo: { icone: '🌍', peso: 3,
      texto: () => 'Vamos conhecer o mundo juntos.',
      checar: (pr, a, anos) => { if (!a) return 'anula'; if (a.tipo === 'ex') return 'q'; if ((V.marcos.viagens || 0) - (pr.d.base || 0) >= 2 || (V.local && V.local.pais && V.local.pais !== 'BR')) return 'ok'; if (!a.vivo) return 'anula'; if (anos >= 12) return 'q'; return null; },
      ok: (pr, a) => `🫂 Malas, fotos tortas e passaportes carimbados: você e ${a.nome} rodaram o mundo, como prometido no altar. Promessa cumprida.`,
      culpa: (pr, a) => `${a.tipo === 'ex' ? `${a.nome} foi conhecer o mundo sem você.` : `${a.nome} guardou o mapa-múndi da lua de mel no fundo do armário.`} "Vamos conhecer o mundo juntos" virou piada de mau gosto.` },
    amigo_visita: { icone: '🧳', peso: 3, reforco: true,
      texto: () => 'Distância nenhuma acaba com isso. Eu vou te visitar.',
      checar: (pr, a, anos) => { if (!a) return 'anula'; if (!a.vivo) return a.rel >= 50 ? 'ok' : 'q'; if (a.rel < 25) return 'q'; if (anos >= 8) return a.rel >= 50 ? 'ok' : 'q'; return null; },
      ok: (pr, a) => `🫂 Oito anos de rodoviária, chamada de vídeo e churrasco na casa nova de ${a.nome}. A amizade sobreviveu ao mapa. Promessa cumprida.`,
      culpa: (pr, a) => `${a.nome} mandou uma foto do quarto de hóspedes, "sempre pronto para você". Faz anos que ninguém dorme nele.` },
    amigo_divida: { icone: '🤝', peso: 3,
      texto: () => 'Te devolvo cada centavo em até quatro anos.',
      checar: (pr, a, anos) => {
        if (V.dinheiro >= 25000) { din(-18000); if (a) a.rel = clamp(a.rel + 6); return 'ok'; }
        if (anos >= 4) { if (a) a.rel = clamp(a.rel - 30); return 'q'; }
        return null;
      },
      ok: (pr, a) => `🫂 Você devolveu os R$ 18.000 a ${a ? a.nome : 'quem te ajudou'}, com juros de amizade. Promessa cumprida.`,
      culpa: (pr, a) => `${a ? a.nome : 'Quem te emprestou'} nunca cobrou. Só parou de te chamar para o aniversário. A dívida virou silêncio.` },
    nunca_mais: { icone: '🌱', peso: 4,
      texto: (a, pr) => VICIO_TXT[pr && pr.d.v] || 'Nunca mais.',
      checar: (pr, a, anos) => { const vic = (V.pers && V.pers.vicios) || {}; if (vic[pr.d.v]) return 'q'; if (anos >= 8) return 'ok'; return null; },
      ok: () => '🫂 Oito anos limpo(a). A promessa feita no pior momento virou a frase que você repete para quem está começando. Promessa cumprida.'.replace('limpo(a)', g('limpo', 'limpa')),
      culpa: () => 'A recaída veio num dia comum, sem aviso. O "nunca mais" durou menos do que você queria.' },
    mandato_limpo: { icone: '🗳️', peso: 4,
      texto: () => 'Nenhum centavo desviado no meu mandato.',
      checar: (pr) => {
        const p = V.soc && V.soc.pol;
        if (!p) return 'anula';
        if ((p.cassado || 0) > (pr.d.cass || 0) || (p.cargo === pr.d.cargo && (p.propinas || 0) > 0)) return 'q';
        if (p.cargo !== pr.d.cargo) return 'ok';
        return null;
      },
      ok: () => '🫂 Mandato encerrado com as contas limpas. Os adversários procuraram, procuraram e não acharam nada. Promessa cumprida.',
      culpa: () => '"Nenhum centavo desviado", você disse em rede nacional. O vídeo voltou a circular, agora com legenda irônica.' },
  };

  // =====================================================================
  //  ESTADO
  // =====================================================================
  const MAX_ATIVAS = 3;
  const novo = () => ({ lista: [], vistos: [], ofertas: {}, ultOferta: -9, culpas: [], seq: 0, rem: [] });
  const PR = () => (V && V.prom) || null;
  const ativas = () => (PR() ? PR().lista.filter((x) => x.estado === 'ativa') : []);

  function migrar() {
    if (!V) return;
    if (!V.prom || typeof V.prom !== 'object') V.prom = novo();
    V.prom = Object.assign(novo(), V.prom);
    const d = V.prom;
    ['lista', 'vistos', 'culpas', 'rem'].forEach((k) => { if (!Array.isArray(d[k])) d[k] = []; });
    if (!d.ofertas || typeof d.ofertas !== 'object') d.ofertas = {};
    d.lista = d.lista.filter((x) => x && TIPOS[x.tipo]);
    // pais que já tinham partido antes deste módulo não pedem nada
    V.pessoas.forEach((p) => { if (!p.vivo && (p.tipo === 'mae' || p.tipo === 'pai') && !d.vistos.includes(p.id)) d.vistos.push(p.id); });
    const vic = (V.pers && V.pers.remissao) || {};
    Object.keys(vic).forEach((v) => { if (!d.rem.includes(v)) d.rem.push(v); });
  }

  function aQuemDe(tipo, a) {
    if (tipo === 'mandato_limpo') return 'ao eleitorado';
    if (['odeio', 'diploma30', 'casa35', 'nunca_mais'].includes(tipo)) return g('a si mesmo', 'a si mesma');
    if (!a) return 'a alguém';
    return `${aoA(a)} ${nomeRel(a)}, ${a.nome}`;
  }

  // cria a promessa (usado pelas ofertas daqui e por cenas.js)
  function prometer(tipo, ctx = {}) {
    const d = PR(), t = TIPOS[tipo];
    if (!d || !t) return null;
    const a = ctx.pessoaId ? pessoa(ctx.pessoaId) : null;
    const pr = { id: `${tipo}-${++d.seq}`, tipo, icone: t.icone, texto: '', aQuem: ctx.aQuem || aQuemDe(tipo, ctx.aQuemPessoa ? pessoa(ctx.aQuemPessoa) : a),
      pessoaId: ctx.pessoaId || null, desde: V.idade, ano: anoAtual(), prazo: ctx.prazo !== undefined ? ctx.prazo : null, estado: 'ativa', d: Object.assign({}, ctx.d || {}) };
    pr.texto = t.texto(a, pr);
    d.lista.push(pr);
    if (d.lista.length > 24) { const k = d.lista.findIndex((x) => x.estado !== 'ativa'); if (k >= 0) d.lista.splice(k, 1); }
    reg({ icone: t.icone, texto: `Prometeu ${pr.aQuem}: "${pr.texto}"`, peso: 2, tipo: 'promessa_feita' });
    return pr;
  }

  // =====================================================================
  //  CHECAGEM ANUAL
  // =====================================================================
  function cumprir(pr, a) {
    const t = TIPOS[pr.tipo];
    pr.estado = 'cumprida'; pr.fim = V.idade;
    mod({ feliz: 6 }); karma(3);
    if (a && a.vivo) a.rel = clamp(a.rel + 8);
    add(t.ok(pr, a), 'good');
    reg({ icone: '🫂', texto: `Cumpriu a promessa ${pr.aQuem}: "${pr.texto}"`, peso: t.peso, tipo: 'promessa' });
  }
  function quebrar(pr, a) {
    pr.estado = 'quebrada'; pr.fim = V.idade;
    mod({ feliz: -5 }); karma(-3);
    add(`💔 Promessa quebrada (${pr.aQuem}): "${pr.texto}"`, 'bad');
    reg({ icone: '💔', texto: `Quebrou a promessa ${pr.aQuem}: "${pr.texto}"`, peso: 2, tipo: 'promessa_quebrada' });
    PR().culpas.push({ id: pr.id, desde: V.idade });
  }
  function checar() {
    for (const pr of ativas()) {
      const t = TIPOS[pr.tipo], a = pessoa(pr.pessoaId);
      if (t.reforco && a && a.vivo) a.rel = clamp(a.rel + 1);
      let r = null;
      try { r = t.checar(pr, a, V.idade - pr.desde); } catch (e) { console.error('promessa', pr.tipo, e); }
      if (r === 'ok') cumprir(pr, a);
      else if (r === 'q') quebrar(pr, a);
      else if (r === 'anula') { pr.estado = 'anulada'; naoTrilhado(`A promessa ${pr.aQuem} ("${pr.texto}") perdeu o sentido antes de você poder cumpri-la.`); }
    }
    PR().lista = PR().lista.filter((x) => x.estado !== 'anulada');
  }

  // capítulo de culpa: modal com escolha, só em ano que já teria decisão; depois de 4 anos vira linha no diário
  function culpas() {
    const d = PR();
    d.culpas = d.culpas.filter((c) => d.lista.some((x) => x.id === c.id));
    const c = d.culpas[0];
    if (!c) return;
    const pr = d.lista.find((x) => x.id === c.id), t = TIPOS[pr.tipo], a = pessoa(pr.pessoaId);
    if (V.idade - c.desde > 4) { d.culpas.shift(); add(`🪨 A culpa pela promessa ${pr.aQuem} virou uma pedrinha no sapato que nunca saiu.`, 'dim'); return; }
    if (preso() && pr.tipo !== 'mandato_limpo') return;
    OV_SUBST.pedir({ chave: 'culpa', prio: 6, fazer() {
      d.culpas.shift();
      const vivo = a && a.vivo && a.tipo !== 'ex';
      return { titulo: `🪨 ${pr.aQuem.charAt(0).toUpperCase() + pr.aQuem.slice(1)}`, capitulo: 'Promessa quebrada', classe: 'capitulo promessa', texto: t.culpa(pr, a || {}),
        opcoes: [
          vivo ? { t: `Procurar ${a.nome} e pedir perdão`, f: () => { a.rel = clamp(a.rel + 12); mod({ feliz: -1 }); karma(2); return `Você pediu perdão a ${a.nome}. Não apagou o passado, mas abriu uma janela.`; } }
            : { t: a && !a.vivo ? 'Levar flores ao túmulo' : 'Escrever o que sente numa carta', f: () => { mod({ feliz: 2 }); karma(1); return a && !a.vivo ? `Você levou flores para ${a.nome} e falou sozinho(a) por meia hora. Ajudou um pouco.`.replace('sozinho(a)', g('sozinho', 'sozinha')) : 'Você escreveu três páginas e guardou. A culpa ficou um pouco mais leve.'; } },
          { t: 'Engolir a culpa e seguir', f: () => { mod({ feliz: -6 }); karma(-1); return 'Você fingiu que não era nada. À noite, era tudo.'; } },
        ] };
    } });
  }

  // =====================================================================
  //  OFERTAS
  // =====================================================================
  function modalOferta({ titulo, texto, tipo, ctx, sim, nao, cena }) {
    const t = TIPOS[tipo];
    const m = { titulo, capitulo: 'Uma promessa', classe: cena ? 'cena promessa' : 'promessa', texto,
      opcoes: [
        { t: sim || `Prometer: "${t.texto(ctx.pessoaId ? pessoa(ctx.pessoaId) : null, { d: ctx.d || {} })}"`, f: () => { const pr = prometer(tipo, ctx); if (ctx.depois) ctx.depois(); return pr ? `Você prometeu ${pr.aQuem}.` : ''; } },
        { t: nao || 'Não prometer o que não sei se cumpro', f: () => { mod({ feliz: -1 }); return 'Você ficou em silêncio. Pelo menos não mentiu.'; } },
      ] };
    if (cena) m.cena = cena;
    return m;
  }
  const podeOfertar = () => ativas().length < MAX_ATIVAS && !preso();

  function ofertas() {
    const d = PR(), i = V.idade;
    // 1) leito de morte (urgente): mãe ou pai partiu neste ano
    for (const p of V.pessoas) {
      if (p.vivo || (p.tipo !== 'mae' && p.tipo !== 'pai') || d.vistos.includes(p.id)) continue;
      d.vistos.push(p.id);
      if (i < 12 || !podeOfertar()) continue;
      const irm = vivos('irmao').sort((a, b) => a.idade - b.idade)[0];
      const outro = pais()[0];
      const alvo = irm || (i >= 18 ? outro : null);
      if (!alvo) continue;
      const tipo = irm ? 'irmao' : 'pais_velhice';
      const quem = p.tipo === 'mae' ? 'sua mãe' : 'seu pai';
      OV_SUBST.urgente(modalOferta({ titulo: '🕯️ O último pedido', tipo, ctx: { pessoaId: alvo.id, aQuem: `${p.tipo === 'mae' ? 'à mãe' : 'ao pai'}, ${p.nome}` },
        texto: irm ? `No hospital, nos últimos dias, ${quem} segurou sua mão e pediu: "Cuide ${irm.sexo === 'F' ? 'da' : 'do'} ${irm.nome}. ${irm.sexo === 'F' ? 'Ela' : 'Ele'} vai precisar de você."`
          : `No hospital, nos últimos dias, ${quem} apertou sua mão: "Não deixa ${outro.nome} ficar ${gp(outro, 'sozinho', 'sozinha')}, tá?"` }));
      d.ultOferta = i;
      return;
    }
    if (!podeOfertar()) return;
    // 2) carta para si mesmo(a) aos 18 (cena da formatura do ensino médio)
    if (i >= 18 && i <= 21 && !d.ofertas.carta18) {
      const formou = V.edu.form >= 2;
      OV_SUBST.pedir({ chave: 'carta18', prio: 5, fazer() {
        d.ofertas.carta18 = true; d.ultOferta = V.idade;
        const ops = ['odeio', 'diploma30', 'casa35'].filter((x) => !(x === 'diploma30' && V.edu.cursos.length) && !(x === 'casa35' && imoveis().length));
        return { titulo: '✉️ Carta para o futuro', capitulo: 'Uma promessa a si mesmo(a)'.replace('mesmo(a)', g('mesmo', 'mesma')), classe: 'cena promessa',
          cena: { tipo: 'carta18', icone: '✉️', legenda: formou ? `Formatura do ensino médio · ${anoAtual()}` : `${V.idade} anos · ${anoAtual()}` },
          texto: formou ? 'Na formatura do ensino médio, a professora pediu que cada um escrevesse uma carta para abrir daqui a muitos anos. Você segurou a caneta e pensou: o que eu prometo para mim?'
            : `Aos ${V.idade}, numa noite sem sono, você pegou um papel e resolveu escrever para o seu "eu" do futuro. O que você promete para si?`,
          opcoes: ops.map((x) => ({ t: `"${TIPOS[x].texto()}"`, f: () => { prometer(x); return 'Você dobrou a carta e guardou no fundo da gaveta.'; } }))
            .concat([{ t: 'Escrever só "seja feliz" e mais nada', f: () => { mod({ feliz: 2 }); return 'Uma carta curta. Talvez a mais sábia da turma.'; } }]) };
      } });
      return;
    }
    if (i - d.ultOferta < 3) return;
    // 3) vício largado: "nunca mais"
    const rem = (V.pers && V.pers.remissao) || {}, vic = (V.pers && V.pers.vicios) || {};
    const v = Object.keys(rem).find((x) => rem[x] && !vic[x] && !d.rem.includes(x));
    if (v) {
      OV_SUBST.pedir({ chave: 'nunca_mais', prio: 4, fazer() {
        d.rem.push(v); d.ultOferta = V.idade;
        return modalOferta({ titulo: '🌱 Um ano limpo', tipo: 'nunca_mais', ctx: { d: { v } },
          texto: `Faz um tempo que você largou ${v === 'celular' ? 'o celular de madrugada' : ((globalThis.__pers && __pers.VICIOS[v]) ? __pers.VICIOS[v].nome.toLowerCase() : v)}. Olhando no espelho, dá vontade de selar isso com uma promessa.` });
      } });
    }
    // 4) pai/mãe idoso(a)
    const velho = pais().find((p) => p.idade >= 75 && !d.ofertas['velho' + p.id]);
    if (velho && i >= 25) {
      OV_SUBST.pedir({ chave: 'pais_velhice', prio: 3, fazer() {
        d.ofertas['velho' + velho.id] = true; d.ultOferta = V.idade;
        return modalOferta({ titulo: `🧓 ${velho.nome} aos ${velho.idade}`, tipo: 'pais_velhice', ctx: { pessoaId: velho.id },
          texto: `${velho.tipo === 'mae' ? 'Sua mãe' : 'Seu pai'} anda esquecendo onde deixou os óculos e lembrando de tudo da sua infância. No portão, perguntou baixinho: "Você vai continuar vindo, né?"` });
      } });
    }
    // 5) filho pequeno: a formatura
    const f = vivos('filho').find((x) => x.idade >= 7 && x.idade <= 13 && !d.ofertas['form' + x.id]);
    if (f) {
      OV_SUBST.pedir({ chave: 'formatura_filho', prio: 3, fazer() {
        d.ofertas['form' + f.id] = true; d.ultOferta = V.idade;
        return modalOferta({ titulo: `🎓 ${f.nome}, ${f.idade} anos`, tipo: 'formatura_filho', ctx: { pessoaId: f.id },
          texto: `Depois da apresentação da escola, ${f.nome} segurou sua mão: "Quando eu me formar, você vai estar lá? Na frente, pra eu ver?"`, sim: 'Prometer: "Na primeira fila."', nao: 'Dizer "vamos ver" e mudar de assunto' });
      } });
    }
    // 6) amigo de mudança
    const am = vivos('amigo').filter((x) => x.rel >= 55).sort((a, b) => b.rel - a.rel)[0];
    if (am && i >= 18 && i <= 70 && !d.ofertas.amigo && P(0.3)) {
      OV_SUBST.pedir({ chave: 'amigo_visita', prio: 2, fazer() {
        d.ofertas.amigo = true; d.ultOferta = V.idade;
        return modalOferta({ titulo: `🧳 ${am.nome} vai embora`, tipo: 'amigo_visita', ctx: { pessoaId: am.id },
          texto: `${am.nome} arrumou trabalho do outro lado do país. Na despedida, entre um pastel e outro: "Promete que não vai sumir?"` });
      } });
    }
    // 7) amigo empresta dinheiro no aperto
    const cred = [...vivos('amigo'), ...vivos('irmao')].filter((x) => x.rel >= 45 && x.idade >= 18).sort((a, b) => b.rel - a.rel)[0];
    if (cred && i >= 20 && i <= 65 && V.dinheiro < 1000 && !d.ofertas.divida) {
      OV_SUBST.pedir({ chave: 'amigo_divida', prio: 4, fazer() {
        d.ofertas.divida = true; d.ultOferta = V.idade;
        return modalOferta({ titulo: `🤝 A mão de ${cred.nome}`, tipo: 'amigo_divida', ctx: { pessoaId: cred.id, depois: () => din(15000) },
          texto: `${cred.nome} percebeu o aperto e apareceu com um envelope: R$ 15.000. "Não é presente. Mas também não tem pressa."`,
          sim: 'Aceitar e prometer devolver em até 4 anos', nao: 'Recusar: orgulho não se empresta' });
      } });
    }
  }

  // =====================================================================
  //  API E GANCHOS
  // =====================================================================
  globalThis.PROMESSAS = {
    lista() {
      if (!PR()) return [];
      return PR().lista.map((x) => ({ id: x.id, tipo: x.tipo, icone: x.icone, texto: x.texto, aQuem: x.aQuem, desde: x.desde, ano: x.ano, estado: x.estado, prazo: prazoDe(x), fim: x.fim !== undefined ? x.fim : null }));
    },
    prometer,
    contagem() { const l = PR() ? PR().lista : []; return { ativas: l.filter((x) => x.estado === 'ativa').length, cumpridas: l.filter((x) => x.estado === 'cumprida').length, quebradas: l.filter((x) => x.estado === 'quebrada').length }; },
    TIPOS,
  };
  // prazo: sempre a sua idade limite (número)
  function prazoDe(x) {
    const a = pessoa(x.pessoaId);
    switch (x.tipo) {
      case 'irmao': case 'casamento_paz': return x.desde + 10;
      case 'pais_velhice': return x.desde + 15;
      case 'formatura_filho': return a ? V.idade + Math.max(0, 18 - a.idade) : x.desde + 11;
      case 'odeio': return 45;
      case 'diploma30': return 30;
      case 'casa35': return 35;
      case 'casamento_mundo': return x.desde + 12;
      case 'amigo_visita': case 'nunca_mais': return x.desde + 8;
      case 'amigo_divida': return x.desde + 4;
      case 'mandato_limpo': return x.d.fim || x.desde + 4;
      default: return x.desde + 10;
    }
  }

  MODULOS.push({
    id: 'promessas',
    init() {
      marcarEventos();
      const origEventos = anoEventos;
      anoEventos = function () {
        marcarEventos();
        const ini = fila.length, fe = V && V.feitos ? V.feitos.length : 0;
        try { return origEventos.apply(this, arguments); }
        finally { try { substituir(ini, fe); } catch (e) { console.error('ov_subst', e); } pedidos = []; }
      };
      CONQUISTAS.push(
        { id: 'prom_palavra', icone: '🫂', nome: 'Palavra de honra', desc: 'Cumprir 3 promessas na mesma vida', teste: (v) => !!(v.prom && v.prom.lista.filter((x) => x.estado === 'cumprida').length >= 3) },
        { id: 'prom_ultimo', icone: '🕯️', nome: 'O último pedido', desc: 'Cumprir uma promessa feita no leito de morte', teste: (v) => !!(v.prom && v.prom.lista.some((x) => x.estado === 'cumprida' && (x.tipo === 'irmao' || (x.tipo === 'pais_velhice' && /^(à mãe|ao pai)/.test(x.aQuem))))) },
      );
    },
    migrar,
    nascer() { V.prom = novo(); },
    herdar() { V.prom = novo(); migrar(); },
    ano() {
      pedidos = [];
      if (!PR() || V.morto) return;
      try { checar(); culpas(); ofertas(); } catch (e) { console.error('promessas', e); }
    },
    eixoExtra() {
      if (!PR()) return null;
      const l = PR().lista, ok = l.filter((x) => x.estado === 'cumprida').length, q = l.filter((x) => x.estado === 'quebrada').length;
      return { pessoas: Math.max(-8, Math.min(15, ok * 5 - q * 2)), paz: Math.max(-10, Math.min(15, ok * 4 - q * 4)) };
    },
    morrer() {
      const c = S.cemiterio[0];
      if (!c || !PR()) return;
      const l = PR().lista;
      c.promessas = { cumpridas: l.filter((x) => x.estado === 'cumprida').length, quebradas: l.filter((x) => x.estado === 'quebrada').length, abertas: l.filter((x) => x.estado === 'ativa').length };
    },
  });
})();
