import type {
  AccountMovementType,
  AllocationBucket,
  AllocationMode,
  AssetStrategy,
  AssetTrackingType,
  ExpenseFrequency,
} from "@/types/database";

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function parseNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === "string") {
    const cleaned = value.trim().replace(",", ".");
    if (!cleaned) return fallback;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function percentToDecimal(pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return Math.round((pct / 100) * 1_000_000) / 1_000_000;
}

export function decimalToPercent(dec: number): number {
  if (!Number.isFinite(dec)) return 0;
  return Math.round(dec * 100 * 10_000) / 10_000;
}

const VALID_STRATEGIES = new Set<AssetStrategy>([
  "long_term",
  "aggressive",
  "liquidity",
  "backup",
]);

const VALID_TRACKING_TYPES = new Set<AssetTrackingType>([
  "market_asset",
  "cash_account",
]);

const VALID_FREQUENCIES = new Set<ExpenseFrequency>(["monthly", "annual"]);

const VALID_MOVEMENT_TYPES = new Set<AccountMovementType>([
  "deposit",
  "withdrawal",
  "interest",
  "balance_adjustment",
]);

const VALID_BUCKETS = new Set<AllocationBucket>([
  "long_term",
  "aggressive",
  "liquidity",
]);

const VALID_MODES = new Set<AllocationMode>(["percentage", "fixed_amount"]);

export interface SettingsInput {
  net_monthly_income: number;
  target_fire_monthly_expenses: number;
  expected_annual_return: number;
  safe_withdrawal_rate: number;
  emergency_fund_target_months: number;
  friction_benchmark_rate: number;
  include_aggressive_in_fire: boolean;
}

export function validateSettingsInput(
  input: Partial<SettingsInput>
): ValidationResult<SettingsInput> {
  const net_monthly_income = Number(input.net_monthly_income);
  const target_fire_monthly_expenses = Number(input.target_fire_monthly_expenses);
  const expected_annual_return = Number(input.expected_annual_return);
  const safe_withdrawal_rate = Number(input.safe_withdrawal_rate);
  const emergency_fund_target_months = Math.round(
    Number(input.emergency_fund_target_months)
  );
  const friction_benchmark_rate = Number(input.friction_benchmark_rate);
  const include_aggressive_in_fire = Boolean(input.include_aggressive_in_fire);

  if (!Number.isFinite(net_monthly_income) || net_monthly_income < 0) {
    return { ok: false, error: "El ingreso neto mensual no puede ser negativo." };
  }
  if (!Number.isFinite(target_fire_monthly_expenses) || target_fire_monthly_expenses < 0) {
    return { ok: false, error: "Los gastos objetivo en FIRE no pueden ser negativos." };
  }
  if (
    !Number.isFinite(expected_annual_return) ||
    expected_annual_return < -0.5 ||
    expected_annual_return > 1
  ) {
    return {
      ok: false,
      error: "El retorno anual esperado debe estar entre -50% y 100%.",
    };
  }
  if (
    !Number.isFinite(safe_withdrawal_rate) ||
    safe_withdrawal_rate < 0.01 ||
    safe_withdrawal_rate > 0.2
  ) {
    return {
      ok: false,
      error: "La tasa segura de retiro (SWR) debe estar entre 1% y 20%.",
    };
  }
  if (
    !Number.isFinite(emergency_fund_target_months) ||
    emergency_fund_target_months < 1 ||
    emergency_fund_target_months > 60
  ) {
    return {
      ok: false,
      error: "La meta del fondo de emergencia debe ser entre 1 y 60 meses.",
    };
  }
  if (
    !Number.isFinite(friction_benchmark_rate) ||
    friction_benchmark_rate < 0 ||
    friction_benchmark_rate > 1
  ) {
    return {
      ok: false,
      error: "El benchmark de fricción debe estar entre 0% y 100%.",
    };
  }

  return {
    ok: true,
    data: {
      net_monthly_income,
      target_fire_monthly_expenses,
      expected_annual_return,
      safe_withdrawal_rate,
      emergency_fund_target_months,
      friction_benchmark_rate,
      include_aggressive_in_fire,
    },
  };
}

export interface SalaryPlanInput {
  netMonthlyIncome: number;
  allocations: Array<{
    bucket: AllocationBucket;
    mode: AllocationMode;
    value: number;
    notes?: string;
  }>;
}

export function validateSalaryPlanInput(
  input: SalaryPlanInput
): ValidationResult<SalaryPlanInput> {
  const netMonthlyIncome = Number(input.netMonthlyIncome);
  if (!Number.isFinite(netMonthlyIncome) || netMonthlyIncome < 0) {
    return { ok: false, error: "El sueldo neto mensual debe ser 0 o mayor." };
  }

  const normalized: SalaryPlanInput["allocations"] = [];
  for (const item of input.allocations) {
    if (!VALID_BUCKETS.has(item.bucket)) {
      return { ok: false, error: "Categoría de asignación inválida." };
    }
    if (!VALID_MODES.has(item.mode)) {
      return { ok: false, error: "Modo de asignación inválido." };
    }
    const val = Number(item.value);
    if (!Number.isFinite(val) || val < 0) {
      return { ok: false, error: "Los montos o porcentajes asignados no pueden ser negativos." };
    }
    if (item.mode === "percentage" && val > 100) {
      return { ok: false, error: "Un porcentaje de asignación no puede superar 100%." };
    }
    normalized.push({
      bucket: item.bucket,
      mode: item.mode,
      value: val,
      notes: (item.notes ?? "").trim(),
    });
  }

  return {
    ok: true,
    data: {
      netMonthlyIncome,
      allocations: normalized,
    },
  };
}

export interface ExpenseInput {
  id?: string;
  name: string;
  category: string;
  amount: number;
  frequency: ExpenseFrequency;
  is_essential: boolean;
  is_active: boolean;
}

export function validateExpenseInput(
  input: Partial<ExpenseInput>
): ValidationResult<ExpenseInput> {
  const name = (input.name ?? "").trim();
  if (!name) {
    return { ok: false, error: "El nombre del gasto es obligatorio." };
  }
  const category = (input.category ?? "General").trim() || "General";
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    return { ok: false, error: "El monto del gasto debe ser 0 o mayor." };
  }
  const frequency = input.frequency ?? "monthly";
  if (!VALID_FREQUENCIES.has(frequency)) {
    return { ok: false, error: "Frecuencia de gasto inválida." };
  }

  return {
    ok: true,
    data: {
      id: input.id?.trim() || undefined,
      name,
      category,
      amount,
      frequency,
      is_essential: Boolean(input.is_essential ?? true),
      is_active: Boolean(input.is_active ?? true),
    },
  };
}

