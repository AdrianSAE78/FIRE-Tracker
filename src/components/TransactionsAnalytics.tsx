"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPct, formatShares, formatUsd } from "@/lib/format";
import type { DividendAnalytics, FrictionSummary } from "@/types/database";

interface TransactionsAnalyticsProps {
  frictionSummary: FrictionSummary;
  dividendAnalytics: DividendAnalytics;
  plannedContribution: number;
  benchmarkRate: number;
}

export function TransactionsAnalytics({
  frictionSummary,
  dividendAnalytics,
  plannedContribution,
  benchmarkRate,
}: TransactionsAnalyticsProps) {
  const networkChartData = frictionSummary.byNetwork.map((n) => ({
    network: n.network,
    frictionPct: Math.round(n.avgFrictionPct * 10000) / 100,
    totalCostUsd: n.totalCostUsd,
    txCount: n.txCount,
  }));

  const benchmarkPct = Math.round(benchmarkRate * 10000) / 100;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Optimizador de Fricción v2 */}
      <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-white">Optimizador de Fricción</h2>
          <p className="text-xs text-gray-400">
            Comparativa histórica por red frente a tu benchmark de depósito a plazo fijo (
            {benchmarkPct.toFixed(2)}%).
          </p>
        </div>

        {frictionSummary.bestNetwork ? (
          <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">
                Ruta recomendada para {formatUsd(plannedContribution, 0)}
              </p>
              <p className="text-lg font-bold text-white mt-0.5">
                {frictionSummary.bestNetwork.network}
              </p>
              <p className="text-[11px] text-gray-300">
                Costo proyectado:{" "}
                <strong className="text-sky-300">
                  {formatUsd(frictionSummary.projectedFeeOnPlanned, 2)}
                </strong>{" "}
                ({formatPct(frictionSummary.bestNetwork.avgFrictionPct, 2)})
              </p>
            </div>
            {frictionSummary.potentialSavingsVsWorst > 0 ? (
              <div className="text-left sm:text-right">
                <p className="text-[11px] text-gray-400">Ahorro vs peor red</p>
                <p className="text-base font-bold text-emerald-400">
                  +{formatUsd(frictionSummary.potentialSavingsVsWorst, 2)}
                </p>
                <p className="text-[10px] text-gray-400">
                  vs {frictionSummary.worstNetwork?.network} (
                  {formatPct(frictionSummary.worstNetwork?.avgFrictionPct ?? 0, 2)})
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        {networkChartData.length === 0 ? (
          <div className="h-52 flex items-center justify-center rounded-xl bg-[#0b0f14] border border-[#232a36] text-xs text-gray-500">
            Registra fondeos en la pestaña Flujo y Fricción para comparar redes.
          </div>
        ) : (
          <>
            <div className="h-52 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={networkChartData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#232a36" />
                  <XAxis dataKey="network" stroke="#9ca3af" tick={{ fontSize: 11 }} />
                  <YAxis
                    stroke="#9ca3af"
                    tick={{ fontSize: 11 }}
                    width={44}
                    tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0b0f14",
                      borderColor: "#232a36",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#f3f4f6",
                    }}
                    formatter={(value) => `${Number(value).toFixed(2)}%`}
                  />
                  <ReferenceLine
                    y={benchmarkPct}
                    stroke="#F59E0B"
                    strokeDasharray="4 4"
                    label={{
                      value: "Plazo Fijo",
                      position: "insideTopRight",
                      fill: "#F59E0B",
                      fontSize: 10,
                    }}
                  />
                  <Bar
                    dataKey="frictionPct"
                    name="Fricción media %"
                    fill="#38BDF8"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="divide-y divide-[#232a36] text-xs">
              {frictionSummary.byNetwork.map((net) => (
                <div key={net.network} className="py-2 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-white">{net.network}</span>
                    <span className="text-gray-400 ml-2">({net.txCount} txns)</span>
                  </div>
                  <div className="text-right">
                    <span className="font-semibold text-rose-300">
                      {formatPct(net.avgFrictionPct, 2)}
                    </span>
                    <span className="text-gray-500 ml-2">
                      ({formatUsd(net.totalCostUsd, 2)})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Efecto Bola de Nieve (Dividendos v2) */}
      <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-white">
            Efecto Bola de Nieve (Dividendos)
          </h2>
          <p className="text-xs text-gray-400">
            Yield on Cost real sobre tu costo base neto invertido y evolución acumulada.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3">
            <p className="text-[11px] text-gray-400">Yield on Cost Real</p>
            <p className="text-base font-bold text-emerald-400 mt-0.5">
              {formatPct(dividendAnalytics.yieldOnCost, 2)}
            </p>
          </div>
          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3">
            <p className="text-[11px] text-gray-400">Últimos 12m</p>
            <p className="text-base font-bold text-white mt-0.5">
              {formatUsd(dividendAnalytics.last12MonthsTotal, 2)}
            </p>
          </div>
          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3">
            <p className="text-[11px] text-gray-400">Acciones DRIP</p>
            <p className="text-base font-bold text-sky-400 mt-0.5">
              {formatShares(dividendAnalytics.totalFreeShares)}
            </p>
          </div>
        </div>

        {dividendAnalytics.monthlySeries.length === 0 ? (
          <div className="h-56 flex items-center justify-center rounded-xl bg-[#0b0f14] border border-[#232a36] text-xs text-gray-500">
            Registra tu primer dividendo para ver crecer la bola de nieve acumulada.
          </div>
        ) : (
          <div className="h-56 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={dividendAnalytics.monthlySeries}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="gradDivCum" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.65} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#232a36" />
                <XAxis dataKey="month" stroke="#9ca3af" tick={{ fontSize: 11 }} />
                <YAxis
                  stroke="#9ca3af"
                  tick={{ fontSize: 11 }}
                  width={44}
                  tickFormatter={(v) => `$${Number(v).toFixed(1)}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0b0f14",
                    borderColor: "#232a36",
                    borderRadius: "12px",
                    fontSize: "12px",
                    color: "#f3f4f6",
                  }}
                  formatter={(value) => formatUsd(Number(value), 2)}
                />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  name="Acumulado"
                  stroke="#10B981"
                  fill="url(#gradDivCum)"
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  name="Pago del mes"
                  stroke="#38BDF8"
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
