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
  const num = (v) => {
    if (typeof v === "number") return v;
    let t = String(v == null ? "" : v).trim().replace(/%$/, "");
    if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ""); // 1.268
    const n = Number(t.replace(",", ".")); return isFinite(n) ? n : 0;
  };

  const ANT = () => window.TIPOS_ANTIGOS || [];
  // tipos que só existem na classificação antiga → a planilha é do modelo antigo
  const SO_ANTIGOS = () => ANT().filter((x) => !(window.TIPOS_SERVICO || []).some((y) => N(y) === N(x.nome))).map((x) => N(x.nome));
  function tipoRotulo(rot, antigo) {
    const t = N(rot);
    if (t === "ABERTO") return { campo: "abertos" };
    if (t === "ATENDIDO") return { campo: "atendidos" };
    if (t === "PENDENTE") return { campo: "pendentes" };
    if (t === "FECHADO") return { campo: "fechados" };
    if (t === "SLA OK") return { campo: "sla_ok" };
    if (t === "SLA NOT") return { campo: "sla_not" };
    if (t.startsWith("%") || t === "TOTAL") return { campo: null };
    if (antigo) { const a = ANT().find((x) => N(x.nome) === t); if (a) return { tipo: a.nome }; }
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
    const so = SO_ANTIGOS();
    const antigo = Object.values(abas).some((a) => (a.grid || []).some((row) => (row || []).some((v) => typeof v === "string" && so.includes(N(v)))));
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
          for (let k = r + 1, pos = 0; k < Math.min(g.length, r + 30); k++, pos++) {
            let rot = (g[k] || [])[c - 1];
            const val = (g[k] || [])[c];
            const vazioRot = rot == null || String(rot).trim() === "";
            if (vazioRot && (val == null || val === "")) break;
            if (typeof val === "string" && mesDe(val) >= 0) break; // começou o quadro de baixo
            // rótulo apagado na planilha: usa a posição (mesma ordem dos tipos), se o quadro for de tipos
            if (vazioRot) { if (Object.keys(q.tipos).length === pos && TS[pos]) rot = TS[pos]; else continue; }
            const t = tipoRotulo(rot, antigo);
            if (t.campo) q.campos[t.campo] = num(val);
            else if (t.tipo) q.tipos[t.tipo] = (q.tipos[t.tipo] || 0) + num(val);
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
    return { tipo: tipo[0], antigo, mes, ano, mesQuadros: mesQuadros > 0 ? mesQuadros : null, locais, consolidado, totais: tot };
  }

  /* junta os quadros lidos com o que já está gravado do mês */
  function mesclar(existentes, leituras) {
    const grupos = {};
    (existentes || []).forEach((l) => (grupos[l.local] = { grupo: l.local, ordem: l.ordem, abertos: l.abertos || 0, atendidos: l.atendidos || 0, pendentes: l.pendentes || 0, sla_ok: l.sla_ok || 0, sla_not: l.sla_not || 0, sem_sla: l.sem_sla || 0, tipos: { ...(l.tipos || {}) } }));
    leituras.forEach((x) => Object.entries(x.locais).forEach(([local, d]) => {
      const g = (grupos[local] = grupos[local] || { grupo: local, ordem: null, abertos: 0, atendidos: 0, pendentes: 0, sla_ok: 0, sla_not: 0, sem_sla: 0, tipos: {} });
      if (x.tipo === "indice") ["abertos", "atendidos", "pendentes"].forEach((k) => { if (k in d.campos) g[k] = d.campos[k]; });
      if (x.tipo === "sla") {
        ["sla_ok", "sla_not"].forEach((k) => { if (k in d.campos) g[k] = d.campos[k]; });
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

  /* ---------- PDF: lê o texto da página e remonta linhas e células ---------- */
  const URL_PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
  const URL_PDFJS_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
  let pdfjsProm = null;
  function carregarPdfjs() {
    if (!pdfjsProm) pdfjsProm = import(URL_PDFJS).then((m) => { m.GlobalWorkerOptions.workerSrc = URL_PDFJS_WORKER; return m; })
      .catch((e) => { pdfjsProm = null; throw new Error("Não foi possível carregar o leitor de PDF. Verifique a internet e tente de novo."); });
    return pdfjsProm;
  }
  // itens de texto → linhas (mesma altura) → células (palavras próximas viram uma célula só)
  function gradeDoTexto(itens) {
    const its = itens.filter((i) => i.s && i.s.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
    const linhas = [];
    its.forEach((i) => {
      const tol = Math.max(1.5, i.h * 0.4);
      let ln = linhas.find((l) => Math.abs(l.y - i.y) <= tol);
      if (!ln) { ln = { y: i.y, itens: [] }; linhas.push(ln); }
      ln.itens.push(i);
    });
    linhas.sort((a, b) => b.y - a.y);
    const valor = (s) => { const t = s.trim(); return /^\d{1,3}(\.\d{3})*$/.test(t) ? +t.replace(/\./g, "") : t; };
    const celulas = linhas.map((l) => {
      const cel = [];
      l.itens.sort((a, b) => a.x - b.x).forEach((i) => {
        const ult = cel[cel.length - 1];
        if (ult && i.x - ult.fim < Math.max(2, i.h * 0.6)) { ult.s += (i.x - ult.fim > 0.5 ? " " : "") + i.s.trim(); ult.fim = i.x + i.w; }
        else cel.push({ s: i.s.trim(), ini: i.x, fim: i.x + i.w });
      });
      return cel;
    });
    // colunas: o mês de cada cabeçalho (NOME | MÊS) marca a coluna dos números de um quadro;
    // o texto à esquerda dela é o rótulo. Assim um rótulo apagado não "empurra" os números.
    const ancoras = [];
    celulas.forEach((cel) => cel.forEach((c, k) => {
      if (k > 0 && mesDe(c.s) >= 0 && mesDe(cel[k - 1].s) < 0) { const x = (c.ini + c.fim) / 2; if (!ancoras.some((a) => Math.abs(a - x) < 15)) ancoras.push(x); }
    }));
    if (!ancoras.length) return celulas.map((cel) => cel.map((c) => valor(c.s)));
    ancoras.sort((a, b) => a - b);
    return celulas.map((cel) => {
      const row = [];
      const por = (i, v) => { if (row[i] == null) row[i] = v; else row[i] = String(row[i]) + " " + v; };
      cel.forEach((c) => {
        const v = valor(c.s), centro = (c.ini + c.fim) / 2;
        const ehValor = typeof v === "number" || /^[\d.,]+%?$/.test(c.s) || mesDe(c.s) >= 0;
        if (ehValor) {
          let best = 0; ancoras.forEach((a, i) => { if (Math.abs(a - centro) < Math.abs(ancoras[best] - centro)) best = i; });
          por(2 * best + 1, v);
        } else {
          let i = ancoras.findIndex((a) => a > c.fim);
          if (i < 0) i = ancoras.length - 1;
          por(2 * i, v);
        }
      });
      for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = null;
      return row;
    });
  }
  async function abasDoPdf(file) {
    const pdfjs = await carregarPdfjs();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const abas = {};
    for (let p = 1; p <= doc.numPages; p++) {
      const tc = await (await doc.getPage(p)).getTextContent();
      const itens = tc.items.map((i) => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || i.height || 8 }));
      abas["Página " + p] = { grid: gradeDoTexto(itens), formulas: 0 };
    }
    return abas;
  }

  window.Quadros = { ler, mesclar, mesDoArquivo, abasDoPdf, gradeDoTexto };
})();
