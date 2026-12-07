"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateSettingsAction } from "@/app/actions";
import { formatUsd } from "@/lib/format";
import { decimalToPercent, parseNumber, percentToDecimal } from "@/lib/validation";
import type { UserSettings } from "@/types/database";

interface SettingsFormProps {
  initialSettings: UserSettings;
  currentMonthlyExpenses: number;
  disabled?: boolean;
}

export function SettingsForm({
  initialSettings,
  currentMonthlyExpenses,
  disabled = false,
}: SettingsFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [netIncome, setNetIncome] = useState(String(initialSettings.net_monthly_income));
  const [targetExpenses, setTargetExpenses] = useState(
    String(initialSettings.target_fire_monthly_expenses)
  );
  const [expectedReturnPct, setExpectedReturnPct] = useState(
    String(decimalToPercent(initialSettings.expected_annual_return))
  );
  const [swrPct, setSwrPct] = useState(
    String(decimalToPercent(initialSettings.safe_withdrawal_rate))
  );
  const [emergencyMonths, setEmergencyMonths] = useState(
    String(initialSettings.emergency_fund_target_months)
  );
  const [benchmarkPct, setBenchmarkPct] = useState(
    String(decimalToPercent(initialSettings.friction_benchmark_rate))
  );
  const [includeAggressive, setIncludeAggressive] = useState(
    initialSettings.include_aggressive_in_fire
  );

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const preview = useMemo(() => {
    const swrDec = percentToDecimal(parseNumber(swrPct, 4));
    const exp = parseNumber(targetExpenses, 0);
    const multiplier = swrDec > 0 ? 1 / swrDec : 0;
    const fireNumber = swrDec > 0 ? (exp * 12) / swrDec : 0;
    return { multiplier, fireNumber };
  }, [swrPct, targetExpenses]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await updateSettingsAction({
        net_monthly_income: parseNumber(netIncome, 0),
        target_fire_monthly_expenses: parseNumber(targetExpenses, 0),
        expected_annual_return: percentToDecimal(parseNumber(expectedReturnPct, 7.6)),
        safe_withdrawal_rate: percentToDecimal(parseNumber(swrPct, 4)),
        emergency_fund_target_months: Math.round(parseNumber(emergencyMonths, 6)),
        friction_benchmark_rate: percentToDecimal(parseNumber(benchmarkPct, 5)),
        include_aggressive_in_fire: includeAggressive,
      });

      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }

      setFeedback({ type: "ok", text: "Parámetros FIRE guardados correctamente." });
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white">Parámetros FIRE</h2>
          <p className="text-xs text-gray-400">
            Ajusta tu meta de retiro, retorno esperado, fondo de emergencia y alertas.
          </p>
        </div>
        <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] px-3 py-2 text-right">
          <p className="text-[10px] text-gray-400">
            Meta FIRE ({preview.multiplier.toFixed(1)}x gastos anuales)
          </p>
          <p className="text-sm font-bold text-emerald-400">
            {formatUsd(preview.fireNumber, 0)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <label className="block space-y-1.5">
          <span className="text-xs text-gray-300">Ingreso Neto Mensual (USD)</span>
          <input
            type="text"
            inputMode="decimal"
            value={netIncome}
            onChange={(e) => setNetIncome(e.target.value)}
            className="w-full rounded-xl bg-[#0b0f14] border border-[#232a36] px-3 py-2 text-sm text-white"
          />
        </label>

        <div className="space-y-1.5">
          <label className="block space-y-1.5">
            <span className="text-xs text-gray-300">Gastos Objetivo en FIRE (USD/mes)</span>
            <input
              type="text"
              inputMode="decimal"
              value={targetExpenses}
              onChange={(e) => setTargetExpenses(e.target.value)}
              className="w-full rounded-xl bg-[#0b0f14] border border-[#232a36] px-3 py-2 text-sm text-white"
            />
          </label>
          {currentMonthlyExpenses > 0 ? (
            <button
              type="button"
              onClick={() => setTargetExpenses(currentMonthlyExpenses.toFixed(2))}
              className="text-[11px] text-sky-400 hover:underline cursor-pointer"
            >
              Usar mis gastos recurrentes actuales ({formatUsd(currentMonthlyExpenses)})
            </button>
          ) : null}
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs text-gray-300">Retorno Anual Esperado (%)</span>
          <input
            type="text"
            inputMode="decimal"
            value={expectedReturnPct}
            onChange={(e) => setExpectedReturnPct(e.target.value)}
            className="w-full rounded-xl bg-[#0b0f14] border border-[#232a36] px-3 py-2 text-sm text-white"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs text-gray-300">Tasa Segura de Retiro - SWR (%)</span>
          <input
            type="text"
            inputMode="decimal"
            value={swrPct}
            onChange={(e) => setSwrPct(e.target.value)}
            className="w-full rounded-xl bg-[#0b0f14] border border-[#232a36] px-3 py-2 text-sm text-white"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs text-gray-300">Meta Fondo de Emergencia (meses)</span>
          <input
            type="number"
            min={1}
            max={60}
            value={emergencyMonths}
            onChange={(e) => setEmergencyMonths(e.target.value)}
            className="w-full rounded-xl bg-[#0b0f14] border border-[#232a36] px-3 py-2 text-sm text-white"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs text-gray-300">Benchmark Fricción / Plazo Fijo (%)</span>
          <input
            type="text"
            inputMode="decimal"
            value={benchmarkPct}
            onChange={(e) => setBenchmarkPct(e.target.value)}
            className="w-full rounded-xl bg-[#0b0f14] border border-[#232a36] px-3 py-2 text-sm text-white"
          />
        </label>
      </div>

      <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5 cursor-pointer">
        <div>
          <p className="text-xs font-semibold text-white">
            Incluir inversiones agresivas en cálculo FIRE
          </p>
          <p className="text-[11px] text-gray-400">
            Si se activa, los activos de estrategia Agresivo suman al saldo y aporte FIRE.
          </p>
        </div>
        <input
          type="checkbox"
          checked={includeAggressive}
          onChange={(e) => setIncludeAggressive(e.target.checked)}
          className="h-4 w-4 accent-amber-400"
        />
      </label>

      {feedback ? (
        <div
          className={`rounded-xl p-3 text-xs border ${
            feedback.type === "ok"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
              : "bg-rose-500/10 border-rose-500/30 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={disabled || isPending}
        className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-semibold text-xs sm:text-sm transition-colors disabled:opacity-50 cursor-pointer"
      >
        {isPending ? "Guardando..." : "Guardar Parámetros"}
      </button>
    </form>
  );
}
