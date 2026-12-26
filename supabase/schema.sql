-- =====================================================================
-- Creche+ · esquema do banco (Supabase / PostgreSQL)
-- Rode este arquivo inteiro no SQL Editor do Supabase, depois o seed.sql.
-- =====================================================================

-- ---------- Tipos ----------
create type public.papel as enum ('responsavel', 'diretor');
create type public.turno as enum ('manha', 'tarde', 'integral');
create type public.status_solicitacao as enum (
  'enviada',        -- a família pediu a vaga
  'em_analise',     -- a creche está avaliando turma, turno e vagas
  'lista_espera',   -- sem vaga agora; a criança entrou na fila
  'vaga_ofertada',  -- a creche tem vaga e chamou a família para a matrícula
  'matriculada',    -- matrícula confirmada (ocupa vaga na turma)
  'recusada',       -- a creche não pode atender
  'cancelada'       -- a família desistiu
);

-- ---------- Tabelas ----------
create table public.creches (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null,
  bairro        text not null,
  endereco      text,
  cidade        text not null default 'Boa Vista',
  uf            text not null default 'RR',
  telefone      text,
  email         text,
  lat           double precision,
  lng           double precision,
  horario_manha text,
  horario_tarde text,
  sobre         text,
  foto_url      text,
  cor           text default '#4A5CF4',
  criado_em     timestamptz not null default now()
);

create table public.perfis (
  id         uuid primary key references auth.users (id) on delete cascade,
  papel      public.papel not null default 'responsavel',
  nome       text not null default '',
  telefone   text,
  endereco   text,
  bairro     text,
  cpf        text,
  creche_id  uuid references public.creches (id) on delete set null,
  criado_em  timestamptz not null default now()
);

create table public.turmas (
  id               uuid primary key default gen_random_uuid(),
  creche_id        uuid not null references public.creches (id) on delete cascade,
  nome             text not null,
  idade_min_meses  int  not null default 0 check (idade_min_meses >= 0),
  idade_max_meses  int  not null default 71 check (idade_max_meses >= idade_min_meses),
  turno            public.turno not null default 'manha',
  capacidade       int  not null check (capacidade >= 0),
  unique (creche_id, nome, turno)
);

create table public.criancas (
  id               uuid primary key default gen_random_uuid(),
  responsavel_id   uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  nome             text not null check (length(trim(nome)) > 0),
  data_nascimento  date not null check (data_nascimento <= current_date),
  cpf              text,
  -- Campo livre e opcional: alergias, alimentação, medicação, apoio.
  -- Não pede diagnóstico nem rótulo; só a creche com pedido ativo enxerga.
  cuidados         text,
  criado_em        timestamptz not null default now()
);

create table public.solicitacoes (
  id               uuid primary key default gen_random_uuid(),
  crianca_id       uuid not null references public.criancas (id) on delete cascade,
  creche_id        uuid not null references public.creches (id) on delete cascade,
  turma_id         uuid references public.turmas (id) on delete set null,
  turno_preferido  public.turno not null default 'manha',
  observacao       text,
  status           public.status_solicitacao not null default 'enviada',
  ultima_nota      text,
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now()
);
-- Um pedido ativo por criança em cada creche.
create unique index solicitacao_ativa_unica on public.solicitacoes (crianca_id, creche_id)
  where status not in ('recusada', 'cancelada');

create table public.solicitacao_eventos (
  id              bigint generated always as identity primary key,
  solicitacao_id  uuid not null references public.solicitacoes (id) on delete cascade,
  status          public.status_solicitacao not null,
  nota            text,
  autor_id        uuid default auth.uid(),
  criado_em       timestamptz not null default now()
);

create table public.conversas (
  id              uuid primary key default gen_random_uuid(),
  creche_id       uuid not null references public.creches (id) on delete cascade,
  responsavel_id  uuid not null references public.perfis (id) on delete cascade,
  ultima_em       timestamptz not null default now(),
  unique (creche_id, responsavel_id)
);

