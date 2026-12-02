/* ============================================================
   CONFIGURAÇÃO — preencha com os dados do SEU projeto Supabase
   (Supabase > Project Settings > API)

   Se deixar em branco, o sistema funciona em "MODO LOCAL":
   os dados ficam só neste navegador (bom para testar).
   ============================================================ */
window.CONFIG = {
  SUPABASE_URL: "https://xevcqctorvxnxhtadmdy.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_HYKwhhR4hKN1pPmNHVhaHw_aAvmTfup",  // Supabase > Project Settings > API Keys > Publishable key (sb_publishable_...)

  // Login só com o usuário (ex.: marcelo.melo). O sistema completa com este domínio.
  // No Supabase, crie os usuários como  marcelo.melo@redemobconsorcio.com.br  (mesmo domínio daqui).
  DOMINIO_LOGIN: "redemobconsorcio.com.br",

  // PRODUTIVIDADE ("Fechado por"): nomes que NÃO entram na contagem.
  // Basta um pedaço do nome, sem acento (maiúsculas/minúsculas tanto faz).
  EXCLUIR_PRODUTIVIDADE: ["DHERCI", "EGUIMARCIO", "MARCELO BRUNO", "JOSE AMAURY", "WERLES"],

  // ADM: pode importar planilhas, excluir meses e ajustar o SLA (usuário antes do @)
  ADMS: ["marcelo.melo"],

  NOME_SISTEMA: "Relatório de Chamados",
  SUBTITULO: "Manutenção · Infraestrutura de Transportes",

  // Meta de SLA (%) usada para destacar os locais abaixo da meta
  META_SLA: 90,
  // Meta de atendimento (%) — chamados fechados sobre abertos
  META_ATENDIMENTO: 90,
};
