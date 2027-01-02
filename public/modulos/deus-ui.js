// =====================================================================
//  Módulo: Modo Deus (interface)
//  Só desenha. As regras ficam em modulos/deus.js (back), que expõe
//  globalThis.DEUS. Sem DEUS, nenhum controle aparece; cada controle só
//  aparece se a função correspondente existir.
//    Ajustes        → bloco "✨ Modo Deus" (secao('ajustes')): ligar/desligar
//    Aba Vida       → faixa "✨ Poderes" (topoVida) e selo no cartão de perfil
//    Painel         → tela própria (telas.deus, tab = 'deus')
//    Nova vida      → interruptor "✨ Nascer no Modo Deus" (DEUS.nascerConfig)
//    Ajustes        → ✨ nas vidas Deus do cemitério (decoração no DOM)
//  A marcação ✨ em "Últimas vidas", "Sua melhor vida", Mural e morte fica
//  em destino-ui.js e lendas-ui.js.
// =====================================================================
'use strict';
(function () {
  function tente(fn, padrao) {
    try { const r = fn(); return r === undefined || r === null ? padrao : r; } catch (e) { console.warn('[deus-ui]', e); return padrao; }
  }
  const D = () => (globalThis.DEUS && typeof globalThis.DEUS === 'object' ? globalThis.DEUS : null);
  const tem = (f) => { const d = D(); return !!(d && typeof d[f] === 'function'); };
  const chamaD = (f, ...a) => tente(() => (tem(f) ? D()[f](...a) : null), null);
  const lista = (x) => (Array.isArray(x) ? x : []);
  const num = (x, p = 0) => (typeof x === 'number' && isFinite(x) ? x : p);
  const pct = (x) => Math.max(0, Math.min(100, Math.round(num(x))));
  const txt = (x) => (x === undefined || x === null ? '' : String(x));
  const fm = (x) => (typeof fmt === 'function' ? fmt(x) : `R$ ${Math.round(x)}`);
  const sem = (s) => txt(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const vivo = () => !!(V && !V.morto);
  const ativo = () => !!(D() && (tem('ativo') ? chamaD('ativo') : V && V.deus));
  const poderes = () => !!(vivo() && D() && chamaD('poderes'));
  const args = (a) => `data-dz-args="${esc(JSON.stringify(a))}"`;
  // botão que chama DEUS[f](...a); some se a função não existir
  const bt = (f, rot, a = [], cls = '') => (tem(f) ? `<button class="btn dz-bt ${cls}" data-dz-f="${f}" ${args(a)}>${rot}</button>` : '');

  // =====================================================================
  //  estado do painel (sobrevive aos render())
  // =====================================================================
  const UI = { abertos: new Set(['atr']), scroll: 0, busca: '', fonte: 'todos', emp: '', nivel: 0, curso: '', voltar: 'vida' };
  function guardar() {
    const v = document.getElementById('view');
    if (!v || !v.querySelector('.dz-tela')) return;
    UI.scroll = v.scrollTop;
    v.querySelectorAll('details[data-dz-sec]').forEach((d) => (d.open ? UI.abertos.add(d.dataset.dzSec) : UI.abertos.delete(d.dataset.dzSec)));
    const e = v.querySelector('#dzEmp'), n = v.querySelector('#dzCargo'), c = v.querySelector('#dzCurso');
    if (e) UI.emp = e.value;
    if (n) UI.nivel = +n.value || 0;
    if (c) UI.curso = c.value;
  }
  // depois de qualquer ação: feedback, salva e redesenha.
  // sair = true (eventos, pular anos): se abriu uma escolha, o painel fecha e a vida aparece por baixo
  function depois(r, sair = false) {
    if (typeof r === 'string' && r) toast(r);
    tente(() => save(), null);
    if (V && V.morto) tab = 'morte';
    else if (sair && modalAberto && tab === 'deus') tab = 'vida';
    render();
  }
  const SAIR = new Set(['pularAnos']);
  function agir(f, ...a) {
    if (!tem(f) || modalAberto) return;
    guardar();
    depois(tente(() => D()[f](...a), ''), SAIR.has(f));
  }

  // =====================================================================
  //  peças
  // =====================================================================
  function slider(chave, icone, nome, valor, extra = '', sorteio = false) {
    const v = pct(valor), id = `dz-r-${chave.replace(/[^\w-]/g, '_')}`;
    return `<div class="dz-slider${extra}${sorteio ? ' sorteio' : ''}">
      <label for="${id}"><span>${icone} ${esc(nome)}</span><output for="${id}">${sorteio ? '🎲' : v}</output></label>
      <input type="range" class="dz-range" id="${id}" min="0" max="100" step="1" value="${v}" style="--v:${v}%" data-dz-r="${esc(chave)}">
    </div>`;
  }
  function interruptor(attr, on, titulo, sub = '') {
    return `<label class="dz-switch"><input type="checkbox" role="switch" ${attr} ${on ? 'checked' : ''}>
      <span class="dz-sw-trilho" aria-hidden="true"></span><span class="dz-sw-t"><b>${titulo}</b>${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  }
  function secao(id, icone, titulo, resumo, corpo) {
    if (!corpo) return '';
    return `<details class="dz-sec ov-card ovl2-det" data-dz-sec="${id}"${UI.abertos.has(id) ? ' open' : ''}>
      <summary><span class="dz-s-ic" aria-hidden="true">${icone}</span><b>${titulo}</b>${resumo ? `<span class="mini">${resumo}</span>` : ''}</summary>
      <div class="dz-corpo">${corpo}</div></details>`;
  }

  // ---------- Atributos
  const NOMES_ST = { feliz: ['😊', 'Felicidade'], saude: ['❤️', 'Saúde'], intel: ['🧠', 'Inteligência'], beleza: ['✨', 'Aparência'] };
  function secAtributos() {
    let h = '';
    if (tem('setStat')) for (const k of Object.keys(NOMES_ST)) h += slider(`st:${k}`, NOMES_ST[k][0], NOMES_ST[k][1], V.st && V.st[k], ` st-${k}`);
    if (tem('setKarma')) h += slider('karma', '☯️', 'Karma', num(V.karma, 50));
    if (tem('setFama')) h += slider('fama', '🌟', 'Fama', num(V.fama, 0));
    return h ? `${h}<p class="mini dz-dica">Arraste e solte: o valor muda na hora.</p>` : '';
  }

  // ---------- Dinheiro
  function secDinheiro() {
    const def = tem('setDinheiro'), add = tem('addDinheiro');
    if (!def && !add && !tem('quitarDividas')) return '';
    return `<div class="dz-saldo"><span class="mini">Na conta agora</span><b class="${num(V.dinheiro) < 0 ? 'neg' : ''}">${esc(fm(num(V.dinheiro)))}</b></div>
      ${def ? `<label for="dzDin">Definir saldo (R$)</label>
        <div class="row dz-din"><input type="number" id="dzDin" inputmode="numeric" step="1000" placeholder="Ex.: 500000">
        <button class="btn dz-ok" data-dz-definir>Definir</button></div>` : ''}
      <div class="dz-grade3">
        ${add ? `<button class="btn dz-bt" data-dz-f="addDinheiro" ${args([10000])}>+R$ 10 mil</button>
        <button class="btn dz-bt" data-dz-f="addDinheiro" ${args([1000000])}>+R$ 1 mi</button>` : ''}
        ${def ? `<button class="btn dz-bt" data-dz-f="setDinheiro" ${args([0])}>Zerar</button>` : ''}
      </div>
      ${bt('quitarDividas', '🧾 Quitar todas as dívidas')}`;
  }

  // ---------- Saúde
  function secSaude() {
    const doencas = lista(V.doencas).length;
    const h = bt('curarTudo', `💊 Curar tudo${doencas ? ` (${doencas} ${doencas === 1 ? 'doença' : 'doenças'})` : ''}`)
      + (tem('imortal') ? interruptor('data-dz-imortal', !!V.imortal, '♾️ Imortal', 'A morte não chega para você enquanto estiver ligado.') : '');
    return h;
  }

  // ---------- Pessoas
  function secPessoas() {
    const ps = lista(V.pessoas).filter((p) => p && typeof p === 'object');
    const ord = ps.filter((p) => p.vivo).concat(ps.filter((p) => !p.vivo));
    const rot = (p) => tente(() => rotulo(p), txt(p.tipo));
    const av = (p) => tente(() => avatarPessoa(p), '🙂');
    const itens = ord.map((p) => {
      const nome = tente(() => nomeCompleto(p), txt(p.nome));
      return `<div class="dz-pessoa${p.vivo ? '' : ' morto'}">
        <div class="dz-p-top"><span class="dz-p-av" aria-hidden="true">${p.vivo ? av(p) : '🕊️'}</span>
          <div class="grow"><b>${esc(nome)}</b><span class="mini">${esc(rot(p))}${typeof p.idade === 'number' ? ` · ${p.idade} ${p.idade === 1 ? 'ano' : 'anos'}` : ''}${p.vivo ? '' : ' · falecido(a)'}</span></div>
          ${!p.vivo && tem('reviver') ? `<button class="btn small dz-ok" data-dz-f="reviver" ${args([p.id])}>Reviver</button>` : ''}</div>
        ${p.vivo && tem('setRel') && typeof p.rel === 'number' ? slider(`rel:${p.id}`, '💞', 'Relação', p.rel, ' rel') : ''}
      </div>`;
    }).join('');
    const novos = bt('novoParceiro', '💘 Novo amor') + bt('novoFilho', '👶 Novo filho(a)') + bt('novoAmigo', '🤝 Novo amigo(a)');
    if (!itens && !novos) return '';
    return `${novos ? `<div class="dz-grade3">${novos}</div>` : ''}
      ${itens ? `<div class="dz-pessoas">${itens}</div>` : '<p class="mini">Ninguém por perto ainda.</p>'}`;
  }

  // ---------- Personalidade
  function secTracos() {
    if (!tem('alternarTraco')) return '';
    const ts = lista(chamaD('tracos')).filter((t) => t && t.id !== undefined);
    if (!ts.length) return '';
    return `<div class="dz-chips" role="group" aria-label="Traços de personalidade">${ts.map((t) => `<button class="dz-chip${t.tem ? ' on' : ''}${!t.tem && t.podeAdicionar === false ? ' bloq' : ''}" aria-pressed="${!!t.tem}" data-dz-f="alternarTraco" ${args([t.id])}${t.desc ? ` title="${esc(txt(t.desc))}"` : ''}>
      ${t.icone ? `<span aria-hidden="true">${esc(txt(t.icone))}</span>` : ''}${esc(txt(t.nome) || txt(t.id))}</button>`).join('')}</div>
      <p class="mini dz-dica">Toque para ganhar ou perder o traço.</p>`;
  }

  // ---------- Carreira e estudos
  function empregos() { return lista(chamaD('empregos')).filter((e) => e && e.id !== undefined && lista(e.cargos).length); }
  // cargos: [[nome, salário]] ou [{ nivel, nome, salario }]
  const cargoDe = (c, i) => (Array.isArray(c) ? { nivel: i, nome: txt(c[0]), salario: c[1] } : c && typeof c === 'object' ? { nivel: num(c.nivel, i), nome: txt(c.nome), salario: c.salario } : { nivel: i, nome: txt(c), salario: null });
  function opcoesCargo(e, sel) {
    return lista(e && e.cargos).map(cargoDe).map((c) => `<option value="${c.nivel}"${c.nivel === sel ? ' selected' : ''}>${esc(c.nome)}${typeof c.salario === 'number' ? ` · ${esc(typeof fmtCurto === 'function' ? fmtCurto(c.salario) : fm(c.salario))}/ano` : ''}</option>`).join('');
  }
  const NOME_GRUPO = { emprego: '💼 Empregos', concurso: '🏛️ Concursos públicos' };
  function opcoesEmprego(es, emp) {
    const op = (e) => `<option value="${esc(txt(e.id))}"${e === emp ? ' selected' : ''}>${esc(txt(e.icone))} ${esc(txt(e.nome))}</option>`;
    const grupos = [...new Set(es.map((e) => txt(e.fonte)))];
    if (grupos.length < 2) return es.map(op).join('');
    return grupos.map((g) => `<optgroup label="${esc(NOME_GRUPO[g] || g || 'Outros')}">${es.filter((e) => txt(e.fonte) === g).map(op).join('')}</optgroup>`).join('');
  }
  function secCarreira() {
    let h = '';
    const es = tem('setEmprego') ? empregos() : [];
    if (es.length) {
      const atual = V.trab && V.trab.id !== undefined ? txt(V.trab.id) : '';
      const emp = es.find((e) => txt(e.id) === UI.emp) || es.find((e) => txt(e.id) === atual) || es[0];
      const nivel = txt(emp.id) === UI.emp ? UI.nivel : txt(emp.id) === atual ? num(V.trab.nivel) : 0;
      h += `<h4>💼 Emprego</h4>${V.trab ? `<p class="mini dz-agora">Agora: <b>${esc(txt(V.trab.cargo))}</b></p>` : ''}
        <label for="dzEmp">Empresa / carreira</label>
        <select id="dzEmp">${opcoesEmprego(es, emp)}</select>
        <label for="dzCargo">Cargo</label>
        <select id="dzCargo">${opcoesCargo(emp, Math.max(0, Math.min(nivel, lista(emp.cargos).length - 1)))}</select>
        <button class="btn dz-ok" data-dz-contratar>✍️ Contratar</button>`;
    }
    if (V.trab) h += bt('demitir', '🚪 Pedir as contas', [], 'danger');
    let est = '';
    if (tem('formar') && typeof CURSOS !== 'undefined' && Array.isArray(CURSOS) && CURSOS.length) {
      const feitos = lista(V.edu && V.edu.cursos).map(txt);
      const sel = UI.curso || txt((CURSOS.find((c) => !feitos.includes(txt(c.id))) || CURSOS[0]).id);
      est += `<label for="dzCurso">Faculdade</label><div class="row dz-din"><select id="dzCurso">${CURSOS.map((c) => `<option value="${esc(txt(c.id))}"${txt(c.id) === sel ? ' selected' : ''}>${feitos.includes(txt(c.id)) ? '✓ ' : ''}${esc(txt(c.nome))}</option>`).join('')}</select>
        <button class="btn dz-ok" data-dz-formar>Formar</button></div>`;
    }
    if (tem('formarEnsinoMedio')) {
      const ok = num(V.edu && V.edu.form) >= 2;
      est += ok ? '<p class="mini dz-agora">🏫 Ensino médio: <b>concluído</b></p>' : bt('formarEnsinoMedio', '🏫 Concluir o ensino médio');
    }
    if (tem('tirarCNH')) {
      const hab = V.hab || {};
      const tem_ = [hab.A ? 'A' : '', hab.B ? 'B' : ''].filter(Boolean).join('+');
      est += `<label>🪪 Carteira de motorista${tem_ ? ` · tem ${tem_}` : ''}</label><div class="dz-grade3">
        ${['A', 'B', 'AB'].map((c) => `<button class="btn dz-bt" data-dz-f="tirarCNH" ${args([c])}>CNH ${c}</button>`).join('')}</div>`;
    }
    if (est) h += `<h4>🎓 Estudos</h4>${est}`;
    return h;
  }

  // ---------- Destino
  function secDestino() {
    let h = '';
    const ss = tem('setSonho') ? lista(chamaD('sonhos')).filter((s) => s && s.id !== undefined) : [];
    const atual = tente(() => (globalThis.DESTINO && typeof DESTINO.sonhoAtual === 'function' ? DESTINO.sonhoAtual() : null), null);
    const aid = atual && atual.id !== undefined ? txt(atual.id) : '';
    if (ss.length) h += `<label>Sonho de vida</label><div class="dz-chips" role="group" aria-label="Escolher sonho">${ss.map((s) => {
      const on = s.atual === true || txt(s.id) === aid;
      return `<button class="dz-chip${on ? ' on' : ''}" aria-pressed="${on}" data-dz-f="setSonho" ${args([s.id])}><span aria-hidden="true">${esc(txt(s.icone) || '✨')}</span>${esc(txt(s.nome))}</button>`;
    }).join('')}</div>`;
    if (tem('completarMarco')) {
      const prox = atual && lista(atual.marcos).find((m) => m && !m.feito);
      h += bt('completarMarco', `🏁 Cumprir próximo marco${prox && prox.nome ? `: ${esc(txt(prox.nome))}` : ''}`);
    }
    return h;
  }

  // ---------- Eventos
  const FONTES = [['todos', 'Todos'], ['evento', '🎲 Eventos'], ['encruzilhada', '🔀 Encruzilhadas'], ['arco', '📖 Histórias']];
  const ICONE_FONTE = { evento: '🎲', encruzilhada: '🔀', arco: '📖' };
  const NOME_FONTE = { evento: 'Evento', encruzilhada: 'Encruzilhada', arco: 'História' };
  let evCache = [];
  const MAX_EV = 40;
  function listaEventosHtml() {
    const q = sem(UI.busca).trim();
    // os que cabem na vida agora vêm primeiro
    const xs = evCache.filter((e) => (UI.fonte === 'todos' || e.fonte === UI.fonte) && (!q || sem(e.nome).includes(q) || sem(e.id).includes(q)))
      .sort((a, b) => (b.disponivel !== false) - (a.disponivel !== false));
    if (!xs.length) return '<p class="mini dz-vazio">Nenhum evento com esse filtro.</p>';
    const vis = xs.slice(0, MAX_EV);
    return vis.map((e) => `<button class="dz-ev${e.disponivel === false ? ' fora' : ''}" data-dz-ev="${esc(txt(e.id))}" data-dz-fonte="${esc(txt(e.fonte))}">
        <span class="dz-ev-ic" aria-hidden="true">${ICONE_FONTE[e.fonte] || '✨'}</span>
        <span class="grow"><b>${esc(txt(e.nome) || txt(e.id))}</b><span class="mini">${esc(NOME_FONTE[e.fonte] || txt(e.fonte))}${e.disponivel === false ? ' · fora de hora' : ''}</span></span>
        <span class="chev" aria-hidden="true">›</span></button>`).join('')
      + (xs.length > vis.length ? `<p class="mini dz-vazio">Mostrando ${vis.length} de ${xs.length}. Refine a busca.</p>` : '');
  }
  function secEventos() {
    if (!tem('disparar') || !evCache.length) return '';
    return `<label for="dzBusca">Buscar</label>
      <input type="search" id="dzBusca" placeholder="Nome do evento…" value="${esc(UI.busca)}" autocomplete="off">
      <div class="dz-fontes" role="group" aria-label="Filtrar por tipo">${FONTES.filter(([id]) => id === 'todos' || evCache.some((e) => e.fonte === id)).map(([id, n]) => `<button class="pilula${UI.fonte === id ? ' sel' : ''}" aria-pressed="${UI.fonte === id}" data-dz-fonte-f="${id}"><span>${n}</span></button>`).join('')}</div>
      <div class="dz-evs" id="dzEvLista" aria-live="polite">${listaEventosHtml()}</div>
      <p class="mini dz-dica">Tocar dispara o evento agora. Se ele tiver escolhas, o painel fecha para você decidir.</p>`;
  }
  function filtrarEventos() {
    const el = document.getElementById('dzEvLista');
    if (el) el.innerHTML = listaEventosHtml();
    document.querySelectorAll('[data-dz-fonte-f]').forEach((b) => {
      const on = b.dataset.dzFonteF === UI.fonte;
      b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on));
    });
  }
  function disparar(id, fonte) {
    if (!tem('disparar') || modalAberto) return;
    guardar();
    depois(tente(() => D().disparar(id, fonte), ''), true);
  }

  // ---------- Tempo
  function secTempo() {
    if (!tem('pularAnos')) return '';
    return `<div class="dz-grade3">${[1, 5, 10].map((n) => `<button class="btn dz-bt" data-dz-f="pularAnos" ${args([n])}>⏭️ ${n} ${n === 1 ? 'ano' : 'anos'}</button>`).join('')}</div>
      <p class="mini dz-dica">Os anos passam de verdade: eventos e escolhas podem aparecer pelo caminho.</p>`;
  }

  // =====================================================================
  //  tela do painel
  // =====================================================================
  function telaDeus() {
    if (!poderes()) {
      const U = globalThis.OVUI;
      return `<section class="dz-tela ovl2-tela" data-sec="fazer">${U ? U.hero({ sec: 'fazer', voltar: { attr: 'data-dz-voltar', rot: 'Voltar' }, titulo: '✨ Modo Deus', sub: 'Os poderes estão desligados.' }) : ''}
        <div class="ov-corpo ovl2-corpo"><div class="ov-card dz-off"><div class="dz-aura" aria-hidden="true"><span>✨</span></div>
        <p>Os poderes estão desligados. Ligue o Modo Deus em Ajustes.</p><button class="ov-bt" data-dz-voltar>‹ Voltar</button></div></div></section>`;
    }
    const st = V.st || {};
    const rAtr = tem('setStat') ? `😊${pct(st.feliz)} ❤️${pct(st.saude)} 🧠${pct(st.intel)}` : '';
    const vivos = lista(V.pessoas).filter((p) => p && p.vivo).length;
    const nTr = lista(chamaD('tracos')).filter((t) => t && t.tem).length;
    const U = globalThis.OVUI;
    const hero = U ? U.hero({ sec: 'fazer', cls: 'dz-hero-n', voltar: { attr: 'data-dz-voltar', rot: 'Voltar' }, titulo: '✨ Modo Deus', selo: '✨ Deus',
      sub: `A vida de ${esc(txt(V.nome))} está nas suas mãos. Esta vida não conta para recordes.` }) : '';
    return `<section class="dz-tela ovl2-tela" data-sec="fazer">${hero}<div class="ov-corpo ovl2-corpo">
      ${secao('atr', '🎚️', 'Atributos', rAtr, secAtributos())}
      ${secao('din', '💰', 'Dinheiro', esc(typeof fmtCurto === 'function' ? fmtCurto(num(V.dinheiro)) : ''), secDinheiro())}
      ${secao('sau', '🩺', 'Saúde', V.imortal ? '♾️ imortal' : '', secSaude())}
      ${secao('pes', '👪', 'Pessoas', `${vivos} ${vivos === 1 ? 'viva' : 'vivas'}`, secPessoas())}
      ${secao('per', '🧩', 'Personalidade', nTr ? `${nTr} ${nTr === 1 ? 'traço' : 'traços'}` : '', secTracos())}
      ${secao('car', '💼', 'Carreira e estudos', V.trab ? esc(txt(V.trab.cargo)) : '', secCarreira())}
      ${secao('des', '🌠', 'Destino', '', secDestino())}
      ${secao('evs', '⚡', 'Eventos', evCache.length ? String(evCache.length) : '', secEventos())}
      ${secao('tmp', '⏳', 'Tempo', `${V.idade} ${V.idade === 1 ? 'ano' : 'anos'}`, secTempo())}
      <div class="ov-bts dz-pe">
        ${tem('desligar') ? '<button class="ov-bt" data-dz-desligar>🌙 Desligar poderes</button>' : ''}
        <button class="ov-bt" data-dz-voltar>‹ Voltar</button>
      </div>
    </div></section>`;
  }
  // a lista de eventos é lida uma vez por desenho (o resumo da seção usa a contagem)
  function telaDeusFinal() {
    evCache = poderes() && tem('disparar') ? lista(chamaD('eventos')).filter((e) => e && e.id !== undefined) : [];
    return telaDeus();
  }
  function abrirPainel() {
    if (modalAberto || !poderes()) return;
    if (tab !== 'deus') { UI.voltar = tab === 'ajustes' || tab === 'morte' || tab === 'nova' ? 'vida' : tab; UI.scroll = 0; }
    tab = 'deus';
    render();
  }
  function fecharPainel() {
    guardar();
    tab = V && V.morto ? 'morte' : UI.voltar || 'vida';
    render();
  }

  // =====================================================================
  //  Ajustes: ligar / desligar
  // =====================================================================
  const EXPL = 'Você controla tudo. Esta vida fica marcada ✨ e não conta para recordes, Mural de Lendas, origens, selos nem Vida do Dia.';
  function blocoAjustes() {
    if (!D() || !tem('ligar')) return '';
    let corpo;
    if (!vivo()) corpo = '<p class="mini">Comece uma vida para usar o Modo Deus.</p>';
    else if (poderes()) {
      corpo = `<p class="dz-status">✨ Poderes ligados nesta vida.</p>
        <button class="btn primary dz-prim" data-dz-abrir>✨ Abrir poderes</button>
        ${tem('desligar') ? '<button class="btn" data-dz-desligar>🌙 Desligar poderes</button>' : ''}
        <p class="mini">Desligar devolve a vida ao normal, mas a marca ✨ fica.</p>`;
    } else {
      const marcada = ativo();
      corpo = `${marcada ? '<p class="dz-status">✨ Esta vida já está marcada. Os poderes estão desligados.</p>' : ''}
        ${V.diaria ? '<p class="mini dz-aviso">🌅 Na Vida do Dia o Modo Deus fica indisponível: é a mesma vida para todo mundo.</p>' : ''}
        <button class="btn primary dz-prim" data-dz-ligar>${marcada ? '✨ Religar poderes' : '✨ Ligar Modo Deus'}</button>`;
    }
    return `<section class="dz-ajustes ovl2-anexo"><div class="ov-card dz-card"><h3 class="ovl2-t">✨ Modo Deus</h3>
      <p class="dz-expl">${EXPL}</p>${corpo}</div></section>`;
  }
  function ligarDeus() {
    if (modalAberto || !tem('ligar')) return;
    // marcada ou Vida do Dia: sem confirmação (o back decide e responde)
    if (ativo() || (V && V.diaria)) { depois(tente(() => D().ligar(), '')); return; }
    modal({
      titulo: '✨ Ligar o Modo Deus?',
      texto: `${EXPL} Não dá para desfazer a marca.`,
      opcoes: [
        { t: '✨ Ligar', f: () => tente(() => D().ligar(), '') },
        { t: 'Cancelar', f: () => '' },
      ],
    });
  }
  function desligarDeus() {
    if (modalAberto || !tem('desligar')) return;
    const r = tente(() => D().desligar(), '');
    if (tab === 'deus') tab = UI.voltar || 'vida';
    depois(r);
  }

  // =====================================================================
  //  aba Vida: faixa de poderes e selo no perfil
  // =====================================================================
  // com o Início novo (L1), a faixa vira o cartão "✨ Poderes" da grade (DEUS_UI.cartao())
  const inicioNovo = () => typeof globalThis.destaqueInicio === 'function' || !!globalThis.OV_INICIO_GRADE;
  function cartao() {
    if (!poderes() || !globalThis.OVUI) return '';
    return OVUI.cartao({ ic: '✨', tit: 'Poderes', sub: 'Modo Deus · mude o que quiser', sec: 'fazer', attrs: 'data-dz-abrir', acao: 'Abrir ›', rot: 'Poderes do Modo Deus: abrir o painel' });
  }
  function topoVida() {
    if (!poderes() || inicioNovo()) return '';
    return `<button class="dz-faixa" data-dz-abrir aria-label="Modo Deus: abrir o painel de poderes">
      <span class="dz-f-ic" aria-hidden="true">✨</span><span class="grow"><b>Poderes</b><span class="mini">Modo Deus · mude o que quiser</span></span>
      <span class="chev" aria-hidden="true">›</span></button>`;
  }
  function seloPerfil() {
    if (!V || !V.deus) return;
    const ch = document.querySelector('.perfil-card .pf-chips');
    if (ch && !ch.querySelector('.dz-selo')) ch.insertAdjacentHTML('beforeend', '<span class="chip-t dz-selo">✨ Modo Deus</span>');
    // Início novo: selo "✨ Deus" ao lado do nome no hero (sistema §4.1)
    const h1 = document.querySelector('#view .ov-hero h1');
    if (h1 && !document.querySelector('#view .ov-hero .dz-selo')) h1.insertAdjacentHTML('beforeend', ' <span class="h-selo dz-selo">✨ Deus</span>');
  }
  // cemitério dos Ajustes (desenhado por app.js): ✨ nas vidas Deus
  function seloCemiterio() {
    const cem = lista(S && S.cemiterio);
    if (!cem.some((c) => c && c.deus)) return;
    const h = [...document.querySelectorAll('#view h2, #view h3, #view summary')].find((x) => /Cemit/.test(x.textContent));
    if (!h) return;
    const ehLista = (el) => !!(el && el.classList && (el.classList.contains('list') || el.classList.contains('ov-lista')));
    // estrutura antiga: <h3>Cemitério</h3><div class="list">; nova: título dentro do cartão/details, lista logo depois
    let ls = ehLista(h.nextElementSibling) ? h.nextElementSibling : null;
    if (!ls && h.parentElement) ls = [...h.parentElement.children].find(ehLista) || (h.parentElement.querySelector ? h.parentElement.querySelector('.list, .ov-lista') : null);
    if (!ls) return;
    [...ls.children].forEach((it, i) => {
      if (!cem[i] || !cem[i].deus || it.querySelector('.dz-marca')) return;
      it.classList.add('dz-vida');
      const b = it.querySelector('b');
      if (b) b.insertAdjacentHTML('beforeend', ' <span class="dz-marca" title="Vida no Modo Deus">✨</span>');
    });
  }

  // =====================================================================
  //  Nova vida: nascer no Modo Deus
  // =====================================================================
  const cfgN = () => { const d = D(); return d && d.nascerConfig && typeof d.nascerConfig === 'object' ? d.nascerConfig : null; };
  function blocoNascer() {
    const c = cfgN();
    if (!c) return '';
    const st = c.st && typeof c.st === 'object' ? c.st : {};
    const on = !!c.ativo;
    return `<section class="ov-card dz-nascer${on ? ' on' : ''}">
      ${interruptor('data-dz-nascer', on, '✨ Nascer no Modo Deus', 'Você decide como chega ao mundo. Esta vida não conta para recordes.')}
      <div class="dz-nascer-corpo"${on ? '' : ' hidden'}>
        <p class="mini dz-dica">🎲 = o destino sorteia. Mexa para escolher.</p>
        ${Object.keys(NOMES_ST).map((k) => slider(`n:${k}`, NOMES_ST[k][0], NOMES_ST[k][1], num(st[k], 50), ` st-${k}`, typeof st[k] !== 'number')).join('')}
        <label for="dzNDin">Dinheiro inicial (R$)</label>
        <input type="number" id="dzNDin" inputmode="numeric" step="1000" min="0" placeholder="🎲 o destino sorteia" value="${typeof c.dinheiro === 'number' ? c.dinheiro : ''}" data-dz-ndin>
        ${interruptor('data-dz-nlivre', !!c.origemLivre, '🔓 Usar origens bloqueadas', 'As cartas trancadas ficam livres, com um selo ✨.')}
        ${tem('resetNascer') ? '<button class="btn dz-bt" data-dz-nreset>↺ Voltar ao padrão</button>' : ''}
      </div>
    </section>`;
  }
  function montarNascer() {
    const nova = document.querySelector('#view .nova');
    if (!nova || nova.querySelector('.dz-nascer')) return;
    const html = blocoNascer();
    if (!html) return;
    // Nova vida nova (L1): logo depois do cartão do formulário; antiga: antes do cartão do formulário
    const campo = nova.querySelector('#nNome');
    const form = campo && campo.closest ? campo.closest('.ov-card') : null;
    if (form) { form.insertAdjacentHTML('afterend', html); return; }
    const card = nova.querySelector(':scope > .card');
    if (card) card.insertAdjacentHTML('beforebegin', html); else nova.insertAdjacentHTML('beforeend', html);
  }
  // redesenha só as cartas de origem (render() sortearia outro nome)
  function refazerOrigens() {
    const sec = document.querySelector('#view .og-sec');
    const lu = globalThis.__lendasUI;
    if (!sec || !lu || typeof lu.blocoOrigens !== 'function') return;
    const h = tente(() => lu.blocoOrigens(), '');
    if (h) sec.outerHTML = h;
  }
  function refazerNascer() {
    const el = document.querySelector('#view .dz-nascer');
    if (el) el.outerHTML = blocoNascer();
    refazerOrigens();
  }
  // sem origens livres, uma carta trancada escolhida volta para Comum
  function soltarOrigemTrancada() {
    const o = globalThis.ORIGENS;
    if (!o || typeof o.lista !== 'function') return;
    const id = tente(() => (typeof o.escolhida === 'function' ? o.escolhida() : o.escolhida), '');
    const x = lista(tente(() => o.lista(), [])).find((y) => y && y.id === id);
    if (x && x.bloqueada && typeof o.escolher === 'function') tente(() => o.escolher(null), null);
  }
  function aoMudarNascer(t) {
    const c = cfgN();
    if (!c) return;
    if (t.matches('[data-dz-nascer]')) {
      c.ativo = t.checked;
      const sec = t.closest('.dz-nascer');
      if (sec) { sec.classList.toggle('on', t.checked); const corpo = sec.querySelector('.dz-nascer-corpo'); if (corpo) corpo.hidden = !t.checked; }
      if (c.origemLivre) { if (!t.checked) soltarOrigemTrancada(); refazerOrigens(); }
      return;
    }
    if (t.matches('[data-dz-nlivre]')) { c.origemLivre = t.checked; if (!t.checked) soltarOrigemTrancada(); refazerOrigens(); return; }
    if (t.matches('[data-dz-ndin]')) { c.dinheiro = t.value === '' ? null : Math.max(0, Math.round(+t.value || 0)); return; }
  }

  // =====================================================================
  //  eventos da tela (delegação: o #view é o mesmo entre renders)
  // =====================================================================
  function aoInput(e) {
    const t = e.target;
    if (!t || !t.matches) return;
    if (t.matches('[data-dz-r]')) {
      t.style.setProperty('--v', `${t.value}%`);
      const o = t.parentElement && t.parentElement.querySelector('output');
      if (o) o.textContent = t.value;
      if (t.parentElement) t.parentElement.classList.remove('sorteio');
      const k = t.dataset.dzR;
      if (k.startsWith('n:')) { const c = cfgN(); if (c) { if (!c.st || typeof c.st !== 'object') c.st = {}; c.st[k.slice(2)] = +t.value; } }
      return;
    }
    if (t.id === 'dzBusca') { UI.busca = t.value; filtrarEventos(); }
  }
  function aoMudar(e) {
    const t = e.target;
    if (!t || !t.matches) return;
    if (t.matches('[data-dz-r]')) {
      const k = t.dataset.dzR, v = +t.value;
      if (k.startsWith('n:')) return;                       // nascer: já gravado no input
      if (k.startsWith('st:')) return agir('setStat', k.slice(3), v);
      if (k === 'karma') return agir('setKarma', v);
      if (k === 'fama') return agir('setFama', v);
      if (k.startsWith('rel:')) { const id = k.slice(4); return agir('setRel', isNaN(+id) ? id : +id, v); }
      return;
    }
    if (t.matches('[data-dz-imortal]')) return agir('imortal', t.checked);
    if (t.matches('[data-dz-nascer], [data-dz-nlivre], [data-dz-ndin]')) return aoMudarNascer(t);
    if (t.id === 'dzEmp') {
      UI.emp = t.value; UI.nivel = 0;
      const e_ = empregos().find((x) => txt(x.id) === t.value);
      const c = document.getElementById('dzCargo');
      if (c) c.innerHTML = opcoesCargo(e_, 0);
      return;
    }
    if (t.id === 'dzCargo') { UI.nivel = +t.value || 0; return; }
    if (t.id === 'dzCurso') { UI.curso = t.value; }
  }
  function aoClicar(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    let b;
    if (t.closest('[data-dz-abrir]')) return abrirPainel();
    if (t.closest('[data-dz-voltar]')) return fecharPainel();
    if (t.closest('[data-dz-ligar]')) return ligarDeus();
    if (t.closest('[data-dz-desligar]')) return desligarDeus();
    if ((b = t.closest('[data-dz-f]'))) {
      const a = tente(() => JSON.parse(b.dataset.dzArgs || '[]'), []);
      return agir(b.dataset.dzF, ...lista(a));
    }
    if ((b = t.closest('[data-dz-ev]'))) return disparar(b.dataset.dzEv, b.dataset.dzFonte);
    if ((b = t.closest('[data-dz-fonte-f]'))) { UI.fonte = b.dataset.dzFonteF; return filtrarEventos(); }
    if (t.closest('[data-dz-definir]')) {
      const i = document.getElementById('dzDin');
      const v = i ? Math.round(+String(i.value).replace(',', '.')) : NaN;
      if (!i || i.value === '' || !isFinite(v)) { toast('Digite um valor.'); if (i) i.focus(); return; }
      return agir('setDinheiro', v);
    }
    if (t.closest('[data-dz-contratar]')) {
      const s = document.getElementById('dzEmp'), c = document.getElementById('dzCargo');
      if (!s) return;
      UI.emp = s.value; UI.nivel = c ? +c.value || 0 : 0;
      const id = empregos().find((x) => txt(x.id) === s.value);
      return agir('setEmprego', id ? id.id : s.value, UI.nivel);
    }
    if (t.closest('[data-dz-formar]')) {
      const s = document.getElementById('dzCurso');
      if (!s) return;
      UI.curso = s.value;
      const c = (typeof CURSOS !== 'undefined' ? CURSOS : []).find((x) => txt(x.id) === s.value);
      return agir('formar', c ? c.id : s.value);
    }
    if (t.closest('[data-dz-nreset]')) {
      chamaD('resetNascer');
      return refazerNascer();
    }
  }
  // Enter no campo de dinheiro = Definir
  function aoTecla(e) {
    if (e.key === 'Enter' && e.target && e.target.id === 'dzDin') { e.preventDefault(); const b = document.querySelector('[data-dz-definir]'); if (b) b.click(); }
  }

  MODULOS.push({
    id: 'deus-ui',
    telas: { deus: telaDeusFinal },
    topoVida,
    secao(aba) { return aba === 'ajustes' ? blocoAjustes() : ''; },
    ligar() {
      if (tab === 'vida') seloPerfil();
      if (tab === 'ajustes') seloCemiterio();
      if (tab === 'deus') {
        const v = document.getElementById('view');
        if (v) v.scrollTop = UI.scroll;
      }
    },
    init() {
      const view = document.getElementById('view');
      if (!view) return;
      view.addEventListener('click', aoClicar);
      view.addEventListener('input', aoInput);
      view.addEventListener('change', aoMudar);
      view.addEventListener('keydown', aoTecla);
      // a tela Nova vida não passa por ligar(): monta o bloco quando ela aparece
      if ('MutationObserver' in window) new MutationObserver(() => { tente(montarNascer, null); }).observe(view, { childList: true });
    },
  });

  globalThis.DEUS_UI = { cartao: () => tente(cartao, ''), abrirPainel, blocoNascer, blocoAjustes };

  // usado por lendas-ui.js (origens livres) e pelos testes
  globalThis.__deusUI = {
    telaDeus: telaDeusFinal, blocoAjustes, blocoNascer, montarNascer, abrirPainel, fecharPainel, topoVida,
    origemLivre: () => { const c = cfgN(); return !!(c && c.ativo && c.origemLivre); },
  };
})();
