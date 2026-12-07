import { describe, expect, it } from "vitest";
import {
  calculateAssetPosition,
  calculateBudgetSummary,
  calculateContributionRebalance,
  calculateDividendAnalytics,
  calculateEmergencyFund,
  calculateExpenseFireCost,
  calculateFireMilestones,
  calculateFireProjection,
  calculateFriction,
  calculateFrictionAnalytics,
  calculateMonthlyExecution,
  calculatePortfolioSummary,
} from "./finance";
import type {
  AccountMovement,
  Asset,
  Dividend,
  FundingTransaction,
  RecurringExpense,
  SalaryAllocation,
} from "@/types/database";

const vooAsset: Asset = {
  id: "asset-voo",
  user_id: "user-1",
  name: "ETF VOO",
  ticker: "VOO",
  strategy: "long_term",
  tracking_type: "market_asset",
  platform: "Hapi",
  purpose: "FIRE",
  counts_as_emergency_fund: false,
  apy_rate: null,
  is_active: true,
};

const cashAsset: Asset = {
  id: "asset-cash",
  user_id: "user-1",
  name: "Ahorro Programado",
  ticker: null,
  strategy: "liquidity",
  tracking_type: "cash_account",
  platform: "Banco Local",
  purpose: "Fondo de emergencia",
  counts_as_emergency_fund: true,
  apy_rate: 0.04,
  is_active: true,
};

const btcAsset: Asset = {
  id: "asset-btc",
  user_id: "user-1",
  name: "Bitcoin",
  ticker: "BTC-USD",
  strategy: "aggressive",
  tracking_type: "market_asset",
  platform: "Exchange",
  purpose: "Crecimiento agresivo",
  counts_as_emergency_fund: false,
  apy_rate: null,
  is_active: true,
};

const backupAsset: Asset = {
  id: "asset-backup",
  user_id: "user-1",
  name: "Fondo Cesantía",
  ticker: null,
  strategy: "backup",
  tracking_type: "cash_account",
  platform: "Seguridad Social",
  purpose: "Respaldo Base",
  counts_as_emergency_fund: false,
  apy_rate: null,
  is_active: true,
};

const sampleFundingTxs: FundingTransaction[] = [
  {
    id: "tx-1",
    user_id: "user-1",
    asset_id: "asset-voo",
    date: "2026-01-27",
    starting_capital: 10,
    crypto_amount_received: 10,
    broker_amount_received: 9.74,
    broker_commission: 0.15,
    shares_purchased: 0.01534822,
    network_used: "AVAX",
    exchange_uid: "",
    destination_wallet: "",
    tx_hash: "",
    notes: "",
  },
  {
    id: "tx-2",
    user_id: "user-1",
    asset_id: "asset-voo",
    date: "2026-02-13",
    starting_capital: 150,
    crypto_amount_received: 148.72,
    broker_amount_received: 146.72,
    broker_commission: 0.15,
    shares_purchased: 0.23457644,
    network_used: "SOL",
    exchange_uid: "",
    destination_wallet: "",
    tx_hash: "",
    notes: "",
  },
  {
    id: "tx-3",
    user_id: "user-1",
    asset_id: "asset-voo",
    date: "2026-03-05",
    starting_capital: 400,
    crypto_amount_received: 395.17,
    broker_amount_received: 390.63,
    broker_commission: 0.15,
    shares_purchased: 0.62493534,
    network_used: "SOL",
    exchange_uid: "",
    destination_wallet: "",
    tx_hash: "",
    notes: "",
  },
];

describe("calculateFriction y calculateFrictionAnalytics", () => {
  it("calcula exactamente la fricción de las 3 transferencias del Excel", () => {
    const f1 = calculateFriction(10, 9.74, 0.15);
    expect(f1.frictionCostUsd).toBeCloseTo(0.41, 2);
    expect(f1.frictionPercentage).toBeCloseTo(0.041, 4);

    const f2 = calculateFriction(150, 146.72, 0.15);
    expect(f2.frictionCostUsd).toBeCloseTo(3.43, 2);
    expect(f2.frictionPercentage).toBeCloseTo(0.02286667, 4);

    const f3 = calculateFriction(400, 390.63, 0.15);
    expect(f3.frictionCostUsd).toBeCloseTo(9.52, 2);
    expect(f3.frictionPercentage).toBeCloseTo(0.0238, 4);

    const summary = calculateFrictionAnalytics(sampleFundingTxs, 150, 0.05);
    expect(summary.totalSent).toBeCloseTo(560, 2);
    expect(summary.totalFrictionUsd).toBeCloseTo(13.36, 2);
    expect(summary.netInvested).toBeCloseTo(546.64, 2);
    expect(summary.realEntryRate).toBeCloseTo(13.36 / 560, 4); // ~2.3857%
    expect(summary.exceedsBenchmark).toBe(false);
    expect(summary.bestNetwork?.network).toBe("SOL");
    expect(summary.worstNetwork?.network).toBe("AVAX");
  });

  it("activa exceedsBenchmark cuando la tasa real supera el benchmark", () => {
    const summary = calculateFrictionAnalytics(sampleFundingTxs, 150, 0.02);
    expect(summary.exceedsBenchmark).toBe(true);
  });
});

