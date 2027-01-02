// =====================================================================
//  OUTRA VIDA · simulador de vida (PWA, roda offline no celular)
//  Estado salvo no aparelho (localStorage). Dados em data.js.
// =====================================================================
'use strict';

const KEY = 'outra-vida:v1';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- utilidades usadas também pelos eventos (data.js)
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const P = (p) => Math.random() < p;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, Math.round(x)));
// definido cedo: a migração de saves antigos (migrar, logo abaixo) já usa o ano atual
const anoAtual = () => V.anoNasc + V.idade;
const fmt = (n) => (n < 0 ? '-' : '') + 'R$ ' + Math.abs(Math.round(n)).toLocaleString('pt-BR');
const fmtCurto = (n) => {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e6) return `${s}R$ ${(a / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (a >= 1e4) return `${s}R$ ${Math.round(a / 1e3)} mil`;
  return fmt(n);
};

// ---------- estado
const THEMES = { petroleo: 'Petróleo', padrao: 'Padrão', pixel: '8-Bit', minimal: 'Minimalista' };
const novoEstado = () => ({ settings: { theme: 'petroleo', mode: 'dark' }, vida: null, cemiterio: [], conquistas: {} });
let S;
try { S = Object.assign(novoEstado(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (_) { S = novoEstado(); }
let V = S.vida;

// Completa saves antigos (e vidas novas) com os campos que vieram depois
// Chama um gancho em todos os módulos (public/modulos/) e devolve a lista de resultados
function hook(nome, ...args) {
  const r = [];
  for (const m of MODULOS) if (typeof m[nome] === 'function') r.push(m[nome](...args));
  return r;
}
// junta o HTML devolvido pelos módulos (ignora quem não devolve texto)
const hookHtml = (nome, ...args) => hook(nome, ...args).filter((x) => typeof x === 'string').join('');
const somaHook = (nome) => hook(nome).reduce((s, x) => s + (Number(x) || 0), 0);
const multHook = (nome) => hook(nome).reduce((a, x) => a * (Number(x) || 1), 1);   // multiplicadores (cidade, país...)

function migrar() {
  if (!S.conquistas || typeof S.conquistas !== 'object') S.conquistas = {};
  if (!Array.isArray(S.cemiterio)) S.cemiterio = [];
  if (!V) return;
  if (typeof V.karma !== 'number') V.karma = 50;
  V.invest = Object.assign({ poupanca: 0, acoes: 0, cripto: 0 }, V.invest || {});
  V.marcos = Object.assign({ loteria: false, viagens: 0, pets: 0, fundo: false }, V.marcos || {});
  if (!V.feitos) V.feitos = [];
  if (!V.acoes) V.acoes = {};
  // CNH com categorias (saves antigos tinham só V.cnh = true/false: vira categoria B)
  V.hab = Object.assign({ A: false, B: !!V.cnh, pontos: 0, susp: 0, recicl: false, matric: null }, V.hab || {});
  V.concurso = Object.assign({ preparo: 0, espera: null, estudou: -1 }, V.concurso || {});
  if (!V.edu.posFeitas) V.edu.posFeitas = [];
  if (V.edu.pos === undefined) V.edu.pos = null;
  if (V.trab && !V.trab.publico && !V.trab.chefe) criarChefe(V.trab);
  // histórico de experiência (sobrevive ao fim do emprego); saves antigos partem do emprego atual
  if (!V.exp || typeof V.exp !== 'object') {
    V.exp = {};
    if (V.trab && V.trab.id) V.exp[V.trab.id] = { anos: V.trab.anos || 0, nivel: V.trab.nivel || 0, ultimo: V.idade };
  }
  V.cnh = !!((V.hab.A || V.hab.B) && !V.hab.susp && !V.hab.recicl);
  // negócios, carteira de investimentos e aluguéis
  if (!Array.isArray(V.empresas)) V.empresas = [];
  if (!V.carteira) {
    V.carteira = { poupanca: V.invest.poupanca || 0, etf: V.invest.acoes || 0, cripto: V.invest.cripto || 0 };
    V.invest = { poupanca: 0, acoes: 0, cripto: 0 };
  }
  V.mercado = Object.assign({ humor: 0, ret: {} }, V.mercado || {});
  const imv = V.bens.filter((b) => b.tipo === 'imovel');
  if (imv.some((b) => b.moro === undefined)) imv.forEach((b, k) => { b.moro = k === 0 && !V.moraComPais; b.alugado = !b.moro; });
  hook('migrar');
}
migrar();

const save = () => {
  S.vida = V;
  if (V) checaConquistas();
  localStorage.setItem(KEY, JSON.stringify(S));
};

let tab = 'vida';
let fila = novaFila();  // eventos com escolha esperando resposta
// Q3 (fase 4): cada modal que entra na fila ganha a categoria do balanço de quem o abriu
// (m.cat, o tipo do modal ou o módulo que estava rodando). As opções rodam dentro dela.
function novaFila() {
  const a = [];
  Object.defineProperty(a, 'push', { value(...ms) { ms.forEach(marcarCat); return Array.prototype.push.apply(a, ms); } });
  return a;
}
function catDoModal(m) {
  if (m.cat) return m.cat;
  const cl = String(m.classe || '');
  if (/capitulo/.test(cl)) return 'arcos';
  if (/encruzilhada|decada|meta|sonho|estagnacao/.test(cl)) return 'destino';
  const atual = globalThis.BALANCO && BALANCO.catAtual ? BALANCO.catAtual() : null;
  if (atual && atual !== 'avulso') return atual;
  if (/cena|momento|dinastia|carta|mundo/.test(cl)) return 'eventos';
  return null;
}
function marcarCat(m) {
  if (!m || typeof m !== 'object' || m.__cat || !globalThis.BALANCO || !BALANCO.com) return m;
  const c = catDoModal(m);
  Object.defineProperty(m, '__cat', { value: c || '-', enumerable: false });
  if (c) (m.opcoes || []).forEach((o) => { if (o && typeof o.f === 'function') { const f = o.f; o.f = function (...a) { return BALANCO.com(c, () => f.apply(this, a)); }; } });
  return m;
}
const comCat = (c, fn) => (c && globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
let modalAberto = false;

// =====================================================================
//  PESSOAS
// =====================================================================
function nomeAleatorio(sexo) { return pick((sexo || (P(0.5) ? 'M' : 'F')) === 'M' ? NOMES_M : NOMES_F); }

function novaPessoa(tipo, o = {}) {
  const sexo = o.sexo || (P(0.5) ? 'M' : 'F');
  const idade = o.idade !== undefined ? o.idade : Math.max(0, (o.idadeBase || 20) + R(-2, 2));
  const p = { id: ++V.seq, tipo, sexo, nome: o.nome || nomeAleatorio(sexo), sobrenome: o.sobrenome || pick(SOBRENOMES),
    idade, rel: o.rel !== undefined ? o.rel : R(55, 80), vivo: true };
  if (o.especie) { p.especie = o.especie; p.sobrenome = ''; }
  V.pessoas.push(p);
  return p;
}
const vivos = (tipo) => V.pessoas.filter((p) => p.vivo && (!tipo || p.tipo === tipo));
const pais = () => V.pessoas.filter((p) => p.vivo && (p.tipo === 'mae' || p.tipo === 'pai'));
const parceiro = () => V.pessoas.find((p) => p.vivo && (p.tipo === 'parceiro' || p.tipo === 'conjuge'));
const nomeCompleto = (p) => `${p.nome}${p.sobrenome ? ' ' + p.sobrenome : ''}`;

function rotulo(p) {
  const f = p.sexo === 'F';
  return ({
    mae: 'Mãe', pai: 'Pai', irmao: f ? 'Irmã' : 'Irmão', parceiro: f ? 'Namorada' : 'Namorado',
    conjuge: f ? 'Esposa' : 'Marido', filho: f ? 'Filha' : 'Filho', neto: f ? 'Neta' : 'Neto',
    amigo: f ? 'Amiga' : 'Amigo', ex: f ? 'Ex-namorada' : 'Ex-namorado', pet: p.especie === 'gato' ? 'Gato' : 'Cachorro',
  })[p.tipo] || p.tipo;
}

function avatar(sexo, idade) {
  if (idade < 3) return '👶';
  if (idade < 13) return sexo === 'F' ? '👧' : '👦';
  if (idade < 60) return sexo === 'F' ? '👩' : '👨';
  return sexo === 'F' ? '👵' : '👴';
}
const avatarPessoa = (p) => (p.tipo === 'pet' ? (p.especie === 'gato' ? '🐈' : '🐕') : avatar(p.sexo, p.idade));

// =====================================================================
//  ATRIBUTOS, DINHEIRO E DIÁRIO
// =====================================================================
const STATS = [
  { id: 'feliz', nome: 'Felicidade', icone: '😊' },
  { id: 'saude', nome: 'Saúde', icone: '❤️' },
  { id: 'intel', nome: 'Inteligência', icone: '🧠' },
  { id: 'beleza', nome: 'Aparência', icone: '✨' },
];

function mod(o) { for (const k in o) V.st[k] = clamp(V.st[k] + o[k]); }
function din(x) { V.dinheiro = Math.round(V.dinheiro + x); }

function add(texto, tipo = '') {
  let e = V.log[V.log.length - 1];
  if (!e || e.idade !== V.idade) { e = { idade: V.idade, ano: anoAtual(), cidade: V.cidade, linhas: [] }; V.log.push(e); }   // cidade: para agrupar anos calmos
  e.linhas.push({ t: texto, k: tipo });
  if (V.log.length > 130) V.log.shift();
}

// =====================================================================
//  BENS
// =====================================================================
const veiculos = () => V.bens.filter((b) => b.tipo === 'veiculo');
const imoveis = () => V.bens.filter((b) => b.tipo === 'imovel');
function valorBem(b) {
  if (b.tipo === 'veiculo') return Math.round(b.compra * Math.pow(0.88, b.anos));
  return b.valor;
}
const patrimonio = () => V.dinheiro + totalInvest() + valorEmpresas() + V.bens.reduce((s, b) => s + valorBem(b), 0) + somaHook('patrimonio');

// =====================================================================
//  NASCER
// =====================================================================
function nascer({ nome, sobrenome, sexo, cidade, origem }) {
  const ano = new Date().getFullYear();
  V = {
    nome, sobrenome, sexo, cidade, anoNasc: ano, idade: 0, seq: 0, geracao: 1,
    st: { feliz: R(60, 95), saude: R(70, 100), intel: R(20, 90), beleza: R(20, 90) },
    fama: 0, dinheiro: 0, log: [], pessoas: [], bens: [], doencas: [], feitos: [], acoes: {},
    escola: null, edu: { form: 0, nota: R(45, 75), facul: null, cursos: [] },
    trab: null, aposentado: false, pensao: 0, moraComPais: true, cnh: false, morto: false, causa: '', origem: origem || 'comum',
  };
  migrar();
  criarFamilia();
  hook('nascer', { nome, sobrenome, sexo, cidade, origem: V.origem });   // origens.js aplica a carta de origem (E9)
  add(`Você nasceu ${sexo === 'F' ? 'menina' : 'menino'} em ${cidade}, no ano de ${ano}.`, 'big');
  const m = V.pessoas.find((p) => p.tipo === 'mae'), pai = V.pessoas.find((p) => p.tipo === 'pai');
  add(`Sua mãe é ${nomeCompleto(m)} (${m.idade} anos) e seu pai é ${nomeCompleto(pai)} (${pai.idade} anos).`);
  const irm = vivos('irmao');
  if (irm.length) add(`Você tem ${irm.length === 1 ? '1 irmão(ã)' : irm.length + ' irmãos'}: ${irm.map((i) => i.nome).join(', ')}.`);
  hook('nasceu', { origem: V.origem });   // narrativa da origem, depois da apresentação da família
  tab = 'vida';
  save(); render();
}

function criarFamilia() {
  const idadeMae = R(18, 40);
  novaPessoa('mae', { sexo: 'F', idade: idadeMae, rel: R(65, 95) });
  novaPessoa('pai', { sexo: 'M', idade: idadeMae + R(-3, 9), rel: R(55, 95), sobrenome: V.sobrenome });
  const n = pick([0, 0, 1, 1, 1, 2]);
  for (let i = 0; i < n; i++) novaPessoa('irmao', { idade: R(1, 9), sobrenome: V.sobrenome, rel: R(45, 85) });
}

// Continuar a família como um filho depois da morte
function continuarComo(fid) {
  const velho = V;
  const f = velho.pessoas.find((p) => p.id === fid);
  const herdeiros = velho.pessoas.filter((p) => p.vivo && p.tipo === 'filho');
  const empresas = velho.empresas || [];
  // Q2/F4: a divisão da herança é explicada; testamento.js pode devolver outra divisão pelo gancho 'heranca'
  const base = divisaoPadrao(herdeiros, f);
  const div = hook('heranca', velho, herdeiros, base).find((x) => x && typeof x === 'object' && typeof x.valor === 'number') || base;
  const heranca = Math.max(0, Math.round(div.valor));
  const conj = velho.pessoas.find((p) => p.tipo === 'conjuge' || p.tipo === 'parceiro');
  V = {
    nome: f.nome, sobrenome: f.sobrenome, sexo: f.sexo, cidade: velho.cidade, anoNasc: anoAtual() - f.idade,
    idade: f.idade, seq: 0, geracao: (velho.geracao || 1) + 1,
    st: { feliz: R(40, 70), saude: clamp(R(60, 100) - f.idade / 3), intel: clamp((velho.st.intel + R(10, 90)) / 2), beleza: clamp((velho.st.beleza + R(10, 90)) / 2) },
    fama: Math.round(velho.fama / 2), dinheiro: 0, log: [], pessoas: [], bens: [], doencas: [], feitos: [], acoes: {},
    escola: null, edu: { form: f.idade >= 18 ? 2 : f.idade >= 15 ? 1 : 0, nota: R(45, 75), facul: null, cursos: [] },
    trab: null, aposentado: false, pensao: 0, moraComPais: f.idade < 18, cnh: false, morto: false, causa: '',
  };
  migrar();
  V.karma = clamp((velho.karma + 50) / 2);
  V.empresas = empresas.map((e) => ({ ...e, dedic: 'distante' }));
  if (V.empresas.length) add(`Você herdou: ${V.empresas.map((e) => e.nome).join(', ')}.`);
  if (f.idade >= 6 && f.idade < 15) V.escola = 'fund';
  else if (f.idade >= 15 && f.idade < 18) V.escola = 'medio';
  const tipoVelho = velho.sexo === 'F' ? 'mae' : 'pai';
  V.pessoas.push({ id: ++V.seq, tipo: tipoVelho, sexo: velho.sexo, nome: velho.nome, sobrenome: velho.sobrenome, idade: velho.idade, rel: f.rel, vivo: false });
  if (conj) V.pessoas.push({ ...conj, id: ++V.seq, tipo: conj.sexo === 'F' ? 'mae' : 'pai', rel: R(50, 85) });
  herdeiros.filter((h) => h.id !== fid).forEach((h) => V.pessoas.push({ ...h, id: ++V.seq, tipo: 'irmao', rel: R(40, 80) }));
  migrar();
  // a herança entra no 1º balanço do herdeiro como categoria própria (não some no saldo inicial)
  if (heranca) { if (globalThis.BALANCO && BALANCO.registrarHeranca) BALANCO.registrarHeranca(heranca, div.linhas); else din(heranca); }
  hook('herdar', velho, f);
  add(`Você é ${nomeCompleto(V)}, ${V.geracao}ª geração da família.`, 'big');
  add(`${velho.nome} faleceu e deixou ${fmt(heranca)} de herança para você.`, 'money');
  if (div.linhas && div.linhas.length) add(`📜 ${div.linhas.join(' · ')}`, 'dim');
  tab = 'vida';
  save(); render();
}

// Divisão sem testamento (regra de sempre, agora explicada): patrimônio fora as empresas,
// -15% de custos e impostos de inventário, dividido igualmente entre os filhos vivos.
function divisaoPadrao(herdeiros, f) {
  const bruto = Math.max(0, Math.round(patrimonio() - valorEmpresas()));
  const custo = Math.round(bruto * 0.15);
  const n = Math.max(1, herdeiros.length);
  const valor = Math.max(0, Math.round((bruto - custo) / n));
  return { bruto, custo, n, valor, fid: f ? f.id : null,
    linhas: [`Patrimônio ${fmtCurto(bruto)}`, `-${fmtCurto(custo)} de custos e impostos de inventário (15%)`, n > 1 ? `÷ ${n} filhos = ${fmtCurto(valor)}` : `= ${fmtCurto(valor)} para você`] };
}

// =====================================================================
//  O ANO PASSA
// =====================================================================
function envelhecer() {
  if (!V || V.morto || modalAberto) return;
  V.stAntes = { ...V.st };   // para o HUD mostrar a variação do ano
  V.idade++;
  V.acoes = {};
  add(V.idade === 1 ? 'Você fez 1 aninho.' : `Você fez ${V.idade} anos.`, 'idade');

  anoPessoas();
  if (V.morto) return fimDoAno();
  anoEstudo();
  anoTrabalho();
  anoContas();
  anoInvest();
  anoPos();
  anoConcurso();
  anoCNH();
  hook('ano');
  if (V.morto) return fimDoAno();
  V.karma = clamp(V.karma + (50 - V.karma) * 0.04);
  anoSaude();
  if (checaMorte()) return fimDoAno();
  anoEventos();
  fimDoAno();
}

function fimDoAno() {
  save(); render();
  proximoModal();
  if (V.morto) { tab = 'morte'; render(); }
  const lg = $('#log'); if (lg) lg.scrollTop = lg.scrollHeight;
}

const pMortePorIdade = (i) => (i < 55 ? 0.001 : Math.pow((i - 55) / 42, 3) * 0.65);

function anoPessoas() {
  for (const p of V.pessoas) {
    if (!p.vivo) continue;
    p.idade++;
    if (p.tipo !== 'pet') p.rel = clamp(p.rel - R(0, 3));
    const morre = p.tipo === 'pet' ? p.idade > R(11, 17) : P(pMortePorIdade(p.idade) + (p.idade < 50 ? 0.0005 : 0));
    if (morre) {
      p.vivo = false;
      const r = rotulo(p).toLowerCase();
      if (p.tipo === 'mae' || p.tipo === 'pai') {
        mod({ feliz: -15 });
        add(`💔 ${p.tipo === 'mae' ? 'Sua mãe' : 'Seu pai'}, ${p.nome}, faleceu aos ${p.idade} anos.`, 'bad');
        if (V.idade >= 18 && P(0.6)) { const x = R(5, 150) * 1000; din(x); add(`Você recebeu ${fmt(x)} de herança.`, 'good'); }
      } else if (p.tipo === 'conjuge') {
        mod({ feliz: -25 }); add(`💔 Seu grande amor, ${p.nome}, faleceu aos ${p.idade} anos.`, 'bad');
      } else if (p.tipo === 'filho') {
        mod({ feliz: -30 }); add(`💔 ${p.nome}, ${r}, faleceu. Uma dor sem tamanho.`, 'bad');
      } else if (p.tipo === 'pet') {
        mod({ feliz: -8 }); add(`🐾 ${p.nome}, seu ${r.toLowerCase()}, morreu de velhice.`, 'bad');
      } else if (p.tipo !== 'ex') {
        mod({ feliz: -5 }); add(`${p.nome} (${r}) faleceu aos ${p.idade} anos.`, 'bad');
      }
    }
  }
  const pa = parceiro();
  if (pa && pa.tipo === 'parceiro' && pa.rel < 15 && P(0.5)) add(terminarPorEle(pa), 'bad');
  if (V.idade < 18 && pais().length === 0 && V.moraComPais) add('Sem os pais, você foi morar com seus avós.');
}

function anoEstudo() {
  const e = V.edu;
  if (V.idade === 6) { V.escola = 'fund'; add('🎒 Você começou o ensino fundamental.'); }
  else if (V.escola === 'fund' && V.idade >= 15) { e.form = 1; V.escola = 'medio'; add('🏫 Você terminou o fundamental e começou o ensino médio.'); }
  else if (V.escola === 'medio' && V.idade >= 18) { e.form = 2; V.escola = null; mod({ feliz: 6 }); add('🎓 Você se formou no ensino médio!', 'good'); }
  else if (V.escola === 'eja') { e.form = 2; V.escola = null; mod({ feliz: 5 }); add('🎓 Você concluiu o supletivo e agora tem ensino médio.', 'good'); }
  if (V.escola) {
    e.nota = clamp(e.nota + R(-5, 5) + (V.st.intel - 50) / 20);
    mod({ intel: R(0, 3) });
  }
  if (e.facul) {
    const c = cursoPorId(e.facul.curso);
    e.facul.ano++;
    mod({ intel: R(1, 4) });
    if (e.facul.ano >= c.anos) {
      e.form = 3; e.cursos.push(c.id); e.facul = null;
      mod({ feliz: 10 });
      add(`🎓 Você se formou em ${c.nome}!`, 'good');
    }
  }
}

function anoTrabalho() {
  const t = V.trab;
  if (t) {
    const emp = empregoPorId(t.id);
    if (t.id === 'aprendiz' && V.idade > 17) { add('Seu contrato de jovem aprendiz terminou.'); V.trab = null; return; }
    const liquido = Math.round(t.salario * 0.85 * multHook('multSalario'));
    din(liquido);
    add(`💼 Salário do ano (${t.cargo}): +${fmt(liquido)}`, 'money');
    t.anos++; t.anosCargo++;
    notarExp(t);
    t.desemp = clamp(t.desemp + R(-7, 6));
    if (t.publico) { anoServidor(t, emp); notarExp(t, false); return anoPensao(); }
    // afinidade com o chefe: alta facilita promoção e protege; baixa arrisca
    const af = afinidade();
    if (t.chefe) t.chefe.rel = clamp(t.chefe.rel - R(0, 4));
    if (t.desemp >= 70 - (af - 50) / 5 && t.anosCargo >= 2 && t.nivel < emp.cargos.length - 1 && P(0.4 + (af - 50) / 150 + bonusPos())) {
      t.nivel++; t.anosCargo = 0; t.desemp = 55;
      t.cargo = emp.cargos[t.nivel][0];
      t.salario = Math.round(emp.cargos[t.nivel][1] * (1 + R(-5, 8) / 100));
      notarExp(t, false);
      mod({ feliz: 8 });
      add(`🎉 Você foi promovido(a) a ${t.cargo}! Novo salário: ${fmt(t.salario)}/ano.`, 'good');
    } else if ((t.desemp < 15 && P(0.5 - (af - 50) / 120)) || (af < 15 && t.desemp < 40 && P(0.15))) {
      add(`📦 Você foi demitido(a) do cargo de ${t.cargo}.${af < 25 ? ' O chefe nunca foi com a sua cara.' : ''}`, 'bad');
      mod({ feliz: -12 });
      V.trab = null;
    } else {
      t.salario = Math.round(t.salario * 1.02);
    }
  }
  anoPensao();
}

function anoPensao() {
  if (V.aposentado) { din(V.pensao); add(`🏖️ Aposentadoria: +${fmt(V.pensao)}`, 'money'); return; }
  if (V.trab) return;
  // R4: sem PREVIDENCIA, a regra antiga (piso aos 65); com ela, anos de contribuição e média salarial
  if (!globalThis.PREVIDENCIA) {
    if (V.idade === 65) { V.aposentado = true; V.pensao = 18000; add('Você passou a receber a aposentadoria mínima do INSS (R$ 18 mil por ano): é o piso pago a quem não tem emprego aos 65.'); }
    return;
  }
  const b = PREVIDENCIA.aoFicarSemTrabalho();
  if (!b) return;
  V.aposentado = true; V.pensao = b.valor;
  add(`🏖️ Você passou a receber ${b.nome}: ${fmt(b.valor)}/ano. ${b.explica}`);
}

function anoContas() {
  if (V.idade < 18) return;
  // cada parte fica separada para o balanço do ano (modulos/balanco.js) mostrar para onde foi o dinheiro
  const pt = { moradia: V.moraComPais ? 3000 : 14000, aluguel: 0, veiculos: 0, imoveis: 0, facul: 0, filhos: 0, padrao: 0 };
  if (!V.moraComPais && !imoveis().some((b) => b.moro)) pt.aluguel = 18000;
  veiculos().forEach((b) => { pt.veiculos += Math.round(valorBem(b) * 0.04); b.anos++; });
  imoveis().forEach((b) => { pt.imoveis += Math.round(b.valor * 0.008); b.valor = Math.round(b.valor * (1 + R(1, 6) / 100)); });
  if (V.edu.facul) pt.facul = V.edu.facul.custo;
  pt.filhos = vivos('filho').filter((f) => f.idade < 18).length * 9000;
  pt.padrao = Math.round(Math.min(Math.max(0, patrimonio() - 500000) * 0.006, Math.max(0, V.dinheiro) * 0.5));   // padrão de vida sobe com a riqueza (sem endividar)
  let custo = Object.values(pt).reduce((a, b) => a + b, 0);
  const mult = multHook('multCusto');
  custo = Math.round(custo * mult); din(-custo);
  V.marcos.custoAno = custo;
  globalThis.CONTAS_PARTES = Object.fromEntries(Object.entries(pt).map(([k, v]) => [k, Math.round(v * mult)]));
  add(`💸 Contas do ano: -${fmt(custo)}`, 'money');
  if (V.dinheiro < 0) { mod({ feliz: -7 }); add('Você está no vermelho. As dívidas estão tirando seu sono.', 'bad'); }
  if (V.moraComPais && V.idade >= 26) mod({ feliz: -2 });
}

function anoSaude() {
  for (const d of [...V.doencas]) {
    const info = DOENCAS.find((x) => x.id === d);
    mod({ saude: -info.dano, feliz: -(info.feliz || 2) });
    if (info.sozinha && P(info.sozinha)) { V.doencas = V.doencas.filter((x) => x !== d); add(`Sua ${info.nome.toLowerCase()} passou sozinha.`, 'good'); }
  }
  const i = V.idade;
  if (i < 30 && V.st.saude < 100) mod({ saude: R(0, 3) });
  else if (!V.doencas.length && V.st.saude < 70) mod({ saude: R(0, 2) });   // o corpo se recupera devagar
  if (i > 40 && P(0.5)) mod({ saude: -1 });
  if (i > 60) mod({ saude: -R(0, 2) });
  if (i > 75) mod({ saude: -R(1, 3) });
  if (i > 85) mod({ saude: -R(2, 4) });
  if (i > 35 && P(0.4)) mod({ beleza: -R(0, 2) });
  // felicidade tende ao equilíbrio, com o peso da vida
  let alvo = 55;
  if (parceiro()) alvo += 8;
  if (vivos('filho').length) alvo += 5;
  if (vivos('pet').length) alvo += 3;
  if (V.idade >= 22 && V.idade < 65 && !V.trab && !V.edu.facul && !V.empresas.length) alvo -= 10;
  if (V.doencas.length) alvo -= 8;
  V.st.feliz = clamp(V.st.feliz + (alvo - V.st.feliz) * 0.15);
  // novas doenças
  if (P(0.025 + i / 2000)) {
    const ok = DOENCAS.filter((d) => i >= (d.min || 0) && !V.doencas.includes(d.id));
    if (ok.length) {
      const d = pick(ok);
      V.doencas.push(d.id);
      add(`🩺 Você foi diagnosticado(a) com ${d.nome.toLowerCase()}. Vá ao médico!`, 'bad');
    }
  }
  if (V.st.feliz < 15 && !V.doencas.includes('depressao') && P(0.4)) {
    V.doencas.push('depressao'); add('🩺 Você foi diagnosticado(a) com depressão.', 'bad');
  }
}

function checaMorte() {
  if (V.st.saude <= 0) {
    const d = V.doencas.length ? DOENCAS.find((x) => x.id === V.doencas[V.doencas.length - 1]).nome.toLowerCase() : null;
    return morrer(d ? `complicações de ${d}` : 'problemas de saúde');
  }
  const p = pMortePorIdade(V.idade) * (1.6 - V.st.saude / 100);
  if (V.idade >= 50 && P(p)) return morrer('causas naturais');
  if (V.idade >= 118) return morrer('causas naturais');
  return false;
}

function morrer(causa) {
  V.morto = true; V.causa = causa;
  add(`🪦 Você faleceu aos ${V.idade} anos, de ${causa}.`, 'bad');
  S.cemiterio.unshift({ nome: nomeCompleto(V), nasc: V.anoNasc, morte: anoAtual(), idade: V.idade, causa,
    patrimonio: patrimonio(), frase: fraseKarma(V.karma), cargo: V.trab ? V.trab.cargo : V.aposentado ? 'Aposentado(a)' : '—',
    filhos: V.pessoas.filter((p) => p.tipo === 'filho').length, geracao: V.geracao || 1, ...(V.deus ? { deus: true } : {}) });   // deus: vida no Modo Deus (não conta em recordes)
  hook('morrer', causa);   // módulos completam S.cemiterio[0] (nota, título, sonho...)
  S.cemiterio = S.cemiterio.slice(0, 50);
  fila = novaFila();
  return true;
}

// E10 (ritmo): ano que já tem decisão de um módulo (capítulo, encruzilhada, meta…) recebe no máximo 1 evento;
// ano sem decisão dá preferência a eventos com escolha; depois de 3 anos seguidos de decisão vem um respiro.
// embaralhamento Fisher-Yates (determinístico com o Math.random semeado da Vida do Dia)
function embaralharLista(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const temEscolha = (m) => !!m && (m.opcoes || []).filter((o) => !o.off).length >= 2;
const eventoComEscolha = (e) => (e.__esc !== undefined ? e.__esc : (e.__esc = /opcoes\s*:/.test(String(e.run))));
function anoEventos() {
  if (!V.ritmo || !Array.isArray(V.ritmo.dec)) V.ritmo = { dec: [] };
  const decidiu = fila.some(temEscolha);
  const seguidos = [1, 2, 3].filter((k) => V.ritmo.dec.includes(V.idade - k)).length;
  const respiro = !decidiu && V.idade >= 18 && (seguidos === 3 ? P(0.85) : seguidos === 2 && V.ritmo.dec.includes(V.idade - 1) ? P(0.3) : false);
  const cands = EVENTOS.filter((e) => V.idade >= e.min && V.idade <= e.max && (!e.once || !V.feitos.includes(e.id)) && (!e.cond || e.cond(V)));
  embaralharLista(cands);
  if (!decidiu && !respiro) cands.sort((a, b) => eventoComEscolha(b) - eventoComEscolha(a));
  const max = decidiu ? 1 : 2;
  let n = 0;
  for (const e of cands) {
    if (n >= max) break;
    if ((decidiu || respiro) && eventoComEscolha(e)) continue;
    if (!P(e.p)) continue;
    n++;
    if (e.once) V.feitos.push(e.id);
    const r = e.run(V);
    if (typeof r === 'string') add(r);
    else if (r) fila.push(r);
  }
  if (fila.some(temEscolha)) { V.ritmo.dec.push(V.idade); V.ritmo.dec = V.ritmo.dec.slice(-12); }
  else if (!n && V.idade > 3 && P(0.2)) add(pick(ANO_CALMO), 'dim');
}

// =====================================================================
//  AÇÕES DE VIDA
// =====================================================================
const usos = (k) => V.acoes[k] || 0;
const usar = (k) => (V.acoes[k] = usos(k) + 1);

function casar(p) {
  p.tipo = 'conjuge';
  const festa = Math.min(Math.max(0, V.dinheiro), R(5, 30) * 1000);
  din(-festa);
  mod({ feliz: 15 });
  return `💒 Você se casou com ${p.nome}!${festa ? ` A festa custou ${fmt(festa)}.` : ' Foi só no cartório, mas foi lindo.'}`;
}
function terminar(p) {
  if (p.tipo === 'conjuge') {
    const perda = Math.max(0, Math.round(V.dinheiro * 0.4));
    din(-perda); p.tipo = 'ex'; p.rel = 20; mod({ feliz: -10 });
    return `Você se divorciou de ${p.nome}.${perda ? ` A partilha levou ${fmt(perda)}.` : ''}`;
  }
  p.tipo = 'ex'; p.rel = 25; mod({ feliz: -6 });
  return `Você terminou com ${p.nome}.`;
}
function terminarPorEle(p) { p.tipo = 'ex'; p.rel = 15; mod({ feliz: -10 }); return `💔 ${p.nome} terminou com você.`; }
function terFilho(p) {
  if (V.idade > 50 || p.idade > 50) return 'Infelizmente vocês não conseguiram ter filhos.';
  if (!P(0.65)) { mod({ feliz: -2 }); return 'Vocês tentaram, mas não foi dessa vez.'; }
  const sexo = P(0.5) ? 'M' : 'F';
  const f = novaPessoa('filho', { sexo, idade: 0, sobrenome: V.sobrenome, rel: R(80, 100) });
  mod({ feliz: 12 }); p.rel = clamp(p.rel + 10);
  return `👶 Nasceu ${sexo === 'M' ? 'seu filho' : 'sua filha'}: ${f.nome}!`;
}
function aposentar() {
  if (!V.trab) return;
  // R4: previdencia.js calcula pelos anos de contribuição, média salarial e idade (servidor mantém 80% do salário)
  const b = globalThis.PREVIDENCIA ? PREVIDENCIA.beneficio({ publico: !!V.trab.publico, salario: V.trab.salario }) : null;
  V.pensao = b ? b.valor : Math.max(18000, Math.round(V.trab.salario * (V.trab.publico ? 0.8 : 0.45)));   // servidor se aposenta melhor
  add(`Você se aposentou como ${V.trab.cargo}. Aposentadoria: ${fmt(V.pensao)}/ano.${b && b.explica ? ' ' + b.explica : ''}`, 'good');
  V.trab = null; V.aposentado = true;
}
function irPara(t) { tab = t; }

// ---------- karma (oculto): boas ações dão um pouco mais de sorte
function karma(x) { V.karma = clamp(V.karma + x); }
const sorte = () => (V.karma - 50) / 500;   // de -0,1 a +0,1
function fraseKarma(k) {
  if (k >= 85) return 'Era uma pessoa iluminada. A cidade inteira foi ao velório.';
  if (k >= 65) return 'Era uma pessoa muito querida por todos.';
  if (k >= 40) return 'Viveu do seu jeito, com acertos e tropeços.';
  if (k >= 20) return 'Deixou algumas mágoas pelo caminho.';
  return 'Pouca gente sentiu falta. Diziam que tinha o coração de pedra.';
}

// ---------- investimentos: carteira com humor do mercado, dividendos e aluguéis
const humorTexto = (h) => (h <= -0.15 ? '📉 Ano de crise' : h >= 0.12 ? '🚀 Ano de alta' : '〰️ Ano morno');
function sorteiaHumor() {
  const r = Math.random();
  if (r < 0.13) return -0.18 - Math.random() * 0.2;   // crise
  if (r < 0.33) return 0.12 + Math.random() * 0.15;   // alta
  return -0.05 + Math.random() * 0.12;
}
const ruido = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2;   // ~normal(0, 1)
function retornoAtivo(a, humor) {
  if (a.cripto) {                                     // média ≈ +2%/ano, com muito risco
    const r = Math.random();
    const base = r < 0.10 ? -0.9 : r < 0.50 ? -0.2 - Math.random() * 0.4 : r < 0.88 ? Math.random() * 0.6 : 0.6 + Math.random() * 1.1;
    return Math.max(-0.95, base + humor * 1.2);
  }
  if (a.fixo !== undefined) return a.fixo + (a.vol ? a.vol * ruido() * 0.5 + (a.beta || 0) * humor : (Math.random() - 0.5) * 0.01) + (a.id === 'selic' && humor < -0.1 ? 0.02 : 0);
  return clamp((a.ret + a.beta * humor + a.vol * ruido()) * 100, -60, 80) / 100;   // nenhuma ação faz milagre todo ano
}
const totalInvest = () => Object.values(V.carteira || {}).reduce((s, x) => s + x, 0);

function anoInvest() {
  const humor = (V.mercado.humor = sorteiaHumor());
  V.mercado.ret = {};
  let ganho = 0, base = 0, divs = 0, juros = 0;
  for (const a of ATIVOS) {
    const r = retornoAtivo(a, humor);
    V.mercado.ret[a.id] = r;
    const v = V.carteira[a.id] || 0;
    if (v <= 0) continue;
    const g = Math.round(v * r);
    ganho += g; base += v;
    if (a.fixo !== undefined) juros += g;
    V.carteira[a.id] = Math.max(0, v + g);
    if (a.div) divs += Math.round(v * a.div);
  }
  din(divs);
  const alug = anoAlugueis();
  anoEmpresas();
  const passiva = divs + alug + Math.max(0, juros);
  V.marcos.maxDiv = Math.max(V.marcos.maxDiv || 0, divs);
  // F1: o marco "vivendo de renda" lê o mesmo cálculo do Número da Liberdade (balanco.js)
  const lib = globalThis.BALANCO && BALANCO.liberdade ? BALANCO.liberdade() : null;
  if (lib ? lib.livre : V.idade >= 18 && passiva > 0 && V.marcos.custoAno && passiva >= V.marcos.custoAno) V.marcos.vivendoDeRenda = true;
  const partes = [];
  if (base > 0) partes.push(`carteira ${ganho >= 0 ? '+' : ''}${fmtCurto(ganho)} (${Math.round((ganho / base) * 100)}%)`);
  if (divs) partes.push(`dividendos +${fmtCurto(divs)}`);
  if (alug) partes.push(`aluguéis +${fmtCurto(alug)}`);
  if (partes.length) add(`📊 ${humorTexto(humor)}: ${partes.join(' · ')}`, ganho < 0 && !divs && !alug ? 'bad' : 'money');
}

function aplicar(tipo, valor) {
  const a = ativoPorId(tipo);
  valor = Math.min(Math.round(valor), V.dinheiro);
  if (V.idade < 18) return 'Só maiores de 18 podem investir.';
  if (!a || valor <= 0) return 'Você não tem dinheiro para aplicar.';
  din(-valor); V.carteira[tipo] = (V.carteira[tipo] || 0) + valor;
  return `Você aplicou ${fmt(valor)} em ${a.nome}.`;
}
function resgatar(tipo, frac = 1) {
  const a = ativoPorId(tipo), v = Math.round((V.carteira[tipo] || 0) * frac);
  if (!a || v <= 0) return 'Não há nada aplicado aí.';
  V.carteira[tipo] -= v; din(v);
  return `Você vendeu ${fmt(v)} de ${a.nome}.`;
}
function abrirInvest(tipo) {
  const a = ativoPorId(tipo), saldo = V.dinheiro, tem = V.carteira[tipo] || 0;
  if (!a) return;
  const r = V.mercado.ret[tipo];
  const valores = [1000, 10000, 100000, Math.round(saldo / 2), saldo].filter((x, k, l) => x > 0 && x <= saldo && l.indexOf(x) === k);
  const perfil = a.cripto ? 'Muito volátil: pode multiplicar ou virar pó.' : a.fixo !== undefined ? `Rende ~${Math.round(a.fixo * 100)}% ao ano.` : `Oscila ${a.vol >= 0.3 ? 'bastante' : a.vol >= 0.18 ? 'moderadamente' : 'pouco'}${a.div ? `, paga ~${(a.div * 100).toFixed(1).replace('.', ',')}% ao ano em ${a.grupo === 'Fundos imobiliários' ? 'rendimentos' : 'dividendos'}` : ''}.`;
  modal({ titulo: `${a.icone} ${a.nome}`, texto: `${perfil} ${r !== undefined ? `No último ano: ${r >= 0 ? '+' : ''}${Math.round(r * 100)}%.` : ''} Você tem ${fmt(tem)}. Saldo livre: ${fmt(saldo)}.`,
    opcoes: [
      ...valores.map((x) => ({ t: x === saldo ? `Comprar com tudo (${fmtCurto(x)})` : `Comprar ${fmtCurto(x)}`, f: () => aplicar(tipo, x) })),
      ...(tem > 0 ? [{ t: `Vender metade (${fmtCurto(tem / 2)})`, f: () => resgatar(tipo, 0.5) }, { t: `Vender tudo (${fmtCurto(tem)})`, ruim: true, f: () => resgatar(tipo) }] : []),
      { t: 'Fechar', f: () => '' },
    ] });
}

// ---------- aluguéis
function anoAlugueis() {
  let total = 0;
  const avisos = [];
  for (const b of imoveis()) {
    if (!b.alugado || b.moro) continue;
    const com = !!(imovelInfo(b.id) || {}).com;
    if (P(com ? 0.16 : 0.1)) { avisos.push(`${b.nome.toLowerCase()} ficou vago`); continue; }
    if (P(0.04)) { avisos.push(`o inquilino d${com ? 'a' : 'o'} ${b.nome.toLowerCase()} deu calote`); continue; }
    let r = Math.round((b.valor * (com ? R(70, 90) : R(50, 70))) / 1000);
    if (P(0.06)) { const ref = Math.round(b.valor * 0.02); r -= ref; avisos.push(`reforma em ${b.nome.toLowerCase()} (-${fmtCurto(ref)})`); }
    total += r;
  }
  if (avisos.length) add(`🏠 Aluguéis: ${avisos.join('; ')}.`, 'dim');
  din(total);
  return total;
}
function morarEm(i) {
  const b = V.bens[i];
  if (!b || b.tipo !== 'imovel' || (imovelInfo(b.id) || {}).com) return;
  acao(() => { imoveis().forEach((x) => (x.moro = false)); b.moro = true; b.alugado = false; V.moraComPais = false; mod({ feliz: 3 }); return `🏡 Você se mudou para: ${b.nome}.`; });
}
function alternarAluguel(i) {
  const b = V.bens[i];
  if (!b || b.tipo !== 'imovel' || b.moro) return;
  acao(() => { b.alugado = !b.alugado; return b.alugado ? `🔑 Você colocou ${b.nome.toLowerCase()} para alugar.` : `Você deixou ${b.nome.toLowerCase()} desocupado.`; });
}

// =====================================================================
//  NEGÓCIO PRÓPRIO
// =====================================================================
function valorEmpresa(e) {
  const n = negocioPorId(e.tipo);
  return Math.max(0, Math.round(Math.max(0, e.media) * 4 + n.abertura * e.filiais * 0.35 * (0.5 + e.rep / 100) + e.caixa));
}
const valorEmpresas = () => (V.empresas || []).reduce((s, e) => s + valorEmpresa(e), 0);
const MAX_UNIDADES = 6;

function abrirNegocio(id) {
  const n = negocioPorId(id);
  if (V.idade < 18) return toast('Você precisa ter 18 anos para abrir um negócio.');
  if (V.dinheiro < n.abertura) return toast(`Você precisa de ${fmt(n.abertura)}.`);
  const risco = n.risco >= 0.2 ? 'alto' : n.risco >= 0.12 ? 'médio' : 'baixo';
  modal({ titulo: `${n.icone} ${n.nome}`, texto: `Abrir por ${fmt(n.abertura)}? Faturamento esperado ~${fmtCurto(n.fat)}/ano, margem ~${Math.round(n.margem * 100)}%, risco ${risco}, ${n.func} funcionários.${n.curso ? ` Formação em ${cursoPorId(n.curso).nome} ajuda (+15%).` : ''}`,
    opcoes: [
      { t: 'Abrir o negócio', f: () => {
        if (V.dinheiro < n.abertura) return 'Dinheiro insuficiente.';
        din(-n.abertura);
        const e = { uid: ++V.seq, tipo: id, nome: `${n.nome} ${pick([`${V.sexo === 'F' ? 'da' : 'do'} ${V.nome}`, V.sobrenome, 'Estrela', 'Bom Gosto', 'Central', 'Sol Nascente'])}`,
          filiais: 1, rep: R(40, 55), func: n.func, dedic: V.trab || V.empresas.some((x) => x.dedic === 'total') ? 'parcial' : 'total', caixa: Math.round(n.abertura * 0.1), media: 0, ultimo: null, mkt: 0, anos: 0, socio: null };
        V.empresas.push(e);
        V.marcos.negocios = (V.marcos.negocios || 0) + 1;
        mod({ feliz: 8 });
        return `🏪 Você abriu ${e.nome}! Dedicação: ${DEDICACAO[e.dedic].nome.toLowerCase()}.`;
      } },
      { t: 'Cancelar', f: () => '' },
    ] });
}

function anoEmpresas() {
  for (const e of [...V.empresas]) {
    const n = negocioPorId(e.tipo);
    if (e.dedic === 'total' && V.trab) e.dedic = 'parcial';
    const d = DEDICACAO[e.dedic];
    e.anos++;
    const escala = e.filiais / (1 + 0.06 * (e.filiais - 1));
    const ideal = n.func * e.filiais;
    const equipe = Math.min(1.08, 0.45 + 0.55 * (e.func / ideal));
    const curso = n.curso && V.edu.cursos.includes(n.curso) ? 1.15 : 1;
    const mercado = 1 + (V.mercado.humor || 0) * 0.8 - (e.crise ? 0.25 : 0);
    const mkt = 1 + Math.min(0.15, (e.mkt / (n.fat * e.filiais)) * 2);
    const ruim = P(n.risco * (e.dedic === 'distante' ? 1.4 : e.dedic === 'total' ? 0.7 : 1));
    let fat = n.fat * escala * (0.6 + e.rep / 125) * d.fator * equipe * curso * mercado * mkt * (0.88 + Math.random() * 0.24);
    if (ruim) fat *= 0.6 + Math.random() * 0.2;
    fat = Math.round(fat);
    // custo fixo (aluguel do ponto, contas) + variável: ano fraco vira prejuízo
    let lucro = fat * (n.margem + 0.25) - n.fat * escala * 0.25 - Math.max(0, e.func - ideal) * 30000 - (e.dedic === 'distante' ? 80000 * e.filiais : 0);
    let extra = '';
    if (e.dedic === 'distante' && lucro > 0 && P(0.08)) { const desv = Math.round(lucro * (0.1 + Math.random() * 0.25)); lucro -= desv; extra = ` (o gerente desviou ${fmtCurto(desv)})`; }
    if (e.socio && lucro > 0) lucro -= lucro * e.socio.parte;
    lucro = Math.round(lucro);
    e.caixa += lucro;
    e.ultimo = { fat, lucro };
    e.media = e.anos === 1 ? lucro : Math.round(e.media * 0.6 + lucro * 0.4);
    e.mkt = 0; e.crise = false;
    e.rep = clamp(e.rep + (e.dedic === 'total' ? R(0, 4) : e.dedic === 'parcial' ? R(-2, 2) : -R(0, 3)) - (ruim ? R(2, 6) : 0) - (e.func < ideal * 0.7 ? 3 : 0));
    if (e.dedic === 'total') { if (!V.acoes._cansou) { V.acoes._cansou = 1; mod({ saude: -R(0, 1) }); } mod({ feliz: lucro > 0 ? 2 : -3 }); }
    if (e.dedic === 'parcial' && V.trab && V.trab.desemp !== undefined) V.trab.desemp = clamp(V.trab.desemp - R(1, 4));
    add(`${n.icone} ${e.nome}: faturou ${fmtCurto(fat)}, ${lucro >= 0 ? 'lucro' : 'prejuízo'} de ${fmtCurto(Math.abs(lucro))}${extra}.`, lucro >= 0 ? 'money' : 'bad');
    if (e.caixa < -n.abertura * 0.6 * e.filiais) {
      const divida = Math.round(e.caixa * 0.3);
      din(divida);
      V.empresas = V.empresas.filter((x) => x !== e);
      mod({ feliz: -15 });
      add(`💥 ${e.nome} faliu. Você ainda arcou com ${fmt(-divida)} das dívidas.`, 'bad');
    }
  }
}

function venderEmpresa(e, preco) {
  if (!V.empresas.includes(e)) return 'Essa empresa não é mais sua.';
  V.empresas = V.empresas.filter((x) => x !== e);
  din(preco); mod({ feliz: 6 });
  return `🤝 Você vendeu ${e.nome} por ${fmt(preco)}.`;
}
function fecharEmpresa(e) {
  if (!V.empresas.includes(e)) return '';
  const n = negocioPorId(e.tipo);
  const liq = e.caixa + Math.round(n.abertura * e.filiais * 0.15);   // vende equipamentos e paga as contas
  V.empresas = V.empresas.filter((x) => x !== e);
  din(liq); mod({ feliz: -5 });
  return `Você fechou ${e.nome}. ${liq >= 0 ? `Sobraram ${fmt(liq)}.` : `As dívidas custaram ${fmt(-liq)}.`}`;
}
function mudarDedicacao(e, d) {
  if (d === 'total' && V.trab) {
    modal({ titulo: '100% na empresa?', texto: `Para se dedicar 100% você vai pedir demissão de ${V.trab.cargo}.`, opcoes: [
      { t: 'Pedir demissão e assumir a empresa', ruim: true, f: () => { V.trab = null; V.empresas.forEach((x) => { if (x.dedic === 'total') x.dedic = 'parcial'; }); e.dedic = 'total'; return `Você largou o emprego e agora é 100% ${e.nome}.`; } },
      { t: 'Cancelar', f: () => '' }] });
    return '';
  }
  if (d === 'total') V.empresas.forEach((x) => { if (x !== e && x.dedic === 'total') x.dedic = 'parcial'; });
  e.dedic = d;
  return `Nova dedicação em ${e.nome}: ${DEDICACAO[d].nome.toLowerCase()}.`;
}

function abrirEmpresa(uid) {
  const e = V.empresas.find((x) => x.uid === uid);
  if (!e) return;
  const n = negocioPorId(e.tipo), ideal = n.func * e.filiais;
  const mkt = Math.round((n.fat * e.filiais * 0.03) / 1000) * 1000, filial = Math.round(n.abertura * 0.8);
  const op = [
    { t: '🎯 Mudar dedicação', f: () => { modal({ titulo: `Dedicação · ${e.nome}`, html: Object.entries(DEDICACAO).map(([, x]) => `<p><b>${x.nome}</b><br><span class="mini">${x.desc}</span></p>`).join(''),
      opcoes: [...Object.entries(DEDICACAO).map(([id, x]) => ({ t: `${e.dedic === id ? '✓ ' : ''}${x.nome}`, f: () => mudarDedicacao(e, id) })), { t: 'Voltar', f: () => '' }] }); return ''; } },
    { t: `📣 Marketing (${fmtCurto(mkt)})`, off: V.dinheiro < mkt, f: () => { if (V.dinheiro < mkt) return 'Dinheiro insuficiente.'; din(-mkt); e.mkt += mkt; e.rep = clamp(e.rep + R(2, 6)); return `Você investiu ${fmt(mkt)} em marketing para ${e.nome}.`; } },
    { t: `➕ Contratar funcionário (${e.func}/${ideal})`, f: () => { e.func++; return `Você contratou mais uma pessoa para ${e.nome}.`; } },
  ];
  if (e.func > 0) op.push({ t: '➖ Demitir funcionário', f: () => { e.func--; e.rep = clamp(e.rep - 1); return `Você demitiu um funcionário de ${e.nome}.`; } });
  if (e.filiais < MAX_UNIDADES) op.push({ t: `🏬 Abrir nova unidade (${fmtCurto(filial)})`, off: V.dinheiro < filial, f: () => { if (V.dinheiro < filial) return 'Dinheiro insuficiente.'; din(-filial); e.filiais++; e.func += n.func; mod({ feliz: 5 }); return `🏬 ${e.nome} abriu a ${e.filiais}ª unidade!`; } });
  if (e.caixa > 0) op.push({ t: `💰 Retirar o caixa (${fmtCurto(e.caixa)})`, f: () => { const x = e.caixa; e.caixa = 0; din(x); return `Você retirou ${fmt(x)} do caixa de ${e.nome}.`; } });
  if (e.caixa < 0) { const x = Math.min(-e.caixa, Math.max(0, V.dinheiro)); if (x > 0) op.push({ t: `🩹 Cobrir o caixa (${fmtCurto(x)})`, f: () => { din(-x); e.caixa += x; return `Você colocou ${fmt(x)} para cobrir as contas de ${e.nome}.`; } }); }
  op.push({ t: `🤝 Vender a empresa (${fmtCurto(valorEmpresa(e))})`, ruim: true, f: () => venderEmpresa(e, valorEmpresa(e)) });
  op.push({ t: '🔒 Fechar a empresa', ruim: true, f: () => fecharEmpresa(e) });
  op.push({ t: 'Fechar', f: () => '' });
  modal({ titulo: `${n.icone} ${e.nome}`,
    html: `<div class="empresa-info"><p class="mini">${n.nome} · ${e.filiais} ${e.filiais === 1 ? 'unidade' : 'unidades'} · ${e.func} funcionários (ideal ${ideal}) · ${DEDICACAO[e.dedic].nome}${e.socio ? ` · sócio(a) ${esc(e.socio.nome)} (30%)` : ''}</p>
      <div class="stat"><span>Reputação</span>${barra(e.rep)}<b>${e.rep}</b></div>
      <div class="row-between"><span>Caixa</span><b class="${e.caixa < 0 ? 'neg' : ''}">${fmt(e.caixa)}</b></div>
      ${e.ultimo ? `<div class="row-between"><span>Último ano</span><b>${fmtCurto(e.ultimo.fat)} · ${e.ultimo.lucro >= 0 ? 'lucro' : 'prejuízo'} ${fmtCurto(Math.abs(e.ultimo.lucro))}</b></div>` : ''}
      <div class="row-between"><span>Valor da empresa</span><b>${fmt(valorEmpresa(e))}</b></div></div>`,
    opcoes: op });
}

// ---------- conquistas (valem para todas as vidas do aparelho)
function checaConquistas() {
  if (!V || typeof CONQUISTAS === 'undefined') return;
  if (V.deus) return;   // Modo Deus (deus.js): vidas com trapaça não ganham conquistas globais
  for (const c of CONQUISTAS) {
    if (S.conquistas[c.id]) continue;
    let ok = false;
    try { ok = c.teste(V); } catch (_) { ok = false; }
    if (ok) {
      S.conquistas[c.id] = { ano: anoAtual(), nome: nomeCompleto(V) };
      add(`🏆 Conquista: ${c.nome}!`, 'good');
      toast(`🏆 Conquista desbloqueada: ${c.nome}`);
    }
  }
}

// =====================================================================
//  CNH (categorias A e B, pontos e suspensão)
// =====================================================================
const catVeiculo = (b) => { const d = VEICULOS.find((x) => x.id === b.id); return (d && d.cat) || 'B'; };
const podeDirigir = (cat) => !!(V.hab[cat] && !V.hab.susp && !V.hab.recicl);
function syncCnh() { V.cnh = !!((V.hab.A || V.hab.B) && !V.hab.susp && !V.hab.recicl); }

function multa(pts, valor, motivo) {
  din(-valor);
  let t = `${motivo}: multa de ${fmt(valor)}`;
  const h = V.hab;
  if (h.A || h.B) {
    h.pontos += pts;
    t += ` e ${pts} pontos na CNH (${h.pontos}/20)`;
    if (h.pontos >= 20 && !h.susp) { h.susp = 1; h.recicl = true; h.pontos = 0; t += '. 🚫 Sua CNH foi suspensa por 1 ano'; mod({ feliz: -6 }); }
  }
  syncCnh();
  return t + '.';
}

// Dirigir sem a categoria certa: blitz, multa gravíssima e apreensão
function blitz(b, cat) {
  const semCnh = !(V.hab.A || V.hab.B);
  const t = multa(7, 2934, `🚨 Blitz! Você dirigia ${semCnh ? 'sem CNH' : `sem a categoria ${cat}`}`);
  din(-1200);
  mod({ feliz: -6 });
  return `${t} O ${b.nome.toLowerCase()} foi apreendido e o guincho e o pátio custaram R$ 1.200.`;
}

function anoCNH() {
  const h = V.hab;
  if (h.susp > 0) { h.susp--; if (!h.susp) add('🪪 Sua suspensão acabou. Faça o curso de reciclagem na autoescola para voltar a dirigir.'); }
  h.pontos = Math.max(0, h.pontos - 6);
  if (V.idade >= 18) for (const b of veiculos()) {
    const cat = catVeiculo(b);
    if (!podeDirigir(cat) && P(0.12)) { add(blitz(b, cat), 'bad'); break; }
  }
  syncCnh();
}

const CATS_CNH = { A: { nome: 'Categoria A (moto)', preco: 1900 }, B: { nome: 'Categoria B (carro)', preco: 3200 }, AB: { nome: 'Categorias A + B', preco: 4600 } };
function autoescola() {
  const h = V.hab;
  if (h.susp > 0) return `Sua CNH está suspensa por mais ${h.susp} ${h.susp === 1 ? 'ano' : 'anos'}.`;
  if (h.recicl) {
    modal({ titulo: '🚦 Curso de reciclagem', texto: 'Para voltar a dirigir, você precisa fazer o curso de reciclagem e passar na prova.',
      opcoes: [
        { t: 'Fazer o curso (R$ 900)', off: V.dinheiro < 900, f: () => { din(-900); if (P(0.8 + sorte())) { h.recicl = false; h.pontos = 0; syncCnh(); return '🪪 Você passou na reciclagem e pode dirigir de novo!'; } return 'Você reprovou na prova da reciclagem. Tente de novo.'; } },
        { t: 'Agora não', f: () => '' },
      ] });
    return '';
  }
  const m = h.matric;
  if (m) {
    const nomes = m.cats.join(' + ');
    if (m.etapa === 'teorica') {
      modal({ titulo: '📝 Prova teórica', texto: `Processo da CNH ${nomes}. Primeiro, a prova de legislação de trânsito (30 questões).`,
        opcoes: [
          { t: m.refazer ? 'Refazer a prova (taxa R$ 120)' : 'Fazer a prova', off: m.refazer && V.dinheiro < 120, f: () => {
            if (m.refazer) din(-120);
            if (P(0.3 + V.st.intel / 110 + sorte())) { m.etapa = 'pratica'; m.refazer = false; mod({ feliz: 3 }); return `✅ Você acertou ${R(21, 30)} de 30 e passou na prova teórica! Agora vêm as aulas e a prova prática.`; }
            m.refazer = true; mod({ feliz: -3 }); return `❌ Você acertou só ${R(10, 20)} de 30 na prova teórica. Vai ter que refazer.`;
          } },
          { t: 'Estudar mais antes', f: () => '' },
        ] });
    } else {
      modal({ titulo: '🚗 Prova prática', texto: `Hora da prova prática da CNH ${nomes}. O examinador já está no banco do passageiro.`,
        opcoes: [
          { t: m.refazer ? 'Remarcar a prova (taxa R$ 250)' : 'Fazer a prova', off: m.refazer && V.dinheiro < 250, f: () => {
            if (m.refazer) din(-250);
            const nervoso = R(-15, 15) / 100;
            if (P(0.5 + nervoso + sorte() + (V.st.feliz - 50) / 300)) {
              m.cats.forEach((c) => (h[c] = true)); h.matric = null; syncCnh(); mod({ feliz: 8 });
              return `🪪 Aprovado(a)! Você tirou a CNH ${nomes}.`;
            }
            m.refazer = true; mod({ feliz: -4 });
            return `❌ Reprovou na prática: ${pick(['deixou o carro morrer na rampa', 'subiu na calçada na baliza', 'esqueceu de dar seta', 'passou direto pela placa de PARE', 'ficou tão nervoso(a) que ligou o limpador de para-brisa'])}.`;
          } },
          { t: 'Fazer mais aulas antes', f: () => '' },
        ] });
    }
    return '';
  }
  // B primeiro (a mais útil); A + B só para quem ainda não tem nenhuma
  const ops = ['B', 'A', 'AB'].filter((k) => (k === 'AB' ? !h.A && !h.B : !h[k])).map((k) => [k, CATS_CNH[k]])
    .map(([k, c]) => ({ t: `${c.nome} · ${fmt(c.preco)}`, off: V.dinheiro < c.preco, f: () => {
      if (V.dinheiro < c.preco) return 'Dinheiro insuficiente.';
      din(-c.preco); h.matric = { cats: k.split('').filter((x) => !h[x]), etapa: 'teorica', refazer: false };
      return `🚦 Você se matriculou na autoescola (${c.nome.toLowerCase()}).`;
    } }));
  if (!ops.length) return 'Você já tem CNH nas categorias A e B.';
  modal({ titulo: '🚦 Autoescola', texto: 'Escolha a categoria. O processo tem prova teórica e prova prática.', opcoes: [...ops, { t: 'Voltar', f: () => '' }] });
  return '';
}

// =====================================================================
//  VEÍCULOS: troca e passeio
// =====================================================================
function trocarCarro(i) {
  const b = V.bens[i];
  if (!b || b.tipo !== 'veiculo') return;
  const entrada = Math.round(valorBem(b) * 0.9);
  const ops = VEICULOS.filter((x) => x.id !== b.id && x.preco > entrada && x.preco - entrada <= Math.max(0, V.dinheiro))
    .map((x) => ({ t: `${x.icone} ${x.nome} (+${fmtCurto(x.preco - entrada)})`, f: () => {
      const idx = V.bens.indexOf(b);
      const dif = x.preco - entrada;
      if (idx < 0 || V.dinheiro < dif) return 'A troca não deu certo.';
      din(-dif);
      V.bens.splice(idx, 1, { tipo: 'veiculo', id: x.id, nome: x.nome, compra: x.preco, anos: 0 });
      V.marcos.trocas = (V.marcos.trocas || 0) + 1;
      mod({ feliz: R(5, 10) });
      const aviso = podeDirigir(x.cat || 'B') ? '' : ` Cuidado: você não tem CNH categoria ${x.cat || 'B'}.`;
      return `🔑 Seu ${b.nome.toLowerCase()} entrou como ${fmt(entrada)} de entrada e você saiu com: ${x.nome}!${aviso}`;
    } }));
  modal({ titulo: '🔄 Trocar de veículo', texto: `A loja aceita seu ${b.nome.toLowerCase()} por ${fmt(entrada)} como entrada. Saldo: ${fmt(V.dinheiro)}.${ops.length ? '' : ' Nenhum modelo cabe no seu bolso agora.'}`,
    opcoes: [...ops, { t: 'Cancelar', f: () => '' }] });
}

function passeio() {
  const b = pick(veiculos());
  const cat = catVeiculo(b);
  mod({ feliz: R(2, 6) });
  if (!podeDirigir(cat) && P(0.25)) return blitz(b, cat);
  if (P(0.06)) return multa(pick([4, 5, 7]), pick([130, 195, 880]), '📸 No passeio, um radar te pegou');
  if (P(0.025)) { mod({ saude: -R(5, 20), feliz: -6 }); b.anos += 2; return `💥 Você bateu o ${b.nome.toLowerCase()} num poste. Machucou e o veículo desvalorizou.`; }
  if (P(0.06)) {
    if (!parceiro() && V.idade >= 18 && P(0.4 + V.st.beleza / 300)) {
      const sexo = V.sexo === 'M' ? 'F' : 'M', p = novaPessoa('parceiro', { sexo, idadeBase: V.idade, rel: R(50, 70) });
      return `No posto de gasolina você conheceu ${p.nome}. Trocaram telefone e começaram a namorar!`;
    }
    const a = novaPessoa('amigo', { idadeBase: V.idade });
    return `Você deu carona para ${a.nome} e viraram amigos.`;
  }
  return `Você ${pick(['pegou a estrada no fim de tarde', 'deu uma volta pela orla', 'rodou pela cidade ouvindo música alta', 'foi tomar sorvete do outro lado da cidade'])} com seu ${b.nome.toLowerCase()}.`;
}

// =====================================================================
//  CHEFE E COLEGAS
// =====================================================================
function criarChefe(t, novo) {
  if (!t || t.publico) return;
  const sexo = P(0.5) ? 'M' : 'F';
  t.chefe = { nome: nomeAleatorio(sexo), sobrenome: pick(SOBRENOMES), sexo, idade: R(30, 58), rel: novo ? R(35, 55) : R(35, 60) };
  if (!novo || !t.colegas) t.colegas = Array.from({ length: R(1, 2) }, () => { const s = P(0.5) ? 'M' : 'F'; return { nome: nomeAleatorio(s), sexo: s, rel: R(40, 70) }; });
}
const afinidade = () => (V.trab && V.trab.chefe ? V.trab.chefe.rel : 50);
const bonusPos = () => Math.min(0.2, (V.edu.posFeitas || []).length * 0.08);

function acaoChefe(a) {
  const t = V.trab, c = t && t.chefe;
  if (!c) return;
  const lim = (k, n) => { if (usos(k) >= n) { toast('Você já fez isso o bastante este ano.'); return false; } usar(k); return true; };
  switch (a) {
    case 'chefeConversar': if (lim('chefeConversar', 2)) acao(() => { c.rel = clamp(c.rel + R(2, 6)); return `Você conversou com ${c.nome} sobre ${pick(['o projeto novo', 'futebol', 'os filhos dele(a)', 'as metas do trimestre', 'a série do momento'])}.`; }); break;
    case 'chefeAlmoco': if (V.dinheiro < 120) { toast('Você precisa de R$ 120.'); break; } if (lim('chefeAlmoco', 1)) acao(() => { din(-120); c.rel = clamp(c.rel + R(5, 10)); return `Você chamou ${c.nome} para almoçar e pagou a conta. Rendeu um papo ótimo.`; }, 'salario'); break;
    case 'puxarSaco': if (lim('puxarSaco', 2)) acao(() => {
      c.rel = clamp(c.rel + R(3, 9));
      if (P(0.35)) { (t.colegas || []).forEach((x) => (x.rel = clamp(x.rel - 12))); karma(-1); return `Você elogiou a gravata de ${c.nome} três vezes. Os colegas reviraram os olhos.`; }
      if (P(0.15)) { c.rel = clamp(c.rel - 12); return `${c.nome} percebeu a bajulação e não gostou.`; }
      return `${c.nome} adorou seus elogios.`;
    }); break;
    case 'feedback': if (lim('feedback', 1)) acao(() => {
      if (c.rel >= 40) { t.desemp = clamp(t.desemp + R(3, 7)); c.rel = clamp(c.rel + 2); return `${c.nome} te deu dicas sinceras. ${t.desemp >= 70 ? 'Disse que você está no caminho da promoção!' : 'Você sabe onde melhorar.'}`; }
      return `${c.nome} respondeu "está tudo ótimo" sem nem olhar pra você. Mau sinal.`;
    }); break;
  }
}

// =====================================================================
//  CONCURSOS PÚBLICOS
// =====================================================================
function reqConcurso(c) {
  const falta = [];
  if (V.idade < c.idade) falta.push(`idade mínima ${c.idade}`);
  if (V.edu.form < c.form) falta.push(['', 'ensino fundamental', 'ensino médio', 'faculdade'][c.form]);
  if (c.curso && !V.edu.cursos.includes(c.curso)) falta.push(`formação em ${cursoPorId(c.curso).nome}`);
  if (c.saude && V.st.saude < c.saude) falta.push(`saúde ${c.saude}+ (teste físico)`);
  return falta;
}
const chanceConcurso = (c) => clamp((0.08 + (V.st.intel - c.dif) / 70 + (V.concurso.preparo - 50) / 90 + sorte() + somaHook('bonusProva')) * 100, 2, 85) / 100;

function tomarPosse(c) {
  const [cargo, sal] = c.cargos[0];
  V.trab = { id: c.id, cargo, nivel: 0, salario: sal, anos: 0, anosCargo: 0, desemp: 60, publico: true };
  V.aposentado = false;
  V.concurso.espera = null;
  mod({ feliz: 15 });
  return `🏛️ Você tomou posse como ${cargo}! Salário de ${fmt(sal)}/ano e estabilidade.`;
}
function oferecerPosse(c, texto) {
  modal({ titulo: `🏛️ ${c.nome}`, texto,
    opcoes: [
      { t: 'Tomar posse', f: () => tomarPosse(c) },
      { t: 'Recusar a vaga', f: () => 'Você recusou a nomeação.' },
    ] });
}

function prestarConcurso(id) {
  const c = concursoPorId(id);
  if (reqConcurso(c).length) return toast('Você não cumpre os requisitos.');
  if (usos('conc_' + id) >= 1) return toast('Só tem uma prova por ano para esse concurso.');
  if (V.dinheiro < c.taxa) return toast(`A inscrição custa ${fmt(c.taxa)}.`);
  usar('conc_' + id);
  din(-c.taxa);
  const p = chanceConcurso(c);
  const r = Math.random();
  if (r < p) {
    save(); render();
    oferecerPosse(c, `🎉 Você foi APROVADO(A) dentro das vagas, em ${R(1, 40)}º lugar! Quer tomar posse como ${c.cargos[0][0]}?`);
  } else if (r < p + Math.max(0.08, p * 0.8)) {
    V.concurso.espera = { id, anos: 2 };
    acao(() => (mod({ feliz: 4 }), `📋 Você foi aprovado(a) em ${c.nome}, mas fora das vagas (${R(41, 300)}º lugar). Se abrirem vagas, você pode ser chamado(a) nos próximos 2 anos.`));
  } else {
    acao(() => (mod({ feliz: -4 }), `❌ Você não passou em ${c.nome}. ${V.concurso.preparo < 50 ? 'Precisa estudar mais.' : 'Foi por pouco!'}`));
  }
}

function acaoConcurso(a) {
  const lim = (k, n) => { if (usos(k) >= n) { toast('Você já fez isso o bastante este ano.'); return false; } usar(k); return true; };
  if (a === 'estudarConc' && lim('estudarConc', 2)) acao(() => { V.concurso.preparo = clamp(V.concurso.preparo + R(5, 10)); V.concurso.estudou = V.idade; mod({ feliz: -2, intel: R(0, 1) }); return 'Você passou o fim de semana resolvendo questões de provas antigas.'; });
  if (a === 'cursinho') {
    if (V.dinheiro < 4000) return toast('O cursinho custa R$ 4.000.');
    if (lim('cursinho', 1)) acao(() => { din(-4000); V.concurso.preparo = clamp(V.concurso.preparo + R(12, 20)); V.concurso.estudou = V.idade; mod({ feliz: -3, intel: R(1, 2) }); return 'Você fez um ano de cursinho preparatório para concursos.'; }, 'estudo');
  }
}

function anoConcurso() {
  const k = V.concurso;
  if (k.estudou < V.idade - 1 && k.preparo > 0) k.preparo = clamp(k.preparo - R(4, 8));
  if (k.espera) {
    const c = concursoPorId(k.espera.id);
    if (P(0.4)) { k.espera = null; fila.push({ titulo: `📬 Nomeação: ${c.nome}`, texto: `Abriram novas vagas e você foi chamado(a)! Quer tomar posse como ${c.cargos[0][0]}?`,
      opcoes: [{ t: 'Tomar posse', f: () => tomarPosse(c) }, { t: 'Recusar a vaga', f: () => 'Você recusou a nomeação.' }] }); }
    else if (--k.espera.anos <= 0) { add(`O prazo do concurso de ${c.nome} venceu e você não foi chamado(a).`, 'bad'); k.espera = null; }
  }
}

// Servidor público: estabilidade e progressão por tempo
function anoServidor(t, c) {
  t.salario = Math.round(t.salario * 1.03);
  if (t.anosCargo >= 5 && t.nivel < c.cargos.length - 1) {
    t.nivel++; t.anosCargo = 0; t.cargo = c.cargos[t.nivel][0];
    t.salario = Math.max(t.salario, c.cargos[t.nivel][1]);
    mod({ feliz: 5 });
    add(`📈 Progressão na carreira: agora você é ${t.cargo} (${fmt(t.salario)}/ano).`, 'good');
  }
  if (t.desemp < 5 && P(0.05)) { add('⚖️ Um processo administrativo terminou na sua exoneração.', 'bad'); V.trab = null; mod({ feliz: -15 }); }
  if (V.idade >= 75 && V.trab) { add('Você chegou aos 75 e foi aposentado(a) compulsoriamente.'); aposentar(); }
}

// =====================================================================
//  PÓS-GRADUAÇÃO E HORA EXTRA
// =====================================================================
function matricularPos(id) {
  const x = posPorId(id);
  if (V.edu.pos) return toast('Você já está fazendo uma pós.');
  if (x.dif) {
    if (usos('posSel') >= 1) return toast('A seleção do mestrado é uma vez por ano.');
    usar('posSel');
    if (!P(clamp(((V.st.intel - x.dif) / 40 + 0.5) * 100, 5, 90) / 100)) return acao(() => 'Você não passou na seleção do mestrado.');
  }
  acao(() => { V.edu.pos = { id, ano: 0, custo: x.custo }; return `📜 Você começou: ${x.nome}${x.custo ? ` (${fmt(x.custo)}/ano)` : ' com bolsa'}.`; });
}
function anoPos() {
  const p = V.edu.pos;
  if (!p) return;
  const x = posPorId(p.id);
  if (p.custo) { din(-p.custo); add(`📜 Mensalidades da pós: -${fmt(p.custo)}`, 'money'); }
  p.ano++;
  mod({ intel: R(1, 3) });
  if (p.ano >= x.anos) {
    V.edu.posFeitas.push(p.id); V.edu.pos = null; mod({ feliz: 6 });
    if (V.trab && !V.trab.publico) V.trab.desemp = clamp(V.trab.desemp + 10);
    if (V.trab && V.trab.publico) V.trab.salario = Math.round(V.trab.salario * 1.05);
    add(`📜 Você concluiu: ${x.nome}!`, 'good');
  }
}
function horaExtra() {
  const t = V.trab;
  if (!t) return;
  if (usos('horaExtra') >= 2) return toast('Você já fez hora extra demais este ano.');
  usar('horaExtra');
  acao(() => { const x = Math.round(t.salario * 0.04); din(x); t.desemp = clamp(t.desemp + 2); mod({ saude: -R(1, 3), feliz: -2 }); return `⏱️ Você fez hora extra o mês inteiro e ganhou ${fmt(x)}.`; }, 'salario');
}

// ---------- modal
function modal(m) { fila.push(m); if (!modalAberto) proximoModal(); }
function proximoModal() {
  const m = marcarCat(fila.shift());
  const box = $('#modal');
  if (!m) { modalAberto = false; box.classList.add('hidden'); return; }
  modalAberto = true;
  // eventos e confirmações (só texto) viram cartão central com emoji grande;
  // menus com conteúdo próprio (html) continuam como folha de baixo
  const centro = !m.html;
  const tit = String(m.titulo || '');
  const em = centro ? tit.match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u) : null;
  box.classList.toggle('centro', centro);
  // m.classe: estilo extra na folha (ex.: 'momento', 'capitulo'); some junto com o modal ao fechar
  const classe = m.classe ? ' ' + String(m.classe).replace(/[^\w -]/g, '') : '';
  box.innerHTML = `<div class="sheet${centro ? ' evento' : ''}${classe}" role="dialog" aria-modal="true" aria-labelledby="mTit">
    ${centro ? '' : '<div class="alca" aria-hidden="true"></div>'}
    ${em ? `<div class="ev-emoji" aria-hidden="true">${em[1]}</div>` : ''}
    ${m.capitulo ? `<p class="cap-sub mini">${esc(m.capitulo)}</p>` : ''}
    <h2 id="mTit">${esc(em ? tit.slice(em[0].length) : tit)}</h2>
    ${m.html ? m.html : `<p>${esc(m.texto || '')}</p>`}
    <div class="opts">${(m.opcoes || [{ t: 'OK' }]).map((o, i) => `<button class="btn ${o.ruim ? 'danger' : i === 0 ? 'primary' : ''}" data-o="${i}" ${o.off ? 'disabled' : ''}>${esc(o.t)}</button>`).join('')}</div>
  </div>`;
  box.classList.remove('hidden');
  $$('[data-o]', box).forEach((b) => (b.onclick = () => {
    const o = (m.opcoes || [{ t: 'OK' }])[+b.dataset.o];
    modalAberto = false;
    box.classList.add('hidden');
    const r = o.f ? o.f(V) : null;
    // no diário, o resultado leva o título do evento para fazer sentido depois
    if (typeof r === 'string' && r && V) { add(m.titulo && m.texto ? `${m.titulo} · ${r}` : r); toast(r); }
    if (V && !V.morto && V.st.saude <= 0) { checaMorte(); }
    save();
    if (V && V.morto) tab = 'morte';
    render();
    // se a opção abriu outro modal, ele já está na tela: não fecha por cima
    if (!modalAberto) proximoModal();
  }));
}
function info(titulo, texto) { modal({ titulo, texto }); }

let toastT = 0;
function toast(t) {
  const el = $('#toast'); el.textContent = t; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600);
}

// Executa uma ação: aplica, registra no diário e atualiza a tela
// cat (opcional): categoria do balanço para o dinheiro que a ação mexer (Q3)
function acao(fn, cat) {
  const r = comCat(cat, fn);
  if (typeof r === 'string' && r) { add(r); toast(r); }
  if (V.st.saude <= 0) checaMorte();
  save();
  if (V.morto) tab = 'morte';
  render();
}

// =====================================================================
//  ATIVIDADES
// =====================================================================
const ATIVIDADES = [
  { id: 'academia', icone: '🏋️', nome: 'Academia', desc: 'Saúde e aparência', min: 12, custo: 150, max: 2,
    f: () => { if (P(0.04)) { mod({ saude: -8 }); return 'Você se machucou levantando peso demais.'; } mod({ saude: R(2, 6), beleza: R(0, 3), feliz: R(0, 3) }); return 'Você treinou pesado na academia.'; } },
  { id: 'biblioteca', icone: '📚', nome: 'Biblioteca', desc: 'Inteligência', min: 6, custo: 0, max: 2,
    f: () => { mod({ intel: R(1, 4) }); return `Você leu ${pick(['um livro de história', 'um romance clássico', 'um livro de ciência', 'uma biografia', 'um livro de filosofia'])}.`; } },
  { id: 'meditar', icone: '🧘', nome: 'Meditar', desc: 'Felicidade', min: 10, custo: 0, max: 2,
    f: () => { mod({ feliz: R(2, 6), saude: R(0, 1) }); return 'Você meditou e ficou mais em paz.'; } },
  { id: 'medico', icone: '🏥', nome: 'Médico', desc: 'Tratar doenças', min: 0, custo: 400, max: 2, f: irMedico },
  { id: 'balada', icone: '🪩', nome: 'Balada', desc: 'Diversão e gente nova', min: 16, custo: 200, max: 2, f: balada },
  { id: 'app', icone: '💞', nome: 'App de namoro', desc: 'Achar um par', min: 18, custo: 0, max: 3, cond: () => !parceiro(), f: appNamoro },
  { id: 'viagem', icone: '✈️', nome: 'Viajar', desc: 'Felicidade', min: 18, custo: 6000, max: 1,
    f: () => { mod({ feliz: R(8, 16) }); V.marcos.viagens++; return `Você viajou para ${pick(['Fernando de Noronha', 'Gramado', 'Bonito', 'Lençóis Maranhenses', 'Chapada dos Guimarães', 'Buenos Aires', 'Lisboa', 'Orlando', 'o Pantanal'])} e voltou renovado(a).`; } },
  { id: 'loteria', icone: '🎟️', nome: 'Loteria', desc: 'Bilhete de R$ 6', min: 18, custo: 6, max: 5, f: loteria },
  { id: 'cassino', icone: '🎰', nome: 'Cassino', desc: 'Dobro ou nada', min: 18, custo: 0, max: 3, f: cassino },
  { id: 'plastica', icone: '💉', nome: 'Plástica', desc: 'Aparência (com risco)', min: 18, custo: 15000, max: 1,
    f: () => P(0.85) ? (mod({ beleza: R(8, 18) }), 'A cirurgia plástica foi um sucesso!') : (mod({ beleza: -10, saude: -10 }), 'A plástica deu errado...') },
  { id: 'autoescola', icone: '🚦', nome: 'Autoescola', desc: 'CNH A e B, provas e reciclagem', min: 18, custo: 0, max: 3, cond: () => !(V.hab.A && V.hab.B) || V.hab.recicl || V.hab.susp, f: autoescola },
  { id: 'passeio', icone: '🛣️', nome: 'Dar uma volta', desc: 'Passear de carro ou moto', min: 18, custo: 0, max: 2, cond: () => veiculos().length > 0, f: passeio },
  { id: 'voluntario', icone: '🤲', nome: 'Voluntariado', desc: 'Ajudar os outros', min: 12, custo: 0, max: 1,
    f: () => { mod({ feliz: R(3, 7) }); karma(R(1, 3)); return `Você foi voluntário(a) em ${pick(['um abrigo de animais', 'um asilo', 'uma ONG de reforço escolar', 'uma cozinha solidária'])}.`; } },
];

function irMedico() {
  if (!V.doencas.length) { mod({ saude: R(1, 4) }); return 'Check-up feito: você está saudável.'; }
  const r = [];
  for (const d of [...V.doencas]) {
    const info = DOENCAS.find((x) => x.id === d);
    if (P(info.cura)) { V.doencas = V.doencas.filter((x) => x !== d); mod({ saude: R(4, 10) }); r.push(`curou ${info.nome.toLowerCase()}`); }
    else r.push(`tratou ${info.nome.toLowerCase()}, mas ainda não curou`);
  }
  return `O médico ${r.join(' e ')}.`;
}

function balada() {
  mod({ feliz: R(3, 8) });
  if (!parceiro() && P(0.2 + V.st.beleza / 250)) {
    const sexo = V.sexo === 'M' ? 'F' : 'M', nome = nomeAleatorio(sexo), idade = clamp(V.idade + R(-3, 4), 16, 99);
    modal({ titulo: '🪩 Na balada', texto: `Você dançou a noite inteira com ${nome}, ${idade} anos. Vocês se deram super bem.`,
      opcoes: [
        { t: 'Pedir o número', f: () => P(0.55 + V.st.beleza / 300) ? (novaPessoa('parceiro', { nome, sexo, idade, rel: R(55, 75) }), mod({ feliz: 8 }), `Você começou a namorar ${nome}!`) : `${nome} deu um número falso.` },
        { t: 'Só curtir a noite', f: () => 'Foi uma noite divertida.' },
      ] });
    return '';
  }
  if (P(0.25)) { const a = novaPessoa('amigo', { idadeBase: V.idade }); return `Você foi pra balada e fez amizade com ${a.nome}.`; }
  return 'Você foi pra balada e dançou até o sol nascer.';
}

function appNamoro() {
  const sexo = V.sexo === 'M' ? 'F' : 'M', nome = nomeAleatorio(sexo), idade = clamp(V.idade + R(-5, 5), 18, 99);
  const bel = R(20, 100), int = R(20, 100);
  modal({ titulo: '💞 App de namoro', html: `<div class="perfil"><div class="av">${avatar(sexo, idade)}</div>
      <b>${esc(nome)}, ${idade}</b><div class="mini">✨ Aparência ${bel} · 🧠 Inteligência ${int}</div>
      <p>${esc(pick(['Ama trilhas e cachorro quente.', 'Viciado(a) em séries de suspense.', 'Procurando alguém pra dividir pizza.', 'Professor(a) nas horas vagas, dançarino(a) no fim de semana.', 'Fã de churrasco e música sertaneja.', 'Gosta de viajar e de café forte.']))}</p></div>`,
    opcoes: [
      { t: 'Dar match 💚', f: () => P(0.25 + V.st.beleza / 200 - (bel - 50) / 250) ? (novaPessoa('parceiro', { nome, sexo, idade, rel: R(50, 75) }), mod({ feliz: 8 }), `Deu match! Você e ${nome} começaram a namorar.`) : (mod({ feliz: -2 }), `${nome} não deu match com você.`) },
      { t: 'Passar', f: () => '' },
    ] });
  return '';
}

function loteria() {
  if (P(1 / 9000)) { din(3000000); mod({ feliz: 40 }); V.marcos.loteria = true; return '🎉🎉 VOCÊ GANHOU NA LOTERIA! +R$ 3.000.000!'; }
  if (P(1 / 150 + Math.max(0, sorte()) / 50)) { din(1500); mod({ feliz: 6 }); return 'Você acertou a quadra e ganhou R$ 1.500!'; }
  return 'Não foi dessa vez. Nenhum número bateu.';
}

function cassino() {
  const opcoes = [100, 1000, 10000, Math.max(0, Math.round(V.dinheiro / 2))]
    .filter((x, i, a) => x > 0 && x <= V.dinheiro && a.indexOf(x) === i);
  if (!opcoes.length) return 'Você não tem dinheiro para apostar.';
  modal({ titulo: '🎰 Roleta', texto: `Escolha quanto apostar no vermelho. Saldo: ${fmt(V.dinheiro)}.`,
    opcoes: [...opcoes.map((x) => ({ t: `Apostar ${fmtCurto(x)}`, f: () => {
      if (P(0.486)) { din(x); mod({ feliz: 6 }); return `🔴 Deu vermelho! Você ganhou ${fmt(x)}.`; }
      din(-x); mod({ feliz: -5 }); return `⚫ Deu preto. Você perdeu ${fmt(x)}.`;
    } })), { t: 'Desistir', f: () => '' }] });
  return '';
}

function fazerAtividade(id) {
  const a = ATIVIDADES.find((x) => x.id === id);
  const custo = V.idade < 18 && a.id === 'medico' ? 0 : a.custo;
  if (usos(a.id) >= a.max) return toast('Você já fez isso o bastante este ano.');
  if (custo > V.dinheiro) return toast(`Você precisa de ${fmt(custo)}.`);
  usar(a.id);
  if (custo) comCat('atividades', () => din(-custo));
  acao(a.f, 'atividades');
}

// =====================================================================
//  CARREIRA
// =====================================================================
function requisitos(emp) {
  const falta = [];
  if (V.idade < emp.idade[0]) falta.push(`idade mínima ${emp.idade[0]}`);
  if (V.idade > emp.idade[1]) falta.push(`idade máxima ${emp.idade[1]}`);
  if (emp.estudando && !V.escola) falta.push('precisa estar estudando');
  if (V.edu.form < emp.form) falta.push(['', 'ensino fundamental', 'ensino médio', 'faculdade'][emp.form]);
  if (emp.curso && !V.edu.cursos.includes(emp.curso)) falta.push(`formação em ${cursoPorId(emp.curso).nome}`);
  if (emp.cnh && !V.cnh) falta.push('CNH');
  return falta;
}

function candidatar(id) {
  const emp = empregoPorId(id);
  if (usos('vaga') >= 3) return toast('Você já fez entrevistas demais este ano.');
  usar('vaga');
  acao(() => {
    let p = 0.55 + (V.st.intel - 50) / 150 + (V.st.beleza - 50) / 300 + sorte() + somaHook('bonusVaga');
    if (emp.prova) {
      if (emp.prova.intel && V.st.intel < emp.prova.intel - R(0, 10)) return `Você reprovou na prova de ${emp.nome}.`;
      if (emp.prova.saude && V.st.saude < emp.prova.saude) return `Você reprovou no teste físico de ${emp.nome}.`;
      p += 0.2;
    }
    if (!P(clamp(p * 100, 5, 95) / 100)) { mod({ feliz: -2 }); return `A vaga em ${emp.nome} ficou com outra pessoa.`; }
    const ent = nivelEntrada(emp);
    const [cargo, sal] = emp.cargos[ent.nivel];
    V.trab = { id, cargo, nivel: ent.nivel, salario: Math.round(sal * (1 + R(-5, 8) / 100)), anos: 0, anosCargo: 0, desemp: 55 };
    criarChefe(V.trab);
    V.aposentado = false;
    mod({ feliz: 8 });
    return `💼 Você foi contratado(a) como ${cargo}${ent.motivo ? ` (${ent.motivo})` : ''}! Salário: ${fmt(V.trab.salario)}/ano.`;
  });
}

// ---------- experiência profissional (V.exp guarda anos e maior nível de cada emprego, mesmo depois que ele acaba)
// áreas: a 1ª é a área principal; as outras são afins (valem metade dos anos)
const AREAS_EMP = {
  lanche: ['atend'], loja: ['vendas', 'atend'], recepcao: ['atend'], oficina: ['mec'], entrega: ['rua'], policia: ['seg'],
  professor: ['ped'], profpub: ['ped'], personal: ['edf'], enfermeiro: ['enf', 'saude'], medico: ['med', 'saude'], medsus: ['med', 'saude'],
  dev: ['comp'], engenheiro: ['eng', 'mec'], advogado: ['dir'], anjud: ['dir'], delegado: ['dir', 'seg'], juiz: ['dir'], pf: ['seg'],
  gestor: ['adm', 'vendas'], agadm: ['adm'], inss: ['adm'], auditor: ['adm'],
};
const ANOS_POR_NIVEL = 3.5;
const ESTAGIO = /estagi|aprendiz|t[ée]cnico de enfermagem/i;

function notarExp(t, contaAno = true) {
  if (!t || !t.id) return;
  if (!V.exp) V.exp = {};
  const e = V.exp[t.id] || (V.exp[t.id] = { anos: 0, nivel: 0, ultimo: V.idade });
  if (contaAno) e.anos = Math.max(e.anos + 1, t.anos || 0);
  e.nivel = Math.max(e.nivel, t.nivel || 0);
  e.ultimo = V.idade;
}

// Cargo de entrada numa vaga de EMPREGOS: { nivel, motivo } (concurso sempre entra no cargo inicial)
function nivelEntrada(emp) {
  const r = { nivel: 0, motivo: '' };
  if (!emp || !emp.cargos || emp.cargos.length < 2 || CONCURSOS.includes(emp)) return r;
  const topo = emp.cargos.length - 1;
  const exp = (V && V.exp) || {};
  const ja = exp[emp.id];
  let teto = topo - 1;
  // (a) já trabalhou aqui: volta no mesmo nível (um abaixo se ficou 8+ anos fora)
  if (ja && ja.anos > 0) {
    const fora = V.idade - (ja.ultimo || V.idade);
    const n = Math.max(0, ja.nivel - (fora >= 8 ? 1 : 0));
    if (ja.nivel >= topo && fora < 8) teto = topo;
    if (n > r.nivel) { r.nivel = n; r.motivo = 'você já trabalhou aqui'; }
  }
  // (b) anos em empregos da mesma área (afins valem metade)
  const minhas = AREAS_EMP[emp.id] || [];
  let anosArea = 0;
  for (const id in exp) {
    if (id === emp.id || !minhas.length) continue;
    const outras = AREAS_EMP[id] || [];
    if (!outras.length) continue;
    if (outras[0] === minhas[0]) anosArea += exp[id].anos;
    else if (outras.some((a) => minhas.includes(a))) anosArea += exp[id].anos / 2;
  }
  if (ja && ja.anos > 0) anosArea += ja.anos;
  const nArea = Math.floor(anosArea / ANOS_POR_NIVEL);
  if (nArea > r.nivel) { r.nivel = nArea; r.motivo = ja && ja.anos > 0 ? 'você já trabalhou aqui' : 'pela sua experiência na área'; }
  // (c) formado(a) no curso exigido não entra como estagiário(a)
  if (r.nivel < 1 && emp.curso && V.edu.cursos.includes(emp.curso) && ESTAGIO.test(emp.cargos[0][0])) {
    r.nivel = 1; r.motivo = `por ser formado(a) em ${cursoPorId(emp.curso).nome}`;
  }
  r.nivel = Math.max(0, Math.min(r.nivel, teto, topo));
  if (!r.nivel) r.motivo = '';
  return r;
}

function vestibular(id) {
  const c = cursoPorId(id);
  if (usos('vest') >= 1) return toast('Só dá pra prestar vestibular uma vez por ano.');
  usar('vest');
  const p = clamp(((V.st.intel - c.dif) / 50 + 0.45 + (V.edu.nota - 60) / 200 + somaHook('bonusProva')) * 100, 5, 95) / 100;
  if (P(p)) {
    V.edu.facul = { curso: id, ano: 0, custo: 0 };
    acao(() => (mod({ feliz: 10 }), `🎉 Você passou na universidade federal em ${c.nome}! Curso de ${c.anos} anos.`));
  } else {
    save(); render();
    modal({ titulo: `🎓 ${c.nome}`, texto: `Você não passou na federal. Uma faculdade particular aceita você por ${fmt(c.custo)} por ano (${c.anos} anos).`,
      opcoes: [
        { t: 'Matricular na particular', f: () => { V.edu.facul = { curso: id, ano: 0, custo: c.custo }; return `Você começou ${c.nome} na particular.`; } },
        { t: 'Deixar pra depois', f: () => 'Você vai tentar de novo outro dia.' },
      ] });
  }
}

// =====================================================================
//  TELAS
// =====================================================================
function barra(v, cls = '') {
  const c = cls || (v >= 60 ? 'ok' : v >= 30 ? 'warn' : 'bad');
  return `<div class="bar ${c}"><i style="width:${clamp(v)}%"></i></div>`;
}

function render() {
  applyTheme();
  const view = $('#view');
  const top = $('.topbar'), nav = $('.tabbar');
  const semVida = (!V && tab !== 'lendas') || tab === 'nova';   // o Mural de Lendas abre mesmo sem vida
  top.classList.toggle('hidden', semVida || !V);
  nav.classList.toggle('hidden', semVida || !V || V.morto);
  if (semVida) { autoPara(); view.innerHTML = telaNova(); ligarNova(); return; }
  if (V && V.morto && tab !== 'ajustes' && tab !== 'lendas') tab = 'morte';
  if (AUTO.on && (tab !== 'vida' || !V || V.morto)) autoPara();
  if (V) hud();
  $$('.tabbar [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  const telas = Object.assign({ vida: telaVida, carreira: telaCarreira, pessoas: telaPessoas, bens: telaBens, fazer: telaFazer, ajustes: telaAjustes, morte: telaMorte }, ...MODULOS.map((m) => m.telas || {}));
  view.innerHTML = (telas[tab] || telaVida)() + (tab === 'vida' || !V ? '' : hook('secao', tab).join(''));
  ligar();
  if (tab === 'vida') { const lg = $('#log'); if (lg) lg.scrollTop = lg.scrollHeight; }
}

function ocupacao() {
  if (V.morto) return 'Falecido(a)';
  const extra = hook('ocupacao').find(Boolean);
  if (extra) return extra;
  if (V.trab) return V.trab.cargo;
  if (V.edu.facul) return `Universitário(a) · ${cursoPorId(V.edu.facul.curso).nome}`;
  if (V.escola === 'fund') return 'Ensino fundamental';
  if (V.escola === 'medio') return 'Ensino médio';
  if (V.escola === 'eja') return 'Supletivo';
  if (V.empresas && V.empresas.length) return `Empresário(a) · ${V.empresas[0].nome}`;
  if (V.aposentado) return 'Aposentado(a)';
  if (V.idade < 6) return 'Brincando';
  return 'Desempregado(a)';
}

// ---------- Nova vida
function telaNova() {
  const sexo = P(0.5) ? 'M' : 'F';
  return `<section class="nova">
    <img class="logo" src="icons/icon.svg" alt="" width="96" height="96">
    <h1>Outra Vida</h1>
    <p class="muted">Cada toque é um ano. Escolha bem: você só vive uma vez... por vez.</p>
    ${hookHtml('topoNova')}
    <div class="card">
      <label>Quem você vai ser?</label>
      <div class="escolhas" id="sexo">
        <button data-s="M" class="escolha ${sexo === 'M' ? 'sel' : ''}"><span class="e-ic">👦</span><b>Menino</b></button>
        <button data-s="F" class="escolha ${sexo === 'F' ? 'sel' : ''}"><span class="e-ic">👧</span><b>Menina</b></button>
      </div>
      <label for="nNome">Nome</label>
      <div class="row"><input id="nNome" maxlength="20" value="${esc(nomeAleatorio(sexo))}"><button class="btn icon" id="dNome" aria-label="Sortear nome">🎲</button></div>
      <label for="nSob">Sobrenome</label>
      <div class="row"><input id="nSob" maxlength="20" value="${esc(pick(SOBRENOMES))}"><button class="btn icon" id="dSob" aria-label="Sortear sobrenome">🎲</button></div>
      <label for="nCid">Cidade</label>
      <select id="nCid">${CIDADES.map((c) => `<option>${esc(c)}</option>`).join('')}</select>
      <button class="btn primary big" id="nascer">Nascer 👶</button>
      <button class="btn" id="aleatoria">🎲 Vida aleatória</button>
      ${V && !V.morto ? '<button class="btn" id="voltar">Voltar para a vida atual</button>' : ''}
    </div>
    ${S.cemiterio.length ? `<p class="muted center">${S.cemiterio.length} ${S.cemiterio.length === 1 ? 'vida vivida' : 'vidas vividas'} neste aparelho.</p>` : ''}
  </section>`;
}
function ligarNova() {
  let sexo = $('#sexo .sel').dataset.s;
  $('#nCid').value = pick(CIDADES);
  $$('#sexo button').forEach((b) => (b.onclick = () => {
    sexo = b.dataset.s; $$('#sexo button').forEach((x) => x.classList.toggle('sel', x === b));
    $('#nNome').value = nomeAleatorio(sexo);
  }));
  $('#dNome').onclick = () => ($('#nNome').value = nomeAleatorio(sexo));
  $('#dSob').onclick = () => ($('#nSob').value = pick(SOBRENOMES));
  $('#nascer').onclick = () => nascer({ nome: $('#nNome').value.trim() || nomeAleatorio(sexo), sobrenome: $('#nSob').value.trim() || pick(SOBRENOMES), sexo, cidade: $('#nCid').value, origem: globalThis.ORIGENS ? ORIGENS.escolhida : 'comum' });
  $('#aleatoria').onclick = () => { const s = P(0.5) ? 'M' : 'F'; nascer({ nome: nomeAleatorio(s), sobrenome: pick(SOBRENOMES), sexo: s, cidade: pick(CIDADES), origem: globalThis.ORIGENS ? ORIGENS.escolhida : 'comum' }); };
  if ($('#voltar')) $('#voltar').onclick = () => { tab = 'vida'; render(); };
}

// ---------- Vida (diário + atributos)
function telaVida() {
  // o ano mais recente entra com animação só quando acabou de chegar
  const novo = telaVida.visto !== undefined && telaVida.visto !== V.idade;
  telaVida.visto = V.idade;
  const ult = V.log.length - 1;
  const log = V.log.map((e, i) => {
    const linhas = e.linhas.filter((l) => l.k !== 'idade');
    return `<div class="ano${linhas.length ? '' : ' vazio'}${novo && i === ult ? ' novo' : ''}"><div class="ano-h"><b>${e.idade === 0 ? 'Nascimento' : `Idade: ${e.idade} ${e.idade === 1 ? 'ano' : 'anos'}`}</b><span>${e.ano}</span></div>
    ${linhas.map((l) => `<p class="${l.k}">${esc(l.t)}</p>`).join('')}</div>`;
  }).join('');
  // cartão de perfil (os atributos ficam nos chips do HUD, no topo)
  const conj = V.pessoas.find((p) => p.tipo === 'conjuge'), par = parceiro();
  const fem = V.sexo === 'F';
  const civil = par && par.tipo === 'conjuge' ? (fem ? 'Casada' : 'Casado') : par ? 'Namorando' : conj && !conj.vivo ? (fem ? 'Viúva' : 'Viúvo') : (fem ? 'Solteira' : 'Solteiro');
  const nFilhos = V.pessoas.filter((p) => p.tipo === 'filho').length;
  const form = V.edu.cursos.length ? `Superior em ${cursoPorId(V.edu.cursos[V.edu.cursos.length - 1]).nome}`
    : V.edu.facul ? `Cursando ${cursoPorId(V.edu.facul.curso).nome}` : ['Sem estudo formal', 'Ensino fundamental', 'Ensino médio completo', 'Superior completo'][V.edu.form] || '';
  const perfil = `<div class="card perfil-card">
    <div class="pf-av" aria-hidden="true">${avatar(V.sexo, V.idade)}</div>
    <div class="pf-info"><b class="pf-nome">${esc(nomeCompleto(V))}</b>
      <div class="pf-chips"><span class="chip-t">${V.idade} ${V.idade === 1 ? 'ano' : 'anos'}</span><span class="chip-t">${civil}</span><span class="chip-t">Filhos: ${nFilhos}</span></div>
      ${V.idade >= 6 ? `<div class="pf-linha">🎓 ${esc(form)}</div>` : ''}
      <div class="pf-linha">💼 ${esc(ocupacao())}</div></div>
    <div class="pf-pat"><span class="mini">Patrimônio</span><b class="${patrimonio() < 0 ? 'neg' : ''}">${fmtCurto(patrimonio())}</b><span class="mini">📍 ${esc(V.cidade)}</span></div>
  </div>`;
  return `<section class="vida">
    ${perfil}
    ${hookHtml('topoVida')}
    <h3 class="hoje">📖 Hoje</h3>
    <div id="log" class="log" aria-live="polite">${log}</div>
  </section>`;
}

// ---------- Carreira
function telaCarreira() {
  if (V.idade < 6) return `<section><div class="card center"><div class="big-emoji">🧸</div><p>Você ainda é pequeno(a) demais. Por enquanto, sua ocupação é brincar e crescer.</p></div></section>`;
  // seções montadas separadamente e exibidas na ordem: trabalho, negócio, estudos, concursos, vagas
  let h = '';
  // escola
  if (V.escola) {
    const nome = { fund: 'Ensino fundamental', medio: 'Ensino médio', eja: 'Supletivo (EJA)' }[V.escola];
    h += `<h3>🏫 Escola</h3><div class="card"><b>${nome}</b><div class="stat"><span>Notas</span>${barra(V.edu.nota)}<b>${V.edu.nota}</b></div>
      <div class="acts">
        <button class="btn" data-a="estudar">📖 Estudar mais</button>
        <button class="btn" data-a="matar">🏃 Matar aula</button>
        ${V.escola === 'medio' && V.idade >= 16 ? '<button class="btn danger" data-a="largar">Largar a escola</button>' : ''}
      </div></div>`;
  } else if (V.idade >= 18 && V.edu.form < 2) {
    h += `<h3>🏫 Escola</h3><div class="card"><p>Você não terminou o ensino médio.</p><button class="btn primary" data-a="eja">Fazer supletivo (1 ano)</button></div>`;
  }
  // faculdade
  if (V.edu.facul) {
    const c = cursoPorId(V.edu.facul.curso);
    h += `<h3>🎓 Faculdade</h3><div class="card"><b>${c.nome}</b> · ${V.edu.facul.custo ? `particular (${fmt(V.edu.facul.custo)}/ano)` : 'federal (grátis)'}
      <div class="stat"><span>Ano ${V.edu.facul.ano + 1} de ${c.anos}</span>${barra((V.edu.facul.ano / c.anos) * 100, 'ok')}</div>
      <div class="acts"><button class="btn" data-a="estudarF">📖 Estudar mais</button><button class="btn danger" data-a="trancar">Trancar o curso</button></div></div>`;
  } else if (V.edu.form >= 2 && V.idade >= 17) {
    h += `<details class="secao"${!V.edu.cursos.length && !V.trab ? ' open' : ''}><summary><h3>🎓 Faculdade</h3><span class="mini">${CURSOS.length} cursos</span></summary><div class="list">${CURSOS.map((c) => {
      const feito = V.edu.cursos.includes(c.id);
      return `<div class="item"><div><b>${c.nome}</b><div class="mini">${c.anos} anos · dificuldade ${c.dif} · particular ${fmtCurto(c.custo)}/ano</div></div>
        ${feito ? '<span class="tag ok">Formado(a)</span>' : `<button class="btn small" data-vest="${c.id}">Vestibular</button>`}</div>`;
    }).join('')}</div></details>`;
  }
  if (V.edu.cursos.length) h += `<p class="formacao mini">🎓 Formação: ${V.edu.cursos.map((id) => cursoPorId(id).nome).join(', ')}</p>`;
  const estudos = h;
  h = '';
  // trabalho
  if (V.trab) {
    const t = V.trab, emp = empregoPorId(t.id);
    h += `<h3>💼 Trabalho</h3><div class="card trabalho"><div class="row-between"><b>${emp.icone} ${t.cargo}</b><span class="tag">${emp.nome}</span></div>
      <div class="mini">${fmt(t.salario)}/ano · ${t.anos} ${t.anos === 1 ? 'ano' : 'anos'} na empresa</div>
      <div class="stat"><span>Desempenho</span>${barra(t.desemp)}<b>${t.desemp}%</b></div>
      <div class="acts">
        <button class="btn" data-a="duro">💪 Trabalhar duro</button>
        ${t.publico ? '' : '<button class="btn" data-a="aumento">💰 Pedir aumento</button>'}
        <button class="btn" data-a="horaExtra">⏱️ Hora extra</button>
        ${V.idade >= 60 ? '<button class="btn" data-a="aposentar">🏖️ Aposentar</button>' : ''}
        <button class="btn danger" data-a="demitir">${t.publico ? 'Pedir exoneração' : 'Pedir demissão'}</button>
      </div></div>`;
    h += secaoChefe();
  }
  // sub-abas: Trabalho (cargo, chefe e vagas) · Estudos · Negócios · Concursos
  const trabalhoHtml = h;
  const negociosHtml = secaoNegocios();
  const estudosHtml = estudos + secaoPos();
  const concursosHtml = secaoConcursos();
  h = '';
  if (V.idade >= 14) {
    const vagas = EMPREGOS.filter((e) => (!V.trab || e.id !== V.trab.id) && (!globalThis.MUNDO || !MUNDO.vagaExiste || MUNDO.vagaExiste(e)));   // profissões do futuro só aparecem quando a era chega
    const abertas = vagas.filter((e) => !requisitos(e).length);
    // as vagas que você já pode pegar aparecem primeiro
    const ordem = [...abertas, ...vagas.filter((e) => requisitos(e).length)];
    h += `<details class="secao"${V.trab || V.edu.facul ? '' : ' open'}><summary><h3>📋 Vagas de emprego</h3><span class="mini">${abertas.length} ${abertas.length === 1 ? 'disponível' : 'disponíveis'}</span></summary><div class="list">${ordem.map((e) => {
      const falta = requisitos(e);
      const ent = nivelEntrada(e), [cEnt, sEnt] = e.cargos[ent.nivel];
      return `<div class="item ${falta.length ? 'off' : ''}"><div><b>${e.icone} ${cEnt}</b> <span class="mini">· ${e.nome}</span>
        <div class="mini">${falta.length ? 'Precisa: ' + falta.join(', ') : `${ent.nivel ? `entraria como ${cEnt} · ${ent.motivo} · ` : ''}${fmt(sEnt)}/ano · até ${e.cargos[e.cargos.length - 1][0]}`}</div></div>
        ${falta.length ? '' : `<button class="btn small" data-vaga="${e.id}">Candidatar</button>`}</div>`;
    }).join('')}</div></details>`;
  }
  const partes = { trabalho: trabalhoHtml + h, estudos: estudosHtml, negocios: negociosHtml, concursos: concursosHtml };
  const nomes = { trabalho: '💼 Trabalho', estudos: '🎓 Estudos', negocios: '🏪 Negócios', concursos: '🏛️ Concursos' };
  const disp = Object.keys(partes).filter((k) => partes[k]);
  let atual = SUB.carreira;
  if (!disp.includes(atual)) atual = (V.escola || V.edu.facul) && !V.trab && disp.includes('estudos') ? 'estudos' : disp[0];
  return `<section class="carreira">${pilulas('carreira', disp.map((k) => [k, nomes[k]]), atual)}${partes[atual] || ''}</section>`;
}

function acaoCarreira(a) {
  const lim = (k, n) => { if (usos(k) >= n) { toast('Você já fez isso o bastante este ano.'); return false; } usar(k); return true; };
  const t = V.trab;
  switch (a) {
    case 'estudar': if (lim('estudar', 2)) acao(() => { V.edu.nota = clamp(V.edu.nota + R(4, 9)); mod({ intel: R(0, 2), feliz: -1 }); return 'Você estudou bastante e suas notas melhoraram.'; }); break;
    case 'matar': if (lim('matar', 2)) acao(() => { V.edu.nota = clamp(V.edu.nota - 8); mod({ feliz: 4 }); if (P(0.25)) { pais().forEach((p) => (p.rel = clamp(p.rel - 8))); return 'Você matou aula e a escola ligou pros seus pais. Encrenca!'; } return 'Você matou aula e foi pra praça com os amigos.'; }); break;
    case 'largar': modal({ titulo: 'Largar a escola?', texto: 'Sem o ensino médio, muitas vagas ficam fechadas.', opcoes: [
      { t: 'Largar', ruim: true, f: () => { V.escola = null; mod({ feliz: 3 }); return 'Você largou a escola.'; } }, { t: 'Continuar estudando', f: () => '' }] }); break;
    case 'eja': acao(() => { V.escola = 'eja'; return 'Você se matriculou no supletivo.'; }); break;
    case 'estudarF': if (lim('estudarF', 2)) acao(() => { mod({ intel: R(1, 3), feliz: -1 }); return 'Você virou a noite estudando para as provas da faculdade.'; }); break;
    case 'trancar': modal({ titulo: 'Trancar o curso?', texto: 'Você perde o progresso do curso.', opcoes: [
      { t: 'Trancar', ruim: true, f: () => { V.edu.facul = null; return 'Você trancou a faculdade.'; } }, { t: 'Continuar', f: () => '' }] }); break;
    case 'duro': if (lim('duro', 2)) acao(() => { t.desemp = clamp(t.desemp + R(6, 12)); mod({ feliz: -2, saude: -1 }); return 'Você trabalhou até tarde e o chefe percebeu.'; }); break;
    case 'aumento': if (t.publico) { toast('No serviço público o salário segue o plano de carreira.'); break; } if (lim('aumento', 1)) acao(() => { if (P(t.desemp / 140 + (afinidade() - 50) / 200)) { t.salario = Math.round(t.salario * 1.1); return `Aumento aprovado! Agora você ganha ${fmt(t.salario)}/ano.`; } t.desemp = clamp(t.desemp - 10); return 'Seu chefe negou o aumento e ficou de cara feia.'; }); break;
    case 'aposentar': acao(() => { aposentar(); return ''; }); break;
    case 'demitir': modal({ titulo: 'Pedir demissão?', texto: `Você vai deixar o cargo de ${t.cargo}.`, opcoes: [
      { t: 'Pedir demissão', ruim: true, f: () => { V.trab = null; mod({ feliz: 2 }); return 'Você pediu demissão.'; } }, { t: 'Ficar', f: () => '' }] }); break;
    case 'horaExtra': horaExtra(); break;
    case 'estudarConc': case 'cursinho': acaoConcurso(a); break;
    case 'chefeConversar': case 'chefeAlmoco': case 'puxarSaco': case 'feedback': acaoChefe(a); break;
    case 'autoescola': fazerAtividade('autoescola'); break;
  }
}

// ---------- Pessoas
function telaPessoas() {
  const grupos = [
    ['Família', ['mae', 'pai', 'conjuge', 'parceiro', 'irmao', 'filho', 'neto']],
    ['Amigos', ['amigo']], ['Bichos', ['pet']], ['Ex', ['ex']],
  ];
  // sub-abas: um grupo por vez; "Árvore" aparece se algum módulo tiver essa tela
  const ids = { 'Família': 'familia', 'Amigos': 'amigos', 'Bichos': 'bichos', 'Ex': 'ex' };
  const blocos = {};
  for (const [g, tipos] of grupos) {
    const ps = V.pessoas.filter((p) => tipos.includes(p.tipo)).sort((a, b) => b.vivo - a.vivo || tipos.indexOf(a.tipo) - tipos.indexOf(b.tipo));
    if (!ps.length) continue;
    blocos[ids[g]] = [g, `<div class="list menu">${ps.map((p) => `<button class="item pessoa ${p.vivo ? '' : 'off'}" ${p.vivo ? `data-p="${p.id}"` : 'disabled'}>
      <div class="av">${p.vivo ? avatarPessoa(p) : '🪦'}</div>
      <div class="grow"><b>${esc(nomeCompleto(p))}</b><div class="mini">${rotulo(p)} · ${p.idade} ${p.idade === 1 ? 'ano' : 'anos'}${p.vivo ? '' : ' · falecido(a)'}</div>
      ${p.vivo ? barra(p.rel) : ''}</div>${p.vivo ? '<span class="chev" aria-hidden="true">›</span>' : ''}</button>`).join('')}</div>`];
  }
  const disp = Object.keys(blocos);
  const atual = disp.includes(SUB.pessoas) ? SUB.pessoas : disp[0];
  const temArvore = MODULOS.some((m) => m.telas && m.telas.arvore);
  const extra = temArvore ? '<button class="pilula arvore" data-fam-arvore><i>🌳</i><span>Árvore</span></button>' : '';
  const icones = { familia: '👪', amigos: '🤝', bichos: '🐾', ex: '💔' };
  return `<section class="pessoas">${pilulas('pessoas', disp.map((k) => [k, `${icones[k]} ${blocos[k][0]}`]), atual, extra)}${atual ? blocos[atual][1] : '<p class="muted center">Ninguém por aqui ainda.</p>'}</section>`;
}

function abrirPessoa(id) {
  const p = V.pessoas.find((x) => x.id === id);
  const k = 'p' + id;
  const lim = () => { if (usos(k) >= 3) { toast(`Você já passou bastante tempo com ${p.nome} este ano.`); return false; } usar(k); return true; };
  const op = [];
  if (p.tipo === 'pet') {
    op.push({ t: '🎾 Brincar', f: () => lim() ? (mod({ feliz: R(2, 5) }), `Você brincou com ${p.nome}.`) : '' });
  } else {
    op.push({ t: '💬 Conversar', f: () => lim() ? (p.rel = clamp(p.rel + R(2, 7)), `Você conversou com ${p.nome} sobre ${pick(['a vida', 'futebol', 'novela', 'trabalho', 'os velhos tempos', 'política (deu ruim)'])}.`) : '' });
    if (p.idade >= 3 && V.idade >= 3) op.push({ t: '⏳ Passar tempo juntos', f: () => lim() ? (p.rel = clamp(p.rel + R(4, 10)), mod({ feliz: R(1, 3) }), `Você e ${p.nome} ${pick(['foram ao cinema', 'fizeram um churrasco', 'caminharam no parque', 'jogaram videogame', 'cozinharam juntos'])}.`) : '' });
    if (V.idade >= 16) op.push({ t: '🎁 Dar presente (R$ 200)', off: V.dinheiro < 200, f: () => lim() ? (din(-200), p.rel = clamp(p.rel + R(6, 12)), `${p.nome} amou o presente!`) : '' });
    if ((p.tipo === 'mae' || p.tipo === 'pai') && V.idade >= 6) op.push({ t: '💸 Pedir dinheiro', f: () => {
      if (!lim()) return '';
      if (P(p.rel / 160)) { const x = V.idade < 18 ? R(2, 20) * 10 : R(5, 50) * 100; din(x); return `${p.nome} te deu ${fmt(x)}.`; }
      p.rel = clamp(p.rel - 5); return `${p.nome} disse que dinheiro não dá em árvore.`;
    } });
    if (p.tipo === 'parceiro' && V.idade >= 18) op.push({ t: '💍 Pedir em casamento', f: () => {
      if (!lim()) return '';
      if (p.rel > 55 && P(p.rel / 110)) return casar(p);
      p.rel = clamp(p.rel - 15); mod({ feliz: -8 }); return `${p.nome} disse que ainda não está pronto(a).`;
    } });
    if (p.tipo === 'conjuge' && V.idade <= 50) op.push({ t: '👶 Ter um filho', f: () => lim() ? terFilho(p) : '' });
    op.push({ t: '😤 Discutir', f: () => lim() ? (p.rel = clamp(p.rel - R(5, 15)), `Você discutiu com ${p.nome}.`) : '' });
    if (globalThis.BALANCO && BALANCO.opcoesPessoa) op.push(...BALANCO.opcoesPessoa(p));   // R10: dívidas de honra
    if (p.tipo === 'parceiro') op.push({ t: '💔 Terminar', ruim: true, f: () => terminar(p) });
    if (p.tipo === 'conjuge') op.push({ t: '📄 Divorciar', ruim: true, f: () => terminar(p) });
  }
  op.push({ t: 'Fechar', f: () => '' });
  modal({ titulo: nomeCompleto(p), cat: 'familia',
    html: `<div class="pessoa-topo">${p.tipo !== 'pet' ? anel(p.rel, 'Relação', `<span class="av-g">${avatarPessoa(p)}</span>`) : `<div class="anel"><div class="anel-miolo solo"><span class="av-g">${avatarPessoa(p)}</span></div></div>`}
      <div class="pt-info"><span class="tag">${rotulo(p)}</span><span class="mini">${p.idade} ${p.idade === 1 ? 'ano' : 'anos'}</span>${p.tipo !== 'pet' ? `<b class="pt-rel">${p.rel}%</b><span class="mini">de relação</span>` : ''}</div></div>`,
    opcoes: op });
}

// ---------- Bens
function secaoChefe() {
  const t = V.trab;
  if (!t) return '';
  if (t.publico) {
    const c = empregoPorId(t.id), prox = t.nivel < c.cargos.length - 1 ? `próxima progressão em ${Math.max(0, 5 - t.anosCargo)} ${5 - t.anosCargo === 1 ? 'ano' : 'anos'}` : 'topo da carreira';
    return `<div class="card servidor"><b>🏛️ Servidor(a) público(a)</b><div class="mini">Estabilidade · progressão por tempo de serviço (${prox}) · aposentadoria de 80% do salário</div></div>`;
  }
  const c = t.chefe;
  if (!c) return '';
  return `<div class="card chefe"><div class="row-between"><b>${avatar(c.sexo, c.idade)} ${esc(c.nome)} ${esc(c.sobrenome || '')}</b><span class="tag">Chefe</span></div>
    <div class="stat"><span>Afinidade</span>${barra(c.rel)}<b>${c.rel}%</b></div>
    <div class="acts">
      <button class="btn" data-a="chefeConversar">💬 Conversar</button>
      <button class="btn" data-a="chefeAlmoco">🍽️ Almoço (R$ 120)</button>
      <button class="btn" data-a="puxarSaco">🙇 Puxar saco</button>
      <button class="btn" data-a="feedback">📝 Pedir feedback</button>
    </div>
    ${(t.colegas || []).length ? `<div class="colegas mini">Colegas: ${t.colegas.map((x) => `${esc(x.nome)} (${x.rel >= 60 ? '😊' : x.rel >= 35 ? '😐' : '😒'} ${x.rel})`).join(' · ')}</div>` : ''}
  </div>`;
}

function secaoPos() {
  if (V.edu.form < 3 || V.edu.facul) return '';
  if (V.edu.pos) {
    const x = posPorId(V.edu.pos.id);
    return `<h3>📜 Pós-graduação</h3><div class="card"><b>${x.nome}</b><div class="stat"><span>Ano ${V.edu.pos.ano + 1} de ${x.anos}</span>${barra((V.edu.pos.ano / x.anos) * 100, 'ok')}</div></div>`;
  }
  return `<details class="secao"><summary><h3>📜 Pós-graduação</h3><span class="mini">${POS.length} opções</span></summary><div class="list">${POS.map((x) => {
    const feito = V.edu.posFeitas.includes(x.id);
    return `<div class="item"><div><b>${x.nome}</b><div class="mini">${x.anos} ${x.anos === 1 ? 'ano' : 'anos'} · ${x.custo ? fmtCurto(x.custo) + '/ano' : 'com bolsa, tem seleção'} · ajuda nas promoções</div></div>
      ${feito ? '<span class="tag ok">Concluído</span>' : `<button class="btn small" data-pos="${x.id}">Matricular</button>`}</div>`;
  }).join('')}</div></details>`;
}

function secaoConcursos() {
  if (V.idade < 18 || V.edu.form < 2) return '';
  const k = V.concurso;
  let h = `<h3>🏛️ Concursos públicos</h3><div class="card concurso">
    <div class="stat"><span>Preparo</span>${barra(k.preparo)}<b>${k.preparo}%</b></div>
    ${k.espera ? `<p class="mini">📋 Aprovado(a) fora das vagas em ${esc(concursoPorId(k.espera.id).nome)}: aguardando ser chamado(a).</p>` : ''}
    <div class="acts"><button class="btn" data-a="estudarConc">📖 Estudar para concurso</button><button class="btn" data-a="cursinho">🏫 Cursinho (R$ 4.000)</button></div>
    <details class="secao dentro"${k.preparo >= 30 && !(V.trab && V.trab.publico) ? ' open' : ''}><summary><b>📋 Editais abertos</b><span class="mini">${CONCURSOS.length}</span></summary>`;
  h += `<div class="list">${CONCURSOS.map((c) => {
    const falta = reqConcurso(c), meu = V.trab && V.trab.id === c.id;
    return `<div class="item ${falta.length ? 'off' : ''}"><div><b>${c.icone} ${c.cargos[0][0]}</b> <span class="mini">· ${c.nome}</span>
      <div class="mini">${falta.length ? 'Precisa: ' + falta.join(', ') : `${fmt(c.cargos[0][1])}/ano · dificuldade ${c.dif} · chance hoje ~${Math.round(chanceConcurso(c) * 100)}%`}</div></div>
      ${meu ? '<span class="tag ok">Seu cargo</span>' : falta.length ? '' : `<button class="btn small" data-conc="${c.id}">Prestar (${fmtCurto(c.taxa)})</button>`}</div>`;
  }).join('')}</div></details></div>`;
  return h;
}

function secaoCNH() {
  if (V.idade < 18) return '';
  const h = V.hab;
  let status = 'Sem CNH';
  if (h.susp) status = `🚫 Suspensa (${h.susp} ${h.susp === 1 ? 'ano' : 'anos'})`;
  else if (h.recicl) status = '⚠️ Precisa do curso de reciclagem';
  else if (h.A || h.B) status = '✅ Válida';
  const proc = h.matric ? `<p class="mini">🚦 Em andamento: CNH ${h.matric.cats.join(' + ')} · próxima etapa: prova ${h.matric.etapa === 'teorica' ? 'teórica' : 'prática'}</p>` : '';
  return `<h3>🪪 Carteira de motorista</h3><div class="card cnh">
    <div class="row-between"><span>Categorias</span><span><span class="tag ${h.A ? 'ok' : ''}">A ${h.A ? '✓' : '✗'}</span> <span class="tag ${h.B ? 'ok' : ''}">B ${h.B ? '✓' : '✗'}</span></span></div>
    <div class="row-between"><span>Situação</span><b>${status}</b></div>
    ${h.A || h.B ? `<div class="stat"><span>Pontos</span>${barra(100 - h.pontos * 5)}<b>${h.pontos}/20</b></div>` : ''}
    ${proc}
    ${!(h.A && h.B) || h.recicl ? '<button class="btn" data-a="autoescola">🚦 Ir à autoescola</button>' : ''}
  </div>`;
}

function secaoInvest() {
  if (V.idade < 18) return '';
  const grupos = [...new Set(ATIVOS.map((a) => a.grupo))];
  const h = V.mercado.humor;
  let out = `<h3>💹 Investimentos</h3><div class="card invest-resumo"><div class="row-between"><span>Total investido</span><b>${fmt(totalInvest())}</b></div>
    ${V.idade > 18 ? `<div class="mini">${humorTexto(h)} no mercado no último ano.</div>` : ''}</div>`;
  for (const g of grupos) {
    out += `<div class="invest-grupo mini">${g}</div><div class="list">${ATIVOS.filter((a) => a.grupo === g).map((a) => {
      const v = V.carteira[a.id] || 0, r = V.mercado.ret[a.id];
      const varTxt = r === undefined ? '' : ` · <span class="${r >= 0 ? 'up' : 'down'}">${r >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(r * 100))}%</span>`;
      const extra = a.div ? ` · paga ${(a.div * 100).toFixed(1).replace('.', ',')}%/ano` : a.fixo !== undefined ? ` · ~${Math.round(a.fixo * 100)}%/ano` : '';
      return `<div class="item ativo"><div><b>${a.icone} ${a.nome}</b><div class="mini">${v ? `você tem ${fmt(v)}` : 'nada aplicado'}${extra}${varTxt}</div></div>
        <button class="btn small" data-inv="${a.id}">${v ? 'Negociar' : 'Comprar'}</button></div>`;
    }).join('')}</div>`;
  }
  return out;
}

function secaoNegocios() {
  if (V.idade < 18) return '';
  let h = '<h3>🏪 Negócio próprio</h3>';
  if (V.empresas.length) h += `<div class="list">${V.empresas.map((e) => {
    const n = negocioPorId(e.tipo);
    return `<button class="item empresa" data-emp="${e.uid}"><div class="grow"><b>${n.icone} ${esc(e.nome)}</b>
      <div class="mini">${DEDICACAO[e.dedic].nome} · ${e.filiais} ${e.filiais === 1 ? 'unidade' : 'unidades'} · caixa ${fmtCurto(e.caixa)}${e.ultimo ? ` · ${e.ultimo.lucro >= 0 ? 'lucro' : 'prejuízo'} ${fmtCurto(Math.abs(e.ultimo.lucro))}/ano` : ''}</div>
      ${barra(e.rep)}</div><span>›</span></button>`;
  }).join('')}</div>`;
  h += `<details class="abrir-negocio"><summary class="btn">➕ Abrir um negócio</summary><div class="list">${NEGOCIOS.map((n) => `<div class="item ${V.dinheiro < n.abertura ? 'off' : ''}">
    <div><b>${n.icone} ${n.nome}</b><div class="mini">${fmtCurto(n.abertura)} para abrir · fatura ~${fmtCurto(n.fat)}/ano · risco ${n.risco >= 0.2 ? 'alto' : n.risco >= 0.12 ? 'médio' : 'baixo'}${n.curso ? ` · ${cursoPorId(n.curso).nome} ajuda` : ''}</div></div>
    ${V.dinheiro >= n.abertura ? `<button class="btn small" data-abrirneg="${n.id}">Abrir</button>` : ''}</div>`).join('')}</div></details>`;
  return h;
}

function secaoConquistas() {
  if (typeof CONQUISTAS === 'undefined') return '';
  const n = CONQUISTAS.filter((c) => S.conquistas[c.id]).length;
  return `<h3>🏆 Conquistas (${n}/${CONQUISTAS.length})</h3><div class="list">${CONQUISTAS.map((c) => {
    const g = S.conquistas[c.id];
    return `<div class="item conquista ${g ? '' : 'off'}"><div><b>${g ? c.icone : '🔒'} ${c.nome}</b>
      <div class="mini">${c.desc}${g ? ` · ${esc(g.nome)}, ${g.ano}` : ''}</div></div></div>`;
  }).join('')}</div>`;
}

// a tela de Bens em partes: modulos/investir-ui.js monta as sub-abas de Finanças com elas
function partesBens() {
  const maior = V.idade >= 18;
  const p = {};
  p.resumo = `<div class="card resumo">
    <div class="saldo"><span class="mini">Saldo</span><b class="${V.dinheiro < 0 ? 'neg' : ''}">${fmt(V.dinheiro)}</b></div>
    <div class="resumo-grid"><div><span class="mini">Patrimônio</span><b>${fmtCurto(patrimonio())}</b></div>
      <div><span class="mini">Bens</span><b>${V.bens.length}</b></div></div></div>`;
  p.balanco = globalThis.BALANCO ? BALANCO.cartao() : '';   // balanço financeiro do ano
  let h = '<h3>🏠 Moradia</h3><div class="card moradia">';
  if (imoveis().some((b) => b.moro)) h += `<p>Você mora no seu imóvel: ${esc(imoveis().find((b) => b.moro).nome)}.</p>`;
  else if (V.moraComPais) h += `<p>Você mora com ${pais().length ? 'seus pais' : 'a família'}.</p>${maior ? '<button class="btn" data-a="sair">🧳 Sair de casa (aluguel R$ 18 mil/ano)</button>' : ''}`;
  else h += `<p>Você mora de aluguel.</p>${pais().length ? '<button class="btn" data-a="voltarCasa">Voltar a morar com os pais</button>' : ''}`;
  p.moradia = h + '</div>';
  p.bens = '';
  if (V.bens.length) {
    p.bens = `<h3>📦 Seus bens</h3><div class="list">${V.bens.map((b, i) => {
      const d = b.tipo === 'veiculo' ? VEICULOS.find((x) => x.id === b.id) : imovelInfo(b.id);
      const situ = b.tipo === 'imovel' ? (b.moro ? ' · 🏡 você mora aqui' : b.alugado ? ' · 🔑 alugado' : ' · vazio') : '';
      const botoes = b.tipo === 'veiculo' ? `<button class="btn small" data-trocar="${i}">Trocar</button>`
        : b.moro ? '' : `${d.com ? '' : `<button class="btn small" data-morar="${i}">Morar</button>`}<button class="btn small" data-alugar="${i}">${b.alugado ? 'Desocupar' : 'Alugar'}</button>`;
      return `<div class="item bem"><div><b>${d.icone} ${d.nome}</b><div class="mini">Vale ${fmt(valorBem(b))}${b.tipo === 'veiculo' ? ` · ${b.anos} ${b.anos === 1 ? 'ano' : 'anos'} de uso` : situ}</div></div>
        <span class="row">${botoes}<button class="btn small" data-vender="${i}">Vender</button></span></div>`;
    }).join('')}</div>`;
  }
  p.invest = secaoInvest();
  p.cnh = secaoCNH();
  const loja = (titulo, lista, tipo) => {
    const podeComprar = lista.filter((x) => maior && V.dinheiro >= x.preco).length;
    return `<details class="secao"><summary><h3>${titulo}</h3><span class="mini">${maior ? `${podeComprar} ao seu alcance` : 'a partir dos 18'}</span></summary><div class="list">${lista.map((x) => `<div class="item ${!maior || V.dinheiro < x.preco ? 'off' : ''}">
    <div><b>${x.icone} ${x.nome}</b><div class="mini">${fmt(x.preco)}${tipo === 'veiculo' ? ` · CNH ${x.cat || 'B'} · manutenção 4%/ano` : ' · IPTU 0,8%/ano, valoriza'}</div></div>
    ${maior && V.dinheiro >= x.preco ? `<button class="btn small" data-comprar="${tipo}:${x.id}">Comprar</button>` : ''}</div>`).join('')}</div></details>`;
  };
  p.lojaVeiculos = loja('🚗 Veículos', VEICULOS, 'veiculo');
  p.lojaImoveis = loja('🏡 Imóveis', IMOVEIS, 'imovel');
  p.lojaComerciais = loja('🏬 Imóveis comerciais', IMOVEIS_COM, 'imovel');
  p.menor = maior ? '' : '<p class="muted center">Você poderá comprar coisas quando fizer 18 anos.</p>';
  return p;
}

function telaBens() {
  // ordem: resumo, moradia, seus bens, investimentos, CNH e por último as lojas (recolhíveis)
  const p = partesBens();
  return `<section class="bens">${p.resumo}${p.balanco}${p.moradia}${p.bens}${p.invest}${p.cnh}${p.menor}<h3 class="grupo">🛒 Comprar</h3>${p.lojaVeiculos}${p.lojaImoveis}${p.lojaComerciais}</section>`;
}

function comprar(chave) {
  const [tipo, id] = chave.split(':');
  const x = tipo === 'veiculo' ? VEICULOS.find((i) => i.id === id) : imovelInfo(id);
  const semCat = tipo === 'veiculo' && !podeDirigir(x.cat || 'B');
  modal({ titulo: `${x.icone} ${x.nome}`, texto: `Comprar por ${fmt(x.preco)}?${semCat ? ` ⚠️ Você não tem CNH categoria ${x.cat || 'B'} válida: dirigir sem ela dá multa gravíssima e apreensão.` : ''}`, opcoes: [
    { t: 'Comprar', f: () => {
      if (V.dinheiro < x.preco) return 'Dinheiro insuficiente.';
      din(-x.preco);
      let extra = '';
      if (tipo === 'veiculo') V.bens.push({ tipo, id, nome: x.nome, compra: x.preco, anos: 0 });
      else {
        const moro = !x.com && !imoveis().some((b) => b.moro);
        V.bens.push({ tipo, id, nome: x.nome, valor: x.preco, moro, alugado: !moro });
        if (moro) { V.moraComPais = false; extra = ' Você se mudou para lá.'; } else extra = ' Ele já foi colocado para alugar.';
      }
      mod({ feliz: R(4, 10) });
      return `${x.icone} Compra feita: ${x.nome}!${extra}`;
    } },
    { t: 'Cancelar', f: () => '' }] });
}

function vender(i) {
  const b = V.bens[i];
  const valor = Math.round(valorBem(b) * (b.tipo === 'veiculo' ? 0.9 : 0.95));
  modal({ titulo: `Vender ${b.nome.toLowerCase()}?`, texto: `Você recebe ${fmt(valor)}.`, opcoes: [
    { t: 'Vender', ruim: true, f: () => { const k = V.bens.indexOf(b); if (k < 0) return ''; V.bens.splice(k, 1); din(valor); if (b.moro) V.moraComPais = false; return `Você vendeu ${b.nome.toLowerCase()} por ${fmt(valor)}.`; } },
    { t: 'Cancelar', f: () => '' }] });
}

// ---------- Atividades
function telaFazer() {
  const lista = ATIVIDADES.filter((a) => !a.cond || a.cond());
  // menu em lista: ícone, título + subtítulo e seta; as liberadas vêm primeiro
  const ord = [...lista.filter((a) => V.idade >= a.min), ...lista.filter((a) => V.idade < a.min)];
  return `<section><h3>🎯 Atividades</h3><div class="list menu">${ord.map((a) => {
    const off = V.idade < a.min;
    const custo = V.idade < 18 && a.id === 'medico' ? 0 : a.custo;
    return `<button class="item linha ${off ? 'off' : ''}" ${off ? 'disabled' : `data-at="${a.id}"`}>
      <span class="ic">${a.icone}</span><span class="grow"><b>${a.nome}</b><span class="mini">${off ? `a partir de ${a.min} anos` : `${a.desc}${custo ? ' · ' + fmtCurto(custo) : ''}`}</span></span><span class="chev" aria-hidden="true">›</span></button>`;
  }).join('')}</div>
  ${V.doencas.length ? `<div class="card bad-soft"><b>🩺 Saúde:</b> ${V.doencas.map((d) => DOENCAS.find((x) => x.id === d).nome).join(', ')}</div>` : ''}
  </section>`;
}

// ---------- Morte
function telaMorte() {
  const filhos = V.pessoas.filter((p) => p.vivo && p.tipo === 'filho');
  return `<section class="morte">
    <div class="lapide"><div class="cruz">🕊️</div><div class="rip">Aqui descansa</div><h2>${esc(nomeCompleto(V))}</h2>
      <p class="datas">${V.anoNasc} – ${anoAtual()}</p><p class="muted">Viveu ${V.idade} anos · ${esc(V.causa)}</p><p class="frase">${esc(fraseKarma(V.karma))}</p></div>
    <div class="card">
      <div class="row-between"><span>Cidade</span><b>${esc(V.cidade)}</b></div>
      <div class="row-between"><span>Ocupação</span><b>${esc(S.cemiterio[0] ? S.cemiterio[0].cargo : '—')}</b></div>
      <div class="row-between"><span>Patrimônio</span><b>${fmt(patrimonio())}</b></div>
      <div class="row-between"><span>Filhos</span><b>${V.pessoas.filter((p) => p.tipo === 'filho').length}</b></div>
      <div class="row-between"><span>Geração</span><b>${V.geracao || 1}ª</b></div>
    </div>
    ${filhos.length ? cartaoHeranca(filhos) : ''}
    ${filhos.length ? `<h3>Continuar a família</h3><div class="list">${filhos.map((f) => `<button class="item pessoa" data-herdeiro="${f.id}">
      <div class="av">${avatarPessoa(f)}</div><div class="grow"><b>${esc(f.nome)}</b><div class="mini">${rotulo(f)} · ${f.idade} anos</div></div><span>›</span></button>`).join('')}</div>` : ''}
    <button class="btn primary big" data-a="novaVida">🌱 Começar uma nova vida</button>
    <button class="btn" data-a="verDiario">📖 Ver o diário desta vida</button>
  </section>`;
}

// Q2: de onde vem a herança de cada filho (testamento.js dá a prévia detalhada, se existir)
function cartaoHeranca(filhos) {
  const pv = globalThis.TESTAMENTO && TESTAMENTO.previa ? TESTAMENTO.previa() : null;
  if (pv) {
    const linhas = [['Patrimônio (fora empresas)', fmt(pv.bruto)], ['Imposto sobre herança', '-' + fmt(pv.imposto)], ['Custos de inventário', '-' + fmt(pv.custoInventario)]]
      .concat(pv.porHerdeiro.map((h) => [h.nome, fmt(h.valor)]));
    return `<div class="card"><h3>🕊️ A herança</h3>${linhas.map(([a, b]) => `<div class="row-between"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}${pv.nota ? `<p class="mini">${esc(pv.nota)}</p>` : ''}</div>`;
  }
  const d = divisaoPadrao(filhos, null);
  return `<div class="card"><h3>🕊️ A herança</h3><div class="row-between"><span>Patrimônio (fora empresas)</span><b>${fmt(d.bruto)}</b></div>
    <div class="row-between"><span>Custos e impostos de inventário (15%)</span><b>-${fmt(d.custo)}</b></div>
    <div class="row-between"><span>Para cada filho (${d.n})</span><b>${fmt(d.valor)}</b></div><p class="mini">As empresas vão inteiras para quem continuar a família.</p></div>`;
}

