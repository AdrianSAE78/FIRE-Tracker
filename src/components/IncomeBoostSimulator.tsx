"use client";

import { useMemo, useState } from "react";
import { RotateCcw, TrendingUp } from "lucide-react";
import { calculateFireProjection } from "@/lib/finance";
import { formatPct, formatUsd } from "@/lib/format";

interface IncomeBoostSimulatorProps {
  currentNetIncome: number;
  currentMonthlyExpenses: number;
  baseFireContribution: number;
  currentFireBalance: number;
  targetFireMonthlyExpenses: number;
  expectedAnnualReturn: number;
  swr: number;
  baseYear: number;
}

export function IncomeBoostSimulator({
  currentNetIncome,
  currentMonthlyExpenses,
  baseFireContribution,
  currentFireBalance,
  targetFireMonthlyExpenses,
  expectedAnnualReturn,
  swr,
  baseYear,
}: IncomeBoostSimulatorProps) {
  const safeCurrentIncome = Math.max(0, Math.round(currentNetIncome));
  const maxSimulatedIncome = Math.max(
    2500,
    Math.ceil((safeCurrentIncome * 3) / 100) * 100
  );

  const [simulatedIncome, setSimulatedIncome] = useState(
    safeCurrentIncome > 0 ? Math.round(safeCurrentIncome * 1.5) : 1000
  );
  const [investRaisePct, setInvestRaisePct] = useState(80);

  const raiseDelta = Math.max(0, simulatedIncome - safeCurrentIncome);
  const extraInvestment = raiseDelta * (investRaisePct / 100);
  const extraLifestyle = raiseDelta - extraInvestment;

  const baseProjection = useMemo(
    () =>
      calculateFireProjection({
        currentFireBalance,
        monthlyContribution: baseFireContribution,
        targetMonthlyExpenses: targetFireMonthlyExpenses,
        swr,
        expectedAnnualReturn,
      }),
    [
      currentFireBalance,
      baseFireContribution,
      targetFireMonthlyExpenses,
      swr,
      expectedAnnualReturn,
    ]
  );

  const disciplinedProjection = useMemo(
    () =>
      calculateFireProjection({
        currentFireBalance,
        monthlyContribution: baseFireContribution + extraInvestment,
        targetMonthlyExpenses: targetFireMonthlyExpenses,
        swr,
        expectedAnnualReturn,
      }),
    [
      currentFireBalance,
      baseFireContribution,
      extraInvestment,
      targetFireMonthlyExpenses,
      swr,
      expectedAnnualReturn,
    ]
  );

  const lifestyleCreepExtra = raiseDelta * 0.2;
  const lifestyleCreepProjection = useMemo(
    () =>
      calculateFireProjection({
        currentFireBalance,
        monthlyContribution: baseFireContribution + lifestyleCreepExtra,
        targetMonthlyExpenses: targetFireMonthlyExpenses + (raiseDelta - lifestyleCreepExtra),
        swr,
        expectedAnnualReturn,
      }),
    [
      currentFireBalance,
      baseFireContribution,
      lifestyleCreepExtra,
      targetFireMonthlyExpenses,
      raiseDelta,
      swr,
      expectedAnnualReturn,
    ]
  );

  const yearsSaved =
    baseProjection.yearsToFire !== null && disciplinedProjection.yearsToFire !== null
      ? baseProjection.yearsToFire - disciplinedProjection.yearsToFire
      : null;

  const newSavingsRate =
    simulatedIncome > 0
      ? (baseFireContribution + extraInvestment) / simulatedIncome
      : 0;

  const estimatedYear =
    disciplinedProjection.yearsToFire !== null
      ? baseYear + Math.ceil(disciplinedProjection.yearsToFire)
      : null;

  return (
    <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-emerald-400" />
          <div>
            <h2 className="text-base font-semibold text-white">
              Simulador de Salto Salarial (Anti-inflación de Estilo de Vida)
            </h2>
            <p className="text-xs text-gray-400">
              Descubre cuántos años recortas hacia FIRE si inviertes la mayor parte de tu próximo
              aumento de ingresos.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSimulatedIncome(
              safeCurrentIncome > 0 ? Math.round(safeCurrentIncome * 1.5) : 1000
            );
            setInvestRaisePct(80);
          }}
          className="inline-flex items-center gap-1 self-start px-3 py-1.5 rounded-xl bg-[#0b0f14] border border-[#232a36] text-xs text-gray-300 hover:text-white cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Restablecer</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-300 font-medium">Nuevo Sueldo Neto Simulado</span>
            <span className="font-bold text-white">{formatUsd(simulatedIncome, 0)}</span>
          </div>
          <input
            type="range"
            min={safeCurrentIncome}
            max={maxSimulatedIncome}
            step={50}
            value={Math.min(simulatedIncome, maxSimulatedIncome)}
            onChange={(e) => setSimulatedIncome(Number(e.target.value))}
            className="w-full accent-emerald-500 cursor-pointer"
          />
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "+25%", val: Math.round(safeCurrentIncome * 1.25) },
              { label: "+50%", val: Math.round(safeCurrentIncome * 1.5) },
              { label: "+$500", val: safeCurrentIncome + 500 },
              { label: "2x", val: Math.max(1000, safeCurrentIncome * 2) },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() =>
                  setSimulatedIncome(Math.min(chip.val, maxSimulatedIncome))
                }
                className="px-2 py-0.5 rounded bg-[#141922] border border-[#232a36] text-[10px] text-gray-300 hover:text-white cursor-pointer"
              >
                {chip.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-gray-500">
            Aumento sobre sueldo actual ({formatUsd(safeCurrentIncome, 0)}):{" "}
            <strong className="text-emerald-400">+{formatUsd(raiseDelta, 0)}/mes</strong>
          </p>
        </div>

        <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-300 font-medium">% del Aumento Invertido en FIRE</span>
            <span className="font-bold text-sky-400">{investRaisePct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={investRaisePct}
            onChange={(e) => setInvestRaisePct(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-gray-400">
            <span>
              A inversión: <strong className="text-emerald-400">+{formatUsd(extraInvestment, 0)}/mes</strong>
            </span>
            <span>
              A estilo de vida: <strong className="text-amber-300">+{formatUsd(extraLifestyle, 0)}/mes</strong>
            </span>
          </div>
          <p className="text-[11px] text-gray-500">
            Gastos actuales base: {formatUsd(currentMonthlyExpenses, 0)}/mes
          </p>
        </div>
      </div>

      {/* Comparativa con disciplina vs inflación de estilo de vida */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
            Con disciplina ({investRaisePct}% invertido)
          </p>
          <p className="text-xl font-bold text-white">
            {disciplinedProjection.yearsToFire !== null
              ? `${disciplinedProjection.yearsToFire.toFixed(1)} años`
              : "—"}{" "}
            {yearsSaved !== null && yearsSaved > 0.05 ? (
              <span className="text-xs font-semibold text-emerald-300">
                (Recortas {yearsSaved.toFixed(1)} años)
              </span>
            ) : null}
          </p>
          <p className="text-xs text-gray-300">
            Aporte FIRE: <strong>{formatUsd(baseFireContribution + extraInvestment, 0)}/mes</strong>{" "}
            • Savings Rate: <strong>{formatPct(newSavingsRate, 1)}</strong>
            {estimatedYear !== null ? ` • Año ${estimatedYear}` : ""}
          </p>
        </div>

        <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-4 space-y-1">
          <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
            Si inflas tus gastos (solo 20% invertido)
          </p>
          <p className="text-xl font-bold text-gray-200">
            {lifestyleCreepProjection.yearsToFire !== null
              ? `${lifestyleCreepProjection.yearsToFire.toFixed(1)} años`
              : "—"}
          </p>
          <p className="text-xs text-gray-400">
            Subir tus gastos junto al sueldo eleva tu Meta FIRE a{" "}
            <strong className="text-gray-200">
              {formatUsd(lifestyleCreepProjection.fireNumber, 0)}
            </strong>{" "}
            y frena tu libertad financiera.
          </p>
        </div>
      </div>
    </section>
  );
}
