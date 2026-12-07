import type {
  AccountMovement,
  AllocationBucket,
  Asset,
  AssetPosition,
  AssetStrategy,
  BudgetSummary,
  Dividend,
  DividendAnalytics,
  DividendMonthPoint,
  EmergencyFundSummary,
  ExpenseFireImpact,
  FireMilestone,
  FireProjection,
  FireProjectionInput,
  FireProjectionPoint,
  FrictionCalculation,
  FrictionSummary,
  FundingTransaction,
  MonthlyBucketProgress,
  MonthlyExecutionSummary,
  NetworkFrictionSummary,
  PortfolioRebalancePlan,
  PortfolioSummary,
  RebalanceBucketPlan,
  RecurringExpense,
  SalaryAllocation,
} from "@/types/database";

/**
 * Calcula fricción de fondeo usando la fórmula del Excel:
 * Costo de Fricción = Capital de Salida - (Monto Recibido en Broker - Comisión Broker)
 */
export function calculateFriction(
  startingCapital: number,
  brokerAmountReceived: number,
  brokerCommission: number
): FrictionCalculation {
  const safeStart = Number.isFinite(startingCapital) ? startingCapital : 0;
  const safeBroker = Number.isFinite(brokerAmountReceived) ? brokerAmountReceived : 0;
  const safeCommission = Number.isFinite(brokerCommission) ? brokerCommission : 0;

  const netInvested = safeBroker - safeCommission;
  const frictionCostUsd = safeStart - netInvested;
  const frictionPercentage = safeStart > 0 ? frictionCostUsd / safeStart : 0;

  return {
    frictionCostUsd,
    frictionPercentage,
    netInvested,
  };
}

/**
 * Calcula la posición financiera de un activo o cuenta bancaria/respaldo.
 * Para activos de mercado calcula el precio promedio ponderado real (costo base / títulos).
 */
export function calculateAssetPosition(
  asset: Asset,
  fundingTxs: FundingTransaction[],
  accountMovements: AccountMovement[],
  dividends: Dividend[],
  marketPrice: number | null
): AssetPosition {
  const assetFunding = fundingTxs.filter((tx) => tx.asset_id === asset.id);
  const assetMovements = accountMovements.filter((m) => m.asset_id === asset.id);
  const assetDividends = dividends.filter((d) => d.asset_id === asset.id);
  const totalDividends = assetDividends.reduce(
    (acc, d) => acc + Number(d.amount_received || 0),
    0
  );

  if (asset.tracking_type === "cash_account") {
    const balance = assetMovements.reduce((acc, m) => {
      const amount = Number(m.amount || 0);
      if (m.movement_type === "withdrawal") {
        return acc - amount;
      }
      return acc + amount;
    }, 0);

    return {
      asset,
      shares: null,
      averagePurchasePrice: null,
      marketPrice: null,
      totalCostBasis: balance,
      marketValue: balance,
      unrealizedPnl: 0,
      unrealizedPnlPct: 0,
      totalDividends,
      yieldOnCost: 0,
      portfolioWeightPct: 0,
    };
  }

  const fundingShares = assetFunding.reduce(
    (acc, tx) => acc + Number(tx.shares_purchased || 0),
    0
  );
  const dividendShares = assetDividends.reduce(
    (acc, d) => acc + Number(d.shares_purchased || 0),
    0
  );
  const shares = fundingShares + dividendShares;

  const totalCostBasis = assetFunding.reduce(
    (acc, tx) =>
      acc + (Number(tx.broker_amount_received || 0) - Number(tx.broker_commission || 0)),
    0
  );

  const averagePurchasePrice = shares > 0 ? totalCostBasis / shares : 0;
  const effectivePrice =
    marketPrice !== null && Number.isFinite(marketPrice) && marketPrice > 0
      ? marketPrice
      : averagePurchasePrice;
  const marketValue = shares * effectivePrice;
  const unrealizedPnl = marketValue - totalCostBasis;
  const unrealizedPnlPct = totalCostBasis > 0 ? unrealizedPnl / totalCostBasis : 0;
  const yieldOnCost = totalCostBasis > 0 ? totalDividends / totalCostBasis : 0;

  return {
    asset,
    shares,
    averagePurchasePrice,
    marketPrice: effectivePrice,
    totalCostBasis,
    marketValue,
    unrealizedPnl,
    unrealizedPnlPct,
    totalDividends,
    yieldOnCost,
    portfolioWeightPct: 0,
  };
}