export interface AssetInput {
  id?: string;
  name: string;
  ticker: string | null;
  strategy: AssetStrategy;
  tracking_type: AssetTrackingType;
  platform: string;
  purpose: string;
  counts_as_emergency_fund: boolean;
  apy_rate: number | null;
  is_active: boolean;
}

export function validateAssetInput(
  input: Partial<AssetInput>
): ValidationResult<AssetInput> {
  const name = (input.name ?? "").trim();
  if (!name) {
    return { ok: false, error: "El nombre del activo o cuenta es obligatorio." };
  }
  const strategy = input.strategy ?? "long_term";
  if (!VALID_STRATEGIES.has(strategy)) {
    return { ok: false, error: "Estrategia inválida." };
  }
  const tracking_type = input.tracking_type ?? "market_asset";
  if (!VALID_TRACKING_TYPES.has(tracking_type)) {
    return { ok: false, error: "Tipo de seguimiento inválido." };
  }

  const rawTicker = (input.ticker ?? "").trim().toUpperCase();
  const ticker = tracking_type === "market_asset" && rawTicker ? rawTicker : null;

  let apy_rate: number | null = null;
  if (
    tracking_type === "cash_account" &&
    input.apy_rate !== null &&
    input.apy_rate !== undefined &&
    Number.isFinite(Number(input.apy_rate))
  ) {
    const rate = Number(input.apy_rate);
    if (rate < 0 || rate > 1) {
      return { ok: false, error: "La tasa APY debe estar entre 0% y 100%." };
    }
    apy_rate = rate;
  }

  return {
    ok: true,
    data: {
      id: input.id?.trim() || undefined,
      name,
      ticker,
      strategy,
      tracking_type,
      platform: (input.platform ?? "").trim(),
      purpose: (input.purpose ?? "").trim(),
      counts_as_emergency_fund: Boolean(input.counts_as_emergency_fund),
      apy_rate,
      is_active: Boolean(input.is_active ?? true),
    },
  };
}

export interface FundingTxInput {
  id?: string;
  asset_id: string;
  date: string;
  starting_capital: number;
  crypto_amount_received: number | null;
  broker_amount_received: number;
  broker_commission: number;
  shares_purchased: number;
  network_used: string;
  exchange_uid: string;
  destination_wallet: string;
  tx_hash: string;
  notes: string;
}

