// =====================================================================
//  Módulo: backup (L4 · Exportar / Importar save)
//  Cartão "💾 Backup do save" em Ajustes:
//    · baixar o save como .json (Blob + link de download)
//    · importar um arquivo .json: confere a estrutura, pede confirmação e
//      guarda o save atual em localStorage (chave KEY + ':backup') antes
//    · copiar o save como código (OVS1. + base64) e colar um código
//    · desfazer: volta para o save guardado antes da última importação
//  Tudo com guarda: sem Blob/URL/clipboard/FileReader o botão só avisa.
//
//  API globalThis.BACKUP:
//    CHAVE_BACKUP
//    exportarJson() → texto JSON do save atual
//    baixar() → bool                      (false sem Blob/URL)
//    validar(obj) → { ok, erro?, resumo?: { vidas, vida, conquistas } }
//    lerTexto(texto) → { ok, dados?, erro?, resumo? }   (aceita JSON ou código OVS1.)
//    importar(dados, { confirmar = true }) → pede confirmação (modal) e aplica
//    aplicar(dados) → substitui o save agora (guarda o atual antes)
//    codigo() → 'OVS1.…' · temBackup() → { em, resumo } | null · restaurar() → bool
//    renderSecao() (Ajustes)
// =====================================================================
'use strict';
(function () {
  const CHAVE_BACKUP = (typeof KEY !== 'undefined' ? KEY : 'outra-vida:v1') + ':backup';
  const PREFIXO = 'OVS1.';
  const MAX_BYTES = 8 * 1024 * 1024;

  const b64 = () => (globalThis.AMIGOS && AMIGOS.b64) || {
    codificar: (t) => btoa(unescape(encodeURIComponent(t))),
    decodificar: (b) => decodeURIComponent(escape(atob(b))),
  };
  const chave = () => (typeof KEY !== 'undefined' ? KEY : 'outra-vida:v1');

  function exportarJson() { S.vida = V; return JSON.stringify(S); }

  function baixar() {
    if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return false;
    try {
      const blob = new Blob([exportarJson()], { type: 'application/json' });
      const u = URL.createObjectURL(blob), el = document.createElement('a');
      el.href = u; el.download = `outra-vida-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(el); el.click(); el.remove();
      setTimeout(() => URL.revokeObjectURL(u), 1500);
      return true;
    } catch (_) { return false; }
  }

  // ---------- validação da estrutura (o arquivo vem de fora: nada é confiável)
  const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  function validar(d) {
    if (!obj(d)) return { ok: false, erro: 'O arquivo não é um save do Outra Vida.' };
    if (!('cemiterio' in d) && !('vida' in d)) return { ok: false, erro: 'Faltam as partes principais do save (vida e cemitério).' };
    if ('cemiterio' in d && !Array.isArray(d.cemiterio)) return { ok: false, erro: 'Cemitério com formato errado.' };
    if ('conquistas' in d && !obj(d.conquistas)) return { ok: false, erro: 'Conquistas com formato errado.' };
    if ('settings' in d && !obj(d.settings)) return { ok: false, erro: 'Ajustes com formato errado.' };
    const v = d.vida;
    if (v !== null && v !== undefined) {
      if (!obj(v)) return { ok: false, erro: 'Vida com formato errado.' };
      const faltam = [];
      if (typeof v.nome !== 'string') faltam.push('nome');
      if (typeof v.idade !== 'number' || !isFinite(v.idade) || v.idade < 0 || v.idade > 200) faltam.push('idade');
      if (typeof v.dinheiro !== 'number' || !isFinite(v.dinheiro)) faltam.push('dinheiro');
      if (!obj(v.st)) faltam.push('atributos');
      for (const k of ['pessoas', 'bens', 'log']) if (!Array.isArray(v[k])) faltam.push(k);
      if (!obj(v.edu)) faltam.push('estudos');
      if (faltam.length) return { ok: false, erro: `A vida do arquivo está incompleta (${faltam.join(', ')}).` };
    }
    return { ok: true, resumo: { vidas: (d.cemiterio || []).length, vida: v ? `${String(v.nome).slice(0, 40)}, ${v.idade} anos${v.morto ? ' (fim)' : ''}` : 'nenhuma', conquistas: Object.keys(d.conquistas || {}).length } };
  }

  function lerTexto(texto) {
    if (typeof texto !== 'string' || !texto.trim()) return { ok: false, erro: 'Nada para importar.' };
    if (texto.length > MAX_BYTES * 1.4) return { ok: false, erro: 'Arquivo grande demais.' };
    let t = texto.trim(), d;
    try {
      if (t.startsWith(PREFIXO)) t = b64().decodificar(t.slice(PREFIXO.length));
      d = JSON.parse(t);
    } catch (_) { return { ok: false, erro: 'Não deu para ler: o arquivo ou código está corrompido.' }; }
    const v = validar(d);
    return v.ok ? { ok: true, dados: d, resumo: v.resumo } : v;
  }

  // guarda o save atual antes de substituir
  function guardarAtual() {
    try { localStorage.setItem(CHAVE_BACKUP, JSON.stringify({ em: Date.now(), save: exportarJson() })); return true; } catch (_) { return false; }
  }
  function aplicar(d) {
    const guardou = guardarAtual();
    S = Object.assign(novoEstado(), d);
    V = S.vida;
    if (typeof fila !== 'undefined') fila.length = 0;
    modalAberto = false;
    migrar();
    save();
    tab = V && V.morto ? 'morte' : 'vida';
    render();
    return guardou;
  }
  function importar(d, op) {
    const v = validar(d);
    if (!v.ok) { toast(v.erro); return false; }
    if (op && op.confirmar === false) { aplicar(d); return true; }
    const r = v.resumo;
    modal({ titulo: '⬆️ Substituir o save?', texto: `O arquivo tem: vida atual ${r.vida}, ${r.vidas} vidas no cemitério e ${r.conquistas} conquistas. O save deste aparelho será trocado (uma cópia fica guardada para desfazer).`,
      opcoes: [{ t: 'Substituir', ruim: true, f: () => { setTimeout(() => { aplicar(d); toast('💾 Save importado!'); }, 0); return ''; } }, { t: 'Cancelar', f: () => '' }] });
    return true;
  }

  function codigo() { return PREFIXO + b64().codificar(exportarJson()); }

  function temBackup() {
    try {
      const b = JSON.parse(localStorage.getItem(CHAVE_BACKUP) || 'null');
      if (!b || typeof b.save !== 'string') return null;
      const v = validar(JSON.parse(b.save));
      return v.ok ? { em: b.em, resumo: v.resumo } : null;
    } catch (_) { return null; }
  }
  function restaurar() {
    try {
      const b = JSON.parse(localStorage.getItem(CHAVE_BACKUP) || 'null');
      const d = JSON.parse(b.save);
      if (!validar(d).ok) return false;
      aplicar(d);   // o save atual vira o novo backup: dá para desfazer o desfazer
      return true;
    } catch (_) { return false; }
  }

  // =====================================================================
  //  INTERFACE (HTML isolado: troque estas funções no redesenho)
  // =====================================================================
  function renderSecao() {
    const b = temBackup();
    return `<section class="ov-card ovl2-card ovl2-anexo bk-card"><h3 class="ovl2-t">💾 Backup do save</h3>
      <p class="mini">Guarde o seu progresso fora do aparelho ou leve para outro celular.</p>
      <button class="btn" data-bk="baixar">⬇️ Baixar save (.json)</button>
      <label class="btn file">⬆️ Importar arquivo<input type="file" id="bkArquivo" accept="application/json,.json" hidden></label>
      <button class="btn" data-bk="copiar">📋 Copiar como código</button>
      <details><summary class="mini">Colar um código de save</summary>
        <textarea id="bkColar" class="ovl2-cod" rows="3" aria-label="Código de save" placeholder="OVS1.…" autocomplete="off" spellcheck="false"></textarea>
        <button class="btn" data-bk="colar">Importar código</button></details>
      ${b ? `<button class="btn" data-bk="restaurar">↩️ Voltar ao save de antes da importação (${esc(new Date(b.em).toLocaleDateString('pt-BR'))}: ${esc(b.resumo.vida)})</button>` : ''}
    </section>`;
  }

  function lerArquivo(f) {
    if (!f) return;
    if (f.size > MAX_BYTES) return toast('Arquivo grande demais.');
    const fim = (t) => { const r = lerTexto(t); if (!r.ok) return toast(r.erro); importar(r.dados); };
    if (typeof f.text === 'function') f.text().then(fim, () => toast('Não deu para ler o arquivo.'));
    else if (typeof FileReader !== 'undefined') { const fr = new FileReader(); fr.onload = () => fim(String(fr.result)); fr.onerror = () => toast('Não deu para ler o arquivo.'); fr.readAsText(f); }
    else toast('Este navegador não lê arquivos.');
  }

  globalThis.BACKUP = { CHAVE_BACKUP, exportarJson, baixar, validar, lerTexto, importar, aplicar, codigo, temBackup, restaurar, renderSecao };

  MODULOS.push({
    id: 'backup',
    secao(aba) { return aba === 'ajustes' ? renderSecao() : ''; },
    ligar() {
      $$('[data-bk]').forEach((b) => (b.onclick = () => {
        const a = b.dataset.bk;
        if (a === 'baixar') toast(baixar() ? '⬇️ Save baixado.' : 'Este navegador não consegue baixar arquivos.');
        else if (a === 'copiar') {
          const c = codigo();
          const cb = typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText;
          if (!cb) { const ta = $('#bkColar'); if (ta) { ta.value = c; if (ta.select) ta.select(); } return toast('Sem área de transferência: o código está no campo, copie à mão.'); }
          navigator.clipboard.writeText(c).then(() => toast(`📋 Código do save copiado (${Math.round(c.length / 1024)} KB).`), () => toast('Não deu para copiar.'));
        } else if (a === 'colar') {
          const ta = $('#bkColar'), r = lerTexto(ta ? ta.value : '');
          if (!r.ok) return toast(r.erro);
          importar(r.dados);
        } else if (a === 'restaurar') {
          modal({ titulo: '↩️ Voltar ao save anterior?', texto: 'O save atual vira a cópia guardada (dá para desfazer de novo).',
            opcoes: [{ t: 'Voltar', ruim: true, f: () => { setTimeout(() => toast(restaurar() ? '↩️ Save anterior restaurado.' : 'Não deu para restaurar.'), 0); return ''; } }, { t: 'Cancelar', f: () => '' }] });
        }
      }));
      const inp = $('#bkArquivo');
      if (inp) inp.onchange = () => { lerArquivo(inp.files && inp.files[0]); inp.value = ''; };
    },
  });
})();
