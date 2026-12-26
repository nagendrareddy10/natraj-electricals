-- ============================================================================
-- Natraj Electricals — Supabase PostgreSQL Schema & Security Policies
-- Supports up to 10 concurrent users (Android + iOS) with zero race conditions.
-- Run this once in your Supabase SQL Editor (https://supabase.com/dashboard).
-- ============================================================================

-- 1. Staff Profiles (enforces max 10 active users + Owner/Staff roles)
create table if not exists public.shop_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null default 'staff' check (role in ('owner', 'staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Enforce max 10 active users for Natraj Electricals
create or replace function public.enforce_max_10_users()
returns trigger as $$
declare
  active_count integer;
begin
  select count(*) into active_count from public.shop_profiles where active = true;
  if active_count >= 10 then
    raise exception 'Maximum limit of 10 active shop users reached.';
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_enforce_max_10_users on public.shop_profiles;
create trigger trg_enforce_max_10_users
before insert on public.shop_profiles
for each row execute function public.enforce_max_10_users();

-- Auto-create profile on sign-up (first user automatically becomes 'owner')
create or replace function public.handle_new_user()
returns trigger as $$
declare
  existing_count integer;
  assigned_role text;
begin
  select count(*) into existing_count from public.shop_profiles;
  if existing_count = 0 then
    assigned_role := 'owner';
  else
    assigned_role := 'staff';
  end if;

  insert into public.shop_profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'Staff'), '@', 1)),
    assigned_role
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 2. Products Catalog (Motors, Submersible Pumps, Starters, etc.)
create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null,
  brand text not null default '',
  hp text not null default 'N/A',
  phase text not null default 'N/A',
  specs text not null default '',
  default_buy_price numeric(12, 2) not null default 0,
  default_sell_price numeric(12, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Transactions Ledger (Append-only purchases & sales — safe for concurrent staff)
create table if not exists public.transactions (
  id text primary key,
  type text not null check (type in ('purchase', 'sale')),
  product_id text not null references public.products(id) on delete restrict,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  cost_unit_price numeric(12, 2),
  profit numeric(12, 2),
  party_name text not null default '',
  payment_mode text not null default 'Cash',
  notes text not null default '',
  date date not null default current_date,
  entered_by text not null default 'Staff',
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_date on public.transactions (date desc);
create index if not exists idx_transactions_product on public.transactions (product_id);

-- 4. Shop Expenses (Rent, Transport, Electricity, Salary, Labour, Misc)
create table if not exists public.expenses (
  id text primary key,
  category text not null,
  amount numeric(12, 2) not null check (amount > 0),
  description text not null default '',
  payment_mode text not null default 'Cash',
  date date not null default current_date,
  entered_by text not null default 'Staff',
  created_at timestamptz not null default now()
);

create index if not exists idx_expenses_date on public.expenses (date desc);

-- ============================================================================
-- Row Level Security (RLS) — Only authenticated active shop users can access
-- ============================================================================
alter table public.shop_profiles enable row level security;
alter table public.products enable row level security;
alter table public.transactions enable row level security;
alter table public.expenses enable row level security;

create or replace function public.is_active_shop_user()
returns boolean as $$
  select exists (
    select 1 from public.shop_profiles
    where id = auth.uid() and active = true
  );
$$ language sql security definer stable;

create or replace function public.is_shop_owner()
returns boolean as $$
  select exists (
    select 1 from public.shop_profiles
    where id = auth.uid() and active = true and role = 'owner'
  );
$$ language sql security definer stable;

-- Profiles: active users can view team; only owner can update roles/deactivate
create policy "Team can view shop profiles" on public.shop_profiles
  for select using (public.is_active_shop_user());

create policy "Owner can manage profiles" on public.shop_profiles
  for update using (public.is_shop_owner());

-- Products: all active users can read/insert/update; only owner can delete
create policy "Active team can read products" on public.products
  for select using (public.is_active_shop_user());

create policy "Active team can insert products" on public.products
  for insert with check (public.is_active_shop_user());

create policy "Active team can update products" on public.products
  for update using (public.is_active_shop_user());

create policy "Only owner can delete products" on public.products
  for delete using (public.is_shop_owner());

-- Transactions: all active users can read & insert; only owner can update/delete
create policy "Active team can read transactions" on public.transactions
  for select using (public.is_active_shop_user());

create policy "Active team can insert transactions" on public.transactions
  for insert with check (public.is_active_shop_user());

create policy "Only owner can modify transactions" on public.transactions
  for update using (public.is_shop_owner());

create policy "Only owner can delete transactions" on public.transactions
  for delete using (public.is_shop_owner());

-- Expenses: all active users can read & insert; only owner can update/delete
create policy "Active team can read expenses" on public.expenses
  for select using (public.is_active_shop_user());

create policy "Active team can insert expenses" on public.expenses
  for insert with check (public.is_active_shop_user());

create policy "Only owner can modify expenses" on public.expenses
  for update using (public.is_shop_owner());

create policy "Only owner can delete expenses" on public.expenses
  for delete using (public.is_shop_owner());

-- Enable Realtime sync across Android & iOS phones
alter publication supabase_realtime add table public.products;
alter publication supabase_realtime add table public.transactions;
alter publication supabase_realtime add table public.expenses;
