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
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type {
  AccountMovement,
  Asset,
  AssetPosition,
  BudgetSummary,
  Dividend,
  DividendAnalytics,
  EmergencyFundSummary,
  FireMilestone,
  FireProjection,
  FrictionSummary,
  FundingTransaction,
  MonthlyExecutionSummary,
  PortfolioRebalancePlan,
  PortfolioSummary,
  PriceCache,
  RecurringExpense,
  SalaryAllocation,
  UserSettings,
} from "@/types/database";

export interface DashboardData {
  configured: boolean;
  userEmail: string | null;
  userId: string | null;
  settings: UserSettings;
  recurringExpenses: RecurringExpense[];
  allocations: SalaryAllocation[];
  assets: Asset[];
  fundingTransactions: FundingTransaction[];
  accountMovements: AccountMovement[];
  dividends: Dividend[];
  priceCache: PriceCache[];
  positions: AssetPosition[];
  budget: BudgetSummary;
  emergencyFund: EmergencyFundSummary;
  portfolio: PortfolioSummary;
  fireProjection: FireProjection;
  frictionSummary: FrictionSummary;
  milestones: FireMilestone[];
  dividendAnalytics: DividendAnalytics;
  monthlyExecution: MonthlyExecutionSummary;
  rebalancePlan: PortfolioRebalancePlan;
  lastPriceUpdate: string | null;
}