create table public.mensagens (
  id           bigint generated always as identity primary key,
  conversa_id  uuid not null references public.conversas (id) on delete cascade,
  autor_id     uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  texto        text not null check (length(trim(texto)) between 1 and 2000),
  criado_em    timestamptz not null default now(),
  lida_em      timestamptz
);

create table public.favoritos (
  responsavel_id  uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  creche_id       uuid not null references public.creches (id) on delete cascade,
  primary key (responsavel_id, creche_id)
);

create table public.notificacoes (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null references public.perfis (id) on delete cascade,
  titulo      text not null,
  texto       text,
  link        text,
  lida        boolean not null default false,
  criado_em   timestamptz not null default now()
);

create index on public.solicitacoes (creche_id, status);
create index on public.mensagens (conversa_id, criado_em);
create index on public.notificacoes (usuario_id, lida, criado_em desc);

-- ---------- Funções auxiliares de permissão ----------
create or replace function public.meu_papel() returns public.papel
language sql stable security definer set search_path = public as $$
  select papel from perfis where id = auth.uid()
$$;

create or replace function public.minha_creche() returns uuid
language sql stable security definer set search_path = public as $$
  select creche_id from perfis where id = auth.uid() and papel = 'diretor'
$$;

create or replace function public.idade_meses(nasc date) returns int
language sql immutable as $$
  select (extract(year from age(current_date, nasc)) * 12 + extract(month from age(current_date, nasc)))::int
$$;

-- Notifica todos os diretores de uma creche.
create or replace function public.notificar_creche(p_creche uuid, p_titulo text, p_texto text, p_link text)
returns void language sql security definer set search_path = public as $$
  insert into notificacoes (usuario_id, titulo, texto, link)
  select id, p_titulo, p_texto, p_link from perfis where creche_id = p_creche and papel = 'diretor'
$$;

-- ---------- Novo usuário => perfil de responsável ----------
create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfis (id, nome)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nome', new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;

create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.criar_perfil();

-- ---------- Vagas calculadas (capacidade - matriculadas) ----------
create or replace function public.vagas_turmas(p_creche uuid default null)
returns table (
  turma_id uuid, creche_id uuid, nome text, turno public.turno,
  idade_min_meses int, idade_max_meses int, capacidade int, matriculadas int, vagas int
) language sql stable security definer set search_path = public as $$
  select t.id, t.creche_id, t.nome, t.turno, t.idade_min_meses, t.idade_max_meses, t.capacidade,
         count(s.id)::int,
         greatest(t.capacidade - count(s.id)::int, 0)
  from turmas t
  left join solicitacoes s on s.turma_id = t.id and s.status = 'matriculada'
  where p_creche is null or t.creche_id = p_creche
  group by t.id
  order by t.idade_min_meses, t.turno
$$;

create or replace function public.creches_com_vagas()
returns table (id uuid, vagas int, turmas int)
language sql stable security definer set search_path = public as $$
  select c.id, coalesce(sum(v.vagas), 0)::int, count(v.turma_id)::int
  from creches c left join vagas_turmas() v on v.creche_id = c.id
  group by c.id
$$;

-- ---------- Pedido de vaga (família) ----------
create or replace function public.ao_criar_solicitacao() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  insert into solicitacao_eventos (solicitacao_id, status, nota, autor_id)
  values (new.id, 'enviada', new.observacao, auth.uid());
  select nome into v_nome from criancas where id = new.crianca_id;
  perform notificar_creche(new.creche_id, 'Novo pedido de vaga',
    v_nome || ' · turno ' || replace(new.turno_preferido::text, 'manha', 'manhã'), '/creche/pedidos/' || new.id);
  return new;
end $$;

create trigger ao_criar_solicitacao after insert on public.solicitacoes
  for each row execute function public.ao_criar_solicitacao();