// ---------- Ajustes
function telaAjustes() {
  const st = S.settings;
  return `<section>
    <h3>🎨 Aparência</h3><div class="card">
      <div class="seg">${Object.entries(THEMES).map(([id, n]) => `<button data-theme-opt="${id}" class="${st.theme === id ? 'sel' : ''}">${n}</button>`).join('')}</div>
      <div class="seg">${[['dark', '🌙 Escuro'], ['light', '☀️ Claro']].map(([id, n]) => `<button data-mode-opt="${id}" class="${st.mode === id ? 'sel' : ''}">${n}</button>`).join('')}</div>
    </div>
    <h3>💾 Progresso</h3><div class="card">
      <button class="btn" data-a="exportar">⬇️ Exportar save</button>
      <label class="btn file">⬆️ Importar save<input type="file" id="importar" accept="application/json" hidden></label>
      ${V && !V.morto ? '<button class="btn danger" data-a="desistir">Começar outra vida (esta vida é perdida)</button>' : ''}
    </div>
    ${secaoConquistas()}
    ${S.cemiterio.length ? `<h3>🪦 Cemitério</h3><div class="list">${S.cemiterio.map((c) => `<div class="item"><div><b>${esc(c.nome)}</b>
      <div class="mini">${c.nasc}–${c.morte} · ${c.idade} anos · ${esc(c.cargo)} · ${fmtCurto(c.patrimonio)}${c.geracao > 1 ? ` · ${c.geracao}ª geração` : ''}</div></div></div>`).join('')}</div>` : ''}
    <p class="muted center">Outra Vida · tudo fica salvo só neste aparelho.</p>
    <button class="btn" data-a="fecharAjustes">‹ Voltar</button>
  </section>`;
}