const DEFAULT_SETTINGS: UserSettings = {
  user_id: "",
  net_monthly_income: 0,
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

function buildDerivedData(
  configured: boolean,
  userId: string | null,
  userEmail: string | null,
  settings: UserSettings,
  recurringExpenses: RecurringExpense[],
  allocations: SalaryAllocation[],
  assets: Asset[],
  fundingTransactions: FundingTransaction[],
  accountMovements: AccountMovement[],
  dividends: Dividend[],
  priceCache: PriceCache[]
): DashboardData {
  const priceMap = new Map(priceCache.map((p) => [p.ticker.toUpperCase(), Number(p.price)]));

  const positions = assets.map((asset) => {
    const marketPrice = asset.ticker ? (priceMap.get(asset.ticker.toUpperCase()) ?? null) : null;
    return calculateAssetPosition(
      asset,
      fundingTransactions,
      accountMovements,
      dividends,
      marketPrice
    );
  });

  const budget = calculateBudgetSummary(
    Number(settings.net_monthly_income),
    recurringExpenses,
    allocations,
    settings.include_aggressive_in_fire
  );

  const portfolio = calculatePortfolioSummary(positions, settings.include_aggressive_in_fire);

  const emergencyFund = calculateEmergencyFund(
    positions,
    budget.totalMonthlyExpenses,
    settings.emergency_fund_target_months
  );

  const monthlyFireContribution = settings.include_aggressive_in_fire
    ? budget.longTermMonthly + budget.aggressiveMonthly
    : budget.longTermMonthly;

  const fireProjection = calculateFireProjection({
    currentFireBalance: portfolio.fireBalance,
    monthlyContribution: monthlyFireContribution,
    targetMonthlyExpenses: Number(settings.target_fire_monthly_expenses),
    swr: Number(settings.safe_withdrawal_rate),
    expectedAnnualReturn: Number(settings.expected_annual_return),
  });

  const frictionSummary = calculateFrictionAnalytics(
    fundingTransactions,
    monthlyFireContribution,
    Number(settings.friction_benchmark_rate)
  );

  const milestones = calculateFireMilestones({
    fireNumber: fireProjection.fireNumber,
    currentFireBalance: portfolio.fireBalance,
    expectedAnnualReturn: Number(settings.expected_annual_return),
    emergencyFund,
  });

  const dividendAnalytics = calculateDividendAnalytics(
    dividends,
    portfolio.positions
  );

  const currentYearMonth = new Date().toISOString().slice(0, 7);
  const monthlyExecution = calculateMonthlyExecution({
    fundingTransactions,
    accountMovements,
    assets,
    budget,
    emergencyFund,
    currentYearMonth,
  });

  const rebalancePlan = calculateContributionRebalance({
    currentByStrategy: {
      long_term: portfolio.byStrategy.long_term,
      liquidity: portfolio.byStrategy.liquidity,
      aggressive: portfolio.byStrategy.aggressive,
    },
    targetsPct: {
      long_term: Number(settings.target_long_term_pct ?? 70),
      liquidity: Number(settings.target_liquidity_pct ?? 20),
      aggressive: Number(settings.target_aggressive_pct ?? 10),
    },
    newContributionUsd: budget.totalPlannedSavings,
  });

  const lastPriceUpdate =
    priceCache.length > 0
      ? [...priceCache]
          .map((p) => p.updated_at)
          .filter(Boolean)
          .sort((a, b) => b.localeCompare(a))[0] ?? null
      : null;

  return {
    configured,
    userId,
    userEmail,
    settings,
    recurringExpenses,
    allocations,
    assets,
    fundingTransactions,
    accountMovements,
    dividends,
    priceCache,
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
    lastPriceUpdate,
  };
}

export async function getDashboardData(): Promise<DashboardData> {
  if (!isSupabaseConfigured()) {
    return buildDerivedData(false, null, null, DEFAULT_SETTINGS, [], [], [], [], [], [], []);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return buildDerivedData(true, null, null, DEFAULT_SETTINGS, [], [], [], [], [], [], []);
  }

  const [
    settingsRes,
    expensesRes,
    allocationsRes,
    assetsRes,
    fundingRes,
    movementsRes,
    dividendsRes,
    pricesRes,
  ] = await Promise.all([
    supabase.from("user_settings").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("recurring_expenses")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase.from("salary_allocations").select("*").eq("user_id", user.id),
    supabase.from("assets").select("*").eq("user_id", user.id).order("created_at", { ascending: true }),
    supabase
      .from("funding_transactions")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false }),
    supabase
      .from("account_movements")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false }),
    supabase
      .from("dividends")
      .select("*")
      .eq("user_id", user.id)
      .order("date", { ascending: false }),
    supabase.from("price_cache").select("*"),
  ]);

  let settings: UserSettings = settingsRes.data
    ? {
        ...settingsRes.data,
        net_monthly_income: Number(settingsRes.data.net_monthly_income),
        target_fire_monthly_expenses: Number(settingsRes.data.target_fire_monthly_expenses),
        expected_annual_return: Number(settingsRes.data.expected_annual_return),
        safe_withdrawal_rate: Number(settingsRes.data.safe_withdrawal_rate),
        emergency_fund_target_months: Number(settingsRes.data.emergency_fund_target_months),
        friction_benchmark_rate: Number(settingsRes.data.friction_benchmark_rate),
        target_long_term_pct: Number(settingsRes.data.target_long_term_pct ?? 70),
        target_liquidity_pct: Number(settingsRes.data.target_liquidity_pct ?? 20),
        target_aggressive_pct: Number(settingsRes.data.target_aggressive_pct ?? 10),
      }
    : { ...DEFAULT_SETTINGS, user_id: user.id };

  if (!settingsRes.data) {
    const { data: insertedSettings } = await supabase
      .from("user_settings")
      .upsert({ user_id: user.id }, { onConflict: "user_id" })
      .select("*")
      .maybeSingle();

    if (insertedSettings) {
      settings = {
        ...insertedSettings,
        net_monthly_income: Number(insertedSettings.net_monthly_income),
        target_fire_monthly_expenses: Number(insertedSettings.target_fire_monthly_expenses),
        expected_annual_return: Number(insertedSettings.expected_annual_return),
        safe_withdrawal_rate: Number(insertedSettings.safe_withdrawal_rate),
        emergency_fund_target_months: Number(insertedSettings.emergency_fund_target_months),
        friction_benchmark_rate: Number(insertedSettings.friction_benchmark_rate),
        target_long_term_pct: Number(insertedSettings.target_long_term_pct ?? 70),
        target_liquidity_pct: Number(insertedSettings.target_liquidity_pct ?? 20),
        target_aggressive_pct: Number(insertedSettings.target_aggressive_pct ?? 10),
      };
    }
  }

  let allocations: SalaryAllocation[] = (allocationsRes.data ?? []).map((a) => ({
    ...a,
    value: Number(a.value),
  }));

  if (allocations.length === 0) {
    const defaultBuckets = [
      { user_id: user.id, bucket: "long_term", mode: "percentage", value: 0, notes: "" },
      { user_id: user.id, bucket: "liquidity", mode: "percentage", value: 0, notes: "" },
      { user_id: user.id, bucket: "aggressive", mode: "percentage", value: 0, notes: "" },
    ];
    const { data: insertedAlloc } = await supabase
      .from("salary_allocations")
      .upsert(defaultBuckets, { onConflict: "user_id,bucket" })
      .select("*");

    if (insertedAlloc) {
      allocations = insertedAlloc.map((a) => ({ ...a, value: Number(a.value) }));
    }
  }

  const recurringExpenses: RecurringExpense[] = (expensesRes.data ?? []).map((e) => ({
    ...e,
    amount: Number(e.amount),
  }));

  const assets: Asset[] = (assetsRes.data ?? []).map((a) => ({
    ...a,
    apy_rate: a.apy_rate !== null ? Number(a.apy_rate) : null,
  }));

  const fundingTransactions: FundingTransaction[] = (fundingRes.data ?? []).map((tx) => ({
    ...tx,
    starting_capital: Number(tx.starting_capital),
    crypto_amount_received:
      tx.crypto_amount_received !== null ? Number(tx.crypto_amount_received) : null,
    broker_amount_received: Number(tx.broker_amount_received),
    broker_commission: Number(tx.broker_commission),
    friction_cost_usd:
      tx.friction_cost_usd !== undefined ? Number(tx.friction_cost_usd) : undefined,
    friction_percentage:
      tx.friction_percentage !== undefined ? Number(tx.friction_percentage) : undefined,
    shares_purchased: Number(tx.shares_purchased),
  }));

  const accountMovements: AccountMovement[] = (movementsRes.data ?? []).map((m) => ({
    ...m,
    amount: Number(m.amount),
  }));

  const dividends: Dividend[] = (dividendsRes.data ?? []).map((d) => ({
    ...d,
    amount_received: Number(d.amount_received),
    shares_purchased: Number(d.shares_purchased),
  }));

  const priceCache: PriceCache[] = (pricesRes.data ?? []).map((p) => ({
    ...p,
    price: Number(p.price),
    previous_close: p.previous_close !== null ? Number(p.previous_close) : null,
  }));

  return buildDerivedData(
    true,
    user.id,
    user.email ?? null,
    settings,
    recurringExpenses,
    allocations,
    assets,
    fundingTransactions,
    accountMovements,
    dividends,
    priceCache
  );
}
