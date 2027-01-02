// =====================================================================
//  Módulo: Seguros (R5)
//  Cinco seguros com prêmio anual (categoria 'seguros' no balanço):
//   🩺 saúde (cobre 90% de médico e internação; prêmio sobe com a idade),
//   🚗 auto (batida, carro quebrado, roubo; franquia de R$ 1.500),
//   🏠 residencial (enchente, incêndio; franquia de R$ 500),
//   📱 celular e cartão (assalto, tela trincada, cartão clonado),
//   🕊️ vida (capital pago na morte, para os herdeiros).
//  Como a cobertura funciona: os eventos marcados (COBRE) têm o run() e as
//  opções embrulhados; enquanto rodam, o din() negativo é reduzido pelo
//  seguro (menos a franquia) e o texto ganha "🛡️ O seguro cobriu R$ X".
//  Eventos existentes que respeitam seguro: enchente, assalto, soc_assalto,
//  soc_cartao, tela, quebrou, batida e a ida ao médico (Fazer). Eventos
//  novos: internacao, roubo_carro, incendio.
//  Ofertas: no máximo uma por ano (e só quando o ano está livre), quando faz
//  sentido (primeiro carro, casa própria, 30 anos, filhos).
//  Estado em V.seguros = { ativos:{id:{desde, capital?}}, ofertas:{}, cobriu, sinistros, pagos:{ano:{id:v}} }.
//
//  API (globalThis.SEGUROS):
//    lista()          → [{ id, ic, nome, premio, ativo, cobre, pode, motivo }]
//    contratar(id)    → texto    ·  cancelar(id) → texto
//    ativo(id)        → bool     ·  estado() → { cobriu, sinistros, premioAno, ativos:[ids] }
//    pagoSaude(ano)   → prêmio de saúde pago no ano (o Leão deduz)
//    capitalVida()    → capital do seguro de vida ativo (0 se não tiver)
//  Seguro de vida na morte: com testamento.js, vira V.testamento.seguro (vai direto aos filhos);
//  sem ele, o capital entra no dinheiro do espólio.
// =====================================================================
'use strict';
(function () {
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const com = (c, fn) => (globalThis.BALANCO && BALANCO.com ? BALANCO.com(c, fn) : fn());
  const decisao = (m) => !!m && (m.opcoes || []).filter((o) => !o.off).length >= 2;
  const cota = () => { const c = globalThis.__bbCota || (globalThis.__bbCota = {}); if (c.idade !== V.idade || c.v !== V) { c.idade = V.idade; c.v = V; c.n = 0; } return c; };
  const livre = () => !fila.some(decisao) && cota().n === 0;

  const valorVeiculos = () => (typeof veiculos === 'function' ? veiculos().reduce((s, b) => s + valorBem(b), 0) : 0);
  const valorImoveis = () => (typeof imoveis === 'function' ? imoveis().reduce((s, b) => s + (b.valor || 0), 0) : 0);
  const rendaAno = () => (V.trab ? V.trab.salario : 0) + (V.pensao || 0);
  const taxaVida = (i) => 0.0015 * Math.exp((i - 30) / 14);

  const TIPOS = {
    saude: { ic: '🩺', nome: 'Plano de saúde', cobre: 'Médico e internações (90%)', cob: 0.9, franquia: 0,
      premio: () => Math.round((2400 + Math.pow(Math.max(0, V.idade - 25), 1.6) * 20) / 10) * 10,
      pode: () => (V.idade < 18 ? 'só a partir dos 18' : '') },
    auto: { ic: '🚗', nome: 'Seguro do carro', cobre: 'Batida, conserto e roubo (franquia R$ 1.500)', cob: 1, franquia: 1500,
      premio: () => Math.max(900, Math.round(valorVeiculos() * 0.035 / 10) * 10),
      pode: () => (!valorVeiculos() ? 'você não tem veículo' : '') },
    residencial: { ic: '🏠', nome: 'Seguro residencial', cobre: 'Enchente e incêndio (franquia R$ 500)', cob: 1, franquia: 500,
      premio: () => Math.max(400, Math.round(valorImoveis() * 0.002 / 10) * 10),
      pode: () => (V.moraComPais && !valorImoveis() ? 'você ainda mora com seus pais' : '') },
    celular: { ic: '📱', nome: 'Celular e cartão', cobre: 'Assalto, tela trincada e cartão clonado (franquia R$ 150)', cob: 1, franquia: 150,
      premio: () => 480,
      pode: () => (V.idade < 18 ? 'só a partir dos 18' : '') },
    vida: { ic: '🕊️', nome: 'Seguro de vida', cobre: 'Paga o capital aos herdeiros', cob: 0, franquia: 0,
      capital: () => Math.max(200000, Math.min(3000000, Math.round(rendaAno() * 10 / 10000) * 10000)),
      premio: (cap) => Math.round(((cap || TIPOS.vida.capital()) * taxaVida(V.idade)) / 10) * 10,
      pode: () => (V.idade < 18 ? 'só a partir dos 18' : V.idade > 70 ? 'nenhuma seguradora aceita depois dos 70' : '') },
  };
  // eventos existentes (e os novos deste módulo) que respeitam seguro
  const COBRE = { enchente: 'residencial', incendio: 'residencial', assalto: 'celular', soc_assalto: 'celular', soc_cartao: 'celular', tela: 'celular',
    quebrou: 'auto', batida: 'auto', internacao: 'saude' };

  const novo = () => ({ ativos: {}, ofertas: {}, cobriu: 0, sinistros: 0, pagos: {} });
  function Sg() {
    if (!V) return null;
    if (!V.seguros || typeof V.seguros !== 'object') V.seguros = novo();
    const s = V.seguros;
    if (!s.ativos || typeof s.ativos !== 'object') s.ativos = {};
    if (!s.ofertas || typeof s.ofertas !== 'object') s.ofertas = {};
    if (!s.pagos || typeof s.pagos !== 'object') s.pagos = {};
    return s;
  }
  const ativo = (id) => !!(V && Sg().ativos[id]);
  const premioDe = (id) => { const t = TIPOS[id], a = Sg().ativos[id]; return id === 'vida' ? t.premio(a && a.capital) : t.premio(); };

  // =====================================================================
  //  COBERTURA (embrulha din durante os eventos marcados)
  // =====================================================================
  const pilha = [];
  function cobrir(tipo, fn) {
    if (!ativo(tipo)) return fn();
    const ctx = { tipo, coberto: 0, franq: TIPOS[tipo].franquia };
    pilha.push(ctx);
    let r;
    try { r = fn(); } finally { pilha.pop(); }
    if (ctx.coberto > 0) {
      const s = Sg();
      s.cobriu += ctx.coberto; s.sinistros++;
      const txt = ` 🛡️ O seguro cobriu ${fmt(ctx.coberto)}.`;
      if (typeof r === 'string') r += txt;
      else if (!r) add(txt.trim(), 'good');
      if (ctx.coberto >= 20000) reg({ icone: '🛡️', texto: `O seguro salvou ${fmt(ctx.coberto)} num dia ruim.`, peso: 1, tipo: 'seguro' });
    }
    return r;
  }
  function descontar(x) {
    const c = pilha[pilha.length - 1];
    if (!c || !(x < 0) || !V) return x;
    const perda = -x;
    let cob = Math.round(perda * TIPOS[c.tipo].cob);
    const f = Math.min(c.franq, cob);
    cob -= f; c.franq -= f;
    if (cob <= 0) return x;
    c.coberto += cob;
    return x + cob;
  }
  // as opções de um modal de evento também ficam cobertas
  function adaptar(r, tipo, id) {
    if (!r || typeof r !== 'object' || !Array.isArray(r.opcoes)) return r;
    r.opcoes = r.opcoes.map((o) => {
      if (!o || typeof o.f !== 'function') return o;
      // batida sem seguro: "Acionar o seguro" vira pagar a oficina inteira
      if (id === 'batida' && /seguro/i.test(o.t) && !ativo('auto')) {
        return { ...o, t: 'Pagar a oficina (sem seguro)', f: () => { const x = R(25, 60) * 100; din(-x); return `Sem seguro, a oficina cobrou tudo: ${fmt(x)}.`; } };
      }
      const f0 = o.f;
      return { ...o, f: (...a) => cobrir(tipo, () => f0(...a)) };
    });
    return r;
  }
  function embrulharEventos() {
    if (typeof EVENTOS === 'undefined') return;
    for (const e of EVENTOS) {
      const tipo = COBRE[e.id];
      if (!tipo || e.__seg) continue;
      const orig = e.run;
      e.__esc = /opcoes\s*:/.test(String(orig));   // app.js lê o texto do run para saber se o evento tem escolha
      e.__seg = tipo;
      e.run = function (...a) { return cobrir(tipo, () => adaptar(orig.apply(this, a), tipo, e.id)); };
    }
  }

  // eventos novos que dependem de seguro
  EVENTOS.push(
    { id: 'internacao', min: 25, max: 110, p: 0.035, cond: () => V.doencas.length > 0 || V.idade >= 55,
      run: () => {
        const x = Math.round(R(8, 45) * 1000 * (1 + Math.max(0, V.idade - 50) / 40) / 1000) * 1000;
        const plano = ativo('saude');
        return { titulo: '🏥 Internação', texto: `Uma dor forte de madrugada e, quando viu, você estava no pronto-socorro. O médico quer internar por uns dias. No hospital particular a conta fica em ${fmt(x)}${plano ? ', mas você tem plano de saúde' : ''}.`,
          opcoes: [
            { t: plano ? `🩺 Usar o plano de saúde` : `🏥 Hospital particular (${fmtCurto(x)})`, off: !plano && V.dinheiro < x, f: () => { din(-x); mod({ saude: R(4, 10) }); return plano ? 'Quarto individual, comida razoável e alta em quatro dias.' : `Você pagou ${fmt(x)} e saiu de lá inteiro(a). O cartão nem tanto.`; } },
            { t: '🚑 Fila do hospital público', f: () => { if (P(0.55)) { mod({ saude: R(1, 5) }); return 'Demorou, mas a equipe do hospital público foi impecável.'; } mod({ saude: -R(5, 12), feliz: -4 }); return 'Dois dias numa maca no corredor. Você saiu, mas ainda sente os efeitos.'; } },
          ] };
      } },
    { id: 'roubo_carro', min: 18, max: 90, p: 0.012, cond: () => veiculos().length > 0,
      run: () => {
        const c = pick(veiculos()), val = valorBem(c);
        V.bens = V.bens.filter((b) => b !== c);
        mod({ feliz: -8 });
        if (ativo('auto')) { const ind = Math.round(val * 0.95); com('seguros', () => din(ind)); Sg().cobriu += ind; Sg().sinistros++; return `🚨 Roubaram seu ${c.nome} na porta de casa. 🛡️ O seguro pagou ${fmt(ind)} de indenização.`; }
        return `🚨 Roubaram seu ${c.nome} na porta de casa. Sem seguro, você perdeu ${fmt(val)}.`;
      } },
    { id: 'incendio', min: 18, max: 110, p: 0.005, cond: () => imoveis().length > 0,
      run: () => { const b = pick(imoveis()); const x = Math.round(b.valor * R(5, 18) / 100 / 100) * 100; din(-x); mod({ feliz: -8 }); return `🔥 Um curto-circuito começou um incêndio em ${b.nome.toLowerCase()}. A reforma custou ${fmt(x)}.`; } },
  );

  // =====================================================================
  //  CONTRATAR, PAGAR, OFERECER
  // =====================================================================
  function contratar(id) {
    const t = TIPOS[id];
    if (!V || !t) return 'Seguro desconhecido.';
    if (ativo(id)) return `Você já tem ${t.nome.toLowerCase()}.`;
    const m = t.pode();
    if (m) return `Não dá para contratar ${t.nome.toLowerCase()}: ${m}.`;
    const a = { desde: V.idade };
    if (id === 'vida') a.capital = t.capital();
    const premio = id === 'vida' ? t.premio(a.capital) : t.premio();
    if (V.dinheiro < premio) return `O primeiro ano custa ${fmt(premio)} e você não tem esse dinheiro livre.`;
    Sg().ativos[id] = a;
    pagar(id, premio);
    return `${t.ic} Você contratou ${t.nome.toLowerCase()} por ${fmt(premio)}/ano.${id === 'vida' ? ` Capital: ${fmt(a.capital)}.` : ''}`;
  }
  function cancelar(id) {
    const t = TIPOS[id];
    if (!V || !t || !ativo(id)) return 'Você não tem esse seguro.';
    delete Sg().ativos[id];
    return `Você cancelou ${t.nome.toLowerCase()}. A partir de agora, o prejuízo é todo seu.`;
  }
  function pagar(id, v) {
    com('seguros', () => din(-v));
    const s = Sg(), a = anoAtual();
    s.pagos[a] = s.pagos[a] || {};
    s.pagos[a][id] = (s.pagos[a][id] || 0) + v;
    for (const k of Object.keys(s.pagos)) if (+k < a - 3) delete s.pagos[k];
  }

  function anoSeguros() {
    if (!V || V.morto || V.idade < 18) return;
    const s = Sg();
    let total = 0;
    const cancelados = [];
    for (const id of Object.keys(s.ativos)) {
      const t = TIPOS[id];
      if (!t) { delete s.ativos[id]; continue; }
      if (s.ativos[id].desde === V.idade) continue;   // contratado neste ano: já pagou
      if (t.pode() && id !== 'vida') { delete s.ativos[id]; cancelados.push(t.nome.toLowerCase()); continue; }   // vendeu o carro, por exemplo
      const p = premioDe(id);
      if (V.dinheiro < p) { delete s.ativos[id]; cancelados.push(t.nome.toLowerCase()); continue; }
      pagar(id, p); total += p;
    }
    if (total) add(`🛡️ Seguros do ano: -${fmt(total)}`, 'money');
    if (cancelados.length) add(`🛡️ Cancelado: ${cancelados.join(', ')}.`, 'dim');
    oferecer();
  }

  function oferecer() {
    const s = Sg();
    if (!livre() || (globalThis.estaPreso && estaPreso())) return;
    const quer = (id) => !ativo(id) && !s.ofertas[id] && !TIPOS[id].pode();
    let id = null, texto = '';
    if (quer('auto') && valorVeiculos() >= 20000) { id = 'auto'; texto = `Um corretor liga: "Esse carro na rua sem seguro? Cobre batida, conserto e roubo, com franquia de R$ 1.500."`; }
    else if (quer('residencial') && valorImoveis() > 0 && P(0.5)) { id = 'residencial'; texto = 'O banco oferece seguro residencial: enchente e incêndio cobertos, com franquia de R$ 500.'; }
    else if (quer('saude') && V.idade >= 30 && P(0.35)) { id = 'saude'; texto = 'O RH mostra a tabela do plano de saúde. Ele cobre 90% de consultas e internações, e fica mais caro a cada década.'; }
    else if (quer('vida') && V.idade >= 28 && V.idade <= 60 && vivos('filho').length && rendaAno() > 0 && P(0.35)) { id = 'vida'; texto = `Com filhos em casa, o gerente do banco puxa o assunto: se você faltar, quem paga as contas? O seguro de vida paga ${fmt(TIPOS.vida.capital())} aos herdeiros.`; }
    if (!id) return;
    s.ofertas[id] = V.idade;
    const t = TIPOS[id], p = id === 'vida' ? t.premio(t.capital()) : t.premio();
    cota().n++;
    fila.push({ titulo: `${t.ic} ${t.nome}`, texto: `${texto} Custa ${fmt(p)} por ano.`,
      opcoes: [
        { t: `Contratar (${fmtCurto(p)}/ano)`, off: V.dinheiro < p, f: () => contratar(id) },
        { t: 'Agora não', f: () => 'Você guardou o folheto na gaveta. Tomara que não precise.' },
      ] });
  }

  // =====================================================================
  //  API E GANCHOS
  // =====================================================================
  globalThis.SEGUROS = {
    TIPOS,
    lista() {
      if (!V) return [];
      return Object.entries(TIPOS).map(([id, t]) => {
        const m = t.pode();
        let premio = 0;
        try { premio = premioDe(id); } catch (_) { premio = 0; }
        return { id, ic: t.ic, nome: t.nome, premio, ativo: ativo(id), cobre: t.cobre, pode: !m, motivo: m || '', capital: id === 'vida' ? (ativo(id) ? Sg().ativos.vida.capital : t.capital()) : undefined };
      });
    },
    contratar, cancelar, ativo,
    estado() {
      const s = Sg();
      if (!s) return null;
      const a = anoAtual(), pg = s.pagos[a] || {};
      return { cobriu: s.cobriu, sinistros: s.sinistros, premioAno: Object.values(pg).reduce((x, y) => x + y, 0), ativos: Object.keys(s.ativos) };
    },
    pagoSaude: (ano) => { const s = V && Sg(); return s && s.pagos[ano] ? s.pagos[ano].saude || 0 : 0; },
    capitalVida: () => (ativo('vida') ? Sg().ativos.vida.capital : 0),
  };

  MODULOS.push({
    id: 'seguros',
    init() {
      if (globalThis.BALANCO && BALANCO.CATS) BALANCO.CATS.seguros = { ic: '🛡️', nome: 'Seguros' };
      embrulharEventos();
      const od = din;
      din = function (x) { return od(descontar(x)); };
      // ida ao médico (aba Fazer): o plano de saúde cobre a consulta
      if (typeof fazerAtividade === 'function') {
        const fa = fazerAtividade;
        fazerAtividade = function (id) { return id === 'medico' ? cobrir('saude', () => fa.apply(this, arguments)) : fa.apply(this, arguments); };
      }
    },
    migrar() { if (V) Sg(); },
    nascer() { if (V) V.seguros = novo(); },
    herdar() { if (V) V.seguros = novo(); },
    ano() { try { anoSeguros(); } catch (e) { console.error('seguros', e); } },
    // seguro de vida: o capital entra no espólio (se o testamento não cuidar disso)
    morrer() {
      try {
        if (!ativo('vida')) return;
        const cap = Sg().ativos.vida.capital;
        // com o testamento (back-A), o capital vai direto aos filhos, fora do inventário
        const t = V.testamento;
        if (t && typeof t === 'object' && globalThis.TESTAMENTO) {
          if (!t.seguro) t.seguro = { capital: cap, premio: 0, deSeguros: true };
          add(`🕊️ O seguro de vida vai pagar ${fmt(t.seguro.capital)} direto aos herdeiros.`, 'money');
          return;
        }
        com('seguros', () => din(cap));
        add(`🕊️ O seguro de vida pagou ${fmt(cap)} à família.`, 'money');
      } catch (e) { console.error('seguros.morrer', e); }
    },
  });
})();
