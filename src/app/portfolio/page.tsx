import { AppShell } from "@/components/AppShell";
import { PortfolioCharts } from "@/components/PortfolioCharts";
import { PortfolioManager } from "@/components/PortfolioManager";
import { PortfolioRebalancer } from "@/components/PortfolioRebalancer";
import { RefreshPricesButton } from "@/components/RefreshPricesButton";
import { getDashboardData } from "@/lib/data";
import { formatPct, formatUsd, STRATEGY_LABELS } from "@/lib/format";
import type { AssetStrategy } from "@/types/database";

export const dynamic = "force-dynamic";

const STRATEGIES: AssetStrategy[] = ["long_term", "aggressive", "liquidity", "backup"];

export default async function PortfolioPage() {
  const data = await getDashboardData();
  const { portfolio, positions, assets, settings, budget, emergencyFund } = data;

  return (
    <AppShell configured={data.configured} userEmail={data.userEmail}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Patrimonio y Asignación
          </h1>
          <p className="text-sm text-gray-400">
            Activos multi-estrategia, precio promedio ponderado real y respaldo base separado.
          </p>
        </div>
        <RefreshPricesButton
          disabled={!data.configured || !data.userId}
          lastUpdatedAt={data.lastPriceUpdate}
        />
      </div>

      {/* Totales por estrategia */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {STRATEGIES.map((strategy) => (
          <div
            key={strategy}
            className="rounded-2xl bg-[#141922] border border-[#232a36] p-4 space-y-1"
          >
            <p className="text-xs text-gray-400">{STRATEGY_LABELS[strategy]}</p>
            <p className="text-xl font-bold text-white">
              {formatUsd(portfolio.byStrategy[strategy], 2)}
            </p>
            <p className="text-[11px] text-gray-500">
              {strategy === "backup"
                ? "Excluido del cálculo FIRE"
                : `${formatPct(portfolio.byStrategyPct[strategy], 1)} del patrimonio`}
            </p>
          </div>
        ))}
      </section>

      <PortfolioCharts portfolio={portfolio} positions={positions} />

      <PortfolioRebalancer
        portfolio={portfolio}
        initialTargets={{
          long_term: settings.target_long_term_pct,
          liquidity: settings.target_liquidity_pct,
          aggressive: settings.target_aggressive_pct,
        }}
        defaultNewContribution={budget.totalPlannedSavings}
        emergencyStatus={emergencyFund.status}
        disabled={!data.configured || !data.userId}
      />

      <PortfolioManager
        positions={positions}
        allAssets={assets}
        totalNetWorth={portfolio.totalNetWorth}
        disabled={!data.configured || !data.userId}
      />
    </AppShell>
  );
}