describe("calculateAssetPosition", () => {
  it("calcula el precio promedio ponderado real y Yield on Cost para VOO (corrigiendo el bug de $182.36)", () => {
    const dividends: Dividend[] = [
      { id: "d1", user_id: "user-1", asset_id: "asset-voo", date: "2026-04-01", amount_received: 1.15, shares_purchased: 0, notes: "" },
      { id: "d2", user_id: "user-1", asset_id: "asset-voo", date: "2026-07-01", amount_received: 1.2, shares_purchased: 0, notes: "" },
      { id: "d3", user_id: "user-1", asset_id: "asset-voo", date: "2026-10-01", amount_received: 1.11, shares_purchased: 0, notes: "" },
    ];

    const pos = calculateAssetPosition(vooAsset, sampleFundingTxs, [], dividends, 669.37);

    expect(pos.shares).toBeCloseTo(0.87486, 5);
    expect(pos.totalCostBasis).toBeCloseTo(546.64, 2);
    expect(pos.averagePurchasePrice).toBeCloseTo(624.83, 2);
    expect(pos.averagePurchasePrice).not.toBeCloseTo(182.36, 1);
    expect(pos.marketValue).toBeCloseTo(585.605, 2);
    expect(pos.totalDividends).toBeCloseTo(3.46, 2);
    expect(pos.yieldOnCost).toBeCloseTo(3.46 / 546.64, 4); // ~0.00633 (0.63%)
  });

  it("calcula el saldo neto de cuentas cash_account considerando depósitos, intereses y retiros", () => {
    const movements: AccountMovement[] = [
      { id: "m1", user_id: "user-1", asset_id: "asset-cash", date: "2026-01-01", movement_type: "deposit", amount: 700, notes: "" },
      { id: "m2", user_id: "user-1", asset_id: "asset-cash", date: "2026-02-01", movement_type: "interest", amount: 12.5, notes: "" },
      { id: "m3", user_id: "user-1", asset_id: "asset-cash", date: "2026-03-01", movement_type: "withdrawal", amount: 112.5, notes: "" },
    ];

    const pos = calculateAssetPosition(cashAsset, [], movements, [], null);
    expect(pos.shares).toBeNull();
    expect(pos.averagePurchasePrice).toBeNull();
    expect(pos.marketValue).toBeCloseTo(600, 2);
  });
});

describe("calculateFireProjection", () => {
  it("reproduce exactamente los cálculos de Meta FIRE y NPER del Excel", () => {
    const proj = calculateFireProjection({
      currentFireBalance: 585.6050382,
      monthlyContribution: 150,
      targetMonthlyExpenses: 2000,
      swr: 0.04,
      expectedAnnualReturn: 0.076,
    });

    expect(proj.fireNumber).toBeCloseTo(600000, 2);
    expect(proj.yearsToFire).not.toBeNull();
    expect(proj.yearsToFire!).toBeCloseTo(42.851, 2);
    expect(proj.yearlyProjection[0].totalBalance).toBeCloseTo(585.605, 2);
    expect(proj.yearlyProjection.length).toBeGreaterThan(40);
  });

  it("retorna 0 años si el saldo actual ya supera la meta y maneja retorno 0%", () => {
    const alreadyFire = calculateFireProjection({
      currentFireBalance: 700000,
      monthlyContribution: 150,
      targetMonthlyExpenses: 2000,
      swr: 0.04,
      expectedAnnualReturn: 0.076,
    });
    expect(alreadyFire.yearsToFire).toBe(0);

    const zeroReturn = calculateFireProjection({
      currentFireBalance: 0,
      monthlyContribution: 1000,
      targetMonthlyExpenses: 1000,
      swr: 0.04, // meta = 300,000
      expectedAnnualReturn: 0,
    });
    expect(zeroReturn.yearsToFire).toBeCloseTo(25, 2);
  });
});