// ---------- eventos da interface
let abaAntes = 'vida';
function ligar() {
  hook('ligar');
  $$('[data-sub]').forEach((b) => (b.onclick = () => { const [g, id] = b.dataset.sub.split(':'); SUB[g] = id; render(); }));
  $$('[data-a]').forEach((b) => (b.onclick = () => clique(b.dataset.a)));
  $$('[data-vest]').forEach((b) => (b.onclick = () => vestibular(b.dataset.vest)));
  $$('[data-vaga]').forEach((b) => (b.onclick = () => {
    if (V.trab) modal({ titulo: 'Trocar de emprego?', texto: `Se for contratado(a), você deixa o cargo de ${V.trab.cargo}.`, opcoes: [{ t: 'Candidatar', f: () => (candidatar(b.dataset.vaga), '') }, { t: 'Cancelar', f: () => '' }] });
    else candidatar(b.dataset.vaga);
  }));
  $$('[data-p]').forEach((b) => (b.onclick = () => abrirPessoa(+b.dataset.p)));
  $$('[data-at]').forEach((b) => (b.onclick = () => fazerAtividade(b.dataset.at)));
  $$('[data-comprar]').forEach((b) => (b.onclick = () => comprar(b.dataset.comprar)));
  $$('[data-vender]').forEach((b) => (b.onclick = () => vender(+b.dataset.vender)));
  $$('[data-herdeiro]').forEach((b) => (b.onclick = () => continuarComo(+b.dataset.herdeiro)));
  $$('[data-inv]').forEach((b) => (b.onclick = () => abrirInvest(b.dataset.inv)));
  $$('[data-conc]').forEach((b) => (b.onclick = () => prestarConcurso(b.dataset.conc)));
  $$('[data-pos]').forEach((b) => (b.onclick = () => matricularPos(b.dataset.pos)));
  $$('[data-trocar]').forEach((b) => (b.onclick = () => trocarCarro(+b.dataset.trocar)));
  $$('[data-morar]').forEach((b) => (b.onclick = () => morarEm(+b.dataset.morar)));
  $$('[data-alugar]').forEach((b) => (b.onclick = () => alternarAluguel(+b.dataset.alugar)));
  $$('[data-emp]').forEach((b) => (b.onclick = () => abrirEmpresa(+b.dataset.emp)));
  $$('[data-abrirneg]').forEach((b) => (b.onclick = () => abrirNegocio(b.dataset.abrirneg)));
  $$('[data-theme-opt]').forEach((b) => (b.onclick = () => { S.settings.theme = b.dataset.themeOpt; save(); render(); }));
  $$('[data-mode-opt]').forEach((b) => (b.onclick = () => { S.settings.mode = b.dataset.modeOpt; save(); render(); }));
  const imp = $('#importar');
  if (imp) imp.onchange = async () => {
    try {
      const d = JSON.parse(await imp.files[0].text());
      if (!d || typeof d !== 'object' || !('cemiterio' in d)) throw 0;
      S = Object.assign(novoEstado(), d); V = S.vida; migrar(); save(); tab = 'vida'; render(); toast('Save importado!');
    } catch (_) { toast('Arquivo inválido.'); }
  };
}

