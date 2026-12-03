-- =============================================================
--  DATAS E TEMPOS DOS CHAMADOS (para revisar os "Sem SLA")
--  Supabase > SQL Editor > New query > colar tudo > RUN
--  (pode rodar mais de uma vez sem problema)
-- =============================================================
alter table rel_chamados add column if not exists data_reporte  text;
alter table rel_chamados add column if not exists fechado_em    text;
alter table rel_chamados add column if not exists tempo_iniciar int;   -- segundos
alter table rel_chamados add column if not exists tempo_fechar  int;   -- segundos
alter table rel_chamados add column if not exists fechado_por   text;

-- as mesmas informações para a lista de chamados eliminados
alter table rel_eliminados add column if not exists data_reporte  text;
alter table rel_eliminados add column if not exists fechado_em    text;
alter table rel_eliminados add column if not exists tempo_iniciar int;
alter table rel_eliminados add column if not exists tempo_fechar  int;

-- atualiza a lista de colunas que o site enxerga (evita o erro "schema cache")
notify pgrst, 'reload schema';
