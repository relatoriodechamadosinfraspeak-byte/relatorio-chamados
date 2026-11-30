-- =============================================================
--  CRIAR OS USUÁRIOS DE UMA VEZ (na sequência da equipe)
--  Supabase > SQL Editor > New query > colar tudo > RUN
--
--  • Senha provisória de todos: troque o texto abaixo, se quiser,
--    ANTES de rodar (mínimo 6 caracteres).
--  • Pode rodar de novo sem problema: quem já existe é ignorado.
-- =============================================================
do $$
declare
  senha_provisoria text := '123456';   -- senha provisória de todos
  u record;
  novo_id uuid;
begin
  for u in
    select * from (values
      (1, 'marcelo.melo',       'ADM'),
      (2, 'jose.costa',         'Coordenador'),
      (3, 'dherci.santos',      'Supervisora'),
      (4, 'eguimarcio.alves',   'Supervisor'),
      (5, 'werles.beirigo',     'Encarregado'),
      (6, 'izabella.goncalves', 'Jovem Aprendiz'),
      (7, 'samila.gomes',       'Jovem Aprendiz')
    ) as t(ordem, usuario, perfil)
    order by ordem
  loop
    if exists (select 1 from auth.users where email = u.usuario || '@redemobconsorcio.com.br') then
      raise notice 'Já existe: %', u.usuario;
      continue;
    end if;

    novo_id := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new,
      email_change_token_current, phone_change, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', novo_id, 'authenticated', 'authenticated',
      u.usuario || '@redemobconsorcio.com.br',
      extensions.crypt(senha_provisoria, extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('usuario', u.usuario, 'perfil', u.perfil, 'ordem', u.ordem),
      now(), now(),
      '', '', '', '', '', '', '', ''
    );

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), novo_id, novo_id::text,
      jsonb_build_object('sub', novo_id::text, 'email', u.usuario || '@redemobconsorcio.com.br', 'email_verified', true),
      'email', now(), now(), now()
    );

    raise notice 'Criado: % (%)', u.usuario, u.perfil;
  end loop;
end $$;

-- Conferência: lista os usuários na sequência
select raw_user_meta_data->>'ordem'   as "#",
       raw_user_meta_data->>'usuario' as usuario,
       email,
       raw_user_meta_data->>'perfil'  as perfil
from auth.users
where email like '%@redemobconsorcio.com.br'
order by (raw_user_meta_data->>'ordem')::int nulls last;