describe("calculatePortfolioSummary", () => {
  it("aplica correctamente el switch para incluir o excluir inversiones agresivas en FIRE y excluye backup del patrimonio neto", () => {
    const vooPos = calculateAssetPosition(vooAsset, sampleFundingTxs, [], [], 669.37);
    const cashPos = calculateAssetPosition(
      cashAsset,
      [],
      [{ id: "m1", user_id: "user-1", asset_id: "asset-cash", date: "2026-03-05", movement_type: "deposit", amount: 600, notes: "" }],
      [],
      null
    );
    const btcPos = calculateAssetPosition(
      btcAsset,
      [
        {
          id: "tx-btc",
          user_id: "user-1",
          asset_id: "asset-btc",
          date: "2026-03-01",
          starting_capital: 200,
          crypto_amount_received: 200,
          broker_amount_received: 200,
          broker_commission: 0,
          shares_purchased: 0.002,
          network_used: "BTC",
          exchange_uid: "",
          destination_wallet: "",
          tx_hash: "",
          notes: "",
        },
      ],
      [],
      [],
      100000
    );
    const backupPos = calculateAssetPosition(
      backupAsset,
      [],
      [{ id: "m2", user_id: "user-1", asset_id: "asset-backup", date: "2026-03-05", movement_type: "deposit", amount: 1000, notes: "" }],
      [],
      null
    );

    const excluded = calculatePortfolioSummary([vooPos, cashPos, btcPos, backupPos], false);
    expect(excluded.totalNetWorth).toBeCloseTo(585.605 + 600 + 200, 2);
    expect(excluded.totalNetWorthWithBackup).toBeCloseTo(585.605 + 600 + 200 + 1000, 2);
    expect(excluded.fireBalance).toBeCloseTo(585.605, 2);

    const included = calculatePortfolioSummary([vooPos, cashPos, btcPos, backupPos], true);
    expect(included.fireBalance).toBeCloseTo(585.605 + 200, 2);
  });
});

describe("calculateBudgetSummary y calculateEmergencyFund", () => {
  it("prorratea gastos anuales, ignora inactivos y detecta sobre-asignación", () => {
    const expenses: RecurringExpense[] = [
      { id: "e1", user_id: "user-1", name: "Renta", category: "Vivienda", amount: 300, frequency: "monthly", is_essential: true, is_active: true },
      { id: "e2", user_id: "user-1", name: "Seguro Anual", category: "Seguros", amount: 120, frequency: "annual", is_essential: true, is_active: true },
      { id: "e3", user_id: "user-1", name: "Inactivo", category: "Otros", amount: 500, frequency: "monthly", is_essential: false, is_active: false },
    ];
    const allocations: SalaryAllocation[] = [
      { id: "a1", user_id: "user-1", bucket: "long_term", mode: "percentage", value: 30, notes: "" },
      { id: "a2", user_id: "user-1", bucket: "aggressive", mode: "fixed_amount", value: 50, notes: "" },
      { id: "a3", user_id: "user-1", bucket: "liquidity", mode: "fixed_amount", value: 100, notes: "" },
    ];

    const summary = calculateBudgetSummary(1000, expenses, allocations, true);
    expect(summary.totalMonthlyExpenses).toBeCloseTo(310, 2);
    expect(summary.longTermMonthly).toBeCloseTo(300, 2);
    expect(summary.aggressiveMonthly).toBeCloseTo(50, 2);
    expect(summary.liquidityMonthly).toBeCloseTo(100, 2);
    expect(summary.totalPlannedSavings).toBeCloseTo(450, 2);
    expect(summary.unallocated).toBeCloseTo(240, 2);
    expect(summary.isOverAllocated).toBe(false);
    expect(summary.realSavingsRate).toBeCloseTo(0.45, 4);
    expect(summary.fireSavingsRate).toBeCloseTo(0.35, 4);

    const over = calculateBudgetSummary(500, expenses, allocations, false);
    expect(over.isOverAllocated).toBe(true);
    expect(over.unallocated).toBeLessThan(0);
  });

  it("evalúa los 3 estados del fondo de emergencia y gastos mensuales en 0", () => {
    const pos = (balance: number) =>
      calculateAssetPosition(
        cashAsset,
        [],
        [{ id: "m", user_id: "user-1", asset_id: "asset-cash", date: "2026-01-01", movement_type: "deposit", amount: balance, notes: "" }],
        [],
        null
      );

    const critical = calculateEmergencyFund([pos(400)], 200, 6);
    expect(critical.status).toBe("critical");
    expect(critical.monthsCovered).toBeCloseTo(2, 2);

    const building = calculateEmergencyFund([pos(800)], 200, 6);
    expect(building.status).toBe("building");
    expect(building.monthsCovered).toBeCloseTo(4, 2);

    const shielded = calculateEmergencyFund([pos(1200)], 200, 6);
    expect(shielded.status).toBe("shielded");
    expect(shielded.progressPct).toBe(1);

    const zeroExpenses = calculateEmergencyFund([pos(600)], 0, 6);
    expect(zeroExpenses.goal).toBe(0);
    expect(zeroExpenses.monthsCovered).toBe(0);
    expect(zeroExpenses.status).toBe("shielded");
  });
});

