// =====================================================================
//  Módulo: encruzilhadas (escolhas irreversíveis que mudam a vida)
//  De 3 a 5 por vida, cada uma com dois futuros descritos lado a lado.
//  Estado em V.encruz = { feitas: [{ id, idade, escolha }], tags: {}, pend: [], ult }.
//    tags: marcas duradouras lidas por este módulo (e por quem quiser):
//      estrada: 'fora' | 'perto'      proposta: 'segura' | 'startup'
//      amorLonge: 'foi' | 'ficou'     exterior: 'foi' | 'ficou'
//      recomeco: 'estudar' | 'firme' | 'brasilia' | 'mudou' | 'raizes'
//      cuidar: { id, modo: 'casa' | 'repouso', custo }   legado: { uid, filhoId } | 'vendeu'
//      partilha: 'doar' | 'guardar' | 'ensinar' | 'bico'
//      litoral: 'praia' | 'cidade' (vila: nome da cidade da praia)
//    pend: consequências marcadas para depois [{ tipo, idade, dados }]
//  Modal: { classe: 'encruzilhada', titulo, texto, lados: [{ titulo, futuro: [..] }, {..}], opcoes }
//  Também cuida do aviso de estagnação na carreira (5+ anos sem promoção).
//  Expõe globalThis.ENCRUZ = { feitas(), tags(), DEFS }.
// =====================================================================
'use strict';
(function () {
  const MAX = 5;
  const gv = (m, f) => (V && V.sexo === 'F' ? f : m);        // gênero do jogador
  const ga = (p, m, f) => (p && p.sexo === 'F' ? f : m);      // gênero de outra pessoa
  const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  const reg = (m) => { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); };
  const naoTrilhado = (t) => { if (globalThis.DESTINO && DESTINO.caminho) DESTINO.caminho(t); };
  const E = () => V.encruz;
  const tag = (k) => (V && V.encruz ? V.encruz.tags[k] : undefined);
  const presoAgora = () => !!(V.soc && V.soc.preso);
  const noBrasil = () => !V.local || V.local.pais === 'BR';
  const emp = () => (V.trab ? empregoPorId(V.trab.id) : null);
  const privado = () => !!(V.trab && !V.trab.publico && emp());
  const topo = () => { const e = emp(); return e ? e.cargos.length - 1 : 0; };
  const outraCidade = (sem) => pick(CIDADES.filter((c) => c !== V.cidade && c !== sem));
  const capitais = ['São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Curitiba', 'Porto Alegre', 'Recife', 'Florianópolis', 'Brasília'];
  const longe = () => pick(capitais.filter((c) => c !== V.cidade));
  const adultosFilhos = () => V.pessoas.filter((p) => p.vivo && p.tipo === 'filho' && p.idade >= 20);
  const liquido = () => V.dinheiro + totalInvest();

  // mudança de cidade dentro do Brasil sem custo (quem paga é a proposta)
  function mudarPara(cidade) {
    V.cidade = cidade;
    V.moraComPais = false;
    imoveis().forEach((b) => { if (b.moro) { b.moro = false; b.alugado = true; } });
  }
  function perderEmprego() { if (!V.trab) return ''; const c = V.trab.cargo; V.trab = null; return ` Você deixou o cargo de ${c}.`; }
  function agendar(tipo, idade, dados) { E().pend.push({ tipo, idade, dados: dados || {} }); }

  // =====================================================================
  //  AS ENCRUZILHADAS
  //  montar() devolve { icone, titulo, texto, lados: [{ id, titulo, futuro, f, resumo, recusa }] }
  //   f(): efeito imediato (devolve o texto do resultado)
  //   resumo: vira momento marcante (peso 3) · recusa: vira "caminho não trilhado"
  // =====================================================================
  const DEFS = [
    // ---------------------------------------------------------------
    { id: 'estrada', de: 17, ate: 19, peso: 3,
      pode: () => pais().length > 0 && V.edu.form >= 1 && !V.edu.facul && V.moraComPais && noBrasil(),
      montar() {
        const cid = longe(), natal = V.cidade, pai = pick(pais());
        const quem = pai.tipo === 'mae' ? 'sua mãe' : 'seu pai';
        return { icone: '🎒', titulo: 'Fazer as malas?',
          texto: `O ensino médio está acabando e chegou a carta: uma vaga no cursinho com bolsa de moradia em ${cid}. ${cap(quem)} fingiu que não chorou ao ler.`,
          lados: [
            { id: 'fora', titulo: `Ir para ${cid}`,
              futuro: ['Cursinho forte: mais chance no vestibular', 'Contatos que abrem portas de emprego pela vida toda', 'Bolsa de moradia enquanto estudar', `${cap(quem)} vira chamada de vídeo de domingo`, 'O primeiro inverno longe de casa dói'],
              f: () => { mudarPara(cid); E().tags.cidadeNatal = natal; V.edu.nota = clamp(V.edu.nota + 10); mod({ intel: 3, feliz: -4 }); pais().forEach((p) => (p.rel = clamp(p.rel - 10)));
                agendar('natal', V.idade + R(5, 8), { cid: natal });
                return `Você colocou a vida em duas malas e um travesseiro e foi para ${cid}. ${cap(quem)} mandou marmita congelada pelo ônibus.`; },
              resumo: `Saiu de ${natal} para estudar em ${cid}.`,
              recusa: `Aos ${V.idade} você não foi estudar em ${cid}. Quem você seria numa cidade grande?` },
            { id: 'perto', titulo: `Ficar em ${natal}`,
              futuro: ['Casa, comida e roupa lavada por mais uns anos', 'Família por perto quando apertar', 'Amizade de infância que dura a vida', 'Menos vagas e mais concorrência na cidade'],
              f: () => { pais().forEach((p) => (p.rel = clamp(p.rel + 10))); mod({ feliz: 4 });
                const amigo = novaPessoa('amigo', { idadeBase: V.idade, rel: R(72, 85) }); amigo.papel = ['Amigo de infância', 'Amiga de infância']; E().tags.amigoInfancia = amigo.id;
                return `Você ficou. No sábado, ${amigo.nome} apareceu com pipoca e disse que sabia que você não ia embora.`; },
              resumo: `Escolheu ficar em ${natal}, perto da família.`,
              recusa: `Aos ${V.idade} você preferiu ficar em ${natal}. A cidade grande ficou só nas fotos dos outros.` },
          ] };
      } },

    // ---------------------------------------------------------------
    { id: 'proposta', de: 23, ate: 32, peso: 3,
      pode: () => privado() && V.trab.nivel < topo(),
      montar() {
        const t = V.trab, s = P(0.5) ? 'M' : 'F', nome = nomeAleatorio(s);
        const ideia = pick(['entrega de marmita por drone', 'um app de troca de plantas', 'aluguel de bicicleta elétrica', 'uma fintech para feirantes', 'um robô que dobra roupa', 'um marketplace de brechó']);
        const grande = pick(['Grupo Horizonte', 'Conglomerado Ipê', 'Rede Capivara', 'Holding Mandacaru']);
        return { icone: '🎲', titulo: 'Duas propostas na mesma semana',
          texto: `O ${grande} quer você com carteira assinada, plano de carreira e vale-refeição de respeito. Na mesma semana, ${nome}, ${ga({ sexo: s }, 'um ex-colega', 'uma ex-colega')}, chamou você para ser sócio(a)-fundador(a) de ${ideia}.`,
          lados: [
            { id: 'segura', titulo: 'A vaga segura',
              futuro: ['Salário 15% maior já no primeiro mês', 'Demissão fica bem mais difícil', 'Promoções devagar, por ordem de fila', 'Previsível. Para o bem e para o mal'],
              f: () => { if (V.trab) { V.trab.salario = Math.round(V.trab.salario * 1.15); } E().tags.seguraAte = V.idade + 12; return `Crachá novo no ${grande}. Na primeira semana você ganhou uma caneca com o próprio nome.`; },
              resumo: `Escolheu a vaga segura no ${grande}.`,
              recusa: `Aos ${V.idade} você recusou entrar em ${ideia} com ${nome}. Vai que era a próxima grande coisa.` },
            { id: 'startup', titulo: `Fundar a startup com ${nome}`,
              futuro: ['Salário 30% menor por uns anos', 'Um pedaço da empresa: pode valer uma fortuna… ou nada', 'Aprender tudo na marra', 'Se der errado, recomeçar do zero'],
              f: () => { if (V.trab) V.trab.salario = Math.round(V.trab.salario * 0.7); agendar('startup', V.idade + R(3, 5), { nome, sexo: s, ideia, trab: t.id }); mod({ feliz: 5 });
                return `Escritório num coworking, café requentado e um quadro branco cheio de setas. ${nome} jura que em três anos vocês vão tocar o sino da bolsa.`; },
              resumo: `Largou a segurança para fundar ${ideia} com ${nome}.`,
              recusa: `Aos ${V.idade} você recusou a carteira assinada no ${grande}. Estabilidade? Nunca saberemos.` },
          ] };
      } },

    // ---------------------------------------------------------------
    { id: 'amorLonge', de: 24, ate: 46, peso: 2,
      pode: () => { const p = parceiro(); return !!(p && p.rel >= 40 && noBrasil()); },
      montar() {
        const par = parceiro(), cid = outraCidade(), pid = par.id;
        const p = () => V.pessoas.find((x) => x.id === pid);
        return { icone: '🧳', titulo: `${par.nome} vai embora?`,
          texto: `${par.nome} recebeu a proposta da vida em ${cid} e precisa responder até sexta. Olhou para você no jantar e perguntou: "Vem comigo?"`,
          lados: [
            { id: 'foi', titulo: `Ir junto para ${cid}`,
              futuro: [`${par.nome} fica radiante e o casal sai mais forte`, V.trab ? 'Seu emprego talvez não venha junto' : 'Procurar trabalho numa cidade nova', 'Cidade nova, amigos novos, CEP novo', 'Recomeço a dois'],
              f: () => { const q = p(); let extra = '';
                if (V.trab) extra = V.trab.publico ? (P(0.5) ? ' Você conseguiu remoção para lá!' : perderEmprego()) : (P(0.45) ? ' A empresa aceitou sua transferência!' : perderEmprego());
                mudarPara(cid); if (q) q.rel = clamp(q.rel + 20); mod({ feliz: 4 });
                if (q && q.tipo === 'parceiro') agendar('pedido', V.idade + R(1, 2), { pid });
                return `Caminhão de mudança, caixas com "FRÁGIL" escrito errado e um apartamento novo em ${cid}.${extra}`; },
              resumo: `Largou tudo e foi com ${par.nome} para ${cid}.`,
              recusa: `Aos ${V.idade} você não foi com ${par.nome} para ${cid}.` },
            { id: 'ficou', titulo: 'Ficar e tentar à distância',
              futuro: ['Sua rotina e seu emprego ficam intactos', 'Namoro por videochamada (e passagem cara)', 'Pode não sobreviver', 'Ou pode provar que é para valer'],
              f: () => { const q = p(); if (q) q.rel = clamp(q.rel - 15); if (V.trab) { V.trab.desemp = clamp(V.trab.desemp + 6); if (V.trab.chefe) V.trab.chefe.rel = clamp(V.trab.chefe.rel + 5); }
                agendar('distancia', V.idade + R(1, 2), { pid });
                return `Despedida na rodoviária com promessa de ligar todo dia. No primeiro mês, vocês ligaram. Todo dia mesmo.`; },
              resumo: `Ficou na cidade e topou o amor à distância com ${par.nome}.`,
              recusa: `Aos ${V.idade} você não foi morar em ${cid} com ${par.nome}. A vida lá ficou só na imaginação.` },
          ] };
      } },

    // ---------------------------------------------------------------
    { id: 'exterior', de: 30, ate: 47, peso: 3,
      pode: () => privado() && noBrasil() && !!(globalThis.finAPI && finAPI.PAISES),
      montar() {
        const lista = finAPI.PAISES.filter((x) => !V.local.paises.includes(x.id));
        const p = pick(lista.length ? lista : finAPI.PAISES), empresa = emp().nome;
        const colega = nomeAleatorio();
        return { icone: '🌍', titulo: 'Transferência internacional',
          texto: `${empresa} vai abrir uma unidade em ${p.cidade} (${p.nome}) e quer você lá. Passagem paga, salário em moeda forte e contrato de três anos renovável. Se você recusar, a vaga vai para ${colega}.`,
          lados: [
            { id: 'foi', titulo: `${p.bandeira} Ir para ${p.cidade}`,
              futuro: ['Salário multiplicado pelo câmbio', p.idioma === 'pt' ? 'Mesmo idioma, outro sotaque' : 'Idioma novo na marra', 'Família e amigos a um oceano de distância', 'Os primeiros anos são solitários'],
              f: () => {
                if (!privado() || !noBrasil()) return 'A proposta caducou: sua situação mudou antes da resposta.';
                V.local.pais = p.id; V.local.anosFora = 0;
                if (!V.local.paises.includes(p.id)) V.local.paises.push(p.id);
                V.local.cidadeBR = V.local.cidadeBR || V.cidade;
                V.cidade = `${p.cidade} (${p.nome})`; V.moraComPais = false;
                imoveis().forEach((b) => { if (b.moro) { b.moro = false; b.alugado = true; } });
                if (p.idioma !== 'pt') V.local.idiomas[p.idioma] = Math.max(V.local.idiomas[p.idioma] || 0, 25);   // curso intensivo pago pela empresa
                (V.empresas || []).forEach((e) => { e.dedic = 'distante'; });
                pais().forEach((x) => (x.rel = clamp(x.rel - 8)));
                mod({ feliz: 6 });
                agendar('saudade', V.idade + R(4, 6), { pais: p.id });
                return `${p.bandeira} Você desembarcou em ${p.cidade} com duas malas e um pacote de pão de queijo congelado escondido.`;
              },
              resumo: `Aceitou a transferência e foi morar em ${p.cidade}, ${p.nome}.`,
              recusa: `Aos ${V.idade} você recusou a transferência para ${p.cidade}. Que sotaque você teria hoje?` },
            { id: 'ficou', titulo: 'Ficar no Brasil',
              futuro: ['Família, amigos e churrasco de domingo garantidos', 'A empresa valoriza a lealdade', 'Afinidade com a chefia sobe', 'O "e se" fica guardado no bolso'],
              f: () => { if (V.trab) { V.trab.desemp = clamp(V.trab.desemp + 8); if (V.trab.chefe) V.trab.chefe.rel = clamp(V.trab.chefe.rel + 12); }
                pais().forEach((x) => (x.rel = clamp(x.rel + 5)));
                agendar('postal', V.idade + R(2, 4), { colega, cidade: p.cidade });
                return `Você agradeceu e ficou. ${colega} embarcou e prometeu mandar chocolate.`; },
              resumo: `Recusou a vida em ${p.cidade} para ficar perto de casa.`,
              recusa: `Aos ${V.idade} você não foi para ${p.cidade}, ${p.nome}. Ficou só o carimbo que não veio.` },
          ] };
      } },

    // ---------------------------------------------------------------
    { id: 'recomeco', de: 33, ate: 52, peso: 3,
      pode: () => !V.aposentado && (privado() ? V.edu.form >= 2 : V.trab && V.trab.publico ? noBrasil() : V.idade < 55 && V.edu.form >= 2),
      montar() {
        // servidor(a): cargo de confiança longe de casa
        if (V.trab && V.trab.publico) {
          const cid = V.cidade === 'Brasília' ? 'São Paulo' : 'Brasília';
          return { icone: '🏛️', titulo: 'Cargo de confiança',
            texto: `Um secretário ligou: querem você num cargo de confiança em ${cid}. Gabinete com vista, salário bem maior e um celular que toca de madrugada.`,
            lados: [
              { id: 'brasilia', titulo: `Ir para ${cid}`,
                futuro: ['Salário 30% maior', 'Gente importante na sua agenda', 'Mudança de cidade com a família toda', 'O cargo é de confiança: some quando mudar o chefe'],
                f: () => { if (!V.trab || !V.trab.publico) return 'O convite caducou.'; V.trab.salario = Math.round(V.trab.salario * 1.3); mudarPara(cid); agendar('exonerado', V.idade + R(4, 8), {}); mod({ feliz: 3 });
                  return `Terno novo, crachá dourado e um gabinete em ${cid}. A cadeira gira. Você testou umas dez vezes.`; },
                resumo: `Aceitou um cargo de confiança em ${cid}.`,
                recusa: `Aos ${V.idade} você recusou um cargo de confiança em ${cid}. O gabinete com vista ficou para outra pessoa.` },
              { id: 'raizes', titulo: 'Ficar onde está',
                futuro: ['Estabilidade e o mesmo caminho de casa', 'Progressão por tempo, sem sustos', 'Tempo para a família', 'Ninguém liga de madrugada'],
                f: () => { pais().forEach((x) => (x.rel = clamp(x.rel + 4))); const pa = parceiro(); if (pa) pa.rel = clamp(pa.rel + 6); mod({ feliz: 3 }); return 'Você agradeceu o convite e voltou para o seu café de sempre. Ninguém ligou de madrugada.'; },
                resumo: `Recusou o poder em ${cid} para ficar com a família.`,
                recusa: `Aos ${V.idade} você recusou o gabinete em ${cid}. Poderia ter subido muito… ou caído junto.` },
            ] };
        }
        // empregado(a) no privado: largar tudo para estudar o que sempre quis
        if (privado()) {
          const d = V.destino && V.destino.sonho;
          const alvo = { vidas: 'med', justica: 'dir', imperio: 'adm', familia: 'ped', fama: 'edf', mundo: 'comp', pais: 'dir', liberdade: 'adm' }[d];
          const op = CURSOS.filter((c) => !V.edu.cursos.includes(c.id));
          const c = op.find((x) => x.id === alvo) || pick(op.length ? op : CURSOS);
          const cargo = V.trab.cargo;
          return { icone: '🔄', titulo: 'Segunda-feira de novo',
            texto: `Você acordou numa segunda-feira e não reconheceu a própria vida. Bateu a vontade de largar o cargo de ${cargo} e começar ${c.nome} do zero, com bolsa integral. Ou seguir firme até a aposentadoria?`,
            lados: [
              { id: 'estudar', titulo: `Largar tudo e estudar ${c.nome}`,
                futuro: ['Diploma novo e uma carreira do zero', 'Anos sem salário: as economias vão sentir', 'Colegas de turma com metade da sua idade', 'Uma coragem que vira história'],
                f: () => { if (V.edu.facul) return 'Você já está estudando: a ideia ficou para depois.'; perderEmprego(); V.edu.facul = { curso: c.id, ano: 0, custo: 0 }; V.edu.form = Math.max(V.edu.form, 2); mod({ feliz: 8, intel: 2 });
                  return `Você pediu as contas, comprou um fichário colorido e sentou na primeira fila da aula de ${c.nome}. A turma achou que você era o(a) professor(a).`; },
                resumo: `Largou o cargo de ${cargo} para recomeçar em ${c.nome}.`,
                recusa: `Aos ${V.idade} você não largou tudo para estudar ${c.nome}. O fichário colorido ficou na papelaria.` },
              { id: 'firme', titulo: 'Seguir firme no crachá',
                futuro: ['Salário garantido e um aumento agora', 'Previsibilidade até a aposentadoria', 'A dúvida volta de vez em quando', 'Mais tempo para a família no fim de semana'],
                f: () => { if (V.trab) { V.trab.salario = Math.round(V.trab.salario * 1.08); V.trab.desemp = clamp(V.trab.desemp + 5); } mod({ feliz: -2 });
                  return 'Você tomou um café forte, ajeitou o crachá e entregou o relatório. Pediu e ganhou um aumento. A dúvida foi junto para a gaveta.'; },
                resumo: `Seguiu firme como ${cargo}, mesmo com a dúvida.`,
                recusa: `Aos ${V.idade} você não largou o cargo de ${cargo}. Era para ter sido ${c.nome}?` },
            ] };
        }
        // sem emprego: a vaga longe ou recomeçar perto
        const cid = outraCidade();
        const vagas = EMPREGOS.filter((x) => V.idade >= x.idade[0] && V.idade <= x.idade[1] && !requisitos(x).length).sort((a, b) => b.cargos[0][1] - a.cargos[0][1]);
        const vaga = vagas[0];
        if (!vaga) return null;
        return { icone: '🧭', titulo: 'Recomeçar onde?',
          texto: `Uma vaga em ${vaga.nome} apareceu, só que em ${cid}, a muitas horas de estrada. Aqui, só promessa de "a gente te liga".`,
          lados: [
            { id: 'mudou', titulo: `Pegar a vaga em ${cid}`,
              futuro: ['Emprego garantido, carteira assinada', 'Cidade nova sem conhecer ninguém', 'Família longe', 'Recomeço de verdade'],
              f: () => { mudarPara(cid); const n = nivelEntrada(vaga); const [cargo, sal] = vaga.cargos[n.nivel];
                V.trab = { id: vaga.id, cargo, nivel: n.nivel, salario: Math.round(sal * 1.05), anos: 0, anosCargo: 0, desemp: 58 }; criarChefe(V.trab); V.aposentado = false;
                pais().forEach((x) => (x.rel = clamp(x.rel - 6))); mod({ feliz: 6 });
                return `💼 Você se mudou para ${cid} e começou como ${cargo}. O ônibus da mudança atrasou, você não.`; },
              resumo: `Mudou-se para ${cid} atrás de um emprego.`,
              recusa: `Aos ${V.idade} você recusou a vaga em ${cid}. Quem sabe ali era o lugar.` },
            { id: 'raizes', titulo: 'Ficar e recomeçar perto',
              futuro: ['Família e amigos por perto', 'Indicação de conhecidos (mais chance nas entrevistas por 3 anos)', 'Sem salário por um tempo', 'Recomeço sem trocar de CEP'],
              f: () => { E().tags.indicacaoAte = V.idade + 3; pais().forEach((x) => (x.rel = clamp(x.rel + 6))); mod({ feliz: 2 });
                return 'Você espalhou o currículo na padaria, na igreja e no grupo da família. Todo mundo prometeu indicar.'; },
              resumo: 'Recusou a vaga longe e ficou perto dos seus.',
              recusa: `Aos ${V.idade} você não foi trabalhar em ${cid}. Ficou perto de quem ama.` },
          ] };
      } },

    // ---------------------------------------------------------------
    { id: 'cuidar', de: 38, ate: 75, peso: 3,
      pode: () => pais().some((p) => p.idade >= 72),
      montar() {
        const p = pais().filter((x) => x.idade >= 72).sort((a, b) => b.idade - a.idade)[0], pid = p.id;
        const quem = p.tipo === 'mae' ? 'Sua mãe' : 'Seu pai', conj = V.pessoas.find((x) => x.vivo && x.tipo === 'conjuge');
        const custo = Math.round(R(28, 48) * 1000 * (multHook('multCusto') || 1) / 1000) * 1000;
        return { icone: '🧓', titulo: `${quem} precisa de você`,
          texto: `${quem}, ${p.nome}, levou um tombo na cozinha. Nada grave, mas o médico foi claro: não dá mais para morar ${ga(p, 'sozinho', 'sozinha')}.`,
          lados: [
            { id: 'casa', titulo: 'Trazer para morar com você',
              futuro: ['Mais tempo juntos, enquanto há tempo', 'Rotina puxada e noites mal dormidas', 'Sem gastar com casa de repouso', conj ? `${conj.nome} vai ter que topar` : 'A casa fica mais cheia (e mais barulhenta)'],
              f: () => { const q = V.pessoas.find((x) => x.id === pid); if (q) q.rel = clamp(q.rel + 20); E().tags.cuidar = { id: pid, modo: 'casa' }; mod({ feliz: 2 });
                return `${p.nome} chegou com três malas, um rádio de pilha e opinião sobre a arrumação da sua cozinha.`; },
              resumo: `Levou ${p.tipo === 'mae' ? 'a mãe' : 'o pai'}, ${p.nome}, para morar junto e cuidou de perto.`,
              recusa: `Aos ${V.idade} você não levou ${p.nome} para morar com você.` },
            { id: 'repouso', titulo: 'Pagar uma casa de repouso',
              futuro: ['Cuidado profissional 24 horas', `Custa ${fmt(custo)} por ano`, 'Visitas no domingo', 'A culpa às vezes aperta'],
              f: () => { E().tags.cuidar = { id: pid, modo: 'repouso', custo };
                return `Você escolheu o Lar ${pick(['Recanto Feliz', 'Primavera', 'Bem-Te-Vi', 'Sol da Tarde'])}. ${p.nome} já ganhou o bingo duas vezes e está ${ga(p, 'insuportável', 'insuportável')} de orgulho.`; },
              resumo: `Colocou ${p.nome} numa casa de repouso e visitou todo domingo.`,
              recusa: `Aos ${V.idade} você não levou ${p.nome} para casa. E se tivesse cuidado de perto?` },
          ] };
      } },

    // ---------------------------------------------------------------
    { id: 'legado', de: 48, ate: 70, peso: 3,
      pode: () => (V.empresas || []).length > 0 && adultosFilhos().length > 0,
      montar() {
        const e = [...V.empresas].sort((a, b) => valorEmpresa(b) - valorEmpresa(a))[0], uid = e.uid;
        const f = adultosFilhos().sort((a, b) => b.rel - a.rel)[0], fid = f.id;
        const preco = Math.max(50000, Math.round(valorEmpresa(e) * R(110, 135) / 100 / 1000) * 1000);
        const talento = f.fx ? f.fx.intel : 50;
        return { icone: '🏪', titulo: `O futuro de ${e.nome}`,
          texto: `Um grupo investidor ofereceu ${fmt(preco)} por ${e.nome}. Na mesma semana, ${f.nome} perguntou no almoço de domingo: "E se eu assumir?"`,
          lados: [
            { id: 'vendeu', titulo: `Vender por ${fmtCurto(preco)}`,
              futuro: [`${fmt(preco)} na conta, de uma vez`, 'Adeus folha de pagamento e boleto de fornecedor', `${f.nome} pode ficar ${ga(f, 'magoado', 'magoada')}`, 'Seu sobrenome sai da fachada'],
              f: () => { const x = V.empresas.find((y) => y.uid === uid); if (!x) return 'A empresa já não era mais sua.'; const q = V.pessoas.find((y) => y.id === fid); if (q) q.rel = clamp(q.rel - 10); E().tags.legado = 'vendeu';
                return venderEmpresa(x, preco) + ' Você comprou uma rede de balanço no mesmo dia.'; },
              resumo: `Vendeu ${e.nome} por ${fmtCurto(preco)}.`,
              recusa: `Aos ${V.idade} você não passou ${e.nome} para ${f.nome}. A placa com o seu sobrenome saiu da fachada.` },
            { id: 'filho', titulo: `Passar para ${f.nome}`,
              futuro: [`${f.nome} assume o comando (com seus palpites)`, 'O sobrenome segue na fachada', talento >= 60 ? `${f.nome} leva jeito para a coisa` : 'O resultado depende do talento do herdeiro', 'Nada de dinheiro agora'],
              f: () => { const x = V.empresas.find((y) => y.uid === uid); if (!x) return 'A empresa já não era mais sua.'; const q = V.pessoas.find((y) => y.id === fid); if (q) q.rel = clamp(q.rel + 20);
                x.dedic = 'distante'; x.herdeiro = fid; E().tags.legado = { uid, filhoId: fid };
                return `${f.nome} sentou na sua cadeira, ajustou a altura e mudou a senha do Wi-Fi. Começou bem.`; },
              resumo: `Passou ${e.nome} para ${f.sexo === 'F' ? 'a filha' : 'o filho'}, ${f.nome}.`,
              recusa: `Aos ${V.idade} você recusou ${fmt(preco)} por ${e.nome}. Era muito dinheiro.` },
          ] };
      } },
    // ---------------------------------------------------------------
    { id: 'litoral', de: 35, ate: 72, peso: 1,
      pode: () => true,
      montar() {
        // já mora numa vila do litoral (ex.: herdou a casa da praia): a cidade grande é que chama
        if (String(V.cidade).includes('litoral')) {
          const cid = longe(), aqui = String(V.cidade).replace(' (litoral)', '');
          return { icone: '🏙️', titulo: 'A cidade grande chamou',
            texto: `Uma vaga boa e um apartamento pequeno em ${cid}. Em ${aqui} o mar é lindo, mas o único emprego aberto é de vigia de coqueiro.`,
            lados: [
              { id: 'cidade', titulo: `Mudar para ${cid}`,
                futuro: ['Mais vagas e salários melhores', 'Trânsito, barulho e delivery 24 horas', 'Saudade do pé na areia', 'Gente nova todo dia'],
                f: () => { mudarPara(cid); E().tags.vila = null; E().tags.indicacaoAte = V.idade + 3; mod({ feliz: -2 }); return `Você trocou o chinelo pelo sapato fechado em ${cid}. O sapato reclamou primeiro.`; },
                resumo: `Trocou ${aqui} pela cidade grande, ${cid}.`,
                recusa: `Aos ${V.idade} você não foi para ${cid}. Ficou com o mar.` },
              { id: 'praia', titulo: `Ficar em ${aqui}`,
                futuro: ['Saúde e humor de quem vê o mar todo dia', 'Poucas vagas de emprego', 'Vida simples e barata', 'Os amigos de sempre na beira da praia'],
                f: () => { E().tags.vila = V.cidade; mod({ feliz: 4 }); return 'Você ficou. Naquela noite, o pôr do sol pareceu feito sob medida.'; },
                resumo: `Escolheu ficar em ${aqui}, de frente para o mar.`,
                recusa: `Aos ${V.idade} você recusou a vida em ${cid}. Que carreira teria feito por lá?` },
            ] };
        }
        const vila = pick(['Vila do Mar Manso', 'Praia da Capivara', 'Enseada dos Coqueiros', 'Ponta do Siri', 'Barra do Sossego']) + ' (litoral)';
        const amigo = nomeAleatorio();
        return { icone: '🏝️', titulo: 'A vida simples chamou',
          texto: `${noBrasil() ? '' : 'Lá de longe, bateu saudade do Brasil. '}${amigo}, que largou tudo anos atrás, mandou foto de ${vila.replace(' (litoral)', '')}: rede, peixe na brasa e um "aqui tem uma casinha para alugar baratinho". Você olhou para o trânsito pela janela. Olhou de novo para a foto.`,
          lados: [
            { id: 'praia', titulo: `Mudar para ${vila.replace(' (litoral)', '')}`,
              futuro: ['Ar puro, pé na areia e menos estresse', 'Saúde e humor melhoram ano a ano', V.trab && !V.trab.publico ? 'Seu emprego fica para trás' : 'Poucas vagas de emprego por lá', 'Longe de quem ficou na cidade'],
              f: () => { let extra = ''; if (V.trab) extra = V.trab.publico && P(0.5) ? ' Você pediu remoção e conseguiu!' : perderEmprego(); E().tags.vila = vila; if (!noBrasil()) { V.local.pais = 'BR'; V.local.remoto = false; V.local.anosFora = 0; } mudarPara(vila); mod({ feliz: 8 }); pais().forEach((x) => (x.rel = clamp(x.rel - 4)));
                return `Você trocou o despertador pelo barulho das ondas em ${vila.replace(' (litoral)', '')}. O vizinho já te ensinou a limpar peixe.${extra}`; },
              resumo: `Largou a cidade grande e foi viver em ${vila.replace(' (litoral)', '')}.`,
              recusa: `Aos ${V.idade} você não foi morar na praia. A rede ficou só na foto de ${amigo}.` },
            { id: 'cidade', titulo: 'Ficar na cidade',
              futuro: ['Carreira, oportunidades e delivery 24 horas', 'Quem você ama continua por perto', 'O trânsito continua lá', 'A foto da rede vira papel de parede'],
              f: () => { if (V.trab) V.trab.desemp = clamp(V.trab.desemp + 4); mod({ feliz: -2 }); const pa = parceiro(); if (pa) pa.rel = clamp(pa.rel + 3);
                return `Você respondeu ${amigo} com um "um dia eu vou" e pôs a foto de fundo de tela. Segunda-feira, reunião às oito.`; },
              resumo: 'Escolheu ficar na cidade em vez da vida simples na praia.',
              recusa: `Aos ${V.idade} você não trocou a cidade pela praia. E se tivesse ido?` },
          ] };
      } },
    // ---------------------------------------------------------------
    { id: 'partilha', de: 52, ate: 98, peso: 1,
      pode: () => E().feitas.length < 3,
      montar() {
        const fs = V.pessoas.filter((p) => p.vivo && p.tipo === 'filho' && p.idade >= 18);
        const liq = liquido();
        if (liq >= 30000) {
          const x = Math.round(liq * 0.3 / 1000) * 1000;
          const destino = fs.length ? (fs.length === 1 ? fs[0].nome : `${fs.length} filhos`) : `a ${pick(['ONG do bairro', 'biblioteca comunitária', 'escola onde você estudou', 'casa de acolhida'])}`;
          return { icone: '🎁', titulo: 'O que fazer com o que juntou?',
            texto: `Num domingo à tarde, fazendo as contas na ponta do lápis, veio a pergunta: dar agora ${fmt(x)} para ${destino}, enquanto dá para ver a alegria, ou guardar tudo até o fim?`,
            lados: [
              { id: 'doar', titulo: `Doar ${fmtCurto(x)} em vida`,
                futuro: [`${cap(destino)} recebe agora, quando mais faz diferença`, 'Ver a alegria de perto', 'Menos reserva para imprevistos da velhice', 'Ninguém briga por herança depois'],
                f: () => { const v = Math.min(x, Math.max(0, V.dinheiro + totalInvest())); if (V.dinheiro < v) { const falta = v - V.dinheiro; for (const k in V.carteira) { const t = Math.min(V.carteira[k], falta); V.carteira[k] -= t; if (globalThis.BALANCO) BALANCO.com('invest', () => din(t)); else din(t); } }
                  din(-Math.min(v, Math.max(0, V.dinheiro))); if (fs.length) fs.forEach((p) => (p.rel = clamp(p.rel + 15))); else karma(15); mod({ feliz: 8 });
                  return fs.length ? `Você fez um almoço e entregou um envelope para cada um. Teve choro, abraço e alguém derrubou o pudim.` : `A placa com o seu nome foi pendurada na entrada. Você fingiu que não ligava e tirou umas trinta fotos.`; },
                resumo: `Doou ${fmtCurto(x)} em vida para ${destino}.`,
                recusa: `Aos ${V.idade} você não doou em vida. O dinheiro ficou para depois.` },
              { id: 'guardar', titulo: 'Guardar até o fim',
                futuro: ['Velhice tranquila e sem aperto', 'Pagar o melhor plano de saúde se precisar', fs.length ? 'Os filhos esperam (alguns reclamam)' : 'O dinheiro segue rendendo', 'Herança maior para quem ficar'],
                f: () => { fs.forEach((p) => (p.rel = clamp(p.rel - 5))); mod({ feliz: 2 }); E().tags.reserva = V.idade; return 'Você guardou o lápis, fechou o caderno e trocou a senha do banco. Prudência acima de tudo.'; },
                resumo: 'Decidiu guardar o patrimônio para a velhice.',
                recusa: `Aos ${V.idade} você preferiu não doar em vida. Teria sido bonito ver a alegria de perto.` },
            ] };
        }
        return { icone: '🧶', titulo: 'O tempo que sobra',
          texto: 'A associação do bairro perguntou se você toparia ensinar o que sabe para a garotada, de graça, todo sábado. No mesmo dia, um conhecido ofereceu um bico pago.',
          lados: [
            { id: 'ensinar', titulo: 'Ensinar de graça',
              futuro: ['A garotada do bairro vira sua turma', 'Karma lá em cima, ano após ano', 'Nenhum centavo a mais', 'Sábado ocupado para sempre'],
              f: () => { karma(10); mod({ feliz: 6 }); E().tags.ensinar = V.idade; return 'No primeiro sábado vieram quatro crianças. No terceiro, vinte. Uma delas te chamou de "mestre".'; },
              resumo: 'Passou a ensinar de graça a garotada do bairro.',
              recusa: `Aos ${V.idade} você não foi ensinar a garotada do bairro.` },
            { id: 'bico', titulo: 'Pegar o bico',
              futuro: ['Um dinheirinho extra por uns anos', 'Conta paga sem aperto', 'Cansaço no fim do dia', 'O sábado vira dia de trabalho'],
              f: () => { E().tags.bicoAte = V.idade + 5; din(5000); return 'Você pegou o bico. O primeiro pagamento já virou geladeira nova.'; },
              resumo: 'Pegou um bico para reforçar o orçamento da velhice.',
              recusa: `Aos ${V.idade} você não foi ensinar de graça no bairro. Alguém ali poderia ter virado ${gv('seu aprendiz', 'sua aprendiz')}.` },
          ] };
      } },
  ];
  const defPorId = (id) => DEFS.find((d) => d.id === id);

  // ---------- abre o modal de uma encruzilhada
  function abrir(d) {
    const m = d.montar();
    if (!m) return false;
    const idade = V.idade;
    // sem lado fixo: a ordem das colunas muda a cada vez
    const lados = P(0.5) ? m.lados : [m.lados[1], m.lados[0]];
    const escolher = (l, outro) => () => {
      if (!V.encruz || E().feitas.some((x) => x.id === d.id)) return '';
      E().feitas.push({ id: d.id, idade, escolha: l.id });
      E().tags[d.id] = l.id;
      E().ult = idade;
      let r = '';
      try { r = l.f() || ''; } catch (e) { console.error('encruzilhada', d.id, e); }
      reg({ icone: m.icone, texto: l.resumo, peso: 3, tipo: 'encruzilhada', idade });
      naoTrilhado(outro.recusa);
      return r;
    };
    fila.push({
      titulo: `🔀 Encruzilhada · ${m.titulo}`, classe: 'encruzilhada', encruzilhada: d.id,
      texto: `${m.texto} ${lados.map((l) => `${l.titulo}: ${l.futuro.join('; ')}.`).join(' Ou… ')} Não tem volta.`,
      intro: m.texto,
      lados: lados.map((l) => ({ id: l.id, titulo: l.titulo, futuro: l.futuro.slice(), icone: m.icone })),
      // opcoes[i] corresponde a lados[i] (o front põe cada botão embaixo da sua coluna)
      opcoes: [{ t: lados[0].titulo, f: escolher(lados[0], lados[1]) }, { t: lados[1].titulo, f: escolher(lados[1], lados[0]) }],
    });
    E().ult = idade;   // marca já ao abrir: se o app fechar com o modal aberto, não repete no mesmo ano
    E().abertas = (E().abertas || []).concat(d.id);
    return true;
  }

  function sortear() {
    const e = E();
    if (e.feitas.length >= MAX || presoAgora() || V.idade < 17) return;
    const n = e.feitas.length;
    const espaco = n < 2 && V.idade >= 36 ? 2 : n >= 3 ? 8 : 5;
    if (e.ult !== null && e.ult !== undefined && V.idade - e.ult < espaco) return;
    const aberta = (id) => (e.abertas || []).includes(id) || e.feitas.some((x) => x.id === id);
    const cands = DEFS.filter((d) => V.idade >= d.de && V.idade <= d.ate && !aberta(d.id) && (() => { try { return d.pode(); } catch (_) { return false; } })());
    if (!cands.length) return;
    // chance cresce perto do fim da janela; quem ainda não teve 2 depois dos 34 recebe a próxima que couber
    const urg = n < 2 && V.idade >= 34;
    const ordem = cands.map((d) => ({ d, w: Math.random() * d.peso + (V.idade >= d.ate - 1 ? 3 : 0) })).sort((a, b) => b.w - a.w);
    for (const { d } of ordem) {
      const fimJanela = V.idade >= d.ate - 1;
      const p = urg || (fimJanela && n < 2) ? 1 : (0.1 + (V.idade - d.de) / Math.max(1, d.ate - d.de) * 0.15) * (n >= 3 ? 0.35 : n >= 2 ? 0.7 : 1);
      if (!P(p)) continue;
      if (abrir(d)) return;
    }
  }

  // =====================================================================
  //  CONSEQUÊNCIAS QUE CHEGAM DEPOIS
  // =====================================================================
  const PEND = {
    // quem foi estudar fora: a cidade natal chama de volta
    natal(x) {
      const cid = x.cid;
      if (V.cidade === cid || !noBrasil()) return null;
      return { titulo: '🎄 Natal em casa', texto: `Natal em ${cid}. Na hora da sobremesa, alguém perguntou: "Quando você volta de vez?" A mesa inteira ficou em silêncio esperando.`,
        opcoes: [
          { t: `Voltar a morar em ${cid}`, f: () => { const extra = V.trab && !V.trab.publico && P(0.5) ? perderEmprego() : ''; mudarPara(cid); pais().forEach((p) => (p.rel = clamp(p.rel + 15))); mod({ feliz: 5 }); return `Você voltou para ${cid}. A cama de solteiro continuava no mesmo lugar.${extra}`; } },
          { t: 'Seguir na cidade grande', f: () => { pais().forEach((p) => (p.rel = clamp(p.rel - 3))); mod({ feliz: 1 }); return 'Você prometeu vir mais vezes. Prometeu de verdade.'; } },
        ] };
    },
    startup(x) {
      const s = { sexo: x.sexo };
      const chance = 0.32 + (V.st.intel - 50) / 300 + sorte() + (temTraco && temTraco('ambicioso') ? 0.06 : 0);
      const r = Math.random();
      const mesmo = V.trab && V.trab.id === x.trab;
      if (r < chance * 0.55) {
        const v = Math.round(Math.max(80000, (V.trab ? V.trab.salario : 60000) * R(4, 10)) / 1000) * 1000;
        din(v); mod({ feliz: 15 });
        reg({ icone: '🚀', texto: `A startup com ${x.nome} foi comprada: ${fmtCurto(v)} na sua conta.`, peso: 4, tipo: 'loteria' });
        return { titulo: '🚀 A startup deu certo!', texto: `Uma gigante do setor comprou ${x.ideia}. Sua parte: ${fmt(v)}. ${x.nome} chorou no telefone.`, classe: 'momento', opcoes: [{ t: 'Toca o sino! 🔔' }] };
      }
      if (r < chance) {
        if (mesmo) { const e = emp(); if (V.trab.nivel < e.cargos.length - 1) { V.trab.nivel++; V.trab.cargo = e.cargos[V.trab.nivel][0]; notarExp(V.trab, false); } V.trab.salario = Math.round(V.trab.salario * 1.8); V.trab.anosCargo = 0; }
        mod({ feliz: 8 });
        add(`🌱 ${cap(x.ideia)} virou empresa de verdade. ${mesmo ? `Você agora é ${V.trab.cargo} e ganha ${fmt(V.trab.salario)}/ano.` : 'Sua parte rendeu dividendos e orgulho.'}`, 'good');
        if (!mesmo) din(R(20, 60) * 1000);
        return null;
      }
      mod({ feliz: -10 });
      reg({ icone: '💥', texto: `A startup com ${x.nome} quebrou.`, peso: 3, tipo: 'falencia' });
      const extra = mesmo ? perderEmprego() : '';
      add(`💥 O dinheiro do investidor acabou e ${x.ideia} fechou as portas. ${x.nome} ficou com o quadro branco.${extra}`, 'bad');
      return null;
    },
    pedido(x) {
      const p = V.pessoas.find((q) => q.id === x.pid);
      if (!p || !p.vivo || p.tipo !== 'parceiro') return null;
      return { titulo: `💍 ${p.nome}`, texto: `Primeiro ano na cidade nova. ${p.nome} preparou um jantar, apagou a luz e disse: "Você largou tudo por mim. Agora é a minha vez de perguntar…"`,
        opcoes: [
          { t: 'Dizer sim', f: () => casar(p) },
          { t: 'Pedir mais um tempo', f: () => { p.rel = clamp(p.rel - 12); mod({ feliz: -3 }); return `${p.nome} guardou a aliança na gaveta. "Tudo bem", disse. Não pareceu tudo bem.`; } },
        ] };
    },
    distancia(x) {
      const p = V.pessoas.find((q) => q.id === x.pid);
      if (!p || !p.vivo || (p.tipo !== 'parceiro' && p.tipo !== 'conjuge')) return null;
      if (P(p.rel / 110)) {
        p.rel = clamp(p.rel + 18); mod({ feliz: 8 });
        reg({ icone: '💞', texto: `O amor à distância com ${p.nome} sobreviveu.`, peso: 3, tipo: 'casou' });
        add(`💞 ${p.nome} conseguiu transferência e voltou. A distância virou piada interna do casal.`, 'good');
        return null;
      }
      const t = terminar(p);
      add(`💔 A distância venceu. ${t}`, 'bad');
      reg({ icone: '💔', texto: `O amor à distância com ${p.nome} não resistiu.`, peso: 3, tipo: 'divorcio' });
      return null;
    },
    saudade(x) {
      if (!V.local || V.local.pais !== x.pais) return null;
      const p = finAPI.PAISES.find((q) => q.id === x.pais);
      const cid = V.local.cidadeBR || pick(CIDADES);
      return { titulo: `${p ? p.bandeira : '🌍'} Saudade`, texto: `Você está há ${V.local.anosFora} anos em ${p ? p.cidade : 'outro país'}. Numa noite fria, sentiu cheiro de feijão no corredor do prédio e quase chorou. Voltar ou ficar de vez?`,
        opcoes: [
          { t: `Voltar para ${cid}`, f: () => { V.local.pais = 'BR'; V.local.remoto = false; V.local.anosFora = 0; V.cidade = cid; const extra = V.trab && !V.trab.publico && P(0.5) ? ' A empresa te manteve no escritório brasileiro.' : perderEmprego(); pais().forEach((q) => (q.rel = clamp(q.rel + 10))); mod({ feliz: 8 }); return `🇧🇷 Você voltou para ${cid}. O primeiro pão na chapa teve gosto de vitória.${extra}`; } },
          { t: 'Ficar de vez', f: () => { E().tags.cidadania = x.pais; mod({ feliz: 4 }); if (p && p.idioma !== 'pt') V.local.idiomas[p.idioma] = clamp((V.local.idiomas[p.idioma] || 0) + 10); return 'Você tirou a cidadania e aprendeu a reclamar do tempo como um(a) local.'; } },
        ] };
    },
    postal(x) { add(`📮 ${x.colega} mandou um cartão-postal de ${x.cidade}: "Isso aqui podia ser você." Muito simpático. Obrigado(a), ${x.colega}.`); return null; },
    exonerado() {
      if (!V.trab || !V.trab.publico) return null;
      V.trab.salario = Math.round(V.trab.salario / 1.3);
      add('🏛️ Mudou o governo e o cargo de confiança acabou. Você voltou ao salário de antes, com histórias ótimas para o churrasco.', 'bad');
      return null;
    },
  };

  // =====================================================================
  //  EFEITOS DURADOUROS (todo ano)
  // =====================================================================
  function duradouros() {
    const t = E().tags;
    // estudou fora: bolsa de moradia enquanto faz faculdade e um pouco de distância da família
    if (t.estrada === 'fora') {
      if (V.edu.facul && V.idade <= 26 && noBrasil()) { din(12000); add('🎒 Bolsa de moradia estudantil: +R$ 12.000', 'money'); }
      if (P(0.25)) pais().forEach((p) => (p.rel = clamp(p.rel - 2)));
    }
    // ficou perto: família ajuda até os 25 e a relação com os pais cai mais devagar
    if (t.estrada === 'perto') {
      pais().forEach((p) => (p.rel = clamp(p.rel + 1)));
      if (V.idade <= 25 && pais().length && P(0.4)) { const x = R(2, 6) * 500; din(x); add(`👪 A família deu uma força: +${fmt(x)}`, 'money'); }
    }
    if (t.ensinar && P(0.5)) karma(1);
    if (t.bicoAte && V.idade <= t.bicoAte) { const x = R(5, 8) * 1000; din(x); mod({ saude: -1 }); add(`🧰 Bico: +${fmt(x)}`, 'money'); }
    // morar na praia: saúde e humor sobem devagar
    if (t.vila && V.cidade === t.vila) mod({ saude: P(0.5) ? 1 : 0, feliz: 1 });
    // vaga segura: difícil ser demitido(a), difícil disparar
    if (t.seguraAte && V.idade <= t.seguraAte && V.trab && !V.trab.publico) V.trab.desemp = Math.max(30, Math.min(74, V.trab.desemp));
    // cuidar de pai/mãe
    if (t.cuidar) {
      const p = V.pessoas.find((q) => q.id === t.cuidar.id);
      if (!p || !p.vivo) {
        if (!t.cuidar.fim) { t.cuidar.fim = V.idade; if (p) add(`🕊️ ${t.cuidar.modo === 'casa' ? `Você cuidou de ${p.nome} até o fim, em casa.` : `${p.nome} partiu em paz no lar de idosos, com você de mãos dadas.`}`); }
      } else if (t.cuidar.modo === 'casa') {
        mod({ feliz: -2, saude: -1 }); p.rel = clamp(p.rel + 3);
        const c = V.pessoas.find((q) => q.vivo && q.tipo === 'conjuge'); if (c) c.rel = clamp(c.rel - 2);
      } else {
        din(-t.cuidar.custo); p.rel = clamp(p.rel - 1);
        add(`🧓 Casa de repouso de ${p.nome}: -${fmt(t.cuidar.custo)}`, 'money');
      }
    }
    // empresa nas mãos do(a) herdeiro(a)
    if (t.legado && typeof t.legado === 'object') {
      const e = (V.empresas || []).find((x) => x.uid === t.legado.uid), f = V.pessoas.find((q) => q.id === t.legado.filhoId);
      if (e && f && f.vivo) {
        const tal = f.fx ? f.fx.intel : 50;
        e.dedic = 'distante';
        e.rep = clamp(e.rep + Math.round((tal - 55) / 10) + R(-1, 2));
        e.caixa += Math.round(negocioPorId(e.tipo).fat * e.filiais * (tal - 45) / 1000);   // gestão melhor que a de um gerente qualquer
        if (P(0.25)) f.rel = clamp(f.rel + 2);
      }
    }
  }

  // =====================================================================
  //  AVISO DE ESTAGNAÇÃO (5+ anos no mesmo cargo privado sem promoção)
  // =====================================================================
  function diagnostico(t) {
    const af = afinidade();
    const precisa = Math.round(70 - (af - 50) / 5);
    const motivos = [];
    if (t.desemp < precisa) motivos.push(`seu desempenho está em ${t.desemp}, e para subir precisa passar de ${precisa}`);
    if (af < 45) motivos.push(`a afinidade com ${t.chefe ? t.chefe.nome : 'a chefia'} está baixa (${af}%): quem não é lembrado(a) não é promovido(a)`);
    if (!motivos.length) motivos.push(`os números estão bons (desempenho ${t.desemp}, afinidade ${af}%), mas promoção só sai em ${Math.round((0.4 + (af - 50) / 150 + bonusPos()) * 100)}% dos anos: falta alguém notar`);
    return { af, precisa, motivos };
  }
  function avisoEstagnacao() {
    const t = V.trab;
    if (!privado() || t.nivel >= topo() || t.anosCargo < 5) return false;
    const marca = `${t.id}:${t.nivel}`;
    if (t.estag && t.estag.m === marca && t.anosCargo - t.estag.anos < 5) return false;
    t.estag = { m: marca, anos: t.anosCargo };
    const { motivos } = diagnostico(t);
    const prox = emp().cargos[t.nivel + 1][0];
    const c = t.chefe;
    fila.push({
      titulo: '⏳ Parado(a) no mesmo cargo', classe: 'estagnacao',
      texto: `${t.anosCargo} anos como ${t.cargo} e nada de virar ${prox}. Por quê? ${cap(motivos.join('; '))}.`,
      motivos,
      opcoes: [
        { t: '💰 Pedir aumento', f: () => {
          if (V.trab !== t) return 'Você já não está mais nesse emprego.';
          if (t.desemp >= 55 && P(0.3 + afinidade() / 200)) { const pct = R(8, 14); t.salario = Math.round(t.salario * (1 + pct / 100)); mod({ feliz: 5 }); return `${c ? c.nome : 'A chefia'} topou: +${pct}% de salário. A promoção ainda não, mas já é alguma coisa.`; }
          if (c) c.rel = clamp(c.rel - 6); mod({ feliz: -3 });
          return `"Agora não é o momento", disse ${c ? c.nome : 'a chefia'}. Você saiu da sala com a sensação de que nunca é o momento.`;
        } },
        { t: `💬 Conversar com ${c ? c.nome : 'a chefia'}`, f: () => {
          if (V.trab !== t) return 'Você já não está mais nesse emprego.';
          if (c) c.rel = clamp(c.rel + R(5, 10));
          t.desemp = clamp(t.desemp + (afinidade() >= 40 ? R(5, 9) : R(1, 3)));
          return `Você pediu uma conversa franca. ${c ? c.nome : 'A chefia'} listou o que falta para ${prox} e você anotou tudo. Afinidade e desempenho subiram.`;
        } },
        { t: '⏱️ Mostrar serviço (hora extra)', f: () => {
          if (V.trab !== t) return 'Você já não está mais nesse emprego.';
          const x = Math.round(t.salario * 0.04); din(x); t.desemp = clamp(t.desemp + R(6, 10)); mod({ saude: -R(1, 3), feliz: -3 });
          return `Você virou a pessoa que apaga a luz do escritório. +${fmt(x)} de hora extra e o desempenho subiu.`;
        } },
        { t: '🔎 Procurar outro emprego', f: () => {
          if (V.trab !== t) return 'Você já não está mais nesse emprego.';
          const area = (AREAS_EMP[t.id] || [])[0];
          const op = EMPREGOS.filter((x) => x.id !== t.id && V.idade >= x.idade[0] && V.idade <= x.idade[1] && !requisitos(x).length && (AREAS_EMP[x.id] || []).includes(area));
          const alvo = op.length ? pick(op) : null;
          if (!alvo) { t.desemp = clamp(t.desemp - 3); return 'Você mandou currículo para meio mundo. Ninguém da sua área respondeu ainda.'; }
          const n = nivelEntrada(alvo), [cargo, sal] = alvo.cargos[n.nivel];
          if (sal * 0.98 <= t.salario * 0.9 || !P(0.6 + sorte())) { return `Você fez entrevista em ${alvo.nome}, mas a proposta (${cargo}) não valia a troca. Ficou onde estava.`; }
          V.trab = { id: alvo.id, cargo, nivel: n.nivel, salario: Math.round(Math.max(sal, t.salario * 1.05)), anos: 0, anosCargo: 0, desemp: 58 };
          criarChefe(V.trab, true); mod({ feliz: 6 });
          return `💼 Você saiu e foi para ${alvo.nome} como ${cargo}. Salário: ${fmt(V.trab.salario)}/ano. Na despedida, ${c ? c.nome : 'a chefia'} disse que "sempre acreditou em você".`;
        } },
        { t: '🛋️ Acomodar-se', f: () => { mod({ feliz: 4 }); t.desemp = clamp(t.desemp - 2); return 'Você decidiu que o cargo está ótimo assim. Comprou uma almofada para a cadeira do escritório.'; } },
      ],
    });
    return true;
  }

  // =====================================================================
  //  ESTADO E GANCHOS
  // =====================================================================
  const novo = () => ({ feitas: [], tags: {}, pend: [], ult: null, abertas: [] });
  function migrarEncruz() {
    if (!V) return;
    if (!V.encruz || typeof V.encruz !== 'object') V.encruz = novo();
    V.encruz = Object.assign(novo(), V.encruz);
    ['feitas', 'pend', 'abertas'].forEach((k) => { if (!Array.isArray(V.encruz[k])) V.encruz[k] = []; });
    if (!V.encruz.tags || typeof V.encruz.tags !== 'object') V.encruz.tags = {};
    // modal aberto que se perdeu (app fechado): libera para sortear de novo
    V.encruz.abertas = V.encruz.abertas.filter((id) => V.encruz.feitas.some((x) => x.id === id));
  }

  function anoEncruz() {
    if (!V.encruz) migrarEncruz();
    if (V.idade < 17) return;
    try { duradouros(); } catch (e) { console.error('encruz.duradouros', e); }
    if (presoAgora()) return;
    // consequências marcadas (no máximo um modal por ano)
    const e = E();
    let modalPend = false;
    for (const x of [...e.pend]) {
      if (V.idade < x.idade) continue;
      e.pend = e.pend.filter((y) => y !== x);
      const f = PEND[x.tipo];
      if (!f) continue;
      if (modalPend) { x.idade = V.idade + 1; e.pend.push(x); continue; }
      let m = null;
      try { m = f(x.dados || {}); } catch (err) { console.error('encruz.pend', x.tipo, err); }
      if (m) { fila.push(m); modalPend = true; }
    }
    if (!modalPend) sortear();
    avisoEstagnacao();
  }

  globalThis.ENCRUZ = {
    feitas: () => (V && V.encruz ? V.encruz.feitas.map((x) => ({ ...x })) : []),
    tags: () => (V && V.encruz ? { ...V.encruz.tags } : {}),
    DEFS,
    abrir: (id) => { const d = defPorId(id); return d ? abrir(d) : false; },   // para testes
  };

  MODULOS.push({
    id: 'encruzilhadas',
    migrar: migrarEncruz,
    nascer() { V.encruz = novo(); },
    herdar() { V.encruz = novo(); },
    ano: anoEncruz,
    // quem estudou fora tem rede de contatos; quem ficou disputa menos vagas; indicação de conhecidos ajuda
    bonusVaga() {
      const t = V && V.encruz && V.encruz.tags;
      if (!t) return 0;
      let b = 0;
      if (t.estrada === 'fora') b += 0.06;
      if (t.estrada === 'perto' && V.idade < 30) b -= 0.03;
      if (t.indicacaoAte && V.idade <= t.indicacaoAte) b += 0.12;
      if (t.vila && V.cidade === t.vila) b -= 0.08;
      return b;
    },
  });
})();
