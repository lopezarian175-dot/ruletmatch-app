-- ============================================
-- RuletMatch — Schema inicial
-- ============================================

-- Extensiones
create extension if not exists "uuid-ossp";

-- ============================================
-- TABLAS
-- ============================================

-- Usuarios
create table public.users (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique,
  age int not null check (age >= 18 and age <= 99),
  gender text not null check (gender in ('male', 'female', 'other')),
  looking_for text not null check (looking_for in ('casual', 'friends')),
  avatar_url text,
  bio text,
  plan text default 'free' check (plan in ('free', 'vip')),
  chispas int default 0 check (chispas >= 0),
  total_chispas int default 0 check (total_chispas >= 0),
  streak_days int default 0,
  last_login_date date,
  banned boolean default false,
  ban_until timestamptz,
  ban_reason text,
  reports_count int default 0,
  paywall_likes_unlocked boolean default false,
  tos_accepted_at timestamptz,
  created_at timestamptz default now()
);

-- Salas
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  game_type text default 'spy' check (game_type in ('spy', 'free_chat')),
  mode text default 'normal' check (mode in ('normal', 'night')),
  max_players int default 8 check (max_players between 2 and 20),
  is_permanent boolean default false,
  is_active boolean default true,
  created_by uuid references public.users on delete set null,
  last_activity timestamptz default now(),
  created_at timestamptz default now()
);

-- Miembros de sala
create table public.room_members (
  room_id uuid references public.rooms on delete cascade,
  user_id uuid references public.users on delete cascade,
  joined_at timestamptz default now(),
  primary key (room_id, user_id)
);

-- Mensajes de sala
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.rooms on delete cascade,
  user_id uuid references public.users on delete cascade,
  content text not null check (char_length(content) <= 300),
  type text default 'text' check (type in ('text', 'system', 'gift')),
  metadata jsonb,
  created_at timestamptz default now()
);

-- Likes
create table public.likes (
  from_user_id uuid references public.users on delete cascade,
  to_user_id uuid references public.users on delete cascade,
  room_id uuid references public.rooms on delete set null,
  created_at timestamptz default now(),
  primary key (from_user_id, to_user_id),
  check (from_user_id != to_user_id)
);

-- Matches
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  user1_id uuid references public.users on delete cascade,
  user2_id uuid references public.users on delete cascade,
  created_at timestamptz default now(),
  unique (user1_id, user2_id),
  check (user1_id < user2_id) -- evitar duplicados invertidos
);

-- Mensajes privados
create table public.private_messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid references public.matches on delete cascade,
  sender_id uuid references public.users on delete cascade,
  content text not null check (char_length(content) <= 1000),
  read_at timestamptz,
  created_at timestamptz default now()
);

-- Estado del juego
create table public.games (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.rooms on delete cascade unique,
  type text default 'spy',
  mode text default 'normal',
  state jsonb not null default '{}',
  updated_at timestamptz default now()
);

-- Pagos
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users on delete cascade,
  processor text not null check (processor in ('paypal', 'dlocal', 'paxum')),
  product_type text not null check (product_type in ('chispas_pack', 'paywall_likes', 'vip')),
  product_id text,
  amount_usd numeric(10,2) not null check (amount_usd > 0),
  chispas_granted int default 0,
  status text default 'pending' check (status in ('pending', 'completed', 'failed')),
  processor_ref text unique,
  created_at timestamptz default now()
);

-- Transacciones de chispas
create table public.chispas_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users on delete cascade,
  amount int not null,
  reason text not null,
  reference_id uuid,
  created_at timestamptz default now()
);

-- Reportes
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.users on delete cascade,
  reported_user_id uuid references public.users on delete cascade,
  reason text not null check (reason in ('inappropriate', 'harassment', 'spam', 'minor')),
  context text,
  reviewed boolean default false,
  action_taken text,
  created_at timestamptz default now(),
  check (reporter_id != reported_user_id)
);

-- Push subscriptions
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users on delete cascade,
  onesignal_id text,
  fcm_token text,
  platform text check (platform in ('web', 'android')),
  active boolean default true,
  created_at timestamptz default now()
);

-- Notificaciones in-app
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users on delete cascade,
  type text not null check (type in ('match', 'like', 'message', 'gift', 'milestone')),
  title text not null,
  body text,
  data jsonb,
  read boolean default false,
  created_at timestamptz default now()
);

-- ============================================
-- ÍNDICES
-- ============================================

create index idx_messages_room_id on public.messages(room_id, created_at desc);
create index idx_likes_to_user on public.likes(to_user_id);
create index idx_matches_users on public.matches(user1_id, user2_id);
create index idx_private_messages_match on public.private_messages(match_id, created_at desc);
create index idx_notifications_user on public.notifications(user_id, read, created_at desc);
create index idx_payments_user on public.payments(user_id, status);
create index idx_rooms_active on public.rooms(is_active, last_activity desc);