function clique(a) {
  switch (a) {
    case 'sair': acao(() => { V.moraComPais = false; mod({ feliz: 6 }); return '🧳 Você saiu da casa dos seus pais e foi morar de aluguel.'; }); break;
    case 'voltarCasa': acao(() => { imoveis().forEach((b) => (b.moro = false)); V.moraComPais = true; mod({ feliz: -4 }); return 'Você voltou a morar com seus pais.'; }); break;
    case 'novaVida': tab = 'nova'; render(); break;
    case 'verDiario': tab = 'vida'; $('.tabbar').classList.add('hidden'); { const v = $('#view'); v.innerHTML = telaVida() + '<section><button class="btn" id="volMorte">‹ Voltar</button></section>'; $('#volMorte').onclick = () => { tab = 'morte'; render(); }; const lg = $('#log'); lg.scrollTop = lg.scrollHeight; } break;
    case 'exportar': {
      const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
      const u = URL.createObjectURL(blob), el = document.createElement('a');
      el.href = u; el.download = `outra-vida-${new Date().toISOString().slice(0, 10)}.json`; el.click();
      setTimeout(() => URL.revokeObjectURL(u), 1000);
      break;
    }
    case 'desistir': modal({ titulo: 'Começar outra vida?', texto: 'A vida atual será perdida para sempre.', opcoes: [
      { t: 'Sim, começar de novo', ruim: true, f: () => { V = null; S.vida = null; tab = 'nova'; return ''; } }, { t: 'Cancelar', f: () => '' }] }); break;
    case 'fecharAjustes': tab = V && V.morto ? 'morte' : abaAntes; render(); break;
    default: acaoCarreira(a);
  }
}

