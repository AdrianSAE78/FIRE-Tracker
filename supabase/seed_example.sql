-- Ejemplo anonimizado de datos iniciales para FIRE Tracker.
-- Requisito: haber creado al menos un usuario en Supabase Auth (Authentication > Users).

do $$
declare
  v_user_id uuid;
  v_etf_id uuid;
  v_cash_id uuid;
  v_agg_id uuid;
begin
  select id into v_user_id from auth.users order by created_at asc limit 1;
  if v_user_id is null then
    raise exception 'No hay usuarios en auth.users. Crea primero tu cuenta desde /login o Supabase Auth.';
  end if;

  insert into public.user_settings (
    user_id,
    net_monthly_income,
    target_fire_monthly_expenses,
    expected_annual_return,
    safe_withdrawal_rate,
    emergency_fund_target_months,
    friction_benchmark_rate,
    include_aggressive_in_fire
  )
  values (v_user_id, 1500.00, 2000.00, 0.0760, 0.0400, 6, 0.0500, false)
  on conflict (user_id) do nothing;

  insert into public.salary_allocations (user_id, bucket, mode, value, notes)
  values
    (v_user_id, 'long_term', 'percentage', 25, 'ETF indexado global / S&P 500'),
    (v_user_id, 'liquidity', 'percentage', 10, 'Fondo de emergencia'),
    (v_user_id, 'aggressive', 'percentage', 5, 'Posiciones de mayor riesgo')
  on conflict (user_id, bucket) do nothing;

  insert into public.recurring_expenses (user_id, name, category, amount, frequency, is_essential, is_active)
  values
    (v_user_id, 'Vivienda y servicios', 'Vivienda', 450.00, 'monthly', true, true),
    (v_user_id, 'Alimentación', 'Alimentación', 250.00, 'monthly', true, true),
    (v_user_id, 'Transporte', 'Transporte', 80.00, 'monthly', true, true),
    (v_user_id, 'Suscripciones', 'Estilo de vida', 30.00, 'monthly', false, true);

  insert into public.assets (user_id, name, ticker, strategy, tracking_type, platform, purpose, counts_as_emergency_fund)
  values (v_user_id, 'ETF S&P 500 (VOO)', 'VOO', 'long_term', 'market_asset', 'Broker Internacional', 'FIRE Largo Plazo', false)
  returning id into v_etf_id;

  insert into public.assets (user_id, name, ticker, strategy, tracking_type, platform, purpose, counts_as_emergency_fund, apy_rate)
  values (v_user_id, 'Cuenta de Ahorro', null, 'liquidity', 'cash_account', 'Banco Local', 'Fondo de emergencia', true, 0.0450)
  returning id into v_cash_id;

  insert into public.assets (user_id, name, ticker, strategy, tracking_type, platform, purpose, counts_as_emergency_fund)
  values (v_user_id, 'Bitcoin', 'BTC-USD', 'aggressive', 'market_asset', 'Exchange', 'Crecimiento agresivo', false)
  returning id into v_agg_id;

  insert into public.funding_transactions (
    user_id, asset_id, date, starting_capital, crypto_amount_received,
    broker_amount_received, broker_commission, shares_purchased,
    network_used, exchange_uid, destination_wallet, tx_hash, notes
  )
  values (
    v_user_id, v_etf_id, current_date - interval '15 days', 300.00, 297.50,
    295.00, 0.15, 0.49141667,
    'SOL', 'DEMO-UID-001', '9XYZ', 'demo_tx_hash_001', 'Aporte mensual de ejemplo'
  );

  insert into public.account_movements (user_id, asset_id, date, movement_type, amount, notes)
  values (v_user_id, v_cash_id, current_date - interval '15 days', 'deposit', 2400.00, 'Saldo inicial de ejemplo');

  insert into public.dividends (user_id, asset_id, date, amount_received, shares_purchased, notes)
  values (v_user_id, v_etf_id, current_date - interval '5 days', 2.40, 0, 'Dividendo trimestral de ejemplo');

  insert into public.price_cache (ticker, price, previous_close)
  values ('VOO', 600.00, 598.50)
  on conflict (ticker) do nothing;
end $$;