function resolveAllocationAmount(
  netIncome: number,
  allocation: SalaryAllocation | undefined
): number {
  if (!allocation) return 0;
  const val = Number(allocation.value || 0);
  if (allocation.mode === "percentage") {
    return Math.max(0, netIncome) * (val / 100);
  }
  return Math.max(0, val);
}

/**
 * Resume ingresos, gastos recurrentes prorrateados y asignación de sueldo por estrategia.
 */
export function calculateBudgetSummary(
  netIncome: number,
  recurringExpenses: RecurringExpense[],
  allocations: SalaryAllocation[],
  includeAggressiveInFire = false
): BudgetSummary {
  const safeIncome = Math.max(0, Number(netIncome || 0));

  let totalMonthlyExpenses = 0;
  let essentialMonthlyExpenses = 0;

  for (const exp of recurringExpenses) {
    if (!exp.is_active) continue;
    const raw = Math.max(0, Number(exp.amount || 0));
    const monthly = exp.frequency === "annual" ? raw / 12 : raw;
    totalMonthlyExpenses += monthly;
    if (exp.is_essential) {
      essentialMonthlyExpenses += monthly;
    }
  }

  const byBucket = new Map(allocations.map((a) => [a.bucket, a]));
  const longTermMonthly = resolveAllocationAmount(safeIncome, byBucket.get("long_term"));
  const aggressiveMonthly = resolveAllocationAmount(safeIncome, byBucket.get("aggressive"));
  const liquidityMonthly = resolveAllocationAmount(safeIncome, byBucket.get("liquidity"));

  const totalPlannedSavings = longTermMonthly + aggressiveMonthly + liquidityMonthly;
  const totalAssigned = totalMonthlyExpenses + totalPlannedSavings;
  const unallocated = safeIncome - totalAssigned;
  const isOverAllocated = safeIncome > 0 ? totalAssigned > safeIncome + 0.005 : totalAssigned > 0;

  const realSavingsRate = safeIncome > 0 ? totalPlannedSavings / safeIncome : 0;
  const fireContribution = includeAggressiveInFire
    ? longTermMonthly + aggressiveMonthly
    : longTermMonthly;
  const fireSavingsRate = safeIncome > 0 ? fireContribution / safeIncome : 0;

  return {
    netIncome: safeIncome,
    totalMonthlyExpenses,
    essentialMonthlyExpenses,
    longTermMonthly,
    aggressiveMonthly,
    liquidityMonthly,
    totalPlannedSavings,
    unallocated,
    isOverAllocated,
    realSavingsRate,
    fireSavingsRate,
  };
}

/**
 * Calcula cobertura y estado del Fondo de Emergencia conectado a gastos reales.
 */
export function calculateEmergencyFund(
  positions: AssetPosition[],
  totalMonthlyExpenses: number,
  targetMonths: number
): EmergencyFundSummary {
  const safeTargetMonths = Math.max(1, Math.round(targetMonths || 6));
  const safeMonthlyExpenses = Math.max(0, Number(totalMonthlyExpenses || 0));

  const balance = positions
    .filter((p) => p.asset.is_active && p.asset.counts_as_emergency_fund)
    .reduce((acc, p) => acc + p.marketValue, 0);

  const goal = safeMonthlyExpenses * safeTargetMonths;

  if (safeMonthlyExpenses <= 0) {
    return {
      balance,
      goal: 0,
      monthsCovered: 0,
      daysCovered: 0,
      progressPct: balance > 0 ? 1 : 0,
      status: balance > 0 ? "shielded" : "critical",
    };
  }

  const monthsCovered = balance / safeMonthlyExpenses;
  const daysCovered = Math.round(monthsCovered * 30);
  const progressPct = goal > 0 ? Math.min(Math.max(balance / goal, 0), 1) : 0;

  let status: EmergencyFundSummary["status"] = "building";
  if (monthsCovered < 3) {
    status = "critical";
  } else if (monthsCovered >= safeTargetMonths) {
    status = "shielded";
  }

  return {
    balance,
    goal,
    monthsCovered,
    daysCovered,
    progressPct,
    status,
  };
}

/**
 * Consolida el patrimonio neto por estrategia y aplica el switch de inversiones agresivas en FIRE.
 */
