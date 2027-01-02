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
// rosto desenhado (avatar.js) com o emoji de sempre como reserva. x: V, uma pessoa de V.pessoas
// ou qualquer { nome, sobrenome, sexo, idade } (chefe, colega): ganha um visual fixo pelo nome.
function rosto(x, tam = 48) {
  const A = globalThis.AVATAR;
  if (x && A && typeof A.svg === 'function') {
    try {
      let alvo = x;
      if (x !== V && !(typeof x.tipo === 'string' && 'id' in x) && !x.avatar && typeof A.gerar === 'function') {
        alvo = { avatar: A.gerar(`${x.nome || ''}|${x.sobrenome || ''}|${x.sexo || ''}`, x.sexo === 'F' ? 'F' : 'M'), idade: x.idade, sexo: x.sexo, nome: x.nome };
      }
      return `<span class="av-svg" aria-hidden="true">${A.svg(alvo, tam)}</span>`;
    } catch (e) { console.error('avatar', e); }
  }
  if (!x) return '🧑';
  if (x === V) return avatar(V.sexo, V.idade);
  return typeof x.tipo === 'string' ? avatarPessoa(x) : avatar(x.sexo, x.idade);
}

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
      <div class="row-between"><span>Valor da empresa</span><b>${fmt(valorEmpresa(e))}</b></div></div>${relatorioEmpresa(e.uid)}`,
    opcoes: op, classe: 'ficha-empresa' });
}

// ---------- ficha da empresa: relatório de 10 anos e mercado (empresa2.js; só apresentação)
function miniGrafico(tit, pts, cls) {
  if (!pts.length) return '';
  const W = 300, H = 80;
  const max = Math.max(0, ...pts.map((p) => p.v)), min = Math.min(0, ...pts.map((p) => p.v)), amp = max - min || 1;
  const y0 = (max / amp) * H, bw = W / Math.max(pts.length, 5);
  const barras = pts.map((p, i) => {
    const h = Math.max(1, (Math.abs(p.v) / amp) * H);
    return `<rect class="${p.v < 0 ? 'neg' : 'pos'}" x="${(i * bw + 3).toFixed(1)}" y="${(p.v >= 0 ? y0 - h : y0).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${h.toFixed(1)}"><title>${p.ano}: ${esc(fmtCurto(p.v))}</title></rect>`;
  }).join('');
  const ult = pts[pts.length - 1];
  const desc = `${tit} de ${pts[0].ano} a ${ult.ano}: de ${fmtCurto(pts[0].v)} a ${fmtCurto(ult.v)}; maior ${fmtCurto(max)}${min < 0 ? `, pior ${fmtCurto(min)}` : ''}.`;
  return `<figure class="mini-g ${cls}"><figcaption><span>${tit}</span><b class="${ult.v < 0 ? 'neg' : ''}">${ult.v < 0 ? '−' : ''}${esc(fmtCurto(Math.abs(ult.v)))} <small>em ${ult.ano}</small></b></figcaption>
    <div class="mg-area"><div class="mg-eixo" aria-hidden="true"><span>${esc(fmtCurto(max))}</span>${min < 0 ? `<span>${esc(fmtCurto(min))}</span>` : '<span>0</span>'}</div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(desc)}">${barras}<line class="zero" x1="0" x2="${W}" y1="${y0.toFixed(1)}" y2="${y0.toFixed(1)}"/></svg></div>
    <div class="mg-x" aria-hidden="true"><span>${pts[0].ano}</span><span>${ult.ano}</span></div></figure>`;
}
function relatorioEmpresa(uid) {
  const E2 = globalThis.EMPRESA2;
  if (!E2 || !E2.relatorio) return '';
  let r, conc, conselho;
  try { r = E2.relatorio(uid); conc = E2.concorrentes ? E2.concorrentes(uid) : r && r.concorrentes; conselho = E2.temConselho ? E2.temConselho(uid) : r && r.conselho && r.conselho.tem; } catch (e) { console.error('empresa2', e); return ''; }
  if (!r) return '';
  const anos = (r.anos || []).slice(-10);
  const selos = [conselho ? `<span class="e-selo">🏛️ Conselho${r.conselho && r.conselho.confianca != null ? ` · confiança ${r.conselho.confianca}%` : ''}</span>` : '',
    r.lider ? `<span class="e-selo ouro">👑 Líder do setor${r.liderAno ? ` desde ${r.liderAno}` : ''}</span>` : '',
    r.ceoProf ? `<span class="e-selo">👔 CEO: ${esc(r.ceoProf.nome)}</span>` : ''].filter(Boolean).join('');
  const graf = anos.length >= 2
    ? `<div class="mini-gs">${miniGrafico('Faturamento', anos.map((a) => ({ ano: a.ano, v: a.fat })), 'fat')}${miniGrafico('Lucro', anos.map((a) => ({ ano: a.ano, v: a.lucro })), 'lucro')}</div>`
    : '<p class="mini muted">O relatório anual começa a contar no fim do primeiro ano.</p>';
  const l = (conc || []).filter((c) => c.share > 0);
  let cor = 0;
  const mercado = l.length ? `<div class="mercado">
      <div class="seg-barra" role="img" aria-label="${esc(l.map((c) => `${c.voce ? 'Você, ' : ''}${c.nome}: ${Math.round(c.share * 100)}%`).join('; '))}">${l.map((c) => `<i class="${c.voce ? 'voce' : c.outros ? 'outros' : `c${cor++ % 4}`}" style="width:${(c.share * 100).toFixed(1)}%"></i>`).join('')}</div>
      <ul class="seg-leg">${(cor = 0, l.map((c) => `<li class="${c.voce ? 'voce' : ''}"><i class="${c.voce ? 'voce' : c.outros ? 'outros' : `c${cor++ % 4}`}" aria-hidden="true"></i><span>${c.pos ? `${c.pos}º ` : ''}${esc(c.nome)}${c.voce ? ' (você)' : ''}</span><b>${Math.round(c.share * 100)}%</b></li>`).join(''))}</ul></div>` : '';
  return `<div class="rel-empresa">${selos ? `<div class="e-selos">${selos}</div>` : ''}
    <h3 class="ov-h">📊 Relatório anual</h3>${graf}
    ${mercado ? `<h3 class="ov-h">🥧 Participação de mercado${r.posicao ? ` <span class="ov-h-n">${r.posicao}º lugar</span>` : ''}</h3>${mercado}` : ''}</div>`;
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
  // etiqueta de categoria e faixa de cor do assunto (sistema §4.10): vem da categoria do balanço (marcarCat)
  const cat = m.__cat !== undefined ? (m.__cat === '-' ? null : m.__cat) : catDoModal(m);
  const eti = etiquetaModal(cat);
  const decisao = temEscolha(m) && !m.html;
  const rotEti = eti ? `${decisao ? 'Decisão · ' : ''}${eti.rot}` : decisao ? 'Decisão' : '';
  const ops = m.opcoes || [{ t: 'OK' }];
  const opcao = (o, i) => {
    const ic = o.icone ? `<span class="o-ic" aria-hidden="true">${esc(o.icone)}</span>` : '';
    const txt = `${o.ruim ? '<span aria-hidden="true">⚠ </span>' : ''}${esc(o.t)}${o.desc ? `<small>${esc(o.desc)}</small>` : ''}`;
    return `<button class="btn opt ${o.ruim ? 'danger' : i === 0 ? 'primary' : ''}" data-o="${i}" ${o.off ? 'disabled' : ''}>${ic}${ic ? `<span class="o-t">${txt}</span>` : txt}</button>`;
  };
  const fechar = ops.findIndex((o) => o && o.fechar);
  box.innerHTML = `<div class="sheet${centro ? ' evento' : ''}${classe}" role="dialog" aria-modal="true" aria-labelledby="mTit" data-sec="${eti ? eti.sec : 'inicio'}"${eti ? '' : ' data-sem-cat="1"'}>
    ${centro ? '' : '<div class="alca" aria-hidden="true"></div>'}
    ${fechar >= 0 ? `<button class="s-x" data-o="${fechar}" aria-label="Fechar">✕</button>` : ''}
    ${em ? `<div class="ev-emoji" aria-hidden="true">${em[1]}</div>` : ''}
    ${rotEti && !m.capitulo ? `<div class="s-eti">${esc(rotEti)}</div>` : ''}
    ${m.capitulo ? `<p class="cap-sub mini">${esc(m.capitulo)}</p>` : ''}
    <h2 id="mTit">${esc(em ? tit.slice(em[0].length) : tit)}</h2>
    ${m.html ? m.html : `<p>${esc(m.texto || '')}</p>`}
    <div class="opts">${ops.map((o, i) => (i === fechar ? '' : opcao(o, i))).join('')}</div>
  </div>`;
  box.classList.remove('hidden');
  const prim = box.querySelector('.opts [data-o]:not([disabled])') || box.querySelector('[data-o]');
  if (prim && prim.focus) { try { prim.focus({ preventScroll: true }); } catch (_) { /* sem foco */ } }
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
// categoria do modal → etiqueta e cor do assunto (telas.md §13); sem categoria: sem etiqueta
const CAT_MODAL = {
  familia: ['Família', 'familia'], casal: ['Família', 'familia'], honra: ['Família', 'familia'], pensao: ['Família', 'familia'], partilha: ['Família', 'familia'],
  destino: ['Destino', 'inicio'], arcos: ['História', 'fazer'], historia: ['História', 'fazer'], eventos: null,
  salario: ['Carreira', 'carreira'], gestao: ['Carreira', 'carreira'], empresas: ['Carreira', 'carreira'], estudo: ['Carreira', 'carreira'], palco: ['Carreira', 'carreira'],
  atividades: ['Fazer', 'fazer'], habitos: ['Saúde', 'fazer'], aposta: ['Sorte', 'fazer'],
};
function etiquetaModal(cat) {
  if (!cat) return null;
  if (cat in CAT_MODAL) { const x = CAT_MODAL[cat]; return x ? { rot: x[0], sec: x[1] } : null; }
  return { rot: 'Dinheiro', sec: 'financas' };   // as outras categorias do balanço são de dinheiro
}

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
  // o rosto do perfil é o mesmo que a pessoa terá depois do match (avatar.js; só visual)
  const avMatch = globalThis.AVATAR && AVATAR.gerar ? (() => { try { return AVATAR.gerar(`app|${nome}|${idade}|${V.seq}`, sexo); } catch (_) { return null; } })() : null;
  modal({ titulo: '💞 App de namoro', html: `<div class="perfil"><div class="av">${avMatch ? rosto({ avatar: avMatch, nome, sexo, idade }, 56) : avatar(sexo, idade)}</div>
      <b>${esc(nome)}, ${idade}</b><div class="mini">✨ Aparência ${bel} · 🧠 Inteligência ${int}</div>
      <p>${esc(pick(['Ama trilhas e cachorro quente.', 'Viciado(a) em séries de suspense.', 'Procurando alguém pra dividir pizza.', 'Professor(a) nas horas vagas, dançarino(a) no fim de semana.', 'Fã de churrasco e música sertaneja.', 'Gosta de viajar e de café forte.']))}</p></div>`,
    opcoes: [
      { t: 'Dar match 💚', f: () => P(0.25 + V.st.beleza / 200 - (bel - 50) / 250) ? ((() => { const np = novaPessoa('parceiro', { nome, sexo, idade, rel: R(50, 75) }); if (avMatch && np) np.av = avMatch; })(), mod({ feliz: 8 }), `Deu match! Você e ${nome} começaram a namorar.`) : (mod({ feliz: -2 }), `${nome} não deu match com você.`) },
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
//  TELAS · sistema de cartões (docs/design/sistema.md e telas.md)
//  Só apresentação: nenhuma regra do jogo mudou aqui. As telas são
//  hero colorido (.ov-hero) + corpo (.ov-corpo) com cartões .ov-*.
//  Os ids internos das abas não mudam; as subtelas novas são 'diario'.
// =====================================================================
function barra(v, cls = '') {
  const c = cls || (v >= 60 ? 'ok' : v >= 30 ? 'warn' : 'bad');
  return `<div class="bar ${c}"><i style="width:${clamp(v)}%"></i></div>`;
}

// assunto (cor do hero) de cada aba, e qual botão da tabbar fica aceso nas subtelas
const SEC_DA_ABA = { vida: 'inicio', diario: 'inicio', nova: 'inicio', social: 'inicio', carreira: 'carreira', bens: 'financas',
  pessoas: 'familia', arvore: 'familia', perfil: 'familia', album: 'familia', fazer: 'fazer', deus: 'fazer', ajustes: 'ajustes', morte: 'memoria', lendas: 'memoria' };
const ABA_ACESA = { diario: 'vida', fazer: 'vida', ajustes: 'vida', deus: 'vida', social: 'vida', arvore: 'pessoas', perfil: 'pessoas', album: 'pessoas' };
// subtelas desenhadas por módulos: hero genérico com o "‹ Voltar" que o próprio módulo já escuta
const HERO_MOD = {
  arvore: { titulo: '🌳 Árvore da família', sub: 'Gerações que vieram antes e depois de você', voltar: 'data-fam-voltar' },
  perfil: { titulo: '🧬 Você', sub: 'Personalidade, hábitos e redes', voltar: 'data-pers="voltar"' },
  album: { titulo: '📸 Álbum da família', sub: 'Momentos guardados entre gerações', voltar: 'data-alb-voltar="1"' },
  social: { titulo: '🎁 Todo dia tem algo', voltar: 'data-pr="voltar"' },
  deus: { titulo: '✨ Modo Deus', sub: 'Esta vida não conta para recordes', voltar: 'data-dz-voltar' },
  lendas: { titulo: '🏛️ Mural de Lendas', voltar: 'data-ld-voltar' },
  bens: { titulo: '💰 Finanças', din: true },
};
// hook('secao', aba) que a própria tela já encaixou no lugar certo (não repete no fim)
const SECAO_PROPRIA = { carreira: ['sociedade', 'palco'], pessoas: ['familia', 'personalidade', 'album'] };
// sub-abas registradas por módulos: SUB_EXTRA.carreira.push({ id, nome: '🎤 Palco', html: () => '...', aviso })
const SUB_EXTRA = { carreira: [], pessoas: [] };
const MARCA_SECOES = '<!--secoes-->';

// ---------- peças do sistema (mesma marcação do OVUI de investir-ui.js)
const palavraRel = (r) => (r >= 80 ? 'ótima' : r >= 60 ? 'boa' : r >= 40 ? 'morna' : r >= 20 ? 'ruim' : 'péssima');
const anosTxt = (n) => `${n} ${n === 1 ? 'ano' : 'anos'}`;
const fg = (f, m) => (V && V.sexo === 'F' ? f : m);
// "💵 R$ 18,4 mil" no canto dos heros: o toque abre o dashboard (balanco-ui liga [data-bl="abrir"])
function dinMini() {
  if (!V || V.morto) return '';
  const d = V.dinheiro;
  return `<button class="h-din-mini${d < 0 ? ' neg' : ''}" data-bl="abrir" aria-label="Dinheiro: ${esc(fmt(d))}. Abrir o balanço">💵 ${d < 0 ? '−' : ''}${esc(fmtCurto(Math.abs(d)))}${d < 0 ? ' <small>⚠ no vermelho</small>' : ''}</button>`;
}
// hero da tela: { sec, rot, titulo, sub, av, voltar:{attr, rot}, dir, din, linha2, cls, selo }
function ovHero(o) {
  const v = o.voltar;
  const dir = o.dir ? `<div class="h-dir">${o.dir}</div>` : o.din ? `<div class="h-dir">${dinMini()}</div>` : '';
  return `<header class="ov-hero ${o.cls || ''}" data-sec="${o.sec || 'inicio'}">
    ${v ? `<button class="h-voltar" ${v.attr}>‹ ${esc(v.rot || 'Voltar')}</button>` : ''}
    ${o.rot ? `<span class="h-rot">${o.rot}</span>` : ''}
    <div class="h-topo">${o.av ? `<div class="h-av" aria-hidden="true">${o.av}</div>` : ''}
      <div class="h-quem"><h1>${o.titulo}${o.selo ? ` <span class="h-selo">${o.selo}</span>` : ''}</h1>${o.sub ? `<div class="h-sub">${o.sub}</div>` : ''}</div>${dir}</div>
    ${o.linha2 || ''}
  </header>`;
}
// barra de status do hero: role=meter, valor em texto e ⚠ abaixo de 30
function ovBarra(cls, rot, v, d = 0, extra = '') {
  const x = clamp(v);
  return `<div class="ov-barra ${cls}${x < 30 ? ' baixo' : ''}" role="meter" aria-valuenow="${x}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(rot.replace(/^\S+\s/, ''))}: ${x}%${d ? `, ${d > 0 ? 'subiu' : 'caiu'} ${Math.abs(d)}` : ''}">
    <div class="b-l"><span>${rot}</span><b>${x}%${d ? ` <small>${d > 0 ? '+' : '−'}${Math.abs(d)}</small>` : ''}</b>${extra}</div><div class="b-t"><i style="width:${x}%"></i></div></div>`;
}
// cartão de destaque: { eti, tit, txt, prog, sim:{attr,t}, nao:{attr,t}, alerta, id }
let ovSeq = 0;
function ovDestaque(d) {
  const id = d.id || `dq${++ovSeq}`;
  const bts = [d.sim ? `<button class="d-sim" ${d.sim.attr}>${d.sim.t}</button>` : '', d.nao ? `<button class="d-nao" ${d.nao.attr}>${d.nao.t}</button>` : ''].filter(Boolean);
  return `<section class="ov-destaque${d.alerta ? ' alerta' : ''}" aria-labelledby="${id}">
    ${d.eti ? `<div class="d-eti">${d.eti}</div>` : ''}<h2 id="${id}">${d.tit}</h2>${d.txt ? `<p>${d.txt}</p>` : ''}
    ${typeof d.prog === 'number' ? `<div class="d-prog"><span class="b-t" aria-hidden="true"><i style="width:${clamp(d.prog)}%"></i></span>${clamp(d.prog)}%</div>` : ''}
    ${d.extra || ''}
    ${bts.length ? `<div class="d-bts${bts.length === 1 ? ' um' : ''}">${bts.join('')}</div>` : ''}</section>`;
}
// cartão da grade: { ic, tit, sub, val, acao, selo, seloCls, seloRot, attrs, sec, bloq, cls }
function ovCartao(c) {
  const nome = [c.tit, c.sub && String(c.sub).replace(/<[^>]+>/g, ''), c.seloRot].filter(Boolean).join('. ');
  return `<button class="ov-cartao ${c.cls || ''}${c.bloq ? ' bloq' : ''}" ${c.sec ? `data-sec="${c.sec}"` : ''} ${c.bloq ? 'disabled' : c.attrs || ''} aria-label="${esc(nome)}">
    <span class="c-ic" aria-hidden="true">${c.ic}</span><span class="c-tit">${c.tit}</span>${c.sub ? `<span class="c-sub">${c.sub}</span>` : ''}
    ${c.val ? `<span class="c-val">${c.val}</span>` : ''}${c.acao ? `<span class="c-acao">${c.acao}</span>` : ''}
    ${c.selo ? `<span class="c-selo ${c.seloCls || ''}" aria-hidden="true">${c.selo}</span>` : ''}</button>`;
}
// selo de uso "1/2" (✓ quando bate o limite)
const seloUso = (k, max) => (max > 9 ? {} : usos(k) >= max ? { selo: `✓ ${usos(k)}/${max}`, seloCls: 'ok', seloRot: 'feito o máximo este ano' } : { selo: `${usos(k)}/${max}`, seloRot: `${usos(k)} de ${max} este ano` });
// linha de lista: { av, tit, sub, barra, barraCls, fim, bt:{attr,t,cls}, chev, attrs, off, tag }
function ovItem(i) {
  const tag = i.tag || (i.attrs ? 'button' : 'div');
  return `<${tag} class="ov-item item${i.off ? ' off' : ''} ${i.cls || ''}" ${i.attrs || ''}${tag === 'button' && i.off ? ' disabled' : ''}>
    ${i.av ? `<span class="i-av" aria-hidden="true">${i.av}</span>` : ''}
    <span class="i-c grow"><b>${i.tit}</b>${i.sub ? `<span class="i-s">${i.sub}</span>` : ''}${typeof i.barra === 'number' ? `<span class="i-bar ${i.barraCls || (i.barra >= 60 ? '' : i.barra >= 30 ? 'warn' : 'bad')}" aria-hidden="true"><i style="width:${clamp(i.barra)}%"></i></span>` : ''}</span>
    ${i.fim ? `<span class="i-fim">${i.fim}</span>` : ''}${i.bt ? `<button class="i-bt ${i.bt.cls || ''}" ${i.bt.attr}>${i.bt.t}</button>` : ''}${i.chev ? '<span class="chev" aria-hidden="true">›</span>' : ''}</${tag}>`;
}
const ovH = (t, extra = '') => `<h3 class="ov-h">${t}${extra}</h3>`;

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

// ---------- a casca: hero + corpo, tabbar de 5 e a cor do assunto
let ultimaAba = null;
function render() {
  applyTheme();
  const view = $('#view'), nav = $('.tabbar');
  const semVida = (!V && tab !== 'lendas') || tab === 'nova';   // o Mural de Lendas abre mesmo sem vida
  if (semVida) tab = 'nova';
  if (!semVida && V && V.morto && !['ajustes', 'lendas', 'diario'].includes(tab)) tab = 'morte';
  if (AUTO.on && (tab !== 'vida' || !V || V.morto)) autoPara();
  const sec = SEC_DA_ABA[tab] || 'inicio';
  if (document.body && document.body.dataset) document.body.dataset.sec = sec;
  corDoTopo();
  if (nav) nav.classList.toggle('hidden', semVida || !V || V.morto);
  const acesa = ABA_ACESA[tab] || tab;
  $$('.tabbar [data-tab]').forEach((b) => {
    const on = b.dataset.tab === acesa;
    b.classList.toggle('sel', on); b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else if (b.removeAttribute) b.removeAttribute('aria-current');
  });
  const age = $('#ageBtn');
  if (age && V) age.setAttribute('aria-label', `Envelhecer um ano (você tem ${anosTxt(V.idade)})`);
  if (semVida) { autoPara(); view.innerHTML = telaNova(); ligarNova(); trocouAba(view); return; }
  if (V) hud();
  const telas = Object.assign({ vida: telaVida, diario: telaDiario, carreira: telaCarreira, pessoas: telaPessoas, bens: telaBens, fazer: telaFazer, ajustes: telaAjustes, morte: telaMorte }, ...MODULOS.map((m) => m.telas || {}));
  const html = (telas[tab] || telaVida)();
  const secoes = tab === 'vida' || tab === 'diario' || !V ? '' : secoesDe(tab);
  view.innerHTML = montarTela(html, secoes);
  ligar();
  trocouAba(view);
}
// módulos de 'secao' que a tela ainda não encaixou
function secoesDe(aba) {
  const fora = SECAO_PROPRIA[aba] || [];
  return MODULOS.filter((m) => typeof m.secao === 'function' && !fora.includes(m.id)).map((m) => m.secao(aba)).filter((x) => typeof x === 'string').join('');
}
// as telas do app já vêm com hero e marcam onde entram as seções dos módulos;
// telas de módulos sem hero ganham um hero genérico da cor do assunto
function montarTela(html, secoes) {
  if (html.includes(MARCA_SECOES)) return html.replace(MARCA_SECOES, secoes);
  if (/class="ov-hero/.test(html)) return html + (secoes ? `<div class="ov-corpo ov-secoes">${secoes}</div>` : '');
  const preso = /class="soc-prisao/.test(html);
  const h = preso ? { titulo: '🔒 Presídio', sub: 'O tempo aqui passa devagar', sec: 'memoria' } : HERO_MOD[tab] || { titulo: 'Outra Vida' };
  return ovHero({ sec: h.sec || SEC_DA_ABA[tab] || 'inicio', titulo: h.titulo, sub: h.sub, din: h.din || preso, voltar: h.voltar ? { attr: h.voltar } : null, cls: 'generico' })
    + `<div class="ov-corpo ov-mod ov-mod-${esc(tab)}">${html}${secoes}</div>`;
}
function trocouAba(view) {
  if (ultimaAba !== tab) { view.scrollTop = 0; ultimaAba = tab; }
}
// barra de status do celular combina com o hero
function corDoTopo() {
  const meta = $('meta[name="theme-color"]');
  if (!meta || !document.body) return;
  const c = getComputedStyle(document.body).getPropertyValue('--hero-bg').trim();
  if (c) meta.content = c;
}

// ---------- Nova vida (sem tabbar; mantém #nascer, #aleatoria, #nCid, #nNome, #nSob e #sexo [data-s])
function telaNova() {
  const sexo = P(0.5) ? 'M' : 'F';
  const n = S.cemiterio.length;
  return `<header class="ov-hero nova-hero" data-sec="inicio">
      <img class="logo" src="icons/icon.svg" alt="" width="72" height="72">
      <h1>Outra Vida</h1>
      <div class="h-sub">Cada toque é um ano. Escolha bem: você só vive uma vez... por vez.</div>
    </header>
    <section class="nova ov-corpo">
    ${hookHtml('topoNova')}
    <div class="card ov-card nova-form">
      <h2 class="ov-card-t">Quem você vai ser?</h2>
      <div class="escolhas" id="sexo" role="radiogroup" aria-label="Sexo">
        <button data-s="M" class="escolha ${sexo === 'M' ? 'sel' : ''}" role="radio" aria-checked="${sexo === 'M'}"><span class="e-ic" aria-hidden="true">👦</span><b>Menino</b></button>
        <button data-s="F" class="escolha ${sexo === 'F' ? 'sel' : ''}" role="radio" aria-checked="${sexo === 'F'}"><span class="e-ic" aria-hidden="true">👧</span><b>Menina</b></button>
      </div>
      <label for="nNome">Nome</label>
      <div class="campo"><input id="nNome" maxlength="20" autocomplete="off" value="${esc(nomeAleatorio(sexo))}"><button class="dado" id="dNome" aria-label="Sortear nome">🎲</button></div>
      <label for="nSob">Sobrenome</label>
      <div class="campo"><input id="nSob" maxlength="20" autocomplete="off" value="${esc(pick(SOBRENOMES))}"><button class="dado" id="dSob" aria-label="Sortear sobrenome">🎲</button></div>
      <label for="nCid">Cidade</label>
      <select id="nCid">${CIDADES.map((c) => `<option>${esc(c)}</option>`).join('')}</select>
      ${editorNova()}
    </div>
    ${n ? `<p class="muted center mini">${n} ${n === 1 ? 'vida vivida' : 'vidas vividas'} neste aparelho.</p>` : ''}
    ${V && !V.morto ? '<button class="ov-bt" id="voltar">‹ Voltar para a vida atual</button>' : ''}
    <div class="rodape-fixo">
      <button class="ov-bt" id="aleatoria">🎲 Aleatória</button>
      <button class="ov-bt pri" id="nascer">Nascer 👶</button>
    </div>
  </section>`;
}
function ligarNova() {
  let sexo = $('#sexo .sel').dataset.s;
  $('#nCid').value = pick(CIDADES);
  $$('#sexo button').forEach((b) => (b.onclick = () => {
    sexo = b.dataset.s; $$('#sexo button').forEach((x) => { x.classList.toggle('sel', x === b); x.setAttribute('aria-checked', String(x === b)); });
    $('#nNome').value = nomeAleatorio(sexo);
    ed.sexo();
  }));
  $('#dNome').onclick = () => ($('#nNome').value = nomeAleatorio(sexo));
  $('#dSob').onclick = () => ($('#nSob').value = pick(SOBRENOMES));
  const ed = ligarEditorNova(() => sexo);
  $('#nascer').onclick = () => nascer({ nome: $('#nNome').value.trim() || nomeAleatorio(sexo), sobrenome: $('#nSob').value.trim() || pick(SOBRENOMES), sexo, cidade: $('#nCid').value, origem: globalThis.ORIGENS ? ORIGENS.escolhida : 'comum', ...ed.escolhas() });
  $('#aleatoria').onclick = () => { const s = P(0.5) ? 'M' : 'F'; nascer({ nome: nomeAleatorio(s), sobrenome: pick(SOBRENOMES), sexo: s, cidade: pick(CIDADES), origem: globalThis.ORIGENS ? ORIGENS.escolhida : 'comum' }); };
  if ($('#voltar')) $('#voltar').onclick = () => { tab = 'vida'; render(); };
}

// ---------- Nova vida: visual (avatar.js), 2 traços e um sonho opcional. Tudo recolhível.
// As escolhas vão junto no nascer({ ..., avatar, tracos, sonho }); avatar.js aplica (e ignora na Vida do Dia).
const NV_GRUPOS = [['pele', 'Pele', 'cor'], ['cabelo', 'Cabelo'], ['cor', 'Cor do cabelo', 'cor'], ['olhos', 'Olhos'], ['corOlhos', 'Cor dos olhos', 'cor'], ['acess', 'Acessório']];
function nvOpcoes() {
  const A = globalThis.AVATAR;
  if (!A || !A.opcoes) return null;
  try { return A.opcoes(); } catch (e) { console.error('avatar', e); return null; }
}
function editorNova() {
  const o = nvOpcoes();
  if (!o) return '';
  const grupo = ([k, nome, tipo]) => `<fieldset class="nv-grupo" data-k="${k}"><legend>${nome}</legend><div class="nv-ops${tipo ? ' cores' : ''}">${(o[k] || []).map((x) =>
    tipo ? `<button type="button" class="nv-cor" data-v="${esc(String(x.id))}" style="--c:${esc(x.cor)}" aria-pressed="false" aria-label="${esc(x.nome)}" title="${esc(x.nome)}"></button>`
      : `<button type="button" class="nv-op" data-v="${esc(String(x.id))}" aria-pressed="false">${x.ic && x.ic !== '·' ? `<span aria-hidden="true">${x.ic}</span> ` : ''}${esc(x.nome)}</button>`).join('')}</div></fieldset>`;
  const tracos = (o.tracos || []).length ? `<details class="nv-sec" id="nvTracos"><summary><span class="nv-ic" aria-hidden="true">🧬</span><span class="nv-t"><b>Personalidade</b><small id="nvTrRes">Sorteada ao nascer</small></span></summary>
      <p class="mini muted">Escolha 2 traços. Opostos não combinam.</p>
      <div class="nv-ops">${o.tracos.map((t) => `<button type="button" class="nv-op nv-tr" data-tr="${esc(t.id)}" aria-pressed="false" title="${esc(t.desc || '')}"><span aria-hidden="true">${t.icone || ''}</span> ${esc(t.nome)}</button>`).join('')}</div></details>` : '';
  const sonhos = (o.sonhos || []).length ? `<details class="nv-sec" id="nvSonho"><summary><span class="nv-ic" aria-hidden="true">✨</span><span class="nv-t"><b>Sonho</b><small id="nvSoRes">Opcional: decido depois</small></span></summary>
      <div class="nv-ops" role="radiogroup" aria-label="Sonho"><button type="button" class="nv-op nv-so" data-so="" role="radio" aria-checked="true">Decido depois</button>${o.sonhos.map((x) => `<button type="button" class="nv-op nv-so" data-so="${esc(x.id)}" role="radio" aria-checked="false" title="${esc(x.frase || '')}"><span aria-hidden="true">${x.icone || ''}</span> ${esc(x.nome)}</button>`).join('')}</div></details>` : '';
  return `<div class="nv-editor">
    <details class="nv-sec" id="nvVisual"><summary><span class="nv-mini" id="nvMini" aria-hidden="true"></span><span class="nv-t"><b>Visual</b><small>Pele, cabelo, olhos e acessório</small></span></summary>
      <div class="nv-prev"><span class="nv-grande" id="nvPrev" role="img" aria-label="Prévia do visual"></span><div><p class="mini muted">Prévia já adulto(a). Você nasce bebê e o rosto cresce junto.</p><button type="button" class="ov-bt" id="nvAle">🎲 Aleatório</button></div></div>
      ${NV_GRUPOS.map(grupo).join('')}</details>
    ${tracos}${sonhos}</div>`;
}
function ligarEditorNova(sexoAtual) {
  const A = globalThis.AVATAR, o = nvOpcoes();
  const nada = { escolhas: () => ({}), sexo() {} };
  if (!o || !A || !$('#nvVisual')) return nada;
  // visual inicial: fixo pelo nome (sem gastar sorteio); o 🎲 usa o aleatório do módulo
  let vis = A.gerar ? A.gerar(`nova|${$('#nNome').value}`, sexoAtual()) : A.de({});
  let tracos = [];
  let sonho = '';
  const opostoDe = (id) => { const par = (o.opostos || []).find((x) => x.includes(id)); return par ? par.find((y) => y !== id) : null; };
  const desenhar = () => {
    const alvo = { avatar: vis, idade: 25, sexo: sexoAtual(), nome: $('#nNome').value || '' };
    const p = $('#nvPrev'), m = $('#nvMini');
    try { if (p) p.innerHTML = A.svg(alvo, 96); if (m) m.innerHTML = A.svg(alvo, 40); } catch (e) { console.error('avatar', e); }
    $$('#nvVisual .nv-grupo').forEach((g) => $$('[data-v]', g).forEach((b) => b.setAttribute('aria-pressed', String(String(vis[g.dataset.k]) === b.dataset.v))));
  };
  $$('#nvVisual .nv-grupo').forEach((g) => $$('[data-v]', g).forEach((b) => (b.onclick = () => {
    const k = g.dataset.k, v = b.dataset.v;
    vis = { ...vis, [k]: /^\d+$/.test(v) && typeof vis[k] === 'number' ? +v : v };
    desenhar();
  })));
  if ($('#nvAle')) $('#nvAle').onclick = () => { try { vis = A.aleatorio(sexoAtual()); } catch (_) { /* fica o atual */ } desenhar(); };
  const marcarTracos = () => {
    const bloq = tracos.map(opostoDe).filter(Boolean);
    $$('#nvTracos [data-tr]').forEach((b) => {
      const id = b.dataset.tr, on = tracos.includes(id);
      b.setAttribute('aria-pressed', String(on));
      b.disabled = !on && (tracos.length >= 2 || bloq.includes(id));
    });
    const r = $('#nvTrRes');
    if (r) r.textContent = tracos.length === 2 ? tracos.map((id) => (o.tracos.find((t) => t.id === id) || {}).nome).join(' + ') : tracos.length === 1 ? 'Falta 1 traço (senão, sorteados)' : 'Sorteada ao nascer';
  };
  $$('#nvTracos [data-tr]').forEach((b) => (b.onclick = () => {
    const id = b.dataset.tr;
    tracos = tracos.includes(id) ? tracos.filter((x) => x !== id) : tracos.length < 2 ? [...tracos, id] : tracos;
    marcarTracos();
  }));
  $$('#nvSonho [data-so]').forEach((b) => (b.onclick = () => {
    sonho = b.dataset.so;
    $$('#nvSonho [data-so]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    const r = $('#nvSoRes'), s = o.sonhos.find((x) => x.id === sonho);
    if (r) r.textContent = s ? `${s.icone || ''} ${s.nome}` : 'Opcional: decido depois';
  }));
  desenhar(); marcarTracos();
  return {
    escolhas: () => ({ avatar: { ...vis }, ...(tracos.length === 2 ? { tracos: tracos.slice() } : {}), ...(sonho ? { sonho } : {}) }),
    sexo: desenhar,
  };
}

// ---------- G14 · coração e carinha desenhados à mão quando saúde e felicidade mudam
// (SVG próprio; com "reduzir movimento" o desenho aparece parado, sem subir nem pulsar)
const G14 = { ult: null };
function g14Desenho(tipo, d) {
  const sobe = d > 0;
  const svg = tipo === 'saude'
    ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="g14-cor" d="M12 21.2C6.6 17.4 2.5 13.9 2.5 9.3 2.5 6.4 4.8 4 7.6 4c1.8 0 3.4 1 4.4 2.5C13 5 14.6 4 16.4 4c2.8 0 5.1 2.4 5.1 5.3 0 4.6-4.1 8.1-9.5 11.9z"/>${sobe ? '<path class="g14-brilho" d="M6.5 8.2c.4-1.3 1.4-2 2.6-2.1"/>' : '<path class="g14-racha" d="M12 6.8l-1.6 3.4 2.6 1.6-1.9 3.4"/>'}</svg>`
    : `<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="g14-cor" cx="12" cy="12" r="9.5"/><circle class="g14-olho" cx="8.8" cy="10" r="1.3"/><circle class="g14-olho" cx="15.2" cy="10" r="1.3"/>${sobe ? '<path class="g14-boca" d="M7.8 13.6c1.2 2.2 7.2 2.2 8.4 0"/>' : '<path class="g14-boca" d="M8 16.6c1.4-2 6.6-2 8 0"/>'}</svg>`;
  return `<span class="g14 g14-${tipo} ${sobe ? 'sobe' : 'desce'}" aria-hidden="true">${svg}<b>${sobe ? '+' : '−'}${Math.abs(d)}</b></span>`;
}
function g14Deltas() {
  const id = `${V.nome}|${V.anoNasc}|${V.geracao || 1}`;
  const ant = G14.ult && G14.ult.id === id ? G14.ult : null;
  G14.ult = { id, saude: V.st.saude, feliz: V.st.feliz };
  const d = ant ? { saude: V.st.saude - ant.saude, feliz: V.st.feliz - ant.feliz } : { saude: 0, feliz: 0 };
  if (d.saude || d.feliz) { G14.mostra = { id, idade: V.idade, d, ate: Date.now() + 1700 }; return d; }
  // outro render logo depois (modal, hook) não apaga o desenho: com animação ele fica até sumir;
  // com menos movimento fica parado até o próximo ano
  const m = G14.mostra;
  if (m && m.id === id && (reduzMov() ? m.idade === V.idade : Date.now() < m.ate)) return m.d;
  return d;
}

