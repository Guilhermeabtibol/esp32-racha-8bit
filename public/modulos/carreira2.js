// =====================================================================
//  Módulo: carreira2 (fase 5 · G2 e G13)
//  G2 · Da carreira a CEO: os cargos de diretoria e presidência do setor
//    privado (CARGOS_TOPO em data.js) pedem anos de casa, desempenho,
//    pós/MBA (V.edu.posFeitas), idioma (V.local.idiomas) e inteligência.
//    Os cargos C-level (c: true) são vaga única: mesmo com tudo em dia,
//    o conselho só escolhe você de vez em quando (chanceC).
//    Embrulha anoTrabalho() no init: se falta requisito, a promoção do
//    app.js não acontece neste ano (o contador de anos no cargo segue).
//  G13 · Demissão na crise: quem perde o emprego num ano de crise
//    (CRISES.emCrise() / MUNDO) ganha, por ~12 meses (até o fim do ano
//    seguinte), vagas da mesma área oferecendo o cargo de antes.
//    Embrulha nivelEntrada(emp) do app.js. Nos anos de crise há também
//    cortes no setor privado (poucos: ~6% ao ano, fora diretoria).
//  Estado (preguiçoso): V.car2 = { demissao: { id, nivel, cargo, area, ano, ate } | null,
//    cHist: [{ ano, idade, id, cargo }] , cortes: n }.
//
//  API (globalThis.CARREIRA2):
//    proximoCargo() → null (sem emprego) | { topo: true, cargo: atual } |
//      { cargo, salario, nivel, cLevel, itens: [{ id, nome, ok, atual, alvo }],
//        faltam: ['texto', ...], pct: 0..100, pronto: bool, chance: 0..1 (estimativa/ano), publico }
//    requisitos(empId, nivel) → objeto de CARGOS_TOPO ou null
//    demissaoCrise() → null | { cargo, id, ate, anosRestantes, texto }
//    cLevel() → [{ ano, idade, id, cargo }] (cargos C-level já ocupados nesta vida)
// =====================================================================
'use strict';
(function () {
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const temT = (id) => !!(globalThis.temTraco && temTraco(id));
  const C = () => {
    if (!V) return null;
    if (!V.car2 || typeof V.car2 !== 'object') V.car2 = { demissao: null, cHist: [], cortes: 0 };
    if (!Array.isArray(V.car2.cHist)) V.car2.cHist = [];
    return V.car2;
  };
  const TOPO = () => (typeof CARGOS_TOPO !== 'undefined' ? CARGOS_TOPO : {});
  const reqDe = (id, nivel) => { const t = TOPO()[id]; return (t && t[nivel]) || null; };
  const ehPublico = (emp) => !!emp && (typeof CONCURSOS !== 'undefined' && CONCURSOS.includes(emp));
  const IDIOMA_NOME = { en: 'inglês', es: 'espanhol', de: 'alemão', ja: 'japonês', fr: 'francês' };
  const melhorIdioma = () => {
    const id = (V.local && V.local.idiomas) || {};
    let k = null, v = 0;
    for (const x in id) if ((id[x] || 0) > v) { v = id[x]; k = x; }
    return { id: k, v };
  };
  const posNome = (id) => { const x = typeof posPorId === 'function' ? posPorId(id) : null; return x ? x.nome : id; };
  const anosCasa = (t) => Math.max(t.anos || 0, (V.exp && V.exp[t.id] && V.exp[t.id].anos) || 0);
  const areaDe = (id) => (typeof AREAS_EMP !== 'undefined' && AREAS_EMP[id] ? AREAS_EMP[id] : []);

  // ---------- G2: checklist de requisitos de um cargo do topo
  function itensReq(t, req) {
    const it = [];
    if (!req) return it;
    if (req.anos) it.push({ id: 'anos', nome: `${req.anos} anos de casa`, atual: anosCasa(t), alvo: req.anos });
    if (req.desemp) it.push({ id: 'desemp', nome: `desempenho ${req.desemp}+`, atual: t.desemp || 0, alvo: req.desemp });
    if (req.pos) {
      const feitas = (V.edu && V.edu.posFeitas) || [];
      if (Array.isArray(req.pos)) req.pos.forEach((p) => it.push({ id: 'pos_' + p, nome: posNome(p), atual: feitas.includes(p) ? 1 : 0, alvo: 1 }));
      else it.push({ id: 'pos', nome: req.pos === 1 ? 'uma pós-graduação' : `${req.pos} pós-graduações`, atual: feitas.length, alvo: req.pos });
    }
    if (req.idioma) { const m = melhorIdioma(); it.push({ id: 'idioma', nome: `idioma estrangeiro ${req.idioma}%${m.id ? ` (seu ${IDIOMA_NOME[m.id] || m.id}: ${m.v}%)` : ''}`, atual: m.v, alvo: req.idioma }); }
    if (req.intel) it.push({ id: 'intel', nome: `inteligência ${req.intel}+`, atual: V.st.intel, alvo: req.intel });
    it.forEach((x) => (x.ok = x.atual >= x.alvo));
    return it;
  }
  // chance por ano de o conselho escolher você para a vaga C-level (já com tudo em dia).
  // Vaga única e disputada: mesmo quem faz tudo certo espera anos (meta: 3 a 10% de quem fica
  // 30 anos numa carreira privada se esforçando chega a CEO).
  function chanceC(t, req) {
    const af = typeof afinidade === 'function' ? afinidade() : 50;
    const bp = typeof bonusPos === 'function' ? bonusPos() : 0;
    const x = 0.001 + ((t.desemp || 0) - (req.desemp || 70)) / 8000 + (af - 50) / 12000 + bp / 80 + (V.st.intel - 60) / 12000
      + (typeof sorte === 'function' ? sorte() / 20 : 0) + (temT('ambicioso') ? 0.003 : 0) + (temT('carismatico') ? 0.003 : 0) - (temT('preguicoso') ? 0.005 : 0);
    return Math.max(0.001, Math.min(0.006, x));
  }

  function proximoCargo() {
    if (!V || !V.trab) return null;
    const t = V.trab, emp = empregoPorId(t.id);
    if (!emp || !emp.cargos) return null;
    if (t.nivel >= emp.cargos.length - 1) return { topo: true, cargo: t.cargo, nivel: t.nivel, faltam: [], itens: [], pct: 100, pronto: false, chance: 0, cLevel: !!(reqDe(t.id, t.nivel) || {}).c };
    const [cargo, salario] = emp.cargos[t.nivel + 1];
    const itens = [];
    if (t.publico) {
      itens.push({ id: 'anosCargo', nome: '5 anos no cargo (plano de carreira)', atual: t.anosCargo || 0, alvo: 5 });
    } else {
      const af = typeof afinidade === 'function' ? afinidade() : 50;
      const lim = Math.round(70 - (af - 50) / 5);
      itens.push({ id: 'anosCargo', nome: '2 anos no cargo atual', atual: t.anosCargo || 0, alvo: 2 });
      const req = reqDe(t.id, t.nivel + 1);
      const extra = itensReq(t, req);
      const dm = Math.max(lim, req && req.desemp ? req.desemp : 0);
      itens.push({ id: 'desemp', nome: `desempenho ${dm}+${af !== 50 ? ' (pesa a afinidade com o chefe)' : ''}`, atual: t.desemp || 0, alvo: dm });
      extra.filter((x) => x.id !== 'desemp').forEach((x) => itens.push(x));
    }
    itens.forEach((x) => (x.ok = x.atual >= x.alvo));
    const pct = Math.round(itens.reduce((s, x) => s + Math.min(1, x.alvo ? Math.max(0, x.atual) / x.alvo : 1), 0) / itens.length * 100);
    const pronto = itens.every((x) => x.ok);
    const req = t.publico ? null : reqDe(t.id, t.nivel + 1);
    let chance = 0;
    if (pronto) {
      if (t.publico) chance = 0.9;
      else {
        const af = typeof afinidade === 'function' ? afinidade() : 50;
        chance = Math.min(0.95, 0.4 + (af - 50) / 150 + (typeof bonusPos === 'function' ? bonusPos() : 0));
        if (req && req.c) chance *= chanceC(t, req);
      }
    }
    return { cargo, salario, nivel: t.nivel + 1, cLevel: !!(req && req.c), publico: !!t.publico, itens,
      faltam: itens.filter((x) => !x.ok).map((x) => x.nome), pct, pronto, chance: Math.round(chance * 100) / 100, topo: false };
  }

  // ---------- G13: crise e demissão
  function crise() {
    try {
      if (globalThis.CRISES && CRISES.emCrise) { const c = CRISES.emCrise(); if (c && c.tipo !== 'dragao') return c.nome || 'a crise'; }
      if (globalThis.MUNDO && MUNDO.ano) { const a = MUNDO.ano(anoAtual()); if (a && a.crise) return a.crise.nome || 'a crise'; }
    } catch (_) { /* sem mundo */ }
    return V.mercado && V.mercado.humor <= -0.15 ? 'a crise' : null;
  }
  function demissaoAtiva() {
    const c = C(), d = c && c.demissao;
    if (!d) return null;
    if (anoAtual() > d.ate) { c.demissao = null; return null; }
    return d;
  }
  const mesmaArea = (emp, d) => {
    if (emp.id === d.id) return true;
    const a = areaDe(emp.id);
    return !!(a.length && d.area && a[0] === d.area);
  };

  let trab0 = null;   // emprego no começo do ano (para saber se foi perdido durante o ano)
  function anoCarreira() {
    const c = C();
    if (!c) return;
    const t = V.trab;
    // cortes da crise no setor privado (diretoria e presidência ficam de fora)
    const cr = crise();
    if (cr && t && !t.publico && t.id !== 'aprendiz' && !(reqDe(t.id, t.nivel) || {}).c && V.idade < 70 && P(0.06)) {
      add(`📉 Com ${cr}, a empresa cortou metade do time e você foi ${g('dispensado', 'dispensada')} do cargo de ${t.cargo}.`, 'bad');
      mod({ feliz: -8 });
      c.cortes = (c.cortes || 0) + 1;
      V.trab = null;
    }
    // perdeu o emprego neste ano, num ano de crise: as vagas da área oferecem o cargo de antes
    if (trab0 && !V.trab && !V.aposentado && !V.morto && cr && V.idade < 70) {
      const emp = empregoPorId(trab0.id);
      if (emp && !ehPublico(emp) && trab0.nivel > 0) {
        c.demissao = { id: trab0.id, nivel: trab0.nivel, cargo: trab0.cargo, area: areaDe(trab0.id)[0] || null, ano: anoAtual(), ate: anoAtual() + 1 };
        add(`📬 O mercado sabe que foi ${cr}, não você: até o fim do ano que vem, vagas da sua área oferecem o cargo de ${trab0.cargo}.`, 'dim');
      }
    }
    if (V.trab) c.demissao = null;
    const t2 = V.trab;
    if (t2 && !t2.publico && (reqDe(t2.id, t2.nivel) || {}).c && !c.cHist.some((h) => h.id === t2.id && h.cargo === t2.cargo)) c.cHist.push({ ano: anoAtual(), idade: V.idade, id: t2.id, cargo: t2.cargo });
    trab0 = null;
  }

  MODULOS.push({
    id: 'carreira2',
    init() {
      // G2: segura a promoção do app.js quando falta requisito do cargo do topo
      const t0 = anoTrabalho;
      anoTrabalho = function () {
        const t = V && V.trab;
        trab0 = t ? { id: t.id, nivel: t.nivel || 0, cargo: t.cargo, publico: !!t.publico } : null;
        let bloq = false, salvo = 0, req = null;
        const nivel0 = t ? t.nivel : 0;
        try {
          if (t && !t.publico) {
            const emp = empregoPorId(t.id);
            req = emp && t.nivel < emp.cargos.length - 1 ? reqDe(t.id, t.nivel + 1) : null;
            if (req) {
              const falta = itensReq(t, req).some((x) => !x.ok);
              // C-level: com tudo em dia, a vaga só abre para você de vez em quando (só sorteia se a regra do app deixaria)
              if (falta || (req.c && (t.anosCargo || 0) >= 1 && !P(chanceC(t, req))) || (req.c && (t.anosCargo || 0) < 1)) bloq = true;
              if (bloq) { salvo = t.anosCargo || 0; t.anosCargo = -1000; }
            }
          }
        } catch (e) { console.error('carreira2', e); bloq = false; }
        try { return t0.apply(this, arguments); } finally {
          if (bloq && t) t.anosCargo = salvo + 1;
          try {
            if (!bloq && t && V.trab === t && t.nivel > nivel0 && req && req.c) {
              const c = C();
              c.cHist.push({ ano: anoAtual(), idade: V.idade, id: t.id, cargo: t.cargo });
              const emp = empregoPorId(t.id);
              add(`🏛️ O conselho de ${emp ? emp.nome.toLowerCase() : 'administração'} votou: você é ${g('o novo', 'a nova')} ${t.cargo}.`, 'big');
              reg({ icone: t.cargo === 'CEO' ? '👔' : '🏛️', texto: t.cargo === 'CEO' ? `Chegou à presidência: ${g('CEO', 'CEO')} aos ${V.idade} anos.` : `Chegou à diretoria executiva como ${t.cargo}.`, peso: t.cargo === 'CEO' ? 5 : 4, tipo: 'topo' });
            }
          } catch (e) { console.error('carreira2', e); }
        }
      };
      // G2 + G13: cargo de entrada numa vaga
      const n0 = nivelEntrada;
      nivelEntrada = function (emp) {
        const r = n0.apply(this, arguments);
        try {
          if (!V || !emp || !emp.cargos || ehPublico(emp)) return r;
          const d = demissaoAtiva();
          if (d && mesmaArea(emp, d)) {
            const n = Math.min(d.nivel, emp.cargos.length - 1);
            if (n > r.nivel) { r.nivel = n; r.motivo = 'a crise cortou o seu cargo, não a sua experiência'; }
            return r;
          }
          // ninguém entra de fora direto num cargo C-level (a não ser quem já ocupou esse cargo aqui)
          const ja = V.exp && V.exp[emp.id];
          while (r.nivel > 0 && (reqDe(emp.id, r.nivel) || {}).c && !(ja && ja.nivel >= r.nivel)) r.nivel--;
          if (!r.nivel) r.motivo = '';
        } catch (e) { console.error('carreira2', e); }
        return r;
      };
    },
    migrar() { if (V) C(); },
    nascer() { V.car2 = { demissao: null, cHist: [], cortes: 0 }; },
    herdar() { V.car2 = { demissao: null, cHist: [], cortes: 0 }; },
    ano() { if (!V || V.morto) return; try { anoCarreira(); } catch (e) { console.error('carreira2', e); } },
  });

  globalThis.CARREIRA2 = {
    proximoCargo,
    requisitos: (id, nivel) => { const r = reqDe(id, nivel); return r ? { ...r } : null; },
    demissaoCrise() {
      if (!V) return null;
      const d = demissaoAtiva();
      if (!d) return null;
      const rest = d.ate - anoAtual() + 1;
      return { id: d.id, cargo: d.cargo, ate: d.ate, anosRestantes: rest, texto: `Vagas da área oferecem ${d.cargo} até ${d.ate}` };
    },
    cLevel: () => (V && V.car2 ? V.car2.cHist.map((x) => ({ ...x })) : []),
  };
})();
