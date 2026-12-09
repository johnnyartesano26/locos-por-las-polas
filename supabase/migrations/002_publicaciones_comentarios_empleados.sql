-- ============================================================
-- Locos por las Polas — Publicaciones, Comentarios y Empleados
-- Ejecutar después de 001 en el SQL Editor de Supabase.
-- Idempotente.
-- ============================================================

-- 1) Publicaciones (mensajes del negocio a clientes: broadcast o 1 a 1)
create table if not exists public.publications (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid references public.businesses(id) on delete cascade,
  title        text not null,
  body         text,
  recipient_id uuid references auth.users(id) on delete cascade, -- NULL = para todos
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);

-- 2) Comentarios / reseñas de clientes
create table if not exists public.comments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  rating      int not null default 5 check (rating between 1 and 5),
  body        text,
  created_at  timestamptz not null default now()
);

-- 3) Columna para gestionar el acceso de empleados
alter table public.profiles add column if not exists approved boolean not null default false;

-- ============================================================
-- RLS
-- ============================================================
alter table public.publications enable row level security;
alter table public.comments      enable row level security;

drop policy if exists "publications_select" on public.publications;
create policy "publications_select" on public.publications for select using (true);

drop policy if exists "publications_insert" on public.publications;
create policy "publications_insert" on public.publications for insert with check (auth.uid() is not null);

drop policy if exists "publications_delete" on public.publications;
create policy "publications_delete" on public.publications for delete using (auth.uid() is not null);

drop policy if exists "comments_select" on public.comments;
create policy "comments_select" on public.comments for select using (true);

drop policy if exists "comments_insert" on public.comments;
create policy "comments_insert" on public.comments for insert with check (auth.uid() = user_id);

drop policy if exists "comments_delete" on public.comments;
create policy "comments_delete" on public.comments for delete using (auth.uid() is not null);

-- ============================================================
-- Realtime
-- ============================================================
do $$
begin
  alter publication supabase_realtime add table public.publications;
exception when others then
  raise notice 'publications ya está en realtime';
end $$;

do $$
begin
  alter publication supabase_realtime add table public.comments;
exception when others then
  raise notice 'comments ya está en realtime';
end $$;

-- ============================================================
-- Trigger handle_new_user (actualizado para leer role del metadata)
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role, approved)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'client'),
    false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
