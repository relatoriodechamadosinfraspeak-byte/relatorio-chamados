-- =============================================================
--  ESTOQUE CIMI — Entrada / Saída / Saldo Geral em Estoque
--  Supabase > SQL Editor > New query > colar tudo > RUN
--  (pode rodar mais de uma vez sem problema)
--  Uma linha por mês e por tipo ('entrada', 'saida', 'saldo'),
--  com os totais e a lista de itens da planilha enviada.
-- =============================================================
create table if not exists rel_estoque (
  id           bigserial primary key,
  ano          int  not null,
  mes          int  not null,
  tipo         text not null,          -- 'entrada' | 'saida' | 'saldo'
  valor        numeric not null default 0,
  quantidade   numeric not null default 0,
  n_itens      int  not null default 0,
  itens        jsonb,                  -- [codigo, descricao, quantidade, valor, data]
  arquivo      text,
  enviado_por  text,
  enviado_em   timestamptz not null default now(),
  unique (ano, mes, tipo)
);

grant select, insert, update, delete on rel_estoque to authenticated;
grant usage, select on sequence rel_estoque_id_seq to authenticated;

alter table rel_estoque enable row level security;
drop policy if exists "logados_veem" on rel_estoque;
create policy "logados_veem" on rel_estoque for select to authenticated using (true);
drop policy if exists "so_adm_grava" on rel_estoque;
create policy "so_adm_grava" on rel_estoque for all to authenticated
  using (rel_eh_adm()) with check (rel_eh_adm());

notify pgrst, 'reload schema';
