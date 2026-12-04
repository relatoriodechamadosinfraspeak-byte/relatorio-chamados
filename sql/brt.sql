-- =============================================================
--  CHAMADOS POR ESTAÇÃO BRT — tabela nova
--  Supabase > SQL Editor > New query > colar tudo > RUN
--  (pode rodar mais de uma vez sem problema)
--  Guarda os meses anteriores importados das planilhas BRT
--  (Leste-Oeste = 'LO', Norte-Sul = 'NS'). Os meses que têm os
--  chamados gravados no sistema são calculados direto deles.
-- =============================================================
create table if not exists rel_brt (
  id           bigserial primary key,
  ano          int  not null,
  mes          int  not null,
  linha        text not null,          -- 'LO' ou 'NS'
  estacao      text not null,
  tipo         text not null,
  quantidade   int  not null default 0,
  arquivo      text,
  enviado_por  text,
  enviado_em   timestamptz not null default now()
);
create index if not exists rel_brt_mes on rel_brt (linha, ano, mes);

grant select, insert, update, delete on rel_brt to authenticated;
grant usage, select on sequence rel_brt_id_seq to authenticated;

alter table rel_brt enable row level security;
-- todos os logados veem; só ADM grava/apaga
drop policy if exists "logados_veem" on rel_brt;
create policy "logados_veem" on rel_brt for select to authenticated using (true);
drop policy if exists "so_adm_grava" on rel_brt;
create policy "so_adm_grava" on rel_brt for all to authenticated
  using (rel_eh_adm()) with check (rel_eh_adm());

notify pgrst, 'reload schema';
