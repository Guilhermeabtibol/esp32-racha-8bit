// =====================================================================
//  Módulo: Protagonista da História (fase 4 · F5)
//  Os acontecimentos do mundo (mundo.js) CONVOCAM o jogador quando ele tem o
//  papel certo: médico(a) na epidemia, governante no fechamento da cidade,
//  quem manda na economia no plano de resgate da crise, atleta na final do
//  megaevento, político(a) nas obras, empresário(a) no contrato, startup na
//  nova era, juiz(a)/delegado(a)/auditor(a) na CPI da bolha.
//  Cada convocação é uma mini-campanha de 2 a 3 capítulos (um por ano) com
//  pelo menos 2 desfechos. O desfecho vira FEITO: entra nas manchetes do
//  mundo (MUNDO.registrarFeito), ecoa nos anos seguintes e fica gravado na
//  semente do mundo (S.mundoFeitos) para as vidas futuras, menos no Modo Deus.
//  Papéis lidos de V.trab, V.soc.pol (sociedade.js), V.palco e V.empresas.
//  Cada capítulo é um modal { classe: 'cena capitulo', cena: { tipo: 'historia' }, historia: { id, cap, total } }.
//  Estado em V.historia = { ativa, lista: [{ id, ano, desfecho }], feitos: [], vistos: {}, topo, fimAno }.
//  Expõe globalThis.HISTORIA = { feitos(), convocacoes(), ativa(), defs(), teveTopo(), convocar(id) }.
//    feitos() → [{ ano, ic, titulo, manchete }] desta vida
//    convocacoes() → [{ id, ic, nome, ano, cap, total, desfecho|null, ativa: bool }]
// =====================================================================
'use strict';
(function () {
  const MAX_CONV = 4;          // convocações por vida
  const CHANCE = 0.85;         // com o papel certo, quase sempre a História chama
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const com = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const H = () => (V && V.historia) || null;
  const cap1 = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  // "a Crise das..." → "da Crise das..." / "o Tombo..." → "do Tombo..."
  const de = (nome) => String(nome).replace(/^a /, 'da ').replace(/^o /, 'do ').replace(/^os /, 'dos ').replace(/^as /, 'das ');
  const sem = (nome) => String(nome).replace(/^(a|o|os|as) /, '');
  const quem = () => nomeCompleto(V);
  const sob = () => V.sobrenome || V.nome;
  const dM = (c) => 'd' + c.x.mega;   // 'o Mundial…' → 'do Mundial…', 'os Jogos…' → 'dos Jogos…'

  // ---------- leituras de papel (todas toleram ausência)
  const tid = () => (V.trab && V.trab.id) || null;
  const niv = () => (V.trab && V.trab.nivel) || 0;
  const topoDe = (k) => { const e = V.trab && empregoPorId(V.trab.id); return !!e && niv() >= e.cargos.length - k; };
  const pol = () => (V.soc && V.soc.pol) || {};
  const cargoP = () => { const c = pol().cargo; return c && globalThis.__soc && __soc.cargoPol ? __soc.cargoPol(c) : null; };
  const nomeCargoP = () => { const c = cargoP(); return c ? g(c.m, c.f) : ''; };
  const palco = () => (V.palco && V.palco.ativo && !V.palco.aposentado ? V.palco : null);
  const empresas = () => (Array.isArray(V.empresas) ? V.empresas : []);
  const valorEmp = (e) => { try { return valorEmpresa(e); } catch (_) { return 0; } };
  const maiorEmpresa = () => empresas().slice().sort((a, b) => valorEmp(b) - valorEmp(a))[0] || null;
  const SAUDE = ['medico', 'medsus', 'enfermeiro', 'bioimpressao'];
  const JUSTICA = ['juiz', 'stf', 'delegado', 'pf', 'auditor', 'anjud'];
  const titSaude = () => (['medico', 'medsus'].includes(tid()) ? g('Dr.', 'Dra.') : tid() === 'enfermeiro' ? g('Enfermeiro', 'Enfermeira') : g('O especialista', 'A especialista'));

  // "cargo de topo" (para a métrica do TL e para o Mural): topo de carreira, mandato alto, general, STF, palco alto, empresa grande
  const TOPO = ['medico', 'enfermeiro', 'advogado', 'engenheiro', 'dev', 'medsus', 'juiz', 'delegado', 'auditor', 'pf', 'anjud'];
  function ehTopo() {
    if (TOPO.includes(tid()) && topoDe(1)) return true;
    if ((tid() === 'gestor' && niv() >= 3) || tid() === 'stf' || (tid() === 'cadete' && niv() >= 6)) return true;
    const c = cargoP(); if (c && c.nivel >= 2) return true;
    if (V.palco && (V.palco.auge || 0) >= 4) return true;
    return empresas().some((e) => valorEmp(e) >= 2e6);
  }

  // =====================================================================
  //  CATÁLOGO DE CONVOCAÇÕES
  //  gatilho(I, y) → { chave, ...dados do acontecimento } | null  (I = MUNDO.inicios(y))
  //  papel(ctx) → { rot, tipo } | null
  //  caps: [fn(c) → { texto, opcoes }], um por ano; gap(c) → anos até o próximo
  //  fim(c, desfecho) é chamado pela opção do último capítulo
  // =====================================================================
  const CONV = [];

  // ---------------- 1 · Linha de frente (epidemia × saúde)
  CONV.push({
    id: 'linha_frente', ic: '🩺', nome: 'Linha de frente', total: 3,
    gatilho: (I) => (I.epidemia ? { chave: 'epi:' + I.epidemia.de, ep: I.epidemia.nome } : null),
    papel: () => (SAUDE.includes(tid()) ? { rot: V.trab.cargo, tipo: 'saude' } : null),
    gap: () => 1,
    caps: [
      (c) => ({ texto: `A ${c.x.ep} lotou os hospitais. A direção reuniu todo mundo no refeitório e pediu voluntários para a ala de isolamento. Os olhos da sala foram direto para você.`,
        opcoes: [
          { t: '🛡️ Ir para a linha de frente', f: () => { c.s += 2; mod({ saude: -R(3, 8), feliz: -2 }); if (V.trab) V.trab.desemp = clamp(V.trab.desemp + 8); if (P(0.3) && !V.doencas.includes('epidemia')) V.doencas.push('epidemia'); return 'Você vestiu o macacão, escreveu o nome na viseira e entrou. Os plantões agora têm 36 horas.'; } },
          { t: '⏱️ Atender no seu turno, sem heroísmo', f: () => { c.s += 0; return 'Você cumpriu as suas horas, cansado(a), e voltou para casa com medo de abraçar os seus.'; } },
          { t: '🏠 Pedir licença para proteger a família', f: () => { c.s -= 2; karma(-1); mod({ feliz: 2 }); return 'Você se afastou. A família agradeceu; o grupo do hospital ficou em silêncio.'; } },
        ] }),
      (c) => ({ texto: `Segundo ano da ${c.x.ep}. Faltam leitos e sobra improviso. Você percebeu um padrão nos pacientes que melhoram e tem uma ideia. E descobriu que respiradores comprados pela prefeitura nunca chegaram.`,
        opcoes: [
          { t: '🧪 Testar o protocolo novo e publicar', f: () => { const ok = P(0.45 + V.st.intel / 250 + sorte()); c.s += ok ? 2 : 0; c.d.protocolo = ok ? 1 : 0; mod({ intel: 2 }); return ok ? 'Os números melhoraram na sua ala. Hospitais do país inteiro pediram o seu protocolo por mensagem.' : 'O protocolo não fez diferença. Pelo menos você descartou uma hipótese.'; } },
          { t: '📋 Seguir o protocolo oficial', f: () => { c.s += 1; return 'Sem invenção: rigor, checklist e muita água. Funcionou o que dava para funcionar.'; } },
          { t: '📣 Denunciar os respiradores sumidos', f: () => { c.s += 1; c.d.denuncia = 1; karma(4); if (V.trab) V.trab.desemp = clamp(V.trab.desemp - 6); return 'Você deu entrevista de máscara. A diretoria não gostou; a cidade, sim.'; } },
        ] }),
      (c) => {
        if (c.s >= 3) {
          return { texto: `A ${c.x.ep} perdeu força. A cidade quer te dar a Medalha da Saúde numa cerimônia transmitida pela TV.`,
            opcoes: [
              { t: '🏅 Aceitar em nome da equipe', f: () => fim(c, 'heroi', { ic: '🏅', titulo: `A ala ${sob()} na ${c.x.ep}`, manchete: `${titSaude()} ${quem()} recebe a Medalha da Saúde: a ala de isolamento que não fechou salvou milhares na ${c.x.ep}${c.d.protocolo ? ', e o protocolo leva o nome da equipe' : ''}.`, peso: 5, fama: 12, feliz: 12, karma: 6, momento: `Herói${g('', 'na')} da ${c.x.ep}: a Medalha da Saúde em nome da equipe.` }) },
              { t: '🩺 Recusar a medalha e voltar ao plantão', f: () => fim(c, 'heroi_discreto', { ic: '🩺', titulo: `O plantão de ${quem()}`, manchete: `${titSaude()} ${quem()} recusa medalha pela ${c.x.ep}: "Herói é quem não voltou para casa". A frase vira mural no hospital.`, peso: 5, fama: 8, feliz: 8, karma: 10, momento: `Recusou a medalha da ${c.x.ep} e voltou ao plantão.` }) },
            ] };
        }
        if (c.s >= 0) {
          return { texto: `A ${c.x.ep} foi embora. No hospital, uma placa na parede agradece "aos profissionais que ficaram". O seu nome está lá, entre dezenas.`,
            opcoes: [{ t: 'Passar a mão na placa e seguir', f: () => fim(c, 'placa', { ic: '🪧', titulo: `Os que ficaram na ${c.x.ep}`, manchete: `Hospital inaugura placa aos profissionais da ${c.x.ep}; entre os nomes, ${quem()}${c.d.denuncia ? ', que denunciou o sumiço dos respiradores' : ''}.`, peso: 4, fama: 3, feliz: 4, karma: 3, momento: `Trabalhou na ${c.x.ep} e ganhou um nome na placa do hospital.` }) }] };
        }
        return { texto: `A ${c.x.ep} passou. Um colega da sua equipe virou o rosto da vitória na TV. Ninguém perguntou por você.`,
          opcoes: [{ t: 'Engolir em seco', f: () => fim(c, 'ausente', { ic: '🫥', titulo: '', manchete: '', peso: 2, feliz: -6, momento: `Ficou de fora da linha de frente da ${c.x.ep}.` }) }] };
      },
    ],
  });

  // ---------------- 2 · Fechar ou não a cidade (epidemia × governante/general)
  CONV.push({
    id: 'fechar', ic: '🚧', nome: 'Fechar ou não fechar', total: 3,
    gatilho: (I) => (I.epidemia ? { chave: 'epi:' + I.epidemia.de, ep: I.epidemia.nome } : null),
    papel: () => {
      const c = pol().cargo;
      if (['prefeito', 'governador', 'presidente'].includes(c)) return { rot: nomeCargoP(), tipo: 'governo', lugar: c === 'prefeito' ? 'a cidade' : c === 'governador' ? 'o estado' : 'o país' };
      if (tid() === 'cadete' && niv() >= 6) return { rot: V.trab.cargo, tipo: 'general', lugar: 'a logística do país' };
      return null;
    },
    gap: () => 1,
    caps: [
      (c) => c.p.tipo === 'general'
        ? { texto: `Com a ${c.x.ep}, o governo põe o Exército na logística: hospitais de campanha, vacinas, transporte. O comando é seu.`,
          opcoes: [
            { t: '🚛 Tudo para as cidades pequenas primeiro', f: () => { c.s += 2; return 'Caminhões verdes nas estradas de terra. Prefeitos de lugares que você nunca ouviu falar te ligam chorando.'; } },
            { t: '🏙️ Proteger as capitais', f: () => { c.s += 1; return 'As capitais respiraram. O interior esperou.'; } },
            { t: '🎖️ Seguir o protocolo militar à risca', f: () => { c.s += 0; return 'Ordem unida, planilha e burocracia. Lento, mas sem erros grandes.'; } },
          ] }
        : { texto: `A ${c.x.ep} chegou. Os hospitais pedem que você feche ${c.p.lugar}. O comércio implora que não. Os dois lados estão na porta do seu gabinete.`,
          opcoes: [
            { t: '🚧 Fechar tudo agora', f: () => { c.s += 2; c.d.fechou = 1; popPol(-8); return 'Ruas vazias, lojas de portas baixas e um silêncio que ninguém esquece.'; } },
            { t: '🏫 Fechar só escolas e eventos', f: () => { c.s += 1; return 'Meio-termo: metade reclama porque fechou, metade porque não fechou.'; } },
            { t: '🛍️ "A economia não pode parar"', ruim: true, f: () => { c.s -= 2; c.d.aberto = 1; popPol(4); return 'O comércio aplaudiu. Os médicos, não.'; } },
          ] },
      (c) => ({ texto: `Um laboratório estrangeiro oferece vacinas já, a preço alto. A fábrica nacional promete para o ano que vem. E um "amigo" ligou oferecendo intermediar a compra, com comissão para você.`,
        opcoes: [
          { t: '💉 Comprar agora, custe o que custar', f: () => { c.s += 2; popPol(3); return 'Os primeiros lotes chegaram de madrugada, com escolta e transmissão ao vivo.'; } },
          { t: '🏭 Esperar a vacina nacional', f: () => { c.s += 0; return 'Você apostou na fábrica do país. Mais barato, mas mais lento.'; } },
          { t: '🤝 Aceitar a intermediação do "amigo"', ruim: true, f: () => { const x = Math.round(R(30, 120) * 1e4); com('politica', () => din(x)); karma(-12); c.s -= 1; c.d.propina = x; if (pol().propinas !== undefined) pol().propinas++; return `Você fechou pelo amigo. ${fmt(x)} apareceram numa conta que ninguém conhece.`; } },
        ] }),
      (c) => {
        const lugar = c.p.lugar;
        const opc = (desfecho, f) => [{ t: 'Ler os jornais', f: () => fim(c, desfecho, f) }];
        if (c.d.propina && P(0.6)) return { texto: 'Um e-mail vazou. A comissão das vacinas está na capa de todos os portais.', opcoes: opc('escandalo', { ic: '🚨', titulo: `O escândalo das vacinas da ${c.x.ep}`, manchete: `CPI da Vacina: ${c.p.rot} ${quem()} é acusad${g('o', 'a')} de cobrar comissão na compra contra a ${c.x.ep}.`, peso: 4, fama: 6, feliz: -12, karma: -5, pop: -25, tipo: 'escandalo', momento: `Virou escândalo nacional na CPI da Vacina da ${c.x.ep}.` }) };
        if (c.s >= 3) return { texto: `A ${c.x.ep} perdeu força. Universidades começam a comparar os números de cada lugar. O seu saiu na frente.`, opcoes: opc('salvou', { ic: '🛡️', titulo: `A resposta ${sob()} à ${c.x.ep}`, manchete: `Estudo conclui: a resposta rápida de ${c.p.rot} ${quem()} salvou ${R(8, 40)} mil vidas na ${c.x.ep}. Outros países pedem o manual.`, peso: 5, fama: 12, feliz: 12, karma: 6, pop: 15, momento: `A resposta rápida à ${c.x.ep} salvou milhares de vidas.` }) };
        if (c.d.aberto) return { texto: `A ${c.x.ep} passou e deixou uma conta que não é em dinheiro. Os números de ${lugar} foram os piores da região.`, opcoes: opc('tragedia', { ic: '⚰️', titulo: `A tragédia de ${lugar} na ${c.x.ep}`, manchete: `${cap1(lugar)} de ${c.p.rot} ${quem()} tem o pior índice da ${c.x.ep}. "A economia não pode parar" vira frase de protesto.`, peso: 4, fama: 4, feliz: -10, karma: -4, pop: -15, tipo: 'tragedia', momento: `Manteve tudo aberto na ${c.x.ep}; os números cobraram.` }) };
        return { texto: `A ${c.x.ep} passou. Não houve desastre nem milagre em ${lugar}. Só cansaço e alívio.`, opcoes: opc('meio', { ic: '📊', titulo: `A ${c.x.ep} sob ${quem()}`, manchete: `Balanço da ${c.x.ep}: a gestão de ${c.p.rot} ${quem()} termina sem glória nem tragédia.`, peso: 3, fama: 3, feliz: 2, pop: 2, momento: `Atravessou a ${c.x.ep} no comando.` }) };
      },
    ],
  });
  const popPol = (x) => { const p = pol(); if (p && p.cargo && typeof p.pop === 'number') p.pop = clamp(p.pop + x); };

  // ---------------- 3 · Plano de resgate (crise × quem manda na economia)
  CONV.push({
    id: 'resgate', ic: '🛟', nome: 'O plano de resgate', total: 3,
    gatilho: (I) => (I.crise ? { chave: 'crise:' + I.crise.de, crise: I.crise.nome, forca: I.crise.forca } : null),
    papel: () => {
      const c = pol().cargo;
      if (['presidente', 'governador', 'senador', 'dep_fed', 'prefeito', 'dep_est'].includes(c)) return { rot: nomeCargoP(), tipo: 'governo', lugar: c === 'prefeito' ? 'A cidade' : c === 'governador' || c === 'dep_est' ? 'O estado' : 'O país' };
      if (tid() === 'gestor' && niv() >= 3) return { rot: V.trab.cargo, tipo: 'mercado' };
      if (['stf', 'juiz'].includes(tid()) && topoDe(1)) return { rot: V.trab.cargo, tipo: 'tecnico' };
      if (tid() === 'auditor') return { rot: V.trab.cargo, tipo: 'tecnico' };
      const e = maiorEmpresa(); if (e && valorEmp(e) >= 2e6) return { rot: `dono${g('', 'a')} de ${e.nome}`, tipo: 'mercado' };
      return null;
    },
    gap: () => 1,
    caps: [
      (c) => ({ texto: `${cap1(c.x.crise)} derrubou a bolsa e as vendas. ${c.p.tipo === 'governo' ? `${c.p.lugar || 'O país'} espera o seu plano.` : 'O governo chamou um grupo pequeno para desenhar o plano de resgate, e você é uma das cadeiras.'} Três caminhos estão na mesa.`,
        opcoes: [
          { t: '🏗️ Ousado: crédito barato e obras', f: () => { c.d.linha = 'ousado'; return 'Você defendeu gastar agora para não perder tudo depois. Metade da sala se assustou.'; } },
          { t: '✂️ Austero: cortar gastos e segurar juros', f: () => { c.d.linha = 'austero'; return 'Você defendeu apertar o cinto de todo mundo, a começar pelo governo.'; } },
          { t: '🏦 Salvar os bancos primeiro', f: () => { c.d.linha = 'bancos'; karma(-2); return 'Sem bancos não há crédito, você explicou. Na rua, ninguém gostou da frase.'; } },
        ] }),
      (c) => ({ texto: `O plano travou. ${c.p.tipo === 'governo' ? 'O Congresso' : 'O conselho'} quer mudanças, e os jornais já chamam de "Plano ${sob()}".`,
        opcoes: [
          { t: '🤝 Negociar apoio, cadeira por cadeira', f: () => { c.s += 1; karma(-3); return 'Cafés, jantares e emendas. O plano saiu mais caro, mas saiu.'; } },
          { t: '📺 Ir à TV falar direto com o povo', f: () => { const ok = P(0.35 + (V.fama || 0) / 200 + (V.st.beleza - 50) / 300 + sorte()); c.s += ok ? 2 : -1; return ok ? 'Você explicou a crise com uma receita de bolo. O país entendeu e pressionou.' : 'O discurso virou meme. Ninguém lembra do plano, só ' + g('da gravata.', 'do colar.'); } },
          { t: '🫗 Ceder e desidratar o plano', f: () => { c.s -= 1; return 'Sobrou metade do plano. Melhor que nada, dizem.'; } },
        ] }),
      (c) => {
        const bonus = { ousado: 1.2, austero: 0.6, bancos: 0.4 }[c.d.linha] || 0.5;
        const ok = P(Math.min(0.9, 0.35 + c.s * 0.15 + bonus * 0.25 + sorte()));
        const opc = (d, f) => [{ t: 'Ver o resultado', f: () => fim(c, d, f) }];
        if (ok) return { texto: `Dois anos depois, os números chegaram. O desemprego caiu, a bolsa voltou e o padeiro da esquina contratou de novo.`, opcoes: opc('sucesso', { ic: '📈', titulo: `Plano ${sob()}`, manchete: `Plano ${sob()} tira o país da recessão: ${cap1(c.x.crise)} fica para trás. ${quem()} vira nome de rua em ${R(3, 40)} cidades.`, peso: 5, fama: 10, feliz: 10, karma: 3, pop: 12, bonus: c.p.tipo === 'mercado' ? R(20, 80) * 1e4 : 0, momento: `O Plano ${sob()} tirou o país da recessão.` }) };
        return { texto: `Os números não vieram. A crise se arrastou e o plano virou piada de programa de humor.`, opcoes: opc('fracasso', { ic: '📉', titulo: `O fracasso do Plano ${sob()}`, manchete: `Plano ${sob()} fracassa e ${c.x.crise} se arrasta; economistas já escrevem livros sobre o erro de ${quem()}.`, peso: 4, fama: 5, feliz: -10, pop: -12, tipo: 'fracasso', momento: `O Plano ${sob()} fracassou e a crise se arrastou.` }) };
      },
    ],
  });

  // ---------------- 4 · A final em casa (megaevento × atleta)
  const modalidadeCasa = (mega, mod) => (/Jogos/.test(mega) ? true : /Futebol/.test(mega) ? mod === 'futebol' : /Vôlei/.test(mega) ? mod === 'volei' : true);
  CONV.push({
    id: 'final_casa', ic: '🏆', nome: 'A final em casa', total: 2,
    gatilho: (I, y) => { const m = MUNDO.proximoMega(y); return m && m.ano - y === 1 ? { chave: 'mega:' + m.ano, mega: m.nome, anoMega: m.ano, mic: m.icone } : null; },
    papel: (x) => { const p = palco(); return p && p.trilha === 'esporte' && (p.nivel || 0) >= 2 && modalidadeCasa(x.mega, p.mod) ? { rot: 'atleta', tipo: 'atleta' } : null; },
    gap: (c) => Math.max(1, c.x.anoMega - anoAtual()),
    caps: [
      (c) => ({ texto: `Saiu a lista pela TV, no meio do almoço: você está convocad${g('o', 'a')} para ${c.x.mega}, em casa! A vizinhança soltou rojão antes de você terminar de mastigar.`,
        opcoes: [
          { t: '🏋️ Treinar como nunca', f: () => { c.s += 2; mod({ saude: 2, feliz: -2 }); return 'Academia às cinco, campo às oito, fisioterapia às dez. O resto é dormir.'; } },
          { t: '📸 Curtir a fama antes', f: () => { c.s -= 1; mod({ feliz: 6 }); V.fama = clamp((V.fama || 0) + 3); return 'Comerciais, entrevistas, uma música com o seu nome. O treino ficou para depois.'; } },
          { t: '🧘 Treinar a cabeça com uma psicóloga', f: () => { c.s += 1; mod({ feliz: 3 }); return 'Você aprendeu a respirar antes do apito. Parece pouco. Não é.'; } },
        ] }),
      (c) => ({ texto: `A final ${dM(c)}. Estádio lotado, o país inteiro parado, empate no fim. A bola sobra para você.`,
        opcoes: [
          { t: '🔥 Chamar a responsabilidade', f: () => {
            const ok = P(Math.min(0.85, 0.38 + c.s * 0.08 + ((palco() || {}).talento || 50) / 300 + sorte()));
            if (ok) return fim(c, 'heroi', { ic: '🏆', titulo: `A final de ${quem()}`, manchete: `${quem()} decide no último lance e o país é campeão ${dM(c)} em casa! Lance vira selo dos Correios.`, peso: 5, fama: 18, feliz: 20, bonus: R(50, 200) * 1e4, cat: 'palco', pop: 0, momento: `Decidiu a final ${dM(c)} em casa.` });
            return fim(c, 'vice', { ic: '😢', titulo: `A final perdida de ${c.x.anoMega}`, manchete: `Drama em casa: ${quem()} erra no último lance e o país perde a final ${dM(c)}. Uma nação chora junto.`, peso: 4, fama: 8, feliz: -15, tipo: 'tragedia', momento: `Errou o lance final ${dM(c)} em casa.` });
          } },
          { t: '🤝 Jogar para o time', f: () => {
            const ok = P(Math.min(0.8, 0.45 + c.s * 0.05 + sorte()));
            if (ok) return fim(c, 'campeao', { ic: '🥇', titulo: `Campeões em casa, ${c.x.anoMega}`, manchete: `Campeões em casa! ${quem()} dá o passe do título ${dM(c)} e divide a glória com o time.`, peso: 5, fama: 12, feliz: 15, bonus: R(30, 100) * 1e4, cat: 'palco', momento: `Campeã${g('o', '')} ${dM(c)} em casa, no passe do título.` });
            return fim(c, 'vice', { ic: '🥈', titulo: `O vice de ${c.x.anoMega}`, manchete: `O país perde a final ${dM(c)} em casa; ${quem()} consola os colegas no gramado.`, peso: 4, fama: 6, feliz: -10, tipo: 'tragedia', momento: `Vice-campeã${g('o', '')} em casa.` });
          } },
        ] }),
    ],
  });

  // ---------------- 5 · As obras do megaevento (megaevento × político)
  CONV.push({
    id: 'obras_mega', ic: '🏟️', nome: 'As obras do megaevento', total: 3,
    gatilho: (I, y) => { const m = MUNDO.proximoMega(y); return m && m.ano - y === 2 ? { chave: 'mega:' + m.ano, mega: m.nome, anoMega: m.ano } : null; },
    papel: () => (pol().cargo ? { rot: nomeCargoP(), tipo: 'governo' } : null),
    gap: () => 1,
    caps: [
      (c) => ({ texto: `Faltam ${c.x.anoMega - anoAtual()} anos para ${c.x.mega}. As empreiteiras chegam ao gabinete com maquetes, um estádio três vezes mais caro que o necessário e uma "sobra" para a sua próxima campanha.`,
        opcoes: [
          { t: '🧾 Licitação limpa e estádio modesto', f: () => { c.d.limpo = 1; popPol(-3); karma(4); return 'As empreiteiras saíram de cara feia. O estádio vai ter menos vidro e mais banco.'; } },
          { t: '💼 Aceitar a "sobra"', ruim: true, f: () => { const x = Math.round(R(40, 160) * 1e4); com('politica', () => din(x)); c.d.sujo = x; karma(-12); if (pol().propinas !== undefined) pol().propinas++; return `${fmt(x)} para "a campanha". O estádio vai ter muito vidro.`; } },
          { t: '🏟️ Estádio gigante, tudo dentro da lei', f: () => { c.d.gigante = 1; popPol(4); return 'Vai ser o maior estádio do continente. A conta vem depois, mas vem limpa.'; } },
        ] }),
      (c) => ({ texto: 'As obras atrasaram. Um repórter investigativo pede entrevista e quer ver as planilhas.',
        opcoes: [
          { t: '📂 Abrir todas as contas', f: () => { if (c.d.sujo) c.d.exposto = P(0.75) ? 1 : 0; else c.s += 2; return c.d.sujo ? 'Você abriu as contas, menos uma pasta. O repórter pediu justo aquela.' : 'O repórter saiu sem manchete. Às vezes a notícia é não ter notícia.'; } },
          { t: '🌧️ Culpar a chuva', f: () => { if (c.d.sujo) c.d.exposto = P(0.4) ? 1 : 0; c.s -= 1; return 'Choveu bastante, é verdade. Só não choveu dinheiro.'; } },
          { t: '👷 Pagar hora extra e acelerar', f: () => { c.s += 1; popPol(2); if (c.d.sujo) c.d.exposto = P(0.3) ? 1 : 0; return 'Canteiro iluminado de madrugada. Vai dar tempo, por pouco.'; } },
        ] }),
      (c) => {
        const opc = (d, f) => [{ t: 'Assistir à abertura', f: () => fim(c, d, f) }];
        if (c.d.sujo && c.d.exposto) return { texto: `Na semana da abertura, a Polícia Federal bateu à porta do seu gabinete às seis da manhã.`, opcoes: opc('escandalo', { ic: '🚨', titulo: `O Escândalo do Estádio (${c.x.anoMega})`, manchete: `Escândalo do Estádio: ${c.p.rot} ${quem()} é investigad${g('o', 'a')} por superfaturar as obras ${dM(c)}.`, peso: 4, fama: 8, feliz: -14, karma: -4, pop: -25, tipo: 'escandalo', momento: 'Virou o rosto do Escândalo do Estádio.' }) };
        if (c.d.sujo) return { texto: `${cap1(c.x.mega)} abriu com festa, fogos e o seu nome no discurso. Ninguém olhou as contas. Por enquanto.`, opcoes: opc('festa', { ic: '🎆', titulo: `A abertura ${dM(c)}`, manchete: `${cap1(c.x.mega)} abre com festa no estádio de ${quem()}; as contas ficam para depois.`, peso: 3, fama: 6, feliz: 8, pop: 6, momento: `Inaugurou o estádio ${dM(c)}, e guardou um segredo.` }) };
        if (c.d.gigante) return { texto: 'O estádio gigante ficou lindo na TV. Três meses depois do último jogo, virou estacionamento de ônibus.', opcoes: opc('elefante', { ic: '🐘', titulo: `O Estádio ${sob()}`, manchete: `Estádio ${sob()} vira elefante branco depois ${dM(c)}: ${R(60, 95)} mil lugares para ${R(200, 900)} torcedores.`, peso: 3, fama: 5, feliz: -3, pop: -6, momento: `Ergueu o Estádio ${sob()}, que virou elefante branco.` }) };
        return { texto: `O estádio modesto ficou pronto antes do prazo e abaixo do orçamento. Um jornalista estrangeiro disse que nunca tinha visto isso.`, opcoes: opc('limpo', { ic: '✅', titulo: `As obras limpas de ${c.x.anoMega}`, manchete: `O estádio mais barato da história: ${c.p.rot} ${quem()} entrega as obras ${dM(c)} no prazo e sem um centavo desviado.`, peso: 5, fama: 10, feliz: 10, karma: 6, pop: 15, momento: `Entregou as obras ${dM(c)} limpas e no prazo.` }) };
      },
    ],
  });

  // ---------------- 6 · O contrato do megaevento (megaevento × empresário / engenheiro)
  CONV.push({
    id: 'contrato_mega', ic: '📑', nome: 'O contrato milionário', total: 2,
    gatilho: (I, y) => { const m = MUNDO.proximoMega(y); return m && m.ano - y >= 1 && m.ano - y <= 2 ? { chave: 'mega:' + m.ano, mega: m.nome, anoMega: m.ano } : null; },
    papel: () => {
      const e = maiorEmpresa();
      if (e) return { rot: `dono${g('', 'a')} de ${e.nome}`, tipo: 'empresa', uid: e.uid, nomeEmp: e.nome, coisa: pick(['os uniformes', 'a comida dos estádios', 'a cobertura retrátil', 'os ônibus da delegação', 'o aplicativo de ingressos', 'as arquibancadas provisórias']) };
      const pc = palco();
      if (pc && pc.trilha !== 'esporte' && (pc.nivel || 0) >= 3) return { rot: 'artista', tipo: 'artista', nomeEmp: pc.trilha === 'musica' ? 'o seu show' : 'a sua cena', coisa: 'a cerimônia de abertura' };
      if (['engenheiro', 'gestor'].includes(tid()) && niv() >= 2) return { rot: V.trab.cargo, tipo: 'executivo', nomeEmp: (empregoPorId(tid()) || { nome: 'a empresa' }).nome, coisa: pick(['a cobertura retrátil', 'o metrô até o estádio', 'os telões gigantes']) };
      return null;
    },
    gap: (c) => Math.max(1, c.x.anoMega - anoAtual()),
    caps: [
      (c) => {
        const x = Math.max(50000, Math.round(Math.min(Math.max(0, V.dinheiro) * 0.3, R(10, 60) * 1e4) / 1e4) * 1e4);
        c.d.aporte = c.p.tipo === 'empresa' ? x : 0;
        if (c.p.tipo === 'artista') return { texto: `O comitê d${c.x.mega} quer você na cerimônia de abertura, para o mundo inteiro ver. Cachê alto, ensaio puxado e nenhum espaço para erro.`,
          opcoes: [
            { t: '🎭 Aceitar e ensaiar todo dia', f: () => { c.d.aceitou = 1; c.s += 2; return 'Ensaio às sete da manhã num estádio vazio. Até o segurança decorou a coreografia.'; } },
            { t: '🎤 Aceitar, mas fazer do seu jeito', f: () => { c.d.aceitou = 1; c.s += 1; c.d.justo = 1; return 'O comitê torceu o nariz, mas aceitou. Você vai fazer do seu jeito.'; } },
            { t: '🙅 Recusar: palco de governo, não', f: () => { c.d.recusou = 1; return 'Você recusou. Outro artista topou no mesmo dia.'; } },
          ] };
        return { texto: `Um consórcio quer ${c.p.nomeEmp} fornecendo ${c.p.coisa} para ${c.x.mega}. Contrato milionário, prazo apertadíssimo${c.d.aporte ? ` e ${fmt(x)} de investimento na frente` : ''}.`,
          opcoes: [
            { t: '✍️ Assinar e virar a noite', off: c.d.aporte > V.dinheiro, f: () => { if (c.d.aporte) com('empresas', () => din(-c.d.aporte)); c.d.aceitou = 1; c.s += 1; return 'Contrato assinado com caneta emprestada. Agora é fazer caber no prazo.'; } },
            { t: '⚖️ Só no preço justo e com prazo real', f: () => { c.d.aceitou = 1; c.d.justo = 1; c.d.aporte = Math.round(c.d.aporte / 2); if (c.d.aporte) com('empresas', () => din(-Math.min(c.d.aporte, Math.max(0, V.dinheiro)))); c.s += 2; return 'Negociação dura. Fecharam por menos dinheiro e mais tempo.'; } },
            { t: '🙅 Recusar: é risco demais', f: () => { c.d.recusou = 1; return 'Você recusou. Um concorrente aceitou no mesmo dia.'; } },
          ] };
      },
      (c) => {
        const opc = (d, f) => [{ t: 'Ver a abertura pela TV', f: () => fim(c, d, f) }];
        if (c.p.tipo === 'artista') {
          if (c.d.recusou) return { texto: `A abertura ${dM(c)} foi morna. Nas redes, todo mundo perguntava por que você não estava lá.`, opcoes: opc('recusou_palco', { ic: '🫥', titulo: '', manchete: '', peso: 2, fama: 2, momento: `Recusou cantar na abertura ${dM(c)}.` }) };
          const ok = P(Math.min(0.9, 0.5 + c.s * 0.1 + sorte()));
          if (ok) return { texto: 'Luzes apagadas, estádio em silêncio, e a sua voz. O mundo inteiro assistiu.', opcoes: opc('abertura', { ic: '🎆', titulo: `A abertura ${dM(c)}`, manchete: `${quem()} arrepia o planeta na abertura ${dM(c)}: ${R(1, 4)} bilhões de pessoas assistem, e a música vira hino.`, peso: 5, fama: 14, feliz: 14, bonus: R(30, 120) * 1e4, cat: 'palco', momento: `Fez a abertura ${dM(c)} para o mundo inteiro.` }) };
          return { texto: 'O som falhou no meio da apresentação. Você continuou à capela, mas a TV cortou para os comerciais.', opcoes: opc('microfone', { ic: '🎙️', titulo: `O microfone mudo ${dM(c)}`, manchete: `Microfone falha e ${quem()} canta à capela na abertura ${dM(c)}; metade do país achou lindo, a outra metade virou meme.`, peso: 4, fama: 8, feliz: -4, tipo: 'fracasso', momento: `O microfone falhou na abertura ${dM(c)}.` }) };
        }
        if (c.d.recusou) return { texto: `${cap1(c.x.mega)} começou. O concorrente que aceitou o contrato atrasou tudo, e a TV mostrou arquibancada sem cadeira.`, opcoes: opc('prudente', { ic: '🧐', titulo: `A prudência de ${quem()}`, manchete: `O contrato que ${quem()} recusou vira vexame ${dM(c)}: "eu avisei", diz ${g('o', 'a')} empresári${g('o', 'a')} em entrevista.`, peso: 3, fama: 4, feliz: 4, momento: `Recusou o contrato ${dM(c)}, e estava certo.` }) };
        const ok = P(Math.min(0.9, 0.45 + c.s * 0.12 + sorte()));
        if (ok) return { texto: `Entregue. ${cap1(c.p.coisa)} funcionaram do primeiro ao último jogo. O consórcio pagou o bônus de pontualidade.`, opcoes: opc('case', { ic: '💰', titulo: `${c.p.nomeEmp} ${'n' + c.x.mega}`, manchete: `${c.p.nomeEmp}, de ${quem()}, entrega ${c.p.coisa} ${dM(c)} e vira estudo de caso em faculdade.`, peso: 4, fama: 8, feliz: 10, bonus: (c.d.aporte || R(15, 40) * 1e4) * (c.d.justo ? 2.2 : 2.8), cat: c.p.tipo === 'empresa' ? 'empresas' : 'salario', rep: 10, momento: `Entregou ${c.p.coisa} ${dM(c)} no prazo.` }) };
        return { texto: `Atrasou. Na abertura, ${c.p.coisa} não ficaram prontos e o mundo inteiro viu.`, opcoes: opc('vexame', { ic: '🙈', titulo: `O vexame ${dM(c)}`, manchete: `Atraso de ${c.p.nomeEmp} quase estraga a abertura ${dM(c)}; ${quem()} pede desculpas em rede nacional.`, peso: 3, fama: 4, feliz: -10, rep: -12, bonus: Math.round((c.d.aporte || 0) * 0.5), cat: 'empresas', tipo: 'fracasso', momento: `Atrasou o contrato ${dM(c)}.` }) };
      },
    ],
  });

  // ---------------- 7 · A onda da nova era (era nova × startup / tecnologia / medicina)
  CONV.push({
    id: 'onda', ic: '🌊', nome: 'A onda da nova era', total: 3,
    gatilho: (I) => (I.era && I.era.onda ? { chave: 'era:' + I.era.id, era: I.era.nome, eraId: I.era.id } : null),
    papel: (x) => {
      const st = empresas().find((e) => e.tipo === 'startup');
      if (st) return { rot: `fundador${g('', 'a')} de ${st.nome}`, tipo: 'startup', nomeEmp: st.nome, uid: st.uid };
      if (['dev', 'treinador_ia', 'robotica', 'engenheiro', 'solar', 'climatico'].includes(tid()) && niv() >= 2) return { rot: V.trab.cargo, tipo: 'tech', nomeEmp: 'o seu projeto' };
      if (x.eraId === 'bio' && ['medico', 'medsus'].includes(tid())) return { rot: V.trab.cargo, tipo: 'medico', nomeEmp: 'o transplante impresso' };
      if (tid() === 'gestor' && niv() >= 4) return { rot: V.trab.cargo, tipo: 'tech', nomeEmp: (empregoPorId('gestor') || { nome: 'a empresa' }).nome };
      return null;
    },
    gap: () => 1,
    caps: [
      (c) => (c.p.tipo === 'medico'
        ? { texto: `Começa a ${c.x.era}. O primeiro rim impresso do país está pronto num laboratório, e o hospital quer que você faça a cirurgia. Se der errado, o nome de quem operou fica na história do mesmo jeito.`,
          opcoes: [
            { t: '🧬 Operar', f: () => { c.d.aposta = 2; return 'Você estudou o órgão como quem estuda um mapa. A cirurgia é daqui a um ano.'; } },
            { t: '🧑‍⚕️ Operar junto com uma equipe estrangeira', f: () => { c.d.aposta = 1; return 'Divide o risco e divide a glória. A equipe chega no mês que vem.'; } },
            { t: '⏳ Esperar outros tentarem primeiro', f: () => { c.d.aposta = 0; return 'Você preferiu ver o resultado dos outros. Prudência também salva vidas.'; } },
          ] }
        : { texto: `Começa a ${c.x.era}. Investidores só falam disso, e ${c.p.tipo === 'startup' ? `${c.p.nomeEmp} pode pivotar para a onda` : 'a sua equipe quer apostar tudo num projeto da onda'}. Quem chega primeiro vira símbolo. Quem chega cedo demais vira piada.`,
          opcoes: [
            { t: '🚀 Pivotar tudo para a onda', f: () => { c.d.aposta = 2; return 'Reunião de madrugada, quadro branco cheio. Vocês mudaram de rumo em uma semana.'; } },
            { t: '🧪 Abrir um braço novo, sem largar o resto', f: () => { c.d.aposta = 1; return 'Um time pequeno num canto do escritório, com orçamento apertado.'; } },
            { t: '🙄 Ignorar a moda', f: () => { c.d.aposta = 0; return 'Moda passa, você disse. Às vezes passa mesmo.'; } },
          ] }),
      (c) => {
        if (c.d.aposta === 0) return { texto: `A ${c.x.era} pegou de vez. Quem apostou cedo está na capa das revistas. Ainda dá tempo de entrar, pagando mais caro.`,
          opcoes: [
            { t: '🏃 Entrar atrasado', f: () => { c.d.aposta = 1; c.s -= 1; return 'Você entrou. Atrasado, mas entrou.'; } },
            { t: '🧘 Continuar fora', f: () => { c.d.fora = 1; return 'Você ficou de fora, em paz com a escolha.'; } },
          ] };
        const val = c.p.tipo === 'startup' ? Math.max(5e5, Math.round(valorEmp(empresas().find((e) => e.uid === c.p.uid) || {}) * 1.6)) : R(40, 200) * 1e4;
        c.d.oferta = val;
        return { texto: c.p.tipo === 'medico' ? 'Um hospital estrangeiro quer comprar a patente da técnica que a sua equipe desenvolveu para a cirurgia.' : `Um gigante estrangeiro quer comprar ${c.p.nomeEmp} por ${fmt(val)}. Com uma cláusula: o seu nome sai do produto.`,
          opcoes: [
            { t: `💰 Vender por ${fmtCurto(val)}`, f: () => { c.d.vendeu = 1; const e = c.p.tipo === 'startup' ? empresas().find((x) => x.uid === c.p.uid) : null; if (e) { V.empresas = V.empresas.filter((x) => x !== e); } com(c.p.tipo === 'startup' ? 'empresas' : 'historia', () => din(val)); return `Você assinou. ${fmt(val)} na conta e um aperto no peito.`; } },
            { t: '🛡️ Recusar e crescer', f: () => { c.s += 1; return 'Você recusou. O gigante mandou um e-mail educado e ameaçador.'; } },
          ] };
      },
      (c) => {
        const opc = (d, f) => [{ t: 'Ler o que saiu', f: () => fim(c, d, f) }];
        const e = c.p.uid ? empresas().find((x) => x.uid === c.p.uid) : null;
        if (c.d.vendeu) return { texto: `${cap1(c.p.nomeEmp)} agora tem outro nome e outro dono. O produto faz sucesso no mundo inteiro.`, opcoes: opc('vendeu', { ic: '🤝', titulo: `A venda de ${c.p.nomeEmp}`, manchete: `Gigante estrangeiro compra ${c.p.nomeEmp}: ${quem()} embolsa ${fmtCurto(c.d.oferta)} na maior venda da ${c.x.era} até agora.`, peso: 4, fama: 6, feliz: 6, momento: `Vendeu ${c.p.nomeEmp} no auge da ${c.x.era}.` }) };
        if (c.d.fora) return { texto: `A ${c.x.era} seguiu sem você. Você assiste de longe, sem mágoa, quase.`, opcoes: opc('fora', { ic: '🫥', titulo: '', manchete: '', peso: 2, momento: `Ficou de fora da ${c.x.era}.` }) };
        const ok = P(Math.min(0.85, 0.3 + (c.d.aposta || 0) * 0.15 + c.s * 0.1 + sorte()));
        if (ok) return { texto: c.p.tipo === 'medico' ? 'A cirurgia deu certo. O paciente saiu andando, acenando para as câmeras.' : `Deu certo. ${cap1(c.p.nomeEmp)} virou sinônimo da ${c.x.era}.`, opcoes: opc('simbolo', { ic: '🌟', titulo: c.p.tipo === 'medico' ? `O primeiro rim impresso (${anoAtual()})` : `${c.p.nomeEmp} e a ${c.x.era}`, manchete: c.p.tipo === 'medico' ? `${g('Dr.', 'Dra.')} ${quem()} faz o primeiro transplante de órgão impresso do país; paciente sai andando.` : `${c.p.nomeEmp} vira símbolo da ${c.x.era}: ${quem()} na capa de todas as revistas.`, peso: 5, fama: 12, feliz: 12, tracao: 25, bonus: c.p.tipo === 'tech' ? R(20, 80) * 1e4 : 0, cat: 'salario', momento: c.p.tipo === 'medico' ? 'Fez o primeiro transplante de órgão impresso do país.' : `${c.p.nomeEmp} virou símbolo da ${c.x.era}.` }) };
        return { texto: c.p.tipo === 'medico' ? 'O órgão impresso falhou na mesa. O paciente sobreviveu com um rim comum, mas a técnica atrasou anos.' : `Não deu. Vocês chegaram cedo demais, o dinheiro acabou antes da onda.`, opcoes: opc('piada', { ic: '🤡', titulo: `A aposta cedo demais de ${quem()}`, manchete: c.p.tipo === 'medico' ? `Primeiro transplante impresso falha; ${quem()} defende a técnica: "Alguém tinha que tentar".` : `A aposta de ${quem()} na ${c.x.era} vira piada: pivotou cedo demais e ${c.p.nomeEmp} fica pelo caminho.`, peso: 3, fama: 4, feliz: -8, rep: -15, tipo: 'fracasso', momento: `Apostou cedo demais na ${c.x.era}.` }) };
      },
    ],
  });

  // ---------------- 8 · A CPI da bolha (estouro de bolha × justiça)
  CONV.push({
    id: 'bolha', ic: '⚖️', nome: 'O caso da bolha', total: 3,
    gatilho: (I) => {
      if (I.estouro && I.estouro.estoura) return { chave: 'bolha:' + anoAtual(), bolha: I.estouro.nome, banco: false };
      // na crise, um banco quebra e leva a poupança dos aposentados (mesmo caso, outro alvo)
      if (I.crise) { const b = 'o Banco ' + SOBRENOMES[hashTxt('banco' + I.crise.de) % SOBRENOMES.length]; return { chave: 'banco:' + I.crise.de, bolha: b, banco: true, crise: I.crise.nome }; }
      return null;
    },
    papel: () => {
      if (JUSTICA.includes(tid())) return { rot: V.trab.cargo, tipo: tid() === 'delegado' || tid() === 'pf' ? 'policia' : 'justica' };
      if (tid() === 'advogado' && niv() >= 3) return { rot: V.trab.cargo, tipo: 'justica' };
      if (['senador', 'dep_fed', 'dep_est', 'vereador'].includes(pol().cargo)) return { rot: nomeCargoP(), tipo: 'cpi' };
      return null;
    },
    gap: () => 1,
    caps: [
      (c) => ({ texto: `${c.x.banco ? `Com ${c.x.crise}, ${c.x.bolha} quebrou e levou a poupança de milhares de aposentados.` : `Estourou a bolha: ${c.x.bolha} viraram pó. Aposentados perderam tudo,`} e o caso caiu ${c.p.tipo === 'cpi' ? 'na CPI que você preside' : 'na sua mesa'}. No mesmo dia, um advogado caro pediu para "conversar".`,
        opcoes: [
          { t: '🔎 Investigar até o fim, doa a quem doer', f: () => { c.s += 2; return 'Você mandou puxar todos os extratos. A pilha de papel chegou ao teto.'; } },
          { t: '🐟 Pegar só os peixes pequenos', f: () => { c.s -= 1; return 'Três corretores de bairro presos. A foto rendeu.'; } },
          { t: '☕ Conversar com o advogado caro', ruim: true, f: () => { const x = Math.round(R(20, 90) * 1e4); com('politica', () => din(x)); karma(-12); c.s -= 3; c.d.comprado = x; return `Um café, um envelope e ${fmt(x)}. O caso vai andar devagar.`; } },
        ] }),
      (c) => ({ texto: 'Os rastros do dinheiro levam a gente poderosa: um banqueiro que janta com o governo e financia metade das campanhas.',
        opcoes: [
          { t: '⛓️ Pedir a prisão do banqueiro', f: () => { c.s += 2; c.d.ameaca = P(0.4) ? 1 : 0; if (c.d.ameaca) mod({ feliz: -6 }); return c.d.ameaca ? 'Você pediu a prisão. À noite, um carro preto ficou parado em frente à sua casa.' : 'Você pediu a prisão. O país acordou com a foto dele algemado.'; } },
          { t: '🗣️ Fechar acordo de delação e recuperar o dinheiro', f: () => { c.s += 1; c.d.delacao = 1; return 'Ele contou tudo e devolveu parte. Pena menor, dinheiro de volta.'; } },
          { t: '🫥 Recuar', f: () => { c.s -= 2; return 'Você arquivou a parte do banqueiro. Dormiu mal.'; } },
        ] }),
      (c) => {
        const opc = (d, f) => [{ t: 'Ler o veredito', f: () => fim(c, d, f) }];
        const bi = (R(12, 90) / 10).toLocaleString('pt-BR');
        if (c.s >= 3) return { texto: 'O dinheiro voltou para quem perdeu. Uma aposentada te mandou uma carta escrita à mão.', opcoes: opc('justica', { ic: '⚖️', titulo: `Operação ${sob()}`, manchete: `Operação ${sob()}: ${c.p.rot} ${quem()} devolve R$ ${bi} bi aos poupadores de ${c.x.bolha}${c.d.delacao ? ' com a delação do banqueiro' : ' e prende o banqueiro'}.`, peso: 5, fama: 12, feliz: 10, karma: 8, pop: 12, momento: `A Operação ${sob()} devolveu o dinheiro dos poupadores da bolha.` }) };
        if (c.s >= 0) return { texto: 'Meia dúzia de presos, um pouco de dinheiro devolvido e muita gente sem nada.', opcoes: opc('meia', { ic: '📁', titulo: `O caso ${sem(c.x.bolha)}`, manchete: `Caso ${sem(c.x.bolha)} termina com meia dúzia de presos; ${quem()} diz que "fez o possível".`, peso: 3, fama: 4, feliz: -2, momento: 'Conduziu o caso da bolha até onde deu.' }) };
        return { texto: 'O caso foi arquivado. Na porta do fórum, faixas com o seu nome, e não são elogios.', opcoes: opc('pizza', { ic: '🍕', titulo: `A pizza ${de(c.x.bolha)}`, manchete: `Pizza: caso ${sem(c.x.bolha)} é arquivado e ${quem()} vira alvo de protestos. Aposentados acampam na frente do fórum.`, peso: 4, fama: 6, feliz: -10, karma: -4, pop: -15, tipo: 'escandalo', momento: `Arquivou o caso da bolha: virou alvo de protestos.` }) };
      },
    ],
  });

  const defPor = (id) => CONV.find((d) => d.id === id);
  function hashTxt(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // =====================================================================
  //  MOTOR
  // =====================================================================
  const novo = () => ({ ativa: null, lista: [], feitos: [], vistos: {}, topo: false, fimAno: -99 });
  function migrar() {
    if (!V) return;
    if (!V.historia || typeof V.historia !== 'object') V.historia = novo();
    V.historia = Object.assign(novo(), V.historia);
    ['lista', 'feitos'].forEach((k) => { if (!Array.isArray(V.historia[k])) V.historia[k] = []; });
    if (!V.historia.vistos || typeof V.historia.vistos !== 'object') V.historia.vistos = {};
    if (V.historia.ativa && !defPor(V.historia.ativa.id)) V.historia.ativa = null;
  }

  // o desfecho: efeitos, feito no mundo, momento no destino
  function fim(c, desfecho, f) {
    const h = H();
    if (!h || h.ativa !== c) return '';
    h.ativa = null; h.fimAno = anoAtual();
    const it = h.lista.find((x) => x.k === c.k); if (it) it.desfecho = desfecho;
    if (f.fama) V.fama = clamp((V.fama || 0) + f.fama);
    if (f.feliz) mod({ feliz: f.feliz });
    if (f.karma) karma(f.karma);
    if (f.pop) popPol(f.pop);
    if (f.bonus) { const b = Math.round(f.bonus); com(f.cat || 'historia', () => din(b)); }
    const e = c.p && c.p.uid ? empresas().find((x) => x.uid === c.p.uid) : null;
    if (e && f.rep) e.rep = clamp(e.rep + f.rep);
    if (e && f.tracao && typeof e.tracao === 'number') e.tracao = clamp(e.tracao + f.tracao);
    if (V.trab && f.peso >= 5 && !V.trab.publico) V.trab.desemp = clamp(V.trab.desemp + 10);
    if (f.titulo) {
      const x = { ano: anoAtual(), ic: f.ic, titulo: f.titulo, manchete: f.manchete, conv: c.id, desfecho };
      h.feitos.push(x);
      if (h.feitos.length > 8) h.feitos.shift();
      try { if (globalThis.MUNDO && MUNDO.registrarFeito) MUNDO.registrarFeito({ ano: x.ano, ic: f.ic, titulo: f.titulo, manchete: f.manchete, quem: quem(), tipo: f.tipo || 'feito' }); } catch (err) { console.error('historia', err); }
    }
    reg({ icone: f.ic || '🌍', texto: f.momento || f.manchete, peso: f.peso || 3, tipo: 'historia' });
    return f.titulo ? `🌍 ${f.manchete}` : (f.momento || '');
  }

  function modalCap(c) {
    const d = defPor(c.id);
    const fn = d.caps[c.cap - 1];
    if (!fn) return null;
    const r = fn(c);
    if (!r) return null;
    // cena 'historia' (lendas-ui/fase4-ui decoram .sheet.historia) + subtítulo de capítulo
    return { titulo: `${d.ic} ${d.nome}`, capitulo: `Convocação da História · capítulo ${c.cap} de ${d.total} · ${anoAtual()}`, classe: 'cena capitulo',
      cena: { tipo: 'historia', icone: d.ic, legenda: `${cap1(c.p.rot || '')} · ${anoAtual()}` },
      historia: { id: d.id, cap: c.cap, total: d.total }, texto: r.texto, opcoes: r.opcoes };
  }
  function jogar(c) {
    const d = defPor(c.id);
    const m = modalCap(c);
    c.cap++;
    if (m) fila.push(m);
    if (c.cap <= d.total) c.prox = anoAtual() + Math.max(1, d.gap(c) || 1);
    else c.prox = anoAtual() + 1;   // o último capítulo fecha pela opção; se não fechou, some no ano seguinte
  }
  const escolhaNaFila = () => fila.some((m) => (m.opcoes || []).filter((o) => !o.off).length >= 2);

  function comecar(d, x, p) {
    const h = H();
    const c = { k: (h.lista.length ? h.lista[h.lista.length - 1].k : 0) + 1, id: d.id, cap: 1, prox: 0, s: 0, d: {}, x, p, ano: anoAtual(), adiou: 0 };
    h.ativa = c;
    h.lista.push({ k: c.k, id: d.id, ano: anoAtual(), desfecho: null });
    if (h.lista.length > 8) h.lista.shift();
    jogar(c);
  }

  function anoHistoria() {
    const h = H();
    if (!h || V.morto || !globalThis.MUNDO || !MUNDO.inicios) return;
    if (V.idade >= 18 && !h.topo && ehTopo()) h.topo = true;
    if (V.idade < 18 || (V.soc && V.soc.preso)) return;
    const y = anoAtual();
    const c = h.ativa;
    if (c) {
      if (y < c.prox) return;
      if (c.cap > defPor(c.id).total) { h.ativa = null; h.fimAno = y; return; }   // capítulo final sem resposta
      // ritmo: se já há decisão de outro módulo na fila, o capítulo espera (no máximo 1 ano)
      if (escolhaNaFila() && c.adiou < 1) { c.adiou++; c.prox = y + 1; return; }
      c.adiou = 0;
      jogar(c);
      return;
    }
    if (h.lista.length >= MAX_CONV || y - h.fimAno < 2) return;
    const I = MUNDO.inicios(y);
    if (!I) return;
    for (const d of CONV) {
      let x = null, p = null;
      try { x = d.gatilho(I, y); if (!x || h.vistos[x.chave]) continue; p = d.papel(x); } catch (e) { console.error('historia', d.id, e); continue; }
      if (!p) continue;
      h.vistos[x.chave] = 1;
      if (!P(CHANCE)) continue;
      comecar(d, x, p);
      return;
    }
  }

  globalThis.HISTORIA = {
    feitos: () => (H() ? H().feitos.map((f) => ({ ano: f.ano, ic: f.ic, titulo: f.titulo, manchete: f.manchete, conv: f.conv, desfecho: f.desfecho })) : []),
    convocacoes: () => {
      const h = H(); if (!h) return [];
      return h.lista.map((it) => { const d = defPor(it.id) || {}; const at = h.ativa && h.ativa.k === it.k; return { id: it.id, ic: d.ic, nome: d.nome, ano: it.ano, cap: at ? Math.min(d.total, h.ativa.cap - 1) : d.total, total: d.total, desfecho: it.desfecho, ativa: !!at }; });
    },
    ativa: () => { const h = H(); if (!h || !h.ativa) return null; const d = defPor(h.ativa.id); return { id: d.id, ic: d.ic, nome: d.nome, cap: h.ativa.cap - 1, total: d.total, papel: h.ativa.p.rot, prox: h.ativa.prox }; },
    defs: () => CONV.map((d) => ({ id: d.id, ic: d.ic, nome: d.nome, total: d.total })),
    teveTopo: () => !!(H() && H().topo),
    ehTopo: () => (V ? ehTopo() : false),
    // Modo Deus e testes: convoca já, com um acontecimento genérico do ano (ignora o sorteio, exige o papel)
    convocar(id) {
      const h = H(), d = defPor(id);
      if (!h || !d) return 'Convocação desconhecida.';
      if (h.ativa) return 'Já há uma convocação em andamento.';
      const y = anoAtual(), I = MUNDO.inicios(y) || {};
      const falso = { epidemia: { nome: 'Gripe Andorinha', de: y }, crise: { nome: 'a Crise das Prateleiras Vazias', de: y, forca: -0.1 }, estouro: { nome: 'as Fichas Lunares', estoura: true }, era: { id: 'x', nome: 'Era Nova', onda: { novo: [] } } };
      let x = ['final_casa', 'obras_mega', 'contrato_mega'].includes(id)
        ? { chave: 'mega:f' + y, mega: 'os Jogos Mundiais', anoMega: y + (id === 'obras_mega' ? 2 : 1) }
        : d.gatilho(Object.assign({}, falso, Object.fromEntries(Object.entries(I).filter(([, v]) => v))), y);
      if (!x) return 'Nada acontecendo no mundo para isso.';
      const p = d.papel(x);
      if (!p) return 'Você não tem o papel para essa convocação.';
      comecar(d, x, p);
      Promise.resolve().then(() => { if (!modalAberto && fila.length) proximoModal(); });
      return '';
    },
  };

  MODULOS.push({
    id: 'historia',
    init() {
      if (globalThis.BALANCO && BALANCO.CATS) BALANCO.CATS.historia = { ic: '🌍', nome: 'Feitos históricos' };
    },
    migrar,
    nascer() { V.historia = novo(); },
    herdar() { V.historia = novo(); },
    ano() { try { anoHistoria(); } catch (e) { console.error('historia', e); } },
    morrer() {
      const c = S.cemiterio[0], h = H();
      if (!c || !h || !h.feitos.length || V.deus) return;
      c.historia = h.feitos.slice(-3).map((f) => ({ ano: f.ano, ic: f.ic, titulo: f.titulo }));
    },
  });
})();
