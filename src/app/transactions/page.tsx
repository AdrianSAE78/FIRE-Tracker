import { AppShell } from "@/components/AppShell";
import { TransactionsAnalytics } from "@/components/TransactionsAnalytics";
import { TransactionsManager } from "@/components/TransactionsManager";
import { getDashboardData } from "@/lib/data";
import { formatPct, formatUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TransactionsPage() {
  const data = await getDashboardData();
  const {
    assets,
    fundingTransactions,
    accountMovements,
    dividends,
    frictionSummary,
    dividendAnalytics,
    budget,
    settings,
  } = data;

  const plannedContribution = settings.include_aggressive_in_fire
    ? budget.longTermMonthly + budget.aggressiveMonthly
    : budget.longTermMonthly;

  const totalDividends = dividends.reduce(
    (acc, d) => acc + Number(d.amount_received || 0),
    0
  );

  return (
    <AppShell configured={data.configured} userEmail={data.userEmail}>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Movimientos, Fricción y Dividendos
        </h1>
        <p className="text-sm text-gray-400">
          Registro completo con todos los campos de tu Excel, comparativa de redes y bola de nieve.
        </p>
      </div>

      {/* KPIs de Fricción y Dividendos */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4">
          <p className="text-xs text-gray-400">Total Enviado</p>
          <p className="text-xl font-bold text-white mt-1">
            {formatUsd(frictionSummary.totalSent)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4">
          <p className="text-xs text-gray-400">Perdido en Fricción</p>
          <p className="text-xl font-bold text-rose-400 mt-1">
            {formatUsd(frictionSummary.totalFrictionUsd)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4">
          <p className="text-xs text-gray-400">Tasa Real de Entrada</p>
          <p
            className={`text-xl font-bold mt-1 ${
              frictionSummary.exceedsBenchmark ? "text-rose-400" : "text-emerald-400"
            }`}
          >
            {formatPct(frictionSummary.realEntryRate, 2)}
          </p>
          <p className="text-[11px] text-gray-500">
            Benchmark: {formatPct(settings.friction_benchmark_rate, 2)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4">
          <p className="text-xs text-gray-400">Mejor Red / Dividendos</p>
          <p className="text-xl font-bold text-sky-400 mt-1">
            {frictionSummary.bestNetwork?.network ?? "—"}
          </p>
          <p className="text-[11px] text-gray-500">
            Dividendos: {formatUsd(totalDividends, 2)}
          </p>
        </div>
      </section>

      {frictionSummary.exceedsBenchmark ? (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 text-xs text-rose-200">
          Alerta: tu tasa real de entrada ({formatPct(frictionSummary.realEntryRate, 2)}) supera tu
          benchmark de depósito a plazo fijo ({formatPct(settings.friction_benchmark_rate, 2)}).
        </div>
      ) : null}

      <TransactionsAnalytics
        frictionSummary={frictionSummary}
        dividendAnalytics={dividendAnalytics}
        plannedContribution={plannedContribution}
        benchmarkRate={settings.friction_benchmark_rate}
      />

      <TransactionsManager
        assets={assets}
        fundingTransactions={fundingTransactions}
        accountMovements={accountMovements}
        dividends={dividends}
        frictionBenchmarkRate={settings.friction_benchmark_rate}
        disabled={!data.configured || !data.userId}
      />
    </AppShell>
  );
}
