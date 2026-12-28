/* Informativo semanal da Gerência de Infraestrutura (padrão diretoria).
   - Lê os números da semana gravada no Relatório Semanal
   - Recebe fotos e textos das ações da semana (rascunho guardado neste navegador)
   - 3 modelos A4 para escolher; "Baixar PDF" usa a impressão do navegador (Salvar como PDF) */
(function () {
  "use strict";

  const MAX_FOTOS = 12;
  const PRINCIPAIS = ["Atendimento", "Eletrodoméstico", "Elétrica", "Equipamento", "Hidráulica", "Manutenção Civil", "Vandalismo"];
  const NAVY = "#14284b";
  const MODELOS = [
    { n: 1, nome: "Modelo 1 · Painel executivo", desc: "Folha deitada (paisagem): barra lateral com a taxa e os números, painel com gráficos e galeria de fotos." },
    { n: 2, nome: "Modelo 2 · Newsletter corporativa", desc: "Estilo revista: foto de capa, números em destaque, texto editorial, destaques em mosaico e linha do tempo da próxima semana." },
    { n: 3, nome: "Modelo 3 · Relatório de gestão", desc: "Formato formal de diretoria: seções numeradas, tabela de indicadores, ações e assinaturas." },
    { n: 4, nome: "Modelo 4 · Painel de desempenho ★", desc: "Sugestão do sistema: placar com semáforo de metas (atendimento, prazo, tempo e críticos), leitura da semana, fotos e plano de ação." },
  ];

  /* ---------------- utilidades ---------------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const br = (s) => esc(s).replace(/\n/g, "<br>");
  const fmt = (n) => (n == null || isNaN(n) ? "—" : Number(n).toLocaleString("pt-BR"));
  const pct = (a, b) => (b ? (a / b) * 100 : null);
  const fP = (v, d = 1) => (v == null || isNaN(v) ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }) + "%");
  const fPP = (v) => (v == null || isNaN(v) ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " p.p.");
  const dt = (iso) => { const [a, m, d] = String(iso || "").split("-"); return { a, m, d }; };
  function periodoCurto(w) {
    const i = dt(w.inicio), f = dt(w.fim);
    if (!i.a || !f.a) return "";
    if (i.a === f.a && i.m === f.m) return `${i.d} a ${f.d}/${f.m}/${f.a}`;
    if (i.a === f.a) return `${i.d}/${i.m} a ${f.d}/${f.m}/${f.a}`;
    return `${i.d}/${i.m}/${i.a} a ${f.d}/${f.m}/${f.a}`;
  }
  const periodoMini = (w) => { const i = dt(w.inicio), f = dt(w.fim); return i.m === f.m ? `${i.d} a ${f.d}/${f.m}` : `${i.d}/${i.m} a ${f.d}/${f.m}`; };
  const hoje = () => new Date().toLocaleDateString("pt-BR");
  const num = (v) => { const x = parseFloat(String(v || "").replace(/\./g, "").replace(",", ".")); return isNaN(x) ? null : x; };

  /* ---------------- rascunho (IndexedDB) ---------------- */
  const IDB = {
    db: null,
    abrir() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((ok, erro) => {
        const r = indexedDB.open("informativo-semanal", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("rascunhos");
        r.onsuccess = () => ok((this.db = r.result));
        r.onerror = () => erro(r.error);
      });
    },
    async ler(k) { const db = await this.abrir(); return new Promise((ok) => { const q = db.transaction("rascunhos").objectStore("rascunhos").get(k); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); }); },
    async gravar(k, v) { const db = await this.abrir(); return new Promise((ok, erro) => { const t = db.transaction("rascunhos", "readwrite"); t.objectStore("rascunhos").put(v, k); t.oncomplete = () => ok(); t.onerror = () => erro(t.error); }); },
  };

  function novoRascunho(w) {
    const pend = (w.total || 0) - (w.fechados || 0);
    return {
      modelo: 4, edicao: "", meta: "", responsavel: "", contato: "",
      resultado: `A equipe atendeu ${fmt(w.fechados)} dos ${fmt(w.total)} chamados da semana (${fP(pct(w.fechados, w.total))}). Ficaram ${fmt(pend)} pendentes: ${fmt(w.em_curso)} em curso e ${fmt(w.pausados)} pausados.`,
      destaque: "", atencao: "", equipe: "", usuario: "",
      compromisso: "Garantir infraestrutura de qualidade, segurança e eficiência, promovendo bem-estar e confiança para todos.",
      ind: { prazo: "", tempo: "", criticos: "", reinc: "" }, metas: { prazo: "", tempo: "", criticos: "", reinc: "" },
      acoes: [], pendencias: [], programacao: [],
    };
  }

  /* ---------------- fotos ---------------- */
  function reduzirFoto(file, max = 1400) {
    return new Promise((ok, erro) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); erro(new Error(`não consegui abrir a foto ${file.name}`)); };
      img.src = url;
    });
  }

  /* ---------------- dados calculados da semana ---------------- */
  function calcular(w, semanas) {
    const idx = semanas.findIndex((x) => x.id === w.id);
    const ant = idx >= 0 ? semanas[idx + 1] : null;
    const taxa = pct(w.fechados, w.total);
    const taxaAnt = ant ? pct(ant.fechados, ant.total) : null;
    const ultimas = (idx >= 0 ? semanas.slice(idx, idx + 4) : [w]).slice().reverse()
      .map((x) => ({ rot: periodoMini(x), abertos: x.total || 0, atendidos: x.fechados || 0, taxa: pct(x.fechados, x.total) }));
    // categorias: só serviços da Infraestrutura de Transportes; os 7 principais primeiro (maior → menor), os demais depois
    const nrm = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
    const FORA = ["GESTAO AMBIENTAL", "RELACIONAMENTO E INOVACAO", "PATRIMONIO", "SITPASS", "MANUTENCAO CORRETIVA"];
    const infra = w.servicos_infra || Object.fromEntries(Object.entries(w.por_servico || {}).filter(([t]) => !FORA.some((f) => nrm(t).includes(f))));
    const ehPrin = (t) => PRINCIPAIS.some((p) => nrm(p) === nrm(t));
    const cats = PRINCIPAIS.map((t) => ({ t, v: Object.entries(infra).filter(([k]) => nrm(k) === nrm(t)).reduce((a, [, v]) => a + v, 0) })).sort((a, b) => b.v - a.v);
    const catsOutros = Object.entries(infra).filter(([t]) => !ehPrin(t)).map(([t, v]) => ({ t, v })).sort((a, b) => b.v - a.v);
    const fora = Object.entries(w.servicos_fora || {}).reduce((a, [, v]) => a + v, 0);
    const locais = Object.entries(w.por_local || {}).map(([local, v]) => ({ local, ...v }))
      .sort((a, b) => (b.total || 0) - (a.total || 0)).slice(0, 5);
    const ini = new Date(w.inicio + "T00:00"), fim = new Date(w.fim + "T00:00");
    const dias = Math.max(1, Math.round((fim - ini) / 864e5) + 1);
    return {
      w, ant, taxa, taxaAnt, variacao: taxa != null && taxaAnt != null ? taxa - taxaAnt : null,
      pend: (w.total || 0) - (w.fechados || 0), ultimas, cats, catsOutros, fora, locais, dias,
      mediaDia: (w.total || 0) / dias, ind: w.indicadores || null, varVolume: ant && ant.total ? pct((w.total || 0) - ant.total, ant.total) : null,
    };
  }

  /* ---------------- blocos comuns dos modelos ---------------- */
  const LOGO = `<img class="inf-logo" src="img/logo.png" alt="RedeMob Consórcio">`;

  function indicadoresManuais(r) {
    const L = [["prazo", "Atendidos no prazo", "%"], ["tempo", "Tempo de atendimento (mediana)", "h"], ["criticos", "Críticos em aberto", ""], ["reinc", "Reincidência", "%"]];
    return L.filter(([k]) => String(r.ind[k] || "").trim()).map(([k, rot, un]) => ({
      k, rot, val: String(r.ind[k]).trim() + (un && !/[%h]$/i.test(String(r.ind[k]).trim()) ? (un === "h" ? " h" : un) : ""),
      meta: String(r.metas[k] || "").trim() ? String(r.metas[k]).trim() + (un && !/[%h]$/i.test(String(r.metas[k]).trim()) ? (un === "h" ? " h" : un) : "") : "",
      // prazo: quanto maior melhor; tempo, críticos e reincidência: quanto menor melhor
      ok: num(r.ind[k]) == null || num(r.metas[k]) == null ? null : (k === "prazo" ? num(r.ind[k]) >= num(r.metas[k]) : num(r.ind[k]) <= num(r.metas[k])),
    }));
  }

  const selo = (k) => (k.ok == null ? "" : `<i class="inf-ok ${k.ok ? "sim" : "nao"}">${k.ok ? "✓ dentro da meta" : "✗ fora da meta"}</i>`);
  const blocoExtras = (man) => `<div class="p1-man">${man.map((k) => `<div><b class="${k.ok == null ? "" : k.ok ? "sim" : "nao"}">${esc(k.val)}</b><span>${k.rot}${k.meta ? ` · meta ${esc(k.meta)}` : ""}</span>${selo(k)}</div>`).join("")}</div>`;

  function barrasEvolucao(d, opc = {}) {
    const max = Math.max(1, ...d.ultimas.map((x) => x.abertos));
    const cA = opc.corA || NAVY, cB = opc.corB || "#72b225";
    return `<div class="inf-evol">${d.ultimas.map((x, i) => `
      <div class="inf-evol-col${i === d.ultimas.length - 1 ? " atual" : ""}">
        <div class="inf-evol-barras">
          <div class="b" style="height:${(x.abertos / max) * 100}%;background:${cA}"><span>${fmt(x.abertos)}</span></div>
          <div class="b" style="height:${(x.atendidos / max) * 100}%;background:${cB}"><span>${fmt(x.atendidos)}</span></div>
        </div>
        <div class="inf-evol-rot">${esc(x.rot)}</div><div class="inf-evol-taxa">Taxa: ${fP(x.taxa)}</div>
      </div>`).join("")}</div>
      <div class="inf-legenda"><span><i style="background:${cA}"></i>Abertos</span><span><i style="background:${cB}"></i>Atendidos</span></div>`;
  }

  function listaCategorias(d, cor, lim) {
    const outrosV = d.catsOutros.reduce((a, c) => a + c.v, 0);
    const linhas = [...d.cats];
    const extra = lim || d.catsOutros.length > 3 ? (outrosV ? [{ t: "Outros serviços", v: outrosV, o: 1 }] : []) : d.catsOutros.map((c) => ({ ...c, o: 1 }));
    const max = Math.max(1, ...linhas.concat(extra).map((c) => c.v));
    const lin = (c) => `<div class="inf-cat${c.o ? " outro" : ""}"><span class="t">${esc(c.t)}</span><span class="trilho"><i style="width:${(c.v / max) * 100}%;background:${c.o ? "#9aa3ab" : cor || NAVY}"></i></span><b>${fmt(c.v)}</b><em>${fP(pct(c.v, d.w.total))}</em></div>`;
    return `<div class="inf-cats">${linhas.map(lin).join("")}${extra.length ? `<div class="inf-cat-sep">Demais serviços</div>${extra.map(lin).join("")}` : ""}</div>`;
  }

  function listaLocais(d) {
    return `<div class="inf-locs">${d.locais.map((l, i) => `
      <div class="inf-loc"><span class="pos">${i + 1}</span><span class="t">${esc(l.local)}</span><b>${fmt(l.total)}</b><em title="atendidos">${fP(pct(l.fechados, l.total), 0)} atend.</em></div>`).join("")}</div>`;
  }

  function barraSituacao(w) {
    const t = w.total || 1;
    const partes = [["Fechados", w.fechados, "#72b225"], ["Em curso", w.em_curso, "#e8890c"], ["Pausados", w.pausados, "#f5b412"], ["Outros", w.outros, "#9aa3ab"]].filter((p) => p[1] > 0);
    return `<div class="inf-sit">${partes.map(([r, v, c]) => `<i style="width:${(v / t) * 100}%;background:${c}"></i>`).join("")}</div>
      <div class="inf-legenda">${partes.map(([r, v, c]) => `<span><i style="background:${c}"></i>${r} ${fmt(v)} (${fP(pct(v, t))})</span>`).join("")}</div>`;
  }

  function tabelaPend(r, vazioTxt) {
    const L = r.pendencias.filter((p) => Object.values(p).some((v) => String(v || "").trim()));
    if (!L.length) return vazioTxt ? `<div class="inf-vazio">${vazioTxt}</div>` : "";
    return `<table class="inf-tab"><thead><tr><th style="width:22%">Local</th><th>Pendência e motivo</th><th style="width:18%">Responsável</th><th style="width:13%">Previsão</th></tr></thead>
      <tbody>${L.map((p) => `<tr><td><b>${esc(p.local)}</b></td><td>${esc(p.desc)}</td><td>${esc(p.resp)}</td><td>${esc(p.prev)}</td></tr>`).join("")}</tbody></table>`;
  }
  function tabelaProg(r, vazioTxt) {
    const L = r.programacao.filter((p) => Object.values(p).some((v) => String(v || "").trim()));
    if (!L.length) return vazioTxt ? `<div class="inf-vazio">${vazioTxt}</div>` : "";
    return `<table class="inf-tab"><thead><tr><th style="width:22%">Local</th><th>Serviço</th><th style="width:16%">Tipo</th><th style="width:13%">Data</th></tr></thead>
      <tbody>${L.map((p) => `<tr><td><b>${esc(p.local)}</b></td><td>${esc(p.serv)}</td><td>${p.tipo ? `<span class="inf-tipo ${/corret/i.test(p.tipo) ? "corr" : "prev"}">${esc(p.tipo)}</span>` : ""}</td><td>${esc(p.data)}</td></tr>`).join("")}</tbody></table>`;
  }
  const temPend = (r) => r.pendencias.some((p) => Object.values(p).some((v) => String(v || "").trim()));
  const temProg = (r) => r.programacao.some((p) => Object.values(p).some((v) => String(v || "").trim()));

  function cartaoFoto(a, i, opc = {}) {
    return `<figure class="inf-foto${opc.classe ? " " + opc.classe : ""}">
      <div class="img" style="background-image:url('${a.foto}')">${opc.numero ? `<span class="n">${i + 1}</span>` : ""}</div>
      <figcaption>${opc.faixa ? `<div class="faixa">${esc(a.titulo || "Ação " + (i + 1))}</div>` : `<b>${esc(a.titulo || "")}</b>`}
        ${a.desc ? `<div class="d">${esc(a.desc)}</div>` : ""}${a.obs ? `<div class="o">${esc(a.obs)}</div>` : ""}</figcaption></figure>`;
  }

  const pagina = (classe, corpo, rodape) => `<section class="inf-pagina ${classe}"><div class="inf-miolo">${corpo}</div>${rodape || ""}</section>`;
  const fatias = (arr, n) => { const o = []; for (let i = 0; i < arr.length; i += n) o.push(arr.slice(i, i + n)); return o; };

  /* ================= MODELO 1 · PAINEL EXECUTIVO (A4 paisagem) ================= */
  function modelo1(d, r) {
    const w = d.w, fotos = r.acoes.filter((a) => a.foto), meta = num(r.meta), man = indicadoresManuais(r);
    const lateral = (titulo) => `<aside class="p1-lat">
        <div class="p1-logo">${LOGO}</div>
        <div class="p1-kicker">${titulo}</div>
        <div class="p1-per"><span>Semana</span><b>${esc(periodoCurto(w))}</b>${r.edicao ? `<em>Edição nº ${esc(r.edicao)}</em>` : ""}</div>
        <div class="p1-anel" style="background:conic-gradient(#8cc63f 0 ${Math.min(100, d.taxa || 0)}%, rgba(255,255,255,.14) 0)"><div><b>${fP(d.taxa)}</b><span>taxa de atendimento</span></div></div>
        <div class="p1-meta">${meta != null ? `<span>Meta <b>${fP(meta, 0)}</b></span>` : ""}<span>Anterior <b>${fP(d.taxaAnt)}</b></span><span>Variação <b>${fPP(d.variacao)}</b></span></div>
        <div class="p1-nums">
          <div><span>Abertos</span><b>${fmt(w.total)}</b></div>
          <div class="v"><span>Atendidos</span><b>${fmt(w.fechados)}</b></div>
          <div class="l"><span>Pendentes</span><b>${fmt(d.pend)}</b><em>${fmt(w.em_curso)} em curso · ${fmt(w.pausados)} pausados</em></div>
        </div>
        <div class="p1-resp">${r.responsavel ? `<b>${esc(r.responsavel)}</b>` : "Gerência de Infraestrutura"}${r.contato ? `<span>${esc(r.contato)}</span>` : ""}</div>
      </aside>`;
    const topo = (t, s) => `<div class="p1-topo"><div><h1>${t}</h1><span>${s}</span></div><div class="p1-tracos"><i></i><i></i><i></i></div></div>`;
    const card = (t, corpo, cls) => `<div class="p1-card${cls ? " " + cls : ""}"><h3>${t}</h3>${corpo}</div>`;
    const pags = [];
    pags.push(`${lateral("Painel executivo semanal")}<div class="p1-main">
      ${topo("Visão geral da semana", "Gerência de Infraestrutura · Manutenção de terminais e estações")}
      <div class="p1-resumo"><p>${br(r.resultado)}</p>
        <div class="p1-flags"><div class="v"><b>Destaque</b>${br(r.destaque) || '<span class="inf-ph">Informe o destaque da semana</span>'}</div>
        <div class="l"><b>Ponto de atenção</b>${br(r.atencao) || '<span class="inf-ph">Informe o principal risco</span>'}</div></div></div>
      <div class="p1-g2">
        ${card("Evolução semanal", barrasEvolucao(d, { corA: "#14284b", corB: "#72b225" }))}
        ${card("Situação dos chamados", barraSituacao(w) + (man.length ? blocoExtras(man)
          : `<div class="p1-man"><div><b>${fmt(Math.round(d.mediaDia))}</b><span>chamados por dia (média)</span></div><div><b>${d.varVolume == null ? "—" : (d.varVolume > 0 ? "+" : "") + fP(d.varVolume)}</b><span>volume vs semana anterior</span></div></div>`))}
      </div>
      <div class="p1-g2">${card("Chamados por categoria", listaCategorias(d, "#e8890c"))}${card("Locais com mais chamados", listaLocais(d))}</div>
    </div>`);
    const tabelas = temPend(r) || temProg(r) || r.equipe || r.usuario;
    const blocoFinal = (pilha) => `<div class="p1-g2 baixo${pilha ? " pilha" : ""}">
        ${card("Pendências relevantes", tabelaPend(r, "Sem pendências relevantes."))}
        ${card("Programação da próxima semana", tabelaProg(r, "Programação a definir."))}</div>
      ${(r.equipe || r.usuario) ? `<div class="p1-notas">${r.equipe ? `<div><b>Equipe</b> ${br(r.equipe)}</div>` : ""}${r.usuario ? `<div><b>Atendimento ao usuário</b> ${br(r.usuario)}</div>` : ""}</div>` : ""}`;
    if (fotos.length <= 4) {
      pags.push(`${lateral("Ações e programação")}<div class="p1-main">${topo("Ações da semana", "Registros fotográficos dos serviços realizados")}
        ${fotos.length ? `<div class="p1-fotos l1">${fotos.map((a, i) => cartaoFoto(a, i, { numero: 1, classe: "p1" })).join("")}</div>` : `<div class="inf-vazio">Adicione as fotos das ações da semana no painel ao lado.</div>`}
        ${tabelas ? blocoFinal(false) : ""}</div>`);
    } else {
      fatias(fotos, 8).forEach((g, gi) => pags.push(`${lateral("Ações da semana")}<div class="p1-main">${topo(gi ? "Ações da semana (continuação)" : "Ações da semana", "Registros fotográficos dos serviços realizados")}
        <div class="p1-fotos">${g.map((a, i) => cartaoFoto(a, gi * 8 + i, { numero: 1, classe: "p1" })).join("")}</div></div>`));
      if (tabelas) pags.push(`${lateral("Pendências e programação")}<div class="p1-main">${topo("Pendências e próxima semana", "Acompanhamento e planejamento")}${blocoFinal(true)}
        <div class="p1-comp">${br(r.compromisso)}</div></div>`);
    }
    const rod = (n) => `<footer class="inf-rod p1"><span>RedeMob Consórcio · Fonte: Relatório de Chamados (Infraspeak) · Pendentes = abertos − atendidos</span><span class="pg">${n}</span></footer>`;
    return pags.map((c, i) => pagina("p1 pais", c, rod(`${i + 1} / ${pags.length}`))).join("");
  }

  /* ================= MODELO 2 · NEWSLETTER CORPORATIVA ================= */
  function modelo2(d, r) {
    const w = d.w, fotos = r.acoes.filter((a) => a.foto), meta = num(r.meta);
    const capa = fotos[0], mosaico = fotos.slice(1, 4), resto = fotos.slice(4);
    const leg = (a, i) => `<figure class="n2-ft"><div class="img" style="background-image:url('${a.foto}')"></div>
      <figcaption><span class="n">${String(i + 1).padStart(2, "0")}</span><div><b>${esc(a.titulo || "")}</b>${a.desc ? `<p>${esc(a.desc)}</p>` : ""}${a.obs ? `<em>${esc(a.obs)}</em>` : ""}</div></figcaption></figure>`;
    const cabInt = (t) => `<header class="n2-cabint">${LOGO}<div><b>${t}</b><span>Informativo semanal · ${esc(periodoCurto(w))}</span></div></header>`;
    const evo = d.ultimas;
    const maxT = 100;
    const pags = [];
    pags.push(`
      <div class="n2-hero"${capa ? ` style="background-image:linear-gradient(180deg, rgba(10,22,44,.15) 0%, rgba(10,22,44,.25) 45%, rgba(10,22,44,.92) 100%), url('${capa.foto}')"` : ""}>
        <div class="n2-hero-top"><span class="n2-chip">${LOGO}</span><span class="n2-ed">${r.edicao ? `Edição nº ${esc(r.edicao)} · ` : ""}${esc(periodoCurto(w))}</span></div>
        <div class="n2-hero-txt"><div class="n2-over">Informativo semanal · Gerência de Infraestrutura</div>
          <h1>${esc(r.manchete || (r.destaque ? r.destaque.split(/[.\n]/)[0] : `Semana de ${periodoCurto(w)}`))}</h1>
          ${capa ? `<div class="n2-cred">Foto: ${esc([capa.titulo, capa.desc].filter(Boolean).join(" — "))}</div>` : ""}</div>
      </div>
      <div class="n2-kpis">
        <div class="t"><span>Taxa de atendimento</span><b>${fP(d.taxa)}</b><div class="bar"><i style="width:${Math.min(100, d.taxa || 0)}%"></i>${meta != null ? `<s style="left:${Math.min(100, meta)}%"></s>` : ""}</div><em>${meta != null ? `meta ${fP(meta, 0)} · ` : ""}${fPP(d.variacao)} vs anterior</em></div>
        <div><span>Abertos</span><b>${fmt(w.total)}</b><em>${d.ant ? `anterior ${fmt(d.ant.total)}` : "&nbsp;"}</em></div>
        <div><span>Atendidos</span><b class="v">${fmt(w.fechados)}</b><em>fechados na semana</em></div>
        <div><span>Pendentes</span><b class="l">${fmt(d.pend)}</b><em>${fmt(w.em_curso)} em curso · ${fmt(w.pausados)} pausados</em></div>
      </div>
      <div class="n2-cols">
        <div class="n2-texto"><h2>Em resumo</h2><p>${br(r.resultado)}</p>
          ${r.destaque ? `<p><b class="tag v">Destaque</b> ${br(r.destaque)}</p>` : ""}
          ${r.atencao ? `<blockquote><b class="tag l">Ponto de atenção</b>${br(r.atencao)}</blockquote>` : ""}</div>
        <div class="n2-num"><h2>Em números</h2>
          <div class="n2-spark">${evo.map((x, i) => `<div class="${i === evo.length - 1 ? "atual" : ""}"><b>${fP(x.taxa, 0)}</b><i style="height:${((x.taxa || 0) / maxT) * 100}%"></i><span>${esc(x.rot)}</span></div>`).join("")}</div>
          <div class="n2-sub">Taxa de atendimento das últimas semanas</div>
          <div class="n2-top">${d.cats.slice(0, 4).map((c) => `<div><span>${esc(c.t)}</span><b>${fmt(c.v)}</b></div>`).join("")}</div>
          <div class="n2-sub">Categorias com mais chamados</div></div>
      </div>
      ${mosaico.length ? `<h2 class="n2-h2">Destaques da semana</h2><div class="n2-mos m${mosaico.length}">${mosaico.map((a, i) => leg(a, i + 1)).join("")}</div>` : (capa ? "" : `<div class="inf-vazio">Adicione as fotos das ações da semana no painel ao lado.</div>`)}`);
    // até 4 fotos restantes entram numa faixa na última página; mais que isso ganham página de galeria
    const faixa = resto.length && resto.length <= 4 ? resto : [];
    if (!faixa.length) fatias(resto, 6).forEach((g, gi) => pags.push(`${cabInt("Ações da semana")}<div class="n2-gal">${g.map((a, i) => leg(a, 4 + gi * 6 + i)).join("")}</div>`));
    const tl = r.programacao.filter((p) => Object.values(p).some((v) => String(v || "").trim()));
    const pd = r.pendencias.filter((p) => Object.values(p).some((v) => String(v || "").trim()));
    pags.push(`${cabInt(faixa.length ? "Mais ações, indicadores e próxima semana" : "Indicadores, pendências e próxima semana")}
      ${faixa.length ? `<div class="n2-faixa">${faixa.map((a, i) => leg(a, 4 + i)).join("")}</div>` : ""}
      ${indicadoresManuais(r).length ? `<div class="n2-extras">${indicadoresManuais(r).map((k) => `<div><span>${k.rot}</span><b class="${k.ok == null ? "" : k.ok ? "sim" : "nao"}">${esc(k.val)}</b><em>${k.meta ? `meta ${esc(k.meta)}` : "&nbsp;"} ${selo(k)}</em></div>`).join("")}</div>` : ""}
      <div class="n2-g2">
        <div class="n2-box"><h3>Locais com mais chamados</h3>${listaLocais(d)}</div>
        <div class="n2-box"><h3>Situação dos chamados</h3>${barraSituacao(w)}
          <h3 style="margin-top:5mm">Chamados por categoria</h3>${listaCategorias(d, "#14284b", indicadoresManuais(r).length ? 5 : 0)}</div>
      </div>
      <div class="n2-g2">
        <div><h2 class="n2-h2">Próxima semana</h2>${tl.length ? `<div class="n2-tl">${tl.map((p) => `<div class="it"><div class="dt">${esc(p.data || "—")}</div><div class="ct"><b>${esc(p.local)}</b><span>${esc(p.serv)}</span>${p.tipo ? `<span class="inf-tipo ${/corret/i.test(p.tipo) ? "corr" : "prev"}">${esc(p.tipo)}</span>` : ""}</div></div>`).join("")}</div>` : `<div class="inf-vazio">Programação a definir.</div>`}</div>
        <div><h2 class="n2-h2">Pendências relevantes</h2>${pd.length ? `<div class="n2-pend">${pd.map((p) => `<div><b>${esc(p.local)}</b><p>${esc(p.desc)}</p><div class="chips">${p.resp ? `<span>👤 ${esc(p.resp)}</span>` : ""}${p.prev ? `<span>📅 ${esc(p.prev)}</span>` : ""}</div></div>`).join("")}</div>` : `<div class="inf-vazio">Sem pendências relevantes.</div>`}</div>
      </div>
      ${(r.equipe || r.usuario) ? `<div class="n2-notas">${r.equipe ? `<div><b>Equipe</b>${br(r.equipe)}</div>` : ""}${r.usuario ? `<div><b>Atendimento ao usuário</b>${br(r.usuario)}</div>` : ""}</div>` : ""}
      <div class="n2-comp"><span>Nosso compromisso</span>${br(r.compromisso)}</div>`);
    const rod = (n) => `<footer class="inf-rod n2"><span>${r.responsavel ? `${esc(r.responsavel)}` : "Gerência de Infraestrutura"}${r.contato ? ` · ${esc(r.contato)}` : ""}</span><span class="pg">${n}</span></footer>`;
    return pags.map((c, i) => pagina("n2" + (i === 0 ? " capa" : ""), c, rod(`${i + 1} / ${pags.length}`))).join("");
  }

  /* ================= MODELO 3 · RELATÓRIO DE GESTÃO ================= */
  function modelo3(d, r) {
    const w = d.w, fotos = r.acoes.filter((a) => a.foto), meta = num(r.meta), man = indicadoresManuais(r);
    const cabMini = `<header class="m3-mini"><span>Relatório Semanal de Gestão · Infraestrutura</span><span>${esc(periodoCurto(w))}</span>${LOGO}</header>`;
    const sec = (n, t) => `<h2 class="m3-h2"><span>${n}</span>${t}</h2>`;
    const linhaInd = (rot, val, ant, vari, mt) => `<tr><td>${rot}</td><td class="n"><b>${val}</b></td><td class="n">${ant}</td><td class="n">${vari}</td><td class="n">${mt || "—"}</td></tr>`;
    const varN = (a, b) => (b == null ? "—" : (a - b > 0 ? "+" : a - b < 0 ? "−" : "") + fmt(Math.abs(a - b)));
    const A = d.ant;
    let n = 0; const S = () => ++n;
    const bullets = [r.destaque && `<li><b>Destaque:</b> ${br(r.destaque)}</li>`, r.atencao && `<li><b>Ponto de atenção:</b> ${br(r.atencao)}</li>`].filter(Boolean).join("");
    const p1 = `<div class="m3-capa">
        <div class="m3-faixa"></div>
        <div class="m3-capa-top">${LOGO}<div class="m3-org">Gerência de Infraestrutura</div></div>
        <h1>Relatório Semanal de Gestão</h1>
        <div class="m3-sub">Manutenção e Infraestrutura · Terminais e Estações</div>
        <table class="m3-ficha"><tr><td>Período</td><td><b>${esc(periodoCurto(w))}</b></td><td>Edição</td><td><b>${r.edicao ? "nº " + esc(r.edicao) : "—"}</b></td></tr>
          <tr><td>Emissão</td><td><b>${hoje()}</b></td><td>Responsável</td><td><b>${esc(r.responsavel || "—")}</b></td></tr></table>
      </div>
      ${sec(S(), "Sumário executivo")}
      <div class="m3-sumario"><div class="m3-destaque"><b>${fP(d.taxa)}</b><span>taxa de atendimento</span>${meta != null ? `<em class="${d.taxa >= meta ? "ok" : "abaixo"}">${d.taxa >= meta ? "acima" : "abaixo"} da meta de ${fP(meta, 0)}</em>` : ""}</div>
        <div><p>${br(r.resultado)}</p>${bullets ? `<ul>${bullets}</ul>` : ""}</div></div>
      ${sec(S(), "Indicadores-chave")}
      <table class="m3-ind"><thead><tr><th>Indicador</th><th class="n">Semana</th><th class="n">Semana anterior</th><th class="n">Variação</th><th class="n">Meta</th></tr></thead><tbody>
        ${linhaInd("Taxa de atendimento", fP(d.taxa), fP(d.taxaAnt), fPP(d.variacao), meta != null ? fP(meta, 0) : "")}
        ${linhaInd("Chamados abertos", fmt(w.total), A ? fmt(A.total) : "—", varN(w.total, A && A.total))}
        ${linhaInd("Chamados atendidos (fechados)", fmt(w.fechados), A ? fmt(A.fechados) : "—", varN(w.fechados, A && A.fechados))}
        ${linhaInd("Pendentes (em curso + pausados)", fmt(d.pend), A ? fmt(A.total - A.fechados) : "—", varN(d.pend, A && A.total - A.fechados))}
        ${man.length ? "" : linhaInd("Em curso", fmt(w.em_curso), A ? fmt(A.em_curso) : "—", varN(w.em_curso, A && A.em_curso))}
        ${man.length ? "" : linhaInd("Pausados", fmt(w.pausados), A ? fmt(A.pausados) : "—", varN(w.pausados, A && A.pausados))}
        ${man.map((k) => linhaInd(k.rot, esc(k.val), "—", k.ok == null ? "—" : `<span class="inf-ok ${k.ok ? "sim" : "nao"}">${k.ok ? "✓ na meta" : "✗ fora"}</span>`, esc(k.meta))).join("")}
      </tbody></table>
      <div class="m3-dois">
        <div>${sec(S(), "Evolução semanal")}${barrasEvolucao(d, { corA: "#3f474f", corB: "#72b225" })}</div>
        <div>${sec(S(), "Situação dos chamados")}${barraSituacao(w)}</div>
      </div>
      <div class="m3-dois">
        <div>${sec(S(), "Chamados por categoria")}${listaCategorias(d, "#3f474f", man.length ? 5 : 0)}</div>
        <div>${sec(S(), "Locais com mais chamados")}${listaLocais(d)}</div>
      </div>`;
    const pags = [p1];
    const nAcoes = S();
    if (fotos.length || r.equipe || r.usuario) {
      const g = fotos.length ? fatias(fotos, 6) : [[]];
      g.forEach((grp, gi) => pags.push(`${cabMini}${sec(nAcoes, gi ? "Ações realizadas (continuação)" : "Ações realizadas na semana")}
        <div class="m3-fotos">${grp.map((a, i) => cartaoFoto(a, gi * 6 + i, { classe: "m3" })).join("")}</div>
        ${gi === g.length - 1 && (r.equipe || r.usuario) ? `<div class="m3-notas">${r.equipe ? `<div><b>Equipe</b><p>${br(r.equipe)}</p></div>` : ""}${r.usuario ? `<div><b>Atendimento ao usuário</b><p>${br(r.usuario)}</p></div>` : ""}</div>` : ""}`));
    }
    const nP = S(), nG = S();
    pags.push(`${cabMini}${sec(nP, "Pendências relevantes")}${tabelaPend(r, "Sem pendências relevantes registradas na semana.")}
      ${sec(nG, "Programação da próxima semana")}${tabelaProg(r, "Programação a definir.")}
      <div class="m3-comp"><b>Compromisso</b> ${br(r.compromisso)}</div>
      <div class="m3-ass"><div><i></i><b>${esc(r.responsavel || "Responsável")}</b><span>Gerência de Infraestrutura${r.contato ? ` · ${esc(r.contato)}` : ""}</span></div><div><i></i><b>Diretoria</b><span>Ciente em ____/____/________</span></div></div>`);
    const rod = (k) => `<footer class="inf-rod m3"><span>RedeMob Consórcio · Gerência de Infraestrutura · Fonte: Relatório de Chamados (Infraspeak)</span><span class="pg">${k}</span></footer>`;
    return pags.map((c, i) => pagina("m3", c, rod(`Página ${i + 1} de ${pags.length}`))).join("");
  }

  /* ================= MODELO 4 · PAINEL DE DESEMPENHO (recomendado) ================= */
  function modelo4(d, r) {
    const w = d.w, fotos = r.acoes.filter((a) => a.foto), meta = num(r.meta);
    const IA = (d.ant && d.ant.indicadores) || {};
    const cabec = (t) => `<header class="q4-cab">${LOGO}<div class="q4-tit"><span>Desempenho da Infraestrutura</span><h1>${t}</h1></div>
      <div class="q4-per"><b>${esc(periodoCurto(w))}</b>${r.edicao ? `<span>Edição nº ${esc(r.edicao)}</span>` : ""}</div></header>`;
    // cartão do placar: valor, meta, tendência e semáforo
    const seta = (v, ant, menorMelhor, un) => {
      if (v == null || ant == null || isNaN(v) || isNaN(ant)) return `<span class="tend">sem comparação</span>`;
      const dlt = v - ant, bom = menorMelhor ? dlt < 0 : dlt > 0;
      if (Math.abs(dlt) < 0.05) return `<span class="tend">= semana anterior</span>`;
      return `<span class="tend ${bom ? "bom" : "ruim"}">${dlt > 0 ? "▲" : "▼"} ${Math.abs(dlt).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}${un} vs anterior</span>`;
    };
    const cartao = ({ rot, val, valNum, metaNum, menorMelhor, un, ant, sub }) => {
      const st = valNum == null || metaNum == null ? "neutro" : (menorMelhor ? valNum <= metaNum : valNum >= metaNum) ? "ok" : "fora";
      return `<div class="q4-card ${st}"><div class="q4-card-top"><span>${rot}</span><i></i></div><b>${val}</b>
        <div class="q4-meta">${metaNum != null ? `Meta ${metaNum.toLocaleString("pt-BR")}${un === " p.p." ? "%" : un}${st === "ok" ? " · <em>atingida</em>" : st === "fora" ? " · <em>não atingida</em>" : ""}` : sub || "&nbsp;"}</div>
        ${seta(valNum, ant, menorMelhor, un)}</div>`;
    };
    const vPrazo = num(r.ind.prazo), vTempo = num(r.ind.tempo), vCrit = num(r.ind.criticos), vReinc = num(r.ind.reinc);
    const placar = [
      cartao({ rot: "Taxa de atendimento", val: fP(d.taxa), valNum: d.taxa, metaNum: meta, un: " p.p.", ant: d.taxaAnt, sub: `${fmt(w.fechados)} de ${fmt(w.total)} chamados` }),
      cartao({ rot: "Atendidos no prazo (SLA)", val: vPrazo == null ? "—" : fP(vPrazo), valNum: vPrazo, metaNum: num(r.metas.prazo), un: " p.p.", ant: IA.prazo_pct, sub: d.ind && d.ind.sla_ok != null ? `${fmt(d.ind.sla_ok)} de ${fmt(d.ind.sla_ok + d.ind.sla_not)} com SLA` : "" }),
      cartao({ rot: "Tempo de atendimento", val: vTempo == null ? "—" : `${vTempo.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`, valNum: vTempo, metaNum: num(r.metas.tempo), menorMelhor: 1, un: " h", ant: IA.tempo_mediana_h, sub: d.ind && d.ind.tempo_media_h != null ? `mediana · média ${d.ind.tempo_media_h.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h` : "" }),
      cartao({ rot: "Críticos em aberto", val: vCrit == null ? "—" : fmt(vCrit), valNum: vCrit, metaNum: num(r.metas.criticos), menorMelhor: 1, un: "", ant: IA.urgentes_abertos, sub: "prioridade urgente" }),
    ].join("");
    const top = d.locais;
    const maxL = Math.max(1, ...top.map((l) => l.total || 0));
    const corC = ["#14284b", "#e8890c", "#72b225", "#f5b412", "#5b7fb0", "#b06a2c", "#7a4fa0"];
    const p1 = `${cabec("Informativo semanal")}
      <div class="q4-status ${meta == null ? "neutro" : d.taxa >= meta ? "ok" : "fora"}">
        <b>${meta == null ? "Resumo da semana" : d.taxa >= meta ? "Semana dentro da meta de atendimento" : "Semana abaixo da meta de atendimento"}</b>
        <span>${fmt(w.fechados)} atendidos de ${fmt(w.total)} abertos · ${fmt(d.pend)} pendentes${meta != null ? ` · meta ${fP(meta, 0)}` : ""}</span></div>
      <div class="q4-placar">${placar}</div>
      <div class="q4-mini">
        <div><span>Abertos</span><b>${fmt(w.total)}</b></div><div><span>Atendidos</span><b class="v">${fmt(w.fechados)}</b></div>
        <div><span>Em curso</span><b>${fmt(w.em_curso)}</b></div><div><span>Pausados</span><b class="l">${fmt(w.pausados)}</b></div>
        <div><span>Reincidência</span><b>${vReinc == null ? "—" : fP(vReinc)}</b>${num(r.metas.reinc) != null ? `<em>meta ${esc(r.metas.reinc)}%</em>` : ""}</div>
      </div>
      <div class="q4-leitura">
        <div class="res"><i>✓</i><b>Resultado</b><p>${br(r.resultado)}</p></div>
        <div class="des"><i>★</i><b>Destaque</b><p>${br(r.destaque) || '<span class="inf-ph">Informe o destaque da semana</span>'}</p></div>
        <div class="ate"><i>!</i><b>Ponto de atenção</b><p>${br(r.atencao) || '<span class="inf-ph">Informe o principal risco</span>'}</p></div>
      </div>
      <div class="q4-g2">
        <div><h2 class="q4-h2">Tendência das últimas semanas</h2>${barrasEvolucao(d)}</div>
        <div><h2 class="q4-h2">Onde estão os chamados</h2>
          <div class="q4-locs">${top.map((l) => `<div><span class="t">${esc(l.local)}</span><span class="b" style="width:${(l.total / maxL) * 100}%"><i style="flex:${l.fechados || 0}"></i><s style="flex:${(l.total || 0) - (l.fechados || 0)}"></s></span><b>${fmt(l.total)}</b></div>`).join("")}</div>
          <div class="inf-legenda"><span><i style="background:#72b225"></i>Atendidos</span><span><i style="background:#e8890c"></i>Pendentes</span></div></div>
      </div>
      <h2 class="q4-h2">Chamados por categoria</h2>
      ${(() => { const oV = d.catsOutros.reduce((x, c) => x + c.v, 0);
        const L = d.cats.map((c, i) => ({ ...c, cor: corC[i % 7] })).concat(oV ? [{ t: "Outros serviços", v: oV, cor: "#9aa3ab" }] : []);
        return `<div class="q4-cat">${L.filter((c) => c.v).map((c) => `<i style="flex:${c.v};background:${c.cor}" title="${esc(c.t)}"></i>`).join("")}</div>
        <div class="q4-cat-leg">${L.map((c) => `<span><i style="background:${c.cor}"></i>${esc(c.t)} <b>${fmt(c.v)}</b> <em>${fP(pct(c.v, w.total), 0)}</em></span>`).join("")}</div>`; })()}
      <div class="q4-g2">
        <div><h2 class="q4-h2">Situação dos chamados</h2>${barraSituacao(w)}</div>
        <div><h2 class="q4-h2">Pendentes por prioridade</h2>${(() => {
          const I = d.ind || {};
          if (I.urgentes_abertos == null) return `<div class="q4-vaz">A planilha da semana não trouxe a coluna Prioridade.</div>`;
          const demais = Math.max(0, d.pend - I.urgentes_abertos - (I.altas_abertos || 0));
          const P = [["Urgente", I.urgentes_abertos, "#c0392b"], ["Alta", I.altas_abertos || 0, "#e8890c"], ["Normal / baixa", demais, "#9aa3ab"]];
          return `<div class="inf-sit">${P.filter((x) => x[1]).map(([t, v, c]) => `<i style="width:${pct(v, d.pend || 1)}%;background:${c}"></i>`).join("")}</div>
            <div class="inf-legenda">${P.map(([t, v, c]) => `<span><i style="background:${c}"></i>${t} ${fmt(v)}</span>`).join("")}</div>`;
        })()}</div>
      </div>`;
    const pags = [p1];
    // plano de ação: pendências + programação numa tabela só
    const pend = r.pendencias.filter((p) => Object.values(p).some((v) => String(v || "").trim()));
    const prog = r.programacao.filter((p) => Object.values(p).some((v) => String(v || "").trim()));
    const plano = pend.length || prog.length ? `<h2 class="q4-h2">Plano de ação</h2><table class="inf-tab q4-plano"><thead><tr><th style="width:15%">Situação</th><th style="width:22%">Local</th><th>O quê</th><th style="width:17%">Quem / tipo</th><th style="width:11%">Quando</th></tr></thead><tbody>
      ${pend.map((p) => `<tr><td><span class="q4-sit pend">Pendente</span></td><td><b>${esc(p.local)}</b></td><td>${esc(p.desc)}</td><td>${esc(p.resp)}</td><td>${esc(p.prev)}</td></tr>`).join("")}
      ${prog.map((p) => `<tr><td><span class="q4-sit prog">Programado</span></td><td><b>${esc(p.local)}</b></td><td>${esc(p.serv)}</td><td>${p.tipo ? `<span class="inf-tipo ${/corret/i.test(p.tipo) ? "corr" : "prev"}">${esc(p.tipo)}</span>` : ""}</td><td>${esc(p.data)}</td></tr>`).join("")}
      </tbody></table>` : "";
    const notas = (r.equipe || r.usuario) ? `<div class="q4-notas">${r.equipe ? `<div><b>Equipe</b><p>${br(r.equipe)}</p></div>` : ""}${r.usuario ? `<div><b>Atendimento ao usuário</b><p>${br(r.usuario)}</p></div>` : ""}</div>` : "";
    const fotoQ = (a, i) => `<figure class="q4-ft"><div class="img" style="background-image:url('${a.foto}')"><span>${i + 1}</span></div>
      <figcaption>${a.titulo ? `<b>${esc(a.titulo)}</b>` : ""}${a.desc ? `<p>${esc(a.desc)}</p>` : ""}${a.obs ? `<em>${esc(a.obs)}</em>` : ""}</figcaption></figure>`;
    if (fotos.length <= 6) {
      pags.push(`${cabec("Ações e plano da semana")}<h2 class="q4-h2">Ações realizadas</h2>
        ${fotos.length ? `<div class="q4-fotos">${fotos.map(fotoQ).join("")}</div>` : `<div class="inf-vazio">Adicione as fotos das ações da semana no painel ao lado.</div>`}${notas}${plano}`);
    } else {
      fatias(fotos, 9).forEach((g, gi, all) => pags.push(`${cabec(gi ? "Ações realizadas (continuação)" : "Ações realizadas")}<div class="q4-fotos n9">${g.map((a, i) => fotoQ(a, gi * 9 + i)).join("")}</div>${gi === all.length - 1 && !plano ? notas : ""}`));
      if (plano) pags.push(`${cabec("Plano da semana")}${notas}${plano}`);
    }
    const rod = (n) => `<footer class="inf-rod q4"><span>${r.responsavel ? `Responsável: ${esc(r.responsavel)}` : "Gerência de Infraestrutura"}${r.contato ? ` · ${esc(r.contato)}` : ""} · Fonte: Infraspeak</span><span class="pg">${n}</span></footer>`;
    return pags.map((c, i) => pagina("q4", c, rod(`${i + 1} / ${pags.length}`))).join("");
  }

  const GERAR = { 1: modelo1, 2: modelo2, 3: modelo3, 4: modelo4 };

  /* ---------------- editor ---------------- */
  async function abrir(alvo, { w, semanas, aoVoltar }) {
    const chave = `semana-${w.inicio}-${w.fim}`;
    const salvo = await IDB.ler(chave).catch(() => null);
    let r = Object.assign(novoRascunho(w), salvo || {});
    // meta, metas, responsável, contato, compromisso e edição vêm da última semana preenchida
    const PADRAO = "informativo-padroes";
    if (!salvo) {
      try {
        const p = JSON.parse(localStorage.getItem(PADRAO) || "null");
        if (p) {
          ["meta", "responsavel", "contato", "compromisso"].forEach((k) => p[k] && (r[k] = p[k]));
          if (p.metas) r.metas = { ...r.metas, ...p.metas };
          if (p.modelo) r.modelo = p.modelo;
          if (p.edicao && p.semana !== chave && /^\d+$/.test(String(p.edicao).trim())) r.edicao = String(+p.edicao + 1);
          else if (p.edicao && p.semana === chave) r.edicao = p.edicao;
        }
      } catch (e) {}
    }
    const d = calcular(w, semanas);
    // indicadores calculados da planilha entram nos campos vazios (dá para corrigir à mão)
    const I = w.indicadores || {}, vir = (v, c = 1) => (v == null ? "" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: c }));
    const auto = { prazo: vir(I.prazo_pct), tempo: vir(I.tempo_mediana_h), criticos: vir(I.urgentes_abertos, 0), reinc: vir(I.reinc_pct) };
    Object.keys(auto).forEach((k) => { if (!String(r.ind[k] || "").trim() && auto[k]) r.ind[k] = auto[k]; });
    if (!r.modelo || !GERAR[r.modelo]) r.modelo = 4;
    let tGravar = null;
    const gravar = () => { clearTimeout(tGravar); tGravar = setTimeout(() => {
      IDB.gravar(chave, r).catch((e) => console.warn("rascunho", e));
      try { localStorage.setItem(PADRAO, JSON.stringify({ meta: r.meta, metas: r.metas, responsavel: r.responsavel, contato: r.contato, compromisso: r.compromisso, edicao: r.edicao, modelo: r.modelo, semana: chave })); } catch (e) {}
    }, 400); };

    alvo.innerHTML = `<div class="inf-editor">
      <div class="inf-barra sem-imprimir">
        <button id="infVoltar">← Voltar ao relatório</button>
        <div class="inf-modelos">${MODELOS.map((m) => `<button data-mod="${m.n}" title="${esc(m.desc)}">${m.nome}</button>`).join("")}</div>
        <button class="primario" id="infPdf" title="Na janela de impressão, escolha o destino &quot;Salvar como PDF&quot;">⬇ Baixar PDF</button>
      </div>
      <div class="inf-desc mudo"><span id="infDesc"></span> <b>Baixar PDF:</b> na janela que abrir, escolha o destino “Salvar como PDF”.</div>
      <div class="inf-corpo">
        <aside class="inf-form" id="infForm"></aside>
        <div class="inf-previa" id="infPreviaBox"><div class="inf-escala" id="infPrevia"></div></div>
      </div></div>`;

    const $ = (s) => alvo.querySelector(s);
    const ajustarZoom = () => {
      const box = $("#infPreviaBox"); if (!box) return;
      const larg = r.modelo === 1 ? 1123 : 794; // A4 deitado / em pé, em px
      $("#infPrevia").style.zoom = Math.min(1.1, Math.max(0.35, (box.clientWidth - 36) / larg)).toFixed(3);
    };
    const previa = () => {
      $("#infPrevia").innerHTML = GERAR[r.modelo](d, r);
      alvo.querySelectorAll("[data-mod]").forEach((b) => b.classList.toggle("ativo", +b.dataset.mod === r.modelo));
      $("#infDesc").textContent = MODELOS[r.modelo - 1].desc;
      ajustarZoom();
    };
    window.addEventListener("resize", ajustarZoom);
    const campo = (k, rot, tipo, ph, sub, linhas) => {
      const v = sub ? r[sub][k] : r[k];
      return `<label class="inf-campo"><span>${rot}</span>${tipo === "area"
        ? `<textarea data-k="${k}"${sub ? ` data-sub="${sub}"` : ""} rows="${linhas || 3}" placeholder="${esc(ph || "")}">${esc(v)}</textarea>`
        : `<input data-k="${k}"${sub ? ` data-sub="${sub}"` : ""} value="${esc(v)}" placeholder="${esc(ph || "")}" />`}</label>`;
    };
    const linhaTab = (lista, i, cols) => `<div class="inf-trow" data-lista="${lista}" data-i="${i}">${cols.map(([k, ph]) => k === "tipo"
      ? `<select data-lk="${k}"><option value="">Tipo…</option>${["Preventiva", "Corretiva"].map((o) => `<option${r[lista][i][k] === o ? " selected" : ""}>${o}</option>`).join("")}</select>`
      : `<input data-lk="${k}" placeholder="${ph}" value="${esc(r[lista][i][k] || "")}" />`).join("")}<button class="inf-x" data-rm="${lista}" data-i="${i}" title="Remover linha">✕</button></div>`;
    const COL_P = [["local", "Local"], ["desc", "Pendência e motivo"], ["resp", "Responsável"], ["prev", "Previsão"]];
    const COL_G = [["local", "Local"], ["serv", "Serviço"], ["tipo", ""], ["data", "Data"]];
    const sec = (n, t, sub, corpo, cls) => `<section class="inf-sec${cls ? " " + cls : ""}"><h4><span>${n}</span>${t}${sub ? ` <small>${sub}</small>` : ""}</h4>${corpo}</section>`;

    function form() {
      const IND = [["prazo", "Atendidos no prazo", "%"], ["tempo", "Tempo de atendimento (mediana)", "h"], ["criticos", "Críticos em aberto (urgentes)", ""], ["reinc", "Reincidência", "%"]];
      $("#infForm").innerHTML = `
        <div class="inf-auto">
          <div><span>Abertos</span><b>${fmt(w.total)}</b></div><div><span>Atendidos</span><b>${fmt(w.fechados)}</b></div>
          <div><span>Pendentes</span><b>${fmt(d.pend)}</b></div><div><span>Taxa</span><b>${fP(d.taxa)}</b></div>
          <p>${w.indicadores ? "✔ Números e indicadores lidos da planilha da semana." : "⚠ Esta semana foi enviada antes da atualização: envie a planilha de novo em <b>⬆ Enviar planilha da semana</b> para preencher os indicadores sozinhos."}${d.fora ? ` ${fmt(d.fora)} chamado(s) de Gestão Ambiental, Relacionamento, Patrimônio, SITPASS ou Manutenção Corretiva contam no total, mas não aparecem nas categorias.` : ""}</p>
        </div>
        ${sec(1, "Cabeçalho", "", `<div class="inf-g4">${campo("edicao", "Edição nº", "", "ex.: 12")}${campo("meta", "Meta de atendimento (%)", "", "ex.: 85")}${campo("responsavel", "Responsável", "", "Nome")}${campo("contato", "Contato", "", "Telefone ou e-mail")}</div>`)}
        ${sec(2, "Indicadores de desempenho", w.indicadores ? "calculados da planilha · pode corrigir · a meta fica guardada para as próximas semanas" : "preencha à mão ou reenvie a planilha",
          `<div class="inf-ind">${IND.map(([k, rot, un]) => `<div class="inf-ind-c${String(r.ind[k] || "").trim() ? " cheio" : ""}"><span>${rot}</span>
            <div class="vals"><label>Resultado<input data-k="${k}" data-sub="ind" value="${esc(r.ind[k])}" placeholder="—" /></label><em>${un}</em>
            <label>Meta<input data-k="${k}" data-sub="metas" value="${esc(r.metas[k])}" placeholder="—" /></label><em>${un}</em></div></div>`).join("")}</div>`)}
        ${sec(3, "Fotos das ações", `${r.acoes.length}/${MAX_FOTOS} · a ordem das fotos é a ordem no relatório`, `
          <label class="inf-soltar" id="infSoltar"><input type="file" accept="image/*" multiple id="infFotos" class="oculto" />📷 <b>Adicionar fotos</b><span>clique ou arraste as fotos aqui · a 1ª foto vira a capa do Modelo 2</span></label>
          <div class="inf-acoes">${r.acoes.map((a, i) => `<div class="inf-acao" data-i="${i}">
            <div class="mini" style="background-image:url('${a.foto}')"><span>${i + 1}</span>
              <div class="bts"><button data-mv="-1" title="Mover para antes">◀</button><button data-mv="1" title="Mover para depois">▶</button><button data-rmf title="Remover foto">✕</button></div></div>
            <input data-ak="titulo" placeholder="Local (ex.: Terminal Bandeiras)" value="${esc(a.titulo)}" />
            <input data-ak="desc" placeholder="Ação realizada" value="${esc(a.desc)}" />
            <input data-ak="obs" placeholder="Situação e data (ex.: Concluído em 23/12)" value="${esc(a.obs)}" /></div>`).join("")}</div>`)}
        ${sec(4, "Textos da semana", "", `
          ${campo("resultado", "Resultado (preenchido com os números; pode editar)", "area", "", "", 2)}
          <div class="inf-g2">${campo("destaque", "Destaque", "area", "Ex.: Manutenção da pista no Terminal Veiga Jardim e pintura no Terminal Bandeiras.")}${campo("atencao", "Ponto de atenção", "area", "Principal risco ou pendência da semana")}</div>
          <div class="inf-g2">${campo("equipe", "Equipe", "area", "Ex.: Treinamento da equipe no Terminal Senador Canedo.", "", 2)}${campo("usuario", "Atendimento ao usuário", "area", "Ex.: Pertences devolvidos na Estação Campinas.", "", 2)}</div>
          <div class="inf-g2">${campo("manchete", "Manchete da capa (Modelo 2 · se vazio, usa o Destaque)", "", "Ex.: Pista do Terminal Veiga Jardim recebe manutenção")}${campo("compromisso", "Nosso compromisso", "")}</div>`)}
        ${sec(5, "Pendências relevantes", "", `<div class="inf-tabela"><div class="inf-thead p">${COL_P.map((c) => `<span>${c[1]}</span>`).join("")}<span></span></div>
          ${r.pendencias.map((_, i) => linhaTab("pendencias", i, COL_P)).join("")}</div><button class="inf-add" data-add="pendencias">+ Adicionar pendência</button>`)}
        ${sec(6, "Programação da próxima semana", "", `<div class="inf-tabela"><div class="inf-thead g"><span>Local</span><span>Serviço</span><span>Tipo</span><span>Data</span><span></span></div>
          ${r.programacao.map((_, i) => linhaTab("programacao", i, COL_G)).join("")}</div><button class="inf-add" data-add="programacao">+ Adicionar serviço</button>`)}
        <div class="mudo" style="font-size:.8rem;padding:4px 2px">Semana ${esc(periodoCurto(w))}. Fotos e textos ficam guardados neste navegador; meta, responsável, contato e edição são lembrados para a próxima semana.</div>`;
      ligarForm();
    }

    async function addFotos(files) {
      const lista = [...files].filter((f) => /^image\//.test(f.type)).slice(0, MAX_FOTOS - r.acoes.length);
      if (!lista.length) { if (r.acoes.length >= MAX_FOTOS) alert(`Limite de ${MAX_FOTOS} fotos.`); return; }
      $("#infSoltar").classList.add("carregando");
      for (const f of lista) {
        try { r.acoes.push({ foto: await reduzirFoto(f), titulo: "", desc: "", obs: "" }); }
        catch (e) { alert(e.message); }
      }
      gravar(); form(); previa();
    }

    function ligarForm() {
      const f = $("#infForm");
      f.querySelectorAll("[data-k]").forEach((el) => (el.oninput = () => { if (el.dataset.sub) r[el.dataset.sub][el.dataset.k] = el.value; else r[el.dataset.k] = el.value; gravar(); previa(); }));
      f.querySelectorAll('.inf-ind-c [data-sub="ind"]').forEach((el) => el.addEventListener("input", () => el.closest(".inf-ind-c").classList.toggle("cheio", !!el.value.trim())));
      f.querySelectorAll(".inf-acao").forEach((box) => {
        const i = +box.dataset.i;
        box.querySelectorAll("[data-ak]").forEach((el) => (el.oninput = () => { r.acoes[i][el.dataset.ak] = el.value; gravar(); previa(); }));
        box.querySelectorAll("[data-mv]").forEach((b) => (b.onclick = () => { const j = i + +b.dataset.mv; if (j < 0 || j >= r.acoes.length) return; [r.acoes[i], r.acoes[j]] = [r.acoes[j], r.acoes[i]]; gravar(); form(); previa(); }));
        box.querySelector("[data-rmf]").onclick = () => { if (!confirm("Remover esta foto?")) return; r.acoes.splice(i, 1); gravar(); form(); previa(); };
      });
      f.querySelectorAll(".inf-trow").forEach((ln) => {
        const L = ln.dataset.lista, i = +ln.dataset.i;
        ln.querySelectorAll("[data-lk]").forEach((el) => (el.oninput = el.onchange = () => { r[L][i][el.dataset.lk] = el.value; gravar(); previa(); }));
      });
      f.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { r[b.dataset.rm].splice(+b.dataset.i, 1); gravar(); form(); previa(); }));
      f.querySelectorAll("[data-add]").forEach((b) => (b.onclick = () => { r[b.dataset.add].push({}); gravar(); form(); previa(); }));
      $("#infFotos").onchange = (e) => addFotos(e.target.files);
      const z = $("#infSoltar");
      z.ondragover = (e) => { e.preventDefault(); z.classList.add("sobre"); };
      z.ondragleave = () => z.classList.remove("sobre");
      z.ondrop = (e) => { e.preventDefault(); z.classList.remove("sobre"); addFotos(e.dataTransfer.files); };
    }

    alvo.querySelectorAll("[data-mod]").forEach((b) => (b.onclick = () => { r.modelo = +b.dataset.mod; gravar(); previa(); }));
    $("#infVoltar").onclick = () => { window.removeEventListener("resize", ajustarZoom); clearTimeout(tGravar); IDB.gravar(chave, r).catch(() => {}); aoVoltar && aoVoltar(); };
    $("#infPdf").onclick = () => baixarPdf(GERAR[r.modelo](d, r), `Informativo semanal - ${periodoCurto(w).replace(/\//g, "-")}`);
    form(); previa();
  }

  /* impressão: só as páginas do informativo, A4 sem margem; o usuário escolhe "Salvar como PDF" */
  function baixarPdf(html, nome) {
    const box = document.createElement("div");
    box.id = "infImpressao"; box.innerHTML = html;
    document.body.appendChild(box);
    const titulo = document.title;
    document.title = nome;
    document.body.classList.add("imprimindo-inf");
    const fim = () => { document.body.classList.remove("imprimindo-inf"); box.remove(); document.title = titulo; window.removeEventListener("afterprint", fim); };
    window.addEventListener("afterprint", fim);
    // espera as fotos carregarem antes de abrir a impressão
    const imgs = [...box.querySelectorAll("img")].map((im) => (im.complete ? null : new Promise((ok) => (im.onload = im.onerror = ok)))).filter(Boolean);
    Promise.all(imgs).then(() => setTimeout(() => { window.print(); setTimeout(() => document.body.classList.contains("imprimindo-inf") && fim(), 1500); }, 150));
  }

  window.Informativo = { abrir, _modelos: GERAR, _calcular: calcular, _novoRascunho: novoRascunho };
})();
