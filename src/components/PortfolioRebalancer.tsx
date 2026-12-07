"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Scale, Sliders } from "lucide-react";
import { updatePortfolioTargetsAction } from "@/app/actions";
import { calculateContributionRebalance } from "@/lib/finance";
import { formatUsd } from "@/lib/format";
import { parseNumber } from "@/lib/validation";
import type { AllocationBucket, PortfolioSummary } from "@/types/database";

interface PortfolioRebalancerProps {
  portfolio: PortfolioSummary;
  initialTargets: Record<AllocationBucket, number>;
  defaultNewContribution: number;
  emergencyStatus: "critical" | "building" | "shielded";
  disabled?: boolean;
}

const BUCKET_META: Array<{
  bucket: AllocationBucket;
  label: string;
  barColor: string;
}> = [
  { bucket: "long_term", label: "Largo Plazo (ETFs)", barColor: "bg-emerald-500" },
  { bucket: "liquidity", label: "Ahorro / Liquidez", barColor: "bg-sky-400" },
  { bucket: "aggressive", label: "Agresivo", barColor: "bg-amber-400" },
];

export function PortfolioRebalancer({
  portfolio,
  initialTargets,
  defaultNewContribution,
  emergencyStatus,
  disabled = false,
}: PortfolioRebalancerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [contributionStr, setContributionStr] = useState(
    String(defaultNewContribution > 0 ? Math.round(defaultNewContribution) : 150)
  );
  const [editingTargets, setEditingTargets] = useState(false);
  const [longTermStr, setLongTermStr] = useState(String(initialTargets.long_term));
  const [liquidityStr, setLiquidityStr] = useState(String(initialTargets.liquidity));
  const [aggressiveStr, setAggressiveStr] = useState(String(initialTargets.aggressive));
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const targetsPct = useMemo(
    () => ({
      long_term: Math.max(0, parseNumber(longTermStr, 0)),
      liquidity: Math.max(0, parseNumber(liquidityStr, 0)),
      aggressive: Math.max(0, parseNumber(aggressiveStr, 0)),
    }),
    [longTermStr, liquidityStr, aggressiveStr]
  );

  const targetsSum =
    targetsPct.long_term + targetsPct.liquidity + targetsPct.aggressive;

  const plan = useMemo(
    () =>
      calculateContributionRebalance({
        currentByStrategy: {
          long_term: portfolio.byStrategy.long_term,
          liquidity: portfolio.byStrategy.liquidity,
          aggressive: portfolio.byStrategy.aggressive,
        },
        targetsPct,
        newContributionUsd: Math.max(0, parseNumber(contributionStr, 0)),
      }),
    [portfolio.byStrategy, targetsPct, contributionStr]
  );

  function applyPreset(lt: number, liq: number, agg: number) {
    setLongTermStr(String(lt));
    setLiquidityStr(String(liq));
    setAggressiveStr(String(agg));
    setFeedback(null);
  }

  function handleSaveTargets(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await updatePortfolioTargetsAction({
        target_long_term_pct: targetsPct.long_term,
        target_liquidity_pct: targetsPct.liquidity,
        target_aggressive_pct: targetsPct.aggressive,
      });

      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }

      setFeedback({ type: "ok", text: "Pesos objetivo guardados." });
      setEditingTargets(false);
      router.refresh();
    });
  }

  return (
    <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-sky-400" />
          <div>
            <h2 className="text-base font-semibold text-white">
              Rebalanceo Inteligente con Nuevos Aportes
            </h2>
            <p className="text-xs text-gray-400">
              Calcula cómo repartir tu próximo aporte para acercarte a tus pesos objetivo sin
              vender nada.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditingTargets((v) => !v)}
          className="inline-flex items-center gap-1.5 self-start px-3 py-1.5 rounded-xl bg-[#0b0f14] border border-[#232a36] text-xs font-medium text-sky-300 hover:text-white cursor-pointer"
        >
          <Sliders className="h-3.5 w-3.5" />
          <span>{editingTargets ? "Cerrar objetivos" : "Editar pesos objetivo"}</span>
        </button>
      </div>

      {/* Input de aporte + resumen de objetivo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
        <label className="block space-y-1">
          <span className="text-xs text-gray-300">Nuevo aporte a repartir (USD)</span>
          <input
            type="text"
            inputMode="decimal"
            value={contributionStr}
            onChange={(e) => setContributionStr(e.target.value)}
            className="w-full rounded-xl bg-[#0b0f14] border border-[#232a36] px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
          />
        </label>

        <div className="rounded-xl bg-[#0b0f14] border border-[#232a36] px-3.5 py-2.5 text-xs flex items-center justify-between">
          <span className="text-gray-400">Objetivo activo:</span>
          <span className="font-semibold text-white">
            {targetsPct.long_term}% / {targetsPct.liquidity}% / {targetsPct.aggressive}%
          </span>
        </div>
      </div>

      {/* Editor de pesos objetivo */}
      {editingTargets ? (
        <form
          onSubmit={handleSaveTargets}
          className="rounded-xl bg-[#0b0f14] border border-sky-500/30 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-sky-300">
              Pesos Objetivo del Portafolio (%)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "80 / 15 / 5", vals: [80, 15, 5] as const },
                { label: "70 / 20 / 10", vals: [70, 20, 10] as const },
                { label: "60 / 35 / 5", vals: [60, 35, 5] as const },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset.vals[0], preset.vals[1], preset.vals[2])}
                  className="px-2 py-0.5 rounded bg-[#141922] border border-[#232a36] text-[10px] text-gray-300 hover:text-white cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[11px] text-emerald-400">Largo Plazo (%)</span>
              <input
                type="text"
                inputMode="decimal"
                value={longTermStr}
                onChange={(e) => setLongTermStr(e.target.value)}
                className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-sky-400">Liquidez (%)</span>
              <input
                type="text"
                inputMode="decimal"
                value={liquidityStr}
                onChange={(e) => setLiquidityStr(e.target.value)}
                className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-amber-400">Agresivo (%)</span>
              <input
                type="text"
                inputMode="decimal"
                value={aggressiveStr}
                onChange={(e) => setAggressiveStr(e.target.value)}
                className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-2.5 py-1.5 text-xs text-white"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span
              className={`text-xs font-semibold ${
                Math.abs(targetsSum - 100) <= 0.05 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              Total: {targetsSum.toFixed(1)}%
            </span>
            <button
              type="submit"
              disabled={disabled || isPending || Math.abs(targetsSum - 100) > 0.05}
              className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {isPending ? "Guardando..." : "Guardar pesos objetivo"}
            </button>
          </div>
        </form>
      ) : null}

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

      {emergencyStatus === "critical" ? (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-start gap-2.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <p>
            Tu Escudo de Emergencia está por debajo de 3 meses de gastos. Considera priorizar{" "}
            <strong>Ahorro / Liquidez</strong> antes de seguir el rebalanceo hacia renta variable.
          </p>
        </div>
      ) : null}

      {/* Tarjetas de sugerencia por estrategia */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {BUCKET_META.map(({ bucket, label, barColor }) => {
          const item = plan.buckets[bucket];
          const statusLabel =
            item.status === "underweight"
              ? `${item.driftPct.toFixed(1)}% sub-ponderado`
              : item.status === "overweight"
              ? `+${item.driftPct.toFixed(1)}% sobre-ponderado`
              : "En objetivo";
          const statusColor =
            item.status === "underweight"
              ? "text-sky-300"
              : item.status === "overweight"
              ? "text-amber-300"
              : "text-emerald-400";

          return (
            <div
              key={bucket}
              className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">{label}</span>
                <span className={`text-[11px] font-medium ${statusColor}`}>
                  {statusLabel}
                </span>
              </div>

              <div>
                <p className="text-[11px] text-gray-400">Aporte sugerido</p>
                <p className="text-xl font-bold text-emerald-400">
                  {formatUsd(item.recommendedUsd, 2)}
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-gray-400">
                  <span>
                    Actual: {item.currentPct.toFixed(1)}% → Después:{" "}
                    <strong className="text-gray-200">{item.afterPct.toFixed(1)}%</strong>
                  </span>
                  <span>Meta: {item.targetPct.toFixed(0)}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#141922] overflow-hidden relative">
                  <div
                    className={`h-full rounded-full ${barColor}`}
                    style={{ width: `${Math.min(Math.max(item.afterPct, 0), 100)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