export function calculatePortfolioSummary(
  positions: AssetPosition[],
  includeAggressiveInFire: boolean
): PortfolioSummary {
  const activePositions = positions.filter((p) => p.asset.is_active);
  const byStrategy: Record<AssetStrategy, number> = {
    long_term: 0,
    aggressive: 0,
    liquidity: 0,
    backup: 0,
  };

  for (const pos of activePositions) {
    byStrategy[pos.asset.strategy] += pos.marketValue;
  }

  const totalNetWorth =
    byStrategy.long_term + byStrategy.aggressive + byStrategy.liquidity;
  const totalNetWorthWithBackup = totalNetWorth + byStrategy.backup;
  const fireBalance = includeAggressiveInFire
    ? byStrategy.long_term + byStrategy.aggressive
    : byStrategy.long_term;

  const byStrategyPct: Record<AssetStrategy, number> = {
    long_term: totalNetWorth > 0 ? byStrategy.long_term / totalNetWorth : 0,
    aggressive: totalNetWorth > 0 ? byStrategy.aggressive / totalNetWorth : 0,
    liquidity: totalNetWorth > 0 ? byStrategy.liquidity / totalNetWorth : 0,
    backup: 0,
  };

  const weightedPositions = activePositions.map((pos) => ({
    ...pos,
    portfolioWeightPct:
      pos.asset.strategy === "backup" || totalNetWorth <= 0
        ? 0
        : pos.marketValue / totalNetWorth,
  }));

  return {
    positions: weightedPositions,
    byStrategy,
    byStrategyPct,
    totalNetWorth,
    totalNetWorthWithBackup,
    fireBalance,
  };
}

/**
 * Proyección FIRE (equivalente exacto a NPER(r/12, -pmt, -pv, fv) / 12 del Excel)
 * más serie anual de interés compuesto.
 */
export function calculateFireProjection({
  currentFireBalance,
  monthlyContribution,
  targetMonthlyExpenses,
  swr,
  expectedAnnualReturn,
  maxYears = 60,
}: FireProjectionInput): FireProjection {
  const safeSwr = swr > 0 ? swr : 0.04;
  const safeExpenses = Math.max(0, Number(targetMonthlyExpenses || 0));
  const fireNumber = (safeExpenses * 12) / safeSwr;
  const pv = Math.max(0, Number(currentFireBalance || 0));
  const pmt = Math.max(0, Number(monthlyContribution || 0));
  const rAnnual = Number.isFinite(expectedAnnualReturn) ? expectedAnnualReturn : 0;

  const progressPct = fireNumber > 0 ? Math.min((pv / fireNumber) * 100, 100) : 0;
  const remainingDistance = Math.max(0, fireNumber - pv);

  let yearsToFire: number | null = null;
  if (fireNumber <= 0 || pv >= fireNumber) {
    yearsToFire = 0;
  } else if (rAnnual <= 0) {
    yearsToFire = pmt > 0 ? (fireNumber - pv) / (pmt * 12) : null;
  } else {
    const rm = rAnnual / 12;
    const numerator = fireNumber * rm + pmt;
    const denominator = pv * rm + pmt;
    if (denominator > 0 && numerator > denominator) {
      const months = Math.log(numerator / denominator) / Math.log(1 + rm);
      yearsToFire = months / 12;
    }
  }

  const horizonYears = Math.max(
    1,
    Math.min(
      maxYears,
      yearsToFire !== null && Number.isFinite(yearsToFire)
        ? Math.ceil(yearsToFire) + 2
        : 30
    )
  );

  const yearlyProjection: FireProjectionPoint[] = [
    {
      year: 0,
      contributed: pv,
      growth: 0,
      totalBalance: pv,
    },
  ];

  let balance = pv;
  let totalContributed = pv;
  const rm = rAnnual / 12;

  for (let year = 1; year <= horizonYears; year++) {
    for (let month = 1; month <= 12; month++) {
      balance = balance * (1 + rm) + pmt;
      totalContributed += pmt;
    }
    yearlyProjection.push({
      year,
      contributed: totalContributed,
      growth: Math.max(0, balance - totalContributed),
      totalBalance: balance,
    });
  }

  return {
    fireNumber,
    progressPct,
    remainingDistance,
    yearsToFire,
    yearlyProjection,
  };
}

