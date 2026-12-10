-- ============================================================
-- 004: Permisos y RLS completo para TODAS las tablas
-- Ejecuta este archivo COMPLETO en el SQL Editor de Supabase.
-- Corrige "permission denied for table profiles" y similares.
-- ============================================================

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;

-- ===== PROFILES =====
alter table public.profiles enable row level security;
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select using (true);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);

-- ===== BUSINESSES =====
alter table public.businesses enable row level security;
drop policy if exists "businesses_select" on public.businesses;
create policy "businesses_select" on public.businesses for select using (true);
drop policy if exists "businesses_insert" on public.businesses;
create policy "businesses_insert" on public.businesses for insert with check (auth.uid() is not null);
drop policy if exists "businesses_update" on public.businesses;
create policy "businesses_update" on public.businesses for update using (auth.uid() is not null);
drop policy if exists "businesses_delete" on public.businesses;
create policy "businesses_delete" on public.businesses for delete using (auth.uid() is not null);

-- ===== TRANSACTIONS =====
alter table public.transactions enable row level security;
drop policy if exists "transactions_select" on public.transactions;
create policy "transactions_select" on public.transactions for select using (true);
drop policy if exists "transactions_insert" on public.transactions;
create policy "transactions_insert" on public.transactions for insert with check (auth.uid() is not null);
drop policy if exists "transactions_delete" on public.transactions;
create policy "transactions_delete" on public.transactions for delete using (auth.uid() is not null);

-- ===== REWARDS =====
alter table public.rewards enable row level security;
drop policy if exists "rewards_select" on public.rewards;
create policy "rewards_select" on public.rewards for select using (true);
drop policy if exists "rewards_insert" on public.rewards;
create policy "rewards_insert" on public.rewards for insert with check (auth.uid() is not null);
drop policy if exists "rewards_update" on public.rewards;
create policy "rewards_update" on public.rewards for update using (auth.uid() is not null);
drop policy if exists "rewards_delete" on public.rewards;
create policy "rewards_delete" on public.rewards for delete using (auth.uid() is not null);

-- ===== REDEMPTIONS =====
alter table public.redemptions enable row level security;
drop policy if exists "redemptions_select" on public.redemptions;
create policy "redemptions_select" on public.redemptions for select using (true);
drop policy if exists "redemptions_insert" on public.redemptions;
create policy "redemptions_insert" on public.redemptions for insert with check (auth.uid() = user_id);

-- ===== CHALLENGES =====
alter table public.challenges enable row level security;
drop policy if exists "challenges_select" on public.challenges;
create policy "challenges_select" on public.challenges for select using (true);
drop policy if exists "challenges_insert" on public.challenges;
create policy "challenges_insert" on public.challenges for insert with check (auth.uid() is not null);
drop policy if exists "challenges_update" on public.challenges;
create policy "challenges_update" on public.challenges for update using (auth.uid() is not null);
drop policy if exists "challenges_delete" on public.challenges;
create policy "challenges_delete" on public.challenges for delete using (auth.uid() is not null);

-- ===== PUBLICATIONS =====
alter table public.publications enable row level security;
drop policy if exists "publications_select" on public.publications;
create policy "publications_select" on public.publications for select using (true);
drop policy if exists "publications_insert" on public.publications;
create policy "publications_insert" on public.publications for insert with check (auth.uid() is not null);
drop policy if exists "publications_delete" on public.publications;
create policy "publications_delete" on public.publications for delete using (auth.uid() is not null);

-- ===== COMMENTS =====
alter table public.comments enable row level security;
drop policy if exists "comments_select" on public.comments;
create policy "comments_select" on public.comments for select using (true);
drop policy if exists "comments_insert" on public.comments;
create policy "comments_insert" on public.comments for insert with check (auth.uid() = user_id);
drop policy if exists "comments_delete" on public.comments;
create policy "comments_delete" on public.comments for delete using (auth.uid() is not null);
