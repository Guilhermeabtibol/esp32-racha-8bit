// =====================================================================
//  Módulo: temporeal (G12 · o tempo não para)
//  Opcional e DESLIGADO por padrão (Ajustes). Ligado, a cada X horas
//  reais a vida avança 1 ano quando o app é aberto (no máximo 5 anos por
//  abertura; o excesso se perde). Os anos passam sem abrir modais no
//  meio: as decisões que surgirem ficam na fila e aparecem depois, junto
//  com o resumo "enquanto você esteve fora" (presente.js chama aoAbrir()).
//  Não anda na Vida do Dia. Relógio voltando para trás: só reinicia a contagem.
//
//  Conquista "⏳ O tempo não para": chegar aos 80 anos sem nunca ter
//  ficado com patrimônio negativo depois dos 18, numa vida em que pelo
//  menos 1 ano passou pelo tempo real.
//
//  Estado: S.temporeal = { on: false, horas: 8, ultimo: ms, total: anos já avançados }
//          V.tempoReal = { anos: anos desta vida avançados pelo relógio, faliu: bool }
//
//  API globalThis.TEMPOREAL:
//    agora: null | () => Date     (testes)
//    estado() → { on, horas, proximoEm: ms|null, total }
//    ligar(bool) · definirHoras(h)  (OPCOES_HORAS = [1, 4, 8, 12, 24])
//    pendentes() → anos que andariam agora (0..5)
//    aoAbrir() → { anos, de, ate, texto } | null   (avança; usado pelo resumo)
//    avancar(n) → anos que andaram (sem modais no meio)
//    renderSecao() (Ajustes)
// =====================================================================
'use strict';
(function () {
  const MAX_POR_ABERTURA = 5;
  const OPCOES_HORAS = [1, 4, 8, 12, 24];
  const agora = () => +(globalThis.TEMPOREAL && typeof TEMPOREAL.agora === 'function' ? TEMPOREAL.agora() : new Date());

  function est() {
    if (!S.temporeal || typeof S.temporeal !== 'object') S.temporeal = {};
    const t = S.temporeal;
    t.on = t.on === true;
    if (!OPCOES_HORAS.includes(t.horas)) t.horas = 8;
    if (typeof t.ultimo !== 'number' || !isFinite(t.ultimo)) t.ultimo = agora();
    if (!(t.total >= 0)) t.total = 0;
    return t;
  }
  const podeAndar = () => !!(V && !V.morto && !V.diaria);
  const passo = () => est().horas * 36e5;

  function pendentes() {
    const t = est();
    if (!t.on || !podeAndar()) return 0;
    const dt = agora() - t.ultimo;
    return dt > 0 ? Math.min(MAX_POR_ABERTURA, Math.floor(dt / passo())) : 0;
  }

  // Avança n anos seguidos. modal()/fimDoAno() chamam proximoModal(): enquanto
  // andamos, ele só guarda na fila; no fim devolvemos o original e a fila segue normal.
  function avancar(n) {
    if (!podeAndar() || modalAberto) return 0;
    const orig = proximoModal;
    let foram = 0;
    proximoModal = function () { modalAberto = false; };
    try {
      for (let i = 0; i < n; i++) {
        if (!V || V.morto) break;
        const idade = V.idade;
        modalAberto = false;
        envelhecer();
        if (!V || V.idade === idade) break;   // algo impediu o ano de passar
        foram++;
        V.tempoReal = Object.assign({ anos: 0, faliu: false }, V.tempoReal || {});
        V.tempoReal.anos++;
        // não acumula pausas do DESTINO: o resumo é a pausa
        if (globalThis.DESTINO && DESTINO.pedirPausa) DESTINO.pedirPausa();
      }
    } finally {
      proximoModal = orig;
      modalAberto = false;
    }
    if (V && V.morto) tab = 'morte';
    if (typeof save === 'function') save();
    return foram;
  }

  function aoAbrir() {
    const t = est(), a = agora();
    if (a < t.ultimo - 36e5) { t.ultimo = a; return null; }   // relógio voltou: recomeça a contar
    if (!t.on || !podeAndar()) { t.ultimo = a; return null; }  // desligado, sem vida ou Vida do Dia: não acumula
    const n = pendentes();
    if (!n || modalAberto) return null;   // com modal aberto, espera a próxima abertura (não gasta as horas)
    const de = V.idade, din0 = V.dinheiro;
    // os anos "consumidos"; o que passar de 5 se perde, o resto da hora fica para a próxima
    t.ultimo = a - ((a - t.ultimo) % passo());
    const foram = avancar(n);
    t.total += foram;
    if (!foram) return null;
    const dd = V.dinheiro - din0;
    const texto = `O tempo não parou: ${foram === 1 ? 'passou 1 ano' : `passaram ${foram} anos`} (${de} → ${V.idade} anos)` +
      (V.morto ? '. Sua vida chegou ao fim enquanto você esteve fora.' : `, e o saldo ${dd >= 0 ? 'subiu' : 'caiu'} ${fmtCurto(Math.abs(dd))}.`);
    if (V && !V.morto) add(`⏳ ${texto}`, 'dim');
    return { anos: foram, de, ate: V.idade, texto, morto: !!V.morto };
  }

  function ligar(on) {
    const t = est();
    t.on = !!on; t.ultimo = agora();
    if (typeof save === 'function') save();
    return t.on;
  }
  function definirHoras(h) {
    const t = est();
    if (!OPCOES_HORAS.includes(+h)) return false;
    t.horas = +h;
    if (typeof save === 'function') save();
    return true;
  }
  function estado() {
    const t = est();
    return { on: t.on, horas: t.horas, total: t.total, proximoEm: t.on ? t.ultimo + passo() : null };
  }

  // =====================================================================
  //  INTERFACE (HTML isolado: troque estas funções no redesenho)
  // =====================================================================
  function renderSecao() {
    const e = estado();
    const prox = e.on && podeAndar() ? Math.max(0, Math.round((e.proximoEm - agora()) / 36e5 * 10) / 10) : null;
    return `<section class="ov-card ovl2-card ovl2-anexo tr-card"><h3 class="ovl2-t">⏳ O tempo não para</h3>
      <p class="mini">Ligado, a sua vida envelhece 1 ano a cada tantas horas reais, quando você abre o app (até ${MAX_POR_ABERTURA} anos por vez). As decisões esperam você voltar. Não vale na Vida do Dia.</p>
      <div class="seg">${[[false, 'Desligado'], [true, 'Ligado']].map(([v, n]) => `<button data-tr-on="${v ? 1 : 0}" class="${e.on === v ? 'sel' : ''}" aria-pressed="${e.on === v}">${e.on === v ? '✓ ' : ''}${n}</button>`).join('')}</div>
      ${e.on ? `<p class="mini">1 ano a cada:</p><div class="seg">${OPCOES_HORAS.map((h) => `<button data-tr-h="${h}" class="${e.horas === h ? 'sel' : ''}" aria-pressed="${e.horas === h}">${e.horas === h ? '✓ ' : ''}${h}h</button>`).join('')}</div>
        ${prox !== null ? `<p class="mini">Próximo ano em ~${String(prox).replace('.', ',')}h.</p>` : ''}` : ''}
      ${e.total ? `<p class="mini">O relógio já fez ${e.total} anos passarem.</p>` : ''}
    </section>`;
  }

  // conquista
  if (typeof CONQUISTAS !== 'undefined') CONQUISTAS.push({ id: 'tr_80', icone: '⏳', nome: 'O tempo não para', desc: 'Chegar aos 80 sem falir, com o tempo real ligado',
    teste: (v) => v.idade >= 80 && !!v.tempoReal && v.tempoReal.anos > 0 && !v.tempoReal.faliu });

  globalThis.TEMPOREAL = { agora: null, estado, ligar, definirHoras, pendentes, aoAbrir, avancar, renderSecao, OPCOES_HORAS, MAX_POR_ABERTURA };

  MODULOS.push({
    id: 'temporeal',
    init() { est(); },
    // falência: patrimônio negativo num fim de ano depois dos 18
    ano() {
      if (!V || V.idade < 18) return;
      if ((typeof patrimonio === 'function' ? patrimonio() : V.dinheiro) < 0) V.tempoReal = Object.assign({ anos: 0 }, V.tempoReal || {}, { faliu: true });
    },
    nascer() { V.tempoReal = { anos: 0, faliu: false }; est().ultimo = agora(); },
    herdar() { V.tempoReal = { anos: 0, faliu: false }; },
    secao(aba) { return aba === 'ajustes' && V ? renderSecao() : ''; },
    ligar() {
      $$('[data-tr-on]').forEach((b) => (b.onclick = () => { ligar(b.dataset.trOn === '1'); toast(est().on ? '⏳ O tempo não para: ligado.' : 'O tempo volta a andar só quando você toca.'); render(); }));
      $$('[data-tr-h]').forEach((b) => (b.onclick = () => { definirHoras(+b.dataset.trH); est().ultimo = agora(); render(); }));
    },
  });
})();
