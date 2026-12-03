-- =============================================================
--  PRODUTIVIDADE: quem executou o chamado (pela "Descrição do estado")
--  Supabase > SQL Editor > New query > colar tudo > RUN
-- =============================================================
alter table rel_chamados add column if not exists executado_por text;
notify pgrst, 'reload schema';
