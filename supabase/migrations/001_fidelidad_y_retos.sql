-- ============================================================
-- Locos por las Polas — Fidelidad (recompensas) y Retos
-- Ejecutar este archivo en el SQL Editor de Supabase.
-- Es idempotente: se puede correr varias veces sin romper nada.
-- ============================================================

-- 1) Recompensas del programa de fidelidad
create table if not exists public.rewards (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid references public.businesses(id) on delete cascade,
  name            text not null,
  description     text,
  required_stamps int not null default 6 check (required_stamps > 0),
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);

-- 2) Canjes de recompensas (qué redimió cada cliente y cuándo)
create table if not exists public.redemptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  reward_id   uuid references public.rewards(id) on delete set null,
  stamps_used int not null default 1,
  created_at  timestamptz not null default now()
);

-- 3) Retos: recrear con esquema limpio.
--    (La tabla original estaba vacía y sin implementar; si ya guardaste
--     datos en `challenges`, comenta la línea DROP antes de ejecutar.)
drop table if exists public.challenges cascade;
create table public.challenges (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid references public.businesses(id) on delete cascade,
  title           text not null,
  description     text,
  required_stamps int not null default 5 check (required_stamps > 0),
  starts_at       timestamptz,
  ends_at         timestamptz,
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);

-- ============================================================
-- RLS (Row Level Security)
-- ============================================================
alter table public.rewards     enable row level security;
alter table public.redemptions enable row level security;
alter table public.challenges  enable row level security;

-- Recompensas: cualquiera puede leer; los autenticados gestionan.
drop policy if exists "rewards_select" on public.rewards;
create policy "rewards_select" on public.rewards for select using (true);

drop policy if exists "rewards_insert" on public.rewards;
create policy "rewards_insert" on public.rewards for insert with check (auth.uid() is not null);

drop policy if exists "rewards_update" on public.rewards;
create policy "rewards_update" on public.rewards for update using (auth.uid() is not null);

drop policy if exists "rewards_delete" on public.rewards;
create policy "rewards_delete" on public.rewards for delete using (auth.uid() is not null);

-- Retos: lectura pública; gestión para autenticados.
drop policy if exists "challenges_select" on public.challenges;
create policy "challenges_select" on public.challenges for select using (true);

drop policy if exists "challenges_insert" on public.challenges;
create policy "challenges_insert" on public.challenges for insert with check (auth.uid() is not null);

drop policy if exists "challenges_update" on public.challenges;
create policy "challenges_update" on public.challenges for update using (auth.uid() is not null);

drop policy if exists "challenges_delete" on public.challenges;
create policy "challenges_delete" on public.challenges for delete using (auth.uid() is not null);

-- Canjes: lectura para autenticados; cada cliente inserta solo los suyos.
drop policy if exists "redemptions_select" on public.redemptions;
create policy "redemptions_select" on public.redemptions for select using (true);

drop policy if exists "redemptions_insert" on public.redemptions;
create policy "redemptions_insert" on public.redemptions for insert with check (auth.uid() = user_id);

-- ============================================================
-- Realtime: habilitar retos y canjes para actualización en vivo
-- ============================================================
do $$
begin
  alter publication supabase_realtime add table public.challenges;
exception when others then
  raise notice 'challenges ya está en la publicación realtime';
end $$;

do $$
begin
  alter publication supabase_realtime add table public.redemptions;
exception when others then
  raise notice 'redemptions ya está en la publicación realtime';
end $$;

-- ============================================================
-- Datos de ejemplo (opcional: bórralos si no los quieres)
-- ============================================================
insert into public.rewards (name, description, required_stamps)
select 'Pola gratis',       'Una pola de la casa por 6 sellos',       6
where not exists (select 1 from public.rewards);

insert into public.rewards (name, description, required_stamps)
select 'Doble pola (2x1)',  'Dos polas por el precio de una',         10
where not exists (select 1 from public.rewards where name = 'Doble pola (2x1)');

insert into public.rewards (name, description, required_stamps)
select 'Six pack',          'Un six pack de regalo',                  24
where not exists (select 1 from public.rewards where name = 'Six pack');
