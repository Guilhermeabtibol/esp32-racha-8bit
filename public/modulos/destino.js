// =====================================================================
//  Módulo: destino (sonhos de vida, momentos marcantes e retrospectiva)
//  Estado em V.destino. Expõe globalThis.DESTINO para a interface
//  (destino-ui.js) e para os arcos (arcos.js). Não edita outros módulos:
//  os momentos saem da comparação do estado antes/depois.
// =====================================================================
'use strict';
(function () {
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // modal seguro: entra na fila e abre assim que não houver outro na tela
  function abrirModal(m) {
    fila.push(m);
    Promise.resolve().then(() => { if (!modalAberto && fila.length) proximoModal(); });
  }

  // sorteio com semente (título e epitáfio não mudam a cada render)
  function semente(txt) {
    let h = 2166136261;
    for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  const pickS = (rnd, a) => a[Math.floor(rnd() * a.length)];

  // ---------- leituras do estado dos outros sistemas (todas toleram ausência)
  const mandatos = () => (V.soc && V.soc.pol && V.soc.pol.mandatos) || [];
  const cargoPol = (id) => (globalThis.__soc && __soc.cargoPol ? __soc.cargoPol(id) : null);
  const nivelPol = () => Math.max(0, ...mandatos().map((m) => (cargoPol(m) || { nivel: 0 }).nivel));
  const nomeCargoPol = (id) => { const c = cargoPol(id); return c ? g(c.m, c.f) : id; };
  const jaFoi = (id, nivel = 0) => !!((V.trab && V.trab.id === id && (V.trab.nivel || 0) >= nivel) || (V.exp && V.exp[id] && V.exp[id].nivel >= nivel));
  const seguidores = () => (V.pers && V.pers.rede && V.pers.rede.seg) || 0;
  const filhos = () => V.pessoas.filter((p) => p.tipo === 'filho');
  const netos = () => V.pessoas.filter((p) => p.tipo === 'neto');
  const empresas = () => V.empresas || [];
  const valorEmp = (e) => { try { return valorEmpresa(e); } catch (_) { return 0; } };
  const paises = () => (V.local && V.local.paises ? V.local.paises.length : 1);
  const idiomasFluentes = () => (V.local && V.local.idiomas ? Object.values(V.local.idiomas).filter((x) => x >= 60).length : 0);
  const preso = () => !!(V.soc && V.soc.preso);
  const topoDe = (id) => { const e = empregoPorId(id); return e ? e.cargos.length - 1 : 99; };
  const temT = (id) => (typeof temTraco === 'function' ? temTraco(id) : false);
  const logTem = (re) => V.log.some((e) => e.linhas.some((l) => re.test(l.t)));

  // =====================================================================
  //  SONHOS
  // =====================================================================
  // marco: { id, nome, acao (o próximo passo escrito como ação), ok() }
  const SONHOS = [
    { id: 'pais', icone: '🏛️', nome: 'Mudar o país', frase: 'Um dia o Brasil vai ouvir o seu discurso de posse.',
      titulo: ['Presidente', 'Presidenta'],
      peso: () => 1 + (temT('carismatico') ? 0.6 : 0) + (temT('ambicioso') ? 0.3 : 0) + (V.fama > 20 ? 0.3 : 0) - (temT('timido') ? 0.5 : 0),
      marcos: [
        { id: 'partido', nome: 'Filiar-se a um partido', acao: 'filiar-se a um partido — aba Fazer › Política', ok: () => !!(V.soc && V.soc.pol && V.soc.pol.partido) || mandatos().length > 0 },
        { id: 'vereador', nome: 'Primeiro mandato', prog: () => ((V.soc && V.soc.pol && V.soc.pol.campanhas) ? 0.5 : 0),  acao: 'candidatar-se a vereador(a) — aba Fazer › Política', ok: () => nivelPol() >= 1 },
        { id: 'regional', nome: 'Prefeito(a) ou deputado(a)', acao: 'eleger-se prefeito(a) ou deputado(a) — aba Fazer › Política', ok: () => nivelPol() >= 2 },
        { id: 'estado', nome: 'Governador(a) ou senador(a)', acao: 'chegar a governador(a) ou senador(a) — aba Fazer › Política', ok: () => nivelPol() >= 4 },
        { id: 'presidente', nome: 'Presidente da República', acao: 'disputar a Presidência — aba Fazer › Política', ok: () => mandatos().includes('presidente') },
      ] },
    { id: 'justica', icone: '⚖️', nome: 'Fazer justiça', frase: 'Martelo na mão e a balança sempre equilibrada.',
      titulo: ['Desembargador', 'Desembargadora'],
      peso: () => 1 + (V.st.intel > 65 ? 0.4 : 0) + (temT('honesto') ? 0.5 : 0) + (V.edu.nota > 72 ? 0.3 : 0) + (temT('esquentado') ? -0.3 : 0),
      marcos: [
        { id: 'direito', nome: 'Formar-se em Direito', prog: () => (V.edu.facul && V.edu.facul.curso === 'dir' ? V.edu.facul.ano / 5 : 0),  acao: 'passar no vestibular de Direito e se formar — aba Carreira › Estudos', ok: () => V.edu.cursos.includes('dir') },
        { id: 'oab', nome: 'Advogar ou virar analista judiciário(a)', acao: 'trabalhar num escritório de advocacia ou passar para analista judiciário — aba Carreira', ok: () => jaFoi('advogado') || jaFoi('anjud') || jaFoi('delegado') || jaFoi('juiz') },
        { id: 'toga', nome: 'Delegado(a) ou juiz(a)', acao: 'passar no concurso de delegado(a) ou juiz(a) — aba Carreira › Concursos', ok: () => jaFoi('delegado') || jaFoi('juiz') },
        { id: 'desembargo', nome: 'Desembargador(a)', acao: 'chegar a desembargador(a) — tempo de casa e boas promoções', ok: () => jaFoi('juiz', 3) || jaFoi('advogado', 3) },
      ] },
    { id: 'imperio', icone: '🏙️', nome: 'Construir um império', frase: 'Seu sobrenome vai virar marca, placa e logotipo.',
      titulo: ['Magnata', 'Magnata'],
      peso: () => 1 + (temT('ambicioso') ? 0.6 : 0) + (temT('aventureiro') ? 0.3 : 0) + (temT('economico') ? 0.2 : 0) + (temT('preguicoso') ? -0.4 : 0),
      marcos: [
        { id: 'negocio', nome: 'Abrir o primeiro negócio', acao: 'abrir um negócio — aba Carreira › Negócios', ok: () => (V.marcos.negocios || 0) > 0 || empresas().length > 0 },
        { id: 'unidades', nome: 'Empresa com 3 unidades', prog: () => Math.max(0, ...empresas().map((e) => e.filiais)) / 3,  acao: 'abrir filiais até ter 3 unidades — toque na sua empresa', ok: () => empresas().some((e) => e.filiais >= 3) },
        { id: 'milhao', nome: 'Empresa de R$ 1 milhão', prog: () => Math.max(0, ...empresas().map(valorEmp)) / 1e6,  acao: 'fazer uma empresa valer R$ 1 milhão — reputação, unidades e caixa', ok: () => empresas().some((e) => valorEmp(e) >= 1e6) },
        { id: 'dezmilhoes', nome: 'Empresa de R$ 10 milhões', prog: () => Math.max(0, ...empresas().map(valorEmp)) / 1e7,  acao: 'fazer uma empresa valer R$ 10 milhões — pense grande (construtora?)', ok: () => empresas().some((e) => valorEmp(e) >= 1e7) },
      ] },
    { id: 'fama', icone: '🌟', nome: 'Ser conhecido(a) por todos', frase: 'Seu nome no trending topics, de preferência por um bom motivo.',
      titulo: ['Celebridade', 'Celebridade'],
      peso: () => 1 + (temT('artistico') ? 0.6 : 0) + (temT('carismatico') ? 0.3 : 0) + (V.st.beleza > 72 ? 0.3 : 0) + (V.fama > 10 ? 0.3 : 0) + (logTem(/aplaudido\(a\) de pé|banda viralizou/) ? 0.4 : 0) - (temT('timido') ? 0.6 : 0),
      marcos: [
        { id: 'dezmil', nome: '10 mil seguidores', prog: () => Math.log10(seguidores() + 1) / 4,  acao: 'chegar a 10 mil seguidores — aba Fazer › Perfil e redes sociais', ok: () => seguidores() >= 1e4 },
        { id: 'milhao', nome: '1 milhão de seguidores', prog: () => (Math.log10(seguidores() + 1) - 4) / 2,  acao: 'chegar a 1 milhão de seguidores — poste com frequência', ok: () => seguidores() >= 1e6 },
        { id: 'dezmi', nome: '10 milhões de seguidores', prog: () => seguidores() / 1e7,  acao: 'chegar a 10 milhões de seguidores — viralize!', ok: () => seguidores() >= 1e7 },
        { id: 'fama90', nome: 'Fama 90', prog: () => V.fama / 90,  acao: 'chegar a fama 90 — o Brasil inteiro tem que saber quem você é', ok: () => V.fama >= 90 },
      ] },
    { id: 'vidas', icone: '🩺', nome: 'Salvar vidas', frase: 'Jaleco branco, plantão longo e muita gente te agradecendo.',
      titulo: ['Lenda da medicina', 'Lenda da medicina'],
      peso: () => 1 + (V.st.intel > 70 ? 0.5 : 0) + (temT('genio') ? 0.4 : 0) + (logTem(/1º lugar na feira|olimpíada de matemática/) ? 0.4 : 0) + (temT('preguicoso') ? -0.3 : 0),
      marcos: [
        { id: 'medicina', nome: 'Formar-se em Medicina', prog: () => (V.edu.facul && V.edu.facul.curso === 'med' ? V.edu.facul.ano / 6 : 0),  acao: 'passar em Medicina e se formar — aba Carreira › Estudos', ok: () => V.edu.cursos.includes('med') },
        { id: 'jaleco', nome: 'Atender no SUS ou num hospital', acao: 'trabalhar como médico(a) num hospital ou no SUS — aba Carreira', ok: () => jaFoi('medico') || jaFoi('medsus') },
        { id: 'pos', nome: 'Concluir uma pós-graduação', acao: 'concluir uma pós-graduação — aba Carreira › Estudos', ok: () => V.edu.cursos.includes('med') && (V.edu.posFeitas || []).length > 0 },
        { id: 'referencia', nome: 'Chefe de cirurgia ou topo do SUS', acao: 'chegar ao topo: chefe de cirurgia ou médico(a) do SUS especial', ok: () => jaFoi('medico', topoDe('medico')) || jaFoi('medsus', topoDe('medsus')) },
      ] },
    { id: 'familia', icone: '👨‍👩‍👧‍👦', nome: 'Uma família grande e unida', frase: 'Mesa cheia no domingo e briga pelo último pedaço de lasanha.',
      titulo: ['Patriarca', 'Matriarca'],
      peso: () => 1 + (temT('caseiro') ? 0.7 : 0) + (temT('romantico') ? 0.5 : 0) + (temT('aventureiro') ? -0.3 : 0),
      marcos: [
        { id: 'casar', nome: 'Casar', prog: () => (parceiro() ? 0.5 : 0),  acao: 'namorar e pedir em casamento — aba Pessoas', ok: () => V.pessoas.some((p) => p.tipo === 'conjuge') || !!(V.destino && V.destino.flags && V.destino.flags.casou) },
        { id: 'tres', nome: 'Ter 3 filhos', prog: () => filhos().length / 3,  acao: 'ter 3 filhos — toque no seu cônjuge na aba Pessoas', ok: () => filhos().length >= 3 },
        { id: 'formados', nome: '3 filhos formados', prog: () => filhos().filter((p) => p.fx && p.fx.form >= 3).length / 3,  acao: 'ver 3 filhos formados na faculdade — ajude nos estudos e prometa pagar a faculdade', ok: () => filhos().filter((p) => p.fx && p.fx.form >= 3).length >= 3 },
        { id: 'netos', nome: '6 netos e a família unida', prog: () => netos().length / 6,  acao: 'ter 6 netos e manter a relação com eles lá em cima', ok: () => { const n = netos().filter((p) => p.vivo); return n.length >= 6 && n.reduce((s, p) => s + p.rel, 0) / n.length >= 60; } },
      ] },
    { id: 'mundo', icone: '🌍', nome: 'Ver o mundo', frase: 'Passaporte carimbado e saudade de lugares que nem são seus.',
      titulo: ['Cidadão do mundo', 'Cidadã do mundo'],
      peso: () => 1 + (temT('aventureiro') ? 0.8 : 0) + (logTem(/intercâmbio|6 meses em/) ? 0.4 : 0) - (temT('caseiro') ? 0.5 : 0),
      marcos: [
        { id: 'viagens', nome: '5 viagens', prog: () => (V.marcos.viagens || 0) / 5,  acao: 'fazer 5 viagens — aba Fazer › Viajar', ok: () => (V.marcos.viagens || 0) >= 5 },
        { id: 'fora', nome: 'Morar fora do Brasil', acao: 'morar em outro país — aba Bens › Onde você mora', ok: () => paises() >= 2 },
        { id: 'idiomas', nome: 'Fluência em 2 idiomas', prog: () => (V.local && V.local.idiomas ? Object.values(V.local.idiomas).map((x) => Math.min(1, x / 60)).sort((a, b) => b - a).slice(0, 2).reduce((a, x) => a + x, 0) / 2 : 0),  acao: 'chegar a 60% em 2 idiomas — aba Fazer › Curso de idioma', ok: () => idiomasFluentes() >= 2 },
        { id: 'tres', nome: 'Morar em 3 países', prog: () => (paises() - 1) / 2,  acao: 'morar em 3 países (o Brasil conta) — aba Bens › Onde você mora', ok: () => paises() >= 3 },
      ] },
    { id: 'liberdade', icone: '🏝️', nome: 'Liberdade financeira', frase: 'Acordar sem despertador e com o boleto já pago.',
      titulo: ['Rentista', 'Rentista'],
      peso: () => 1 + (temT('economico') ? 0.7 : 0) + (temT('preguicoso') ? 0.4 : 0) - (temT('gastador') ? 0.4 : 0),
      marcos: [
        { id: 'reserva', nome: 'Sem dívidas e R$ 50 mil guardados', prog: () => (V.dinheiro + totalInvest()) / 5e4,  acao: 'ficar sem dívida e juntar R$ 50 mil — aba Bens › Investimentos', ok: () => V.idade >= 18 && V.dinheiro >= 0 && V.dinheiro + totalInvest() >= 5e4 },
        { id: 'meio', nome: 'R$ 500 mil de patrimônio', prog: () => patrimonio() / 5e5,  acao: 'chegar a R$ 500 mil de patrimônio — invista todo ano', ok: () => patrimonio() >= 5e5 },
        { id: 'renda', nome: 'Viver de renda', acao: 'ter renda passiva maior que as contas do ano — dividendos e aluguéis', ok: () => !!V.marcos.vivendoDeRenda },
        { id: 'livre', nome: 'Parar de trabalhar antes dos 45', acao: 'parar de trabalhar antes dos 45, vivendo de renda', ok: () => V.idade <= 45 && V.idade >= 20 && !V.trab && !!V.marcos.vivendoDeRenda && patrimonio() >= 1e6 },
      ] },
  ];
  const sonhoPorId = (id) => SONHOS.find((s) => s.id === id);

  // =====================================================================
  //  ESTADO
  // =====================================================================
  function novoDestino(idade) {
    return { sonho: null, marcos: {}, momentos: [], decada: Math.floor((idade || 0) / 10), pausar: false,
      prox: (idade || 0) >= 12 ? (idade || 0) + 1 : R(12, 16), recusas: 0, crise: false, abandonado: null, herdado: false,
      legado: null, caminhos: [], flags: {}, felizSoma: 0, felizN: 0, snap: null, retro: null };
  }
  const D = () => (V && V.destino) || null;

  function migrarDestino() {
    if (!V) return;
    const base = novoDestino(V.idade);
    if (!V.destino || typeof V.destino !== 'object') { V.destino = base; return; }
    V.destino = Object.assign(base, V.destino);
    const d = V.destino;
    if (!Array.isArray(d.momentos)) d.momentos = [];
    if (!Array.isArray(d.caminhos)) d.caminhos = [];
    if (!d.marcos || typeof d.marcos !== 'object') d.marcos = {};
    if (!d.flags || typeof d.flags !== 'object') d.flags = {};
    if (d.sonho && !sonhoPorId(d.sonho)) d.sonho = null;
  }

  // =====================================================================
  //  MOMENTOS
  // =====================================================================
  const MAX_MOMENTOS = 60;
  function registrar(m) {
    const d = D();
    if (!d || !m || !m.texto) return null;
    const x = { idade: m.idade !== undefined ? m.idade : V.idade, ano: m.ano || anoAtual(), icone: m.icone || '✨', texto: String(m.texto),
      peso: Math.max(1, Math.min(5, Math.round(m.peso || 1))), tipo: m.tipo || 'geral' };
    d.momentos.push(x);
    if (d.momentos.length > MAX_MOMENTOS) {
      // sai o de menor peso (o mais antigo entre eles)
      let k = 0;
      d.momentos.forEach((y, i) => { if (y.peso < d.momentos[k].peso) k = i; });
      d.momentos.splice(k, 1);
    }
    if (x.peso >= 3) d.pausar = true;
    return x;
  }
  function caminho(texto, idade) {
    const d = D();
    if (!d || !texto) return;
    if (d.caminhos.some((c) => c.texto === texto)) return;
    d.caminhos.push({ idade: idade !== undefined ? idade : V.idade, texto: String(texto) });
    if (d.caminhos.length > 12) d.caminhos.shift();
  }

  // ---------- retrato do estado para comparar antes/depois
  function retrato() {
    const vivosChave = {};
    V.pessoas.forEach((p) => { if (p.vivo && ['mae', 'pai', 'conjuge', 'filho'].includes(p.tipo)) vivosChave[p.id] = p.tipo; });
    const emp = {};
    empresas().forEach((e) => (emp[e.uid] = e.nome));
    return {
      trab: V.trab ? { id: V.trab.id, nivel: V.trab.nivel || 0, cargo: V.trab.cargo, publico: !!V.trab.publico } : null,
      mand: mandatos().length,
      filhos: filhos().map((p) => p.id), netos: netos().length,
      conj: V.pessoas.filter((p) => p.tipo === 'conjuge').map((p) => p.id),
      vivos: vivosChave, preso: preso(), emp,
      loteria: !!V.marcos.loteria, cancel: !!(V.pers && V.pers.rede && V.pers.rede.cancelado),
      cursos: V.edu.cursos.length, apos: !!V.aposentado, paises: paises(),
    };
  }
  const logAno = () => { const e = V.log[V.log.length - 1]; return e && e.idade === V.idade ? e.linhas.map((l) => l.t).join(' \n ') : ''; };
  const nomeDe = (id) => { const p = V.pessoas.find((x) => x.id === id); return p ? p.nome : 'alguém'; };

  function comparar(a, b) {
    const d = D(), f = d.flags;
    const out = [];
    const reg = (icone, texto, peso, tipo) => out.push({ icone, texto, peso, tipo });
    // trabalho
    if (b.trab && (!a.trab || a.trab.id !== b.trab.id) && f.ultTrab !== b.trab.id + ':' + b.trab.nivel) {
      if (b.trab.publico) reg(b.trab.id === 'juiz' ? '⚖️' : '🏛️', `Tomou posse como ${b.trab.cargo}.`, b.trab.id === 'juiz' || b.trab.id === 'delegado' ? 4 : 3, 'posse');
      else if (!f.emprego) reg('💼', `Primeiro emprego: ${b.trab.cargo}.`, 2, 'emprego');
      f.emprego = true;
    }
    if (b.trab && a.trab && a.trab.id === b.trab.id && b.trab.nivel > a.trab.nivel) {
      const topo = topoDe(b.trab.id);
      if (b.trab.nivel >= topo && topo > 0) reg('🧗', `Chegou ao topo da carreira: ${b.trab.cargo}.`, b.trab.cargo === 'CEO' || b.trab.cargo === 'Desembargador' ? 5 : 4, 'topo');
      else if (!b.trab.publico) reg('📈', `${g('Promovido', 'Promovida')} a ${b.trab.cargo}.`, 2, 'promocao');
    }
    if (a.trab && !b.trab && !b.apos && /demitido|exonera/.test(logAno())) reg('📦', `Perdeu o cargo de ${a.trab.cargo}.`, 2, 'demissao');
    if (b.trab) f.ultTrab = b.trab.id + ':' + b.trab.nivel;
    // política
    if (b.mand > a.mand) {
      const id = mandatos()[mandatos().length - 1], c = cargoPol(id), n = c ? c.nivel : 1;
      reg(id === 'presidente' ? '🇧🇷' : '🗳️', `${g('Eleito', 'Eleita')} ${nomeCargoPol(id).toLowerCase()}.`, id === 'presidente' ? 5 : n >= 2 ? 4 : 3, id === 'presidente' ? 'presidente' : 'eleito');
    }
    // família
    const novos = b.filhos.filter((id) => !a.filhos.includes(id));
    novos.forEach((id) => { reg('👶', `Nasceu ${nomeDe(id)}.`, f.filho ? 3 : 4, 'filho'); f.filho = true; });
    if (b.netos > a.netos && !f.neto) { f.neto = true; reg('👵', `Virou ${g('avô', 'avó')}.`, 3, 'neto'); }
    b.conj.filter((id) => !a.conj.includes(id)).forEach((id) => { f.casou = true; reg('💍', `Casou com ${nomeDe(id)}.`, 4, 'casou'); });
    a.conj.filter((id) => !b.conj.includes(id)).forEach((id) => { const p = V.pessoas.find((x) => x.id === id); if (p && p.tipo === 'ex') reg('📄', `Divorciou-se de ${p.nome}.`, 2, 'divorcio'); });
    for (const id in a.vivos) {
      if (b.vivos[id]) continue;
      const p = V.pessoas.find((x) => x.id === +id);
      if (!p || p.vivo) continue;
      const t = a.vivos[id];
      if (t === 'mae' || t === 'pai') reg('🕯️', `Perdeu ${t === 'mae' ? 'a mãe' : 'o pai'}, ${p.nome}.`, 4, 'luto_pais');
      else if (t === 'conjuge') reg('🕯️', `Perdeu o grande amor, ${p.nome}.`, 5, 'luto_conj');
      else if (t === 'filho') reg('🕯️', `Perdeu ${p.sexo === 'F' ? 'a filha' : 'o filho'} ${p.nome}.`, 5, 'luto_filho');
    }
    // justiça e dinheiro
    if (b.preso && !a.preso) reg('🔒', g('Foi preso.', 'Foi presa.'), 4, 'preso');
    if (!b.preso && a.preso) reg('🔓', 'Saiu da prisão.', 3, 'solto');
    const novasEmp = Object.keys(b.emp).filter((k) => !(k in a.emp));
    novasEmp.forEach((k) => { reg('🏪', `Abriu ${b.emp[k]}.`, f.negocio ? 2 : 3, 'negocio'); f.negocio = true; });
    const foram = Object.keys(a.emp).filter((k) => !(k in b.emp));
    if (foram.length && /faliu/.test(logAno())) foram.forEach((k) => reg('💥', `${a.emp[k]} faliu.`, 4, 'falencia'));
    if (b.loteria && !a.loteria) reg('🎟️', 'Ganhou na loteria!', 5, 'loteria');
    if (b.cancel && !a.cancel) reg('🚫', g('Foi cancelado na internet.', 'Foi cancelada na internet.'), 3, 'cancelado');
    if (b.cursos > a.cursos) { const c = cursoPorId(V.edu.cursos[V.edu.cursos.length - 1]); reg('🎓', `Formou-se em ${c ? c.nome : 'um curso superior'}.`, f.formou ? 2 : 3, 'formou'); f.formou = true; }
    if (b.apos && !a.apos) reg('🏖️', 'Aposentou-se.', 3, 'aposentou');
    if (b.paises > a.paises) reg('✈️', `Foi morar em ${V.cidade}.`, 3, 'mundo');
    // marcos de dinheiro e fama (uma vez na vida)
    const pat = patrimonio();
    if (pat >= 1e6 && !f.mi1) { f.mi1 = true; reg('💰', 'Chegou ao primeiro milhão.', 3, 'milhao'); }
    if (pat >= 1e7 && !f.mi10) { f.mi10 = true; reg('🤑', 'Passou dos R$ 10 milhões.', 4, 'milhao'); }
    if (V.fama >= 75 && !f.famoso) { f.famoso = true; reg('🌟', 'Virou rosto conhecido no país inteiro.', 3, 'fama'); }
    return out;
  }

  // ---------- marcos do sonho
  function checarMarcos(silencioso) {
    const d = D(), s = d && sonhoPorId(d.sonho);
    if (!s) return [];
    const novos = [];
    for (const m of s.marcos) {
      if (d.marcos[m.id] !== undefined) continue;
      let ok = false;
      try { ok = m.ok(); } catch (_) { ok = false; }
      if (ok) { d.marcos[m.id] = V.idade; novos.push(m); }
    }
    if (!novos.length || silencioso) return novos;
    const ultimo = s.marcos[s.marcos.length - 1];
    const fim = novos.includes(ultimo);
    novos.forEach((m) => registrar({ icone: s.icone, texto: m === ultimo ? `Realizou o sonho: ${s.nome.charAt(0).toLowerCase() + s.nome.slice(1)}!` : `Marco do sonho: ${m.nome.charAt(0).toLowerCase() + m.nome.slice(1)}.`, peso: m === ultimo ? 5 : 3, tipo: m === ultimo ? 'sonho' : 'marco' }));
    d.pausar = true;
    const feitos = s.marcos.filter((m) => d.marcos[m.id] !== undefined).length;
    const prox = proximoMarco(s);
    abrirModal({
      titulo: fim ? `${s.icone} Sonho realizado!` : `${s.icone} Marco do sonho!`,
      texto: fim
        ? `${novos.map((m) => m.nome).join(' · ')}. Você conseguiu: ${s.nome.toLowerCase()}. ${pick(['Pode chorar, ninguém está olhando.', 'A criança que sonhou isso aos 14 está pulando de alegria.', 'Daqui pra frente, é tudo lucro.'])}`
        : `${novos.map((m) => m.nome).join(' · ')}. ${feitos} de ${s.marcos.length} marcos de "${s.nome}".${prox ? ` Próximo: ${prox.acao}.` : ''}`,
      classe: 'momento', momento: { peso: fim ? 5 : 3 },
      opcoes: [{ t: fim ? 'Que vida! 🎉' : 'Bora pro próximo! 💪' }],
    });
    return novos;
  }
  const proximoMarco = (s) => s.marcos.find((m) => V.destino.marcos[m.id] === undefined) || null;

  // compara o estado com o último retrato, registra momentos e confere marcos
  let verificando = false;
  function verificar() {
    const d = D();
    if (!d || verificando || V.morto && d.retro) return;
    verificando = true;
    try {
      const agora = retrato();
      let mudou = false;
      if (d.snap) {
        const ms = comparar(d.snap, agora);
        ms.forEach((m) => registrar(m));
        mudou = ms.length > 0;
      }
      d.snap = agora;
      if (!V.morto && checarMarcos().length) mudou = true;
      if (mudou && !V.morto) save();
    } finally { verificando = false; }
  }

  // =====================================================================
  //  OFERTA DE SONHO, CRISE DOS 40 E HERDEIRO
  // =====================================================================
  function sortearSonhos(n, sem = []) {
    const pool = SONHOS.filter((s) => !sem.includes(s.id)).map((s) => ({ s, w: Math.max(0.3, s.peso()) }));
    const out = [];
    while (out.length < n && pool.length) {
      const tot = pool.reduce((a, x) => a + x.w, 0);
      let r = Math.random() * tot, k = 0;
      while (k < pool.length - 1 && (r -= pool[k].w) > 0) k++;
      out.push(pool.splice(k, 1)[0].s);
    }
    return out;
  }

  function escolher(id, ofertados, herdado) {
    const d = D(), s = sonhoPorId(id);
    d.sonho = id; d.marcos = {}; d.herdado = !!herdado; d.prox = null;
    const outro = (ofertados || []).filter((x) => x.id !== id)[0];
    if (outro) caminho(`Aos ${V.idade} você deixou de lado o sonho de ${outro.nome.toLowerCase()}. Ficou para outra vida.`);
    const ja = checarMarcos(true);   // o que já foi conquistado conta, sem festa
    registrar({ icone: s.icone, texto: herdado ? `Decidiu continuar o sonho de ${d.legado ? d.legado.de : 'família'}: ${s.nome.toLowerCase()}.` : `Escolheu um sonho: ${s.nome.toLowerCase()}.`, peso: 2, tipo: 'escolha' });
    const prox = proximoMarco(s);
    return `${s.icone} Seu sonho agora é: ${s.nome}.${ja.length ? ` Você já tem ${ja.length} ${ja.length === 1 ? 'marco cumprido' : 'marcos cumpridos'}.` : ''}${prox ? ` Próximo: ${prox.acao}.` : ''}`;
  }

  function htmlSonhos(intro, lista, legado) {
    return `<p>${esc(intro)}</p><ul class="dest-oferta">${lista.map((s) => `<li><b>${s.icone} ${esc(s.nome)}</b><span class="mini">${esc(s.frase)}</span></li>`).join('')}${legado ? `<li><b>🕯️ Continuar o sonho de ${esc(legado.rotulo)}</b><span class="mini">${esc(legado.de)} sonhava com: ${esc(sonhoPorId(legado.id).nome.toLowerCase())}.</span></li>` : ''}</ul>`;
  }

  function oferecer() {
    const d = D();
    if (!d || d.sonho) return;
    d.prox = V.idade + 1;   // se o modal se perder (app fechado), pergunta de novo no ano que vem
    const leg = d.legado && sonhoPorId(d.legado.id) ? d.legado : null;
    const lista = sortearSonhos(leg ? 2 : 3, leg ? [leg.id] : []);
    const intro = V.idade < 18 ? 'Deitado(a) no teto do quarto, você se pergunta o que quer da vida. Três ideias não saem da cabeça:'
      : V.idade < 30 ? 'Os boletos começaram a chegar e a pergunta voltou: o que você quer da vida, afinal?'
        : 'Ainda dá tempo de escolher um rumo. O que move você?';
    fila.push({ titulo: '✨ Um sonho para a vida', html: htmlSonhos(intro, lista, leg), classe: 'sonho',
      opcoes: [
        ...lista.map((s) => ({ t: `${s.icone} ${s.nome}`, f: () => escolher(s.id, lista) })),
        ...(leg ? [{ t: `🕯️ Continuar o sonho de ${leg.rotulo}`, f: () => escolher(leg.id, lista, true) }] : []),
        { t: 'Ainda não sei', f: () => {
          d.recusas++;
          d.prox = V.idade < 18 ? 18 : V.idade < 22 ? 22 : null;
          return d.prox ? 'Você decidiu esperar. A vida pergunta de novo mais pra frente.' : 'Você resolveu viver sem um grande plano. Vamos ver no que dá.';
        } },
      ] });
  }

  function criseDos40() {
    const d = D();
    d.crise = true;
    const s = sonhoPorId(d.sonho);
    if (!s) { d.prox = V.idade; oferecer(); return; }
    const feitos = s.marcos.filter((m) => d.marcos[m.id] !== undefined).length;
    const pct = Math.round((feitos / s.marcos.length) * 100);
    const cumprido = feitos === s.marcos.length;
    const alts = sortearSonhos(2, [s.id]);
    const trocar = (n) => () => {
      d.abandonado = { id: s.id, nome: s.nome, icone: s.icone, pct, idade: V.idade };
      caminho(cumprido ? `Aos ${V.idade} você já tinha realizado ${s.nome.toLowerCase()} e foi atrás de mais.` : `Aos ${V.idade} você largou o sonho de ${s.nome.toLowerCase()} com ${pct}% do caminho feito. E se tivesse insistido?`);
      d.sonho = null;
      const t = escolher(n.id, []);
      registrar({ icone: '🌀', texto: `Crise dos 40: trocou "${s.nome}" por "${n.nome}".`, peso: 3, tipo: 'crise' });
      return t;
    };
    fila.push({ titulo: '🌀 Crise dos 40',
      texto: cumprido
        ? `Você já realizou "${s.nome}". E agora? Bateu aquela vontade de recomeçar do zero.`
        : `Você olhou no espelho e viu um fio branco. "${s.nome}" está em ${pct}%. Seguir em frente ou mudar tudo?`,
      opcoes: [
        { t: cumprido ? 'Curtir a vitória' : `Seguir firme: ${s.nome}`, f: () => (mod({ feliz: 3 }), cumprido ? 'Você decidiu que já fez o bastante. Merece uma rede na varanda.' : 'Você comprou uma bicicleta cara e seguiu firme no seu sonho.') },
        ...alts.map((n) => ({ t: `${n.icone} Trocar por: ${n.nome}`, ruim: !cumprido, f: trocar(n) })),
      ] });
  }

  // =====================================================================
  //  NOTA, TÍTULO, EPITÁFIO E CAMINHOS NÃO TRILHADOS
  // =====================================================================
  function pctSonho() {
    const d = D(), s = d && sonhoPorId(d.sonho);
    if (!s) return 0;
    // marcos têm pesos crescentes: o último vale mais
    const pesos = s.marcos.map((_, i) => i + 1);
    const tot = pesos.reduce((a, x) => a + x, 0);
    let pts = s.marcos.reduce((a, m, i) => a + (d.marcos[m.id] !== undefined ? pesos[i] : 0), 0);
    // o próximo marco conta pelo quanto já andou (até 60% dele)
    const k = s.marcos.findIndex((m) => d.marcos[m.id] === undefined);
    if (k >= 0 && s.marcos[k].prog) { let x = 0; try { x = +s.marcos[k].prog() || 0; } catch (_) { x = 0; } pts += pesos[k] * 0.6 * Math.max(0, Math.min(1, x)); }
    return Math.round((pts / tot) * 100);
  }
  const pctSimples = (s) => Math.round((s.marcos.filter((m) => V.destino.marcos[m.id] !== undefined).length / s.marcos.length) * 100);

  function eixos() {
    const d = D();
    // Sonho: progresso do sonho atual; o abandonado conta metade
    let sonho = pctSonho();
    if (d.abandonado) sonho = Math.max(sonho, Math.round(d.abandonado.pct * 0.5));
    // Pessoas: relações mais fortes + família
    const rels = V.pessoas.filter((p) => p.tipo !== 'pet' && p.tipo !== 'ex' && (p.vivo || ['conjuge', 'filho', 'mae', 'pai'].includes(p.tipo))).map((p) => p.rel).sort((a, b) => b - a).slice(0, 6);
    const mediaRel = rels.length ? rels.reduce((a, x) => a + x, 0) / rels.length : 0;
    const fam = Math.min(40, filhos().length * 8 + netos().length * 3 + (d.flags.casou || V.pessoas.some((p) => p.tipo === 'conjuge') ? 10 : 0) + Math.min(10, V.pessoas.filter((p) => p.tipo === 'amigo' && p.vivo && p.rel >= 60).length * 3));
    const pessoas = clamp(mediaRel * 0.6 + fam);
    // Marca no mundo: fama, cargo e patrimônio (escala logarítmica)
    let cargo = 0;
    const exp = V.exp || {};
    for (const id in exp) { const e = empregoPorId(id); if (e && e.cargos.length > 1) cargo = Math.max(cargo, ((exp[id].nivel + 1) / e.cargos.length) * (CONCURSOS.includes(e) ? 70 : 60) + (e.cargos[exp[id].nivel] ? Math.min(25, e.cargos[exp[id].nivel][1] / 20000) : 0)); }
    if (V.trab) { const e = empregoPorId(V.trab.id); if (e) cargo = Math.max(cargo, ((V.trab.nivel + 1) / e.cargos.length) * 60 + Math.min(25, V.trab.salario / 20000)); }
    cargo = Math.max(cargo, [0, 45, 60, 70, 82, 100][nivelPol()] || 0);
    const pat = Math.max(1e4, patrimonio());
    const patN = clamp(((Math.log10(pat) - 4) / 3.3) * 100);
    const fama = clamp(V.fama);
    const top = Math.max(cargo, patN, fama), med = (cargo + patN + fama) / 3;
    const marca = clamp(top * 0.75 + med * 0.25);
    // Paz: felicidade média ao longo da vida e karma
    const felMedia = d.felizN ? d.felizSoma / d.felizN : V.st.feliz;
    const paz = clamp(felMedia * 0.7 + V.karma * 0.3);
    return { sonho: clamp(sonho), pessoas, marca, paz };
  }

  const CURVA = 0.6;
  // faixas calibradas com 300 vidas de bot aleatório (notas p20 44, p50 48, p80 54, p95 59)
  const LETRAS = [[68, 'S'], [56, 'A'], [49, 'B'], [44, 'C'], [0, 'D']];
  function calcNota() {
    const e = eixos();
    const bruta = e.sonho * 0.4 + e.pessoas * 0.2 + e.marca * 0.2 + e.paz * 0.2;
    const nota = clamp(100 * Math.pow(Math.max(0, bruta) / 100, CURVA));   // curva: vidas comuns ficam no meio da escala
    const letra = V.idade < 12 && !D().momentos.some((m) => m.peso >= 3) ? 'Vida em branco' : LETRAS.find(([n]) => nota >= n)[1];
    return { nota, letra, eixos: e };
  }

  // ---------- título: substantivo (do sonho ou do maior eixo) + qualificador (de um contraste)
  function substantivos(e) {
    const d = D(), s = sonhoPorId(d.sonho), out = [];
    if (s && pctSimples(s) === 100) out.push(g(...s.titulo));
    if (out.length) return out;
    if (mandatos().length) out.push(nomeCargoPol(mandatos().reduce((a, m) => ((cargoPol(m) || { nivel: 0 }).nivel > (cargoPol(a) || { nivel: 0 }).nivel ? m : a))));
    if (V.trab) out.push(V.trab.cargo);
    else {
      let best = null;
      for (const id in V.exp || {}) { const emp = empregoPorId(id); if (emp && emp.cargos[V.exp[id].nivel] && (!best || V.exp[id].nivel >= best.n)) best = { n: V.exp[id].nivel, c: emp.cargos[V.exp[id].nivel][0] }; }
      if (best) out.push(best.c);
      if (V.aposentado) out.push(g('Aposentado', 'Aposentada'));
    }
    if (empresas().length) out.push(g('Empresário', 'Empresária'));
    if (V.fama >= 50) out.push(g('Famoso', 'Famosa'));
    if (e.pessoas >= 75) out.push(filhos().length >= 3 ? g('Pai de família', 'Mãe de família') : g('Amigo de todo mundo', 'Amiga de todo mundo'));
    if (V.idade < 18) out.push(g('Menino', 'Menina'));
    if (!out.length) out.push(...(s ? [g('Sonhador', 'Sonhadora'), g('Batalhador', 'Batalhadora')] : [g('Andarilho', 'Andarilha'), g('Desocupado', 'Desocupada'), g('Filósofo de boteco', 'Filósofa de boteco')]));
    return out;
  }
  const Q_TRACO = {
    ambicioso: () => ['que queria sempre mais', 'que nunca tirou férias'],
    preguicoso: () => ['que deixava tudo para segunda-feira', 'que cochilava depois do almoço sem culpa'],
    sortudo: () => ['que achava dinheiro no bolso da calça velha', 'que ganhava todo amigo-secreto'],
    azarado: () => [g('perseguido pelos pombos', 'perseguida pelos pombos'), 'que pisava em todo chiclete da cidade'],
    romantico: () => ['que chorava em casamento de desconhecidos'],
    esquentado: () => ['do pavio curtíssimo', 'que brigava com o GPS'],
    genio: () => ['que resolvia tudo de cabeça', 'que corrigia o professor'],
    carismatico: () => ['que fazia amizade na fila do banco', 'que conhecia todo mundo pelo nome'],
    timido: () => ['que fugia de foto de grupo', 'que ensaiava o "alô" antes de atender'],
    saudavel: () => ['que nunca largou a caminhada das seis'],
    fragil: () => ['de saúde de cristal', 'que tinha um remédio para tudo'],
    gastador: () => ['que não resistia a uma promoção', 'que parcelava até o cafezinho'],
    economico: () => ['que guardava até sachê de ketchup', 'que reaproveitava papel de presente'],
    aventureiro: () => ['que topava qualquer trilha', 'que pulou de paraquedas por impulso'],
    caseiro: () => ['que preferia o sofá ao resto do mundo', 'do pijama no domingo inteiro'],
    honesto: () => ['que devolvia troco errado', 'que nunca furou fila'],
    artistico: () => ['que pintava as paredes de casa', 'que cantava no chuveiro para a vizinhança'],
  };
  const Q_VICIO = { cigarro: 'que jurava parar de fumar na segunda', bebida: 'do copo sempre cheio', apostas: 'que tinha palpite para tudo', celular: 'que não largava o celular nem no casamento' };
  const Q_GERAL = ['que nunca largou o pastel de feira', 'do churrasco de domingo', 'que sabia o nome de todos os vizinhos', 'que colecionava ímã de geladeira',
    'que contava a mesma piada há trinta anos', 'que não perdia um capítulo da novela', 'que sempre levava bolo para o trabalho', 'do café passado no coador de pano'];
  function qualificadores(e) {
    const d = D(), out = [];
    const tr = (V.pers && V.pers.tracos) || [];
    tr.forEach((t) => { if (Q_TRACO[t]) out.push(...Q_TRACO[t]()); });
    const vic = V.pers && V.pers.vicios ? Object.keys(V.pers.vicios).filter((k) => V.pers.vicios[k]) : [];
    vic.forEach((k) => Q_VICIO[k] && out.push(Q_VICIO[k], Q_VICIO[k]));
    if (V.karma >= 80) out.push('de coração enorme', 'que ajudava sem ninguém pedir');
    if (V.karma <= 20) out.push('que ninguém convidava para o churrasco', 'de coração de pedra');
    const pat = patrimonio();
    if (pat >= 1e6 && e.pessoas < 45) out.push(g('rico e solitário', 'rica e solitária'), g('rico e solitário', 'rica e solitária'));
    if (pat < 0) out.push('que morreu devendo na padaria');
    if (filhos().length >= 4) out.push('da casa sempre cheia');
    if (V.idade >= 95) out.push('que enterrou todos os médicos');
    if (V.idade < 30 && V.morto) out.push('que partiu cedo demais');
    if (e.pessoas >= 75) out.push(g(`mais querido de ${V.cidade}`, `mais querida de ${V.cidade}`));
    if (V.pers && V.pers.rede && V.pers.rede.cancelado || d.momentos.some((m) => m.tipo === 'cancelado')) out.push(g('que já foi cancelado na internet', 'que já foi cancelada na internet'));
    if (d.momentos.some((m) => m.tipo === 'preso')) out.push('que já viu o sol nascer quadrado');
    if (V.jogo && !V.jogo.particular && e.marca >= 70) out.push('de escola pública');
    if (d.abandonado) out.push(`que um dia quis ${d.abandonado.nome.toLowerCase()}`);
    if (V.local && V.local.pais && V.local.pais !== 'BR') out.push(`que foi parar em ${V.cidade}`);
    out.push(`de ${V.cidade}`, ...Q_GERAL);
    return out;
  }
  function gerarTitulo(e, rnd) {
    const s = pickS(rnd, substantivos(e));
    const q = pickS(rnd, qualificadores(e));
    return cap1(`${s} ${q}`);
  }

  const EPITAFIOS = {
    presidente: ['Governou um país inteiro e ainda achava difícil escolher o sabor da pizza.', 'Subiu a rampa uma vez. Desceu a rampa com história para contar.'],
    sonho: ['Sonhou alto e, contra todas as probabilidades, chegou lá.', 'Fez o que disse que ia fazer. Raro, hein?'],
    topo: ['Chegou ao topo da escada e ainda segurou a porta para quem vinha atrás.', 'Começou de baixo e terminou lá em cima, de crachá e tudo.'],
    posse: ['Passou no concurso e nunca mais reclamou da segunda-feira. Muito.'],
    eleito: ['Prometeu, foi eleito/a e cumpriu metade. Na política, isso é recorde.'],
    loteria: ['Ganhou na loteria e ainda assim guardava o troco do pão.'],
    casou: ['Amou de verdade, e isso é o que fica.', 'Teve um grande amor. O resto foi detalhe.'],
    filho: ['Deixou saudade, filhos e uma receita de bolo que ninguém acerta igual.'],
    neto: ['Virou avô/avó e passou a mimar sem nenhum constrangimento.'],
    luto_conj: ['Perdeu o grande amor, mas nunca deixou de pôr dois pratos na mesa.'],
    luto_filho: ['Carregou a maior dor que existe e, mesmo assim, sorriu de novo.'],
    preso: ['Errou, pagou e saiu para contar a história.', 'Conheceu as grades por dentro e a liberdade por inteiro.'],
    falencia: ['Faliu, levantou, faliu de novo. Desistir nunca foi uma opção.'],
    mundo: ['Viu o mundo e voltou com saudade de lugares que nem eram seus.'],
    milhao: ['Juntou muito dinheiro. Dizem que também juntou boas histórias.'],
    arco: ['Algumas pessoas entram na nossa vida e nunca mais saem. Que bom.'],
    crise: ['Mudou de rumo aos 40 e nunca se arrependeu (em voz alta).'],
    formou: ['Estudou muito e ainda achava que sabia pouco.'],
  };
  function gerarEpitafio(top, rnd) {
    for (const m of top) if (EPITAFIOS[m.tipo]) return pickS(rnd, EPITAFIOS[m.tipo]).replace('avô/avó', g('avô', 'avó')).replace('eleito/a', g('eleito', 'eleita'));
    if (V.karma >= 70) return 'Fez o bem sem olhar a quem. A vizinhança inteira sentiu falta.';
    if (V.karma <= 25) return 'Viveu do seu jeito. Nem todo mundo gostou do jeito.';
    return pickS(rnd, ['Viveu um dia de cada vez, e foram muitos dias.', 'Não foi perfeito, mas foi seu.', 'Passou por aqui e deixou o lugar um pouco mais barulhento.']);
  }

  const CAMINHOS_LOG = [
    [/recusou a nomeação/, (i) => `Aos ${i} você recusou uma nomeação no serviço público. Estabilidade? Nunca saberemos.`],
    [/acompanhou os stories de quem foi/, (i) => `Aos ${i} você recusou o intercâmbio. Que sotaque você teria hoje?`],
    [/preferiu continuar dono\(a\) de tudo/, (i) => `Aos ${i} você recusou um(a) sócio(a). Talvez fosse a sua sorte grande.`],
    [/trancou a faculdade/, (i) => `Aos ${i} você trancou a faculdade. O diploma ficou esperando.`],
    [/foi ao primeiro show como fã/, (i) => `Aos ${i} você não entrou na banda. O palco ficou sem você.`],
    [/ficou só olhando de longe/, (i) => `Aos ${i} você não se declarou para a paixão da escola. E se tivesse falado?`],
    [/Você largou a escola/, (i) => `Aos ${i} você largou a escola. Outra vida começava ali.`],
    [/recusou o cartão/, (i) => `Aos ${i} você recusou um cartão de crédito. Talvez tenha sido a melhor decisão da sua vida.`],
  ];
  function caminhosNaoTrilhados(rnd) {
    const d = D();
    const lista = [...d.caminhos.map((c) => c.texto)];
    for (const e of V.log) for (const l of e.linhas) for (const [re, f] of CAMINHOS_LOG) if (re.test(l.t)) lista.push(f(e.idade));
    try { if (globalThis.ARCOS && ARCOS.pendentes) lista.push(...ARCOS.pendentes()); } catch (_) { /* sem arcos */ }
    const s = sonhoPorId(d.sonho);
    if (s) { const p = proximoMarco(s); if (p) lista.push(`Faltou ${p.nome.toLowerCase()} para seguir no sonho de ${s.nome.toLowerCase()}.`); }
    else if (!d.abandonado) lista.push('Você nunca escolheu um sonho. A vida escolheu por você.');
    const unicos = [...new Set(lista)];
    // embaralha com a semente e fica com 3
    for (let i = unicos.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [unicos[i], unicos[j]] = [unicos[j], unicos[i]]; }
    return unicos.slice(0, 3);
  }

  function topMomentos(n = 5) {
    const d = D();
    return d.momentos.map((m, i) => ({ m, i })).sort((a, b) => b.m.peso - a.m.peso || a.i - b.i).slice(0, n)
      .sort((a, b) => a.m.idade - b.m.idade || a.i - b.i).map((x) => ({ ...x.m }));
  }

  function retrospectiva() {
    const d = D();
    if (!d) return null;
    if (V.morto && d.retro) return d.retro;
    const rnd = semente(`${V.nome}|${V.sobrenome}|${V.anoNasc}|${V.geracao || 1}`);
    const { nota, letra, eixos: e } = calcNota();
    const top = topMomentos(5);
    const s = sonhoPorId(d.sonho);
    const r = {
      nota, letra, eixos: e,
      titulo: gerarTitulo(e, rnd),
      epitafio: gerarEpitafio([...top].sort((a, b) => b.peso - a.peso), rnd),
      top,
      sonho: s ? { id: s.id, icone: s.icone, nome: s.nome, cumprido: pctSimples(s) === 100, pct: pctSimples(s), herdado: !!d.herdado, abandonado: d.abandonado }
        : { id: null, icone: '💭', nome: d.abandonado ? d.abandonado.nome : 'Nenhum sonho escolhido', cumprido: false, pct: d.abandonado ? d.abandonado.pct : 0, abandonado: d.abandonado },
      caminhosNaoTrilhados: caminhosNaoTrilhados(rnd),
    };
    if (V.morto) d.retro = r;
    return r;
  }

  // =====================================================================
  //  API PÚBLICA
  // =====================================================================
  function sonhoAtual() {
    const d = D(), s = d && sonhoPorId(d.sonho);
    if (!s) return null;
    const prox = proximoMarco(s);
    return { id: s.id, icone: s.icone, nome: s.nome, frase: s.frase, herdado: !!d.herdado,
      marcos: s.marcos.map((m) => ({ id: m.id, nome: m.nome, acao: m.acao.split(' — ')[0], onde: m.acao.split(' — ')[1] || '', feito: d.marcos[m.id] !== undefined, idade: d.marcos[m.id] !== undefined ? d.marcos[m.id] : null })),
      pct: pctSimples(s), proximo: prox ? `Próximo: ${prox.acao}` : 'Sonho realizado! 🎉' };
  }

  globalThis.DESTINO = {
    sonhoAtual,
    metaDecada: () => null,   // E6 (próxima rodada)
    momentos: () => (D() ? D().momentos.map((m) => ({ ...m })) : []),
    retrospectiva,
    pedirPausa() { const d = D(); if (!d || !d.pausar) return false; d.pausar = false; return true; },
    // usados por arcos.js e testes
    registrar, caminho, SONHOS, nota: () => (D() ? calcNota() : null),
  };

  // =====================================================================
  //  GANCHOS
  // =====================================================================
  MODULOS.push({
    id: 'destino',
    init() {
      // depois de qualquer ação o jogo redesenha a tela: é a hora de comparar o estado
      const origRender = render;
      render = function () {
        try { if (V && !V.morto && V.destino) verificar(); } catch (e) { console.error('destino', e); }
        return origRender.apply(this, arguments);
      };
    },
    migrar: migrarDestino,
    nascer() { V.destino = novoDestino(0); },
    herdar(velho, f) {
      V.destino = novoDestino(f ? f.idade : V.idade);
      const vd = velho && velho.destino;
      if (vd && vd.sonho && sonhoPorId(vd.sonho)) {
        V.destino.legado = { id: vd.sonho, de: velho.nome, rotulo: velho.sexo === 'F' ? 'sua mãe' : 'seu pai',
          cumprido: sonhoPorId(vd.sonho).marcos.every((m) => vd.marcos && vd.marcos[m.id] !== undefined) };
      }
    },
    ano() {
      const d = D();
      if (!d) return;
      d.felizSoma += V.st.feliz; d.felizN++;
      if (V.idade > 0 && V.idade % 10 === 0 && Math.floor(V.idade / 10) !== d.decada) { d.decada = Math.floor(V.idade / 10); d.pausar = true; }
      if (V.idade >= 40 && V.idade <= 45 && !d.crise) { criseDos40(); return; }
      if (!d.sonho && d.prox !== null && V.idade >= d.prox && V.idade >= 12) oferecer();
    },
    morrer() {
      try {
        const d = D();
        if (!d) return;
        verificando = false;
        const agora = retrato();
        if (d.snap) comparar(d.snap, agora).forEach((m) => registrar(m));
        d.snap = agora;
        checarMarcos(true);
        d.retro = null;
        const r = retrospectiva();
        const c = S.cemiterio[0];
        if (c) Object.assign(c, { nota: r.nota, letra: r.letra, titulo: r.titulo, sonho: r.sonho.id ? r.sonho.nome : null, sonhoOk: r.sonho.cumprido,
          icone: r.sonho.icone, momentos: r.top.slice().sort((a, b) => b.peso - a.peso).slice(0, 3).map((m) => ({ icone: m.icone, idade: m.idade, texto: m.texto })) });
      } catch (e) { console.error('destino.morrer', e); }
    },
  });
})();
