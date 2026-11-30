/* ============================================================
   CONFIGURAÇÃO — preencha com os dados do SEU projeto Supabase
   (Supabase > Project Settings > API)

   Se deixar em branco, o sistema funciona em "MODO LOCAL":
   os dados ficam só neste navegador (bom para testar).
   ============================================================ */
window.CONFIG = {
  SUPABASE_URL: "",       // ex.: "https://abcdefgh.supabase.co"
  SUPABASE_ANON_KEY: "",  // a chave "anon public" (pode ficar no site, é pública)

  // Login só com o usuário (ex.: marcelo.melo). O sistema completa com este domínio.
  // No Supabase, crie os usuários como  marcelo.melo@redemob.com.br  (mesmo domínio daqui).
  DOMINIO_LOGIN: "redemob.com.br",

  NOME_SISTEMA: "Relatório de Chamados",
  SUBTITULO: "Manutenção · Infraestrutura de Transportes",

  // Meta de SLA (%) usada para destacar os locais abaixo da meta
  META_SLA: 90,
  // Meta de atendimento (%) — chamados fechados sobre abertos
  META_ATENDIMENTO: 90,
};
