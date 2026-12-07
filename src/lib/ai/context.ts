import type { DashboardData } from "@/lib/data";
import { calculateFireProjection, calculatePortfolioSummary } from "@/lib/finance";

export function isGeminiConfigured(): boolean {
  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ?? "";
  if (!key) return false;
  if (key.includes("tu-google-gemini-api-key") || key.includes("tu-api-key")) {
    return false;
  }
  return true;
}

export function buildSanitizedAiContext(data: DashboardData) {
  const {
    settings,
    recurringExpenses,
    portfolio,
    budget,
    emergencyFund,
    fireProjection,
    milestones,
    monthlyExecution,
    frictionSummary,
    dividendAnalytics,
    rebalancePlan,
  } = data;

  const monthlyFireContribution = settings.include_aggressive_in_fire
    ? budget.longTermMonthly + budget.aggressiveMonthly
    : budget.longTermMonthly;

  const activeExpenses = recurringExpenses
    .filter((e) => e.is_active)
    .map((e) => {
      const monthlyAmount = e.frequency === "annual" ? e.amount / 12 : e.amount;
      return {
        name: e.name,
        category: e.category,
        monthlyAmount: Math.round(monthlyAmount * 100) / 100,
        frequency: e.frequency,
        isEssential: e.is_essential,
      };
    });

  return {
    fire: {
      fireNumber: Math.round(fireProjection.fireNumber * 100) / 100,
      fireBalance: Math.round(portfolio.fireBalance * 100) / 100,
      progressPct: Math.round(fireProjection.progressPct * 100) / 100,
      remainingDistance: Math.round(fireProjection.remainingDistance * 100) / 100,
      yearsToFire:
        fireProjection.yearsToFire !== null
          ? Math.round(fireProjection.yearsToFire * 100) / 100
          : null,
      expectedAnnualReturn: settings.expected_annual_return,
      swr: settings.safe_withdrawal_rate,
      includeAggressiveInFire: settings.include_aggressive_in_fire,
      targetMonthlyExpenses: settings.target_fire_monthly_expenses,
      monthlyFireContribution: Math.round(monthlyFireContribution * 100) / 100,
      milestones: milestones.map((m) => ({
        key: m.key,
        label: m.label,
        targetAmount: Math.round(m.targetAmount * 100) / 100,
        currentAmount: Math.round(m.currentAmount * 100) / 100,
        progressPct: Math.round(m.progressPct * 10) / 10,
        achieved: m.achieved,
      })),
    },
    budget: {
      netIncome: budget.netIncome,
      totalMonthlyExpenses: Math.round(budget.totalMonthlyExpenses * 100) / 100,
      essentialMonthlyExpenses: Math.round(budget.essentialMonthlyExpenses * 100) / 100,
      discretionaryMonthlyExpenses:
        Math.round(
          Math.max(0, budget.totalMonthlyExpenses - budget.essentialMonthlyExpenses) * 100
        ) / 100,
      longTermMonthly: Math.round(budget.longTermMonthly * 100) / 100,
      liquidityMonthly: Math.round(budget.liquidityMonthly * 100) / 100,
      aggressiveMonthly: Math.round(budget.aggressiveMonthly * 100) / 100,
      unallocated: Math.round(budget.unallocated * 100) / 100,
      isOverAllocated: budget.isOverAllocated,
      realSavingsRate: Math.round(budget.realSavingsRate * 10000) / 10000,
      activeExpenses,
    },
    emergencyFund: {
      balance: Math.round(emergencyFund.balance * 100) / 100,
      goal: Math.round(emergencyFund.goal * 100) / 100,
      targetMonths: settings.emergency_fund_target_months,
      monthsCovered: Math.round(emergencyFund.monthsCovered * 10) / 10,
      daysCovered: emergencyFund.daysCovered,
      status: emergencyFund.status,
    },
    monthlyExecution,
    portfolio: {
      totalNetWorth: Math.round(portfolio.totalNetWorth * 100) / 100,
      totalNetWorthWithBackup: Math.round(portfolio.totalNetWorthWithBackup * 100) / 100,
      byStrategy: portfolio.byStrategy,
      byStrategyPct: portfolio.byStrategyPct,
      positions: portfolio.positions.map((p) => ({
        name: p.asset.name,
        ticker: p.asset.ticker,
        strategy: p.asset.strategy,
        trackingType: p.asset.tracking_type,
        platform: p.asset.platform,
        shares: p.shares,
        averagePurchasePrice: p.averagePurchasePrice,
        marketPrice: p.marketPrice,
        marketValue: Math.round(p.marketValue * 100) / 100,
        unrealizedPnl: Math.round(p.unrealizedPnl * 100) / 100,
        unrealizedPnlPct: Math.round(p.unrealizedPnlPct * 10000) / 10000,
        weightPct: Math.round(p.portfolioWeightPct * 10000) / 10000,
        countsAsEmergencyFund: p.asset.counts_as_emergency_fund,
        apyRate: p.asset.apy_rate,
      })),
    },
    friction: {
      totalSent: frictionSummary.totalSent,
      totalFrictionUsd: Math.round(frictionSummary.totalFrictionUsd * 100) / 100,
      netInvested: Math.round(frictionSummary.netInvested * 100) / 100,
      realEntryRate: Math.round(frictionSummary.realEntryRate * 10000) / 10000,
      benchmarkRate: settings.friction_benchmark_rate,
      exceedsBenchmark: frictionSummary.exceedsBenchmark,
      bestNetwork: frictionSummary.bestNetwork,
      worstNetwork: frictionSummary.worstNetwork,
      byNetwork: frictionSummary.byNetwork,
    },
    dividends: {
      totalDividends: Math.round(dividendAnalytics.totalDividends * 100) / 100,
      yieldOnCost: Math.round(dividendAnalytics.yieldOnCost * 10000) / 10000,
      last12MonthsTotal: Math.round(dividendAnalytics.last12MonthsTotal * 100) / 100,
      totalFreeShares: dividendAnalytics.totalFreeShares,
    },
    rebalancePlan,
  };
}

