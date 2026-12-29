/* ============================================================
   ESTOQUE CIMI — Entrada / Saída / Saldo Geral em Estoque
   Lê as 3 planilhas do mês e soma TUDO o que vier nelas:
   1) Entrada  (Itens de Notas Fiscais): Produto | Descricao | Quantidade | Vlr.Total | Dt.Dig. | Amz
   2) Saída    (Itens de Movimentação Interna): Produto | Descricao | SAIDA | Custo Total | DT Emissao
   3) Saldo    (Saldos em Estoque): CODIGO | DESCRICAO | SALDO EM ESTOQUE | VALOR EM ESTOQUE
   O tipo é reconhecido pelos títulos das colunas.
   ============================================================ */
(function () {
  const N = (v) => String(v == null ? "" : v).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  const num = (v) => {
    if (typeof v === "number") return v;
    let t = String(v == null ? "" : v).trim().replace(/[R$\s]/g, "");
    if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
    const n = Number(t); return isFinite(n) ? n : 0;
  };
  const data = (v) => {
    if (v instanceof Date) return v;
    if (typeof v === "number" && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000));
    const s = String(v || "");
    let m = s.match(/(\d{4})-(\d{2})-(\d{2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (m) return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1]);
    return null;
  };
  const MESES = ["JANEIRO", "FEVEREIRO", "MARCO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];

  const MODELOS = {
    entrada: { cod: ["PRODUTO", "CODIGO"], desc: ["DESCRICAO"], qtd: ["QUANTIDADE", "QTD"], valor: ["VLR TOTAL", "VALOR TOTAL"], data: ["DT DIG", "DATA"] },
    saida: { cod: ["PRODUTO", "CODIGO"], desc: ["DESCRICAO"], qtd: ["SAIDA", "QUANTIDADE"], valor: ["CUSTO TOTAL"], data: ["DT EMISSAO", "DATA"] },
    saldo: { cod: ["CODIGO", "PRODUTO"], desc: ["DESCRICAO"], qtd: ["SALDO EM ESTOQUE", "SALDO"], valor: ["VALOR EM ESTOQUE"], data: [] },
  };
  function tipoDoCabecalho(cab) {
    const c = cab.map(N);
    if (c.includes("VALOR EM ESTOQUE") || c.includes("SALDO EM ESTOQUE")) return "saldo";
    if (c.includes("CUSTO TOTAL") || c.includes("SAIDA")) return "saida";
    if (c.includes("VLR TOTAL") || c.includes("DT DIG")) return "entrada";
    return null;
  }

  function mesDoNome(nome) {
    const s = N(nome);
    let m = s.match(/(?:^| )(\d{1,2}) (20\d\d)(?: |$)/);
    if (m && +m[1] >= 1 && +m[1] <= 12) return { mes: +m[1], ano: +m[2] };
    const ano = (s.match(/(20\d\d)/) || [])[1];
    const i = MESES.findIndex((x) => new RegExp("(^| )" + x + "( |$)").test(s));
    return { mes: i >= 0 ? i + 1 : null, ano: ano ? +ano : null };
  }

  function ler(abas, nomeArquivo) {
    for (const aba of Object.values(abas)) {
      const g = aba.grid || [];
      for (let r = 0; r < Math.min(g.length, 15); r++) {
        const cab = (g[r] || []).map((v) => (v == null ? "" : String(v)));
        const tipo = tipoDoCabecalho(cab);
        if (!tipo) continue;
        const M = MODELOS[tipo], cN = cab.map(N);
        const col = (nomes) => { for (const n of nomes) { const i = cN.indexOf(n); if (i >= 0) return i; } return -1; };
        const iC = col(M.cod), iD = col(M.desc), iQ = col(M.qtd), iV = col(M.valor), iT = col(M.data);
        const itens = [];
        const votos = {};
        for (let k = r + 1; k < g.length; k++) {
          const row = g[k] || [];
          const cod = iC >= 0 ? row[iC] : null, desc = iD >= 0 ? row[iD] : null;
          if ((cod == null || String(cod).trim() === "") && (desc == null || String(desc).trim() === "")) continue;
          if (/^TOTAL/i.test(String(cod || desc || "").trim())) continue;
          const dt = iT >= 0 ? data(row[iT]) : null;
          if (dt) { const kk = dt.getFullYear() * 100 + dt.getMonth() + 1; votos[kk] = (votos[kk] || 0) + 1; }
          // saída vem negativa na planilha → guarda o valor da saída (positivo)
          const valor = tipo === "saida" ? Math.abs(num(row[iV])) : num(row[iV]);
          itens.push([String(cod == null ? "" : cod).trim(), String(desc == null ? "" : desc).trim(), num(row[iQ]), Math.round(valor * 100) / 100, dt ? dt.toISOString().slice(0, 10) : null]);
        }
        if (!itens.length) continue;
        const kMes = +(Object.entries(votos).sort((a, b) => b[1] - a[1])[0] || [0])[0];
        const doNome = mesDoNome(nomeArquivo || "");
        const ano = kMes ? Math.floor(kMes / 100) : doNome.ano, mes = kMes ? kMes % 100 : doNome.mes;
        const valor = Math.round(itens.reduce((s, x) => s + x[3], 0) * 100) / 100;
        const quantidade = Math.round(itens.reduce((s, x) => s + x[2], 0) * 100) / 100;
        return { tipo, ano, mes, itens, valor, quantidade, mesDaData: !!kMes };
      }
    }
    return null;
  }

  /* ---------- quadro-resumo (PDF ou planilha) "CIMI - Janeiro/2026 | ENTRADA | SAIDA | TOTAL ESTOQUE" ----------
     Usado nos meses já fechados: grava só os três valores, sem a lista de itens. */
  // aceita 128.737,35 (Brasil), 128,737.35 e 128737,35 — o último separador é o dos centavos
  const DINHEIRO = /-?\d{1,3}(?:[.,]\d{3})+[.,]\d{2}(?!\d)|-?\d+[.,]\d{2}(?!\d)/g;
  const valorBR = (t) => { t = String(t).trim(); const dec = t.slice(-3, -2); t = t.slice(0, -3).replace(/[.,]/g, "") + "." + t.slice(-2); return Math.abs(Number(t)) || 0; };
  function lerResumo(abas, nomeArquivo) {
    const linhas = [];
    Object.values(abas).forEach((a) => (a.grid || []).forEach((row) => linhas.push((row || []).filter((v) => v != null && String(v).trim() !== "").map((v) => (typeof v === "number" ? v.toFixed(2).replace(".", ",") : String(v))).join(" "))));
    const texto = linhas.join("\n");
    const T = N(texto);
    if (!/ENTRADA/.test(T) || !/SAIDA/.test(T) || !/(TOTAL|SALDO EM) ESTOQUE/.test(T)) return null;
    const iTot = linhas.findIndex((l) => /(TOTAL|SALDO EM) ESTOQUE/.test(N(l)));
    const iEnt = linhas.findIndex((l) => /ENTRADA/.test(N(l)));
    const antes = linhas.slice(iEnt + 1, iTot).join(" ").match(DINHEIRO) || [];
    const depois = linhas.slice(iTot).join(" ").match(DINHEIRO) || [];
    if (antes.length < 2 || !depois.length) return null;
    // mês: "CIMI - Janeiro/2026" no título, senão o nome do arquivo
    let mes = null, ano = null;
    const tit = T.match(/(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s*(20\d\d)/);
    if (tit) { mes = MESES.indexOf(tit[1]) + 1; ano = +tit[2]; }
    else { const d = mesDoNome(nomeArquivo || ""); mes = d.mes; ano = d.ano; }
    const reg = (tipo, valor) => ({ tipo, ano, mes, itens: [], valor: Math.round(valor * 100) / 100, quantidade: 0, mesDaData: !!tit, resumo: true });
    return [reg("entrada", valorBR(antes[0])), reg("saida", valorBR(antes[1])), reg("saldo", valorBR(depois[0]))];
  }

  /* ---------- BALANÇO E CONFERÊNCIA ----------
     Para cada mês: saldo do mês anterior + entradas − saídas = saldo esperado.
     Se o saldo informado na planilha for diferente, a diferença é uma possível divergência. */
  const TOL = 1; // R$ 1,00 de tolerância (arredondamentos)
  const r2 = (v) => Math.round(v * 100) / 100;
  function balanco(meses, saldoInicial) {
    // meses: [{ano, mes, e, s, t}] em ordem (e/s/t podem ser null = não enviado)
    // Cada mês: saldo anterior + entrada = subtotal; subtotal − saída = saldo calculado; comparado com o saldo enviado.
    // O saldo anterior do 1º mês é o saldo inicial (ex.: Dezembro do ano anterior); dos demais, o saldo enviado no mês anterior.
    const linhas = [];
    let ant = saldoInicial != null && !isNaN(saldoInicial) ? +saldoInicial : null;
    meses.forEach((x, i) => {
      const L = { ano: x.ano, mes: x.mes, e: x.e, s: x.s, t: x.t, ant: null, sub: null, calc: null, dif: null, sit: "ok", obs: [] };
      const anterior = i > 0 ? meses[i - 1] : null;
      const seguido = !anterior || anterior.ano * 12 + anterior.mes + 1 === x.ano * 12 + x.mes;
      if (x.e == null) L.obs.push("Entrada não enviada");
      if (x.s == null) L.obs.push("Saída não enviada");
      if (x.t == null) L.obs.push("Saldo não enviado");
      if (!seguido) { ant = null; L.obs.push("mês anterior não enviado"); }
      if (ant == null) { L.sit = i === 0 ? "inicial" : "falta"; if (i === 0) L.obs.unshift("informe o saldo inicial (Dezembro do ano anterior)"); }
      else {
        L.ant = r2(ant); L.sub = r2(ant + (x.e || 0)); L.calc = r2(L.sub - (x.s || 0));
        if (x.t != null) L.dif = r2(x.t - L.calc);
        if (L.obs.length) L.sit = "falta";
        else if (Math.abs(L.dif) > TOL) L.sit = "div";
      }
      linhas.push(L);
      ant = x.t != null ? x.t : null;
    });
    const comSaldo = meses.filter((x) => x.t != null), ult = comSaldo[comSaldo.length - 1], prim = meses[0];
    const ate = (x) => meses.filter((y) => y.ano * 12 + y.mes <= x.ano * 12 + x.mes);
    const soma = (L, k) => r2(L.reduce((a, y) => a + (y[k] || 0), 0));
    const eAte = ult ? soma(ate(ult), "e") : soma(meses, "e"), sAte = ult ? soma(ate(ult), "s") : soma(meses, "s");
    const ini = saldoInicial != null && !isNaN(saldoInicial) ? r2(+saldoInicial) : null;
    const calcFinal = ini == null ? null : r2(ini + eAte - sAte);
    const resumo = { inicial: ini, primeiro: prim ? { ano: prim.ano, mes: prim.mes } : null, ultimo: ult ? { ano: ult.ano, mes: ult.mes } : null,
      entradas: soma(meses, "e"), saidas: soma(meses, "s"), entradasAte: eAte, saidasAte: sAte, calcFinal, informado: ult ? ult.t : null,
      dif: calcFinal == null || !ult ? null : r2(ult.t - calcFinal),
      somaDif: r2(linhas.reduce((a, l) => a + (l.dif || 0), 0)),
      nDiv: linhas.filter((l) => l.sit === "div").length, nFalta: linhas.filter((l) => l.sit === "falta").length };
    return { linhas, resumo, tol: TOL };
  }

  /* conferência dos itens de um mês (quando as planilhas vieram com a lista de itens) */
  const chaveProd = (it) => (String(it[0] || "").trim() || N(it[1] || ""));
  function conferirItens(ano, mes, atual, anterior) {
    // atual/anterior: { entrada: [...itens], saida: [...], saldo: [...] }
    const pontos = [];
    const lista = (t) => (atual && atual[t]) || [];
    ["entrada", "saida"].forEach((t) => {
      const its = lista(t);
      if (!its.length) return;
      const nome = t === "entrada" ? "Entrada" : "Saída";
      // linhas repetidas (mesmo código, descrição, quantidade, valor e data)
      const vistos = {}; let nRep = 0, vRep = 0;
      its.forEach((it) => { const k = it.join("|"); if (vistos[k]) { nRep++; vRep += +it[3] || 0; } vistos[k] = 1; });
      if (nRep) pontos.push({ nivel: "alerta", txt: `${nome}: ${nRep} linha(s) repetidas (mesmo produto, quantidade, valor e data) somando ${brl(vRep)} — pode ser lançamento em dobro ou ${t === "entrada" ? "o mesmo item em notas diferentes" : "duas retiradas iguais no mesmo dia"}; confira.` });
      // datas fora do mês
      const fora = its.filter((it) => it[4] && (+it[4].slice(0, 4) !== ano || +it[4].slice(5, 7) !== mes));
      if (fora.length) pontos.push({ nivel: "alerta", txt: `${nome}: ${fora.length} item(ns) com data fora do mês, somando ${brl(fora.reduce((a, it) => a + (+it[3] || 0), 0))}.` });
      const zero = its.filter((it) => !(+it[3] > 0));
      if (zero.length) pontos.push({ nivel: "info", txt: `${nome}: ${zero.length} item(ns) com valor zerado ou negativo.` });
    });
    const sal = lista("saldo");
    if (sal.length) {
      const neg = sal.filter((it) => +it[2] < 0 || +it[3] < 0);
      if (neg.length) pontos.push({ nivel: "alerta", txt: `Saldo: ${neg.length} produto(s) com quantidade ou valor negativo.` });
      const semValor = sal.filter((it) => +it[2] > 0 && !(+it[3] > 0));
      if (semValor.length) pontos.push({ nivel: "info", txt: `Saldo: ${semValor.length} produto(s) com quantidade em estoque mas sem valor.` });
    }
    // produto a produto: saldo anterior + entrada − saída = saldo atual (em quantidade)
    let produtos = [];
    const salAnt = (anterior && anterior.saldo) || [];
    if (sal.length && salAnt.length && (lista("entrada").length || lista("saida").length)) {
      const P = {};
      const g = (it) => { const k = chaveProd(it); return (P[k] = P[k] || { cod: it[0], desc: it[1], qa: 0, qe: 0, qs: 0, qt: 0, vt: 0, va: 0 }); };
      salAnt.forEach((it) => { const p = g(it); p.qa += +it[2] || 0; p.va += +it[3] || 0; });
      lista("entrada").forEach((it) => { g(it).qe += +it[2] || 0; });
      lista("saida").forEach((it) => { g(it).qs += Math.abs(+it[2] || 0); });
      sal.forEach((it) => { const p = g(it); p.qt += +it[2] || 0; p.vt += +it[3] || 0; });
      produtos = Object.values(P).map((p) => {
        const esp = p.qa + p.qe - p.qs, dq = Math.round((p.qt - esp) * 1000) / 1000;
        const unit = p.qt ? p.vt / p.qt : p.qa ? p.va / p.qa : 0;
        return { ...p, esperado: Math.round(esp * 1000) / 1000, dq, dv: r2(dq * unit) };
      }).filter((p) => Math.abs(p.dq) > 0.001).sort((a, b) => Math.abs(b.dv) - Math.abs(a.dv) || Math.abs(b.dq) - Math.abs(a.dq));
      if (produtos.length) pontos.push({ nivel: "alerta", txt: `${produtos.length} produto(s) com quantidade em estoque diferente de (saldo anterior + entradas − saídas). Veja a lista "Produtos com diferença".` });
    }
    return { pontos, produtos };
  }
  const brl = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  window.Estoque = { ler, lerResumo, balanco, conferirItens };
})();