export function validateFundingTxInput(
  input: Partial<FundingTxInput>
): ValidationResult<FundingTxInput> {
  const asset_id = (input.asset_id ?? "").trim();
  const date = (input.date ?? "").trim();
  if (!asset_id) {
    return { ok: false, error: "Debes seleccionar un activo destino." };
  }
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, error: "Ingresa una fecha válida (AAAA-MM-DD)." };
  }

  const starting_capital = Number(input.starting_capital);
  const broker_amount_received = Number(input.broker_amount_received);
  const broker_commission = Number(input.broker_commission ?? 0);
  const shares_purchased = Number(input.shares_purchased ?? 0);

  if (!Number.isFinite(starting_capital) || starting_capital <= 0) {
    return { ok: false, error: "El capital de salida (USD) debe ser mayor a 0." };
  }
  if (!Number.isFinite(broker_amount_received) || broker_amount_received < 0) {
    return { ok: false, error: "El monto recibido en broker no puede ser negativo." };
  }
  if (!Number.isFinite(broker_commission) || broker_commission < 0) {
    return { ok: false, error: "La comisión del broker no puede ser negativa." };
  }
  if (!Number.isFinite(shares_purchased) || shares_purchased < 0) {
    return { ok: false, error: "La cantidad de títulos no puede ser negativa." };
  }

  let crypto_amount_received: number | null = null;
  if (
    input.crypto_amount_received !== null &&
    input.crypto_amount_received !== undefined &&
    Number.isFinite(Number(input.crypto_amount_received))
  ) {
    const cryptoVal = Number(input.crypto_amount_received);
    if (cryptoVal < 0) {
      return { ok: false, error: "El monto USDT/USDC no puede ser negativo." };
    }
    crypto_amount_received = cryptoVal;
  }

  return {
    ok: true,
    data: {
      id: input.id?.trim() || undefined,
      asset_id,
      date,
      starting_capital,
      crypto_amount_received,
      broker_amount_received,
      broker_commission,
      shares_purchased,
      network_used: (input.network_used ?? "").trim(),
      exchange_uid: (input.exchange_uid ?? "").trim(),
      destination_wallet: (input.destination_wallet ?? "").trim(),
      tx_hash: (input.tx_hash ?? "").trim(),
      notes: (input.notes ?? "").trim(),
    },
  };
}

export interface AccountMovementInput {
  id?: string;
  asset_id: string;
  date: string;
  movement_type: AccountMovementType;
  amount: number;
  notes: string;
}

export function validateAccountMovementInput(
  input: Partial<AccountMovementInput>
): ValidationResult<AccountMovementInput> {
  const asset_id = (input.asset_id ?? "").trim();
  const date = (input.date ?? "").trim();
  const movement_type = input.movement_type ?? "deposit";
  const amount = Number(input.amount);

  if (!asset_id) {
    return { ok: false, error: "Debes seleccionar una cuenta." };
  }
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, error: "Ingresa una fecha válida (AAAA-MM-DD)." };
  }
  if (!VALID_MOVEMENT_TYPES.has(movement_type)) {
    return { ok: false, error: "Tipo de movimiento inválido." };
  }
  if (!Number.isFinite(amount)) {
    return { ok: false, error: "El monto es inválido." };
  }
  if (movement_type !== "balance_adjustment" && amount <= 0) {
    return { ok: false, error: "El monto debe ser mayor a 0." };
  }

  return {
    ok: true,
    data: {
      id: input.id?.trim() || undefined,
      asset_id,
      date,
      movement_type,
      amount,
      notes: (input.notes ?? "").trim(),
    },
  };
}

export interface DividendInput {
  id?: string;
  asset_id: string;
  date: string;
  amount_received: number;
  shares_purchased: number;
  notes: string;
}

export function validateDividendInput(
  input: Partial<DividendInput>
): ValidationResult<DividendInput> {
  const asset_id = (input.asset_id ?? "").trim();
  const date = (input.date ?? "").trim();
  const amount_received = Number(input.amount_received);
  const shares_purchased = Number(input.shares_purchased ?? 0);

  if (!asset_id) {
    return { ok: false, error: "Debes seleccionar un activo." };
  }
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, error: "Ingresa una fecha válida (AAAA-MM-DD)." };
  }
  if (!Number.isFinite(amount_received) || amount_received < 0) {
    return { ok: false, error: "El monto del dividendo no puede ser negativo." };
  }
  if (!Number.isFinite(shares_purchased) || shares_purchased < 0) {
    return { ok: false, error: "Las acciones compradas no pueden ser negativas." };
  }

  return {
    ok: true,
    data: {
      id: input.id?.trim() || undefined,
      asset_id,
      date,
      amount_received,
      shares_purchased,
      notes: (input.notes ?? "").trim(),
    },
  };
}

export interface PortfolioTargetsInput {
  target_long_term_pct: number;
  target_liquidity_pct: number;
  target_aggressive_pct: number;
}

export function validatePortfolioTargetsInput(
  input: Partial<PortfolioTargetsInput>
): ValidationResult<PortfolioTargetsInput> {
  const target_long_term_pct = Number(input.target_long_term_pct);
  const target_liquidity_pct = Number(input.target_liquidity_pct);
  const target_aggressive_pct = Number(input.target_aggressive_pct);

  for (const val of [
    target_long_term_pct,
    target_liquidity_pct,
    target_aggressive_pct,
  ]) {
    if (!Number.isFinite(val) || val < 0 || val > 100) {
      return {
        ok: false,
        error: "Cada peso objetivo debe estar entre 0% y 100%.",
      };
    }
  }

  const sum =
    target_long_term_pct + target_liquidity_pct + target_aggressive_pct;
  if (Math.abs(sum - 100) > 0.05) {
    return {
      ok: false,
      error: `La suma de los pesos objetivo debe ser 100% (actual: ${sum.toFixed(1)}%).`,
    };
  }

  return {
    ok: true,
    data: {
      target_long_term_pct: Math.round(target_long_term_pct * 100) / 100,
      target_liquidity_pct: Math.round(target_liquidity_pct * 100) / 100,
      target_aggressive_pct: Math.round(target_aggressive_pct * 100) / 100,
    },
  };
}
