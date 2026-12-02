-- =============================================================
--  RELATÓRIO DE CHAMADOS — estrutura do banco (Supabase)
--  Cole tudo no Supabase > SQL Editor > New query > RUN.
--  Pode rodar mais de uma vez sem problema.
-- =============================================================

-- 1) Totais de cada mês
create table if not exists rel_meses (
  ano            int  not null,
  mes            int  not null check (mes between 1 and 12),
  origem         text not null default 'resumo',   -- 'dados' = calculado das abas DADOS / 'resumo' = lido da aba MANUTENÇÂO <MÊS>
  abertos        int, atendidos int, pendentes int,
  sla_ok         int, sla_not   int, sem_sla   int,
  tipos          jsonb not null default '{}'::jsonb,
  arquivo        text,
  atualizado_em  timestamptz not null default now(),
  atualizado_por text,
  primary key (ano, mes)
);

-- 2) Números por local (terminal, estações BRT, PA's...) em cada mês
create table if not exists rel_locais (
  ano int not null, mes int not null, local text not null,
  ordem int default 0,
  abertos int, atendidos int, pendentes int,
  sla_ok int, sla_not int, sem_sla int,
  tipos jsonb not null default '{}'::jsonb,
  primary key (ano, mes, local),
  foreign key (ano, mes) references rel_meses (ano, mes) on delete cascade
);

-- 3) Chamados linha a linha (abas DADOS / DADOS SLA NOT / DADOS - TIPO DE SERVIÇO)
create table if not exists rel_chamados (
  id        bigserial primary key,
  ano int not null, mes int not null, linha int,
  tipo text, servico text, edificio text, local text,
  estado text, resolucao text, sla text,
  foreign key (ano, mes) references rel_meses (ano, mes) on delete cascade
);
create index if not exists rel_chamados_mes_idx on rel_chamados (ano, mes);

-- 4) Produtividade (aba PROD. MANUTENÇÃO)
create table if not exists rel_producao (
  ano int not null, mes int not null, colaborador text not null,
  quantidade int not null default 0,
  obs text, ordem int default 0,
  primary key (ano, mes, colaborador)
);

-- 5) Histórico de envios de planilha
create table if not exists rel_envios (
  id          bigserial primary key,
  arquivo     text,
  caminho     text,          -- onde o arquivo original ficou guardado (Storage)
  resumo      text,          -- ex.: "Out/2026 (dados) · Jan–Set/2026 (resumo) · Produtividade: 14 meses"
  enviado_em  timestamptz not null default now(),
  enviado_por text
);

-- ---------- Liberar as tabelas para o site (Data API) ----------
grant usage on schema public to authenticated;
grant select, insert, update, delete on rel_meses, rel_locais, rel_chamados, rel_producao, rel_envios to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ---------- Segurança: só quem faz login acessa ----------
alter table rel_meses    enable row level security;
alter table rel_locais   enable row level security;
alter table rel_chamados enable row level security;
alter table rel_producao enable row level security;
alter table rel_envios   enable row level security;

do $$
declare t text;
begin
  foreach t in array array['rel_meses','rel_locais','rel_chamados','rel_producao','rel_envios'] loop
    execute format('drop policy if exists "logados_acessam" on %I', t);
    execute format('create policy "logados_acessam" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ---------- Pasta para guardar as planilhas originais ----------
insert into storage.buckets (id, name, public)
values ('planilhas-chamados', 'planilhas-chamados', false)
on conflict (id) do nothing;

drop policy if exists "planilhas_logados" on storage.objects;
create policy "planilhas_logados" on storage.objects
  for all to authenticated
  using (bucket_id = 'planilhas-chamados')
  with check (bucket_id = 'planilhas-chamados');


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
