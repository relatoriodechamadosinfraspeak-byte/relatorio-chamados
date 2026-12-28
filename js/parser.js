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
  // ATENDIDO = Fechado · PENDENTE = Em resolução · demais estados ficam fora do ABERTO
  function situacao(estado) {
    const E = root.ESTADOS || { atendido: ["FECHADO"], pendente: ["EM RESOLUCAO"] };
    const n = norm(estado);
    if (E.atendido.some((x) => n === norm(x))) return "atendido";
    if (E.pendente.some((x) => n === norm(x))) return "pendente";
    return "fora";
  }

  // estado que não entra em nenhum relatório (ex.: "A aguardar aprovação")
  function estadoExcluido(estado) {
    const F = root.FILTROS_EXCLUSAO || {};
    const n = norm(estado);
    return n ? (F.estado || []).find((x) => n.includes(norm(x))) || null : null;
  }

  // motivo para eliminar um chamado (ou null para manter)
  function motivoExclusao(l) {
    const F = root.FILTROS_EXCLUSAO || {};
    const tipo = norm(l.tipo), fp = norm(l.fechado_por), desc = norm(l.descricao);
    const est = estadoExcluido(l.estado);
    if (est) return "Estado: " + est;
    const areas = (F.areaPermitida || []).map(norm);
    if (areas.length) {
      const area = l.area != null && l.area !== "" ? norm(l.area) : norm(String(l.tipo || "").split(" - ")[0]);
      if (area && !areas.includes(area)) return "Área fora de Infraestrutura: " + (l.area || String(l.tipo || "").split(" - ")[0]).toUpperCase();
    }
    const t = (F.tipo || []).find((x) => tipo.includes(norm(x)));
    if (t) return "Tipo: " + t;
    if (fp) {
      const f = (F.fechadoPor || []).find((x) => fp.includes(norm(x)));
      if (f) return "Fechado por: " + f;
      const D = F.descricao || {};
      const fechado = !l.estado || situacao(l.estado) === "atendido";
      if (fechado && (D.fechadoPor || []).some((x) => fp.includes(norm(x))) && desc) {
        const termo = (D.termos || []).find((x) => desc.includes(norm(x)));
        if (termo) return "Descrição do estado: " + termo;
      }
    }
    return null;
  }

  function calcular(chamados) {
    const { tipos } = cfg();
    const grupos = {};
    const tot = { abertos: 0, atendidos: 0, pendentes: 0, sla_ok: 0, sla_not: 0, sem_sla: 0, tipos: {}, fora: {} };
    tipos.forEach((t) => (tot.tipos[t] = 0));
    const novo = (nome) => { grupos[nome] = { grupo: nome, abertos: 0, atendidos: 0, pendentes: 0, sla_ok: 0, sla_not: 0, sem_sla: 0, tipos: {} }; tipos.forEach((t) => (grupos[nome].tipos[t] = 0)); };
    cfg().regras.forEach((r) => novo(r.local));
    for (const c of chamados) {
      if (!grupos[c.local]) novo(c.local);
      const g = grupos[c.local];
      // escopo: em quais quadros o chamado conta (vazio = todos) — usado nas inclusões manuais
      const esc = c.escopo ? String(c.escopo).split(",") : null;
      const conta = (k) => !esc || esc.includes(k);
      for (const a of [g, tot]) {
        const sit = situacao(c.estado);
        if (conta("chamados")) {
          if (sit === "atendido") { a.atendidos++; a.abertos++; }
          else if (sit === "pendente") { a.pendentes++; a.abertos++; }
          else if (a === tot) tot.fora[c.estado || "—"] = (tot.fora[c.estado || "—"] || 0) + 1;
        }
        // SLA Cumprido / Não cumprido: só chamados FECHADOS.
        // Sem SLA: fechados + em resolução (só para conferência, não entra no %). Pausados ficam fora.
        if (sit !== "fora" && conta("sla")) {
          if (c.sla === "Cumprido" || c.sla === "Não cumprido") { if (sit === "atendido") c.sla === "Cumprido" ? a.sla_ok++ : a.sla_not++; }
          else a.sem_sla++;
        }
        // Tipos: mesma base do ABERTO (atendido + pendente); pausados ficam fora
        if (sit !== "fora" && conta("tipos")) a.tipos[c.servico] = (a.tipos[c.servico] || 0) + 1;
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

    let chamados = [], excluidosRel = [];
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
      const fora = chamados.filter((c) => motivoExclusao(c));
      if (fora.length) {
        excluidosRel = fora.map((c) => ({ ...c, _motivo: motivoExclusao(c) }));
        const sep = chamados._slaSeparado;
        chamados = chamados.filter((c) => !motivoExclusao(c)).map((c, i) => ({ ...c, linha: i + 1 }));
        if (sep) chamados._slaSeparado = sep;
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
    return { ano, arquivo: opcoes.arquivo || "", mesAtual: atual ? atual.mes : null, meses, producao, avisos, excluidos: excluidosRel };
  }

  /* ============================================================
     PLANILHA ORIGINAL (exportação "Chamados criados no intervalo")
     e ENVIO POR PARTES (DADOS / DADOS SLA NOT / TIPO / PROD)
     ============================================================ */
  function excluidos() {
    const l = (root.CONFIG && root.CONFIG.EXCLUIR_PRODUTIVIDADE) || [];
    return l.map(norm).filter(Boolean);
  }
  const ehExcluido = (nome) => { const n = norm(nome); return excluidos().some((x) => n.includes(x)); };

  // procura o cabeçalho com Tipo + Edifício e descobre as colunas
  function mapearCabecalho(grid) {
    for (let r = 0; r < Math.min(grid.length, 15); r++) {
      const row = (grid[r] || []).map(norm);
      const iT = row.indexOf("TIPO"), iE = row.indexOf("EDIFICIO");
      if (iT < 0 || iE < 0) continue;
      const idx = (...ns) => { for (const n of ns) { const i = row.indexOf(norm(n)); if (i >= 0) return i; } return -1; };
      let iS = idx("SLA");
      if (iS < 0 && iT > 0 && /SLA/.test(row[iT - 1] || "")) iS = iT - 1; // aba DADOS SLA NOT: coluna A sem título próprio
      return { linha: r, tipo: iT, edificio: iE, estado: idx("ESTADO"), resolucao: idx("RESOLUCAO"), sla: iS, fechado: idx("FECHADO POR"), descricao: idx("DESCRICAO DO ESTADO"), prioridade: idx("PRIORIDADE"), area: idx("AREA"),
        fechadoEm: idx("FECHADO EM"), tIniciar: idx("TEMPO PARA INICIAR (SEGUNDOS)"), tFechar: idx("TEMPO PARA FECHAR (SEGUNDOS)"), data: idx("DATA DE REPORTE"), id: idx("ID CHAMADO") };
    }
    return null;
  }

  function lerData(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") { const d = new Date(Math.round((v - 25569) * 86400000)); return { ano: d.getUTCFullYear(), mes: d.getUTCMonth() + 1 }; }
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return { ano: +m[1], mes: +m[2] };
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return { ano: +m[3], mes: +m[2] };
    return null;
  }

  function dataHora(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 16).replace("T", " "); }
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}`;
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")} ${(m[4] || "00").padStart(2, "0")}:${m[5] || "00"}`;
    return s.slice(0, 16);
  }
  function segundos(v) { const n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isNaN(n) ? null : Math.round(n); }

  function lerLinhas(grid) {
    const h = mapearCabecalho(grid);
    if (!h) return null;
    const g = (row, i) => (i >= 0 ? row[i] : null);
    const linhas = [];
    for (let r = h.linha + 1; r < grid.length; r++) {
      const row = grid[r] || [];
      if (vazio(row[h.tipo]) && vazio(row[h.edificio])) continue;
      const fp = g(row, h.fechado);
      linhas.push({
        tipo: String(row[h.tipo] || "").trim(),
        edificio: String(row[h.edificio] || "").trim(),
        estado: String(g(row, h.estado) || "").trim(),
        resolucao: String(g(row, h.resolucao) || "").trim(),
        sla: h.sla >= 0 ? slaPadrao(g(row, h.sla)) : null,
        fechado_por: vazio(fp) ? "" : String(fp).trim(),
        descricao: String(g(row, h.descricao) || "").trim(),
        id: g(row, h.id),
        prioridade: String(g(row, h.prioridade) || "").trim(),
        area: h.area >= 0 ? String(g(row, h.area) || "").trim() : null,
        data_reporte: dataHora(g(row, h.data)),
        fechado_em: dataHora(g(row, h.fechadoEm)),
        tempo_iniciar: segundos(g(row, h.tIniciar)),
        tempo_fechar: segundos(g(row, h.tFechar)),
        data: lerData(g(row, h.data)),
      });
    }
    return { cab: h, linhas };
  }

  // o que é esta aba?  exportacao | sla | dados | prod
  function tipoDaAba(nome, aba) {
    const grid = aba.grid || [];
    const h = mapearCabecalho(grid);
    const n = norm(nome);
    if (h) {
      if (h.id >= 0 || (h.fechado >= 0 && h.sla >= 0)) return "exportacao";
      if (h.sla >= 0) return "sla";
      if (n.includes("TIPO DE SERVICO")) return "tipo";
      return "dados";
    }
    if (lerProducao(grid).length) return "prod";
    if (acharColuna(grid, "FECHADO POR")) return "prod-lista";
    return null;
  }

  function acharColuna(grid, nome) {
    for (let r = 0; r < Math.min(grid.length, 15); r++) {
      const c = (grid[r] || []).map(norm).indexOf(norm(nome));
      if (c >= 0) return { linha: r, col: c };
    }
    return null;
  }

  // produtividade a partir da coluna "Fechado por" (conta 1 por chamado fechado)
  function producaoDeLista(nomes, ano, mes) {
    const cont = {}, fora = {};
    nomes.forEach((n) => {
      if (vazio(n)) return;
      const nome = nomeColaborador(n);
      if (ehExcluido(nome)) { fora[nome] = (fora[nome] || 0) + 1; return; }
      cont[nome] = (cont[nome] || 0) + 1;
    });
    const itens = Object.entries(cont).sort((a, b) => b[1] - a[1]).map(([colaborador, quantidade], i) => ({ colaborador, quantidade, obs: "", ordem: i }));
    return { ano, mes, itens, excluidos: fora };
  }

  function mesMaisComum(linhas) {
    const c = {};
    linhas.forEach((l) => { if (l.data) { const k = l.data.ano * 100 + l.data.mes; c[k] = (c[k] || 0) + 1; } });
    const k = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
    return k ? { ano: Math.floor(k / 100), mes: k % 100, contagem: c } : null;
  }

  // junta as partes num mês (base = a parte mais completa)
  function montarMes(partes, ano, mes, existentes) {
    const avisos = [];
    const base = partes.exportacao || partes.sla || partes.dados || partes.tipo || null;
    let linhas = base ? base.map((l) => ({ ...l })) : (existentes || []).map((c) => ({ tipo: c.tipo, edificio: c.edificio, estado: c.estado, resolucao: c.resolucao, sla: c.sla, servicoGuardado: c.servico }));
    if (!linhas.length) return { mes: null, avisos: ["Nenhuma linha de chamado encontrada."] };

    const mesmaLista = (a, b) => a && b && a.length === b.length && a.filter((x, i) => norm(x.edificio) === norm(b[i].edificio) && norm(x.tipo) === norm(b[i].tipo)).length / a.length > 0.98;

    // SLA: da própria base; senão da aba SLA; senão do que já estava gravado
    if (!linhas.some((l) => l.sla)) {
      const fonte = partes.sla || (existentes && existentes.length ? existentes : null);
      if (fonte && mesmaLista(linhas, fonte)) linhas.forEach((l, i) => (l.sla = fonte[i].sla || ""));
      else {
        linhas.forEach((l) => (l.sla = ""));
        avisos.push(fonte ? "As linhas do SLA não batem com as da aba DADOS (quantidade ou ordem diferente) — o SLA ficou em branco. Envie também a DADOS SLA NOT do mesmo período." : "Sem informação de SLA para este mês — envie também a DADOS SLA NOT.");
      }
    }
    // tipo de serviço: da aba TIPO DE SERVIÇO quando ela bate linha a linha
    const fonteTipo = partes.tipo && partes.tipo !== base && mesmaLista(linhas, partes.tipo) ? partes.tipo : null;
    if (partes.tipo && partes.tipo !== base && !fonteTipo) avisos.push("A aba DADOS - TIPO DE SERVIÇO não bate linha a linha com a base; o tipo foi lido da própria base.");

    // elimina os chamados que não entram no relatório (js/regras.js > FILTROS_EXCLUSAO)
    linhas.forEach((l, i) => { l._servico = tipoServico((fonteTipo ? fonteTipo[i] : l).tipo); l._motivo = motivoExclusao(l); });
    const excluidos = linhas.filter((l) => l._motivo);
    const mantidas = linhas.filter((l) => !l._motivo);
    if (linhas.length && !linhas.some((l) => l.fechado_por || l.descricao)) avisos.push("Esta planilha não tem as colunas \"Fechado por\" e \"Descrição do estado\": só o filtro por Tipo foi aplicado. Para aplicar todos os filtros, envie a planilha original (Chamados Geral).");
    const chamados = mantidas.map((l, i) => ({
      linha: i + 1, id_chamado: vazio(l.id) ? "" : String(l.id).trim(), prioridade: l.prioridade || "", tipo: l.tipo, servico: l._servico,
      data_reporte: l.data_reporte || null, fechado_em: l.fechado_em || null, tempo_iniciar: l.tempo_iniciar, tempo_fechar: l.tempo_fechar, fechado_por: l.fechado_por || "",
      executado_por: situacao(l.estado) === "atendido" ? detectarExecutor(l.descricao) : null,
      edificio: l.edificio, local: localDoEdificio(l.edificio),
      estado: l.estado, resolucao: l.resolucao, sla: l.sla || "",
    }));
    const outros = chamados.filter((c) => c.local === "OUTROS");
    if (outros.length) {
      const eds = [...new Set(outros.map((c) => c.edificio))];
      avisos.push(`${outros.length} chamado(s) com edifício sem local definido (aparecem como OUTROS): ${eds.slice(0, 8).join("; ")}${eds.length > 8 ? "…" : ""}. Ajuste em js/regras.js se quiser.`);
    }
    const calc = calcular(chamados);
    if (!chamados.some((c) => c.sla)) {
      // sem nenhuma informação de SLA: deixa em branco (não conta tudo como "Sem SLA")
      [calc.totais, ...calc.grupos].forEach((g) => { g.sla_ok = g.sla_not = g.sem_sla = null; });
    }
    return { mes: { ano, mes, aba: "", origem: "dados", totais: calc.totais, grupos: calc.grupos, chamados }, avisos, excluidos, mantidas };
  }

  /* Planilha original exportada do sistema de chamados (1 aba com tudo) */
  function analisarExportacao(abas, opcoes = {}) {
    const nome = Object.keys(abas).find((n) => tipoDaAba(n, abas[n]) === "exportacao");
    const lido = lerLinhas(abas[nome].grid);
    const sug = mesMaisComum(lido.linhas);
    const ano = opcoes.ano || (sug ? sug.ano : new Date().getFullYear());
    const mes = opcoes.mes || (sug ? sug.mes : new Date().getMonth() + 1);
    const r = montarMes({ exportacao: lido.linhas }, ano, mes);
    const prod = producaoDeChamados(r.mes ? r.mes.chamados : [], ano, mes);
    const avisos = [...r.avisos];
    if (sug && Object.keys(sug.contagem).length > 1) {
      const det = Object.entries(sug.contagem).sort().map(([k, v]) => `${MESES_PT[(k % 100) - 1]}/${Math.floor(k / 100)}: ${v}`).join(" · ");
      avisos.push(`A planilha tem chamados reportados em mais de um mês (${det}). Todos entram no mês de referência escolhido.`);
    }
    return { tipo: "exportacao", ano, mes, sugestao: sug, arquivo: opcoes.arquivo || "", mesAtual: mes, meses: r.mes ? [r.mes] : [], producao: [prod], avisos, estados: contarEstados(r.mes ? r.mes.chamados : []), excluidos: r.excluidos || [] };
  }

  /* Envio por partes: cada parte é {nome do arquivo, abas} */
  function analisarPartes(arquivos, opcoes) {
    const { ano, mes, existentes } = opcoes;
    const partes = {}, info = {}, avisos = [];
    let prodLista = null, prodResumo = null, excluidosPartes = [];
    for (const [slot, arq] of Object.entries(arquivos)) {
      if (!arq) continue;
      const nomes = Object.keys(arq.abas);
      // escolhe a aba certa dentro do arquivo
      const desejado = { dados: ["dados", "exportacao", "sla"], sla: ["sla", "exportacao"], tipo: ["tipo", "dados", "exportacao", "sla"], prod: ["prod", "prod-lista", "exportacao"] }[slot];
      let achou = null;
      for (const t of desejado) { const n = nomes.find((x) => tipoDaAba(x, arq.abas[x]) === t); if (n) { achou = { aba: n, tipo: t }; break; } }
      if (!achou) { info[slot] = { erro: "Não encontrei as colunas esperadas neste arquivo." }; continue; }
      const grid = arq.abas[achou.aba].grid;
      if (slot === "prod") {
        if (achou.tipo === "prod") { prodResumo = lerProducao(grid); info[slot] = { aba: achou.aba, texto: `${prodResumo.length} mês(es) de produtividade` }; }
        else {
          let nomesF;
          if (achou.tipo === "prod-lista") { const c = acharColuna(grid, "FECHADO POR"); nomesF = grid.slice(c.linha + 1).map((r) => (r || [])[c.col]).filter((n) => !motivoExclusao({ fechado_por: n })); }
          else nomesF = lerLinhas(grid).linhas.filter((l) => !motivoExclusao(l)).map((l) => l.fechado_por);
          prodLista = producaoDeLista(nomesF, ano, mes);
          info[slot] = { aba: achou.aba, texto: `${prodLista.itens.length} colaboradores · ${prodLista.itens.reduce((s, i) => s + i.quantidade, 0)} chamados fechados` };
        }
        continue;
      }
      const lido = lerLinhas(grid);
      if (slot === "sla" && !lido.linhas.some((l) => l.sla)) { info[slot] = { erro: "Não encontrei a coluna de SLA (SLA Cumprido / Não cumprido / Sem SLA)." }; continue; }
      partes[slot === "dados" && achou.tipo === "exportacao" ? "exportacao" : slot] = lido.linhas;
      info[slot] = { aba: achou.aba, texto: `${lido.linhas.length} chamados` };
    }
    let mesObj = null;
    if (partes.exportacao || partes.dados || partes.sla || partes.tipo) {
      const r = montarMes(partes, ano, mes, existentes);
      excluidosPartes = r.excluidos || [];
      mesObj = r.mes; avisos.push(...r.avisos);
      if (existentes && existentes.length && !partes.exportacao && !partes.dados && !partes.sla && partes.tipo) avisos.push("Só a aba TIPO DE SERVIÇO foi enviada: ela substitui a lista de chamados do mês.");
    }
    const producao = prodResumo ? prodResumo.map((p) => ({ ...p, itens: p.itens.filter((i) => !ehExcluido(i.colaborador) && !motivoExclusao({ fechado_por: i.colaborador })) })) : prodLista ? [prodLista] : [];
    return { tipo: "partes", ano, mes, mesAtual: mes, meses: mesObj ? [mesObj] : [], producao, avisos, info, estados: contarEstados(mesObj ? mesObj.chamados : []), excluidos: excluidosPartes };
  }

  function contarEstados(chamados) {
    const c = {}; chamados.forEach((x) => (c[x.estado || "—"] = (c[x.estado || "—"] || 0) + 1)); return c;
  }

  // planilha inteira: Relatório completo OU exportação original
  function analisarArquivo(abas, opcoes = {}) {
    const nomes = Object.keys(abas);
    const ehRelatorio = nomes.some((n) => /^MANUTEN/.test(norm(n)) || norm(n) === "DADOS" || norm(n).startsWith("PROD"));
    if (!ehRelatorio && nomes.some((n) => tipoDaAba(n, abas[n]) === "exportacao")) return analisarExportacao(abas, opcoes);
    const r = analisar(abas, opcoes);
    r.tipo = "relatorio";
    r.producao = r.producao.map((p) => ({ ...p, itens: p.itens.filter((i) => !ehExcluido(i.colaborador) && !motivoExclusao({ fechado_por: i.colaborador })) }));
    return r;
  }

  /* ============================================================
     RELATÓRIO DE CHAMADOS SEMANAL
     Colunas: Data de reporte · Tipo · Edifício · Estado (· Fechado por)
     ============================================================ */
  function dataISO(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 10); }
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return null;
  }

  function classeEstado(e) {
    const n = norm(e);
    if (n === "FECHADO") return "fechados";
    if (n.startsWith("EM RESOLU") || n.startsWith("EM CURSO") || n.startsWith("EM ANDAMENTO")) return "em_curso";
    if (n.startsWith("PAUSAD")) return "pausados";
    return "outros";
  }

  function analisarSemanal(abas, opcoes = {}) {
    const nome = Object.keys(abas).find((n) => mapearCabecalho(abas[n].grid || []));
    if (!nome) throw new Error("Não encontrei as colunas Tipo, Edifício e Estado na planilha.");
    const grid = abas[nome].grid;
    const h = mapearCabecalho(grid);
    if (h.estado < 0) throw new Error("A planilha não tem a coluna Estado.");
    const r = { total: 0, fechados: 0, em_curso: 0, pausados: 0, outros: 0, por_estado: {}, por_local: {}, por_servico: {}, eliminados: {} };
    let ini = null, fim = null;
    // indicadores de desempenho (só se a exportação tiver as colunas)
    const iLocal = (grid[h.linha] || []).map(norm).indexOf("LOCAL");
    const msDe = (v) => { if (v == null || v === "") return null; if (typeof v === "number") return Math.round((v - 25569) * 864e5);
      const m = String(v).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/); if (m) return Date.UTC(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0));
      const t = Date.parse(v); return isNaN(t) ? null : t; };
    const ind = { sla_ok: 0, sla_not: 0, tempos: [], urgentes: 0, altas: 0, rep: [] };
    // serviços que aparecem no informativo: só os da INFRAESTRUTURA DE TRANSPORTES, sem as áreas abaixo
    // (as de fora continuam contando no total e nas porcentagens)
    const FORA = (root.SERVICOS_FORA_INFORMATIVO || ["Gestão Ambiental", "Relacionamento e Inovação", "Patrimônio", "SITPASS", "Manutenção Corretiva"]).map((n) => [n, norm(n)]);
    const servInfra = {}, servFora = {};
    for (let i = h.linha + 1; i < grid.length; i++) {
      const row = grid[i] || [];
      if (vazio(row[h.tipo]) && vazio(row[h.edificio])) continue;
      const est = String(row[h.estado] || "").trim() || "—";
      if (estadoExcluido(est)) { r.eliminados[est] = (r.eliminados[est] || 0) + 1; continue; }
      const cl = classeEstado(est);
      r.total++; r[cl]++;
      r.por_estado[est] = (r.por_estado[est] || 0) + 1;
      const loc = localDoEdificio(row[h.edificio]);
      const pl = (r.por_local[loc] = r.por_local[loc] || { total: 0, fechados: 0, em_curso: 0, pausados: 0, outros: 0 });
      pl.total++; pl[cl]++;
      const sv = tipoServico(row[h.tipo]);
      r.por_servico[sv] = (r.por_servico[sv] || 0) + 1;
      {
        const tn = norm(row[h.tipo]);
        const area = norm(h.area >= 0 && !vazio(row[h.area]) ? row[h.area] : String(row[h.tipo] || "").split(" - ")[0]);
        const fora = FORA.find(([, f]) => tn.includes(f) || area.includes(f));
        if (!fora && area.includes("INFRAESTRUTURA DE TRANSPORTE")) servInfra[sv] = (servInfra[sv] || 0) + 1;
        else { const k = fora ? fora[0] : (String(row[h.tipo] || "").split(" - ")[0] || "Outros").trim(); servFora[k] = (servFora[k] || 0) + 1; }
      }
      const d = h.data >= 0 ? dataISO(row[h.data]) : null;
      if (d) { if (!ini || d < ini) ini = d; if (!fim || d > fim) fim = d; }
      if (cl === "fechados") {
        if (h.sla >= 0) { const sl = norm(row[h.sla]); if (/NAO CUMPRIDO/.test(sl)) ind.sla_not++; else if (/CUMPRIDO/.test(sl)) ind.sla_ok++; }
        if (h.tFechar >= 0) { const t = parseFloat(row[h.tFechar]); if (!isNaN(t) && t >= 0) ind.tempos.push(t / 3600); }
      } else if (h.prioridade >= 0) {
        const pr = norm(row[h.prioridade]); if (pr === "URGENTE") ind.urgentes++; else if (pr === "ALTA") ind.altas++;
      }
      const ms = h.data >= 0 ? msDe(row[h.data]) : null;
      if (ms != null) ind.rep.push([String(row[iLocal >= 0 ? iLocal : h.edificio] || "") + "|" + String(row[h.tipo] || ""), ms]);
    }
    if (!r.total) throw new Error("A planilha não tem chamados.");
    // reincidência: mesmo local + mesmo tipo com outro chamado nos 30 dias anteriores (dentro do arquivo)
    let indicadores = null;
    if (h.sla >= 0 || h.tFechar >= 0 || h.prioridade >= 0) {
      const ult = {}; let reinc = 0;
      ind.rep.sort((a, b) => a[1] - b[1]).forEach(([k, ms]) => { if (ult[k] != null && ms - ult[k] <= 30 * 864e5) reinc++; ult[k] = ms; });
      const ts = ind.tempos.slice().sort((a, b) => a - b);
      const med = ts.length ? (ts.length % 2 ? ts[(ts.length - 1) / 2] : (ts[ts.length / 2 - 1] + ts[ts.length / 2]) / 2) : null;
      indicadores = {
        sla_ok: ind.sla_ok, sla_not: ind.sla_not, prazo_pct: ind.sla_ok + ind.sla_not ? (ind.sla_ok / (ind.sla_ok + ind.sla_not)) * 100 : null,
        tempo_mediana_h: med, tempo_media_h: ts.length ? ts.reduce((a, b) => a + b, 0) / ts.length : null, tempos_n: ts.length,
        urgentes_abertos: h.prioridade >= 0 ? ind.urgentes : null, altas_abertos: h.prioridade >= 0 ? ind.altas : null,
        reinc: ind.rep.length ? reinc : null, reinc_pct: ind.rep.length ? (reinc / r.total) * 100 : null,
      };
    }
    return { ...r, indicadores, servicos_infra: servInfra, servicos_fora: servFora, inicio: opcoes.inicio || ini, fim: opcoes.fim || fim, inicioDetectado: ini, fimDetectado: fim, arquivo: opcoes.arquivo || "", aba: nome };
  }

  /* ---------- equipes e "quem executou" ---------- */
  let _equipesCache = null;
  function equipesIdx() {
    if (_equipesCache) return _equipesCache;
    const pessoas = [];
    Object.entries(root.EQUIPES || {}).forEach(([equipe, nomes]) => nomes.forEach((n) => pessoas.push({ equipe, nome: nomeColaborador(n), toks: norm(n).split(" ") })));
    const porPrimeiro = {};
    pessoas.forEach((p) => (porPrimeiro[p.toks[0]] = porPrimeiro[p.toks[0]] || []).push(p));
    return (_equipesCache = { pessoas, porPrimeiro });
  }
  // nome qualquer -> pessoa da lista (nome completo, ou parte dele: "MARCOS CAMPOS")
  function pessoaDaLista(nome) {
    const t = norm(nome).split(" ").filter(Boolean);
    if (!t.length) return null;
    const { pessoas } = equipesIdx();
    return pessoas.find((p) => p.toks.join(" ") === t.join(" ")) ||
      (t.length >= 2 ? pessoas.find((p) => t.every((x) => p.toks.includes(x)) && p.toks[0] === t[0]) : null) || null;
  }
  function equipeDe(nome) { const p = pessoaDaLista(nome); return p ? p.equipe : "Outros"; }
  function nomeCanonico(nome) { const p = pessoaDaLista(nome); return p ? p.nome : nomeColaborador(nome); }

  // procura "Realizado/Feito/Concluído/Executado ... <nome>" na descrição do estado
  function detectarExecutor(descricao) {
    const d = norm(descricao).replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
    if (!d) return null;
    const toks = d.split(" ");
    const verbos = (root.PALAVRAS_EXECUCAO || ["REALIZAD", "FEIT", "CONCLUID", "EXECUTAD"]).map(norm);
    const { porPrimeiro } = equipesIdx();
    for (let i = 0; i < toks.length; i++) {
      if (!verbos.some((v) => toks[i].startsWith(v))) continue;
      for (let j = i + 1; j <= Math.min(toks.length - 1, i + 6); j++) {
        const cands = porPrimeiro[toks[j]];
        if (!cands) continue;
        if (cands.length === 1) return cands[0].nome;
        const seg = toks[j + 1];
        const um = seg && cands.filter((p) => p.toks.includes(seg));
        if (um && um.length === 1) return um[0].nome;
      }
    }
    return null;
  }

  // produtividade a partir da lista de chamados do relatório:
  // conta 1 por chamado ATENDIDO (Fechado), pelo "Fechado por"; nomes da lista EXCLUIR_PRODUTIVIDADE ficam fora
  function producaoDeChamados(chamados, ano, mes) {
    const cont = {}, fora = {}, pelaDesc = {}, foraCredit = {};
    let semNome = 0;
    chamados.forEach((c) => {
      if (situacao(c.estado) !== "atendido") return;
      if (c.escopo && !String(c.escopo).split(",").includes("producao")) return;
      // quem executou (pela descrição do estado) tem preferência sobre quem fechou
      const exec = c.executado_por || (c.descricao ? detectarExecutor(c.descricao) : null);
      if (exec) {
        const fp = vazio(c.fechado_por) ? "" : nomeCanonico(c.fechado_por);
        cont[exec] = (cont[exec] || 0) + 1;
        if (exec !== fp) { pelaDesc[exec] = (pelaDesc[exec] || 0) + 1; if (fp && ehExcluido(fp)) foraCredit[fp] = (foraCredit[fp] || 0) + 1; }
        return;
      }
      if (vazio(c.fechado_por)) { semNome++; return; }
      const nome = nomeCanonico(c.fechado_por);
      if (ehExcluido(nome)) { fora[nome] = (fora[nome] || 0) + 1; return; }
      cont[nome] = (cont[nome] || 0) + 1;
    });
    const itens = Object.entries(cont).sort((a, b) => b[1] - a[1]).map(([colaborador, quantidade], i) => ({ colaborador, quantidade, obs: pelaDesc[colaborador] ? `${pelaDesc[colaborador]} pela descrição do estado` : "", ordem: i }));
    return { ano, mes, itens, excluidos: fora, semNome, pelaDescricao: Object.values(pelaDesc).reduce((a, b) => a + b, 0), creditadosDeExcluidos: foraCredit };
  }

  // chamado eliminado -> chamado do relatório (para inclusão manual)
  function chamadoDeEliminado(e) {
    return { id_chamado: e.id_chamado ? String(e.id_chamado) : "", prioridade: e.prioridade || "", tipo: e.tipo || "", servico: e.servico || tipoServico(e.tipo),
      edificio: e.edificio || "", local: e.local || localDoEdificio(e.edificio), estado: e.estado || "", resolucao: e.resolucao || "", sla: e.sla || "",
      data_reporte: e.data_reporte || null, fechado_em: e.fechado_em || null, tempo_iniciar: e.tempo_iniciar ?? null, tempo_fechar: e.tempo_fechar ?? null, fechado_por: e.fechado_por || "",
      executado_por: situacao(e.estado) === "atendido" ? detectarExecutor(e.descricao) : null };
  }
  // linha eliminada no formato de gravação
  function eliminadoParaGravar(l) {
    return { id_chamado: l.id_chamado || (l.id != null && l.id !== "" ? String(l.id).trim() : null), motivo: l._motivo || "", tipo: l.tipo || "",
      servico: l._servico || l.servico || tipoServico(l.tipo), edificio: l.edificio || "", local: l.local || localDoEdificio(l.edificio),
      estado: l.estado || "", resolucao: l.resolucao || "", sla: l.sla || "", fechado_por: l.fechado_por || "", descricao: l.descricao || "", prioridade: l.prioridade || "",
      data_reporte: l.data_reporte || null, fechado_em: l.fechado_em || null, tempo_iniciar: l.tempo_iniciar ?? null, tempo_fechar: l.tempo_fechar ?? null };
  }

  const api = { detectarExecutor, equipeDe, nomeCanonico, producaoDeChamados, chamadoDeEliminado, eliminadoParaGravar, nomeColaborador, ehExcluidoProd: ehExcluido, calcular, estadoExcluido, motivoExclusao, situacao, analisarSemanal, classeEstado, analisar, analisarArquivo, analisarExportacao, analisarPartes, tipoDaAba, lerResumo, lerProducao, localDoEdificio, tipoServico, localPadrao, norm, MESES_PT };
  root.Parser = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