describe("calculateFireMilestones y calculateDividendAnalytics", () => {
  it("calcula Coast, Lean, FIRE y Fat FIRE correctamente y detecta hitos cumplidos", () => {
    const emergency = calculateEmergencyFund(
      [
        calculateAssetPosition(
          cashAsset,
          [],
          [{ id: "m", user_id: "user-1", asset_id: "asset-cash", date: "2026-01-01", movement_type: "deposit", amount: 1500, notes: "" }],
          [],
          null
        ),
      ],
      200,
      6
    );

    const milestones = calculateFireMilestones({
      fireNumber: 600000,
      currentFireBalance: 100000,
      expectedAnnualReturn: 0.076,
      emergencyFund: emergency,
      coastHorizonYears: 25,
    });

    const byKey = new Map(milestones.map((m) => [m.key, m]));
    expect(byKey.get("emergency")?.achieved).toBe(true);
    expect(byKey.get("coast")?.targetAmount).toBeCloseTo(600000 / Math.pow(1.076, 25), 2);
    expect(byKey.get("coast")?.achieved).toBe(true);
    expect(byKey.get("lean")?.targetAmount).toBe(450000);
    expect(byKey.get("fire")?.targetAmount).toBe(600000);
    expect(byKey.get("fat")?.targetAmount).toBe(900000);
    expect(byKey.get("fire")?.achieved).toBe(false);
  });

  it("calcula el acumulado mensual y Yield on Cost real para los 3 dividendos de 2026", () => {
    const dividends: Dividend[] = [
      { id: "d1", user_id: "user-1", asset_id: "asset-voo", date: "2026-04-01", amount_received: 1.15, shares_purchased: 0, notes: "" },
      { id: "d2", user_id: "user-1", asset_id: "asset-voo", date: "2026-07-01", amount_received: 1.2, shares_purchased: 0, notes: "" },
      { id: "d3", user_id: "user-1", asset_id: "asset-voo", date: "2026-10-01", amount_received: 1.11, shares_purchased: 0, notes: "" },
    ];
    const vooPos = calculateAssetPosition(vooAsset, sampleFundingTxs, [], dividends, 669.37);

    const analytics = calculateDividendAnalytics(dividends, [vooPos], "2026-12-06");
    expect(analytics.totalDividends).toBeCloseTo(3.46, 2);
    expect(analytics.investedCostBasis).toBeCloseTo(546.64, 2);
    expect(analytics.yieldOnCost).toBeCloseTo(3.46 / 546.64, 5);
    expect(analytics.last12MonthsTotal).toBeCloseTo(3.46, 2);
    expect(analytics.monthlySeries).toHaveLength(3);
    expect(analytics.monthlySeries.map((p) => p.cumulative)).toEqual([1.15, 2.35, 3.46]);
  });
});