// ---------- tema
function applyTheme() {
  const r = document.documentElement;
  r.dataset.theme = THEMES[S.settings.theme] ? S.settings.theme : 'petroleo';
  r.dataset.mode = S.settings.mode === 'light' ? 'light' : 'dark';
  const bg = getComputedStyle(r).getPropertyValue('--topbar-bg').trim();
  const meta = $('meta[name="theme-color"]'); if (meta && bg) meta.content = bg;
  const mb = $('#modeBtn'); if (mb) mb.textContent = S.settings.mode === 'light' ? '🌙' : '☀️';
}

// =====================================================================
//  INTERFACE: HUD do topo, tempo passando, sub-abas e anéis
//  (só exibição; não muda regras do jogo)
// =====================================================================
// Renda líquida aproximada por mês, para mostrar no HUD
function rendaMensal() {
  let ano = 0;
  if (V.trab && V.trab.salario) ano += V.trab.salario * 0.85;
  if (V.aposentado && V.pensao) ano += V.pensao;
  for (const b of imoveis()) if (b.alugado && !b.moro) ano += b.valor * ((imovelInfo(b.id) || {}).com ? 0.08 : 0.06);
  for (const e of V.empresas || []) if (e.ultimo) ano += e.ultimo.lucro;
  // módulos podem somar renda própria (ex.: salário de mandato) com rendaAnual()
  for (const m of MODULOS) if (typeof m.rendaAnual === 'function') ano += +m.rendaAnual() || 0;
  return Math.round(ano / 12);
}

