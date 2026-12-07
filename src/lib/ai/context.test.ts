import { describe, expect, it } from "vitest";
import type { DashboardData } from "@/lib/data";
import {
  calculateAssetPosition,
  calculateBudgetSummary,
  calculateContributionRebalance,
  calculateDividendAnalytics,
  calculateEmergencyFund,
  calculateFireMilestones,
  calculateFireProjection,
  calculateFrictionAnalytics,
  calculateMonthlyExecution,
  calculatePortfolioSummary,
} from "@/lib/finance";
import type {
  Asset,
  FundingTransaction,
  RecurringExpense,
  SalaryAllocation,
  UserSettings,
} from "@/types/database";
import {
  analyzeRecurringExpensesForAi,
  buildSanitizedAiContext,
  simulateAiScenario,
} from "./context";

function createMockDashboardData(): DashboardData {
  const settings: UserSettings = {
    user_id: "secret-user-uuid-999",
    net_monthly_income: 1200,
    target_fire_monthly_expenses: 2000,
    expected_annual_return: 0.076,
    safe_withdrawal_rate: 0.04,
    emergency_fund_target_months: 6,
    friction_benchmark_rate: 0.05,
    include_aggressive_in_fire: false,
    target_long_term_pct: 70,
    target_liquidity_pct: 20,
    target_aggressive_pct: 10,
  };

  const assets: Asset[] = [
    {
      id: "a-voo",
      user_id: "secret-user-uuid-999",
      name: "ETF VOO",
      ticker: "VOO",
      strategy: "long_term",
      tracking_type: "market_asset",
      platform: "Broker",
      purpose: "FIRE",
      counts_as_emergency_fund: false,
      apy_rate: null,
      is_active: true,
    },
    {
      id: "a-cash",
      user_id: "secret-user-uuid-999",
      name: "Ahorro Emergencia",
      ticker: null,
      strategy: "liquidity",
      tracking_type: "cash_account",
      platform: "Banco",
      purpose: "Emergencia",
      counts_as_emergency_fund: true,
      apy_rate: 0.04,
      is_active: true,
    },
  ];

  const fundingTransactions: FundingTransaction[] = [
    {
      id: "tx-1",
      user_id: "secret-user-uuid-999",
      asset_id: "a-voo",
      date: "2026-12-01",
      starting_capital: 300,
      crypto_amount_received: 297,
      broker_amount_received: 295,
      broker_commission: 0.15,
      shares_purchased: 0.5,
      network_used: "SOL",
      exchange_uid: "SECRET-UID-000111222",
      destination_wallet: "SECRET-WALLET-9uEF",
      tx_hash: "0xSECRET_HASH_ABC123",
      notes: "",
    },
  ];

  const recurringExpenses: RecurringExpense[] = [
    {
      id: "e-1",
      user_id: "secret-user-uuid-999",
      name: "Alquiler",
      category: "Vivienda",
      amount: 400,
      frequency: "monthly",
      is_essential: true,
      is_active: true,
    },
    {
      id: "e-2",
      user_id: "secret-user-uuid-999",
      name: "Seguro Anual",
      category: "Salud",
      amount: 240,
      frequency: "annual",
      is_essential: true,
      is_active: true,
    },
    {
      id: "e-3",
      user_id: "secret-user-uuid-999",
      name: "Streaming + Ocio",
      category: "Estilo de vida",
      amount: 100,
      frequency: "monthly",
      is_essential: false,
      is_active: true,
    },
  ];

  const allocations: SalaryAllocation[] = [
    { id: "al-1", user_id: "secret-user-uuid-999", bucket: "long_term", mode: "fixed_amount", value: 250, notes: "" },
    { id: "al-2", user_id: "secret-user-uuid-999", bucket: "liquidity", mode: "fixed_amount", value: 100, notes: "" },
    { id: "al-3", user_id: "secret-user-uuid-999", bucket: "aggressive", mode: "fixed_amount", value: 0, notes: "" },
  ];

  const accountMovements = [
    {
      id: "m-1",
      user_id: "secret-user-uuid-999",
      asset_id: "a-cash",
      date: "2026-12-01",
      movement_type: "deposit" as const,
      amount: 1000,
      notes: "",
    },
  ];

  const positions = [
    calculateAssetPosition(assets[0], fundingTransactions, [], [], 650),
    calculateAssetPosition(assets[1], [], accountMovements, [], null),
  ];

  const budget = calculateBudgetSummary(
    settings.net_monthly_income,
    recurringExpenses,
    allocations,
    false
  );
  const portfolio = calculatePortfolioSummary(positions, false);
  const emergencyFund = calculateEmergencyFund(positions, budget.totalMonthlyExpenses, 6);
  const fireProjection = calculateFireProjection({
    currentFireBalance: portfolio.fireBalance,
    monthlyContribution: budget.longTermMonthly,
    targetMonthlyExpenses: settings.target_fire_monthly_expenses,
    swr: settings.safe_withdrawal_rate,
    expectedAnnualReturn: settings.expected_annual_return,
  });
  const frictionSummary = calculateFrictionAnalytics(fundingTransactions, 250, 0.05);
  const milestones = calculateFireMilestones({
    fireNumber: fireProjection.fireNumber,
    currentFireBalance: portfolio.fireBalance,
    expectedAnnualReturn: settings.expected_annual_return,
    emergencyFund,
  });
  const dividendAnalytics = calculateDividendAnalytics([], portfolio.positions);
  const monthlyExecution = calculateMonthlyExecution({
    fundingTransactions,
    accountMovements,
    assets,
    budget,
    emergencyFund,
    currentYearMonth: "2026-12",
  });
  const rebalancePlan = calculateContributionRebalance({
    currentByStrategy: {
      long_term: portfolio.byStrategy.long_term,
      liquidity: portfolio.byStrategy.liquidity,
      aggressive: portfolio.byStrategy.aggressive,
    },
    targetsPct: {
      long_term: settings.target_long_term_pct,
      liquidity: settings.target_liquidity_pct,
      aggressive: settings.target_aggressive_pct,
    },
    newContributionUsd: budget.totalPlannedSavings,
  });

  return {
    configured: true,
    userEmail: "correo-privado@ejemplo.com",
    userId: "secret-user-uuid-999",
    settings,
    recurringExpenses,
    allocations,
    assets,
    fundingTransactions,
    accountMovements,
    dividends: [],
    priceCache: [],
    positions: portfolio.positions,
    budget,
    emergencyFund,
    portfolio,
    fireProjection,
    frictionSummary,
    milestones,
    dividendAnalytics,
    monthlyExecution,
    rebalancePlan,
    lastPriceUpdate: null,
  };
}