create or replace function public.cancelar_solicitacao(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s solicitacoes;
begin
  select so.* into s from solicitacoes so join criancas c on c.id = so.crianca_id
  where so.id = p_id and c.responsavel_id = auth.uid() for update of so;
  if not found then raise exception 'Pedido não encontrado'; end if;
  if s.status in ('matriculada', 'recusada', 'cancelada') then
    raise exception 'Este pedido não pode mais ser cancelado';
  end if;
  update solicitacoes set status = 'cancelada', atualizado_em = now(), ultima_nota = 'Cancelado pela família'
  where id = p_id;
  insert into solicitacao_eventos (solicitacao_id, status, nota) values (p_id, 'cancelada', 'Cancelado pela família');
  perform notificar_creche(s.creche_id, 'Pedido cancelado pela família', null, '/creche/pedidos/' || p_id);
end $$;

-- ---------- Resposta da creche (diretor) ----------
create or replace function public.atualizar_solicitacao(
  p_id uuid, p_status public.status_solicitacao, p_nota text default null, p_turma uuid default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  s solicitacoes;
  t turmas;
  ocupadas int;
  v_resp uuid;
  v_crianca text;
  permitido boolean;
  rotulo text;
begin
  select * into s from solicitacoes where id = p_id and creche_id = minha_creche() for update;
  if not found then raise exception 'Pedido não encontrado para a sua creche'; end if;

  permitido := case s.status
    when 'enviada'       then p_status in ('em_analise', 'lista_espera', 'vaga_ofertada', 'recusada')
    when 'em_analise'    then p_status in ('lista_espera', 'vaga_ofertada', 'recusada')
    when 'lista_espera'  then p_status in ('vaga_ofertada', 'recusada')
    when 'vaga_ofertada' then p_status in ('matriculada', 'lista_espera', 'recusada')
    else false end;
  if not permitido then
    raise exception 'Mudança de "%" para "%" não é permitida', s.status, p_status;
  end if;

  if p_turma is not null then
    select * into t from turmas where id = p_turma and creche_id = s.creche_id;
    if not found then raise exception 'Turma inválida'; end if;
  end if;

  if p_status = 'matriculada' then
    if coalesce(p_turma, s.turma_id) is null then
      raise exception 'Escolha a turma para confirmar a matrícula';
    end if;
    -- trava a turma para duas matrículas simultâneas não estourarem a capacidade
    select * into t from turmas where id = coalesce(p_turma, s.turma_id) for update;
    select count(*) into ocupadas from solicitacoes where turma_id = t.id and status = 'matriculada';
    if ocupadas >= t.capacidade then
      raise exception 'A turma % está cheia (% de % vagas ocupadas)', t.nome, ocupadas, t.capacidade;
    end if;
  end if;

  update solicitacoes
     set status = p_status, turma_id = coalesce(p_turma, turma_id),
         ultima_nota = p_nota, atualizado_em = now()
   where id = p_id;
  insert into solicitacao_eventos (solicitacao_id, status, nota) values (p_id, p_status, p_nota);

  select c.responsavel_id, c.nome into v_resp, v_crianca from criancas c where c.id = s.crianca_id;
  rotulo := case p_status
    when 'em_analise' then 'está em análise'
    when 'lista_espera' then 'entrou na lista de espera'
    when 'vaga_ofertada' then 'tem vaga! Veja os próximos passos'
    when 'matriculada' then 'foi matriculado(a)'
    when 'recusada' then 'não pôde ser atendido'
    else p_status::text end;
  insert into notificacoes (usuario_id, titulo, texto, link)
  values (v_resp, 'Pedido de ' || v_crianca || ' ' || rotulo, p_nota, '/pedidos/' || p_id);
end $$;

-- Posição na fila: ordem de chegada entre os pedidos em lista de espera da mesma creche.
create or replace function public.posicao_fila(p_id uuid) returns int
language sql stable security definer set search_path = public as $$
  with alvo as (
    select s.* from solicitacoes s join criancas c on c.id = s.crianca_id
    where s.id = p_id and s.status = 'lista_espera'
      and (c.responsavel_id = auth.uid() or s.creche_id = minha_creche())
  )
  select (count(*) + 1)::int from solicitacoes o, alvo a
  where o.creche_id = a.creche_id and o.status = 'lista_espera' and o.criado_em < a.criado_em
    and exists (select 1 from alvo)
$$;

-- ---------- Conversas ----------
create or replace function public.abrir_conversa(p_creche uuid default null, p_responsavel uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_creche uuid; v_resp uuid;
begin
  if meu_papel() = 'diretor' then
    v_creche := minha_creche(); v_resp := p_responsavel;
    -- diretor só conversa com famílias que pediram vaga na sua creche
    if not exists (select 1 from solicitacoes s join criancas c on c.id = s.crianca_id
                   where s.creche_id = v_creche and c.responsavel_id = v_resp) then
      raise exception 'Esta família não tem pedido na sua creche';
    end if;
  else
    v_creche := p_creche; v_resp := auth.uid();
  end if;
  if v_creche is null or v_resp is null then raise exception 'Conversa inválida'; end if;
  insert into conversas (creche_id, responsavel_id) values (v_creche, v_resp)
  on conflict (creche_id, responsavel_id) do update set creche_id = excluded.creche_id
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.ao_enviar_mensagem() returns trigger
language plpgsql security definer set search_path = public as $$
declare cv conversas; v_autor text;
begin
  update conversas set ultima_em = new.criado_em where id = new.conversa_id returning * into cv;
  if new.autor_id = cv.responsavel_id then
    select nome into v_autor from perfis where id = new.autor_id;
    perform notificar_creche(cv.creche_id, 'Nova mensagem de ' || coalesce(nullif(v_autor, ''), 'uma família'),
      left(new.texto, 120), '/mensagens/' || cv.id);
  else
    select nome into v_autor from creches where id = cv.creche_id;
    insert into notificacoes (usuario_id, titulo, texto, link)
    values (cv.responsavel_id, 'Nova mensagem de ' || v_autor, left(new.texto, 120), '/mensagens/' || cv.id);
  end if;
  return new;
end $$;

create trigger ao_enviar_mensagem after insert on public.mensagens
  for each row execute function public.ao_enviar_mensagem();

create or replace function public.participa_conversa(p_conversa uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversas where id = p_conversa
                 and (responsavel_id = auth.uid() or creche_id = minha_creche()))
$$;

create or replace function public.marcar_lidas(p_conversa uuid) returns void
language sql security definer set search_path = public as $$
  update mensagens set lida_em = now()
  where conversa_id = p_conversa and lida_em is null and autor_id <> auth.uid()
    and participa_conversa(p_conversa)
$$;

-- Lista de conversas já com nome do outro lado, última mensagem e não lidas.
create or replace function public.minhas_conversas()
returns table (id uuid, creche_id uuid, responsavel_id uuid, titulo text, subtitulo text,
               ultima_texto text, ultima_em timestamptz, nao_lidas int)
language sql stable security definer set search_path = public as $$
  select cv.id, cv.creche_id, cv.responsavel_id,
         case when cv.responsavel_id = auth.uid() then c.nome else coalesce(nullif(p.nome, ''), 'Família') end,
         case when cv.responsavel_id = auth.uid() then c.bairro else 'Família' end,
         (select m.texto from mensagens m where m.conversa_id = cv.id order by m.criado_em desc limit 1),
         cv.ultima_em,
         (select count(*)::int from mensagens m where m.conversa_id = cv.id and m.lida_em is null and m.autor_id <> auth.uid())
  from conversas cv
  join creches c on c.id = cv.creche_id
  join perfis p on p.id = cv.responsavel_id
  where cv.responsavel_id = auth.uid() or cv.creche_id = minha_creche()
  order by cv.ultima_em desc
$$;

-- ---------- Listas prontas para as telas ----------
create or replace function public.minhas_solicitacoes()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'atualizado_em' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', s.id, 'status', s.status, 'turno_preferido', s.turno_preferido, 'observacao', s.observacao,
      'ultima_nota', s.ultima_nota, 'criado_em', s.criado_em, 'atualizado_em', s.atualizado_em,
      'crianca', jsonb_build_object('id', c.id, 'nome', c.nome, 'data_nascimento', c.data_nascimento),
      'creche', jsonb_build_object('id', cr.id, 'nome', cr.nome, 'bairro', cr.bairro, 'cor', cr.cor, 'foto_url', cr.foto_url),
      'turma', (select jsonb_build_object('id', t.id, 'nome', t.nome, 'turno', t.turno) from turmas t where t.id = s.turma_id),
      'posicao_fila', posicao_fila(s.id),
      'eventos', (select coalesce(jsonb_agg(jsonb_build_object('status', e.status, 'nota', e.nota, 'criado_em', e.criado_em) order by e.criado_em), '[]')
                  from solicitacao_eventos e where e.solicitacao_id = s.id)
    ) x
    from solicitacoes s join criancas c on c.id = s.crianca_id join creches cr on cr.id = s.creche_id
    where c.responsavel_id = auth.uid()
  ) q
$$;

create or replace function public.pedidos_da_creche()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'criado_em'), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', s.id, 'status', s.status, 'turno_preferido', s.turno_preferido, 'observacao', s.observacao,
      'ultima_nota', s.ultima_nota, 'criado_em', s.criado_em, 'atualizado_em', s.atualizado_em,
      'crianca', jsonb_build_object('id', c.id, 'nome', c.nome, 'data_nascimento', c.data_nascimento,
                                    'idade_meses', idade_meses(c.data_nascimento),
                                    -- dados de cuidado só enquanto o pedido estiver ativo ou matriculado
                                    'cuidados', case when s.status not in ('recusada', 'cancelada') then c.cuidados end,
                                    'cpf', case when s.status in ('vaga_ofertada', 'matriculada') then c.cpf end),
      'responsavel', jsonb_build_object('id', p.id, 'nome', p.nome, 'telefone', p.telefone, 'bairro', p.bairro),
      'turma', (select jsonb_build_object('id', t.id, 'nome', t.nome, 'turno', t.turno) from turmas t where t.id = s.turma_id),
      'posicao_fila', posicao_fila(s.id),
      'eventos', (select coalesce(jsonb_agg(jsonb_build_object('status', e.status, 'nota', e.nota, 'criado_em', e.criado_em) order by e.criado_em), '[]')
                  from solicitacao_eventos e where e.solicitacao_id = s.id)
    ) x
    from solicitacoes s join criancas c on c.id = s.crianca_id join perfis p on p.id = c.responsavel_id
    where s.creche_id = minha_creche()
  ) q
