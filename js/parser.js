/* ============================================================
   LEITURA DA PLANILHA "Relatório de Chamados"
   Recebe as abas como grades (linhas x colunas, a partir da A1)
   e devolve os dados prontos para gravar.
   ============================================================ */
(function (root) {
  const MESES = ["JANEIRO", "FEVEREIRO", "MARCO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
  const MESES_PT = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

  const norm = (v) => String(v == null ? "" : v)
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toUpperCase().replace(/\s+/g, " ").trim();
  const vazio = (v) => v == null || String(v).trim() === "";
  const num = (v) => {
    if (typeof v === "number") return v;
    const m = String(v == null ? "" : v).match(/-?\d+/);
    return m ? parseInt(m[0], 10) : null;
  };
  const mesIndex = (v) => MESES.indexOf(norm(v)); // 0..11 ou -1

  function cfg() {
    return {
      regras: root.REGRAS_LOCAIS || [],
      apelidos: root.APELIDOS_LOCAIS || {},
      tipos: root.TIPOS_SERVICO || [],
    };
  }

  /* ---------- nomes de local e tipo ---------- */
  function localPadrao(nome) {
    const n = norm(nome).replace(/\s*\.\s*/g, ".").replace(/\.(?=\S)/g, ".");
    const { apelidos, regras } = cfg();
    const ap = {};
    Object.keys(apelidos).forEach((k) => (ap[norm(k)] = apelidos[k]));
    const n1 = norm(nome);
    if (ap[n1]) return ap[n1];
    if (ap[n]) return ap[n];
    for (const r of regras) if (norm(r.local) === n1 || norm(r.local).replace(/\s/g, "") === n1.replace(/\s/g, "")) return r.local;
    return String(nome).trim().replace(/\s+/g, " ");
  }

  function localDoEdificio(edificio) {
    const e = " " + norm(edificio) + " ";
    const tn = (t) => (/^\s/.test(t) ? " " : "") + norm(t) + (/\s$/.test(t) ? " " : "");
    for (const r of cfg().regras) {
      if ((r.comeca || []).some((t) => e.slice(1).startsWith(tn(t)))) return r.local;
      if ((r.contem || []).some((t) => e.includes(tn(t)))) return r.local;
    }
    return "OUTROS";
  }

  function tipoServico(tipo) {
    const partes = String(tipo || "").split(" - ").map((s) => s.trim()).filter(Boolean);
    const cat = partes.length > 1 ? partes[1] : partes[0] || "";
    const lista = cfg().tipos;
    const achou = lista.find((t) => norm(t) === norm(cat));
    return achou || cat || "Não informado";
  }

  function rotuloBonito(t) {
    const s = String(t).trim().replace(/\s+/g, " ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function tipoPadrao(rotulo) {
    const achou = cfg().tipos.find((t) => norm(t) === norm(rotulo));
    return achou || null;
  }

  /* ---------- abas de resumo "MANUTENÇÂO <MÊS>" ---------- */
  function lerResumo(grid, mesNome) {
    const blocos = [];
    const alvo = norm(mesNome);
    for (let r = 0; r < grid.length; r++) {
      const row = grid[r] || [];
      for (let c = 1; c < row.length; c++) {
        if (mesIndex(row[c]) < 0 || vazio(row[c - 1]) || typeof row[c - 1] !== "string") continue;
        const titulo = String(row[c - 1]);
        const itens = [];
        let semRotulo = 0;
        for (let i = r + 1; i < Math.min(grid.length, r + 12); i++) {
          const lin = grid[i] || [];
          const rot = lin[c - 1], val = lin[c];
          if (mesIndex(val) >= 0) break; // começou outro bloco
          if (vazio(rot) && vazio(val)) break;
          if (vazio(rot)) { itens.push({ rot: null, val, pos: itens.length }); semRotulo++; continue; }
          itens.push({ rot: norm(rot), rotOrig: String(rot).trim(), val, pos: itens.length });
        }
        blocos.push({ titulo, linha: r, col: c, itens, totalAoLado: num(row[c + 1]) });
      }
    }
    const { tipos } = cfg();
    const grupos = {}; const ordem = [];
    const consolidado = { tipos: {} };
    const g = (nome) => {
      const k = localPadrao(nome);
      if (!grupos[k]) { grupos[k] = { grupo: k, tipos: {} }; ordem.push(k); }
      return grupos[k];
    };
    for (const b of blocos) {
      const rots = b.itens.map((i) => i.rot);
      const valor = (...nomes) => { const it = b.itens.find((i) => nomes.includes(i.rot)); return it ? num(it.val) : null; };
      const ehConsol = norm(b.titulo).startsWith("CONSOLIDADO");
      if (rots.includes("ATENDIDO")) {
        const alvoG = ehConsol ? consolidado : g(b.titulo);
        alvoG.abertos = valor("ABERTO"); alvoG.atendidos = valor("ATENDIDO"); alvoG.pendentes = valor("PENDENTE");
      } else if (rots.includes("SLA OK") || rots.includes("SLA NOT")) {
        const alvoG = ehConsol ? consolidado : g(b.titulo);
        alvoG.sla_ok = valor("SLA OK"); alvoG.sla_not = valor("SLA NOT");
      } else if (rots.includes("SLA CUMPRIDO") || rots.includes("TOTAL CHAMADOS ABERTOS")) {
        const v1 = valor("SLA CUMPRIDO"), v2 = valor("SLA NAO CUMPRIDO"), v3 = valor("SEM SLA");
        if (v1 != null) consolidado.sla_ok = v1;
        if (v2 != null) consolidado.sla_not = v2;
        if (v3 != null) consolidado.sem_sla = v3;
      } else {
        // bloco de tipos de serviço (aceita também as categorias antigas: Civil, Pintura...)
        const comRotulo = b.itens.filter((i) => i.rot && !i.rot.startsWith("TOTAL") && num(i.val) != null);
        if (!comRotulo.length) continue;
        const padrao = b.itens.some((i) => i.rot === "ATENDIMENTO" || i.rot === "MANUTENCAO CIVIL");
        const t = {};
        b.itens.forEach((it, idx) => {
          if (it.rot && it.rot.startsWith("TOTAL")) return;
          if (num(it.val) == null) return;
          const nomeT = it.rot ? (tipoPadrao(it.rot) || rotuloBonito(it.rotOrig)) : (padrao ? tipos[idx] : null);
          if (nomeT) t[nomeT] = (t[nomeT] || 0) + (num(it.val) || 0);
        });
        const dono = ehConsol ? consolidado : g(b.titulo);
        (dono._blocosTipos = dono._blocosTipos || []).push({ padrao, t });
      }
    }
    // se houver quadro no formato novo (Atendimento, Manutenção Civil...), ele prevalece;
    // senão juntam-se os quadros antigos (Civil, Pintura, "Outros"...)
    const resolverTipos = (dono) => {
      const bl = dono._blocosTipos || [];
      const novos = bl.filter((b) => b.padrao);
      const usar = novos.length ? [novos[0]] : bl;
      usar.forEach((b) => Object.entries(b.t).forEach(([k, v]) => (dono.tipos[k] = (dono.tipos[k] || 0) + v)));
      delete dono._blocosTipos;
    };
    Object.values(grupos).forEach(resolverTipos);
    resolverTipos(consolidado);
    const lista = ordem.map((k, i) => ({ ...grupos[k], ordem: i }))
      .filter((x) => x.abertos != null || x.sla_ok != null || Object.keys(x.tipos).length);
    return { grupos: lista, consolidado, blocos: blocos.length };
  }

  /* ---------- abas de dados brutos ---------- */
  function acharCabecalho(grid, nomes) {
    for (let r = 0; r < Math.min(grid.length, 10); r++) {
      const row = (grid[r] || []).map(norm);
      const pos = nomes.map((n) => row.indexOf(norm(n)));
      if (pos.every((p) => p >= 0)) return { linha: r, pos };
    }
    return null;
  }

  function lerDados(grid) {
    const h = acharCabecalho(grid, ["Tipo", "Edifício", "Estado", "Resolução"]);
    if (!h) return null;
    const [cT, cE, cS, cR] = h.pos;
    const out = [];
    for (let r = h.linha + 1; r < grid.length; r++) {
      const row = grid[r] || [];
      if (vazio(row[cT]) && vazio(row[cE])) continue;
      out.push({ tipo: String(row[cT] || "").trim(), edificio: String(row[cE] || "").trim(), estado: String(row[cS] || "").trim(), resolucao: String(row[cR] || "").trim() });
    }
    return out;
  }

  function lerSLA(grid) {
    // cabeçalho: A = situação do SLA (o título da coluna é "SLA Cumprido"), depois Tipo, Edifício, Estado, Resolução
    const h = acharCabecalho(grid, ["Tipo", "Edifício", "Estado"]);
    if (!h) return null;
    const [cT, cE, cS] = h.pos;
    const cSLA = cT - 1 >= 0 ? cT - 1 : 0;
    const out = [];
    for (let r = h.linha + 1; r < grid.length; r++) {
      const row = grid[r] || [];
      if (vazio(row[cT]) && vazio(row[cE])) continue;
      out.push({ sla: String(row[cSLA] || "").trim(), tipo: String(row[cT] || "").trim(), edificio: String(row[cE] || "").trim(), estado: String(row[cS] || "").trim() });
    }
    return out;
  }

  function slaPadrao(v) {
    const n = norm(v);
    if (n.startsWith("SLA CUMPRIDO") || n === "CUMPRIDO") return "Cumprido";
    if (n.includes("NAO CUMPRIDO")) return "Não cumprido";
    if (n.includes("SEM SLA")) return "Sem SLA";
    return v ? String(v) : "";
  }

  /* Monta as contas do mês a partir dos chamados (mesma lógica das fórmulas) */
  function calcular(chamados) {
    const { tipos } = cfg();
    const grupos = {};
    const tot = { abertos: 0, atendidos: 0, pendentes: 0, sla_ok: 0, sla_not: 0, sem_sla: 0, tipos: {} };
    tipos.forEach((t) => (tot.tipos[t] = 0));
    const novo = (nome) => { grupos[nome] = { grupo: nome, abertos: 0, atendidos: 0, pendentes: 0, sla_ok: 0, sla_not: 0, sem_sla: 0, tipos: {} }; tipos.forEach((t) => (grupos[nome].tipos[t] = 0)); };
    cfg().regras.forEach((r) => novo(r.local));
    for (const c of chamados) {
      if (!grupos[c.local]) novo(c.local);
      const g = grupos[c.local];
      for (const a of [g, tot]) {
        a.abertos++;
        if (norm(c.estado) === "FECHADO") a.atendidos++; else a.pendentes++;
        if (c.sla === "Cumprido") a.sla_ok++; else if (c.sla === "Não cumprido") a.sla_not++; else a.sem_sla++;
        a.tipos[c.servico] = (a.tipos[c.servico] || 0) + 1;
      }
    }
    const ordemRegras = cfg().regras.map((r) => r.local);
    const lista = Object.values(grupos).sort((a, b) => {
      const ia = ordemRegras.indexOf(a.grupo), ib = ordemRegras.indexOf(b.grupo);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    }).map((g, i) => ({ ...g, ordem: i }));
    return { grupos: lista, totais: tot };
  }

  /* ---------- produtividade ---------- */
  function lerProducao(grid) {
    const out = [];
    for (let r = 0; r < grid.length; r++) {
      const row = grid[r] || [];
      for (let c = 0; c < row.length; c++) {
        const m = norm(row[c]).match(/^([A-Z]+)\s*\/\s*(\d{4})$/);
        if (!m || mesIndex(m[1]) < 0) continue;
        const mes = mesIndex(m[1]) + 1, ano = +m[2];
        const itens = [];
        let i = r + 1;
        if (norm((grid[i] || [])[c]).startsWith("MANUTENCIONISTA")) i++;
        for (; i < grid.length; i++) {
          const lin = grid[i] || [];
          const nome = lin[c], q = lin[c + 1];
          if (vazio(nome)) break;
          if (/^([A-Z]+)\s*\/\s*(\d{4})$/.test(norm(nome))) break;
          const obsM = String(q == null ? "" : q).match(/\((.*)\)/);
          itens.push({ colaborador: nomeColaborador(nome), quantidade: num(q) || 0, obs: obsM ? obsM[1].trim() : (typeof q === "string" && num(q) == null ? q.trim() : ""), ordem: itens.length });
        }
        // junta nomes repetidos no mesmo mês
        const unicos = {};
        itens.forEach((it) => { if (unicos[it.colaborador]) { unicos[it.colaborador].quantidade += it.quantidade; } else unicos[it.colaborador] = it; });
        out.push({ ano, mes, itens: Object.values(unicos) });
      }
    }
    return out;
  }

  function nomeColaborador(n) {
    return String(n).normalize("NFC").replace(/\s+/g, " ").trim().toUpperCase();
  }

  /* ---------- leitura completa ---------- */
  function analisar(abas, opcoes = {}) {
    const avisos = [];
    const nomes = Object.keys(abas);
    const acharAba = (...alvos) => nomes.find((n) => alvos.some((a) => norm(n) === norm(a)));
    const anoArquivo = (String(opcoes.arquivo || "").match(/20\d{2}/) || [])[0];

    // abas mensais
    const mensais = nomes.map((n) => {
      const m = norm(n).match(/^MANUTEN\S*\s+(.+)$/);
      if (!m || mesIndex(m[1]) < 0) return null;
      return { aba: n, mes: mesIndex(m[1]) + 1, mesNome: m[1], formulas: abas[n].formulas || 0 };
    }).filter(Boolean);

    // aba do mês atual = a que tem fórmulas ligadas a DADOS (ou a última)
    let atual = null;
    if (mensais.length) {
      const comF = mensais.filter((m) => m.formulas > 20);
      atual = comF.length ? comF.reduce((a, b) => (b.formulas > a.formulas ? b : a)) : mensais[mensais.length - 1];
    }

    // produtividade
    const abaProd = nomes.find((n) => norm(n).startsWith("PROD"));
    const producao = abaProd ? lerProducao(abas[abaProd].grid) : [];
    if (!abaProd) avisos.push("Aba PROD. MANUTENÇÃO não encontrada.");

    // ano de referência
    let ano = opcoes.ano || (anoArquivo ? +anoArquivo : null);
    if (!ano && atual) { const p = producao.filter((p) => p.mes === atual.mes).pop(); if (p) ano = p.ano; }
    if (!ano) ano = new Date().getFullYear();

    // dados brutos
    const abaDados = acharAba("DADOS");
    const abaSla = nomes.find((n) => norm(n).startsWith("DADOS SLA"));
    const abaTipo = nomes.find((n) => norm(n).startsWith("DADOS - TIPO") || norm(n).startsWith("DADOS TIPO"));
    const dados = abaDados ? lerDados(abas[abaDados].grid) : null;
    const sla = abaSla ? lerSLA(abas[abaSla].grid) : null;
    const tiposAba = abaTipo ? lerDados(abas[abaTipo].grid) : null;
    if (!dados) avisos.push("Aba DADOS não encontrada ou sem cabeçalho (Tipo, Edifício, Estado, Resolução).");
    if (!sla) avisos.push("Aba DADOS SLA NOT não encontrada — o SLA ficará sem informação.");

    let chamados = [];
    if (dados) {
      let slaPorLinha = false;
      if (sla && sla.length === dados.length) {
        const iguais = dados.filter((d, i) => norm(d.edificio) === norm(sla[i].edificio) && norm(d.tipo) === norm(sla[i].tipo)).length;
        slaPorLinha = iguais / dados.length > 0.98;
      }
      if (sla && !slaPorLinha) avisos.push("As linhas da aba DADOS SLA NOT não batem 1 a 1 com a aba DADOS; o SLA foi lido da própria aba SLA.");
      const fonteServico = tiposAba && tiposAba.length === dados.length ? tiposAba : dados;
      chamados = dados.map((d, i) => ({
        linha: i + 1,
        tipo: d.tipo,
        servico: tipoServico(fonteServico[i].tipo),
        edificio: d.edificio,
        local: localDoEdificio(d.edificio),
        estado: d.estado,
        resolucao: d.resolucao,
        sla: slaPorLinha ? slaPadrao(sla[i].sla) : "",
      }));
      if (sla && !slaPorLinha) {
        // contagem do SLA direto da aba SLA, por local
        chamados._slaSeparado = sla.map((s) => ({ local: localDoEdificio(s.edificio), sla: slaPadrao(s.sla) }));
      }
      const outros = chamados.filter((c) => c.local === "OUTROS");
      if (outros.length) {
        const eds = [...new Set(outros.map((c) => c.edificio))];
        avisos.push(`${outros.length} chamado(s) com edifício sem local definido (aparecem como OUTROS): ${eds.slice(0, 8).join("; ")}${eds.length > 8 ? "…" : ""}. Ajuste em js/regras.js se quiser.`);
      }
    }

    const meses = [];
    // meses de resumo (histórico)
    for (const m of mensais) {
      if (atual && m.aba === atual.aba && chamados.length) continue;
      const r = lerResumo(abas[m.aba].grid, m.mesNome);
      if (!r.grupos.length) { avisos.push(`Aba ${m.aba}: não consegui ler os quadros.`); continue; }
      const c = r.consolidado;
      const soma = (k) => r.grupos.reduce((s, g) => s + (g[k] || 0), 0);
      const tiposTot = Object.keys(c.tipos).length ? c.tipos : r.grupos.reduce((acc, g) => { Object.entries(g.tipos).forEach(([k, v]) => (acc[k] = (acc[k] || 0) + v)); return acc; }, {});
      const abertos = c.abertos != null ? c.abertos : soma("abertos");
      const sla_ok = c.sla_ok != null ? c.sla_ok : soma("sla_ok");
      const sla_not = c.sla_not != null ? c.sla_not : soma("sla_not");
      meses.push({
        ano, mes: m.mes, aba: m.aba, origem: "resumo",
        totais: {
          abertos, atendidos: c.atendidos != null ? c.atendidos : soma("atendidos"),
          pendentes: c.pendentes != null ? c.pendentes : soma("pendentes"),
          sla_ok, sla_not,
          sem_sla: c.sem_sla != null ? c.sem_sla : null,
          tipos: tiposTot,
        },
        grupos: r.grupos.map((g) => ({ ...g, sem_sla: null })),
        chamados: [],
      });
    }

    // mês atual a partir dos dados brutos
    if (atual && chamados.length) {
      const calc = calcular(chamados);
      if (chamados._slaSeparado) {
        calc.grupos.forEach((g) => { g.sla_ok = g.sla_not = g.sem_sla = 0; });
        calc.totais.sla_ok = calc.totais.sla_not = calc.totais.sem_sla = 0;
        chamados._slaSeparado.forEach((s) => {
          const g = calc.grupos.find((x) => x.grupo === s.local);
          const k = s.sla === "Cumprido" ? "sla_ok" : s.sla === "Não cumprido" ? "sla_not" : "sem_sla";
          if (g) g[k]++; calc.totais[k]++;
        });
      }
      // conferência com os números da aba do mês
      const resumoAba = lerResumo(abas[atual.aba].grid, atual.mesNome);
      const diferencas = [];
      for (const ga of resumoAba.grupos) {
        const gc = calc.grupos.find((x) => x.grupo === ga.grupo) || { abertos: 0, atendidos: 0, pendentes: 0, sla_ok: 0, sla_not: 0, tipos: {} };
        for (const k of ["abertos", "atendidos", "pendentes", "sla_ok", "sla_not"]) {
          if (ga[k] != null && ga[k] !== gc[k]) diferencas.push({ local: ga.grupo, campo: k, planilha: ga[k], sistema: gc[k] });
        }
      }
      meses.push({
        ano, mes: atual.mes, aba: atual.aba, origem: "dados",
        totais: calc.totais, grupos: calc.grupos,
        chamados: chamados.map(({ _slaSeparado, ...c }) => c),
        conferencia: { blocosLidos: resumoAba.blocos, diferencas },
      });
    }

    meses.sort((a, b) => a.mes - b.mes);
    return { ano, arquivo: opcoes.arquivo || "", mesAtual: atual ? atual.mes : null, meses, producao, avisos };
  }

  const api = { analisar, lerResumo, lerProducao, localDoEdificio, tipoServico, localPadrao, norm, MESES_PT };
  root.Parser = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
