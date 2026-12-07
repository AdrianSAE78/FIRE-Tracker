export type AssetStrategy = "long_term" | "aggressive" | "liquidity" | "backup";
export type AssetTrackingType = "market_asset" | "cash_account";
export type ExpenseFrequency = "monthly" | "annual";
export type AllocationBucket = "long_term" | "aggressive" | "liquidity";
export type AllocationMode = "percentage" | "fixed_amount";
export type AccountMovementType =
  | "deposit"
  | "withdrawal"
  | "interest"
  | "balance_adjustment";

export interface UserSettings {
  user_id: string;
  net_monthly_income: number;
  target_fire_monthly_expenses: number;
  expected_annual_return: number;
  safe_withdrawal_rate: number;
  emergency_fund_target_months: number;
  friction_benchmark_rate: number;
  include_aggressive_in_fire: boolean;
  target_long_term_pct: number;
  target_liquidity_pct: number;
  target_aggressive_pct: number;
  created_at?: string;
  updated_at?: string;
}

export interface RecurringExpense {
  id: string;
  user_id: string;
  name: string;
  category: string;
  amount: number;
  frequency: ExpenseFrequency;
  is_essential: boolean;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface SalaryAllocation {
  id: string;
  user_id: string;
  bucket: AllocationBucket;
  mode: AllocationMode;
  value: number;
  notes: string;
}

export interface Asset {
  id: string;
  user_id: string;
  name: string;
  ticker: string | null;
  strategy: AssetStrategy;
  tracking_type: AssetTrackingType;
  platform: string;
  purpose: string;
  counts_as_emergency_fund: boolean;
  apy_rate: number | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FundingTransaction {
  id: string;
  user_id: string;
  asset_id: string;
  date: string;
  starting_capital: number;
  crypto_amount_received: number | null;
  broker_amount_received: number;
  broker_commission: number;
  friction_cost_usd?: number;
  friction_percentage?: number;
  shares_purchased: number;
  network_used: string;
  exchange_uid: string;
  destination_wallet: string;
  tx_hash: string;
  notes: string;
  created_at?: string;
}

export interface AccountMovement {
  id: string;
  user_id: string;
  asset_id: string;
  date: string;
  movement_type: AccountMovementType;
  amount: number;
  notes: string;
  created_at?: string;
}

export interface Dividend {
  id: string;
  user_id: string;
  asset_id: string;
  date: string;
  amount_received: number;
  shares_purchased: number;
  notes: string;
  created_at?: string;
}

export interface PriceCache {
  ticker: string;
  price: number;
  previous_close: number | null;
  updated_at: string;
}

export interface FrictionCalculation {
  frictionCostUsd: number;
  frictionPercentage: number;
  netInvested: number;
}

export interface AssetPosition {
  asset: Asset;
  shares: number | null;
  averagePurchasePrice: number | null;
  marketPrice: number | null;
  totalCostBasis: number;
  marketValue: number;
  unrealizedPnl: number;
  unrealizedPnlPct: number;
  totalDividends: number;
  yieldOnCost: number;
  portfolioWeightPct: number;
}

export interface BudgetSummary {
  netIncome: number;
  totalMonthlyExpenses: number;
  essentialMonthlyExpenses: number;
  longTermMonthly: number;
  aggressiveMonthly: number;
  liquidityMonthly: number;
  totalPlannedSavings: number;
  unallocated: number;
  isOverAllocated: boolean;
  realSavingsRate: number;
  fireSavingsRate: number;
}

export interface EmergencyFundSummary {
  balance: number;
  goal: number;
  monthsCovered: number;
  daysCovered: number;
  progressPct: number;
  status: "critical" | "building" | "shielded";
}

export interface PortfolioSummary {
  positions: AssetPosition[];
  byStrategy: Record<AssetStrategy, number>;
  byStrategyPct: Record<AssetStrategy, number>;
  totalNetWorth: number;
  totalNetWorthWithBackup: number;
  fireBalance: number;
}

export interface FireProjectionPoint {
  year: number;
  contributed: number;
  growth: number;
  totalBalance: number;
}

export interface FireProjectionInput {
  currentFireBalance: number;
  monthlyContribution: number;
  targetMonthlyExpenses: number;
  swr: number;
  expectedAnnualReturn: number;
  maxYears?: number;
}

export interface FireProjection {
  fireNumber: number;
  progressPct: number;
  remainingDistance: number;
  yearsToFire: number | null;
  yearlyProjection: FireProjectionPoint[];
}

export interface NetworkFrictionSummary {
  network: string;
  avgFrictionPct: number;
  totalCostUsd: number;
  txCount: number;
}

export interface FrictionSummary {
  totalSent: number;
  totalFrictionUsd: number;
  netInvested: number;
  realEntryRate: number;
  exceedsBenchmark: boolean;
  byNetwork: NetworkFrictionSummary[];
  bestNetwork: NetworkFrictionSummary | null;
  worstNetwork: NetworkFrictionSummary | null;
  projectedFeeOnPlanned: number;
  potentialSavingsVsWorst: number;
}

export interface FireMilestone {
  key: "emergency" | "coast" | "lean" | "fire" | "fat";
  label: string;
  description: string;
  targetAmount: number;
  currentAmount: number;
  progressPct: number;
  achieved: boolean;
}

export interface DividendMonthPoint {
  month: string;
  amount: number;
  cumulative: number;
}

export interface DividendAnalytics {
  totalDividends: number;
  totalFreeShares: number;
  investedCostBasis: number;
  yieldOnCost: number;
  last12MonthsTotal: number;
  monthlySeries: DividendMonthPoint[];
}

export interface MonthlyBucketProgress {
  bucket: AllocationBucket;
  planned: number;
  executed: number;
  remaining: number;
  progressPct: number;
  completed: boolean;
}

export interface MonthlyExecutionSummary {
  yearMonth: string;
  buckets: Record<AllocationBucket, MonthlyBucketProgress>;
  totalPlanned: number;
  totalExecuted: number;
  totalRemaining: number;
  emergencyPriorityWarning: boolean;
}

export interface ExpenseFireImpact {
  monthlyAmount: number;
  extraFireCapitalNeeded: number;
  yearsDelayed: number | null;
  monthsDelayed: number | null;
}

export interface RebalanceBucketPlan {
  bucket: AllocationBucket;
  currentUsd: number;
  currentPct: number;
  targetPct: number;
  driftPct: number;
  recommendedUsd: number;
  afterUsd: number;
  afterPct: number;
  status: "underweight" | "on_target" | "overweight";
}

export interface PortfolioRebalancePlan {
  newContributionUsd: number;
  currentTotalUsd: number;
  futureTotalUsd: number;
  buckets: Record<AllocationBucket, RebalanceBucketPlan>;
}
