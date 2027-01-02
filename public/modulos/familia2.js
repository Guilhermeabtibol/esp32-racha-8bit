// =====================================================================
//  Módulo: familia2 (fase 5 · G4) — família completa
//  • Etapas do casal: namoro → morar junto → noivado → casamento.
//    Cada parceiro(a) ganha p.etapa ('namoro'|'juntos'|'noivos'|'casados')
//    e p.desde (ANO em que a etapa atual começou; no cônjuge, o ano do
//    casamento). p.namoro guarda o ano em que o namoro começou.
//    O "Pedir em casamento" do app.js continua valendo (casamento direto).
//  • Adoção com requisitos e espera (1 a 3 anos).
//  • Planejamento de filho: checklist { reserva, casa, tempo, relacao },
//    "tentar agora" e "planejar data".
//  • Filhos com talento (aparece entre 6 e 9 anos) e sonho próprio
//    (entre 13 e 15), que podem se realizar na vida adulta. Ficam em p.fx.
//  • Cuidado dos pais idosos (76+): visitas, morar com você, cuidador(a)
//    ou casa de repouso, com custo (categoria 'familia' do balanço),
//    tempo (felicidade) e a relação mudando.
//  Embrulha no init: novaPessoa (desde/etapa do namoro), casar (desde do
//  casamento) e BALANCO.opcoesPessoa (as ações novas entram na ficha da
//  pessoa do app.js, sem editar o app.js).
//  Modais: no máximo 1 por ano (cota dividida com empresa2.js), nunca com
//  outra decisão na fila, nem depois de 3 anos seguidos de decisão, nem < 16.
//  Estado (preguiçoso): V.fam2 = { adocao: { inicio, ano, tipo } | null,
//    plano: { ano, conj, tent } | null, cuidado: { [pessoaId]: { modo, desde, decidido } } }.
//
//  API (globalThis.FAMILIA2; FAMILIA.planejar/FAMILIA.adotar são apelidos):
//    etapa(pessoaOuId) → { id, nome, desde, anos, texto: 'Casados há 3 anos', proxima: { id, nome, t } | null }
//    avancar(pessoaId) → texto (faz a próxima etapa: morar junto, noivar, casar)
//    opcoesPessoa(p) → [{ t, f }] (o que este módulo põe na ficha da pessoa)
//    adocao() → { pode, faltam: [...], custo, andamento: { tipo, ano, faltamAnos } | null }
//    adotar(tipo = 'crianca' | 'bebe') → texto;  cancelarAdocao() → texto
//    planejarFilho() → { conj, reserva, casa, tempo, relacao: { ok, nome, texto }, pronto, podeTentar, motivo, plano }
//    tentarAgora() → texto;  planejarData(anos = 1) → texto;  cancelarPlano() → texto
//    filho(pessoaOuId) → { talento: { id, ic, nome, nivel } | null, sonho: { id, ic, nome, ok } | null, incentivo }
//    incentivar(pessoaId) → texto (liga/desliga o incentivo ao talento: R$ 3.000/ano)
//    pais() → [{ id, nome, idade, rel, precisa, modo, nomeModo, custo }]
//    cuidar(pessoaId, modo) → texto;  MODOS → { id: { nome, ic, custo, desc } }
//    cursoDoSonho(fx) → id de curso ou null (usado por familia.js)
// =====================================================================
'use strict';
(function () {
  const gp = (p, m, f) => (p && p.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const com = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const pess = (x) => (x && typeof x === 'object' ? x : V ? V.pessoas.find((p) => p.id === x) : null);
  const conjuge = () => (V ? V.pessoas.find((p) => p.vivo && p.tipo === 'conjuge') : null);
  const F = () => {
    if (!V) return null;
    if (!V.fam2 || typeof V.fam2 !== 'object') V.fam2 = {};
    const f = V.fam2;
    if (f.adocao === undefined) f.adocao = null;
    if (f.plano === undefined) f.plano = null;
    if (!f.cuidado || typeof f.cuidado !== 'object') f.cuidado = {};
    return f;
  };
  // hash pequeno (idade em que talento e sonho aparecem, sem gastar sorteio)
  const hs = (t) => { let h = 2166136261; const s = String(t); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  // ---------- cota de modais (compartilhada com empresa2.js)
  function podeModal() {
    if (!V || V.morto || V.idade < 16) return false;
    const c = globalThis.__F5COTA;
    if (c && c.idade === V.idade && c.nasc === V.anoNasc && c.nome === V.nome) return false;
    if (fila.some((m) => m && (m.opcoes || []).filter((o) => !o.off).length >= 2)) return false;
    const d = (V.ritmo && V.ritmo.dec) || [];
    if ([1, 2, 3].every((k) => d.includes(V.idade - k))) return false;
    return true;
  }
  const usarCota = () => { globalThis.__F5COTA = { idade: V.idade, nasc: V.anoNasc, nome: V.nome }; };
  globalThis.__F5 = Object.assign(globalThis.__F5 || {}, { podeModal, usarCota });

  // =====================================================================
  //  ETAPAS DO CASAL
  // =====================================================================
  const ETAPAS = {
    namoro: { nome: 'Namorando', ic: '💞' }, juntos: { nome: 'Morando juntos', ic: '🏠' },
    noivos: { nome: 'Noivos', ic: '💍' }, casados: { nome: 'Casados', ic: '💒' },
  };
  function etapaId(p) {
    if (!p) return null;
    if (p.tipo === 'conjuge') return 'casados';
    if (p.tipo !== 'parceiro') return null;
    return ETAPAS[p.etapa] ? p.etapa : 'namoro';
  }
  function etapa(x) {
    const p = pess(x);
    const id = etapaId(p);
    if (!id) return null;
    const desde = typeof p.desde === 'number' ? p.desde : anoAtual();
    const anos = Math.max(0, anoAtual() - desde);
    const quanto = anos === 0 ? 'há menos de 1 ano' : `há ${anos} ${anos === 1 ? 'ano' : 'anos'}`;
    const prox = { namoro: { id: 'juntos', nome: 'Morar junto', t: '🏠 Chamar para morar junto' }, juntos: { id: 'noivos', nome: 'Noivar', t: '💍 Pedir em noivado (aliança R$ 5 mil)' }, noivos: { id: 'casados', nome: 'Casar', t: '💒 Marcar o casamento' } }[id] || null;
    return { id, nome: ETAPAS[id].nome, ic: ETAPAS[id].ic, desde, anos, namoro: p.namoro || desde, texto: `${ETAPAS[id].nome} ${quanto}`, proxima: prox };
  }
  function avancar(id) {
    const p = pess(id);
    if (!V || !p || !p.vivo || p.tipo !== 'parceiro') return '';
    if (V.idade < 18 || p.idade < 18) return 'Vocês ainda são jovens demais para isso.';
    const e = etapaId(p), anos = anoAtual() - (p.desde || anoAtual());
    if (e === 'namoro') {
      if (p.rel < 50 || (anos < 1 && !P(0.35))) { p.rel = clamp(p.rel - 4); return `${p.nome} achou cedo demais para dividir o mesmo teto.`; }
      p.etapa = 'juntos'; p.desde = anoAtual(); p.rel = clamp(p.rel + 5);
      const saiu = V.moraComPais; V.moraComPais = false;
      mod({ feliz: 5 });
      return `🏠 Você e ${p.nome} foram morar juntos${saiu ? ' (e você finalmente saiu da casa dos pais)' : ''}. Escova de dente dupla na pia.`;
    }
    if (e === 'juntos') {
      const anel = 5000;
      if (V.dinheiro < anel) return `A aliança custa ${fmt(anel)}. Junte mais um pouco.`;
      com('familia', () => din(-anel));
      if (p.rel < 55 || !P(Math.min(0.95, p.rel / 100 + 0.15))) { p.rel = clamp(p.rel - 8); mod({ feliz: -5 }); return `${p.nome} olhou para a aliança e pediu um tempo. A caixinha voltou para a gaveta.`; }
      p.etapa = 'noivos'; p.desde = anoAtual(); p.rel = clamp(p.rel + 6); mod({ feliz: 8 });
      reg({ icone: '💍', texto: `Ficou ${gp(V, 'noivo', 'noiva')} de ${p.nome}.`, peso: 2, tipo: 'familia' });
      return `💍 ${p.nome} disse sim! Agora é oficial: noivado.`;
    }
    if (e === 'noivos') return casar(p);
    return '';
  }

  // =====================================================================
  //  ADOÇÃO
  // =====================================================================
  const CUSTO_ADOCAO = 6000;
  function adocao() {
    const f = F();
    if (!f) return null;
    const faltam = [];
    if (V.idade < 25) faltam.push('ter 25 anos');
    if (V.idade > 55) faltam.push('ter até 55 anos');
    if (V.moraComPais) faltam.push('ter a sua própria casa');
    if (V.dinheiro < 15000) faltam.push(`ter ${fmt(15000)} de reserva`);
    if (!V.trab && !V.aposentado && !(V.empresas || []).length) faltam.push('ter renda (emprego, negócio ou aposentadoria)');
    if (globalThis.fichaLimpa && !fichaLimpa(8)) faltam.push('ficha limpa');
    if (globalThis.estaPreso && estaPreso()) faltam.push('estar em liberdade');
    if (vivos('filho').length >= 6) faltam.push('ter menos de 6 filhos');
    const a = f.adocao;
    return { pode: !faltam.length && !a, faltam, custo: CUSTO_ADOCAO,
      andamento: a ? { tipo: a.tipo, ano: a.ano, inicio: a.inicio, faltamAnos: Math.max(0, a.ano - anoAtual()) } : null };
  }
  function adotar(tipo) {
    const f = F(), st = adocao();
    if (!st) return '';
    if (st.andamento) return 'O processo de adoção já está em andamento.';
    if (!st.pode) return `Para adotar, falta: ${st.faltam.join(', ')}.`;
    tipo = tipo === 'bebe' ? 'bebe' : 'crianca';
    com('familia', () => din(-CUSTO_ADOCAO));
    const espera = tipo === 'bebe' ? R(2, 3) : R(1, 2);
    f.adocao = { inicio: anoAtual(), ano: anoAtual() + espera, tipo };
    const c = conjuge(); if (c) c.rel = clamp(c.rel + 3);
    return `📋 Vocês entraram na fila da adoção (${tipo === 'bebe' ? 'bebê' : 'criança de 3 a 9 anos'}). Taxas e advogado: ${fmt(CUSTO_ADOCAO)}. Previsão: ${espera} ${espera === 1 ? 'ano' : 'anos'}.`;
  }
  function chegadaAdocao() {
    const f = F(), a = f.adocao;
    if (!a || anoAtual() < a.ano) return;
    f.adocao = null;
    if (V.idade > 62 || (globalThis.estaPreso && estaPreso())) { add('📋 O processo de adoção foi encerrado sem você.', 'dim'); return; }
    const idade = a.tipo === 'bebe' ? R(0, 1) : R(3, 9);
    const sexo = P(0.5) ? 'M' : 'F';
    const n = novaPessoa('filho', { sexo, idade, sobrenome: V.sobrenome, rel: R(60, 85) });
    n.adotado = true;
    if (globalThis.AVATAR && AVATAR.gerar) n.av = AVATAR.gerar(`ad:${n.id}|${n.nome}|${(V.fam && V.fam.id) || ''}`, sexo);
    mod({ feliz: 12 });
    const c = conjuge(); if (c) c.rel = clamp(c.rel + 6);
    reg({ icone: '🧸', texto: `Adotou ${n.nome}${idade ? `, de ${idade} ${idade === 1 ? 'ano' : 'anos'}` : ''}.`, peso: 4, tipo: 'familia' });
    add(`🧸 Chegou o dia: ${n.nome}${idade ? `, ${idade} ${idade === 1 ? 'ano' : 'anos'},` : ''} entrou em casa como ${sexo === 'F' ? 'sua filha' : 'seu filho'}. A família cresceu.`, 'good');
  }

  // =====================================================================
  //  PLANEJAR UM FILHO
  // =====================================================================
  function planejarFilho() {
    if (!V) return null;
    const c = conjuge(), f = F();
    const renda = typeof rendaMensal === 'function' ? rendaMensal() : 0;
    const alvo = Math.max(20000, Math.round(6 * renda));
    const tot = V.dinheiro;
    const emp100 = (V.empresas || []).some((e) => e.dedic === 'total');
    const reserva = { ok: tot >= alvo, nome: 'Reserva de dinheiro', texto: tot >= alvo ? `${fmtCurto(tot)} guardados` : `falta ${fmtCurto(alvo - tot)} (meta ${fmtCurto(alvo)})` };
    const casa = { ok: !V.moraComPais, nome: 'Casa com espaço', texto: V.moraComPais ? 'você ainda mora com os pais' : 'casa própria ou alugada' };
    const tempoOk = usos('horaExtra') === 0 && usos('duro') < 2 && !emp100;
    const tempo = { ok: tempoOk, nome: 'Tempo livre', texto: tempoOk ? 'dá para acompanhar a gravidez e o bebê' : emp100 ? 'você está 100% na empresa' : 'muita hora extra e trabalho duro este ano' };
    const relacao = { ok: !!c && c.rel >= 60, nome: 'Relação boa', texto: c ? `relação ${c.rel}%` : 'sem cônjuge' };
    let motivo = '';
    if (!c) motivo = 'Você precisa estar casado(a).';
    else if (V.idade > 50 || c.idade > 50) motivo = 'Depois dos 50, só pela adoção.';
    else if (usos('p' + c.id) >= 3) motivo = `Você já passou bastante tempo com ${c.nome} este ano.`;
    return { conj: c ? { id: c.id, nome: c.nome } : null, reserva, casa, tempo, relacao,
      pronto: reserva.ok && casa.ok && tempo.ok && relacao.ok, podeTentar: !motivo, motivo,
      plano: f && f.plano ? { ano: f.plano.ano, faltamAnos: Math.max(0, f.plano.ano - anoAtual()) } : null };
  }
  function tentarAgora() {
    const pl = planejarFilho();
    if (!pl) return '';
    if (!pl.podeTentar) return pl.motivo;
    const c = conjuge();
    usar('p' + c.id);
    return terFilho(c);
  }
  function planejarData(anos) {
    const c = conjuge(), f = F();
    if (!c) return 'Você precisa estar casado(a).';
    const n = Math.max(1, Math.min(5, Math.round(+anos || 1)));
    f.plano = { ano: anoAtual() + n, conj: c.id, tent: 0 };
    c.rel = clamp(c.rel + 2);
    return `🗓️ Você e ${c.nome} combinaram: o bebê fica para ${anoAtual() + n}. Até lá, reserva, casa e agenda em ordem.`;
  }
  function anoPlano() {
    const f = F(), pl = f.plano;
    if (!pl || anoAtual() < pl.ano) return;
    const c = V.pessoas.find((p) => p.id === pl.conj && p.vivo && p.tipo === 'conjuge');
    if (!c || V.idade > 50 || c.idade > 50) { f.plano = null; return; }
    const antes = vivos('filho').length;
    const r = terFilho(c);
    if (vivos('filho').length > antes) { f.plano = null; add(`🗓️ Como planejado: ${r}`, 'good'); return; }
    pl.tent++;
    if (pl.tent >= 2) { f.plano = null; add('🗓️ Dois anos tentando no tempo planejado, e nada. Vocês decidiram dar um tempo.', 'dim'); }
    else pl.ano++;
  }

  // =====================================================================
  //  TALENTOS E SONHOS DOS FILHOS
  // =====================================================================
  const TALENTOS = [
    { id: 'musica', ic: '🎵', nome: 'música', peso: (x) => 1 + x.feliz / 100, sonhos: ['artista'] },
    { id: 'esporte', ic: '⚽', nome: 'esporte', peso: (x) => 0.6 + x.saude / 80, sonhos: ['atleta'] },
    { id: 'ciencias', ic: '🔬', nome: 'ciências', peso: (x) => 0.3 + x.intel / 60, sonhos: ['cientista', 'medico'] },
    { id: 'artes', ic: '🎨', nome: 'artes', peso: () => 1, sonhos: ['artista', 'escritor'] },
    { id: 'lideranca', ic: '📣', nome: 'liderança', peso: (x) => 0.6 + x.beleza / 120, sonhos: ['empresario', 'politico'] },
    { id: 'tecnologia', ic: '💻', nome: 'tecnologia', peso: (x) => 0.4 + x.intel / 90, sonhos: ['programador', 'empresario'] },
    { id: 'cuidado', ic: '🩹', nome: 'cuidar dos outros', peso: () => 0.9, sonhos: ['medico', 'professor'] },
    { id: 'palavras', ic: '✍️', nome: 'escrita', peso: (x) => 0.5 + x.intel / 120, sonhos: ['escritor', 'advogado', 'professor'] },
  ];
  const carreira = (x, ids) => !!(x.prof && ids.includes(x.prof.id));
  const SONHOS_F = {
    medico: { ic: '🩺', nome: 'ser médico(a)', curso: 'med', ok: (p, x) => x.curso === 'med' || carreira(x, ['medico', 'medsus']) },
    atleta: { ic: '🏅', nome: 'ser atleta profissional', ok: (p, x, t) => !!t && t.id === 'esporte' && t.nivel >= 75 && p.idade <= 30 && P(0.3) },
    artista: { ic: '🎤', nome: 'viver de arte', ok: (p, x, t) => !!t && (t.id === 'musica' || t.id === 'artes') && t.nivel >= 75 && P(0.25) },
    cientista: { ic: '🔬', nome: 'ser cientista', curso: 'eng', ok: (p, x) => x.form === 3 && x.intel >= 75 && P(0.3) },
    empresario: { ic: '🏪', nome: 'ter o próprio negócio', curso: 'adm', ok: (p, x, t) => p.idade >= 25 && (x.poupanca >= 50000 || (t && t.id === 'lideranca' && t.nivel >= 70)) && P(0.15) },
    programador: { ic: '💻', nome: 'criar programas', curso: 'comp', ok: (p, x) => x.curso === 'comp' || carreira(x, ['dev']) },
    professor: { ic: '🍎', nome: 'ser professor(a)', curso: 'ped', ok: (p, x) => x.curso === 'ped' || carreira(x, ['professor', 'profpub']) },
    advogado: { ic: '⚖️', nome: 'ser advogado(a)', curso: 'dir', ok: (p, x) => x.curso === 'dir' || carreira(x, ['advogado', 'anjud', 'juiz', 'delegado']) },
    escritor: { ic: '📚', nome: 'publicar um livro', ok: (p, x, t) => p.idade >= 20 && !!t && t.nivel >= 70 && P(0.15) },
    politico: { ic: '🗳️', nome: 'entrar para a política', ok: (p, x, t) => p.idade >= 25 && !!t && t.id === 'lideranca' && t.nivel >= 75 && P(0.12) },
  };
  const talentoDef = (id) => TALENTOS.find((t) => t.id === id);
  const INCENTIVO = 3000;
  function sortearTalento(x) {
    const pool = TALENTOS.map((t) => ({ t, w: Math.max(0.2, t.peso(x)) }));
    const tot = pool.reduce((a, b) => a + b.w, 0);
    let r = Math.random() * tot, k = 0;
    while (k < pool.length - 1 && (r -= pool[k].w) > 0) k++;
    return pool[k].t;
  }
  let linhasFilhos = 0;   // diário: no máximo 1 linha por ano sobre talentos e sonhos
  function anoTalento(p) {
    const x = p.fx;
    if (!x) return;
    const h = hs(`${p.id}|${p.nome}`);
    if (!x.talento && p.idade >= 6 + (h % 4)) {
      const t = sortearTalento(x);
      x.talento = { id: t.id, nivel: R(30, 60), idade: p.idade };
      if (p.rel >= 30 && !linhasFilhos++) add(`${t.ic} ${p.nome} mostrou jeito para ${t.nome}. Dá para incentivar na ficha ${gp(p, 'dele', 'dela')}.`, 'good');
    }
    if (x.talento && !x.sonho && p.idade >= 13 + (h % 3)) {
      const t = talentoDef(x.talento.id);
      const id = P(0.75) ? pick(t.sonhos) : pick(Object.keys(SONHOS_F));
      x.sonho = { id, ok: false, idade: p.idade };
      if (p.rel >= 30 && !linhasFilhos++) add(`${SONHOS_F[id].ic} ${p.nome} contou o sonho ${gp(p, 'dele', 'dela')}: ${SONHOS_F[id].nome}.`);
    }
    if (x.talento) {
      let g = R(0, 3);
      if (x.incentivo) {
        if (V.dinheiro >= INCENTIVO && p.idade < 25) { com('familia', () => din(-INCENTIVO)); g += R(3, 7); p.rel = clamp(p.rel + 1); }
        else { x.incentivo = false; if (p.idade < 25 && !linhasFilhos++) add(`Sem dinheiro, as aulas de ${talentoDef(x.talento.id).nome} de ${p.nome} pararam.`, 'bad'); }
      }
      x.talento.nivel = clamp(x.talento.nivel + g);
    }
    if (x.sonho && !x.sonho.ok && p.idade >= 18 && p.idade <= 45) {
      const s = SONHOS_F[x.sonho.id];
      if (s && s.ok(p, x, x.talento)) {
        x.sonho.ok = true; x.sonho.quando = p.idade;
        p.rel = clamp(p.rel + 8); mod({ feliz: 6 });
        reg({ icone: s.ic, texto: `Viu ${p.nome} realizar o sonho de ${s.nome.replace('(a)', gp(p, '', 'a'))}.`, peso: 3, tipo: 'familia' });
        add(`${s.ic} ${p.nome} realizou o sonho de ${s.nome.replace('(a)', gp(p, '', 'a'))}! Você chorou escondido(a).`, 'good');
      }
    }
  }
  function filhoInfo(xp) {
    const p = pess(xp);
    if (!p || !p.fx) return null;
    const x = p.fx, t = x.talento && talentoDef(x.talento.id), s = x.sonho && SONHOS_F[x.sonho.id];
    return { talento: t ? { id: t.id, ic: t.ic, nome: t.nome, nivel: x.talento.nivel } : null,
      sonho: s ? { id: x.sonho.id, ic: s.ic, nome: s.nome.replace('(a)', gp(p, '', 'a')), ok: !!x.sonho.ok } : null,
      incentivo: !!x.incentivo, custoIncentivo: INCENTIVO, adotado: !!p.adotado };
  }
  function incentivar(id) {
    const p = pess(id);
    if (!p || !p.fx || !p.fx.talento) return '';
    const t = talentoDef(p.fx.talento.id);
    if (p.fx.incentivo) { p.fx.incentivo = false; return `Você parou de pagar as aulas de ${t.nome} de ${p.nome}.`; }
    if (p.idade >= 25) return `${p.nome} já é adulto(a) e segue ${gp(p, 'sozinho', 'sozinha')}.`;
    p.fx.incentivo = true; p.rel = clamp(p.rel + 3);
    return `${t.ic} ${p.nome} vai ter aulas de ${t.nome} (${fmt(INCENTIVO)}/ano). O olho brilhou.`;
  }
  const cursoDoSonho = (x) => (x && x.sonho && SONHOS_F[x.sonho.id] && SONHOS_F[x.sonho.id].curso) || null;

  // =====================================================================
  //  PAIS IDOSOS
  // =====================================================================
  const IDADE_CUIDADO = 76;
  const MODOS = {
    sozinho: { ic: '🚪', nome: 'Se vira sozinho(a)', custo: 0, desc: 'Sem gasto, mas a relação esfria e os sustos aumentam.' },
    visitas: { ic: '🚗', nome: 'Visitas toda semana', custo: 2400, desc: 'Gasolina, remédios e domingos juntos. Cansa um pouco.' },
    em_casa: { ic: '🏡', nome: 'Morar com você', custo: 9000, desc: 'Muito perto: a relação cresce, mas pesa no seu tempo e no casamento.' },
    cuidadora: { ic: '🧑‍⚕️', nome: 'Cuidador(a) em casa', custo: 42000, desc: 'Cuidado profissional na casa dele(a). Caro, mas tranquilo.' },
    repouso: { ic: '🏥', nome: 'Casa de repouso', custo: 60000, desc: 'Estrutura completa. No começo vem a mágoa; depois, as visitas de sábado.' },
  };
  const paisVivos = () => V.pessoas.filter((p) => p.vivo && (p.tipo === 'mae' || p.tipo === 'pai'));
  const precisa = (p) => p.idade >= IDADE_CUIDADO && V.idade >= 20;
  const nomeModo = (m, p) => MODOS[m].nome.replace('(a)', gp(p, '', 'a')).replace('dele(a)', gp(p, 'dele', 'dela'));
  function paisInfo() {
    if (!V) return [];
    const f = F();
    return paisVivos().map((p) => { const c = f.cuidado[p.id]; const m = c ? c.modo : 'sozinho';
      return { id: p.id, nome: p.nome, idade: p.idade, rel: p.rel, tipo: p.tipo, precisa: precisa(p), modo: m, nomeModo: nomeModo(m, p), custo: MODOS[m].custo, desde: c ? c.desde : null }; });
  }
  function cuidar(id, modo) {
    const p = pess(id), f = F();
    if (!p || !p.vivo || !MODOS[modo]) return '';
    const c = f.cuidado[p.id] || (f.cuidado[p.id] = { modo: 'sozinho', desde: anoAtual() });
    if (MODOS[modo].custo > Math.max(0, V.dinheiro) + 5000 && modo !== 'sozinho') return `Não dá: ${nomeModo(modo, p).toLowerCase()} custa ${fmt(MODOS[modo].custo)} por ano.`;
    const antes = c.modo;
    c.modo = modo; c.desde = anoAtual(); c.decidido = true; c.novo = true;
    if (modo === 'repouso' && antes !== 'repouso') p.rel = clamp(p.rel - 6);
    if (modo === 'em_casa' && antes !== 'em_casa') { p.rel = clamp(p.rel + 6); const cj = conjuge(); if (cj) cj.rel = clamp(cj.rel - 4); }
    const txt = { sozinho: `${p.nome} vai seguir ${gp(p, 'sozinho', 'sozinha')} em casa. Você torce para o telefone não tocar de madrugada.`,
      visitas: `Domingo virou dia de ${p.nome}: feira, remédios e almoço juntos.`,
      em_casa: `${p.nome} veio morar com você. A casa ficou cheia de rádio AM e cheiro de café.`,
      cuidadora: `Você contratou um(a) cuidador(a) para ${p.nome}. ${fmt(MODOS.cuidadora.custo)} por ano, e o coração mais leve.`,
      repouso: `${p.nome} foi para uma casa de repouso. Na despedida, ${gp(p, 'ele', 'ela')} não olhou para trás.` }[modo];
    return `${MODOS[modo].ic} ${txt}`;
  }
  function modalCuidado(p) {
    return { titulo: `🧓 ${p.nome} precisa de você`, cat: 'familia',
      texto: `${p.tipo === 'mae' ? 'Sua mãe' : 'Seu pai'}, ${p.nome}, tem ${p.idade} anos e já não dá conta de tudo ${gp(p, 'sozinho', 'sozinha')}. Como vai ser daqui para a frente?`,
      opcoes: ['visitas', 'em_casa', 'cuidadora', 'repouso', 'sozinho'].map((m) => ({ t: `${MODOS[m].ic} ${nomeModo(m, p)}${MODOS[m].custo ? ` (${fmtCurto(MODOS[m].custo)}/ano)` : ''}`, ruim: m === 'sozinho',
        off: MODOS[m].custo > Math.max(0, V.dinheiro) + 5000, f: () => cuidar(p.id, m) })) };
  }
  function anoPais() {
    const f = F();
    let avisou = false;
    // pais que se foram: o cuidado vira lembrança
    for (const id of Object.keys(f.cuidado)) {
      const p = V.pessoas.find((x) => x.id === +id);
      if (p && p.vivo) continue;
      const c = f.cuidado[id];
      delete f.cuidado[id];
      if (!p || !c.decidido) continue;
      const anos = anoAtual() - (c.desde || anoAtual());
      if (['visitas', 'em_casa', 'cuidadora'].includes(c.modo) && anos >= 1) reg({ icone: '🫶', texto: `Cuidou de ${p.nome} até o fim.`, peso: 3, tipo: 'familia' });
      else if (c.modo === 'sozinho' && globalThis.DESTINO && DESTINO.caminho) DESTINO.caminho(`${p.nome} passou os últimos anos ${gp(p, 'sozinho', 'sozinha')}. E se você tivesse estado mais perto?`);
    }
    for (const p of paisVivos()) {
      if (!precisa(p)) continue;
      let c = f.cuidado[p.id];
      if (!c) {
        c = f.cuidado[p.id] = { modo: 'sozinho', desde: anoAtual(), decidido: false };
        if (!avisou) { avisou = true; add(`🧓 ${p.nome} (${p.idade}) já não dá conta de tudo ${gp(p, 'sozinho', 'sozinha')}. Decida os cuidados na ficha ${gp(p, 'dele', 'dela')}.`, 'dim'); }
      }
      if (!c.decidido && podeModal()) { usarCota(); fila.push(modalCuidado(p)); }
      // efeitos do ano (o ano em que começou já conta)
      const m = MODOS[c.modo];
      if (m.custo) {
        if (V.dinheiro < m.custo) { c.modo = 'visitas'; if (m.custo > MODOS.visitas.custo) add(`Sem dinheiro para ${nomeModo(Object.keys(MODOS).find((k) => MODOS[k] === m), p).toLowerCase()}, ${p.nome} voltou a depender das suas visitas.`, 'bad'); }
        com('familia', () => din(-MODOS[c.modo].custo));
      }
      switch (c.modo) {
        case 'sozinho': p.rel = clamp(p.rel - 3); if (P(0.12)) { mod({ feliz: -4 }); if (!avisou) { avisou = true; add(`🚑 ${p.nome} caiu em casa e passou horas no chão até o vizinho ouvir.`, 'bad'); } } break;
        case 'visitas': p.rel = clamp(p.rel + 3); mod({ feliz: -1 }); break;
        case 'em_casa': { p.rel = clamp(p.rel + 5); mod({ feliz: -2 }); const cj = conjuge(); if (cj) cj.rel = clamp(cj.rel - 2); break; }
        case 'cuidadora': p.rel = clamp(p.rel + 2); break;
        case 'repouso': p.rel = clamp(p.rel + (c.novo ? 0 : 1)); break;
      }
      c.novo = false;
    }
  }

  // =====================================================================
  //  FICHA DA PESSOA (entra pelo BALANCO.opcoesPessoa do app.js)
  // =====================================================================
  function opcoesPessoa(p) {
    const op = [];
    if (!V || !p || !p.vivo || V.morto) return op;
    if (p.tipo === 'parceiro' && V.idade >= 18 && p.idade >= 18) {
      const e = etapa(p);
      if (e && e.proxima) op.push({ t: e.proxima.t, f: () => { const k = 'p' + p.id; if (usos(k) >= 3) return `Você já passou bastante tempo com ${p.nome} este ano.`; usar(k); return avancar(p.id); } });
    }
    if ((p.tipo === 'mae' || p.tipo === 'pai') && precisa(p)) {
      op.push({ t: `🧓 Cuidados de ${p.nome}`, f: () => { fila.push(modalCuidado(p)); return ''; } });
    }
    return op;
  }

  // =====================================================================
  //  GANCHOS
  // =====================================================================
  MODULOS.push({
    id: 'familia2',
    init() {
      if (globalThis.BALANCO && BALANCO.CATS && !BALANCO.CATS.familia) BALANCO.CATS.familia = { ic: '👨‍👩‍👧', nome: 'Família' };
      const np0 = novaPessoa;
      novaPessoa = function (tipo) {
        const p = np0.apply(this, arguments);
        try { if (p && tipo === 'parceiro' && V) { p.etapa = 'namoro'; p.desde = anoAtual(); p.namoro = p.desde; } if (p && tipo === 'conjuge' && V && p.desde === undefined) p.desde = anoAtual() - Math.max(0, Math.min(40, p.idade - 26)); } catch (e) { console.error('familia2', e); }
        return p;
      };
      const c0 = casar;
      casar = function (p) {
        const antes = p ? p.desde : undefined;
        const r = c0.apply(this, arguments);
        try { if (V && p && p.tipo === 'conjuge') { p.namoro = p.namoro || antes || anoAtual(); p.desde = anoAtual(); p.etapa = 'casados'; } } catch (e) { console.error('familia2', e); }
        return r;
      };
      if (globalThis.BALANCO && typeof BALANCO.opcoesPessoa === 'function') {
        const o0 = BALANCO.opcoesPessoa;
        BALANCO.opcoesPessoa = function (p) {
          let a = [];
          try { a = opcoesPessoa(p); } catch (e) { console.error('familia2', e); }
          return a.concat(o0.apply(this, arguments) || []);
        };
      }
    },
    migrar() {
      if (!V) return;
      F();
      V.pessoas.forEach((p) => {
        if (!p.vivo) return;
        if (p.tipo === 'parceiro') { if (!ETAPAS[p.etapa] || p.etapa === 'casados') p.etapa = 'namoro'; if (typeof p.desde !== 'number') p.desde = anoAtual(); if (!p.namoro) p.namoro = p.desde; }
        if (p.tipo === 'conjuge' && typeof p.desde !== 'number') p.desde = p.fin && typeof p.fin.desde === 'number' ? anoAtual() - (V.idade - p.fin.desde) : anoAtual();
      });
    },
    nascer() { V.fam2 = { adocao: null, plano: null, cuidado: {} }; },
    herdar() { V.fam2 = { adocao: null, plano: null, cuidado: {} }; },
    ano() {
      if (!V || V.morto || !F()) return;
      linhasFilhos = 0;
      try {
        // casal: quem mora junto briga menos com o tempo; noivado eterno cansa
        const pa = V.pessoas.find((p) => p.vivo && p.tipo === 'parceiro');
        if (pa && (pa.etapa === 'juntos' || pa.etapa === 'noivos')) pa.rel = clamp(pa.rel + 1);
        if (pa && pa.etapa === 'noivos' && anoAtual() - pa.desde >= 4) pa.rel = clamp(pa.rel - 3);
        chegadaAdocao();
        anoPlano();
        vivos('filho').forEach(anoTalento);
        anoPais();
      } catch (e) { console.error('familia2', e); }
    },
  });

  globalThis.FAMILIA2 = {
    etapa, avancar, opcoesPessoa, adocao, adotar,
    cancelarAdocao() { const f = F(); if (!f || !f.adocao) return ''; f.adocao = null; return 'Você saiu da fila da adoção.'; },
    planejarFilho, tentarAgora, planejarData,
    cancelarPlano() { const f = F(); if (!f || !f.plano) return ''; f.plano = null; return 'O plano do bebê ficou para depois.'; },
    filho: filhoInfo, incentivar, pais: paisInfo, cuidar, MODOS, cursoDoSonho,
    tempoJuntos: (x) => { const e = etapa(x); return e ? { anos: e.anos, texto: e.texto } : null; },
  };
  globalThis.FAMILIA = Object.assign(globalThis.FAMILIA || {}, { planejar: planejarFilho, adotar, etapa });
})();
