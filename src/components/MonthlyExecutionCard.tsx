import Link from "next/link";
import { AlertTriangle, CheckCircle2, Compass } from "lucide-react";
import { formatPct, formatUsd } from "@/lib/format";
import type {
  AllocationBucket,
  MonthlyExecutionSummary,
  NetworkFrictionSummary,
} from "@/types/database";

interface MonthlyExecutionCardProps {
  execution: MonthlyExecutionSummary;
  bestNetwork: NetworkFrictionSummary | null;
}

const BUCKET_DISPLAY: Array<{
  bucket: AllocationBucket;
  label: string;
  barColor: string;
}> = [
  { bucket: "long_term", label: "Largo Plazo (ETFs)", barColor: "bg-emerald-500" },
  { bucket: "liquidity", label: "Ahorro / Liquidez", barColor: "bg-sky-400" },
  { bucket: "aggressive", label: "Inversiones Agresivas", barColor: "bg-amber-400" },
];

export function MonthlyExecutionCard({
  execution,
  bestNetwork,
}: MonthlyExecutionCardProps) {
  return (
    <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-emerald-400" />
          <div>
            <h2 className="text-base font-semibold text-white">
              Plan de Aporte del Mes ({execution.yearMonth})
            </h2>
            <p className="text-xs text-gray-400">
              Ejecutado: <strong className="text-white">{formatUsd(execution.totalExecuted)}</strong>{" "}
              de {formatUsd(execution.totalPlanned)} planificados
            </p>
          </div>
        </div>

        <Link
          href="/transactions"
          className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-semibold text-emerald-300 transition-colors"
        >
          Registrar aporte →
        </Link>
      </div>

      {execution.emergencyPriorityWarning ? (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-start gap-2.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <p>
            Tu Escudo de Emergencia cubre menos de 3 meses de gastos. Se recomienda priorizar tus
            aportes a <strong>Ahorro / Liquidez</strong> antes de aumentar exposición en activos
            volátiles.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {BUCKET_DISPLAY.map(({ bucket, label, barColor }) => {
          const item = execution.buckets[bucket];
          return (
            <div
              key={bucket}
              className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">{label}</span>
                {item.completed ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{item.planned > 0 ? "¡Meta cumplida!" : "Sin meta"}</span>
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-sky-300">
                    Faltan {formatUsd(item.remaining)}
                  </span>
                )}
              </div>

              <div className="h-2 w-full rounded-full bg-[#141922] overflow-hidden">
                <div
                  className={`h-full rounded-full ${barColor}`}
                  style={{ width: `${Math.min(Math.max(item.progressPct, 0), 100)}%` }}
                />
              </div>

              <p className="text-[11px] text-gray-400">
                {formatUsd(item.executed)} / {formatUsd(item.planned)}
              </p>
            </div>
          );
        })}
      </div>

      {bestNetwork ? (
        <p className="text-[11px] text-gray-400">
          Sugerencia de fondeo: usa la red{" "}
          <strong className="text-sky-300">{bestNetwork.network}</strong> (fricción histórica
          promedio {formatPct(bestNetwork.avgFrictionPct, 2)}).
        </p>
      ) : null}
    </section>
  );
}
