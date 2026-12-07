"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  deleteAccountMovementAction,
  deleteDividendAction,
  deleteFundingTransactionAction,
  upsertAccountMovementAction,
  upsertDividendAction,
  upsertFundingTransactionAction,
} from "@/app/actions";
import { calculateFriction } from "@/lib/finance";
import { formatPct, formatShares, formatUsd } from "@/lib/format";
import { parseNumber } from "@/lib/validation";
import type {
  AccountMovement,
  AccountMovementType,
  Asset,
  Dividend,
  FundingTransaction,
} from "@/types/database";

interface TransactionsManagerProps {
  assets: Asset[];
  fundingTransactions: FundingTransaction[];
  accountMovements: AccountMovement[];
  dividends: Dividend[];
  frictionBenchmarkRate: number;
  disabled?: boolean;
}

type TabKey = "funding" | "savings" | "dividends";

const QUICK_NETWORKS = ["SOL", "AVAX", "TRC20", "ERC20", "BEP20", "SWIFT", "Directo"];

const MOVEMENT_TYPE_LABELS: Record<AccountMovementType, string> = {
  deposit: "Depósito",
  withdrawal: "Retiro",
  interest: "Interés",
  balance_adjustment: "Ajuste de saldo",
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function TransactionsManager({
  assets,
  fundingTransactions,
  accountMovements,
  dividends,
  frictionBenchmarkRate,
  disabled = false,
}: TransactionsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<TabKey>("funding");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [confirmDelete, setConfirmDelete] = useState<{
    tab: TabKey;
    id: string;
  } | null>(null);

  const assetNameMap = useMemo(
    () => new Map(assets.map((a) => [a.id, a.name])),
    [assets]
  );

  const marketAssets = useMemo(
    () => assets.filter((a) => a.tracking_type === "market_asset" && a.is_active),
    [assets]
  );
  const cashAssets = useMemo(
    () => assets.filter((a) => a.tracking_type === "cash_account" && a.is_active),
    [assets]
  );
  const activeAssets = useMemo(() => assets.filter((a) => a.is_active), [assets]);

  // --- Estado Tab 1: Flujo y Fricción ---
  const [txFormOpen, setTxFormOpen] = useState(false);
  const [txId, setTxId] = useState<string | null>(null);
  const [txAssetId, setTxAssetId] = useState(marketAssets[0]?.id ?? "");
  const [txDate, setTxDate] = useState(todayIso());
  const [txStartCapital, setTxStartCapital] = useState("");
  const [txCryptoAmount, setTxCryptoAmount] = useState("");
  const [txBrokerReceived, setTxBrokerReceived] = useState("");
  const [txCommission, setTxCommission] = useState("0.15");
  const [txShares, setTxShares] = useState("");
  const [txNetwork, setTxNetwork] = useState("SOL");
  const [txUid, setTxUid] = useState("");
  const [txWallet, setTxWallet] = useState("");
  const [txHash, setTxHash] = useState("");
  const [txNotes, setTxNotes] = useState("");

  // --- Estado Tab 2: Ahorro / Liquidez ---
  const [movFormOpen, setMovFormOpen] = useState(false);
  const [movId, setMovId] = useState<string | null>(null);
  const [movAssetId, setMovAssetId] = useState(cashAssets[0]?.id ?? "");
  const [movDate, setMovDate] = useState(todayIso());
  const [movType, setMovType] = useState<AccountMovementType>("deposit");
  const [movAmount, setMovAmount] = useState("");
  const [movNotes, setMovNotes] = useState("");

  // --- Estado Tab 3: Dividendos ---
  const [divFormOpen, setDivFormOpen] = useState(false);
  const [divId, setDivId] = useState<string | null>(null);
  const [divAssetId, setDivAssetId] = useState(
    marketAssets[0]?.id ?? activeAssets[0]?.id ?? ""
  );
  const [divDate, setDivDate] = useState(todayIso());
  const [divAmount, setDivAmount] = useState("");
  const [divShares, setDivShares] = useState("0");
  const [divNotes, setDivNotes] = useState("");

  const liveFriction = useMemo(() => {
    const start = parseNumber(txStartCapital, 0);
    const broker = parseNumber(txBrokerReceived, 0);
    const comm = parseNumber(txCommission, 0);
    const shares = parseNumber(txShares, 0);
    const calc = calculateFriction(start, broker, comm);
    const impliedPrice = shares > 0 && calc.netInvested > 0 ? calc.netInvested / shares : 0;
    return {
      ...calc,
      impliedPrice,
      exceedsBenchmark: start > 0 && calc.frictionPercentage > frictionBenchmarkRate,
    };
  }, [
    txStartCapital,
    txBrokerReceived,
    txCommission,
    txShares,
    frictionBenchmarkRate,
  ]);

  function openNewTx() {
    setTxId(null);
    setTxAssetId(marketAssets[0]?.id ?? "");
    setTxDate(todayIso());
    setTxStartCapital("");
    setTxCryptoAmount("");
    setTxBrokerReceived("");
    setTxCommission("0.15");
    setTxShares("");
    setTxNetwork("SOL");
    setTxUid("");
    setTxWallet("");
    setTxHash("");
    setTxNotes("");
    setFeedback(null);
    setTxFormOpen(true);
  }

  function openEditTx(tx: FundingTransaction) {
    setTxId(tx.id);
    setTxAssetId(tx.asset_id);
    setTxDate(tx.date);
    setTxStartCapital(String(tx.starting_capital));
    setTxCryptoAmount(
      tx.crypto_amount_received !== null ? String(tx.crypto_amount_received) : ""
    );
    setTxBrokerReceived(String(tx.broker_amount_received));
    setTxCommission(String(tx.broker_commission));
    setTxShares(String(tx.shares_purchased));
    setTxNetwork(tx.network_used);
    setTxUid(tx.exchange_uid);
    setTxWallet(tx.destination_wallet);
    setTxHash(tx.tx_hash);
    setTxNotes(tx.notes);
    setFeedback(null);
    setTxFormOpen(true);
  }

  function handleSaveTx(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await upsertFundingTransactionAction({
        id: txId ?? undefined,
        asset_id: txAssetId,
        date: txDate,
        starting_capital: parseNumber(txStartCapital, 0),
        crypto_amount_received:
          txCryptoAmount.trim() !== "" ? parseNumber(txCryptoAmount, 0) : null,
        broker_amount_received: parseNumber(txBrokerReceived, -1),
        broker_commission: parseNumber(txCommission, 0),
        shares_purchased: parseNumber(txShares, 0),
        network_used: txNetwork,
        exchange_uid: txUid,
        destination_wallet: txWallet,
        tx_hash: txHash,
        notes: txNotes,
      });

      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }

      setTxFormOpen(false);
      setTxId(null);
      setFeedback({ type: "ok", text: "Fondeo y compra guardados." });
      router.refresh();
    });
  }

  function openNewMov() {
    setMovId(null);
    setMovAssetId(cashAssets[0]?.id ?? "");
    setMovDate(todayIso());
    setMovType("deposit");
    setMovAmount("");
    setMovNotes("");
    setFeedback(null);
    setMovFormOpen(true);
  }

  function openEditMov(m: AccountMovement) {
    setMovId(m.id);
    setMovAssetId(m.asset_id);
    setMovDate(m.date);
    setMovType(m.movement_type);
    setMovAmount(String(m.amount));
    setMovNotes(m.notes);
    setFeedback(null);
    setMovFormOpen(true);
  }

  function handleSaveMov(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await upsertAccountMovementAction({
        id: movId ?? undefined,
        asset_id: movAssetId,
        date: movDate,
        movement_type: movType,
        amount: parseNumber(movAmount, NaN),
        notes: movNotes,
      });

      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }

      setMovFormOpen(false);
      setMovId(null);
      setFeedback({ type: "ok", text: "Movimiento de cuenta guardado." });
      router.refresh();
    });
  }

  function openNewDiv() {
    setDivId(null);
    setDivAssetId(marketAssets[0]?.id ?? activeAssets[0]?.id ?? "");
    setDivDate(todayIso());
    setDivAmount("");
    setDivShares("0");
    setDivNotes("");
    setFeedback(null);
    setDivFormOpen(true);
  }

  function openEditDiv(d: Dividend) {
    setDivId(d.id);
    setDivAssetId(d.asset_id);
    setDivDate(d.date);
    setDivAmount(String(d.amount_received));
    setDivShares(String(d.shares_purchased));
    setDivNotes(d.notes);
    setFeedback(null);
    setDivFormOpen(true);
  }

  function handleSaveDiv(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await upsertDividendAction({
        id: divId ?? undefined,
        asset_id: divAssetId,
        date: divDate,
        amount_received: parseNumber(divAmount, -1),
        shares_purchased: parseNumber(divShares, 0),
        notes: divNotes,
      });

      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }

      setDivFormOpen(false);
      setDivId(null);
      setFeedback({ type: "ok", text: "Dividendo guardado." });
      router.refresh();
    });
  }

  function handleConfirmDelete(tab: TabKey, id: string) {
    setFeedback(null);
    startTransition(async () => {
      const res =
        tab === "funding"
          ? await deleteFundingTransactionAction(id)
          : tab === "savings"
          ? await deleteAccountMovementAction(id)
          : await deleteDividendAction(id);

      if (!res.ok) {
        setFeedback({ type: "err", text: res.error });
        return;
      }
      setConfirmDelete(null);
      router.refresh();
    });
  }

  return (
    <section className="space-y-4">
      {/* Pestañas móviles */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#141922] border border-[#232a36]">
        {(
          [
            { key: "funding", label: "Flujo y Fricción" },
            { key: "savings", label: "Ahorro / Liquidez" },
            { key: "dividends", label: "Dividendos" },
          ] as Array<{ key: TabKey; label: string }>
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setActiveTab(tab.key);
              setFeedback(null);
            }}
            className={`py-2.5 px-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === tab.key
                ? "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                : "text-gray-400 hover:text-gray-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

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

      {/* TAB 1: FLUJO Y FRICCIÓN */}
      {activeTab === "funding" ? (
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">
                Flujo y Fricción (Inversiones)
              </h2>
              <p className="text-xs text-gray-400">
                Registra cada fondeo y compra con todos los campos de tu Excel.
              </p>
            </div>
            <button
              type="button"
              disabled={disabled || marketAssets.length === 0}
              onClick={openNewTx}
              className="inline-flex items-center gap-1.5 self-start px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-gray-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Registrar fondeo / compra</span>
            </button>
          </div>

          {marketAssets.length === 0 ? (
            <p className="text-xs text-amber-300">
              Primero crea al menos un activo de mercado en Portafolio (ej. ETF VOO).
            </p>
          ) : null}

          {txFormOpen ? (
            <form
              onSubmit={handleSaveTx}
              className="rounded-xl bg-[#0b0f14] border border-emerald-500/30 p-4 space-y-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-emerald-300">
                  {txId ? "Editar fondeo y compra" : "Nuevo fondeo y compra"}
                </p>
                <button
                  type="button"
                  onClick={() => setTxFormOpen(false)}
                  className="text-gray-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Fecha</span>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Activo destino</span>
                  <select
                    required
                    value={txAssetId}
                    onChange={(e) => setTxAssetId(e.target.value)}
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  >
                    {assets
                      .filter((a) => a.tracking_type === "market_asset")
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} {a.ticker ? `(${a.ticker})` : ""}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Capital Salida (USD)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={txStartCapital}
                    onChange={(e) => setTxStartCapital(e.target.value)}
                    placeholder="Ej: 150.00"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">
                    Monto USDT/USDC (Binance, opcional)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={txCryptoAmount}
                    onChange={(e) => setTxCryptoAmount(e.target.value)}
                    placeholder="Ej: 148.72"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">
                    Monto Recibido en Broker (USD)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={txBrokerReceived}
                    onChange={(e) => setTxBrokerReceived(e.target.value)}
                    placeholder="Ej: 146.72"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Comisión Broker (USD)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={txCommission}
                    onChange={(e) => setTxCommission(e.target.value)}
                    placeholder="0.15"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">
                    Cantidad de Títulos / Acciones
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={txShares}
                    onChange={(e) => setTxShares(e.target.value)}
                    placeholder="Ej: 0.23457"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <div className="space-y-1 sm:col-span-2">
                  <span className="text-[11px] text-gray-400">Red Utilizada</span>
                  <input
                    type="text"
                    value={txNetwork}
                    onChange={(e) => setTxNetwork(e.target.value)}
                    placeholder="Ej: SOL, AVAX, TRC20, SWIFT..."
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                  <div className="flex flex-wrap gap-1 pt-1">
                    {QUICK_NETWORKS.map((net) => (
                      <button
                        key={net}
                        type="button"
                        onClick={() => setTxNetwork(net)}
                        className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                          txNetwork === net
                            ? "bg-sky-500/20 border-sky-500/40 text-sky-300"
                            : "bg-[#141922] border-[#232a36] text-gray-400"
                        }`}
                      >
                        {net}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">UID</span>
                  <input
                    type="text"
                    value={txUid}
                    onChange={(e) => setTxUid(e.target.value)}
                    placeholder="Ej: Binance UID..."
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Wallet Destino</span>
                  <input
                    type="text"
                    value={txWallet}
                    onChange={(e) => setTxWallet(e.target.value)}
                    placeholder="Últimos dígitos o etiqueta"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">TXID / Hash de Transacción</span>
                  <input
                    type="text"
                    value={txHash}
                    onChange={(e) => setTxHash(e.target.value)}
                    placeholder="0x... / hash"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1 sm:col-span-2 lg:col-span-3">
                  <span className="text-[11px] text-gray-400">Notas</span>
                  <input
                    type="text"
                    value={txNotes}
                    onChange={(e) => setTxNotes(e.target.value)}
                    placeholder="Comentarios opcionales"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>
              </div>

              {/* Vista previa en vivo de fricción */}
              <div
                className={`rounded-xl p-3 border text-xs grid grid-cols-2 sm:grid-cols-4 gap-2 ${
                  liveFriction.exceedsBenchmark
                    ? "bg-rose-500/10 border-rose-500/30"
                    : "bg-[#141922] border-[#232a36]"
                }`}
              >
                <div>
                  <p className="text-[10px] text-gray-400">Neto invertido</p>
                  <p className="font-semibold text-white">
                    {formatUsd(liveFriction.netInvested)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400">Costo fricción</p>
                  <p className="font-semibold text-rose-400">
                    {formatUsd(liveFriction.frictionCostUsd)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400">Fricción %</p>
                  <p
                    className={`font-semibold ${
                      liveFriction.exceedsBenchmark ? "text-rose-300" : "text-emerald-400"
                    }`}
                  >
                    {formatPct(liveFriction.frictionPercentage, 2)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-gray-400">Precio implícito / título</p>
                  <p className="font-semibold text-sky-300">
                    {liveFriction.impliedPrice > 0
                      ? formatUsd(liveFriction.impliedPrice, 2)
                      : "—"}
                  </p>
                </div>
                {liveFriction.exceedsBenchmark ? (
                  <p className="col-span-2 sm:col-span-4 text-[11px] text-rose-200">
                    Esta operación supera tu benchmark de depósito a plazo fijo (
                    {formatPct(frictionBenchmarkRate, 2)}).
                  </p>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={disabled || isPending}
                  className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isPending ? "Guardando..." : "Guardar transacción"}
                </button>
                <button
                  type="button"
                  onClick={() => setTxFormOpen(false)}
                  className="px-3.5 py-2 rounded-lg bg-[#1b222e] text-gray-300 text-xs cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : null}

          {fundingTransactions.length === 0 ? (
            <p className="text-sm text-gray-400">Sin transacciones registradas.</p>
          ) : (
            <div className="space-y-2.5">
              {fundingTransactions.map((tx) => {
                const calc = calculateFriction(
                  tx.starting_capital,
                  tx.broker_amount_received,
                  tx.broker_commission
                );
                const isDel =
                  confirmDelete?.tab === "funding" && confirmDelete.id === tx.id;

                return (
                  <div
                    key={tx.id}
                    className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5 space-y-2"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-sky-300">
                            {tx.date}
                          </span>
                          <span className="text-xs font-bold text-white">
                            {assetNameMap.get(tx.asset_id) ?? "Activo"}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#1b222e] text-[11px] text-gray-300">
                            {tx.network_used || "Directo"}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400">
                          Salida {formatUsd(tx.starting_capital)} • Broker{" "}
                          {formatUsd(tx.broker_amount_received)} • Comisión{" "}
                          {formatUsd(tx.broker_commission)} • Títulos{" "}
                          {formatShares(tx.shares_purchased)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3">
                        <div className="text-left sm:text-right">
                          <p className="text-xs font-bold text-rose-400">
                            -{formatUsd(calc.frictionCostUsd)} (
                            {formatPct(calc.frictionPercentage, 2)})
                          </p>
                          <p className="text-[11px] text-gray-500">
                            Neto: {formatUsd(calc.netInvested)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={disabled || isPending}
                            onClick={() => openEditTx(tx)}
                            className="p-1.5 rounded-lg bg-[#141922] border border-[#232a36] text-gray-300 hover:text-sky-300 cursor-pointer"
                            aria-label="Editar transacción"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          {isDel ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={disabled || isPending}
                                onClick={() => handleConfirmDelete("funding", tx.id)}
                                className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Check className="h-3 w-3" />
                                <span>Borrar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(null)}
                                className="p-1 rounded-lg bg-[#1b222e] text-gray-300 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={disabled || isPending}
                              onClick={() => setConfirmDelete({ tab: "funding", id: tx.id })}
                              className="p-1.5 rounded-lg bg-[#141922] border border-[#232a36] text-gray-400 hover:text-rose-400 cursor-pointer"
                              aria-label="Eliminar transacción"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <details className="text-[11px] text-gray-400">
                      <summary className="cursor-pointer text-gray-500 hover:text-gray-300">
                        Ver detalle blockchain / UID / notas
                      </summary>
                      <div className="mt-2 pt-2 border-t border-[#1b222e] space-y-1 break-all">
                        <p>
                          <strong>USDT/USDC:</strong>{" "}
                          {tx.crypto_amount_received !== null
                            ? formatUsd(tx.crypto_amount_received)
                            : "N/A"}
                        </p>
                        <p>
                          <strong>UID:</strong> {tx.exchange_uid || "—"} •{" "}
                          <strong>Wallet:</strong> {tx.destination_wallet || "—"}
                        </p>
                        <p>
                          <strong>TXID:</strong> {tx.tx_hash || "—"}
                        </p>
                        {tx.notes ? (
                          <p>
                            <strong>Notas:</strong> {tx.notes}
                          </p>
                        ) : null}
                      </div>
                    </details>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 2: MOVIMIENTOS DE AHORRO / LIQUIDEZ */}
      {activeTab === "savings" ? (
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">
                Movimientos de Ahorro / Liquidez
              </h2>
              <p className="text-xs text-gray-400">
                Registra depósitos, retiros, intereses o ajustes de saldo en tus cuentas.
              </p>
            </div>
            <button
              type="button"
              disabled={disabled || cashAssets.length === 0}
              onClick={openNewMov}
              className="inline-flex items-center gap-1.5 self-start px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-gray-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Registrar movimiento</span>
            </button>
          </div>

          {cashAssets.length === 0 ? (
            <p className="text-xs text-amber-300">
              Crea primero una cuenta de ahorro / efectivo en la pestaña Portafolio.
            </p>
          ) : null}

          {movFormOpen ? (
            <form
              onSubmit={handleSaveMov}
              className="rounded-xl bg-[#0b0f14] border border-sky-500/30 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-sky-300">
                  {movId ? "Editar movimiento" : "Nuevo movimiento de cuenta"}
                </p>
                <button
                  type="button"
                  onClick={() => setMovFormOpen(false)}
                  className="text-gray-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Fecha</span>
                  <input
                    type="date"
                    required
                    value={movDate}
                    onChange={(e) => setMovDate(e.target.value)}
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Cuenta</span>
                  <select
                    required
                    value={movAssetId}
                    onChange={(e) => setMovAssetId(e.target.value)}
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  >
                    {assets
                      .filter((a) => a.tracking_type === "cash_account")
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.platform || "Cuenta"})
                        </option>
                      ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Tipo</span>
                  <select
                    value={movType}
                    onChange={(e) => setMovType(e.target.value as AccountMovementType)}
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  >
                    <option value="deposit">Depósito</option>
                    <option value="withdrawal">Retiro</option>
                    <option value="interest">Interés</option>
                    <option value="balance_adjustment">Ajuste de saldo</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Monto (USD)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={movAmount}
                    onChange={(e) => setMovAmount(e.target.value)}
                    placeholder={movType === "balance_adjustment" ? "Ej: 50 o -20" : "Ej: 100.00"}
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1 sm:col-span-2 lg:col-span-4">
                  <span className="text-[11px] text-gray-400">Notas</span>
                  <input
                    type="text"
                    value={movNotes}
                    onChange={(e) => setMovNotes(e.target.value)}
                    placeholder="Detalle opcional"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={disabled || isPending}
                  className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isPending ? "Guardando..." : "Guardar movimiento"}
                </button>
                <button
                  type="button"
                  onClick={() => setMovFormOpen(false)}
                  className="px-3.5 py-2 rounded-lg bg-[#1b222e] text-gray-300 text-xs cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : null}

          {accountMovements.length === 0 ? (
            <p className="text-sm text-gray-400">Sin movimientos registrados.</p>
          ) : (
            <div className="divide-y divide-[#232a36]">
              {accountMovements.map((m) => {
                const isDel =
                  confirmDelete?.tab === "savings" && confirmDelete.id === m.id;
                const isNeg =
                  m.movement_type === "withdrawal" ||
                  (m.movement_type === "balance_adjustment" && m.amount < 0);

                return (
                  <div
                    key={m.id}
                    className="py-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-white">
                        {assetNameMap.get(m.asset_id) ?? "Cuenta"} •{" "}
                        <span className="text-sky-300">
                          {MOVEMENT_TYPE_LABELS[m.movement_type]}
                        </span>
                      </p>
                      <p className="text-gray-400">
                        {m.date} {m.notes ? `• ${m.notes}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold ${
                          isNeg ? "text-rose-400" : "text-emerald-400"
                        }`}
                      >
                        {m.movement_type === "withdrawal"
                          ? `-${formatUsd(m.amount)}`
                          : m.amount >= 0
                          ? `+${formatUsd(m.amount)}`
                          : formatUsd(m.amount)}
                      </span>

                      <button
                        type="button"
                        disabled={disabled || isPending}
                        onClick={() => openEditMov(m)}
                        className="p-1.5 rounded-lg bg-[#0b0f14] border border-[#232a36] text-gray-300 hover:text-sky-300 cursor-pointer"
                        aria-label="Editar movimiento"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {isDel ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={disabled || isPending}
                            onClick={() => handleConfirmDelete("savings", m.id)}
                            className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Check className="h-3 w-3" />
                            <span>Borrar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(null)}
                            className="p-1 rounded-lg bg-[#1b222e] text-gray-300 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={disabled || isPending}
                          onClick={() => setConfirmDelete({ tab: "savings", id: m.id })}
                          className="p-1.5 rounded-lg bg-[#0b0f14] border border-[#232a36] text-gray-400 hover:text-rose-400 cursor-pointer"
                          aria-label="Eliminar movimiento"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 3: DIVIDENDOS */}
      {activeTab === "dividends" ? (
        <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">
                Efecto Bola de Nieve (Dividendos)
              </h2>
              <p className="text-xs text-gray-400">
                Registra tus dividendos recibidos y acciones compradas con ellos (DRIP).
              </p>
            </div>
            <button
              type="button"
              disabled={disabled || assets.length === 0}
              onClick={openNewDiv}
              className="inline-flex items-center gap-1.5 self-start px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-gray-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Registrar dividendo</span>
            </button>
          </div>

          {divFormOpen ? (
            <form
              onSubmit={handleSaveDiv}
              className="rounded-xl bg-[#0b0f14] border border-emerald-500/30 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-emerald-300">
                  {divId ? "Editar dividendo" : "Nuevo dividendo"}
                </p>
                <button
                  type="button"
                  onClick={() => setDivFormOpen(false)}
                  className="text-gray-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Fecha de Dividendo</span>
                  <input
                    type="date"
                    required
                    value={divDate}
                    onChange={(e) => setDivDate(e.target.value)}
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Activo</span>
                  <select
                    required
                    value={divAssetId}
                    onChange={(e) => setDivAssetId(e.target.value)}
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  >
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">Monto Recibido (USD)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={divAmount}
                    onChange={(e) => setDivAmount(e.target.value)}
                    placeholder="Ej: 1.20"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-gray-400">
                    Acciones Compradas con ese Dividendo
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={divShares}
                    onChange={(e) => setDivShares(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>

                <label className="block space-y-1 sm:col-span-2 lg:col-span-4">
                  <span className="text-[11px] text-gray-400">Notas</span>
                  <input
                    type="text"
                    value={divNotes}
                    onChange={(e) => setDivNotes(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                  />
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={disabled || isPending}
                  className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isPending ? "Guardando..." : "Guardar dividendo"}
                </button>
                <button
                  type="button"
                  onClick={() => setDivFormOpen(false)}
                  className="px-3.5 py-2 rounded-lg bg-[#1b222e] text-gray-300 text-xs cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </form>
          ) : null}

          {dividends.length === 0 ? (
            <p className="text-sm text-gray-400">Sin dividendos registrados.</p>
          ) : (
            <div className="divide-y divide-[#232a36]">
              {dividends.map((d) => {
                const isDel =
                  confirmDelete?.tab === "dividends" && confirmDelete.id === d.id;

                return (
                  <div
                    key={d.id}
                    className="py-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-white">
                        {assetNameMap.get(d.asset_id) ?? "Activo"}
                      </p>
                      <p className="text-gray-400">
                        {d.date} • {formatShares(d.shares_purchased)} acciones compradas
                        {d.notes ? ` • ${d.notes}` : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-emerald-400">
                        +{formatUsd(d.amount_received)}
                      </span>

                      <button
                        type="button"
                        disabled={disabled || isPending}
                        onClick={() => openEditDiv(d)}
                        className="p-1.5 rounded-lg bg-[#0b0f14] border border-[#232a36] text-gray-300 hover:text-sky-300 cursor-pointer"
                        aria-label="Editar dividendo"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      {isDel ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={disabled || isPending}
                            onClick={() => handleConfirmDelete("dividends", d.id)}
                            className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Check className="h-3 w-3" />
                            <span>Borrar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(null)}
                            className="p-1 rounded-lg bg-[#1b222e] text-gray-300 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={disabled || isPending}
                          onClick={() => setConfirmDelete({ tab: "dividends", id: d.id })}
                          className="p-1.5 rounded-lg bg-[#0b0f14] border border-[#232a36] text-gray-400 hover:text-rose-400 cursor-pointer"
                          aria-label="Eliminar dividendo"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