// ---------- Início (aba 'vida'): hero da pessoa, Este ano, destaque e grade de assuntos
function heroInicio() {
  const ant = V.stAntes || {};
  const dv = (k) => (ant[k] === undefined ? 0 : V.st[k] - ant[k]);
  const g = g14Deltas();
  const r = rendaMensal(), d = V.dinheiro;
  const selos = [V.deus ? '<span class="h-selo dz-selo">✨ Deus</span>' : '', V.diaria ? '<span class="h-selo">🌅 Vida do Dia</span>' : ''].join('');
  const preso = V.soc && V.soc.preso;
  const rotulos = { saude: '❤️ Saúde', feliz: '😊 Felicidade', intel: '🧠 Inteligência', beleza: '✨ Aparência' };
  return `<header class="ov-hero hero-inicio" data-sec="inicio">
    <div class="h-topo">
      <div class="h-av" aria-hidden="true">${rosto(V, 48)}</div>
      <div class="h-quem"><h1>${esc(nomeCompleto(V))}</h1>${selos ? `<div class="h-selos">${selos}</div>` : ''}
        <div class="h-sub">${anosTxt(V.idade)} · ${esc(ocupacao())}</div>
        <div class="h-sub">${preso ? `🔒 Presídio · faltam ${anosTxt(Math.max(0, preso.total - preso.cumpridos - Math.floor(preso.remicao || 0)))}` : `📍 ${esc(V.cidade)} · ${anoAtual()}`}</div></div>
      <button class="h-din${d < 0 ? ' neg' : ''}" data-bl="abrir" aria-label="Dinheiro: ${esc(fmt(d))}${r ? `, renda de ${esc(fmtCurto(r))} por mês` : ''}. Abrir o balanço">
        <small>Dinheiro</small><b id="hDin">${d < 0 ? '−' : ''}${esc(fmtCurto(Math.abs(d)))}</b>
        ${d < 0 ? '<span class="h-alerta">⚠ no vermelho</span>' : `<span class="h-renda" id="hRenda">${r ? `${r > 0 ? '↗ +' : '↘ −'}${esc(fmtCurto(Math.abs(r)))}/mês` : 'sem renda'}</span>`}</button>
      <button class="h-cfg" id="cfgBtn" aria-label="Ajustes">⚙️</button>
    </div>
    <div class="ov-barras">
      ${['saude', 'feliz', 'intel', 'beleza'].map((k) => ovBarra(k, rotulos[k], V.st[k], dv(k), (k === 'saude' || k === 'feliz') && g[k] ? g14Desenho(k, g[k]) : '')).join('')}
    </div>
  </header>`;
}

