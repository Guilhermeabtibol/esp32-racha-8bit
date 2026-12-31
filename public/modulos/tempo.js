// =====================================================================
//  Módulo: tempo (E1 · um botão só para o tempo)
//  Botão central da tabbar = +1 ano (continua com app.js).
//  ⏩ "Pular calmaria", colado ao botão central: ligado, avança 1 ano a
//  cada 0,6 s e para sozinho quando abre um modal, quando o DESTINO pede
//  pausa (momento, marco, década), quando a vida acaba, quando o jogador
//  troca de aba ou quando o app vai para segundo plano.
//  O auto-play antigo (▶ / 1x·2x·4x) não existe mais no HTML; o estado
//  AUTO de app.js é reaproveitado só para o render() parar este timer
//  ao trocar de aba.
//  E10 · também comprime anos calmos seguidos do diário numa linha só.
// =====================================================================
'use strict';
(function () {
  const PASSO_MS = 600;
  let timer = 0;
  let ligado = false;
  let explicou = false;

  const auto = () => (typeof AUTO !== 'undefined' ? AUTO : null);
  const destino = () => globalThis.DESTINO || null;
  function pedirPausa() {
    const d = destino();
    if (!d || typeof d.pedirPausa !== 'function') return false;
    try { return !!d.pedirPausa(); } catch (_) { return false; }
  }
  const podeAndar = () => !!V && !V.morto && !modalAberto && tab === 'vida' && !document.hidden;

  function desenhar() {
    const b = document.getElementById('pularBtn'), age = document.getElementById('ageBtn');
    if (b) {
      b.classList.toggle('on', ligado);
      b.setAttribute('aria-pressed', String(ligado));
      b.setAttribute('aria-label', ligado ? 'Pular calmaria ligado: toque para parar' : 'Pular calmaria: o tempo corre sozinho até algo acontecer');
      const t = b.querySelector('.pl-t'); if (t) t.textContent = ligado ? 'Parar' : 'Pular';
    }
    if (age) age.classList.toggle('correndo', ligado);
  }

  function parar(aviso) {
    const estava = ligado;
    ligado = false;
    clearInterval(timer); timer = 0;
    const a = auto();
    if (a) { a.on = false; a.t = 0; }
    desenhar();
    if (estava && aviso && typeof toast === 'function') toast(aviso);
  }

  function passo() {
    // se o render() de app.js já parou o AUTO (troca de aba), paramos também
    const a = auto();
    if (a && !a.on) return parar();
    if (!podeAndar()) return parar();
    envelhecer();
    if (!V || V.morto) return parar();
    if (modalAberto) return parar();
    if (pedirPausa()) return parar('⏸️ Algo marcante aconteceu. O tempo parou para você ver.');
  }

  function ligar() {
    if (!V || V.morto || modalAberto) return;
    if (tab !== 'vida') { tab = 'vida'; render(); }
    pedirPausa();                 // descarta um pedido antigo (de um ano jogado no toque)
    ligado = true;
    clearInterval(timer);
    timer = setInterval(passo, PASSO_MS);
    const a = auto();
    if (a) { a.on = true; a.t = timer; }   // render() chama autoPara() ao trocar de aba: limpa este timer
    desenhar();
    if (!explicou && typeof toast === 'function') {
      explicou = true;
      toast('⏩ Pulando a calmaria: o tempo corre até algo importante acontecer.');
    }
    passo();                      // o primeiro ano passa na hora: resposta imediata ao toque
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) parar(); });

  // ---------- E10 · ritmo: anos calmos seguidos viram uma linha no diário
  // "28–31 · anos tranquilos em Curitiba" (toque para abrir os anos).
  // Calmo = RITMO.anoCalmo(idade) (BACK 1), ou idade em V.calmos, ou ano sem
  // nenhuma linha no diário. O ano mais recente nunca é comprimido.
  // Pós-processa o #log que telaVida() (app.js) desenhou: não mexe no V.log.
  function anoCalmo(e, el) {
    if (!e || e.idade === 0) return false;
    if (el.classList.contains('vazio')) return true;
    const R = globalThis.RITMO;
    if (R && typeof R.anoCalmo === 'function') { try { if (R.anoCalmo(e.idade, e)) return true; } catch (_) { /* back com erro: ignora */ } }
    return !!(V && Array.isArray(V.calmos) && V.calmos.includes(e.idade));
  }
  function comprimirDiario() {
    const log = document.getElementById('log');
    if (!log || log.dataset.ritmo || !V || !Array.isArray(V.log)) return;
    log.dataset.ritmo = '1';
    const els = Array.from(log.children).filter((el) => el.classList.contains('ano'));
    if (els.length !== V.log.length) return;          // HTML diferente do esperado: não arrisca
    const cidadeDe = (e) => e.cidade || V.cidade || '';
    const grupos = [];
    let g = null;
    for (let i = 0; i < els.length - 1; i++) {         // o último (ano atual) fica de fora
      const e = V.log[i];
      const ok = anoCalmo(e, els[i]);
      const seguido = g && e.idade > g.ate && cidadeDe(e) === g.cidade;   // anos sem entrada no log também são calmos
      if (ok && seguido) { g.ate = e.idade; g.anoAte = e.ano; g.els.push(els[i]); continue; }
      if (g && g.els.length >= 2) grupos.push(g);
      g = ok ? { de: e.idade, ate: e.idade, anoDe: e.ano, anoAte: e.ano, cidade: cidadeDe(e), els: [els[i]] } : null;
    }
    if (g && g.els.length >= 2) grupos.push(g);
    for (const x of grupos) {
      const d = document.createElement('details');
      d.className = 'ano calmo';
      d.innerHTML = `<summary class="ano-h"><b><i aria-hidden="true">🍃</i>${x.de}–${x.ate}</b><em>anos tranquilos${x.cidade ? ` em ${esc(x.cidade)}` : ''}</em><span>${x.anoDe}–${x.anoAte}</span></summary>`;
      x.els[0].before(d);
      for (const el of x.els) d.appendChild(el);
    }
    if (grupos.length) log.scrollTop = log.scrollHeight;
  }

  MODULOS.push({
    id: 'tempo',
    init() {
      const b = document.getElementById('pularBtn');
      if (b) b.onclick = () => (ligado ? parar() : ligar());
      desenhar();
      // "Ver o diário desta vida" (tela de morte) desenha telaVida() sem passar pelo ligar()
      const view = document.getElementById('view');
      if (view && 'MutationObserver' in window) new MutationObserver(comprimirDiario).observe(view, { childList: true });
    },
    // chamado a cada render(): mantém o botão em dia se app.js parou o AUTO
    ligar() {
      if (tab === 'vida') comprimirDiario();
      const a = auto();
      if (ligado && ((a && !a.on) || !podeAndar())) return parar();
      desenhar();
    },
  });

  // usado pelos testes automatizados
  globalThis.__tempo = { ligar, parar, passo, comprimirDiario, get ligado() { return ligado; }, PASSO_MS };
})();
