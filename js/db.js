/* ============================================================
   GRAVAÇÃO E LEITURA DOS DADOS
   - Com Supabase configurado: banco on-line (todos veem os mesmos dados)
   - Sem Supabase: "modo local" (fica só neste navegador)
   ============================================================ */
(function () {
  const C = window.CONFIG || {};
  const online = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && !/^COLE_AQUI/.test(C.SUPABASE_ANON_KEY) && window.supabase);
  const BUCKET = "planilhas-chamados";

  /* ---------------- SUPABASE ---------------- */
  function criarSupabase() {
    const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
    const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

    async function tudo(query) {
      // o Supabase devolve no máximo 1000 linhas por vez
      const out = []; let de = 0; const passo = 1000;
      for (;;) {
        const d = ok(await query().range(de, de + passo - 1));
        out.push(...d);
        if (d.length < passo) break;
        de += passo;
      }
      return out;
    }
    async function emLotes(tabela, linhas) {
      for (let i = 0; i < linhas.length; i += 500) ok(await sb.from(tabela).insert(linhas.slice(i, i + 500)));
    }

    // grava a lista de chamados; se o banco ainda não tiver alguma coluna nova
    // (SQL de atualização não rodado), grava sem ela em vez de dar erro
    const OPCIONAIS = ["executado_por", "data_reporte", "fechado_em", "tempo_iniciar", "tempo_fechar", "fechado_por", "escopo", "id_chamado", "prioridade"];
    let semColunas = new Set();
    const semColunasTab = {};
    async function gravarTolerante(tabela, linhas) {
      const sem = (semColunasTab[tabela] = semColunasTab[tabela] || new Set());
      for (;;) {
        const ls = sem.size ? linhas.map((l) => { const x = { ...l }; sem.forEach((k) => delete x[k]); return x; }) : linhas;
        try { await emLotes(tabela, ls); return; }
        catch (e) {
          const col = (String(e.message).match(/'([a-z_]+)' column/) || [])[1];
          if (col && OPCIONAIS.includes(col) && !sem.has(col)) { sem.add(col); window.__avisoColunas = [...new Set([...(window.__avisoColunas || []), col])]; continue; }
          throw e;
        }
      }
    }
    async function gravarChamados(linhas) {
      for (;;) {
        const ls = semColunas.size ? linhas.map((l) => { const x = { ...l }; semColunas.forEach((k) => delete x[k]); return x; }) : linhas;
        try { await emLotes("rel_chamados", ls); return; }
        catch (e) {
          const col = (String(e.message).match(/'([a-z_]+)' column/) || [])[1];
          if (col && OPCIONAIS.includes(col) && !semColunas.has(col)) {
            semColunas.add(col);
            console.warn(`Coluna "${col}" não existe em rel_chamados — rode o SQL de atualização (sql/prazos.sql). Gravando sem ela.`);
            window.__avisoColunas = [...semColunas];
            continue;
          }
          throw e;
        }
      }
    }

    return {
      modo: "online",
      async sessao() { const { data } = await sb.auth.getSession(); return data.session ? data.session.user : null; },
      async entrar(email, senha) { ok(await sb.auth.signInWithPassword({ email, password: senha })); },
      async sair() { await sb.auth.signOut(); },

      async listarMeses() { return tudo(() => sb.from("rel_meses").select("*").order("ano").order("mes")); },
      async obterLocais(ano, mes) { return tudo(() => sb.from("rel_locais").select("*").eq("ano", ano).eq("mes", mes).order("ordem")); },
      async obterLocaisAno(ano) { return tudo(() => sb.from("rel_locais").select("ano,mes,local,abertos,atendidos,pendentes,sla_ok,sla_not").eq("ano", ano)); },
      async obterChamados(ano, mes) { return tudo(() => sb.from("rel_chamados").select("*").eq("ano", ano).eq("mes", mes).order("linha")); },
      async listarProducao() { return tudo(() => sb.from("rel_producao").select("*").order("ano").order("mes").order("ordem")); },
      async listarEnvios() { return ok(await sb.from("rel_envios").select("*").order("enviado_em", { ascending: false }).limit(100)); },

      async salvarMes(m, info) {
        ok(await sb.from("rel_meses").upsert({
          ano: m.ano, mes: m.mes, origem: m.origem,
          abertos: m.totais.abertos, atendidos: m.totais.atendidos, pendentes: m.totais.pendentes,
          sla_ok: m.totais.sla_ok, sla_not: m.totais.sla_not, sem_sla: m.totais.sem_sla,
          tipos: m.totais.tipos || {}, arquivo: info.arquivo, atualizado_por: info.usuario, atualizado_em: new Date().toISOString(),
        }));
        // cópia de segurança do que já estava gravado: se a gravação nova falhar, volta como era
        const backupLocais = await tudo(() => sb.from("rel_locais").select("*").eq("ano", m.ano).eq("mes", m.mes));
        const backupCham = m.chamados && m.chamados.length ? await tudo(() => sb.from("rel_chamados").select("*").eq("ano", m.ano).eq("mes", m.mes)) : null;
        const restaurar = async () => {
          try {
            await sb.from("rel_locais").delete().eq("ano", m.ano).eq("mes", m.mes);
            if (backupLocais.length) await emLotes("rel_locais", backupLocais);
            if (backupCham) {
              await sb.from("rel_chamados").delete().eq("ano", m.ano).eq("mes", m.mes);
              if (backupCham.length) await emLotes("rel_chamados", backupCham.map(({ id, ...r }) => r));
            }
          } catch (e) { console.error("Falha ao restaurar a cópia de segurança", e); }
        };
        try {
        ok(await sb.from("rel_locais").delete().eq("ano", m.ano).eq("mes", m.mes));
        ok(await sb.from("rel_chamados").delete().eq("ano", m.ano).eq("mes", m.mes));
        await emLotes("rel_locais", m.grupos.map((g) => ({
          ano: m.ano, mes: m.mes, local: g.grupo, ordem: g.ordem,
          abertos: g.abertos, atendidos: g.atendidos, pendentes: g.pendentes,
          sla_ok: g.sla_ok, sla_not: g.sla_not, sem_sla: g.sem_sla, tipos: g.tipos || {},
        })));
        if (m.chamados && m.chamados.length) {
          await gravarChamados(m.chamados.map((c) => ({
            ano: m.ano, mes: m.mes, linha: c.linha, id_chamado: c.id_chamado || null, prioridade: c.prioridade || null, escopo: c.escopo || null, data_reporte: c.data_reporte || null, fechado_em: c.fechado_em || null, tempo_iniciar: c.tempo_iniciar ?? null, tempo_fechar: c.tempo_fechar ?? null, fechado_por: c.fechado_por || null, executado_por: c.executado_por || null, tipo: c.tipo, servico: c.servico, edificio: c.edificio,
            local: c.local, estado: c.estado, resolucao: c.resolucao, sla: c.sla,
          })));
        }
        } catch (e) { await restaurar(); throw e; }
      },
      async salvarProducao(p) {
        ok(await sb.from("rel_producao").delete().eq("ano", p.ano).eq("mes", p.mes));
        if (p.itens.length) await emLotes("rel_producao", p.itens.map((i) => ({ ano: p.ano, mes: p.mes, colaborador: i.colaborador, quantidade: i.quantidade, obs: i.obs || null, ordem: i.ordem })));
      },
      async excluirMes(ano, mes) {
        ok(await sb.from("rel_meses").delete().eq("ano", ano).eq("mes", mes));
        ok(await sb.from("rel_producao").delete().eq("ano", ano).eq("mes", mes));
      },
      async guardarArquivo(file) {
        const nome = new Date().toISOString().replace(/[:.]/g, "-") + "__" + file.name.replace(/[^\w.\-]+/g, "_");
        const r = await sb.storage.from(BUCKET).upload(nome, file, { upsert: false });
        if (r.error) throw new Error(r.error.message);
        return nome;
      },
      async linkArquivo(caminho) {
        const r = await sb.storage.from(BUCKET).createSignedUrl(caminho, 300);
        if (r.error) throw new Error(r.error.message);
        return r.data.signedUrl;
      },
      async registrarEnvio(e) { ok(await sb.from("rel_envios").insert(e)); },
      async excluirEnvios(lista) {
        const caminhos = lista.map((e) => e.caminho).filter(Boolean);
        if (caminhos.length) { const r = await sb.storage.from(BUCKET).remove(caminhos); if (r.error) console.warn("Arquivos não apagados do Storage:", r.error.message); }
        const ids = lista.map((e) => e.id);
        const r = await sb.from("rel_envios").delete().in("id", ids).select("id");
        if (r.error) throw new Error(r.error.message);
        if ((r.data || []).length < ids.length) throw new Error("O banco não permitiu excluir o histórico (permissão do Supabase).");
      },
      async ehAdm() {
        const r = await sb.rpc("rel_eh_adm");
        return !r.error && r.data === true;
      },
      async listarAjustes(ano, mes) { return tudo(() => sb.from("rel_sla_ajustes").select("*").eq("ano", ano).eq("mes", mes).order("ajustado_em", { ascending: false })); },
      async salvarAjustes(linhas) { if (linhas.length) ok(await sb.from("rel_sla_ajustes").upsert(linhas, { onConflict: "ano,mes,id_chamado" })); },
      async excluirAjustes(ids) { if (ids.length) ok(await sb.from("rel_sla_ajustes").delete().in("id", ids)); },
      async salvarEliminados(ano, mes, linhas) {
        ok(await sb.from("rel_eliminados").delete().eq("ano", ano).eq("mes", mes));
        await gravarTolerante("rel_eliminados", linhas.map((l) => ({ ...l, ano, mes })));
      },
      async listarEliminados(ano, mes) { return tudo(() => sb.from("rel_eliminados").select("*").eq("ano", ano).eq("mes", mes).order("id")); },
      async buscarEliminado(idChamado) { return ok(await sb.from("rel_eliminados").select("*").eq("id_chamado", String(idChamado)).order("ano", { ascending: false }).order("mes", { ascending: false })); },
      async listarInclusoes(ano, mes) { return tudo(() => sb.from("rel_inclusoes").select("*").eq("ano", ano).eq("mes", mes).order("incluido_em", { ascending: false })); },
      async salvarInclusao(i) { ok(await sb.from("rel_inclusoes").upsert(i, { onConflict: "ano,mes,id_chamado" })); },
      async excluirInclusao(ano, mes, idChamado) { ok(await sb.from("rel_inclusoes").delete().eq("ano", ano).eq("mes", mes).eq("id_chamado", String(idChamado))); },
      async excluirInclusoesTodas(ano, mes) { ok(await sb.from("rel_inclusoes").delete().eq("ano", ano).eq("mes", mes)); },
      async excluirEliminados(ids) { if (ids.length) ok(await sb.from("rel_eliminados").delete().in("id", ids)); },
      async limparEliminados(ano, mes) { ok(await sb.from("rel_eliminados").delete().eq("ano", ano).eq("mes", mes)); },
      async listarSemanas() { return tudo(() => sb.from("rel_semanal").select("*").order("inicio", { ascending: false })); },
      async salvarSemana(w) { ok(await sb.from("rel_semanal").upsert(w, { onConflict: "inicio,fim" })); },
      async excluirSemana(id) { ok(await sb.from("rel_semanal").delete().eq("id", id)); },
      // Chamados por Estação BRT (meses anteriores importados das planilhas BRT)
      async listarBrt(linha) { return tudo(() => sb.from("rel_brt").select("ano,mes,linha,estacao,tipo,quantidade,arquivo,enviado_por,enviado_em").eq("linha", linha).order("ano").order("mes").order("id")); },
      async salvarBrtMes(ano, mes, linha, linhas, meta) {
        ok(await sb.from("rel_brt").delete().eq("ano", ano).eq("mes", mes).eq("linha", linha));
        if (linhas.length) await gravarTolerante("rel_brt", linhas.map((l) => ({ ...l, ano, mes, linha, arquivo: meta.arquivo || null, enviado_por: meta.usuario || null })));
      },
      async excluirBrtMes(ano, mes, linha) { ok(await sb.from("rel_brt").delete().eq("ano", ano).eq("mes", mes).eq("linha", linha)); },
      // Estoque CIMI (entrada / saída / saldo)
      async listarEstoque() { return tudo(() => sb.from("rel_estoque").select("ano,mes,tipo,valor,quantidade,n_itens,arquivo,enviado_por,enviado_em").order("ano").order("mes").order("id")); },
      async itensEstoque(ano, mes) { const r = await sb.from("rel_estoque").select("tipo,itens").eq("ano", ano).eq("mes", mes); ok(r); return r.data || []; },
      async salvarEstoque(x, meta) {
        ok(await sb.from("rel_estoque").delete().eq("ano", x.ano).eq("mes", x.mes).eq("tipo", x.tipo));
        ok(await sb.from("rel_estoque").insert({ ano: x.ano, mes: x.mes, tipo: x.tipo, valor: x.valor, quantidade: x.quantidade, n_itens: x.itens.length, itens: x.itens, arquivo: meta.arquivo || null, enviado_por: meta.usuario || null }));
      },
      async excluirEstoque(ano, mes, tipo) { let q = sb.from("rel_estoque").delete().eq("ano", ano).eq("mes", mes); if (tipo) q = q.eq("tipo", tipo); ok(await q); },
    };
  }

  /* ---------------- MODO LOCAL ---------------- */
  function criarLocal() {
    const CHAVE = "relatorio_chamados_v1";
    const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } };
    let mem = Object.assign({ meses: [], locais: [], chamados: {}, producao: [], envios: [] }, ler());
    const gravar = () => {
      try { localStorage.setItem(CHAVE, JSON.stringify(mem)); }
      catch (e) { console.warn("Não foi possível gravar no navegador (limite de espaço). Os dados valem só até fechar a página.", e); }
    };
    const k = (a, m) => a + "-" + m;
    return {
      modo: "local",
      async sessao() { return { email: "modo local" }; },
      async entrar() {}, async sair() {},
      async listarMeses() { return [...mem.meses].sort((a, b) => a.ano - b.ano || a.mes - b.mes); },
      async obterLocais(ano, mes) { return mem.locais.filter((l) => l.ano === ano && l.mes === mes).sort((a, b) => a.ordem - b.ordem); },
      async obterLocaisAno(ano) { return mem.locais.filter((l) => l.ano === ano); },
      async obterChamados(ano, mes) { return mem.chamados[k(ano, mes)] || []; },
      async listarProducao() { return [...mem.producao].sort((a, b) => a.ano - b.ano || a.mes - b.mes || a.ordem - b.ordem); },
      async listarEnvios() { return [...mem.envios].reverse(); },
      async salvarMes(m, info) {
        mem.meses = mem.meses.filter((x) => !(x.ano === m.ano && x.mes === m.mes));
        mem.meses.push({ ano: m.ano, mes: m.mes, origem: m.origem, ...m.totais, arquivo: info.arquivo, atualizado_por: info.usuario, atualizado_em: new Date().toISOString() });
        mem.locais = mem.locais.filter((x) => !(x.ano === m.ano && x.mes === m.mes));
        m.grupos.forEach((g) => mem.locais.push({ ano: m.ano, mes: m.mes, local: g.grupo, ordem: g.ordem, abertos: g.abertos, atendidos: g.atendidos, pendentes: g.pendentes, sla_ok: g.sla_ok, sla_not: g.sla_not, sem_sla: g.sem_sla, tipos: g.tipos }));
        if (m.chamados && m.chamados.length) mem.chamados[k(m.ano, m.mes)] = m.chamados.map((c) => ({ ...c, ano: m.ano, mes: m.mes }));
        else delete mem.chamados[k(m.ano, m.mes)];
        gravar();
      },
      async salvarProducao(p) {
        mem.producao = mem.producao.filter((x) => !(x.ano === p.ano && x.mes === p.mes));
        p.itens.forEach((i) => mem.producao.push({ ano: p.ano, mes: p.mes, ...i }));
        gravar();
      },
      async excluirMes(ano, mes) {
        mem.meses = mem.meses.filter((x) => !(x.ano === ano && x.mes === mes));
        mem.locais = mem.locais.filter((x) => !(x.ano === ano && x.mes === mes));
        mem.producao = mem.producao.filter((x) => !(x.ano === ano && x.mes === mes));
        delete mem.chamados[k(ano, mes)];
        gravar();
      },
      async guardarArquivo() { return null; },
      async linkArquivo() { return null; },
      async registrarEnvio(e) { mem.envios.push({ ...e, id: Date.now(), enviado_em: new Date().toISOString() }); gravar(); },
      async excluirEnvios(lista) { const ids = lista.map((e) => e.id); mem.envios = mem.envios.filter((e) => !ids.includes(e.id)); gravar(); },
      async ehAdm() { return true; },
      async listarAjustes(ano, mes) { return (mem.ajustes || []).filter((a) => a.ano === ano && a.mes === mes); },
      async salvarAjustes(linhas) {
        mem.ajustes = (mem.ajustes || []).filter((a) => !linhas.some((l) => l.ano === a.ano && l.mes === a.mes && l.id_chamado === a.id_chamado));
        linhas.forEach((l, i) => mem.ajustes.push({ ...l, id: Date.now() + i, ajustado_em: new Date().toISOString() })); gravar();
      },
      async excluirAjustes(ids) { mem.ajustes = (mem.ajustes || []).filter((a) => !ids.includes(a.id)); gravar(); },
      async salvarEliminados(ano, mes, linhas) {
        mem.eliminados = (mem.eliminados || []).filter((x) => !(x.ano === ano && x.mes === mes));
        linhas.forEach((l, i) => mem.eliminados.push({ ...l, ano, mes, id: Date.now() + i })); gravar();
      },
      async listarEliminados(ano, mes) { return (mem.eliminados || []).filter((x) => x.ano === ano && x.mes === mes); },
      async buscarEliminado(idChamado) { return (mem.eliminados || []).filter((x) => String(x.id_chamado) === String(idChamado)).sort((a, b) => b.ano - a.ano || b.mes - a.mes); },
      async listarInclusoes(ano, mes) { return (mem.inclusoes || []).filter((x) => x.ano === ano && x.mes === mes); },
      async salvarInclusao(i) {
        mem.inclusoes = (mem.inclusoes || []).filter((x) => !(x.ano === i.ano && x.mes === i.mes && String(x.id_chamado) === String(i.id_chamado)));
        mem.inclusoes.push({ ...i, id: Date.now(), incluido_em: new Date().toISOString() }); gravar();
      },
      async excluirInclusao(ano, mes, idChamado) { mem.inclusoes = (mem.inclusoes || []).filter((x) => !(x.ano === ano && x.mes === mes && String(x.id_chamado) === String(idChamado))); gravar(); },
      async excluirInclusoesTodas(ano, mes) { mem.inclusoes = (mem.inclusoes || []).filter((x) => !(x.ano === ano && x.mes === mes)); gravar(); },
      async excluirEliminados(ids) { mem.eliminados = (mem.eliminados || []).filter((x) => !ids.includes(x.id)); gravar(); },
      async limparEliminados(ano, mes) { mem.eliminados = (mem.eliminados || []).filter((x) => !(x.ano === ano && x.mes === mes)); gravar(); },
      async listarSemanas() { return [...(mem.semanas || [])].sort((a, b) => (a.inicio < b.inicio ? 1 : -1)); },
      async salvarSemana(w) {
        mem.semanas = (mem.semanas || []).filter((x) => !(x.inicio === w.inicio && x.fim === w.fim));
        mem.semanas.push({ ...w, id: Date.now(), enviado_em: new Date().toISOString() }); gravar();
      },
      async excluirSemana(id) { mem.semanas = (mem.semanas || []).filter((x) => x.id !== id); gravar(); },
      async listarBrt(linha) { return (mem.brt || []).filter((x) => x.linha === linha); },
      async salvarBrtMes(ano, mes, linha, linhas, meta) {
        mem.brt = (mem.brt || []).filter((x) => !(x.ano === ano && x.mes === mes && x.linha === linha));
        linhas.forEach((l) => mem.brt.push({ ...l, ano, mes, linha, arquivo: meta.arquivo || null, enviado_por: meta.usuario || null, enviado_em: new Date().toISOString() }));
        gravar();
      },
      async excluirBrtMes(ano, mes, linha) { mem.brt = (mem.brt || []).filter((x) => !(x.ano === ano && x.mes === mes && x.linha === linha)); gravar(); },
      async listarEstoque() { return (mem.estoque || []).map(({ itens, ...r }) => r); },
      async itensEstoque(ano, mes) { return (mem.estoque || []).filter((x) => x.ano === ano && x.mes === mes).map((x) => ({ tipo: x.tipo, itens: x.itens })); },
      async salvarEstoque(x, meta) {
        mem.estoque = (mem.estoque || []).filter((e) => !(e.ano === x.ano && e.mes === x.mes && e.tipo === x.tipo));
        mem.estoque.push({ ano: x.ano, mes: x.mes, tipo: x.tipo, valor: x.valor, quantidade: x.quantidade, n_itens: x.itens.length, itens: x.itens, arquivo: meta.arquivo || null, enviado_por: meta.usuario || null, enviado_em: new Date().toISOString() });
        gravar();
      },
      async excluirEstoque(ano, mes, tipo) { mem.estoque = (mem.estoque || []).filter((e) => !(e.ano === ano && e.mes === mes && (!tipo || e.tipo === tipo))); gravar(); },
    };
  }

  window.DB = online ? criarSupabase() : criarLocal();
})();