/**
 * Analítica de fricción por red y comparación contra benchmark (depósito a plazo fijo).
 */
export function calculateFrictionAnalytics(
  fundingTxs: FundingTransaction[],
  plannedContribution: number,
  benchmarkRate: number
): FrictionSummary {
  if (fundingTxs.length === 0) {
    return {
      totalSent: 0,
      totalFrictionUsd: 0,
      netInvested: 0,
      realEntryRate: 0,
      exceedsBenchmark: false,
      byNetwork: [],
      bestNetwork: null,
      worstNetwork: null,
      projectedFeeOnPlanned: 0,
      potentialSavingsVsWorst: 0,
    };
  }

  let totalSent = 0;
  let totalFrictionUsd = 0;
  let netInvested = 0;

  const grouped = new Map<
    string,
    { frictionPctSum: number; totalCostUsd: number; count: number }
  >();

  for (const tx of fundingTxs) {
    const start = Number(tx.starting_capital || 0);
    const calc = calculateFriction(
      start,
      Number(tx.broker_amount_received || 0),
      Number(tx.broker_commission || 0)
    );
    totalSent += start;
    totalFrictionUsd += calc.frictionCostUsd;
    netInvested += calc.netInvested;

    const netName = (tx.network_used || "Directo").trim() || "Directo";
    const current = grouped.get(netName) ?? {
      frictionPctSum: 0,
      totalCostUsd: 0,
      count: 0,
    };
    current.frictionPctSum += calc.frictionPercentage;
    current.totalCostUsd += calc.frictionCostUsd;
    current.count += 1;
    grouped.set(netName, current);
  }

  const realEntryRate = totalSent > 0 ? totalFrictionUsd / totalSent : 0;
  const exceedsBenchmark = realEntryRate > benchmarkRate;

  const byNetwork: NetworkFrictionSummary[] = Array.from(grouped.entries())
    .map(([network, stats]) => ({
      network,
      avgFrictionPct: stats.frictionPctSum / stats.count,
      totalCostUsd: stats.totalCostUsd,
      txCount: stats.count,
    }))
    .sort((a, b) => a.avgFrictionPct - b.avgFrictionPct);

  const bestNetwork = byNetwork[0] ?? null;
  const worstNetwork = byNetwork[byNetwork.length - 1] ?? null;
  const safePlanned = Math.max(0, Number(plannedContribution || 0));

  const projectedFeeOnPlanned = bestNetwork
    ? safePlanned * bestNetwork.avgFrictionPct
    : 0;
  const potentialSavingsVsWorst =
    bestNetwork && worstNetwork
      ? safePlanned * (worstNetwork.avgFrictionPct - bestNetwork.avgFrictionPct)
      : 0;

  return {
    totalSent,
    totalFrictionUsd,
    netInvested,
    realEntryRate,
    exceedsBenchmark,
    byNetwork,
    bestNetwork,
    worstNetwork,
    projectedFeeOnPlanned,
    potentialSavingsVsWorst,
  };
}

/**
 * Calcula los hitos clave en el camino a FIRE:
 * Escudo de Emergencia, Coast FIRE, Lean FIRE (75%), FIRE (100%) y Fat FIRE (150%).
 */
