-- =============================================================
--  AJUSTES DE SLA (somente ADM) — rode no Supabase:
--  SQL Editor > New query > colar tudo > RUN
--  (pode rodar mais de uma vez sem problema)
-- =============================================================

-- 1) Quem é ADM (pode ajustar SLA, importar e excluir meses)
create table if not exists rel_adms (
  email text primary key
);
insert into rel_adms (email) values ('marcelo.melo@redemobconsorcio.com.br')
on conflict (email) do nothing;

create or replace function rel_eh_adm() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rel_adms where lower(email) = lower(auth.jwt() ->> 'email'));
$$;
grant execute on function rel_eh_adm() to authenticated;

alter table rel_adms enable row level security;
drop policy if exists "adm_ve_a_si" on rel_adms;
create policy "adm_ve_a_si" on rel_adms for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));
grant select on rel_adms to authenticated;

-- 2) Identificação do chamado na lista (para o ajuste valer mesmo reenviando a planilha)
alter table rel_chamados add column if not exists id_chamado text;
alter table rel_chamados add column if not exists prioridade text;
create index if not exists rel_chamados_id_idx on rel_chamados (id_chamado);

-- 3) Registro dos ajustes (só o ADM vê e altera)
create table if not exists rel_sla_ajustes (
  id            bigserial primary key,
  ano int not null, mes int not null,
  id_chamado    text not null,
  local         text, edificio text, tipo text,
  sla_original  text not null,
  sla_novo      text not null check (sla_novo in ('Cumprido', 'Não cumprido')),
  motivo        text not null check (length(trim(motivo)) >= 5),
  ajustado_por  text,
  ajustado_em   timestamptz not null default now(),
  unique (ano, mes, id_chamado)
);
grant select, insert, update, delete on rel_sla_ajustes to authenticated;
grant usage, select on sequence rel_sla_ajustes_id_seq to authenticated;

alter table rel_sla_ajustes enable row level security;
drop policy if exists "so_adm" on rel_sla_ajustes;
create policy "so_adm" on rel_sla_ajustes for all to authenticated
  using (rel_eh_adm()) with check (rel_eh_adm());
