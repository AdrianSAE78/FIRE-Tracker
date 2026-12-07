"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, SlidersHorizontal } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { calculateFireProjection } from "@/lib/finance";
import { formatUsd } from "@/lib/format";
import type { FireMilestone } from "@/types/database";

interface FireSimulatorProps {
  currentFireBalance: number;
  baseMonthlyContribution: number;
  baseTargetMonthlyExpenses: number;
  baseAnnualReturn: number;
  swr: number;
  baseYear: number;
  milestones: FireMilestone[];
}

export function FireSimulator({
  currentFireBalance,
  baseMonthlyContribution,
  baseTargetMonthlyExpenses,
  baseAnnualReturn,
  swr,
  baseYear,
  milestones,
}: FireSimulatorProps) {
  const baseReturnPct = Math.round(baseAnnualReturn * 1000) / 10;

  const [monthlyContribution, setMonthlyContribution] = useState(
    Math.round(baseMonthlyContribution)
  );
  const [annualReturnPct, setAnnualReturnPct] = useState(baseReturnPct);
  const [targetMonthlyExpenses, setTargetMonthlyExpenses] = useState(
    Math.round(baseTargetMonthlyExpenses)
  );

  const maxContribution = Math.max(
    3000,
    Math.ceil((baseMonthlyContribution * 4) / 50) * 50
  );
  const maxExpenses = Math.max(
    5000,
    Math.ceil((baseTargetMonthlyExpenses * 2) / 100) * 100
  );

  const isModified =
    monthlyContribution !== Math.round(baseMonthlyContribution) ||
    annualReturnPct !== baseReturnPct ||
    targetMonthlyExpenses !== Math.round(baseTargetMonthlyExpenses);

  function handleReset() {
    setMonthlyContribution(Math.round(baseMonthlyContribution));
    setAnnualReturnPct(baseReturnPct);
    setTargetMonthlyExpenses(Math.round(baseTargetMonthlyExpenses));
  }

  const baseProjection = useMemo(
    () =>
      calculateFireProjection({
        currentFireBalance,
        monthlyContribution: baseMonthlyContribution,
        targetMonthlyExpenses: baseTargetMonthlyExpenses,
        swr,
        expectedAnnualReturn: baseAnnualReturn,
      }),
    [
      currentFireBalance,
      baseMonthlyContribution,
      baseTargetMonthlyExpenses,
      swr,
      baseAnnualReturn,
    ]
  );

  const simProjection = useMemo(
    () =>
      calculateFireProjection({
        currentFireBalance,
        monthlyContribution,
        targetMonthlyExpenses,
        swr,
        expectedAnnualReturn: annualReturnPct / 100,
      }),
    [
      currentFireBalance,
      monthlyContribution,
      targetMonthlyExpenses,
      swr,
      annualReturnPct,
    ]
  );

  const chartData = useMemo(
    () =>
      simProjection.yearlyProjection.map((p) => ({
        yearLabel: String(baseYear + p.year),
        yearOffset: p.year,
        contributed: Math.round(p.contributed),
        growth: Math.round(p.growth),
        totalBalance: Math.round(p.totalBalance),
      })),
    [simProjection.yearlyProjection, baseYear]
  );

  const yearsDiff =
    baseProjection.yearsToFire !== null && simProjection.yearsToFire !== null
      ? baseProjection.yearsToFire - simProjection.yearsToFire
      : null;

  const estimatedYear =
    simProjection.yearsToFire !== null
      ? baseYear + Math.ceil(simProjection.yearsToFire)
      : null;

  return (
    <div className="space-y-6">
      {/* Simulador ¿Qué pasa si...? + Gráfico compuesto */}
      <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-sky-400" />
            <div>
              <h2 className="text-base font-semibold text-white">
                Simulador &ldquo;¿Qué pasa si...?&rdquo; y Proyección Compuesta
              </h2>
              <p className="text-xs text-gray-400">
                Mueve los controles para ver cuántos años recortas hacia tu meta (no altera tus
                datos guardados).
              </p>
            </div>
          </div>

          {isModified ? (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 self-start px-3 py-1.5 rounded-xl bg-[#0b0f14] border border-[#232a36] text-xs text-gray-300 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restablecer</span>
            </button>
          ) : null}
        </div>

        {/* Sliders interactivos */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-300 font-medium">Aporte Mensual FIRE</span>
              <span className="font-bold text-emerald-400">
                {formatUsd(monthlyContribution, 0)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={maxContribution}
              step={25}
              value={monthlyContribution}
              onChange={(e) => setMonthlyContribution(Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer"
            />
            <div className="flex flex-wrap gap-1">
              {[
                { label: "Plan actual", val: Math.round(baseMonthlyContribution) },
                { label: "+25%", val: Math.round(baseMonthlyContribution * 1.25) },
                { label: "+50%", val: Math.round(baseMonthlyContribution * 1.5) },
                { label: "2x", val: Math.round(baseMonthlyContribution * 2) },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setMonthlyContribution(Math.min(preset.val, maxContribution))
                  }
                  className="px-2 py-0.5 rounded bg-[#141922] border border-[#232a36] text-[10px] text-gray-300 hover:text-white cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-300 font-medium">Retorno Anual Esperado</span>
              <span className="font-bold text-sky-400">{annualReturnPct.toFixed(1)}%</span>
            </div>
            <input
              type="range"
              min={4}
              max={12}
              step={0.2}
              value={annualReturnPct}
              onChange={(e) => setAnnualReturnPct(Number(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
            />
            <div className="flex flex-wrap gap-1">
              {[
                { label: "Conservador 6%", val: 6 },
                { label: "Base", val: baseReturnPct },
                { label: "Optimista 9.5%", val: 9.5 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setAnnualReturnPct(preset.val)}
                  className="px-2 py-0.5 rounded bg-[#141922] border border-[#232a36] text-[10px] text-gray-300 hover:text-white cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-300 font-medium">Gasto Mensual en FIRE</span>
              <span className="font-bold text-white">
                {formatUsd(targetMonthlyExpenses, 0)}
              </span>
            </div>
            <input
              type="range"
              min={500}
              max={maxExpenses}
              step={100}
              value={targetMonthlyExpenses}
              onChange={(e) => setTargetMonthlyExpenses(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <p className="text-[11px] text-gray-500">
              Meta FIRE simulada: <strong className="text-gray-300">{formatUsd(simProjection.fireNumber, 0)}</strong>
            </p>
          </div>
        </div>

        {/* Tarjeta comparativa de resultado */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5">
            <p className="text-[11px] text-gray-400">Tiempo Simulado a FIRE</p>
            <p className="text-lg font-bold text-sky-400 mt-0.5">
              {simProjection.yearsToFire !== null
                ? `${simProjection.yearsToFire.toFixed(1)} años`
                : "Inalcanzable con $0"}
            </p>
            <p className="text-[11px] text-gray-500">
              {estimatedYear !== null ? `Año estimado: ${estimatedYear}` : "Aumenta el aporte"}
            </p>
          </div>

          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5">
            <p className="text-[11px] text-gray-400">Impacto vs Plan Actual</p>
            {yearsDiff !== null && Math.abs(yearsDiff) >= 0.05 ? (
              <p
                className={`text-lg font-bold mt-0.5 ${
                  yearsDiff > 0 ? "text-emerald-400" : "text-amber-400"
                }`}
              >
                {yearsDiff > 0
                  ? `Recortas ${yearsDiff.toFixed(1)} años`
                  : `+${Math.abs(yearsDiff).toFixed(1)} años`}
              </p>
            ) : (
              <p className="text-lg font-bold text-gray-300 mt-0.5">Sin cambios</p>
            )}
            <p className="text-[11px] text-gray-500">
              Plan actual:{" "}
              {baseProjection.yearsToFire !== null
                ? `${baseProjection.yearsToFire.toFixed(1)} años`
                : "—"}
            </p>
          </div>

          <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5">
            <p className="text-[11px] text-gray-400">Balance al Final del Horizonte</p>
            <p className="text-lg font-bold text-emerald-400 mt-0.5">
              {formatUsd(
                simProjection.yearlyProjection[simProjection.yearlyProjection.length - 1]
                  ?.totalBalance ?? 0,
                0
              )}
            </p>
            <p className="text-[11px] text-gray-500">
              Capital + interés compuesto
            </p>
          </div>
        </div>

        {/* Gráfico Recharts */}
        <div className="h-64 sm:h-72 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gradContributed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.55} />
                  <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.05} />
                </linearGradient>
                <linearGradient id="gradGrowth" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.65} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#232a36" />
              <XAxis
                dataKey="yearLabel"
                stroke="#6b7280"
                tick={{ fontSize: 11 }}
                minTickGap={24}
              />
              <YAxis
                stroke="#6b7280"
                tick={{ fontSize: 11 }}
                width={60}
                tickFormatter={(v) =>
                  v >= 1000000
                    ? `$${(Number(v) / 1000000).toFixed(1)}M`
                    : `$${Math.round(Number(v) / 1000)}k`
                }
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0b0f14",
                  borderColor: "#232a36",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "#f3f4f6",
                }}
                formatter={(value) => formatUsd(Number(value), 0)}
                labelFormatter={(label) => `Año ${label}`}
              />
              <ReferenceLine
                y={simProjection.fireNumber}
                stroke="#F59E0B"
                strokeDasharray="4 4"
                label={{
                  value: "Meta FIRE",
                  position: "insideTopLeft",
                  fill: "#F59E0B",
                  fontSize: 11,
                }}
              />
              <Area
                type="monotone"
                dataKey="contributed"
                name="Capital Aportado"
                stackId="1"
                stroke="#38BDF8"
                fill="url(#gradContributed)"
              />
              <Area
                type="monotone"
                dataKey="growth"
                name="Interés Compuesto"
                stackId="1"
                stroke="#10B981"
                fill="url(#gradGrowth)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Hitos en el Camino a FIRE */}
      <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-white">Hitos hacia FIRE</h2>
          <p className="text-xs text-gray-400">
            Etapas progresivas desde tu colchón de seguridad hasta tu libertad financiera.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {milestones.map((m) => (
            <div
              key={m.key}
              className={`rounded-xl p-3.5 border space-y-2 ${
                m.achieved
                  ? "bg-emerald-500/10 border-emerald-500/30"
                  : "bg-[#0b0f14] border-[#232a36]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-white">{m.label}</span>
                {m.achieved ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : (
                  <span className="text-[11px] font-semibold text-sky-400">
                    {m.progressPct.toFixed(1)}%
                  </span>
                )}
              </div>

              <p className="text-[11px] text-gray-400 leading-snug">{m.description}</p>

              <div className="h-1.5 w-full rounded-full bg-[#141922] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    m.achieved ? "bg-emerald-400" : "bg-sky-400"
                  }`}
                  style={{ width: `${Math.min(Math.max(m.progressPct, 2), 100)}%` }}
                />
              </div>

              <p className="text-[11px] text-gray-300 font-medium">
                {formatUsd(m.currentAmount, 0)} / {formatUsd(m.targetAmount, 0)}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
