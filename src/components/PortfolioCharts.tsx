"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPct, formatUsd, STRATEGY_COLORS, STRATEGY_LABELS } from "@/lib/format";
import type { AssetPosition, AssetStrategy, PortfolioSummary } from "@/types/database";

interface PortfolioChartsProps {
  portfolio: PortfolioSummary;
  positions: AssetPosition[];
}

const ALLOCATION_STRATEGIES: AssetStrategy[] = [
  "long_term",
  "aggressive",
  "liquidity",
];

export function PortfolioCharts({ portfolio, positions }: PortfolioChartsProps) {
  const pieData = ALLOCATION_STRATEGIES.map((strategy) => ({
    key: strategy,
    name: STRATEGY_LABELS[strategy],
    value: Math.round(portfolio.byStrategy[strategy] * 100) / 100,
    pct: portfolio.byStrategyPct[strategy],
    color: STRATEGY_COLORS[strategy],
  })).filter((item) => item.value > 0);

  const barData = positions
    .filter(
      (p) =>
        p.asset.tracking_type === "market_asset" &&
        (p.totalCostBasis > 0 || p.marketValue > 0)
    )
    .map((p) => ({
      name: p.asset.ticker || p.asset.name,
      costoBase: Math.round(p.totalCostBasis * 100) / 100,
      valorMercado: Math.round(p.marketValue * 100) / 100,
    }));

  const highAggressiveExposure = portfolio.byStrategyPct.aggressive > 0.2;

  return (
    <section className="space-y-4">
      {highAggressiveExposure ? (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-200">
          Aviso de exposición: tus inversiones agresivas representan{" "}
          <strong>{formatPct(portfolio.byStrategyPct.aggressive, 1)}</strong> de tu patrimonio
          neto.
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Donut de Asignación */}
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Asignación del Patrimonio</h2>
            <p className="text-xs text-gray-400">
              Distribución actual entre largo plazo, liquidez e inversiones agresivas.
            </p>
          </div>

          {pieData.length === 0 ? (
            <div className="h-56 flex items-center justify-center rounded-xl bg-[#0b0f14] border border-[#232a36] text-xs text-gray-500">
              Registra tus primeros activos para visualizar la distribución.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
              <div className="h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={3}
                      stroke="#0b0f14"
                      strokeWidth={2}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Pie>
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
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5">
                {pieData.map((entry) => (
                  <div
                    key={entry.key}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="text-gray-300">{entry.name}</span>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-white">{formatUsd(entry.value, 0)}</p>
                      <p className="text-[11px] text-gray-400">{formatPct(entry.pct, 1)}</p>
                    </div>
                  </div>
                ))}

                {portfolio.byStrategy.backup > 0 ? (
                  <p className="pt-2 border-t border-[#232a36] text-[11px] text-gray-500">
                    Respaldo Base (No FIRE): {formatUsd(portfolio.byStrategy.backup, 2)}
                  </p>
                ) : null}
              </div>
            </div>
          )}
        </div>

        {/* Barras Costo Base vs Valor Mercado */}
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              Costo Base vs. Valor de Mercado
            </h2>
            <p className="text-xs text-gray-400">
              Comparativa de capital invertido neto frente al valor actual por activo bursátil.
            </p>
          </div>

          {barData.length === 0 ? (
            <div className="h-56 flex items-center justify-center rounded-xl bg-[#0b0f14] border border-[#232a36] text-xs text-gray-500">
              Aún no hay activos de mercado con compras registradas.
            </div>
          ) : (
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={barData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#232a36" />
                  <XAxis dataKey="name" stroke="#9ca3af" tick={{ fontSize: 11 }} />
                  <YAxis
                    stroke="#9ca3af"
                    tick={{ fontSize: 11 }}
                    width={52}
                    tickFormatter={(v) => `$${Math.round(Number(v))}`}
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
                  <Bar
                    dataKey="costoBase"
                    name="Costo Base"
                    fill="#64748B"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="valorMercado"
                    name="Valor Mercado"
                    fill="#10B981"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
