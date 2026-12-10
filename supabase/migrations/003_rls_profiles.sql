-- ============================================================
-- Locos por las Polas — Políticas RLS para profiles
-- Ejecutar después de 001 y 002.
-- Corrige el error "permission denied for table profiles".
-- ============================================================

alter table public.profiles enable row level security;

-- Lectura de perfiles (necesario para Clientes, Publicaciones, etc.)
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select using (true);

-- Cada usuario actualiza su propio perfil (asignarse negocio, aprobar, etc.)
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);

-- Inserción del propio perfil (respaldo del trigger handle_new_user)
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