export function analyzeRecurringExpensesForAi(data: DashboardData) {
  const netIncome = Math.max(0, Number(data.settings.net_monthly_income || 0));
  const swr =
    Number(data.settings.safe_withdrawal_rate) > 0
      ? Number(data.settings.safe_withdrawal_rate)
      : 0.04;
  const active = data.recurringExpenses
    .filter((e) => e.is_active)
    .map((e) => {
      const monthlyAmount = e.frequency === "annual" ? e.amount / 12 : e.amount;
      return {
        name: e.name,
        category: e.category,
        monthlyAmount: Math.round(monthlyAmount * 100) / 100,
        fireCapitalCost: Math.round(((monthlyAmount * 12) / swr) * 100) / 100,
        pctOfIncome:
          netIncome > 0 ? Math.round((monthlyAmount / netIncome) * 10000) / 10000 : 0,
        frequency: e.frequency,
        isEssential: e.is_essential,
      };
    })
    .sort((a, b) => b.monthlyAmount - a.monthlyAmount);

  const categoryTotals = new Map<string, number>();
  let essentialTotal = 0;
  let discretionaryTotal = 0;

  for (const exp of active) {
    categoryTotals.set(
      exp.category,
      Math.round(((categoryTotals.get(exp.category) ?? 0) + exp.monthlyAmount) * 100) / 100
    );
    if (exp.isEssential) {
      essentialTotal += exp.monthlyAmount;
    } else {
      discretionaryTotal += exp.monthlyAmount;
    }
  }

  essentialTotal = Math.round(essentialTotal * 100) / 100;
  discretionaryTotal = Math.round(discretionaryTotal * 100) / 100;

  const byCategory = Array.from(categoryTotals.entries())
    .map(([category, monthlyAmount]) => ({
      category,
      monthlyAmount,
      pctOfIncome:
        netIncome > 0 ? Math.round((monthlyAmount / netIncome) * 10000) / 10000 : 0,
    }))
    .sort((a, b) => b.monthlyAmount - a.monthlyAmount);

  const baseContribution = data.settings.include_aggressive_in_fire
    ? data.budget.longTermMonthly + data.budget.aggressiveMonthly
    : data.budget.longTermMonthly;

  const baseYears = data.fireProjection.yearsToFire;

  const buildCutImpact = (pct: number) => {
    const monthlySavings = Math.round(discretionaryTotal * pct * 100) / 100;
    const sim = calculateFireProjection({
      currentFireBalance: data.portfolio.fireBalance,
      monthlyContribution: baseContribution + monthlySavings,
      targetMonthlyExpenses: data.settings.target_fire_monthly_expenses,
      swr: data.settings.safe_withdrawal_rate,
      expectedAnnualReturn: data.settings.expected_annual_return,
    });
    const yearsSaved =
      baseYears !== null && sim.yearsToFire !== null
        ? Math.round((baseYears - sim.yearsToFire) * 100) / 100
        : null;
    return {
      monthlySavingsUsd: monthlySavings,
      newMonthlyContribution: Math.round((baseContribution + monthlySavings) * 100) / 100,
      simulatedYearsToFire:
        sim.yearsToFire !== null ? Math.round(sim.yearsToFire * 100) / 100 : null,
      yearsSaved,
    };
  };

  return {
    activeCount: active.length,
    totalMonthlyExpenses: Math.round((essentialTotal + discretionaryTotal) * 100) / 100,
    essentialTotal,
    discretionaryTotal,
    topExpenses: active,
    byCategory,
    cut25PctImpact: buildCutImpact(0.25),
    cut50PctImpact: buildCutImpact(0.5),
  };
}