function hud() {
  if (!V) return;
  const dEl = $('#hDin');
  dEl.textContent = fmtCurto(V.dinheiro);
  dEl.classList.toggle('neg', V.dinheiro < 0);
  const r = rendaMensal();
  $('#hRenda').textContent = r ? `${r > 0 ? '↗ +' : '↘ '}${fmtCurto(r)}/mês` : 'sem renda';
  $('#hRenda').classList.toggle('neg', r < 0);
  $('#hData').textContent = String(anoAtual());
  $('#hIdade').textContent = `${V.idade} ${V.idade === 1 ? 'ano' : 'anos'}`;
  const ant = V.stAntes || {};
  $('#hChips').innerHTML = STATS.map((s) => {
    const v = V.st[s.id], d = ant[s.id] === undefined ? 0 : v - ant[s.id];
    return `<span class="chip st-${s.id}${v < 30 ? ' baixo' : ''}" title="${s.nome}: ${v}%"><i>${s.icone}</i><span class="chip-bar"><span style="width:${clamp(v)}%"></span></span><b>${v}</b>${d ? `<small class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</small>` : ''}</span>`;
  }).join('');
}

// ---------- o tempo passando sozinho: o controle fica em modulos/tempo.js (usa AUTO e autoPara)
const AUTO = { on: false, vel: 1, t: 0 };
function autoPara() { AUTO.on = false; clearInterval(AUTO.t); AUTO.t = 0; }

