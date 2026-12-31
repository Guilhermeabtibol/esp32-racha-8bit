// =====================================================================
//  Módulo: desafios e minijogos
//  Desafio: um por vida, escolhido ao nascer (ou em Ajustes). Selos
//  conquistados ficam em S.selos, valendo para todas as vidas.
//  Minijogos: prova com perguntas (vestibular e concurso), entrevista
//  de emprego e negociação de salário.
// =====================================================================
'use strict';
(function () {
  function abrirModal(m) {
    fila.push(m);
    Promise.resolve().then(() => { if (!modalAberto) proximoModal(); });
  }
  function rodar(fn) {
    const a = modalAberto;
    modalAberto = true;
    try { return fn(); } finally {
      modalAberto = a;
      Promise.resolve().then(() => { if (!modalAberto && fila.length) proximoModal(); });
    }
  }
  const embaralhar = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  // ---------- desafios
  const nFilhos = () => V.pessoas.filter((p) => p.tipo === 'filho').length;
  const DESAFIOS = [
    { id: 'milionario30', icone: '💰', nome: 'Milionário antes dos 30', desc: 'Ter R$ 1 milhão de patrimônio antes de fazer 30 anos.',
      teste: () => V.idade < 30 && patrimonio() >= 1e6, falha: () => V.idade >= 30 },
    { id: 'juizPublica', icone: '⚖️', nome: 'Juiz(a) da escola pública', desc: 'Virar juiz(a) sem nunca ter estudado em escola particular.',
      teste: () => V.trab && V.trab.id === 'juiz' && !V.jogo.particular, falha: () => V.jogo.particular },
    { id: 'centenario', icone: '🎂', nome: 'Cem velinhas', desc: 'Viver até os 100 anos.', teste: () => V.idade >= 100 },
    { id: 'cincoFilhos', icone: '👨‍👩‍👧‍👦', nome: 'Casa cheia', desc: 'Ter 5 filhos.', teste: () => nFilhos() >= 5 },
    { id: 'tresEmpresas', icone: '🏢', nome: 'Magnata', desc: 'Ser dono(a) de 3 empresas ao mesmo tempo.', teste: () => (V.empresas || []).length >= 3 },
    { id: 'nuncaDemitido', icone: '🛡️', nome: 'Carteira limpa', desc: 'Chegar aos 60 anos tendo trabalhado sem nunca ser demitido(a).',
      teste: () => V.idade >= 60 && V.jogo.trabalhou && !V.jogo.demitido, falha: () => V.jogo.demitido },
    { id: 'medico25', icone: '🩺', nome: 'Doutor(a) precoce', desc: 'Formar em Medicina antes dos 25 anos.',
      teste: () => V.idade < 25 && V.edu.cursos.includes('med'), falha: () => V.idade >= 25 },
    { id: 'semVermelho', icone: '🟢', nome: 'Nunca no vermelho', desc: 'Chegar aos 60 sem nunca ficar com saldo negativo.',
      teste: () => V.idade >= 60 && !V.jogo.vermelho, falha: () => V.jogo.vermelho },
    { id: 'rentista', icone: '🏝️', nome: 'Aposentadoria precoce', desc: 'Aos 45 anos ou menos, viver sem trabalhar com R$ 3 milhões.',
      teste: () => V.idade >= 25 && V.idade <= 45 && !V.trab && patrimonio() >= 3e6, falha: () => V.idade > 45 },
    { id: 'ceo', icone: '👔', nome: 'Topo da firma', desc: 'Chegar ao cargo de CEO.', teste: () => V.trab && V.trab.cargo === 'CEO' },
    { id: 'netos', icone: '👵', nome: 'Avó/avô coruja', desc: 'Ter 6 netos.', teste: () => V.pessoas.filter((p) => p.tipo === 'neto').length >= 6 },
    { id: 'santo', icone: '😇', nome: 'Coração de ouro', desc: 'Chegar aos 60 com o karma lá em cima.', teste: () => V.idade >= 60 && V.karma >= 85, falha: () => V.idade >= 80 },
    { id: 'servidor30', icone: '🏛️', nome: 'Servidor(a) de carreira', desc: 'Completar 30 anos de serviço público.', teste: () => V.trab && V.trab.publico && V.trab.anos >= 30 },
    { id: 'imoveis5', icone: '🏘️', nome: 'Dono(a) do bairro', desc: 'Ter 5 imóveis.', teste: () => imoveis().length >= 5 },
    { id: 'mundo', icone: '🌍', nome: 'Cidadão do mundo', desc: 'Morar em 3 países (o Brasil conta).', teste: () => V.local && V.local.paises.length >= 3 },
    { id: 'poliglota', icone: '🗣️', nome: 'Poliglota', desc: 'Ficar fluente (80%) em 2 idiomas estrangeiros.',
      teste: () => V.local && Object.values(V.local.idiomas).filter((x) => x >= 80).length >= 2 },
  ];
  const desafioPorId = (id) => DESAFIOS.find((d) => d.id === id);

  function escolherDesafio(id) {
    const d = desafioPorId(id);
    V.jogo.desafio = { id, ok: false, falhou: false, desde: V.idade };
    return `🎯 Desafio aceito: ${d.nome}. ${d.desc}`;
  }
  function modalDesafios(todos) {
    const lista = todos ? DESAFIOS : embaralhar(DESAFIOS).slice(0, 4);
    return { titulo: '🎯 Escolha um desafio para esta vida', texto: 'Cumpra o desafio para ganhar um selo. É opcional.',
      opcoes: [...lista.map((d) => ({ t: `${d.icone} ${d.nome}${S.selos[d.id] ? ' ✓' : ''}`, f: () => escolherDesafio(d.id) })),
        { t: todos ? 'Cancelar' : 'Sem desafio', f: () => '' }] };
  }

  function checarDesafio() {
    const j = V.jogo;
    if (V.deus) return;   // Modo Deus (deus.js): desafios ficam congelados, sem selos
    if (!j.desafio || j.desafio.ok || j.desafio.falhou) return;
    const d = desafioPorId(j.desafio.id);
    if (!d) return;
    if (d.teste()) {
      j.desafio.ok = true;
      const novo = !S.selos[d.id];
      S.selos[d.id] = S.selos[d.id] || { nome: nomeCompleto(V), ano: anoAtual(), idade: V.idade };
      mod({ feliz: 10 });
      add(`🏅 Desafio cumprido: ${d.nome}!${novo ? ' Novo selo na coleção.' : ''}`, 'good');
      toast(`🏅 Desafio cumprido: ${d.nome}!`);
    } else if (d.falha && d.falha()) {
      j.desafio.falhou = true;
      add(`🎯 Desafio perdido: ${d.nome}.`, 'bad');
    }
  }

  function secaoAjustes() {
    if (!V) return '';
    const j = V.jogo;
    const d = j.desafio && desafioPorId(j.desafio.id);
    const n = DESAFIOS.filter((x) => S.selos[x.id]).length;
    let h = '<section class="jogo-secao"><h3>🎯 Desafio desta vida</h3><div class="card jogo-desafio">';
    if (d) {
      const st = j.desafio.ok ? '<span class="tag ok">Cumprido</span>' : j.desafio.falhou ? '<span class="tag">Perdido</span>' : '<span class="tag">Em andamento</span>';
      h += `<div class="row-between"><b>${d.icone} ${d.nome}</b>${st}</div><div class="mini">${d.desc}</div>`;
      if (j.desafio.falhou && !V.morto) h += '<button class="btn" data-jogo="desafio">Escolher outro desafio</button>';
    } else {
      h += '<p class="mini">Nenhum desafio escolhido.</p>';
      if (!V.morto) h += '<button class="btn primary" data-jogo="desafio">Escolher um desafio</button>';
    }
    h += `</div><h3>🏅 Selos (${n}/${DESAFIOS.length})</h3><div class="list">${[...DESAFIOS].sort((a, b) => !!S.selos[b.id] - !!S.selos[a.id]).map((x) => {
      const s = S.selos[x.id];
      return `<div class="item jogo-selo ${s ? '' : 'off'}"><div><b>${x.icone} ${x.nome}</b><div class="mini">${s ? `${esc(s.nome)} · ${s.ano}` : x.desc}</div></div>${s ? '<span class="tag ok">✓</span>' : ''}</div>`;
    }).join('')}</div></section>`;
    return h;
  }

  // ---------- perguntas da prova (conhecimentos gerais)
  // { p: pergunta, o: [certa, erradas...] } — as opções são embaralhadas na hora
  const PERGUNTAS = [
    { p: 'Qual é a capital do Brasil?', o: ['Brasília', 'Rio de Janeiro', 'São Paulo', 'Salvador'] },
    { p: 'Quantos estados o Brasil tem (sem contar o Distrito Federal)?', o: ['26', '25', '27', '24'] },
    { p: 'Quem escreveu "Dom Casmurro"?', o: ['Machado de Assis', 'José de Alencar', 'Carlos Drummond de Andrade', 'Graciliano Ramos'] },
    { p: 'Qual é a fórmula química da água?', o: ['H₂O', 'CO₂', 'O₂', 'H₂O₂'] },
    { p: 'Qual planeta fica mais perto do Sol?', o: ['Mercúrio', 'Vênus', 'Marte', 'Terra'] },
    { p: 'Em que ano o Brasil declarou a independência?', o: ['1822', '1808', '1889', '1500'] },
    { p: 'Quanto é 15% de 200?', o: ['30', '15', '20', '35'] },
    { p: 'Qual é o maior planeta do Sistema Solar?', o: ['Júpiter', 'Saturno', 'Netuno', 'Terra'] },
    { p: 'Qual é a raiz quadrada de 144?', o: ['12', '14', '11', '13'] },
    { p: 'Quem pintou a Mona Lisa?', o: ['Leonardo da Vinci', 'Michelangelo', 'Pablo Picasso', 'Vincent van Gogh'] },
    { p: 'Qual é o maior oceano do mundo?', o: ['Pacífico', 'Atlântico', 'Índico', 'Ártico'] },
    { p: 'Que gás as plantas absorvem do ar na fotossíntese?', o: ['Gás carbônico', 'Oxigênio', 'Nitrogênio', 'Hélio'] },
    { p: 'Em que ano foi assinada a Lei Áurea, que aboliu a escravidão no Brasil?', o: ['1888', '1822', '1850', '1891'] },
    { p: 'Qual é o maior bioma brasileiro em área?', o: ['Amazônia', 'Cerrado', 'Mata Atlântica', 'Caatinga'] },
    { p: 'Quantos lados tem um hexágono?', o: ['6', '5', '8', '7'] },
    { p: 'Qual é a unidade de medida da resistência elétrica?', o: ['Ohm', 'Volt', 'Ampère', 'Watt'] },
    { p: 'Quem formulou a teoria da relatividade?', o: ['Albert Einstein', 'Isaac Newton', 'Galileu Galilei', 'Nikola Tesla'] },
    { p: 'Qual é o plural de "cidadão"?', o: ['cidadãos', 'cidadões', 'cidadães', 'cidadãs'] },
    { p: 'Complete: "Ele é um ___ aluno."', o: ['mau', 'mal', 'mais', 'má'] },
    { p: 'Qual é, aproximadamente, a velocidade da luz no vácuo?', o: ['300 mil km/s', '300 km/s', '3 mil km/s', '30 milhões km/s'] },
    { p: 'Quanto é 2 elevado a 10?', o: ['1024', '1000', '512', '2048'] },
    { p: 'Qual é o menor número primo?', o: ['2', '1', '3', '0'] },
    { p: 'Em que ano foi proclamada a República no Brasil?', o: ['1889', '1822', '1888', '1930'] },
    { p: 'Qual é a língua oficial de Angola?', o: ['Português', 'Francês', 'Inglês', 'Espanhol'] },
    { p: 'Qual organela da célula é responsável pela respiração celular?', o: ['Mitocôndria', 'Ribossomo', 'Núcleo', 'Complexo de Golgi'] },
    { p: 'Em que continente fica o Egito?', o: ['África', 'Ásia', 'Europa', 'Oceania'] },
    { p: 'Quanto somam os ângulos internos de um triângulo?', o: ['180°', '360°', '90°', '270°'] },
    { p: 'Quem escreveu "Os Lusíadas"?', o: ['Luís de Camões', 'Fernando Pessoa', 'Eça de Queirós', 'Padre Antônio Vieira'] },
    { p: 'Qual presidente inaugurou Brasília, em 1960?', o: ['Juscelino Kubitschek', 'Getúlio Vargas', 'João Goulart', 'Jânio Quadros'] },
    { p: 'Qual é a moeda do Japão?', o: ['Iene', 'Yuan', 'Won', 'Rupia'] },
    { p: 'Qual elemento químico tem o símbolo "Fe"?', o: ['Ferro', 'Flúor', 'Fósforo', 'Frâncio'] },
    { p: 'Quantos minutos tem um dia?', o: ['1440', '1200', '3600', '2400'] },
    { p: 'Qual é o maior país da América do Sul?', o: ['Brasil', 'Argentina', 'Peru', 'Colômbia'] },
    { p: 'Qual é o antônimo de "efêmero"?', o: ['Duradouro', 'Passageiro', 'Breve', 'Rápido'] },
    { p: 'Em que ano a esquadra de Cabral chegou ao Brasil?', o: ['1500', '1492', '1530', '1549'] },
    { p: 'Qual é o osso mais longo do corpo humano?', o: ['Fêmur', 'Tíbia', 'Úmero', 'Rádio'] },
    { p: 'Quem foi a primeira mulher a presidir o Brasil?', o: ['Dilma Rousseff', 'Marina Silva', 'Benedita da Silva', 'Marta Suplicy'] },
    { p: 'Qual é o ponto mais alto do Brasil?', o: ['Pico da Neblina', 'Pico da Bandeira', 'Monte Roraima', 'Pico das Agulhas Negras'] },
    { p: 'Um carro a 60 km/h constantes percorre quantos km em 2 horas e meia?', o: ['150 km', '120 km', '160 km', '130 km'] },
    { p: 'Quem desenvolveu a primeira vacina, contra a varíola?', o: ['Edward Jenner', 'Louis Pasteur', 'Oswaldo Cruz', 'Alexander Fleming'] },
    { p: 'Quantos jogadores de cada time ficam em campo numa partida de futebol?', o: ['11', '10', '12', '9'] },
    { p: 'Qual é o resultado de 7 × 8?', o: ['56', '54', '48', '64'] },
  ];

  // Prova com 5 perguntas; ao final chama fim(acertos)
  function prova(titulo, fim) {
    const qs = embaralhar(PERGUNTAS).slice(0, 5);
    let acertos = 0;
    const passo = (k) => {
      const q = qs[k];
      const ops = embaralhar(q.o.map((t, i) => ({ t, certa: i === 0 })));
      return { titulo: `${titulo} · ${k + 1}/5`, html: `<p class="jogo-pergunta">${esc(q.p)}</p>`,
        opcoes: ops.map((o) => ({ t: o.t, f: () => {
          if (o.certa) acertos++;
          toast(o.certa ? '✅ Certa!' : `❌ Era: ${q.o[0]}`);
          if (k < 4) { fila.push(passo(k + 1)); return ''; }
          return fim(acertos);
        } })) };
    };
    return passo(0);
  }
  const bonusDeAcertos = (n) => (n - 2.5) * 0.06;   // de -0,15 a +0,15 na chance

  // ---------- entrevista de emprego
  const ENTREVISTA = [
    { p: 'Fale um pouco sobre você.', r: [['Resumo minha experiência e o que busco nesta vaga.', 1], ['Conto minha vida desde a infância.', 0], ['Ah, sei lá, sou de boa.', -1]] },
    { p: 'Qual é o seu maior defeito?', r: [['Cito um defeito real e o que faço para melhorar.', 1], ['Sou perfeccionista demais.', 0], ['Chego atrasado, mas compenso.', -1]] },
    { p: 'Por que você quer trabalhar aqui?', r: [['Conheço a empresa e ligo ao meu objetivo.', 1], ['Vi a vaga e me candidatei.', 0], ['Preciso de dinheiro, ué.', -1]] },
    { p: 'Conte um conflito que você teve e como resolveu.', r: [['Dou um exemplo com o que fiz e o resultado.', 1], ['Nunca tive conflito com ninguém.', 0], ['Falo mal do meu ex-chefe.', -1]] },
    { p: 'Onde você se vê daqui a 5 anos?', r: [['Crescendo na área, com metas claras.', 1], ['No seu lugar!', 0], ['Não faço ideia.', -1]] },
    { p: 'Como você lida com pressão e prazos?', r: [['Priorizo, organizo e aviso cedo se algo atrasar.', 1], ['Funciono melhor sob pressão.', 0], ['Eu travo.', -1]] },
    { p: 'Você tem alguma pergunta para nós?', r: [['Pergunto sobre a equipe e os desafios do cargo.', 1], ['Quantos dias de folga eu tenho?', 0], ['Não.', -1]] },
    { p: 'Qual é a sua pretensão salarial?', r: [['Um valor de mercado que pesquisei.', 1], ['Qualquer coisa serve.', 0], ['O dobro do mercado.', -1]] },
  ];
  function entrevista(nomeEmp, fim) {
    const qs = embaralhar(ENTREVISTA).slice(0, 3);
    let pontos = 0;
    const passo = (k) => {
      const q = qs[k];
      return { titulo: `🤝 Entrevista · ${nomeEmp} · ${k + 1}/3`, html: `<p class="jogo-pergunta">"${esc(q.p)}"</p>`,
        opcoes: embaralhar(q.r).map(([t, v]) => ({ t, f: () => {
          pontos += v;
          if (k < 2) { fila.push(passo(k + 1)); return ''; }
          return fim(pontos);
        } })) };
    };
    return passo(0);
  }

  // ---------- negociação de salário logo depois de ser contratado
  function negociacao(antes) {
    const t = V.trab;
    return { titulo: '📄 Proposta de salário', texto: `A empresa ofereceu ${fmt(t.salario)}/ano como ${t.cargo}. Quer negociar?`,
      opcoes: [
        { t: 'Aceitar a proposta', f: () => 'Você aceitou a proposta.' },
        { t: 'Pedir 10% a mais', f: () => {
          if (P(0.6 + (V.st.intel - 50) / 200 + sorte())) { t.salario = Math.round(t.salario * 1.1); return `🤝 Aceitaram! Seu salário ficou em ${fmt(t.salario)}/ano.`; }
          return 'Disseram que não dá, mas a proposta original continua de pé.';
        } },
        { t: 'Pedir 25% a mais', f: () => {
          if (P(0.3 + sorte())) { t.salario = Math.round(t.salario * 1.25); mod({ feliz: 4 }); return `💰 Ousadia premiada: ${fmt(t.salario)}/ano!`; }
          if (P(0.4)) { V.trab = antes; mod({ feliz: -6 }); return `😬 A empresa achou exagero e retirou a proposta.${antes ? ' Ainda bem que você não largou o emprego antigo.' : ''}`; }
          return 'Recusaram o aumento, mas a proposta original continua de pé.';
        } },
      ] };
  }

  // bônus de minijogo, usado só durante a chamada do motor
  let bonusProva = 0, bonusVaga = 0;

  MODULOS.push({
    id: 'jogo',
    init() {
      const origVest = vestibular;
      vestibular = function (id) {
        if (usos('vest') >= 1) return origVest(id);
        const c = cursoPorId(id);
        abrirModal({ titulo: `🎓 Vestibular · ${c.nome}`, texto: 'Como você quer fazer a prova?',
          opcoes: [
            { t: '📝 Responder 5 perguntas', f: () => { fila.push(prova(`📝 Vestibular`, (n) => {
              bonusProva = bonusDeAcertos(n);
              try { rodar(() => origVest(id)); } finally { bonusProva = 0; }
              return `Você acertou ${n} de 5 questões no vestibular.`;
            })); return ''; } },
            { t: '⚡ Prova rápida (sorte)', f: () => { rodar(() => origVest(id)); return ''; } },
            { t: 'Cancelar', f: () => '' },
          ] });
      };
      const origConc = prestarConcurso;
      prestarConcurso = function (id) {
        const c = concursoPorId(id);
        if (!c || reqConcurso(c).length || usos('conc_' + id) >= 1 || V.dinheiro < c.taxa) return origConc(id);
        abrirModal({ titulo: `🏛️ Concurso · ${c.nome}`, texto: `Inscrição: ${fmt(c.taxa)}. Como você quer fazer a prova?`,
          opcoes: [
            { t: '📝 Responder 5 perguntas', f: () => { fila.push(prova('📝 Concurso', (n) => {
              bonusProva = bonusDeAcertos(n);
              try { rodar(() => origConc(id)); } finally { bonusProva = 0; }
              return `Você acertou ${n} de 5 questões na prova do concurso.`;
            })); return ''; } },
            { t: '⚡ Prova rápida (sorte)', f: () => { rodar(() => origConc(id)); return ''; } },
            { t: 'Cancelar', f: () => '' },
          ] });
      };
      const origCand = candidatar;
      candidatar = function (id) {
        if (usos('vaga') >= 3) return origCand(id);
        const emp = empregoPorId(id);
        const tentar = (bonus) => {
          const antes = V.trab;
          bonusVaga = bonus;
          try { rodar(() => origCand(id)); } finally { bonusVaga = 0; }
          if (V.trab && V.trab !== antes && V.trab.id === id && !V.trab.publico) fila.push(negociacao(antes));
        };
        const ent = typeof nivelEntrada === 'function' ? nivelEntrada(emp) : { nivel: 0, motivo: '' };
        abrirModal({ titulo: `💼 Vaga · ${emp.cargos[ent.nivel][0]}`, texto: `${emp.nome}.${ent.nivel ? ` Você entraria como ${emp.cargos[ent.nivel][0]} (${ent.motivo}).` : ''} Como você quer se candidatar?`,
          opcoes: [
            { t: '🤝 Fazer a entrevista (3 perguntas)', f: () => { fila.push(entrevista(emp.nome, (pts) => {
              tentar(pts * 0.07);
              return pts >= 2 ? 'Você mandou muito bem na entrevista.' : pts <= -1 ? 'A entrevista foi um desastre.' : 'A entrevista foi razoável.';
            })); return ''; } },
            { t: '📄 Só mandar o currículo', f: () => { tentar(0); return ''; } },
            { t: 'Cancelar', f: () => '' },
          ] });
      };
    },
    migrar() {
      if (!S.selos || typeof S.selos !== 'object') S.selos = {};
      if (!V) return;
      V.jogo = Object.assign({ desafio: null, demitido: false, vermelho: false, particular: false, trabalhou: false }, V.jogo || {});
    },
    nascer() { abrirModal(modalDesafios(false)); },
    herdar() { V.jogo.desafio = null; V.jogo.demitido = false; V.jogo.vermelho = false; abrirModal(modalDesafios(false)); },
    ano() {
      const j = V.jogo;
      if (V.trab) j.trabalhou = true;
      const e = V.log[V.log.length - 1];
      if (e && e.idade === V.idade && e.linhas.some((l) => l.t.includes('foi demitido'))) j.demitido = true;
      if (V.dinheiro < 0) j.vermelho = true;
      checarDesafio();
    },
    bonusProva: () => bonusProva,
    bonusVaga: () => bonusVaga,
    secao(aba) { return aba === 'ajustes' ? secaoAjustes() : ''; },
    ligar() {
      $$('[data-jogo="desafio"]').forEach((b) => (b.onclick = () => abrirModal(modalDesafios(true))));
    },
  });

  globalThis.jogoAPI = { DESAFIOS, PERGUNTAS, escolherDesafio, checarDesafio };
})();