// linha do diário: 📰 vira manchete
const linhaDiario = (l) => `<p class="${esc(l.k || '')}${/^\s*📰/.test(l.t) ? ' manchete' : ''}">${esc(l.t)}</p>`;
// prioridade no "Este ano": bom > ruim > grande > resto > dinheiro/discreto
const PESO_LINHA = { good: 0, bad: 1, big: 2, '': 3, money: 5, dim: 6 };
function cartaoEsteAno(novo) {
  const e = V.log[V.log.length - 1];
  const linhas = e ? e.linhas.filter((l) => l.k !== 'idade') : [];
  const idx = linhas.map((l, i) => [i, PESO_LINHA[l.k] !== undefined ? PESO_LINHA[l.k] : 4]);
  const vis = idx.sort((a, b) => a[1] - b[1] || a[0] - b[0]).slice(0, 4).map((x) => x[0]).sort((a, b) => a - b);
  const resto = linhas.length - vis.length;
  // anos calmos logo antes deste (RITMO, de destino.js) viram uma linha
  let calmos = 0;
  const R = globalThis.RITMO;
  if (R && typeof R.anoCalmo === 'function') {
    for (let i = V.log.length - 2; i >= 0 && V.log[i].idade > 0; i--) { let ok = false; try { ok = R.anoCalmo(V.log[i].idade, V.log[i]); } catch (_) { ok = false; } if (!ok) break; calmos++; }
  }
  const de = calmos >= 2 ? V.log[V.log.length - 1 - calmos] : null;
  const titulo = !e || e.idade === 0 ? 'Nascimento' : anosTxt(e.idade);
  return `<section class="ov-card ov-ano${novo ? ' novo' : ''}" aria-live="polite" aria-labelledby="anoTit">
    <div class="a-cab"><b id="anoTit">📖 ${e ? e.ano : anoAtual()}</b><span class="a-idade">${titulo}</span>
      <button id="pularBtn" class="a-pular" aria-pressed="false" aria-label="Pular calmaria: o tempo corre sozinho até algo acontecer"><span class="pl-t">Pular</span></button></div>
    ${de ? `<p class="a-calmo">🍃 ${calmos} anos tranquilos antes (${de.idade}–${de.idade + calmos - 1})</p>` : ''}
    ${vis.length ? `<div class="a-linhas">${vis.map((i) => linhaDiario(linhas[i])).join('')}</div>` : '<p class="a-vazio">🍃 Um ano tranquilo. Nada de especial aconteceu.</p>'}
    <div class="a-mais">${resto > 0 ? `<span>+${resto} ${resto === 1 ? 'acontecimento' : 'acontecimentos'}</span>` : '<span></span>'}<button data-a="diario">Diário completo ›</button></div>
  </section>`;
}

// "aba Carreira › Estudos" → aba e sub-aba (pedido do design: telas.md §2.3)
const MAPA_SONHO = { Carreira: 'carreira', Bens: 'bens', 'Finanças': 'bens', Pessoas: 'pessoas', 'Família': 'pessoas', Fazer: 'fazer', Estudos: 'carreira:estudos', 'Negócios': 'carreira:negocios',
  Concursos: 'carreira:concursos', 'Política': 'fazer', Viajar: 'fazer', 'Curso de idioma': 'fazer', 'Onde você mora': 'bens:resumo', Palco: 'carreira:palco' };
function linkSonho(onde) {
  const partes = String(onde || '').replace(/^\s*aba\s+/i, '').split('›').map((x) => x.trim()).filter(Boolean);
  for (let i = partes.length - 1; i >= 0; i--) if (MAPA_SONHO[partes[i]]) return { ir: MAPA_SONHO[partes[i]], rot: partes[i] };
  return null;
}
let adiado = null;   // "Depois" no destaque de saúde: some até o ano seguinte
// o que pede atenção agora no Início: só o primeiro que valer (telas.md §2.3)
function destaqueInicio() {
  if (fila.length && !modalAberto) {
    const t = String(fila[0].titulo || 'Uma decisão');
    return ovDestaque({ eti: '⏳ Decisão pendente', tit: esc(t), sim: { attr: 'data-a="decidir"', t: 'Decidir agora' } });
  }
  const preso = V.soc && V.soc.preso;
  if (preso) {
    const falta = Math.max(0, preso.total - preso.cumpridos - Math.floor(preso.remicao || 0));
    return ovDestaque({ alerta: true, eti: '🔒 Presídio', tit: `Faltam ${anosTxt(falta)}`, txt: 'Estudar e trabalhar reduzem a pena.', sim: { attr: 'data-ir="carreira"', t: 'Ver opções' } });
  }
  if ((V.doencas.length || V.st.saude < 30) && !(adiado && adiado.id === 'saude' && adiado.idade === V.idade)) {
    const nomes = V.doencas.map((d) => (DOENCAS.find((x) => x.id === d) || { nome: d }).nome);
    const custo = V.idade < 18 ? 0 : 400;
    return ovDestaque({ alerta: true, eti: '🩺 Saúde', tit: nomes.length ? `Você está com ${esc(nomes.join(' e ').toLowerCase())}` : `Saúde baixa: ${V.st.saude}%`,
      txt: 'Sem cuidar, a saúde cai mais no próximo ano.', sim: { attr: 'data-at="medico"', t: `🏥 Médico${custo ? ` · ${fmtCurto(custo)}` : ''}` }, nao: { attr: 'data-a="adiarSaude"', t: 'Depois' } });
  }
  if (V.dinheiro < 0) return ovDestaque({ alerta: true, eti: '💸 No vermelho', tit: `Você deve ${esc(fmt(-V.dinheiro))}`, txt: 'As dívidas tiram a felicidade todo ano. Veja para onde o dinheiro foi.', sim: { attr: 'data-bl="abrir"', t: 'Ver balanço' } });
  const D = globalThis.DESTINO;
  const meta = D && D.metaDecada ? (() => { try { return D.metaDecada(); } catch (_) { return null; } })() : null;
  if (meta && typeof meta.anosRestantes === 'number' && meta.anosRestantes <= 2 && meta.pct < 100) {
    return ovDestaque({ eti: `🎯 Meta da década · ${meta.anosRestantes ? `faltam ${anosTxt(meta.anosRestantes)}` : 'último ano'}`, tit: `${esc(meta.icone || '')} ${esc(meta.nome)}`, txt: meta.desc ? esc(meta.desc) : '', prog: meta.pct,
      sim: { attr: 'data-a="agora"', t: 'Como chegar lá' } });
  }
  const s = D && D.sonhoAtual ? (() => { try { return D.sonhoAtual(); } catch (_) { return null; } })() : null;
  if (s && s.marcos && s.marcos.length) {
    const k = s.marcos.findIndex((m) => !m.feito);
    if (k >= 0) {
      const m = s.marcos[k], lk = linkSonho(m.onde);
      const temUi = !!globalThis.__destinoUI;
      const ir = lk ? { attr: `data-ir="${lk.ir}"`, t: `Ir para ${esc(lk.rot)}` } : null;
      const ver = temUi ? { attr: 'data-dv="sonho"', t: 'Ver o sonho' } : null;
      return ovDestaque({ eti: `🚀 Meu sonho · etapa ${k + 1} de ${s.marcos.length}`, tit: esc(m.nome), txt: m.acao ? esc(m.acao.charAt(0).toUpperCase() + m.acao.slice(1)) + '.' : '', prog: s.pct,
        sim: ir || ver, nao: ir ? ver : null });
    }
  }
  if (V.idade < 6) return ovDestaque({ eti: '🧸 Primeiros anos', tit: 'Toque em ＋1 ano para crescer', txt: 'Escola, amigos e escolhas chegam com o tempo.' });
  return '';
}

