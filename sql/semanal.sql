-- =============================================================
--  RELATÓRIO DE CHAMADOS SEMANAL — tabela nova
--  Supabase > SQL Editor > New query > colar tudo > RUN
--  (pode rodar mais de uma vez sem problema)
-- =============================================================
create table if not exists rel_semanal (
  id            bigserial primary key,
  inicio        date not null,
  fim           date not null,
  total         int not null default 0,
  fechados      int not null default 0,
  em_curso      int not null default 0,
  pausados      int not null default 0,
  outros        int not null default 0,
  por_estado    jsonb not null default '{}'::jsonb,
  por_local     jsonb not null default '{}'::jsonb,
  por_servico   jsonb not null default '{}'::jsonb,
  arquivo       text,
  enviado_em    timestamptz not null default now(),
  enviado_por   text,
  unique (inicio, fim)
);

grant select, insert, update, delete on rel_semanal to authenticated;
grant usage, select on sequence rel_semanal_id_seq to authenticated;

alter table rel_semanal enable row level security;
drop policy if exists "logados_acessam" on rel_semanal;
create policy "logados_acessam" on rel_semanal for all to authenticated using (true) with check (true);
