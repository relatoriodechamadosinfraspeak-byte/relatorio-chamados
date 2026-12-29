/* ============================================================
   RELATÓRIO DE CHAMADOS — telas do sistema
   ============================================================ */
(function () {
  const C = window.CONFIG || {};
  const MESES = Parser.MESES_PT;
  // cores da marca RedeMob: verde, laranja, grafite
  const CORES = ["#5e9e1e", "#e8890c", "#3f474f", "#f5b412", "#8f9898", "#c0d00a"];
  const COR_ATEND = "#5e9e1e", COR_PEND = "#e8890c", COR_SEM = "#b5bcc2", COR_RUIM = "#d92d20";
  const META_SLA = C.META_SLA || 90, META_AT = C.META_ATENDIMENTO || 90;

  const S = { usuario: null, meses: [], producao: [], sel: null, aba: "painel", graficos: [], cacheLocais: {}, cacheChamados: {} };
  const $ = (s, r = document) => r.querySelector(s);
  const conteudo = $("#conteudo");

  /* ---------------- utilidades ---------------- */
  const fmt = (n) => (n == null || isNaN(n) ? "—" : Number(n).toLocaleString("pt-BR"));
  const pct = (a, b) => (b ? (a / b) * 100 : null);
  const fmtPct = (v, d = 1) => (v == null || isNaN(v) ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) + "%");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nomeMes = (a, m) => (m ? `${MESES[m - 1]}/${a}` : `Geral ${a}`);
  const curtoMes = (a, m) => `${MESES[m - 1].slice(0, 3)}/${String(a).slice(2)}`;
  const chave = (a, m) => a * 100 + m;
  const pctAtend = (x) => pct(x.atendidos, x.abertos);
  const pctSla = (x) => pct(x.sla_ok, (x.sla_ok || 0) + (x.sla_not || 0));
  const seloPct = (v, meta) => (v == null ? '<span class="selo neutro">—</span>' : `<span class="selo ${v >= meta ? "bom" : "ruim"}">${fmtPct(v)}</span>`);
  const html = (s) => { const t = document.createElement("template"); t.innerHTML = s.trim(); return t.content.firstElementChild; };

  function limparGraficos() { S.graficos.forEach((g) => g.destroy()); S.graficos = []; }
  function grafico(canvas, cfg) {
    if (!window.Chart) { canvas.parentElement.innerHTML = '<div class="aviso alerta">Gráfico indisponível (sem internet para carregar a biblioteca).</div>'; return; }
    const g = new Chart(canvas, cfg); S.graficos.push(g); return g;
  }
  if (window.Chart) {
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.font.size = 14;
    Chart.defaults.color = "#5b6270";
    Chart.defaults.borderColor = "#e8ebf0";
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.titleFont = { size: 14, weight: "bold" };
    Chart.defaults.plugins.tooltip.bodyFont = { size: 14 };
    Chart.defaults.maintainAspectRatio = false;
  }
  const eixoX = (extra = {}) => ({ grid: { display: false }, ticks: { autoSkip: false, maxRotation: 60 }, ...extra });
  const barraOpts = { borderRadius: 4, borderSkipped: "start", maxBarThickness: 34, borderWidth: 0 };

  /* tabela ordenável */
  function tabela(alvo, { colunas, linhas, rodape, aoClicar, ordemInicial }) {
    let ord = ordemInicial || null, asc = false;
    const desenhar = () => {
      let ls = [...linhas];
      if (ord != null) {
        const c = colunas[ord];
        const v = (l) => (c.valor ? c.valor(l) : l[c.k]);
        ls.sort((a, b) => {
          const x = v(a), y = v(b);
          if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
          const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "pt-BR");
          return asc ? r : -r;
        });
      }
      alvo.innerHTML = `<div class="tabela-wrap"><table>
        <thead><tr>${colunas.map((c, i) => `<th data-i="${i}" class="${c.num ? "num" : ""} ${ord === i ? "ord" + (asc ? " asc" : "") : ""}">${c.t}</th>`).join("")}</tr></thead>
        <tbody>${ls.map((l, i) => `<tr data-i="${linhas.indexOf(l)}" class="${aoClicar ? "clicavel" : ""}">${colunas.map((c) => `<td class="${c.num ? "num" : ""} ${c.cls || ""}" ${c.estilo ? `style="${c.estilo(l)}"` : ""}>${c.fmt ? c.fmt(l) : esc(l[c.k])}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${colunas.length}" class="mudo" style="text-align:center;padding:24px">Nenhum registro.</td></tr>`}</tbody>
        ${rodape ? `<tfoot><tr>${colunas.map((c) => `<td class="${c.num ? "num" : ""}">${rodape[c.k] != null ? rodape[c.k] : ""}</td>`).join("")}</tr></tfoot>` : ""}
      </table></div>`;
      alvo.querySelectorAll("th").forEach((th) => th.addEventListener("click", () => { const i = +th.dataset.i; if (ord === i) asc = !asc; else { ord = i; asc = false; } desenhar(); }));
      if (aoClicar) alvo.querySelectorAll("tbody tr[data-i]").forEach((tr) => tr.addEventListener("click", () => aoClicar(linhas[+tr.dataset.i])));
    };
    desenhar();
  }

  function abrirModal(conteudoHtml) {
    $("#modalCorpo").innerHTML = `<button class="fechar" id="fecharModal">✕ Fechar</button>` + conteudoHtml;
    $("#modal").classList.remove("oculto");
    $("#fecharModal").onclick = fecharModal;
  }
  function fecharModal() { $("#modal").classList.add("oculto"); }
  $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") fecharModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharModal(); });

  function baixarCSV(nome, cab, linhas) {
    const q = (v) => { const s = String(v == null ? "" : v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const txt = "﻿" + [cab.map(q).join(";"), ...linhas.map((l) => l.map(q).join(";"))].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" }));
    a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* relatórios no formato das planilhas mensais (PDF e Excel) */
  function ligarRelatorios(tipo, obterDados) {
    document.querySelectorAll("[data-rel]").forEach((b) => (b.onclick = async () => {
      const txt = b.textContent; b.disabled = true; b.textContent = "Gerando…";
      try { await Relatorios.gerar(tipo, b.dataset.rel, await obterDados()); }
      catch (e) { console.error(e); alert("Não foi possível gerar o relatório: " + e.message); }
      finally { b.disabled = false; b.textContent = txt; }
    }));
  }

  /* ---------------- dados ---------------- */
  async function carregar() {
    S.meses = (await DB.listarMeses()).map((m) => ({ ...m, tipos: m.tipos || {} }));
    S.producao = await DB.listarProducao();
    S.cacheLocais = {}; S.cacheChamados = {};
    const sel = $("#selMes");
    const lista = [...S.meses].sort((a, b) => chave(b.ano, b.mes) - chave(a.ano, a.mes));
    sel.innerHTML = lista.length ? lista.map((m) => `<option value="${m.ano}-${m.mes}">${nomeMes(m.ano, m.mes)}${m.origem === "dados" ? "" : " (resumo)"}</option>`).join("") : '<option value="">Nenhum mês importado</option>';
    if (lista.length) {
      const atual = S.sel && lista.find((m) => m.ano === S.sel.ano && m.mes === S.sel.mes);
      S.sel = atual || lista[0];
      sel.value = `${S.sel.ano}-${S.sel.mes}`;
    } else S.sel = null;
  }
  async function locaisDe(ano, mes) {
    if (!mes) return locaisDoAno(ano);
    const k = chave(ano, mes);
    if (!S.cacheLocais[k]) S.cacheLocais[k] = await DB.obterLocais(ano, mes);
    return S.cacheLocais[k];
  }
  async function chamadosDe(ano, mes) {
    const k = chave(ano, mes);
    if (!S.cacheChamados[k]) S.cacheChamados[k] = await DB.obterChamados(ano, mes);
    return S.cacheChamados[k];
  }
  const mesAnterior = (m) => S.meses.filter((x) => chave(x.ano, x.mes) < chave(m.ano, m.mes)).sort((a, b) => chave(b.ano, b.mes) - chave(a.ano, a.mes))[0];
  const prodDoMes = (a, m) => S.producao.filter((p) => p.ano === a && p.mes === m).sort((x, y) => y.quantidade - x.quantidade);

  function semDados() {
    conteudo.innerHTML = `<div class="cartao vazio"><div class="grande">Ainda não há dados</div>
      <p>Vá em <b>⬆ Importar Planilha</b> e envie o arquivo do Relatório de Chamados (.xlsx).<br>O sistema lê as abas automaticamente.</p>
      <button class="primario" id="irImportar">Importar planilha</button> ${["locais", "sla", "tipos"].includes(S.aba) ? botaoQuadros().replace("primario sem-imprimir", "sem-imprimir") : ""}</div>`;
    $("#irImportar").onclick = () => trocarAba("importar");
  }

  /* ---------------- navegação ---------------- */
  const TELAS = { painel: rPainel, locais: rLocais, sla: rSla, tipos: rTipos, producao: rProducao, evolucao: rEvolucao, chamados: rChamados, semanal: () => rSemanal(), brt: rBrt, estoque: rEstoque, ajustes: rAjustes, importar: rImportar };
  async function trocarAba(aba) {
    S.aba = aba;
    document.querySelectorAll("#abas button").forEach((b) => b.classList.toggle("ativa", b.dataset.aba === aba));
    limparGraficos();
    conteudo.innerHTML = '<div class="vazio">Carregando…</div>';
    try {
      if (!S.adm && ["importar", "ajustes"].includes(aba)) aba = S.aba = "painel";
      if (!S.sel && !["importar", "producao", "semanal", "brt", "estoque"].includes(aba)) return semDados();
      await TELAS[aba]();
    } catch (e) {
      console.error(e);
      conteudo.innerHTML = `<div class="aviso erro">Erro ao carregar: ${esc(e.message)}</div>`;
    }
  }
  document.querySelectorAll("#abas button").forEach((b) => b.addEventListener("click", () => trocarAba(b.dataset.aba)));
  $("#selMes").addEventListener("change", (e) => {
    const [a, m] = e.target.value.split("-").map(Number);
    S.sel = S.meses.find((x) => x.ano === a && x.mes === m);
    trocarAba(S.aba === "importar" ? "painel" : S.aba);
  });
  $("#btnImprimir").onclick = () => window.print();

  /* =================== PAINEL =================== */
  async function rPainel() {
    const m = S.sel, ant = mesAnterior(m);
    const locais = await locaisDe(m.ano, m.mes);
    const prod = prodDoMes(m.ano, m.mes);
    const variacao = (atual, antes, invertido, ehPct) => {
      if (!ant || atual == null || antes == null) return "";
      const d = atual - antes;
      if (Math.abs(d) < 0.05) return `<div class="var">= ${curtoMes(ant.ano, ant.mes)}</div>`;
      const bom = invertido ? d < 0 : d > 0;
      const txt = ehPct ? fmtPct(Math.abs(d)).replace("%", " p.p.") : fmt(Math.abs(d));
      return `<div class="var"><span class="${bom ? "sobe" : "desce"}">${d > 0 ? "▲" : "▼"} ${txt}</span> vs ${curtoMes(ant.ano, ant.mes)}</div>`;
    };
    let detPend = "";
    if (m.origem === "dados") {
      const est = {}; (await chamadosDe(m.ano, m.mes)).forEach((c) => { if (Parser.situacao(c.estado) === "fora") est[c.estado || "—"] = (est[c.estado || "—"] || 0) + 1; });
      const ks = Object.entries(est).sort((a, b) => b[1] - a[1]);
      if (ks.length) detPend = `<div class="var">Fora do ABERTO: ${ks.map(([k, v]) => `${esc(k)} ${fmt(v)}`).join(" · ")}</div>`;
    }
    const kpi = (rot, val, varh, dest) => `<div class="kpi ${dest ? "destaque" : ""}"><div class="rot">${rot}</div><div class="val">${val}</div>${varh || ""}</div>`;
    const pa = pctAtend(m), ps = pctSla(m);
    conteudo.innerHTML = `
      <div class="cabecalho-pag"><h2>Painel — ${nomeMes(m.ano, m.mes)}</h2>
        ${m.origem === "dados" ? '<span class="selo info">calculado das abas DADOS</span>' : '<span class="selo neutro">valores da aba de resumo do mês</span>'}</div>
      <div class="kpis">
        ${kpi("Chamados abertos", fmt(m.abertos), variacao(m.abertos, ant && ant.abertos), true)}
        ${kpi("Atendidos (fechados)", fmt(m.atendidos), variacao(m.atendidos, ant && ant.atendidos))}
        ${kpi("Pendentes (em resolução)", fmt(m.pendentes), variacao(m.pendentes, ant && ant.pendentes, true) + detPend)}
        ${kpi("% Atendimento", fmtPct(pa), variacao(pa, ant && pctAtend(ant), false, true), true)}
        ${kpi("SLA cumprido", fmt(m.sla_ok), variacao(m.sla_ok, ant && ant.sla_ok))}
        ${kpi("SLA não cumprido", fmt(m.sla_not), variacao(m.sla_not, ant && ant.sla_not, true))}
        ${kpi("Sem SLA", fmt(m.sem_sla))}
        ${kpi("% SLA", fmtPct(ps), variacao(ps, ant && pctSla(ant), false, true), true)}
      </div>
      <div class="grade g2">
        <div class="cartao"><h3>Tipos de serviço</h3><div class="sub">Quantidade de chamados por tipo no mês</div><div class="grafico"><canvas id="gTipos"></canvas></div></div>
        <div class="cartao"><h3>Situação do SLA</h3><div class="sub">Chamados fechados dentro e fora do prazo</div><div class="grafico"><canvas id="gSla"></canvas></div></div>
        <div class="cartao"><h3>Locais com mais chamados</h3><div class="sub">Os 12 locais com mais chamados abertos — atendidos e pendentes</div>
          <div class="legenda-simples"><span><i style="background:${COR_ATEND}"></i>Atendidos</span><span><i style="background:${COR_PEND}"></i>Pendentes</span></div>
          <div class="grafico medio"><canvas id="gLocais"></canvas></div></div>
        <div class="cartao"><h3>Produtividade da equipe</h3><div class="sub">Chamados atendidos por colaborador ${prod.length ? "" : "— sem dados para este mês"}</div><div class="grafico medio"><canvas id="gProd"></canvas></div></div>
      </div>`;

    const tipos = Object.entries(m.tipos || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    grafico($("#gTipos"), { type: "bar", data: { labels: tipos.map((t) => t[0]), datasets: [{ label: "Chamados", data: tipos.map((t) => t[1]), backgroundColor: COR_ATEND, ...barraOpts }] },
      options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { y: { grid: { display: false } }, x: { beginAtZero: true } } } });

    const slaDados = [["Cumprido", m.sla_ok, COR_ATEND], ["Não cumprido", m.sla_not, COR_PEND], ["Sem SLA", m.sem_sla, COR_SEM]].filter((x) => x[1] != null);
    grafico($("#gSla"), { type: "doughnut", data: { labels: slaDados.map((x) => x[0]), datasets: [{ data: slaDados.map((x) => x[1]), backgroundColor: slaDados.map((x) => x[2]), borderColor: "#fff", borderWidth: 2 }] },
      options: { cutout: "62%", plugins: { legend: { position: "right", labels: { boxWidth: 14, padding: 16 } }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${fmt(c.raw)} (${fmtPct(pct(c.raw, slaDados.reduce((s, x) => s + (x[1] || 0), 0)))})` } } } } });

    const top = [...locais].filter((l) => l.abertos).sort((a, b) => b.abertos - a.abertos).slice(0, 12);
    grafico($("#gLocais"), { type: "bar", data: { labels: top.map((l) => l.local), datasets: [
      { label: "Atendidos", data: top.map((l) => l.atendidos), backgroundColor: COR_ATEND, ...barraOpts, borderSkipped: false, borderRadius: 0, borderColor: "#fff", borderWidth: { right: 2 } },
      { label: "Pendentes", data: top.map((l) => l.pendentes), backgroundColor: COR_PEND, ...barraOpts, borderSkipped: "start" }] },
      options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { stacked: true, beginAtZero: true }, y: { stacked: true, grid: { display: false } } } } });

    grafico($("#gProd"), { type: "bar", data: { labels: prod.map((p) => p.colaborador), datasets: [{ label: "Chamados", data: prod.map((p) => p.quantidade), backgroundColor: COR_ATEND, ...barraOpts }] },
      options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { y: { grid: { display: false }, ticks: { font: { size: 12 } } }, x: { beginAtZero: true } } } });
  }

  /* ---------- visão "Geral do ano" (Chamados por Local, SLA, Tipos) ---------- */
  const CAMPOS_NUM = ["abertos", "atendidos", "pendentes", "sla_ok", "sla_not", "sem_sla"];
  // tipo antigo → tipo atual (só no Geral do ano)
  const tipoNoGeral = (t) => { const a = (window.TIPOS_ANTIGOS || []).find((x) => x.nome === t); return a && a.soma ? a.soma : t; };
  const ehMesAntigo = (tipos) => { const so = (window.TIPOS_ANTIGOS || []).filter((x) => !x.soma || x.soma !== x.nome).map((x) => x.nome); return Object.keys(tipos || {}).some((t) => so.includes(t) && !(window.TIPOS_SERVICO || []).includes(t)); };
  const mesesDoAno = (ano) => S.meses.filter((x) => x.ano === ano).sort((a, b) => a.mes - b.mes);
  async function locaisDoAno(ano) {
    const k = "G" + ano;
    if (S.cacheLocais[k]) return S.cacheLocais[k];
    const mapa = {};
    for (const mm of mesesDoAno(ano)) {
      (await locaisDe(ano, mm.mes)).forEach((l) => {
        const g = (mapa[l.local] = mapa[l.local] || { local: l.local, ordem: l.ordem, tipos: {}, ...Object.fromEntries(CAMPOS_NUM.map((c) => [c, 0])) });
        CAMPOS_NUM.forEach((c) => (g[c] += l[c] || 0));
        Object.entries(l.tipos || {}).forEach(([t, v]) => { const k = tipoNoGeral(t); g.tipos[k] = (g.tipos[k] || 0) + (v || 0); });
        g.ordem = Math.min(g.ordem ?? 999, l.ordem ?? 999);
      });
    }
    return (S.cacheLocais[k] = Object.values(mapa).sort((a, b) => a.ordem - b.ordem));
  }
  async function mesDaTela() {
    if (!S.geralAno || !mesesDoAno(S.geralAno).length) { S.geralAno = null; return S.sel; }
    const ano = S.geralAno, locais = await locaisDoAno(ano);
    const m = { ano, mes: null, geral: true, origem: "geral", nMeses: mesesDoAno(ano).length, tipos: {} };
    CAMPOS_NUM.forEach((c) => (m[c] = locais.reduce((s2, l) => s2 + (l[c] || 0), 0)));
    locais.forEach((l) => Object.entries(l.tipos).forEach(([t, v]) => (m.tipos[t] = (m.tipos[t] || 0) + v)));
    return m;
  }
  const mesUpDe = (m) => (m.geral ? `GERAL ${m.ano}` : MESES[m.mes - 1].toUpperCase());
  const sufixoArq = (m) => (m.geral ? `geral_${m.ano}` : `${m.ano}-${String(m.mes).padStart(2, "0")}`);
  function seletorMesTela(m) {
    const anos = [...new Set(S.meses.map((x) => x.ano))].sort((a, b) => b - a);
    const meses = [...S.meses].sort((a, b) => chave(b.ano, b.mes) - chave(a.ano, a.mes));
    return `<label class="sem-imprimir">Mês: <select id="mesTela">${anos.map((a) => `<option value="A${a}" ${m.geral && m.ano === a ? "selected" : ""}>📊 Geral ${a} (todos os meses)</option>`).join("")}
      ${meses.map((x) => `<option value="${x.ano}-${x.mes}" ${!m.geral && x.ano === m.ano && x.mes === m.mes ? "selected" : ""}>${nomeMes(x.ano, x.mes)}</option>`).join("")}</select></label>`;
  }
  document.addEventListener("change", (e) => {
    if (e.target.id !== "mesTela") return;
    const v = e.target.value;
    if (v.startsWith("A")) S.geralAno = +v.slice(1);
    else {
      S.geralAno = null;
      const [a, ms] = v.split("-").map(Number);
      S.sel = S.meses.find((x) => x.ano === a && x.mes === ms) || S.sel;
      $("#selMes").value = `${S.sel.ano}-${S.sel.mes}`;
    }
    trocarAba(S.aba);
  });
  // de onde vieram os números do mês (meses sem a lista de chamados)
  function mostrarFonte(m) {
    if (m.geral || m.origem === "dados" || !m.arquivo) return;
    const ref = conteudo.querySelector(".loc-geral"); if (!ref) return;
    const quando = m.atualizado_em ? new Date(m.atualizado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";
    ref.insertAdjacentHTML("beforebegin", `<div class="aviso info sem-imprimir">📄 Números de ${nomeMes(m.ano, m.mes)} gravados a partir de: <b>${esc(m.arquivo)}</b>${m.atualizado_por ? ` — por ${esc(m.atualizado_por)}` : ""}${quando ? ` em ${quando}` : ""}.</div>`);
  }
  // quadro "Mês a mês" mostrado na visão Geral do ano
  async function quadroMesAMes(m, tipo, tipos) {
    const linhas = [];
    for (const mm of mesesDoAno(m.ano)) {
      const ls = await locaisDe(m.ano, mm.mes), sm = (c) => ls.reduce((s2, l) => s2 + (l[c] || 0), 0);
      const r = { n: MESES[mm.mes - 1], ab: sm("abertos"), at: sm("atendidos"), pe: sm("pendentes"), ok: sm("sla_ok"), no: sm("sla_not") };
      (tipos || []).forEach((t) => (r["t_" + t] = ls.reduce((s2, l) => s2 + Object.entries(l.tipos || {}).reduce((s3, [k, v]) => s3 + (tipoNoGeral(k) === t ? v || 0 : 0), 0), 0)));
      r.tt = (tipos || []).reduce((s2, t) => s2 + r["t_" + t], 0);
      linhas.push(r);
    }
    const S2 = (k) => linhas.reduce((s2, r) => s2 + (r[k] || 0), 0);
    let colunas, rodape;
    if (tipo === "locais") {
      colunas = [{ t: "Mês", k: "n" }, { t: "Aberto", k: "ab", num: 1, fmt: (r) => fmt(r.ab) }, { t: "Atendido", k: "at", num: 1, fmt: (r) => fmt(r.at) }, { t: "Pendente", k: "pe", num: 1, fmt: (r) => fmt(r.pe) },
        { t: "Porcentagem", k: "p", num: 1, fmt: (r) => `<span class="selo ${pct(r.at, r.ab) == null ? "neutro" : pct(r.at, r.ab) >= META_AT ? "bom" : "ruim"}">${fmtPct(pct(r.at, r.ab), 2)}</span>` }];
      linhas.forEach((r) => (r.p = pct(r.at, r.ab)));
      rodape = { n: "TOTAL", ab: fmt(S2("ab")), at: fmt(S2("at")), pe: fmt(S2("pe")), p: fmtPct(pct(S2("at"), S2("ab")), 2) };
    } else if (tipo === "sla") {
      colunas = [{ t: "Mês", k: "n" }, { t: "Fechado", k: "f", num: 1, fmt: (r) => fmt(r.f) }, { t: "SLA OK", k: "ok", num: 1, fmt: (r) => fmt(r.ok) }, { t: "SLA NOT", k: "no", num: 1, fmt: (r) => fmt(r.no) },
        { t: "%(Atendida)", k: "p", num: 1, fmt: (r) => `<span class="selo ${r.p == null ? "neutro" : r.p >= META_SLA ? "bom" : "ruim"}">${fmtPct(r.p, 2)}</span>` }];
      linhas.forEach((r) => { r.f = r.ok + r.no; r.p = pct(r.ok, r.f); });
      rodape = { n: "TOTAL", f: fmt(S2("ok") + S2("no")), ok: fmt(S2("ok")), no: fmt(S2("no")), p: fmtPct(pct(S2("ok"), S2("ok") + S2("no")), 2) };
    } else {
      colunas = [{ t: "Mês", k: "n" }, ...tipos.map((t) => ({ t, k: "t_" + t, num: 1, fmt: (r) => fmt(r["t_" + t]) })), { t: "Total", k: "tt", num: 1, fmt: (r) => `<b>${fmt(r.tt)}</b>` }];
      rodape = Object.assign({ n: "TOTAL", tt: fmt(S2("tt")) }, ...tipos.map((t) => ({ ["t_" + t]: fmt(S2("t_" + t)) })));
    }
    const div = document.createElement("div");
    div.className = "cartao"; div.style.margin = "0 0 18px";
    div.innerHTML = `<h3>Mês a mês — ${m.ano}</h3><div class="sub">${m.nMeses} ${m.nMeses === 1 ? "mês gravado" : "meses gravados"} no ano · o Geral soma todos eles</div><div id="tabMesAMes"></div>`;
    const ref = conteudo.querySelector(".loc-geral");
    if (ref) ref.after(div); else conteudo.appendChild(div);
    tabela($("#tabMesAMes"), { colunas, linhas, rodape });
  }

  /* =================== LOCAIS =================== */
  async function rLocais() {
    const m = await mesDaTela();
    const locais = (await locaisDe(m.ano, m.mes)).filter((l) => l.abertos);
    const temChamados = m.origem === "dados";
    const tot = locais.reduce((t, l) => { ["abertos", "atendidos", "pendentes"].forEach((k) => (t[k] += l[k] || 0)); return t; }, { abertos: 0, atendidos: 0, pendentes: 0 });
    const nomeMesUp = mesUpDe(m);
    let modo = S.modoLocais || "cartoes", ordem = S.ordemLocais || "nome";
    conteudo.innerHTML = `<div class="cabecalho-pag"><h2>Chamados por Local — ${nomeMes(m.ano, m.mes)}</h2>
        <div class="modos sem-imprimir" style="margin:0"><button class="modo" data-vis="cartoes">▦ Cartões</button><button class="modo" data-vis="tabela">☰ Tabela</button></div>
        <label class="sem-imprimir">Ordenar: <select id="locOrd"><option value="nome">Nome do local (A a Z)</option><option value="abertos">Mais chamados</option><option value="pct_desc">Maior % atendimento</option><option value="pct_asc">Menor % atendimento</option><option value="relatorio">Ordem do relatório</option></select></label>
        <button class="sem-imprimir" data-rel="pdf" title="Relatório no formato da planilha mensal">📄 Relatório PDF</button><button class="sem-imprimir" data-rel="xlsx" title="Relatório no formato da planilha mensal">📊 Relatório Excel</button>
        <button class="sem-imprimir" id="csvLocais">⬇ Baixar resumo (CSV)</button>
        ${seletorMesTela(m)}
        ${botaoQuadros()}
        ${temChamados ? `<button class="sem-imprimir primario" id="csvChamAbertos">⬇ Baixar os ${fmt(tot.abertos)} chamados</button>` : ""}</div>
      <div class="loc-geral">
        <div class="loc-geral-tit">${m.geral ? `GERAL ${m.ano}` : `GERAL — ${nomeMesUp}/${m.ano}`}${m.geral ? ` <span style="font-weight:400">· soma de ${m.nMeses} ${m.nMeses === 1 ? "mês" : "meses"}</span>` : ""}</div>
        <div class="loc-geral-nums">
          <div><span>Aberto</span><b>${fmt(tot.abertos)}</b></div>
          <div><span>Atendido</span><b>${fmt(tot.atendidos)}</b></div>
          <div><span>Pendente</span><b>${fmt(tot.pendentes)}</b></div>
          <div class="pct"><span>Porcentagem</span><b class="${pctAtend(tot) >= META_AT ? "bom" : "ruim"}">${fmtPct(pctAtend(tot), 2)}</b></div>
        </div>
        <div class="barra-pct"><div style="width:${Math.min(100, pctAtend(tot) || 0)}%" class="${pctAtend(tot) >= META_AT ? "bom" : "ruim"}"></div><i style="left:${META_AT}%" title="Meta ${META_AT}%"></i></div>
        <div class="loc-legenda"><span><i class="bom"></i>na meta (≥ ${META_AT}%)</span><span><i class="ruim"></i>abaixo da meta</span><span>Porcentagem = Atendido ÷ Aberto</span>
          <span>${locais.filter((l) => pctAtend(l) >= META_AT).length} de ${locais.length} locais na meta</span></div>
      </div>
      <div id="locCorpo"></div>`;
    const ordenar = () => {
      const ls = [...locais];
      if (ordem === "abertos") ls.sort((a, b) => b.abertos - a.abertos);
      else if (ordem === "pct_desc") ls.sort((a, b) => pctAtend(b) - pctAtend(a));
      else if (ordem === "pct_asc") ls.sort((a, b) => pctAtend(a) - pctAtend(b));
      else if (ordem === "nome") ls.sort((a, b) => a.local.localeCompare(b.local, "pt-BR"));
      else ls.sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
      return ls;
    };
    const desenhar = () => {
      document.querySelectorAll("[data-vis]").forEach((b) => b.classList.toggle("ativa", b.dataset.vis === modo));
      $("#locOrd").value = ordem;
      const ls = ordenar(), corpo = $("#locCorpo");
      if (modo === "cartoes") {
        corpo.innerHTML = `<div class="loc-grade">${ls.map((l, i) => {
          const p = pctAtend(l), ok = p >= META_AT;
          return `<div class="loc-cartao ${temChamados ? "clicavel" : ""}" data-i="${i}">
            <div class="loc-cab"><span>${esc(l.local)}</span><em>${nomeMesUp}</em></div>
            <table><tbody>
              <tr><td>Aberto</td><td>${fmt(l.abertos)}</td></tr>
              <tr><td>Atendido</td><td>${fmt(l.atendidos)}</td></tr>
              <tr><td>Pendente</td><td>${fmt(l.pendentes)}</td></tr>
              <tr class="loc-pct"><td>Porcentagem</td><td><span class="selo ${ok ? "bom" : "ruim"}">${fmtPct(p, 2)}</span></td></tr>
            </tbody></table>
            <div class="barra-pct fina"><div style="width:${Math.min(100, p || 0)}%" class="${ok ? "bom" : "ruim"}"></div><i style="left:${META_AT}%"></i></div>
          </div>`;
        }).join("")}</div>`;
        corpo.querySelectorAll(".loc-cartao.clicavel").forEach((c) => c.addEventListener("click", () => detalheLocal(m, ls[+c.dataset.i])));
      } else {
        corpo.innerHTML = '<div class="cartao"><div id="tabLocais"></div></div>';
        tabela($("#tabLocais"), {
          colunas: [
            { t: "Local", k: "local", fmt: (l) => `<b>${esc(l.local)}</b>` },
            { t: "Aberto", k: "abertos", num: 1, fmt: (l) => fmt(l.abertos) },
            { t: "Atendido", k: "atendidos", num: 1, fmt: (l) => fmt(l.atendidos) },
            { t: "Pendente", k: "pendentes", num: 1, fmt: (l) => fmt(l.pendentes) },
            { t: "Porcentagem", k: "pa", num: 1, valor: pctAtend, fmt: (l) => `<div class="pct-celula"><div class="barra-pct fina"><div style="width:${Math.min(100, pctAtend(l) || 0)}%" class="${pctAtend(l) >= META_AT ? "bom" : "ruim"}"></div><i style="left:${META_AT}%"></i></div>${seloPct(pctAtend(l), META_AT)}</div>` },
          ],
          linhas: ls,
          rodape: { local: "TOTAL GERAL", abertos: fmt(tot.abertos), atendidos: fmt(tot.atendidos), pendentes: fmt(tot.pendentes), pa: fmtPct(pctAtend(tot), 2) },
          aoClicar: temChamados ? (l) => detalheLocal(m, l) : null,
        });
      }
    };
    document.querySelectorAll("[data-vis]").forEach((b) => (b.onclick = () => { modo = S.modoLocais = b.dataset.vis; desenhar(); }));
    $("#locOrd").onchange = (e) => { ordem = S.ordemLocais = e.target.value; desenhar(); };
    desenhar();
    if ($("#csvChamAbertos")) $("#csvChamAbertos").onclick = async () => {
      const ch = (await chamadosDe(m.ano, m.mes)).filter((c) => Parser.situacao(c.estado) !== "fora" && (!c.escopo || String(c.escopo).split(",").includes("chamados")));
      ch.sort((a, b) => a.local.localeCompare(b.local, "pt-BR") || String(a.id_chamado).localeCompare(String(b.id_chamado)));
      baixarCSV(`chamados_do_relatorio_${m.ano}-${String(m.mes).padStart(2, "0")}.csv`,
        ["Id chamado", "Local", "Edifício", "Tipo de serviço", "Tipo (completo)", "Prioridade", "Situação", "Conta como", "Resolução", "SLA", "Fechado por", "Reportado em", "Fechado em"],
        ch.map((c) => [c.id_chamado || "", c.local, c.edificio, c.servico, c.tipo, c.prioridade || "", c.estado, Parser.situacao(c.estado) === "atendido" ? "Atendido" : "Pendente", c.resolucao, c.sla, c.fechado_por || "", c.data_reporte || "", c.fechado_em || ""]));
    };
    ligarRelatorios("locais", async () => ({ mes: m, locais: await locaisDe(m.ano, m.mes) }));
    if (m.geral) await quadroMesAMes(m, "locais");
    mostrarFonte(m);
    $("#csvLocais").onclick = () => baixarCSV(`chamados_por_local_${sufixoArq(m)}.csv`,
      ["Local", "Aberto", "Atendido", "Pendente", "Porcentagem (Atendido ÷ Aberto)"],
      [...ordenar().map((l) => [l.local, l.abertos, l.atendidos, l.pendentes, fmtPct(pctAtend(l), 2)]), ["TOTAL GERAL", tot.abertos, tot.atendidos, tot.pendentes, fmtPct(pctAtend(tot), 2)]]);
  }

  async function detalheLocal(m, l) {
    const tipos = Object.entries(l.tipos || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    let lista = "";
    if (m.origem === "dados") {
      const ch = (await chamadosDe(m.ano, m.mes)).filter((c) => c.local === l.local);
      const eds = {}; ch.forEach((c) => (eds[c.edificio] = (eds[c.edificio] || 0) + 1));
      lista = `<h3 style="margin-top:18px">Edifícios</h3><div class="tabela-wrap" style="max-height:260px"><table><thead><tr><th>Edifício</th><th class="num">Chamados</th></tr></thead><tbody>
        ${Object.entries(eds).sort((a, b) => b[1] - a[1]).map(([e, n]) => `<tr><td>${esc(e)}</td><td class="num">${n}</td></tr>`).join("")}</tbody></table></div>
        <h3 style="margin-top:18px">Chamados pendentes — em resolução (${ch.filter((c) => Parser.situacao(c.estado) === "pendente").length})</h3><div class="tabela-wrap" style="max-height:300px"><table><thead><tr><th>Tipo</th><th>Edifício</th><th>SLA</th></tr></thead><tbody>
        ${ch.filter((c) => Parser.situacao(c.estado) === "pendente").map((c) => `<tr><td>${esc(c.tipo)}</td><td>${esc(c.edificio)}</td><td>${esc(c.sla)}</td></tr>`).join("") || '<tr><td colspan="3" class="mudo">Nenhum pendente.</td></tr>'}</tbody></table></div>`;
    }
    abrirModal(`<h2>${esc(l.local)} — ${nomeMes(m.ano, m.mes)}</h2>
      <div class="kpis" style="margin-top:14px">
        <div class="kpi"><div class="rot">Abertos</div><div class="val">${fmt(l.abertos)}</div></div>
        <div class="kpi"><div class="rot">Atendidos</div><div class="val">${fmt(l.atendidos)}</div></div>
        <div class="kpi"><div class="rot">Pendentes</div><div class="val">${fmt(l.pendentes)}</div></div>
        <div class="kpi"><div class="rot">% SLA</div><div class="val">${fmtPct(pctSla(l))}</div></div></div>
      <h3>Tipos de serviço</h3><div class="grafico" style="height:${Math.max(160, tipos.length * 38)}px"><canvas id="gDet"></canvas></div>${lista}`);
    grafico($("#gDet"), { type: "bar", data: { labels: tipos.map((t) => t[0]), datasets: [{ label: "Chamados", data: tipos.map((t) => t[1]), backgroundColor: COR_ATEND, ...barraOpts }] },
      options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { y: { grid: { display: false } }, x: { beginAtZero: true, ticks: { precision: 0 } } } } });
  }

  /* =================== SLA =================== */
  async function rSla() {
    const m = await mesDaTela(); const locais = (await locaisDe(m.ano, m.mes)).filter((l) => (l.sla_ok || 0) + (l.sla_not || 0) > 0);
    const ord = [...locais].sort((a, b) => pctSla(a) - pctSla(b));
    const abaixo = ord.filter((l) => pctSla(l) < META_SLA);
    const todosLoc = (await locaisDe(m.ano, m.mes)).filter((l) => l.abertos || (l.sla_ok || 0) + (l.sla_not || 0)).sort((a, b) => a.local.localeCompare(b.local, "pt-BR"));
    const mesUp = mesUpDe(m);
    const fechSla = (x) => (x.sla_ok || 0) + (x.sla_not || 0);
    const cartaoSla = (l) => { const p = pctSla(l), ok = p >= META_SLA; return cartaoQuadro(l.local, mesUp, [
      ["Aberto", fmt(l.abertos)], ["Fechado", fmt(fechSla(l))],
      ["SLA OK", fmt(l.sla_ok), "linha-slaok"], ["SLA NOT", fmt(l.sla_not), "linha-slanot"],
      ["%(Atendida)", `<span class="selo ${p == null ? "neutro" : ok ? "bom" : "ruim"}">${fmtPct(p, 2)}</span>`, "loc-pct"]], p == null ? "" : barraMeta(p, META_SLA)); };
    conteudo.innerHTML = `<div class="cabecalho-pag"><h2>SLA — ${nomeMes(m.ano, m.mes)}</h2>
        <div class="modos sem-imprimir" style="margin:0"><button class="modo ${S.slaCartoes === false ? "" : "ativa"}" id="slaVerCart">▦ Mostrar cartões</button><button class="modo ${S.slaCartoes === false ? "ativa" : ""}" id="slaOcCart">Ocultar cartões</button></div>
        <button class="sem-imprimir" data-rel="pdf" title="Relatório no formato da planilha mensal">📄 Relatório PDF</button><button class="sem-imprimir" data-rel="xlsx" title="Relatório no formato da planilha mensal">📊 Relatório Excel</button>
        ${seletorMesTela(m)}
        ${botaoQuadros()}</div>
      <div class="loc-geral">
        <div class="loc-geral-tit">SLA ${m.geral ? `— GERAL ${m.ano}` : `GERAL — ${mesUp}/${m.ano}`}${m.geral ? ` <span style="font-weight:400">· soma de ${m.nMeses} ${m.nMeses === 1 ? "mês" : "meses"}</span>` : ""}</div>
        <div class="loc-geral-nums cinco">
          <div><span>Aberto</span><b>${fmt(m.abertos)}</b></div>
          <div><span>Fechado</span><b>${fmt(fechSla(m))}</b></div>
          <div><span>SLA OK</span><b class="cor-slaok">${fmt(m.sla_ok)}</b></div>
          <div><span>SLA NOT</span><b class="cor-slanot">${fmt(m.sla_not)}</b></div>
          <div class="pct"><span>%(Atendida)</span><b class="${pctSla(m) >= META_SLA ? "bom" : "ruim"}">${fmtPct(pctSla(m), 2)}</b></div>
        </div>
        <div class="barra-pct"><div style="width:${Math.min(100, pctSla(m) || 0)}%" class="${pctSla(m) >= META_SLA ? "bom" : "ruim"}"></div><i style="left:${META_SLA}%" title="Meta ${META_SLA}%"></i></div>
        <div class="loc-legenda"><span><i class="bom"></i>na meta (≥ ${META_SLA}%)</span><span><i class="ruim"></i>abaixo da meta</span><span>Fechado = SLA OK + SLA NOT · %(Atendida) = SLA OK ÷ Fechado</span><span>${todosLoc.filter((l) => pctSla(l) >= META_SLA).length} de ${todosLoc.filter((l) => fechSla(l) > 0).length} locais na meta</span></div>
      </div>
      <div class="loc-grade ${S.slaCartoes === false ? "oculto" : ""}" id="slaCartoes" style="margin-bottom:18px">${todosLoc.map(cartaoSla).join("")}</div>
      <div class="kpis">
        <div class="kpi destaque"><div class="rot">% SLA geral</div><div class="val">${fmtPct(pctSla(m))}</div><div class="var">meta ${META_SLA}%</div></div>
        <div class="kpi"><div class="rot">Fechados com SLA</div><div class="val">${fmt((m.sla_ok || 0) + (m.sla_not || 0))}</div></div>
        <div class="kpi"><div class="rot">SLA cumprido</div><div class="val">${fmt(m.sla_ok)}</div></div>
        <div class="kpi"><div class="rot">SLA não cumprido</div><div class="val">${fmt(m.sla_not)}</div></div>
        <div class="kpi"><div class="rot">Sem SLA</div><div class="val">${fmt(m.sem_sla)}</div></div>
        <div class="kpi"><div class="rot">Locais abaixo da meta</div><div class="val">${abaixo.length}</div><div class="var">de ${locais.length}</div></div>
      </div>
      <div class="grade g2">
        <div class="cartao"><h3>% de SLA cumprido por local</h3><div class="sub">Do pior para o melhor</div>
          <div class="legenda-simples"><span><i style="background:${COR_ATEND}"></i>Na meta (≥ ${META_SLA}%)</span><span><i style="background:${COR_RUIM}"></i>Abaixo da meta</span></div>
          <div class="grafico" style="height:${Math.max(300, ord.length * 26 + 40)}px"><canvas id="gSlaLoc"></canvas></div></div>
        <div class="cartao"><h3>Tabela de SLA</h3><div class="sub">Clique no cabeçalho para ordenar</div><div id="tabSla"></div></div>
      </div>`;
    ligarRelatorios("sla", async () => ({ mes: m, locais: await locaisDe(m.ano, m.mes) }));
    if (m.geral) await quadroMesAMes(m, "sla");
    mostrarFonte(m);
    $("#slaVerCart").onclick = () => { S.slaCartoes = true; $("#slaCartoes").classList.remove("oculto"); $("#slaVerCart").classList.add("ativa"); $("#slaOcCart").classList.remove("ativa"); };
    $("#slaOcCart").onclick = () => { S.slaCartoes = false; $("#slaCartoes").classList.add("oculto"); $("#slaOcCart").classList.add("ativa"); $("#slaVerCart").classList.remove("ativa"); };
    grafico($("#gSlaLoc"), { type: "bar", data: { labels: ord.map((l) => l.local), datasets: [{ label: "% SLA", data: ord.map((l) => +pctSla(l).toFixed(2)), backgroundColor: ord.map((l) => (pctSla(l) >= META_SLA ? COR_ATEND : COR_RUIM)), ...barraOpts }] },
      options: { indexAxis: "y", plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => { const l = ord[c.dataIndex]; return ` ${fmtPct(c.raw)} — ${fmt(l.sla_ok)} cumpridos de ${fmt(l.sla_ok + l.sla_not)}`; } } } },
        scales: { x: { min: 0, max: 100, ticks: { callback: (v) => v + "%" } }, y: { grid: { display: false }, ticks: { font: { size: 12 } } } } } });
    tabela($("#tabSla"), {
      colunas: [
        { t: "Local", k: "local", fmt: (l) => `<b>${esc(l.local)}</b>` },
        { t: "Fechados", k: "f", num: 1, valor: (l) => l.sla_ok + l.sla_not, fmt: (l) => fmt(l.sla_ok + l.sla_not) },
        { t: "SLA OK", k: "sla_ok", num: 1, fmt: (l) => fmt(l.sla_ok) },
        { t: "Não cumprido", k: "sla_not", num: 1, fmt: (l) => fmt(l.sla_not) },
        { t: "% SLA", k: "ps", num: 1, valor: pctSla, fmt: (l) => seloPct(pctSla(l), META_SLA) },
      ], linhas: locais, ordemInicial: 4,
    });
  }

  /* cartão por local no formato da planilha (usado em SLA e Tipos) */
  function cartaoQuadro(titulo, mesUp, linhas, rodape) {
    return `<div class="loc-cartao"><div class="loc-cab"><span>${esc(titulo)}</span><em>${mesUp}</em></div>
      <table><tbody>${linhas.map(([r, v, cls]) => `<tr class="${cls || ""}"><td>${r}</td><td>${v}</td></tr>`).join("")}</tbody></table>${rodape || ""}</div>`;
  }
  const barraMeta = (p, meta) => `<div class="barra-pct fina"><div style="width:${Math.min(100, p || 0)}%" class="${p >= meta ? "bom" : "ruim"}"></div><i style="left:${meta}%"></i></div>`;

  /* =================== TIPOS =================== */
  async function rTipos() {
    const m = await mesDaTela(); const locais = (await locaisDe(m.ano, m.mes)).filter((l) => l.abertos || Object.values(l.tipos || {}).some((v) => v));
    const nomesTipos = Object.keys(m.tipos || {}).length ? Object.keys(m.tipos) : [...new Set(locais.flatMap((l) => Object.keys(l.tipos || {})))];
    const tot = Object.values(m.tipos || {}).reduce((s, v) => s + (v || 0), 0);
    const ordT = [...nomesTipos].sort((a, b) => (m.tipos[b] || 0) - (m.tipos[a] || 0));
    const mesUp = mesUpDe(m);
    // mês com a classificação antiga (jan/fev): só os tipos antigos, na ordem da planilha enviada
    const ordemFixa = !m.geral && ehMesAntigo(m.tipos)
      ? [...(window.TIPOS_ANTIGOS || []).map((x) => x.nome).filter((t) => nomesTipos.includes(t)), ...nomesTipos.filter((t) => !(window.TIPOS_ANTIGOS || []).some((x) => x.nome === t))]
      : [...(window.TIPOS_SERVICO || []), ...nomesTipos.filter((t) => !(window.TIPOS_SERVICO || []).includes(t))].filter((t) => nomesTipos.includes(t) || (window.TIPOS_SERVICO || []).includes(t));
    const locAZ = [...locais].sort((a, b) => a.local.localeCompare(b.local, "pt-BR"));
    const cartaoTipo = (l) => { const tt = ordemFixa.reduce((s2, t) => s2 + ((l.tipos || {})[t] || 0), 0);
      return cartaoQuadro(l.local, mesUp, [...ordemFixa.map((t) => [t, fmt((l.tipos || {})[t] || 0)]), ["Total", `<b>${fmt(tt)}</b>`, "loc-pct"]]); };
    // modelo antigo (jan/fev): dois consolidados, como no PDF — o principal (com a linha "Outros") e o "Outros"
    const CA = window.CONSOLIDADO_ANTIGO;
    let consolAntigo = "", consolRel = null;
    if (!m.geral && ehMesAntigo(m.tipos) && CA) {
      const v = (t) => m.tipos[t] || 0;
      const princ = CA.principal.filter((t) => t in m.tipos), outr = CA.outros.filter((t) => t in m.tipos);
      const resto = ordemFixa.filter((t) => !princ.includes(t) && !outr.includes(t)); // tipo que não está em nenhum dos dois
      const totOutros = [...outr, ...resto].reduce((s2, t) => s2 + v(t), 0);
      const caixa = (t, val, base) => `<div><span>${esc(t)}</span><b>${fmt(val)}</b><em>${fmtPct(pct(val, base), 1)}</em></div>`;
      consolAntigo = `<div class="sub" style="margin:4px 0 6px"><b>CONSOLIDADO</b></div>
        <div class="tipos-geral">${princ.map((t) => caixa(t, v(t), tot)).join("")}${caixa("Outros", totOutros, tot)}<div class="tg-total"><span>Total Chamados</span><b>${fmt(tot)}</b><em>100%</em></div></div>
        <div class="sub" style="margin:14px 0 6px"><b>CONSOLIDADO "OUTROS"</b> — detalhe da linha "Outros" acima</div>
        <div class="tipos-geral">${[...outr, ...resto].map((t) => caixa(t, v(t), totOutros)).join("")}<div class="tg-total"><span>Total Chamados</span><b>${fmt(totOutros)}</b><em>${fmtPct(pct(totOutros, tot), 1)} do total</em></div></div>`;
      consolRel = { principal: princ, outros: [...outr, ...resto] };
    }
    conteudo.innerHTML = `<div class="cabecalho-pag"><h2>Tipos de Serviço — ${nomeMes(m.ano, m.mes)}</h2>
        <div class="modos sem-imprimir" style="margin:0"><button class="modo ${S.tipCartoes === false ? "" : "ativa"}" id="tipVerCart">▦ Mostrar cartões</button><button class="modo ${S.tipCartoes === false ? "ativa" : ""}" id="tipOcCart">Ocultar cartões</button></div>
        <button class="sem-imprimir" data-rel="pdf" title="Relatório no formato da planilha mensal">📄 Relatório PDF</button><button class="sem-imprimir" data-rel="xlsx" title="Relatório no formato da planilha mensal">📊 Relatório Excel</button>
        <button class="sem-imprimir" id="csvTipos">⬇ Baixar (CSV)</button>
        ${seletorMesTela(m)}
        ${botaoQuadros()}</div>
      <div class="loc-geral">
        <div class="loc-geral-tit">TIPOS DE SERVIÇO — ${m.geral ? `GERAL ${m.ano}` : `GERAL — ${mesUp}/${m.ano}`}${m.geral ? ` <span style="font-weight:400">· soma de ${m.nMeses} ${m.nMeses === 1 ? "mês" : "meses"}</span>` : ""}</div>
        ${consolAntigo ? consolAntigo : `<div class="tipos-geral">${ordemFixa.map((t) => `<div><span>${esc(t)}</span><b>${fmt(m.tipos[t] || 0)}</b><em>${fmtPct(pct(m.tipos[t] || 0, tot), 1)}</em></div>`).join("")}<div class="tg-total"><span>Total</span><b>${fmt(tot)}</b><em>100%</em></div></div>`}
      </div>
      <div class="loc-grade ${S.tipCartoes === false ? "oculto" : ""}" id="tipCartoes" style="margin-bottom:18px">${locAZ.map(cartaoTipo).join("")}</div>
      <div class="grade g2">
        <div class="cartao"><h3>Consolidado do mês</h3><div class="sub">Total: ${fmt(tot)} chamados</div><div class="grafico"><canvas id="gT"></canvas></div></div>
        <div class="cartao"><h3>Participação</h3><div class="sub">% de cada tipo no total</div><div id="tabT"></div></div>
      </div>
      <div class="cartao" style="margin-top:18px"><h3>Tipos de serviço por local</h3><div class="sub">Quanto mais escura a célula, mais chamados</div><div id="matriz"></div></div>`;
    ligarRelatorios("tipos", async () => ({ mes: m, locais: await locaisDe(m.ano, m.mes), tipos: ordemFixa, consol: consolRel }));
    if (m.geral) await quadroMesAMes(m, "tipos", ordemFixa);
    mostrarFonte(m);
    $("#tipVerCart").onclick = () => { S.tipCartoes = true; $("#tipCartoes").classList.remove("oculto"); $("#tipVerCart").classList.add("ativa"); $("#tipOcCart").classList.remove("ativa"); };
    $("#tipOcCart").onclick = () => { S.tipCartoes = false; $("#tipCartoes").classList.add("oculto"); $("#tipOcCart").classList.add("ativa"); $("#tipVerCart").classList.remove("ativa"); };
    grafico($("#gT"), { type: "bar", data: { labels: ordT, datasets: [{ label: "Chamados", data: ordT.map((t) => m.tipos[t] || 0), backgroundColor: COR_ATEND, ...barraOpts }] },
      options: { plugins: { legend: { display: false } }, scales: { x: eixoX(), y: { beginAtZero: true } } } });
    tabela($("#tabT"), { colunas: [{ t: "Tipo", k: "t" }, { t: "Chamados", k: "v", num: 1, fmt: (r) => fmt(r.v) }, { t: "%", k: "p", num: 1, fmt: (r) => fmtPct(r.p) }],
      linhas: ordT.map((t) => ({ t, v: m.tipos[t] || 0, p: pct(m.tipos[t] || 0, tot) })), rodape: { t: "TOTAL", v: fmt(tot), p: "100%" } });
    const max = Math.max(1, ...locais.flatMap((l) => ordT.map((t) => (l.tipos || {})[t] || 0)));
    const rampa = ["#ffffff", "#eef6e3", "#d9ecc2", "#b9dc8f", "#92c65a", "#6fae2d", "#548d1c", "#3f6d13"];
    const corCel = (v) => { if (!v) return "background:#fff;color:#b5bcc7"; const i = Math.min(rampa.length - 1, 1 + Math.floor((v / max) * (rampa.length - 2))); return `background:${rampa[i]};color:${i >= 5 ? "#fff" : "#191919"}`; };
    tabela($("#matriz"), {
      colunas: [{ t: "Local", k: "local", fmt: (l) => `<b>${esc(l.local)}</b>` }, ...ordT.map((t) => ({ t, k: t, num: 1, valor: (l) => (l.tipos || {})[t] || 0, cls: "calor", estilo: (l) => corCel((l.tipos || {})[t] || 0), fmt: (l) => fmt((l.tipos || {})[t] || 0) })),
        { t: "Total", k: "_t", num: 1, valor: (l) => Object.values(l.tipos || {}).reduce((s, v) => s + v, 0), fmt: (l) => `<b>${fmt(Object.values(l.tipos || {}).reduce((s, v) => s + v, 0))}</b>` }],
      linhas: locais, ordemInicial: ordT.length + 1,
    });
    $("#csvTipos").onclick = () => baixarCSV(`tipos_servico_${sufixoArq(m)}.csv`, ["Local", ...ordT, "Total"],
      locais.map((l) => [l.local, ...ordT.map((t) => (l.tipos || {})[t] || 0), Object.values(l.tipos || {}).reduce((s, v) => s + v, 0)]));
  }

  /* =================== IMPORTAR RELATÓRIOS EM QUADROS (Índice, SLA, Tipos) =================== */
  const botaoQuadros = () => (S.adm ? '<button class="primario sem-imprimir" data-qimp="1">⬆ Importar planilha / Atualizar dados</button>' : "");
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-qimp]")) abrirQuadros(); });
  const NOME_REL = { indice: "Índice de Atendimento (Chamados por Local)", sla: "SLA", tipos: "Tipos de Serviço" };

  function abrirQuadros() {
    const fundo = document.createElement("div");
    fundo.className = "fundo-modal";
    fundo.innerHTML = `<div class="modal"><button class="fechar" id="qFechar">✕ Fechar</button>
      <h3 style="margin-top:0">⬆ Importar planilha / Atualizar dados</h3>
      <div class="sub">Envie as planilhas mensais prontas, em <b>Excel ou PDF</b> — <b>Índice de Atendimento</b> (Chamados por Local / Gestão a Vista), <b>SLA</b> e <b>Tipos de Serviço</b>. Pode escolher várias de uma vez, de meses diferentes.
      O sistema reconhece qual é cada uma e o mês (pelo nome do arquivo, ex.: "02-2026", ou pelos quadros). Ao gravar, os números do mês <b>são atualizados</b>; o que a planilha não traz continua como estava.</div>
      <label class="soltar" style="padding:12px 16px;margin:12px 0"><input type="file" id="qArq" accept=".xlsx,.xlsm,.xls,.pdf" multiple class="oculto"><b>📄 Escolher planilhas</b></label>
      <div id="qPrev"></div></div>`;
    document.body.appendChild(fundo);
    const fechar = () => fundo.remove();
    $("#qFechar").onclick = fechar;
    fundo.onclick = (e) => { if (e.target === fundo) fechar(); };
    $("#qArq").click();
    $("#qArq").onchange = async (e) => {
      const arqs = [...e.target.files]; if (!arqs.length) return;
      const prev = $("#qPrev"); prev.innerHTML = '<div class="mudo">Lendo…</div>';
      const lidos = [];
      for (const f of arqs) {
        try { const abas = /\.pdf$/i.test(f.name) ? await Quadros.abasDoPdf(f) : await lerArquivo(f); const r = Quadros.ler(abas, f.name); lidos.push(r ? { ...r, arquivo: f.name } : { arquivo: f.name, erro: "Não reconheci quadros de Índice, SLA ou Tipos nesta planilha." }); }
        catch (err) { lidos.push({ arquivo: f.name, erro: err.message }); }
      }
      const anoPadrao = (S.sel && S.sel.ano) || new Date().getFullYear();
      const existe = (a, ms) => S.meses.find((x) => x.ano === a && x.mes === ms);
      const sit = (x) => {
        const ex = existe(x.ano || anoPadrao, x.mes);
        if (ex && ex.origem === "dados") return { txt: "este mês tem a planilha de chamados gravada — os números vêm dos chamados (para mudar, use ⬆ Importar Planilha)", cls: "ruim", bloq: true };
        if (ex) return { txt: "atualiza o mês já gravado", cls: "bom" };
        return { txt: "mês novo", cls: "bom" };
      };
      const totalLido = (x) => x.tipo === "indice" ? x.totais.abertos : x.tipo === "sla" ? x.totais.sla_ok + x.totais.sla_not : x.totais.tipos;
      const totalPlan = (x) => { const c = x.consolidado; if (!c) return null;
        if (x.tipo === "indice") return c.campos.abertos ?? null;
        if (x.tipo === "sla") { const ok = c.campos.sla_ok ?? c.outros["SLA Cumprido"], no = c.campos.sla_not ?? c.outros["SLA Não Cumprido"]; return ok != null && no != null ? ok + no : null; }
        const v = Object.values(c.tipos); return v.length ? v.reduce((a, b) => a + b, 0) : null; };
      const desc = (x) => x.tipo === "indice" ? `Aberto ${fmt(x.totais.abertos)} · Atendido ${fmt(x.totais.atendidos)} · Pendente ${fmt(x.totais.pendentes)}`
        : x.tipo === "sla" ? `SLA OK ${fmt(x.totais.sla_ok)} · SLA NOT ${fmt(x.totais.sla_not)} · ${fmtPct(pct(x.totais.sla_ok, x.totais.sla_ok + x.totais.sla_not), 2)}` : `${fmt(x.totais.tipos)} chamados nos tipos`;
      prev.innerHTML = `<div class="tabela-wrap"><table><thead><tr><th></th><th>Arquivo</th><th>Relatório</th><th>Mês</th><th>Ano</th><th class="num">Locais</th><th>Números lidos</th><th>Situação</th></tr></thead><tbody>
        ${lidos.map((x, i) => {
          if (x.erro) return `<tr><td></td><td>${esc(x.arquivo)}</td><td colspan="6"><span class="desce">${esc(x.erro)}</span></td></tr>`;
          const s = sit(x), tp = totalPlan(x), tl = totalLido(x);
          return `<tr><td><input type="checkbox" data-qi="${i}" ${s.bloq || !x.mes ? "" : "checked"} ${s.bloq ? "disabled" : ""}></td><td>${esc(x.arquivo)}</td><td><b>${NOME_REL[x.tipo]}</b></td>
            <td><select data-qm="${i}"><option value="">—</option>${MESES.map((n, j) => `<option value="${j + 1}" ${j + 1 === x.mes ? "selected" : ""}>${n}</option>`).join("")}</select></td>
            <td><input type="number" data-qa="${i}" value="${x.ano || anoPadrao}" style="width:80px"></td><td class="num">${Object.keys(x.locais).length}</td>
            <td>${desc(x)}${tp != null && tp !== tl ? `<br><span class="mudo">⚠ o quadro CONSOLIDADO da planilha diz ${fmt(tp)} — o sistema usa a soma dos locais (${fmt(tl)})</span>` : ""}</td>
            <td><span class="selo ${s.cls}">${esc(s.txt)}</span></td></tr>`; }).join("")}</tbody></table></div>
        <button class="primario" id="qGravar" style="margin-top:10px">Gravar planilhas marcadas</button> <span id="qSt" class="mudo"></span>`;
      $("#qGravar").onclick = async () => {
        const sel = [...document.querySelectorAll("[data-qi]:checked")].map((c) => { const i = +c.dataset.qi; return { ...lidos[i], mes: +$(`[data-qm="${i}"]`).value, ano: +$(`[data-qa="${i}"]`).value }; });
        if (!sel.length) return alert("Marque pelo menos uma planilha.");
        if (sel.some((x) => !x.mes || !x.ano)) return alert("Escolha o mês e o ano de todas as planilhas marcadas.");
        const porMes = {}; sel.forEach((x) => (porMes[chave(x.ano, x.mes)] = porMes[chave(x.ano, x.mes)] || []).push(x));
        for (const lst of Object.values(porMes)) {
          const tiposRep = lst.map((x) => x.tipo).filter((t, i, a) => a.indexOf(t) !== i);
          if (tiposRep.length) return alert(`Há duas planilhas de ${NOME_REL[tiposRep[0]]} para ${nomeMes(lst[0].ano, lst[0].mes)}. Desmarque uma.`);
          const ex = existe(lst[0].ano, lst[0].mes);
          if (ex && ex.origem === "dados") return alert(`${nomeMes(lst[0].ano, lst[0].mes)} tem a planilha de chamados gravada. Para mudar, use ⬆ Importar Planilha.`);
        }
        const btn = $("#qGravar"); btn.disabled = true;
        try {
          for (const lst of Object.values(porMes)) {
            const { ano, mes } = lst[0];
            $("#qSt").textContent = `Gravando ${nomeMes(ano, mes)}…`;
            const existentes = existe(ano, mes) ? await DB.obterLocais(ano, mes) : [];
            const m = Quadros.mesclar(existentes, lst);
            // guarda o nome de todos os arquivos que já alimentaram o mês (o que veio de cada um)
            const ant = (existe(ano, mes) || {}).arquivo || "";
            const novos = lst.map((x) => `${x.arquivo} [${NOME_REL[x.tipo].split(" (")[0]}]`);
            const partes = [...ant.split(" + ").filter((a) => a && !novos.some((n) => n.split(" [")[0] === a.split(" [")[0])), ...novos];
            await DB.salvarMes({ ano, mes, origem: "resumo", totais: m.totais, grupos: m.grupos }, { arquivo: partes.join(" + "), usuario: S.usuario ? usuarioCurto(S.usuario.email) : "" });
          }
          const ult = sel[sel.length - 1];
          S.sel = { ano: ult.ano, mes: ult.mes };
          await carregar();
          fechar();
          await trocarAba(S.aba || "locais");
          const ok = document.createElement("div"); ok.className = "aviso ok";
          ok.innerHTML = `✔ Atualizado: ${Object.values(porMes).map((l) => `${nomeMes(l[0].ano, l[0].mes)} (${l.map((x) => NOME_REL[x.tipo].split(" (")[0]).join(", ")})`).join(" · ")}.`;
          conteudo.prepend(ok);
        } catch (err) { console.error(err); btn.disabled = false; $("#qSt").innerHTML = `<span class="desce">Erro: ${esc(err.message)}</span>`; }
      };
    };
  }

  /* =================== ESTOQUE CIMI (Entrada / Saída / Saldo) =================== */
  const fmtR = (n) => (n == null || isNaN(n) ? "—" : Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
  const NOME_EST = { entrada: "Entrada", saida: "Saída", saldo: "Saldo Geral em Estoque" };
  /* quadro do balanço: saldo anterior + entrada = subtotal; subtotal − saída = saldo calculado x saldo enviado */
  function resumoAnoHtml(R, ano) {
    if (!R.ultimo || R.informado == null) return "";
    const mesN = MESES[R.ultimo.mes - 1].toLowerCase();
    const mov = Math.round((R.entradasAte - R.saidasAte) * 100) / 100, dif = Math.round((R.informado - mov) * 100) / 100;
    return `<div class="bal-resumo">
      <div class="bal-tit">📋 Resumo do ano ${ano}</div>
      <table><tbody>
        <tr><td>Total das entradas até ${mesN}</td><td>${fmtR(R.entradasAte)}</td></tr>
        <tr><td>Total das saídas até ${mesN}</td><td>${fmtR(R.saidasAte)}</td></tr>
        <tr class="mov"><td>Entradas − saídas</td><td>${fmtR(mov)}</td></tr>
        <tr><td>Saldo em estoque até ${mesN}</td><td><b>${fmtR(R.informado)}</b></td></tr>
        <tr class="${Math.abs(dif) > 1 ? "div" : "ok"}"><td>Divergência</td><td><b>${fmtR(Math.abs(dif))} ${dif > 0 ? "a mais" : dif < 0 ? "a menos" : ""} em estoque</b></td></tr>
      </tbody></table>
      ${Math.abs(dif) > 1 ? `<p>Deu uma divergência de <b>${fmtR(Math.abs(dif))} ${dif > 0 ? "a mais" : "a menos"} em estoque</b>, possivelmente por falta de baixa ou falha no sistema de entrada e saída.</p>` : `<p>O saldo em estoque é igual a entradas − saídas.</p>`}
      ${R.inicial != null ? `<p class="mudo" style="font-size:.82rem">Esta conta considera só o movimento do ano. Somando o saldo de Dezembro/${ano - 1} (${fmtR(R.inicial)}), o saldo esperado seria ${fmtR(R.calcFinal)} — veja o balanço mês a mês abaixo.</p>` : ""}
    </div>`;
  }

  function balancoHtml(bal, geral, m, ano) {
    const R = bal.resumo, mesN = (o) => (o ? MESES[o.mes - 1] : "");
    const caixa = (passos) => `<div class="bal-passos">${passos.map(([t, val, sub, cls]) => `<div class="${cls || ""}"><span>${t}</span><b>${typeof val === "string" ? val : fmtR(val)}</b><em>${sub || ""}</em></div>`).join("")}</div>`;
    const sinal = (d) => (d == null ? "—" : (d > 0 ? "+" : d < 0 ? "−" : "") + fmtR(Math.abs(d)));
    const campoIni = S.adm ? `<div class="bal-ini sem-imprimir"><label>Saldo de Dezembro/${ano - 1} (saldo inicial do ano): <input id="estSaldoIni" value="${R.inicial == null ? "" : R.inicial.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}" placeholder="ex.: 409.922,24" /></label><button id="estSaldoIniOk" class="pequeno">Gravar</button></div>` : "";
    if (geral) {
      if (R.inicial == null) return `<div class="bal-box"><div class="bal-tit">⚖️ Balanço geral ${ano}</div>
        <div class="aviso info" style="margin:0 0 10px">Para o balanço, informe o <b>saldo de Dezembro/${ano - 1}</b> (saldo em estoque no fim do ano anterior). Ele é o ponto de partida de Janeiro.</div>${campoIni}
        <div id="estPontos" class="bal-pontos"></div></div>`;
      const temDiv = R.dif != null && Math.abs(R.dif) > bal.tol;
      return `<div class="bal-box">
        <div class="bal-tit">⚖️ Balanço geral ${ano} (Dezembro/${ano - 1} a ${mesN(R.ultimo)})</div>
        <div class="bal-formula"><b>Saldo anterior + Entradas − Saídas = Saldo calculado → comparado com o saldo enviado</b>
          <span>${fmtR(R.inicial)} (Dez/${ano - 1}) + ${fmtR(R.entradasAte)} − ${fmtR(R.saidasAte)} = <b>${fmtR(R.calcFinal)}</b> · saldo enviado em ${mesN(R.ultimo)}: <b>${fmtR(R.informado)}</b> · divergência: <b class="${temDiv ? "neg" : ""}">${sinal(R.dif)}</b></span></div>
        ${caixa([[`Saldo Dezembro/${ano - 1}`, R.inicial, "saldo inicial", "dest"], ["+ Entradas", R.entradasAte, `Jan a ${mesN(R.ultimo)}`], ["− Saídas", R.saidasAte, `Jan a ${mesN(R.ultimo)}`], ["= Saldo calculado", R.calcFinal, `fim de ${mesN(R.ultimo)}`], ["Saldo enviado", R.informado, `planilha de ${mesN(R.ultimo)}`], ["Divergência", sinal(R.dif), temDiv ? `soma das divergências dos ${bal.linhas.filter((l) => l.dif != null).length} meses` : "confere", temDiv ? "div" : "ok"]])}
        ${R.nDiv ? `<div class="aviso alerta" style="margin:12px 0 0">⚠ <b>Possível divergência em ${R.nDiv} mês(es)</b> — veja a coluna "Divergência" no mês a mês. Causas comuns: itens de nota que não entram no estoque (aplicação direta), saídas fora da planilha de Saída, ajustes de inventário, custo diferente entre saída e saldo, ou planilha de saldo tirada em outra data.</div>` : `<div class="aviso ok" style="margin:12px 0 0">✔ Todos os meses fecham: saldo anterior + entrada − saída = saldo enviado.</div>`}
        ${campoIni}
        <div id="estPontos" class="bal-pontos"><div class="mudo">Conferindo os itens das planilhas…</div></div></div>`;
    }
    const L = bal.linhas.find((l) => l.mes === m.mes && l.ano === m.ano);
    if (!L) return "";
    const titulo = `Balanço de ${nomeMes(m.ano, m.mes)}`;
    if (L.ant == null) return `<div class="bal-box"><div class="bal-tit">⚖️ ${titulo}</div><div class="aviso info" style="margin:0 0 10px">${esc(L.obs.join(" · ") || "Falta o saldo do mês anterior.")}</div>${L.mes === 1 ? campoIni : ""}<div id="estPontos" class="bal-pontos"></div></div>`;
    const temDiv = L.dif != null && Math.abs(L.dif) > bal.tol;
    const antN = L.mes === 1 ? `Dezembro/${L.ano - 1}` : MESES[L.mes - 2];
    return `<div class="bal-box">
      <div class="bal-tit">⚖️ ${titulo}</div>
      <div class="bal-formula"><b>Saldo anterior + Entrada = Subtotal · Subtotal − Saída = Saldo calculado</b>
        <span>${antN} tinha o saldo de ${fmtR(L.ant)}; houve entrada de ${fmtR(L.e)} em ${MESES[L.mes - 1]}, totalizando ${fmtR(L.sub)}, e saída de ${fmtR(L.s)}, restando ${fmtR(L.calc)}. O saldo enviado foi ${fmtR(L.t)}: ${L.dif == null ? "—" : temDiv ? `divergência de <b class="neg">${sinal(L.dif)}</b>` : "<b>confere</b>"}.</span></div>
      ${caixa([[`Saldo ${antN}`, L.ant, "saldo anterior", "dest"], ["+ Entrada", L.e, "do mês"], ["= Subtotal", L.sub, ""], ["− Saída", L.s, "do mês"], ["= Saldo calculado", L.calc, "fim do mês"], ["Saldo enviado", L.t, "planilha de saldo"], ["Divergência", sinal(L.dif), temDiv ? (L.dif < 0 ? "saldo enviado MENOR" : "saldo enviado MAIOR") : "confere", L.dif == null ? "" : temDiv ? "div" : "ok"]])}
      ${L.mes === 1 ? campoIni : ""}
      <div id="estPontos" class="bal-pontos"><div class="mudo">Conferindo os itens das planilhas…</div></div></div>`;
  }

  /* conferência item a item (linhas repetidas, datas fora do mês, produto a produto) */
  async function conferirItensEstoque(doAno, m, bal) {
    const alvo = $("#estPontos"); if (!alvo) return;
    const alvoMeses = m ? doAno.filter((x) => x === m || (x.ano * 12 + x.mes === m.ano * 12 + m.mes - 1)) : doAno;
    const itens = {};
    try {
      await Promise.all(alvoMeses.map(async (x) => { const l = await DB.itensEstoque(x.ano, x.mes); itens[chave(x.ano, x.mes)] = Object.fromEntries(l.map((i) => [i.tipo, i.itens || []])); }));
    } catch (e) { alvo.innerHTML = `<div class="aviso erro">Não consegui ler os itens: ${esc(e.message)}</div>`; return; }
    const pontos = [], resumoSo = [];
    let produtos = [];
    const lista = m ? [m] : doAno;
    lista.forEach((x) => {
      const k = chave(x.ano, x.mes), pk = x.mes === 1 ? chave(x.ano - 1, 12) : chave(x.ano, x.mes - 1);
      const c = Estoque.conferirItens(x.ano, x.mes, itens[k], itens[pk]);
      c.pontos.forEach((p) => pontos.push({ ...p, mes: x.mes, ano: x.ano }));
      if (m) produtos = c.produtos;
      const L = bal.linhas.find((l) => l.mes === x.mes && l.ano === x.ano);
      if (L && L.sit === "div") pontos.unshift({ nivel: "alerta", mes: x.mes, ano: x.ano, txt: `saldo anterior ${fmtR(L.ant)} + entrada ${fmtR(L.e)} − saída ${fmtR(L.s)} = ${fmtR(L.calc)}; saldo enviado ${fmtR(L.t)} → divergência de ${L.dif > 0 ? "+" : "−"}${fmtR(Math.abs(L.dif))}.` });
      const semItens = ["entrada", "saida", "saldo"].filter((t) => x.t[t] && !(itens[k] && (itens[k][t] || []).length));
      if (semItens.length && semItens.length === ["entrada", "saida", "saldo"].filter((t) => x.t[t]).length) resumoSo.push(x);
    });
    // meses que vieram só pelo quadro-resumo: uma linha só
    if (resumoSo.length) pontos.push({ nivel: "info", mes: resumoSo[0].mes, ano: resumoSo[0].ano, txt: `${resumoSo.length === 1 ? "Mês enviado" : `${resumoSo.map((x) => MESES[x.mes - 1]).join(", ")} enviados`} pelo quadro-resumo (só totais): a conferência é feita só pelos totais, sem item a item.`, fixo: 1 });
    pontos.sort((a, b) => (b.fixo || 0) - (a.fixo || 0) || a.ano * 12 + a.mes - (b.ano * 12 + b.mes) || (a.nivel === "alerta" ? -1 : 1));
    S.estPontos = pontos.map((p) => ({ ...p, n: p.fixo ? "Geral" : MESES[p.mes - 1] }));
    alvo.innerHTML = `<h4>Pontos a verificar ${pontos.filter((p) => p.nivel === "alerta").length ? `<span class="selo-bal div">${pontos.filter((p) => p.nivel === "alerta").length} alerta(s)</span>` : '<span class="selo-bal ok">nenhum alerta</span>'}</h4>
      ${pontos.length ? `<ul>${pontos.map((p) => `<li class="${p.nivel}">${p.fixo ? "" : `<b>${MESES[p.mes - 1]}:</b> `}${esc(p.txt)}</li>`).join("")}</ul>` : '<div class="mudo">Nenhum ponto de atenção nas planilhas enviadas.</div>'}
      ${m && produtos.length ? `<h4 style="margin-top:12px">Produtos com diferença em ${nomeMes(m.ano, m.mes)} <small class="mudo">(saldo anterior + entradas − saídas ≠ saldo do mês)</small> <button class="pequeno sem-imprimir" id="estDifCsv">⬇ Lista completa (CSV)</button></h4><div id="tabEstDif"></div>` : ""}`;
    if (m && produtos.length) {
      const f3 = (n) => fmt(Math.round(n * 1000) / 1000);
      tabela($("#tabEstDif"), { colunas: [{ t: "Código", k: "cod" }, { t: "Descrição", k: "desc" }, { t: "Saldo ant.", k: "qa", num: 1, fmt: (r) => f3(r.qa) }, { t: "+ Entr.", k: "qe", num: 1, fmt: (r) => f3(r.qe) }, { t: "− Saída", k: "qs", num: 1, fmt: (r) => f3(r.qs) },
        { t: "= Esperado", k: "esperado", num: 1, fmt: (r) => f3(r.esperado) }, { t: "Saldo atual", k: "qt", num: 1, fmt: (r) => `<b>${f3(r.qt)}</b>` }, { t: "Dif. qtd", k: "dq", num: 1, fmt: (r) => `<b class="neg">${r.dq > 0 ? "+" : ""}${f3(r.dq)}</b>` }, { t: "Dif. valor (aprox.)", k: "dv", num: 1, fmt: (r) => fmtR(r.dv) }],
        linhas: produtos.slice(0, 20), rodape: { cod: `${produtos.length} produtos`, desc: produtos.length > 20 ? "(mostrando os 20 maiores)" : "", dv: fmtR(produtos.reduce((a, p) => a + p.dv, 0)) } });
      $("#estDifCsv").onclick = () => baixarCSV(`estoque_diferencas_${m.ano}-${String(m.mes).padStart(2, "0")}.csv`, ["Código", "Descrição", "Saldo anterior", "Entradas", "Saídas", "Esperado", "Saldo atual", "Diferença qtd", "Diferença valor aprox."],
        produtos.map((p) => [p.cod, p.desc, p.qa, p.qe, p.qs, p.esperado, p.qt, p.dq, p.dv]));
    }
  }

  async function rEstoque() {
    let lista = [], erro = null;
    try { lista = await DB.listarEstoque(); } catch (e) { erro = e; }
    const meses = {};
    lista.forEach((r) => { const k = chave(r.ano, r.mes); (meses[k] = meses[k] || { ano: r.ano, mes: r.mes, t: {} }).t[r.tipo] = r; });
    const ordem = Object.values(meses).sort((a, b) => chave(a.ano, a.mes) - chave(b.ano, b.mes));
    const anos = [...new Set(ordem.map((x) => x.ano))].sort((a, b) => b - a);
    if (S.estSel == null || (typeof S.estSel === "number" && !meses[S.estSel]) || (typeof S.estSel === "string" && !anos.includes(+S.estSel.slice(1))))
      S.estSel = ordem.length ? chave(ordem[ordem.length - 1].ano, ordem[ordem.length - 1].mes) : null;
    const geral = typeof S.estSel === "string";
    const ano = geral ? +S.estSel.slice(1) : S.estSel ? Math.floor(S.estSel / 100) : null;
    const m = geral ? null : meses[S.estSel];
    const doAno = ordem.filter((x) => x.ano === ano);
    const v = (x, t) => (x && x.t[t] ? +x.t[t].valor : null);
    // no Geral: entrada e saída somam; o saldo é o do último mês com saldo (é uma fotografia do estoque)
    const ultSaldo = [...doAno].reverse().find((x) => x.t.saldo);
    const E = geral ? doAno.reduce((s2, x) => s2 + (v(x, "entrada") || 0), 0) : v(m, "entrada");
    const Sd = geral ? doAno.reduce((s2, x) => s2 + (v(x, "saida") || 0), 0) : v(m, "saida");
    const T = geral ? (ultSaldo ? v(ultSaldo, "saldo") : null) : v(m, "saldo");
    const rotulo = geral ? `Geral ${ano}` : m ? nomeMes(m.ano, m.mes) : "";
    // saldo inicial do ano = saldo de Dezembro do ano anterior (enviado ou informado pelo ADM)
    const dezAnt = meses[chave(ano - 1, 12)];
    const saldoIni = dezAnt && dezAnt.t.saldo ? +dezAnt.t.saldo.valor : null;
    const bal = Estoque.balanco(doAno.map((x) => ({ ano: x.ano, mes: x.mes, e: v(x, "entrada"), s: v(x, "saida"), t: v(x, "saldo") })), saldoIni);
    const tabelaFalta = erro && /rel_estoque/.test(erro.message);
    let html = `<div class="cabecalho-pag"><h2>Estoque CIMI — Entrada / Saída / Saldo${rotulo ? ` — ${rotulo}` : ""}</h2>
      ${ordem.length ? `<label>Mês: <select id="estMes">${anos.map((a) => `<option value="A${a}" ${geral && ano === a ? "selected" : ""}>📊 Geral ${a} (todos os meses)</option>`).join("")}${[...ordem].reverse().map((x) => `<option value="${chave(x.ano, x.mes)}" ${!geral && S.estSel === chave(x.ano, x.mes) ? "selected" : ""}>${nomeMes(x.ano, x.mes)}</option>`).join("")}</select></label>
      <button class="sem-imprimir" data-rel="pdf">📄 Relatório PDF</button><button class="sem-imprimir" data-rel="xlsx">📊 Relatório Excel</button>` : ""}
      ${S.adm ? '<button class="primario sem-imprimir" id="estImp">⬆ Importar planilha / Atualizar dados</button>' : ""}</div>`;
    if (tabelaFalta) html += `<div class="aviso alerta">A tabela do estoque ainda não existe no Supabase. Rode o arquivo <b>sql/estoque.sql</b> no SQL Editor.</div>`;
    else if (erro) html += `<div class="aviso erro">${esc(erro.message)}</div>`;
    if (!ordem.length) {
      conteudo.innerHTML = html + `<div class="cartao vazio"><div class="grande">Ainda não há dados de estoque</div><p>${S.adm ? "Clique em ⬆ Importar planilha / Atualizar dados e envie as planilhas de Entrada, Saída e Saldo em Estoque do mês." : "Assim que o ADM enviar as planilhas do mês, os números aparecem aqui."}</p></div>`;
      if ($("#estImp")) $("#estImp").onclick = abrirImportEstoque;
      return;
    }
    const falta = (x) => (x == null ? '<span class="mudo" style="font-size:14px">não enviado</span>' : fmtR(x));
    html += `<div class="quadro-est">
        <div class="qe-tit">CIMI - ${geral ? `Geral ${ano}` : nomeMes(m.ano, m.mes)}</div>
        <div class="qe-cab"><div>ENTRADA</div><div>SAÍDA</div></div>
        <div class="qe-val"><div>${falta(E)}</div><div>${falta(Sd)}</div></div>
        <div class="qe-tit">SALDO EM ESTOQUE${geral && ultSaldo ? ` <span style="font-weight:400;font-size:13px">(saldo de ${nomeMes(ultSaldo.ano, ultSaldo.mes)})</span>` : ""}</div>
        <div class="qe-val qe-um"><div>${falta(T)}</div></div>
      </div>
      ${geral ? resumoAnoHtml(bal.resumo, ano) : ""}
      ${balancoHtml(bal, geral, m, ano)}
      <div class="cartao" style="margin:0 0 18px"><h3>Movimento do estoque mês a mês — ${ano}</h3>
        <div class="sub">Saldo anterior + o que entrou − o que saiu = o que restou. O que restou deveria ser igual ao saldo enviado, que passa para o próximo mês; a diferença é a possível divergência.</div><div id="tabEstMes"></div></div>
      ${!geral ? `<div class="mudo" style="text-align:center;margin:-6px 0 14px">${["entrada", "saida", "saldo"].map((t) => m.t[t] ? `${NOME_EST[t]}: ${m.t[t].n_itens ? `${fmt(m.t[t].n_itens)} itens · qtd ${fmt(+m.t[t].quantidade)}` : "valor do quadro-resumo (sem lista de itens)"}${m.t[t].arquivo ? ` · <i>${esc(m.t[t].arquivo)}</i>` : ""}` : `${NOME_EST[t]}: não enviado`).join("<br>")}</div>` : ""}
      <div class="grade g2">
        <div class="cartao"><h3>Entrada x Saída — ${ano}</h3><div class="sub">Valor por mês (R$)</div><div class="grafico"><canvas id="gEst"></canvas></div></div>
        <div class="cartao"><h3>Saldo em estoque — ${ano}</h3><div class="sub">Valor do estoque no fim de cada mês (R$)</div><div class="grafico"><canvas id="gSaldo"></canvas></div></div>
      </div>

      ${!geral ? `<div class="cartao" style="margin-top:18px"><h3>Itens do mês</h3><div class="sub">Maiores valores de cada planilha — use ⬇ para baixar a lista completa</div>
        <div class="modos sem-imprimir" style="margin:6px 0 10px">${["entrada", "saida", "saldo"].filter((t) => m.t[t]).map((t, i) => `<button class="modo ${(S.estAba || "entrada") === t || (!m.t[S.estAba || "entrada"] && i === 0) ? "ativa" : ""}" data-esta="${t}">${NOME_EST[t]}</button>`).join("")}
        <button class="sem-imprimir" id="estCsv">⬇ Baixar lista completa (CSV)</button></div><div id="tabEstItens"><div class="mudo">Carregando…</div></div></div>` : ""}
      ${S.adm ? `<div class="cartao" style="margin-top:18px"><h3>🛠 Planilhas gravadas</h3><div class="tabela-wrap"><table><thead><tr><th>Mês</th><th>Planilha</th><th class="num">Valor</th><th class="num">Itens</th><th>Arquivo</th><th></th></tr></thead><tbody>
        ${[...lista].sort((a, b) => chave(b.ano, b.mes) - chave(a.ano, a.mes)).map((r) => `<tr><td>${nomeMes(r.ano, r.mes)}</td><td>${NOME_EST[r.tipo]}</td><td class="num">${fmtR(+r.valor)}</td><td class="num">${fmt(r.n_itens)}</td><td>${esc(r.arquivo || "")}</td><td><button class="pequeno perigo" data-estdel="${r.ano}-${r.mes}-${r.tipo}">Excluir</button></td></tr>`).join("")}</tbody></table></div></div>` : ""}`;
    conteudo.innerHTML = html;
    const lab = doAno.map((x) => MESES[x.mes - 1].slice(0, 3));
    grafico($("#gEst"), { type: "bar", data: { labels: lab, datasets: [
      { label: "Entrada", data: doAno.map((x) => v(x, "entrada")), backgroundColor: "#5e9e1e", ...barraOpts },
      { label: "Saída", data: doAno.map((x) => v(x, "saida")), backgroundColor: "#e8890c", ...barraOpts }] },
      options: { plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmtR(c.parsed.y)}` } } }, scales: { x: eixoX(), y: { beginAtZero: true } } } });
    grafico($("#gSaldo"), { type: "bar", data: { labels: lab, datasets: [{ label: "Saldo em estoque", data: doAno.map((x) => v(x, "saldo")), backgroundColor: "#3f474f", ...barraOpts }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => fmtR(c.parsed.y) } } }, scales: { x: eixoX(), y: { beginAtZero: true } } } });
    const SIT = { ok: '<span class="selo-bal ok">✔ confere</span>', div: '<span class="selo-bal div">⚠ divergência</span>', falta: '<span class="selo-bal falta">… falta dado</span>', inicial: '<span class="selo-bal falta">falta saldo inicial</span>' };
    const sinal = (d) => (d == null ? "—" : (d > 0 ? "+" : d < 0 ? "−" : "") + fmtR(Math.abs(d)));
    tabela($("#tabEstMes"), { colunas: [{ t: "Mês", k: "n", fmt: (r) => `<b>${r.n}</b>` },
      { t: "Saldo anterior", k: "ant", num: 1, fmt: (r) => fmtR(r.ant) },
      { t: "+ Entrou", k: "e", num: 1, fmt: (r) => `<span class="pos">${fmtR(r.e)}</span>` },
      { t: "− Saiu", k: "s", num: 1, fmt: (r) => `<span class="sai">${fmtR(r.s)}</span>` },
      { t: "= Restou (calculado)", k: "calc", num: 1, fmt: (r) => fmtR(r.calc) },
      { t: "Saldo enviado → próximo mês", k: "t", num: 1, fmt: (r) => `<b>${fmtR(r.t)}</b>` },
      { t: "Possível divergência", k: "dif", num: 1, fmt: (r) => (r.dif == null ? `<span class="mudo">${esc(r.obs[0] || "—")}</span>` : `<b class="${Math.abs(r.dif) > bal.tol ? "neg" : "okv"}">${Math.abs(r.dif) > bal.tol ? sinal(r.dif) : "✔ confere"}</b>`) }],
      linhas: bal.linhas.map((l) => ({ ...l, n: MESES[l.mes - 1] })),
      rodape: { n: "TOTAL", ant: bal.resumo.inicial == null ? "" : `${fmtR(bal.resumo.inicial)} (Dez/${ano - 1})`, e: fmtR(bal.resumo.entradas), s: fmtR(bal.resumo.saidas), calc: "", t: ultSaldo ? `${fmtR(v(ultSaldo, "saldo"))} (${MESES[ultSaldo.mes - 1]})` : "—",
        dif: sinal(bal.resumo.somaDif) } });
    if (!geral && m) $("#tabEstMes").querySelectorAll("tbody tr").forEach((tr, i) => tr.classList.toggle("linha-sel", bal.linhas[i] && bal.linhas[i].mes === m.mes));
    // gravar o saldo inicial (Dezembro do ano anterior)
    if ($("#estSaldoIniOk")) $("#estSaldoIniOk").onclick = async () => {
      const txt = $("#estSaldoIni").value.trim(), val = parseFloat(txt.replace(/[R$\s.]/g, "").replace(",", "."));
      if (isNaN(val)) { alert("Digite o valor do saldo, ex.: 409.922,24"); return; }
      try { await DB.salvarEstoque({ ano: ano - 1, mes: 12, tipo: "saldo", valor: Math.round(val * 100) / 100, quantidade: 0, itens: [] }, { arquivo: "saldo inicial informado no balanço", usuario: S.usuario ? usuarioCurto(S.usuario.email) : "" }); rEstoque(); }
      catch (e) { alert("Erro ao gravar: " + e.message); }
    };
    conferirItensEstoque(doAno, geral ? null : m, bal);
    $("#estMes").onchange = (e) => { const val = e.target.value; S.estSel = val.startsWith("A") ? val : +val; rEstoque(); };
    if ($("#estImp")) $("#estImp").onclick = abrirImportEstoque;
    ligarRelatorios("estoque", () => ({ rotulo: geral ? `Geral ${ano}` : nomeMes(m.ano, m.mes), arq: geral ? `Geral-${ano}` : `${String(m.mes).padStart(2, "0")}-${m.ano}`, entrada: E, saida: Sd, saldo: T,
      meses: doAno.map((x) => ({ n: MESES[x.mes - 1], e: v(x, "entrada"), s: v(x, "saida"), t: v(x, "saldo") })),
      balanco: { ...bal, linhas: bal.linhas.map((l) => ({ ...l, n: MESES[l.mes - 1] })), mesSel: geral ? null : m.mes, pontos: S.estPontos || [] } }));
    document.querySelectorAll("[data-estdel]").forEach((b) => (b.onclick = async () => {
      const [a, ms, t] = b.dataset.estdel.split("-");
      if (!confirm(`Excluir a planilha de ${NOME_EST[t]} de ${nomeMes(+a, +ms)}?`)) return;
      try { await DB.excluirEstoque(+a, +ms, t); rEstoque(); } catch (e) { alert("Erro: " + e.message); }
    }));
    if (!geral) {
      let itens = [];
      try { itens = await DB.itensEstoque(m.ano, m.mes); } catch (e) { $("#tabEstItens").innerHTML = `<div class="aviso erro">${esc(e.message)}</div>`; return; }
      const mostrar = (t) => {
        S.estAba = t;
        document.querySelectorAll("[data-esta]").forEach((b) => b.classList.toggle("ativa", b.dataset.esta === t));
        const its = ((itens.find((x) => x.tipo === t) || {}).itens || []).slice();
        // junta o mesmo produto e mostra os maiores valores
        const porCod = {};
        its.forEach(([c, d, q, val]) => { const k = c || d; const g = (porCod[k] = porCod[k] || { c, d, q: 0, v: 0, n: 0 }); g.q += +q || 0; g.v += +val || 0; g.n++; });
        const linhas = Object.values(porCod).sort((a, b) => b.v - a.v);
        if (!its.length) { $("#tabEstItens").innerHTML = '<div class="mudo">Este mês foi enviado pelo quadro-resumo (só os valores totais), sem a lista de itens.</div>'; return; }
        tabela($("#tabEstItens"), { colunas: [{ t: "Código", k: "c" }, { t: "Descrição", k: "d" }, { t: t === "saldo" ? "Saldo" : "Quantidade", k: "q", num: 1, fmt: (r) => fmt(Math.round(r.q * 100) / 100) }, { t: "Valor", k: "v", num: 1, fmt: (r) => fmtR(r.v) }],
          linhas: linhas.slice(0, 30), rodape: { c: `${linhas.length} produtos`, d: linhas.length > 30 ? "(mostrando os 30 maiores)" : "", q: fmt(Math.round(linhas.reduce((s2, r) => s2 + r.q, 0) * 100) / 100), v: fmtR(linhas.reduce((s2, r) => s2 + r.v, 0)) } });
        $("#estCsv").onclick = () => baixarCSV(`estoque_${t}_${m.ano}-${String(m.mes).padStart(2, "0")}.csv`, ["Código", "Descrição", t === "saldo" ? "Saldo em estoque" : "Quantidade", "Valor", "Data"], its);
      };
      document.querySelectorAll("[data-esta]").forEach((b) => (b.onclick = () => mostrar(b.dataset.esta)));
      const primeiro = m.t[S.estAba] ? S.estAba : ["entrada", "saida", "saldo"].find((t) => m.t[t]);
      if (primeiro) mostrar(primeiro);
    }
  }

  function abrirImportEstoque() {
    const fundo = document.createElement("div");
    fundo.className = "fundo-modal";
    fundo.innerHTML = `<div class="modal"><button class="fechar" id="eFechar">✕ Fechar</button>
      <h3 style="margin-top:0">⬆ Importar planilha / Atualizar dados — Estoque CIMI</h3>
      <div class="sub">Envie as planilhas do mês: <b>1 - Entrada</b> (Itens de Notas Fiscais), <b>2 - Saída</b> (Itens de Movimentação Interna) e <b>3 - Saldo em Estoque</b>. Pode escolher as três de uma vez.
      Para os <b>meses já fechados</b>, pode enviar só o <b>quadro CIMI</b> (ENTRADA / SAÍDA / SALDO EM ESTOQUE) em <b>PDF</b> ou planilha — o sistema grava os três valores do mês, sem a lista de itens.
      Tudo o que vier na planilha entra na soma. Ao gravar, a planilha daquele tipo e mês <b>substitui</b> a que já estava gravada.</div>
      <label class="soltar" style="padding:12px 16px;margin:12px 0"><input type="file" id="eArq" accept=".xlsx,.xlsm,.xls,.csv,.pdf" multiple class="oculto"><b>📄 Escolher planilhas</b></label>
      <div id="ePrev"></div></div>`;
    document.body.appendChild(fundo);
    const fechar = () => fundo.remove();
    $("#eFechar").onclick = fechar;
    fundo.onclick = (e) => { if (e.target === fundo) fechar(); };
    $("#eArq").click();
    $("#eArq").onchange = async (e) => {
      const arqs = [...e.target.files]; if (!arqs.length) return;
      const prev = $("#ePrev"); prev.innerHTML = '<div class="mudo">Lendo…</div>';
      const lidos = [];
      for (const f of arqs) {
        try {
          const abas = /\.pdf$/i.test(f.name) ? await Quadros.abasDoPdf(f) : await lerArquivo(f);
          const r = Estoque.ler(abas, f.name);
          if (r) lidos.push({ ...r, arquivo: f.name });
          else {
            // quadro-resumo do mês (PDF ou planilha): ENTRADA / SAÍDA / TOTAL ESTOQUE
            const res = Estoque.lerResumo(abas, f.name);
            if (res) res.forEach((x) => lidos.push({ ...x, arquivo: f.name }));
            else lidos.push({ arquivo: f.name, erro: "Não reconheci as colunas de Entrada, Saída ou Saldo, nem o quadro CIMI (ENTRADA / SAIDA / SALDO EM ESTOQUE)." });
          }
        }
        catch (err) { lidos.push({ arquivo: f.name, erro: err.message }); }
      }
      // planilha de saldo não tem data: usa o mês das outras do mesmo envio (ou o mês aberto na tela)
      const ref = lidos.find((x) => !x.erro && x.mes) || (typeof S.estSel === "number" ? { ano: Math.floor(S.estSel / 100), mes: S.estSel % 100 } : { ano: new Date().getFullYear(), mes: new Date().getMonth() + 1 });
      lidos.forEach((x) => { if (!x.erro) { x.ano = x.ano || ref.ano; x.mes = x.mes || ref.mes; } });
      let ja = [];
      try { ja = await DB.listarEstoque(); } catch (err) { /* tabela ainda não criada */ }
      prev.innerHTML = `<div class="tabela-wrap"><table><thead><tr><th></th><th>Arquivo</th><th>Planilha</th><th>Mês</th><th>Ano</th><th class="num">Itens</th><th class="num">Valor</th><th>Situação</th></tr></thead><tbody>
        ${lidos.map((x, i) => x.erro ? `<tr><td></td><td>${esc(x.arquivo)}</td><td colspan="6"><span class="desce">${esc(x.erro)}</span></td></tr>`
          : `<tr><td><input type="checkbox" data-ei="${i}" checked></td><td>${esc(x.arquivo)}</td><td><b>${NOME_EST[x.tipo]}</b></td>
            <td><select data-em="${i}">${MESES.map((n, j) => `<option value="${j + 1}" ${j + 1 === x.mes ? "selected" : ""}>${n}</option>`).join("")}</select>${x.tipo === "saldo" || !x.mesDaData ? '<br><span class="mudo">confira o mês</span>' : ""}</td>
            <td><input type="number" data-ea="${i}" value="${x.ano}" style="width:80px"></td><td class="num">${x.resumo ? '<span class="mudo">quadro</span>' : fmt(x.itens.length)}</td><td class="num"><b>${fmtR(x.valor)}</b></td>
            <td>${(() => { const j = ja.find((r) => r.ano === x.ano && r.mes === x.mes && r.tipo === x.tipo); return j ? `<span class="selo bom">atualiza (${fmtR(+j.valor)} → ${fmtR(x.valor)})</span>` : '<span class="selo bom">novo</span>'; })()}</td></tr>`).join("")}</tbody></table></div>
        <button class="primario" id="eGravar" style="margin-top:10px">Gravar planilhas marcadas</button> <span id="eSt" class="mudo"></span>`;
      $("#eGravar").onclick = async () => {
        const sel = [...document.querySelectorAll("[data-ei]:checked")].map((c) => { const i = +c.dataset.ei; return { ...lidos[i], mes: +$(`[data-em="${i}"]`).value, ano: +$(`[data-ea="${i}"]`).value }; });
        if (!sel.length) return alert("Marque pelo menos uma planilha.");
        const rep = sel.map((x) => `${x.ano}-${x.mes}-${x.tipo}`).filter((k, i, a) => a.indexOf(k) !== i);
        if (rep.length) return alert("Há duas planilhas do mesmo tipo para o mesmo mês. Desmarque uma.");
        const btn = $("#eGravar"); btn.disabled = true;
        try {
          for (const x of sel) { $("#eSt").textContent = `Gravando ${NOME_EST[x.tipo]} de ${nomeMes(x.ano, x.mes)}…`; await DB.salvarEstoque(x, { arquivo: x.arquivo, usuario: S.usuario ? usuarioCurto(S.usuario.email) : "" }); }
          S.estSel = chave(sel[0].ano, sel[0].mes);
          fechar();
          await rEstoque();
          const ok = document.createElement("div"); ok.className = "aviso ok";
          ok.innerHTML = `✔ Gravado: ${sel.map((x) => `${NOME_EST[x.tipo]} de ${nomeMes(x.ano, x.mes)} (${fmtR(x.valor)})`).join(" · ")}.`;
          conteudo.prepend(ok);
        } catch (err) { console.error(err); btn.disabled = false; $("#eSt").innerHTML = `<span class="desce">Erro: ${esc(/rel_estoque/.test(err.message) ? "rode o sql/estoque.sql no Supabase. (" + err.message + ")" : err.message)}</span>`; }
      };
    };
  }

  /* =================== CHAMADOS POR ESTAÇÃO BRT =================== */
  // junta os meses: importados das planilhas BRT + calculados dos chamados gravados (estes têm prioridade)
  async function mesesBrt(linha) {
    let hist = [], erro = null;
    try { hist = await DB.listarBrt(linha); } catch (e) { erro = e; }
    const mapa = {};
    hist.forEach((r) => {
      const k = chave(r.ano, r.mes);
      if (!mapa[k]) mapa[k] = { ano: r.ano, mes: r.mes, fonte: "planilha", arquivo: r.arquivo, enviado_por: r.enviado_por, enviado_em: r.enviado_em, rows: [] };
      mapa[k].rows.push(r);
    });
    Object.values(mapa).forEach((m) => (m.estacoes = BRT.deGravadas(m.rows)));
    for (const sm of S.meses) {
      const ch = await chamadosDe(sm.ano, sm.mes);
      if (!ch.some((c) => c.edificio)) continue;
      const k = chave(sm.ano, sm.mes);
      mapa[k] = { ano: sm.ano, mes: sm.mes, fonte: "sistema", estacoes: BRT.contarChamados(ch).dados[linha], temPlanilha: !!mapa[k] };
    }
    const lista = Object.values(mapa).sort((a, b) => chave(a.ano, a.mes) - chave(b.ano, b.mes));
    lista.forEach((m) => (m.total = Object.values(m.estacoes).reduce((s, o) => s + Object.values(o).reduce((a, b) => a + b, 0), 0)));
    return { lista, erro };
  }
  const tiposBrt = (estacoes, forcarPadrao) => {
    const usados = new Set(); Object.values(estacoes).forEach((o) => Object.entries(o).forEach(([t, v]) => v && usados.add(t)));
    const padrao = window.TIPOS_SERVICO || [];
    const novo = forcarPadrao || padrao.some((t) => usados.has(t));
    return [...(novo ? padrao : []), ...[...usados].filter((t) => !padrao.includes(t))];
  };

  const botoesBrt = (ativo) => `<div class="modos sem-imprimir" style="margin:0"><button class="modo ${ativo === "GERAL" ? "ativa" : ""}" data-lin="GERAL">📊 Geral (os dois BRT)</button>${Object.entries(window.ESTACOES_BRT || {}).map(([k, x]) => `<button class="modo ${k === ativo ? "ativa" : ""}" data-lin="${k}">🚉 ${esc(x.nome)}</button>`).join("")}</div>`;

  // GERAL: os dois eixos juntos, mês a mês
  async function rBrtGeral() {
    const LIN = window.ESTACOES_BRT || {};
    const chaves = Object.keys(LIN);
    const porLinha = {};
    for (const k of chaves) porLinha[k] = (await mesesBrt(k)).lista;
    const mapa = {};
    chaves.forEach((k) => porLinha[k].forEach((x) => { const c = chave(x.ano, x.mes); mapa[c] = mapa[c] || { ano: x.ano, mes: x.mes, linhas: {} }; mapa[c].linhas[k] = x; }));
    const lista = Object.values(mapa).sort((a, b) => chave(a.ano, a.mes) - chave(b.ano, b.mes));
    // "Geral do ano" soma todos os meses do ano (padrão desta visão)
    const anos = [...new Set(lista.map((x) => x.ano))].sort((a, b) => b - a);
    const somaAno = (ano) => {
      const meses = lista.filter((x) => x.ano === ano), linhas = {};
      chaves.forEach((k) => {
        const ms = meses.map((x) => x.linhas[k]).filter(Boolean);
        if (!ms.length) return;
        const est = {};
        ms.forEach((x) => Object.entries(x.estacoes).forEach(([n, o]) => { est[n] = est[n] || {}; Object.entries(o).forEach(([t, v]) => (est[n][t] = (est[n][t] || 0) + v)); }));
        linhas[k] = { estacoes: est, total: ms.reduce((s, x) => s + x.total, 0), fonte: ms.some((x) => x.fonte === "sistema") ? "sistema" : "planilha", nMeses: ms.length };
      });
      return { ano, mes: null, geral: true, linhas, nMeses: meses.length };
    };
    if (S.brtMesG == null || (typeof S.brtMesG === "string" && !anos.includes(+S.brtMesG.slice(1)))) S.brtMesG = anos.length ? "A" + anos[0] : null;
    let m = null;
    if (typeof S.brtMesG === "string") m = somaAno(+S.brtMesG.slice(1));
    else m = lista.find((x) => chave(x.ano, x.mes) === S.brtMesG) || null;
    if (!m && anos.length) { S.brtMesG = "A" + anos[0]; m = somaAno(anos[0]); }
    const rotulo = m ? (m.geral ? `Geral ${m.ano}` : nomeMes(m.ano, m.mes)) : "";
    const totL = (x, k) => (x.linhas[k] ? x.linhas[k].total : 0);
    const totM = (x) => chaves.reduce((s, k) => s + totL(x, k), 0);
    let html = `<div class="cabecalho-pag"><h2>Chamados por Estação — Geral BRT${m ? ` — ${rotulo}` : ""}</h2>${botoesBrt("GERAL")}
      ${S.adm ? '<button class="primario sem-imprimir" id="brtIrImportar">⬆ Importar planilha / Atualizar dados</button>' : ""}
      ${lista.length ? `<label>Mês: <select id="bMes">${anos.map((a) => `<option value="A${a}" ${S.brtMesG === "A" + a ? "selected" : ""}>📊 Geral ${a} (todos os meses)</option>`).join("")}${[...lista].reverse().map((x) => `<option value="${chave(x.ano, x.mes)}" ${S.brtMesG === chave(x.ano, x.mes) ? "selected" : ""}>${nomeMes(x.ano, x.mes)}</option>`).join("")}</select></label>
      <button class="sem-imprimir" data-rel="pdf">📄 Relatório PDF</button><button class="sem-imprimir" data-rel="xlsx">📊 Relatório Excel</button><button class="sem-imprimir" id="csvBrtG">⬇ Baixar (CSV)</button>
      <button class="sem-imprimir" data-relcg="pdf" title="Quadros de todas as estações dos dois BRT + consolidados">📄 Consolidado Geral (PDF)</button><button class="sem-imprimir" data-relcg="xlsx" title="Quadros de todas as estações dos dois BRT + consolidados">📊 Consolidado Geral (Excel)</button>
      <button class="sem-imprimir" data-relbrt="docx" title="Relatório consolidado de manutenção, em texto">📝 Relatório consolidado (Word)</button><button class="sem-imprimir" data-relbrt="pdf" title="Relatório consolidado de manutenção, em texto">📝 Relatório consolidado (PDF)</button>` : ""}</div>`;
    if (!m) { conteudo.innerHTML = html + '<div class="cartao vazio"><div class="grande">Ainda não há dados dos BRT</div></div>'; ligarBotoesBrt(); return; }
    const mesUp = m.geral ? `GERAL ${m.ano}` : MESES[m.mes - 1].toUpperCase() + "/" + m.ano;
    // tipos do mês (soma dos dois eixos)
    const tiposSet = new Set(); chaves.forEach((k) => { const x = m.linhas[k]; if (x) tiposBrt(x.estacoes, x.fonte === "sistema").forEach((t) => tiposSet.add(t)); });
    const tipos = [...tiposSet];
    const porTipo = (k, t) => { const x = m.linhas[k]; return x ? Object.values(x.estacoes).reduce((s, o) => s + (o[t] || 0), 0) : 0; };
    const total = totM(m);
    const doAno = lista.filter((x) => x.ano === m.ano);
    // grupos (terminal + estações) dos dois eixos
    const grupos = [];
    chaves.forEach((k) => { const x = m.linhas[k]; if (!x) return; BRT.grupos(k, Object.keys(x.estacoes)).forEach((g) => grupos.push({ linha: LIN[k].nome, titulo: g.titulo, n: g.nomes.length, v: g.nomes.reduce((s, n) => s + Object.values(x.estacoes[n] || {}).reduce((a, b) => a + b, 0), 0) })); });
    html += `<div class="loc-geral">
        <div class="loc-geral-tit">GERAL BRT — ${mesUp}${m.geral ? ` <span class="mudo" style="font-weight:400">· soma de ${m.nMeses} ${m.nMeses === 1 ? "mês" : "meses"}</span>` : ""}</div>
        <div class="tipos-geral">${chaves.map((k) => `<div><span>${esc(LIN[k].nome)}</span><b>${fmt(totL(m, k))}</b><em>${fmtPct(pct(totL(m, k), total), 1)}${m.linhas[k] ? (m.geral ? "" : m.linhas[k].fonte === "sistema" ? " · do sistema" : " · da planilha") : " · sem dados"}</em></div>`).join("")}<div class="tg-total"><span>Total dos dois BRT</span><b>${fmt(total)}</b><em>100%</em></div></div>
        <div class="tipos-geral" style="margin-top:10px">${tipos.map((t) => { const v = chaves.reduce((s, k) => s + porTipo(k, t), 0); return `<div><span>${esc(t)}</span><b>${fmt(v)}</b><em>${fmtPct(pct(v, total), 1)}</em></div>`; }).join("")}</div>
      </div>
      <div class="grade g2" style="margin-top:18px">
        <div class="cartao"><h3>Chamados por mês — ${m.ano}</h3><div class="sub">Fechados nas estações e terminais de cada eixo</div><div class="grafico"><canvas id="gBrtG"></canvas></div></div>
        <div class="cartao"><h3>Mês a mês — ${m.ano}</h3><div class="sub">Total de cada BRT por mês</div><div id="tabBrtMes"></div></div>
      </div>
      <div class="grade g2" style="margin-top:18px">
        <div class="cartao"><h3>Tipos de serviço — ${rotulo}</h3><div class="sub">Por eixo e total</div><div id="tabBrtTipo"></div></div>
        <div class="cartao"><h3>Por terminal — ${rotulo}</h3><div class="sub">Cada terminal somado às estações do seu grupo</div><div id="tabBrtGrupo"></div></div>
      </div><div id="brtAdm"></div>`;
    conteudo.innerHTML = html;
    const cores = ["#5e9e1e", "#e8890c"];
    grafico($("#gBrtG"), { type: "bar", data: { labels: doAno.map((x) => MESES[x.mes - 1].slice(0, 3)), datasets: chaves.map((k, i) => ({ label: LIN[k].nome, data: doAno.map((x) => totL(x, k)), backgroundColor: doAno.map((x) => (m.geral || x.mes === m.mes ? cores[i % 2] : cores[i % 2] + "66")), ...barraOpts })) },
      options: { plugins: { legend: { position: "bottom" } }, scales: { x: eixoX(), y: { beginAtZero: true } } } });
    tabela($("#tabBrtMes"), { colunas: [{ t: "Mês", k: "n" }, ...chaves.map((k) => ({ t: LIN[k].nome, k, num: 1, fmt: (r) => fmt(r[k]) })), { t: "Total", k: "t", num: 1, fmt: (r) => `<b>${fmt(r.t)}</b>` }],
      linhas: doAno.map((x) => Object.assign({ n: MESES[x.mes - 1], t: totM(x) }, ...chaves.map((k) => ({ [k]: totL(x, k) })))),
      rodape: Object.assign({ n: "TOTAL", t: fmt(doAno.reduce((s, x) => s + totM(x), 0)) }, ...chaves.map((k) => ({ [k]: fmt(doAno.reduce((s, x) => s + totL(x, k), 0)) }))) });
    tabela($("#tabBrtTipo"), { colunas: [{ t: "Tipo", k: "n" }, ...chaves.map((k) => ({ t: LIN[k].nome, k, num: 1, fmt: (r) => fmt(r[k]) })), { t: "Total", k: "t", num: 1, fmt: (r) => `<b>${fmt(r.t)}</b>` }],
      linhas: tipos.map((t) => Object.assign({ n: t, t: chaves.reduce((s, k) => s + porTipo(k, t), 0) }, ...chaves.map((k) => ({ [k]: porTipo(k, t) })))),
      rodape: Object.assign({ n: "TOTAL", t: fmt(total) }, ...chaves.map((k) => ({ [k]: fmt(totL(m, k)) }))) });
    tabela($("#tabBrtGrupo"), { colunas: [{ t: "Grupo", k: "titulo", fmt: (r) => `${esc(r.titulo)}${r.n > 1 ? ` <span class="mudo">(${r.n} locais)</span>` : ""}` }, { t: "BRT", k: "linha" }, { t: "Chamados", k: "v", num: 1, fmt: (r) => fmt(r.v) }, { t: "%", k: "p", num: 1, fmt: (r) => fmtPct(r.p, 1) }],
      linhas: grupos.map((g) => ({ ...g, p: pct(g.v, total) })), rodape: { titulo: "TOTAL", v: fmt(total), p: "100%" } });
    const linhasCsv = doAno.map((x) => [MESES[x.mes - 1] + "/" + x.ano, ...chaves.map((k) => totL(x, k)), totM(x)]);
    $("#csvBrtG").onclick = () => baixarCSV(`brt_geral_${m.ano}.csv`, ["Mês", ...chaves.map((k) => LIN[k].nome), "Total"], linhasCsv);
    ligarRelatorios("brtGeral", () => ({ mes: m, rotulo: mesUp, nomes: chaves.map((k) => LIN[k].nome), meses: doAno.map((x) => ({ mes: x.mes, vals: chaves.map((k) => totL(x, k)) })),
      tipos: tipos.map((t) => ({ t, vals: chaves.map((k) => porTipo(k, t)) })), grupos: grupos.map((g) => ({ t: g.titulo, linha: g.linha, v: g.v })) }));
    // "Consolidado Geral - Mês": quadros de todas as estações dos dois BRT (Norte-Sul primeiro, como no modelo)
    document.querySelectorAll("[data-relcg]").forEach((b) => (b.onclick = async () => {
      const txt = b.textContent; b.disabled = true; b.textContent = "Gerando…";
      try {
        const ordem = [...chaves].sort((a, c) => (/norte/i.test(LIN[a].nome) ? -1 : 0) - (/norte/i.test(LIN[c].nome) ? -1 : 0));
        const linhasCg = ordem.filter((k) => m.linhas[k]).map((k) => { const est = m.linhas[k].estacoes;
          return { nome: LIN[k].nome, estacoes: est, grupos: BRT.grupos(k, Object.keys(est).filter((n) => Object.values(est[n] || {}).some((v) => v))) }; });
        await Relatorios.gerar("brtConsolidado", b.dataset.relcg, { mes: m, linhas: linhasCg, tipos });
      } catch (err) { console.error(err); alert("Não foi possível gerar o relatório: " + err.message); }
      finally { b.disabled = false; b.textContent = txt; }
    }));
    // Relatório consolidado de manutenção (texto, Word/PDF) — detalhe pelos chamados do sistema
    document.querySelectorAll("[data-relbrt]").forEach((b) => (b.onclick = async () => {
      const txt = b.textContent; b.disabled = true; b.textContent = "Gerando…";
      try {
        const escopo = m.geral ? doAno : [lista.find((x) => x.ano === m.ano && x.mes === m.mes)].filter(Boolean);
        const tiposR = {}; let totalR = 0; const semDetalhe = [];
        for (const x of escopo) {
          const doSistema = chaves.some((k) => x.linhas[k] && x.linhas[k].fonte === "sistema");
          if (doSistema) {
            const d = BRT.detalharChamados(await chamadosDe(x.ano, x.mes));
            Object.entries(d.tipos).forEach(([t, g]) => { const a = (tiposR[t] = tiposR[t] || { total: 0, sub: {} }); a.total += g.total; Object.entries(g.sub).forEach(([sb, q]) => (a.sub[sb] = (a.sub[sb] || 0) + q)); });
            totalR += d.total;
          } else {
            semDetalhe.push(MESES[x.mes - 1]);
            chaves.forEach((k) => { const l = x.linhas[k]; if (!l) return; Object.values(l.estacoes).forEach((o) => Object.entries(o).forEach(([t, q]) => { if (!q) return; const a = (tiposR[t] = tiposR[t] || { total: 0, sub: {} }); a.total += q; totalR += q; })); });
          }
        }
        const nm = RelatorioBRT.MESES;
        const rotulo = m.geral
          ? { titulo: `Ano de ${m.ano}${doAno.length ? ` (${nm[doAno[0].mes - 1]} a ${nm[doAno[doAno.length - 1].mes - 1]})` : ""}`, durante: `durante o ano de ${m.ano}`, no: `no ano de ${m.ano}` }
          : { titulo: `Mês de ${nm[m.mes - 1].replace(/^\w/, (c) => c.toUpperCase())} de ${m.ano}`, durante: `durante o mês de ${nm[m.mes - 1]} de ${m.ano}`, no: `no mês de ${nm[m.mes - 1]} de ${m.ano}` };
        const detalhado = semDetalhe.length === 0;
        const nota = !detalhado ? (m.geral && semDetalhe.length < escopo.length
          ? `Observação: o detalhamento por serviço considera apenas os meses com a planilha de chamados importada; ${semDetalhe.join(", ")} entraram somente com os totais por tipo de serviço (planilha BRT).`
          : `Observação: este período foi importado pela planilha BRT, que traz apenas os totais por tipo de serviço; por isso o relatório não detalha os serviços de cada tipo.`) : null;
        await RelatorioBRT.gerar(b.dataset.relbrt, { rotulo, rotuloRodape: m.geral ? String(m.ano) : `${nm[m.mes - 1].replace(/^\w/, (c) => c.toUpperCase())} de ${m.ano}`, tipos: tiposR, total: totalR, detalhado: detalhado || (m.geral && semDetalhe.length < escopo.length), nota },
          `Relatorio Consolidado Manutencao Estacoes BRT Norte Sul e Leste Oeste - ${m.geral ? m.ano : nm[m.mes - 1].replace(/^\w/, (c) => c.toUpperCase()) + " " + m.ano}`);
      } catch (err) { console.error(err); alert("Não foi possível gerar o relatório: " + err.message); }
      finally { b.disabled = false; b.textContent = txt; }
    }));
    $("#bMes").onchange = (e) => { const v = e.target.value; S.brtMesG = v.startsWith("A") ? v : +v; if (!v.startsWith("A")) S.brtMes = +v; rBrt(); };
    ligarBotoesBrt();
    if (S.adm) admBrt([], false);
  }
  function ligarBotoesBrt() {
    document.querySelectorAll("[data-lin]").forEach((b) => (b.onclick = () => { S.brtLinha = b.dataset.lin; rBrt(); }));
    if ($("#brtIrImportar")) $("#brtIrImportar").onclick = () => { const c = $("#brtAdm"); if (c) c.scrollIntoView({ behavior: "smooth" }); const a = $("#brtArq"); if (a) a.click(); };
  }

  async function rBrt() {
    const LIN = window.ESTACOES_BRT || {};
    if (S.brtLinha === "GERAL") return rBrtGeral();
    if (!LIN[S.brtLinha]) S.brtLinha = Object.keys(LIN)[0];
    const linha = S.brtLinha, L = LIN[linha];
    const { lista, erro } = await mesesBrt(linha);
    const tabelaFalta = erro && /rel_brt/.test(erro.message);
    let m = lista.find((x) => chave(x.ano, x.mes) === S.brtMes) || (S.sel && lista.find((x) => x.ano === S.sel.ano && x.mes === S.sel.mes)) || lista[lista.length - 1];
    if (m) S.brtMes = chave(m.ano, m.mes);

    let html = `<div class="cabecalho-pag"><h2>Chamados por Estação — ${esc(L.nome)}${m ? ` — ${nomeMes(m.ano, m.mes)}` : ""}</h2>
        ${botoesBrt(linha)}
        ${S.adm ? '<button class="primario sem-imprimir" id="brtIrImportar">⬆ Importar planilha / Atualizar dados</button>' : ""}
        ${lista.length ? `<label>Mês: <select id="bMes">${[...lista].reverse().map((x) => `<option value="${chave(x.ano, x.mes)}" ${x === m ? "selected" : ""}>${nomeMes(x.ano, x.mes)}</option>`).join("")}</select></label>
        <button class="sem-imprimir" data-rel="pdf">📄 Relatório PDF</button><button class="sem-imprimir" data-rel="xlsx">📊 Relatório Excel</button>
        <button class="sem-imprimir" id="csvBrt">⬇ Baixar (CSV)</button>` : ""}</div>`;
    if (tabelaFalta) html += `<div class="aviso alerta">A tabela dos meses anteriores do BRT ainda não existe no Supabase. Rode o arquivo <b>sql/brt.sql</b> no SQL Editor. (Os meses com chamados gravados no sistema já aparecem normalmente.)</div>`;
    else if (erro) html += `<div class="aviso erro">${esc(erro.message)}</div>`;
    if (!m) {
      html += `<div class="cartao vazio"><div class="grande">Ainda não há dados do ${esc(L.nome)}</div><p>Os meses com a planilha de chamados importada aparecem aqui automaticamente.${S.adm ? "<br>Para os meses anteriores, importe a planilha BRT logo abaixo." : ""}</p></div>`;
    } else {
      const mesUp = MESES[m.mes - 1].toUpperCase();
      const tipos = tiposBrt(m.estacoes, m.fonte === "sistema");
      const totT = {}; tipos.forEach((t) => (totT[t] = 0));
      Object.values(m.estacoes).forEach((o) => tipos.forEach((t) => (totT[t] += o[t] || 0)));
      const grupos = BRT.grupos(linha, Object.keys(m.estacoes).filter((n) => Object.values(m.estacoes[n] || {}).some((v) => v)));
      const nomes = grupos.flatMap((g) => g.nomes);
      const totEst = (n) => tipos.reduce((s, t) => s + ((m.estacoes[n] || {})[t] || 0), 0);
      const fonte = m.fonte === "sistema"
        ? `Calculado dos chamados gravados no sistema — só os <b>Fechados</b>, já com as eliminações e inclusões.`
        : `Importado da planilha BRT${m.arquivo ? ` <b>${esc(m.arquivo)}</b>` : ""}${m.enviado_em ? ` em ${new Date(m.enviado_em).toLocaleDateString("pt-BR")}` : ""}.`;
      html += `<div class="aviso info">${fonte}</div>
      <div class="loc-geral">
        <div class="loc-geral-tit">${esc(L.nome.toUpperCase())} — CONSOLIDADO — ${mesUp}/${m.ano}</div>
        <div class="tipos-geral">${tipos.map((t) => `<div><span>${esc(t)}</span><b>${fmt(totT[t])}</b><em>${fmtPct(pct(totT[t], m.total), 1)}</em></div>`).join("")}<div class="tg-total"><span>Total</span><b>${fmt(m.total)}</b><em>100%</em></div></div>
      </div>
      ${grupos.map((g) => `<div class="brt-grupo"><h3>${g.terminal ? "🚏" : "🚉"} ${esc(g.titulo)}${g.nomes.length > 1 ? ` <span class="mudo">— ${g.nomes.length} locais · ${fmt(g.nomes.reduce((s, n) => s + totEst(n), 0))} chamados</span>` : ""}</h3>
        <div class="loc-grade">${g.nomes.map((n) => cartaoQuadro(n, mesUp, [...tipos.map((t) => [esc(t), fmt((m.estacoes[n] || {})[t] || 0)]), ["Total", `<b>${fmt(totEst(n))}</b>`, "loc-pct"]])).join("")}</div></div>`).join("")}
      <div style="margin-bottom:18px"></div>
      <div class="grade g2">
        <div class="cartao"><h3>Chamados por mês — ${esc(L.nome)}</h3><div class="sub">Total de chamados fechados nas estações e terminais</div><div class="grafico"><canvas id="gBrt"></canvas></div></div>
        <div class="cartao"><h3>Ranking do mês</h3><div class="sub">Locais com mais chamados em ${nomeMes(m.ano, m.mes)}</div><div id="tabBrtRank"></div></div>
      </div>
      <div class="cartao" style="margin-top:18px"><h3>Evolução por local — ${m.ano}</h3><div class="sub">Total de chamados de cada estação/terminal mês a mês</div><div id="tabBrtEvol"></div></div>`;
      html += "<div id='brtAdm'></div>";
      conteudo.innerHTML = html;
      const doAno = lista.filter((x) => x.ano === m.ano);
      grafico($("#gBrt"), { type: "bar", data: { labels: doAno.map((x) => MESES[x.mes - 1].slice(0, 3)), datasets: [{ label: "Chamados", data: doAno.map((x) => x.total), backgroundColor: doAno.map((x) => (x === m ? COR_ATEND : "#b9dc8f")), ...barraOpts }] },
        options: { plugins: { legend: { display: false } }, scales: { x: eixoX(), y: { beginAtZero: true } } } });
      tabela($("#tabBrtRank"), { colunas: [{ t: "Local", k: "n" }, { t: "Chamados", k: "v", num: 1, fmt: (r) => fmt(r.v) }, { t: "%", k: "p", num: 1, fmt: (r) => fmtPct(r.p, 1) }],
        linhas: nomes.map((n) => ({ n, v: totEst(n), p: pct(totEst(n), m.total) })).sort((a, b) => b.v - a.v), rodape: { n: "TOTAL", v: fmt(m.total), p: "100%" } });
      const totDe = (x, n) => Object.values(x.estacoes[n] || {}).reduce((a, b) => a + b, 0);
      tabela($("#tabBrtEvol"), { colunas: [{ t: "Local", k: "n", fmt: (r) => `<b>${esc(r.n)}</b>` }, ...doAno.map((x) => ({ t: MESES[x.mes - 1].slice(0, 3), k: "m" + x.mes, num: 1, fmt: (r) => fmt(r["m" + x.mes]) })), { t: "Total", k: "t", num: 1, fmt: (r) => `<b>${fmt(r.t)}</b>` }],
        linhas: nomes.map((n) => { const r = { n, t: 0 }; doAno.forEach((x) => { r["m" + x.mes] = totDe(x, n); r.t += r["m" + x.mes]; }); return r; }),
        rodape: Object.assign({ n: "TOTAL", t: fmt(doAno.reduce((s, x) => s + x.total, 0)) }, ...doAno.map((x) => ({ ["m" + x.mes]: fmt(x.total) }))) });
      ligarRelatorios("brt", () => ({ mes: m, linha, nomeLinha: L.nome, grupos, estacoes: m.estacoes, tipos }));
      $("#csvBrt").onclick = () => baixarCSV(`brt_${linha}_${m.ano}-${String(m.mes).padStart(2, "0")}.csv`, ["Local", ...tipos, "Total"],
        [...nomes.map((n) => [n, ...tipos.map((t) => (m.estacoes[n] || {})[t] || 0), totEst(n)]), ["TOTAL", ...tipos.map((t) => totT[t]), m.total]]);
      $("#bMes").onchange = (e) => { S.brtMes = +e.target.value; rBrt(); };
    }
    if (!m) { html += "<div id='brtAdm'></div>"; conteudo.innerHTML = html; }
    document.querySelectorAll("[data-lin]").forEach((b) => (b.onclick = () => { S.brtLinha = b.dataset.lin; rBrt(); }));
    if ($("#brtIrImportar")) $("#brtIrImportar").onclick = () => { const c = $("#brtAdm"); if (c) c.scrollIntoView({ behavior: "smooth" }); const a = $("#brtArq"); if (a) a.click(); };
    if (S.adm) admBrt(lista.filter((x) => x.fonte === "planilha" || x.temPlanilha), tabelaFalta);
  }

  // ADM: importar as planilhas BRT antigas (uma aba por mês) e apagar meses importados
  async function admBrt(importados, tabelaFalta) {
    const linha = S.brtLinha, L = window.ESTACOES_BRT[linha], geral = !L;
    let hist = [];
    if (!geral) try { hist = await DB.listarBrt(linha); } catch (e) { /* tabela ainda não criada */ }
    const porMes = {}; hist.forEach((r) => { const k = chave(r.ano, r.mes); porMes[k] = porMes[k] || { ano: r.ano, mes: r.mes, total: 0, arquivo: r.arquivo }; porMes[k].total += r.quantidade || 0; });
    const gravados = Object.values(porMes).sort((a, b) => chave(a.ano, a.mes) - chave(b.ano, b.mes));
    $("#brtAdm").innerHTML = `<div class="cartao" style="margin-top:18px"><h3>⬆ Importar planilha / Atualizar dados — BRT</h3>
      <div class="sub">Envie a planilha BRT do mês (ex.: "Relatorio Chamados BRT Leste - Oeste - Fevereiro-2026") ou a planilha com várias abas de meses. O sistema reconhece se é Leste-Oeste ou Norte-Sul e o mês;
      ao gravar, <b>os dados daquele mês são substituídos</b> pelos da planilha. Se o mês também tiver a planilha de chamados importada no sistema, a tela usa os chamados do sistema.</div>
      ${tabelaFalta ? '<div class="aviso alerta">Rode antes o <b>sql/brt.sql</b> no Supabase.</div>' : ""}
      <div class="filtros"><label>Ano das abas: <input type="number" id="brtAno" value="${(S.sel && S.sel.ano) || new Date().getFullYear()}" min="2000" max="2100" style="width:100px"></label>
        <label class="soltar" style="padding:10px 16px;margin:0"><input type="file" id="brtArq" accept=".xlsx,.xlsm,.xls" class="oculto"><b>📄 Escolher planilha BRT</b></label></div>
      <div id="brtPrevia"></div>
      ${geral ? '<div class="mudo" style="margin-top:10px">Para ver ou excluir os meses importados de planilha, abra o BRT Leste - Oeste ou o BRT Norte - Sul.</div></div>' : `<h3 style="margin-top:14px">Meses importados de planilha — ${esc(L.nome)}</h3>
      ${gravados.length ? `<div class="tabela-wrap"><table><thead><tr><th>Mês</th><th class="num">Chamados</th><th>Arquivo</th><th></th></tr></thead><tbody>
        ${gravados.map((g) => `<tr><td>${nomeMes(g.ano, g.mes)}</td><td class="num">${fmt(g.total)}</td><td>${esc(g.arquivo || "")}</td><td><button class="pequeno perigo" data-delbrt="${g.ano}-${g.mes}">Excluir</button></td></tr>`).join("")}</tbody></table></div>
        <button class="pequeno perigo" id="brtDelTodos" style="margin-top:8px">Excluir todos os meses importados do ${esc(L.nome)}</button>` : '<div class="mudo">Nenhum mês importado de planilha ainda.</div>'}</div>`}`;
    document.querySelectorAll("[data-delbrt]").forEach((b) => (b.onclick = async () => {
      const [a, ms] = b.dataset.delbrt.split("-").map(Number);
      if (!confirm(`Excluir os dados importados de ${nomeMes(a, ms)} do ${L.nome}?`)) return;
      try { await DB.excluirBrtMes(a, ms, linha); rBrt(); } catch (e) { alert("Erro: " + e.message); }
    }));
    if ($("#brtDelTodos")) $("#brtDelTodos").onclick = async () => {
      if (!confirm(`Excluir TODOS os ${gravados.length} meses importados de planilha do ${L.nome}? Os meses calculados dos chamados do sistema continuam.`)) return;
      try { for (const g of gravados) await DB.excluirBrtMes(g.ano, g.mes, linha); rBrt(); } catch (e) { alert("Erro: " + e.message); }
    };
    $("#brtArq").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const prev = $("#brtPrevia"); prev.innerHTML = '<div class="mudo">Lendo…</div>';
      try {
        const anoArq = (f.name.match(/(20\d\d)/) || [])[1];
        if (anoArq) $("#brtAno").value = anoArq;
        const ano = +$("#brtAno").value || new Date().getFullYear();
        const r = BRT.lerPlanilha(await lerArquivo(f), ano);
        if (!r.linha) { prev.innerHTML = '<div class="aviso erro">Não reconheci as estações nesta planilha. Confira se é a planilha BRT (abas com os meses e quadros por estação).</div>'; return; }
        const LN = window.ESTACOES_BRT[r.linha];
        const jaTem = {};
        try { (await DB.listarBrt(r.linha)).forEach((g) => { const k = chave(g.ano, g.mes); jaTem[k] = (jaTem[k] || 0) + (g.quantidade || 0); }); } catch (e2) { /* tabela ainda não criada */ }
        const temSistema = new Set();
        for (const sm of S.meses) { const ch = await chamadosDe(sm.ano, sm.mes); if (ch.some((c) => c.edificio)) temSistema.add(chave(sm.ano, sm.mes)); }
        const sit = (x) => x.situacao === "vazio" ? '<span class="selo neutro">aba vazia</span>'
          : x.situacao === "repetido" ? `<span class="selo ruim">igual a ${esc(x.repeteDe)} — confira</span>`
          : x.situacao === "formula" ? `<span class="selo ruim">fórmulas da aba DADOS (mesmos dados de ${esc(x.repeteDe)})</span>`
          : temSistema.has(chave(x.ano, x.mes)) ? '<span class="selo neutro">ok — o sistema usa os chamados gravados deste mês</span>'
          : jaTem[chave(x.ano, x.mes)] ? `<span class="selo bom">ok — atualiza o que está gravado (${fmt(jaTem[chave(x.ano, x.mes)])} → ${fmt(x.total)})</span>` : '<span class="selo bom">ok — mês novo</span>';
        prev.innerHTML = `<div class="aviso info">Planilha do <b>${esc(LN.nome)}</b>. Marque os meses que quer gravar (substitui o que já estiver gravado do mês).</div>
          <div class="tabela-wrap"><table><thead><tr><th><input type="checkbox" id="brtTodos"></th><th>Aba</th><th>Mês (pode trocar)</th><th class="num">Chamados lidos</th><th class="num">TOTAL na planilha</th><th class="num">Locais</th><th>Situação</th></tr></thead><tbody>
          ${r.meses.map((x, i) => `<tr><td><input type="checkbox" data-bi="${i}" ${x.situacao === "ok" ? "checked" : ""} ${x.situacao === "vazio" ? "disabled" : ""}></td><td>${esc(x.aba)}</td><td><select data-bm="${i}">${MESES.map((n, j) => `<option value="${j + 1}" ${j + 1 === x.mes ? "selected" : ""}>${n}/${x.ano}</option>`).join("")}</select></td>
            <td class="num">${fmt(x.total)}</td><td class="num">${x.totalPlanilha == null ? "—" : fmt(x.totalPlanilha)}${x.totalPlanilha != null && x.total && x.totalPlanilha !== x.total ? ' <span class="selo neutro" title="O TOTAL da planilha inclui quadros que não são estação (ex.: Preventivos)">≠</span>' : ""}</td>
            <td class="num">${Object.keys(x.estacoes).length}</td><td>${sit(x)}${x.desconhecidos.length ? `<br><span class="mudo">Não reconhecidos: ${esc(x.desconhecidos.join(", "))}</span>` : ""}</td></tr>`).join("")}</tbody></table></div>
          <button class="primario" id="brtGravar" style="margin-top:10px">Gravar meses marcados</button> <span id="brtSt" class="mudo"></span>`;
        $("#brtTodos").onchange = (ev) => document.querySelectorAll("[data-bi]:not(:disabled)").forEach((c) => (c.checked = ev.target.checked));
        $("#brtGravar").onclick = async () => {
          const sel = [...document.querySelectorAll("[data-bi]:checked")].map((c) => ({ ...r.meses[+c.dataset.bi], mes: +$(`[data-bm="${c.dataset.bi}"]`).value, ano: +$("#brtAno").value || r.meses[+c.dataset.bi].ano }));
          const rep = sel.map((x) => x.mes).filter((v, i, a) => a.indexOf(v) !== i);
          if (rep.length) return alert("Dois meses marcados estão com o mesmo mês escolhido. Ajuste a coluna Mês.");
          if (!sel.length) return alert("Marque pelo menos um mês.");
          const btn = $("#brtGravar"); btn.disabled = true;
          try {
            for (const x of sel) { $("#brtSt").textContent = `Gravando ${nomeMes(x.ano, x.mes)}…`; await DB.salvarBrtMes(x.ano, x.mes, r.linha, BRT.paraGravar(x, r.linha), { arquivo: f.name, usuario: S.usuario ? usuarioCurto(S.usuario.email) : "" }); }
            if (!geral) S.brtLinha = r.linha;
            S.brtMes = chave(sel[sel.length - 1].ano, sel[sel.length - 1].mes);
            await rBrt();
            const ok = document.createElement("div"); ok.className = "aviso ok"; ok.innerHTML = `✔ Gravado: ${sel.map((x) => nomeMes(x.ano, x.mes)).join(", ")} — ${esc(LN.nome)}.`;
            conteudo.prepend(ok);
          } catch (err) { btn.disabled = false; $("#brtSt").innerHTML = `<span class="desce">Erro: ${esc(/rel_brt/.test(err.message) ? "rode o sql/brt.sql no Supabase. (" + err.message + ")" : err.message)}</span>`; }
        };
      } catch (err) { console.error(err); prev.innerHTML = `<div class="aviso erro">Não foi possível ler: ${esc(err.message)}</div>`; }
    };
  }

  /* =================== PRODUTIVIDADE =================== */
  async function rProducao() {
    if (!S.producao.length) return semDados();
    const EQS = [...Object.keys(window.EQUIPES || {}), "Outros"];
    // produtividade de cada equipe separada (nomes unificados pela lista de equipes)
    const todos = S.producao.map((p) => ({ ...p, colaborador: Parser.nomeCanonico(p.colaborador), equipe: Parser.equipeDe(p.colaborador) }));
    const contagem = {}; todos.forEach((p) => (contagem[p.equipe] = (contagem[p.equipe] || 0) + 1));
    const eqVis = EQS.filter((e) => e !== "Outros" || contagem.Outros);
    if (!eqVis.includes(S.equipeProd)) S.equipeProd = eqVis[0];
    const PR = todos.filter((p) => p.equipe === S.equipeProd);
    const prodDoMes = (a, m) => PR.filter((p) => p.ano === a && p.mes === m).sort((x, y) => y.quantidade - x.quantidade);
    const mesesProd = [...new Set(S.producao.map((p) => chave(p.ano, p.mes)))].sort((a, b) => b - a);
    let k = S.sel && mesesProd.includes(chave(S.sel.ano, S.sel.mes)) ? chave(S.sel.ano, S.sel.mes) : mesesProd[0];
    const colabs = [...new Set(PR.map((p) => p.colaborador))].sort();
    conteudo.innerHTML = `<div class="cabecalho-pag"><h2>Produtividade — ${esc(S.equipeProd)}</h2>
        <div class="modos sem-imprimir" style="margin:0">${eqVis.map((e) => `<button class="modo ${e === S.equipeProd ? "ativa" : ""}" data-eq="${esc(e)}">${e === "Manutencionistas" ? "🔧" : e === "Pintores" ? "🎨" : e === "Jardineiros" ? "🌿" : "👤"} ${esc(e)}</button>`).join("")}</div>
        <label>Mês: <select id="pMes">${mesesProd.map((c) => `<option value="${c}">${nomeMes(Math.floor(c / 100), c % 100)}</option>`).join("")}</select></label>
        <button class="sem-imprimir" data-rel="pdf" title="Relatório no formato da planilha mensal">📄 Relatório PDF</button><button class="sem-imprimir" data-rel="xlsx" title="Relatório no formato da planilha mensal">📊 Relatório Excel</button></div>
      <div class="kpis" id="pKpis"></div>
      <div class="grade g2">
        <div class="cartao"><h3>Chamados por colaborador</h3><div class="sub" id="pSub"></div><div class="grafico medio" id="pBox"><canvas id="gP"></canvas></div></div>
        <div class="cartao"><h3>Ranking do mês</h3><div class="sub">Participação de cada colaborador no total</div><div id="tabP"></div></div>
      </div>
      <div class="cartao" style="margin-top:18px"><h3>Evolução por colaborador</h3>
        <div class="filtros"><select id="pColab"><option value="">${esc(S.equipeProd)} (total)</option>${colabs.map((c) => `<option>${esc(c)}</option>`).join("")}</select></div>
        <div class="grafico"><canvas id="gPE"></canvas></div></div>
      <div class="cartao" style="margin-top:18px"><h3>Quadro mês a mês</h3><div class="sub">Últimos 12 meses com produtividade registrada</div><div id="tabPM"></div></div>`;
    document.querySelectorAll("[data-eq]").forEach((b) => (b.onclick = () => { S.equipeProd = b.dataset.eq; limparGraficos(); rProducao(); }));
    $("#pMes").value = k;
    let gP = null, gPE = null;
    const desenharMes = () => {
      const a = Math.floor(k / 100), m = k % 100, itens = prodDoMes(a, m);
      const tot = itens.reduce((s, i) => s + i.quantidade, 0), ativos = itens.filter((i) => i.quantidade > 0);
      $("#pKpis").innerHTML = `<div class="kpi destaque"><div class="rot">Chamados atendidos</div><div class="val">${fmt(tot)}</div></div>
        <div class="kpi"><div class="rot">Colaboradores</div><div class="val">${ativos.length}</div></div>
        <div class="kpi"><div class="rot">Média por colaborador</div><div class="val">${fmt(ativos.length ? Math.round(tot / ativos.length) : 0)}</div></div>
        <div class="kpi"><div class="rot">Maior produção</div><div class="val" style="font-size:1.2rem">${esc(itens[0] ? itens[0].colaborador : "—")}</div><div class="var">${itens[0] ? fmt(itens[0].quantidade) + " chamados" : ""}</div></div>`;
      const mr = S.meses.find((x) => x.ano === a && x.mes === m);
      $("#pSub").innerHTML = esc(nomeMes(a, m)) + (mr && mr.origem === "dados" && mr.atendidos != null
        ? (() => {
            const doMes = todos.filter((p) => p.ano === a && p.mes === m);
            const totAll = doMes.reduce((s2, p) => s2 + p.quantidade, 0);
            const porEq = EQS.map((e) => [e, doMes.filter((p) => p.equipe === e).reduce((s2, p) => s2 + p.quantidade, 0)]).filter(([, v]) => v);
            const pelaDesc = doMes.reduce((s2, p) => s2 + (parseInt(String(p.obs || "").match(/^(\d+) pela descri/)?.[1] || 0, 10)), 0);
            return ` · <span class="mudo">Atendidos no relatório: <b>${fmt(mr.atendidos)}</b> · na produtividade: ${porEq.map(([e, v]) => `${esc(e)} <b>${fmt(v)}</b>`).join(" + ")} = <b>${fmt(totAll)}</b>${pelaDesc ? ` (inclui <b>${fmt(pelaDesc)}</b> pela descrição do estado: "Realizado/Feito … nome")` : ""}${mr.atendidos - totAll > 0 ? ` · fechados por nomes fora da produtividade (${esc((C.EXCLUIR_PRODUTIVIDADE || []).join(", "))}): <b>${fmt(mr.atendidos - totAll)}</b>` : ""}</span>`;
          })() : "");
      $("#pBox").style.height = Math.max(300, itens.length * 30 + 40) + "px";
      if (gP) gP.destroy();
      gP = grafico($("#gP"), { type: "bar", data: { labels: itens.map((i) => i.colaborador), datasets: [{ label: "Chamados", data: itens.map((i) => i.quantidade), backgroundColor: COR_ATEND, ...barraOpts }] },
        options: { indexAxis: "y", plugins: { legend: { display: false } }, scales: { y: { grid: { display: false }, ticks: { font: { size: 12 } } }, x: { beginAtZero: true } } } });
      tabela($("#tabP"), { colunas: [{ t: "#", k: "pos", num: 1 }, { t: "Colaborador", k: "colaborador" }, { t: "Chamados", k: "quantidade", num: 1, fmt: (i) => fmt(i.quantidade) }, { t: "%", k: "p", num: 1, valor: (i) => pct(i.quantidade, tot), fmt: (i) => fmtPct(pct(i.quantidade, tot)) }, { t: "Obs.", k: "obs", fmt: (i) => esc(i.obs || "") }],
        linhas: itens.map((i, n) => ({ ...i, pos: n + 1 })), rodape: { colaborador: "TOTAL", quantidade: fmt(tot), p: "100%" } });
    };
    const desenharEvol = () => {
      const c = $("#pColab").value;
      const ks = [...mesesProd].sort((a, b) => a - b);
      const vals = ks.map((kk) => PR.filter((p) => chave(p.ano, p.mes) === kk && (!c || p.colaborador === c)).reduce((s, p) => s + p.quantidade, 0));
      if (gPE) gPE.destroy();
      gPE = grafico($("#gPE"), { type: "line", data: { labels: ks.map((kk) => curtoMes(Math.floor(kk / 100), kk % 100)), datasets: [{ label: c || "Equipe", data: vals, borderColor: COR_ATEND, backgroundColor: COR_ATEND, borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, tension: 0.25 }] },
        options: { interaction: { mode: "index", intersect: false }, plugins: { legend: { display: false } }, scales: { x: eixoX(), y: { beginAtZero: true } } } });
    };
    const ult = [...mesesProd].slice(0, 12).sort((a, b) => a - b);
    const linhasPM = colabs.map((c) => { const o = { colaborador: c }; let t = 0; ult.forEach((kk) => { const p = PR.find((x) => chave(x.ano, x.mes) === kk && x.colaborador === c); o[kk] = p ? p.quantidade : null; t += p ? p.quantidade : 0; }); o.total = t; return o; }).filter((o) => o.total > 0 || ult.some((kk) => o[kk] != null));
    tabela($("#tabPM"), { colunas: [{ t: "Colaborador", k: "colaborador" }, ...ult.map((kk) => ({ t: curtoMes(Math.floor(kk / 100), kk % 100), k: kk, num: 1, fmt: (o) => (o[kk] == null ? '<span class="mudo">—</span>' : fmt(o[kk])) })), { t: "Total", k: "total", num: 1, fmt: (o) => `<b>${fmt(o.total)}</b>` }],
      linhas: linhasPM, ordemInicial: ult.length + 1 });
    $("#pMes").onchange = (e) => { k = +e.target.value; desenharMes(); };
    ligarRelatorios("producao", () => ({ mes: { ano: Math.floor(k / 100), mes: k % 100 }, equipe: S.equipeProd, itens: prodDoMes(Math.floor(k / 100), k % 100).filter((i) => i.quantidade > 0) }));
    $("#pColab").onchange = desenharEvol;
    desenharMes(); desenharEvol();
  }

  /* =================== EVOLUÇÃO =================== */
  async function rEvolucao() {
    const anos = [...new Set(S.meses.map((m) => m.ano))].sort((a, b) => b - a);
    let ano = S.sel ? S.sel.ano : anos[0];
    conteudo.innerHTML = `<div class="cabecalho-pag"><h2>Evolução mês a mês</h2>
      <label>Ano: <select id="eAno">${anos.map((a) => `<option>${a}</option>`).join("")}</select></label>
      <button class="sem-imprimir" id="csvEvol">⬇ Baixar (Excel/CSV)</button></div>
      <div class="kpis" id="eKpis"></div>
      <div class="grade g2">
        <div class="cartao"><h3>Chamados por mês</h3><div class="legenda-simples"><span><i style="background:${COR_ATEND}"></i>Atendidos</span><span><i style="background:${COR_PEND}"></i>Pendentes</span></div><div class="grafico"><canvas id="gE1"></canvas></div></div>
        <div class="cartao"><h3>% Atendimento e % SLA</h3><div class="legenda-simples"><span><i style="background:${COR_ATEND}"></i>% Atendimento</span><span><i style="background:${COR_PEND}"></i>% SLA</span></div><div class="grafico"><canvas id="gE2"></canvas></div></div>
      </div>
      <div class="cartao" style="margin-top:18px"><h3>Resumo do ano</h3><div id="tabE"></div></div>
      <div class="cartao" style="margin-top:18px"><h3>Chamados abertos por local, mês a mês</h3><div class="sub">Clique no cabeçalho para ordenar</div><div id="tabEL"></div></div>`;
    $("#eAno").value = ano;
    const desenhar = async () => {
      limparGraficos();
      const ms = S.meses.filter((m) => m.ano === ano).sort((a, b) => a.mes - b.mes);
      const t = ms.reduce((s, m) => { ["abertos", "atendidos", "pendentes", "sla_ok", "sla_not"].forEach((k) => (s[k] += m[k] || 0)); return s; }, { abertos: 0, atendidos: 0, pendentes: 0, sla_ok: 0, sla_not: 0 });
      $("#eKpis").innerHTML = `<div class="kpi destaque"><div class="rot">Abertos no ano</div><div class="val">${fmt(t.abertos)}</div><div class="var">${ms.length} mês(es)</div></div>
        <div class="kpi"><div class="rot">Média por mês</div><div class="val">${fmt(ms.length ? Math.round(t.abertos / ms.length) : 0)}</div></div>
        <div class="kpi"><div class="rot">% Atendimento no ano</div><div class="val">${fmtPct(pctAtend(t))}</div></div>
        <div class="kpi"><div class="rot">% SLA no ano</div><div class="val">${fmtPct(pctSla(t))}</div></div>`;
      const rot = ms.map((m) => MESES[m.mes - 1].slice(0, 3));
      grafico($("#gE1"), { type: "bar", data: { labels: rot, datasets: [
        { label: "Atendidos", data: ms.map((m) => m.atendidos), backgroundColor: COR_ATEND, borderRadius: 0, maxBarThickness: 46, borderColor: "#fff", borderWidth: { top: 2 } },
        { label: "Pendentes", data: ms.map((m) => m.pendentes), backgroundColor: COR_PEND, borderRadius: 4, maxBarThickness: 46 }] },
        options: { interaction: { mode: "index", intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { footer: (it) => "Abertos: " + fmt(ms[it[0].dataIndex].abertos) } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true } } } });
      const linha = (label, data, cor) => ({ label, data, borderColor: cor, backgroundColor: cor, borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, tension: 0.25, spanGaps: true });
      grafico($("#gE2"), { type: "line", data: { labels: rot, datasets: [linha("% Atendimento", ms.map((m) => round(pctAtend(m))), COR_ATEND), linha("% SLA", ms.map((m) => round(pctSla(m))), COR_PEND)] },
        options: { interaction: { mode: "index", intersect: false }, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${fmtPct(c.raw)}` } } }, scales: { x: { grid: { display: false } }, y: { min: 0, max: 100, ticks: { callback: (v) => v + "%" } } } } });
      tabela($("#tabE"), { colunas: [
        { t: "Mês", k: "mes", fmt: (m) => `<b>${MESES[m.mes - 1]}</b> ${m.origem === "dados" ? "" : '<span class="selo neutro">resumo</span>'}` },
        { t: "Abertos", k: "abertos", num: 1, fmt: (m) => fmt(m.abertos) }, { t: "Atendidos", k: "atendidos", num: 1, fmt: (m) => fmt(m.atendidos) },
        { t: "Pendentes", k: "pendentes", num: 1, fmt: (m) => fmt(m.pendentes) }, { t: "% Atend.", k: "pa", num: 1, valor: pctAtend, fmt: (m) => seloPct(pctAtend(m), META_AT) },
        { t: "SLA OK", k: "sla_ok", num: 1, fmt: (m) => fmt(m.sla_ok) }, { t: "SLA não cumprido", k: "sla_not", num: 1, fmt: (m) => fmt(m.sla_not) },
        { t: "Sem SLA", k: "sem_sla", num: 1, fmt: (m) => fmt(m.sem_sla) }, { t: "% SLA", k: "ps", num: 1, valor: pctSla, fmt: (m) => seloPct(pctSla(m), META_SLA) }],
        linhas: ms, rodape: { mes: "TOTAL", abertos: fmt(t.abertos), atendidos: fmt(t.atendidos), pendentes: fmt(t.pendentes), pa: fmtPct(pctAtend(t)), sla_ok: fmt(t.sla_ok), sla_not: fmt(t.sla_not), ps: fmtPct(pctSla(t)) } });
      const ls = await DB.obterLocaisAno(ano);
      const nomes = [...new Set(ls.map((l) => l.local))];
      const linhasL = nomes.map((n) => { const o = { local: n, total: 0 }; ms.forEach((m) => { const x = ls.find((l) => l.local === n && l.mes === m.mes); o[m.mes] = x ? x.abertos : null; o.total += x ? x.abertos || 0 : 0; }); return o; });
      tabela($("#tabEL"), { colunas: [{ t: "Local", k: "local", fmt: (o) => `<b>${esc(o.local)}</b>` }, ...ms.map((m) => ({ t: MESES[m.mes - 1].slice(0, 3), k: m.mes, num: 1, fmt: (o) => fmt(o[m.mes]) })), { t: "Total", k: "total", num: 1, fmt: (o) => `<b>${fmt(o.total)}</b>` }], linhas: linhasL, ordemInicial: ms.length + 1 });
      $("#csvEvol").onclick = () => baixarCSV(`evolucao_${ano}.csv`, ["Mês", "Abertos", "Atendidos", "Pendentes", "% Atendimento", "SLA OK", "SLA não cumprido", "Sem SLA", "% SLA"],
        ms.map((m) => [MESES[m.mes - 1], m.abertos, m.atendidos, m.pendentes, fmtPct(pctAtend(m)), m.sla_ok, m.sla_not, m.sem_sla, fmtPct(pctSla(m))]));
    };
    $("#eAno").onchange = (e) => { ano = +e.target.value; desenhar(); };
    await desenhar();
  }
  const round = (v) => (v == null ? null : Math.round(v * 100) / 100);

  /* =================== LISTA DE CHAMADOS =================== */
  async function rChamados() {
    const m = S.sel;
    if (m.origem !== "dados") {
      conteudo.innerHTML = `<div class="cartao vazio"><div class="grande">Lista detalhada indisponível para ${nomeMes(m.ano, m.mes)}</div>
        <p>Este mês foi importado da aba de resumo (MANUTENÇÂO ${MESES[m.mes - 1].toUpperCase()}), que só tem os totais.<br>
        A lista chamado a chamado existe para os meses enviados com as abas DADOS preenchidas.</p></div>`;
      return;
    }
    const ch = await chamadosDe(m.ano, m.mes);
    const uniq = (k) => [...new Set(ch.map((c) => c[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const opt = (lista) => lista.map((v) => `<option>${esc(v)}</option>`).join("");
    conteudo.innerHTML = `<div class="cabecalho-pag"><h2>Lista de Chamados — ${nomeMes(m.ano, m.mes)}</h2><button class="sem-imprimir" id="csvCh">⬇ Baixar filtrados (Excel/CSV)</button></div>
      <div class="cartao">
        <div class="filtros">
          <input type="search" id="fBusca" placeholder="Buscar edifício ou tipo…" style="min-width:260px" />
          <select id="fLocal"><option value="">Todos os locais</option>${opt(uniq("local"))}</select>
          <select id="fServ"><option value="">Todos os tipos</option>${opt(uniq("servico"))}</select>
          <select id="fAberto"><option value="">Todos os chamados gravados</option><option value="aberto">Só os que contam no ABERTO (atendido + pendente)</option><option value="fora">Só os fora do ABERTO (pausados etc.)</option></select>
          <select id="fEst"><option value="">Todas as situações</option>${opt(uniq("estado"))}</select>
          <select id="fSla"><option value="">Todo SLA</option>${opt(uniq("sla"))}</select>
          <select id="fRes"><option value="">Toda resolução</option>${opt(uniq("resolucao"))}</select>
          <button id="fLimpar">Limpar</button>
          <span class="mudo" id="fConta"></span>
        </div>
        <div id="tabCh"></div>
      </div>`;
    let filtrados = ch;
    const aplicar = () => {
      const b = Parser.norm($("#fBusca").value), l = $("#fLocal").value, s = $("#fServ").value, e = $("#fEst").value, sl = $("#fSla").value, r = $("#fRes").value;
      const fc = $("#fAberto").value;
      filtrados = ch.filter((c) => (!fc || (fc === "aberto" ? Parser.situacao(c.estado) !== "fora" : Parser.situacao(c.estado) === "fora")) && (!l || c.local === l) && (!s || c.servico === s) && (!e || c.estado === e) && (!sl || c.sla === sl) && (!r || c.resolucao === r) && (!b || Parser.norm(c.edificio + " " + c.tipo).includes(b)));
      $("#fConta").textContent = `${fmt(filtrados.length)} de ${fmt(ch.length)} chamados`;
      const LIM = 3000;
      tabela($("#tabCh"), { colunas: [
        { t: "Nº", k: "linha", num: 1 }, { t: "Local", k: "local" }, { t: "Edifício", k: "edificio" }, { t: "Tipo de serviço", k: "servico" },
        { t: "Tipo (completo)", k: "tipo", fmt: (c) => `<span class="mudo">${esc(String(c.tipo).replace(/^INFRAESTRUTURA DE TRANSPORTES - /i, ""))}</span>` },
        { t: "Situação", k: "estado", fmt: (c) => `<span class="selo ${Parser.situacao(c.estado) === "atendido" ? "bom" : Parser.situacao(c.estado) === "pendente" ? "ruim" : "neutro"}">${esc(c.estado)}</span>` },
        { t: "Resolução", k: "resolucao" },
        { t: "SLA", k: "sla", fmt: (c) => `<span class="selo ${c.sla === "Cumprido" ? "bom" : c.sla === "Não cumprido" ? "ruim" : "neutro"}">${esc(c.sla || "—")}</span>` }],
        linhas: filtrados.slice(0, LIM) });
      if (filtrados.length > LIM) $("#tabCh").insertAdjacentHTML("beforeend", `<div class="aviso info">Mostrando os primeiros ${LIM}. Use os filtros ou baixe o CSV para ver todos.</div>`);
    };
    ["fBusca", "fAberto", "fLocal", "fServ", "fEst", "fSla", "fRes"].forEach((id) => $("#" + id).addEventListener("input", aplicar));
    $("#fLimpar").onclick = () => { ["fBusca", "fAberto", "fLocal", "fServ", "fEst", "fSla", "fRes"].forEach((id) => ($("#" + id).value = "")); aplicar(); };
    $("#csvCh").onclick = () => baixarCSV(`chamados_${m.ano}-${String(m.mes).padStart(2, "0")}.csv`, ["Nº", "Id chamado", "Local", "Edifício", "Tipo de serviço", "Tipo", "Prioridade", "Situação", "Resolução", "SLA", "Fechado por", "Reportado em", "Fechado em"],
      filtrados.map((c) => [c.linha, c.id_chamado || "", c.local, c.edificio, c.servico, c.tipo, c.prioridade || "", c.estado, c.resolucao, c.sla, c.fechado_por || "", c.data_reporte || "", c.fechado_em || ""]));
    aplicar();
  }

  /* =================== RELATÓRIO SEMANAL =================== */
  const fmtData = (iso) => (iso ? iso.split("-").reverse().join("/") : "—");
  const periodo = (w) => `${fmtData(w.inicio)} a ${fmtData(w.fim)}`;
  const pct2 = (a, b) => fmtPct(pct(a, b), 2);
  const COR_FECH = "#5e9e1e", COR_CURSO = "#e8890c", COR_PAUSA = "#f5b412", COR_OUT = "#b5bcc2";

  function quadroSemanal(w) {
    const linhas = [
      ["Total de chamados", w.total, "100,00%", ""],
      ["✅ Chamados fechados", w.fechados, pct2(w.fechados, w.total), ""],
      ["🔄 Chamados em curso", w.em_curso, pct2(w.em_curso, w.total), ""],
      ["⏸ Chamados pausados", w.pausados, pct2(w.pausados, w.total), "pausa"],
    ];
    if (w.outros) linhas.push(["⏳ Outros (aguardando aprovação etc.)", w.outros, pct2(w.outros, w.total), ""]);
    return `<table class="quadro-semanal">
      <thead><tr><th colspan="3" class="qs-titulo">RELATÓRIO DE CHAMADOS</th></tr>
        <tr><th colspan="3" class="qs-periodo">Período: <span>${periodo(w)}</span></th></tr>
        <tr class="qs-cab"><th>Indicador</th><th>Quantidade</th><th>Percentual</th></tr></thead>
      <tbody>${linhas.map(([r, q, p, c]) => `<tr><td>${r}</td><td class="num ${c}">${fmt(q)}</td><td class="num">${p}</td></tr>`).join("")}
        <tr class="qs-atend"><td>📊 Percentual de Chamados Atendidos</td><td colspan="2" class="num">${pct2(w.fechados, w.total)}</td></tr></tbody></table>`;
  }

  function textoSemanal(w) {
    return [`*RELATÓRIO DE CHAMADOS*`, `Período: ${periodo(w)}`, ``,
      `Total de chamados: ${fmt(w.total)}`,
      `✅ Chamados fechados: ${fmt(w.fechados)} (${pct2(w.fechados, w.total)})`,
      `🔄 Chamados em curso: ${fmt(w.em_curso)} (${pct2(w.em_curso, w.total)})`,
      `⏸ Chamados pausados: ${fmt(w.pausados)} (${pct2(w.pausados, w.total)})`,
      ...(w.outros ? [`⏳ Outros: ${fmt(w.outros)} (${pct2(w.outros, w.total)})`] : []),
      `📊 Percentual de chamados atendidos: ${pct2(w.fechados, w.total)}`].join("\n");
  }

  async function rSemanal(selId) {
    const semanas = await DB.listarSemanas().catch((e) => { throw new Error(/rel_semanal/.test(e.message) ? "A tabela do Relatório Semanal ainda não existe no Supabase. Rode o arquivo sql/semanal.sql no SQL Editor." : e.message); });
    semanas.forEach((x) => {
      const pe = x.por_estado || {};
      if (!x.indicadores && pe.__indicadores) x.indicadores = pe.__indicadores;
      if (!x.servicos_infra && pe.__servicos_infra) { x.servicos_infra = pe.__servicos_infra; x.servicos_fora = pe.__servicos_fora || {}; }
    });
    S.semanas = semanas;
    const w = semanas.find((x) => x.id === selId) || semanas[0];
    conteudo.innerHTML = `<div class="cabecalho-pag"><h2>Relatório de Chamados Semanal</h2>
        ${semanas.length ? `<select id="swSel" title="Semana">${semanas.map((x) => `<option value="${x.id}">${periodo(x)}</option>`).join("")}</select>` : ""}
        ${w ? `<button class="sem-imprimir" id="swCopiar">📋 Copiar resumo</button><button class="sem-imprimir" id="swInf" title="Informativo da diretoria com fotos — 3 modelos para escolher">📰 Informativo com fotos (PDF)</button>` : ""}
        <label class="botao primario sem-imprimir" style="background:var(--primaria);color:#fff;border-color:var(--primaria)">⬆ Enviar planilha da semana<input type="file" id="swArq" accept=".xlsx,.xlsm,.xls" class="oculto" /></label></div>
      <div id="swPrevia"></div>
      <div id="swCorpo"></div>`;
    $("#swArq").onchange = (e) => e.target.files[0] && previaSemanal(e.target.files[0]);
    if (!w) {
      $("#swCorpo").innerHTML = `<div class="cartao vazio"><div class="grande">Nenhuma semana enviada ainda</div>
        <p>Clique em <b>⬆ Enviar planilha da semana</b> e escolha a planilha exportada (colunas Data de reporte, Tipo, Edifício, Estado e Fechado por).</p></div>`;
      return;
    }
    $("#swSel").value = w.id;
    $("#swSel").onchange = (e) => { limparGraficos(); rSemanal(+e.target.value); };
    $("#swCopiar").onclick = async () => {
      try { await navigator.clipboard.writeText(textoSemanal(w)); $("#swCopiar").textContent = "✔ Copiado!"; }
      catch (e) { prompt("Copie o texto abaixo:", textoSemanal(w)); }
      setTimeout(() => ($("#swCopiar").textContent = "📋 Copiar resumo"), 2000);
    };
    $("#swInf").onclick = () => {
      limparGraficos(); $("#swPrevia").innerHTML = "";
      Informativo.abrir($("#swCorpo"), { w, semanas, aoVoltar: () => { limparGraficos(); rSemanal(w.id); } });
    };
    const idx = semanas.indexOf(w), ant = semanas[idx + 1];
    const varPct = (a, b) => { if (!ant) return ""; const d = (pct(a, w.total) || 0) - (pct(b, ant.total) || 0); return `<div class="var">${Math.abs(d) < 0.05 ? "=" : (d > 0 ? "▲ " : "▼ ") + fmtPct(Math.abs(d)).replace("%", " p.p.")} vs semana anterior</div>`; };
    const locais = Object.entries(w.por_local || {}).map(([local, v]) => ({ local, ...v }));
    const serv = Object.entries(w.por_servico || {}).sort((a, b) => b[1] - a[1]);
    $("#swCorpo").innerHTML = `
      <div class="grade g2">
        <div class="cartao">${quadroSemanal(w)}<div class="mudo" style="margin-top:8px;font-size:.85rem">Percentuais sobre o total de chamados do período. Enviado por ${esc(w.enviado_por || "—")} em ${new Date(w.enviado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}.</div></div>
        <div class="cartao"><h3>Situação dos chamados</h3><div class="sub">${periodo(w)}</div><div class="grafico"><canvas id="gSw"></canvas></div></div>
      </div>
      <div class="kpis" style="margin-top:18px">
        <div class="kpi destaque"><div class="rot">% Atendidos</div><div class="val">${pct2(w.fechados, w.total)}</div>${varPct(w.fechados, ant && ant.fechados)}</div>
        <div class="kpi"><div class="rot">% Em curso</div><div class="val">${pct2(w.em_curso, w.total)}</div>${varPct(w.em_curso, ant && ant.em_curso)}</div>
        <div class="kpi"><div class="rot">% Pausados</div><div class="val">${pct2(w.pausados, w.total)}</div>${varPct(w.pausados, ant && ant.pausados)}</div>
        <div class="kpi"><div class="rot">Total de chamados</div><div class="val">${fmt(w.total)}</div>${ant ? `<div class="var">semana anterior: ${fmt(ant.total)}</div>` : ""}</div>
      </div>
      <div class="grade g2">
        <div class="cartao"><h3>Por local</h3><div class="sub">Clique no cabeçalho para ordenar</div><div id="swLocais"></div></div>
        <div class="cartao"><h3>Por tipo de serviço</h3><div class="sub">Quantidade de chamados no período</div><div id="swServ"></div></div>
      </div>
      <div class="cartao" style="margin-top:18px"><h3>Histórico das semanas</h3><div class="sub">${semanas.length} período(s) enviados</div>
        ${semanas.length > 1 ? `<div class="sw-dem">
          <div><div class="sw-dem-cab"><b>Demonstrativo das semanas</b><span class="mudo">chamados por situação · total e % atendidos em cima de cada barra</span>
            <button class="sem-imprimir" id="swDemPng" title="Baixar o gráfico como imagem para usar em apresentações">🖼 Baixar imagem</button></div>
            <div class="grafico" style="height:320px"><canvas id="gSwDem"></canvas></div></div>
          <div><div class="sw-dem-cab"><b>Evolução dos percentuais</b><span class="mudo">% sobre o total de cada período</span></div>
            <div class="grafico" style="height:320px"><canvas id="gSwHist"></canvas></div></div>
        </div>` : ""}
        <div id="swHist"></div></div>`;
    const fatias = [["Fechados", w.fechados, COR_FECH], ["Em curso", w.em_curso, COR_CURSO], ["Pausados", w.pausados, COR_PAUSA], ["Outros", w.outros, COR_OUT]].filter((x) => x[1] > 0);
    grafico($("#gSw"), { type: "doughnut", data: { labels: fatias.map((x) => x[0]), datasets: [{ data: fatias.map((x) => x[1]), backgroundColor: fatias.map((x) => x[2]), borderColor: "#fff", borderWidth: 2 }] },
      options: { cutout: "60%", plugins: { legend: { position: "right", labels: { boxWidth: 14, padding: 16 } }, tooltip: { callbacks: { label: (c) => ` ${c.label}: ${fmt(c.raw)} (${pct2(c.raw, w.total)})` } } } } });
    tabela($("#swLocais"), { colunas: [
      { t: "Local", k: "local", fmt: (l) => `<b>${esc(l.local)}</b>` },
      { t: "Total", k: "total", num: 1, fmt: (l) => fmt(l.total) },
      { t: "Fechados", k: "fechados", num: 1, fmt: (l) => fmt(l.fechados) },
      { t: "Em curso", k: "em_curso", num: 1, fmt: (l) => fmt(l.em_curso) },
      { t: "Pausados", k: "pausados", num: 1, fmt: (l) => fmt(l.pausados) },
      { t: "% Atendidos", k: "p", num: 1, valor: (l) => pct(l.fechados, l.total), fmt: (l) => seloPct(pct(l.fechados, l.total), META_AT) }],
      linhas: locais, ordemInicial: 1 });
    tabela($("#swServ"), { colunas: [{ t: "Tipo de serviço", k: "t" }, { t: "Chamados", k: "v", num: 1, fmt: (r) => fmt(r.v) }, { t: "%", k: "p", num: 1, fmt: (r) => fmtPct(r.p) }],
      linhas: serv.map(([t, v]) => ({ t, v, p: pct(v, w.total) })) });
    const hist = [...semanas].reverse();
    if (semanas.length > 1) {
      // barras empilhadas por situação, com total e % atendidos no topo; a semana aberta fica em destaque
      const rotP = (x) => { const a = fmtData(x.inicio).slice(0, 5), b = fmtData(x.fim).slice(0, 5); return `${a} a ${b}`; };
      const sel = (cor) => hist.map((x) => (x.id === w.id ? cor : cor + "8c"));
      const rotulosTopo = { id: "rotulosTopo", afterDatasetsDraw(ch) {
        const { ctx } = ch, meta = ch.getDatasetMeta(ch.data.datasets.length - 1);
        ctx.save(); ctx.textAlign = "center";
        meta.data.forEach((bar, i) => {
          const x = hist[i], topo = Math.min(...ch.data.datasets.map((_, k) => (ch.isDatasetVisible(k) && ch.getDatasetMeta(k).data[i] ? ch.getDatasetMeta(k).data[i].y : Infinity)));
          ctx.fillStyle = "#1d2733"; ctx.font = "700 12px Segoe UI, Inter, sans-serif"; ctx.fillText(fmt(x.total), bar.x, topo - 18);
          ctx.fillStyle = x.id === w.id ? "#3d7a0e" : "#5f6b76"; ctx.font = "600 11px Segoe UI, Inter, sans-serif"; ctx.fillText(fmtPct(pct(x.fechados, x.total)) + " atend.", bar.x, topo - 5);
        });
        ctx.restore(); } };
      const pilha = (label, k, cor) => ({ label, data: hist.map((x) => x[k] || 0), backgroundColor: sel(cor), borderColor: "#fff", borderWidth: { top: 2 }, borderRadius: 3, stack: "s", maxBarThickness: 64 });
      const dsDem = [pilha("Fechados", "fechados", COR_FECH), pilha("Em curso", "em_curso", COR_CURSO), pilha("Pausados", "pausados", COR_PAUSA)];
      if (hist.some((x) => x.outros > 0)) dsDem.push(pilha("Outros", "outros", COR_OUT));
      const gDem = grafico($("#gSwDem"), { type: "bar", data: { labels: hist.map(rotP), datasets: dsDem }, plugins: [rotulosTopo],
        options: { maintainAspectRatio: false, layout: { padding: { top: 34 } }, interaction: { mode: "index", intersect: false },
          plugins: { legend: { position: "bottom", labels: { boxWidth: 12, padding: 14 } },
            tooltip: { callbacks: { title: (it) => periodo(hist[it[0].dataIndex]), label: (c) => ` ${c.dataset.label}: ${fmt(c.raw)} (${pct2(c.raw, hist[c.dataIndex].total)})`, footer: (it) => `Total: ${fmt(hist[it[0].dataIndex].total)}` } } },
          scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, grid: { color: "#eef1f4" }, ticks: { callback: (v) => fmt(v) } } },
          onClick: (e, els) => { if (els.length) { limparGraficos(); rSemanal(hist[els[0].index].id); } } } });
      $("#swDemPng").onclick = () => {
        // fundo branco e título para usar direto em slides/e-mail
        const c = gDem.canvas, o = document.createElement("canvas");
        o.width = c.width; o.height = c.height + 60 * (c.width / c.clientWidth);
        const g = o.getContext("2d"), esc2 = c.width / c.clientWidth;
        g.fillStyle = "#fff"; g.fillRect(0, 0, o.width, o.height);
        g.fillStyle = "#14284b"; g.font = `700 ${18 * esc2}px Segoe UI, Inter, sans-serif`; g.fillText("Demonstrativo das semanas — chamados por situação", 16 * esc2, 28 * esc2);
        g.fillStyle = "#6b7682"; g.font = `${12 * esc2}px Segoe UI, Inter, sans-serif`; g.fillText(`${periodo(hist[0])} até ${periodo(hist[hist.length - 1])}`, 16 * esc2, 47 * esc2);
        g.drawImage(c, 0, 60 * esc2);
        const a = document.createElement("a"); a.href = o.toDataURL("image/png"); a.download = "Demonstrativo das semanas.png"; a.click();
      };
      const ln = (label, data, cor) => ({ label, data, borderColor: cor, backgroundColor: cor, borderWidth: 2, pointRadius: 4, tension: 0.25 });
      grafico($("#gSwHist"), { type: "line", data: { labels: hist.map((x) => fmtData(x.fim).slice(0, 5)), datasets: [ln("% Atendidos", hist.map((x) => round(pct(x.fechados, x.total))), COR_FECH), ln("% Pausados", hist.map((x) => round(pct(x.pausados, x.total))), COR_PAUSA), ln("% Em curso", hist.map((x) => round(pct(x.em_curso, x.total))), COR_CURSO)] },
        options: { interaction: { mode: "index", intersect: false }, plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { title: (it) => periodo(hist[it[0].dataIndex]), label: (c) => ` ${c.dataset.label}: ${fmtPct(c.raw)}` } } }, scales: { x: { grid: { display: false } }, y: { min: 0, max: 100, ticks: { callback: (v) => v + "%" } } } } });
    }
    tabela($("#swHist"), { colunas: [
      { t: "Período", k: "inicio", fmt: (x) => `<b>${periodo(x)}</b>` },
      { t: "Total", k: "total", num: 1, fmt: (x) => fmt(x.total) },
      { t: "Fechados", k: "fechados", num: 1, fmt: (x) => fmt(x.fechados) },
      { t: "Em curso", k: "em_curso", num: 1, fmt: (x) => fmt(x.em_curso) },
      { t: "Pausados", k: "pausados", num: 1, fmt: (x) => fmt(x.pausados) },
      { t: "% Atendidos", k: "p", num: 1, valor: (x) => pct(x.fechados, x.total), fmt: (x) => seloPct(pct(x.fechados, x.total), META_AT) },
      { t: "", k: "x", fmt: (x) => `<button class="perigo sem-imprimir" data-exsw="${x.id}">Excluir</button>` }],
      linhas: semanas, aoClicar: (x) => { limparGraficos(); rSemanal(x.id); } });
    $("#swHist").querySelectorAll("[data-exsw]").forEach((b) => b.addEventListener("click", async (e) => {
      e.stopPropagation();
      const x = semanas.find((s) => s.id === +b.dataset.exsw);
      if (!confirm(`Excluir o relatório do período ${periodo(x)}?`)) return;
      await DB.excluirSemana(x.id); limparGraficos(); rSemanal();
    }));
  }

  async function previaSemanal(file) {
    const box = $("#swPrevia");
    box.innerHTML = `<div class="aviso info">Lendo <b>${esc(file.name)}</b>…</div>`;
    let w;
    try { w = Parser.analisarSemanal(await lerArquivo(file), { arquivo: file.name }); }
    catch (e) { console.error(e); box.innerHTML = `<div class="aviso erro">Não consegui ler a planilha: ${esc(e.message)}</div>`; return; }
    const existe = (S.semanas || []).find((x) => x.inicio === w.inicio && x.fim === w.fim);
    box.innerHTML = `<div class="cartao" style="margin-bottom:18px;border:2px solid var(--laranja)">
      <h3>Conferência antes de gravar</h3>
      <div class="filtros" style="margin-top:10px"><b>Período:</b> <input type="date" id="swIni" value="${w.inicio || ""}" /> a <input type="date" id="swFim" value="${w.fim || ""}" />
        <span class="mudo">(lido da "Data de reporte" — ajuste se precisar)</span></div>
      ${existe ? `<div class="aviso alerta">⚠ Já existe um relatório para este período — ele será substituído.</div>` : ""}
      ${Object.keys(w.eliminados || {}).length ? `<div class="aviso alerta">${Object.entries(w.eliminados).map(([k, v]) => `<b>${fmt(v)}</b> chamado(s) "${esc(k)}"`).join(", ")} não entram no relatório.</div>` : ""}
      <div style="max-width:640px" id="swQuadroPrev">${quadroSemanal(w)}</div>
      <div style="margin-top:16px;display:flex;gap:10px;align-items:center"><button class="primario" id="swGravar">✔ Gravar relatório</button><button id="swCancelar">Cancelar</button><span id="swStatus" class="mudo"></span></div></div>`;
    const atualizar = () => { w.inicio = $("#swIni").value; w.fim = $("#swFim").value; $("#swQuadroPrev").innerHTML = quadroSemanal(w); };
    $("#swIni").onchange = atualizar; $("#swFim").onchange = atualizar;
    $("#swCancelar").onclick = () => { box.innerHTML = ""; $("#swArq").value = ""; };
    $("#swGravar").onclick = async () => {
      if (!w.inicio || !w.fim) { alert("Informe o período (início e fim)."); return; }
      if (w.inicio > w.fim) { alert("A data de início é depois da data de fim."); return; }
      $("#swGravar").disabled = true; $("#swStatus").textContent = "Gravando…";
      try {
        const usuario = S.usuario ? usuarioCurto(S.usuario.email) : "";
        const reg = { inicio: w.inicio, fim: w.fim, total: w.total, fechados: w.fechados, em_curso: w.em_curso, pausados: w.pausados, outros: w.outros,
          por_estado: { ...w.por_estado, ...(w.indicadores ? { __indicadores: w.indicadores } : {}), __servicos_infra: w.servicos_infra, __servicos_fora: w.servicos_fora }, por_local: w.por_local, por_servico: w.por_servico, arquivo: file.name, enviado_por: usuario, enviado_em: new Date().toISOString() };
        // os indicadores de desempenho vão junto em por_estado (não precisa mudar o banco)
        await DB.salvarSemana(reg);
        try { await DB.guardarArquivo(file); } catch (e) { console.warn(e); }
        limparGraficos(); await rSemanal();
        const nova = (S.semanas || []).find((x) => x.inicio === w.inicio && x.fim === w.fim);
        if (nova) { limparGraficos(); await rSemanal(nova.id); }
        $("#swPrevia").innerHTML = `<div class="aviso ok">✔ Relatório do período ${periodo(w)} gravado.</div>`;
      } catch (e) {
        console.error(e);
        $("#swStatus").innerHTML = `<span class="desce">Erro ao gravar: ${esc(/rel_semanal/.test(e.message) ? "a tabela do Relatório Semanal não existe no Supabase — rode o sql/semanal.sql." : e.message)}</span>`;
        $("#swGravar").disabled = false;
      }
    };
  }

  /* =================== AJUSTES DE SLA (somente ADM) =================== */
  function aplicarAjustes(chamados, ajustes) {
    const mapa = {}; ajustes.forEach((a) => (mapa[String(a.id_chamado)] = a));
    let n = 0;
    chamados.forEach((c) => {
      const a = c.id_chamado && mapa[String(c.id_chamado)];
      if (a && c.sla === a.sla_original) { c.sla = a.sla_novo; n++; }
    });
    return n;
  }
  function slaReal(chamados, ajustes) {
    const mapa = {}; ajustes.forEach((a) => (mapa[String(a.id_chamado)] = a));
    const t = { sla_ok: 0, sla_not: 0, sem_sla: 0 };
    chamados.forEach((c) => {
      const sit = Parser.situacao(c.estado);
      if (sit === "fora") return;
      const a = c.id_chamado && mapa[String(c.id_chamado)];
      const s = a && c.sla === a.sla_novo ? a.sla_original : c.sla;
      // Cumprido / Não cumprido só nos fechados; Sem SLA em fechados + em resolução
      if (s === "Cumprido" || s === "Não cumprido") { if (sit === "atendido") s === "Cumprido" ? t.sla_ok++ : t.sla_not++; }
      else t.sem_sla++;
    });
    return t;
  }
  async function regravarMes(m, chamados) {
    const calc = Parser.calcular(chamados);
    if (chamados.some((c) => c.fechado_por)) {
      const p = Parser.producaoDeChamados(chamados, m.ano, m.mes);
      await DB.salvarProducao({ ano: m.ano, mes: m.mes, itens: p.itens });
    }
    await DB.salvarMes({ ano: m.ano, mes: m.mes, origem: "dados", totais: calc.totais, grupos: calc.grupos, chamados },
      { arquivo: m.arquivo, usuario: S.usuario ? usuarioCurto(S.usuario.email) : "" });
    const sel = { ano: m.ano, mes: m.mes };
    await carregar();
    S.sel = S.meses.find((x) => x.ano === sel.ano && x.mes === sel.mes) || S.sel;
    if (S.sel) $("#selMes").value = `${S.sel.ano}-${S.sel.mes}`;
  }

  /* ---------- inclusão manual de chamados eliminados (ADM) ---------- */
  const ESCOPOS = [["chamados", "Chamados por Local"], ["sla", "SLA"], ["tipos", "Tipos de Serviço"], ["producao", "Produtividade"]];
  const escopoTexto = (e) => { const l = String(e || "").split(",").filter(Boolean); return l.length === ESCOPOS.length || !l.length ? "Todos" : ESCOPOS.filter(([k]) => l.includes(k)).map(([, t]) => t).join(", "); };
  const escopoTodos = (e) => ESCOPOS.every(([k]) => String(e || "").split(",").includes(k));

  async function ajustarProducao(ano, mes, e, delta) {
    if (!e || !e.fechado_por || Parser.situacao(e.estado) !== "atendido") return;
    const nome = Parser.nomeColaborador(e.fechado_por); // inclusão manual conta mesmo para nomes da lista de exclusão
    const itens = S.producao.filter((p) => p.ano === ano && p.mes === mes).map((p) => ({ colaborador: p.colaborador, quantidade: p.quantidade, obs: p.obs || "", ordem: p.ordem }));
    let it = itens.find((i) => i.colaborador === nome);
    if (!it) { if (delta < 0) return; it = { colaborador: nome, quantidade: 0, obs: "", ordem: itens.length }; itens.push(it); }
    it.quantidade = Math.max(0, it.quantidade + delta);
    itens.sort((a, b) => b.quantidade - a.quantidade).forEach((x, i) => (x.ordem = i));
    await DB.salvarProducao({ ano, mes, itens: itens.filter((i) => i.quantidade > 0 || i.obs) });
  }

  async function secaoInclusao(m, chamados) {
    const box = $("#inclBox");
    let elim, incl;
    try { [elim, incl] = await Promise.all([DB.listarEliminados(m.ano, m.mes), DB.listarInclusoes(m.ano, m.mes)]); }
    catch (e) { box.innerHTML = `<div class="aviso erro">${/rel_eliminados|rel_inclusoes/.test(e.message) ? "As tabelas de inclusão ainda não existem no Supabase. Rode o arquivo sql/inclusoes.sql no SQL Editor." : esc(e.message)}</div>`; return; }
    const incluidos = new Set(incl.map((i) => String(i.id_chamado)));
    // garante que toda inclusão gravada está de fato contando no relatório
    const faltando = incl.filter((i) => !chamados.some((c) => String(c.id_chamado) === String(i.id_chamado)) && elim.some((e) => String(e.id_chamado) === String(i.id_chamado)));
    if (faltando.length) {
      box.innerHTML = `<div class="aviso info">Aplicando ${fmt(faltando.length)} inclusão(ões) que ainda não estavam contando…</div>`;
      faltando.forEach((i) => { const e = elim.find((x) => String(x.id_chamado) === String(i.id_chamado)); chamados.push({ ...Parser.chamadoDeEliminado(e), escopo: escopoTodos(i.escopo) ? null : i.escopo, linha: chamados.length + 1 }); });
      try {
        await regravarMes(m, chamados);
        await trocarAba("ajustes");
        $("#inMsg") && ($("#inMsg").innerHTML = `<div class="aviso ok">✔ ${fmt(faltando.length)} chamado(s) incluído(s) que não estavam contando foram aplicados nos totais, gráficos e percentuais.</div>`);
      } catch (err) { box.innerHTML = `<div class="aviso erro">Erro ao aplicar inclusões: ${esc(err.message)}</div>`; }
      return;
    }
    box.innerHTML = `
      <div class="acao-ajuste" style="margin-top:0">
        <label>Número do chamado:<input type="search" id="inId" placeholder="ex.: 21027612" style="width:180px" inputmode="numeric" /></label>
        <div><b>Incluir em:</b><div class="escopos">
          <label><input type="checkbox" id="inTodos" checked /> <b>Todos</b></label>
          ${ESCOPOS.map(([k, t]) => `<label><input type="checkbox" data-esc="${k}" checked /> ${t}</label>`).join("")}</div></div>
        <label style="flex:1;min-width:240px">Motivo:<input type="text" id="inMotivo" style="width:100%" value="Incluído manualmente pelo ADM" /></label>
        <button class="primario" id="inBtn">➕ Incluir</button>
      </div>
      <div id="inMsg"></div>
      <h3 style="margin-top:16px">Chamados eliminados na importação (${fmt(elim.length)})</h3>
      <div class="sub mudo" style="margin-bottom:8px">Revise os chamados que os filtros tiraram do relatório. Se algum foi eliminado por engano (ex.: descrição errada, mas o chamado foi atendido), marque e clique em <b>Incluir marcados</b>. Ele volta a contar nos totais, gráficos e percentuais, conforme o "Incluir em" acima.</div>
      <div class="filtros">
        <input type="search" id="elBusca" placeholder="Buscar número, descrição, edifício, quem fechou…" style="min-width:280px" />
        <select id="elMotivo"></select><select id="elLocal"></select><select id="elEstado"></select>
        <select id="elStatus"><option value="">Incluídos e não incluídos</option><option value="nao">Só não incluídos</option><option value="incl">Só incluídos</option></select>
        <span class="mudo" id="elConta"></span>
      </div>
      <div class="tabela-wrap" style="max-height:440px"><table><thead><tr><th style="width:36px"><input type="checkbox" id="elTodos" title="Marcar todos os listados" /></th><th>Id</th><th>Motivo da eliminação</th><th>Local</th><th>Tipo de serviço</th><th>Situação</th><th>SLA</th><th>Fechado por</th><th>Descrição do estado</th><th>Reportado em</th><th>Fechado em</th><th></th><th></th></tr></thead><tbody id="inLista"></tbody></table></div>
      <div class="acao-ajuste"><div><b>Marcados:</b> <span id="elSel">0</span></div><button class="primario" id="elIncluir">➕ Incluir marcados</button><button id="elCsv">⬇ Baixar lista (Excel/CSV)</button><button class="perigo" id="elApagarMarc">🗑 Apagar marcados da lista</button><button class="perigo" id="elLimpar">🗑 Limpar lista (${fmt(elim.length)})</button><span class="mudo">Usa o "Incluir em" e o "Motivo" do quadro acima.</span></div>
      <div class="cabecalho-pag" style="margin:16px 0 6px"><h3 style="margin-right:auto">Chamados incluídos manualmente (${fmt(incl.length)})</h3>${incl.length ? `<button id="inCsv">⬇ Baixar incluídos (Excel/CSV)</button><button class="perigo" id="inLimpar">🗑 Retirar todos (${fmt(incl.length)})</button>` : ""}</div>
      ${incl.length ? (() => {
        const ids = new Set(incl.map((i) => String(i.id_chamado)));
        const sem = Parser.calcular(chamados.filter((c) => !ids.has(String(c.id_chamado)))).totais;
        const com = { abertos: m.abertos, atendidos: m.atendidos, pendentes: m.pendentes, sla_ok: m.sla_ok, sla_not: m.sla_not };
        return `<div class="aviso info">Efeito das inclusões em ${nomeMes(m.ano, m.mes)}: abertos <b>${fmt(sem.abertos)} → ${fmt(com.abertos)}</b> · atendidos <b>${fmt(sem.atendidos)} → ${fmt(com.atendidos)}</b> · pendentes <b>${fmt(sem.pendentes)} → ${fmt(com.pendentes)}</b> · % atendimento <b>${fmtPct(pctAtend(sem), 2)} → ${fmtPct(pctAtend(com), 2)}</b> · % SLA <b>${fmtPct(pctSla(sem), 2)} → ${fmtPct(pctSla(com), 2)}</b></div>`;
      })() : ""}
      <div id="inHist"></div>`;

    const escopoMarcado = () => [...document.querySelectorAll("[data-esc]:checked")].map((c) => c.dataset.esc);
    $("#inTodos").onchange = (e) => document.querySelectorAll("[data-esc]").forEach((c) => (c.checked = e.target.checked));
    document.querySelectorAll("[data-esc]").forEach((c) => (c.onchange = () => ($("#inTodos").checked = escopoMarcado().length === ESCOPOS.length)));

    // ----- lista de revisão dos eliminados (com marcação) -----
    const marcadosEl = new Set();
    const uniqE = (k) => [...new Set(elim.map((e) => e[k]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "pt-BR"));
    $("#elMotivo").innerHTML = '<option value="">Todos os motivos</option>' + uniqE("motivo").map((v) => `<option>${esc(v)}</option>`).join("");
    $("#elLocal").innerHTML = '<option value="">Todos os locais</option>' + uniqE("local").map((v) => `<option>${esc(v)}</option>`).join("");
    $("#elEstado").innerHTML = '<option value="">Todas as situações</option>' + uniqE("estado").map((v) => `<option>${esc(v)}</option>`).join("");
    const desenharLista = () => {
      const f = Parser.norm($("#elBusca").value), mo = $("#elMotivo").value, lo = $("#elLocal").value, es = $("#elEstado").value, st = $("#elStatus").value;
      const ls = elim.filter((e) => (!mo || e.motivo === mo) && (!lo || e.local === lo) && (!es || e.estado === es)
        && (!st || (st === "incl" ? incluidos.has(String(e.id_chamado)) : !incluidos.has(String(e.id_chamado))))
        && (!f || Parser.norm(`${e.id_chamado} ${e.motivo} ${e.local} ${e.fechado_por} ${e.descricao} ${e.edificio}`).includes(f)));
      $("#elConta").textContent = `${fmt(ls.length)} listados`;
      $("#inLista").innerHTML = ls.map((e) => {
        const id = String(e.id_chamado || ""), ja = incluidos.has(id);
        return `<tr class="${ja ? "linha-ok" : ""}"><td>${id && !ja ? `<input type="checkbox" data-el="${esc(id)}" ${marcadosEl.has(id) ? "checked" : ""} />` : ""}</td>
          <td>${esc(id || "—")}</td><td><span class="selo neutro" style="white-space:normal">${esc(e.motivo)}</span></td><td title="${esc(e.edificio)}">${esc(e.local)}</td><td>${esc(e.servico)}</td><td>${esc(e.estado)}</td><td>${esc(e.sla || "")}</td>
          <td>${esc(e.fechado_por || "")}</td><td class="desc-estado" title="${esc(e.descricao || "")}">${esc(e.descricao || "")}</td>
          <td>${fmtDataHora(e.data_reporte)}</td><td>${fmtDataHora(e.fechado_em)}</td>
          <td>${!id ? '<span class="mudo">sem Id</span>' : ja ? '<span class="selo bom">✔ incluído</span>' : `<button data-incl="${esc(id)}">Incluir</button>`}</td>
          <td><button class="perigo" data-apagael="${e.id}" title="Apagar este chamado da lista de eliminados">🗑</button></td></tr>`;
      }).join("") || '<tr><td colspan="13" class="mudo" style="text-align:center;padding:16px">Nenhum chamado com esses filtros.</td></tr>';
      $("#inLista").querySelectorAll("[data-el]").forEach((cb) => (cb.onchange = () => { cb.checked ? marcadosEl.add(cb.dataset.el) : marcadosEl.delete(cb.dataset.el); $("#elSel").textContent = marcadosEl.size; }));
      $("#inLista").querySelectorAll("[data-incl]").forEach((b) => (b.onclick = () => incluirIds([b.dataset.incl])));
      $("#inLista").querySelectorAll("[data-apagael]").forEach((b) => (b.onclick = async () => {
        const e = elim.find((x) => String(x.id) === b.dataset.apagael);
        if (!confirm(`Apagar o chamado ${e.id_chamado || ""} da lista de eliminados? Ele continua fora do relatório; só some desta lista.`)) return;
        try { await DB.excluirEliminados([e.id]); trocarAba("ajustes"); } catch (err) { alert("Erro: " + err.message); }
      }));
      const comId = ls.filter((e) => e.id_chamado && !incluidos.has(String(e.id_chamado)));
      $("#elTodos").checked = comId.length > 0 && comId.every((e) => marcadosEl.has(String(e.id_chamado)));
      $("#elTodos").onchange = (ev) => { comId.forEach((e) => (ev.target.checked ? marcadosEl.add(String(e.id_chamado)) : marcadosEl.delete(String(e.id_chamado)))); desenharLista(); $("#elSel").textContent = marcadosEl.size; };
    };
    ["elBusca", "elMotivo", "elLocal", "elEstado", "elStatus"].forEach((id) => $("#" + id).addEventListener("input", desenharLista));
    desenharLista();
    $("#elApagarMarc").onclick = async () => {
      const lista = elim.filter((e) => marcadosEl.has(String(e.id_chamado)));
      if (!lista.length) return msg("alerta", "Marque os chamados que quer apagar da lista.");
      if (!confirm(`Apagar ${lista.length} chamado(s) da lista de eliminados? Eles continuam fora do relatório; só somem desta lista.`)) return;
      try { await DB.excluirEliminados(lista.map((e) => e.id)); trocarAba("ajustes"); } catch (err) { alert("Erro: " + err.message); }
    };
    $("#elLimpar").onclick = async () => {
      if (!confirm(`Limpar TODA a lista de eliminados de ${nomeMes(m.ano, m.mes)} (${elim.length} chamados)? Eles continuam fora do relatório; a lista volta quando você importar a planilha de novo.`)) return;
      try { await DB.limparEliminados(m.ano, m.mes); trocarAba("ajustes"); } catch (err) { alert("Erro: " + err.message); }
    };
    $("#elIncluir").onclick = () => { if (!marcadosEl.size) return msg("alerta", "Marque pelo menos um chamado na lista de eliminados."); incluirIds([...marcadosEl]); };
    $("#elCsv").onclick = () => baixarCSV(`chamados_eliminados_${m.ano}-${String(m.mes).padStart(2, "0")}.csv`, ["Id chamado", "Motivo da eliminação", "Local", "Edifício", "Tipo de serviço", "Estado", "SLA", "Fechado por", "Descrição do estado", "Reportado em", "Fechado em", "Incluído?"],
      elim.map((e) => [e.id_chamado, e.motivo, e.local, e.edificio, e.servico, e.estado, e.sla, e.fechado_por, e.descricao, e.data_reporte, e.fechado_em, incluidos.has(String(e.id_chamado)) ? "sim" : "não"]));

    const msg = (tipo, t) => ($("#inMsg").innerHTML = `<div class="aviso ${tipo}">${t}</div>`);
    // inclui um ou vários chamados eliminados de uma vez
    async function incluirIds(lista) {
      const escopo = escopoMarcado();
      if (!escopo.length) return msg("alerta", "Marque pelo menos um quadro em \"Incluir em\".");
      const ok = [], avisos = [];
      for (const bruto of lista) {
        const id = String(bruto).replace(/\D/g, "");
        if (!id) continue;
        if (incluidos.has(id)) { avisos.push(`${id}: já incluído`); continue; }
        if (chamados.some((c) => String(c.id_chamado) === id)) { avisos.push(`${id}: não foi eliminado, já está no relatório`); continue; }
        const e = elim.find((x) => String(x.id_chamado) === id);
        if (!e) {
          const outros = await DB.buscarEliminado(id).catch(() => []);
          avisos.push(outros.length ? `${id}: eliminado em ${nomeMes(outros[0].ano, outros[0].mes)} (escolha esse mês no topo)` : `${id}: não está entre os eliminados`);
          continue;
        }
        ok.push(e);
      }
      if (!ok.length) return msg(avisos.length ? "alerta" : "erro", avisos.length ? avisos.map(esc).join("<br>") : "Digite o número do chamado.");
      if (ok.length > 1 && !confirm(`Incluir ${ok.length} chamados de volta no relatório (${escopoTexto(escopo.join(","))})?`)) return;
      $("#inBtn").disabled = $("#elIncluir").disabled = true;
      msg("info", `Incluindo ${fmt(ok.length)} chamado(s)…`);
      try {
        const escStr = escopo.join(","), por = S.usuario ? usuarioCurto(S.usuario.email) : "", motivo = $("#inMotivo").value.trim();
        for (const e of ok) {
          await DB.salvarInclusao({ ano: m.ano, mes: m.mes, id_chamado: String(e.id_chamado), motivo, escopo: escStr, incluido_por: por });
          chamados.push({ ...Parser.chamadoDeEliminado(e), escopo: escopoTodos(escStr) ? null : escStr, linha: chamados.length + 1 });
          
        }
        await regravarMes(m, chamados);
        await trocarAba("ajustes");
        $("#inMsg").innerHTML = `<div class="aviso ok">✔ ${ok.length === 1 ? `Chamado <b>${esc(ok[0].id_chamado)}</b> (${esc(ok[0].local)} · ${esc(ok[0].servico)} · ${esc(ok[0].estado)}, eliminado por "${esc(ok[0].motivo)}")` : `<b>${fmt(ok.length)}</b> chamados`} incluído(s) em: <b>${escopoTexto(escStr)}</b>. Já contam nos totais, gráficos e percentuais.${ok.some((e) => e.sla === "Sem SLA") ? " Os que estão \"Sem SLA\" aparecem também na lista de Sem SLA abaixo para revisão." : ""}${avisos.length ? "<br>" + avisos.map(esc).join("<br>") : ""}</div>`;
      } catch (err) { console.error(err); msg("erro", "Erro ao incluir: " + esc(err.message)); $("#inBtn").disabled = $("#elIncluir").disabled = false; }
    }
    const incluir = () => incluirIds([$("#inId").value]);
    $("#inBtn").onclick = incluir;
    $("#inId").addEventListener("keydown", (ev) => { if (ev.key === "Enter") incluir(); });

    if ($("#inLimpar")) $("#inLimpar").onclick = async () => {
      if (!confirm(`Retirar TODOS os ${incl.length} chamados incluídos de ${nomeMes(m.ano, m.mes)}? Eles voltam a ficar eliminados e saem dos totais.`)) return;
      try {
        const ids = new Set(incl.map((i) => String(i.id_chamado)));
        await DB.excluirInclusoesTodas(m.ano, m.mes);
        const restantes = chamados.filter((c) => !ids.has(String(c.id_chamado))).map((c, k) => ({ ...c, linha: k + 1 }));
        await regravarMes(m, restantes);
        trocarAba("ajustes");
      } catch (e) { alert("Erro: " + e.message); }
    };
    if ($("#inCsv")) $("#inCsv").onclick = () => baixarCSV(`chamados_incluidos_${m.ano}-${String(m.mes).padStart(2, "0")}.csv`,
      ["Id chamado", "Local", "Edifício", "Tipo de serviço", "Situação", "SLA", "Fechado por", "Descrição do estado", "Reportado em", "Fechado em", "Eliminado por", "Incluído em", "Motivo da inclusão", "Incluído por", "Quando"],
      incl.map((i) => { const e = elim.find((x) => String(x.id_chamado) === String(i.id_chamado)) || {}; const c = chamados.find((x) => String(x.id_chamado) === String(i.id_chamado)) || {};
        return [i.id_chamado, e.local || c.local, e.edificio || c.edificio, e.servico || c.servico, e.estado || c.estado, c.sla || e.sla, e.fechado_por || c.fechado_por, e.descricao || "", e.data_reporte || c.data_reporte || "", e.fechado_em || c.fechado_em || "", e.motivo || "", escopoTexto(i.escopo), i.motivo, i.incluido_por, new Date(i.incluido_em).toLocaleString("pt-BR")]; }));
    tabela($("#inHist"), { colunas: [
      { t: "Id", k: "id_chamado" },
      { t: "Local", k: "l", fmt: (i) => esc((elim.find((e) => String(e.id_chamado) === String(i.id_chamado)) || {}).local || "") },
      { t: "Eliminado por", k: "m", fmt: (i) => `<span class="mudo">${esc((elim.find((e) => String(e.id_chamado) === String(i.id_chamado)) || {}).motivo || "")}</span>` },
      { t: "Incluído em", k: "escopo", fmt: (i) => `<span class="selo info">${esc(escopoTexto(i.escopo))}</span>` },
      { t: "No relatório", k: "c", fmt: (i) => chamados.some((c) => String(c.id_chamado) === String(i.id_chamado)) ? '<span class="selo bom">✔ contando</span>' : '<span class="selo ruim">não encontrado</span>' },
      { t: "Motivo", k: "motivo" }, { t: "Por", k: "incluido_por" },
      { t: "Quando", k: "incluido_em", fmt: (i) => new Date(i.incluido_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) },
      { t: "", k: "x", fmt: (i) => `<button class="perigo" data-retirar="${esc(i.id_chamado)}">Retirar</button>` }], linhas: incl });
    $("#inHist").querySelectorAll("[data-retirar]").forEach((b) => b.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const id = b.dataset.retirar, inc = incl.find((x) => String(x.id_chamado) === id);
      if (!confirm(`Retirar o chamado ${id} do relatório (ele volta a ficar eliminado)?`)) return;
      try {
        await DB.excluirInclusao(m.ano, m.mes, id);
        const e = elim.find((x) => String(x.id_chamado) === id);
        
        const restantes = chamados.filter((c) => String(c.id_chamado) !== id).map((c, k) => ({ ...c, linha: k + 1 }));
        await regravarMes(m, restantes);
        trocarAba("ajustes");
      } catch (err) { alert("Erro: " + err.message); }
    }));
  }

  const fmtDur = (s) => {
    if (s == null) return '<span class="mudo">—</span>';
    const h = s / 3600;
    if (h < 1) return `${Math.round(s / 60)} min`;
    if (h < 48) return `${h.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`;
    const d = Math.floor(h / 24); return `${d} d ${Math.round(h - d * 24)} h`;
  };
  const fmtDataHora = (v) => { if (!v) return '<span class="mudo">—</span>'; const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/); return m ? `${m[3]}/${m[2]} ${m[4] || ""}` : esc(v); };

  async function rAjustes() {
    if (!S.adm) { conteudo.innerHTML = '<div class="aviso erro">Área exclusiva do ADM.</div>'; return; }
    const m = S.sel;
    if (m.origem !== "dados") {
      conteudo.innerHTML = `<div class="cartao vazio"><div class="grande">Ajuste indisponível para ${nomeMes(m.ano, m.mes)}</div><p>Este mês foi importado só com os totais (resumo). O ajuste precisa da lista de chamados — importe a planilha geral do mês.</p></div>`;
      return;
    }
    let ajustes;
    try { ajustes = await DB.listarAjustes(m.ano, m.mes); }
    catch (e) { conteudo.innerHTML = `<div class="aviso erro">${/rel_sla_ajustes|rel_eh_adm/.test(e.message) ? "As tabelas de ajuste ainda não existem no Supabase. Rode o arquivo sql/ajustes.sql no SQL Editor." : esc(e.message)}</div>`; return; }
    const chamados = (await DB.obterChamados(m.ano, m.mes)).map((c) => ({ ...c }));
    const real = slaReal(chamados, ajustes);
    const semSla = chamados.filter((c) => c.sla === "Sem SLA" && Parser.situacao(c.estado) !== "fora");
    const PRAZOS = C.PRAZOS_SLA || {};
    const temPrazos = Object.keys(PRAZOS).length > 0;
    const peloPrazo = (c) => {
      const pr = Object.entries(PRAZOS).find(([k]) => Parser.norm(k) === Parser.norm(c.prioridade));
      const t = C.PRAZO_BASE === "iniciar" ? c.tempo_iniciar : c.tempo_fechar;
      if (!pr || t == null) return { k: "sem" };
      return { k: t / 3600 <= pr[1] ? "dentro" : "fora", prazo: pr[1] };
    };
    const semId = semSla.filter((c) => !c.id_chamado).length;
    const uniq = (k) => [...new Set(semSla.map((c) => c[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const opt = (l) => l.map((v) => `<option>${esc(v)}</option>`).join("");
    conteudo.innerHTML = `<div class="cabecalho-pag"><h2>🛠 Ajustes — ${nomeMes(m.ano, m.mes)}</h2><span class="selo info">visível só para o ADM</span></div>
      <div class="cartao" style="margin-bottom:18px"><h3>1️⃣ Chamados eliminados — revisar e incluir de volta</h3><div class="sub">Digite o número do chamado (ou marque na lista abaixo) e escolha em quais quadros ele deve entrar.</div><div id="inclBox"><div class="mudo">Carregando…</div></div></div>
      <div class="kpis">
        <div class="kpi"><div class="rot">% SLA real (Infraspeak)</div><div class="val">${fmtPct(pctSla(real), 2)}</div><div class="var">OK ${fmt(real.sla_ok)} · NOT ${fmt(real.sla_not)} · Sem SLA ${fmt(real.sem_sla)}</div></div>
        <div class="kpi destaque"><div class="rot">% SLA no relatório</div><div class="val">${fmtPct(pctSla(m), 2)}</div><div class="var">OK ${fmt(m.sla_ok)} · NOT ${fmt(m.sla_not)} · Sem SLA ${fmt(m.sem_sla)}</div></div>
        <div class="kpi"><div class="rot">Chamados ajustados</div><div class="val">${fmt(ajustes.length)}</div><div class="var">${fmt(ajustes.filter((a) => a.sla_novo === "Cumprido").length)} → Cumprido · ${fmt(ajustes.filter((a) => a.sla_novo !== "Cumprido").length)} → Não cumprido</div></div>
        <div class="kpi"><div class="rot">"Sem SLA" restantes</div><div class="val">${fmt(semSla.length)}</div></div>
      </div>
      <div class="cartao">
        <h3>2️⃣ Chamados "Sem SLA" — revisar o SLA</h3><div class="sub">Confira as datas e os tempos de cada chamado, marque os que foram atendidos dentro (ou fora) do prazo, escolha a nova situação e escreva o motivo. Quem não é ADM vê apenas o resultado final, sem os motivos.</div>
        ${temPrazos ? `<div class="aviso info">Sugestão "Pelo prazo" calculada com os prazos do js/config.js (${Object.entries(PRAZOS).map(([k, v]) => `${esc(k)} ${v} h`).join(" · ")}), pelo tempo até <b>${C.PRAZO_BASE === "iniciar" ? "iniciar" : "fechar"}</b>. É só uma ajuda: a decisão é sua, chamado a chamado.</div>`
          : `<div class="mudo" style="font-size:.88rem;margin-bottom:8px">Dica: preencha <b>PRAZOS_SLA</b> no js/config.js (horas por prioridade) para o sistema sugerir, em cada chamado, se ficou dentro ou fora do prazo.</div>`}
        ${semId ? `<div class="aviso alerta">${fmt(semId)} chamado(s) sem "Id chamado" não podem ser ajustados — importe a planilha geral (Chamados Geral) para ter o Id.</div>` : ""}
        <div class="filtros">
          <input type="search" id="ajBusca" placeholder="Buscar Id, edifício ou tipo…" style="min-width:240px" />
          <select id="ajLocal"><option value="">Todos os locais</option>${opt(uniq("local"))}</select>
          <select id="ajEstado"><option value="">Todas as situações</option>${opt(uniq("estado"))}</select>
          <select id="ajPrio"><option value="">Todas as prioridades</option>${opt(uniq("prioridade"))}</select>
          ${temPrazos ? `<select id="ajPrazo"><option value="">Pelo prazo: todos</option><option value="dentro">Dentro do prazo</option><option value="fora">Fora do prazo</option><option value="sem">Sem dados de tempo</option></select>` : ""}
          <select id="ajOrd"><option value="tempo">Ordenar: menor tempo p/ fechar</option><option value="tempo_desc">Ordenar: maior tempo p/ fechar</option><option value="id">Ordenar: número do chamado</option><option value="local">Ordenar: local</option></select>
          <span class="mudo" id="ajConta"></span>
        </div>
        <div class="tabela-wrap" style="max-height:420px"><table><thead><tr><th style="width:40px"><input type="checkbox" id="ajTodos" title="Marcar todos os listados" /></th><th>Id</th><th>Local</th><th>Tipo de serviço</th><th>Prioridade</th><th>Situação</th><th>Reportado em</th><th>Fechado em</th><th class="num">Tempo p/ iniciar</th><th class="num">Tempo p/ fechar</th>${temPrazos ? "<th>Pelo prazo</th>" : ""}</tr></thead><tbody id="ajLista"></tbody></table></div>
        <div class="acao-ajuste">
          <div><b>Marcados:</b> <span id="ajSel">0</span></div>
          <label>Nova situação: <select id="ajNovo"><option value="Cumprido">SLA Cumprido</option><option value="Não cumprido">Não cumprido</option></select></label>
          <label style="flex:1;min-width:280px">Motivo (obrigatório):<input type="text" id="ajMotivo" style="width:100%" value="Falha do Infraspeak: SLA não calculado/lançado para o chamado" /></label>
          <button class="primario" id="ajAplicar">Aplicar ajuste</button>
        </div>
        <div id="ajStatus"></div>
      </div>
      <div class="cartao" style="margin-top:18px"><div class="cabecalho-pag" style="margin:0 0 8px"><h3 style="margin-right:auto">Histórico de ajustes do mês</h3><button id="ajCsv">⬇ Baixar (Excel/CSV)</button>${ajustes.length ? `<button class="perigo" id="ajLimpar">🗑 Desfazer todos (${fmt(ajustes.length)})</button>` : ""}</div><div id="ajHist"></div></div>`;

    secaoInclusao(m, chamados);
    const marcados = new Set();
    const desenhar = () => {
      const b = Parser.norm($("#ajBusca").value), l = $("#ajLocal").value, e = $("#ajEstado").value, p = $("#ajPrio").value;
      const pz = $("#ajPrazo") ? $("#ajPrazo").value : "", ord = $("#ajOrd").value;
      const lista = semSla.filter((c) => (!l || c.local === l) && (!e || c.estado === e) && (!p || c.prioridade === p) && (!pz || peloPrazo(c).k === pz) && (!b || Parser.norm(`${c.id_chamado} ${c.edificio} ${c.tipo}`).includes(b)));
      const tf = (c) => (c.tempo_fechar == null ? Infinity : c.tempo_fechar);
      if (ord === "tempo") lista.sort((x, y) => tf(x) - tf(y));
      else if (ord === "tempo_desc") lista.sort((x, y) => (y.tempo_fechar ?? -1) - (x.tempo_fechar ?? -1));
      else if (ord === "local") lista.sort((x, y) => x.local.localeCompare(y.local, "pt-BR"));
      else lista.sort((x, y) => String(x.id_chamado).localeCompare(String(y.id_chamado)));
      $("#ajConta").textContent = `${fmt(lista.length)} listados`;
      $("#ajLista").innerHTML = lista.map((c) => `<tr><td><input type="checkbox" data-aj="${esc(c.id_chamado)}" ${c.id_chamado ? "" : "disabled"} ${marcados.has(c.id_chamado) ? "checked" : ""} /></td>
        <td>${esc(c.id_chamado || "—")}</td><td title="${esc(c.edificio)}">${esc(c.local)}</td><td>${esc(c.servico)}</td><td>${esc(c.prioridade || "")}</td><td>${esc(c.estado)}</td>
        <td>${fmtDataHora(c.data_reporte)}</td><td>${fmtDataHora(c.fechado_em)}</td><td class="num">${fmtDur(c.tempo_iniciar)}</td><td class="num">${fmtDur(c.tempo_fechar)}</td>
        ${temPrazos ? `<td>${(() => { const r = peloPrazo(c); return r.k === "dentro" ? `<span class="selo bom">dentro (${r.prazo} h)</span>` : r.k === "fora" ? `<span class="selo ruim">fora (${r.prazo} h)</span>` : '<span class="selo neutro">—</span>'; })()}</td>` : ""}</tr>`).join("") || `<tr><td colspan="${temPrazos ? 11 : 10}" class="mudo" style="text-align:center;padding:20px">Nenhum chamado "Sem SLA" com esses filtros.</td></tr>`;
      $("#ajLista").querySelectorAll("[data-aj]").forEach((cb) => cb.addEventListener("change", () => { cb.checked ? marcados.add(cb.dataset.aj) : marcados.delete(cb.dataset.aj); $("#ajSel").textContent = marcados.size; }));
      const comId = lista.filter((c) => c.id_chamado);
      $("#ajTodos").checked = comId.length > 0 && comId.every((c) => marcados.has(c.id_chamado));
      $("#ajTodos").onchange = (ev) => { lista.forEach((c) => c.id_chamado && (ev.target.checked ? marcados.add(c.id_chamado) : marcados.delete(c.id_chamado))); desenhar(); $("#ajSel").textContent = marcados.size; };
    };
    ["ajBusca", "ajLocal", "ajEstado", "ajPrio", "ajPrazo", "ajOrd"].forEach((id) => $("#" + id) && $("#" + id).addEventListener("input", desenhar));
    desenhar();

    $("#ajAplicar").onclick = async () => {
      const motivo = $("#ajMotivo").value.trim(), novo = $("#ajNovo").value;
      if (!marcados.size) { alert("Marque pelo menos um chamado."); return; }
      if (motivo.length < 5) { alert("Escreva o motivo do ajuste."); return; }
      if (!confirm(`Alterar ${marcados.size} chamado(s) de "Sem SLA" para "${novo === "Cumprido" ? "SLA Cumprido" : "Não cumprido"}"?`)) return;
      $("#ajAplicar").disabled = true; $("#ajStatus").innerHTML = '<div class="aviso info">Gravando…</div>';
      try {
        const por = S.usuario ? usuarioCurto(S.usuario.email) : "";
        const linhas = chamados.filter((c) => marcados.has(c.id_chamado)).map((c) => ({ ano: m.ano, mes: m.mes, id_chamado: String(c.id_chamado), local: c.local, edificio: c.edificio, tipo: c.tipo, sla_original: "Sem SLA", sla_novo: novo, motivo, ajustado_por: por }));
        await DB.salvarAjustes(linhas);
        chamados.forEach((c) => { if (marcados.has(c.id_chamado) && c.sla === "Sem SLA") c.sla = novo; });
        await regravarMes(m, chamados);
        await trocarAba("ajustes");
        $("#ajStatus").innerHTML = `<div class="aviso ok">✔ ${fmt(linhas.length)} chamado(s) ajustado(s).</div>`;
      } catch (e) { console.error(e); $("#ajStatus").innerHTML = `<div class="aviso erro">Erro: ${esc(e.message)}</div>`; $("#ajAplicar").disabled = false; }
    };

    tabela($("#ajHist"), { colunas: [
      { t: "Id", k: "id_chamado" }, { t: "Local", k: "local" }, { t: "Edifício", k: "edificio" },
      { t: "De → Para", k: "sla_novo", fmt: (a) => `${esc(a.sla_original)} → <span class="selo ${a.sla_novo === "Cumprido" ? "bom" : "ruim"}">${esc(a.sla_novo)}</span>` },
      { t: "Motivo", k: "motivo" }, { t: "Por", k: "ajustado_por" },
      { t: "Quando", k: "ajustado_em", fmt: (a) => new Date(a.ajustado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) },
      { t: "", k: "x", fmt: (a) => `<button class="perigo" data-desfaz="${a.id}">Desfazer</button>` }], linhas: ajustes });
    $("#ajHist").querySelectorAll("[data-desfaz]").forEach((b) => b.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const a = ajustes.find((x) => String(x.id) === b.dataset.desfaz);
      if (!confirm(`Desfazer o ajuste do chamado ${a.id_chamado} (volta para "${a.sla_original}")?`)) return;
      try {
        await DB.excluirAjustes([a.id]);
        chamados.forEach((c) => { if (String(c.id_chamado) === String(a.id_chamado) && c.sla === a.sla_novo) c.sla = a.sla_original; });
        await regravarMes(m, chamados);
        trocarAba("ajustes");
      } catch (e) { alert("Erro: " + e.message); }
    }));
    if ($("#ajLimpar")) $("#ajLimpar").onclick = async () => {
      if (!confirm(`Desfazer TODOS os ${ajustes.length} ajustes de SLA de ${nomeMes(m.ano, m.mes)}? Os chamados voltam para "Sem SLA". Não dá para desfazer.`)) return;
      try {
        const mapa = {}; ajustes.forEach((a) => (mapa[String(a.id_chamado)] = a));
        chamados.forEach((c) => { const a = mapa[String(c.id_chamado)]; if (a && c.sla === a.sla_novo) c.sla = a.sla_original; });
        await DB.excluirAjustes(ajustes.map((a) => a.id));
        await regravarMes(m, chamados);
        trocarAba("ajustes");
      } catch (e) { alert("Erro: " + e.message); }
    };
    $("#ajCsv").onclick = () => baixarCSV(`ajustes_sla_${m.ano}-${String(m.mes).padStart(2, "0")}.csv`, ["Id chamado", "Local", "Edifício", "Tipo", "SLA original", "SLA ajustado", "Motivo", "Ajustado por", "Quando"],
      ajustes.map((a) => [a.id_chamado, a.local, a.edificio, a.tipo, a.sla_original, a.sla_novo, a.motivo, a.ajustado_por, new Date(a.ajustado_em).toLocaleString("pt-BR")]));
  }

  /* =================== IMPORTAR =================== */
  async function lerArquivo(file) {
    if (!window.XLSX) throw new Error("A biblioteca de leitura de planilhas não carregou. Verifique a internet e recarregue a página.");
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellFormula: true, cellDates: false });
    const abas = {};
    wb.SheetNames.forEach((n) => {
      const ws = wb.Sheets[n];
      let grid = [], formulas = 0;
      if (ws["!ref"]) {
        const rg = XLSX.utils.decode_range(ws["!ref"]); rg.s.r = 0; rg.s.c = 0;
        grid = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true, range: rg });
        formulas = Object.keys(ws).filter((k) => k[0] !== "!" && ws[k] && ws[k].f).length;
      }
      abas[n] = { grid, formulas };
    });
    return abas;
  }

  async function rImportar() {
    const envios = await DB.listarEnvios().catch(() => []);
    const hoje = new Date();
    const optMes = MESES.map((n, i) => `<option value="${i + 1}">${n}</option>`).join("");
    const slot = (id, titulo, desc) => `
      <label class="slot" id="slot_${id}"><input type="file" accept=".xlsx,.xlsm,.xls,.csv" class="oculto" data-slot="${id}" />
        <div class="slot-tit">${titulo}</div><div class="mudo slot-desc">${desc}</div>
        <div class="slot-status mudo">Clique ou arraste o arquivo</div></label>`;
    conteudo.innerHTML = `<div class="cabecalho-pag"><h2>Importar planilha</h2></div>
      <div class="cartao">
        <div class="modos">
          <button class="modo ativa" data-modo="cheia">📘 Planilha cheia</button>
          <button class="modo" data-modo="partes">🧩 Planilha a planilha (separadas)</button>
        </div>
        <div id="modoCheia">
          <label class="soltar" id="soltar"><input type="file" id="arq" accept=".xlsx,.xlsm,.xls" class="oculto" />
            <div class="grande">📄 Clique aqui ou arraste a planilha</div>
            <div class="mudo">Aceita a <b>planilha original</b> exportada do sistema de chamados ("Chamados criados no intervalo selecionado")
            <br>ou o <b>Relatório de Chamados completo</b> (abas MANUTENÇÂO &lt;MÊS&gt;, DADOS, DADOS SLA NOT, DADOS - TIPO DE SERVIÇO e PROD. MANUTENÇÃO).</div>
          </label>
        </div>
        <div id="modoPartes" class="oculto">
          <div class="filtros"><b>Mês de referência:</b>
            <select id="ptMes">${optMes}</select>
            <input type="number" id="ptAno" min="2000" max="2100" style="width:110px" />
            <span class="mudo">Envie só as planilhas que quiser — o que já estiver gravado no mês é aproveitado.</span></div>
          <div class="slots">
            ${slot("dados", "DADOS", "Tipo · Edifício · Estado · Resolução")}
            ${slot("sla", "DADOS SLA NOT", "SLA Cumprido · Tipo · Edifício · Estado · Resolução")}
            ${slot("tipo", "DADOS - TIPO DE SERVIÇO", "Tipo · Edifício · Estado · Resolução")}
            ${slot("prod", "PROD. MANUTENÇÃO", "Coluna “Fechado por” (ou a aba de produtividade já pronta)")}
          </div>
          <div style="margin-top:12px;display:flex;gap:10px"><button class="primario" id="ptAnalisar" disabled>Conferir antes de gravar</button><button id="ptLimpar">Limpar</button></div>
        </div>
        <div id="previa"></div>
      </div>
      <div class="grade g2" style="margin-top:18px">
        <div class="cartao"><h3>Meses gravados</h3><div class="sub">"Dados" = calculado chamado a chamado · "Resumo" = totais lidos da aba do mês</div><div id="tabMeses"></div></div>
        <div class="cartao"><div class="cabecalho-pag" style="margin:0 0 4px"><h3 style="margin-right:auto">Últimos envios</h3>${envios.length > 1 ? '<button class="perigo" id="limparEnvios">🗑 Limpar anteriores (manter o último)</button>' : ""}</div><div class="sub">${DB.modo === "online" ? "A planilha original fica guardada e pode ser baixada" : "No modo local o arquivo original não é guardado"}. Limpar o histórico não altera os dados dos meses gravados.</div><div id="tabEnvios"></div></div>
      </div>`;

    // troca de modo
    document.querySelectorAll(".modo").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(".modo").forEach((x) => x.classList.toggle("ativa", x === b));
      $("#modoCheia").classList.toggle("oculto", b.dataset.modo !== "cheia");
      $("#modoPartes").classList.toggle("oculto", b.dataset.modo !== "partes");
      $("#previa").innerHTML = "";
    }));
    const soltavel = (zona, aoReceber) => {
      ["dragover", "dragenter"].forEach((ev) => zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.add("sobre"); }));
      ["dragleave", "drop"].forEach((ev) => zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.remove("sobre"); }));
      zona.addEventListener("drop", (e) => e.dataTransfer.files[0] && aoReceber(e.dataTransfer.files[0]));
    };
    // planilha cheia
    const inp = $("#arq");
    inp.onchange = () => inp.files[0] && previaCheia(inp.files[0]);
    soltavel($("#soltar"), previaCheia);

    // planilha a planilha
    const ult = S.sel || { ano: hoje.getFullYear(), mes: hoje.getMonth() + 1 };
    $("#ptMes").value = hoje.getMonth() + 1; $("#ptAno").value = hoje.getFullYear();
    if (S.sel && chave(S.sel.ano, S.sel.mes) > chave(hoje.getFullYear(), hoje.getMonth() + 1)) { $("#ptMes").value = ult.mes; $("#ptAno").value = ult.ano; }
    const arquivos = {};
    const receber = async (id, file) => {
      const st = $(`#slot_${id} .slot-status`);
      st.textContent = "Lendo…";
      try {
        arquivos[id] = { file, abas: await lerArquivo(file) };
        st.innerHTML = `✔ <b>${esc(file.name)}</b>`;
        $(`#slot_${id}`).classList.add("ok");
      } catch (e) { st.innerHTML = `<span class="desce">Erro: ${esc(e.message)}</span>`; delete arquivos[id]; }
      $("#ptAnalisar").disabled = !Object.keys(arquivos).length;
    };
    document.querySelectorAll("[data-slot]").forEach((i) => {
      i.onchange = () => i.files[0] && receber(i.dataset.slot, i.files[0]);
      soltavel(i.closest(".slot"), (f) => receber(i.dataset.slot, f));
    });
    $("#ptLimpar").onclick = () => trocarAba("importar");
    $("#ptAnalisar").onclick = () => previaPartes(arquivos);

    const ms = [...S.meses].sort((a, b) => chave(b.ano, b.mes) - chave(a.ano, a.mes));
    tabela($("#tabMeses"), { colunas: [
      { t: "Mês", k: "k", valor: (m) => chave(m.ano, m.mes), fmt: (m) => `<b>${nomeMes(m.ano, m.mes)}</b>` },
      { t: "Origem", k: "origem", fmt: (m) => `<span class="selo ${m.origem === "dados" ? "info" : "neutro"}">${m.origem === "dados" ? "Dados" : "Resumo"}</span>` },
      { t: "Abertos", k: "abertos", num: 1, fmt: (m) => fmt(m.abertos) },
      { t: "Atualizado", k: "atualizado_em", fmt: (m) => (m.atualizado_em ? new Date(m.atualizado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "") },
      { t: "", k: "x", fmt: (m) => `<button class="perigo" data-excluir="${m.ano}-${m.mes}">Excluir</button>` }], linhas: ms });
    $("#tabMeses").querySelectorAll("[data-excluir]").forEach((b) => b.addEventListener("click", async (e) => {
      e.stopPropagation();
      const [a, m] = b.dataset.excluir.split("-").map(Number);
      if (!confirm(`Excluir todos os dados de ${nomeMes(a, m)} (totais, locais, chamados e produtividade)? Não dá para desfazer.`)) return;
      await DB.excluirMes(a, m); await carregar(); trocarAba("importar");
    }));
    tabela($("#tabEnvios"), { colunas: [
      { t: "Quando", k: "enviado_em", fmt: (e) => new Date(e.enviado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) },
      { t: "Arquivo", k: "arquivo", fmt: (e) => (e.caminho ? `<a href="#" data-baixar="${esc(e.caminho)}">${esc(e.arquivo)}</a>` : esc(e.arquivo)) },
      { t: "Conteúdo", k: "resumo", fmt: (e) => `<span class="mudo">${esc(e.resumo || "")}</span>` },
      { t: "Por", k: "enviado_por" },
      { t: "", k: "x", fmt: (e) => `<button class="perigo" data-exenv="${e.id}" title="Excluir este envio do histórico">Excluir</button>` }], linhas: envios });
    const excluirEnvios = async (lista, pergunta) => {
      if (!lista.length || !confirm(pergunta)) return;
      try { await DB.excluirEnvios(lista); trocarAba("importar"); } catch (err) { alert("Não foi possível excluir: " + err.message); }
    };
    $("#tabEnvios").querySelectorAll("[data-exenv]").forEach((b) => b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const e = envios.find((x) => String(x.id) === b.dataset.exenv);
      excluirEnvios([e], `Excluir do histórico o envio de ${new Date(e.enviado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} (${e.arquivo})? A planilha guardada também será apagada. Os dados dos meses não mudam. Não dá para desfazer.`);
    }));
    if ($("#limparEnvios")) $("#limparEnvios").onclick = () => {
      const antigos = envios.slice(1);
      excluirEnvios(antigos, `Excluir ${antigos.length} envio(s) anteriores do histórico, mantendo só o mais recente? As planilhas guardadas desses envios também serão apagadas. Os dados dos meses não mudam. Não dá para desfazer.`);
    };
    $("#tabEnvios").querySelectorAll("[data-baixar]").forEach((a) => a.addEventListener("click", async (e) => {
      e.preventDefault();
      try { window.open(await DB.linkArquivo(a.dataset.baixar), "_blank"); } catch (err) { alert("Não foi possível baixar: " + err.message); }
    }));
  }

  /* ---------- prévia: planilha cheia ---------- */
  async function previaCheia(file) {
    const box = $("#previa");
    box.innerHTML = `<div class="aviso info">Lendo <b>${esc(file.name)}</b>…</div>`;
    let abas;
    try { abas = await lerArquivo(file); }
    catch (e) { console.error(e); box.innerHTML = `<div class="aviso erro">Não consegui ler a planilha: ${esc(e.message)}</div>`; return; }
    const analisar = async (ano, mes) => Parser.analisarArquivo(abas, { arquivo: file.name, ano, mes });
    let r;
    try { r = await analisar(); } catch (e) { console.error(e); box.innerHTML = `<div class="aviso erro">Não consegui ler a planilha: ${esc(e.message)}</div>`; return; }
    if (!r.meses.length && !r.producao.length) { box.innerHTML = `<div class="aviso erro">Não encontrei nenhuma aba reconhecida nesta planilha.</div>`; return; }
    mostrarPrevia(r, [file], analisar);
  }

  /* ---------- prévia: planilha a planilha ---------- */
  async function previaPartes(arquivos) {
    const box = $("#previa");
    box.innerHTML = `<div class="aviso info">Conferindo…</div>`;
    const analisar = async (ano, mes) => {
      ano = ano || +$("#ptAno").value; mes = mes || +$("#ptMes").value;
      $("#ptAno").value = ano; $("#ptMes").value = mes;
      const existentes = await DB.obterChamados(ano, mes).catch(() => []);
      const r = Parser.analisarPartes(arquivos, { ano, mes, existentes });
      r.arquivo = Object.values(arquivos).map((a) => a.file.name).join(" + ");
      return r;
    };
    try {
      const r = await analisar();
      Object.entries(r.info).forEach(([id, inf]) => {
        $(`#slot_${id} .slot-status`).innerHTML = inf.erro ? `<span class="desce">⚠ ${esc(inf.erro)}</span>` : `✔ ${esc(inf.texto)} <span class="mudo">(aba ${esc(inf.aba)})</span>`;
      });
      if (!r.meses.length && !r.producao.length) { box.innerHTML = `<div class="aviso erro">Nada para gravar — confira os arquivos enviados.</div>`; return; }
      mostrarPrevia(r, Object.values(arquivos).map((a) => a.file), analisar);
    } catch (e) { console.error(e); box.innerHTML = `<div class="aviso erro">Erro ao conferir: ${esc(e.message)}</div>`; }
  }

  /* ---------- tabela de conferência (comum aos dois modos) ---------- */
  function mostrarPrevia(r, arquivos, reanalisar) {
    const box = $("#previa");
    const existe = (a, m) => S.meses.find((x) => x.ano === a && x.mes === m);
    const prodExiste = (a, m) => S.producao.some((p) => p.ano === a && p.mes === m);
    const mesUnico = r.tipo !== "relatorio";
    const optMes = MESES.map((n, i) => `<option value="${i + 1}" ${i + 1 === r.mes ? "selected" : ""}>${n}</option>`).join("");
    const estados = r.estados && Object.keys(r.estados).length ? Object.entries(r.estados).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)}: <b>${fmt(v)}</b>`).join(" · ") : "";
    const excl = (r.producao || []).flatMap((p) => Object.entries(p.excluidos || {}));
    const tituloTipo = { exportacao: "Planilha original do sistema de chamados", relatorio: "Relatório de Chamados completo", partes: "Planilhas separadas" }[r.tipo] || "";
    box.innerHTML = `
      <h3 style="margin-top:20px">Conferência antes de gravar <span class="selo info">${tituloTipo}</span></h3>
      <div class="filtros" style="margin-top:10px">
        ${mesUnico
          ? `<b>Mês de referência:</b> <select id="pvMes">${optMes}</select> <input type="number" id="pvAno" value="${r.ano}" min="2000" max="2100" style="width:110px" />
             <span class="mudo">${r.sugestao ? "(sugerido pela data de reporte — corrija se precisar)" : ""}</span>`
          : `<label><b>Ano de referência das abas mensais:</b> <input type="number" id="pvAno" value="${r.ano}" min="2000" max="2100" style="width:110px" /></label>
             <span class="mudo">(lido do nome do arquivo — corrija se precisar)</span>`}
      </div>
      ${r.avisos.map((a) => `<div class="aviso alerta">⚠ ${esc(a)}</div>`).join("")}
      ${estados ? `<div class="aviso info">Situação dos chamados — ${estados}.<br><span class="mudo">ATENDIDO = Fechado · PENDENTE = Em resolução · ABERTO = Atendido + Pendente · Pausado fica fora do ABERTO · "A aguardar aprovação" é eliminado de todos os relatórios.</span></div>` : ""}
      ${(r.excluidos || []).length ? `<div class="elim-escolha">
          <div class="elim-topo"><div><b>${fmt(r.excluidos.length)} chamado(s) seriam eliminados</b> pelos filtros (js/regras.js). <b>Marcado = remover</b> · desmarque o que você quer <b>manter</b> no relatório.</div>
            <div class="elim-acoes"><button type="button" id="elxTodos">Remover todos</button><button type="button" id="elxNenhum">Manter todos</button><a href="#" id="csvExcl">⬇ Baixar lista (Excel/CSV)</a></div></div>
          ${Object.entries(r.excluidos.reduce((a, l, i) => { (a[l._motivo] = a[l._motivo] || []).push(i); return a; }, {})).sort((a, b) => b[1].length - a[1].length).map(([mot, idxs], g) => `
            <details class="elim-grupo"><summary><input type="checkbox" class="elx-mot" data-g="${g}" checked /> <span>${esc(mot)}</span> <b>${fmt(idxs.length)}</b> <span class="mudo elx-cont" data-g="${g}"></span></summary>
              <div class="tabela-wrap" style="max-height:300px"><table><thead><tr><th style="width:36px">Remover</th><th>Id</th><th>Local</th><th>Tipo de serviço</th><th>Situação</th><th>SLA</th><th>Fechado por</th><th>Descrição do estado</th></tr></thead><tbody>
              ${idxs.map((i) => { const l = r.excluidos[i]; return `<tr><td><input type="checkbox" class="elx" data-i="${i}" data-g="${g}" ${r._manter && r._manter.has(i) ? "" : "checked"} /></td><td>${esc(l.id || "—")}</td><td>${esc(l.local || Parser.localDoEdificio(l.edificio))}</td><td>${esc(l._servico || l.servico || "")}</td><td>${esc(l.estado)}</td><td>${esc(l.sla || "")}</td><td>${esc(l.fechado_por || "")}</td><td class="desc-estado" title="${esc(l.descricao || "")}">${esc(l.descricao || "")}</td></tr>`; }).join("")}
              </tbody></table></div></details>`).join("")}
          <div id="elxResumo" class="elx-resumo"></div>
        </div>` : ""}
      ${r.meses.length ? `<div class="tabela-wrap" style="max-height:none"><table><thead><tr><th></th><th>Mês</th><th>Origem</th><th class="num">Abertos</th><th class="num">Atendidos</th><th class="num">Pendentes</th><th class="num">% SLA</th><th>Situação</th></tr></thead><tbody>
      ${r.meses.map((m, i) => {
        const ex = existe(m.ano, m.mes), atual = m.origem === "dados";
        const marcado = atual || !ex || (ex && ex.origem !== "dados");
        const confer = atual && m.conferencia ? (m.conferencia.diferencas.length ? `<span class="selo ruim">${m.conferencia.diferencas.length} diferença(s) com a aba ${esc(m.aba)}</span>` : `<span class="selo bom">✔ confere com a aba ${esc(m.aba)}</span>`) : "";
        return `<tr><td><input type="checkbox" data-m="${i}" ${marcado ? "checked" : ""} /></td>
          <td><b>${nomeMes(m.ano, m.mes)}</b></td>
          <td>${atual ? `<span class="selo info">Dados · ${fmt(m.chamados.length)} chamados</span>` : `<span class="selo neutro">Resumo (${esc(m.aba)})</span>`}</td>
          <td class="num">${fmt(m.totais.abertos)}</td><td class="num">${fmt(m.totais.atendidos)}</td><td class="num">${fmt(m.totais.pendentes)}</td><td class="num">${fmtPct(pctSla(m.totais))}</td>
          <td>${ex ? `<span class="selo ${ex.origem === "dados" && !atual ? "neutro" : "info"}">já existe — ${marcado ? "será substituído" : "manter o atual"}</span>` : '<span class="selo bom">novo</span>'} ${confer}</td></tr>`;
      }).join("")}
      </tbody></table></div>` : ""}
      ${r.meses.filter((m) => m.conferencia && m.conferencia.diferencas.length).map((m) => `<details style="margin-top:8px"><summary>Ver diferenças de ${nomeMes(m.ano, m.mes)}</summary><div class="tabela-wrap"><table><thead><tr><th>Local</th><th>Campo</th><th class="num">Planilha</th><th class="num">Sistema</th></tr></thead><tbody>${m.conferencia.diferencas.map((d) => `<tr><td>${esc(d.local)}</td><td>${esc(d.campo)}</td><td class="num">${fmt(d.planilha)}</td><td class="num">${fmt(d.sistema)}</td></tr>`).join("")}</tbody></table></div></details>`).join("")}
      ${r.producao.length ? `<h3 style="margin-top:18px">Produtividade (PROD. MANUTENÇÃO)</h3>
        ${r.producao.length === 1 ? `<div class="tabela-wrap" style="max-height:320px;margin-top:8px"><table><thead><tr><th><input type="checkbox" data-p="0" checked /></th><th>Colaborador — ${curtoMes(r.producao[0].ano, r.producao[0].mes)}</th><th class="num">Chamados fechados</th></tr></thead><tbody>
            ${r.producao[0].itens.map((i) => `<tr><td></td><td>${esc(i.colaborador)}</td><td class="num">${fmt(i.quantidade)}</td></tr>`).join("") || '<tr><td></td><td colspan="2" class="mudo">Nenhum colaborador.</td></tr>'}
            </tbody></table></div>${prodExiste(r.producao[0].ano, r.producao[0].mes) ? '<div class="mudo">Já existe produtividade neste mês — será substituída (desmarque para manter).</div>' : ""}`
          : `<div class="filtros" style="margin-top:8px">${r.producao.map((p, i) => `<label style="border:1px solid var(--borda);border-radius:8px;padding:6px 10px"><input type="checkbox" data-p="${i}" ${prodExiste(p.ano, p.mes) ? "" : "checked"} /> ${curtoMes(p.ano, p.mes)} <span class="mudo">(${p.itens.length})</span>${prodExiste(p.ano, p.mes) ? ' <span class="selo neutro">já existe</span>' : ""}</label>`).join("")}</div>
             <div class="mudo">Meses já gravados ficam desmarcados; marque para atualizar.</div>`}
        ${excl.length ? `<div class="mudo" style="margin-top:6px">Não contados na produtividade: ${excl.map(([n, q]) => `${esc(n)} (${fmt(q)})`).join(", ")}.</div>` : ""}` : ""}
      <div style="margin-top:18px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <button class="primario" id="btnGravar">✔ Gravar no sistema</button><button id="btnCancelar">Cancelar</button>
        <span id="statusGravar" class="mudo"></span></div>
      <div class="progresso oculto" id="barra"><div></div></div>`;
    const refazer = async () => {
      const ano = +$("#pvAno").value || r.ano, mes = $("#pvMes") ? +$("#pvMes").value : null;
      if (r.tipo === "relatorio") { r.ano = ano; r.meses.forEach((m) => (m.ano = ano)); return mostrarPrevia(r, arquivos, reanalisar); }
      mostrarPrevia(await reanalisar(ano, mes), arquivos, reanalisar);
    };
    if ((r.excluidos || []).length) {
      r._manter = r._manter || new Set();
      const atualizarElx = () => {
        document.querySelectorAll(".elx-mot").forEach((mc) => {
          const cbs = [...document.querySelectorAll(`.elx[data-g="${mc.dataset.g}"]`)];
          const rem = cbs.filter((c) => c.checked).length;
          mc.checked = rem === cbs.length; mc.indeterminate = rem > 0 && rem < cbs.length;
          document.querySelector(`.elx-cont[data-g="${mc.dataset.g}"]`).textContent = rem === cbs.length ? "" : `(${cbs.length - rem} mantido${cbs.length - rem > 1 ? "s" : ""})`;
        });
        const n = r._manter.size, dados = r.meses.find((m) => m.origem === "dados");
        if (!n || !dados) { $("#elxResumo").innerHTML = `Serão removidos <b>${fmt(r.excluidos.length)}</b> chamados.`; return; }
        const extra = [...r._manter].map((i) => Parser.chamadoDeEliminado(Parser.eliminadoParaGravar(r.excluidos[i])));
        const t = Parser.calcular([...dados.chamados, ...extra]).totais;
        $("#elxResumo").innerHTML = `Serão removidos <b>${fmt(r.excluidos.length - n)}</b> e <b>mantidos ${fmt(n)}</b> chamados. Com os mantidos, ${nomeMes(dados.ano, dados.mes)} fica: abertos <b>${fmt(t.abertos)}</b> · atendidos <b>${fmt(t.atendidos)}</b> · pendentes <b>${fmt(t.pendentes)}</b> · % atendimento <b>${fmtPct(pctAtend(t), 2)}</b> · % SLA <b>${fmtPct(pctSla(t), 2)}</b>.`;
      };
      document.querySelectorAll(".elx").forEach((c) => (c.onchange = () => { c.checked ? r._manter.delete(+c.dataset.i) : r._manter.add(+c.dataset.i); atualizarElx(); }));
      document.querySelectorAll(".elx-mot").forEach((mc) => {
        mc.onclick = (ev) => ev.stopPropagation();
        mc.onchange = () => { document.querySelectorAll(`.elx[data-g="${mc.dataset.g}"]`).forEach((c) => { c.checked = mc.checked; mc.checked ? r._manter.delete(+c.dataset.i) : r._manter.add(+c.dataset.i); }); atualizarElx(); };
      });
      $("#elxTodos").onclick = () => { r._manter.clear(); document.querySelectorAll(".elx").forEach((c) => (c.checked = true)); atualizarElx(); };
      $("#elxNenhum").onclick = () => { document.querySelectorAll(".elx").forEach((c) => { c.checked = false; r._manter.add(+c.dataset.i); }); atualizarElx(); };
      atualizarElx();
    }
    if ($("#csvExcl")) $("#csvExcl").onclick = (e) => { e.preventDefault(); baixarCSV(`chamados_eliminados_${r.ano}-${String(r.mes || "").padStart(2, "0")}.csv`, ["Id chamado", "Motivo", "Tipo", "Edifício", "Estado", "Fechado por", "Descrição do estado"], r.excluidos.map((l) => [l.id || "", l._motivo, l.tipo, l.edificio, l.estado, l.fechado_por || "", l.descricao || ""])); };
    $("#pvAno").onchange = refazer;
    if ($("#pvMes")) $("#pvMes").onchange = refazer;
    $("#btnCancelar").onclick = () => trocarAba("importar");
    $("#btnGravar").onclick = () => gravar(arquivos, r);
  }

  async function gravar(arquivos, r) {
    const selM = [...document.querySelectorAll("[data-m]:checked")].map((c) => r.meses[+c.dataset.m]);
    const selP = [...document.querySelectorAll("[data-p]:checked")].map((c) => r.producao[+c.dataset.p]);
    if (!selM.length && !selP.length) { alert("Marque pelo menos um item para gravar."); return; }
    const btn = $("#btnGravar"), st = $("#statusGravar"), barra = $("#barra");
    btn.disabled = true; barra.classList.remove("oculto");
    const total = selM.length + selP.length + arquivos.length + 1; let feito = 0;
    const passo = (txt) => { feito++; st.textContent = txt; barra.firstElementChild.style.width = Math.round((feito / total) * 100) + "%"; };
    const usuario = S.usuario ? usuarioCurto(S.usuario.email) : "";
    const nomeArq = arquivos.map((f) => f.name).join(" + ");
    try {
      const caminhos = [];
      for (const f of arquivos) {
        try { const c = await DB.guardarArquivo(f); if (c) caminhos.push(c); } catch (e) { console.warn("Arquivo original não guardado:", e); }
        passo("Arquivo recebido…");
      }
      let reaplicados = 0, reincluidos = 0, mantidos = 0;
      for (const m of selM) {
        // chamados que você desmarcou na conferência: ficam no relatório (registrados como inclusão)
        if (m.origem === "dados" && m.chamados && r._manter && r._manter.size) {
          const por = S.usuario ? usuarioCurto(S.usuario.email) : "";
          for (const i of r._manter) {
            const e = Parser.eliminadoParaGravar(r.excluidos[i]);
            if (e.id_chamado && m.chamados.some((c) => String(c.id_chamado) === String(e.id_chamado))) continue;
            m.chamados.push({ ...Parser.chamadoDeEliminado(e), linha: m.chamados.length + 1 });
            mantidos++;
            if (e.id_chamado && S.adm) await DB.salvarInclusao({ ano: m.ano, mes: m.mes, id_chamado: String(e.id_chamado), motivo: "Mantido na importação (desmarcado da eliminação)", escopo: ESCOPOS.map(([k]) => k).join(","), incluido_por: por }).catch((err) => console.warn(err));
            if (Parser.situacao(e.estado) === "atendido" && e.fechado_por) {
              const p = selP.find((x) => x.ano === m.ano && x.mes === m.mes);
              if (p) { const nome = Parser.nomeColaborador(e.fechado_por); const it = p.itens.find((x) => x.colaborador === nome); if (it) it.quantidade++; else p.itens.push({ colaborador: nome, quantidade: 1, obs: "", ordem: p.itens.length }); }
            }
          }
          if (mantidos) { const calc = Parser.calcular(m.chamados); m.totais = calc.totais; m.grupos = calc.grupos; }
        }
        if (m.origem === "dados" && m.chamados && S.adm) {
          const elim = (r.excluidos || []).map(Parser.eliminadoParaGravar);
          const incl = await DB.listarInclusoes(m.ano, m.mes).catch(() => []);
          if (incl.length) {
            const mapa = {}; incl.forEach((i) => (mapa[String(i.id_chamado)] = i));
            elim.forEach((e) => {
              const i = e.id_chamado && mapa[String(e.id_chamado)];
              if (!i || m.chamados.some((c) => String(c.id_chamado) === String(e.id_chamado))) return;
              m.chamados.push({ ...Parser.chamadoDeEliminado(e), escopo: escopoTodos(i.escopo) ? null : i.escopo, linha: m.chamados.length + 1 });
              reincluidos++;
              if (String(i.escopo || "").includes("producao") && Parser.situacao(e.estado) === "atendido" && e.fechado_por) {
                const p = selP.find((x) => x.ano === m.ano && x.mes === m.mes);
                if (p) { const nome = Parser.nomeColaborador(e.fechado_por); const it = p.itens.find((x) => x.colaborador === nome); if (it) it.quantidade++; else p.itens.push({ colaborador: nome, quantidade: 1, obs: "", ordem: p.itens.length }); }
              }
            });
            if (reincluidos) { const calc = Parser.calcular(m.chamados); m.totais = calc.totais; m.grupos = calc.grupos; }
          }
          try { await DB.salvarEliminados(m.ano, m.mes, elim); } catch (e) { console.warn("Lista de eliminados não gravada (rode o sql/inclusoes.sql):", e); }
        }
        if (m.origem === "dados" && m.chamados && m.chamados.length && S.adm) {
          const aj = await DB.listarAjustes(m.ano, m.mes).catch(() => []);
          if (aj.length) {
            const n = aplicarAjustes(m.chamados, aj);
            if (n) { const calc = Parser.calcular(m.chamados); m.totais = calc.totais; m.grupos = calc.grupos; reaplicados += n; }
          }
        }
        if (m.origem === "dados" && m.chamados && m.chamados.some((c) => c.fechado_por)) {
          const p = selP.find((x) => x.ano === m.ano && x.mes === m.mes);
          if (p) p.itens = Parser.producaoDeChamados(m.chamados, m.ano, m.mes).itens;
        }
        await DB.salvarMes(m, { arquivo: nomeArq, usuario }); passo(`Gravado ${nomeMes(m.ano, m.mes)}…`);
      }
      for (const p of selP) { await DB.salvarProducao(p); passo(`Produtividade ${curtoMes(p.ano, p.mes)}…`); }
      const resumo = [
        selM.filter((m) => m.origem === "dados").map((m) => `${curtoMes(m.ano, m.mes)} (dados)`).join(", "),
        selM.filter((m) => m.origem !== "dados").length ? `${selM.filter((m) => m.origem !== "dados").length} mês(es) de resumo` : "",
        selP.length ? `Produtividade: ${selP.length > 3 ? selP.length + " meses" : selP.map((p) => curtoMes(p.ano, p.mes)).join(", ")}` : "",
      ].filter(Boolean).join(" · ");
      await DB.registrarEnvio({ arquivo: nomeArq, caminho: caminhos[0] || null, resumo, enviado_por: usuario });
      passo("Concluído!");
      const atual = selM.find((m) => m.origem === "dados") || selM[selM.length - 1];
      await carregar();
      if (atual) { S.sel = S.meses.find((x) => x.ano === atual.ano && x.mes === atual.mes) || S.sel; if (S.sel) $("#selMes").value = `${S.sel.ano}-${S.sel.mes}`; }
      await trocarAba("importar");
      $("#previa").innerHTML = (window.__avisoColunas ? `<div class="aviso alerta">⚠ O banco ainda não tem as colunas: ${esc(window.__avisoColunas.join(", "))}. Os dados foram gravados sem elas. Rode o <b>sql/prazos.sql</b> no Supabase e importe a planilha de novo para ver datas e tempos.</div>` : "") + `<div class="aviso ok">✔ Gravado: ${esc(resumo)}.${reaplicados ? ` Ajustes de SLA reaplicados: ${fmt(reaplicados)}.` : ""}${reincluidos ? ` Chamados incluídos manualmente reaplicados: ${fmt(reincluidos)}.` : ""}${mantidos ? ` Chamados mantidos (não removidos): ${fmt(mantidos)}.` : ""} <a href="#" id="verPainel">Ver o painel</a></div>`;
      $("#verPainel").onclick = (e) => { e.preventDefault(); trocarAba(selM.length ? "painel" : "producao"); };
    } catch (e) {
      console.error(e);
      st.innerHTML = `<span class="desce">Erro ao gravar: ${esc(e.message)}</span>`;
      btn.disabled = false;
    }
  }

  /* =================== INÍCIO =================== */
  // login só com o usuário: "marcelo.melo" -> "marcelo.melo@<DOMINIO_LOGIN>"
  function emailDoUsuario(u) {
    u = String(u || "").trim().toLowerCase();
    if (u.includes("@")) return u;
    return u + "@" + String(C.DOMINIO_LOGIN || "redemobconsorcio.com.br").replace(/^@/, "");
  }
  function usuarioCurto(email) { return String(email || "").split("@")[0]; }

  async function iniciarApp() {
    $("#telaLogin").classList.add("oculto");
    $("#telaApp").classList.remove("oculto");
    $("#nomeUsuario").textContent = DB.modo === "online" && S.usuario ? "👤 " + usuarioCurto(S.usuario.email) : "";
    $("#btnSair").classList.toggle("oculto", DB.modo !== "online");
    $("#seloModo").classList.toggle("oculto", DB.modo === "online");
    const admCfg = (C.ADMS || []).map((x) => x.toLowerCase()).includes(usuarioCurto(S.usuario && S.usuario.email).toLowerCase());
    S.adm = DB.modo === "local" || admCfg || (await DB.ehAdm().catch(() => false));
    document.querySelectorAll(".so-adm").forEach((b) => b.classList.toggle("oculto", !S.adm));
    await carregar();
    trocarAba(S.meses.length || !S.adm ? "painel" : "importar");
  }

  async function iniciar() {
    document.title = C.NOME_SISTEMA || document.title;
    $("#tituloSistema").textContent = C.NOME_SISTEMA || "Relatório de Chamados";
    $("#loginTitulo").textContent = C.NOME_SISTEMA || "Relatório de Chamados";
    $("#subtituloSistema").textContent = C.SUBTITULO || "";
    S.usuario = await DB.sessao();
    if (S.usuario) return iniciarApp();
    $("#telaLogin").classList.remove("oculto");
  }

  $("#formLogin").addEventListener("submit", async (e) => {
    e.preventDefault();
    const erro = $("#loginErro"); erro.classList.add("oculto");
    try {
      await DB.entrar(emailDoUsuario($("#loginUsuario").value), $("#loginSenha").value);
      S.usuario = await DB.sessao();
      iniciarApp();
    } catch (err) {
      erro.textContent = /invalid/i.test(err.message) ? "Usuário ou senha incorretos." : err.message;
      erro.classList.remove("oculto");
    }
  });
  // mostrar / esconder a senha
  $("#olhoSenha").addEventListener("click", () => {
    const inp = $("#loginSenha"), ver = inp.type === "password";
    inp.type = ver ? "text" : "password";
    $("#olhoSenha .risco").style.display = ver ? "" : "none";
    $("#olhoSenha").setAttribute("aria-label", ver ? "Esconder senha" : "Mostrar senha");
    $("#olhoSenha").title = ver ? "Esconder senha" : "Mostrar senha";
    inp.focus();
  });

  $("#btnSair").onclick = async () => { await DB.sair(); location.reload(); };

  window.__app = { S, trocarAba, previaCheia, carregar };
  iniciar();
})();
