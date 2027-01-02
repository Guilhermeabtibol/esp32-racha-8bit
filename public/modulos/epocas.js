// =====================================================================
//  Módulo: épocas do ano (G8)
//  Eventos sazonais ligados ao mês do CALENDÁRIO REAL do aparelho:
//  🎆 Ano-Novo, 🎭 Carnaval, 🐣 Páscoa, 💐 Dia das Mães, 🌽 Festa Junina,
//  👔 Dia dos Pais, 🪁 Dia das Crianças, 🛍️ Black Friday e 🎄 Natal.
//  Cada um tem de 2 a 4 variações, com escolhas e consequências.
//  Ritmo: no máximo 1 evento por ano de jogo (V.ep.ano) e 1 por dia real
//  (S.epocas.dia), nunca se outro módulo já pôs uma decisão na fila do ano
//  e nunca depois de 2 anos seguidos com decisão (V.ritmo.dec). Antes dos
//  16 anos não há modal: vira uma linha no diário com um efeitinho.
//  Black Friday: por um ano de jogo, descontos nas lojas (veículos -15%,
//  imóveis -10%, luxo -20%). Os preços de VEICULOS/IMOVEIS/IMOVEIS_COM
//  viram getters que aplicam o desconto, então loja, troca, financiamento
//  e compra enxergam o mesmo preço; o bem comprado vale o que custou, então
//  não há como lucrar com o desconto.
//  Dinheiro das escolhas: categoria 'epocas' do balanço.
//
//  API (globalThis.EPOCAS):
//    atual() → { id, ic, nome } | null  (a época do calendário de hoje)
//    lista() → [{ id, ic, nome, quando }]
//    desconto(tipo: 'veiculo'|'imovel'|'luxo') → 0..1 · blackFriday() → bool
//    historico() → [{ id, ic, nome, idade, ano }] (desta vida)
//    vistos() → [ids de épocas já vividas nesta vida]
//    forcar(id?) → abre o evento (testes e Modo Deus); ignora os limites
//    renderBanner() → HTML (cartão da época / Black Friday)
//  Estado: V.ep = { ano, ult, bf, hist: [[id, idade]] } · S.epocas = { dia }
// =====================================================================
'use strict';
(function () {
  const agora = () => (globalThis.VIDADODIA && typeof VIDADODIA.agora === 'function' ? VIDADODIA.agora() : new Date());
  const dois = (n) => String(n).padStart(2, '0');
  const hojeStr = () => { const d = agora(); return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`; };
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const comCat = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const DESC = { veiculo: 0.15, imovel: 0.1, luxo: 0.2 };

  // ---------- quem está por perto
  const mae = () => V.pessoas.find((p) => p.vivo && p.tipo === 'mae');
  const pai = () => V.pessoas.find((p) => p.vivo && p.tipo === 'pai');
  const filhosV = () => V.pessoas.filter((p) => p.vivo && p.tipo === 'filho');
  const pequenos = () => filhosV().filter((p) => p.idade < 13);
  const familia = () => V.pessoas.filter((p) => p.vivo && ['mae', 'pai', 'irmao', 'conjuge', 'parceiro', 'filho', 'neto'].includes(p.tipo));
  const amigos = () => V.pessoas.filter((p) => p.vivo && p.tipo === 'amigo');
  const rel = (lista, d) => lista.forEach((p) => (p.rel = clamp(p.rel + d)));
  const escala = () => { let p = 0; try { p = patrimonio(); } catch (_) { p = V.dinheiro; } return 1 + Math.min(4, Math.max(0, p) / 2e6); };
  const custo = (v) => Math.round((v * escala()) / 10) * 10;
  const gastar = (v) => din(-v);
  const bolso = (v) => V.dinheiro >= v;
  const solteiro = () => !parceiro() && V.idade >= 16;
  function namoro(onde) {
    const sexo = V.sexo === 'M' ? 'F' : 'M';
    const p = novaPessoa('parceiro', { sexo, idadeBase: V.idade, rel: R(55, 75) });
    return ` E ${onde} você conheceu ${p.nome}: estão namorando!`;
  }

  // ---------- as épocas (quando: mês 1..12 e dia do calendário real)
  // cada variação: { id, cond?, titulo, texto, op: () => [opções] }
  const EPOCAS = [
    { id: 'anonovo', ic: '🎆', nome: 'Ano-Novo', quando: '26/12 a 10/01', em: (m, d) => (m === 12 && d >= 26) || (m === 1 && d <= 10),
      kid: () => { mod({ feliz: 4 }); return `🎆 Na virada do ano você ficou ${g('acordado', 'acordada')} até a meia-noite e viu os fogos do quintal.`; },
      vars: [
        { id: 'praia', titulo: '🎆 Virada na praia', texto: 'A cidade inteira vai de branco para a praia. E você?',
          op: () => { const c1 = custo(800), c2 = custo(5000); return [
            { t: `🌊 Pular sete ondas (${fmtCurto(c1)})`, off: !bolso(c1), f: () => { gastar(c1); mod({ feliz: R(5, 8) }); return 'Você pulou as sete ondas e fez os pedidos de sempre. Dessa vez vai!'; } },
            { t: `🥂 Festa de réveillon cara (${fmtCurto(c2)})`, off: !bolso(c2), f: () => { gastar(c2); mod({ feliz: R(7, 10) }); V.fama = clamp((V.fama || 0) + 1); return `Open bar, DJ famoso e foto com meio mundo. Você começou o ano ${g('cansado', 'cansada')} e feliz.`; } },
            { t: '😴 Dormir antes da meia-noite', f: () => { mod({ saude: 2, feliz: -1 }); return 'Você acordou com os fogos, virou para o lado e dormiu de novo.'; } }]; } },
        { id: 'promessas', titulo: '🎆 Promessas de Ano-Novo', texto: 'Papel e caneta na mão. Qual é a grande promessa deste ano?',
          op: () => [
            { t: '🏋️ Malhar todo dia', f: () => { if (P(0.45)) { mod({ saude: R(3, 6), beleza: 1 }); return 'Milagre: você cumpriu a promessa até dezembro!'; } mod({ feliz: -1 }); return 'Você foi três vezes à academia e desistiu em fevereiro.'; } },
            { t: '📚 Ler um livro por mês', f: () => { mod({ intel: R(1, 3) }); return 'Você leu 7 livros. Não foram 12, mas valeu.'; } },
            { t: '🧘 Reclamar menos', f: () => { mod({ feliz: R(2, 5) }); if (typeof karma === 'function') karma(1); return 'Você reclamou menos e as pessoas reclamaram menos de você.'; } }] },
        { id: 'fogos', titulo: '🎆 Fogos no céu', texto: 'Meia-noite chegando e a família toda reunida no quintal.',
          op: () => { const c = custo(400); return [
            { t: '🤗 Abraçar todo mundo e ver os fogos', f: () => { rel(familia(), 4); mod({ feliz: 5 }); return 'Abraço coletivo, choro de tia e o primeiro brinde do ano.'; } },
            { t: `🎇 Soltar fogos (${fmtCurto(c)})`, off: !bolso(c), f: () => { gastar(c); if (P(0.1)) { mod({ saude: -R(5, 10), feliz: -3 }); return 'Um rojão estourou perto demais. Você começou o ano com a mão enfaixada.'; } mod({ feliz: 6 }); return 'O show de fogos do seu quintal foi o mais bonito da rua.'; } }]; } },
      ] },
    { id: 'carnaval', ic: '🎭', nome: 'Carnaval', quando: 'fevereiro e começo de março', em: (m, d) => m === 2 || (m === 3 && d <= 10),
      kid: () => { mod({ feliz: 3 }); return `🎭 No Carnaval você se fantasiou de ${pick(['super-herói', 'pirata', 'fada', 'dinossauro', 'astronauta'])} e jogou confete em todo mundo.`; },
      vars: [
        { id: 'bloco', titulo: '🎭 Bloco de rua', texto: 'O bloco passa na sua rua com uma marchinha que não sai da cabeça.',
          op: () => { const c1 = custo(300), c2 = custo(1200); return [
            { t: `🥳 Cair na folia (${fmtCurto(c1)})`, off: !bolso(c1), f: () => { gastar(c1); mod({ feliz: R(6, 9), saude: -2 }); return 'Quatro dias de bloco, purpurina até no ouvido.' + (solteiro() && P(0.2) ? namoro('no meio do bloco') : ''); } },
            { t: `🦜 Fantasia caprichada (${fmtCurto(c2)})`, off: !bolso(c2), f: () => { gastar(c2); mod({ feliz: R(7, 10) }); V.fama = clamp((V.fama || 0) + 1); return 'Sua fantasia foi parar nas fotos do jornal.'; } },
            { t: '🛋️ Fugir da bagunça', f: () => { mod({ feliz: 2, saude: 1 }); return 'Você maratonou séries e comeu pipoca. Sem ressaca.'; } }]; } },
        { id: 'camarote', titulo: '🎭 Camarote na avenida', texto: 'Um amigo oferece um ingresso de camarote para ver o desfile das escolas de samba.',
          op: () => { const c = custo(4000); return [
            { t: `🎟️ Comprar o camarote (${fmtCurto(c)})`, off: !bolso(c), f: () => { gastar(c); mod({ feliz: R(7, 10) }); if (V.trab && V.trab.chefe && P(0.3)) { V.trab.chefe.rel = clamp(V.trab.chefe.rel + 8); return 'Você encontrou seu chefe no camarote e viraram parceiros de samba.'; } return 'A bateria passou e você sentiu o chão tremer.'; } },
            { t: '📺 Ver pela TV', f: () => { mod({ feliz: 2 }); return 'Você torceu pela sua escola do sofá e deu nota para cada quesito.'; } }]; } },
        { id: 'viagem', titulo: '🎭 Carnaval no litoral', texto: 'A turma quer alugar uma casa na praia para o feriado.',
          op: () => { const c = custo(2500); const t = V.trab; return [
            { t: `🏖️ Ir com a turma (${fmtCurto(c)})`, off: !bolso(c), f: () => { gastar(c); rel(amigos(), 5); mod({ feliz: R(7, 10) }); return 'Casa cheia, fila do banheiro e as melhores histórias do ano.'; } },
            { t: t ? '💼 Pegar plantão no feriado' : '🏠 Ficar e economizar', f: () => { if (t && t.salario) { const x = Math.round(t.salario * 0.015); din(x); t.desemp = clamp((t.desemp || 50) + 3); mod({ feliz: -3 }); return `Você trabalhou no feriado, ganhou ${fmt(x)} a mais e viu as fotos da turma no celular.`; } mod({ feliz: -1 }); return 'Você ficou na cidade vazia. Pelo menos o trânsito sumiu.'; } }]; } },
      ] },
    { id: 'pascoa', ic: '🐣', nome: 'Páscoa', quando: '11/03 a 25/04', em: (m, d) => (m === 3 && d >= 11) || (m === 4 && d <= 25),
      kid: () => { mod({ feliz: 4 }); return `🐣 Na Páscoa você achou ${R(3, 9)} ovinhos de chocolate escondidos pela casa.`; },
      vars: [
        { id: 'ovos', titulo: '🐣 Ovos de Páscoa', texto: 'O corredor do mercado virou um túnel de ovos de chocolate.',
          op: () => { const c1 = custo(400), c2 = 80; return [
            { t: `🎁 Ovos para a família toda (${fmtCurto(c1)})`, off: !bolso(c1), f: () => { gastar(c1); rel(familia(), 4); mod({ feliz: 4 }); return 'Cada um ganhou o seu ovo. As crianças da família te amam ainda mais.'; } },
            { t: `👩‍🍳 Fazer ovos caseiros (${fmtCurto(c2)})`, off: !bolso(c2), f: () => { gastar(c2); mod({ feliz: 5 }); return P(0.55) ? 'Ficaram lindos! Você já pensa em vender no ano que vem.' : 'O chocolate desandou, mas virou uma ótima calda de sorvete.'; } },
            { t: '🍫 Só um para mim', f: () => { din(-60); mod({ feliz: 2 }); return 'Você comprou um ovo só seu e comeu escondido.'; } }]; } },
        { id: 'almoco', titulo: '🐣 Almoço de Páscoa', texto: 'Domingo de Páscoa: bacalhau, colomba e a família perguntando da sua vida.',
          op: () => { const c = custo(900), m = mae(); return [
            { t: `🍽️ Receber todo mundo em casa (${fmtCurto(c)})`, off: !bolso(c), f: () => { gastar(c); rel(familia(), 6); mod({ feliz: 5 }); return 'A casa encheu, a louça também. Valeu cada prato.'; } },
            ...(m ? [{ t: `🏡 Almoçar na casa de ${m.nome}`, f: () => { m.rel = clamp(m.rel + 8); mod({ feliz: 4 }); return `${m.nome} fez a comida de sempre e mandou marmita para a semana.`; } }] : []),
            { t: `🚪 Passar o dia ${g('sozinho', 'sozinha')}`, f: () => { mod({ feliz: -2 }); return 'Silêncio e chocolate. Faltou alguém para dividir.'; } }]; } },
      ] },
    { id: 'maes', ic: '💐', nome: 'Dia das Mães', quando: 'maio', em: (m) => m === 5,
      kid: () => { const m = mae(); if (m) m.rel = clamp(m.rel + 5); return m ? `💐 No Dia das Mães você fez um cartão de papel crepom para ${m.nome}. Ela guardou para sempre.` : '💐 No Dia das Mães a escola fez uma homenagem e você pensou muito na sua mãe.'; },
      vars: [
        { id: 'presente', cond: () => !!mae(), titulo: '💐 Dia das Mães', texto: 'O segundo domingo de maio chegou. O que fazer pela sua mãe?',
          op: () => { const m = mae(), c1 = custo(350), c2 = custo(3000); return [
            { t: `🌷 Flores e almoço (${fmtCurto(c1)})`, off: !bolso(c1), f: () => { gastar(c1); m.rel = clamp(m.rel + 8); mod({ feliz: 4 }); return `${m.nome} se emocionou com as flores e repetiu a sobremesa.`; } },
            { t: `🎁 Um presente caprichado (${fmtCurto(c2)})`, off: !bolso(c2), f: () => { gastar(c2); m.rel = clamp(m.rel + 12); mod({ feliz: 5 }); return `${m.nome} mostrou o presente para a vizinhança inteira.`; } },
            { t: '📞 Só uma ligação', f: () => { m.rel = clamp(m.rel + 1); return `${m.nome} disse que "não precisava de nada". Mas ficou esperando mais.`; } }]; } },
        { id: 'saudade', cond: () => !mae() && V.idade >= 16, titulo: '💐 Saudade de mãe', texto: 'Todo mundo postando foto com a mãe. Você lembra da sua.',
          op: () => [
            { t: '🌹 Levar flores ao cemitério', f: () => { din(-100); mod({ feliz: 2 }); return 'Você levou as flores preferidas dela e contou as novidades em voz baixa.'; } },
            { t: '📷 Rever as fotos antigas', f: () => { mod({ feliz: 1 }); return 'Você riu e chorou com as fotos de aniversário.'; } }] },
        { id: 'cafe', cond: () => V.sexo === 'F' && filhosV().length > 0, titulo: '💐 Café da manhã na cama', texto: 'Seus filhos acordaram cedo para preparar uma surpresa. A cozinha parece um campo de batalha.',
          op: () => [
            { t: '🤗 Agradecer com um abraço', f: () => { rel(filhosV(), 6); mod({ feliz: 7 }); return 'O café estava frio e o pão queimado. Foi o melhor café da sua vida.'; } },
            { t: '😤 Reclamar da bagunça', f: () => { rel(filhosV(), -4); mod({ feliz: 1 }); return 'A cozinha ficou limpa. O clima, nem tanto.'; } }] },
      ] },
    { id: 'junina', ic: '🌽', nome: 'Festa Junina', quando: 'junho e julho', em: (m) => m === 6 || m === 7,
      kid: () => { mod({ feliz: 4 }); return '🌽 Na festa junina da escola você dançou quadrilha de chapéu de palha e bigode pintado.'; },
      vars: [
        { id: 'arraia', titulo: '🌽 Arraiá do bairro', texto: 'Bandeirinhas, sanfona e cheiro de milho assado.',
          op: () => { const c1 = custo(150), c2 = custo(600); return [
            { t: '💃 Dançar quadrilha', f: () => { mod({ feliz: 7 }); return 'Anarriê! Você errou todos os passos com muita convicção.' + (solteiro() && P(0.25) ? namoro('na quadrilha') : ''); } },
            { t: `🍲 Comer de tudo (${fmtCurto(c1)})`, off: !bolso(c1), f: () => { gastar(c1); mod({ feliz: 5, saude: -1 }); return 'Pamonha, quentão, pé de moleque e canjica. Seu estômago pediu arrego.'; } },
            { t: `🧺 Montar uma barraca (${fmtCurto(c2)})`, off: !bolso(c2), f: () => { gastar(c2); const x = Math.round(c2 * R(40, 300) / 100); din(x); return x > c2 ? `Sua barraca de cuscuz foi um sucesso: vendeu ${fmt(x)}.` : `Choveu e sobrou comida: a barraca só fez ${fmt(x)}.`; } }]; } },
        { id: 'correio', titulo: '🌽 Correio elegante', texto: 'Na festa, dá para mandar um bilhetinho anônimo para alguém.',
          op: () => { const p = parceiro(); return [
            { t: '💌 Mandar um bilhete', f: () => { if (p) { p.rel = clamp(p.rel + 6); return `${p.nome} descobriu na hora quem mandou e sorriu o resto da noite.`; } if (solteiro() && P(0.4)) return 'O bilhete fez efeito.' + namoro('na festa junina'); mod({ feliz: -1 }); return 'O bilhete chegou... na pessoa errada.'; } },
            { t: '🙈 Só observar', f: () => { mod({ feliz: 2 }); return 'Você se divertiu vendo os bilhetes voarem pela festa.'; } }]; } },
        { id: 'fogueira', titulo: '🌽 Fogueira e quentão', texto: 'A fogueira está alta e a turma desafia você a pular.',
          op: () => [
            { t: '🔥 Pular a fogueira', f: () => { if (P(0.1)) { mod({ saude: -R(4, 8) }); return 'Você chamuscou a calça e um pedaço da dignidade.'; } mod({ feliz: 6 }); return 'Você pulou e virou lenda do arraiá.'; } },
            { t: '☕ Ficar no quentão', f: () => { mod({ feliz: 3 }); return 'Quentinho, conversa boa e a fogueira de longe.'; } }] },
      ] },
    { id: 'pais', ic: '👔', nome: 'Dia dos Pais', quando: 'agosto', em: (m) => m === 8,
      kid: () => { const p = pai(); if (p) p.rel = clamp(p.rel + 5); return p ? `👔 No Dia dos Pais você deu para ${p.nome} uma gravata desenhada à mão.` : '👔 No Dia dos Pais a escola fez um lanche especial.'; },
      vars: [
        { id: 'presente', cond: () => !!pai(), titulo: '👔 Dia dos Pais', texto: 'Segundo domingo de agosto. O que fazer pelo seu pai?',
          op: () => { const p = pai(), c1 = custo(300), c2 = custo(2500); return [
            { t: `🍖 Churrasco com ele (${fmtCurto(c1)})`, off: !bolso(c1), f: () => { gastar(c1); p.rel = clamp(p.rel + 8); mod({ feliz: 4 }); return `${p.nome} assumiu a churrasqueira e contou as mesmas histórias de sempre. Você adorou.`; } },
            { t: `🎁 Um presente caprichado (${fmtCurto(c2)})`, off: !bolso(c2), f: () => { gastar(c2); p.rel = clamp(p.rel + 11); return `${p.nome} fingiu que não ligava, mas usou o presente no dia seguinte.`; } },
            { t: '📞 Mandar mensagem', f: () => { p.rel = clamp(p.rel + 1); return `${p.nome} respondeu com um joinha. Típico.`; } }]; } },
        { id: 'saudade', cond: () => !pai() && V.idade >= 16, titulo: '👔 Saudade de pai', texto: 'O Dia dos Pais trouxe lembranças.',
          op: () => [
            { t: '🎣 Fazer o passeio que ele amava', f: () => { mod({ feliz: 3 }); return 'Você foi pescar no lugar preferido dele. Não pegou nada, como ele.'; } },
            { t: '📷 Rever as fotos antigas', f: () => { mod({ feliz: 1 }); return 'Aquele bigode nos anos 90 era impossível de esquecer.'; } }] },
        { id: 'filhos', cond: () => V.sexo === 'M' && filhosV().length > 0, titulo: '👔 Homenagem na escola', texto: 'A escola dos seus filhos fez uma homenagem aos pais. É no horário do trabalho.',
          op: () => [
            { t: '🏫 Ir à homenagem', f: () => { rel(filhosV(), 7); mod({ feliz: 6 }); if (V.trab) V.trab.desemp = clamp((V.trab.desemp || 50) - 2); return 'Você chegou a tempo de ver a apresentação e ganhou um cartão escrito "melhor pai do mundo".'; } },
            { t: '💼 Ficar no trabalho', f: () => { rel(filhosV(), -5); return 'Você viu o vídeo depois. Não foi a mesma coisa.'; } }] },
      ] },
    { id: 'criancas', ic: '🪁', nome: 'Dia das Crianças', quando: 'outubro', em: (m) => m === 10,
      kid: () => { mod({ feliz: 6 }); return `🪁 No Dia das Crianças você ganhou ${pick(['uma pipa', 'uma bicicleta', 'uma boneca', 'um carrinho de controle remoto', 'um jogo de tabuleiro'])} de presente.`; },
      vars: [
        { id: 'filhos', cond: () => pequenos().length > 0, titulo: '🪁 Dia das Crianças', texto: 'Seus pequenos acordaram perguntando do presente.',
          op: () => { const c1 = custo(2500), c2 = custo(200); return [
            { t: `🎮 Videogame novo (${fmtCurto(c1)})`, off: !bolso(c1), f: () => { gastar(c1); rel(pequenos(), 8); return 'Gritos de alegria. Você nunca mais usou a TV da sala.'; } },
            { t: `🎡 Passeio no parque (${fmtCurto(c2)})`, off: !bolso(c2), f: () => { gastar(c2); rel(pequenos(), 6); mod({ feliz: 5 }); return 'Roda-gigante, algodão-doce e crianças dormindo no carro na volta.'; } },
            { t: '📦 Um brinquedo simples', f: () => { din(-60); rel(pequenos(), 2); return 'Eles brincaram mais com a caixa do que com o brinquedo.'; } }]; } },
        { id: 'doar', titulo: '🪁 Campanha de brinquedos', texto: 'Uma campanha do bairro arrecada brinquedos para crianças de um abrigo.',
          op: () => { const c1 = custo(300), c2 = custo(150); return [
            { t: `🧸 Doar brinquedos (${fmtCurto(c1)})`, off: !bolso(c1), f: () => { gastar(c1); if (typeof karma === 'function') karma(2); mod({ feliz: 5 }); return 'Você ajudou a entregar os presentes e voltou com o coração quentinho.'; } },
            { t: `🕹️ Virar criança: fliperama (${fmtCurto(c2)})`, off: !bolso(c2), f: () => { gastar(c2); mod({ feliz: 5 }); return 'Você bateu seu próprio recorde no fliperama de 1995.'; } }]; } },
      ] },
    { id: 'blackfriday', ic: '🛍️', nome: 'Black Friday', quando: 'novembro', em: (m) => m === 11, bf: true,
      kid: () => { mod({ feliz: 2 }); return '🛍️ Na Black Friday seus pais compraram uma TV enorme. Você só queria brincar com a caixa.'; },
      vars: [
        { id: 'impulso', titulo: '🛍️ Black Friday!', texto: 'As lojas estão em promoção até o fim do ano: veículos -15%, imóveis -10% e luxo -20%. E o e-mail de ofertas não para de apitar.',
          op: () => { const c = custo(2500); return [
            { t: '🧐 Só olhar as lojas com calma', f: () => { mod({ feliz: 1 }); return 'Você anotou os descontos. Dá para aproveitar até o fim do ano.'; } },
            { t: `📱 Comprar eletrônicos por impulso (${fmtCurto(c)})`, off: !bolso(c), f: () => { gastar(c); mod({ feliz: 4 }); return P(0.3) ? 'Depois você viu que o "desconto" era a metade do dobro. Ops.' : 'Fone, relógio inteligente e uma fritadeira que você nem sabia que precisava.'; } }]; } },
        { id: 'fila', titulo: '🛍️ Fila da madrugada', texto: 'A loja abre às 6h com TVs pela metade do preço. Tem fila dando a volta no quarteirão. As lojas de carros, imóveis e luxo também entraram na promoção até o fim do ano.',
          op: () => { const c1 = custo(1800), c2 = custo(1500); return [
            { t: `📺 Encarar a fila (${fmtCurto(c1)})`, off: !bolso(c1), f: () => { gastar(c1); mod({ feliz: 4, saude: -2 }); return 'Madrugada no frio, empurra-empurra e uma TV gigante na sala.'; } },
            { t: `💻 Comprar pela internet (${fmtCurto(c2)})`, off: !bolso(c2), f: () => { gastar(c2); if (P(0.2)) { mod({ feliz: -5 }); return 'O site era falso. O dinheiro sumiu e a TV nunca chegou.'; } mod({ feliz: 3 }); return 'Chegou em dois dias, sem fila nem frio.'; } },
            { t: '🚶 Passar longe', f: () => { mod({ feliz: 1 }); return 'Você economizou e ainda riu dos vídeos de briga na fila.'; } }]; } },
      ] },
    { id: 'natal', ic: '🎄', nome: 'Natal', quando: '01/12 a 25/12', em: (m, d) => m === 12 && d <= 25,
      kid: () => { mod({ feliz: 6 }); return `🎄 No Natal você ganhou ${pick(['um quebra-cabeça', 'uma bola nova', 'um kit de pintura', 'um videogame', 'um patinete'])} e tentou ficar ${g('acordado', 'acordada')} para ver o Papai Noel.`; },
      vars: [
        { id: 'ceia', titulo: '🎄 Ceia de Natal', texto: 'Peru, farofa, uva-passa (ame ou odeie) e a família reunida. Onde vai ser?',
          op: () => { const c = custo(1200), ps = [mae(), pai()].filter(Boolean), t = V.trab; return [
            { t: `🦃 Ceia na sua casa (${fmtCurto(c)})`, off: !bolso(c), f: () => { gastar(c); rel(familia(), 5); mod({ feliz: 6 }); return `Você foi ${g('o anfitrião', 'a anfitriã')} da família toda. Sobrou comida para uma semana.`; } },
            ...(ps.length ? [{ t: '🏡 Na casa dos seus pais', f: () => { rel(ps, 6); mod({ feliz: 5 }); return 'A mesma toalha de mesa de 20 anos atrás. E o mesmo abraço.'; } }] : []),
            ...(t && t.salario ? [{ t: '🏥 Pegar o plantão de Natal', f: () => { const x = Math.round(t.salario * 0.02); din(x); mod({ feliz: -4 }); return `Você trabalhou na noite de Natal e ganhou ${fmt(x)} a mais. A família mandou foto da ceia.`; } }] : [])]; } },
        { id: 'amigo', titulo: '🎄 Amigo secreto', texto: 'O amigo secreto da turma tem um valor combinado. Você tirou a pessoa mais difícil de agradar.',
          op: () => { const c = custo(300); return [
            { t: `🎁 Presente caprichado (${fmtCurto(c)})`, off: !bolso(c), f: () => { gastar(c); rel(amigos(), 4); mod({ feliz: 3 }); return 'A pessoa amou e até te abraçou. Milagre de Natal.'; } },
            { t: '🧦 Dar meias', f: () => { din(-40); mod({ feliz: 2 }); return 'Meias de rena. Todo mundo riu, inclusive quem ganhou.'; } },
            { t: '🏃 Fugir do amigo secreto', f: () => { rel(amigos(), -3); return 'Você inventou uma viagem. Ninguém acreditou.'; } }]; } },
        { id: 'noel', titulo: '🎄 Bom velhinho', texto: 'Falta alguém para ser o Papai Noel este ano.',
          op: () => { const c1 = custo(250), c2 = custo(1500), kids = V.pessoas.filter((p) => p.vivo && (p.tipo === 'filho' || p.tipo === 'neto') && p.idade < 12); return [
            { t: `🎅 Vestir a roupa vermelha (${fmtCurto(c1)})`, off: !bolso(c1), f: () => { gastar(c1); rel(kids, 7); mod({ feliz: 8 }); return kids.length ? 'As crianças da família arregalaram os olhos. Uma puxou sua barba.' : 'Você animou a festa da rua vestido de Papai Noel.'; } },
            { t: `🧺 Doar cestas de Natal (${fmtCurto(c2)})`, off: !bolso(c2), f: () => { gastar(c2); if (typeof karma === 'function') karma(3); mod({ feliz: 5 }); return 'Você ajudou a montar e entregar as cestas. Foi o melhor presente do ano.'; } },
            { t: '🛋️ Deixar para outra pessoa', f: () => { mod({ feliz: 1 }); return 'Tio Zé foi o Papai Noel. De novo. De chinelo.'; } }]; } },
      ] },
  ];
  const porId = (id) => EPOCAS.find((e) => e.id === id);
  const epocaDe = (d) => EPOCAS.find((e) => e.em(d.getMonth() + 1, d.getDate())) || null;

  // ---------- estado
  function E() {
    if (!V) return null;
    if (!V.ep || typeof V.ep !== 'object') V.ep = {};
    if (!Array.isArray(V.ep.hist)) V.ep.hist = [];
    return V.ep;
  }
  const SE = () => { if (!S.epocas || typeof S.epocas !== 'object') S.epocas = {}; return S.epocas; };
  const blackFriday = () => !!(V && V.ep && V.ep.bf === V.idade);
  const desconto = (tipo) => (blackFriday() ? DESC[tipo] || 0 : 0);

  function marcar(ep) {
    const e = E();
    e.ano = V.idade;
    e.hist.push([ep.id, V.idade]);
    if (e.hist.length > 40) e.hist.shift();
    SE().dia = hojeStr();
    if (ep.bf) e.bf = V.idade;
  }
  // monta o modal (sorteio na hora do ano, nunca no render)
  function montar(ep) {
    const e = E();
    const vs = ep.vars.filter((v) => !v.cond || v.cond());
    if (!vs.length) return null;
    const outras = vs.length > 1 ? vs.filter((v) => e.ult !== ep.id + ':' + v.id) : vs;
    const v = pick(outras);
    e.ult = ep.id + ':' + v.id;
    const ops = v.op().filter(Boolean);
    return { titulo: v.titulo, texto: v.texto, cat: 'epocas', opcoes: ops };
  }
  function disparar(ep, forcado) {
    if (!ep || !V || V.morto) return false;
    if (V.idade < 16) {
      marcar(ep);
      const t = ep.kid();
      if (t) add(t, 'good');
      return true;
    }
    const m = montar(ep);
    if (!m) return false;
    marcar(ep);
    if (forcado) { fila.push(m); Promise.resolve().then(() => { if (!modalAberto && fila.length) proximoModal(); }); } else fila.push(m);
    return true;
  }
  function anoEpocas() {
    const e = E();
    if (!e || V.idade < 3 || e.ano === V.idade) return;
    if (SE().dia === hojeStr()) return;   // no máximo 1 por dia real
    if (V.soc && V.soc.preso) return;
    const ep = epocaDe(agora());
    if (!ep) return;
    if (V.idade >= 16) {
      if (typeof temEscolha === 'function' && fila.some(temEscolha)) return;   // outro módulo já pôs uma decisão no ano
      const dec = (V.ritmo && V.ritmo.dec) || [];
      if (dec.includes(V.idade - 1) && dec.includes(V.idade - 2)) return;   // respiro depois de 2 anos decidindo
    }
    if (!P(0.4)) return;
    disparar(ep, false);
  }

  // ---------- Black Friday: os preços das lojas viram getters com desconto
  function embrulharPrecos(lista, tipo) {
    if (!Array.isArray(lista)) return;
    for (const x of lista) {
      const d = Object.getOwnPropertyDescriptor(x, 'preco');
      if (!d || !('value' in d) || typeof d.value !== 'number') continue;
      let base = d.value;
      Object.defineProperty(x, 'preco', { enumerable: true, configurable: true,
        get() { const f = desconto(tipo); return f ? Math.round((base * (1 - f)) / 100) * 100 : base; },
        set(v) { base = v; } });
    }
  }

  // ---------- interface
  function renderBanner() {
    if (!V || V.morto) return '';
    if (blackFriday()) return `<div class="card ep-bf"><b>🛍️ Black Friday</b><p class="mini">Até o fim deste ano: veículos -15%, imóveis -10% e luxo -20%. Os preços das lojas já estão com desconto.</p></div>`;
    return '';
  }

  globalThis.EPOCAS = {
    atual: () => { const ep = epocaDe(agora()); return ep ? { id: ep.id, ic: ep.ic, nome: ep.nome } : null; },
    lista: () => EPOCAS.map((e) => ({ id: e.id, ic: e.ic, nome: e.nome, quando: e.quando })),
    desconto, blackFriday,
    historico: () => (V && V.ep && Array.isArray(V.ep.hist) ? V.ep.hist.map(([id, idade]) => { const e = porId(id) || {}; return { id, ic: e.ic, nome: e.nome, idade, ano: V.anoNasc + idade }; }) : []),
    vistos: () => (V && V.ep && Array.isArray(V.ep.hist) ? [...new Set(V.ep.hist.map((h) => h[0]))] : []),
    forcar: (id) => { const ep = porId(id) || epocaDe(agora()) || EPOCAS[0]; return disparar(ep, true); },
    renderBanner,
  };

  const qualSub = () => (globalThis.INVESTIR && typeof INVESTIR.sub === 'function' ? INVESTIR.sub() : null);

  MODULOS.push({
    id: 'epocas',
    init() {
      if (globalThis.BALANCO && BALANCO.CATS) BALANCO.CATS.epocas = { ic: '🎊', nome: 'Datas comemorativas' };
      if (typeof VEICULOS !== 'undefined') embrulharPrecos(VEICULOS, 'veiculo');
      if (typeof IMOVEIS !== 'undefined') embrulharPrecos(IMOVEIS, 'imovel');
      if (typeof IMOVEIS_COM !== 'undefined') embrulharPrecos(IMOVEIS_COM, 'imovel');
    },
    ano() { if (V && !V.morto) { try { comCat('epocas', anoEpocas); } catch (e) { console.error('epocas', e); } } },
    secao(aba) {
      if (aba !== 'bens' || !V || V.morto) return '';
      const s = qualSub();
      return !s || s === 'comprar' ? renderBanner() : '';
    },
  });
})();
