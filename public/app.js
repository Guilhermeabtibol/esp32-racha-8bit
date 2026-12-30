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
const fmt = (n) => (n < 0 ? '-' : '') + 'R$ ' + Math.abs(Math.round(n)).toLocaleString('pt-BR');
const fmtCurto = (n) => {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e6) return `${s}R$ ${(a / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (a >= 1e4) return `${s}R$ ${Math.round(a / 1e3)} mil`;
  return fmt(n);
};

// ---------- estado
const THEMES = { padrao: 'Padrão', pixel: '8-Bit', minimal: 'Minimalista' };
const novoEstado = () => ({ settings: { theme: 'padrao', mode: 'light' }, vida: null, cemiterio: [], conquistas: {} });
let S;
try { S = Object.assign(novoEstado(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (_) { S = novoEstado(); }
let V = S.vida;

// Completa saves antigos (e vidas novas) com os campos que vieram depois
function migrar() {
  if (!S.conquistas || typeof S.conquistas !== 'object') S.conquistas = {};
  if (!Array.isArray(S.cemiterio)) S.cemiterio = [];
  if (!V) return;
  if (typeof V.karma !== 'number') V.karma = 50;
  V.invest = Object.assign({ poupanca: 0, acoes: 0, cripto: 0 }, V.invest || {});
  V.marcos = Object.assign({ loteria: false, viagens: 0, pets: 0, fundo: false }, V.marcos || {});
  if (!V.feitos) V.feitos = [];
  if (!V.acoes) V.acoes = {};
}
migrar();

const save = () => {
  S.vida = V;
  if (V) checaConquistas();
  localStorage.setItem(KEY, JSON.stringify(S));
};

let tab = 'vida';
let fila = [];          // eventos com escolha esperando resposta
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
const anoAtual = () => V.anoNasc + V.idade;

function add(texto, tipo = '') {
  let e = V.log[V.log.length - 1];
  if (!e || e.idade !== V.idade) { e = { idade: V.idade, ano: anoAtual(), linhas: [] }; V.log.push(e); }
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
const totalInvest = () => (V.invest ? V.invest.poupanca + V.invest.acoes + V.invest.cripto : 0);
const patrimonio = () => V.dinheiro + totalInvest() + V.bens.reduce((s, b) => s + valorBem(b), 0);

// =====================================================================
//  NASCER
// =====================================================================
function nascer({ nome, sobrenome, sexo, cidade }) {
  const ano = new Date().getFullYear();
  V = {
    nome, sobrenome, sexo, cidade, anoNasc: ano, idade: 0, seq: 0, geracao: 1,
    st: { feliz: R(60, 95), saude: R(70, 100), intel: R(20, 90), beleza: R(20, 90) },
    fama: 0, dinheiro: 0, log: [], pessoas: [], bens: [], doencas: [], feitos: [], acoes: {},
    escola: null, edu: { form: 0, nota: R(45, 75), facul: null, cursos: [] },
    trab: null, aposentado: false, pensao: 0, moraComPais: true, cnh: false, morto: false, causa: '',
  };
  migrar();
  criarFamilia();
  add(`Você nasceu ${sexo === 'F' ? 'menina' : 'menino'} em ${cidade}, no ano de ${ano}.`, 'big');
  const m = V.pessoas.find((p) => p.tipo === 'mae'), pai = V.pessoas.find((p) => p.tipo === 'pai');
  add(`Sua mãe é ${nomeCompleto(m)} (${m.idade} anos) e seu pai é ${nomeCompleto(pai)} (${pai.idade} anos).`);
  const irm = vivos('irmao');
  if (irm.length) add(`Você tem ${irm.length === 1 ? '1 irmão(ã)' : irm.length + ' irmãos'}: ${irm.map((i) => i.nome).join(', ')}.`);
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
  const heranca = Math.max(0, Math.round((patrimonio() * 0.85) / herdeiros.length));
  const conj = velho.pessoas.find((p) => p.tipo === 'conjuge' || p.tipo === 'parceiro');
  V = {
    nome: f.nome, sobrenome: f.sobrenome, sexo: f.sexo, cidade: velho.cidade, anoNasc: anoAtual() - f.idade,
    idade: f.idade, seq: 0, geracao: (velho.geracao || 1) + 1,
    st: { feliz: R(40, 70), saude: clamp(R(60, 100) - f.idade / 3), intel: clamp((velho.st.intel + R(10, 90)) / 2), beleza: clamp((velho.st.beleza + R(10, 90)) / 2) },
    fama: Math.round(velho.fama / 2), dinheiro: heranca, log: [], pessoas: [], bens: [], doencas: [], feitos: [], acoes: {},
    escola: null, edu: { form: f.idade >= 18 ? 2 : f.idade >= 15 ? 1 : 0, nota: R(45, 75), facul: null, cursos: [] },
    trab: null, aposentado: false, pensao: 0, moraComPais: f.idade < 18, cnh: false, morto: false, causa: '',
  };
  migrar();
  V.karma = clamp((velho.karma + 50) / 2);
  if (f.idade >= 6 && f.idade < 15) V.escola = 'fund';
  else if (f.idade >= 15 && f.idade < 18) V.escola = 'medio';
  const tipoVelho = velho.sexo === 'F' ? 'mae' : 'pai';
  V.pessoas.push({ id: ++V.seq, tipo: tipoVelho, sexo: velho.sexo, nome: velho.nome, sobrenome: velho.sobrenome, idade: velho.idade, rel: f.rel, vivo: false });
  if (conj) V.pessoas.push({ ...conj, id: ++V.seq, tipo: conj.sexo === 'F' ? 'mae' : 'pai', rel: R(50, 85) });
  herdeiros.filter((h) => h.id !== fid).forEach((h) => V.pessoas.push({ ...h, id: ++V.seq, tipo: 'irmao', rel: R(40, 80) }));
  add(`Você é ${nomeCompleto(V)}, ${V.geracao}ª geração da família.`, 'big');
  add(`${velho.nome} faleceu e deixou ${fmt(heranca)} de herança para você.`);
  tab = 'vida';
  save(); render();
}

// =====================================================================
//  O ANO PASSA
// =====================================================================
function envelhecer() {
  if (!V || V.morto || modalAberto) return;
  V.idade++;
  V.acoes = {};
  add(V.idade === 1 ? 'Você fez 1 aninho.' : `Você fez ${V.idade} anos.`, 'idade');

  anoPessoas();
  if (V.morto) return fimDoAno();
  anoEstudo();
  anoTrabalho();
  anoContas();
  anoInvest();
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
    const liquido = Math.round(t.salario * 0.85);
    din(liquido);
    add(`💼 Salário do ano (${t.cargo}): +${fmt(liquido)}`, 'money');
    t.anos++; t.anosCargo++;
    t.desemp = clamp(t.desemp + R(-7, 6));
    if (t.desemp >= 70 && t.anosCargo >= 2 && t.nivel < emp.cargos.length - 1 && P(0.55)) {
      t.nivel++; t.anosCargo = 0; t.desemp = 55;
      t.cargo = emp.cargos[t.nivel][0];
      t.salario = Math.round(emp.cargos[t.nivel][1] * (1 + R(-5, 8) / 100));
      mod({ feliz: 8 });
      add(`🎉 Você foi promovido(a) a ${t.cargo}! Novo salário: ${fmt(t.salario)}/ano.`, 'good');
    } else if (t.desemp < 15 && P(0.5)) {
      add(`📦 Você foi demitido(a) do cargo de ${t.cargo}.`, 'bad');
      mod({ feliz: -12 });
      V.trab = null;
    } else {
      t.salario = Math.round(t.salario * 1.02);
    }
  }
  if (V.aposentado) { din(V.pensao); add(`🏖️ Aposentadoria: +${fmt(V.pensao)}`, 'money'); }
  else if (V.idade === 65 && !V.trab) {
    V.aposentado = true; V.pensao = 18000;
    add('Você passou a receber a aposentadoria do INSS.');
  }
}

function anoContas() {
  if (V.idade < 18) return;
  let custo = V.moraComPais ? 3000 : 14000;
  if (!V.moraComPais && !imoveis().length) custo += 18000;
  veiculos().forEach((b) => { custo += Math.round(valorBem(b) * 0.04); b.anos++; });
  imoveis().forEach((b) => { custo += Math.round(b.valor * 0.008); b.valor = Math.round(b.valor * (1 + R(1, 6) / 100)); });
  if (V.edu.facul) custo += V.edu.facul.custo;
  custo += vivos('filho').filter((f) => f.idade < 18).length * 9000;
  din(-custo);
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
  if (V.idade >= 22 && V.idade < 65 && !V.trab && !V.edu.facul) alvo -= 10;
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
    filhos: V.pessoas.filter((p) => p.tipo === 'filho').length, geracao: V.geracao || 1 });
  S.cemiterio = S.cemiterio.slice(0, 50);
  fila = [];
  return true;
}

function anoEventos() {
  const cands = EVENTOS.filter((e) => V.idade >= e.min && V.idade <= e.max && (!e.once || !V.feitos.includes(e.id)) && (!e.cond || e.cond(V)));
  cands.sort(() => Math.random() - 0.5);
  let n = 0;
  for (const e of cands) {
    if (n >= 2) break;
    if (!P(e.p)) continue;
    n++;
    if (e.once) V.feitos.push(e.id);
    const r = e.run(V);
    if (typeof r === 'string') add(r);
    else if (r) fila.push(r);
  }
  if (!n && V.idade > 3 && P(0.5)) add(pick(ANO_CALMO), 'dim');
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
  V.pensao = Math.max(18000, Math.round(V.trab.salario * 0.45));
  add(`Você se aposentou como ${V.trab.cargo}. Aposentadoria: ${fmt(V.pensao)}/ano.`, 'good');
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

// ---------- investimentos
const INVEST = {
  poupanca: { nome: 'Poupança', icone: '🐷', desc: 'Rende ~6% ao ano, sem risco' },
  acoes: { nome: 'Ações', icone: '📈', desc: 'Rende ~9% ao ano na média, mas oscila' },
  cripto: { nome: 'Cripto', icone: '🪙', desc: 'Pode multiplicar ou virar pó' },
};
function rendimento(tipo) {
  if (tipo === 'poupanca') return 0.055 + Math.random() * 0.015;
  if (tipo === 'acoes') return 0.09 + (Math.random() + Math.random() + Math.random() - 1.5) * 0.36;
  const r = Math.random();                       // cripto
  if (r < 0.10) return -0.9;                     // média ≈ +2%/ano, com muito risco
  if (r < 0.50) return -0.2 - Math.random() * 0.4;
  if (r < 0.88) return Math.random() * 0.6;
  return 0.6 + Math.random() * 1.4;
}
function anoInvest() {
  for (const t in INVEST) {
    const v = V.invest[t];
    if (v <= 0) continue;
    const ganho = Math.round(v * rendimento(t));
    V.invest[t] = Math.max(0, v + ganho);
    if (Math.abs(ganho) >= 1) add(`${INVEST[t].icone} ${INVEST[t].nome}: ${ganho >= 0 ? '+' : ''}${fmt(ganho)} (${Math.round((ganho / v) * 100)}%)`, ganho >= 0 ? 'money' : 'bad');
  }
}
function aplicar(tipo, valor) {
  valor = Math.min(Math.round(valor), V.dinheiro);
  if (V.idade < 18) return 'Só maiores de 18 podem investir.';
  if (valor <= 0) return 'Você não tem dinheiro para aplicar.';
  din(-valor); V.invest[tipo] += valor;
  return `Você aplicou ${fmt(valor)} em ${INVEST[tipo].nome.toLowerCase()}.`;
}
function resgatar(tipo) {
  const v = V.invest[tipo];
  if (v <= 0) return 'Não há nada aplicado aí.';
  V.invest[tipo] = 0; din(v);
  return `Você resgatou ${fmt(v)} de ${INVEST[tipo].nome.toLowerCase()}.`;
}
function abrirInvest(tipo) {
  const i = INVEST[tipo], saldo = V.dinheiro;
  const valores = [1000, 10000, 100000, Math.round(saldo / 2), saldo].filter((x, k, a) => x > 0 && x <= saldo && a.indexOf(x) === k);
  modal({ titulo: `${i.icone} ${i.nome}`, texto: `${i.desc}. Aplicado: ${fmt(V.invest[tipo])}. Saldo livre: ${fmt(saldo)}.`,
    opcoes: [
      ...valores.map((x) => ({ t: x === saldo ? `Aplicar tudo (${fmtCurto(x)})` : `Aplicar ${fmtCurto(x)}`, f: () => aplicar(tipo, x) })),
      ...(V.invest[tipo] > 0 ? [{ t: `Resgatar tudo (${fmtCurto(V.invest[tipo])})`, ruim: true, f: () => resgatar(tipo) }] : []),
      { t: 'Fechar', f: () => '' },
    ] });
}

// ---------- conquistas (valem para todas as vidas do aparelho)
function checaConquistas() {
  if (!V || typeof CONQUISTAS === 'undefined') return;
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

// ---------- modal
function modal(m) { fila.push(m); if (!modalAberto) proximoModal(); }
function proximoModal() {
  const m = fila.shift();
  const box = $('#modal');
  if (!m) { modalAberto = false; box.classList.add('hidden'); return; }
  modalAberto = true;
  box.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mTit">
    <div class="alca" aria-hidden="true"></div>
    <h2 id="mTit">${esc(m.titulo || '')}</h2>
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
    proximoModal();
  }));
}
function info(titulo, texto) { modal({ titulo, texto }); }

let toastT = 0;
function toast(t) {
  const el = $('#toast'); el.textContent = t; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600);
}

// Executa uma ação: aplica, registra no diário e atualiza a tela
function acao(fn) {
  const r = fn();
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
  { id: 'autoescola', icone: '🚦', nome: 'Autoescola', desc: 'Tirar a CNH', min: 18, custo: 3200, max: 1, cond: () => !V.cnh,
    f: () => { if (P(0.5 + V.st.intel / 200)) { V.cnh = true; mod({ feliz: 6 }); return '🪪 Você passou na prova e tirou a carteira de motorista!'; } mod({ feliz: -4 }); return 'Você reprovou na prova prática. Tente de novo no ano que vem.'; } },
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
  if (custo) din(-custo);
  acao(a.f);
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
    let p = 0.55 + (V.st.intel - 50) / 150 + (V.st.beleza - 50) / 300 + sorte();
    if (emp.prova) {
      if (emp.prova.intel && V.st.intel < emp.prova.intel - R(0, 10)) return `Você reprovou na prova de ${emp.nome}.`;
      if (emp.prova.saude && V.st.saude < emp.prova.saude) return `Você reprovou no teste físico de ${emp.nome}.`;
      p += 0.2;
    }
    if (!P(clamp(p * 100, 5, 95) / 100)) { mod({ feliz: -2 }); return `A vaga em ${emp.nome} ficou com outra pessoa.`; }
    const [cargo, sal] = emp.cargos[0];
    V.trab = { id, cargo, nivel: 0, salario: Math.round(sal * (1 + R(-5, 8) / 100)), anos: 0, anosCargo: 0, desemp: 55 };
    V.aposentado = false;
    mod({ feliz: 8 });
    return `💼 Você foi contratado(a) como ${cargo}! Salário: ${fmt(V.trab.salario)}/ano.`;
  });
}

function vestibular(id) {
  const c = cursoPorId(id);
  if (usos('vest') >= 1) return toast('Só dá pra prestar vestibular uma vez por ano.');
  usar('vest');
  const p = clamp(((V.st.intel - c.dif) / 50 + 0.45 + (V.edu.nota - 60) / 200) * 100, 5, 95) / 100;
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
  const semVida = !V || tab === 'nova';
  top.classList.toggle('hidden', semVida);
  nav.classList.toggle('hidden', semVida || (V && V.morto));
  if (semVida) { view.innerHTML = telaNova(); ligarNova(); return; }
  if (V.morto && tab !== 'ajustes') tab = 'morte';
  $('#hAv').textContent = avatar(V.sexo, V.idade);
  $('#hNome').textContent = nomeCompleto(V);
  $('#hSub').textContent = `${V.idade} ${V.idade === 1 ? 'ano' : 'anos'} · ${ocupacao()}`;
  $('#hDin').textContent = fmtCurto(V.dinheiro);
  $('#hDin').classList.toggle('neg', V.dinheiro < 0);
  $$('.tabbar [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  const telas = { vida: telaVida, carreira: telaCarreira, pessoas: telaPessoas, bens: telaBens, fazer: telaFazer, ajustes: telaAjustes, morte: telaMorte };
  view.innerHTML = (telas[tab] || telaVida)();
  ligar();
  if (tab === 'vida') { const lg = $('#log'); if (lg) lg.scrollTop = lg.scrollHeight; }
}

function ocupacao() {
  if (V.morto) return 'Falecido(a)';
  if (V.trab) return V.trab.cargo;
  if (V.edu.facul) return `Universitário(a) · ${cursoPorId(V.edu.facul.curso).nome}`;
  if (V.escola === 'fund') return 'Ensino fundamental';
  if (V.escola === 'medio') return 'Ensino médio';
  if (V.escola === 'eja') return 'Supletivo';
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
    <div class="card">
      <label>Sexo</label>
      <div class="seg" id="sexo">
        <button data-s="M" class="${sexo === 'M' ? 'sel' : ''}">👦 Menino</button>
        <button data-s="F" class="${sexo === 'F' ? 'sel' : ''}">👧 Menina</button>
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
  $('#nascer').onclick = () => nascer({ nome: $('#nNome').value.trim() || nomeAleatorio(sexo), sobrenome: $('#nSob').value.trim() || pick(SOBRENOMES), sexo, cidade: $('#nCid').value });
  $('#aleatoria').onclick = () => { const s = P(0.5) ? 'M' : 'F'; nascer({ nome: nomeAleatorio(s), sobrenome: pick(SOBRENOMES), sexo: s, cidade: pick(CIDADES) }); };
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
    return `<div class="ano${linhas.length ? '' : ' vazio'}${novo && i === ult ? ' novo' : ''}"><div class="ano-h">${e.idade === 0 ? '<b>👶</b>Nascimento' : `<b>${e.idade}</b>${e.idade === 1 ? 'ano' : 'anos'}`}<span>${e.ano}</span></div>
    ${linhas.map((l) => `<p class="${l.k}">${esc(l.t)}</p>`).join('')}</div>`;
  }).join('');
  return `<section class="vida">
    <div id="log" class="log" aria-live="polite">${log}</div>
    <div class="stats card">${STATS.map((s) => `<div class="stat st-${s.id}${V.st[s.id] < 30 ? ' baixo' : ''}" title="${s.nome}"><span aria-label="${s.nome}">${s.icone}<em> ${s.nome}</em></span>${barra(V.st[s.id])}<b>${V.st[s.id]}</b></div>`).join('')}</div>
  </section>`;
}

// ---------- Carreira
function telaCarreira() {
  if (V.idade < 6) return `<section><div class="card center"><div class="big-emoji">🧸</div><p>Você ainda é pequeno(a) demais. Por enquanto, sua ocupação é brincar e crescer.</p></div></section>`;
  let h = '<section>';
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
    h += `<h3>🎓 Faculdade</h3><div class="list">${CURSOS.map((c) => {
      const feito = V.edu.cursos.includes(c.id);
      return `<div class="item"><div><b>${c.nome}</b><div class="mini">${c.anos} anos · dificuldade ${c.dif} · particular ${fmtCurto(c.custo)}/ano</div></div>
        ${feito ? '<span class="tag ok">Formado(a)</span>' : `<button class="btn small" data-vest="${c.id}">Vestibular</button>`}</div>`;
    }).join('')}</div>`;
  }
  if (V.edu.cursos.length) h += `<p class="muted">Formação: ${V.edu.cursos.map((id) => cursoPorId(id).nome).join(', ')}</p>`;
  // trabalho
  if (V.trab) {
    const t = V.trab, emp = empregoPorId(t.id);
    h += `<h3>💼 Trabalho</h3><div class="card"><div class="row-between"><b>${emp.icone} ${t.cargo}</b><span class="tag">${emp.nome}</span></div>
      <div class="mini">${fmt(t.salario)}/ano · ${t.anos} ${t.anos === 1 ? 'ano' : 'anos'} na empresa</div>
      <div class="stat"><span>Desempenho</span>${barra(t.desemp)}<b>${t.desemp}%</b></div>
      <div class="acts">
        <button class="btn" data-a="duro">💪 Trabalhar duro</button>
        <button class="btn" data-a="aumento">💰 Pedir aumento</button>
        ${V.idade >= 60 ? '<button class="btn" data-a="aposentar">🏖️ Aposentar</button>' : ''}
        <button class="btn danger" data-a="demitir">Pedir demissão</button>
      </div></div>`;
  }
  if (V.idade >= 14) {
    h += `<h3>📋 Vagas</h3><div class="list">${EMPREGOS.filter((e) => !V.trab || e.id !== V.trab.id).map((e) => {
      const falta = requisitos(e);
      return `<div class="item ${falta.length ? 'off' : ''}"><div><b>${e.icone} ${e.cargos[0][0]}</b> <span class="mini">· ${e.nome}</span>
        <div class="mini">${falta.length ? 'Precisa: ' + falta.join(', ') : `${fmt(e.cargos[0][1])}/ano · até ${e.cargos[e.cargos.length - 1][0]}`}</div></div>
        ${falta.length ? '' : `<button class="btn small" data-vaga="${e.id}">Candidatar</button>`}</div>`;
    }).join('')}</div>`;
  }
  return h + '</section>';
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
    case 'aumento': if (lim('aumento', 1)) acao(() => { if (P(t.desemp / 140)) { t.salario = Math.round(t.salario * 1.1); return `Aumento aprovado! Agora você ganha ${fmt(t.salario)}/ano.`; } t.desemp = clamp(t.desemp - 10); return 'Seu chefe negou o aumento e ficou de cara feia.'; }); break;
    case 'aposentar': acao(() => { aposentar(); return ''; }); break;
    case 'demitir': modal({ titulo: 'Pedir demissão?', texto: `Você vai deixar o cargo de ${t.cargo}.`, opcoes: [
      { t: 'Pedir demissão', ruim: true, f: () => { V.trab = null; mod({ feliz: 2 }); return 'Você pediu demissão.'; } }, { t: 'Ficar', f: () => '' }] }); break;
  }
}

// ---------- Pessoas
function telaPessoas() {
  const grupos = [
    ['Família', ['mae', 'pai', 'conjuge', 'parceiro', 'irmao', 'filho', 'neto']],
    ['Amigos', ['amigo']], ['Bichos', ['pet']], ['Ex', ['ex']],
  ];
  let h = '<section>';
  for (const [g, tipos] of grupos) {
    const ps = V.pessoas.filter((p) => tipos.includes(p.tipo)).sort((a, b) => b.vivo - a.vivo || tipos.indexOf(a.tipo) - tipos.indexOf(b.tipo));
    if (!ps.length) continue;
    h += `<h3>${g}</h3><div class="list">${ps.map((p) => `<button class="item pessoa ${p.vivo ? '' : 'off'}" ${p.vivo ? `data-p="${p.id}"` : 'disabled'}>
      <div class="av">${p.vivo ? avatarPessoa(p) : '🪦'}</div>
      <div class="grow"><b>${esc(nomeCompleto(p))}</b><div class="mini">${rotulo(p)} · ${p.idade} ${p.idade === 1 ? 'ano' : 'anos'}${p.vivo ? '' : ' · falecido(a)'}</div>
      ${p.vivo ? barra(p.rel) : ''}</div></button>`).join('')}</div>`;
  }
  return h + '</section>';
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
    if (p.tipo === 'parceiro') op.push({ t: '💔 Terminar', ruim: true, f: () => terminar(p) });
    if (p.tipo === 'conjuge') op.push({ t: '📄 Divorciar', ruim: true, f: () => terminar(p) });
  }
  op.push({ t: 'Fechar', f: () => '' });
  modal({ titulo: `${avatarPessoa(p)} ${nomeCompleto(p)}`,
    html: `<p class="mini">${rotulo(p)} · ${p.idade} ${p.idade === 1 ? 'ano' : 'anos'}</p>${p.tipo !== 'pet' ? `<div class="stat"><span>Relação</span>${barra(p.rel)}<b>${p.rel}%</b></div>` : ''}`,
    opcoes: op });
}

// ---------- Bens
function secaoInvest() {
  if (V.idade < 18) return '';
  return `<h3>💹 Investimentos</h3><div class="list">${Object.entries(INVEST).map(([id, i]) => `<div class="item">
    <div><b>${i.icone} ${i.nome}</b><div class="mini">${i.desc} · aplicado ${fmt(V.invest[id])}</div></div>
    <button class="btn small" data-inv="${id}">Gerenciar</button></div>`).join('')}</div>`;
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

function telaBens() {
  const maior = V.idade >= 18;
  let h = `<section><div class="card"><div class="row-between"><span>Saldo</span><b class="${V.dinheiro < 0 ? 'neg' : ''}">${fmt(V.dinheiro)}</b></div>
    <div class="row-between"><span>Patrimônio</span><b>${fmt(patrimonio())}</b></div></div>`;
  h += '<h3>🏠 Moradia</h3><div class="card">';
  if (imoveis().length) h += '<p>Você mora em um imóvel próprio.</p>';
  else if (V.moraComPais) h += `<p>Você mora com ${pais().length ? 'seus pais' : 'a família'}.</p>${maior ? '<button class="btn" data-a="sair">🧳 Sair de casa (aluguel R$ 18 mil/ano)</button>' : ''}`;
  else h += `<p>Você mora de aluguel.</p>${pais().length ? '<button class="btn" data-a="voltarCasa">Voltar a morar com os pais</button>' : ''}`;
  h += '</div>';
  h += secaoInvest();
  if (V.bens.length) {
    h += `<h3>📦 Seus bens</h3><div class="list">${V.bens.map((b, i) => {
      const d = b.tipo === 'veiculo' ? VEICULOS.find((x) => x.id === b.id) : IMOVEIS.find((x) => x.id === b.id);
      return `<div class="item"><div><b>${d.icone} ${d.nome}</b><div class="mini">Vale ${fmt(valorBem(b))}${b.tipo === 'veiculo' ? ` · ${b.anos} ${b.anos === 1 ? 'ano' : 'anos'} de uso` : ''}</div></div>
        <button class="btn small" data-vender="${i}">Vender</button></div>`;
    }).join('')}</div>`;
  }
  const loja = (titulo, lista, tipo) => `<h3>${titulo}</h3><div class="list">${lista.map((x) => `<div class="item ${!maior || V.dinheiro < x.preco ? 'off' : ''}">
    <div><b>${x.icone} ${x.nome}</b><div class="mini">${fmt(x.preco)}${tipo === 'veiculo' ? ' · manutenção 4%/ano' : ' · IPTU 0,8%/ano, valoriza'}</div></div>
    ${maior && V.dinheiro >= x.preco ? `<button class="btn small" data-comprar="${tipo}:${x.id}">Comprar</button>` : ''}</div>`).join('')}</div>`;
  if (!maior) h += '<p class="muted center">Você poderá comprar coisas quando fizer 18 anos.</p>';
  h += loja('🚗 Veículos', VEICULOS, 'veiculo');
  h += loja('🏡 Imóveis', IMOVEIS, 'imovel');
  return h + '</section>';
}

function comprar(chave) {
  const [tipo, id] = chave.split(':');
  const x = (tipo === 'veiculo' ? VEICULOS : IMOVEIS).find((i) => i.id === id);
  modal({ titulo: `${x.icone} ${x.nome}`, texto: `Comprar por ${fmt(x.preco)}?`, opcoes: [
    { t: 'Comprar', f: () => {
      if (V.dinheiro < x.preco) return 'Dinheiro insuficiente.';
      din(-x.preco);
      V.bens.push(tipo === 'veiculo' ? { tipo, id, nome: x.nome, compra: x.preco, anos: 0 } : { tipo, id, nome: x.nome, valor: x.preco });
      if (tipo === 'imovel') V.moraComPais = false;
      mod({ feliz: R(4, 10) });
      return `${x.icone} Compra feita: ${x.nome}!`;
    } },
    { t: 'Cancelar', f: () => '' }] });
}

function vender(i) {
  const b = V.bens[i];
  const valor = Math.round(valorBem(b) * (b.tipo === 'veiculo' ? 0.9 : 0.95));
  modal({ titulo: `Vender ${b.nome.toLowerCase()}?`, texto: `Você recebe ${fmt(valor)}.`, opcoes: [
    { t: 'Vender', ruim: true, f: () => { V.bens.splice(i, 1); din(valor); if (b.tipo === 'imovel' && !imoveis().length) V.moraComPais = false; return `Você vendeu ${b.nome.toLowerCase()} por ${fmt(valor)}.`; } },
    { t: 'Cancelar', f: () => '' }] });
}

// ---------- Atividades
function telaFazer() {
  const lista = ATIVIDADES.filter((a) => !a.cond || a.cond());
  return `<section><div class="grid">${lista.map((a) => {
    const off = V.idade < a.min;
    const custo = V.idade < 18 && a.id === 'medico' ? 0 : a.custo;
    return `<button class="tile ${off ? 'off' : ''}" ${off ? 'disabled' : `data-at="${a.id}"`}>
      <span class="ti">${a.icone}</span><b>${a.nome}</b><span class="mini">${off ? `a partir de ${a.min} anos` : `${a.desc}${custo ? ' · ' + fmtCurto(custo) : ''}`}</span></button>`;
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
    ${filhos.length ? `<h3>Continuar a família</h3><div class="list">${filhos.map((f) => `<button class="item pessoa" data-herdeiro="${f.id}">
      <div class="av">${avatarPessoa(f)}</div><div class="grow"><b>${esc(f.nome)}</b><div class="mini">${rotulo(f)} · ${f.idade} anos</div></div><span>›</span></button>`).join('')}</div>` : ''}
    <button class="btn primary big" data-a="novaVida">🌱 Começar uma nova vida</button>
    <button class="btn" data-a="verDiario">📖 Ver o diário desta vida</button>
  </section>`;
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
  $$('[data-theme-opt]').forEach((b) => (b.onclick = () => { S.settings.theme = b.dataset.themeOpt; save(); render(); }));
  $$('[data-mode-opt]').forEach((b) => (b.onclick = () => { S.settings.mode = b.dataset.modeOpt; save(); render(); }));
  const imp = $('#importar');
  if (imp) imp.onchange = async () => {
    try {
      const d = JSON.parse(await imp.files[0].text());
      if (!d || typeof d !== 'object' || !('cemiterio' in d)) throw 0;
      S = Object.assign(novoEstado(), d); V = S.vida; save(); tab = 'vida'; render(); toast('Save importado!');
    } catch (_) { toast('Arquivo inválido.'); }
  };
}

function clique(a) {
  switch (a) {
    case 'sair': acao(() => { V.moraComPais = false; mod({ feliz: 6 }); return '🧳 Você saiu da casa dos seus pais e foi morar de aluguel.'; }); break;
    case 'voltarCasa': acao(() => { V.moraComPais = true; mod({ feliz: -4 }); return 'Você voltou a morar com seus pais.'; }); break;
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
  r.dataset.theme = THEMES[S.settings.theme] ? S.settings.theme : 'padrao';
  r.dataset.mode = S.settings.mode === 'dark' ? 'dark' : 'light';
  const bg = getComputedStyle(r).getPropertyValue('--topbar-bg').trim();
  const meta = $('meta[name="theme-color"]'); if (meta && bg) meta.content = bg;
  const mb = $('#modeBtn'); if (mb) mb.textContent = S.settings.mode === 'light' ? '🌙' : '☀️';
}

// ---------- início
$$('.tabbar [data-tab]').forEach((b) => (b.onclick = () => { if (modalAberto) return; tab = b.dataset.tab; render(); }));
$('#ageBtn').onclick = () => { if (tab !== 'vida') tab = 'vida'; envelhecer(); };
$('#cfgBtn').onclick = () => { if (modalAberto) return; if (tab !== 'ajustes') abaAntes = tab === 'morte' ? 'vida' : tab; tab = 'ajustes'; render(); };
$('#modeBtn').onclick = () => { S.settings.mode = S.settings.mode === 'light' ? 'dark' : 'light'; save(); applyTheme(); };
if (V && V.morto) tab = 'morte';
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