// subtítulos de estado da grade
function subCarreira() {
  const t = V.trab;
  if (V.soc && V.soc.preso) return '🔒 Presídio';
  if (t) {
    if (t.publico) return `Servidor(a) · ${anosTxt(t.anos)} de casa`;
    const emp = empregoPorId(t.id);
    return t.nivel >= emp.cargos.length - 1 ? '🏆 Topo da carreira' : `Desempenho ${t.desemp}% · ${anosTxt(t.anosCargo)} no cargo`;
  }
  if (V.edu.facul) { const c = cursoPorId(V.edu.facul.curso); return `${esc(c.nome)} · ano ${V.edu.facul.ano + 1} de ${c.anos}`; }
  if (V.escola) return `${{ fund: 'Fundamental', medio: 'Ensino médio', eja: 'Supletivo' }[V.escola]} · notas ${V.edu.nota}`;
  if (V.aposentado) return 'Aposentado(a)';
  if (V.idade >= 14) { const n = EMPREGOS.filter((e) => !requisitos(e).length && (!globalThis.MUNDO || !MUNDO.vagaExiste || MUNDO.vagaExiste(e))).length; return `${fg('Desempregada', 'Desempregado')} · ${n} ${n === 1 ? 'vaga' : 'vagas'}`; }
  return 'Por enquanto, estudar';
}
function subFamilia() {
  const par = parceiro();
  if (par) return par.tipo === 'conjuge' ? `${fg('Casada', 'Casado')} com ${esc(par.nome)}` : `Namorando ${esc(par.nome)}`;
  const am = vivos('amigo').length, fi = vivos('filho').length;
  if (V.idade < 16) return `${pais().length ? 'Com a família' : 'Com os avós'} · ${am} ${am === 1 ? 'amigo' : 'amigos'}`;
  return [fg('Solteira', 'Solteiro'), fi ? `${fi} ${fi === 1 ? 'filho' : 'filhos'}` : '', `${am} ${am === 1 ? 'amigo' : 'amigos'}`].filter(Boolean).join(' · ');
}
// atividades de Fazer liberadas e quanto já foi usado (cada uma conta até 3 no total)
function usoFazer() {
  const lib = ATIVIDADES.filter((a) => (!a.cond || a.cond()) && V.idade >= a.min);
  return { usadas: lib.reduce((s, a) => s + Math.min(usos(a.id), Math.min(a.max, 3)), 0), total: lib.reduce((s, a) => s + Math.min(a.max, 3), 0),
    livres: lib.filter((a) => usos(a.id) < a.max).length };
}
function subMoradia() {
  const casa = imoveis().find((b) => b.moro), car = veiculos()[0];
  const onde = casa ? `Casa própria · ${esc(casa.nome)}` : V.moraComPais ? (pais().length ? 'Mora com os pais' : 'Mora com a família') : 'Aluguel · R$ 18 mil/ano';
  return car ? `${onde} · 🚗 ${esc(car.nome)}` : onde;
}
function gradeInicio() {
  const c = [];
  const D = globalThis.DESTINO;
  c.push(V.idade < 6 ? { ic: '💼', tit: 'Carreira', sub: '🔒 a partir dos 6', bloq: true, sec: 'carreira' }
    : { ic: '💼', tit: 'Carreira', sub: subCarreira(), attrs: 'data-ir="carreira"', sec: 'carreira' });
  const inv = totalInvest();
  c.push({ ic: '📈', tit: 'Finanças', sub: inv > 0 ? `${esc(fmtCurto(inv))} aplicados` : V.idade < 18 ? `Saldo ${esc(fmtCurto(V.dinheiro))}` : 'Nada investido ainda', attrs: 'data-ir="bens"', sec: 'financas',
    ...(V.dinheiro < 0 ? { selo: '! no vermelho', seloCls: 'alerta', seloRot: 'no vermelho' } : {}) });
  const pBaixo = pais().filter((p) => p.rel < 40).sort((a, b) => a.rel - b.rel)[0];
  c.push({ ic: '❤️', tit: 'Família', sub: subFamilia(), attrs: 'data-ir="pessoas"', sec: 'familia', ...(pBaixo ? { selo: `! ${pBaixo.rel}%`, seloCls: 'alerta', seloRot: `relação com ${pBaixo.nome} em ${pBaixo.rel}%` } : {}) });
  const uf = usoFazer();
  c.push({ ic: '🎯', tit: 'Fazer', sub: `${uf.livres} ${uf.livres === 1 ? 'atividade livre' : 'atividades livres'}`, attrs: 'data-ir="fazer"', sec: 'fazer', selo: `${uf.usadas}/${uf.total}`, seloRot: `${uf.usadas} de ${uf.total} usadas este ano` });
  c.push({ ic: '🏡', tit: 'Casa e carro', sub: subMoradia(), attrs: 'data-ir="bens:bens"', sec: 'financas' });
  const s = D && D.sonhoAtual ? (() => { try { return D.sonhoAtual(); } catch (_) { return null; } })() : null;
  if (s) {
    const k = s.marcos.findIndex((m) => !m.feito);
    c.push({ ic: esc(s.icone || '🚀'), tit: 'Meu sonho', sub: k < 0 ? `${esc(s.nome)} · Realizado ✓` : `${esc(s.nome)} · etapa ${k + 1} de ${s.marcos.length}`, attrs: 'data-a="agora"', sec: 'inicio',
      ...(k < 0 ? { selo: '✓', seloCls: 'ok', seloRot: 'sonho realizado' } : { selo: `${clamp(s.pct)}%`, seloRot: `${clamp(s.pct)}% do sonho` }) });
  } else if (globalThis.__destinoUI) {
    c.push({ ic: '🚀', tit: 'Meu sonho', sub: V.idade < 12 ? 'Aparece lá pelos 12 anos' : 'Ainda sem sonho · toque para ver', attrs: 'data-a="agora"', sec: 'inicio' });
  }
  // contextuais
  if (V.empresas && V.empresas.length) {
    const e = V.empresas[0], n = negocioPorId(e.tipo);
    c.push({ ic: n.icone, tit: 'Negócio', sub: `${esc(e.nome)}${e.ultimo ? ` · ${e.ultimo.lucro >= 0 ? 'lucro' : 'prejuízo'} ${esc(fmtCurto(Math.abs(e.ultimo.lucro)))}/ano` : ''}`, attrs: 'data-ir="carreira:negocios"', sec: 'carreira' });
  }
  if (V.deus && globalThis.__deusUI) c.push({ ic: '✨', tit: 'Poderes', sub: 'Modo Deus · mude o que quiser', attrs: 'data-dz-abrir', sec: 'fazer' });
  const pol = V.soc && V.soc.pol;
  if (pol && pol.cargo) c.push({ ic: '🏛️', tit: 'Mandato', sub: `Popularidade ${pol.pop}% · ${anosTxt(pol.anos)} de mandato`, attrs: 'data-ir="carreira:politica"', sec: 'carreira' });
  else if (V.palco && V.palco.ativo && globalThis.__palcoUI) c.push({ ic: '🎤', tit: 'Palco', sub: esc(ocupacao()), attrs: 'data-ir="carreira:palco"', sec: 'carreira' });
  return `<div class="ov-grade">${c.slice(0, 8).map(ovCartao).join('')}</div>`;
}
function manchetesInicio() {
  const ms = globalThis.MUNDO && MUNDO.manchetes ? MUNDO.manchetes().slice(-3).reverse() : [];
  if (!ms.length) return '';
  return `${ovH('📰 Manchetes')}<div class="ov-lista manchetes">${ms.map((m) => ovItem({ av: esc(m.icone || '📰'), tit: esc(m.texto), sub: m.ano ? String(m.ano) : '', cls: 'mancheteItem' })).join('')}</div>`;
}
function telaVida() {
  // o ano mais recente entra com animação só quando acabou de chegar
  const novo = telaVida.visto !== undefined && telaVida.visto !== V.idade;
  telaVida.visto = V.idade;
  const extra = hookHtml('topoVida');   // painel Agora (destino-ui), poderes, promessas, presente… abaixo da grade
  return `${heroInicio()}
  <section class="vida ov-corpo">
    ${cartaoEsteAno(novo)}
    ${destaqueInicio()}
    ${gradeInicio()}
    ${extra ? `<div class="ov-topo-vida" id="agoraBox">${extra}</div>` : ''}
    ${manchetesInicio()}
  </section>`;
}

// ---------- Diário completo (subtela do Início; também abre da lápide)
let diarioFiltro = 'tudo', diarioVolta = 'vida';
function telaDiario() {
  const ult = V.log.length - 1;
  const total = V.log.reduce((s, e) => s + e.linhas.filter((l) => l.k !== 'idade').length, 0);
  // ordem cronológica no HTML (o tempo.js agrupa os anos calmos por índice); o CSS mostra o mais recente em cima
  const log = V.log.map((e, i) => {
    const linhas = e.linhas.filter((l) => l.k !== 'idade');
    return `<details class="ano${linhas.length ? '' : ' vazio'}"${i === ult || i >= ult - 2 ? ' open' : ''}><summary class="ano-h"><b>${e.idade === 0 ? 'Nascimento' : anosTxt(e.idade)}</b><span>${e.ano}</span></summary>
    ${linhas.map(linhaDiario).join('')}</details>`;
  }).join('');
  const filtros = [['tudo', 'Tudo'], ['good', '✓ Bons'], ['bad', '✗ Ruins'], ['big', '★ Grandes momentos']];
  const volta = V.morto ? { attr: 'data-a="voltarDiario"', rot: 'Lápide' } : { attr: 'data-a="voltarDiario"', rot: 'Início' };
  return `${ovHero({ sec: 'inicio', voltar: volta, titulo: `📖 Diário de ${esc(V.nome)}`, sub: `${anosTxt(V.idade)} vividos · ${total} ${total === 1 ? 'acontecimento' : 'acontecimentos'}` })}
  <section class="diario ov-corpo">
    <div class="sub-abas" role="tablist" aria-label="Filtrar o diário">${filtros.map(([id, n]) => `<button class="pilula${diarioFiltro === id ? ' sel' : ''}" role="tab" aria-selected="${diarioFiltro === id}" data-filtro="${id}">${n}</button>`).join('')}</div>
    <div id="log" class="log" data-f="${diarioFiltro}">${log}</div>
  </section>`;
}