export function calculateFireMilestones({
  fireNumber,
  currentFireBalance,
  expectedAnnualReturn,
  emergencyFund,
  coastHorizonYears = 25,
}: {
  fireNumber: number;
  currentFireBalance: number;
  expectedAnnualReturn: number;
  emergencyFund: EmergencyFundSummary;
  coastHorizonYears?: number;
}): FireMilestone[] {
  const safeFire = Math.max(0, Number(fireNumber || 0));
  const safeBalance = Math.max(0, Number(currentFireBalance || 0));
  const safeReturn = Number.isFinite(expectedAnnualReturn) ? expectedAnnualReturn : 0;

  const coastTarget =
    safeReturn > 0
      ? safeFire / Math.pow(1 + safeReturn, coastHorizonYears)
      : safeFire;
  const leanTarget = safeFire * 0.75;
  const fatTarget = safeFire * 1.5;

  const buildTargetMilestone = (
    key: FireMilestone["key"],
    label: string,
    description: string,
    targetAmount: number
  ): FireMilestone => ({
    key,
    label,
    description,
    targetAmount,
    currentAmount: safeBalance,
    progressPct:
      targetAmount > 0 ? Math.min((safeBalance / targetAmount) * 100, 100) : 0,
    achieved: targetAmount > 0 && safeBalance >= targetAmount,
  });

  return [
    {
      key: "emergency",
      label: "Escudo de Emergencia",
      description: "Liquidez para cubrir tus meses objetivo de gastos.",
      targetAmount: emergencyFund.goal,
      currentAmount: emergencyFund.balance,
      progressPct: Math.min(Math.max(emergencyFund.progressPct * 100, 0), 100),
      achieved: emergencyFund.status === "shielded" && emergencyFund.goal > 0,
    },
    buildTargetMilestone(
      "coast",
      "Coast FIRE",
      `Capital hoy que crece hasta tu meta en ${coastHorizonYears} años sin más aportes.`,
      coastTarget
    ),
    buildTargetMilestone(
      "lean",
      "Lean FIRE",
      "75% de tu meta FIRE (independencia financiera austera).",
      leanTarget
    ),
    buildTargetMilestone(
      "fire",
      "FIRE",
      "100% de tu meta para cubrir tus gastos objetivo.",
      safeFire
    ),
    buildTargetMilestone(
      "fat",
      "Fat FIRE",
      "150% de tu meta FIRE con mayor margen y holgura.",
      fatTarget
    ),
  ];
}

/**
 * Analítica de dividendos (Efecto Bola de Nieve) y Yield on Cost real sobre activos de mercado.
 */
export function calculateDividendAnalytics(
  dividends: Dividend[],
  positions: AssetPosition[],
  referenceDateIso?: string
): DividendAnalytics {
  const totalDividends = dividends.reduce(
    (acc, d) => acc + Number(d.amount_received || 0),
    0
  );
  const totalFreeShares = dividends.reduce(
    (acc, d) => acc + Number(d.shares_purchased || 0),
    0
  );

  const investedCostBasis = positions
    .filter((p) => p.asset.is_active && p.asset.tracking_type === "market_asset")
    .reduce((acc, p) => acc + Number(p.totalCostBasis || 0), 0);

  const yieldOnCost = investedCostBasis > 0 ? totalDividends / investedCostBasis : 0;

  const refStr = referenceDateIso ?? new Date().toISOString().slice(0, 10);
  const refMs = Date.parse(`${refStr}T00:00:00Z`);
  const oneYearMs = 365 * 24 * 60 * 60 * 1000;

  const last12MonthsTotal = dividends.reduce((acc, d) => {
    const dtMs = Date.parse(`${d.date}T00:00:00Z`);
    if (
      Number.isFinite(dtMs) &&
      Number.isFinite(refMs) &&
      dtMs <= refMs &&
      refMs - dtMs <= oneYearMs
    ) {
      return acc + Number(d.amount_received || 0);
    }
    return acc;
  }, 0);

  const byMonth = new Map<string, number>();
  for (const d of dividends) {
    const month = (d.date || "").slice(0, 7);
    if (!month) continue;
    byMonth.set(month, (byMonth.get(month) ?? 0) + Number(d.amount_received || 0));
  }

  let running = 0;
  const monthlySeries: DividendMonthPoint[] = Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, amount]) => {
      running = Math.round((running + amount) * 100) / 100;
      return {
        month,
        amount: Math.round(amount * 100) / 100,
        cumulative: running,
      };
    });

  return {
    totalDividends,
    totalFreeShares,
    investedCostBasis,
    yieldOnCost,
    last12MonthsTotal,
    monthlySeries,
  };
}

/**
 * Compara lo ejecutado en el mes actual (YYYY-MM) vs lo planificado en tu plan de sueldo.
 */
