// =====================================================================
//  Módulo: filhos com vida própria e árvore genealógica
//  Cada filho (pessoa tipo 'filho') ganha p.fx: atributos, escola,
//  faculdade, profissão, casamento e poupança. Quem herda a vida
//  chega com tudo isso. A linhagem de cada família fica em S.linhagem.
// =====================================================================
'use strict';
(function () {
  const ESCOLA_PART = 18000;     // mensalidade da escola particular por ano
  const CURSO_EXTRA = 3000;
  const MESADA = 2400;           // R$ 200 por mês

  // ---------- modal seguro: funciona tanto de um botão quanto de dentro de outra opção
  function abrirModal(m) {
    fila.push(m);
    Promise.resolve().then(() => { if (!modalAberto) proximoModal(); });
  }
  // roda uma função do motor que pode abrir modal, sem que ele suma
  function rodar(fn) {
    const a = modalAberto;
    modalAberto = true;
    try { return fn(); } finally {
      modalAberto = a;
      Promise.resolve().then(() => { if (!modalAberto && fila.length) proximoModal(); });
    }
  }
  globalThis.abrirModal = globalThis.abrirModal || abrirModal;
  globalThis.rodarComModal = globalThis.rodarComModal || rodar;

  // ---------- dados do filho
  function novoFx(p) {
    const base = V && V.st ? V.st : { intel: 50, beleza: 50 };
    const x = { intel: clamp((base.intel + R(10, 90)) / 2), saude: R(70, 100), beleza: clamp((base.beleza + R(10, 90)) / 2),
      feliz: R(60, 95), escola: null, nota: R(45, 75), form: 0, curso: null, facul: null, prof: null,
      casado: false, conjuge: null, poupanca: 0, pagarFacul: false, mesada: false, particularAnos: 0 };
    // filhos que já existiam antes deste módulo: avança o estudo pela idade
    if (p.idade >= 6 && p.idade < 18) x.escola = 'publica';
    if (p.idade >= 15) x.form = 1;
    if (p.idade >= 18) x.form = 2;
    if (p.idade >= 23 && P(0.45)) { x.form = 3; x.curso = escolherCurso(x).id; }
    if (p.idade >= 19) arranjarEmprego(p, x, true);
    return x;
  }
  const fxDe = (p) => p.fx || (p.fx = novoFx(p));

  function escolherCurso(x) {
    // G4 (familia2.js): o sonho do filho puxa o curso, se der para passar
    const quer = globalThis.FAMILIA2 && FAMILIA2.cursoDoSonho ? cursoPorId(FAMILIA2.cursoDoSonho(x)) : null;
    if (quer && x.intel >= quer.dif - 15) return quer;
    const ids = x.intel > 75 ? ['med', 'dir', 'eng', 'comp'] : x.intel > 55 ? ['adm', 'enf', 'comp', 'dir', 'eng'] : ['ped', 'edf', 'adm', 'enf'];
    return cursoPorId(pick(ids)) || pick(CURSOS);
  }

  function arranjarEmprego(p, x, silencioso) {
    // às vezes passa em concurso, se for estudioso
    const concs = CONCURSOS.filter((c) => p.idade >= c.idade && x.form >= c.form && (!c.curso || c.curso === x.curso) && x.intel > c.dif);
    if (concs.length && P(0.2)) {
      const c = pick(concs);
      x.prof = { id: c.id, cargo: c.cargos[0][0], nivel: 0, salario: c.cargos[0][1], anos: 0, publico: true };
      if (!silencioso) add(`🏛️ ${p.nome} passou no concurso e virou ${x.prof.cargo}!`, 'good');
      return;
    }
    let ops = EMPREGOS.filter((e) => e.id !== 'aprendiz' && !e.cnh && p.idade >= e.idade[0] && p.idade <= e.idade[1] && x.form >= e.form && (!e.curso || e.curso === x.curso) && (!globalThis.MUNDO || !MUNDO.vagaExiste || MUNDO.vagaExiste(e)));
    const daArea = ops.filter((e) => x.curso && e.curso === x.curso);
    if (daArea.length) ops = daArea;
    if (!ops.length) return;
    const e = pick(ops);
    const nivel = x.intel > 80 && e.cargos.length > 1 ? 1 : 0;
    x.prof = { id: e.id, cargo: e.cargos[nivel][0], nivel, salario: Math.round(e.cargos[nivel][1] * (1 + R(-5, 8) / 100)), anos: 0 };
    if (!silencioso) add(`💼 ${p.nome} começou a trabalhar como ${x.prof.cargo}.`);
  }

  function promover(p, x) {
    const t = x.prof;
    t.anos++;
    const emp = empregoPorId(t.id);
    if (!emp) return;
    const passos = t.publico ? t.anos % 5 === 0 : P(0.08 + x.intel / 400);
    if (passos && t.nivel < emp.cargos.length - 1) {
      t.nivel++;
      t.cargo = emp.cargos[t.nivel][0];
      t.salario = Math.round(emp.cargos[t.nivel][1] * (1 + R(-3, 6) / 100));
      if (p.rel >= 40) add(`🎉 ${p.nome} foi promovido(a) a ${t.cargo}.`);
    } else t.salario = Math.round(t.salario * 1.02);
    x.poupanca += Math.round(t.salario * 0.08);
  }

  function decidirFaculdade(p, x) {
    if (x.intel < 35 && P(0.5)) return;   // nem todo mundo quer faculdade
    const c = escolherCurso(x);
    const pFed = clamp(((x.intel - 55) / 50 + 0.35 + (x.nota - 60) / 200 + (x.particularAnos >= 6 ? 0.1 : 0)) * 100, 5, 90) / 100;
    if (P(pFed)) {
      x.facul = { curso: c.id, ano: 0, paga: false, custo: 0 };
      p.rel = clamp(p.rel + 3);
      mod({ feliz: 5 });
      add(`🎉 ${p.nome} passou na federal em ${c.nome}!`, 'good');
    } else if (x.pagarFacul) {
      x.facul = { curso: c.id, ano: 0, paga: true, custo: c.custo };
      add(`🎓 ${p.nome} começou ${c.nome} na particular. Como prometido, você paga ${fmt(c.custo)}/ano.`);
    } else {
      fila.push({ titulo: `🎓 ${p.nome} e a faculdade`, texto: `${p.nome} não passou na federal em ${c.nome}. A particular custa ${fmt(c.custo)} por ano (${c.anos} anos). Você paga?`,
        opcoes: [
          { t: 'Pagar a faculdade', f: () => { x.facul = { curso: c.id, ano: 0, paga: true, custo: c.custo }; p.rel = clamp(p.rel + 12); return `${p.nome} começou ${c.nome} na particular. Ficou muito grato(a)!`; } },
          { t: 'Não dá, vai trabalhar', f: () => { p.rel = clamp(p.rel - 6); arranjarEmprego(p, x); return `${p.nome} vai trabalhar e tentar de novo outro dia.`; } },
        ] });
    }
  }

  function anoFilho(p) {
    const x = fxDe(p);
    const i = p.idade;
    // escola
    if (i === 6 && !x.escola) { x.escola = 'publica'; add(`🎒 ${p.nome} começou a estudar na escola pública.`); }
    if (i >= 6 && i < 18) {
      if (!x.escola) x.escola = 'publica';
      if (x.escola === 'particular') {
        if (V.dinheiro >= ESCOLA_PART) { din(-ESCOLA_PART); x.particularAnos++; }
        else { x.escola = 'publica'; add(`Sem dinheiro para a mensalidade, ${p.nome} voltou para a escola pública.`, 'bad'); p.rel = clamp(p.rel - 3); }
      }
      const part = x.escola === 'particular';
      x.nota = clamp(x.nota + R(-5, 5) + (x.intel - 50) / 20 + (part ? 3 : 0));
      x.intel = clamp(x.intel + R(0, part ? 4 : 2));
    }
    if (i === 15 && x.form < 1) x.form = 1;
    if (i === 18 && x.form < 2) { x.form = 2; x.escola = null; add(`🎓 ${p.nome} terminou o ensino médio.`); decidirFaculdade(p, x); }
    // faculdade
    if (x.facul) {
      const c = cursoPorId(x.facul.curso);
      if (x.facul.paga) {
        if (V.dinheiro >= x.facul.custo) din(-x.facul.custo);
        else { add(`Você não conseguiu pagar a faculdade e ${p.nome} trancou ${c.nome}.`, 'bad'); x.facul = null; p.rel = clamp(p.rel - 8); }
      }
      if (x.facul) {
        x.facul.ano++;
        x.intel = clamp(x.intel + R(1, 3));
        if (x.facul.ano >= c.anos) {
          x.form = 3; x.curso = c.id; x.facul = null;
          mod({ feliz: 6 }); p.rel = clamp(p.rel + 5);
          add(`👩‍🎓 ${p.nome} se formou em ${c.nome}! Você ficou orgulhoso(a).`, 'good');
        }
      }
    }
    // trabalho
    if (i >= 18 && !x.facul && !x.prof && P(0.7)) arranjarEmprego(p, x);
    if (x.prof) promover(p, x);
    if (x.prof && i >= 65) { add(`🏖️ ${p.nome} se aposentou.`); x.prof = null; }
    // mesada
    if (x.mesada) {
      if (i >= 25 || V.dinheiro < MESADA) { x.mesada = false; if (i >= 25) add(`${p.nome} já é adulto(a): a mesada acabou.`); }
      else { din(-MESADA); p.rel = clamp(p.rel + 2); x.feliz = clamp(x.feliz + 3); x.poupanca += Math.round(MESADA * 0.3); }
    }
    // amor e netos
    if (!x.casado && i >= 22 && i <= 45 && P(0.1)) {
      const s = p.sexo === 'M' ? 'F' : 'M';
      x.casado = true; x.conjuge = nomeAleatorio(s); x.conjugeSexo = s;
      mod({ feliz: 4 });
      add(`💒 ${p.nome} se casou com ${x.conjuge}.`, 'good');
    }
    if (x.casado && i >= 23 && i <= 42 && P(0.1)) {
      const s = P(0.5) ? 'M' : 'F';
      const n = novaPessoa('neto', { sexo: s, idade: 0, sobrenome: p.sobrenome, rel: R(60, 90) });
      n.paiId = p.id;
      mod({ feliz: 6 });
      add(`👶 ${p.nome} teve ${s === 'M' ? 'um menino' : 'uma menina'}: ${n.nome}. Você virou ${V.sexo === 'F' ? 'avó' : 'avô'}${vivos('neto').length > 1 ? ' de novo' : ''}!`, 'good');
    }
    // filho bem de vida ajuda os pais idosos
    if (V.idade >= 68 && x.prof && p.rel >= 60 && P(0.2)) {
      const v = Math.round(x.prof.salario * 0.05 / 100) * 100;
      din(v); add(`💝 ${p.nome} te deu ${fmt(v)} para ajudar nas despesas.`, 'good');
    }
    x.feliz = clamp(x.feliz + ((55 + p.rel / 5) - x.feliz) * 0.2);
  }

  // ---------- ficha e ações do filho (substitui o modal genérico de pessoa)
  function fichaHtml(p, x) {
    const linhas = [];
    if (x.escola) linhas.push(`🏫 Escola ${x.escola === 'particular' ? 'particular' : 'pública'} · notas ${x.nota}`);
    if (x.facul) { const c = cursoPorId(x.facul.curso); linhas.push(`🎓 ${c.nome} · ${x.facul.ano + 1}º de ${c.anos} anos${x.facul.paga ? ' (você paga)' : ' (federal)'}`); }
    else if (x.form === 3 && x.curso) linhas.push(`🎓 Formado(a) em ${cursoPorId(x.curso).nome}`);
    if (x.prof) linhas.push(`💼 ${x.prof.cargo} · ${fmtCurto(x.prof.salario)}/ano`);
    if (x.casado) linhas.push(`💍 Casado(a) com ${esc(x.conjuge)}`);
    const netos = V.pessoas.filter((n) => n.tipo === 'neto' && n.paiId === p.id && n.vivo).length;
    if (netos) linhas.push(`👶 ${netos} ${netos === 1 ? 'filho' : 'filhos'}`);
    if (x.pagarFacul && !x.facul && x.form < 3) linhas.push('🤝 Você prometeu pagar a faculdade');
    if (x.mesada) linhas.push('💵 Recebe mesada');
    const f2 = globalThis.FAMILIA2 && FAMILIA2.filho ? FAMILIA2.filho(p) : null;   // G4: talento e sonho
    if (f2 && f2.talento) linhas.push(`${f2.talento.ic} Talento: ${esc(f2.talento.nome)} (${f2.talento.nivel}%)${f2.incentivo ? ' · com aulas' : ''}`);
    if (f2 && f2.sonho) linhas.push(`${f2.sonho.ic} Sonho: ${esc(f2.sonho.nome)}${f2.sonho.ok ? ' ✓ realizado' : ''}`);
    if (p.adotado) linhas.push('🧸 Adotado(a)');
    const at = [['intel', '🧠 Inteligência'], ['saude', '❤️ Saúde'], ['beleza', '✨ Aparência'], ['feliz', '😊 Felicidade']];
    return `<div class="fam-ficha"><p class="mini">${rotulo(p)} · ${p.idade} ${p.idade === 1 ? 'ano' : 'anos'}</p>
      <div class="stat"><span>Relação</span>${barra(p.rel)}<b>${p.rel}%</b></div>
      ${at.map(([k, n]) => `<div class="stat"><span>${n}</span>${barra(x[k])}<b>${x[k]}%</b></div>`).join('')}
      ${linhas.length ? `<ul class="fam-linhas mini">${linhas.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}</div>`;
  }

  function abrirFilho(p, original) {
    const x = fxDe(p);
    const k = 'fx' + p.id;
    const lim = () => { if (usos(k) >= 3) { toast(`Você já fez bastante coisa com ${p.nome} este ano.`); return false; } usar(k); return true; };
    const op = [];
    const i = p.idade;
    if (i >= 6 && i < 18) op.push({ t: '📚 Ajudar nos estudos', f: () => lim() ? (x.nota = clamp(x.nota + R(4, 9)), x.intel = clamp(x.intel + R(0, 2)), p.rel = clamp(p.rel + 3), mod({ feliz: -1 }), `Você ajudou ${p.nome} com a lição de casa.`) : '' });
    if (i >= 5 && i < 18) {
      if (x.escola === 'particular') op.push({ t: '🏫 Passar para a escola pública', f: () => { x.escola = 'publica'; return `${p.nome} vai para a escola pública no próximo ano.`; } });
      else op.push({ t: `🏫 Escola particular (${fmtCurto(ESCOLA_PART)}/ano)`, f: () => { x.escola = 'particular'; p.rel = clamp(p.rel + 2); return `${p.nome} vai estudar em escola particular. Mensalidade: ${fmt(ESCOLA_PART)}/ano.`; } });
    }
    if (i < 18 && x.form < 3 && !x.facul) op.push(x.pagarFacul
      ? { t: '🎓 Desistir de pagar a faculdade', f: () => { x.pagarFacul = false; p.rel = clamp(p.rel - 5); return `Você avisou ${p.nome} que não vai poder pagar a faculdade.`; } }
      : { t: '🎓 Prometer pagar a faculdade', f: () => { x.pagarFacul = true; p.rel = clamp(p.rel + 5); return `Você prometeu pagar a faculdade de ${p.nome} se não passar na federal.`; } });
    if (x.facul && x.facul.paga) op.push({ t: '🎓 Parar de pagar a faculdade', ruim: true, f: () => { const c = cursoPorId(x.facul.curso); x.facul = null; p.rel = clamp(p.rel - 15); return `${p.nome} teve que trancar ${c.nome}.`; } });
    if (i >= 8) op.push({ t: `🧑‍🏫 Pagar curso extra (${fmtCurto(CURSO_EXTRA)})`, off: V.dinheiro < CURSO_EXTRA, f: () => { if (!lim()) return ''; din(-CURSO_EXTRA); x.intel = clamp(x.intel + R(3, 8)); x.feliz = clamp(x.feliz + 2); return `${p.nome} fez um curso de ${pick(['inglês', 'programação', 'música', 'robótica', 'redação', 'xadrez'])}.`; } });
    if (i >= 6 && i < 25) op.push(x.mesada
      ? { t: '💵 Cortar a mesada', f: () => { x.mesada = false; p.rel = clamp(p.rel - 6); return `Você cortou a mesada de ${p.nome}.`; } }
      : { t: '💵 Dar mesada (R$ 200/mês)', f: () => { x.mesada = true; p.rel = clamp(p.rel + 4); return `${p.nome} vai receber mesada todo mês.`; } });
    if (i >= 18) op.push({ t: '💸 Dar R$ 10 mil', off: V.dinheiro < 10000, f: () => { if (!lim()) return ''; din(-10000); x.poupanca += 10000; p.rel = clamp(p.rel + 8); return `Você deu R$ 10.000 para ${p.nome}.`; } });
    if (x.talento && i < 25 && globalThis.FAMILIA2) op.push({ t: x.incentivo ? '🌟 Parar as aulas do talento' : `🌟 Incentivar o talento (${fmtCurto(3000)}/ano)`, off: !x.incentivo && V.dinheiro < 3000, f: () => FAMILIA2.incentivar(p.id) });
    op.push({ t: '💬 Conversar', f: () => lim() ? (p.rel = clamp(p.rel + R(3, 7)), x.feliz = clamp(x.feliz + 3), `Você e ${p.nome} conversaram sobre ${pick(['a escola', 'o futuro', 'amigos', 'sonhos', 'a vida', 'futebol'])}.`) : '' });
    if (i >= 3 && i < 18) op.push({ t: '🚫 Colocar de castigo', f: () => lim() ? (x.nota = clamp(x.nota + R(0, 4)), p.rel = clamp(p.rel - R(4, 10)), x.feliz = clamp(x.feliz - 5), `${p.nome} ficou de castigo, sem celular.`) : '' });
    op.push({ t: '👥 Mais opções', f: () => { rodar(() => original(p.id)); return ''; } });
    op.push({ t: 'Fechar', f: () => '' });
    abrirModal({ titulo: `${avatarPessoa(p)} ${nomeCompleto(p)}`, html: fichaHtml(p, x), opcoes: op });
  }

  // ---------- linhagem
  function registrarMorte() {
    if (!V || !V.fam) return;
    S.linhagem = S.linhagem || {};
    const lista = S.linhagem[V.fam.id] || (S.linhagem[V.fam.id] = []);
    if (lista.some((g) => g.geracao === (V.geracao || 1) && g.nome === nomeCompleto(V))) return;
    const conj = V.pessoas.filter((p) => p.tipo === 'conjuge').map((p) => p.nome);
    lista.push({ geracao: V.geracao || 1, nome: nomeCompleto(V), sexo: V.sexo, nasc: V.anoNasc, morte: anoAtual(), idade: V.idade,
      causa: V.causa, cargo: V.trab ? V.trab.cargo : V.aposentado ? 'Aposentado(a)' : (S.cemiterio[0] && S.cemiterio[0].cargo) || '—',
      patrimonio: patrimonio(), cidade: V.cidade, conjuge: conj.join(', '),
      filhos: V.pessoas.filter((p) => p.tipo === 'filho').map((p) => ({ nome: p.nome, vivo: p.vivo, idade: p.idade })), herdeiro: null,
      // fase 3: nota da vida (para a nota da dinastia e o Mural de Lendas)
      ...(S.cemiterio[0] && S.cemiterio[0].deus ? { deus: true } : {}),   // vida no Modo Deus: sem nota na árvore
      ...(S.cemiterio[0] && !S.cemiterio[0].deus && typeof S.cemiterio[0].nota === 'number' ? { nota: S.cemiterio[0].nota, letra: S.cemiterio[0].letra, titulo: S.cemiterio[0].titulo } : {}) });
    S.familias = S.familias || {};
    S.familias[V.fam.id] = Object.assign(S.familias[V.fam.id] || { sobrenome: V.sobrenome, inicio: V.fam.inicio }, { fim: anoAtual() });
  }

  // depois da morte o motor força a tela 'morte', então a árvore é desenhada direto
  function mostrarArvore() {
    if (V.morto) { $('#view').innerHTML = telaArvore(); ligar(); return; }
    tab = 'arvore'; render();
  }

  let arvoreFam = null;   // família exibida na árvore (null = a atual)
  let arvoreVolta = 'pessoas';
  function telaArvore() {
    S.linhagem = S.linhagem || {};
    const fid = arvoreFam || (V.fam && V.fam.id);
    const gens = (S.linhagem[fid] || []).slice().sort((a, b) => a.geracao - b.geracao);
    const atual = fid === (V.fam && V.fam.id) && !V.morto;
    let h = `<section class="fam-arvore"><h3>🌳 Árvore da família ${esc(fid === (V.fam && V.fam.id) ? V.fam.sobrenome || V.sobrenome : (S.familias && S.familias[fid] ? S.familias[fid].sobrenome : ''))}</h3>`;
    if (!gens.length && !atual) h += '<div class="card">Nenhuma geração registrada ainda.</div>';
    h += '<div class="fam-geracoes">';
    for (const g of gens) {
      h += `<div class="card fam-gen"><div class="row-between"><span class="tag">${g.geracao}ª geração</span><span class="mini">${g.nasc}–${g.morte}</span></div>
        <b><span class="fam-av">${avatar(g.sexo, g.idade)}</span> ${esc(g.nome)}</b>
        <div class="mini">${[g.cargo && g.cargo !== '—' ? esc(g.cargo) : '', fmtCurto(g.patrimonio), `viveu ${g.idade} anos`, esc(g.causa || '')].filter(Boolean).join(' · ')}</div>
        ${g.conjuge ? `<div class="mini">💍 ${esc(g.conjuge)}</div>` : ''}
        ${g.filhos.length ? `<div class="fam-filhos">${g.filhos.map((f) => `<span class="tag ${g.herdeiro === f.nome ? 'ok fam-herdeiro' : ''}">${g.herdeiro === f.nome ? '⬇️ ' : ''}${esc(f.nome)}</span>`).join(' ')}</div>` : '<div class="mini">Sem filhos</div>'}
      </div>`;
    }
    if (atual) {
      const fs = V.pessoas.filter((p) => p.tipo === 'filho');
      h += `<div class="card fam-gen fam-atual"><div class="row-between"><span class="tag ok">${V.geracao || 1}ª geração · você</span><span class="mini">${V.anoNasc}–hoje</span></div>
        <b><span class="fam-av">${avatar(V.sexo, V.idade)}</span> ${esc(nomeCompleto(V))}</b><div class="mini">${esc(ocupacao())} · ${V.idade} anos · ${fmtCurto(patrimonio())}</div>
        ${fs.length ? `<div class="fam-filhos">${fs.map((f) => `<span class="tag">${f.vivo ? '' : '🪦 '}${esc(f.nome)} (${f.idade})</span>`).join(' ')}</div>` : ''}
      </div>`;
    }
    h += '</div>';
    const outras = Object.keys(S.linhagem).filter((k) => k !== fid && S.linhagem[k].length);
    if (outras.length) {
      h += `<details class="secao"><summary><h3>📜 Outras famílias</h3><span class="mini">${outras.length}</span></summary><div class="list">${outras.map((k) => {
        const l = S.linhagem[k]; const f = (S.familias || {})[k] || {};
        return `<button class="item" data-fam-ver="${k}"><div><b>Família ${esc(f.sobrenome || l[0].nome.split(' ').pop())}</b><div class="mini">${l.length} ${l.length === 1 ? 'geração' : 'gerações'} · ${l[0].nasc}–${l[l.length - 1].morte}</div></div><span>›</span></button>`;
      }).join('')}</div></details>`;
    }
    if (arvoreFam && V.fam && arvoreFam !== V.fam.id) h += '<button class="btn" data-fam-ver="">Ver a minha família</button>';
    h += '<button class="btn" data-fam-voltar>‹ Voltar</button></section>';
    return h;
  }

  MODULOS.push({
    id: 'familia',
    init() {
      // o evento genérico de netos fica raro: os netos agora vêm dos casamentos dos filhos
      const ev = EVENTOS.find((e) => e.id === 'neto');
      if (ev) ev.p = 0.04;
      const orig = abrirPessoa;
      abrirPessoa = function (id) {
        const p = V && V.pessoas.find((x) => x.id === id);
        if (p && p.tipo === 'filho' && p.vivo) return abrirFilho(p, orig);
        return orig(id);
      };
      const origMorrer = morrer;
      morrer = function (causa) { const r = origMorrer(causa); registrarMorte(); return r; };
    },
    migrar() {
      if (!S.linhagem) S.linhagem = {};
      if (!S.familias) S.familias = {};
      if (!V) return;
      if (!V.fam) V.fam = { id: 'f' + Date.now().toString(36) + R(100, 999), inicio: V.anoNasc, sobrenome: V.sobrenome };
      V.pessoas.forEach((p) => { if (p.tipo === 'filho' && !p.fx) p.fx = novoFx(p); });
    },
    nascer() { V.fam = { id: 'f' + Date.now().toString(36) + R(100, 999), inicio: V.anoNasc, sobrenome: V.sobrenome }; },
    herdar(velho, f) {
      V.fam = { id: (velho.fam && velho.fam.id) || V.fam.id, inicio: (velho.fam && velho.fam.inicio) || velho.anoNasc, sobrenome: (velho.fam && velho.fam.sobrenome) || velho.sobrenome };
      const lista = (S.linhagem || {})[V.fam.id];
      if (lista && lista.length) lista[lista.length - 1].herdeiro = f.nome;
      const x = f.fx;
      if (!x) return;
      V.st.intel = x.intel; V.st.saude = Math.max(30, x.saude); V.st.beleza = x.beleza; V.st.feliz = clamp((x.feliz + V.st.feliz) / 2);
      V.edu.nota = x.nota;
      V.edu.form = Math.max(V.edu.form, x.form);
      if (x.curso) V.edu.cursos = [x.curso];
      if (x.facul) V.edu.facul = { curso: x.facul.curso, ano: x.facul.ano, custo: x.facul.paga ? x.facul.custo : 0 };
      if (V.jogo) V.jogo.particular = x.particularAnos > 0;
      if (x.prof) {
        V.trab = { id: x.prof.id, cargo: x.prof.cargo, nivel: x.prof.nivel, salario: x.prof.salario, anos: x.prof.anos, anosCargo: 0, desemp: 60 };
        if (x.prof.publico) V.trab.publico = true; else criarChefe(V.trab);
        add(`💼 Você continua trabalhando como ${x.prof.cargo}.`);
      }
      if (x.poupanca) { din(x.poupanca); add(`🐷 Você já tinha ${fmt(x.poupanca)} guardados.`); }
      if (x.casado && x.conjuge) novaPessoa('conjuge', { nome: x.conjuge, sexo: x.conjugeSexo || (f.sexo === 'M' ? 'F' : 'M'), idade: clamp(f.idade + R(-3, 3), 18, 110), rel: R(55, 85) });
      velho.pessoas.filter((n) => n.tipo === 'neto' && n.paiId === f.id).forEach((n) => {
        const c = { ...n, id: ++V.seq, tipo: 'filho', rel: R(65, 95) };
        delete c.paiId;
        c.fx = n.fx || novoFx(c);
        V.pessoas.push(c);
      });
    },
    ano() { if (V.idade >= 1) vivos('filho').forEach(anoFilho); },
    telas: { arvore: telaArvore },
    secao(aba) {
      if (aba === 'pessoas') return `<section class="fam-acesso"><button class="btn fam-btn-arvore" data-fam-arvore>🌳 Árvore genealógica</button></section>`;
      if (aba === 'morte') return `<section class="fam-acesso"><button class="btn fam-btn-arvore" data-fam-arvore>🌳 Ver a árvore da família</button></section>`;
      return '';
    },
    ligar() {
      $$('[data-fam-arvore]').forEach((b) => (b.onclick = () => { arvoreVolta = tab; arvoreFam = null; mostrarArvore(); }));
      $$('[data-fam-ver]').forEach((b) => (b.onclick = () => { arvoreFam = b.dataset.famVer || null; mostrarArvore(); }));
      $$('[data-fam-voltar]').forEach((b) => (b.onclick = () => { tab = V.morto ? 'morte' : arvoreVolta; arvoreFam = null; render(); }));
    },
  });

  globalThis.famTelaArvore = telaArvore;   // usado nos testes
})();
