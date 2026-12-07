-- Migración idempotente: pesos objetivo del portafolio para rebalanceo con nuevos aportes
-- Ejecutar en Supabase SQL Editor si ya creaste tu base previamente.

alter table public.user_settings
  add column if not exists target_long_term_pct numeric(5,2) not null default 70.00,
  add column if not exists target_liquidity_pct numeric(5,2) not null default 20.00,
  add column if not exists target_aggressive_pct numeric(5,2) not null default 10.00;
