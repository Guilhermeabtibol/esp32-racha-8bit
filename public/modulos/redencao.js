// =====================================================================
//  Módulo: fundo do poço → volta por cima (ideia ousada 5)
//  Quando a vida desaba (dívida pesada, prisão, divórcio recente, vício,
//  desemprego longo, saúde e ânimo no chão), abre um arco de redenção com
//  4–5 marcos próprios. Recuperação completa → momento peso 5 e
//  V.redencao.completa = true (título "Renascido(a)" no destino.js).
//  Estado em V.redencao. Expõe globalThis.REDENCAO = { estado() }.
//  Carregar DEPOIS de promessas.js (usa o coordenador de ritmo OV_SUBST).
// =====================================================================
'use strict';
(function () {
  const g = (m, f) => (V && V.sexo === 'F' ? f : m);
  const reg = (m) => { try { if (globalThis.DESTINO && DESTINO.registrar) DESTINO.registrar(m); } catch (_) { /* sem destino */ } };
  const naoTrilhado = (t) => { try { if (globalThis.DESTINO && DESTINO.caminho) DESTINO.caminho(t); } catch (_) { /* sem destino */ } };
  const preso = () => !!(globalThis.estaPreso && estaPreso());
  const dividas = () => (typeof totalDividas === 'function' ? totalDividas() : 0);
  const sujo = () => !!(typeof nomeSujo === 'function' && nomeSujo());
  const vicios = () => { const v = (V.pers && V.pers.vicios) || {}; return Object.keys(v).filter((k) => v[k]); };
  const escolhaNaFila = () => fila.some((m) => (m.opcoes || []).filter((o) => !o.off).length >= 2);
  // pedido ao coordenador (promessas.js); sem ele, só entra em ano sem outra decisão
  function pedir(p) {
    if (globalThis.OV_SUBST) return OV_SUBST.pedir(p);
    if (!escolhaNaFila()) { const m = p.fazer(); if (m) fila.push(m); }
  }
  const ocupado = () => !!(V.trab || V.aposentado || V.edu.facul || (V.empresas || []).length || (V.palco && V.palco.ativo && V.palco.nivel >= 1) || (V.soc && V.soc.pol && V.soc.pol.cargo));

  const novo = () => ({ ativa: false, completa: false, falhou: false, desde: null, fim: null, marcos: [], semTrab: 0, conj: [], ultDiv: -99, ultPreso: -99, ultCap: -9, caps: {}, alvos: [], vezes: 0 });
  const RD = () => (V && V.redencao) || null;

  function migrar() {
    if (!V) return;
    if (!V.redencao || typeof V.redencao !== 'object') V.redencao = novo();
    V.redencao = Object.assign(novo(), V.redencao);
    const r = V.redencao;
    if (!Array.isArray(r.marcos)) r.marcos = [];
    if (!Array.isArray(r.alvos)) r.alvos = [];
    if (!Array.isArray(r.conj)) r.conj = V.pessoas.filter((p) => p.tipo === 'conjuge').map((p) => p.id);
    if (!r.caps || typeof r.caps !== 'object') r.caps = {};
  }

  // ---------- o tamanho do buraco
  function fundo() {
    const r = RD(), out = [];
    let pts = 0;
    const dv = dividas();
    if (dv > 60000 || V.dinheiro < -25000) { pts += 2; out.push('dívidas que não cabem no salário'); }
    else if (sujo()) { pts += 1; out.push('nome sujo'); }
    if (preso() || V.idade - r.ultPreso <= 2) { pts += 3; out.push(preso() ? 'uma cela' : 'a ficha suja de quem acabou de sair da prisão'); }
    if (V.idade - r.ultDiv <= 3) { pts += 1; out.push('um divórcio recente'); }
    const vic = vicios().filter((k) => V.pers.vicios[k] >= 3);
    if (vic.length) { pts += 2; out.push('um vício que já manda em você'); }
    if (r.semTrab >= 2) { pts += r.semTrab >= 4 ? 3 : 2; out.push(`${r.semTrab} anos sem trabalho`); }
    if (V.st.saude < 35) { pts += 1; out.push('a saúde em frangalhos'); }
    if (V.st.feliz < 25 || V.doencas.includes('depressao')) { pts += 1; out.push('a cabeça pesada'); }
    return { pts, out };
  }

  // ---------- marcos
  const MARCOS = {
    vicio: { nome: 'Largar o vício', feito: () => !vicios().length },
    dividas: { nome: 'Quitar as dívidas', feito: () => dividas() <= 0 && V.dinheiro >= 0 && !sujo() },
    liberdade: { nome: 'Sair da prisão e ficar dois anos limpo(a)', feito: () => !preso() && V.idade - RD().ultPreso >= 2 },
    saude: { nome: 'Recuperar a saúde', feito: () => V.st.saude >= 55 && !V.doencas.length },
    trabalho: { nome: 'Recomeçar a trabalhar', feito: () => ocupado() && !V.aposentado },
    reatar: { nome: 'Reatar com alguém', feito: () => RD().alvos.some((a) => { const p = V.pessoas.find((x) => x.id === a.id); return p && p.vivo && p.rel >= Math.max(60, a.rel + 15); }) || !!RD().caps.reatou },
    ajudar: { nome: 'Ajudar alguém na mesma situação', feito: () => !!RD().caps.ajudou },
  };
  const nomeMarco = (id) => MARCOS[id].nome.replace('limpo(a)', g('limpo', 'limpa'));

  function abrir(f) {
    const r = RD();
    const ids = [];
    if (vicios().length) ids.push('vicio');
    if (dividas() > 0 || V.dinheiro < 0 || sujo()) ids.push('dividas');
    if (preso() || V.idade - r.ultPreso <= 2) ids.push('liberdade');
    if (V.st.saude < 45 && ids.length < 3) ids.push('saude');
    if (!ocupado() || V.idade < 60) ids.push('trabalho');
    ids.push('reatar');
    ids.splice(4);   // no máximo 4 marcos de recuperação (na ordem de urgência) + ajudar alguém
    ['saude', 'trabalho'].forEach((x) => { if (ids.length < 3 && !ids.includes(x)) ids.push(x); });
    ids.push('ajudar');
    r.ativa = true; r.desde = V.idade; r.vezes++; r.caps = {};
    r.marcos = ids.map((id) => ({ id, nome: nomeMarco(id), feito: false, idade: null }));
    // quem dá para reatar: família e amigos com a relação lá embaixo (ou o mais distante)
    const cands = V.pessoas.filter((p) => p.vivo && ['mae', 'pai', 'irmao', 'filho', 'amigo', 'ex', 'conjuge'].includes(p.tipo));
    const baixos = cands.filter((p) => p.rel < 50);
    r.alvos = (baixos.length ? baixos : cands.sort((a, b) => a.rel - b.rel).slice(0, 1)).map((p) => ({ id: p.id, rel: p.rel }));
    if (!r.alvos.length) r.marcos = r.marcos.filter((m) => m.id !== 'reatar');
    reg({ icone: '🕳️', texto: `Chegou ao fundo do poço: ${f.out.slice(0, 3).join(', ')}.`, peso: 3, tipo: 'fundo' });
    add('🕳️ O fundo do poço tem chão. E chão serve para tomar impulso.', 'bad');
  }

  function checarMarcos() {
    const r = RD();
    let novos = 0;
    for (const m of r.marcos) {
      if (m.feito || !MARCOS[m.id]) continue;
      let ok = false;
      try { ok = MARCOS[m.id].feito(); } catch (_) { ok = false; }
      if (!ok) continue;
      m.feito = true; m.idade = V.idade; novos++;
      mod({ feliz: 4 });
      add(`🌱 Volta por cima · ${m.nome}.`, 'good');
      reg({ icone: '🌱', texto: `Volta por cima: ${m.nome.charAt(0).toLowerCase() + m.nome.slice(1)}.`, peso: 2, tipo: 'redencao_marco' });
    }
    if (r.marcos.length && r.marcos.every((m) => m.feito)) {
      r.ativa = false; r.completa = true; r.fim = V.idade;
      mod({ feliz: 15 }); karma(5);
      add(`🌅 Você saiu do fundo do poço. Quem te viu aos ${r.desde} não te reconhece aos ${V.idade}.`, 'big');
      reg({ icone: '🌅', texto: `Deu a volta por cima: do fundo do poço aos ${r.desde} a ${g('renascido', 'renascida')} aos ${V.idade}.`, peso: 5, tipo: 'renascido' });
    }
    return novos;
  }

  // ---------- capítulos (só em ano que já teria decisão: substituem um evento)
  function capitulos() {
    const r = RD();
    if (V.idade - r.ultCap < 1 || preso()) return;
    const falta = (id) => r.marcos.some((m) => m.id === id && !m.feito);
    const feitos = r.marcos.filter((m) => m.feito).length;
    const fim = (k) => { r.caps[k] = (r.caps[k] || 0) + 1; r.ultCap = V.idade; };
    const v = vicios()[0];
    if (falta('vicio') && v && (r.caps.apoio || 0) < 2) {
      pedir({ chave: 'red_apoio', prio: 5, fazer() {
        fim('apoio');
        const nome = (globalThis.__pers && __pers.VICIOS[v]) ? __pers.VICIOS[v].nome.toLowerCase() : v;
        return { titulo: '🪑 Cadeiras em roda', capitulo: 'Volta por cima', classe: 'capitulo redencao',
          texto: `No salão do bairro, toda quinta, uma roda de cadeiras de plástico e café ralo. Gente que também já foi refém ${v === 'celular' ? 'da tela' : `de ${nome}`}. A porta está aberta.`,
          opcoes: [
            { t: 'Entrar e sentar na roda', f: () => { mod({ feliz: 3 }); if (P(0.5)) { V.pers.vicios[v] = 0; V.pers.remissao = V.pers.remissao || {}; V.pers.remissao[v] = true; return `Quinta após quinta, você largou ${v === 'celular' ? 'o celular' : nome}. A roda aplaudiu de pé.`; } return 'Você foi três quintas e faltou na quarta. Mas agora sabe o caminho.'; } },
            { t: 'Isso não é pra mim', f: () => (mod({ feliz: -2 }), 'Você passou reto pela porta. O café ficou esfriando.') },
          ] };
      } });
    }
    if (falta('trabalho') && !V.trab && V.idade < 65 && (r.caps.mao || 0) < 2) {
      const vaga = EMPREGOS.filter((e) => V.idade >= e.idade[0] && V.idade <= e.idade[1] && !requisitos(e).length && e.id !== 'aprendiz').sort((a, b) => a.cargos[0][1] - b.cargos[0][1])[0];
      if (vaga) {
        pedir({ chave: 'red_mao', prio: 5, fazer() {
          fim('mao');
          return { titulo: '🤝 Uma mão estendida', capitulo: 'Volta por cima', classe: 'capitulo redencao',
            texto: `Um conhecido de outros tempos te reconheceu na fila do pão: "Tô precisando de gente em ${vaga.nome.toLowerCase()}. Começa segunda, se quiser. Ninguém vai perguntar do passado."`,
            opcoes: [
              { t: 'Aceitar e chegar antes de todo mundo', f: () => { const [cargo, sal] = vaga.cargos[0]; V.trab = { id: vaga.id, cargo, nivel: 0, salario: sal, anos: 0, anosCargo: 0, desemp: 60 }; if (typeof criarChefe === 'function') criarChefe(V.trab); V.aposentado = false; mod({ feliz: 6 }); return `Segunda-feira, 7h, você estava lá: ${cargo}. O primeiro salário foi emoldurado (em foto).`; } },
              { t: 'Recusar por orgulho', f: () => (mod({ feliz: -3 }), 'Você agradeceu e disse que estava "vendo umas coisas". Não estava.') },
            ] };
        } });
      }
    }
    if (falta('dividas') && (dividas() > 0 || V.dinheiro < 0) && (r.caps.feirao || 0) < 1) {
      pedir({ chave: 'red_feirao', prio: 4, fazer() {
        fim('feirao');
        return { titulo: '🧾 Feirão de renegociação', capitulo: 'Volta por cima', classe: 'capitulo redencao',
          texto: 'Um ginásio inteiro de gente endividada, senha na mão, esperando a vez. No telão: "Quite com até 60% de desconto".',
          opcoes: [
            { t: 'Pegar a senha e encarar a fila', f: () => { if (V.fin && Array.isArray(V.fin.divs)) V.fin.divs.forEach((d) => (d.saldo = Math.round(d.saldo * 0.55))); if (V.dinheiro < 0) V.dinheiro = Math.round(V.dinheiro * 0.55); mod({ feliz: 4 }); return 'Seis horas de fila e um acordo assinado. A dívida ficou com cara de coisa que se paga.'; } },
            { t: 'Ir embora antes de chamarem seu número', f: () => (mod({ feliz: -2 }), 'Você foi embora. O número 418 foi chamado três vezes.') },
          ] };
      } });
    }
    if (falta('reatar') && V.idade - r.desde >= 1 && (r.caps.reatar || 0) < 2) {
      const a = r.alvos.map((x) => V.pessoas.find((p) => p.id === x.id)).find((p) => p && p.vivo);
      if (a) {
        pedir({ chave: 'red_reatar', prio: 4, fazer() {
          fim('reatar');
          return { titulo: `📱 Uma mensagem de ${a.nome}`, capitulo: 'Volta por cima', classe: 'capitulo redencao',
            texto: `Depois de muito tempo, uma mensagem curta de ${a.nome}: "Soube que você tá tentando. Tô torcendo." Os três pontinhos do outro lado ficaram piscando.`,
            opcoes: [
              { t: 'Responder e marcar um café', f: () => { r.caps.reatou = true; a.rel = clamp(a.rel + R(20, 30)); mod({ feliz: 5 }); return `O café com ${a.nome} durou quatro horas. Ninguém falou do passado; ninguém precisou.`; } },
              { t: 'Deixar no vácuo', f: () => { a.rel = clamp(a.rel - 5); return 'Você leu, bloqueou a tela e ficou olhando o teto.'; } },
            ] };
        } });
      }
    }
    if (falta('ajudar') && feitos >= 1 && (r.caps.ajudar || 0) < 4) {
      pedir({ chave: 'red_ajudar', prio: 6, fazer() {
        fim('ajudar');
        return { titulo: '🪜 Alguém lá embaixo', capitulo: 'Volta por cima', classe: 'capitulo redencao',
          texto: 'Um rapaz do bairro está exatamente onde você esteve: devendo, sumido, com o olhar de quem acha que não tem volta. Ninguém melhor que você para dizer que tem.',
          opcoes: [
            { t: 'Estender a mão', f: () => { r.caps.ajudou = true; din(-Math.min(3000, Math.max(0, V.dinheiro))); karma(6); mod({ feliz: 6 }); return 'Você pagou um almoço, contou sua história e passou seu número. Ele ligou no dia seguinte.'; } },
            { t: 'Ainda não estou pronto(a)'.replace('pronto(a)', g('pronto', 'pronta')), f: () => 'Você desviou o olhar. Ainda dói ver o próprio passado andando na rua.' },
          ] };
      } });
    }
  }

  function anoRedencao() {
    const r = RD();
    // memória dos tombos (prisão, divórcio, desemprego)
    if (preso()) r.ultPreso = V.idade;
    const conj = V.pessoas.filter((p) => p.tipo === 'conjuge').map((p) => p.id);
    if (r.conj.some((id) => !conj.includes(id) && (V.pessoas.find((p) => p.id === id) || {}).tipo === 'ex')) r.ultDiv = V.idade;
    r.conj = conj;
    if (V.idade >= 22 && V.idade < 65 && !ocupado() && !preso()) r.semTrab++; else if (ocupado()) r.semTrab = 0;
    if (r.ativa) {
      checarMarcos();
      if (!r.ativa) return;
      if (V.idade - r.desde > 18) {
        r.ativa = false; r.falhou = true; r.fim = V.idade;
        const pct = pctDe(r);
        naoTrilhado(`Aos ${r.desde} você bateu no fundo do poço e subiu ${pct}% do caminho de volta. E se tivesse ido até o fim?`);
        add('🪜 A escada da volta por cima ficou pela metade.', 'dim');
        return;
      }
      capitulos();
      return;
    }
    if (r.completa || r.vezes >= 2 || V.idade < 20) return;
    if (r.fim !== null && V.idade - r.fim < 8) return;
    const f = fundo();
    if (f.pts >= 6 && f.out.length >= 3) abrir(f);
  }
  const pctDe = (r) => (r.marcos.length ? Math.round((r.marcos.filter((m) => m.feito).length / r.marcos.length) * 100) : 0);

  globalThis.REDENCAO = {
    estado() {
      const r = RD();
      if (!r || r.desde === null) return null;
      return { ativa: !!r.ativa, completa: !!r.completa, falhou: !!r.falhou, desde: r.desde, fim: r.fim, pct: pctDe(r),
        marcos: r.marcos.map((m) => ({ id: m.id, nome: m.nome, feito: !!m.feito, idade: m.idade })) };
    },
    fundo: () => (V ? fundo() : null),
  };

  MODULOS.push({
    id: 'redencao',
    init() {
      CONQUISTAS.push({ id: 'red_renascido', icone: '🌅', nome: 'Renascido(a)', desc: 'Sair do fundo do poço e dar a volta por cima', teste: (v) => !!(v.redencao && v.redencao.completa) });
    },
    migrar,
    nascer() { V.redencao = novo(); },
    herdar() { V.redencao = novo(); migrar(); },
    ano() { if (!RD() || V.morto) return; try { anoRedencao(); } catch (e) { console.error('redencao', e); } },
    eixoExtra() {
      const r = RD();
      if (!r || r.desde === null) return null;
      return { trajetoria: r.completa ? 15 : Math.round(pctDe(r) * 0.06) };
    },
    morrer() {
      const c = S.cemiterio[0], r = RD();
      if (c && r && r.desde !== null) c.redencao = { completa: !!r.completa, pct: pctDe(r), desde: r.desde };
    },
  });
})();