export function calculateMonthlyExecution({
  fundingTransactions,
  accountMovements,
  assets,
  budget,
  emergencyFund,
  currentYearMonth,
}: {
  fundingTransactions: FundingTransaction[];
  accountMovements: AccountMovement[];
  assets: Asset[];
  budget: BudgetSummary;
  emergencyFund: EmergencyFundSummary;
  currentYearMonth: string;
}): MonthlyExecutionSummary {
  const assetStrategyMap = new Map(assets.map((a) => [a.id, a.strategy]));

  let executedLongTerm = 0;
  let executedAggressive = 0;
  let executedLiquidity = 0;

  for (const tx of fundingTransactions) {
    if (!tx.date || !tx.date.startsWith(currentYearMonth)) continue;
    const strat = assetStrategyMap.get(tx.asset_id);
    const amount = Number(tx.starting_capital || 0);
    if (strat === "aggressive") {
      executedAggressive += amount;
    } else if (strat === "long_term") {
      executedLongTerm += amount;
    }
  }

  for (const mov of accountMovements) {
    if (!mov.date || !mov.date.startsWith(currentYearMonth)) continue;
    if (mov.movement_type !== "deposit") continue;
    const strat = assetStrategyMap.get(mov.asset_id);
    if (strat === "liquidity") {
      executedLiquidity += Number(mov.amount || 0);
    }
  }

  const buildProgress = (
    bucket: AllocationBucket,
    planned: number,
    executed: number
  ): MonthlyBucketProgress => {
    const safePlanned = Math.max(0, Number(planned || 0));
    const safeExecuted = Math.max(0, Number(executed || 0));
    const remaining = Math.max(0, safePlanned - safeExecuted);
    const progressPct =
      safePlanned > 0
        ? Math.min((safeExecuted / safePlanned) * 100, 100)
        : safeExecuted > 0
        ? 100
        : 0;
    const completed = safePlanned > 0 ? safeExecuted >= safePlanned - 0.01 : true;

    return {
      bucket,
      planned: safePlanned,
      executed: safeExecuted,
      remaining,
      progressPct,
      completed,
    };
  };

  const buckets: Record<AllocationBucket, MonthlyBucketProgress> = {
    long_term: buildProgress("long_term", budget.longTermMonthly, executedLongTerm),
    liquidity: buildProgress("liquidity", budget.liquidityMonthly, executedLiquidity),
    aggressive: buildProgress("aggressive", budget.aggressiveMonthly, executedAggressive),
  };

  const totalPlanned =
    buckets.long_term.planned +
    buckets.liquidity.planned +
    buckets.aggressive.planned;
  const totalExecuted =
    buckets.long_term.executed +
    buckets.liquidity.executed +
    buckets.aggressive.executed;
  const totalRemaining =
    buckets.long_term.remaining +
    buckets.liquidity.remaining +
    buckets.aggressive.remaining;

  const emergencyPriorityWarning =
    emergencyFund.status === "critical" && emergencyFund.goal > 0;

  return {
    yearMonth: currentYearMonth,
    buckets,
    totalPlanned,
    totalExecuted,
    totalRemaining,
    emergencyPriorityWarning,
  };
}

/**
 * Calcula cuánto capital FIRE extra exige un gasto mensual y cuántos años/meses
 * retrasa la meta si ese dinero no se invierte hoy.
 */
export function calculateExpenseFireCost({
  monthlyAmount,
  swr,
  currentFireBalance,
  baseMonthlyContribution,
  targetMonthlyExpenses,
  expectedAnnualReturn,
}: {
  monthlyAmount: number;
  swr: number;
  currentFireBalance: number;
  baseMonthlyContribution: number;
  targetMonthlyExpenses: number;
  expectedAnnualReturn: number;
}): ExpenseFireImpact {
  const safeMonthly = Math.max(0, Number(monthlyAmount || 0));
  const safeSwr = Number.isFinite(swr) && swr > 0 ? swr : 0.04;
  const extraFireCapitalNeeded = (safeMonthly * 12) / safeSwr;

  if (safeMonthly <= 0) {
    return {
      monthlyAmount: 0,
      extraFireCapitalNeeded: 0,
      yearsDelayed: 0,
      monthsDelayed: 0,
    };
  }

  const baseProj = calculateFireProjection({
    currentFireBalance,
    monthlyContribution: baseMonthlyContribution,
    targetMonthlyExpenses,
    swr: safeSwr,
    expectedAnnualReturn,
  });

  const cutProj = calculateFireProjection({
    currentFireBalance,
    monthlyContribution: Math.max(0, baseMonthlyContribution) + safeMonthly,
    targetMonthlyExpenses,
    swr: safeSwr,
    expectedAnnualReturn,
  });

  const yearsDelayed =
    baseProj.yearsToFire !== null && cutProj.yearsToFire !== null
      ? Math.max(0, baseProj.yearsToFire - cutProj.yearsToFire)
      : null;

  const monthsDelayed =
    yearsDelayed !== null ? Math.round(yearsDelayed * 12) : null;

  return {
    monthlyAmount: safeMonthly,
    extraFireCapitalNeeded,
    yearsDelayed,
    monthsDelayed,
  };
}