describe("AI Context y Herramientas", () => {
  it("filtra estrictamente correo, userId, UID, wallet y tx_hash en buildSanitizedAiContext", () => {
    const mock = createMockDashboardData();
    const serialized = JSON.stringify(buildSanitizedAiContext(mock));

    expect(serialized).not.toContain("correo-privado@ejemplo.com");
    expect(serialized).not.toContain("secret-user-uuid-999");
    expect(serialized).not.toContain("SECRET-UID-000111222");
    expect(serialized).not.toContain("SECRET-WALLET-9uEF");
    expect(serialized).not.toContain("0xSECRET_HASH_ABC123");
    expect(serialized).toContain("ETF VOO");
  });

  it("audita gastos recurrentes prorrateando anuales y calculando impacto de recorte", () => {
    const mock = createMockDashboardData();
    const analysis = analyzeRecurringExpensesForAi(mock);

    expect(analysis.activeCount).toBe(3);
    expect(analysis.essentialTotal).toBe(420); // 400 + 240/12
    expect(analysis.discretionaryTotal).toBe(100);
    expect(analysis.topExpenses[0].name).toBe("Alquiler");
    expect(analysis.cut50PctImpact.monthlySavingsUsd).toBe(50);
    expect(analysis.cut50PctImpact.yearsSaved).not.toBeNull();
    expect(analysis.cut50PctImpact.yearsSaved!).toBeGreaterThan(0);
  });

  it("simula escenarios reduciendo años a FIRE al aumentar el aporte mensual", () => {
    const mock = createMockDashboardData();
    const sim = simulateAiScenario(mock, { monthlyContribution: 500 });

    expect(sim.baseYearsToFire).not.toBeNull();
    expect(sim.simulatedYearsToFire).not.toBeNull();
    expect(sim.simulatedYearsToFire!).toBeLessThan(sim.baseYearsToFire!);
    expect(sim.yearsSaved!).toBeGreaterThan(0);
  });
});
