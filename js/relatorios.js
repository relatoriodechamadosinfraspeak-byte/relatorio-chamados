/* ============================================================
   RELATÓRIOS PARA BAIXAR (PDF e Excel) no formato das planilhas
   mensais: Índice de Atendimento (Chamados por Local), SLA,
   Tipos de Serviço e Produtividade.

   • A ORDEM dos quadros segue as planilhas modelo. Para mudar,
     edite as listas LAYOUT_* abaixo (use o nome do local como
     aparece no sistema). null = espaço vazio;
     "CONSOLIDADO" = quadro do total.
   • Locais que aparecerem nos dados e não estiverem na lista
     entram no final, automaticamente.
   ============================================================ */
(function () {
  /* ---------- layouts (iguais às planilhas modelo) ---------- */
  const LAYOUT_LOCAIS = {
    colunas: 6,
    quadros: [
      "BANDEIRAS", "GYN VIVA", "PRAÇA A", "CRUZEIRO", "H.PINHEIRO", "EST. BRT NS",
      "GARAVELO", "V.CRUZ", "BIBLIA", "V.JARDIM", "PA'S", "LOJA SITPASS",
      "MARANATA", "NEROPOLIS", "N.MUNDO", "R.BOSQUE", "EST. BRT LO", "SEDE",
      "ARAGUAIA", "GOIANIRA", "S.CANEDO", "P.GARCIA", "SET", "GALPÃO",
      "V.BRASILIA", "P.PELAGIO", "TRINDADE", "CONSOLIDADO", null, null,
      "P.OESTE", "DERGO", "ISIDORIA",
    ],
    rotulos: { "V.CRUZ": "V. CRUZ", "N.MUNDO": "N. MUNDO", "R.BOSQUE": "R. BOSQUE", "S.CANEDO": "S. CANEDO", "P.GARCIA": "P. GARCIA", "H.PINHEIRO": "H. PINHEIRO" },
  };
  const LAYOUT_SLA = {
    colunas: 5,
    quadros: [
      "BANDEIRAS", "GARAVELO", "MARANATA", "ARAGUAIA", "V.BRASILIA",
      "P.OESTE", "GYN VIVA", "V.CRUZ", "NEROPOLIS", "GOIANIRA",
      "P.PELAGIO", "DERGO", "PRAÇA A", "BIBLIA", "N.MUNDO",
      "S.CANEDO", "TRINDADE", "ISIDORIA", "CRUZEIRO", "V.JARDIM",
      "R.BOSQUE", "P.GARCIA", "H.PINHEIRO", "PA'S", "EST. BRT LO",
      "EST. BRT NS", "LOJA SITPASS", "SEDE", "SET", "GALPÃO",
      null, null, null, null, "CONSOLIDADO",
    ],
    rotulos: LAYOUT_LOCAIS.rotulos,
  };
  const LAYOUT_TIPOS = {
    colunas: 6,
    quadros: [
      "BANDEIRAS", "ISIDORIA", "V.CRUZ", "GARAVELO", "CRUZEIRO", null,
      "NEROPOLIS", "MARANATA", "V.JARDIM", "GOIANIRA", "ARAGUAIA", null,
      "R.BOSQUE", "P.PELAGIO", "V.BRASILIA", "P.GARCIA", "DERGO", null,
      "P.OESTE", "H.PINHEIRO", "PRAÇA A", "GYN VIVA", "PA'S", null,
      "BIBLIA", "EST. BRT LO", "EST. BRT NS", "LOJA SITPASS", "SEDE", null,
      "TRINDADE", "S.CANEDO", "N.MUNDO", "SET", "GALPÃO", "CONSOLIDADO",
    ],
    rotulos: { "V.CRUZ": "V. CRUZ", "R.BOSQUE": "R. BOSQUE", "S.CANEDO": "S. CANEDO", "P.GARCIA": "P. GARCIA", "H.PINHEIRO": "H. PINHEIRO",
      "V.BRASILIA": "VILA BRASILIA", "EST. BRT LO": "ESTAÇÕES BRT L-O", "EST. BRT NS": "ESTAÇÕES BRT N-S", "SEDE": "SEDE REDEMOB" },
  };

  /* ---------- cores das planilhas modelo ---------- */
  const COR = {
    titulo: "F8CBAD", verde: "7AB51D", branco: "FFFFFF", total: "F4B084",
    slaOk: "B4C6E7", slaNot: "FFD966", amareloClaro: "FFE699",
    verdeEsc: "548235", verdeClaro: "A9D08E", azulClaro: "BDD7EE", azulCab: "8EA9DB",
  };

  const MESES_CAP = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const MESES = ["JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];
  const pctNum = (a, b) => (b ? a / b : 0);

  /* ============ modelo de planilha (usado pelo PDF e pelo Excel) ============ */
  function novaFolha(orientacao) {
    return { orientacao, cel: {}, merges: [], larg: {}, alt: {}, maxR: 1, maxC: 1, quebras: [], paginar: false };
  }
  function por(f, r, c, v, e) {
    f.cel[r + ":" + c] = { v, e: e || {} };
    f.maxR = Math.max(f.maxR, r); f.maxC = Math.max(f.maxC, c);
  }
  const larguraTexto = (s, tam) => String(s).length * (tam || 12) / 11 * 1.18 + 3;

  /* quadro de 2 colunas: cabeçalho (nome | MÊS) e linhas rótulo | valor */
  function quadro(f, r0, c0, titulo, mesUp, linhas, opc) {
    const o = opc || {};
    const alinhaRot = o.alinhaRot || "right";
    const n = linhas.length;
    const borda = (i, lado) => {
      // contorno grosso, divisões internas finas
      const ult = i === n; // índice 0 = cabeçalho
      return { t: i <= 1 ? "medium" : "thin", b: i === 0 || ult ? "medium" : "thin", l: lado === 0 ? "medium" : "thin", r: lado === 1 ? "medium" : "thin" };
    };
    por(f, r0, c0, titulo, { b: 1, sz: 12, al: "center", bd: borda(0, 0), fill: o.fillTitulo, i: !!o.fillTitulo, ...(o.estTitulo || {}) });
    por(f, r0, c0 + 1, mesUp, { b: 1, sz: 12, al: "center", fill: COR.verde, cor: COR.branco, bd: borda(0, 1) });
    linhas.forEach((ln, k) => {
      const i = k + 1;
      por(f, r0 + i, c0, ln.rot, { i: 1, sz: 12, al: alinhaRot, bd: borda(i, 0), ...(ln.er || {}) });
      por(f, r0 + i, c0 + 1, ln.val, { sz: 12, al: "center", bd: borda(i, 1), ...(ln.ev || {}) });
    });
    f.larg[c0] = Math.max(f.larg[c0] || 0, larguraTexto(titulo, 12), ...linhas.map((ln) => larguraTexto(ln.rot, (ln.er && ln.er.sz) || 12)));
    f.larg[c0 + 1] = Math.max(f.larg[c0 + 1] || 0, 14);
    return n + 1;
  }

  /* distribui os quadros na grade (2 colunas cada + 1 de espaço) */
  function grade(f, layout, extras, desenhar, alturaQuadro, alturaConsol) {
    const lista = [...layout.quadros];
    if (extras.length) {
      // completa a última linha e segue para as próximas
      const resto = lista.length % layout.colunas;
      if (resto) for (let i = resto; i < layout.colunas; i++) lista.push(null);
      // usa espaços vazios que sobraram (exceto ao lado do consolidado)
      extras.forEach((x) => lista.push(x));
    }
    const linhasGrade = Math.ceil(lista.length / layout.colunas);
    let r = 3;
    for (let lg = 0; lg < linhasGrade; lg++) {
      const doGrupo = lista.slice(lg * layout.colunas, (lg + 1) * layout.colunas);
      let alt = 0;
      doGrupo.forEach((nome, ci) => {
        if (!nome) return;
        const c = 2 + ci * 3;
        alt = Math.max(alt, desenhar(nome, r, c));
      });
      if (!alt) alt = alturaQuadro;
      r += alt + 1;
    }
    // larguras das colunas de espaço
    for (let ci = 0; ci < layout.colunas - 1; ci++) f.larg[4 + ci * 3] = 4;
    f.larg[1] = 3;
    return r;
  }

  function titulo(f, texto, ultimaCol, tam) {
    for (let c = 2; c <= ultimaCol; c++) por(f, 2, c, c === 2 ? texto : "", { b: 1, sz: tam || 16, al: "center", fill: COR.titulo, bd: { t: "medium", b: "medium", l: c === 2 ? "medium" : null, r: c === ultimaCol ? "medium" : null } });
    f.merges.push([2, 2, 2, ultimaCol]);
    f.alt[2] = 22;
  }

  function extrasDe(layout, locais, temDado) {
    const conhecidos = new Set(layout.quadros.filter(Boolean));
    return locais.filter((l) => !conhecidos.has(l.local) && temDado(l)).map((l) => l.local)
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
  }
  const rotuloDe = (layout, nome) => layout.rotulos[nome] || nome;

  /* ================== 1) CHAMADOS POR LOCAL (Índice de Atendimento) ================== */
  function folhaLocais(m, locais) {
    const f = novaFolha("landscape"), mesUp = m.geral ? `GERAL ${m.ano}` : MESES[m.mes - 1];
    const idx = {}; locais.forEach((l) => (idx[l.local] = l));
    const tot = locais.reduce((t, l) => ({ a: t.a + (l.abertos || 0), at: t.at + (l.atendidos || 0), p: t.p + (l.pendentes || 0) }), { a: 0, at: 0, p: 0 });
    const extras = extrasDe(LAYOUT_LOCAIS, locais, (l) => l.abertos);
    grade(f, LAYOUT_LOCAIS, extras, (nome, r, c) => {
      if (nome === "CONSOLIDADO") {
        return quadro(f, r, c, "CONSOLIDADO", mesUp, [
          { rot: "ABERTO", val: tot.a }, { rot: "ATENDIDO", val: tot.at }, { rot: "PENDENTE", val: tot.p },
          { rot: "TOTAL", val: pctNum(tot.at, tot.a), er: { b: 1, sz: 16, fill: COR.total }, ev: { pct: 1 } },
        ], { alinhaRot: "center" });
      }
      const l = idx[nome] || {};
      return quadro(f, r, c, rotuloDe(LAYOUT_LOCAIS, nome), mesUp, [
        { rot: "ABERTO", val: l.abertos || 0 }, { rot: "ATENDIDO", val: l.atendidos || 0 }, { rot: "PENDENTE", val: l.pendentes || 0 },
      ], { alinhaRot: "center" });
    }, 4);
    titulo(f, m.geral ? `CHAMADOS - ${mesUp}` : `CHAMADOS - ${mesUp} ${m.ano}`, 2 + (LAYOUT_LOCAIS.colunas - 1) * 3 + 1);
    return f;
  }

  /* ================== 2) SLA ================== */
  function folhaSla(m, locais) {
    const f = novaFolha("landscape"), mesUp = m.geral ? `GERAL ${m.ano}` : MESES[m.mes - 1];
    const idx = {}; locais.forEach((l) => (idx[l.local] = l));
    const T = locais.reduce((t, l) => ({ a: t.a + (l.abertos || 0), ok: t.ok + (l.sla_ok || 0), not: t.not + (l.sla_not || 0) }), { a: 0, ok: 0, not: 0 });
    const extras = extrasDe(LAYOUT_SLA, locais, (l) => l.abertos || (l.sla_ok || 0) + (l.sla_not || 0));
    grade(f, LAYOUT_SLA, extras, (nome, r, c) => {
      if (nome === "CONSOLIDADO") {
        return quadro(f, r, c, "CONSOLIDADO", mesUp, [
          { rot: "TOTAL CHAMADOS ABERTOS", val: T.a, er: { b: 1, fill: COR.slaOk } },
          { rot: "TOTAL CHAMADOS FECHADOS SLA OK", val: T.ok + T.not, er: { b: 1, fill: COR.verdeEsc, cor: COR.branco }, ev: { fill: COR.verdeClaro } },
          { rot: "SLA Cumprido", val: T.ok, er: { fill: COR.amareloClaro }, ev: { b: 1, fill: COR.slaOk } },
          { rot: "SLA Não Cumprido", val: T.not, er: { fill: COR.amareloClaro }, ev: { b: 1, fill: COR.slaNot } },
          { rot: "%(PORCENTAGEM)", val: pctNum(T.ok, T.ok + T.not), er: { b: 1, sz: 16, fill: COR.total }, ev: { pct: 1 } },
        ]);
      }
      const l = idx[nome] || {}, ok = l.sla_ok || 0, not = l.sla_not || 0;
      return quadro(f, r, c, rotuloDe(LAYOUT_SLA, nome), mesUp, [
        { rot: "ABERTO", val: l.abertos || 0 }, { rot: "FECHADO", val: ok + not },
        { rot: "SLA OK", val: ok, ev: { b: 1, fill: COR.slaOk } }, { rot: "SLA NOT", val: not, ev: { b: 1, fill: COR.slaNot } },
        { rot: "%(PORCENTAGEM)", val: pctNum(ok, ok + not), ev: { pct: 1 } },
      ]);
    }, 6);
    titulo(f, m.geral ? `SLA - ${mesUp}` : `SLA MÊS ${mesUp} ${m.ano}`, 2 + (LAYOUT_SLA.colunas - 1) * 3 + 1);
    return f;
  }

  /* ================== 3) TIPOS DE SERVIÇO ================== */
  function folhaTipos(m, locais, tiposLista, consol) {
    const f = novaFolha(consol ? "portrait" : "landscape"), mesUp = m.geral ? `GERAL ${m.ano}` : MESES[m.mes - 1];
    const idx = {}; locais.forEach((l) => (idx[l.local] = l));
    const tipos = tiposLista && tiposLista.length ? tiposLista : (window.TIPOS_SERVICO || []);
    const totTipos = {}; tipos.forEach((t) => (totTipos[t] = 0));
    locais.forEach((l) => tipos.forEach((t) => (totTipos[t] += (l.tipos || {})[t] || 0)));
    const extras = extrasDe(LAYOUT_TIPOS, locais, (l) => Object.values(l.tipos || {}).some((v) => v));
    // modelo antigo: dois consolidados (principal com "Outros" + CONSOLIDADO "Outros")
    const layout = consol ? { ...LAYOUT_TIPOS, quadros: [...LAYOUT_TIPOS.quadros, null, null, null, null, null, "CONSOLIDADO_OUTROS"] } : LAYOUT_TIPOS;
    grade(f, layout, extras, (nome, r, c) => {
      if (nome === "CONSOLIDADO" && consol) {
        const totOut = consol.outros.reduce((s, t) => s + totTipos[t], 0);
        const tt = tipos.reduce((s, t) => s + totTipos[t], 0);
        return quadro(f, r - 1, c, "CONSOLIDADO", mesUp, [
          ...consol.principal.map((t) => ({ rot: t, val: totTipos[t] })), { rot: "Outros", val: totOut, er: { b: 1 } },
          { rot: "Total Chamados", val: tt, er: { b: 1, sz: 14, fill: COR.azulClaro } },
        ], { fillTitulo: COR.total, estTitulo: { sz: 14, al: "right" } }) - 1;
      }
      if (nome === "CONSOLIDADO_OUTROS") {
        const totOut = consol.outros.reduce((s, t) => s + totTipos[t], 0);
        return quadro(f, r, c, 'CONSOLIDADO "Outros"', mesUp, [
          ...consol.outros.map((t) => ({ rot: t, val: totTipos[t] })),
          { rot: "Total Chamados", val: totOut, er: { b: 1, sz: 14, fill: COR.titulo } },
        ], { fillTitulo: COR.titulo, estTitulo: { sz: 13, al: "right" } });
      }
      if (nome === "CONSOLIDADO") {
        const tt = tipos.reduce((s, t) => s + totTipos[t], 0);
        // o consolidado começa uma linha acima, como no modelo
        return quadro(f, r - 1, c, "CONSOLIDADO", mesUp, [
          ...tipos.map((t) => ({ rot: t, val: totTipos[t] })),
          { rot: "TOTAL", val: tt, er: { b: 1, sz: 16, fill: COR.azulClaro } },
        ], { fillTitulo: COR.total, estTitulo: { sz: 14, al: "right" } }) - 1;
      }
      const l = idx[nome] || {};
      return quadro(f, r, c, rotuloDe(LAYOUT_TIPOS, nome), mesUp, tipos.map((t) => ({ rot: t, val: (l.tipos || {})[t] || 0, ev: { sz: 11 } })));
    }, tipos.length + 1);
    titulo(f, m.geral ? `TIPOS DE SERVIÇO - ${mesUp}` : `TIPOS DE SERVIÇO ${mesUp} ${m.ano}`, 2 + (LAYOUT_TIPOS.colunas - 1) * 3 + 1, 14);
    return f;
  }

  /* ================== 5) ESTAÇÕES BRT ================== */
  /* modelo "Relatório de Manutenção - BRT": 2 colunas de quadros, folha em pé,
     cada quadro com "TIPOS DE SERVIÇO" em cima. Blocos: {nome, valores:{tipo:n}, rotulo?, consol?} */
  function folhaQuadrosBrt(titulo, mesUp, tipos, blocos, finais, lado) {
    const f = novaFolha("portrait");
    const passo = tipos.length + 5; // rótulo + cabeçalho + tipos + TOTAL (consolidado) + 2 de espaço
    const bdq = (i, n, lado) => ({ t: i === 0 ? "medium" : "thin", b: i === n - 1 ? "medium" : "thin", l: lado === 0 ? "medium" : "thin", r: lado === 1 ? "medium" : "thin" });
    function bloco(b, r, c) {
      const consol = !!b.consol;
      const rotulo = b.rotulo === undefined ? (consol ? null : "TIPOS DE SERVIÇO") : b.rotulo;
      if (rotulo) {
        for (let k = 0; k < 2; k++) por(f, r, c + k, k === 0 ? rotulo : "", { b: 1, sz: 14, al: "center", bd: { t: "medium", b: "medium", l: k === 0 ? "medium" : null, r: k === 1 ? "medium" : null } });
        f.merges.push([r, c, r, c + 1]); f.alt[r] = 19.5;
      }
      const rc = r + 1;
      por(f, rc, c, consol ? "CONSOLIDADO" : b.nome.toUpperCase(), { b: 1, sz: 12, al: "center", fill: consol ? COR.total : null, bd: { t: "medium", b: "medium", l: "medium", r: "medium" } });
      por(f, rc, c + 1, mesUp, { b: 1, sz: 12, al: "center", fill: COR.verde, cor: COR.branco, bd: { t: "medium", b: "medium", l: "medium", r: "medium" } });
      f.alt[rc] = 16.5;
      const linhas = tipos.map((t) => [t, (b.valores || {})[t] || 0]);
      if (consol) linhas.push(["TOTAL", tipos.reduce((s2, t) => s2 + ((b.valores || {})[t] || 0), 0)]);
      linhas.forEach(([rot, v], i) => {
        const ult = consol && i === linhas.length - 1;
        por(f, rc + 1 + i, c, rot, { sz: 12, b: ult ? 1 : 0, i: ult ? 0 : 1, al: "right", fill: ult ? COR.azulClaro : null, bd: bdq(i, linhas.length, 0) });
        por(f, rc + 1 + i, c + 1, v, { sz: 11, b: ult ? 1 : 0, al: "center", bd: bdq(i, linhas.length, 1) });
      });
    }
    for (let c = 2; c <= 6; c++) por(f, 2, c, c === 2 ? titulo : "", { b: 1, sz: 18, al: "center", fill: COR.titulo, bd: { t: "medium", b: "medium", l: c === 2 ? "medium" : null, r: c === 6 ? "medium" : null } });
    f.merges.push([2, 2, 2, 6]); f.alt[2] = 37.5;
    const r0 = 3;
    // quadros dos locais: desce a 1ª coluna, depois a 2ª
    const porColuna = Math.ceil(blocos.length / 2);
    if (lado) blocos.forEach((b, k) => bloco(b, r0 + Math.floor(k / 2) * passo, 2 + (k % 2) * 3)); // lado a lado, na ordem da lista
    else [blocos.slice(0, porColuna), blocos.slice(porColuna)].forEach((col, ci) => col.forEach((b, k) => bloco(b, r0 + k * passo, 2 + ci * 3)));
    // consolidados no fim, lado a lado
    const fin = finais || [];
    for (let k = 0; k < fin.length; k++) bloco(fin[k], r0 + (porColuna + Math.floor(k / 2)) * passo, 2 + (k % 2) * 3);
    const linhasQuadro = porColuna + Math.ceil(fin.length / 2);
    const nPag = Math.ceil(linhasQuadro / 7), porPag = Math.ceil(linhasQuadro / nPag); // páginas equilibradas
    for (let k = porPag; k < linhasQuadro; k += porPag) f.quebras.push(r0 + k * passo - 1);
    const larg = Math.max(30, ...blocos.concat(fin).map((b) => larguraTexto(String(b.nome || "").toUpperCase(), 12)), ...fin.map((b) => larguraTexto(b.rotulo || "", 14)));
    f.larg = { 1: 7.3, 2: larg, 3: 14, 4: 4, 5: larg, 6: 14 };
    f.paginar = f.quebras.length > 0;
    return f;
  }
  const somaTipos = (estacoes, tipos) => { const o = {}; tipos.forEach((t) => (o[t] = 0)); Object.values(estacoes || {}).forEach((x) => tipos.forEach((t) => (o[t] += x[t] || 0))); return o; };
  const mesUpBrt = (m) => (m.geral ? `GERAL ${m.ano}` : MESES[m.mes - 1]);

  function folhaBrt(m, linha, nomeLinha, grupos, estacoes, tipos) {
    const nomes = grupos.flatMap((g) => g.nomes);
    const blocos = nomes.map((n) => ({ nome: n, valores: estacoes[n] || {} }));
    blocos.push({ consol: true, valores: somaTipos(estacoes, tipos) });
    return folhaQuadrosBrt(`TERMINAIS E ESTAÇÕES ${nomeLinha.toUpperCase().replace(/\s*-\s*/, " / ")}`, mesUpBrt(m), tipos, blocos, []);
  }

  /* "Consolidado Geral - Mês": os dois BRT no mesmo relatório + consolidado de cada um e o geral */
  function folhaBrtConsolidado(m, linhas, tipos) {
    const blocos = [], finais = [], geral = {};
    tipos.forEach((t) => (geral[t] = 0));
    linhas.forEach((L) => {
      L.grupos.flatMap((g) => g.nomes).forEach((n) => blocos.push({ nome: n, valores: L.estacoes[n] || {} }));
      const v = somaTipos(L.estacoes, tipos);
      tipos.forEach((t) => (geral[t] += v[t]));
      finais.push({ consol: true, rotulo: L.nome.toUpperCase(), valores: v });
    });
    finais.push({ consol: true, rotulo: "GERAL (OS DOIS BRT)", valores: geral });
    const mesNome = m.geral ? `Geral ${m.ano}` : MESES_CAP[m.mes - 1];
    return folhaQuadrosBrt(`Consolidado Geral - ${mesNome}`, mesUpBrt(m), tipos, blocos, finais, true);
  }

  /* ================== 6) GERAL BRT (os dois eixos) ================== */
  function tabelaSimples(f, r0, titulo, cab, linhas, rodape) {
    const nc = cab.length, c0 = 2;
    for (let c = 0; c < nc; c++) por(f, r0, c0 + c, c === 0 ? titulo : "", { b: 1, sz: 13, al: "center", fill: COR.titulo, bd: { t: "medium", b: "medium", l: c === 0 ? "medium" : null, r: c === nc - 1 ? "medium" : null } });
    f.merges.push([r0, c0, r0, c0 + nc - 1]);
    cab.forEach((t, c) => por(f, r0 + 1, c0 + c, t, { b: 1, sz: 12, al: c ? "center" : "left", fill: c ? COR.verde : COR.azulCab, cor: c ? COR.branco : null, bd: { t: "medium", b: "medium", l: c === 0 ? "medium" : "thin", r: c === nc - 1 ? "medium" : "thin" } }));
    const todas = [...linhas, rodape];
    todas.forEach((ln, i) => {
      const ult = i === todas.length - 1;
      ln.forEach((v, c) => por(f, r0 + 2 + i, c0 + c, v, { sz: 12, b: ult || c === nc - 1 ? 1 : 0, i: c === 0 && !ult ? 1 : 0, al: c ? "center" : "left", fill: ult ? COR.azulClaro : null,
        bd: { t: ult ? "medium" : "thin", b: ult ? "medium" : "thin", l: c === 0 ? "medium" : "thin", r: c === nc - 1 ? "medium" : "thin" } }));
    });
    cab.forEach((t, c) => (f.larg[c0 + c] = Math.max(f.larg[c0 + c] || 0, c ? 20 : 30, larguraTexto(t, 12), ...todas.map((ln) => larguraTexto(ln[c], 12)))));
    f.alt[r0] = 20;
    return r0 + 2 + todas.length + 1;
  }
  function folhaBrtGeral(d) {
    const f = novaFolha("portrait"), m = d.mes, MES_NOMES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    const soma = (arr) => arr.reduce((a, b) => a + b, 0);
    const nc = d.nomes.length + 2;
    for (let c = 2; c < 2 + nc; c++) por(f, 2, c, c === 2 ? `CHAMADOS POR ESTAÇÃO — GERAL BRT — ${d.rotulo}` : "", { b: 1, sz: 16, al: "center", fill: COR.total, bd: { t: "medium", b: "medium", l: c === 2 ? "medium" : null, r: c === 1 + nc ? "medium" : null } });
    f.merges.push([2, 2, 2, 1 + nc]); f.alt[2] = 24;
    let r = 4;
    r = tabelaSimples(f, r, `MÊS A MÊS — ${m.ano}`, ["Mês", ...d.nomes, "Total"],
      d.meses.map((x) => [MES_NOMES[x.mes - 1], ...x.vals, soma(x.vals)]),
      ["TOTAL", ...d.nomes.map((_, i) => soma(d.meses.map((x) => x.vals[i]))), soma(d.meses.map((x) => soma(x.vals)))]);
    r = tabelaSimples(f, r, `TIPOS DE SERVIÇO — ${d.rotulo}`, ["Tipo", ...d.nomes, "Total"],
      d.tipos.map((x) => [x.t, ...x.vals, soma(x.vals)]),
      ["TOTAL", ...d.nomes.map((_, i) => soma(d.tipos.map((x) => x.vals[i]))), soma(d.tipos.map((x) => soma(x.vals)))]);
    const tg = soma(d.grupos.map((g) => g.v));
    tabelaSimples(f, r, `POR TERMINAL (com as estações do grupo) — ${d.rotulo}`, ["Grupo", "BRT", "Chamados", "%"].slice(0, nc).concat(nc > 4 ? Array(nc - 4).fill("") : []),
      d.grupos.map((g) => { const ln = [g.t, g.linha, g.v, tg ? g.v / tg : 0]; while (ln.length < nc) ln.push(""); return ln; }),
      (() => { const ln = ["TOTAL", "", tg, tg ? 1 : 0]; while (ln.length < nc) ln.push(""); return ln; })());
    // coluna de % da última tabela
    Object.entries(f.cel).forEach(([k, cel]) => { const [rr, cc] = k.split(":").map(Number); if (rr > r + 1 && cc === 5 && typeof cel.v === "number") cel.e.pct = 1; });
    f.larg[1] = 3;
    return f;
  }

  /* ================== 7) ESTOQUE CIMI ================== */
  function folhaEstoque(d) {
    const f = novaFolha("portrait");
    const AZ = "9BC2E6";
    const caixa = (r, c1, c2, v, e) => {
      for (let c = c1; c <= c2; c++) por(f, r, c, c === c1 ? v : "", { b: 1, sz: 14, al: "center", ...e, bd: { t: "medium", b: "medium", l: c === c1 ? "medium" : null, r: c === c2 ? "medium" : null } });
      if (c2 > c1) f.merges.push([r, c1, r, c2]);
    };
    const [cA, cM, cZ] = d.balanco ? [2, 6, 10] : [2, 3, 5];
    caixa(2, cA, cZ, `CIMI - ${d.rotulo}`, { fill: COR.total, sz: 16 });
    caixa(3, cA, cM, "ENTRADA", { fill: AZ }); caixa(3, cM + 1, cZ, "SAIDA", { fill: AZ });
    caixa(4, cA, cM, d.entrada == null ? "não enviado" : d.entrada, { brl: 1, sz: 16 }); caixa(4, cM + 1, cZ, d.saida == null ? "não enviado" : d.saida, { brl: 1, sz: 16 });
    caixa(5, cA, cZ, "SALDO EM ESTOQUE", { fill: COR.total, sz: 15 });
    caixa(6, cA, cZ, d.saldo == null ? "não enviado" : d.saldo, { brl: 1, sz: 18 });
    f.alt[2] = 24; f.alt[3] = 20; f.alt[4] = 30; f.alt[5] = 22; f.alt[6] = 40;
    f.larg[1] = 3; f.larg[2] = 20; f.larg[3] = 22; f.larg[4] = 22;
    let r = 8;
    const B = d.balanco;
    if (!B) {
      const cab = ["Mês", "Entrada", "Saída", "Saldo em estoque"];
      cab.forEach((t, i) => por(f, r, 2 + i, t, { b: 1, sz: 12, al: i ? "center" : "left", fill: i ? COR.verde : COR.azulCab, cor: i ? COR.branco : null, bd: { t: "medium", b: "medium", l: i === 0 ? "medium" : "thin", r: i === 3 ? "medium" : "thin" } }));
      d.meses.forEach((x, k) => { r++; [x.n, x.e, x.s, x.t].forEach((v, i) => por(f, r, 2 + i, v == null ? "—" : v, { sz: 12, brl: i ? 1 : 0, al: i ? "right" : "left", i: i === 0 ? 1 : 0, bd: { t: "thin", b: k === d.meses.length - 1 ? "medium" : "thin", l: i === 0 ? "medium" : "thin", r: i === 3 ? "medium" : "thin" } })); });
      f.larg[5] = 24; return f;
    }
    // ----- balanço geral / do mês -----
    const R = B.resumo, VERM = "F8D7D5", VERDE = "DDEFCB";
    // resumo do ano (igual ao modelo: entradas, saídas, saldo e a diferença)
    if (!B.mesSel && R.ultimo && R.informado != null) {
      const mN = MESES_CAP[R.ultimo.mes - 1].toLowerCase();
      const mov = Math.round((R.entradasAte - R.saidasAte) * 100) / 100, dif = Math.round((R.informado - mov) * 100) / 100;
      const lado = dif > 0 ? "a mais" : dif < 0 ? "a menos" : "";
      for (let c = 2; c <= 10; c++) por(f, r, c, c === 2 ? "RESUMO DO ANO" : "", { b: 1, sz: 13, al: "center", fill: COR.total, bd: { t: "medium", b: "medium", l: c === 2 ? "medium" : null, r: c === 10 ? "medium" : null } });
      f.merges.push([r, 2, r, 10]); f.alt[r] = 21;
      const L = [[`Total das entradas até ${mN}`, R.entradasAte], [`Total das saídas até ${mN}`, R.saidasAte], ["Entradas − saídas", mov], [`Saldo em estoque até ${mN}`, R.informado], ["Divergência", `${Math.abs(dif).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} ${lado} em estoque`]];
      L.forEach(([t, v], k) => {
        r++;
        const ult = k === L.length - 1, div = ult && Math.abs(dif) > B.tol;
        for (let c = 2; c <= 10; c++) por(f, r, c, c === 2 ? t : c === 8 ? v : "", { sz: 12, b: ult || k === 3 ? 1 : 0, brl: c === 8 && typeof v === "number" ? 1 : 0, al: c <= 7 ? "left" : "right", cor: div ? "B3261E" : null,
          fill: ult ? (div ? VERM : VERDE) : null, bd: { t: "thin", b: ult ? "medium" : "thin", l: c === 2 ? "medium" : c === 8 ? "thin" : null, r: c === 7 ? "thin" : c === 10 ? "medium" : null } });
        f.merges.push([r, 2, r, 7], [r, 8, r, 10]);
      });
      if (Math.abs(dif) > B.tol) { r++; por(f, r, 2, `Deu uma divergência de ${Math.abs(dif).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} ${lado} em estoque, possivelmente por falta de baixa ou falha no sistema de entrada e saída.`, { sz: 10, i: 1, cor: "B3261E" }); f.merges.push([r, 2, r, 10]); }
      r += 2;
    }
    const Lsel = B.mesSel ? B.linhas.find((l) => l.mes === B.mesSel) : null;
    const mU = R.ultimo ? MESES_CAP[R.ultimo.mes - 1] : "";
    const anoD = R.primeiro ? R.primeiro.ano - 1 : "";
    let formula = null, passos = null, divTopo = false;
    if (Lsel) {
      if (Lsel.ant != null) {
        const antN = Lsel.mes === 1 ? `Dezembro/${Lsel.ano - 1}` : MESES_CAP[Lsel.mes - 2];
        formula = ["Saldo anterior + Entrada = Subtotal · Subtotal − Saída = Saldo calculado"];
        passos = [[`Saldo ${antN}`, Lsel.ant], ["+ Entrada do mês", Lsel.e], ["= Subtotal", Lsel.sub], ["− Saída do mês", Lsel.s], ["= Saldo calculado", Lsel.calc], ["Saldo enviado", Lsel.t], ["Divergência", Lsel.dif]];
        divTopo = Lsel.dif != null && Math.abs(Lsel.dif) > B.tol;
      }
    } else if (R.inicial != null) {
      formula = ["Saldo anterior + Entradas − Saídas = Saldo calculado → comparado com o saldo enviado"];
      passos = [[`Saldo Dezembro/${anoD} (saldo inicial)`, R.inicial], ["+ Entradas do período", R.entradasAte], ["− Saídas do período", R.saidasAte], [`= Saldo calculado em ${mU}`, R.calcFinal], [`Saldo enviado em ${mU}`, R.informado], ["Divergência", R.dif]];
      divTopo = R.dif != null && Math.abs(R.dif) > B.tol;
    }
    if (passos) {
      for (let c = 2; c <= 10; c++) por(f, r, c, c === 2 ? (Lsel ? "BALANÇO DO MÊS" : "BALANÇO GERAL") : "", { b: 1, sz: 13, al: "center", fill: COR.total, bd: { t: "medium", b: "medium", l: c === 2 ? "medium" : null, r: c === 10 ? "medium" : null } });
      f.merges.push([r, 2, r, 10]); f.alt[r] = 21;
      formula.forEach((t, k) => { r++; for (let c = 2; c <= 10; c++) por(f, r, c, c === 2 ? t : "", { sz: k ? 11 : 12, b: k ? 0 : 1, al: "center", fill: "EEF2F7", bd: { l: c === 2 ? "medium" : null, r: c === 10 ? "medium" : null, t: k ? null : "thin" } }); f.merges.push([r, 2, r, 10]); f.alt[r] = 19; });
      passos.forEach(([t, val], k) => {
        r++;
        const ult = k === passos.length - 1, div = ult && divTopo;
        const dest = k === 0 || /^= Saldo calculado/.test(t);
        for (let c = 2; c <= 10; c++) {
          const ehRot = c <= 7;
          por(f, r, c, c === 2 ? t : c === 8 ? (val == null ? "—" : val) : "", { sz: 12, b: ult || dest ? 1 : 0, brl: c === 8 ? 1 : 0, al: ehRot ? "left" : "right",
            fill: ult ? (div ? VERM : VERDE) : dest ? "E8EDF4" : null, bd: { t: "thin", b: ult ? "medium" : "thin", l: c === 2 ? "medium" : c === 8 ? "thin" : null, r: c === 7 || c === 10 ? (c === 10 ? "medium" : "thin") : null } });
        }
        f.merges.push([r, 2, r, 7], [r, 8, r, 10]);
      });
      r++;
      por(f, r, 2, divTopo ? (Lsel ? "⚠ Possível divergência: o saldo enviado não bate com saldo anterior + entrada − saída." : `⚠ Possível divergência em ${R.nDiv} mês(es): o saldo enviado no mês não bate com saldo anterior + entrada − saída. Veja o mês a mês.`) : "✔ Os saldos enviados batem com o saldo calculado.",
        { sz: 10, i: 1, cor: divTopo ? "B3261E" : "3D7A0E" });
      f.merges.push([r, 2, r, 10]);
      r += 2;
    }
    // ----- mês a mês com conferência -----
    for (let c = 2; c <= 10; c++) por(f, r, c, c === 2 ? "MOVIMENTO DO ESTOQUE MÊS A MÊS" : "", { b: 1, sz: 13, al: "center", fill: COR.total, bd: { t: "medium", b: "medium", l: c === 2 ? "medium" : null, r: c === 10 ? "medium" : null } });
    f.merges.push([r, 2, r, 10]); f.alt[r] = 21; r++;
    // colunas: Mês | Saldo anterior | Entrou | Saiu | Restou | Saldo enviado (2 col) | Divergência (2 col)
    const cab = [["Mês", 2, 2], ["Saldo anterior", 3, 3], ["+ Entrou", 4, 4], ["− Saiu", 5, 5], ["= Restou (calculado)", 6, 7], ["Saldo enviado", 8, 8], ["Possível divergência", 9, 10]];
    const cel = (rr, [c1, c2], v, e) => { for (let c = c1; c <= c2; c++) por(f, rr, c, c === c1 ? v : "", { ...e, bd: { ...e.bd, l: c === c1 ? e.bd.l : null, r: c === c2 ? e.bd.r : null } }); if (c2 > c1) f.merges.push([rr, c1, rr, c2]); };
    cab.forEach(([t, c1, c2], i) => cel(r, [c1, c2], t, { b: 1, sz: 11, al: i ? "center" : "left", fill: i ? COR.verde : COR.azulCab, cor: i ? COR.branco : null, bd: { t: "medium", b: "medium", l: i === 0 ? "medium" : "thin", r: i === cab.length - 1 ? "medium" : "thin" } }));
    f.alt[r] = 22;
    B.linhas.forEach((x, k) => {
      r++;
      const div = x.dif != null && Math.abs(x.dif) > B.tol, sel = B.mesSel === x.mes;
      const vals = [x.n, x.ant, x.e, x.s, x.calc, x.t, x.dif == null ? (x.obs[0] || "—") : div ? x.dif : "confere"];
      cab.forEach(([, c1, c2], i) => {
        const v = vals[i];
        cel(r, [c1, c2], v == null ? "—" : v, { sz: 11, b: i === 5 || (i === 6 && div) ? 1 : 0, brl: typeof v === "number" ? 1 : 0, al: i === 0 ? "left" : i === 6 && !div ? "center" : "right",
          cor: i === 6 ? (div ? "B3261E" : "3D7A0E") : i === 2 ? "3D7A0E" : i === 3 ? "B36200" : null, fill: i === 6 && div ? VERM : sel ? "FFF2CC" : null,
          bd: { t: "thin", b: k === B.linhas.length - 1 ? "medium" : "thin", l: i === 0 ? "medium" : "thin", r: i === 6 ? "medium" : "thin" } });
      });
    });
    r++;
    const tot = ["TOTAL", R.inicial == null ? "" : R.inicial, R.entradas, R.saidas, "", R.informado == null ? "" : R.informado, R.somaDif];
    cab.forEach(([, c1, c2], i) => cel(r, [c1, c2], tot[i], { b: 1, sz: 11, brl: typeof tot[i] === "number" ? 1 : 0, al: i === 0 ? "left" : "right", cor: i === 6 && R.nDiv ? "B3261E" : null, fill: COR.total, bd: { t: "medium", b: "medium", l: i === 0 ? "medium" : "thin", r: i === 6 ? "medium" : "thin" } }));
    // ----- pontos a verificar -----
    if (B.pontos && B.pontos.length) {
      r += 2;
      por(f, r, 2, "PONTOS A VERIFICAR", { b: 1, sz: 12, cor: "14284B" });
      B.pontos.slice(0, 25).forEach((p) => { r++; por(f, r, 2, `${p.nivel === "alerta" ? "⚠" : "•"} ${p.n}: ${p.txt}`, { sz: 10, cor: p.nivel === "alerta" ? "8C1D16" : "4B5560" }); f.merges.push([r, 2, r, 10]); });
    }
    f.larg = { 1: 3, 2: 12, 3: 15, 4: 15, 5: 16, 6: 16, 7: 17, 8: 16, 9: 15, 10: 13 };
    f.larg[5] = 24;
    return f;
  }

  /* ================== 4) PRODUTIVIDADE ================== */
  const SINGULAR = { Manutencionistas: "Manutencionista", Pintores: "Pintor", Jardineiros: "Jardineiro" };
  function folhaProducao(ano, mes, equipe, itens) {
    const f = novaFolha("portrait");
    const bd = { t: "thin", b: "thin", l: "medium", r: "medium" };
    for (let c = 2; c <= 3; c++) por(f, 2, c, c === 2 ? `${MESES[mes - 1]} / ${ano}` : "", { b: 1, sz: 18, al: "center", fill: COR.total, bd: { t: "medium", b: "medium", l: c === 2 ? "medium" : null, r: c === 3 ? "medium" : null } });
    f.merges.push([2, 2, 2, 3]);
    por(f, 3, 2, SINGULAR[equipe] || "Colaborador", { b: 1, sz: 16, al: "center", fill: COR.azulCab, bd: { ...bd, b: "medium" } });
    por(f, 3, 3, "Quantidade de Chamados", { b: 1, sz: 16, al: "center", fill: COR.azulCab, bd: { ...bd, b: "medium" } });
    itens.forEach((it, i) => {
      const ult = i === itens.length - 1;
      por(f, 4 + i, 2, it.colaborador, { sz: 12, al: "left", bd: { ...bd, r: "thin", b: ult ? "medium" : "thin" } });
      por(f, 4 + i, 3, it.quantidade, { sz: 12, al: "center", bd: { ...bd, l: "thin", b: ult ? "medium" : "thin" } });
    });
    f.alt[2] = 24; f.alt[3] = 21;
    f.larg[1] = 3;
    f.larg[2] = Math.max(37, ...itens.map((it) => larguraTexto(it.colaborador, 12)));
    f.larg[3] = 34;
    return f;
  }

  /* ================== saída: EXCEL (.xlsx próprio, sem bibliotecas) ================== */
  const xmlEsc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  const colLetra = (c) => { let s = ""; while (c > 0) { const r = (c - 1) % 26; s = String.fromCharCode(65 + r) + s; c = Math.floor((c - 1) / 26); } return s; };

  function xlsxBytes(f, nomeAba) {
    const fonts = ['<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>'], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], borders = ["<border><left/><right/><top/><bottom/><diagonal/></border>"], xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    const ach = (arr, x) => { let i = arr.indexOf(x); if (i < 0) { arr.push(x); i = arr.length - 1; } return i; };
    const estilo = (e) => {
      const font = `<font>${e.b ? "<b/>" : ""}${e.i ? "<i/>" : ""}<sz val="${e.sz || 11}"/>${e.cor ? `<color rgb="FF${e.cor}"/>` : ""}<name val="Calibri"/><family val="2"/></font>`;
      const fill = e.fill ? `<fill><patternFill patternType="solid"><fgColor rgb="FF${e.fill}"/><bgColor indexed="64"/></patternFill></fill>` : fills[0];
      const b = e.bd || {}, lado = (n, v) => (v ? `<${n} style="${v}"><color indexed="64"/></${n}>` : `<${n}/>`);
      const border = `<border>${lado("left", b.l)}${lado("right", b.r)}${lado("top", b.t)}${lado("bottom", b.b)}<diagonal/></border>`;
      const fi = ach(fonts, font), fl = ach(fills, fill), bo = ach(borders, border);
      const nf = e.pct ? 10 : e.brl ? 164 : 0;
      const xf = `<xf numFmtId="${nf}" fontId="${fi}" fillId="${fl}" borderId="${bo}" xfId="0" applyFont="1" applyFill="1" applyBorder="1"${nf ? ' applyNumberFormat="1"' : ""} applyAlignment="1"><alignment horizontal="${e.al || "general"}" vertical="center"/></xf>`;
      return ach(xfs, xf);
    };
    const linhas = {};
    Object.entries(f.cel).forEach(([k, cel]) => { const [r, c] = k.split(":").map(Number); (linhas[r] = linhas[r] || []).push([c, cel]); });
    let sheetData = "";
    for (let r = 1; r <= f.maxR; r++) {
      const cs = (linhas[r] || []).sort((a, b) => a[0] - b[0]);
      const ht = f.alt[r] || 15.75;
      sheetData += `<row r="${r}" ht="${ht}" customHeight="1">`;
      cs.forEach(([c, cel]) => {
        const ref = colLetra(c) + r, s = estilo(cel.e);
        if (cel.v === "" || cel.v == null) sheetData += `<c r="${ref}" s="${s}"/>`;
        else if (typeof cel.v === "number") sheetData += `<c r="${ref}" s="${s}"><v>${cel.v}</v></c>`;
        else sheetData += `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(cel.v)}</t></is></c>`;
      });
      sheetData += "</row>";
    }
    let cols = "";
    for (let c = 1; c <= f.maxC; c++) cols += `<col min="${c}" max="${c}" width="${(f.larg[c] || 9).toFixed(2)}" customWidth="1"/>`;
    const merges = f.merges.length ? `<mergeCells count="${f.merges.length}">${f.merges.map(([r1, c1, r2, c2]) => `<mergeCell ref="${colLetra(c1)}${r1}:${colLetra(c2)}${r2}"/>`).join("")}</mergeCells>` : "";
    const ultima = colLetra(f.maxC + 1) + (f.maxR + 1);
    // com várias páginas: escala fixa para cada trecho entre as quebras caber numa folha A4 (margens 0,25"/0,5")
    let escalaXlsx = 0;
    if (f.paginar) {
      const [pw, ph] = f.orientacao === "landscape" ? [841.89, 595.28] : [595.28, 841.89];
      let W = 0; for (let c = 1; c <= f.maxC; c++) W += ((f.larg[c] || 9) * 7 + 5) * 0.75;
      const alt = (r) => f.alt[r] || 15;
      const cortes = [0, ...[...f.quebras].sort((x, y) => x - y), f.maxR];
      let H = 0;
      for (let k = 1; k < cortes.length; k++) { let h = 0; for (let r = cortes[k - 1] + 1; r <= cortes[k]; r++) h += alt(r); H = Math.max(H, h); }
      escalaXlsx = Math.max(10, Math.min(100, Math.floor(Math.min((pw - 36) / W, (ph - 72 - 30) / H) * 100)));
    }
    // quebras de página do Excel nos mesmos pontos do PDF
    let quebrasXlsx = "";
    if (f.paginar && f.quebras.length) quebrasXlsx = `<rowBreaks count="${f.quebras.length}" manualBreakCount="${f.quebras.length}">${f.quebras.map((b) => `<brk id="${b}" max="16383" man="1"/>`).join("")}</rowBreaks>`;
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="${escalaXlsx ? 0 : 1}"/></sheetPr><dimension ref="A1:${colLetra(f.maxC)}${f.maxR}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${cols}</cols><sheetData>${sheetData}</sheetData>${merges}<printOptions horizontalCentered="1"/><pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${f.orientacao}" ${escalaXlsx ? `scale="${escalaXlsx}"` : `fitToWidth="1" fitToHeight="1"`}/>${quebrasXlsx}</worksheet>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;R$&quot;\ #,##0.00"/></numFmts><fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const aba = xmlEsc(String(nomeAba || "Relatório").replace(/[\\/?*[\]:]/g, " ").slice(0, 31));
    const arquivos = {
      "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${aba}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">'${aba.replace(/'/g, "''")}'!$A$1:$${ultima.replace(/(\D+)(\d+)/, "$1$$$2")}</definedName></definedNames></workbook>`,
      "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      "xl/styles.xml": styles,
      "xl/worksheets/sheet1.xml": sheet,
    };
    return zip(arquivos);
  }

  /* ZIP simples (sem compressão) */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(arquivos) {
    const enc = new TextEncoder(), partes = [], central = [];
    let off = 0;
    const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    Object.entries(arquivos).forEach(([nome, txt]) => {
      const n = enc.encode(nome), d = enc.encode(txt), crc = crc32(d);
      const cab = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0)];
      partes.push(new Uint8Array(cab), n, d);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), n);
      off += cab.length + n.length + d.length;
    });
    const tamCentral = central.reduce((s, p) => s + p.length, 0);
    const fim = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(Object.keys(arquivos).length), ...u16(Object.keys(arquivos).length), ...u32(tamCentral), ...u32(off), ...u16(0)]);
    return new Blob([...partes, ...central, fim], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  /* ================== saída: PDF (pdf-lib, carregado só quando precisa) ================== */
  const URL_PDFLIB = "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js";
  let carregando = null;
  function carregarPdfLib() {
    if (window.PDFLib) return Promise.resolve();
    if (!carregando) carregando = new Promise((ok, erro) => {
      const s = document.createElement("script"); s.src = URL_PDFLIB;
      s.onload = () => ok(); s.onerror = () => { carregando = null; erro(new Error("Não foi possível carregar o gerador de PDF. Verifique a internet e tente de novo.")); };
      document.head.appendChild(s);
    });
    return carregando;
  }
  const hexRgb = (h) => window.PDFLib.rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255);
  const textoPdf = (v, e) => {
    if (typeof v === "number" && e.brl) return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
    if (typeof v === "number") return e.pct ? (v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%" : String(v);
    // caracteres fora do padrão da fonte viram a letra sem acento
    return String(v == null ? "" : v).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, "-").replace(/⚠\uFE0F?/g, "(!)").replace(/✔/g, "OK").replace(/≠/g, "<>").replace(/→/g, "->").replace(/\s+/g, " ").trim()
      .replace(/[^\x20-\x7E -ÿ]/g, (ch) => ch.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\x20-\x7E]/g, ""));
  };

  async function pdfBytes(f) {
    await carregarPdfLib();
    const { PDFDocument, StandardFonts } = window.PDFLib;
    const doc = await PDFDocument.create();
    const F = {
      n: await doc.embedFont(StandardFonts.Helvetica), b: await doc.embedFont(StandardFonts.HelveticaBold),
      i: await doc.embedFont(StandardFonts.HelveticaOblique), bi: await doc.embedFont(StandardFonts.HelveticaBoldOblique),
    };
    const [PW, PH] = f.orientacao === "landscape" ? [841.89, 595.28] : [595.28, 841.89];
    // começa na coluna 2 / linha 2 (a 1ª é só margem)
    const colX = [0, 0], rowY = [0, 0];
    for (let c = 2; c <= f.maxC + 1; c++) colX[c] = colX[c - 1] + (c - 1 >= 2 ? ((f.larg[c - 1] || 9) * 7 + 5) * 0.75 : 0);
    for (let r = 2; r <= f.maxR + 1; r++) rowY[r] = rowY[r - 1] + (r - 1 >= 2 ? (f.alt[r - 1] || 15.75) : 0);
    const W = colX[f.maxC + 1], H = rowY[f.maxR + 1], M = 28;
    // páginas: uma por trecho entre as quebras; a escala faz a mais alta caber na folha
    const paginas = [];
    if (f.paginar) {
      let ini = 2;
      [...f.quebras.filter((q) => q > 2)].sort((a, b) => a - b).forEach((q) => { paginas.push([ini, q]); ini = q; });
      paginas.push([ini, f.maxR + 1]);
    } else paginas.push([2, f.maxR + 1]);
    const maisAlta = Math.max(...paginas.map(([a, b]) => rowY[b] - rowY[a]));
    const esc = f.paginar ? Math.min((PW - 2 * M) / W, (PH - 2 * M) / maisAlta, 1.3) : Math.min((PW - 2 * M) / W, (PH - 2 * M) / H, f.orientacao === "portrait" ? 1.45 : 1.3);
    const mesclada = {};
    f.merges.forEach(([r1, c1, r2, c2]) => { for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) mesclada[r + ":" + c] = { r1, c1, r2, c2, dono: r === r1 && c === c1 }; });
    const todas = Object.entries(f.cel).map(([k, cel]) => { const [r, c] = k.split(":").map(Number); return { r, c, ...cel }; });
    for (const [ra, rb] of paginas) {
    const page = doc.addPage([PW, PH]);
    const x0 = (PW - W * esc) / 2, y0 = PH - M - (!f.paginar && f.orientacao === "portrait" ? 30 : 0);
    const X = (c) => x0 + colX[c] * esc, Y = (r) => y0 - (rowY[r] - rowY[ra]) * esc;
    const cels = todas.filter((x) => x.r >= ra && x.r < rb);
    // 1) fundos
    cels.forEach(({ r, c, e }) => { if (e.fill) page.drawRectangle({ x: X(c), y: Y(r + 1), width: X(c + 1) - X(c), height: Y(r) - Y(r + 1), color: hexRgb(e.fill) }); });
    // 2) textos
    cels.forEach(({ r, c, v, e }) => {
      const mg = mesclada[r + ":" + c]; if (mg && !mg.dono) return;
      const txt = textoPdf(v, e); if (!txt) return;
      const fonte = e.b && e.i ? F.bi : e.b ? F.b : e.i ? F.i : F.n;
      let tam = (e.sz || 11) * esc * 0.86;
      const xa = X(c), xb = mg ? X(mg.c2 + 1) : X(c + 1), ya = Y(r), yb = mg ? Y(mg.r2 + 1) : Y(r + 1);
      const pad = 3 * esc;
      let w = fonte.widthOfTextAtSize(txt, tam);
      while (w > xb - xa - 2 * pad && tam > 5) { tam -= 0.3; w = fonte.widthOfTextAtSize(txt, tam); }
      const x = e.al === "center" ? (xa + xb - w) / 2 : e.al === "right" ? xb - pad - w : xa + pad;
      const y = (ya + yb) / 2 - tam * 0.35;
      page.drawText(txt, { x, y, size: tam, font: fonte, color: hexRgb(e.cor || "000000") });
    });
    // 3) bordas (finas antes, grossas por cima)
    const linhas = [];
    cels.forEach(({ r, c, e }) => {
      const b = e.bd || {};
      if (b.t) linhas.push([b.t, X(c), Y(r), X(c + 1), Y(r)]);
      if (b.b) linhas.push([b.b, X(c), Y(r + 1), X(c + 1), Y(r + 1)]);
      if (b.l) linhas.push([b.l, X(c), Y(r), X(c), Y(r + 1)]);
      if (b.r) linhas.push([b.r, X(c + 1), Y(r), X(c + 1), Y(r + 1)]);
    });
    linhas.sort((a, b) => (a[0] === "medium") - (b[0] === "medium")).forEach(([tipo, xa, ya, xb, yb]) => {
      const g = (tipo === "medium" ? 1.4 : 0.5) * Math.max(0.7, esc);
      const ext = g / 2; // fecha os cantos
      const hz = ya === yb;
      page.drawLine({ start: { x: xa - (hz ? ext : 0), y: ya + (hz ? 0 : ext) }, end: { x: xb + (hz ? ext : 0), y: yb - (hz ? 0 : ext) }, thickness: g, color: window.PDFLib.rgb(0, 0, 0) });
    });
    if (paginas.length > 1) { const t = `Página ${paginas.indexOf(paginas.find((p) => p[0] === ra)) + 1} de ${paginas.length}`; page.drawText(t, { x: PW - M - F.n.widthOfTextAtSize(t, 8), y: 14, size: 8, font: F.n, color: window.PDFLib.rgb(0.45, 0.45, 0.45) }); }
    }
    const bytes = await doc.save();
    return new Blob([bytes], { type: "application/pdf" });
  }

  function baixarBlob(blob, nome) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  /* ================== API ================== */
  const mm = (m) => (m.geral ? "Geral-" + m.ano : String(m.mes).padStart(2, "0") + "-" + m.ano);
  async function gerar(tipo, formato, dados) {
    let f, nome, aba;
    const m = dados.mes;
    if (tipo === "locais") { f = folhaLocais(m, dados.locais); nome = `Relatorio - Chamados Indice de Atendimento - ${mm(m)}`; aba = m.geral ? `Geral ${m.ano}` : MESES_CAP[m.mes - 1]; }
    else if (tipo === "sla") { f = folhaSla(m, dados.locais); nome = `Relatorio - Chamados - SLA ${mm(m)}`; aba = m.geral ? `Geral ${m.ano}` : MESES_CAP[m.mes - 1]; }
    else if (tipo === "tipos") { f = folhaTipos(m, dados.locais, dados.tipos, dados.consol); nome = `Relatorio - Chamados - Tipos Servicos - ${mm(m)}`; aba = m.geral ? `Geral ${m.ano}` : MESES_CAP[m.mes - 1]; }
    else if (tipo === "producao") { f = folhaProducao(m.ano, m.mes, dados.equipe, dados.itens); nome = `Produtividade ${dados.equipe} - ${MESES_CAP[m.mes - 1]} - ${m.ano}`; aba = `${MESES_CAP[m.mes - 1]} ${m.ano}`; }
    else if (tipo === "brt") { f = folhaBrt(m, dados.linha, dados.nomeLinha, dados.grupos, dados.estacoes, dados.tipos); nome = `Relatorio Chamados ${dados.nomeLinha} - ${mm(m)}`; aba = MESES_CAP[m.mes - 1]; }
    else if (tipo === "brtConsolidado") { f = folhaBrtConsolidado(m, dados.linhas, dados.tipos); nome = `Consolidado Geral - ${m.geral ? "Geral " + m.ano : MESES_CAP[m.mes - 1]}`; aba = m.geral ? `Geral ${m.ano}` : MESES_CAP[m.mes - 1]; }
    else if (tipo === "estoque") { f = folhaEstoque(dados); nome = `Estoque CIMI - Entrada Saida Saldo - ${dados.arq}`; aba = "Estoque"; }
    else if (tipo === "brtGeral") { f = folhaBrtGeral(dados); nome = m.geral ? `Relatorio Chamados Geral BRT - ${m.ano}` : `Relatorio Chamados Geral BRT - ${mm(m)}`; aba = m.geral ? `Geral ${m.ano}` : MESES_CAP[m.mes - 1]; }
    else throw new Error("Relatório desconhecido");
    if (formato === "pdf") baixarBlob(await pdfBytes(f), nome + ".pdf");
    else baixarBlob(xlsxBytes(f, aba), nome + ".xlsx");
  }

  window.Relatorios = { gerar, zip, baixarBlob, carregarPdfLib, _folhas: { folhaLocais, folhaSla, folhaTipos, folhaProducao, folhaBrt }, _xlsxBytes: xlsxBytes, _pdfBytes: pdfBytes };
})();