/**
 * Calcula cómo repartir un nuevo aporte mensual entre Largo Plazo, Liquidez y Agresivo
 * para acercar el portafolio a sus pesos objetivo sin vender activos.
 */
export function calculateContributionRebalance({
  currentByStrategy,
  targetsPct,
  newContributionUsd,
}: {
  currentByStrategy: Record<AllocationBucket, number>;
  targetsPct: Record<AllocationBucket, number>;
  newContributionUsd: number;
}): PortfolioRebalancePlan {
  const bucketKeys: AllocationBucket[] = ["long_term", "liquidity", "aggressive"];
  const safeContribution = Math.max(0, Number(newContributionUsd || 0));

  const currentTotalUsd = bucketKeys.reduce(
    (acc, key) => acc + Math.max(0, Number(currentByStrategy[key] || 0)),
    0
  );
  const futureTotalUsd = currentTotalUsd + safeContribution;

  const rawTargetsSum = bucketKeys.reduce(
    (acc, key) => acc + Math.max(0, Number(targetsPct[key] || 0)),
    0
  );
  const normFactor = rawTargetsSum > 0 ? 100 / rawTargetsSum : 0;

  const normalizedTargets: Record<AllocationBucket, number> = {
    long_term:
      rawTargetsSum > 0 ? Math.max(0, Number(targetsPct.long_term || 0)) * normFactor : 70,
    liquidity:
      rawTargetsSum > 0 ? Math.max(0, Number(targetsPct.liquidity || 0)) * normFactor : 20,
    aggressive:
      rawTargetsSum > 0 ? Math.max(0, Number(targetsPct.aggressive || 0)) * normFactor : 10,
  };

  const deficits: Record<AllocationBucket, number> = {
    long_term: 0,
    liquidity: 0,
    aggressive: 0,
  };

  let totalDeficit = 0;
  for (const key of bucketKeys) {
    const currentUsd = Math.max(0, Number(currentByStrategy[key] || 0));
    const targetUsd = futureTotalUsd * (normalizedTargets[key] / 100);
    const deficit = Math.max(0, targetUsd - currentUsd);
    deficits[key] = deficit;
    totalDeficit += deficit;
  }

  const recommended: Record<AllocationBucket, number> = {
    long_term: 0,
    liquidity: 0,
    aggressive: 0,
  };

  if (safeContribution > 0) {
    if (totalDeficit <= 0.0001) {
      for (const key of bucketKeys) {
        recommended[key] = safeContribution * (normalizedTargets[key] / 100);
      }
    } else if (safeContribution <= totalDeficit) {
      for (const key of bucketKeys) {
        recommended[key] = safeContribution * (deficits[key] / totalDeficit);
      }
    } else {
      const surplus = safeContribution - totalDeficit;
      for (const key of bucketKeys) {
        recommended[key] =
          deficits[key] + surplus * (normalizedTargets[key] / 100);
      }
    }
  }

  const buildBucket = (key: AllocationBucket): RebalanceBucketPlan => {
    const currentUsd = Math.max(0, Number(currentByStrategy[key] || 0));
    const currentPct = currentTotalUsd > 0 ? (currentUsd / currentTotalUsd) * 100 : 0;
    const targetPct = normalizedTargets[key];
    const driftPct = currentPct - targetPct;
    const recommendedUsd = recommended[key];
    const afterUsd = currentUsd + recommendedUsd;
    const afterPct = futureTotalUsd > 0 ? (afterUsd / futureTotalUsd) * 100 : 0;

    let status: RebalanceBucketPlan["status"] = "on_target";
    if (currentTotalUsd > 0 && Math.abs(driftPct) > 2) {
      status = driftPct < 0 ? "underweight" : "overweight";
    }

    return {
      bucket: key,
      currentUsd,
      currentPct,
      targetPct,
      driftPct,
      recommendedUsd,
      afterUsd,
      afterPct,
      status,
    };
  };

  return {
    newContributionUsd: safeContribution,
    currentTotalUsd,
    futureTotalUsd,
    buckets: {
      long_term: buildBucket("long_term"),
      liquidity: buildBucket("liquidity"),
      aggressive: buildBucket("aggressive"),
    },
  };
}
