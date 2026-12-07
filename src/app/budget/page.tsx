import { AppShell } from "@/components/AppShell";
import { BudgetManager } from "@/components/BudgetManager";
import { IncomeBoostSimulator } from "@/components/IncomeBoostSimulator";
import { getDashboardData } from "@/lib/data";
import { formatPct, formatUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BudgetPage() {
  const data = await getDashboardData();
  const { budget, emergencyFund, recurringExpenses, allocations, settings, portfolio } = data;
  const baseYear = new Date().getFullYear();
  const baseFireContribution = settings.include_aggressive_in_fire
    ? budget.longTermMonthly + budget.aggressiveMonthly
    : budget.longTermMonthly;

  const statusStyles = {
    critical: {
      badge: "bg-rose-500/15 text-rose-300 border-rose-500/30",
      label: "Vulnerabilidad Alta (< 3 meses)",
      bar: "from-rose-500 to-amber-500",
    },
    building: {
      badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      label: "Colchón en Construcción",
      bar: "from-amber-400 to-sky-400",
    },
    shielded: {
      badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
      label: "Blindaje Completo",
      bar: "from-sky-400 to-emerald-400",
    },
  }[emergencyFund.status];

  return (
    <AppShell configured={data.configured} userEmail={data.userEmail}>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Sueldo, Gastos y Emergencia
        </h1>
        <p className="text-sm text-gray-400">
          Distribución mensual de tu ingreso neto, gastos recurrentes y cobertura de liquidez.
        </p>
      </div>

      {/* KPIs resumen */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4">
          <p className="text-xs text-gray-400">Sueldo Neto</p>
          <p className="text-xl font-bold text-white mt-1">{formatUsd(budget.netIncome)}</p>
        </div>
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4">
          <p className="text-xs text-gray-400">Gastos Recurrentes</p>
          <p className="text-xl font-bold text-rose-300 mt-1">
            {formatUsd(budget.totalMonthlyExpenses)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4">
          <p className="text-xs text-gray-400">Largo Plazo</p>
          <p className="text-xl font-bold text-emerald-400 mt-1">
            {formatUsd(budget.longTermMonthly)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4">
          <p className="text-xs text-gray-400">Ahorro + Agresivo</p>
          <p className="text-xl font-bold text-sky-400 mt-1">
            {formatUsd(budget.liquidityMonthly + budget.aggressiveMonthly)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4 col-span-2 lg:col-span-1">
          <p className="text-xs text-gray-400">Disponible Libre</p>
          <p
            className={`text-xl font-bold mt-1 ${
              budget.isOverAllocated ? "text-rose-400" : "text-gray-100"
            }`}
          >
            {formatUsd(budget.unallocated)}
          </p>
        </div>
      </section>

      {/* Termómetro de Fondo de Emergencia */}
      <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">
              Termómetro de Fondo de Emergencia
            </h2>
            <p className="text-xs text-gray-400">
              Conectado a cuentas marcadas como emergencia • Meta:{" "}
              {settings.emergency_fund_target_months} meses
            </p>
          </div>
          <span
            className={`self-start px-3 py-1 rounded-full text-xs font-semibold border ${statusStyles.badge}`}
          >
            {statusStyles.label}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3">
            <p className="text-[11px] text-gray-400">Liquidez Actual</p>
            <p className="text-lg font-bold text-white">{formatUsd(emergencyFund.balance)}</p>
          </div>
          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3">
            <p className="text-[11px] text-gray-400">Cobertura</p>
            <p className="text-lg font-bold text-sky-400">
              {emergencyFund.monthsCovered.toFixed(1)} meses
            </p>
          </div>
          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3">
            <p className="text-[11px] text-gray-400">Meta Ideal</p>
            <p className="text-lg font-bold text-emerald-400">
              {emergencyFund.goal > 0 ? formatUsd(emergencyFund.goal) : "Sin gastos"}
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-gray-400">
            <span>Nivel de blindaje</span>
            <span>{formatPct(emergencyFund.progressPct, 1)}</span>
          </div>
          <div className="h-3 w-full rounded-full bg-[#0b0f14] border border-[#232a36] overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${statusStyles.bar}`}
              style={{ width: `${Math.min(emergencyFund.progressPct * 100, 100)}%` }}
            />
          </div>
        </div>
      </section>

      <BudgetManager
        initialNetIncome={settings.net_monthly_income}
        initialAllocations={allocations}
        initialExpenses={recurringExpenses}
        includeAggressiveInFire={settings.include_aggressive_in_fire}
        swr={settings.safe_withdrawal_rate}
        currentFireBalance={portfolio.fireBalance}
        targetFireMonthlyExpenses={settings.target_fire_monthly_expenses}
        expectedAnnualReturn={settings.expected_annual_return}
        disabled={!data.configured || !data.userId}
      />

      <IncomeBoostSimulator
        currentNetIncome={settings.net_monthly_income}
        currentMonthlyExpenses={budget.totalMonthlyExpenses}
        baseFireContribution={baseFireContribution}
        currentFireBalance={portfolio.fireBalance}
        targetFireMonthlyExpenses={settings.target_fire_monthly_expenses}
        expectedAnnualReturn={settings.expected_annual_return}
        swr={settings.safe_withdrawal_rate}
        baseYear={baseYear}
      />
    </AppShell>
  );
}