// ---------- Carreira: hero do trabalho, pílulas (Trabalho · Estudos · Concursos · Negócios · Palco · Política)
function heroCarreira() {
  const t = V.trab;
  if (V.idade < 6) return ovHero({ sec: 'carreira', rot: 'Carreira', titulo: '🧸 Brincar e crescer', sub: 'A escola começa aos 6 anos', din: true });
  if (t) {
    const emp = empregoPorId(t.id);
    const barras = [ovBarra('intel', '📊 Desempenho', t.desemp)];
    if (t.chefe && !t.publico) barras.push(ovBarra('feliz', '🤝 Chefe', t.chefe.rel));
    if (t.publico) {
      const c = empregoPorId(t.id), falta = Math.max(0, 5 - t.anosCargo);
      barras.push(`<p class="h-nota">🏛️ ${t.nivel < c.cargos.length - 1 ? `Próxima progressão em ${anosTxt(falta)}` : 'Topo da carreira pública'}</p>`);
    }
    return ovHero({ sec: 'carreira', rot: 'Carreira', titulo: `${emp.icone} ${esc(t.cargo)}`, sub: `${esc(emp.nome)} · ${anosTxt(t.anos)} na ${t.publico ? 'carreira' : 'empresa'}`,
      dir: `<span class="h-rot">Salário</span><b class="h-val">${esc(fmtCurto(t.salario))}/ano</b>${dinMini()}`, linha2: `<div class="ov-barras">${barras.join('')}</div>` });
  }
  if (V.edu.facul) {
    const c = cursoPorId(V.edu.facul.curso);
    return ovHero({ sec: 'carreira', rot: 'Carreira', titulo: `🎓 ${esc(c.nome)}`, sub: `Ano ${V.edu.facul.ano + 1} de ${c.anos} · ${V.edu.facul.custo ? 'particular' : 'federal'}`, din: true,
      linha2: `<div class="ov-barras">${ovBarra('intel', '🎓 Curso', (V.edu.facul.ano / c.anos) * 100)}</div>` });
  }
  if (V.escola) {
    const nome = { fund: 'Ensino fundamental', medio: 'Ensino médio', eja: 'Supletivo (EJA)' }[V.escola];
    return ovHero({ sec: 'carreira', rot: 'Carreira', titulo: `🏫 ${nome}`, sub: 'Estudante', din: true, linha2: `<div class="ov-barras">${ovBarra('intel', '📝 Notas', V.edu.nota)}</div>` });
  }
  const form = V.edu.cursos.length ? `Formação: ${esc(V.edu.cursos.map((id) => cursoPorId(id).nome).join(', '))}` : ['Sem estudo formal', 'Ensino fundamental', 'Ensino médio completo', 'Superior completo'][V.edu.form] || '';
  const tit = V.aposentado ? `🏖️ ${fg('Aposentada', 'Aposentado')}` : V.empresas && V.empresas.length ? `🏪 ${fg('Empresária', 'Empresário')}` : `📋 ${fg('Desempregada', 'Desempregado')}`;
  return ovHero({ sec: 'carreira', rot: 'Carreira', titulo: tit, sub: form, din: true });
}
// Trabalho: próximo cargo, ações do ano, chefe e vagas
function parteTrabalho(palcoConvite, topos) {
  const t = V.trab;
  let h = '';
  if (t) {
    const emp = empregoPorId(t.id);
    const prox = emp.cargos[t.nivel + 1];
    const pc = globalThis.CARREIRA2 && CARREIRA2.proximoCargo ? (() => { try { return CARREIRA2.proximoCargo(); } catch (e) { console.error('carreira2', e); return null; } })() : null;
    if (pc && !pc.topo && Array.isArray(pc.itens)) {
      const chance = pc.pronto ? (pc.chance >= 0.5 ? 'boa chance este ano' : pc.chance >= 0.1 ? 'pode sair este ano' : 'vaga disputada: o conselho escolhe alguém de vez em quando') : '';
      h += ovDestaque({ eti: `⬆️ Próximo cargo${pc.cLevel ? ' · diretoria' : ''}${t.publico ? ' · plano de carreira' : ''}`, tit: esc(pc.cargo),
        txt: `${pc.salario ? `Salário de ~${esc(fmtCurto(pc.salario))}/ano.` : ''}${pc.pronto ? ` Tudo em dia: ${chance}.` : ` ${pc.itens.filter((x) => x.ok).length} de ${pc.itens.length} requisitos prontos.`}`,
        prog: typeof pc.pct === 'number' ? pc.pct : undefined,
        extra: `<ul class="d-check">${pc.itens.map((x) => `<li class="${x.ok ? 'ok' : 'falta'}"><span>${x.ok ? '✓' : '○'} ${esc(x.nome)}</span>${x.alvo > 1 ? `<b>${Math.max(0, Math.round(x.atual))}/${x.alvo}</b>` : `<b>${x.ok ? 'feito' : 'falta'}</b>`}</li>`).join('')}</ul>`,
        sim: { attr: 'data-a="duro"', t: '💪 Trabalhar duro' }, nao: t.publico ? { attr: 'data-a="horaExtra"', t: '⏱️ Hora extra' } : { attr: 'data-a="aumento"', t: '💰 Pedir aumento' } });
    } else if (pc && pc.topo) {
      h += ovDestaque({ eti: `🏆 Topo da carreira${pc.cLevel ? ' · C-level' : ''}`, tit: esc(t.cargo), txt: 'Você chegou ao cargo mais alto desta carreira.' });
    } else if (t.publico) {
      h += ovDestaque({ eti: '🏛️ Servidor(a) público(a)', tit: prox ? `Próximo: ${esc(prox[0])}` : 'Topo da carreira pública', txt: `Estabilidade e progressão por tempo de serviço${prox ? ` (em ${anosTxt(Math.max(0, 5 - t.anosCargo))})` : ''}. Aposenta com 80% do salário.`,
        sim: { attr: 'data-a="duro"', t: '💪 Trabalhar duro' }, nao: { attr: 'data-a="horaExtra"', t: '⏱️ Hora extra' } });
    } else if (prox) {
      const faltaAnos = Math.max(0, 2 - t.anosCargo);
      h += ovDestaque({ eti: '⬆️ Próximo cargo', tit: esc(prox[0]), txt: `Desempenho acima de ~70%${faltaAnos ? ` e mais ${anosTxt(faltaAnos)} no cargo` : ''}. Chefe do seu lado e uma pós ajudam. Salário de ~${esc(fmtCurto(prox[1]))}/ano.`,
        sim: { attr: 'data-a="duro"', t: '💪 Trabalhar duro' }, nao: { attr: 'data-a="aumento"', t: '💰 Pedir aumento' } });
    } else {
      h += ovDestaque({ eti: '🏆 Topo da carreira', tit: esc(t.cargo), txt: 'Você chegou ao cargo mais alto desta carreira.' });
    }
    h += topos;   // topos especiais de palco.js (mérito militar, STF, startup)
    const acoes = [
      { ic: '⏱️', tit: 'Hora extra', attrs: 'data-a="horaExtra"', ...seloUso('horaExtra', 2) },
      { ic: '💪', tit: 'Dar o sangue', attrs: 'data-a="duro"', ...seloUso('duro', 2) },
      t.publico ? null : { ic: '💰', tit: 'Aumento', attrs: 'data-a="aumento"', ...seloUso('aumento', 1) },
      V.idade >= 60 ? { ic: '🏖️', tit: 'Aposentar', attrs: 'data-a="aposentar"' } : { ic: '🏖️', tit: 'Aposentar', sub: '🔒 a partir dos 60', bloq: true },
      { ic: '🚪', tit: t.publico ? 'Exoneração' : 'Demissão', sub: '⚠ com confirmação', attrs: 'data-a="demitir"', cls: 'perigo' },
    ].filter(Boolean);
    h += `${ovH('Ações do ano')}<div class="ov-grade tres">${acoes.map(ovCartao).join('')}</div>`;
    const c = t.chefe;
    if (c && !t.publico) {
      const colegas = (t.colegas || []).length ? `Colegas: ${t.colegas.map((x) => `${esc(x.nome)} ${x.rel >= 60 ? '😊' : x.rel >= 35 ? '😐' : '😒'} ${x.rel}`).join(' · ')}` : '';
      h += `${ovH('Chefe')}<div class="ov-lista">${ovItem({ av: rosto(c, 42), tit: `${esc(c.nome)} ${esc(c.sobrenome || '')}`, sub: `Chefe · afinidade ${c.rel}% · ${palavraRel(c.rel)}`, barra: c.rel, bt: { attr: 'data-a="chefe"', t: 'Conversar' } })}
        ${colegas ? `<p class="ov-lista-pe mini">${colegas}</p>` : ''}</div>`;
    }
  }
  if (palcoConvite) h += palcoConvite;
  if (V.idade >= 14) {
    const vagas = EMPREGOS.filter((e) => (!V.trab || e.id !== V.trab.id) && (!globalThis.MUNDO || !MUNDO.vagaExiste || MUNDO.vagaExiste(e)));   // profissões do futuro só aparecem quando a era chega
    const abertas = vagas.filter((e) => !requisitos(e).length);
    const ordem = [...abertas, ...vagas.filter((e) => requisitos(e).length)];
    if (!t) h = ovDestaque({ eti: '📋 Vagas', tit: abertas.length ? `${abertas.length} ${abertas.length === 1 ? 'vaga aberta' : 'vagas abertas'} para você` : 'Nenhuma vaga para você ainda',
      txt: abertas.length ? 'As que você já pode pegar aparecem primeiro.' : 'Estudar abre portas: veja o que cada vaga pede.', sim: { attr: 'data-a="verVagas"', t: 'Ver as vagas' } }) + h;
    h += `<details class="secao ov-card ov-rec" id="vagas"${V.trab || V.edu.facul ? '' : ' open'}><summary><h3>📋 Vagas de emprego</h3><span class="mini">${abertas.length} ${abertas.length === 1 ? 'disponível' : 'disponíveis'}</span></summary><div class="list ov-lista">${ordem.map((e) => {
      const falta = requisitos(e);
      const ent = nivelEntrada(e), [cEnt, sEnt] = e.cargos[ent.nivel];
      return ovItem({ off: !!falta.length, av: e.icone, tit: `${esc(cEnt)} <span class="mini">· ${esc(e.nome)}</span>`,
        sub: falta.length ? `Precisa: ${esc(falta.join(', '))}` : `${ent.nivel ? `entraria como ${esc(cEnt)} · ${esc(ent.motivo)} · ` : ''}${esc(fmt(sEnt))}/ano · até ${esc(e.cargos[e.cargos.length - 1][0])}`,
        bt: falta.length ? null : { attr: `data-vaga="${e.id}"`, t: 'Candidatar' } });
    }).join('')}</div></details>`;
  }
  return h;
}
// Estudos: escola/faculdade, cursos, pós e CNH
function parteEstudos() {
  let h = '';
  if (V.escola) {
    const nome = { fund: 'Ensino fundamental', medio: 'Ensino médio', eja: 'Supletivo (EJA)' }[V.escola];
    h += ovDestaque({ eti: '🏫 Escola', tit: `${nome} · notas ${V.edu.nota}`, prog: V.edu.nota, txt: V.edu.nota < 50 ? 'Notas baixas fecham portas no vestibular.' : '',
      sim: { attr: 'data-a="estudar"', t: `📖 Estudar mais <small>${usos('estudar')}/2</small>` }, nao: { attr: 'data-a="matar"', t: '🏃 Matar aula' } });
    if (V.escola === 'medio' && V.idade >= 16) h += `<div class="ov-lista">${ovItem({ av: '🚪', tit: 'Largar a escola', sub: 'Sem o ensino médio, muitas vagas ficam fechadas', bt: { attr: 'data-a="largar"', t: 'Largar', cls: 'perigo' } })}</div>`;
  } else if (V.idade >= 18 && V.edu.form < 2) {
    h += ovDestaque({ eti: '🏫 Escola', tit: 'Você não terminou o ensino médio', txt: 'O supletivo leva 1 ano e abre as vagas que pedem o médio.', sim: { attr: 'data-a="eja"', t: 'Fazer supletivo (1 ano)' } });
  }
  if (V.edu.facul) {
    const c = cursoPorId(V.edu.facul.curso);
    h += ovDestaque({ eti: `🎓 Faculdade · ${V.edu.facul.custo ? `particular (${esc(fmtCurto(V.edu.facul.custo))}/ano)` : 'federal (grátis)'}`, tit: `${esc(c.nome)} · ano ${V.edu.facul.ano + 1} de ${c.anos}`, prog: (V.edu.facul.ano / c.anos) * 100,
      sim: { attr: 'data-a="estudarF"', t: `📖 Estudar <small>${usos('estudarF')}/2</small>` }, nao: { attr: 'data-a="trancar"', t: 'Trancar' } });
  } else if (V.edu.form >= 2 && V.idade >= 17) {
    h += `<details class="secao ov-card ov-rec"${!V.edu.cursos.length && !V.trab ? ' open' : ''}><summary><h3>🎓 Faculdade</h3><span class="mini">${CURSOS.length} cursos</span></summary><div class="list ov-lista">${CURSOS.map((c) => {
      const feito = V.edu.cursos.includes(c.id);
      return ovItem({ av: '🎓', tit: esc(c.nome), sub: `${c.anos} anos · dificuldade ${c.dif} · particular ${esc(fmtCurto(c.custo))}/ano`, fim: feito ? '<span class="tag ok">✓ Formado(a)</span>' : '', bt: feito ? null : { attr: `data-vest="${c.id}"`, t: 'Vestibular' } });
    }).join('')}</div></details>`;
  }
  h += secaoPos();
  if (V.idade >= 18) {
    const hb = V.hab;
    const st = hb.susp ? `🚫 suspensa (${anosTxt(hb.susp)})` : hb.recicl ? '⚠️ precisa de reciclagem' : hb.A || hb.B ? `${hb.pontos}/20 pontos` : 'sem CNH';
    h += `${ovH('Documentos')}<div class="ov-lista">${ovItem({ av: '🪪', tit: 'Carteira de motorista', sub: `A ${hb.A ? '✓' : '✗'} · B ${hb.B ? '✓' : '✗'} · ${st}`, attrs: 'data-a="cnh"', chev: true })}</div>`;
  }
  if (V.edu.cursos.length) h += `<p class="formacao mini">🎓 Formação: ${esc(V.edu.cursos.map((id) => cursoPorId(id).nome).join(', '))}</p>`;
  return h;
}
function secaoPos() {
  if (V.edu.form < 3 || V.edu.facul) return '';
  if (V.edu.pos) {
    const x = posPorId(V.edu.pos.id);
    return `${ovH('📜 Pós-graduação')}<div class="ov-card"><b>${esc(x.nome)}</b><div class="stat"><span>Ano ${V.edu.pos.ano + 1} de ${x.anos}</span>${barra((V.edu.pos.ano / x.anos) * 100, 'ok')}</div></div>`;
  }
  return `<details class="secao ov-card ov-rec"><summary><h3>📜 Pós-graduação</h3><span class="mini">${POS.length} opções</span></summary><div class="list ov-lista">${POS.map((x) => {
    const feito = V.edu.posFeitas.includes(x.id);
    return ovItem({ av: '📜', tit: esc(x.nome), sub: `${anosTxt(x.anos)} · ${x.custo ? esc(fmtCurto(x.custo)) + '/ano' : 'com bolsa, tem seleção'} · ajuda nas promoções`, fim: feito ? '<span class="tag ok">✓ Concluído</span>' : '', bt: feito ? null : { attr: `data-pos="${x.id}"`, t: 'Matricular' } });
  }).join('')}</div></details>`;
}
function secaoConcursos() {
  if (V.idade < 18 || V.edu.form < 2) return '';
  const k = V.concurso;
  const bts = { sim: { attr: 'data-a="estudarConc"', t: '📖 Estudar' }, nao: { attr: 'data-a="cursinho"', t: '🏫 Cursinho R$ 4.000' } };
  let h = k.espera
    ? ovDestaque({ alerta: true, eti: '📋 Aprovado(a) fora das vagas', tit: `Aguardando em ${esc(concursoPorId(k.espera.id).nome)}`, txt: 'Você pode ser chamado(a) nos próximos anos. Dá para seguir estudando.', prog: k.preparo, ...bts })
    : ovDestaque({ eti: '🏛️ Concursos públicos', tit: `Preparo ${k.preparo}%`, txt: k.preparo < 30 ? 'Com pouco preparo a chance é baixa. Estude antes de prestar.' : 'A chance de cada edital aparece na lista.', prog: k.preparo, ...bts });
  h += `<details class="secao ov-card ov-rec"${k.preparo >= 30 && !(V.trab && V.trab.publico) ? ' open' : ''}><summary><h3>📋 Editais abertos</h3><span class="mini">${CONCURSOS.length}</span></summary><div class="list ov-lista">${CONCURSOS.map((c) => {
    const falta = reqConcurso(c), meu = V.trab && V.trab.id === c.id;
    return ovItem({ off: !!falta.length, av: c.icone, tit: `${esc(c.cargos[0][0])} <span class="mini">· ${esc(c.nome)}</span>`,
      sub: falta.length ? `Precisa: ${esc(falta.join(', '))}` : `${esc(fmt(c.cargos[0][1]))}/ano · dificuldade ${c.dif} · chance hoje ~${Math.round(chanceConcurso(c) * 100)}%`,
      fim: meu ? '<span class="tag ok">✓ Seu cargo</span>' : '', bt: meu || falta.length ? null : { attr: `data-conc="${c.id}"`, t: `Prestar (${esc(fmtCurto(c.taxa))})` } });
  }).join('')}</div></details>`;
  return h;
}
function secaoCNH() {
  if (V.idade < 18) return '';
  const h = V.hab;
  let status = 'Sem CNH';
  if (h.susp) status = `🚫 Suspensa (${anosTxt(h.susp)})`;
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
// Negócios: empresas (lista) e a grade "Abrir um negócio" (também usada pelo investir-ui)
const riscoBolas = (r) => (r >= 0.2 ? '●●●○ alto' : r >= 0.12 ? '●●○○ médio' : '●○○○ baixo');
function secaoNegocios() {
  if (V.idade < 18) return '';
  let h = '';
  if (V.empresas.length) h += `${ovH('🏪 Seus negócios')}<div class="list ov-lista">${V.empresas.map((e) => {
    const n = negocioPorId(e.tipo);
    const res = e.ultimo ? `${e.ultimo.lucro >= 0 ? '▲ lucro' : '▼ prejuízo'} ${fmtCurto(Math.abs(e.ultimo.lucro))}/ano` : 'primeiro ano';
    return ovItem({ cls: 'empresa', attrs: `data-emp="${e.uid}"`, av: n.icone, tit: esc(e.nome), sub: `${DEDICACAO[e.dedic].nome} · ${e.filiais} ${e.filiais === 1 ? 'unidade' : 'unidades'} · caixa ${esc(fmtCurto(e.caixa))} · ${res}${e.su && e.su.rodada ? ` · 🦄 rodada ${e.su.rodada}` : ''}`, barra: e.rep, chev: true });
  }).join('')}</div>`;
  h += `${ovH('➕ Abrir um negócio')}<div class="ov-grade" id="abrirNeg">${NEGOCIOS.map((n) => {
    const pode = V.dinheiro >= n.abertura;
    return ovCartao({ ic: n.icone, tit: esc(n.nome), sub: `${esc(fmtCurto(n.abertura))} · risco ${riscoBolas(n.risco)}${n.curso ? ` · ${esc(cursoPorId(n.curso).nome)} ajuda` : ''}`, val: pode ? '' : '',
      acao: pode ? `Fatura ~${esc(fmtCurto(n.fat))}/ano · Abrir ›` : `🔒 falta ${esc(fmtCurto(n.abertura - V.dinheiro))}`, cls: pode ? '' : 'falta', attrs: pode ? `data-abrirneg="${n.id}"` : '', bloq: !pode });
  }).join('')}</div>`;
  return h;
}
function parteNegocios(topos) {
  const base = secaoNegocios();
  if (!base) return '';
  let d;
  if (V.empresas.length) {
    const e = V.empresas[0], n = negocioPorId(e.tipo), l = e.ultimo ? e.ultimo.lucro : null;
    d = ovDestaque({ eti: `${n.icone} Seu negócio principal`, tit: esc(e.nome), txt: `${l === null ? 'Ainda sem resultado de um ano inteiro.' : `${l >= 0 ? '▲ Lucro' : '▼ Prejuízo'} de ${esc(fmtCurto(Math.abs(l)))} no último ano.`} Caixa de ${esc(fmtCurto(e.caixa))}.`,
      sim: { attr: `data-emp="${e.uid}"`, t: 'Gerenciar' } });
  } else {
    const baratos = NEGOCIOS.slice().sort((a, b) => a.abertura - b.abertura);
    const n = baratos.filter((x) => V.dinheiro >= x.abertura).pop() || baratos[0];
    const pode = V.dinheiro >= n.abertura;
    d = ovDestaque({ eti: '🏪 Abrir o primeiro negócio', tit: `${n.icone} ${esc(n.nome)}`, txt: pode ? `Custa ${esc(fmtCurto(n.abertura))} e fatura ~${esc(fmtCurto(n.fat))}/ano. Risco ${riscoBolas(n.risco)}.` : `O mais barato custa ${esc(fmtCurto(n.abertura))}: faltam ${esc(fmtCurto(n.abertura - V.dinheiro))}.`,
      sim: pode ? { attr: `data-abrirneg="${n.id}"`, t: `Abrir ${esc(n.nome.toLowerCase())}` } : { attr: 'data-a="verNegocios"', t: 'Ver os negócios' } });
  }
  return d + (topos || '') + base;
}
// pedaços de hook('secao', 'carreira') de um módulo só (o resto continua no fim da tela)
function modSecao(id, aba) {
  const m = MODULOS.find((x) => x.id === id);
  if (!m || typeof m.secao !== 'function') return '';
  try { const r = m.secao(aba); return typeof r === 'string' ? r : ''; } catch (e) { console.error(id, e); return ''; }
}
function telaCarreira() {
  if (V.idade < 6) return `${heroCarreira()}<section class="carreira ov-corpo"><div class="ov-card ov-vazio"><div class="big-emoji" aria-hidden="true">🧸</div><p>Você ainda é pequeno(a) demais. Por enquanto, sua ocupação é brincar e crescer.</p></div>${MARCA_SECOES}</section>`;
  // Palco (palco-ui): com trilha vira sub-aba; sem trilha, o convite fica em Trabalho
  const extra = (SUB_EXTRA.carreira || []).filter((x) => x && x.id && typeof x.html === 'function' && (!x.mostra || x.mostra()) && (!x.disponivel || x.disponivel()));
  let palco = '', convite = '';
  if (!extra.some((x) => x.id === 'palco') && globalThis.__palcoUI && typeof __palcoUI.cartao === 'function') {
    try { const c = __palcoUI.cartao() || ''; if (/pc-secao ativa/.test(c)) palco = c; else convite = c; } catch (e) { console.error('palco-ui', e); }
  }
  const politica = modSecao('sociedade', 'carreira');
  const topos = modSecao('palco', 'carreira');   // mérito militar, STF e startups (palco.js)
  const partes = { trabalho: parteTrabalho(convite, V.trab ? topos : ''), estudos: parteEstudos(), concursos: secaoConcursos(), negocios: parteNegocios(V.trab ? '' : topos), palco, politica };
  const nomes = { trabalho: '💼 Trabalho', estudos: '🎓 Estudos', concursos: '🏛️ Concursos', negocios: '🏪 Negócios', palco: '🎤 Palco', politica: '🗳️ Política' };
  for (const x of extra) { partes[x.id] = (() => { try { return x.html() || ''; } catch (e) { console.error(x.id, e); return ''; } })(); nomes[x.id] = x.nome; }
  const disp = Object.keys(partes).filter((k) => partes[k]);
  let atual = SUB.carreira;
  if (!disp.includes(atual)) {
    atual = (V.escola || V.edu.facul) && !V.trab && disp.includes('estudos') ? 'estudos'
      : palco && !V.trab && !V.escola && !V.edu.facul ? 'palco'
      : (extra.find((x) => disp.includes(x.id) && x.preferida && x.preferida()) || {}).id || disp[0];
  }
  return `${heroCarreira()}<section class="carreira ov-corpo">${pilulas('carreira', disp.map((k) => [k, nomes[k]]), atual)}${partes[atual] || ''}${MARCA_SECOES}${palco || convite ? '<span class="pc-secao ov-marca" hidden></span>' : ''}</section>`;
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

// ---------- Família (aba 'pessoas'): casal no hero, um destaque, grade e a lista de pessoas
// chamada protegida às APIs de familia2.js (se o módulo falhar, a tela segue sem o bloco)
function f2(fn) { try { return fn(); } catch (e) { console.error('familia2', e); return null; } }
function etapaCasal(p) {
  const F2 = globalThis.FAMILIA2;
  if (!p || !F2 || !F2.etapa) return null;
  return f2(() => F2.etapa(p));
}
function heroFamilia() {
  const par = parceiro();
  if (par) {
    const et = etapaCasal(par);
    let tempo;
    const tj = globalThis.FAMILIA2 && FAMILIA2.tempoJuntos ? f2(() => FAMILIA2.tempoJuntos(par)) : null;
    if (et || tj) tempo = `${et && et.ic ? `${et.ic} ` : ''}${esc((tj && tj.texto) || et.texto)}`;
    else {
      // p.desde é um ANO (casal.js / familia2.js)
      const desde = typeof par.desde === 'number' ? par.desde : par.fin && typeof par.fin.desde === 'number' ? par.fin.desde : null;
      const anos = desde !== null && desde > 1000 ? Math.max(0, anoAtual() - desde) : null;
      tempo = par.tipo === 'conjuge' ? (anos !== null ? (anos ? `Casados há ${anosTxt(anos)}` : 'Casaram este ano') : fg('Casada', 'Casado')) : 'Namorando';
    }
    return ovHero({ sec: 'familia', rot: 'Família', titulo: `${esc(V.nome)} e ${esc(par.nome)}`, sub: `${tempo} · relação ${palavraRel(par.rel)} (${par.rel}%)`, din: true,
      av: `<span class="h-casal"><span>${rosto(V, 44)}</span><span>${rosto(par, 44)}</span></span>`, cls: 'com-casal' });
  }
  if (V.idade < 16) {
    const ps = pais();
    return ovHero({ sec: 'familia', rot: 'Família', titulo: 'Sua família', sub: ps.length ? ps.map((p) => `${rotulo(p)}: ${esc(p.nome)}`).join(' · ') : 'Criado(a) pelos avós', din: V.idade >= 12,
      av: ps.length >= 2 ? `<span class="h-casal"><span>${rosto(ps[0], 44)}</span><span>${rosto(ps[1], 44)}</span></span>` : rosto(V, 48), cls: ps.length >= 2 ? 'com-casal' : '' });
  }
  return ovHero({ sec: 'familia', rot: 'Família', titulo: `Família ${esc(V.sobrenome)}`, sub: subFamilia(), av: rosto(V, 48), din: true });
}
// checklist (.ov-check): itens [rótulo, ok]
function ovCheck(id, tit, apoio, itens, bts) {
  return `<section class="ov-card ov-check" aria-labelledby="${id}"><h2 id="${id}">${tit}</h2><p>${apoio}</p>
    <ul>${itens.map(([r, ok]) => `<li><span>${r}</span><b class="${ok ? 'ok' : 'falta'}">${ok ? '✓ Pronto' : '! Falta'}</b></li>`).join('')}</ul>
    <div class="ov-bts">${bts.join('')}</div></section>`;
}
function destaqueFamilia() {
  const par = parceiro();
  const F2 = globalThis.FAMILIA2;
  const pl = par && par.tipo === 'conjuge' && F2 && F2.planejarFilho ? f2(() => F2.planejarFilho()) : null;
  const ad = F2 && F2.adocao ? f2(() => F2.adocao()) : null;
  if (ad && ad.andamento) {
    const a = ad.andamento;
    return ovDestaque({ eti: '🧸 Adoção em andamento', tit: a.faltamAnos ? `Faltam ${anosTxt(a.faltamAnos)}` : 'A criança chega este ano', txt: `${a.tipo === 'bebe' ? 'Um bebê' : 'Uma criança'} vai chegar por volta de ${a.ano}. A fila anda devagar, mas anda.`,
      prog: a.ano > a.inicio ? Math.round(((anoAtual() - a.inicio) / (a.ano - a.inicio)) * 100) : 0 });
  }
  if (pl && V.idade <= 55 && !vivos('filho').some((f) => f.idade < 2)) {
    const itens = [pl.reserva, pl.casa, pl.tempo, pl.relacao].map((x) => [`${esc(x.nome)} <small>${esc(x.texto)}</small>`, x.ok]);
    const falta = itens.filter((x) => !x[1]).length;
    const bts = [pl.podeTentar ? '<button class="ov-bt pri" data-a="tentarFilho">Tentar agora</button>' : `<button class="ov-bt pri off" disabled>${esc(pl.motivo || 'Agora não dá')}</button>`,
      pl.plano ? '<button class="ov-bt" data-a="cancelarPlano">Desfazer o plano</button>' : '<button class="ov-bt" data-a="planejarFilho">🗓️ Planejar data</button>'];
    if (F2.adotar) bts.push(`<button class="ov-bt${ad && !ad.pode ? ' off' : ''}" data-a="adotar">🧸 Adotar</button>`);
    const apoio = pl.plano ? `🗓️ Plano: bebê para ${pl.plano.ano + 0}${pl.plano.faltamAnos ? ` (em ${anosTxt(pl.plano.faltamAnos)})` : ' (este ano)'}.` : falta ? `Dá para tentar, mas ${falta === 1 ? 'uma coisa ainda pesa' : `${falta} coisas ainda pesam`}.` : 'Tudo pronto para a família crescer.';
    return ovCheck('ckFilho', '👶 Planejar um filho', apoio, itens, bts);
  }
  if (!pl && par && par.tipo === 'conjuge' && V.idade <= 50 && !vivos('filho').some((f) => f.idade < 2)) {
    const itens = [['Reserva de dinheiro', V.dinheiro >= Math.max(20000, rendaMensal() * 6)], ['Casa com espaço', !V.moraComPais], ['Relação boa', par.rel >= 60],
      ['Tempo livre no trabalho', usos('horaExtra') === 0 && usos('duro') < 2]];
    const falta = itens.filter((x) => !x[1]).length;
    const bts = [`<button class="ov-bt pri" data-a="tentarFilho">Tentar ter um filho agora</button>`];
    if (F2 && typeof F2.planejarFilho === 'function') bts.push('<button class="ov-bt" data-a="planejarFilho">Planejar data</button>');
    if (F2 && typeof F2.adotar === 'function') bts.push('<button class="ov-bt" data-a="adotar">Adotar</button>');
    return ovCheck('ckFilho', '👶 Planejar um filho', falta ? `Dá para tentar, mas ${falta === 1 ? 'uma coisa ainda pesa' : `${falta} coisas ainda pesam`}.` : 'Tudo pronto para a família crescer.', itens, bts);
  }
  const et = par && par.tipo === 'parceiro' ? etapaCasal(par) : null;
  if (et && et.proxima && V.idade >= 18) {
    const bts = [`<button class="ov-bt pri" data-a="avancarEtapa">${esc(et.proxima.t)}</button>`];
    if (et.id !== 'noivos' && par.rel > 55) bts.push('<button class="ov-bt" data-a="pedirCasamento">💍 Pedir em casamento já</button>');
    const ordem = ['namoro', 'juntos', 'noivos', 'casados'], i = ordem.indexOf(et.id);
    const itens = [['💞 Namoro', i >= 0], ['🏠 Morar junto', i >= 1], ['💍 Noivado', i >= 2], ['💒 Casamento', i >= 3]];
    return `<section class="ov-card ov-check ov-etapas" aria-labelledby="ckEtapa"><h2 id="ckEtapa">${et.ic || '💞'} ${esc(et.texto)}</h2><p>Com ${esc(par.nome)} · relação ${par.rel}%. Próximo passo: ${esc(et.proxima.nome.toLowerCase())}.</p>
      <ol class="etapas">${itens.map(([r, ok], k) => `<li class="${ok ? 'feita' : ''}${k === i ? ' atual' : ''}"${k === i ? ' aria-current="step"' : ''}>${r}</li>`).join('')}</ol>
      <div class="ov-bts">${bts.join('')}</div></section>`;
  }
  if (par && par.tipo === 'parceiro' && par.rel > 55 && V.idade >= 18) {
    const itens = [['Relação acima de 55%', par.rel > 55], ['Maior de idade', V.idade >= 18], ['Dinheiro para a festa (R$ 5 mil)', V.dinheiro >= 5000]];
    return ovCheck('ckCasar', `💍 Pedir ${esc(par.nome)} em casamento?`, 'Quanto melhor a relação, maior a chance do sim.', itens, [`<button class="ov-bt pri" data-a="pedirCasamento">Pedir em casamento</button>`]);
  }
  if (!par && V.idade >= 18 && !(V.soc && V.soc.preso)) {
    return ovDestaque({ eti: '💞 Coração livre', tit: 'Conhecer alguém', txt: 'Um app de namoro ou uma noite na balada podem mudar a sua história.',
      sim: { attr: 'data-at="app"', t: '💞 App de namoro' }, nao: V.idade >= 16 ? { attr: 'data-at="balada"', t: '🪩 Balada' } : null });
  }
  const p = pais().filter((x) => x.rel < 30).sort((a, b) => a.rel - b.rel)[0];
  if (p) return ovDestaque({ alerta: true, eti: `⚠ ${p.tipo === 'mae' ? 'Sua mãe' : 'Seu pai'} · relação ${p.rel}%`, tit: `Faz tempo que você não fala com ${esc(p.nome)}`, txt: 'Uma visita ou uma conversa já ajudam.', sim: { attr: `data-p="${p.id}"`, t: 'Visitar' } });
  return '';
}
function gradeFamilia() {
  const c = [];
  const ps = V.pessoas.filter((p) => p.tipo === 'mae' || p.tipo === 'pai');
  if (ps.length) {
    const vv = ps.filter((p) => p.vivo), baixo = vv.filter((p) => p.rel < 40).sort((a, b) => a.rel - b.rel)[0];
    const F2 = globalThis.FAMILIA2;
    const cui = F2 && F2.pais ? (f2(() => F2.pais()) || []).filter((x) => x.precisa) : [];
    const sozinho = cui.find((x) => x.modo === 'sozinho');
    const sub = cui.length ? (sozinho ? `⚠ ${esc(sozinho.nome)}, ${sozinho.idade}, sem cuidado` : `🤲 ${esc(cui[0].nomeModo)}`)
      : vv.length ? (usos('p' + vv[0].id) ? 'Visitados este ano' : 'Visitar este ano') : '🕊️ Em memória';
    c.push({ ic: '👵', tit: 'Meus pais', sub, attrs: 'data-a="pais"', sec: 'familia',
      ...(sozinho ? { selo: 'Cuidado', seloCls: 'alerta', seloRot: `${sozinho.nome} precisa de cuidado` }
        : baixo ? { selo: `! ${baixo.rel}%`, seloCls: 'alerta', seloRot: `relação com ${baixo.nome} em ${baixo.rel}%` } : {}) });
  }
  if (MODULOS.some((m) => m.telas && m.telas.arvore)) c.push({ ic: '🌳', tit: 'Árvore', sub: `${V.geracao || 1}ª geração`, attrs: 'data-fam-arvore', sec: 'familia' });
  if (MODULOS.some((m) => m.id === 'album')) {
    const n = globalThis.DESTINO && DESTINO.momentos ? DESTINO.momentos().length : 0;
    c.push({ ic: '📸', tit: 'Álbum', sub: n ? `${n} ${n === 1 ? 'momento' : 'momentos'}` : 'Os momentos ficam aqui', attrs: 'data-alb-abrir', sec: 'familia' });
  }
  if (globalThis.TESTAMENTO && V.idade >= 18) {
    const t = TESTAMENTO.estado ? TESTAMENTO.estado() : null;
    c.push({ ic: '📜', tit: 'Testamento', sub: t && t.feito ? `Feito${typeof t.idade === 'number' ? ` em ${V.anoNasc + t.idade}` : ''}` : 'Ainda não feito', attrs: 'data-ir="bens:bens"', sec: 'familia',
      ...(t && t.feito ? { selo: '✓', seloCls: 'ok', seloRot: 'testamento feito' } : {}) });
  }
  if (V.pers && MODULOS.some((m) => m.telas && m.telas.perfil)) {
    const tr = (V.pers.tracos || []).length;
    c.push({ ic: '🧬', tit: 'Você', sub: `${tr} ${tr === 1 ? 'traço' : 'traços'}${Object.keys(V.pers.vicios || {}).some((v) => V.pers.vicios[v]) ? ' · ⚠ vícios' : ''}`, attrs: 'data-pers="abrir"', sec: 'familia' });
  }
  return c.length ? `<div class="ov-grade">${c.map(ovCartao).join('')}</div>` : '';
}
// fase do filho na lista
function faseFilho(p) {
  if (!p.vivo || p.tipo !== 'filho') return '';
  if (p.idade < 3) return '🍼 bebê';
  if (p.idade < 6) return '🧸 criança';
  if (p.idade < 18) return '🎒 escola';
  if (p.fx && p.fx.facul) return '🎓 faculdade';
  return '';
}
function telaPessoas() {
  const grupos = [
    ['Família', ['conjuge', 'parceiro', 'mae', 'pai', 'filho', 'irmao', 'neto']],
    ['Amigos', ['amigo']], ['Bichos', ['pet']], ['Ex', ['ex']],
  ];
  const ids = { 'Família': 'familia', 'Amigos': 'amigos', 'Bichos': 'bichos', 'Ex': 'ex' };
  const blocos = {};
  for (const [g, tipos] of grupos) {
    const ps = V.pessoas.filter((p) => tipos.includes(p.tipo)).sort((a, b) => b.vivo - a.vivo || tipos.indexOf(a.tipo) - tipos.indexOf(b.tipo));
    if (!ps.length) continue;
    blocos[ids[g]] = [g, `<div class="list ov-lista menu">${ps.map((p) => {
      const fase = faseFilho(p);
      return ovItem({ tag: 'button', attrs: p.vivo ? `data-p="${p.id}"` : '', off: !p.vivo, cls: 'pessoa', av: p.vivo ? rosto(p, 42) : '🪦', tit: esc(nomeCompleto(p)),
        sub: `${rotulo(p)} · ${anosTxt(p.idade)}${p.vivo ? '' : ' · falecido(a)'}${fase ? ` <span class="i-tag">${fase}</span>` : ''}`,
        barra: p.vivo && p.tipo !== 'pet' ? p.rel : undefined, fim: p.vivo && p.tipo !== 'pet' ? `${p.rel}%` : '', chev: p.vivo });
    }).join('')}</div>`];
  }
  const disp = Object.keys(blocos);
  const atual = disp.includes(SUB.pessoas) ? SUB.pessoas : disp[0];
  const icones = { familia: '👪', amigos: '🤝', bichos: '🐾', ex: '💔' };
  return `${heroFamilia()}<section class="pessoas ov-corpo">
    ${destaqueFamilia()}
    ${gradeFamilia()}
    ${pilulas('pessoas', disp.map((k) => [k, `${icones[k]} ${blocos[k][0]}`]), atual)}
    ${atual ? blocos[atual][1] : '<div class="ov-lista"><p class="ov-vazio-l">Ninguém por aqui ainda.</p></div>'}
    ${MARCA_SECOES}</section>`;
}
// "Meus pais": folha com os dois
function abrirPais() {
  const ps = V.pessoas.filter((p) => p.tipo === 'mae' || p.tipo === 'pai');
  const F2 = globalThis.FAMILIA2;
  const info = F2 && F2.pais ? f2(() => F2.pais()) || [] : [];
  const cui = (id) => info.find((x) => x.id === id);
  const cuidado = info.filter((x) => x.precisa);
  modal({ titulo: '👵 Meus pais', cat: 'familia', classe: 'folha-lista',
    html: `<div class="ov-lista">${ps.map((p) => { const c = p.vivo ? cui(p.id) : null;
      return ovItem({ av: p.vivo ? rosto(p, 42) : '🪦', off: !p.vivo, tit: esc(nomeCompleto(p)),
        sub: `${rotulo(p)} · ${anosTxt(p.idade)}${p.vivo ? ` · relação ${palavraRel(p.rel)}` : ' · falecido(a)'}${c && c.precisa ? `<br>${c.modo === 'sozinho' ? '⚠ ' : '🤲 '}${esc(c.nomeModo)}${c.custo ? ` · ${esc(fmtCurto(c.custo))}/ano` : ''}` : ''}`,
        barra: p.vivo ? p.rel : undefined, fim: p.vivo ? `${p.rel}%` : '' }); }).join('')}</div>
      ${cuidado.length ? '<p class="mini muted">Depois dos 76, seus pais precisam de cuidado. Cada escolha tem custo, tempo e muda a relação.</p>' : ''}`,
    opcoes: [...cuidado.map((c) => ({ t: `🤲 Cuidado de ${c.nome}`, desc: c.nomeModo, f: () => { setTimeout(() => abrirCuidado(c.id), 0); return ''; } })),
      ...ps.filter((p) => p.vivo).map((p) => ({ t: `${p.tipo === 'mae' ? '👩' : '👨'} Falar com ${p.nome}`, f: () => { setTimeout(() => abrirPessoa(p.id), 0); return ''; } })), { t: 'Fechar', fechar: true, f: () => '' }] });
}
function abrirCuidado(id) {
  const F2 = globalThis.FAMILIA2;
  const c = F2 && F2.pais ? (f2(() => F2.pais()) || []).find((x) => x.id === id) : null;
  if (!c || !F2.MODOS || !F2.cuidar) return;
  modal({ titulo: `🤲 Cuidado de ${c.nome}`, cat: 'familia', html: `<p class="mini muted">${c.idade} anos · relação ${c.rel}% · hoje: ${esc(c.nomeModo)}.</p>`,
    opcoes: [...Object.entries(F2.MODOS).map(([m, x]) => ({ t: `${m === c.modo ? '✓ ' : ''}${x.nome}`, icone: x.ic, desc: `${x.desc}${x.custo ? ` · ${fmtCurto(x.custo)}/ano` : ' · sem custo'}`,
      ruim: m === 'sozinho', f: () => (m === c.modo ? '' : F2.cuidar(id, m)) })), { t: 'Voltar', fechar: true, f: () => '' }] });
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
  op.push({ t: 'Fechar', fechar: true, f: () => '' });
  const fase = faseFilho(p);
  modal({ titulo: nomeCompleto(p), cat: 'familia', classe: 'ficha-pessoa',
    html: `<div class="pessoa-topo">${p.tipo !== 'pet' ? anel(p.rel, 'Relação', `<span class="av-g">${rosto(p, 64)}</span>`) : `<div class="anel"><div class="anel-miolo solo"><span class="av-g">${rosto(p, 64)}</span></div></div>`}
      <div class="pt-info"><span class="tag">${rotulo(p)} · ${anosTxt(p.idade)}</span>${fase ? `<span class="mini">${fase}</span>` : ''}${p.tipo !== 'pet' ? `<b class="pt-rel">${p.rel}%</b><span class="mini">relação ${palavraRel(p.rel)}</span>` : ''}</div></div>
      <p class="ficha-uso mini">${usos(k)} de 3 interações este ano</p>`,
    opcoes: op });
}

// ---------- Fazer (subtela do Início): grades por grupo, bloqueadas no fim de cada grupo
const GRUPOS_FAZER = [
  ['Corpo e mente', ['academia', 'biblioteca', 'meditar', 'medico', 'idioma']],
  ['Vida social', ['balada', 'app', 'voluntario', 'redes', 'viagem', 'passeio']],
  ['Sorte e risco', ['loteria', 'cassino', 'plastica', 'crime']],
  ['Documentos e poder', ['autoescola', 'politica']],
];
function telaFazer() {
  const lista = ATIVIDADES.filter((a) => !a.cond || a.cond());
  const uf = usoFazer();
  const conhecidas = GRUPOS_FAZER.flatMap((g) => g[1]);
  const grupos = [...GRUPOS_FAZER, ['Outras', lista.map((a) => a.id).filter((id) => !conhecidas.includes(id))]];
  const cartao = (a) => {
    if (V.idade < a.min) return ovCartao({ ic: a.icone, tit: esc(a.nome), sub: `🔒 a partir dos ${a.min}`, bloq: true });
    const custo = V.idade < 18 && a.id === 'medico' ? 0 : a.custo;
    return ovCartao({ ic: a.icone, tit: esc(a.nome), sub: `${esc(a.desc)} · ${custo ? esc(fmtCurto(custo)) : 'grátis'}`, attrs: `data-at="${a.id}"`, ...seloUso(a.id, a.max) });
  };
  const blocos = grupos.map(([nome, ids]) => {
    const as = ids.map((id) => lista.find((a) => a.id === id)).filter(Boolean);
    if (!as.length) return '';
    const ord = [...as.filter((a) => V.idade >= a.min), ...as.filter((a) => V.idade < a.min)];
    return `${ovH(nome)}<div class="ov-grade">${ord.map(cartao).join('')}</div>`;
  }).join('');
  let dq = '';
  if (V.doencas.length) {
    const nomes = V.doencas.map((d) => (DOENCAS.find((x) => x.id === d) || { nome: d }).nome);
    const custo = V.idade < 18 ? 0 : 400;
    dq = ovDestaque({ alerta: true, eti: '🩺 Saúde', tit: `Você está com ${esc(nomes.join(' e ').toLowerCase())}`, txt: 'Sem tratar, a saúde cai mais no próximo ano.', sim: { attr: 'data-at="medico"', t: `🏥 Médico${custo ? ` · ${esc(fmtCurto(custo))}` : ''}` } });
  }
  return `${ovHero({ sec: 'fazer', voltar: { attr: 'data-ir="vida"', rot: 'Início' }, titulo: '🎯 Fazer', sub: 'O que você faz com o tempo livre deste ano', dir: `<span class="h-rot">Este ano</span><b class="h-val">${uf.usadas} de ${uf.total}</b>` })}
  <section class="fazer ov-corpo">${dq}${blocos}${MARCA_SECOES}</section>`;
}

// ---------- Morte: lápide (a tela completa, com curva e testamento, é a de destino-ui.js)
// opts (para quem quiser compor por cima): { letra, nota, frase, miolo, acoes }
function telaMorte(opts = {}) {
  const filhos = V.pessoas.filter((p) => p.vivo && p.tipo === 'filho');
  const frase = opts.frase || fraseKarma(V.karma);
  const c = S.cemiterio[0];
  return `<header class="ov-hero lapide-hero" data-sec="memoria">
      <div class="l-pedra" aria-hidden="true">🕊️</div>
      <div class="h-sub">Aqui descansa</div>
      <h1>${esc(nomeCompleto(V))}</h1>
      <div class="h-sub">${V.anoNasc} – ${anoAtual()} · viveu ${anosTxt(V.idade)} · ${esc(V.causa)}</div>
      ${opts.letra ? `<div class="letra" aria-label="Nota da vida: ${esc(opts.letra)}">${esc(opts.letra)}</div>` : ''}
      ${frase ? `<p class="l-frase">“${esc(frase)}”</p>` : ''}
    </header>
    <section class="morte ov-corpo">
    <div class="ov-card ov-kvs">
      <div class="kv"><span>Cidade</span><b>${esc(V.cidade)}</b></div>
      <div class="kv"><span>Ocupação</span><b>${esc(c ? c.cargo : '—')}</b></div>
      <div class="kv"><span>Patrimônio</span><b>${fmtCurto(patrimonio())}</b></div>
      <div class="kv"><span>Filhos</span><b>${V.pessoas.filter((p) => p.tipo === 'filho').length}</b></div>
      <div class="kv"><span>Geração</span><b>${V.geracao || 1}ª</b></div>
    </div>
    ${opts.miolo || ''}
    ${filhos.length ? cartaoHeranca(filhos) : ''}
    ${filhos.length ? `${ovH('Continuar a família')}<div class="list ov-lista">${filhos.map((f) => ovItem({ tag: 'button', attrs: `data-herdeiro="${f.id}"`, cls: 'pessoa', av: rosto(f, 42), tit: esc(f.nome), sub: `${rotulo(f)} · ${anosTxt(f.idade)}`, chev: true })).join('')}</div>` : ''}
    <div class="ov-bts">
      <button class="ov-bt pri" data-a="novaVida">🌱 Começar uma nova vida</button>
      <button class="ov-bt" data-a="verDiario">📖 Diário</button>
      ${opts.acoes || ''}
    </div>
    ${MARCA_SECOES}</section>`;
}

// Q2: de onde vem a herança de cada filho (testamento.js dá a prévia detalhada, se existir)
function cartaoHeranca(filhos) {
  const pv = globalThis.TESTAMENTO && TESTAMENTO.previa ? TESTAMENTO.previa() : null;
  if (pv) {
    const linhas = [['Patrimônio (fora empresas)', fmt(pv.bruto)], ['Imposto sobre herança', '-' + fmt(pv.imposto)], ['Custos de inventário', '-' + fmt(pv.custoInventario)]]
      .concat(pv.porHerdeiro.map((h) => [h.nome, fmt(h.valor)]));
    return `<div class="card ov-card ov-kvs"><h3>🕊️ A herança</h3>${linhas.map(([a, b]) => `<div class="kv row-between"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}${pv.nota ? `<p class="mini">${esc(pv.nota)}</p>` : ''}</div>`;
  }
  const d = divisaoPadrao(filhos, null);
  return `<div class="card ov-card ov-kvs"><h3>🕊️ A herança</h3><div class="kv row-between"><span>Patrimônio (fora empresas)</span><b>${fmt(d.bruto)}</b></div>
    <div class="kv row-between"><span>Custos e impostos de inventário (15%)</span><b>-${fmt(d.custo)}</b></div>
    <div class="kv row-between"><span>Para cada filho (${d.n})</span><b>${fmt(d.valor)}</b></div><p class="mini">As empresas vão inteiras para quem continuar a família.</p></div>`;
}

// ---------- Ajustes (aberto pelo ⚙️ do Início ou pela lápide)
function secaoConquistas() {
  if (typeof CONQUISTAS === 'undefined') return '';
  const n = CONQUISTAS.filter((c) => S.conquistas[c.id]).length;
  return `${ovH(`🏆 Conquistas <span class="ov-h-n">${n} de ${CONQUISTAS.length}</span>`)}<div class="ov-grade tres medalhas">${CONQUISTAS.map((c) => {
    const g = S.conquistas[c.id];
    return ovCartao({ ic: g ? c.icone : '🔒', tit: esc(c.nome), sub: g ? '✓ ganha' : 'não ganha', attrs: `data-conq="${c.id}"`, cls: g ? 'ganha' : 'trancada' });
  }).join('')}</div>`;
}
const TEMA_MINI = { petroleo: 'Petróleo', padrao: 'Padrão', pixel: '8-Bit', minimal: 'Minimalista' };
function telaAjustes() {
  const st = S.settings;
  const voltaRot = V && V.morto ? 'Lápide' : abaAntes === 'vida' ? 'Início' : 'Voltar';
  return `${ovHero({ sec: 'ajustes', voltar: { attr: 'data-a="fecharAjustes"', rot: voltaRot }, titulo: '⚙️ Ajustes', sub: 'Tudo fica salvo só neste aparelho' })}
  <section class="ajustes ov-corpo">
    ${ovH('🎨 Aparência')}
    <div class="ov-grade temas" role="radiogroup" aria-label="Tema">${Object.entries(THEMES).map(([id, n]) => `<button class="ov-cartao tema${st.theme === id ? ' sel' : ''}" role="radio" aria-checked="${st.theme === id}" data-theme-opt="${id}">
      <span class="tema-mini" data-t="${id}" aria-hidden="true"><i></i><i></i><i></i></span><span class="c-tit">${esc(TEMA_MINI[id] || n)}</span>${st.theme === id ? '<span class="c-selo ok" aria-hidden="true">✓</span>' : ''}</button>`).join('')}</div>
    <div class="seg modo" role="radiogroup" aria-label="Modo">${[['dark', '🌙 Escuro'], ['light', '☀️ Claro']].map(([id, n]) => `<button data-mode-opt="${id}" role="radio" aria-checked="${st.mode === id}" class="${st.mode === id ? 'sel' : ''}">${n}</button>`).join('')}</div>
    ${ovH('💾 Progresso')}
    <div class="ov-lista">
      ${ovItem({ tag: 'button', attrs: 'data-a="exportar"', av: '⬇️', tit: 'Exportar save', sub: 'Baixa um arquivo .json com tudo', chev: true })}
      <label class="ov-item item" for="importar"><span class="i-av" aria-hidden="true">⬆️</span><span class="i-c grow"><b>Importar save</b><span class="i-s">Abre um arquivo .json exportado</span></span><span class="chev" aria-hidden="true">›</span><input type="file" id="importar" accept="application/json" hidden></label>
      ${V && !V.morto ? ovItem({ tag: 'button', attrs: 'data-a="desistir"', cls: 'perigo', av: '⚠️', tit: 'Começar outra vida', sub: 'Esta vida é perdida para sempre', chev: true }) : ''}
    </div>
    ${MARCA_SECOES}
    ${secaoConquistas()}
    ${S.cemiterio.length ? `<h3 class="ov-h">🪦 Cemitério</h3><div class="list ov-lista">${S.cemiterio.map((c) => ovItem({ av: '🪦', tit: esc(c.nome),
      sub: `${c.nasc}–${c.morte} · ${anosTxt(c.idade)} · ${esc(c.cargo)} · ${esc(fmtCurto(c.patrimonio))}${c.geracao > 1 ? ` · ${c.geracao}ª geração` : ''}` })).join('')}</div>` : ''}
  </section>`;
}

// (formato antigo do cartão do chefe: mantido para quem ainda o chame)
function secaoChefe() {
  const t = V.trab;
  if (!t) return '';
  if (t.publico) {
    const c = empregoPorId(t.id), prox = t.nivel < c.cargos.length - 1 ? `próxima progressão em ${Math.max(0, 5 - t.anosCargo)} ${5 - t.anosCargo === 1 ? 'ano' : 'anos'}` : 'topo da carreira';
    return `<div class="card servidor"><b>🏛️ Servidor(a) público(a)</b><div class="mini">Estabilidade · progressão por tempo de serviço (${prox}) · aposentadoria de 80% do salário</div></div>`;
  }
  const c = t.chefe;
  if (!c) return '';
  return `<div class="card chefe"><div class="row-between"><b>${rosto(c, 28)} ${esc(c.nome)} ${esc(c.sobrenome || '')}</b><span class="tag">Chefe</span></div>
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

// ---------- Finanças (aba 'bens'): as partes que o investir-ui.js monta em sub-abas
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

// ---------- eventos da interface
let abaAntes = 'vida';
// "carreira:estudos" → aba + sub-aba
function irPara2(alvo) {
  const [t, sub] = String(alvo).split(':');
  if (sub) { if (t === 'bens') SUB.financas = sub; else SUB[t] = sub; }
  tab = t; render();
}
function rolarAte(sel) {
  const el = $(sel);
  if (!el) return;
  if (el.tagName === 'DETAILS') el.open = true;
  if (el.scrollIntoView) { try { el.scrollIntoView({ block: 'start', behavior: reduzMov() ? 'auto' : 'smooth' }); } catch (_) { /* sem suporte */ } }
}
const reduzMov = () => !!(globalThis.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
// cartão "Meu sonho" e "Como chegar lá": abre o painel Agora (destino-ui) e rola até ele
function abrirAgora() {
  if (!globalThis.__destinoUI) return;
  if (!S.settings.agoraAberto) { S.settings.agoraAberto = true; save(); render(); }
  rolarAte('#agoraBox');
}
function abrirChefe() {
  const c = V.trab && V.trab.chefe;
  if (!c) return;
  const op = (t, a) => ({ t, f: () => { setTimeout(() => acaoChefe(a), 0); return ''; } });
  modal({ titulo: `${avatar(c.sexo, c.idade)} ${c.nome}`, cat: 'salario', classe: 'folha-lista',
    html: `<p class="mini center">Chefe · afinidade ${c.rel}% (${palavraRel(c.rel)})</p>`,
    opcoes: [op(`💬 Conversar · ${usos('chefeConversar')}/2`, 'chefeConversar'), op(`🍽️ Almoço (R$ 120) · ${usos('chefeAlmoco')}/1`, 'chefeAlmoco'),
      op(`🙇 Puxar saco · ${usos('puxarSaco')}/2`, 'puxarSaco'), op(`📝 Pedir feedback · ${usos('feedback')}/1`, 'feedback'), { t: 'Fechar', fechar: true, f: () => '' }] });
}
function ligar() {
  hook('ligar');
  $$('[data-sub]').forEach((b) => (b.onclick = () => { const [g, id] = b.dataset.sub.split(':'); SUB[g] = id; render(); }));
  $$('[data-a]').forEach((b) => (b.onclick = () => clique(b.dataset.a)));
  $$('[data-ir]').forEach((b) => (b.onclick = () => { if (!modalAberto) irPara2(b.dataset.ir); }));
  $$('[data-filtro]').forEach((b) => (b.onclick = () => { diarioFiltro = b.dataset.filtro; render(); }));
  $$('[data-conq]').forEach((b) => (b.onclick = () => {
    const c = CONQUISTAS.find((x) => x.id === b.dataset.conq), g = S.conquistas[c.id];
    modal({ titulo: `${g ? c.icone : '🔒'} ${c.nome}`, texto: `${c.desc}${g ? ` Ganha por ${g.nome}, em ${g.ano}.` : ' Ainda não ganha.'}` });
  }));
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
  // ⚙️ do hero do Início (o antigo #cfgBtn do HUD)
  const cfg = $('#cfgBtn');
  if (cfg) cfg.onclick = () => { if (modalAberto) return; if (tab !== 'ajustes') abaAntes = tab === 'morte' ? 'vida' : tab; tab = 'ajustes'; render(); };
  // ⏩ Pular calmaria mora no cartão "Este ano": o tempo.js liga o botão só no init, então religamos aqui
  const pb = $('#pularBtn'), T = globalThis.__tempo;
  if (pb && T) pb.onclick = () => (T.ligado ? T.parar() : T.ligar());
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
    case 'verDiario': diarioVolta = 'morte'; tab = 'diario'; render(); break;
    case 'diario': diarioVolta = tab; tab = 'diario'; render(); break;
    case 'voltarDiario': tab = V && V.morto ? 'morte' : diarioVolta === 'diario' ? 'vida' : diarioVolta || 'vida'; render(); break;
    case 'decidir': if (!modalAberto) proximoModal(); break;
    case 'adiarSaude': adiado = { id: 'saude', idade: V.idade }; render(); break;
    case 'agora': abrirAgora(); break;
    case 'chefe': abrirChefe(); break;
    case 'pais': abrirPais(); break;
    case 'cnh': modal({ titulo: '🪪 Carteira de motorista', html: secaoCNH().replace(/^<h3>[^<]*<\/h3>/, ''), opcoes: [{ t: 'Fechar', fechar: true, f: () => '' }], classe: 'folha-lista' });
      setTimeout(() => $$('#modal [data-a="autoescola"]').forEach((b) => (b.onclick = () => { const x = $('#modal [data-o]'); if (x) x.click(); fazerAtividade('autoescola'); })), 0); break;
    case 'verVagas': rolarAte('#vagas'); break;
    case 'verNegocios': rolarAte('#abrirNeg'); break;
    case 'tentarFilho': {
      if (globalThis.FAMILIA2 && FAMILIA2.tentarAgora) { acao(() => FAMILIA2.tentarAgora(), 'familia'); break; }
      const p = parceiro();
      if (!p || p.tipo !== 'conjuge') break;
      const k = 'p' + p.id;
      if (usos(k) >= 3) { toast(`Você já passou bastante tempo com ${p.nome} este ano.`); break; }
      usar(k); acao(() => terFilho(p), 'familia'); break;
    }
    case 'pedirCasamento': {
      const p = parceiro();
      if (!p || p.tipo !== 'parceiro') break;
      const k = 'p' + p.id;
      if (usos(k) >= 3) { toast(`Você já passou bastante tempo com ${p.nome} este ano.`); break; }
      usar(k);
      acao(() => { if (p.rel > 55 && P(p.rel / 110)) return casar(p); p.rel = clamp(p.rel - 15); mod({ feliz: -8 }); return `${p.nome} disse que ainda não está pronto(a).`; }, 'familia'); break;
    }
    case 'planejarFilho': if (globalThis.FAMILIA2 && FAMILIA2.planejarData) {
      modal({ titulo: '🗓️ Planejar o bebê', cat: 'familia', html: '<p class="mini muted">Vocês combinam um ano. Até lá dá para juntar reserva, arrumar a casa e aliviar a agenda.</p>',
        opcoes: [1, 2, 3].map((n) => ({ t: `Daqui a ${anosTxt(n)} (${anoAtual() + n})`, f: () => FAMILIA2.planejarData(n) })).concat([{ t: 'Voltar', fechar: true, f: () => '' }]) });
    } break;
    case 'cancelarPlano': if (globalThis.FAMILIA2 && FAMILIA2.cancelarPlano) acao(() => FAMILIA2.cancelarPlano(), 'familia'); break;
    case 'adotar': if (globalThis.FAMILIA2 && FAMILIA2.adotar) {
      const st = FAMILIA2.adocao ? f2(() => FAMILIA2.adocao()) : null;
      if (st && !st.pode) { modal({ titulo: '🧸 Adoção', cat: 'familia', html: `<p>${st.andamento ? 'O processo já está em andamento.' : 'Para adotar, ainda falta:'}</p>${st.andamento ? '' : `<ul>${st.faltam.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`}`, opcoes: [{ t: 'Entendi', f: () => '' }] }); break; }
      modal({ titulo: '🧸 Adotar', cat: 'familia', html: `<p class="mini muted">O processo custa ${esc(fmt(st ? st.custo : 0))} e leva de 1 a 3 anos.</p>`,
        opcoes: [{ t: 'Uma criança', icone: '🧒', desc: 'espera de 1 a 2 anos', f: () => FAMILIA2.adotar('crianca') }, { t: 'Um bebê', icone: '👶', desc: 'espera de 2 a 3 anos', f: () => FAMILIA2.adotar('bebe') }, { t: 'Voltar', fechar: true, f: () => '' }] });
    } break;
    case 'avancarEtapa': { const p = parceiro(); if (globalThis.FAMILIA2 && FAMILIA2.avancar && p) acao(() => FAMILIA2.avancar(p.id), 'familia'); break; }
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
  corDoTopo();
  const mb = $('#modeBtn'); if (mb) mb.textContent = S.settings.mode === 'light' ? '🌙' : '☀️';
}

// =====================================================================
//  INTERFACE: dinheiro, tempo passando, sub-abas e anéis
//  (só exibição; não muda regras do jogo)
// =====================================================================
// Renda líquida aproximada por mês, para mostrar no hero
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

// o HUD fixo virou o hero de cada tela; hud() fica para quem ainda a chama
function hud() {
  if (!V) return;
  const dEl = $('#hDin');
  if (dEl && dEl.classList) dEl.classList.toggle('neg', V.dinheiro < 0);
}

// ---------- o tempo passando sozinho: o controle fica em modulos/tempo.js (usa AUTO e autoPara)
const AUTO = { on: false, vel: 1, t: 0 };
function autoPara() { AUTO.on = false; clearInterval(AUTO.t); AUTO.t = 0; }

// ---------- sub-abas (pílulas): linha rolável com ícone ao lado do texto (sistema §4.8)
const SUB = { carreira: null, pessoas: null };
function pilulas(grupo, itens, atual, extra = '') {
  if (itens.length < 2 && !extra) return '';
  return `<div class="sub-abas" role="tablist">${itens.map(([id, nome]) => `<button class="pilula${id === atual ? ' sel' : ''}" role="tab" aria-selected="${id === atual}" data-sub="${grupo}:${id}">${pilulaRotulo(nome)}</button>`).join('')}${extra}</div>`;
}
function pilulaRotulo(nome) {
  const i = nome.indexOf(' ');
  return i > 0 ? `<i aria-hidden="true">${nome.slice(0, i)}</i><span>${nome.slice(i + 1)}</span>` : `<span>${nome}</span>`;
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
// +1 ano: com o "Pular calmaria" ligado, o mesmo botão vira "⏸ Parar" (sistema §3.3)
$('#ageBtn').onclick = () => {
  const T = globalThis.__tempo;
  if (T && T.ligado) return T.parar();
  if (tab !== 'vida') tab = 'vida';
  envelhecer();
};
if ($('#modeBtn')) $('#modeBtn').onclick = () => { S.settings.mode = S.settings.mode === 'light' ? 'dark' : 'light'; save(); applyTheme(); };
// Esc fecha só folhas com "Fechar" ou avisos de um botão (nunca escolhe uma decisão pelo jogador)
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !modalAberto) return;
  const x = $('#modal .s-x') || ($$('#modal [data-o]').length === 1 ? $('#modal [data-o]') : null);
  if (x) { e.preventDefault(); x.click(); }
});
hook('init');
if (V && V.morto) tab = 'morte';
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
