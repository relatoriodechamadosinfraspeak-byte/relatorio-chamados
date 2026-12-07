/* ============================================================
   RELATÓRIO CONSOLIDADO DE MANUTENÇÃO — Terminais e Estações BRT
   (texto descritivo, no modelo enviado, em Word e PDF)
   • Os números vêm dos chamados FECHADOS das estações e terminais
     dos dois BRT (mesma conta da aba "Chamados por Estação").
   • O detalhe de cada tipo vem do 3º pedaço do Tipo do chamado
     (ex.: "Elétrica - Quadros Elétricos"). Nos meses que vieram
     só da planilha BRT (sem a lista de chamados) o relatório sai
     sem esse detalhe.
   ============================================================ */
(function () {
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const Cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const n0 = (n) => Number(n).toLocaleString("pt-BR");
  const B = (t) => ({ t, b: 1 });
  const T = (t) => ({ t });

  // ordem e textos de cada tipo de serviço
  const SECOES = [
    { tipo: "Atendimento", titulo: "Atendimento", intro: "apoio operacional", resumo: "o apoio operacional, com", nome: "atendimentos",
      lead: (n) => [T("Foram registrados "), B(`${n0(n)} ${n === 1 ? "atendimento" : "atendimentos"}`), T(" relacionados ao apoio operacional e aos serviços complementares.")],
      lista: "Desse total, destacaram-se ",
      fim: "As atividades contribuíram para o suporte às equipes de manutenção, a organização das rotinas operacionais e a conservação das condições de funcionamento dos Terminais e Estações." },
    { tipo: "Eletrodoméstico", titulo: "Eletrodomésticos", intro: "eletrodomésticos", resumo: "a manutenção de eletrodomésticos, como", nome: "atendimentos",
      lead: (n) => [T("Foram realizados "), B(`${n0(n)} ${n === 1 ? "atendimento" : "atendimentos"}`), T(" destinados à manutenção de eletrodomésticos")],
      lista: ", distribuídos entre ", unico: ", todos relacionados a ",
      fim: "As intervenções tiveram como finalidade contribuir para o adequado funcionamento dos equipamentos e para a manutenção de condições apropriadas de conforto aos colaboradores e usuários." },
    { tipo: "Elétrica", titulo: "Elétrica", intro: "manutenção elétrica", resumo: "os serviços elétricos, especialmente em", nome: "atendimentos",
      lead: (n) => [T("Foram executados "), B(`${n0(n)} ${n === 1 ? "serviço" : "serviços"} de manutenção elétrica`)],
      lista: ", com predominância de ",
      fim: "O conjunto de intervenções contemplou componentes essenciais das instalações elétricas. As ações contribuíram para a conservação das instalações, a segurança operacional e a continuidade do funcionamento dos sistemas elétricos." },
    { tipo: "Equipamento", titulo: "Equipamentos", intro: "equipamentos", resumo: "as intervenções em equipamentos, como", nome: "atendimentos",
      lead: (n) => [T("Foram realizados "), B(`${n0(n)} ${n === 1 ? "atendimento" : "atendimentos"}`), T(" relacionados à manutenção de equipamentos")],
      lista: ", compreendendo ",
      fim: "As intervenções tiveram como objetivo preservar as condições de funcionamento dos equipamentos e dos dispositivos utilizados nas atividades operacionais e no atendimento aos usuários do transporte coletivo." },
    { tipo: "Hidráulica", titulo: "Hidráulica", intro: "hidráulica", resumo: "as intervenções hidráulicas em", nome: "atendimentos",
      lead: (n) => [T("Foram realizados "), B(`${n0(n)} ${n === 1 ? "serviço" : "serviços"} de manutenção hidráulica`)],
      lista: ", distribuídos entre ", divide: 12,
      fim: "Os serviços abrangeram componentes de abastecimento, escoamento, instalações sanitárias e equipamentos de fornecimento de água. As intervenções contribuíram para o adequado funcionamento dos sistemas hidráulicos, a conservação das instalações sanitárias e a melhoria das condições de utilização dos ambientes." },
    { tipo: "Manutenção Civil", titulo: "Manutenção Civil", intro: "civil", resumo: "a manutenção civil, com destaque para", nome: "atendimentos", civil: true,
      lead: (n) => [T("Foram contabilizados "), B(`${n0(n)} ${n === 1 ? "atendimento" : "atendimentos"} de manutenção civil`), T(", abrangendo serviços de conservação, reparo, instalação, acessibilidade, recuperação de componentes construtivos e manutenção do mobiliário e dos elementos de infraestrutura.")],
      fim: "O conjunto das intervenções demonstra a atuação da manutenção civil sobre diferentes elementos estruturais, acabamentos, mobiliário, acessibilidade, áreas externas e componentes complementares das instalações. As atividades contribuíram para a segurança, conservação, funcionalidade e preservação do patrimônio público nos Terminais e Estações BRT." },
    { tipo: "Vandalismo", titulo: "Vandalismo", intro: "recuperação de danos ocasionados por vandalismo", resumo: "a recuperação de danos de vandalismo, com", nome: "atendimentos",
      lead: (n) => [T("Foram registrados "), B(`${n0(n)} ${n === 1 ? "atendimento" : "atendimentos"}`), T(" classificados como vandalismo.")],
      lista: " Desse total, ", semSub: "Os registros constam na categoria específica de recuperação de danos ocasionados por atos de vandalismo, sem identificação de subtipo na classificação disponibilizada.",
      fim: "As intervenções integram as ações de conservação e recuperação das instalações, contribuindo para a preservação do patrimônio público e para a manutenção das condições adequadas de funcionamento dos Terminais e Estações BRT." },
  ];

  // "Quadros Elétricos" → "quadros elétricos" (mantém siglas e "Recarregue Menor")
  const MANTER = ["Recarregue", "Menor"];
  const subTexto = (s) => s.split(/(\s+|\/|\(|\))/).map((w) => (!w.trim() || /^[A-Z0-9]{2,}$/.test(w) || MANTER.includes(w) ? w : w.charAt(0).toLowerCase() + w.slice(1))).join("").replace(/\s+/g, " ").trim();
  const juntar = (itens) => {
    const out = [];
    itens.forEach((it, i) => { if (i > 0) out.push(T(i === itens.length - 1 ? " e " : ", ")); out.push(...it); });
    return out;
  };
  // itens da lista: o 1º com o substantivo ("161 atendimentos em quadros elétricos"), os demais só "64 em lâmpadas internas"
  function itensSub(subs, tipoTitulo, primeiroComNome) {
    return subs.map(([sub, q], i) => {
      const nome = i === 0 && primeiroComNome ? ` ${q === 1 ? "atendimento" : "atendimentos"}` : "";
      if (!sub) return [B(`${n0(q)}${nome} ${q === 1 ? "classificado" : "classificados"} como ${tipoTitulo.toLowerCase()} geral`)];
      return [B(`${n0(q)}${nome} em ${subTexto(sub)}`)];
    });
  }

  /* monta o texto (parágrafos com trechos em negrito) */
  function montar({ rotulo, rotuloRodape, tipos, total, detalhado, nota }) {
    const P = [];
    const ordem = [...SECOES.filter((s) => tipos[s.tipo] && tipos[s.tipo].total), ...Object.keys(tipos).filter((t) => tipos[t].total && !SECOES.some((s) => s.tipo === t)).map((t) => ({ tipo: t, titulo: t, intro: t.toLowerCase(), resumo: t.toLowerCase() + ", com", lead: (n) => [T("Foram registrados "), B(`${n0(n)} ${n === 1 ? "atendimento" : "atendimentos"}`), T(` de ${t.toLowerCase()}`)], lista: ", compreendendo ", fim: "" }))];
    P.push({ k: "titulo", r: [T("RELATÓRIO CONSOLIDADO DE MANUTENÇÃO")] });
    P.push({ k: "sub", r: [T("Terminais e Estações BRT Leste-Oeste e BRT Norte-Sul")] });
    P.push({ k: "mes", r: [T(rotulo.titulo)] });
    const intros = ordem.map((s) => s.intro);
    P.push({ k: "p", r: [T(`${Cap(rotulo.durante)}, foram contabilizados ${n0(total)} atendimentos de manutenção e apoio operacional nos Terminais e Estações BRT Leste-Oeste e BRT Norte-Sul.${intros.length ? ` As atividades abrangeram serviços de ${intros.length > 1 ? intros.slice(0, -1).join(", ") + " e " + intros[intros.length - 1] : intros[0]}.` : ""}`)] });
    P.push({ k: "p", r: [T("As intervenções registradas contemplaram atividades preventivas e corretivas voltadas à conservação da infraestrutura, ao funcionamento dos sistemas elétricos e hidráulicos, à manutenção dos equipamentos e à melhoria das condições de segurança, acessibilidade e conforto dos usuários e colaboradores. Os resultados a seguir apresentam os quantitativos consolidados dos dois corredores, sem separação por unidade operacional.")] });
    if (nota) P.push({ k: "nota", r: [T(nota)] });
    ordem.forEach((s, i) => {
      const g = tipos[s.tipo];
      P.push({ k: "h", r: [T(`${String.fromCharCode(65 + i)}. ${s.titulo}`)] });
      const subs = Object.entries(g.sub || {}).filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"));
      const soGeral = !subs.length || (subs.length === 1 && !subs[0][0]);
      const lead = s.lead(g.total);
      if (!detalhado || !subs.length) {
        const fim = lead[lead.length - 1]; if (!/\.$/.test(fim.t)) lead.push(T("."));
        P.push({ k: "p", r: [...lead, T(s.fim ? " " + s.fim : "")] });
        return;
      }
      if (s.civil) {
        P.push({ k: "p", r: lead });
        const grandes = subs.filter(([, q]) => q >= 8).slice(0, 13), medios = subs.filter((x) => !grandes.includes(x) && x[1] > 1), um = subs.filter((x) => !grandes.includes(x) && x[1] === 1);
        const prim = grandes.length ? grandes : medios.length ? medios : um;
        if (prim.length) P.push({ k: "p", r: [T("Entre os serviços de maior volume, destacaram-se "), ...juntar(itensSub(prim, s.tipo, true)), T(".")] });
        if (prim !== medios && medios.length) P.push({ k: "p", r: [T("Também foram registrados "), ...juntar(itensSub(medios, s.tipo, false)), T(".")] });
        if (prim !== um && um.length) P.push({ k: "p", r: [T("Os demais registros compreenderam "), ...juntar(itensSub(um, s.tipo, false)), T(".")] });
        P.push({ k: "p", r: [T(s.fim)] });
        return;
      }
      if (s.semSub && soGeral) { P.push({ k: "p", r: [...lead, T(" " + s.semSub + " " + s.fim)] }); return; }
      if (s.unico && subs.length === 1 && subs[0][0]) {
        P.push({ k: "p", r: [...lead, T(s.unico), B(`${subTexto(subs[0][0])}`), T(". " + s.fim)] });
        return;
      }
      const corte = s.divide && subs.length > s.divide ? s.divide : subs.length;
      const r = [...lead];
      if (/\.$/.test(r[r.length - 1].t)) r.push(T(" " + s.lista.trim().replace(/^,\s*/, "").replace(/^\w/, (c) => c.toUpperCase()) + " "));
      else r.push(T(s.lista));
      r.push(...juntar(itensSub(subs.slice(0, corte), s.tipo, true)), T("."));
      if (corte < subs.length) r.push(T(" Também foram registrados "), ...juntar(itensSub(subs.slice(corte), s.tipo, false)), T("."));
      if (s.fim) r.push(T(" " + s.fim));
      P.push({ k: "p", r });
    });
    // resumo
    P.push({ k: "h", r: [T("Resumo dos Atendimentos")] });
    P.push({ k: "p", r: [T(`${Cap(rotulo.no)}, foram executados `), B(`${n0(total)} atendimentos`), T(`, distribuídos entre as atividades de ${ordem.map((s) => `${s.titulo} (${n0(tipos[s.tipo].total)})`).reduce((a, x, i, arr) => (i === 0 ? x : a + (i === arr.length - 1 ? " e " : ", ") + x), "")}.`)] });
    if (detalhado) {
      const top = [...ordem].sort((a, b) => tipos[b.tipo].total - tipos[a.tipo].total).slice(0, 3);
      const partes = top.map((s) => {
        const subs = Object.entries(tipos[s.tipo].sub || {}).filter(([k]) => k).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => subTexto(k));
        return subs.length ? `${s.resumo} ${subs.length > 1 ? subs.slice(0, -1).join(", ") + " e " + subs[subs.length - 1] : subs[0]}` : null;
      }).filter(Boolean);
      if (partes.length) P.push({ k: "p", r: [T(`Os principais serviços realizados envolveram ${partes.length > 1 ? partes.slice(0, -1).join("; ") + "; e " + partes[partes.length - 1] : partes[0]}.`)] });
    }
    P.push({ k: "p", r: [T("De forma consolidada, as atividades desenvolvidas contribuíram para a manutenção das condições de segurança dos usuários, a preservação da acessibilidade, a conservação da infraestrutura, a proteção do patrimônio público e a melhoria das condições de conforto dos usuários e colaboradores. As intervenções realizadas também favoreceram a continuidade operacional dos Terminais e Estações BRT Leste-Oeste e BRT Norte-Sul, assegurando melhores condições de funcionamento dos sistemas, equipamentos e instalações utilizados diariamente no transporte coletivo.")] });
    return { paragrafos: P, rodape: `Relatório Consolidado de Manutenção | ${rotuloRodape}` };
  }

  /* ---------- Word (.docx) ---------- */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function docx(doc) {
    const AZUL = "1F4E79";
    const run = (x, extra) => `<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>${x.b ? "<w:b/>" : ""}${extra || ""}</w:rPr><w:t xml:space="preserve">${esc(x.t)}</w:t></w:r>`;
    const corpo = doc.paragrafos.map((p) => {
      if (p.k === "titulo") return `<w:p><w:pPr><w:spacing w:after="80"/><w:jc w:val="center"/></w:pPr>${p.r.map((x) => run({ ...x, b: 1 }, `<w:color w:val="${AZUL}"/><w:sz w:val="32"/>`)).join("")}</w:p>`;
      if (p.k === "sub") return `<w:p><w:pPr><w:spacing w:after="40"/><w:jc w:val="center"/></w:pPr>${p.r.map((x) => run(x, '<w:sz w:val="22"/>')).join("")}</w:p>`;
      if (p.k === "mes") return `<w:p><w:pPr><w:spacing w:after="360"/><w:jc w:val="center"/></w:pPr>${p.r.map((x) => run({ ...x, b: 1 }, `<w:color w:val="${AZUL}"/><w:sz w:val="22"/>`)).join("")}</w:p>`;
      if (p.k === "h") return `<w:p><w:pPr><w:keepNext/><w:spacing w:before="220" w:after="100"/></w:pPr>${p.r.map((x) => run({ ...x, b: 1 }, `<w:color w:val="${AZUL}"/><w:sz w:val="24"/>`)).join("")}</w:p>`;
      if (p.k === "nota") return `<w:p><w:pPr><w:jc w:val="both"/></w:pPr>${p.r.map((x) => run(x, '<w:i/><w:color w:val="595959"/><w:sz w:val="20"/>')).join("")}</w:p>`;
      return `<w:p><w:pPr><w:jc w:val="both"/></w:pPr>${p.r.map((x) => run(x)).join("")}</w:p>`;
    }).join("");
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    const arquivos = {
      "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`,
      "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
      "word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`,
      "word/styles.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="200" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`,
      "word/footer1.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:color w:val="7F7F7F"/><w:sz w:val="16"/></w:rPr><w:t xml:space="preserve">${esc(doc.rodape)} • Página </w:t></w:r><w:r><w:rPr><w:color w:val="7F7F7F"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="7F7F7F"/><w:sz w:val="16"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:color w:val="7F7F7F"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:color w:val="7F7F7F"/><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:color w:val="7F7F7F"/><w:sz w:val="16"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`,
      "word/document.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${corpo}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1361" w:bottom="1134" w:left="1361" w:header="720" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    };
    const b = Relatorios.zip(arquivos);
    return new Blob([b], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }

  /* ---------- PDF (A4, texto justificado, com rodapé e número da página) ---------- */
  async function pdf(doc) {
    await Relatorios.carregarPdfLib();
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const d = await PDFDocument.create();
    const F = { n: await d.embedFont(StandardFonts.Helvetica), b: await d.embedFont(StandardFonts.HelveticaBold), i: await d.embedFont(StandardFonts.HelveticaOblique) };
    const W = 595.28, H = 841.89, ML = 68, MR = 68, MT = 57, MB = 70, LARG = W - ML - MR;
    const AZUL = rgb(0x1f / 255, 0x4e / 255, 0x79 / 255), PRETO = rgb(0.1, 0.1, 0.1), CINZA = rgb(0.45, 0.45, 0.45);
    const limpa = (s) => String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[^\x20-\x7E -ÿ•]/g, (c) => c.normalize("NFD").replace(/[̀-ͯ]/g, ""));
    let page = null, y = 0;
    const paginas = [];
    const nova = () => { page = d.addPage([W, H]); paginas.push(page); y = H - MT; };
    nova();
    // quebra um parágrafo (trechos com negrito) em linhas de palavras
    function linhasDe(runs, tam, fonteBase) {
      const palavras = [];
      runs.forEach((r) => {
        const f = r.b ? F.b : fonteBase;
        limpa(r.t).split(/(\s+)/).forEach((w) => { if (w === "") return; if (/^\s+$/.test(w)) palavras.push({ esp: true }); else palavras.push({ w, f }); });
      });
      const linhas = []; let atual = [], larg = 0, espPend = false;
      const espW = F.n.widthOfTextAtSize(" ", tam);
      palavras.forEach((p) => {
        if (p.esp) { espPend = atual.length > 0; return; }
        const pw = p.f.widthOfTextAtSize(p.w, tam);
        const add = (espPend ? espW : 0) + pw;
        if (atual.length && larg + add > LARG) { linhas.push({ itens: atual, larg }); atual = []; larg = 0; espPend = false; }
        atual.push({ ...p, pw, esp: espPend && atual.length > 0 }); larg += (espPend && atual.length > 1 ? espW : 0) + pw; espPend = false;
      });
      if (atual.length) linhas.push({ itens: atual, larg, ultima: true });
      return linhas;
    }
    function escrever(runs, { tam = 11, fonte = F.n, cor = PRETO, centro = false, justificar = true, antes = 0, depois = 10, manterProx = false }) {
      const linhas = linhasDe(runs, tam, fonte);
      const lh = tam * 1.38;
      y -= antes;
      if (manterProx && y - lh * (linhas.length + 3) < MB) nova();
      linhas.forEach((ln) => {
        if (y - lh < MB) nova();
        y -= lh;
        const espW = F.n.widthOfTextAtSize(" ", tam);
        const nEsp = ln.itens.filter((it, i) => i > 0 && it.esp).length;
        const sobra = LARG - ln.larg;
        const extra = justificar && !ln.ultima && nEsp ? sobra / nEsp : 0;
        let x = centro ? ML + (LARG - ln.larg) / 2 : ML;
        ln.itens.forEach((it, i) => {
          if (i > 0 && it.esp) x += espW + extra;
          page.drawText(it.w, { x, y, size: tam, font: it.f, color: cor });
          x += it.pw;
        });
      });
      y -= depois;
    }
    doc.paragrafos.forEach((p) => {
      if (p.k === "titulo") escrever(p.r, { tam: 16, fonte: F.b, cor: AZUL, centro: true, justificar: false, depois: 2 });
      else if (p.k === "sub") escrever(p.r, { tam: 11, centro: true, justificar: false, depois: 0 });
      else if (p.k === "mes") escrever(p.r, { tam: 11, fonte: F.b, cor: AZUL, centro: true, justificar: false, depois: 20 });
      else if (p.k === "h") escrever(p.r.map((x) => ({ ...x, b: 1 })), { tam: 12, fonte: F.b, cor: AZUL, justificar: false, antes: 6, depois: 4, manterProx: true });
      else if (p.k === "nota") escrever(p.r, { tam: 9.5, fonte: F.i, cor: CINZA });
      else escrever(p.r, {});
    });
    paginas.forEach((pg, i) => {
      const t = limpa(`${doc.rodape} • Página ${i + 1}`);
      const w = F.n.widthOfTextAtSize(t, 8);
      pg.drawText(t, { x: (W - w) / 2, y: 34, size: 8, font: F.n, color: CINZA });
    });
    return new Blob([await d.save()], { type: "application/pdf" });
  }

  async function gerar(formato, dados, nomeArquivo) {
    const doc = montar(dados);
    if (formato === "docx") Relatorios.baixarBlob(docx(doc), nomeArquivo + ".docx");
    else Relatorios.baixarBlob(await pdf(doc), nomeArquivo + ".pdf");
  }

  window.RelatorioBRT = { gerar, montar, MESES };
})();
