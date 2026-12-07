import Link from "next/link";
import { AggressiveFireToggle } from "@/components/AggressiveFireToggle";
import { AppShell } from "@/components/AppShell";
import { FireSimulator } from "@/components/FireSimulator";
import { MonthlyExecutionCard } from "@/components/MonthlyExecutionCard";
import { getDashboardData } from "@/lib/data";
import { formatPct, formatUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getDashboardData();
  const {
    settings,
    portfolio,
    fireProjection,
    budget,
    emergencyFund,
    milestones,
    monthlyExecution,
    frictionSummary,
  } = data;
  const baseYear = new Date().getFullYear();

  const monthlyFireContribution = settings.include_aggressive_in_fire
    ? budget.longTermMonthly + budget.aggressiveMonthly
    : budget.longTermMonthly;

  const yearsText =
    fireProjection.yearsToFire !== null
      ? `${fireProjection.yearsToFire.toFixed(1)} años`
      : "Sin aporte suficiente";

  return (
    <AppShell configured={data.configured} userEmail={data.userEmail}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Camino a FIRE</h1>
          <p className="text-sm text-gray-400">
            Resumen de independencia financiera, tasa de ahorro y proyección compuesta.
          </p>
        </div>

        <AggressiveFireToggle
          initialEnabled={settings.include_aggressive_in_fire}
          disabled={!data.configured || !data.userId}
        />
      </div>

      {/* KPIs Principales */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4 space-y-1">
          <p className="text-xs text-gray-400">Meta FIRE</p>
          <p className="text-xl sm:text-2xl font-bold text-white">
            {formatUsd(fireProjection.fireNumber, 0)}
          </p>
          <p className="text-[11px] text-gray-500">
            SWR {formatPct(settings.safe_withdrawal_rate, 1)} • Gasto{" "}
            {formatUsd(settings.target_fire_monthly_expenses, 0)}/mes
          </p>
        </div>

        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4 space-y-1">
          <p className="text-xs text-gray-400">Saldo Actual (FIRE)</p>
          <p className="text-xl sm:text-2xl font-bold text-emerald-400">
            {formatUsd(portfolio.fireBalance, 2)}
          </p>
          <p className="text-[11px] text-gray-500">
            Patrimonio neto: {formatUsd(portfolio.totalNetWorth, 2)}
          </p>
        </div>

        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4 space-y-1">
          <p className="text-xs text-gray-400">Tiempo Estimado</p>
          <p className="text-xl sm:text-2xl font-bold text-sky-400">{yearsText}</p>
          <p className="text-[11px] text-gray-500">
            Retorno {formatPct(settings.expected_annual_return, 1)} anual
          </p>
        </div>

        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4 space-y-1">
          <p className="text-xs text-gray-400">Savings Rate Real</p>
          <p className="text-xl sm:text-2xl font-bold text-white">
            {formatPct(budget.realSavingsRate, 1)}
          </p>
          <p className="text-[11px] text-gray-500">
            Aporte FIRE: {formatUsd(monthlyFireContribution, 0)}/mes
          </p>
        </div>
      </section>

      {/* Barra de progreso FIRE */}
      <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-3">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm font-semibold text-white">Progreso hacia FIRE</p>
            <p className="text-xs text-gray-400">
              Faltan {formatUsd(fireProjection.remainingDistance, 2)} para completar tu meta
            </p>
          </div>
          <span className="text-lg font-bold text-sky-400">
            {fireProjection.progressPct.toFixed(2)}%
          </span>
        </div>

        <div className="h-3 w-full rounded-full bg-[#0b0f14] overflow-hidden border border-[#232a36]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all"
            style={{ width: `${Math.min(Math.max(fireProjection.progressPct, 1), 100)}%` }}
          />
        </div>
      </section>

      {/* Escudo de Emergencia compacto */}
      <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-white">
            Escudo de Emergencia: {formatUsd(emergencyFund.balance)} (
            {emergencyFund.monthsCovered.toFixed(1)} meses / {emergencyFund.daysCovered} días)
          </p>
          <p className="text-[11px] text-gray-400">
            Meta ({settings.emergency_fund_target_months} meses):{" "}
            {emergencyFund.goal > 0
              ? formatUsd(emergencyFund.goal)
              : "Registra gastos recurrentes para calcularla"}
          </p>
        </div>
        <Link href="/budget" className="text-xs font-medium text-sky-400 hover:underline">
          Gestionar Sueldo y Gastos →
        </Link>
      </section>

      <MonthlyExecutionCard
        execution={monthlyExecution}
        bestNetwork={frictionSummary.bestNetwork}
      />

      <FireSimulator
        currentFireBalance={portfolio.fireBalance}
        baseMonthlyContribution={monthlyFireContribution}
        baseTargetMonthlyExpenses={settings.target_fire_monthly_expenses}
        baseAnnualReturn={settings.expected_annual_return}
        swr={settings.safe_withdrawal_rate}
        baseYear={baseYear}
        milestones={milestones}
      />
    </AppShell>
  );
}