describe("calculateMonthlyExecution", () => {
  it("cuenta solo movimientos del mes actual, calcula faltantes y detecta prioridad de emergencia", () => {
    const budget = calculateBudgetSummary(
      1000,
      [{ id: "e1", user_id: "user-1", name: "Renta", category: "Vivienda", amount: 400, frequency: "monthly", is_essential: true, is_active: true }],
      [
        { id: "a1", user_id: "user-1", bucket: "long_term", mode: "fixed_amount", value: 200, notes: "" },
        { id: "a2", user_id: "user-1", bucket: "liquidity", mode: "fixed_amount", value: 100, notes: "" },
        { id: "a3", user_id: "user-1", bucket: "aggressive", mode: "fixed_amount", value: 50, notes: "" },
      ],
      false
    );

    const emergencyCritical = calculateEmergencyFund(
      [
        calculateAssetPosition(
          cashAsset,
          [],
          [{ id: "m0", user_id: "user-1", asset_id: "asset-cash", date: "2026-11-01", movement_type: "deposit", amount: 500, notes: "" }],
          [],
          null
        ),
      ],
      400,
      6
    );

    const txs: FundingTransaction[] = [
      // Mes anterior (no debe contar en 2026-12)
      { ...sampleFundingTxs[0], id: "old", date: "2026-11-20", starting_capital: 500 },
      // Mes actual (2026-12)
      { ...sampleFundingTxs[1], id: "cur-voo", date: "2026-12-05", starting_capital: 150 },
      { ...sampleFundingTxs[2], id: "cur-btc", asset_id: "asset-btc", date: "2026-12-06", starting_capital: 50 },
    ];

    const movements: AccountMovement[] = [
      { id: "m-old", user_id: "user-1", asset_id: "asset-cash", date: "2026-11-15", movement_type: "deposit", amount: 100, notes: "" },
      { id: "m-cur", user_id: "user-1", asset_id: "asset-cash", date: "2026-12-03", movement_type: "deposit", amount: 60, notes: "" },
    ];

    const summary = calculateMonthlyExecution({
      fundingTransactions: txs,
      accountMovements: movements,
      assets: [vooAsset, cashAsset, btcAsset],
      budget,
      emergencyFund: emergencyCritical,
      currentYearMonth: "2026-12",
    });

    expect(summary.emergencyPriorityWarning).toBe(true);
    expect(summary.buckets.long_term.executed).toBe(150);
    expect(summary.buckets.long_term.remaining).toBe(50);
    expect(summary.buckets.long_term.completed).toBe(false);
    expect(summary.buckets.liquidity.executed).toBe(60);
    expect(summary.buckets.liquidity.remaining).toBe(40);
    expect(summary.buckets.aggressive.executed).toBe(50);
    expect(summary.buckets.aggressive.remaining).toBe(0);
    expect(summary.buckets.aggressive.completed).toBe(true);
    expect(summary.totalExecuted).toBe(260);
    expect(summary.totalRemaining).toBe(90);
  });
});

describe("calculateExpenseFireCost y calculateContributionRebalance", () => {
  it("calcula el capital FIRE extra y retraso en años de un gasto recurrente", () => {
    const impact = calculateExpenseFireCost({
      monthlyAmount: 15,
      swr: 0.04,
      currentFireBalance: 585.61,
      baseMonthlyContribution: 150,
      targetMonthlyExpenses: 2000,
      expectedAnnualReturn: 0.076,
    });

    expect(impact.extraFireCapitalNeeded).toBeCloseTo(4500, 2);
    expect(impact.yearsDelayed).not.toBeNull();
    expect(impact.yearsDelayed!).toBeGreaterThan(0);
    expect(impact.monthsDelayed!).toBeGreaterThan(0);
  });

  it("concentra el nuevo aporte en activos sub-ponderados sin vender y suma exactamente el aporte", () => {
    const plan = calculateContributionRebalance({
      currentByStrategy: {
        long_term: 600,
        liquidity: 600,
        aggressive: 0,
      },
      targetsPct: {
        long_term: 70,
        liquidity: 20,
        aggressive: 10,
      },
      newContributionUsd: 200,
    });

    expect(plan.buckets.liquidity.status).toBe("overweight");
    expect(plan.buckets.liquidity.recommendedUsd).toBe(0);
    expect(plan.buckets.long_term.recommendedUsd).toBeGreaterThan(0);
    expect(plan.buckets.aggressive.recommendedUsd).toBeGreaterThan(0);
    const totalRec =
      plan.buckets.long_term.recommendedUsd +
      plan.buckets.liquidity.recommendedUsd +
      plan.buckets.aggressive.recommendedUsd;
    expect(totalRec).toBeCloseTo(200, 4);

    // Caso 2: aporte grande excede el déficit total y deja el portafolio en 70/20/10 exacto
    const largePlan = calculateContributionRebalance({
      currentByStrategy: {
        long_term: 600,
        liquidity: 600,
        aggressive: 0,
      },
      targetsPct: {
        long_term: 70,
        liquidity: 20,
        aggressive: 10,
      },
      newContributionUsd: 3000,
    });
    expect(largePlan.buckets.long_term.afterPct).toBeCloseTo(70, 2);
    expect(largePlan.buckets.liquidity.afterPct).toBeCloseTo(20, 2);
    expect(largePlan.buckets.aggressive.afterPct).toBeCloseTo(10, 2);
  });
});
