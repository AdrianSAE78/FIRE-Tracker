"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Check, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import {
  deleteAssetAction,
  toggleAssetActiveAction,
  upsertAssetAction,
} from "@/app/actions";
import {
  formatPct,
  formatShares,
  formatUsd,
  STRATEGY_LABELS,
} from "@/lib/format";
import { decimalToPercent, parseNumber, percentToDecimal } from "@/lib/validation";
import type {
  Asset,
  AssetPosition,
  AssetStrategy,
  AssetTrackingType,
} from "@/types/database";

interface PortfolioManagerProps {
  positions: AssetPosition[];
  allAssets: Asset[];
  totalNetWorth: number;
  disabled?: boolean;
}

export function PortfolioManager({
  positions,
  allAssets,
  totalNetWorth,
  disabled = false,
}: PortfolioManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [trackingType, setTrackingType] = useState<AssetTrackingType>("market_asset");
  const [ticker, setTicker] = useState("");
  const [strategy, setStrategy] = useState<AssetStrategy>("long_term");
  const [platform, setPlatform] = useState("");
  const [purpose, setPurpose] = useState("");
  const [apyPct, setApyPct] = useState("");
  const [countsEmergency, setCountsEmergency] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const [showArchived, setShowArchived] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const archivedAssets = allAssets.filter((a) => !a.is_active);

  function openNew() {
    setEditingId(null);
    setName("");
    setTrackingType("market_asset");
    setTicker("");
    setStrategy("long_term");
    setPlatform("");
    setPurpose("");
    setApyPct("");
    setCountsEmergency(false);
    setIsActive(true);
    setFeedback(null);
    setFormOpen(true);
  }

  function openEdit(asset: Asset) {
    setEditingId(asset.id);
    setName(asset.name);
    setTrackingType(asset.tracking_type);
    setTicker(asset.ticker ?? "");
    setStrategy(asset.strategy);
    setPlatform(asset.platform);
    setPurpose(asset.purpose);
    setApyPct(
      asset.apy_rate !== null && asset.apy_rate !== undefined
        ? String(decimalToPercent(asset.apy_rate))
        : ""
    );
    setCountsEmergency(asset.counts_as_emergency_fund);
    setIsActive(asset.is_active);
    setFeedback(null);
    setFormOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const parsedApy =
      trackingType === "cash_account" && apyPct.trim() !== ""
        ? percentToDecimal(parseNumber(apyPct, 0))
        : null;

    startTransition(async () => {
      const res = await upsertAssetAction({
        id: editingId ?? undefined,
        name,
        ticker: trackingType === "market_asset" ? ticker : null,
        strategy,
        tracking_type: trackingType,
        platform,
        purpose,
        counts_as_emergency_fund: countsEmergency,
        apy_rate: parsedApy,
        is_active: isActive,
      });

      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }

      setFormOpen(false);
      setEditingId(null);
      setFeedback({ type: "ok", text: "Activo guardado correctamente." });
      router.refresh();
    });
  }

  function handleToggleArchive(asset: Asset) {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleAssetActiveAction(asset.id, !asset.is_active);
      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteAssetAction(id);
      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        setConfirmDeleteId(null);
        return;
      }
      setConfirmDeleteId(null);
      setFeedback({ type: "ok", text: "Activo eliminado." });
      router.refresh();
    });
  }

  return (
    <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Detalle por Activo / Cuenta</h2>
          <p className="text-xs text-gray-400">
            Patrimonio Neto: <strong className="text-white">{formatUsd(totalNetWorth)}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {archivedAssets.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="px-3 py-2 rounded-xl bg-[#0b0f14] border border-[#232a36] text-xs text-gray-300 hover:text-white cursor-pointer"
            >
              {showArchived ? "Ocultar archivados" : `Ver archivados (${archivedAssets.length})`}
            </button>
          ) : null}

          <button
            type="button"
            disabled={disabled}
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-gray-950 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo activo / cuenta</span>
          </button>
        </div>
      </div>

      {formOpen ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl bg-[#0b0f14] border border-emerald-500/30 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-emerald-300">
              {editingId ? "Editar activo o cuenta" : "Nuevo activo o cuenta"}
            </p>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-gray-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-gray-400">Nombre</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: ETF VOO, Ahorro Programado..."
                className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-gray-400">Tipo de seguimiento</span>
              <select
                value={trackingType}
                onChange={(e) => setTrackingType(e.target.value as AssetTrackingType)}
                className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
              >
                <option value="market_asset">Activo de mercado (ETF / Acción / Cripto)</option>
                <option value="cash_account">Cuenta de ahorro / efectivo / respaldo</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-gray-400">Estrategia</span>
              <select
                value={strategy}
                onChange={(e) => setStrategy(e.target.value as AssetStrategy)}
                className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
              >
                <option value="long_term">Largo Plazo (FIRE)</option>
                <option value="aggressive">Agresivo</option>
                <option value="liquidity">Ahorro / Liquidez</option>
                <option value="backup">Respaldo Base (No FIRE)</option>
              </select>
            </label>

            {trackingType === "market_asset" ? (
              <label className="block space-y-1">
                <span className="text-[11px] text-gray-400">Ticker (Yahoo Finance)</span>
                <input
                  type="text"
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value)}
                  placeholder="Ej: VOO, VWRA, BTC-USD"
                  className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white uppercase"
                />
              </label>
            ) : (
              <label className="block space-y-1">
                <span className="text-[11px] text-gray-400">Tasa anual estimada APY (%)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={apyPct}
                  onChange={(e) => setApyPct(e.target.value)}
                  placeholder="Ej: 4.5 (opcional)"
                  className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                />
              </label>
            )}

            <label className="block space-y-1">
              <span className="text-[11px] text-gray-400">Plataforma / Institución</span>
              <input
                type="text"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                placeholder="Ej: Hapi, Banco Local, Exchange..."
                className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-gray-400">Propósito</span>
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Ej: FIRE, Fondo de emergencia..."
                className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-gray-300 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={countsEmergency}
              onChange={(e) => setCountsEmergency(e.target.checked)}
              className="rounded accent-sky-500"
            />
            <span>Contar dentro del Fondo de Emergencia</span>
          </label>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={disabled || isPending}
              className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {isPending ? "Guardando..." : "Guardar activo"}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-3.5 py-2 rounded-lg bg-[#1b222e] text-gray-300 text-xs cursor-pointer"
            >
              Cancelar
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

      {positions.length === 0 ? (
        <p className="text-sm text-gray-400">
          No tienes activos activos todavía. Usa el botón{" "}
          <strong className="text-white">Nuevo activo / cuenta</strong> para empezar.
        </p>
      ) : (
        <div className="space-y-3">
          {positions.map((pos) => (
            <div
              key={pos.asset.id}
              className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-4 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-white">{pos.asset.name}</span>
                    {pos.asset.ticker ? (
                      <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 text-[11px] font-semibold">
                        {pos.asset.ticker}
                      </span>
                    ) : null}
                    <span className="px-2 py-0.5 rounded-md bg-[#1b222e] text-gray-300 text-[11px]">
                      {STRATEGY_LABELS[pos.asset.strategy]}
                    </span>
                    {pos.asset.counts_as_emergency_fund ? (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 text-[10px]">
                        Emergencia
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-gray-400">
                    {pos.asset.platform || "Sin plataforma"} •{" "}
                    {pos.asset.purpose || "Sin propósito"}
                    {pos.asset.apy_rate ? ` • APY ${formatPct(pos.asset.apy_rate, 2)}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 self-start sm:self-center">
                  <button
                    type="button"
                    disabled={disabled || isPending}
                    onClick={() => openEdit(pos.asset)}
                    className="p-1.5 rounded-lg bg-[#141922] border border-[#232a36] text-gray-300 hover:text-sky-300 cursor-pointer"
                    aria-label="Editar activo"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled || isPending}
                    onClick={() => handleToggleArchive(pos.asset)}
                    className="p-1.5 rounded-lg bg-[#141922] border border-[#232a36] text-gray-400 hover:text-amber-300 cursor-pointer"
                    title="Archivar"
                    aria-label="Archivar activo"
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>

                  {confirmDeleteId === pos.asset.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={disabled || isPending}
                        onClick={() => handleDelete(pos.asset.id)}
                        className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Check className="h-3 w-3" />
                        <span>Confirmar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="p-1 rounded-lg bg-[#1b222e] text-gray-300 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={disabled || isPending}
                      onClick={() => setConfirmDeleteId(pos.asset.id)}
                      className="p-1.5 rounded-lg bg-[#141922] border border-[#232a36] text-gray-400 hover:text-rose-400 cursor-pointer"
                      aria-label="Eliminar activo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#1b222e]">
                <div>
                  <p className="text-[11px] text-gray-500">Títulos</p>
                  <p className="text-xs font-semibold text-gray-200">
                    {pos.shares !== null ? formatShares(pos.shares) : "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-500">Costo Promedio</p>
                  <p className="text-xs font-semibold text-gray-200">
                    {pos.averagePurchasePrice !== null
                      ? formatUsd(pos.averagePurchasePrice, 2)
                      : "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-500">Valor Mercado</p>
                  <p className="text-sm font-bold text-white">{formatUsd(pos.marketValue, 2)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-500">P&amp;L / Peso</p>
                  <p
                    className={`text-xs font-semibold ${
                      pos.unrealizedPnl >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {pos.asset.tracking_type === "market_asset"
                      ? `${formatUsd(pos.unrealizedPnl, 2)} (${formatPct(pos.unrealizedPnlPct, 1)})`
                      : formatPct(pos.portfolioWeightPct, 1)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showArchived && archivedAssets.length > 0 ? (
        <div className="pt-3 border-t border-[#232a36] space-y-2">
          <p className="text-xs font-semibold text-gray-400">Activos archivados</p>
          <div className="space-y-2">
            {archivedAssets.map((asset) => (
              <div
                key={asset.id}
                className="rounded-xl bg-[#0b0f14]/60 border border-[#232a36] p-3 flex items-center justify-between gap-2 opacity-75"
              >
                <div>
                  <p className="text-xs font-semibold text-gray-200">{asset.name}</p>
                  <p className="text-[11px] text-gray-500">
                    {STRATEGY_LABELS[asset.strategy]} • {asset.platform || "Sin plataforma"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={disabled || isPending}
                  onClick={() => handleToggleArchive(asset)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141922] border border-[#232a36] text-[11px] text-sky-300 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reactivar</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
