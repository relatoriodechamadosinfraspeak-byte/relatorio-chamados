-- =============================================================
--  INCLUSÃO MANUAL DE CHAMADOS ELIMINADOS (somente ADM)
--  Rode DEPOIS do ajustes.sql:
--  Supabase > SQL Editor > New query > colar tudo > RUN
--  (pode rodar mais de uma vez sem problema)
-- =============================================================

-- Chamados que os filtros eliminaram em cada mês (para poder buscar pelo número)
create table if not exists rel_eliminados (
  id           bigserial primary key,
  ano int not null, mes int not null,
  id_chamado   text,
  motivo       text,
  tipo text, servico text, edificio text, local text,
  estado text, resolucao text, sla text,
  fechado_por text, descricao text, prioridade text
);
create index if not exists rel_eliminados_mes_idx on rel_eliminados (ano, mes);
create index if not exists rel_eliminados_id_idx on rel_eliminados (id_chamado);

-- Chamados eliminados que o ADM decidiu incluir de volta
create table if not exists rel_inclusoes (
  id            bigserial primary key,
  ano int not null, mes int not null,
  id_chamado    text not null,
  motivo        text,
  escopo        text not null default 'chamados,sla,tipos,producao',  -- onde o chamado entra
  incluido_por  text,
  incluido_em   timestamptz not null default now(),
  unique (ano, mes, id_chamado)
);

alter table rel_inclusoes add column if not exists escopo text not null default 'chamados,sla,tipos,producao';
-- em quais quadros o chamado conta (vazio = em todos)
alter table rel_chamados add column if not exists escopo text;

grant select, insert, update, delete on rel_eliminados, rel_inclusoes to authenticated;
grant usage, select on sequence rel_eliminados_id_seq, rel_inclusoes_id_seq to authenticated;

alter table rel_eliminados enable row level security;
alter table rel_inclusoes  enable row level security;
drop policy if exists "so_adm" on rel_eliminados;
drop policy if exists "so_adm" on rel_inclusoes;
create policy "so_adm" on rel_eliminados for all to authenticated using (rel_eh_adm()) with check (rel_eh_adm());
create policy "so_adm" on rel_inclusoes  for all to authenticated using (rel_eh_adm()) with check (rel_eh_adm());
