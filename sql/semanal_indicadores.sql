-- =============================================================
--  RELATÓRIO SEMANAL — coluna dos indicadores de desempenho
--  (atendidos no prazo, tempo de atendimento, críticos, reincidência)
--  Supabase > SQL Editor > New query > colar tudo > RUN
--  (pode rodar mais de uma vez sem problema)
-- =============================================================
alter table rel_semanal add column if not exists indicadores jsonb;
notify pgrst, 'reload schema';