$$;

-- Diretores de uma creche (só nome, para mostrar nos detalhes)
create or replace function public.diretores_da_creche(p_creche uuid)
returns table (nome text) language sql stable security definer set search_path = public as $$
  select nome from perfis where creche_id = p_creche and papel = 'diretor' and nome <> ''
$$;

-- Uso administrativo (SQL Editor): vincula um usuário já cadastrado como diretor(a) de uma creche.
create or replace function public.definir_diretor(p_email text, p_creche uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where email = p_email;
  if v_id is null then raise exception 'Usuário % não encontrado — ele precisa criar a conta primeiro', p_email; end if;
  update perfis set papel = 'diretor', creche_id = p_creche where id = v_id;
end $$;
revoke execute on function public.definir_diretor(text, uuid) from public, anon, authenticated;
revoke execute on function public.notificar_creche(uuid, text, text, text) from public, anon, authenticated;

-- ---------- Row Level Security ----------
alter table public.creches enable row level security;
alter table public.perfis enable row level security;
alter table public.turmas enable row level security;
alter table public.criancas enable row level security;
alter table public.solicitacoes enable row level security;
alter table public.solicitacao_eventos enable row level security;
alter table public.conversas enable row level security;
alter table public.mensagens enable row level security;
alter table public.favoritos enable row level security;
alter table public.notificacoes enable row level security;

-- Creches e turmas são públicas para leitura; só o diretor edita a própria.
create policy "creches: todos leem" on public.creches for select using (true);
create policy "creches: diretor edita a sua" on public.creches for update
  using (id = minha_creche()) with check (id = minha_creche());
create policy "turmas: todos leem" on public.turmas for select using (true);
create policy "turmas: diretor gerencia" on public.turmas for all
  using (creche_id = minha_creche()) with check (creche_id = minha_creche());

-- Perfil: cada um vê e edita o seu (papel e creche_id não podem ser alterados pelo usuário).
create policy "perfis: o próprio" on public.perfis for select using (id = auth.uid());
create policy "perfis: atualiza o próprio" on public.perfis for update
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.perfis from anon, authenticated;
grant update (nome, telefone, endereco, bairro, cpf) on public.perfis to authenticated;

-- Crianças: a família gerencia as suas.
create policy "criancas: família gerencia" on public.criancas for all
  using (responsavel_id = auth.uid()) with check (responsavel_id = auth.uid());

-- Solicitações: a família cria e lê as suas; mudanças de status só pelas funções acima.
create policy "solicitacoes: família lê" on public.solicitacoes for select
  using (exists (select 1 from criancas c where c.id = crianca_id and c.responsavel_id = auth.uid()));
create policy "solicitacoes: diretor lê" on public.solicitacoes for select using (creche_id = minha_creche());
create policy "solicitacoes: família cria" on public.solicitacoes for insert
  with check (status = 'enviada' and turma_id is null
              and exists (select 1 from criancas c where c.id = crianca_id and c.responsavel_id = auth.uid()));

create policy "eventos: quem vê o pedido" on public.solicitacao_eventos for select
  using (exists (select 1 from solicitacoes s join criancas c on c.id = s.crianca_id
                 where s.id = solicitacao_id and (c.responsavel_id = auth.uid() or s.creche_id = minha_creche())));

create policy "conversas: participantes" on public.conversas for select
  using (responsavel_id = auth.uid() or creche_id = minha_creche());
create policy "mensagens: participantes leem" on public.mensagens for select using (participa_conversa(conversa_id));
create policy "mensagens: participantes enviam" on public.mensagens for insert
  with check (autor_id = auth.uid() and lida_em is null and participa_conversa(conversa_id));

create policy "favoritos: o próprio" on public.favoritos for all
  using (responsavel_id = auth.uid()) with check (responsavel_id = auth.uid());

create policy "notificacoes: o próprio lê" on public.notificacoes for select using (usuario_id = auth.uid());
create policy "notificacoes: marca como lida" on public.notificacoes for update
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());
revoke update on public.notificacoes from anon, authenticated;
grant update (lida) on public.notificacoes to authenticated;

-- ---------- Tempo real (chat, notificações, status) ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.mensagens, public.notificacoes, public.solicitacoes;
  end if;
end $$;

-- ---------- Fotos das creches (Supabase Storage) ----------
-- Bucket público "fotos"; cada direção só grava na pasta com o id da própria creche.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true) on conflict (id) do nothing;
    execute $p$create policy "fotos: leitura pública" on storage.objects for select using (bucket_id = 'fotos')$p$;
    execute $p$create policy "fotos: direção envia" on storage.objects for insert to authenticated
      with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = public.minha_creche()::text)$p$;
    execute $p$create policy "fotos: direção troca" on storage.objects for update to authenticated
      using (bucket_id = 'fotos' and (storage.foldername(name))[1] = public.minha_creche()::text)$p$;
  end if;
end $$;