export interface AiScenarioInput {
  monthlyContribution?: number;
  expectedAnnualReturnPct?: number;
  targetMonthlyExpenses?: number;
  monthlyExpenseCutToInvest?: number;
  swrPct?: number;
  includeAggressiveInFire?: boolean;
}

export function simulateAiScenario(data: DashboardData, input: AiScenarioInput) {
  const includeAggressive =
    input.includeAggressiveInFire ?? data.settings.include_aggressive_in_fire;

  const basePortfolio = calculatePortfolioSummary(data.positions, includeAggressive);
  const baseContributionForMode = includeAggressive
    ? data.budget.longTermMonthly + data.budget.aggressiveMonthly
    : data.budget.longTermMonthly;

  const cut = Math.max(0, Number(input.monthlyExpenseCutToInvest ?? 0));
  const simulatedMonthlyContribution = Math.max(
    0,
    Number(input.monthlyContribution ?? baseContributionForMode) + cut
  );

  const simulatedReturn =
    input.expectedAnnualReturnPct !== undefined
      ? input.expectedAnnualReturnPct / 100
      : data.settings.expected_annual_return;

  const simulatedSwr =
    input.swrPct !== undefined ? input.swrPct / 100 : data.settings.safe_withdrawal_rate;

  const simulatedTargetExpenses = Math.max(
    0,
    Number(
      input.targetMonthlyExpenses ??
        Math.max(0, data.settings.target_fire_monthly_expenses - cut)
    )
  );

  const simProjection = calculateFireProjection({
    currentFireBalance: basePortfolio.fireBalance,
    monthlyContribution: simulatedMonthlyContribution,
    targetMonthlyExpenses: simulatedTargetExpenses,
    swr: simulatedSwr,
    expectedAnnualReturn: simulatedReturn,
  });

  const baseYearsToFire =
    data.fireProjection.yearsToFire !== null
      ? Math.round(data.fireProjection.yearsToFire * 100) / 100
      : null;

  const simulatedYearsToFire =
    simProjection.yearsToFire !== null
      ? Math.round(simProjection.yearsToFire * 100) / 100
      : null;

  const yearsSaved =
    baseYearsToFire !== null && simulatedYearsToFire !== null
      ? Math.round((baseYearsToFire - simulatedYearsToFire) * 100) / 100
      : null;

  const currentYear = new Date().getFullYear();
  const simulatedEstimatedYear =
    simulatedYearsToFire !== null ? currentYear + Math.ceil(simulatedYearsToFire) : null;

  return {
    baseYearsToFire,
    simulatedYearsToFire,
    yearsSaved,
    baseFireNumber: Math.round(data.fireProjection.fireNumber * 100) / 100,
    simulatedFireNumber: Math.round(simProjection.fireNumber * 100) / 100,
    simulatedMonthlyContribution: Math.round(simulatedMonthlyContribution * 100) / 100,
    simulatedExpectedAnnualReturnPct: Math.round(simulatedReturn * 10000) / 100,
    simulatedTargetMonthlyExpenses: simulatedTargetExpenses,
    simulatedEstimatedYear,
  };
}
