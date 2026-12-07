/* ============================================================
   CHAMADOS POR ESTAÇÃO BRT (Leste-Oeste e Norte-Sul)
   • Meses com os chamados gravados no sistema: a conta é feita
     direto dos chamados (só "Fechado", por Edifício e Tipo).
   • Meses anteriores: vêm das planilhas BRT antigas importadas.
   ============================================================ */
(function () {
  const MESES = ["JANEIRO", "FEVEREIRO", "MARCO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
  const linhas = () => window.ESTACOES_BRT || {};
  const tipos = () => window.TIPOS_SERVICO || [];

  // texto comparável: sem acento, maiúsculo, só letras/números, números sem zero à esquerda
  const chaveTxt = (v) => " " + String(v == null ? "" : v).normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim().split(" ").map((p) => (/^\d+$/.test(p) ? String(+p) : p)).join(" ") + " ";

  let cache = null;
  function indice() {
    if (cache) return cache;
    cache = [];
    Object.entries(linhas()).forEach(([lk, L]) => L.locais.filter((l) => l.nome).forEach((loc) => loc.busca.forEach((b) => cache.push({ linha: lk, nome: loc.nome, termo: chaveTxt(b) }))));
    // termos mais longos primeiro (mais específicos)
    cache.sort((a, b) => b.termo.length - a.termo.length);
    return cache;
  }
  function localDe(texto) {
    const t = chaveTxt(texto);
    const achou = indice().find((x) => t.includes(x.termo));
    return achou ? { linha: achou.linha, nome: achou.nome } : null;
  }
  function tipoDe(rotulo) {
    const t = chaveTxt(rotulo);
    return tipos().find((x) => chaveTxt(x) === t) || null;
  }
  const bonito = (t) => { const s = String(t).trim().replace(/\s+/g, " "); return s.charAt(0).toUpperCase() + s.slice(1); };
  const vazioLinha = () => {
    const o = {}; Object.entries(linhas()).forEach(([k, L]) => { o[k] = {}; L.locais.filter((l) => l.nome).forEach((l) => { o[k][l.nome] = {}; tipos().forEach((t) => (o[k][l.nome][t] = 0)); }); });
    return o;
  };

  /* conta a partir dos chamados gravados no sistema */
  function contarChamados(chamados) {
    const r = vazioLinha();
    let n = 0;
    (chamados || []).forEach((c) => {
      if (Parser.situacao(c.estado) !== "atendido") return;
      if (c.escopo && !String(c.escopo).split(",").includes("tipos")) return;
      const loc = localDe(c.edificio);
      if (!loc) return;
      const t = c.servico || Parser.tipoServico?.(c.tipo);
      const q = r[loc.linha][loc.nome];
      q[t] = (q[t] || 0) + 1; n++;
    });
    return { dados: r, total: n };
  }

  /* detalhe por tipo e subtipo (3º pedaço do Tipo: "… - Elétrica - Quadros Elétricos"), os dois eixos juntos */
  function detalharChamados(chamados) {
    const r = {};
    let n = 0;
    (chamados || []).forEach((c) => {
      if (Parser.situacao(c.estado) !== "atendido") return;
      if (c.escopo && !String(c.escopo).split(",").includes("tipos")) return;
      if (!localDe(c.edificio)) return;
      const t = c.servico || Parser.tipoServico?.(c.tipo);
      const partes = String(c.tipo || "").split(" - ").map((x) => x.trim()).filter(Boolean);
      const sub = partes.length >= 3 ? partes.slice(2).join(" - ") : "";
      const g = (r[t] = r[t] || { total: 0, sub: {} });
      g.total++; g.sub[sub] = (g.sub[sub] || 0) + 1; n++;
    });
    return { tipos: r, total: n };
  }

  /* lê uma planilha BRT antiga (uma aba por mês) */
  // mês mais citado nos cabeçalhos dos quadros (para planilhas de um mês só)
  function mesDosQuadros(g) {
    const votos = {};
    g.forEach((row) => (row || []).forEach((v) => { if (typeof v === "string") { const i = MESES.indexOf(chaveTxt(v).trim()); if (i >= 0) votos[i] = (votos[i] || 0) + 1; } }));
    const m = Object.entries(votos).sort((a, b) => b[1] - a[1])[0];
    return m ? +m[0] : -1;
  }
  function lerPlanilha(abas, ano, mesForcado) {
    const meses = [];
    const nomesAbas = Object.keys(abas);
    const temAbaDeMes = nomesAbas.some((n) => MESES.indexOf(chaveTxt(n).trim()) >= 0);
    Object.entries(abas).forEach(([nomeAba, aba]) => {
      let mi = MESES.indexOf(chaveTxt(nomeAba).trim());
      // planilha de um mês só (ex.: aba "Estação Leste Oeste"): o mês vem dos quadros
      if (mi < 0 && !temAbaDeMes && /^(DADOS|LOCAIS)$/i.test(nomeAba.trim()) === false) mi = mesForcado != null ? mesForcado - 1 : mesDosQuadros(aba.grid || []);
      if (mi < 0) return;
      const g = aba.grid || [];
      const est = {}, desconhecidos = new Set();
      let totalPlanilha = null, linhaVotos = {};
      for (let r = 0; r < g.length; r++) {
        const row = g[r] || [];
        for (let c = 1; c < row.length; c++) {
          const v = row[c];
          if (typeof v !== "string" || MESES.indexOf(chaveTxt(v).trim()) < 0) continue;
          const nome = row[c - 1];
          if (nome == null || String(nome).trim() === "") continue;
          if (/CONSOLIDADO/i.test(String(nome))) {
            for (let k = r + 1; k < Math.min(g.length, r + 15); k++) if (/^\s*TOTAL\s*$/i.test(String((g[k] || [])[c - 1] || ""))) { totalPlanilha = +((g[k] || [])[c]) || 0; break; }
            continue;
          }
          const loc = localDe(nome);
          const vals = {};
          for (let k = r + 1; k < Math.min(g.length, r + 12); k++) {
            const rot = (g[k] || [])[c - 1];
            if (rot == null || String(rot).trim() === "") break;
            if (/^\s*TOTAL\s*$/i.test(String(rot))) continue;
            // tipos atuais viram o nome padrão; os antigos (Civil, Pintura, Outros…) ficam como estão
            const t = tipoDe(rot) || bonito(rot);
            const n = Number((g[k] || [])[c]);
            vals[t] = (vals[t] || 0) + (isFinite(n) ? n : 0);
          }
          const soma = Object.values(vals).reduce((a, b) => a + b, 0);
          if (!loc) { if (soma) desconhecidos.add(String(nome).trim()); continue; }
          linhaVotos[loc.linha] = (linhaVotos[loc.linha] || 0) + 1;
          est[loc.nome] = est[loc.nome] || {};
          Object.entries(vals).forEach(([t, n]) => (est[loc.nome][t] = (est[loc.nome][t] || 0) + n));
        }
      }
      const linha = Object.entries(linhaVotos).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
      const total = Object.values(est).reduce((s, o) => s + Object.values(o).reduce((a, b) => a + b, 0), 0);
      const numeros = g.reduce((s, row) => s + (row || []).filter((v) => typeof v === "number").length, 0);
      // aba "de fórmulas" = calculada a partir da aba DADOS (que guarda um mês só)
      const deFormulas = (aba.formulas || 0) > 0 && (aba.formulas || 0) >= numeros * 0.5;
      meses.push({ ano, mes: mi + 1, aba: nomeAba, linha, estacoes: est, total, totalPlanilha, deFormulas, desconhecidos: [...desconhecidos] });
    });
    meses.sort((a, b) => a.mes - b.mes);
    // abas com fórmulas usam a aba DADOS (que tem um mês só): repetidas = cópia de outra
    const vistos = {};
    let primeiraFormula = null;
    meses.forEach((m) => {
      if (!m.total) { m.situacao = "vazio"; return; }
      if (m.deFormulas) {
        if (primeiraFormula) { m.situacao = "formula"; m.repeteDe = primeiraFormula; return; }
        primeiraFormula = m.aba;
      }
      const assin = JSON.stringify(Object.keys(m.estacoes).sort().map((k) => [k, m.estacoes[k]]));
      if (vistos[assin]) { m.situacao = "repetido"; m.repeteDe = vistos[assin]; return; }
      vistos[assin] = m.aba;
      m.situacao = "ok";
    });
    const linhaGeral = Object.entries(meses.reduce((o, m) => { if (m.linha) o[m.linha] = (o[m.linha] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    return { linha: linhaGeral, meses };
  }

  /* linhas para gravar (uma por estação × tipo) */
  function paraGravar(m, linha) {
    const out = [];
    Object.entries(m.estacoes).forEach(([est, o]) => Object.entries(o).forEach(([t, q]) => { if (q) out.push({ ano: m.ano, mes: m.mes, linha, estacao: est, tipo: t, quantidade: q }); }));
    return out;
  }
  /* linhas gravadas → { estacao: { tipo: n } } */
  function deGravadas(rows) {
    const o = {};
    rows.forEach((r) => { o[r.estacao] = o[r.estacao] || {}; o[r.estacao][r.tipo] = (o[r.estacao][r.tipo] || 0) + (r.quantidade || 0); });
    return o;
  }

  /* grupos na ordem da lista: cada terminal abre um grupo com as estações abaixo dele.
     extras = locais com dados que não estão na lista (ficam num grupo "Outros") */
  function grupos(linha, extras) {
    const L = linhas()[linha]; const gs = [];
    L.locais.forEach((l) => {
      if (!l.nome) { gs.push({ titulo: l.grupo, nomes: [] }); return; }
      if (l.terminal || !gs.length) gs.push({ titulo: l.nome, terminal: !!l.terminal, nomes: [] });
      gs[gs.length - 1].nomes.push(l.nome);
    });
    const conhecidos = new Set(L.locais.filter((l) => l.nome).map((l) => l.nome));
    const fora = (extras || []).filter((n) => !conhecidos.has(n));
    if (fora.length) gs.push({ titulo: "Outros", nomes: fora });
    return gs.filter((g) => g.nomes.length);
  }

  window.BRT = { grupos, detalharChamados, localDe, tipoDe, contarChamados, lerPlanilha, paraGravar, deGravadas, chaveTxt };
})();
