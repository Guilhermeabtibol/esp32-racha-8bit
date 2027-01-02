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
  const auge = () => (V.palco && typeof V.palco.auge === 'number' ? V.palco.auge : -1);   // carreira de palco (palco.js): 0..5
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
  const gemeo = () => V.pessoas.find((p) => p.gemeo && (p.tipo === 'irmao'));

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
        { id: 'dezmil', nome: '10 mil seguidores ou palco', prog: () => Math.max(Math.log10(seguidores() + 1) / 4, auge() >= 0 ? (auge() + 1) / 3 : 0),  acao: 'chegar a 10 mil seguidores ou ao 2º degrau de uma carreira de palco — aba Fazer › Perfil e redes sociais', ok: () => seguidores() >= 1e4 || auge() >= 2 },
        { id: 'milhao', nome: '1 milhão de seguidores ou estrela', prog: () => Math.max((Math.log10(seguidores() + 1) - 4) / 2, auge() >= 2 ? (auge() - 1) / 2 : 0),  acao: 'chegar a 1 milhão de seguidores ou ao 3º degrau do palco — poste com frequência', ok: () => seguidores() >= 1e6 || auge() >= 3 },
        { id: 'dezmi', nome: '10 milhões de seguidores ou ídolo', prog: () => Math.max(seguidores() / 1e7, auge() >= 3 ? 0.5 : 0),  acao: 'chegar a 10 milhões de seguidores ou ao 4º degrau do palco — viralize!', ok: () => seguidores() >= 1e7 || auge() >= 4 },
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
        { id: 'casar', nome: 'Casar', prog: () => (parceiro() ? 0.5 : 0),  acao: 'namorar e pedir em casamento — aba Família', ok: () => V.pessoas.some((p) => p.tipo === 'conjuge') || !!(V.destino && V.destino.flags && V.destino.flags.casou) },
        { id: 'tres', nome: 'Ter 3 filhos', prog: () => filhos().length / 3,  acao: 'ter 3 filhos — toque no seu cônjuge na aba Família', ok: () => filhos().length >= 3 },
        { id: 'formados', nome: '3 filhos formados', prog: () => filhos().filter((p) => p.fx && p.fx.form >= 3).length / 3,  acao: 'ver 3 filhos formados na faculdade — ajude nos estudos e prometa pagar a faculdade', ok: () => filhos().filter((p) => p.fx && p.fx.form >= 3).length >= 3 },
        { id: 'netos', nome: '6 netos e a família unida', prog: () => netos().length / 6,  acao: 'ter 6 netos e manter a relação com eles lá em cima', ok: () => { const n = netos().filter((p) => p.vivo); return n.length >= 6 && n.reduce((s, p) => s + p.rel, 0) / n.length >= 60; } },
      ] },
    { id: 'mundo', icone: '🌍', nome: 'Ver o mundo', frase: 'Passaporte carimbado e saudade de lugares que nem são seus.',
      titulo: ['Cidadão do mundo', 'Cidadã do mundo'],
      peso: () => 1 + (temT('aventureiro') ? 0.8 : 0) + (logTem(/intercâmbio|6 meses em/) ? 0.4 : 0) - (temT('caseiro') ? 0.5 : 0),
      marcos: [
        { id: 'viagens', nome: '5 viagens', prog: () => (V.marcos.viagens || 0) / 5,  acao: 'fazer 5 viagens — aba Fazer › Viajar', ok: () => (V.marcos.viagens || 0) >= 5 },
        { id: 'fora', nome: 'Morar fora do Brasil', acao: 'morar em outro país — aba Finanças › Onde você mora', ok: () => paises() >= 2 },
        { id: 'idiomas', nome: 'Fluência em 2 idiomas', prog: () => (V.local && V.local.idiomas ? Object.values(V.local.idiomas).map((x) => Math.min(1, x / 60)).sort((a, b) => b - a).slice(0, 2).reduce((a, x) => a + x, 0) / 2 : 0),  acao: 'chegar a 60% em 2 idiomas — aba Fazer › Curso de idioma', ok: () => idiomasFluentes() >= 2 },
        { id: 'tres', nome: 'Morar em 3 países', prog: () => (paises() - 1) / 2,  acao: 'morar em 3 países (o Brasil conta) — aba Finanças › Onde você mora', ok: () => paises() >= 3 },
      ] },
    { id: 'liberdade', icone: '🏝️', nome: 'Liberdade financeira', frase: 'Acordar sem despertador e com o boleto já pago.',
      titulo: ['Rentista', 'Rentista'],
      peso: () => 1 + (temT('economico') ? 0.7 : 0) + (temT('preguicoso') ? 0.4 : 0) - (temT('gastador') ? 0.4 : 0),
      marcos: [
        { id: 'reserva', nome: 'Sem dívidas e R$ 50 mil guardados', prog: () => (V.dinheiro + totalInvest()) / 5e4,  acao: 'ficar sem dívida e juntar R$ 50 mil — aba Finanças › Investimentos', ok: () => V.idade >= 18 && V.dinheiro >= 0 && V.dinheiro + totalInvest() >= 5e4 },
        { id: 'meio', nome: 'R$ 500 mil de patrimônio', prog: () => patrimonio() / 5e5,  acao: 'chegar a R$ 500 mil de patrimônio — invista todo ano', ok: () => patrimonio() >= 5e5 },
        { id: 'renda', nome: 'Viver de renda', acao: 'ter renda passiva maior que as contas do ano — dividendos e aluguéis', ok: () => !!V.marcos.vivendoDeRenda },
        { id: 'livre', nome: 'Parar de trabalhar antes dos 45', acao: 'parar de trabalhar antes dos 45, vivendo de renda', ok: () => V.idade <= 45 && V.idade >= 20 && !V.trab && !!V.marcos.vivendoDeRenda && patrimonio() >= 1e6 },
      ] },
    // ---------- sonhos exclusivos das origens (E9): só aparecem para quem nasceu com a carta (s.so = id da origem)
    { id: 'feira', so: 'feirantes', icone: '🍍', nome: 'Do caixote ao supermercado', frase: 'Começou vendendo fruta no grito; vai terminar com carrinho de compras com o seu sobrenome.',
      titulo: ['Rei da feira', 'Rainha da feira'], peso: () => 1.5,
      marcos: [
        { id: 'cedo', nome: 'Trabalhar antes dos 20', acao: 'arrumar um emprego ou um bico antes dos 20 — aba Carreira', ok: () => V.idade <= 20 && (!!V.trab || Object.keys(V.exp || {}).length > 0) || (V.marcos.negocios || 0) > 0 || empresas().length > 0 },
        { id: 'banca', nome: 'Abrir a própria banca', acao: 'abrir um negócio — aba Carreira › Negócios', ok: () => (V.marcos.negocios || 0) > 0 || empresas().length > 0 },
        { id: 'rede', nome: 'Dois negócios ou 3 unidades', prog: () => Math.max(empresas().length / 2, Math.max(0, ...empresas().map((e) => e.filiais || 0)) / 3), acao: 'ter 2 negócios ou uma empresa com 3 unidades', ok: () => empresas().length >= 2 || empresas().some((e) => e.filiais >= 3) },
        { id: 'mercado', nome: 'Negócios valendo R$ 2 milhões', prog: () => empresas().reduce((a, e) => a + valorEmp(e), 0) / 2e6, acao: 'fazer seus negócios somarem R$ 2 milhões', ok: () => empresas().reduce((a, e) => a + valorEmp(e), 0) >= 2e6 },
      ] },
    { id: 'resgate', so: 'falido', icone: '🏚️', nome: 'Reerguer o sobrenome', frase: 'O avô perdeu tudo numa mesa de pôquer. Você vai ganhar tudo de volta, sem baralho.',
      titulo: ['Restaurador do nome', 'Restauradora do nome'], peso: () => 1.5,
      marcos: [
        { id: 'diploma', nome: 'Pegar um diploma', prog: () => (V.edu.facul ? V.edu.facul.ano / 5 : 0), acao: 'formar-se numa faculdade — aba Carreira › Estudos', ok: () => V.edu.cursos.length > 0 },
        { id: 'base', nome: 'R$ 300 mil de patrimônio', prog: () => patrimonio() / 3e5, acao: 'chegar a R$ 300 mil de patrimônio', ok: () => patrimonio() >= 3e5 },
        { id: 'volta', nome: 'R$ 1,5 milhão de patrimônio', prog: () => patrimonio() / 1.5e6, acao: 'chegar a R$ 1,5 milhão — invista e não aposte', ok: () => patrimonio() >= 1.5e6 },
        { id: 'casarao', nome: 'Recomprar uma casa de praia ou mansão', acao: 'comprar uma casa de praia ou uma mansão — aba Finanças', ok: () => V.bens.some((b) => b.tipo === 'imovel' && (b.id === 'praia' || b.id === 'mansao')) },
      ] },
    { id: 'raizes', so: 'interior', icone: '🌾', nome: 'Orgulho da cidade natal', frase: 'Na sua terra, todo mundo vai dizer: "Eu conheci quando era deste tamanhinho."',
      titulo: ['Filho ilustre', 'Filha ilustre'], peso: () => 1.5,
      marcos: [
        { id: 'diploma', nome: 'Primeiro diploma da rua', prog: () => (V.edu.facul ? V.edu.facul.ano / 5 : 0), acao: 'formar-se numa faculdade — aba Carreira › Estudos', ok: () => V.edu.cursos.length > 0 },
        { id: 'bom', nome: 'Fama de gente boa (karma 70)', prog: () => V.karma / 70, acao: 'chegar a karma 70 — ajude quem precisa', ok: () => V.karma >= 70 },
        { id: 'nome', nome: 'Um mandato ou fama 40', prog: () => V.fama / 40, acao: 'eleger-se para algum cargo ou chegar a fama 40', ok: () => nivelPol() >= 1 || V.fama >= 40 },
        { id: 'estatua', nome: 'Prefeito(a), deputado(a) ou fama 70', prog: () => V.fama / 70, acao: 'eleger-se prefeito(a) ou deputado(a), ou chegar a fama 70', ok: () => nivelPol() >= 2 || V.fama >= 70 },
      ] },
    { id: 'holofote', so: 'artista', icone: '🎭', nome: 'Superar a fama dos pais', frase: 'Seus pais foram famosos no bairro. Você vai ser famoso(a) no país.',
      titulo: ['Estrela da família', 'Estrela da família'], peso: () => 1.5,
      marcos: [
        { id: 'palco', nome: 'Subir ao palco ou mil seguidores', prog: () => Math.log10(seguidores() + 1) / 3, acao: 'começar uma carreira de palco ou chegar a mil seguidores — aba Fazer', ok: () => auge() >= 0 || seguidores() >= 1000 },
        { id: 'nome', nome: 'Fama 40 ou 2º degrau do palco', prog: () => V.fama / 40, acao: 'chegar a fama 40 ou ao 2º degrau do palco', ok: () => auge() >= 2 || V.fama >= 40 },
        { id: 'estrela', nome: 'Fama 65 ou 3º degrau do palco', prog: () => V.fama / 65, acao: 'chegar a fama 65 ou ao 3º degrau do palco', ok: () => auge() >= 3 || V.fama >= 65 },
        { id: 'maior', nome: 'Fama 85', prog: () => V.fama / 85, acao: 'chegar a fama 85 — mais famoso(a) que qualquer um lá de casa', ok: () => V.fama >= 85 },
      ] },
    { id: 'pontes', so: 'imigrante', icone: '🌉', nome: 'Uma ponte entre dois mundos', frase: 'Metade de você é daqui, metade de lá, e as duas metades falam alto.',
      titulo: ['Cidadão de dois mundos', 'Cidadã de dois mundos'], peso: () => 1.5,
      marcos: [
        { id: 'lingua', nome: 'Fluência na língua da família', prog: () => (V.local && V.local.idiomas ? Math.max(0, ...Object.values(V.local.idiomas)) / 60 : 0), acao: 'chegar a 60% num idioma — aba Fazer › Curso de idioma', ok: () => idiomasFluentes() >= 1 },
        { id: 'visitas', nome: '3 viagens', prog: () => (V.marcos.viagens || 0) / 3, acao: 'fazer 3 viagens — aba Fazer › Viajar', ok: () => (V.marcos.viagens || 0) >= 3 },
        { id: 'fora', nome: 'Morar fora do Brasil', acao: 'morar em outro país — aba Finanças › Onde você mora', ok: () => paises() >= 2 },
        { id: 'duas', nome: 'Negócio próprio ou 2 idiomas', acao: 'abrir um negócio ou chegar a 60% em 2 idiomas', ok: () => idiomasFluentes() >= 2 || empresas().length > 0 || (V.marcos.negocios || 0) > 0 },
      ] },
    { id: 'dupla', so: 'gemeo', icone: '👯', nome: 'Unha e carne para sempre', frase: 'Vocês dividiram o útero, o quarto e a culpa. Agora falta dividir a vida.',
      titulo: ['Gêmeo inseparável', 'Gêmea inseparável'], peso: () => 1.5,
      marcos: [
        { id: 'teen', nome: 'Relação 80+ com o(a) gêmeo(a) aos 18', prog: () => { const p = gemeo(); return p ? p.rel / 80 : 0; }, acao: 'manter a relação com seu gêmeo(a) em 80% até os 18 — aba Família', ok: () => { const p = gemeo(); return V.idade >= 18 && !!p && p.vivo && p.rel >= 80; } },
        { id: 'diploma', nome: 'Pegar um diploma', prog: () => (V.edu.facul ? V.edu.facul.ano / 5 : 0), acao: 'formar-se numa faculdade — aba Carreira › Estudos', ok: () => V.edu.cursos.length > 0 },
        { id: 'padrinho', nome: 'Ter um filho com o(a) gêmeo(a) por perto', acao: 'ter um filho com a relação com seu gêmeo(a) em 75%+', ok: () => { const p = gemeo(); return filhos().length > 0 && !!p && p.vivo && p.rel >= 75; } },
        { id: 'sessenta', nome: 'Juntos aos 60', acao: 'chegar aos 60 com seu gêmeo(a) vivo(a) e a relação em 80%+', ok: () => { const p = gemeo(); return V.idade >= 60 && !!p && p.vivo && p.rel >= 80; } },
      ] },
    { id: 'destaque', so: 'cacula', icone: '📣', nome: 'Ser notado(a) na multidão', frase: 'Em casa você era "o(a) menor". Lá fora, vai ser "aquele(a)".',
      titulo: ['Caçula prodígio', 'Caçula prodígio'], peso: () => 1.5,
      marcos: [
        { id: 'diploma', nome: 'Primeiro diploma dos irmãos', prog: () => (V.edu.facul ? V.edu.facul.ano / 5 : 0), acao: 'formar-se numa faculdade — aba Carreira › Estudos', ok: () => V.edu.cursos.length > 0 },
        { id: 'base', nome: 'R$ 500 mil de patrimônio', prog: () => patrimonio() / 5e5, acao: 'chegar a R$ 500 mil de patrimônio', ok: () => patrimonio() >= 5e5 },
        { id: 'nome', nome: 'Fama 40 ou um mandato', prog: () => V.fama / 40, acao: 'chegar a fama 40 ou eleger-se para algum cargo', ok: () => V.fama >= 40 || nivelPol() >= 1 },
        { id: 'topo', nome: 'R$ 2 milhões ou fama 70', prog: () => Math.max(patrimonio() / 2e6, V.fama / 70), acao: 'chegar a R$ 2 milhões ou a fama 70', ok: () => patrimonio() >= 2e6 || V.fama >= 70 },
      ] },
  ];
  const sonhoPorId = (id) => SONHOS.find((s) => s.id === id);
  // sonho exclusivo vale só para a origem dele
  const sonhoLiberado = (s) => !s.so || (V && V.origem === s.so);

  // =====================================================================
  //  ESTADO
  // =====================================================================
  function novoDestino(idade) {
    return { sonho: null, marcos: {}, momentos: [], decada: Math.floor((idade || 0) / 10), pausar: false,
      prox: (idade || 0) >= 12 ? (idade || 0) + 1 : R(12, 16), recusas: 0, crise: false, abandonado: null, herdado: false,
      legado: null, caminhos: [], flags: {}, felizSoma: 0, felizN: 0, snap: null, retro: null,
      meta: null, metas: [], metaPaz: 0, decSnap: null };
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
    if (!Array.isArray(d.metas)) d.metas = [];
    if (d.meta && (typeof d.meta !== 'object' || !d.meta.id)) d.meta = null;
    if (typeof d.metaPaz !== 'number') d.metaPaz = 0;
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
  function checarMarcos(silencioso, forcar) {
    const d = D(), s = d && sonhoPorId(d.sonho);
    if (!s) return [];
    const novos = [];
    for (const m of s.marcos) {
      if (d.marcos[m.id] !== undefined) continue;
      let ok = m.id === forcar;   // forcar: id do marco cumprido à força (Modo Deus)
      try { ok = ok || m.ok(); } catch (_) { ok = ok || false; }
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
      if (!V.morto && d.meta && checarMeta() === 'ok') mudou = true;
      if (mudou && !V.morto) save();
    } finally { verificando = false; }
  }

  // =====================================================================
  //  OFERTA DE SONHO, CRISE DOS 40 E HERDEIRO
  // =====================================================================
  function sortearSonhos(n, sem = []) {
    const pool = SONHOS.filter((s) => !sem.includes(s.id) && sonhoLiberado(s)).map((s) => ({ s, w: Math.max(0.3, s.peso()) }));
    const out = [];
    // o sonho da origem sempre aparece na oferta (sem gastar sorteio: não mexe no Math.random)
    const k0 = pool.findIndex((x) => x.s.so);
    if (k0 >= 0 && n > 0) out.push(pool.splice(k0, 1)[0].s);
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
    const metasOk = (d.metas || []).filter((m) => m.res === 'ok').length;
    const paz = clamp(felMedia * 0.7 + V.karma * 0.3 + Math.min(30, d.metaPaz || metasOk * META_PAZ));
    // Trajetória: o que a vida conquistou com esforço (metas, encruzilhadas encaradas, momentos marcantes,
    // diplomas, marcos do sonho). Pesa mais que a sorte de nascer/ganhar na loteria.
    const encr = V.encruz && Array.isArray(V.encruz.feitas) ? V.encruz.feitas.length : 0;
    const m3 = d.momentos.filter((m) => m.peso >= 3 && m.tipo !== 'loteria').length;
    const nMarcos = Object.keys(d.marcos || {}).length + (d.abandonado ? Math.round((d.abandonado.pct || 0) / 25) : 0);
    const trajetoria = clamp(metasOk * 10 + Math.min(encr, 4) * 3 + Math.min(m3, 25) * 2 + V.edu.cursos.length * 8 + nMarcos * 6);
    // fase 3: outros módulos (promessas, redenção…) somam parciais pelo gancho eixoExtra → { pessoas, paz, marca, trajetoria }
    const x = eixoExtra();
    return { sonho: clamp(sonho), pessoas: clamp(pessoas + x.pessoas), marca: clamp(marca + x.marca), paz: clamp(paz + x.paz), trajetoria: clamp(trajetoria + x.trajetoria) };
  }
  const EXTRA_MAX = 20;   // teto do efeito somado de todos os módulos, por eixo
  function eixoExtra() {
    const out = { pessoas: 0, paz: 0, marca: 0, trajetoria: 0 };
    let lista = [];
    try { lista = hook('eixoExtra'); } catch (e) { console.error('destino.eixoExtra', e); }
    for (const r of lista) {
      if (!r || typeof r !== 'object') continue;
      for (const k in out) { const v = Number(r[k]); if (isFinite(v)) out[k] += v; }
    }
    for (const k in out) out[k] = Math.max(-EXTRA_MAX, Math.min(EXTRA_MAX, Math.round(out[k])));
    return out;
  }

  // fase 2: escala linear (a curva antiga achatava a diferença entre quem se esforça e quem joga no automático)
  // faixas calibradas com 800 vidas de bot aleatório (p20 39, p50 50, p80 60, p95 69)
  const LETRAS = [[71, 'S'], [60, 'A'], [50, 'B'], [39, 'C'], [0, 'D']];
  function calcNota() {
    const e = eixos();
    const bruta = e.sonho * 0.25 + e.pessoas * 0.2 + e.marca * 0.15 + e.paz * 0.2 + e.trajetoria * 0.2;
    const nota = clamp(4 + bruta * 1.12);
    const letra = V.idade < 12 && !D().momentos.some((m) => m.peso >= 3) ? 'Vida em branco' : LETRAS.find(([n]) => nota >= n)[1];
    return { nota, letra, eixos: e };
  }

  // ---------- título: substantivo (do sonho ou do maior eixo) + qualificador (de um contraste)
  function substantivos(e) {
    const d = D(), s = sonhoPorId(d.sonho), out = [];
    if (s && pctSimples(s) === 100) out.push(g(...s.titulo));
    if (V.redencao && V.redencao.completa) out.push(g('Renascido', 'Renascida'));   // volta por cima (redencao.js)
    if (out.length) return out;
    if (mandatos().length) out.push(nomeCargoPol(mandatos().reduce((a, m) => ((cargoPol(m) || { nivel: 0 }).nivel > (cargoPol(a) || { nivel: 0 }).nivel ? m : a))));
    if (V.trab) out.push(V.trab.cargo);
    else {
      let best = null;
      for (const id in V.exp || {}) { const emp = empregoPorId(id); if (emp && emp.cargos[V.exp[id].nivel] && (!best || V.exp[id].nivel >= best.n)) best = { n: V.exp[id].nivel, c: emp.cargos[V.exp[id].nivel][0] }; }
      if (best) out.push(best.c);
      if (V.aposentado) out.push(g('Aposentado', 'Aposentada'));
    }
    if (auge() >= 3) { try { const pe = globalThis.PALCO && PALCO.estado(); const n = pe && Array.isArray(pe.degraus) ? pe.degraus[auge()] : pe && pe.nomeNivel; if (n) out.push(String(n).replace(/ \(fora de cena\)$/, '')); } catch (_) { /* sem palco */ } }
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
    encruzilhada: ['Chegou na bifurcação e escolheu. Nunca ficou parado(a) no meio da estrada.', 'Teve coragem de escolher, e isso já é meia vida.'],
    meta: ['Fazia lista de metas e, olha só, cumpria.'],
  };
  function gerarEpitafio(top, rnd) {
    for (const m of top) if (EPITAFIOS[m.tipo]) return pickS(rnd, EPITAFIOS[m.tipo]).replace('avô/avó', g('avô', 'avó')).replace('eleito/a', g('eleito', 'eleita')).replace('parado(a)', g('parado', 'parada'));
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
  //  METAS DA DÉCADA (E6)
  //  Aos 20, 30, 40… abre a "Década em revista" e o jogador escolhe 1 de 3 metas
  //  para os próximos 10 anos. d.meta = { id, nome, desc, icone, de, prazo, base, alvo }
  //  d.metas = histórico [{ id, nome, de, prazo, res: 'ok'|'falhou', idade }]
  //  d.decSnap = retrato do começo da década (para a revista)
  // =====================================================================
  const IMV_RES = () => (typeof IMOVEIS !== 'undefined' ? IMOVEIS.map((x) => x.id) : []);
  const temCasa = () => V.bens.some((b) => b.tipo === 'imovel' && IMV_RES().includes(b.id));
  const liquido = () => V.dinheiro + totalInvest();
  const conjuge = () => V.pessoas.find((p) => p.vivo && p.tipo === 'conjuge');
  const amigosFortes = () => V.pessoas.filter((p) => p.vivo && p.tipo === 'amigo' && p.rel >= 65).length;
  const viciosAtivos = () => (V.pers && V.pers.vicios ? Object.keys(V.pers.vicios).filter((k) => V.pers.vicios[k]) : []);
  const NOME_VICIO = { cigarro: 'o cigarro', bebida: 'a bebida', apostas: 'as apostas', celular: 'o vício em celular' };
  const redondo = (x, m) => Math.max(m, Math.round(x / m) * m);
  const salarioAno = () => (V.trab ? V.trab.salario : 0);
  const META_PAZ = 7;   // pontos no eixo Paz por meta cumprida

  // cada meta: pode() (oferecer?), base() (foto do começo), ok(b), pct(b) 0..1, final (só vale no prazo)
  const METAS = [
    { id: 'casa', icone: '🏠', nome: () => 'Ter a casa própria', desc: () => 'Comprar (ou financiar) um imóvel para morar — aba Finanças',
      pode: () => V.idade >= 20 && V.idade <= 65 && !temCasa(), base: () => ({}), ok: () => temCasa(), pct: () => liquido() / 140000 },
    { id: 'juntar', icone: '💰', nome: (b) => `Juntar ${fmtCurto(b.alvo)}`, desc: (b) => `Ter ${fmt(b.alvo)} entre conta e investimentos — gaste menos, invista na aba Finanças`,
      pode: () => V.idade >= 20 && V.idade <= 70,
      base: () => ({ alvo: redondo(Math.max(0, liquido()) + Math.max(20000, salarioAno() * 1.1), 5000) }),
      ok: (b) => liquido() >= b.alvo, pct: (b) => liquido() / b.alvo },
    { id: 'promocao', icone: '📈', nome: () => 'Subir na carreira', desc: (b) => `Ser promovido(a) ou trocar por um salário 30% maior que ${fmtCurto(b.sal)} — capriche e cuide da relação com a chefia`,
      pode: () => !!(V.trab && !V.trab.publico && V.trab.nivel < topoDe(V.trab.id)),
      base: () => ({ id: V.trab.id, nivel: V.trab.nivel, sal: V.trab.salario }),
      ok: (b) => !!((V.exp && V.exp[b.id] && V.exp[b.id].nivel > b.nivel) || (V.trab && V.trab.salario >= b.sal * 1.3)),
      pct: (b) => (V.trab ? Math.min(0.9, V.trab.salario / (b.sal * 1.3)) : 0) },
    { id: 'concurso', icone: '🏛️', nome: () => 'Passar num concurso', desc: () => 'Tomar posse num cargo público — aba Carreira › Concursos',
      pode: () => V.idade >= 18 && V.idade <= 50 && V.edu.form >= 2 && !(V.trab && V.trab.publico) && (!V.local || V.local.pais === 'BR'),
      base: () => ({}), ok: () => !!(V.trab && V.trab.publico), pct: () => ((V.concurso && V.concurso.preparo) || 0) / 100 },
    { id: 'formar', icone: '🎓', nome: () => 'Pegar o diploma', desc: () => 'Formar-se numa faculdade — aba Carreira › Estudos',
      pode: () => !!V.edu.facul || (V.edu.form >= 2 && V.edu.cursos.length === 0 && V.idade <= 45),
      base: () => ({ n: V.edu.cursos.length }), ok: (b) => V.edu.cursos.length > b.n,
      pct: () => (V.edu.facul ? V.edu.facul.ano / Math.max(1, (cursoPorId(V.edu.facul.curso) || { anos: 4 }).anos) : 0) },
    { id: 'casar', icone: '💍', nome: () => 'Subir ao altar', desc: () => 'Casar — namore e faça o pedido na aba Família',
      pode: () => V.idade >= 20 && V.idade <= 60 && !conjuge(), base: () => ({}), ok: () => !!conjuge(), pct: () => { const p = parceiro(); return p ? 0.4 + p.rel / 250 : 0; } },
    { id: 'filho', icone: '👶', nome: () => 'Aumentar a família', desc: () => 'Ter um filho ou uma filha — toque no seu cônjuge na aba Família',
      pode: () => V.idade >= 20 && V.idade <= 44 && !!conjuge() && filhos().length < 4, base: () => ({ n: filhos().length }), ok: (b) => filhos().length > b.n, pct: () => 0 },
    { id: 'viajar', icone: '✈️', nome: () => 'Conhecer 2 lugares novos', desc: () => 'Fazer 2 viagens — aba Fazer › Viajar',
      pode: () => V.idade >= 20 && V.idade <= 78, base: () => ({ n: V.marcos.viagens || 0 }), ok: (b) => (V.marcos.viagens || 0) >= b.n + 2, pct: (b) => ((V.marcos.viagens || 0) - b.n) / 2 },
    { id: 'vicio', icone: '🚭', nome: (b) => `Largar ${NOME_VICIO[b.v] || 'o vício'}`, desc: () => 'Tratar o vício e ficar limpo(a) — aba Fazer › Perfil',
      pode: () => viciosAtivos().length > 0, base: () => ({ v: pick(viciosAtivos()) }), ok: (b) => !(V.pers && V.pers.vicios && V.pers.vicios[b.v]), pct: () => 0 },
    { id: 'reatar', icone: '🫂', nome: (b) => `Reatar com ${b.mae ? 'sua mãe' : 'seu pai'}`, desc: (b) => `Levar a relação com ${b.nome} a 65% — converse e passe tempo junto na aba Família`,
      pode: () => pais().some((p) => p.rel < 45), base: () => { const p = pais().filter((x) => x.rel < 45).sort((a, b) => a.rel - b.rel)[0]; return { pid: p.id, nome: p.nome, mae: p.tipo === 'mae', r0: p.rel }; },
      ok: (b) => { const p = V.pessoas.find((x) => x.id === b.pid); return !!(p && p.vivo && p.rel >= 65); },
      pct: (b) => { const p = V.pessoas.find((x) => x.id === b.pid); return p ? (p.rel - b.r0) / Math.max(1, 65 - b.r0) : 0; },
      perdida: (b) => { const p = V.pessoas.find((x) => x.id === b.pid); return !p || !p.vivo; } },
    { id: 'amigos', icone: '🤝', nome: () => 'Dois amigos de verdade', desc: () => 'Ter 2 amizades com relação 65%+ — aba Família',
      pode: () => V.idade >= 20 && amigosFortes() < 2, base: () => ({}), ok: () => amigosFortes() >= 2, pct: () => amigosFortes() / 2 },
    { id: 'saude', icone: '🏃', nome: (b) => `Chegar aos ${b.prazo + 1} com saúde de ferro`, desc: () => 'Estar com saúde 70+ no fim da década — academia, médico e boas noites de sono',
      pode: () => V.idade >= 30, base: () => ({ prazo: V.idade + 9 }), final: true, ok: () => V.st.saude >= 70, pct: () => V.st.saude / 70 },
    { id: 'netos', icone: '👵', nome: () => `Conhecer o primeiro neto`, desc: () => 'Ver um neto ou neta nascer — ajude seus filhos a se firmarem',
      pode: () => V.idade >= 45 && netos().length === 0 && V.pessoas.some((p) => p.vivo && p.tipo === 'filho' && p.idade >= 22), base: () => ({}), ok: () => netos().length > 0, pct: () => 0 },
    { id: 'negocio', icone: '🏪', nome: () => 'Abrir o próprio negócio', desc: () => 'Ser dono(a) de uma empresa — aba Carreira › Negócios',
      pode: () => V.idade >= 22 && V.idade <= 62 && !empresas().length, base: () => ({}), ok: () => empresas().length > 0, pct: () => liquido() / 60000 },
    { id: 'bondade', icone: '😇', nome: () => 'Ser lembrado(a) como gente boa', desc: () => 'Chegar a karma 70 — ajude, doe, seja voluntário(a)',
      pode: () => V.karma < 62, base: () => ({ k0: V.karma }), ok: () => V.karma >= 70, pct: (b) => (V.karma - b.k0) / Math.max(1, 70 - b.k0) },
    { id: 'idioma', icone: '🗣️', nome: () => 'Falar outra língua', desc: () => 'Chegar a 60% num idioma — aba Fazer › Curso de idioma',
      pode: () => V.idade >= 18 && V.idade <= 65 && idiomasFluentes() === 0, base: () => ({}), ok: () => idiomasFluentes() > 0,
      pct: () => (V.local && V.local.idiomas ? Math.max(0, ...Object.values(V.local.idiomas)) / 60 : 0) },
    { id: 'sonho', icone: '✨', nome: (b) => `Dar um passo no sonho: ${b.marco}`, desc: (b) => `Cumprir o próximo marco de "${b.sonho}"`,
      pode: () => { const s = sonhoPorId(D().sonho), m = s && proximoMarco(s); if (!m) return false; let x = 0; try { x = m.prog ? +m.prog() || 0 : 0; } catch (_) { x = 0; } return x >= 0.4; },
      base: () => { const s = sonhoPorId(D().sonho), m = proximoMarco(s); return { sonho: s.nome, mid: m.id, marco: m.nome.charAt(0).toLowerCase() + m.nome.slice(1) }; },
      ok: (b) => D().marcos[b.mid] !== undefined, pct: () => 0 },
  ];
  const metaPorId = (id) => METAS.find((m) => m.id === id);

  function snapDecada() {
    const vivosIds = V.pessoas.filter((p) => p.vivo && p.tipo !== 'pet').map((p) => p.id);
    return { idade: V.idade, pat: patrimonio(), seq: V.seq || 0, vivos: vivosIds, par: V.pessoas.filter((p) => p.vivo && (p.tipo === 'parceiro' || p.tipo === 'conjuge')).map((p) => p.id) };
  }
  const rotuloDe = (p) => { try { return rotulo(p); } catch (_) { return p.tipo; } };

  function revistaDecada() {
    const d = D(), sn = d.decSnap, de = Math.max(0, V.idade - 10), ate = V.idade - 1;
    const importa = (p) => ['conjuge', 'parceiro', 'filho', 'neto', 'amigo', 'irmao', 'mae', 'pai'].includes(p.tipo) || p.papel;
    let ganhou = [], perdeu = [];
    if (sn) {
      ganhou = V.pessoas.filter((p) => p.id > sn.seq && p.vivo && importa(p) && (p.tipo !== 'amigo' || p.rel >= 50)).map((p) => `${p.nome} (${rotuloDe(p).toLowerCase()})`);
      perdeu = V.pessoas.filter((p) => sn.vivos.includes(p.id) && (!p.vivo || (sn.par.includes(p.id) && p.tipo === 'ex')) && importa(p))
        .map((p) => `${p.nome} (${!p.vivo ? 'faleceu' : 'separação'})`);
    }
    const triste = /^(luto|preso|falencia|divorcio|demissao|cancelado|decadencia)/;
    const melhor = d.momentos.filter((m) => m.idade >= de && m.idade <= ate && !triste.test(m.tipo || '')).reduce((a, m) => (!a || m.peso >= a.peso ? m : a), null);
    return { de, ate, dinheiro: { antes: sn ? sn.pat : null, depois: patrimonio() }, pessoas: { ganhou: ganhou.slice(0, 6), perdeu: perdeu.slice(0, 6) }, melhor: melhor ? { ...melhor } : null };
  }

  function nomeMeta(m) { const x = metaPorId(m.id); try { return x.nome(m.base); } catch (_) { return m.nome || m.id; } }

  // checa a meta atual; devolve 'ok' | 'falhou' | null
  function checarMeta(fimDoPrazo) {
    const d = D(), m = d && d.meta;
    if (!m) return null;
    const x = metaPorId(m.id);
    if (!x) { d.meta = null; return null; }
    let ok = false;
    const vence = V.idade > m.prazo || fimDoPrazo;
    try { ok = (!x.final || V.idade >= m.prazo) && x.ok(m.base); } catch (_) { ok = false; }
    if (ok) {
      d.metas.push({ id: m.id, nome: m.nome, de: m.de, prazo: m.prazo, res: 'ok', idade: V.idade });
      d.meta = null;
      d.metaPaz = (d.metaPaz || 0) + META_PAZ;
      registrar({ icone: m.icone, texto: `Cumpriu a meta da década: ${m.nome.charAt(0).toLowerCase() + m.nome.slice(1)}.`, peso: 3, tipo: 'meta' });
      mod({ feliz: 6 });
      if (!V.morto) abrirModal({ titulo: `${m.icone} Meta cumprida!`, texto: `${m.nome}. ${pick(['Promessa de ano-novo que vira realidade é raridade. Parabéns!', 'Dez anos de prazo e você nem precisou de todos.', 'Pode riscar da lista com caneta grossa.'])}`,
        classe: 'momento', momento: { peso: 3 }, opcoes: [{ t: 'Próxima! 💪' }] });
      return 'ok';
    }
    let perdida = false;
    try { perdida = !!(x.perdida && x.perdida(m.base)); } catch (_) { perdida = false; }
    if (vence || perdida) {
      d.metas.push({ id: m.id, nome: m.nome, de: m.de, prazo: m.prazo, res: 'falhou', idade: V.idade });
      d.meta = null;
      add(`📅 A meta "${m.nome}" ficou pelo caminho${perdida ? ' — não deu tempo' : ''}.`, 'bad');
      return 'falhou';
    }
    return null;
  }

  function sortearMetas() {
    const ok = METAS.filter((x) => { try { return x.pode(); } catch (_) { return false; } });
    const out = [];
    while (out.length < 3 && ok.length) out.push(ok.splice(Math.floor(Math.random() * ok.length), 1)[0]);
    return out;
  }

  function abrirDecada() {
    const d = D();
    checarMeta(true);   // a meta anterior vence agora
    const rev = revistaDecada();
    d.decSnap = snapDecada();
    const lista = sortearMetas();
    const ofertas = lista.map((x) => { const base = x.base(); const prazo = V.idade + 9; if (x.id === 'saude') base.prazo = prazo; return { x, base, prazo, nome: x.nome(base), desc: x.desc(base) }; });
    const din = rev.dinheiro.antes === null ? `Patrimônio hoje: ${fmtCurto(rev.dinheiro.depois)}.` : `Patrimônio: de ${fmtCurto(rev.dinheiro.antes)} para ${fmtCurto(rev.dinheiro.depois)}.`;
    const pes = [rev.pessoas.ganhou.length ? `Chegaram: ${rev.pessoas.ganhou.join(', ')}.` : '', rev.pessoas.perdeu.length ? `Partiram: ${rev.pessoas.perdeu.join(', ')}.` : ''].filter(Boolean).join(' ');
    const texto = `Dos ${rev.de} aos ${rev.ate}. ${din} ${pes}${rev.melhor ? ` Melhor momento: ${rev.melhor.texto}` : ''} Qual vai ser a meta até os ${V.idade + 9}?`;
    d.pausar = true;
    fila.push({ titulo: `📅 Década em revista · ${rev.de}–${rev.ate}`, classe: 'decada', revista: rev, texto,
      metas: ofertas.map((o) => ({ id: o.x.id, icone: o.x.icone, nome: o.nome, desc: o.desc, prazo: o.prazo })),
      opcoes: [
        ...ofertas.map((o) => ({ t: `${o.x.icone} ${o.nome}`, icone: o.x.icone, desc: `${o.desc} · até os ${o.prazo}`, f: () => {
          d.meta = { id: o.x.id, nome: o.nome, desc: o.desc, icone: o.x.icone, de: V.idade, prazo: o.prazo, base: o.base, ops: [V.idade + R(2, 4), V.idade + R(5, 8)] };
          checarMeta();
          return d.meta ? `${o.x.icone} Meta da década: ${o.nome} (até os ${o.prazo}).` : '';
        } })),
        { t: 'Sem meta: deixa a vida me levar', icone: '🍃', desc: 'Nenhum compromisso para a próxima década', f: () => 'Você decidiu viver a próxima década sem plano. Zeca Pagodinho aprovaria.' },
      ] });
  }

  // ---------- oportunidades da meta: a vida oferece um atalho (com custo) algumas vezes na década.
  // Entram só em anos sem outra decisão (ver init: embrulha anoEventos).
  const pessoaId = (id) => V.pessoas.find((p) => p.id === id);
  const OPORT = {
    casa: () => { const k = IMOVEIS[0]; return { texto: `Um(a) corretor(a) insistente achou ${k.nome.toLowerCase()} por ${fmt(k.preco)}, aceitando 20% de entrada e 20 anos de parcelas.`,
      sim: { t: '🔑 Financiar', f: () => (globalThis.finAPI ? finAPI.financiar(`imovel:${k.id}`, 0.2, 20) : 'O banco estava fechado.') } }; },
    promocao: () => (V.trab && !V.trab.publico ? { texto: `Abriu uma vaga interna acima da sua. ${V.trab.chefe ? V.trab.chefe.nome : 'A chefia'} perguntou quem topa liderar o projeto mais enrolado da empresa.`,
      sim: { t: '🙋 Pegar o projeto', f: () => { if (!V.trab) return ''; V.trab.desemp = clamp(V.trab.desemp + R(10, 16)); if (V.trab.chefe) V.trab.chefe.rel = clamp(V.trab.chefe.rel + R(5, 10)); mod({ feliz: -3, saude: -1 }); return 'Você virou noites, mas o projeto saiu. Todo mundo na diretoria agora sabe o seu nome.'; } } } : null),
    concurso: () => {
      const c = CONCURSOS.filter((x) => !reqConcurso(x).length).sort((a, b) => a.dif - b.dif)[0];
      if (!c) return null;
      return { texto: `Saiu o edital de ${c.nome}, com prova em três meses. Inscrição de ${fmt(c.taxa)}.`,
        sim: { t: '📚 Estudar e prestar', f: () => { if (V.dinheiro < c.taxa) return 'Faltou dinheiro para a inscrição.'; din(-c.taxa); V.concurso.preparo = clamp(V.concurso.preparo + R(15, 25)); V.concurso.estudou = V.idade; mod({ feliz: -2 });
          if (P(chanceConcurso(c))) return tomarPosse(c); return `❌ Não foi dessa vez em ${c.nome}, mas o estudo ficou.`; } } };
    },
    formar: () => {
      if (V.edu.facul) return null;
      const c = CURSOS.filter((x) => V.st.intel >= x.dif - 15).sort((a, b) => b.dif - a.dif)[0] || CURSOS.find((x) => x.id === 'ped');
      return { texto: `Um programa de bolsas abriu vagas em ${c.nome} para quem tem ensino médio. Aula à noite, prova no sábado.`,
        sim: { t: '✏️ Fazer a prova', f: () => { if (V.edu.facul) return ''; if (P(clamp(((V.st.intel - c.dif) / 50 + 0.55) * 100, 15, 90) / 100)) { V.edu.facul = { curso: c.id, ano: 0, custo: 0 }; mod({ feliz: 8 }); return `🎉 Bolsa conquistada em ${c.nome}!`; } return 'Você não passou, mas descobriu que ainda lembra a fórmula de Bhaskara.'; } } };
    },
    casar: () => {
      const p = parceiro();
      if (p && p.tipo === 'parceiro') return { texto: `Você e ${p.nome} estavam vendo vídeo de pedido de casamento no sofá e ${p.sexo === 'F' ? 'ela' : 'ele'} disse: "Que lindo, né?" Foi uma indireta. Bem direta.`,
        sim: { t: '💍 Fazer o pedido', f: () => { if (!p.vivo || p.tipo !== 'parceiro') return ''; if (p.rel > 40 && P(0.5 + p.rel / 200)) return casar(p); p.rel = clamp(p.rel - 10); return `${p.nome} pediu um tempo para pensar. A aliança voltou para a gaveta.`; } } };
      if (p) return null;
      return { texto: 'Um casal de amigos jura que tem a pessoa perfeita para te apresentar. "Confia!"',
        sim: { t: '🍷 Topar o encontro', f: () => { if (parceiro()) return ''; if (!P(0.65)) return 'O encontro foi educado e só. Pelo menos a sobremesa estava boa.'; const q = novaPessoa('parceiro', { sexo: V.sexo === 'M' ? 'F' : 'M', idadeBase: V.idade, rel: R(58, 72) }); mod({ feliz: 6 }); return `Deu liga! Você começou a namorar ${q.nome}.`; } } };
    },
    filho: () => { const c = conjuge(); return c ? { texto: `${c.nome} apareceu com um macacãozinho de bebê "só para ver como fica".`, sim: { t: '👶 Tentar um filho', f: () => terFilho(c) } } : null; },
    viajar: () => ({ texto: 'Passagem em promoção relâmpago: ida e volta pelo preço de uma pizza família (quase).',
      sim: { t: '🧳 Comprar e ir', f: () => { const x = R(25, 45) * 100; if (V.dinheiro < x) return 'O cartão recusou. A promoção acabou.'; din(-x); V.marcos.viagens = (V.marcos.viagens || 0) + 1; mod({ feliz: R(6, 12) }); return `✈️ Você foi para ${pick(['Jericoacoara', 'Ouro Preto', 'Santiago', 'Foz do Iguaçu', 'Lisboa', 'Cartagena', 'Paraty'])} por ${fmt(x)} e voltou com um ímã de geladeira.`; } } }),
    vicio: (b) => (V.pers && V.pers.vicios && V.pers.vicios[b.v] ? { texto: 'Um grupo de apoio começou a se reunir no salão do bairro, toda quinta, com café e bolo de fubá.',
      sim: { t: '🤝 Ir às reuniões', f: () => { const pv = globalThis.__pers; if (!pv || !pv.tratarVicio) return ''; const r = pv.tratarVicio(b.v, false); if (V.pers.vicios[b.v] && P(0.35)) { V.pers.vicios[b.v] = 0; V.pers.remissao[b.v] = true; mod({ feliz: 6 }); return '✅ Com o grupo, deu certo: você largou! Fique de olho nas recaídas.'; } return r; } } } : null),
    reatar: (b) => { const p = pessoaId(b.pid); return p && p.vivo ? { texto: `Aniversário de ${p.nome}. Ninguém espera que você apareça.`,
      sim: { t: '🎂 Aparecer com bolo', f: () => { p.rel = clamp(p.rel + R(14, 24)); mod({ feliz: 3 }); return `${p.nome} abriu a porta, olhou o bolo, olhou você e disse "entra". Já é um começo.`; } } } : null; },
    amigos: () => ({ texto: `Abriu uma turma de ${pick(['futebol de quinta', 'coral do bairro', 'corrida no parque', 'jogos de tabuleiro'])} perto de casa.`,
      sim: { t: '🙌 Entrar na turma', f: () => { if (!P(0.7)) { mod({ feliz: 2 }); return 'Você foi a três encontros, riu bastante, mas ninguém virou amigo(a) de verdade ainda.'; } const q = novaPessoa('amigo', { idadeBase: V.idade, rel: R(70, 82) }); mod({ feliz: 4 }); return `Você fez amizade com ${q.nome} logo no primeiro dia.`; } } }),
    saude: () => ({ texto: 'Uma corrida de rua de 5 km vai passar na frente da sua casa. Inscrição com camiseta e medalha.',
      sim: { t: '👟 Treinar e correr', f: () => { mod({ saude: R(5, 9), feliz: 3 }); return 'Você completou a prova. Mancando, mas completou. A medalha mora na sala agora.'; } } }),
    negocio: () => {
      const n = NEGOCIOS.filter((x) => x.abertura <= V.dinheiro).sort((a, b) => b.abertura - a.abertura)[0];
      return n ? { texto: `Um ponto comercial ótimo ficou vago perto de casa. Daria um(a) ${n.nome.toLowerCase()} e tanto.`,
        sim: { t: `${n.icone} Abrir ${n.nome}`, f: () => { abrirNegocio(n.id); return ''; } } } : null;
    },
    bondade: () => ({ texto: 'A creche do bairro está pedindo ajuda para reformar o parquinho.',
      sim: { t: '🛠️ Ajudar no mutirão', f: () => { karma(R(5, 8)); din(-Math.min(Math.max(0, V.dinheiro), 500)); mod({ feliz: 4 }); return 'Você passou o sábado pintando balanço. As crianças te chamaram de tio(a) do parquinho.'; } } }),
    idioma: () => ({ texto: 'Um aplicativo de idiomas ofereceu um ano de aulas com professor nativo pela metade do preço.',
      sim: { t: '🗣️ Assinar', f: () => { const k = Object.keys(V.local.idiomas).sort((a, b) => V.local.idiomas[b] - V.local.idiomas[a])[0] || 'en'; din(-1500); V.local.idiomas[k] = clamp(V.local.idiomas[k] + R(18, 28)); return `Você estudou todo dia. O ${({ en: 'inglês', es: 'espanhol', de: 'alemão', ja: 'japonês', fr: 'francês' })[k] || 'idioma'} deu um salto.`; } } }),
  };
  function oportunidadeMeta() {
    const d = D(), m = d && d.meta;
    if (!m || !Array.isArray(m.ops) || !m.ops.length || m.ops[0] > V.idade || V.idade > m.prazo) return false;
    m.ops.shift();
    const f = OPORT[m.id];
    let o = null;
    try { o = f ? f(m.base) : null; } catch (e) { console.error('destino.oportunidade', m.id, e); o = null; }
    if (!o) return false;
    fila.push({ titulo: `${m.icone} Chance para a meta`, classe: 'meta', texto: `${o.texto} (Meta da década: ${m.nome}.)`,
      opcoes: [o.sim, { t: 'Agora não', f: () => pick(['Fica para a próxima. A meta não foge (o prazo, sim).', 'Você deixou passar. Talvez apareça outra chance.']) }] });
    return true;
  }

  function metaAtual() {
    const d = D(), m = d && d.meta;
    if (!m) return null;
    const x = metaPorId(m.id);
    let pct = 0;
    try { pct = x.ok(m.base) && !x.final ? 1 : Math.max(0, Math.min(0.99, +x.pct(m.base) || 0)); } catch (_) { pct = 0; }
    return { id: m.id, icone: m.icone, nome: m.nome, desc: m.desc, prazo: m.prazo, de: m.de, anosRestantes: Math.max(0, m.prazo - V.idade), pct: Math.round(pct * 100) };
  }

  // =====================================================================
  //  RITMO (E10): anos calmos para o diário agrupar
  //  Ano calmo = nenhuma decisão, nenhuma linha boa/ruim/grande e no máximo 1 fato miúdo
  //  (além da rotina: idade, salário, contas, 'dim'). O front agrupa e pode esconder o fato miúdo.
  // =====================================================================
  const ROTINA = /em apostas este ano|^💸 Contas do ano|^💼 Salário do ano|^🏖️ Aposentadoria:/;
  function anoCalmo(idade, entrada) {
    const e = entrada || (V && V.log.find((x) => x.idade === idade));
    if (!e || e.idade < 4) return false;
    if (V && V.ritmo && V.ritmo.dec && V.ritmo.dec.includes(e.idade)) return false;
    let miudas = 0;
    for (const l of e.linhas) {
      if (l.k === 'idade' || l.k === 'money' || l.k === 'dim' || ROTINA.test(l.t)) continue;
      if (l.k || / · /.test(l.t) || ++miudas > 1) return false;   // good/bad/big, resultado de modal ou 2+ fatos = não é calmo
    }
    return true;
  }
  // trechos de 2+ anos calmos seguidos na mesma cidade: [{ de, ate, cidade, texto }]
  function trechosCalmos() {
    if (!V) return [];
    const out = [];
    let cur = null;
    for (const e of V.log) {
      const c = anoCalmo(e.idade, e), cid = e.cidade || null;
      if (c && cur && cur.ate === e.idade - 1 && cur.cidade === cid) { cur.ate = e.idade; continue; }
      if (cur && cur.ate > cur.de) out.push(cur);
      cur = c ? { de: e.idade, ate: e.idade, cidade: cid } : null;
    }
    if (cur && cur.ate > cur.de) out.push(cur);
    out.forEach((t) => (t.texto = `${t.de}–${t.ate} · anos tranquilos${t.cidade ? ` em ${t.cidade}` : ''}`));
    return out;
  }
  globalThis.RITMO = { anoCalmo, trechos: trechosCalmos };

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
    metaDecada: metaAtual,
    metas: () => (D() ? (D().metas || []).map((m) => ({ ...m })) : []),
    momentos: () => (D() ? D().momentos.map((m) => ({ ...m })) : []),
    retrospectiva,
    pedirPausa() { const d = D(); if (!d || !d.pausar) return false; d.pausar = false; return true; },
    // usados por arcos.js e testes
    registrar, caminho, SONHOS, nota: () => (D() ? calcNota() : null), eixoExtra,
    // Modo Deus (deus.js): escolhe qualquer sonho e cumpre o próximo marco com o registro/festa de sempre
    escolherSonho: (id) => (D() && sonhoPorId(id) ? escolher(id, []) : null),
    forcarMarco: () => { const d = D(), s = d && sonhoPorId(d.sonho), m = s && proximoMarco(s); if (!m) return null; checarMarcos(false, m.id); return { id: m.id, nome: m.nome, ultimo: m === s.marcos[s.marcos.length - 1] }; },
    sonhoDaOrigem: (origem) => { const s = SONHOS.find((x) => x.so === origem); return s ? { id: s.id, icone: s.icone, nome: s.nome, frase: s.frase } : null; },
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
      // oportunidade da meta só entra em ano sem outra decisão (o anoEventos do app limita o resto)
      const origEventos = anoEventos;
      anoEventos = function () {
        try { if (V && V.destino && V.idade >= 20 && !(V.soc && V.soc.preso) && !fila.some((m) => (m.opcoes || []).filter((o) => !o.off).length >= 2)) oportunidadeMeta(); } catch (e) { console.error('destino.meta', e); }
        return origEventos.apply(this, arguments);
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
      if (V.idade > 0 && V.idade % 10 === 0 && Math.floor(V.idade / 10) !== d.decada) {
        d.decada = Math.floor(V.idade / 10); d.pausar = true;
        if (V.idade === 10) d.decSnap = snapDecada();
        else if (V.idade >= 20 && V.idade <= 90 && !(V.soc && V.soc.preso)) abrirDecada();
        else checarMeta();
      } else checarMeta();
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
        // fase 3: últimos registros antes de fechar a retrospectiva (metas de dinastia da hora da morte)
        try { hook('antesRetro'); } catch (e) { console.error('destino.antesRetro', e); }
        d.retro = null;
        const r = retrospectiva();
        const c = S.cemiterio[0];
        if (c) Object.assign(c, { nota: r.nota, letra: r.letra, titulo: r.titulo, sonho: r.sonho.id ? r.sonho.nome : null, sonhoOk: r.sonho.cumprido,
          icone: r.sonho.icone, momentos: r.top.slice().sort((a, b) => b.peso - a.peso).slice(0, 3).map((m) => ({ icone: m.icone, idade: m.idade, texto: m.texto })) });
      } catch (e) { console.error('destino.morrer', e); }
    },
  });
})();
