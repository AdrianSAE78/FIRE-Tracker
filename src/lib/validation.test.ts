import { describe, expect, it } from "vitest";
import {
  decimalToPercent,
  percentToDecimal,
  validateAccountMovementInput,
  validateAssetInput,
  validateDividendInput,
  validateExpenseInput,
  validateFundingTxInput,
  validatePortfolioTargetsInput,
  validateSettingsInput,
} from "./validation";

describe("conversiones de porcentajes", () => {
  it("convierte correctamente entre porcentaje UI y decimal DB", () => {
    expect(percentToDecimal(7.6)).toBe(0.076);
    expect(percentToDecimal(4)).toBe(0.04);
    expect(decimalToPercent(0.076)).toBe(7.6);
    expect(decimalToPercent(0.04)).toBe(4);
  });
});

describe("validadores de entradas", () => {
  it("valida configuración FIRE y rechaza SWR fuera de rango", () => {
    const valid = validateSettingsInput({
      net_monthly_income: 540,
      target_fire_monthly_expenses: 2000,
      expected_annual_return: 0.076,
      safe_withdrawal_rate: 0.04,
      emergency_fund_target_months: 6,
      friction_benchmark_rate: 0.05,
      include_aggressive_in_fire: true,
    });
    expect(valid.ok).toBe(true);

    const invalidSwr = validateSettingsInput({
      net_monthly_income: 540,
      target_fire_monthly_expenses: 2000,
      expected_annual_return: 0.076,
      safe_withdrawal_rate: 0,
      emergency_fund_target_months: 6,
      friction_benchmark_rate: 0.05,
      include_aggressive_in_fire: false,
    });
    expect(invalidSwr.ok).toBe(false);
  });

  it("rechaza gastos sin nombre o montos negativos", () => {
    expect(validateExpenseInput({ name: "  ", amount: 100 }).ok).toBe(false);
    expect(validateExpenseInput({ name: "Internet", amount: -10 }).ok).toBe(false);
    expect(
      validateExpenseInput({ name: "Internet", amount: 30, frequency: "monthly" }).ok
    ).toBe(true);
  });

  it("normaliza ticker en market_asset y lo limpia en cash_account", () => {
    const market = validateAssetInput({
      name: "ETF VOO",
      ticker: " voo ",
      strategy: "long_term",
      tracking_type: "market_asset",
    });
    expect(market.ok).toBe(true);
    if (market.ok) {
      expect(market.data.ticker).toBe("VOO");
    }

    const cash = validateAssetInput({
      name: "Ahorro Programado",
      ticker: "IGNORED",
      strategy: "liquidity",
      tracking_type: "cash_account",
      apy_rate: 0.045,
    });
    expect(cash.ok).toBe(true);
    if (cash.ok) {
      expect(cash.data.ticker).toBeNull();
      expect(cash.data.apy_rate).toBe(0.045);
    }
  });

  it("rechaza capital de salida <= 0 en Flujo y Fricción", () => {
    const bad = validateFundingTxInput({
      asset_id: "asset-1",
      date: "2026-03-05",
      starting_capital: 0,
      broker_amount_received: 100,
      broker_commission: 0.15,
      shares_purchased: 0.2,
    });
    expect(bad.ok).toBe(false);

    const good = validateFundingTxInput({
      asset_id: "asset-1",
      date: "2026-03-05",
      starting_capital: 150,
      broker_amount_received: 146.72,
      broker_commission: 0.15,
      shares_purchased: 0.2345,
      network_used: "SOL",
    });
    expect(good.ok).toBe(true);
  });

  it("permite montos negativos en balance_adjustment y los rechaza en deposit/withdrawal", () => {
    const depNeg = validateAccountMovementInput({
      asset_id: "cash-1",
      date: "2026-03-05",
      movement_type: "deposit",
      amount: -50,
      notes: "",
    });
    expect(depNeg.ok).toBe(false);

    const adjNeg = validateAccountMovementInput({
      asset_id: "cash-1",
      date: "2026-03-05",
      movement_type: "balance_adjustment",
      amount: -50,
      notes: "Corrección",
    });
    expect(adjNeg.ok).toBe(true);

    const divOk = validateDividendInput({
      asset_id: "asset-1",
      date: "2026-04-01",
      amount_received: 1.15,
      shares_purchased: 0,
      notes: "",
    });
    expect(divOk.ok).toBe(true);
  });

  it("valida que los pesos objetivo del portafolio sumen 100%", () => {
    expect(
      validatePortfolioTargetsInput({
        target_long_term_pct: 70,
        target_liquidity_pct: 20,
        target_aggressive_pct: 10,
      }).ok
    ).toBe(true);

    expect(
      validatePortfolioTargetsInput({
        target_long_term_pct: 60,
        target_liquidity_pct: 20,
        target_aggressive_pct: 10,
      }).ok
    ).toBe(false);
  });
});
