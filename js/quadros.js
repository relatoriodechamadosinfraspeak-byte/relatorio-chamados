/* ============================================================
   IMPORTAR OS RELATÓRIOS MENSAIS EM QUADROS
   (planilhas já prontas, um quadro por local):
   • Índice de Atendimento → ABERTO / ATENDIDO / PENDENTE
   • SLA                    → ABERTO / FECHADO / SLA OK / SLA NOT
   • Tipos de Serviço       → um número por tipo
   O mês vem do nome do arquivo (ex.: "10-2026" ou "Outubro - 2026")
   ou do mês escrito nos quadros.
   ============================================================ */
(function () {
  const MESES = ["JANEIRO", "FEVEREIRO", "MARCO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
  const N = (v) => String(v == null ? "" : v).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
  const mesDe = (v) => MESES.indexOf(N(v).replace(/[^A-Z]/g, ""));
  const num = (v) => { const n = typeof v === "number" ? v : Number(String(v).replace(",", ".")); return isFinite(n) ? n : 0; };

  function tipoRotulo(rot) {
    const t = N(rot);
    if (t === "ABERTO") return { campo: "abertos" };
    if (t === "ATENDIDO") return { campo: "atendidos" };
    if (t === "PENDENTE") return { campo: "pendentes" };
    if (t === "FECHADO") return { campo: "fechados" };
    if (t === "SLA OK") return { campo: "sla_ok" };
    if (t === "SLA NOT") return { campo: "sla_not" };
    if (t.startsWith("%") || t === "TOTAL") return { campo: null };
    const tipo = (window.TIPOS_SERVICO || []).find((x) => N(x) === t);
    if (tipo) return { tipo };
    return { outro: String(rot).trim() };
  }

  function mesDoArquivo(nome) {
    const s = N(nome);
    let m = s.match(/(?:^|[^0-9])(\d{1,2})[-_. ](20\d\d)(?:[^0-9]|$)/);
    if (m && +m[1] >= 1 && +m[1] <= 12) return { mes: +m[1], ano: +m[2] };
    const ano = (s.match(/(20\d\d)/) || [])[1];
    const i = MESES.findIndex((x) => new RegExp("(^|[^A-Z])" + x + "([^A-Z]|$)").test(s.replace(/[^A-Z0-9]+/g, " ")));
    return { mes: i >= 0 ? i + 1 : null, ano: ano ? +ano : null };
  }

  function ler(abas, nomeArquivo) {
    const locais = {}, votosMes = {}, contagem = { indice: 0, sla: 0, tipos: 0 };
    let consolidado = null, anoTitulo = null;
    Object.values(abas).forEach((aba) => {
      const g = aba.grid || [];
      for (let r = 0; r < g.length; r++) {
        const row = g[r] || [];
        for (let c = 0; c < row.length; c++) {
          const v = row[c];
          if (typeof v === "string" && /20\d\d/.test(v) && /[A-Z]/i.test(v) && !anoTitulo) { const a = v.match(/(20\d\d)/); if (a) anoTitulo = +a[1]; }
          if (c === 0 || typeof v !== "string" || mesDe(v) < 0) continue;
          const nome = row[c - 1];
          if (nome == null || String(nome).trim() === "" || mesDe(nome) >= 0) continue;
          votosMes[mesDe(v)] = (votosMes[mesDe(v)] || 0) + 1;
          const q = { campos: {}, tipos: {}, outros: {} };
          const TS = window.TIPOS_SERVICO || [];
          for (let k = r + 1, pos = 0; k < Math.min(g.length, r + 14); k++, pos++) {
            let rot = (g[k] || [])[c - 1];
            const val = (g[k] || [])[c];
            const vazioRot = rot == null || String(rot).trim() === "";
            if (vazioRot && (val == null || val === "")) break;
            if (typeof val === "string" && mesDe(val) >= 0) break; // começou o quadro de baixo
            // rótulo apagado na planilha: usa a posição (mesma ordem dos tipos), se o quadro for de tipos
            if (vazioRot) { if (Object.keys(q.tipos).length === pos && TS[pos]) rot = TS[pos]; else continue; }
            const t = tipoRotulo(rot);
            if (t.campo) q.campos[t.campo] = num(val);
            else if (t.tipo) q.tipos[t.tipo] = num(val);
            else if (t.outro) q.outros[t.outro] = num(val);
          }
          if (/CONSOLIDADO/.test(N(nome))) { consolidado = q; continue; }
          const local = Parser.localPadrao(String(nome).trim());
          locais[local] = locais[local] || { campos: {}, tipos: {} };
          Object.assign(locais[local].campos, q.campos);
          Object.assign(locais[local].tipos, q.tipos);
          if ("sla_ok" in q.campos || "sla_not" in q.campos) contagem.sla++;
          else if ("atendidos" in q.campos || "pendentes" in q.campos) contagem.indice++;
          else if (Object.keys(q.tipos).length) contagem.tipos++;
        }
      }
    });
    const tipo = Object.entries(contagem).sort((a, b) => b[1] - a[1])[0];
    if (!tipo || !tipo[1]) return null;
    const doArq = mesDoArquivo(nomeArquivo || "");
    const mesQuadros = +(Object.entries(votosMes).sort((a, b) => b[1] - a[1])[0] || [-1])[0] + 1;
    const mes = doArq.mes || (mesQuadros > 0 ? mesQuadros : null);
    const ano = doArq.ano || anoTitulo || null;
    const tot = { abertos: 0, atendidos: 0, pendentes: 0, sla_ok: 0, sla_not: 0, tipos: 0 };
    Object.values(locais).forEach((l) => { ["abertos", "atendidos", "pendentes", "sla_ok", "sla_not"].forEach((k) => (tot[k] += l.campos[k] || 0)); tot.tipos += Object.values(l.tipos).reduce((a, b) => a + b, 0); });
    return { tipo: tipo[0], mes, ano, mesQuadros: mesQuadros > 0 ? mesQuadros : null, locais, consolidado, totais: tot };
  }

  /* junta os quadros lidos com o que já está gravado do mês */
  function mesclar(existentes, leituras) {
    const grupos = {};
    (existentes || []).forEach((l) => (grupos[l.local] = { grupo: l.local, ordem: l.ordem, abertos: l.abertos || 0, atendidos: l.atendidos || 0, pendentes: l.pendentes || 0, sla_ok: l.sla_ok || 0, sla_not: l.sla_not || 0, sem_sla: l.sem_sla || 0, tipos: { ...(l.tipos || {}) } }));
    const temIndice = leituras.some((x) => x.tipo === "indice");
    leituras.forEach((x) => Object.entries(x.locais).forEach(([local, d]) => {
      const g = (grupos[local] = grupos[local] || { grupo: local, ordem: null, abertos: 0, atendidos: 0, pendentes: 0, sla_ok: 0, sla_not: 0, sem_sla: 0, tipos: {} });
      if (x.tipo === "indice") ["abertos", "atendidos", "pendentes"].forEach((k) => { if (k in d.campos) g[k] = d.campos[k]; });
      if (x.tipo === "sla") {
        ["sla_ok", "sla_not"].forEach((k) => { if (k in d.campos) g[k] = d.campos[k]; });
        if (!temIndice && "abertos" in d.campos && !g.abertos) g.abertos = d.campos.abertos;
      }
      if (x.tipo === "tipos") g.tipos = { ...d.tipos };
    }));
    const ordemRegras = (window.REGRAS_LOCAIS || []).map((r) => r.local);
    const lista = Object.values(grupos).sort((a, b) => {
      const ia = ordemRegras.indexOf(a.grupo), ib = ordemRegras.indexOf(b.grupo);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.grupo.localeCompare(b.grupo, "pt-BR");
    });
    lista.forEach((g, i) => (g.ordem = i + 1));
    const totais = { abertos: 0, atendidos: 0, pendentes: 0, sla_ok: 0, sla_not: 0, sem_sla: 0, tipos: {} };
    lista.forEach((g) => {
      ["abertos", "atendidos", "pendentes", "sla_ok", "sla_not", "sem_sla"].forEach((k) => (totais[k] += g[k] || 0));
      Object.entries(g.tipos).forEach(([t, v]) => (totais.tipos[t] = (totais.tipos[t] || 0) + v));
    });
    return { grupos: lista, totais };
  }

  window.Quadros = { ler, mesclar, mesDoArquivo };
})();
