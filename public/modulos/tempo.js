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

  MODULOS.push({
    id: 'tempo',
    init() {
      const b = document.getElementById('pularBtn');
      if (b) b.onclick = () => (ligado ? parar() : ligar());
      desenhar();
    },
    // chamado a cada render(): mantém o botão em dia se app.js parou o AUTO
    ligar() {
      const a = auto();
      if (ligado && ((a && !a.on) || !podeAndar())) return parar();
      desenhar();
    },
  });

  // usado pelos testes automatizados
  globalThis.__tempo = { ligar, parar, passo, get ligado() { return ligado; }, PASSO_MS };
})();