// ---------- sub-abas (pílulas) dentro de Carreira e Pessoas
const SUB = { carreira: null, pessoas: null };
function pilulas(grupo, itens, atual, extra = '') {
  if (itens.length < 2 && !extra) return '';
  return `<div class="sub-abas" role="tablist">${itens.map(([id, nome]) => `<button class="pilula${id === atual ? ' sel' : ''}" role="tab" aria-selected="${id === atual}" data-sub="${grupo}:${id}">${pilulaRotulo(nome)}</button>`).join('')}${extra}</div>`;
}
// "💼 Trabalho" -> ícone em cima, texto embaixo (cabe 4 abas em 360px)
function pilulaRotulo(nome) {
  const i = nome.indexOf(' ');
  return i > 0 ? `<i>${nome.slice(0, i)}</i><span>${nome.slice(i + 1)}</span>` : `<span>${nome}</span>`;
}

// ---------- anel circular (SVG) para indicadores 0..100
function anel(v, rotulo, miolo = '') {
  const r = 30, c = 2 * Math.PI * r, f = clamp(v) / 100;
  const cls = v >= 60 ? 'ok' : v >= 30 ? 'warn' : 'bad';
  return `<div class="anel ${cls}"><svg viewBox="0 0 72 72" aria-hidden="true"><circle class="trilho" cx="36" cy="36" r="${r}"/><circle class="arco" cx="36" cy="36" r="${r}" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 36 36)"/></svg>
    <div class="anel-miolo">${miolo || `<b>${clamp(v)}</b>`}</div><span class="mini">${rotulo}</span></div>`;
}

// ---------- início
$$('.tabbar [data-tab]').forEach((b) => (b.onclick = () => { if (modalAberto) return; tab = b.dataset.tab; render(); }));
$('#ageBtn').onclick = () => { if (tab !== 'vida') tab = 'vida'; envelhecer(); };
$('#cfgBtn').onclick = () => { if (modalAberto) return; if (tab !== 'ajustes') abaAntes = tab === 'morte' ? 'vida' : tab; tab = 'ajustes'; render(); };
if ($('#modeBtn')) $('#modeBtn').onclick = () => { S.settings.mode = S.settings.mode === 'light' ? 'dark' : 'light'; save(); applyTheme(); };
hook('init');
if (V && V.morto) tab = 'morte';
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