-- ============================================
-- FUNCIONES
-- ============================================

-- Helper: agregar chispas (atómico)
create or replace function add_chispas(
  p_user_id uuid,
  p_amount int,
  p_reason text,
  p_reference_id uuid default null
)
returns void language plpgsql security definer as $$
begin
  -- Actualizar balance
  update public.users
  set
    chispas = chispas + p_amount,
    total_chispas = case when p_amount > 0 then total_chispas + p_amount else total_chispas end
  where id = p_user_id;

  -- Registrar transacción
  insert into public.chispas_transactions(user_id, amount, reason, reference_id)
  values (p_user_id, p_amount, p_reason, p_reference_id);
end;
$$;

-- Helper: archivar salas inactivas
create or replace function archive_inactive_rooms()
returns void language plpgsql security definer as $$
begin
  update public.rooms
  set is_active = false
  where
    is_permanent = false
    and last_activity < now() - interval '30 minutes'
    and is_active = true;
end;
$$;

-- ============================================
-- RLS (Row Level Security)
-- ============================================

alter table public.users enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.messages enable row level security;
alter table public.likes enable row level security;
alter table public.matches enable row level security;
alter table public.private_messages enable row level security;
alter table public.games enable row level security;
alter table public.payments enable row level security;
alter table public.chispas_transactions enable row level security;
alter table public.reports enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notifications enable row level security;

-- USERS
create policy "public profiles readable"
  on public.users for select using (true);

create policy "users update own profile"
  on public.users for update using (auth.uid() = id);

create policy "users insert own profile"
  on public.users for insert with check (auth.uid() = id);

-- ROOMS
create policy "rooms readable by all"
  on public.rooms for select using (true);

create policy "users create rooms"
  on public.rooms for insert with check (auth.uid() = created_by);

-- ROOM MEMBERS
create policy "room members readable"
  on public.room_members for select using (true);

create policy "users join rooms"
  on public.room_members for insert with check (auth.uid() = user_id);

create policy "users leave rooms"
  on public.room_members for delete using (auth.uid() = user_id);

-- MESSAGES
create policy "messages visible to room members"
  on public.messages for select using (
    exists (
      select 1 from public.room_members
      where room_id = messages.room_id and user_id = auth.uid()
    )
  );

create policy "room members send messages"
  on public.messages for insert with check (
    auth.uid() = user_id and
    exists (
      select 1 from public.room_members
      where room_id = messages.room_id and user_id = auth.uid()
    )
  );

-- LIKES
create policy "users send likes"
  on public.likes for insert with check (auth.uid() = from_user_id);

create policy "users see own likes sent"
  on public.likes for select using (auth.uid() = from_user_id);

-- MATCHES
create policy "users see own matches"
  on public.matches for select using (
    auth.uid() = user1_id or auth.uid() = user2_id
  );

-- PRIVATE MESSAGES
create policy "match parties see messages"
  on public.private_messages for select using (
    exists (
      select 1 from public.matches
      where id = private_messages.match_id
      and (user1_id = auth.uid() or user2_id = auth.uid())
    )
  );

create policy "match parties send messages"
  on public.private_messages for insert with check (
    auth.uid() = sender_id and
    exists (
      select 1 from public.matches
      where id = private_messages.match_id
      and (user1_id = auth.uid() or user2_id = auth.uid())
    )
  );

-- GAMES
create policy "games visible to room members"
  on public.games for select using (
    exists (
      select 1 from public.room_members
      where room_id = games.room_id and user_id = auth.uid()
    )
  );

-- PAYMENTS
create policy "users see own payments"
  on public.payments for select using (auth.uid() = user_id);

-- NOTIFICATIONS
create policy "users see own notifications"
  on public.notifications for select using (auth.uid() = user_id);

create policy "users update own notifications"
  on public.notifications for update using (auth.uid() = user_id);

-- REPORTS
create policy "users create reports"
  on public.reports for insert with check (auth.uid() = reporter_id);

-- PUSH SUBSCRIPTIONS
create policy "users manage own subscriptions"
  on public.push_subscriptions for all using (auth.uid() = user_id);

-- ============================================
-- SALAS PERMANENTES INICIALES
-- ============================================

insert into public.rooms (name, game_type, mode, max_players, is_permanent)
values
  ('🔥 Noche Buenos Aires', 'spy', 'normal', 8, true),
  ('🔥 Noche Bogotá',       'spy', 'normal', 8, true),
  ('🔥 Noche Ciudad de México', 'spy', 'normal', 8, true),
  ('🎮 Sala casual',        'free_chat', 'normal', 10, true),
  ('30s+ LATAM',            'spy', 'normal', 8, true);
