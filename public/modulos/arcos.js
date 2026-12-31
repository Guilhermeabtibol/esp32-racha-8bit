// =====================================================================
//  Módulo: arcos (histórias em capítulos com personagens que voltam)
//  Estado em V.arcos = { ativos: [{ id, cap, prox, pessoaId, dados, desde }],
//  fim: [{ id, desfecho, idade, pessoaId, nome }], iniciados: [ids], ultCap }.
//  Cada personagem é uma pessoa real de V.pessoas, marcada com p.arco e p.papel.
//  No máximo 2 arcos ativos e 1 capítulo por ano. Expõe globalThis.ARCOS.
// =====================================================================
'use strict';
(function () {
  const MAX_ATIVOS = 2;
  const ga = (p, m, f) => (p && p.sexo === 'F' ? f : m);   // gênero do personagem
  const gv = (m, f) => (V.sexo === 'F' ? f : m);            // gênero do jogador
  const pessoa = (a) => V.pessoas.find((p) => p.id === a.pessoaId);
  const reg = (m) => { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); };
  const naoTrilhado = (t) => { if (globalThis.DESTINO && DESTINO.caminho) DESTINO.caminho(t); };
  const estaPresoAgora = () => !!(V.soc && V.soc.preso);
  const comprometido = () => parceiro();
  const def = (id) => DEFS.find((d) => d.id === id);

  function marcar(p, arcoId, papel) { p.arco = arcoId; p.papel = papel; return p; }

  // ---------- fim de um arco
  function encerrar(a, desfecho, m) {
    const A = V.arcos, p = pessoa(a), d = def(a.id);
    A.ativos = A.ativos.filter((x) => x !== a);
    A.fim.push({ id: a.id, desfecho, idade: V.idade, pessoaId: a.pessoaId, nome: p ? p.nome : '' });
    if (p) p.arcoFim = true;
    if (m) reg({ icone: m.icone || d.icone, texto: m.texto, peso: m.peso || 4, tipo: 'arco' });
  }
  function abandonar(a, textoCaminho) {
    const A = V.arcos, p = pessoa(a);
    A.ativos = A.ativos.filter((x) => x !== a);
    A.fim.push({ id: a.id, desfecho: 'abandonado', idade: V.idade, pessoaId: a.pessoaId, nome: p ? p.nome : '' });
    if (p) p.arcoFim = true;
    if (textoCaminho) naoTrilhado(textoCaminho);
  }

  // =====================================================================
  //  1 · O(A) RIVAL
  // =====================================================================
  const rival = {
    id: 'rival', icone: '🥊', total: 4, p: 0.2,
    nome: (p) => ga(p, 'O rival', 'A rival'),
    pode: () => V.idade >= 7 && V.idade <= 14 && !!V.escola,
    iniciar(a) {
      const p = marcar(novaPessoa('amigo', { idadeBase: V.idade, rel: R(10, 25) }), 'rival', ['Rival', 'Rival']);
      a.pessoaId = p.id; a.dados = { r: 0 };
      const sit = pick(['na corrida do recreio', 'no campeonato de figurinha', 'na prova de matemática', 'na eleição de representante de turma']);
      const prov = pick(['"Você não ganha nem no par ou ímpar."', '"Vou te deixar comendo poeira."', '"Pode ir treinando para ser o segundo lugar."']);
      return { texto: `${p.nome} te desafiou ${sit}, na frente da turma inteira: ${prov}`,
        opcoes: [
          { t: 'Aceitar o desafio, no limpo', f: () => { a.dados.r += 1; const ok = P(0.45 + (V.st.intel + V.st.saude - 100) / 300); mod({ feliz: ok ? 6 : -3 }); return ok ? `Você venceu ${p.nome}. ${ga(p, 'Ele', 'Ela')} apertou sua mão, emburrado(a), mas apertou.` : `${p.nome} venceu. Você exigiu revanche, ${ga(p, 'ele', 'ela')} riu e disse "quando quiser".`; } },
          { t: 'Dar o troco com uma zoeira', f: () => { a.dados.r -= 1; mod({ feliz: 3 }); p.rel = clamp(p.rel - 8); return `Você inventou um apelido para ${p.nome}. A turma riu. ${ga(p, 'Ele', 'Ela')} não.`; } },
          { t: 'Chamar para dividir o lanche', f: () => { if (P(0.55)) { a.dados.r += 2; p.rel = clamp(p.rel + 15); return `${p.nome} aceitou metade do seu sanduíche, desconfiado(a). Uma trégua de recreio.`; } a.dados.r -= 1; return `${p.nome} recusou e derrubou seu suco "sem querer".`; } },
        ] };
    },
    proximo: (a) => [null, Math.max(V.idade + 2, R(17, 18)), Math.max(V.idade + 6, R(27, 33)), Math.max(V.idade + 8, R(42, 50))][a.cap],
    caps: {
      2(a, p) {
        if (V.idade <= 20 && (V.escola || V.edu.form >= 2)) {
          return { texto: `${p.nome} vai prestar o mesmo vestibular que você e anda contando para todo mundo que vai passar na sua frente.`,
            opcoes: [
              { t: 'Estudar em dobro', f: () => { V.edu.nota = clamp(V.edu.nota + 8); mod({ intel: 2, feliz: -2 }); return `Você trocou a balada pelos simulados. ${p.nome} vai ter trabalho.`; } },
              { t: `Montar um grupo de estudos com ${p.nome}`, f: () => { a.dados.r += 2; p.rel = clamp(p.rel + 15); V.edu.nota = clamp(V.edu.nota + 4); return `Vocês viraram a noite estudando juntos. Quem diria: ${p.nome} explica bem.`; } },
              { t: `Espalhar que ${p.nome} cola nas provas`, f: () => { a.dados.r -= 2; karma(-4); p.rel = clamp(p.rel - 15); return 'O boato pegou. Você ganhou uma vantagem e uma inimizade de estimação.'; } },
            ] };
        }
        return { texto: `Você esbarrou com ${p.nome} na rua. ${ga(p, 'Ele', 'Ela')} olhou de cima a baixo e disse: "Ainda nessa vida?"`,
          opcoes: [
            { t: 'Responder com elegância', f: () => { a.dados.r += 1; return `Você sorriu e perguntou da família de ${p.nome}. Desarmou na hora.`; } },
            { t: 'Responder à altura', f: () => { a.dados.r -= 1; mod({ feliz: 2 }); return 'A resposta saiu afiada. Doeu nos dois.'; } },
          ] };
      },
      3(a, p) {
        if (V.trab && !V.trab.publico) {
          const t = V.trab;   // o modal pode ser respondido depois de o emprego acabar
          t.chefe = { nome: p.nome, sobrenome: p.sobrenome, sexo: p.sexo, idade: p.idade, rel: a.dados.r >= 1 ? R(55, 70) : R(15, 30) };
          return { texto: `Primeiro dia da chefia nova em ${empregoPorId(t.id).nome}: é ${p.nome}. Isso mesmo. ${p.nome} do recreio agora é ${ga(p, 'seu chefe', 'sua chefe')}.`,
            opcoes: [
              { t: 'Propor uma trégua', f: () => { a.dados.r += 1; t.chefe.rel = clamp(t.chefe.rel + 12); return `"Passado é passado", disse ${p.nome}. Você quase acreditou.`; } },
              { t: 'Puxar o tapete na primeira reunião', f: () => { a.dados.r -= 2; karma(-3); t.desemp = clamp(t.desemp + R(-10, 12)); t.chefe.rel = clamp(t.chefe.rel - 15); return `Você apontou um erro de ${p.nome} na frente da diretoria. Guerra declarada.`; } },
              { t: 'Engolir em seco e trabalhar', f: () => { mod({ feliz: -3 }); t.desemp = clamp(t.desemp + 4); return 'Você respirou fundo e entregou tudo no prazo. A melhor vingança é a planilha certa.'; } },
            ] };
        }
        if (V.empresas && V.empresas.length) {
          const e = V.empresas[0];
          return { texto: `${p.nome} abriu um concorrente bem na frente de ${e.nome}. Com faixa de inauguração e tudo.`,
            opcoes: [
              { t: 'Propor uma parceria', f: () => { a.dados.r += 2; e.rep = clamp(e.rep + 3); return `Vocês dividiram fornecedores e o bairro ganhou dois lugares bons. ${p.nome} ficou sem graça.`; } },
              { t: 'Guerra de preços', f: () => { a.dados.r -= 1; e.rep = clamp(e.rep + R(-4, 6)); e.caixa -= 15000; return 'Promoção atrás de promoção. Os clientes adoraram; o caixa, nem tanto.'; } },
            ] };
        }
        return { texto: `Você viu ${p.nome} na TV, inaugurando uma loja enorme no centro e agradecendo "a quem duvidou".`,
          opcoes: [
            { t: 'Mandar parabéns', f: () => { a.dados.r += 1; p.rel = clamp(p.rel + 10); return `${p.nome} respondeu com um emoji de troféu. Foi quase simpático.`; } },
            { t: 'Comentar algo ácido', f: () => { a.dados.r -= 1; return 'Seu comentário ganhou curtidas. Inclusive de quem estava no recreio.'; } },
          ] };
      },
      4(a, p) {
        const r = a.dados.r;
        if (r >= 2) {
          return { texto: `${p.nome} ligou do nada: "Lembra do recreio? Eu queria ser você. Aceita ser ${gv('meu padrinho', 'minha madrinha')} de casamento?"`, fim: true,
            opcoes: [
              { t: 'Aceitar, emocionado(a)', f: () => { p.tipo = 'amigo'; p.rel = 88; p.papel = ['Ex-rival', 'Ex-rival']; mod({ feliz: 10 }); encerrar(a, 'amizade', { texto: `De rival a amizade para a vida: ${p.nome}.`, peso: 5 }); return `No altar, ${p.nome} contou a história do recreio. Ninguém segurou o choro.`; } },
              { t: 'Agradecer, mas de longe', f: () => { p.rel = clamp(p.rel + 20); encerrar(a, 'respeito', { texto: `Fez as pazes com ${p.nome}, cada um no seu canto.`, peso: 4 }); return 'Vocês terminaram como dois velhos adversários que se respeitam. Bonito, até.'; } },
            ] };
        }
        if (r <= -1) {
          const x = Math.max(2000, Math.round(Math.min(Math.max(0, V.dinheiro) * 0.15, R(10, 60) * 1000) / 1000) * 1000);
          return { texto: `${p.nome} faliu e bateu na sua porta, sem graça, pedindo ${fmt(x)} para recomeçar.`, fim: true,
            opcoes: [
              { t: 'Ajudar mesmo assim', off: V.dinheiro < x, f: () => { din(-x); karma(8); p.rel = 75; p.papel = ['Ex-rival', 'Ex-rival']; encerrar(a, 'redencao', { texto: `Ajudou ${p.nome}, ${ga(p, 'o velho rival', 'a velha rival')}, a recomeçar.`, peso: 5 }); return `${p.nome} chorou no portão. Anos de briga desfeitos numa transferência.`; } },
              { t: 'Fechar a porta', ruim: true, f: () => { p.rel = 5; mod({ feliz: 2 }); karma(-3); encerrar(a, 'rancor', { texto: `Fechou a porta para ${p.nome}. A rivalidade venceu.`, peso: 4 }); return 'Você fechou a porta devagar. A vitória teve um gosto esquisito.'; } },
            ] };
        }
        return { texto: `${p.nome} apareceu na sua festa de aniversário com um presente: um troféu de "eterno segundo lugar".`, fim: true,
          opcoes: [
            { t: 'Rir junto', f: () => { p.rel = clamp(p.rel + 25); mod({ feliz: 5 }); encerrar(a, 'empate', { texto: `Riu junto com ${p.nome}: a rivalidade virou piada interna.`, peso: 4 }); return 'O troféu ficou na estante, no lugar de honra.'; } },
            { t: 'Devolver com outro troféu', f: () => { mod({ feliz: 4 }); encerrar(a, 'eterna', { texto: `Rivais para sempre, e com prazer: ${p.nome}.`, peso: 4 }); return `No aniversário de ${p.nome} chegou um troféu de "primeiro lugar em inveja". Empate técnico.`; } },
          ] };
      },
    },
    resumo: (a, p) => `Rival desde os ${a.desde} anos. Clima: ${a.dados.r >= 2 ? 'respeito' : a.dados.r <= -1 ? 'rancor' : 'tenso'}.`,
    luto: (a, p) => `${p.nome}, ${ga(p, 'seu eterno rival', 'sua eterna rival')}, faleceu. No velório você contou a história do recreio e todo mundo riu baixinho.`,
  };

  // =====================================================================
  //  2 · O AMOR QUE FICOU
  // =====================================================================
  const amor = {
    id: 'amor', icone: '💌', total: 3, p: 0.09,
    nome: () => 'O amor que ficou',
    pode: () => V.idade >= 26 && V.idade <= 48,
    iniciar(a) {
      const exs = vivos('ex').filter((p) => !p.arco);
      let p;
      if (exs.length && P(0.6)) p = marcar(pick(exs), 'amor', ['Ex-namorado', 'Ex-namorada']);
      else p = marcar(novaPessoa('amigo', { sexo: V.sexo === 'M' ? 'F' : 'M', idadeBase: V.idade, rel: R(45, 60) }), 'amor', ['Paixão de escola', 'Paixão de escola']);
      a.pessoaId = p.id; a.dados = {};
      const local = pick(['no saguão do aeroporto, com o voo atrasado', 'numa sugestão de amizade da rede social', 'na sala de espera do hospital', 'na fila do caixa do supermercado']);
      const par = comprometido();
      if (par) {
        return { texto: `Você reencontrou ${p.nome} ${local}. Passaram anos e o sorriso é o mesmo. Só que agora existe ${par.nome}.`,
          opcoes: [
            { t: 'Tomar um café, só para pôr o papo em dia', f: () => { a.dados.risco = 1; mod({ feliz: 4 }); return `O café durou três horas. Ninguém olhou o relógio.`; } },
            { t: 'Dar um oi rápido e seguir', f: () => { a.dados.fiel = 1; return `Um abraço, um "a gente se fala" e cada um para o seu lado.`; } },
          ] };
      }
      return { texto: `Você reencontrou ${p.nome} ${local}. Passaram anos, o sorriso é o mesmo e, olha só, vocês dois estão sozinhos.`,
        opcoes: [
          { t: 'Chamar para jantar', f: () => { a.dados.chance = 1; mod({ feliz: 6 }); p.rel = clamp(p.rel + 10); return `${p.nome} topou na hora. Disse que esperou esse convite por uns ${R(10, 20)} anos.`; } },
          { t: 'Deixar o passado no passado', f: () => { abandonar(a, `Aos ${V.idade} você reencontrou ${p.nome} e deixou passar. Quem sabe?`); return 'Você sorriu, desejou tudo de bom e foi embora sem olhar para trás. Quase.'; } },
        ] };
    },
    proximo: (a) => V.idade + R(1, 3),
    caps: {
      2(a, p) {
        const par = comprometido();
        if (a.dados.risco && par) {
          return { texto: `${p.nome} mandou mensagem às 23h: "Não paro de pensar naquele café."`,
            opcoes: [
              { t: `Contar tudo para ${par.nome}`, f: () => { a.dados.honesto = 1; par.rel = clamp(par.rel + R(-8, 8)); return `${par.nome} ouviu em silêncio. Foi a conversa mais difícil e mais honesta de vocês.`; } },
              { t: 'Encontrar escondido', ruim: true, f: () => { a.dados.caso = 1; karma(-5); mod({ feliz: 6 }); return 'Vocês se viram de novo. E de novo. O celular agora vive virado para baixo.'; } },
              { t: 'Cortar o contato', f: () => { a.dados.fiel = 1; return 'Você bloqueou o número. Dormiu mal, mas dormiu em paz.'; } },
            ] };
        }
        if (a.dados.chance && !a.dados.risco) {
          return { texto: `O jantar com ${p.nome} virou outro jantar, que virou um fim de semana na praia.${par && par !== p ? ` O detalhe: você começou a sair com ${par.nome} no meio do caminho.` : ''}`,
            opcoes: [
              { t: 'Assumir o namoro', f: () => { if (par && par !== p) terminar(par); p.tipo = 'parceiro'; p.rel = clamp(p.rel + 15); a.dados.namoro = 1; mod({ feliz: 8 }); return `Oficial: você e ${p.nome} estão namorando. A turma da escola surtou no grupo.`; } },
              { t: 'Ir com calma', f: () => { a.dados.devagar = 1; return 'Vocês combinaram ir devagar. Devagar até demais.'; } },
            ] };
        }
        a.dados.fiel = 1;
        return { texto: `${p.nome} te marcou numa foto antiga da escola. Os dois de franja, os dois rindo de alguma coisa que ninguém lembra.`,
          opcoes: [
            { t: 'Comentar com carinho', f: () => { p.rel = clamp(p.rel + 8); return 'Você escreveu "que saudade dessa época". E era verdade.'; } },
            { t: 'Só curtir e seguir a vida', f: () => 'Uma curtida e um sorriso de canto de boca.' },
          ] };
      },
      3(a, p) {
        const par = comprometido();
        if (a.dados.caso && par && par !== p) {
          return { texto: `${par.nome} anda desconfiando${par.tipo === 'conjuge' ? ' e perguntou, olhando nos seus olhos, se existe outra pessoa' : ''}. Chegou a hora de decidir.`, fim: true,
            opcoes: [
              { t: `Ficar com ${p.nome}`, ruim: true, f: () => { const t = terminar(par); p.tipo = 'parceiro'; p.rel = 85; mod({ feliz: 4 }); encerrar(a, 'recomeco', { texto: `Largou tudo para ficar com ${p.nome}, o amor que ficou.`, peso: 5 }); return `${t} Você recomeçou a vida ao lado de ${p.nome}.`; } },
              { t: 'Voltar para casa', f: () => {
                if (P(0.4)) { const t = terminar(par); p.rel = 20; mod({ feliz: -10 }); encerrar(a, 'escandalo', { icone: '💔', texto: `O caso com ${p.nome} veio à tona e a casa caiu.`, peso: 5 }); return `Tarde demais: ${par.nome} achou as mensagens. ${t}`; }
                p.rel = clamp(p.rel - 20); encerrar(a, 'segredo', { texto: `Encerrou o caso com ${p.nome}. Um segredo para levar para o túmulo.`, peso: 4 }); return `Você encerrou tudo com ${p.nome}. Ninguém nunca soube.`;
              } },
            ] };
        }
        if (a.dados.namoro && p.tipo === 'parceiro' && p.vivo) {
          return { texto: `Você e ${p.nome} estão juntos há um tempo. Os amigos já perguntam: "E aí, quando sai o casamento?"`, fim: true,
            opcoes: [
              { t: `Pedir ${p.nome} em casamento`, f: () => { const t = casar(p); encerrar(a, 'casamento', { icone: '💍', texto: `Casou com ${p.nome}, a paixão de anos atrás.`, peso: 5 }); return `${p.nome} disse sim antes de você terminar a frase. ${t}`; } },
              { t: 'Deixar como está', f: () => { encerrar(a, 'namoro', { texto: `Voltou a namorar ${p.nome}, sem pressa e sem papel.`, peso: 4 }); return 'Papel passado não é tudo. Vocês estão bem assim.'; } },
            ] };
        }
        if (a.dados.devagar) {
          return { texto: `${p.nome} recebeu uma proposta para morar em outra cidade e perguntou: "Tem algum motivo para eu ficar?"`, fim: true,
            opcoes: [
              { t: 'Pedir para ficar', f: () => { if (P(0.6) && !parceiro()) { p.tipo = 'parceiro'; p.rel = 80; encerrar(a, 'ficou', { texto: `Pediu e ${p.nome} ficou. Segunda chance aceita.`, peso: 5 }); return `${p.nome} recusou a proposta e ficou. Por você.`; } encerrar(a, 'partiu', { texto: `Pediu para ${p.nome} ficar, mas a vida levou para longe.`, peso: 4 }); return `${p.nome} chorou, mas foi. Vocês prometeram se ligar. Às vezes ligam.`; } },
              { t: 'Deixar ir', f: () => { encerrar(a, 'adeus', { texto: `Deixou ${p.nome} ir embora de novo.`, peso: 4 }); naoTrilhado(`Aos ${V.idade} você deixou ${p.nome} ir embora. Quem sabe?`); return 'Um abraço comprido no aeroporto. Dessa vez, o voo não atrasou.'; } },
            ] };
        }
        // fiel ou honesto
        if (p.tipo === 'ex' || p.tipo === 'amigo') p.tipo = 'amigo';
        p.rel = clamp(p.rel + 15);
        if (a.dados.honesto && par) par.rel = clamp(par.rel + 10);
        encerrar(a, 'amizade', { icone: '🤝', texto: `${p.nome}, o amor que ficou, virou amizade boa e sem drama.`, peso: 4 });
        return `Anos depois, você e ${p.nome} são amigos de verdade. ${par ? `${par.nome} até chama para o churrasco.` : 'Coisas que só o tempo arruma.'}`;
      },
    },
    resumo: (a, p) => (a.dados.caso ? `Um segredo com ${p.nome}.` : a.dados.namoro ? `Namorando ${p.nome} de novo.` : `Reencontro com ${p.nome} aos ${a.desde}.`),
    luto: (a, p) => `${p.nome} faleceu. Você guardou na carteira a foto antiga da escola, os dois de franja.`,
  };

  // =====================================================================
  //  3 · O(A) SÓCIO(A)
  // =====================================================================
  const socio = {
    id: 'socio', icone: '🤝', total: 4, p: 0.07,
    nome: (p) => ga(p, 'O sócio', 'A sócia'),
    pode: () => V.idade >= 23 && V.idade <= 55 && V.dinheiro >= 20000,
    iniciar(a) {
      const amigos = vivos('amigo').filter((p) => !p.arco).sort((x, y) => y.rel - x.rel);
      const p = marcar(amigos.length && P(0.75) ? amigos[0] : novaPessoa('amigo', { idadeBase: V.idade, rel: R(55, 75) }), 'socio', ['Sócio', 'Sócia']);
      const x = Math.max(10000, Math.round(Math.min(V.dinheiro * 0.4, R(20, 80) * 1000) / 1000) * 1000);
      const ideia = pick(['um food truck de tapioca gourmet', 'uma lavanderia só de tênis', 'um aplicativo para achar vaga de estacionamento', 'uma cervejaria artesanal com nome de trocadilho', 'uma escolinha de futebol', 'uma hamburgueria que só abre de madrugada']);
      a.pessoaId = p.id; a.dados = { ideia, aporte: x, conf: clamp(50 + (p.rel - 60) / 3 + (V.karma - 50) / 5) };
      return { texto: `${p.nome} chegou com os olhos brilhando: quer abrir ${ideia} e precisa de alguém de confiança com ${fmt(x)}.`,
        opcoes: [
          { t: `Topar e investir ${fmtCurto(x)}`, off: V.dinheiro < x, f: () => { if (V.dinheiro < x) return 'Dinheiro insuficiente.'; din(-x); p.rel = clamp(p.rel + 10); a.dados.topou = 1; return `Sociedade fechada num guardanapo de bar. ${cap(ideia)} vai sair do papel.`; } },
          { t: 'Recusar', f: () => { p.rel = clamp(p.rel - 5); abandonar(a, `Aos ${V.idade} você recusou abrir ${ideia} com ${p.nome}. Vai que era a ideia do século.`); return `${p.nome} entendeu. Disse que vai tentar sozinho(a).`; } },
        ] };
    },
    proximo: (a) => V.idade + R(2, 3),
    caps: {
      2(a, p) {
        const div = Math.round(a.dados.aporte * R(8, 35) / 100);
        din(div);
        return { texto: `O negócio com ${p.nome} engrenou: este ano rendeu ${fmt(div)} para você. Agora ${p.nome} quer reinvestir tudo numa segunda unidade.`,
          opcoes: [
            { t: 'Confiar e reinvestir', f: () => { a.dados.conf += 15; a.dados.reinv = 1; return `Vocês brindaram com café da máquina. Segunda unidade a caminho.`; } },
            { t: 'Exigir ver as contas antes', f: () => { a.dados.conf -= 5; a.dados.auditou = 1; p.rel = clamp(p.rel - 4); return `${p.nome} mostrou as planilhas, meio ofendido(a). Estava tudo certo... dessa vez.`; } },
            { t: 'Pegar sua parte e sair', f: () => { const v = Math.round(a.dados.aporte * 1.1); din(v); abandonar(a, `Aos ${V.idade} você saiu da sociedade com ${p.nome} cedo demais. Ninguém sabe no que teria dado.`); return `Você saiu com ${fmt(v)} e a amizade intacta. Prudência ou medo? Só o tempo dirá.`; } },
          ] };
      },
      3(a, p) {
        if (P(0.5)) {
          const oferta = a.dados.aporte * 2;
          return { texto: `Um investidor ofereceu ${fmt(oferta)} pela sua parte. A condição: ${p.nome} não pode saber antes da assinatura.`,
            opcoes: [
              { t: 'Vender escondido', ruim: true, f: () => { din(oferta); karma(-8); p.rel = 5; encerrar(a, 'traicao_sua', { icone: '🗡️', texto: `Vendeu a parte escondido de ${p.nome}. Dinheiro no bolso, amizade no lixo.`, peso: 4 }); return `Você assinou. ${p.nome} descobriu pelo jornal do bairro.`; } },
              { t: `Contar para ${p.nome}`, f: () => { a.dados.conf += 15; p.rel = clamp(p.rel + 10); return `${p.nome} ficou em silêncio e depois te abraçou: "Eu sabia que podia confiar em você."`; } },
            ] };
        }
        return { texto: `Você notou umas notas fiscais estranhas no caixa da empresa de vocês. Valores redondos demais.`,
          opcoes: [
            { t: `Confrontar ${p.nome}`, f: () => { if (a.dados.conf >= 55 || P(0.5)) { a.dados.conf += 5; return `${p.nome} explicou: era a reforma da cozinha. Ufa. Pediu desculpas por não ter avisado.`; } a.dados.conf -= 20; p.rel = clamp(p.rel - 15); return `${p.nome} gaguejou, ficou vermelho(a) e mudou de assunto. Mau sinal.`; } },
            { t: 'Fingir que não viu', f: () => { a.dados.conf -= 15; a.dados.cego = 1; return 'Você guardou as notas numa gaveta e tentou esquecer. A gaveta não esqueceu.'; } },
          ] };
      },
      4(a, p) {
        const c = a.dados.conf;
        if (c >= 65) {
          const v = Math.round(a.dados.aporte * R(4, 8));
          return { texto: `Uma rede grande quer comprar a empresa de vocês por uma fortuna. ${p.nome} ligou gritando.`, fim: true,
            opcoes: [{ t: 'Vender e dividir meio a meio', f: () => { din(v); mod({ feliz: 15 }); p.rel = clamp(p.rel + 15); encerrar(a, 'fortuna', { icone: '💰', texto: `Dividiu uma fortuna com ${p.nome}: ${fmtCurto(v)} para cada um.`, peso: 5 }); return `${fmt(v)} na sua conta. Vocês comemoraram no mesmo bar do guardanapo.`; } }] };
        }
        if (c >= 40) {
          const v = Math.round(a.dados.aporte * R(12, 20) / 10);
          return { texto: `Foram anos de altos e baixos, mas a sociedade com ${p.nome} chegou a um bom porto. Hora de decidir o futuro.`, fim: true,
            opcoes: [
              { t: 'Vender sua parte para ' + p.nome, f: () => { din(v); encerrar(a, 'redencao', { texto: `Fechou a sociedade com ${p.nome} no lucro e na amizade.`, peso: 4 }); return `Você saiu com ${fmt(v)} e um amigo(a) para a vida.`; } },
              { t: 'Seguir como sócio(a) quieto(a)', f: () => { din(Math.round(v / 2)); encerrar(a, 'parceria', { texto: `A sociedade com ${p.nome} virou renda tranquila e amizade antiga.`, peso: 4 }); return 'Você virou sócio(a) que só aparece na festa de fim de ano. Funciona.'; } },
            ] };
        }
        return { texto: `${p.nome} sumiu. O caixa da empresa sumiu junto. Sobrou um bilhete: "Desculpa. Um dia eu explico."`, fim: true,
          opcoes: [
            { t: 'Processar', f: () => { din(-5000); p.rel = 0; if (P(0.5)) { const v = Math.round(a.dados.aporte * 0.5); din(v); encerrar(a, 'traicao', { icone: '⚖️', texto: `Foi traído(a) por ${p.nome} e recuperou metade na justiça.`, peso: 4 }); return `Depois de anos de processo, você recuperou ${fmt(v)}.`; } encerrar(a, 'traicao', { icone: '🗡️', texto: `Foi traído(a) por ${p.nome}, o(a) sócio(a) de confiança.`, peso: 4 }); return 'O processo não deu em nada. O advogado mandou a conta.'; } },
            { t: 'Deixar pra lá', f: () => { karma(3); p.rel = 0; mod({ feliz: -8 }); encerrar(a, 'traicao', { icone: '🗡️', texto: `Foi traído(a) por ${p.nome} e preferiu seguir em frente.`, peso: 4 }); return 'Você rasgou o bilhete. Aprendeu caro, mas aprendeu.'; } },
          ] };
      },
    },
    resumo: (a, p) => `${cap(a.dados.ideia || 'Um negócio')} com ${p.nome}. Confiança: ${a.dados.conf >= 60 ? 'alta' : a.dados.conf >= 40 ? 'média' : 'baixa'}.`,
    luto: (a, p) => { const v = Math.round((a.dados.aporte || 0) * 1.2); if (v) din(v); return `${p.nome} faleceu. A família te procurou para acertar a sociedade${v ? ` e devolveu ${fmt(v)}` : ''}. Você ficou com as lembranças do guardanapo.`; },
  };
  const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);

  // =====================================================================
  //  4 · O SEGREDO DA FAMÍLIA
  // =====================================================================
  const segredo = {
    id: 'segredo', icone: '🗝️', total: 3, p: 0.05,
    nome: () => 'O segredo da família',
    pode: () => V.idade >= 18 && V.idade <= 50 && pais().length > 0,
    iniciar(a) {
      const pai = pick(pais());
      const quem = pai.tipo === 'mae' ? 'sua mãe' : 'seu pai';
      const tipo = pick(['irmao', 'divida', 'terreno']);
      a.dados = { tipo, paiId: pai.id, quem, conf: 0 };
      if (tipo === 'irmao') {
        const p = marcar(novaPessoa('irmao', { idadeBase: V.idade + R(-6, 6), rel: R(20, 40) }), 'segredo', [`Irmão por parte de ${pai.tipo === 'mae' ? 'mãe' : 'pai'}`, `Irmã por parte de ${pai.tipo === 'mae' ? 'mãe' : 'pai'}`]);
        a.pessoaId = p.id;
        return { texto: `${cap(quem)}, ${pai.nome}, chamou você para uma conversa séria na cozinha: você tem ${ga(p, 'um irmão', 'uma irmã')}, ${p.nome}, de um relacionamento antigo.`,
          opcoes: [
            { t: `Procurar ${p.nome}`, f: () => { a.dados.busca = 1; p.rel = clamp(p.rel + 10); return `Você achou ${p.nome} em dois cliques. Ficou meia hora olhando a foto.`; } },
            { t: 'Fingir que não ouviu', f: () => { pai.rel = clamp(pai.rel - 5); return 'Você mudou de assunto e perguntou o que tinha para o jantar.'; } },
          ] };
      }
      if (tipo === 'divida') {
        const x = R(15, 80) * 1000;
        a.pessoaId = pai.id; a.dados.valor = x;
        marcar(pai, 'segredo', [pai.tipo === 'pai' ? 'Pai' : 'Mãe', pai.tipo === 'pai' ? 'Pai' : 'Mãe']);
        return { texto: `${cap(quem)}, ${pai.nome}, confessou chorando uma dívida antiga de ${fmt(x)} com um agiota, escondida da família há anos.`,
          opcoes: [
            { t: 'Assumir a dívida', off: V.dinheiro < x / 2, f: () => { din(-Math.round(x / 2)); a.dados.ajudou = 1; pai.rel = clamp(pai.rel + 15); return `Você pagou metade na hora e prometeu ajudar com o resto. ${pai.nome} não parava de agradecer.`; } },
            { t: 'Ajudar a negociar', f: () => { a.dados.negocia = 1; pai.rel = clamp(pai.rel + 6); return 'Você montou uma planilha, ligou para um advogado e marcou uma conversa com o agiota. Coragem.'; } },
            { t: 'Não é problema meu', ruim: true, f: () => { a.dados.recusou = 1; pai.rel = clamp(pai.rel - 20); return `${pai.nome} baixou os olhos e não falou mais nisso.`; } },
          ] };
      }
      const p = marcar(novaPessoa('amigo', { idadeBase: V.idade + R(-5, 10), rel: R(35, 50), sobrenome: V.sobrenome }), 'segredo', ['Primo', 'Prima']);
      a.pessoaId = p.id; a.dados.valor = R(80, 300) * 1000;
      return { texto: `${cap(quem)} contou que a família tem um terreno no interior que ninguém nunca foi ver. E que ${ga(p, 'um primo', 'uma prima')}, ${p.nome}, jura que é dele(a).`,
        opcoes: [
          { t: 'Ir ver o terreno', f: () => { a.dados.foi = 1; din(-800); return 'Seis horas de estrada de terra. O terreno tem um pé de manga enorme e um cachorro que se acha dono.'; } },
          { t: 'Deixar quieto', f: () => 'Você achou que era mais uma história de família.' },
        ] };
    },
    proximo: (a) => V.idade + R(1, 3),
    caps: {
      2(a, p) {
        const t = a.dados.tipo;
        if (t === 'irmao') {
          if (a.dados.busca) return { texto: `Você e ${p.nome} marcaram um café. Os mesmos olhos, a mesma risada esquisita.`,
            opcoes: [
              { t: 'Convidar para o almoço de domingo', f: () => { a.dados.conf += 2; p.rel = clamp(p.rel + 18); return `${p.nome} levou sobremesa. A família inteira ficou sem saber o que dizer, e depois não parou de falar.`; } },
              { t: 'Pedir um exame de DNA antes', f: () => { a.dados.dna = 1; p.rel = clamp(p.rel - 10); return `${p.nome} topou o exame, mas ficou magoado(a).`; } },
            ] };
          return { texto: `${p.nome} te achou numa rede social: "Acho que somos irmãos. Podemos conversar?"`,
            opcoes: [
              { t: 'Responder', f: () => { a.dados.conf += 1; p.rel = clamp(p.rel + 10); return 'Vocês trocaram mensagens até as três da manhã.'; } },
              { t: 'Bloquear', ruim: true, f: () => { abandonar(a, `Aos ${V.idade} você bloqueou ${p.nome}, ${ga(p, 'o irmão', 'a irmã')} que nunca conheceu.`); return 'Você bloqueou. O coração ficou pesado o resto da semana.'; } },
            ] };
        }
        if (t === 'divida') {
          return { texto: `O agiota apareceu na porta de ${p.nome}, de óculos escuros e com uma pasta cheia de papéis.`,
            opcoes: [
              { t: 'Pagar o que falta', off: V.dinheiro < a.dados.valor / 2, f: () => { din(-Math.round(a.dados.valor / 2)); a.dados.ajudou = 1; return 'Você pagou o resto. O agiota sorriu, o que foi o mais assustador.'; } },
              { t: 'Chamar a polícia', f: () => { if (P(0.55 + sorte())) { a.dados.ajudou = 1; return 'O agiota já tinha ficha. A dívida, cobrada com juros ilegais, foi anulada.'; } a.dados.recusou = 1; p.rel = clamp(p.rel - 10); return 'A polícia não fez nada e o agiota ficou mais bravo.'; } },
            ] };
        }
        if (!a.dados.foi) { a.dados.perdeu = 1; return `${p.nome} vendeu o terreno sem avisar ninguém. Foi a última notícia que você teve dele(a) por um bom tempo.`; }
        return { texto: `${p.nome} apareceu com um papel amarelado e um carimbo de cartório de 1974 dizendo que o terreno é dele(a).`,
          opcoes: [
            { t: 'Dividir o terreno meio a meio', f: () => { a.dados.acordo = 1; p.rel = clamp(p.rel + 15); return `Vocês apertaram as mãos debaixo do pé de manga. ${p.nome} parecia aliviado(a).`; } },
            { t: 'Contratar advogado', f: () => { din(-8000); a.dados.briga = 1; p.rel = clamp(p.rel - 20); return 'Você contratou o advogado mais caro da cidade vizinha. Guerra de família oficializada.'; } },
          ] };
      },
      3(a, p) {
        const t = a.dados.tipo;
        if (t === 'irmao') {
          if (a.dados.conf >= 1 && !a.dados.dna) { p.rel = clamp(p.rel + 20); encerrar(a, 'reconciliacao', { icone: '🫂', texto: `Ganhou ${ga(p, 'um irmão', 'uma irmã')}: ${p.nome} entrou de vez na família.`, peso: 5 }); return `Natal com ${p.nome} na mesa, de gorro de Papai Noel e tudo. A família ficou maior.`; }
          return { texto: `O exame chegou: ${p.nome} é mesmo ${ga(p, 'seu irmão', 'sua irmã')}. Agora resta saber o que fazer com isso.`, fim: true,
            opcoes: [
              { t: 'Pedir desculpas pela desconfiança', f: () => { p.rel = clamp(p.rel + 25); encerrar(a, 'reconciliacao', { icone: '🫂', texto: `Pediu desculpas e ganhou ${ga(p, 'um irmão', 'uma irmã')}: ${p.nome}.`, peso: 4 }); return `${p.nome} riu: "Eu também teria pedido o exame."`; } },
              { t: 'Manter distância', f: () => { encerrar(a, 'distancia', { texto: `Descobriu ${ga(p, 'um irmão', 'uma irmã')}, ${p.nome}, mas ficou cada um no seu canto.`, peso: 4 }); return 'Vocês se falam no aniversário. É alguma coisa.'; } },
            ] };
        }
        if (t === 'divida') {
          if (a.dados.ajudou) { p.rel = clamp(p.rel + 20); encerrar(a, 'gratidao', { icone: '🫶', texto: `Livrou ${a.dados.quem} de uma dívida antiga. ${p.nome} nunca esqueceu.`, peso: 4 }); return `${p.nome} fez seu prato favorito todo domingo por um ano inteiro. Dívida paga com juros de afeto.`; }
          p.rel = clamp(p.rel - 15); encerrar(a, 'magoa', { icone: '🥀', texto: `${a.dados.quem === 'sua mãe' ? 'Sua mãe' : 'Seu pai'} vendeu a casa para pagar a dívida. A relação nunca mais foi a mesma.`, peso: 4 });
          return `${p.nome} vendeu a casa e foi morar de aluguel. Vocês ainda se falam, mas sobre o tempo.`;
        }
        if (a.dados.perdeu || !a.dados.foi) { encerrar(a, 'perdeu', { icone: '🏚️', texto: `Perdeu o terreno da família para ${p.nome}.`, peso: 4 }); naoTrilhado(`Aos ${a.desde} você não foi ver o terreno da família. Tinha um pé de manga enorme.`); return `Você soube que no terreno vendido por ${p.nome} vão construir um condomínio. Com o nome da sua família, ainda por cima.`; }
        if (a.dados.acordo) { const v = Math.round(a.dados.valor / 2); din(v); encerrar(a, 'chacara', { icone: '🌳', texto: `Dividiu com ${p.nome} o terreno da família e ganhou ${fmtCurto(v)} na venda.`, peso: 4 }); return `Vocês venderam o terreno juntos. ${fmt(v)} para cada um e churrasco de despedida debaixo do pé de manga.`; }
        if (P(0.45 + (V.st.intel - 50) / 200 + sorte())) { din(a.dados.valor); encerrar(a, 'vitoria', { icone: '⚖️', texto: `Ganhou na justiça o terreno da família contra ${p.nome}.`, peso: 4 }); return `O juiz deu ganho de causa. O terreno (${fmt(a.dados.valor)}) é seu. O almoço de família, nem tanto.`; }
        encerrar(a, 'derrota', { icone: '⚖️', texto: `Perdeu na justiça o terreno da família para ${p.nome}.`, peso: 4 });
        return `O papel amarelado de ${p.nome} venceu. Pelo menos o advogado ficou feliz.`;
      },
    },
    resumo: (a, p) => ({ irmao: `${p.nome}, ${ga(p, 'o irmão', 'a irmã')} que apareceu do nada.`, divida: `A dívida escondida de ${p.nome}.`, terreno: `O terreno no interior e ${ga(p, 'o primo', 'a prima')} ${p.nome}.` })[a.dados.tipo] || 'Um segredo antigo.',
    luto: (a, p) => (a.dados.tipo === 'divida' ? `${p.nome} faleceu antes de vocês resolverem tudo. A dívida virou só uma lembrança amarga e um envelope na gaveta.` : `${p.nome} faleceu. O segredo da família agora mora só com você.`),
  };

  // =====================================================================
  //  5 · A RIXA DE FAMÍLIA (fase 3 · E8 Dinastia)
  //  Só existe quando dinastia.js semeia V.arcos.rixa = { familia, nome, sexo, de, deSexo, desde, geracoes }:
  //  o filho ou a filha do(a) antigo(a) rival da geração anterior cruza o caminho do herdeiro.
  // =====================================================================
  const rx = () => (V.arcos && V.arcos.rixa) || null;
  const rixa = {
    id: 'rixa', icone: '⚔️', total: 3, p: 0.3,
    nome: (p) => `A rixa com os ${(p && p.sobrenome) || (rx() && rx().familia) || 'vizinhos'}`,
    pode: () => !!rx() && V.idade >= 8 && V.idade <= 60,
    iniciar(a) {
      const r = rx();
      const p = marcar(novaPessoa('amigo', { idadeBase: V.idade, sobrenome: r.familia, rel: R(10, 25) }), 'rixa', ['Herdeiro rival', 'Herdeira rival']);
      a.pessoaId = p.id; a.dados = { r: 0 };
      const quem = V.pessoas.find((x) => (x.tipo === 'pai' || x.tipo === 'mae') && x.nome === r.de);
      const velho = quem ? `${quem.tipo === 'mae' ? 'sua mãe' : 'seu pai'}, ${r.de},` : r.de;
      const onde = V.idade < 18 ? pick(['no primeiro dia de aula', 'na fila da cantina', 'no campeonato de futsal do bairro']) : pick(['na reunião de condomínio', 'no primeiro dia no emprego novo', 'na festa de um amigo em comum']);
      const sangue = r.geracoes > 1 ? ` A rixa já vem de ${r.geracoes} gerações.` : '';
      return { texto: `${onde.charAt(0).toUpperCase() + onde.slice(1)}, alguém ouviu seu sobrenome e travou: ${p.nome} ${r.familia}. "Ah, você é ${gv('filho', 'filha')} ${r.deSexo === 'F' ? 'DAQUELA' : 'DAQUELE'}... ${r.sexo === 'F' ? 'Minha mãe' : 'Meu pai'}, ${r.nome}, fala de ${velho} até hoje."${sangue}`,
        opcoes: [
          { t: 'Estender a mão: "a briga não é nossa"', f: () => { a.dados.r += 2; p.rel = clamp(p.rel + 15); return `${p.nome} hesitou, olhou para a sua mão por um segundo longo demais e apertou. Uma trégua frágil.`; } },
          { t: 'Defender a honra da família', f: () => { a.dados.r -= 1; mod({ feliz: 2 }); p.rel = clamp(p.rel - 5); return `Você lembrou ${p.nome} de todas as vezes que a família ${ga(p, 'dele', 'dela')} perdeu. Ponto para os seus, guerra para todos.`; } },
          { t: 'Fingir que não ouviu', f: () => `Você sorriu amarelo e saiu de fininho. ${p.nome} ficou com a última palavra, como sempre.` },
        ] };
    },
    proximo: (a) => V.idade + (a.cap === 1 ? R(3, 6) : R(5, 9)),
    caps: {
      2(a, p) {
        if (V.trab || V.idade >= 22) {
          return { texto: `Você e ${p.nome} disputam a mesma coisa de novo: ${pick(['uma promoção na mesma empresa', 'a presidência da associação de moradores', 'o último terreno bom do bairro', 'a vaga de técnico(a) do time de várzea'])}. As duas famílias estão de olho.`,
            opcoes: [
              { t: 'Propor dividir', f: () => { a.dados.r += 2; p.rel = clamp(p.rel + 12); karma(2); return `Ninguém acreditou, mas vocês dividiram. As tias das duas famílias passaram a semana comentando.`; } },
              { t: 'Ganhar no mérito', f: () => { const ok = P(0.45 + (V.st.intel - 50) / 200 + sorte()); a.dados.r += ok ? 0 : -1; mod({ feliz: ok ? 6 : -4 }); return ok ? `Você ganhou, limpo. ${p.nome} reconheceu, entre dentes.` : `${p.nome} levou. E fez questão de postar a foto.`; } },
              { t: 'Jogar sujo', ruim: true, f: () => { a.dados.r -= 2; karma(-5); p.rel = clamp(p.rel - 15); return `Você ganhou com uma fofoca bem plantada. A rixa ganhou mais um capítulo para os netos.`; } },
            ] };
        }
        return { texto: `${p.nome} riscou seu nome na carteira da escola e escreveu embaixo: "família de perdedores".`,
          opcoes: [
            { t: 'Escrever "e a sua de chorões"', f: () => { a.dados.r -= 1; mod({ feliz: 2 }); return 'A diretora chamou as duas famílias. De novo.'; } },
            { t: `Perguntar a ${p.nome} por que essa raiva`, f: () => { a.dados.r += 2; p.rel = clamp(p.rel + 12); return `${p.nome} contou que só repete o que ouve em casa. Vocês ficaram em silêncio, do mesmo lado pela primeira vez.`; } },
          ] };
      },
      3(a, p) {
        const r = rx() || {};
        if (a.dados.r >= 2) {
          return { texto: `${p.nome} apareceu com um bolo e uma caixa de fotos antigas: ${r.nome || 'o(a) antigo(a) rival'} e ${r.de || 'seu pai/sua mãe'} juntos, rindo, antes da briga. "Acho que a gente pode parar por aqui."`, fim: true,
            opcoes: [
              { t: 'Selar a paz entre as famílias', f: () => { p.tipo = 'amigo'; p.rel = 85; p.papel = ['Amigo de família', 'Amiga de família']; mod({ feliz: 10 }); karma(4); encerrar(a, 'paz', { icone: '🕊️', texto: `Encerrou a rixa entre os ${V.sobrenome} e os ${p.sobrenome} com ${p.nome}.`, peso: 5 }); return 'Um almoço com as duas famílias na mesma mesa. Ninguém lembrava direito por que tinha começado.'; } },
              { t: 'Aceitar o bolo, mas não a paz', f: () => { p.rel = clamp(p.rel + 5); encerrar(a, 'eterna', { texto: `Comeu o bolo de ${p.nome}, mas a rixa entre as famílias continua.`, peso: 4 }); return 'O bolo estava ótimo. O orgulho, maior ainda.'; } },
            ] };
        }
        return { texto: `${p.nome} disse numa entrevista à rádio local que "certas famílias deviam se mudar da cidade". Todo mundo entendeu de quem era.`, fim: true,
          opcoes: [
            { t: 'Responder na mesma rádio', f: () => { mod({ feliz: 3 }); encerrar(a, 'eterna', { texto: `A rixa com os ${p.sobrenome} atravessou mais uma geração.`, peso: 4 }); return 'A rádio bateu recorde de audiência. Seus netos vão herdar essa briga.'; } },
            { t: 'Deixar para lá, por cansaço', f: () => { karma(3); encerrar(a, 'cansaco', { texto: `Cansou da rixa com os ${p.sobrenome} e simplesmente parou de brigar.`, peso: 4 }); return 'Você parou de responder. Rixa sem resposta morre de fome.'; } },
          ] };
      },
    },
    resumo: (a, p) => `Rixa de família desde ${(rx() && rx().desde) || '?'}. Clima: ${a.dados.r >= 2 ? 'trégua' : a.dados.r <= -1 ? 'guerra' : 'tenso'}.`,
    luto: (a, p) => `${p.nome} faleceu. No enterro, as duas famílias ficaram em lados opostos da capela, e ninguém soube o que fazer com as flores.`,
  };

  const DEFS = [rival, amor, socio, segredo, rixa];

  // =====================================================================
  //  MOTOR
  // =====================================================================
  function novoEstado() { return { ativos: [], fim: [], iniciados: [], ultCap: -1 }; }
  function migrarArcos() {
    if (!V) return;
    if (!V.arcos || typeof V.arcos !== 'object' || Array.isArray(V.arcos)) V.arcos = novoEstado();
    V.arcos = Object.assign(novoEstado(), V.arcos);
    ['ativos', 'fim', 'iniciados'].forEach((k) => { if (!Array.isArray(V.arcos[k])) V.arcos[k] = []; });
    V.arcos.ativos = V.arcos.ativos.filter((a) => a && def(a.id));
  }

  // monta o modal do capítulo (ou devolve o texto, se não houver escolha)
  function mostrar(a, r, n) {
    const d = def(a.id), p = pessoa(a);
    if (!r) return;
    if (typeof r === 'string') { add(`${d.icone} ${r}`); return; }
    fila.push({ titulo: `${d.icone} ${d.nome(p)}`, capitulo: `Capítulo ${n} de ${d.total}`, classe: 'capitulo', texto: r.texto, opcoes: r.opcoes });
  }

  function jogarCapitulo(a) {
    const d = def(a.id), p = pessoa(a);
    const n = a.cap + 1;
    const f = d.caps[n];
    if (!f) { encerrar(a, 'fim', null); return; }
    a.cap = n;
    const r = f(a, p);
    if (V.arcos.ativos.includes(a)) a.prox = d.proximo(a);
    mostrar(a, r, n);
  }

  function anoArcos() {
    const A = V.arcos;
    if (!A || A.ultCap === V.idade) return;
    // luto: o personagem morreu fora do arco
    for (const a of [...A.ativos]) {
      const p = pessoa(a), d = def(a.id);
      if (p && p.vivo) continue;
      A.ultCap = V.idade;
      if (!p) { encerrar(a, 'sumiu', null); return; }
      const t = d.luto(a, p);
      mod({ feliz: -4 });
      encerrar(a, 'luto', { icone: '🕯️', texto: `Despediu-se de ${p.nome} (${d.nome(p).toLowerCase()}) antes do fim da história.`, peso: 4 });
      fila.push({ titulo: `🕯️ ${d.nome(p)}`, capitulo: 'Último capítulo', classe: 'capitulo', texto: t, opcoes: [{ t: 'Descanse em paz' }] });
      return;
    }
    if (estaPresoAgora()) return;
    // capítulo pendente
    const devidos = A.ativos.filter((a) => V.idade >= a.prox).sort((x, y) => x.prox - y.prox);
    if (devidos.length) { A.ultCap = V.idade; jogarCapitulo(devidos[0]); return; }
    // começar um arco novo
    if (A.ativos.length >= MAX_ATIVOS) return;
    const cands = DEFS.filter((d) => !A.iniciados.includes(d.id) && d.pode());
    for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }   // Fisher-Yates
    for (const d of cands) {
      if (!P(d.p)) continue;
      const a = { id: d.id, cap: 1, prox: 0, pessoaId: null, dados: {}, desde: V.idade };
      A.iniciados.push(d.id);
      A.ativos.push(a);
      A.ultCap = V.idade;
      const r = d.iniciar(a);
      if (A.ativos.includes(a)) a.prox = d.proximo(a);
      mostrar(a, r, 1);
      return;
    }
  }

  globalThis.ARCOS = {
    ativos() {
      if (!V || !V.arcos) return [];
      return V.arcos.ativos.map((a) => { const d = def(a.id), p = pessoa(a); return { id: a.id, nome: d.nome(p), icone: d.icone, pessoaId: a.pessoaId, cap: a.cap, total: d.total, resumo: p ? d.resumo(a, p) : '' }; });
    },
    concluidos() { return V && V.arcos ? V.arcos.fim.map((f) => ({ ...f, icone: (def(f.id) || {}).icone })) : []; },
    // fase 3 (dinastia.js): semeia a rixa no herdeiro e lê o rival desta vida para a próxima
    semearRixa(r) { if (V && V.arcos && r && r.familia) V.arcos.rixa = { familia: r.familia, nome: r.nome || '', sexo: r.sexo || 'M', de: r.de || '', deSexo: r.deSexo || 'M', desde: r.desde || anoAtual(), geracoes: r.geracoes || 1 }; },
    rixaDestaVida() {
      // devolve o que a rivalidade desta vida deixa para a próxima geração: { familia, nome, sexo, clima: 'hostil'|'paz' } ou null
      if (!V || !V.arcos) return null;
      const A = V.arcos, pes = (id) => V.pessoas.find((p) => p.id === id);
      const fimRixa = A.fim.find((f) => f.id === 'rixa');
      const ativaRixa = A.ativos.find((a) => a.id === 'rixa');
      if (A.rixa) {
        const p = pes((ativaRixa || fimRixa || {}).pessoaId);
        if (fimRixa && ['paz', 'cansaco'].includes(fimRixa.desfecho)) return { ...A.rixa, clima: 'paz' };
        return { ...A.rixa, nome: p ? p.nome : A.rixa.nome, sexo: p ? p.sexo : A.rixa.sexo, clima: 'hostil', herdada: true };
      }
      const ativo = A.ativos.find((a) => a.id === 'rival'), fim = A.fim.find((f) => f.id === 'rival');
      const p = pes((ativo || fim || {}).pessoaId);
      if (!p) return null;
      const hostil = ativo ? (ativo.dados && ativo.dados.r <= 0) : ['rancor', 'eterna', 'luto'].includes(fim.desfecho);
      return hostil ? { familia: p.sobrenome, nome: p.nome, sexo: p.sexo, clima: 'hostil' } : null;
    },
    // Modo Deus (deus.js): lista e início forçado de um arco (ignora pode() e o sorteio; respeita o limite de ativos)
    defs: () => DEFS.map((d) => ({ id: d.id, icone: d.icone, total: d.total, nome: (() => { try { return d.nome(null); } catch (_) { return d.id; } })() })),
    podeIniciar(id) { const d = def(id), A = V && V.arcos; if (!d || !A) return false; try { return !A.iniciados.includes(id) && A.ativos.length < MAX_ATIVOS && !!d.pode(); } catch (_) { return false; } },
    iniciar(id) {
      const d = def(id), A = V && V.arcos;
      if (!d || !A) return 'Arco desconhecido.';
      if (A.ativos.some((a) => a.id === id)) return 'Esse arco já está em andamento.';
      if (A.ativos.length >= MAX_ATIVOS) return `Já há ${MAX_ATIVOS} histórias em andamento.`;
      const a = { id: d.id, cap: 1, prox: 0, pessoaId: null, dados: {}, desde: V.idade };
      if (!A.iniciados.includes(d.id)) A.iniciados.push(d.id);
      A.ativos.push(a);
      A.ultCap = V.idade;
      const r = d.iniciar(a);
      if (A.ativos.includes(a)) a.prox = d.proximo(a);
      mostrar(a, r, 1);
      return '';
    },
    pendentes() {
      if (!V || !V.arcos) return [];
      return V.arcos.ativos.map((a) => { const p = pessoa(a), d = def(a.id); return p ? `A história com ${p.nome} (${d.nome(p).toLowerCase()}) ficou sem final.` : ''; }).filter(Boolean);
    },
  };

  MODULOS.push({
    id: 'arcos',
    init() {
      // o personagem aparece com o papel dele na aba Pessoas
      const origRotulo = rotulo;
      rotulo = function (p) { return p && Array.isArray(p.papel) ? p.papel[p.sexo === 'F' ? 1 : 0] : origRotulo(p); };
      // (o limite de eventos em ano com capítulo agora é do anoEventos do app.js: vale para qualquer decisão de módulo)
    },
    migrar: migrarArcos,
    nascer() { V.arcos = novoEstado(); },
    herdar() { V.arcos = novoEstado(); V.pessoas.forEach((p) => { delete p.arco; delete p.papel; delete p.arcoFim; }); },
    ano: anoArcos,
  });
})();
