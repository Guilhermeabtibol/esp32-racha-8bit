// =====================================================================
//  Módulo: avatar (fase 5 · G1) — rosto próprio do Outra Vida, em SVG
//  Cada pessoa tem um visual { pele, cabelo, cor, olhos, corOlhos, acess }.
//  O desenho muda com a idade: bebê (< 3), criança (< 13), adulto e idoso
//  (60+ grisalho, 75+ branco; alguns ficam calvos e ganham óculos).
//  Determinístico: o mesmo personagem sempre sai igual. Quem não tem visual
//  gravado (NPCs, saves antigos) ganha um derivado de um hash do nome/id,
//  sem gastar Math.random (não mexe nos sorteios da Vida do Dia).
//  Filhos nascem com uma mistura dos pais (gravada em p.av).
//
//  Criação de personagem: embrulha nascer() no init e aceita, além de
//  { nome, sobrenome, sexo, cidade, origem }, os campos opcionais
//  { avatar, tracos: [id, id], sonho: id }. Na Vida do Dia as escolhas são
//  ignoradas (a vida é a mesma para todo mundo).
//
//  Estado: V.avatar (o seu), p.av (filhos, netos, pais e irmãos).
//  API (globalThis.AVATAR):
//    svg(pessoaOuVida, tamanho = 48) → string <svg> (leve, sem ids)
//      aceita: V, uma pessoa de V.pessoas, um objeto de visual ou { avatar, idade, sexo }
//    de(pessoaOuVida) → objeto de visual (cópia)
//    opcoes() → { pele, cabelo, cor, olhos, corOlhos, acess, tracos, opostos, sonhos } (listas de { id, nome, ... })
//    aleatorio(sexo?) → visual sorteado (para o botão 🎲 da tela de criação)
//    mistura(a, b, semente) → visual de um filho de a e b
//    gerar(semente, sexo) → visual próprio e fixo para uma semente (ex.: filho adotado)
//    definir(visual) → troca o seu visual (ex.: mudar o corte de cabelo)
//    fase(idade) → 'bebe' | 'crianca' | 'adulto' | 'idoso'
// =====================================================================
'use strict';
(function () {
  const PELES = [
    { id: 0, nome: 'Clara', cor: '#f6dcc6', sombra: '#e6bfa4' },
    { id: 1, nome: 'Rosada', cor: '#f0c6a8', sombra: '#dca486' },
    { id: 2, nome: 'Morena clara', cor: '#d9a57a', sombra: '#c08a60' },
    { id: 3, nome: 'Morena', cor: '#b57a4e', sombra: '#9a643c' },
    { id: 4, nome: 'Negra', cor: '#8a5634', sombra: '#724428' },
    { id: 5, nome: 'Retinta', cor: '#5e3a22', sombra: '#4a2c18' },
  ];
  const CABELOS = [
    { id: 'curto', nome: 'Curto' }, { id: 'raspado', nome: 'Raspado' }, { id: 'franja', nome: 'Franja' },
    { id: 'longo', nome: 'Longo' }, { id: 'rabo', nome: 'Rabo de cavalo' }, { id: 'coque', nome: 'Coque' },
    { id: 'cacheado', nome: 'Cacheado' }, { id: 'crespo', nome: 'Crespo volumoso' }, { id: 'careca', nome: 'Careca' },
  ];
  const CORES = [
    { id: 0, nome: 'Preto', cor: '#1f1a17' }, { id: 1, nome: 'Castanho escuro', cor: '#4a2e1d' }, { id: 2, nome: 'Castanho', cor: '#7a4b2a' },
    { id: 3, nome: 'Loiro', cor: '#d8b25c' }, { id: 4, nome: 'Ruivo', cor: '#b3532a' }, { id: 5, nome: 'Azul', cor: '#3d6fd1' }, { id: 6, nome: 'Rosa', cor: '#d46aa0' },
  ];
  const OLHOS = [{ id: 'redondo', nome: 'Redondos' }, { id: 'amendoado', nome: 'Amendoados' }, { id: 'sereno', nome: 'Serenos' }, { id: 'grande', nome: 'Grandes' }];
  const COR_OLHOS = [
    { id: 0, nome: 'Castanhos', cor: '#4b2e1e' }, { id: 1, nome: 'Pretos', cor: '#1b1512' }, { id: 2, nome: 'Verdes', cor: '#3f7a4a' },
    { id: 3, nome: 'Azuis', cor: '#3c6fa8' }, { id: 4, nome: 'Mel', cor: '#a8742c' },
  ];
  const ACESS = [
    { id: 'nenhum', nome: 'Nenhum', ic: '·' }, { id: 'oculos', nome: 'Óculos', ic: '👓' }, { id: 'escuros', nome: 'Óculos escuros', ic: '🕶️' },
    { id: 'brinco', nome: 'Brincos', ic: '💎' }, { id: 'bone', nome: 'Boné', ic: '🧢' }, { id: 'laco', nome: 'Laço', ic: '🎀' },
    { id: 'barba', nome: 'Barba', ic: '🧔' }, { id: 'bigode', nome: 'Bigode', ic: '〰️' }, { id: 'sardas', nome: 'Sardas', ic: '✨' },
  ];
  const CAMISAS = ['#3f8f8a', '#c2674b', '#5a6fb5', '#8a5aa8', '#d1a23c', '#4e8f4e', '#b84a6a', '#5c6b73'];
  const FUNDOS = ['#dfe9e7', '#efe3d6', '#e2e4f1', '#ece0ec', '#f1ead3', '#e0ecdf', '#f0dfe3', '#e3e6e8'];

  // ---------- hash determinístico (FNV-1a + mistura) → gerador 0..1
  function semente(txt) {
    let h = 2166136261;
    const s = String(txt);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  const pk = (rnd, a) => a[Math.floor(rnd() * a.length)];
  const ids = (a) => a.map((x) => x.id);
  const CAB_F = ['longo', 'longo', 'rabo', 'coque', 'cacheado', 'crespo', 'curto', 'franja'];
  const CAB_M = ['curto', 'curto', 'raspado', 'franja', 'cacheado', 'crespo', 'careca', 'longo'];

  // visual sorteado por um gerador (hash ou Math.random)
  function gerar(rnd, sexo) {
    const f = String(sexo || '').toUpperCase() === 'F';
    const pele = Math.floor(rnd() * PELES.length);
    const cor = pele >= 4 ? (rnd() < 0.85 ? 0 : 1) : pk(rnd, [0, 1, 1, 2, 2, 3, 3, 4]);
    let acess = 'nenhum';
    const r = rnd();
    if (r < 0.14) acess = 'oculos';
    else if (r < 0.2) acess = f ? 'brinco' : 'barba';
    else if (r < 0.24) acess = f ? 'laco' : 'bigode';
    else if (r < 0.28) acess = 'sardas';
    return { pele, cabelo: pk(rnd, f ? CAB_F : CAB_M), cor, olhos: pk(rnd, ids(OLHOS)), corOlhos: pele >= 3 ? pk(rnd, [0, 0, 1, 4]) : pk(rnd, [0, 0, 1, 2, 3, 4]), acess, tom: Math.floor(rnd() * CAMISAS.length) };
  }
  // normaliza qualquer coisa que venha da tela (valores fora da lista viram o padrão)
  function normal(a, base) {
    const b = base || { pele: 2, cabelo: 'curto', cor: 1, olhos: 'redondo', corOlhos: 0, acess: 'nenhum', tom: 0 };
    if (!a || typeof a !== 'object') return { ...b };
    const num = (v, n, d) => (Number.isInteger(+v) && +v >= 0 && +v < n ? +v : d);
    const de = (v, lista, d) => (lista.some((x) => x.id === v) ? v : d);
    return { pele: num(a.pele, PELES.length, b.pele), cabelo: de(a.cabelo, CABELOS, b.cabelo), cor: num(a.cor, CORES.length, b.cor),
      olhos: de(a.olhos, OLHOS, b.olhos), corOlhos: num(a.corOlhos, COR_OLHOS.length, b.corOlhos), acess: de(a.acess, ACESS, b.acess),
      tom: num(a.tom, CAMISAS.length, b.tom) };
  }
  // filho: mistura dos pais (a semente escolhe de quem vem cada coisa)
  function mistura(a, b, sem) {
    a = normal(a); b = normal(b || a);
    const rnd = semente('mix:' + sem);
    const pele = Math.max(0, Math.min(PELES.length - 1, Math.round((a.pele + b.pele) / 2 + (rnd() < 0.5 ? -0.3 : 0.3))));
    // cores de fantasia (azul, rosa) não passam de pai para filho
    const natural = (c) => (c >= 5 ? 1 : c);
    return { pele, cabelo: (rnd() < 0.5 ? a : b).cabelo, cor: natural((rnd() < 0.5 ? a : b).cor), olhos: (rnd() < 0.5 ? a : b).olhos,
      corOlhos: (rnd() < 0.5 ? a : b).corOlhos, acess: a.acess === 'sardas' || b.acess === 'sardas' ? (rnd() < 0.5 ? 'sardas' : 'nenhum') : 'nenhum',
      tom: Math.floor(rnd() * CAMISAS.length) };
  }
  // o pai ou a mãe de alguém: parecido(a), mas não igual
  function parente(base, sem, sexo) {
    const rnd = semente('par:' + sem);
    const x = gerar(rnd, sexo);
    const b = normal(base);
    x.pele = Math.max(0, Math.min(PELES.length - 1, b.pele + (rnd() < 0.5 ? 0 : rnd() < 0.5 ? -1 : 1)));
    if (rnd() < 0.6) x.cor = b.cor >= 5 ? 1 : b.cor;
    if (rnd() < 0.5) x.corOlhos = b.corOlhos;
    return x;
  }

  // ---------- de quem é o visual
  const ehVida = (x) => !!x && x === V;
  const ehPessoa = (x) => !!x && typeof x === 'object' && typeof x.tipo === 'string' && 'id' in x;
  const vidaBase = () => semente(`vida:${V.nome}|${V.sobrenome}|${V.sexo}|${V.anoNasc}|${(V.fam && V.fam.id) || ''}`);
  function visualDaVida() {
    if (!V) return normal(null);
    if (!V.avatar) return normal(gerar(vidaBase(), V.sexo));
    return normal(V.avatar);
  }
  function visualDe(x) {
    if (!x) return normal(null);
    if (ehVida(x)) return visualDaVida();
    if (ehPessoa(x)) {
      if (x.av) return normal(x.av);
      const chave = `p:${x.id}|${x.nome}|${x.sobrenome || ''}|${(V && V.fam && V.fam.id) || ''}`;
      if (V && (x.tipo === 'filho' || x.tipo === 'neto' || x.tipo === 'irmao')) return mistura(visualDaVida(), gerar(semente('outro:' + chave), x.sexo === 'F' ? 'M' : 'F'), chave);
      if (V && (x.tipo === 'mae' || x.tipo === 'pai')) return parente(visualDaVida(), chave, x.sexo);
      return normal(gerar(semente(chave), x.sexo));
    }
    if (x.avatar) return normal(x.avatar);
    return normal(x);
  }
  function infoDe(x) {
    if (ehVida(x)) return { idade: V.idade, sexo: V.sexo, nome: V.nome, pet: null };
    if (ehPessoa(x)) return { idade: x.idade, sexo: x.sexo, nome: x.nome, pet: x.tipo === 'pet' ? x.especie || 'cao' : null, morto: x.vivo === false };
    return { idade: x && x.idade !== undefined ? x.idade : 25, sexo: (x && x.sexo) || 'F', nome: (x && x.nome) || '' };
  }

  const fase = (i) => (i < 3 ? 'bebe' : i < 13 ? 'crianca' : i < 60 ? 'adulto' : 'idoso');

  // ---------- desenho (viewBox 64×64; sem ids, para poder repetir na mesma tela)
  const f1 = (n) => Math.round(n * 10) / 10;
  function cabeloCor(a, idade, rnd) {
    if (idade >= 75) return '#e9e6e1';
    if (idade >= 60) return rnd < 0.5 ? '#b9b6b1' : '#a5a29c';
    return CORES[a.cor].cor;
  }
  // partes de trás do cabelo (atrás da cabeça)
  function cabeloTras(tipo, c, fs) {
    if (fs === 'bebe') return '';
    if (tipo === 'longo') return `<path d="M17 30c0-11 6-18 15-18s15 7 15 18v16c-3 2-7 3-10 3H27c-3 0-7-1-10-3z" fill="${c}"/>`;
    if (tipo === 'crespo') return `<ellipse cx="32" cy="25" rx="20" ry="17" fill="${c}"/>`;
    if (tipo === 'cacheado') return `<g fill="${c}"><circle cx="19" cy="26" r="6"/><circle cx="45" cy="26" r="6"/><circle cx="18" cy="35" r="5"/><circle cx="46" cy="35" r="5"/></g>`;
    if (tipo === 'rabo') return `<path d="M43 20c8 2 9 12 5 20-1-6-3-9-6-11z" fill="${c}"/>`;
    if (tipo === 'coque') return `<circle cx="32" cy="10" r="6" fill="${c}"/>`;
    return '';
  }
  // franja / topo (na frente da cabeça)
  function cabeloFrente(tipo, c, fs, calvo) {
    if (fs === 'bebe') return `<path d="M29 15c1-3 5-3 6 0-2-1-4-1-6 0z" fill="${c}"/>`;
    if (tipo === 'careca' || tipo === 'raspado' && fs === 'idoso' && calvo) return '';
    if (calvo) return `<path d="M19 28c0-5 2-8 4-9v7zM45 28c0-5-2-8-4-9v7z" fill="${c}"/>`;
    switch (tipo) {
      case 'raspado': return `<path d="M19 26c0-9 6-13 13-13s13 4 13 13c-2-5-7-8-13-8s-11 3-13 8z" fill="${c}" opacity=".75"/>`;
      case 'franja': return `<path d="M18 28c0-10 6-16 14-16s14 6 14 16c-3-3-5-4-6-8-4 4-12 5-22 8z" fill="${c}"/>`;
      case 'crespo': return `<path d="M18 27c0-9 6-14 14-14s14 5 14 14c-4-5-9-7-14-7s-10 2-14 7z" fill="${c}"/>`;
      case 'cacheado': return `<g fill="${c}"><circle cx="22" cy="19" r="5"/><circle cx="29" cy="15" r="5"/><circle cx="36" cy="15" r="5"/><circle cx="42" cy="19" r="5"/><circle cx="19" cy="25" r="4"/><circle cx="45" cy="25" r="4"/></g>`;
      case 'longo': case 'rabo': case 'coque': return `<path d="M18 29c0-10 6-16 14-16s14 6 14 16c-2-6-6-9-9-10-3 3-10 5-19 10z" fill="${c}"/>`;
      default: return `<path d="M18 27c0-10 6-15 14-15s14 5 14 15c-2-4-4-6-6-7-5 2-14 2-22 7z" fill="${c}"/>`;   // curto
    }
  }
  function olhosSvg(a, fs) {
    const c = COR_OLHOS[a.corOlhos].cor;
    const y = fs === 'bebe' ? 32 : 30;
    const dx = fs === 'bebe' ? 6 : 6.5;
    const L = 32 - dx, Rr = 32 + dx;
    const tipo = fs === 'bebe' ? 'grande' : a.olhos;
    if (tipo === 'sereno') return `<path d="M${L - 2.5} ${y}q2.5 2 5 0M${Rr - 2.5} ${y}q2.5 2 5 0" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    if (tipo === 'amendoado') return `<g fill="${c}"><ellipse cx="${L}" cy="${y}" rx="2.6" ry="1.5"/><ellipse cx="${Rr}" cy="${y}" rx="2.6" ry="1.5"/></g>`;
    const r = tipo === 'grande' ? 2.6 : 2;
    return `<g><circle cx="${L}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${Rr}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${f1(L + 0.7)}" cy="${f1(y - 0.7)}" r=".7" fill="#fff"/><circle cx="${f1(Rr + 0.7)}" cy="${f1(y - 0.7)}" r=".7" fill="#fff"/></g>`;
  }
  function acessSvg(acess, fs, cabelo) {
    if (fs === 'bebe') return '';
    const so = fs === 'crianca' ? ['oculos', 'laco', 'bone', 'sardas'] : null;
    if (so && !so.includes(acess)) return '';
    switch (acess) {
      case 'oculos': return '<g fill="none" stroke="#2b2b2b" stroke-width="1.3"><circle cx="25.5" cy="30" r="4"/><circle cx="38.5" cy="30" r="4"/><path d="M29.5 30h5"/></g>';
      case 'escuros': return '<g fill="#1d1d1f"><rect x="21" y="27" width="9" height="6" rx="2.5"/><rect x="34" y="27" width="9" height="6" rx="2.5"/><rect x="29" y="28.5" width="6" height="1.4"/></g>';
      case 'brinco': return '<g fill="#e7c14a"><circle cx="19" cy="36" r="1.5"/><circle cx="45" cy="36" r="1.5"/></g>';
      case 'bone': return `<path d="M18 24c0-8 6-12 14-12s14 4 14 12z" fill="#c2674b"/><path d="M30 22c6-1 14 0 20 2-2 1-12 1-20 0z" fill="#9c4f37"/>`;
      case 'laco': return '<g fill="#e0567f"><path d="M40 14l6-3v7zM40 14l-6-3v7z"/><circle cx="40" cy="14" r="1.6"/></g>';
      case 'barba': return `<path d="M20 34c1 9 6 13 12 13s11-4 12-13c-2 3-5 4-6 4-2-2-10-2-12 0-1 0-4-1-6-4z" fill="${cabelo}" opacity=".9"/>`;
      case 'bigode': return `<path d="M26 38c2-2 4-2 6-1 2-1 4-1 6 1-2 1-4 1-6 0-2 1-4 1-6 0z" fill="${cabelo}"/>`;
      case 'sardas': return '<g fill="#b36a45" opacity=".55"><circle cx="24" cy="35" r=".7"/><circle cx="26" cy="36.2" r=".7"/><circle cx="23" cy="36.8" r=".7"/><circle cx="40" cy="35" r=".7"/><circle cx="38" cy="36.2" r=".7"/><circle cx="41" cy="36.8" r=".7"/></g>';
      default: return '';
    }
  }
  function petSvg(especie, tam) {
    const gato = especie === 'gato';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${tam}" height="${tam}" class="ov-av ov-av-pet" role="img" aria-label="${gato ? 'gato' : 'cachorro'}"><rect width="64" height="64" rx="14" fill="#efe3d6"/>`
      + (gato ? '<path d="M16 22l6-12 7 9M48 22l-6-12-7 9" fill="#8a8580"/><ellipse cx="32" cy="34" rx="17" ry="15" fill="#8a8580"/>' : '<ellipse cx="16" cy="28" rx="6" ry="11" fill="#7a4b2a"/><ellipse cx="48" cy="28" rx="6" ry="11" fill="#7a4b2a"/><ellipse cx="32" cy="34" rx="16" ry="15" fill="#c8915a"/>')
      + '<circle cx="26" cy="31" r="2.2" fill="#1b1512"/><circle cx="38" cy="31" r="2.2" fill="#1b1512"/><ellipse cx="32" cy="38" rx="3" ry="2" fill="#3a2a22"/><path d="M28 42q4 3 8 0" stroke="#3a2a22" stroke-width="1.4" fill="none"/></svg>';
  }

  function svg(x, tam) {
    tam = Math.max(16, Math.min(256, Math.round(+tam || 48)));
    const info = infoDe(x || {});
    if (info.pet) return petSvg(info.pet, tam);
    const a = visualDe(x);
    const idade = Math.max(0, +info.idade || 0);
    const fs = fase(idade);
    const rnd = semente(`v:${a.pele}${a.cabelo}${a.cor}${a.olhos}${a.corOlhos}${a.acess}|${info.nome}`);
    const r1 = rnd(), r2 = rnd();
    const pele = PELES[a.pele];
    const cab = cabeloCor(a, idade, r1);
    let tipo = a.cabelo;
    const calvo = fs === 'idoso' && idade >= 68 && (tipo === 'curto' || tipo === 'raspado' || tipo === 'franja') && r2 < 0.55;
    let acess = a.acess;
    if (fs === 'idoso' && idade >= 70 && acess === 'nenhum' && r2 > 0.4) acess = 'oculos';
    if (fs === 'crianca' && (tipo === 'careca')) tipo = 'curto';
    const bebe = fs === 'bebe';
    // cabeça: bebê é mais redondo e maior; criança um pouco menor
    const cy = bebe ? 32 : 30, rx = bebe ? 15 : fs === 'crianca' ? 13 : 13.5, ry = bebe ? 15 : fs === 'crianca' ? 14 : 15.5;
    const camisa = CAMISAS[a.tom || 0], fundo = FUNDOS[a.tom || 0];
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${tam}" height="${tam}" class="ov-av ov-av-${fs}${info.morto ? ' ov-av-morto' : ''}" role="img" aria-label="${String(info.nome).replace(/[<>&"']/g, '')}">`;
    s += `<rect width="64" height="64" rx="14" fill="${fundo}"/>`;
    s += cabeloTras(tipo, cab, fs);
    // ombros e pescoço
    s += bebe ? `<path d="M16 64c0-9 7-14 16-14s16 5 16 14z" fill="#f3f0ea"/>` : `<path d="M${fs === 'crianca' ? 15 : 11} 64c0-11 9-17 21-17s21 6 21 17z" fill="${camisa}"/><rect x="28" y="${cy + ry - 5}" width="8" height="7" fill="${pele.sombra}"/>`;
    // orelhas e rosto
    s += `<g fill="${pele.cor}"><circle cx="${32 - rx}" cy="${cy + 1}" r="2.6"/><circle cx="${32 + rx}" cy="${cy + 1}" r="2.6"/><ellipse cx="32" cy="${cy}" rx="${rx}" ry="${ry}"/></g>`;
    s += cabeloFrente(tipo, cab, fs, calvo);
    // sobrancelhas (não no bebê)
    if (!bebe) s += `<path d="M22.5 ${cy - 5.5}q3-1.6 6 0M35.5 ${cy - 5.5}q3-1.6 6 0" stroke="${fs === 'idoso' ? '#9d9a95' : cab}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
    s += olhosSvg(a, fs);
    // bochechas, nariz e boca
    s += `<g fill="#e58a8a" opacity="${bebe ? '.45' : '.25'}"><circle cx="23" cy="${cy + 6}" r="2.4"/><circle cx="41" cy="${cy + 6}" r="2.4"/></g>`;
    if (!bebe) s += `<path d="M32 ${cy + 1}v3.2" stroke="${pele.sombra}" stroke-width="1.4" stroke-linecap="round"/>`;
    s += bebe ? `<ellipse cx="32" cy="${cy + 8}" rx="2.2" ry="1.6" fill="#c65b5b"/>` : `<path d="M28 ${cy + 8}q4 3 8 0" stroke="#8c3b3b" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
    // rugas do idoso
    if (fs === 'idoso') s += `<path d="M21 ${cy + 2.5}q2 1 4 0M39 ${cy + 2.5}q2 1 4 0${idade >= 75 ? `M26 ${cy - 9}h12` : ''}" stroke="${pele.sombra}" stroke-width=".9" fill="none" stroke-linecap="round"/>`;
    s += acessSvg(acess, fs, cab);
    s += '</svg>';
    return s;
  }

  function opcoes() {
    const P_ = globalThis.__pers || {};
    const sonhos = globalThis.DESTINO && Array.isArray(DESTINO.SONHOS) ? DESTINO.SONHOS.filter((s) => !s.so).map((s) => ({ id: s.id, icone: s.icone, nome: s.nome, frase: s.frase })) : [];
    return {
      pele: PELES.map((x) => ({ ...x })), cabelo: CABELOS.map((x) => ({ ...x })), cor: CORES.map((x) => ({ ...x })),
      olhos: OLHOS.map((x) => ({ ...x })), corOlhos: COR_OLHOS.map((x) => ({ ...x })), acess: ACESS.map((x) => ({ ...x })),
      tracos: (P_.TRACOS || []).map((t) => ({ id: t.id, icone: t.icone, nome: t.nome, desc: t.desc })),
      opostos: (P_.OPOSTOS || []).map((o) => o.slice()), sonhos,
    };
  }

  // ---------- criação: traços e sonho escolhidos
  const BONUS_TRACO = { genio: { intel: 15 }, fragil: { saude: -10 }, saudavel: { saude: 8 }, carismatico: { beleza: 5 } };
  function trocarTracos(novos) {
    const P_ = globalThis.__pers;
    if (!V.pers || !P_ || !Array.isArray(novos)) return;
    const ok = [];
    for (const id of novos) if (P_.TRACOS.some((t) => t.id === id) && P_.compativel(ok, id) && ok.length < 2) ok.push(id);
    if (ok.length !== 2) return;
    // desfaz o bônus dos traços sorteados e aplica o dos escolhidos
    V.pers.tracos.forEach((id) => { const b = BONUS_TRACO[id]; if (b) for (const k in b) V.st[k] = clamp(V.st[k] - b[k]); });
    V.pers.tracos = ok;
    ok.forEach((id) => { const b = BONUS_TRACO[id]; if (b) for (const k in b) V.st[k] = clamp(V.st[k] + b[k]); });
    const nomes = ok.map((id) => P_.TRACOS.find((t) => t.id === id).nome.toLowerCase()).join(', ');
    const e = V.log[V.log.length - 1];
    const l = e && e.linhas.find((x) => /^Dizem que você tem jeito de /.test(x.t));
    if (l) l.t = `Dizem que você tem jeito de ${nomes}.`;
  }

  // visual dos pais e irmãos que já existem (uma vez, no nascimento)
  function vestirFamilia() {
    const eu = visualDaVida();
    const mae = V.pessoas.find((p) => p.tipo === 'mae'), pai = V.pessoas.find((p) => p.tipo === 'pai');
    const chave = (p) => `${p.id}|${p.nome}|${(V.fam && V.fam.id) || ''}`;
    if (mae && !mae.av) mae.av = parente(eu, chave(mae), 'F');
    if (pai && !pai.av) pai.av = parente(eu, chave(pai), 'M');
    if (mae && pai) V.pessoas.filter((p) => p.tipo === 'irmao' && !p.av).forEach((p) => (p.av = mistura(mae.av, pai.av, chave(p))));
  }

  let pend = null;   // escolhas extras do nascer() em andamento
  MODULOS.push({
    id: 'avatar',
    init() {
      const n0 = nascer;
      nascer = function (o) {
        pend = o && typeof o === 'object' ? { avatar: o.avatar, tracos: o.tracos, sonho: o.sonho } : null;
        try { return n0.apply(this, arguments); } finally { pend = null; }
      };
      // filho nascido: mistura do seu visual com o do(a) parceiro(a)
      const t0 = terFilho;
      terFilho = function (p) {
        const antes = V ? new Set(V.pessoas.map((x) => x.id)) : null;
        const r = t0.apply(this, arguments);
        try {
          if (V && antes) V.pessoas.filter((x) => !antes.has(x.id) && x.tipo === 'filho' && !x.av).forEach((f) => (f.av = mistura(visualDaVida(), p ? visualDe(p) : null, `${f.id}|${f.nome}|${(V.fam && V.fam.id) || ''}`)));
        } catch (e) { console.error('avatar', e); }
        return r;
      };
    },
    migrar() {
      if (!V) return;
      V.avatar = V.avatar ? normal(V.avatar) : normal(gerar(vidaBase(), V.sexo));
      // congela o visual de filhos e netos que já existiam (saves antigos)
      V.pessoas.forEach((p) => { if (!p.av && (p.tipo === 'filho' || p.tipo === 'neto')) p.av = visualDe(p); });
    },
    nascer() {
      const o = pend || {};
      const diaria = !!(globalThis.VIDADODIA && VIDADODIA.comecando && VIDADODIA.comecando());
      V.avatar = !diaria && o.avatar && typeof o.avatar === 'object' ? normal(o.avatar, gerar(vidaBase(), V.sexo)) : normal(gerar(vidaBase(), V.sexo));
      if (!diaria) {
        try { if (Array.isArray(o.tracos)) trocarTracos(o.tracos); } catch (e) { console.error('avatar.tracos', e); }
        try {
          if (o.sonho && globalThis.DESTINO && DESTINO.escolherSonho && DESTINO.SONHOS.some((s) => s.id === o.sonho && !s.so)) {
            const t = DESTINO.escolherSonho(o.sonho);
            if (t) add(`✨ Desde o berço, um sonho: ${DESTINO.SONHOS.find((s) => s.id === o.sonho).nome.toLowerCase()}.`, 'dim');
          }
        } catch (e) { console.error('avatar.sonho', e); }
      }
      vestirFamilia();
    },
    herdar(velho, f) {
      // o herdeiro já tinha o visual de filho (mistura dos pais)
      const base = f && f.av ? f.av : f ? (() => { const vv = V; V = velho; try { return visualDe(f); } finally { V = vv; } })() : null;
      V.avatar = normal(base, gerar(vidaBase(), V.sexo));
      const eu = V.avatar;
      V.pessoas.forEach((p) => {
        if (p.av) return;
        if (p.tipo === 'mae' || p.tipo === 'pai') {
          const orig = velho && velho.nome === p.nome && velho.sexo === p.sexo ? velho.avatar : null;
          p.av = orig ? normal(orig) : parente(eu, `${p.id}|${p.nome}`, p.sexo);
        }
      });
    },
  });

  globalThis.AVATAR = {
    svg, fase, mistura: (a, b, s) => mistura(a, b, s === undefined ? '' : s),
    de: (x) => ({ ...visualDe(x) }),
    opcoes,
    gerar: (sem, sexo) => normal(gerar(semente('g:' + sem), sexo)),   // visual próprio a partir de uma semente (ex.: filho adotado)
    aleatorio: (sexo) => normal(gerar(Math.random, sexo || (V && V.sexo) || (Math.random() < 0.5 ? 'M' : 'F'))),
    definir(a) { if (!V) return null; V.avatar = normal(a, visualDaVida()); return { ...V.avatar }; },
  };
})();
