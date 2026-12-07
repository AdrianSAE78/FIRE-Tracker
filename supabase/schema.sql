-- FIRE Tracker - Esquema PostgreSQL para Supabase (idempotente)
-- Ejecutar en Supabase SQL Editor una vez creado el proyecto.

create extension if not exists pgcrypto;

-- 1. Configuración FIRE por usuario
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  net_monthly_income numeric(14,2) not null default 0,
  target_fire_monthly_expenses numeric(14,2) not null default 2000,
  expected_annual_return numeric(6,4) not null default 0.0760,
  safe_withdrawal_rate numeric(6,4) not null default 0.0400,
  emergency_fund_target_months integer not null default 6 check (emergency_fund_target_months >= 1),
  friction_benchmark_rate numeric(6,4) not null default 0.0500,
  include_aggressive_in_fire boolean not null default false,
  target_long_term_pct numeric(5,2) not null default 70.00,
  target_liquidity_pct numeric(5,2) not null default 20.00,
  target_aggressive_pct numeric(5,2) not null default 10.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Gastos recurrentes
create table if not exists public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'General',
  amount numeric(14,2) not null check (amount >= 0),
  frequency text not null default 'monthly' check (frequency in ('monthly', 'annual')),
  is_essential boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Asignación de sueldo por estrategia
create table if not exists public.salary_allocations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null check (bucket in ('long_term', 'aggressive', 'liquidity')),
  mode text not null default 'percentage' check (mode in ('percentage', 'fixed_amount')),
  value numeric(14,4) not null default 0 check (value >= 0),
  notes text not null default '',
  unique (user_id, bucket)
);

-- 4. Activos y cuentas (100% genérico y renombrable)
create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  ticker text,
  strategy text not null check (strategy in ('long_term', 'aggressive', 'liquidity', 'backup')),
  tracking_type text not null check (tracking_type in ('market_asset', 'cash_account')),
  platform text not null default '',
  purpose text not null default '',
  counts_as_emergency_fund boolean not null default false,
  apy_rate numeric(6,4),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Flujo, fricción y compras (paridad exacta con Excel Flujo y Fricción)
create table if not exists public.funding_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete restrict,
  date date not null,
  starting_capital numeric(14,2) not null check (starting_capital > 0),
  crypto_amount_received numeric(14,2),
  broker_amount_received numeric(14,2) not null check (broker_amount_received >= 0),
  broker_commission numeric(14,2) not null default 0.15 check (broker_commission >= 0),
  friction_cost_usd numeric(14,2) generated always as (
    starting_capital - (broker_amount_received - broker_commission)
  ) stored,
  friction_percentage numeric(8,6) generated always as (
    case
      when starting_capital > 0 then (starting_capital - (broker_amount_received - broker_commission)) / starting_capital
      else 0
    end
  ) stored,
  shares_purchased numeric(18,8) not null default 0 check (shares_purchased >= 0),
  network_used text not null default '',
  exchange_uid text not null default '',
  destination_wallet text not null default '',
  tx_hash text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 6. Movimientos de cuentas de ahorro / liquidez / respaldo
create table if not exists public.account_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete cascade,
  date date not null,
  movement_type text not null check (movement_type in ('deposit', 'withdrawal', 'interest', 'balance_adjustment')),
  amount numeric(14,2) not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 7. Dividendos (paridad con hoja Patrimonio)
create table if not exists public.dividends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete cascade,
  date date not null,
  amount_received numeric(14,2) not null check (amount_received >= 0),
  shares_purchased numeric(18,8) not null default 0 check (shares_purchased >= 0),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 8. Caché de precios de mercado
create table if not exists public.price_cache (
  ticker text primary key,
  price numeric(14,4) not null,
  previous_close numeric(14,4),
  updated_at timestamptz not null default now()
);

-- Índices
create index if not exists idx_recurring_expenses_user on public.recurring_expenses(user_id);
create index if not exists idx_assets_user on public.assets(user_id);
create index if not exists idx_funding_transactions_user_date on public.funding_transactions(user_id, date desc);
create index if not exists idx_account_movements_user_date on public.account_movements(user_id, date desc);
create index if not exists idx_dividends_user_date on public.dividends(user_id, date desc);

-- Trigger updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_settings_updated_at on public.user_settings;
create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_recurring_expenses_updated_at on public.recurring_expenses;
create trigger trg_recurring_expenses_updated_at
  before update on public.recurring_expenses
  for each row execute function public.set_updated_at();

drop trigger if exists trg_assets_updated_at on public.assets;
create trigger trg_assets_updated_at
  before update on public.assets
  for each row execute function public.set_updated_at();

-- Row Level Security (RLS)
alter table public.user_settings enable row level security;
alter table public.recurring_expenses enable row level security;
alter table public.salary_allocations enable row level security;
alter table public.assets enable row level security;
alter table public.funding_transactions enable row level security;
alter table public.account_movements enable row level security;
alter table public.dividends enable row level security;
alter table public.price_cache enable row level security;

-- Políticas por tabla de usuario
drop policy if exists "user_settings_own_all" on public.user_settings;
create policy "user_settings_own_all" on public.user_settings
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "recurring_expenses_own_all" on public.recurring_expenses;
create policy "recurring_expenses_own_all" on public.recurring_expenses
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "salary_allocations_own_all" on public.salary_allocations;
create policy "salary_allocations_own_all" on public.salary_allocations
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "assets_own_all" on public.assets;
create policy "assets_own_all" on public.assets
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "funding_transactions_own_all" on public.funding_transactions;
create policy "funding_transactions_own_all" on public.funding_transactions
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "account_movements_own_all" on public.account_movements;
create policy "account_movements_own_all" on public.account_movements
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "dividends_own_all" on public.dividends;
create policy "dividends_own_all" on public.dividends
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Políticas para price_cache (compartida entre usuarios autenticados)
drop policy if exists "price_cache_select_auth" on public.price_cache;
create policy "price_cache_select_auth" on public.price_cache
  for select to authenticated
  using (true);

drop policy if exists "price_cache_insert_auth" on public.price_cache;
create policy "price_cache_insert_auth" on public.price_cache
  for insert to authenticated
  with check (true);

drop policy if exists "price_cache_update_auth" on public.price_cache;
create policy "price_cache_update_auth" on public.price_cache
  for update to authenticated
  using (true)
  with check (true);
