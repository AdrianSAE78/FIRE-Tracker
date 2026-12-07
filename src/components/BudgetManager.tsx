"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Power, Trash2, Check, X } from "lucide-react";
import {
  deleteRecurringExpenseAction,
  saveSalaryPlanAction,
  toggleRecurringExpenseAction,
  upsertRecurringExpenseAction,
} from "@/app/actions";
import {
  calculateBudgetSummary,
  calculateExpenseFireCost,
} from "@/lib/finance";
import { formatPct, formatUsd } from "@/lib/format";
import { parseNumber } from "@/lib/validation";
import type {
  AllocationBucket,
  AllocationMode,
  ExpenseFrequency,
  RecurringExpense,
  SalaryAllocation,
} from "@/types/database";

interface BudgetManagerProps {
  initialNetIncome: number;
  initialAllocations: SalaryAllocation[];
  initialExpenses: RecurringExpense[];
  includeAggressiveInFire: boolean;
  swr: number;
  currentFireBalance: number;
  targetFireMonthlyExpenses: number;
  expectedAnnualReturn: number;
  disabled?: boolean;
}

const EXPENSE_CATEGORIES = [
  "Vivienda",
  "Alimentación",
  "Transporte",
  "Servicios",
  "Salud",
  "Suscripciones",
  "Educación",
  "Deudas",
  "Otros",
];

const BUCKET_META: Array<{
  bucket: AllocationBucket;
  label: string;
  barColor: string;
  textColor: string;
}> = [
  {
    bucket: "long_term",
    label: "Largo Plazo (ETFs FIRE)",
    barColor: "bg-emerald-500",
    textColor: "text-emerald-400",
  },
  {
    bucket: "liquidity",
    label: "Ahorro / Liquidez",
    barColor: "bg-sky-400",
    textColor: "text-sky-400",
  },
  {
    bucket: "aggressive",
    label: "Inversiones Agresivas",
    barColor: "bg-amber-400",
    textColor: "text-amber-400",
  },
];

interface BucketFormState {
  mode: AllocationMode;
  value: string;
  notes: string;
}

export function BudgetManager({
  initialNetIncome,
  initialAllocations,
  initialExpenses,
  includeAggressiveInFire,
  swr,
  currentFireBalance,
  targetFireMonthlyExpenses,
  expectedAnnualReturn,
  disabled = false,
}: BudgetManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const allocMap = new Map(initialAllocations.map((a) => [a.bucket, a]));
  const [netIncomeStr, setNetIncomeStr] = useState(String(initialNetIncome));
  const [buckets, setBuckets] = useState<Record<AllocationBucket, BucketFormState>>({
    long_term: {
      mode: allocMap.get("long_term")?.mode ?? "percentage",
      value: String(allocMap.get("long_term")?.value ?? 0),
      notes: allocMap.get("long_term")?.notes ?? "",
    },
    liquidity: {
      mode: allocMap.get("liquidity")?.mode ?? "percentage",
      value: String(allocMap.get("liquidity")?.value ?? 0),
      notes: allocMap.get("liquidity")?.notes ?? "",
    },
    aggressive: {
      mode: allocMap.get("aggressive")?.mode ?? "percentage",
      value: String(allocMap.get("aggressive")?.value ?? 0),
      notes: allocMap.get("aggressive")?.notes ?? "",
    },
  });

  const [salaryMsg, setSalaryMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Estado del formulario de gastos recurrentes
  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expName, setExpName] = useState("");
  const [expCategory, setExpCategory] = useState("Vivienda");
  const [expAmount, setExpAmount] = useState("");
  const [expFrequency, setExpFrequency] = useState<ExpenseFrequency>("monthly");
  const [expEssential, setExpEssential] = useState(true);
  const [expActive, setExpActive] = useState(true);
  const [expenseMsg, setExpenseMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const liveSummary = useMemo(() => {
    const netIncome = parseNumber(netIncomeStr, 0);
    const liveAllocs: SalaryAllocation[] = BUCKET_META.map(({ bucket }) => ({
      id: bucket,
      user_id: "",
      bucket,
      mode: buckets[bucket].mode,
      value: parseNumber(buckets[bucket].value, 0),
      notes: buckets[bucket].notes,
    }));
    return calculateBudgetSummary(
      netIncome,
      initialExpenses,
      liveAllocs,
      includeAggressiveInFire
    );
  }, [netIncomeStr, buckets, initialExpenses, includeAggressiveInFire]);

  function openNewExpense() {
    setEditingExpenseId(null);
    setExpName("");
    setExpCategory("Vivienda");
    setExpAmount("");
    setExpFrequency("monthly");
    setExpEssential(true);
    setExpActive(true);
    setExpenseMsg(null);
    setExpenseFormOpen(true);
  }

  function openEditExpense(exp: RecurringExpense) {
    setEditingExpenseId(exp.id);
    setExpName(exp.name);
    setExpCategory(
      EXPENSE_CATEGORIES.includes(exp.category) ? exp.category : "Otros"
    );
    setExpAmount(String(exp.amount));
    setExpFrequency(exp.frequency);
    setExpEssential(exp.is_essential);
    setExpActive(exp.is_active);
    setExpenseMsg(null);
    setExpenseFormOpen(true);
  }

  function handleSaveSalaryPlan(e: React.FormEvent) {
    e.preventDefault();
    setSalaryMsg(null);
    const netMonthlyIncome = parseNumber(netIncomeStr, 0);

    startTransition(async () => {
      const res = await saveSalaryPlanAction({
        netMonthlyIncome,
        allocations: BUCKET_META.map(({ bucket }) => ({
          bucket,
          mode: buckets[bucket].mode,
          value: parseNumber(buckets[bucket].value, 0),
          notes: buckets[bucket].notes,
        })),
      });
      if (!res.ok) {
        setSalaryMsg({ type: "err", text: res.error });
        return;
      }
      setSalaryMsg({ type: "ok", text: "Plan de sueldo guardado." });
      router.refresh();
    });
  }

  function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    setExpenseMsg(null);

    startTransition(async () => {
      const res = await upsertRecurringExpenseAction({
        id: editingExpenseId ?? undefined,
        name: expName,
        category: expCategory,
        amount: parseNumber(expAmount, -1),
        frequency: expFrequency,
        is_essential: expEssential,
        is_active: expActive,
      });
      if (!res.ok) {
        setExpenseMsg({ type: "err", text: res.error });
        return;
      }
      setExpenseFormOpen(false);
      setEditingExpenseId(null);
      setExpenseMsg({ type: "ok", text: "Gasto guardado." });
      router.refresh();
    });
  }

  function handleToggleExpense(exp: RecurringExpense) {
    setExpenseMsg(null);
    startTransition(async () => {
      const res = await toggleRecurringExpenseAction(exp.id, !exp.is_active);
      if (!res.ok) {
        setExpenseMsg({ type: "err", text: res.error });
        return;
      }
      router.refresh();
    });
  }

  function handleDeleteExpense(id: string) {
    setExpenseMsg(null);
    startTransition(async () => {
      const res = await deleteRecurringExpenseAction(id);
      if (!res.ok) {
        setExpenseMsg({ type: "err", text: res.error });
        return;
      }
      setConfirmDeleteId(null);
      router.refresh();
    });
  }

  const barDenom =
    liveSummary.netIncome > 0
      ? Math.max(
          liveSummary.netIncome,
          liveSummary.totalMonthlyExpenses + liveSummary.totalPlannedSavings
        )
      : Math.max(liveSummary.totalMonthlyExpenses + liveSummary.totalPlannedSavings, 1);

  const expensesPctBar = (liveSummary.totalMonthlyExpenses / barDenom) * 100;
  const longTermPctBar = (liveSummary.longTermMonthly / barDenom) * 100;
  const liquidityPctBar = (liveSummary.liquidityMonthly / barDenom) * 100;
  const aggressivePctBar = (liveSummary.aggressiveMonthly / barDenom) * 100;
  const freePctBar =
    liveSummary.unallocated > 0 ? (liveSummary.unallocated / barDenom) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Planificador de Sueldo */}
      <form
        onSubmit={handleSaveSalaryPlan}
        className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Planificador de Sueldo</h2>
            <p className="text-xs text-gray-400">
              Define tu ingreso neto mensual y cuánto va a cada estrategia (porcentaje o monto fijo).
            </p>
          </div>
          <span className="text-xs font-semibold text-emerald-400">
            Savings Rate Real: {formatPct(liveSummary.realSavingsRate, 1)}
          </span>
        </div>

        <label className="block space-y-1.5 max-w-xs">
          <span className="text-xs font-medium text-gray-300">Sueldo Neto Mensual (USD)</span>
          <input
            type="text"
            inputMode="decimal"
            value={netIncomeStr}
            onChange={(e) => setNetIncomeStr(e.target.value)}
            className="w-full rounded-xl bg-[#0b0f14] border border-[#232a36] px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
          />
        </label>

        {/* Cubos */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {BUCKET_META.map(({ bucket, label, textColor }) => {
            const state = buckets[bucket];
            const monthlyUsd =
              bucket === "long_term"
                ? liveSummary.longTermMonthly
                : bucket === "liquidity"
                ? liveSummary.liquidityMonthly
                : liveSummary.aggressiveMonthly;
            const pctOfIncome =
              liveSummary.netIncome > 0 ? monthlyUsd / liveSummary.netIncome : 0;

            return (
              <div
                key={bucket}
                className="rounded-xl bg-[#0b0f14] border border-[#232a36] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-semibold ${textColor}`}>{label}</span>
                  <div className="inline-flex rounded-lg bg-[#141922] border border-[#232a36] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setBuckets((prev) => ({
                          ...prev,
                          [bucket]: { ...prev[bucket], mode: "percentage" },
                        }))
                      }
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${
                        state.mode === "percentage"
                          ? "bg-sky-500/20 text-sky-300 font-semibold"
                          : "text-gray-400"
                      }`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBuckets((prev) => ({
                          ...prev,
                          [bucket]: { ...prev[bucket], mode: "fixed_amount" },
                        }))
                      }
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${
                        state.mode === "fixed_amount"
                          ? "bg-sky-500/20 text-sky-300 font-semibold"
                          : "text-gray-400"
                      }`}
                    >
                      $
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  inputMode="decimal"
                  value={state.value}
                  onChange={(e) =>
                    setBuckets((prev) => ({
                      ...prev,
                      [bucket]: { ...prev[bucket], value: e.target.value },
                    }))
                  }
                  placeholder={state.mode === "percentage" ? "Ej: 25" : "Ej: 150"}
                  className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-sm text-white focus:outline-none focus:border-sky-500"
                />

                <p className="text-[11px] text-gray-400">
                  Equivale a <strong className="text-gray-200">{formatUsd(monthlyUsd)}</strong> /
                  mes ({formatPct(pctOfIncome, 1)})
                </p>
              </div>
            );
          })}
        </div>

        {/* Barra visual apilada en vivo */}
        <div className="space-y-2">
          <div className="h-3.5 w-full rounded-full bg-[#0b0f14] border border-[#232a36] overflow-hidden flex">
            {expensesPctBar > 0 ? (
              <div
                className="bg-rose-500 h-full"
                style={{ width: `${expensesPctBar}%` }}
                title="Gastos Recurrentes"
              />
            ) : null}
            {longTermPctBar > 0 ? (
              <div
                className="bg-emerald-500 h-full"
                style={{ width: `${longTermPctBar}%` }}
                title="Largo Plazo"
              />
            ) : null}
            {liquidityPctBar > 0 ? (
              <div
                className="bg-sky-400 h-full"
                style={{ width: `${liquidityPctBar}%` }}
                title="Ahorro / Liquidez"
              />
            ) : null}
            {aggressivePctBar > 0 ? (
              <div
                className="bg-amber-400 h-full"
                style={{ width: `${aggressivePctBar}%` }}
                title="Agresivo"
              />
            ) : null}
            {freePctBar > 0 ? (
              <div
                className="bg-gray-600/60 h-full"
                style={{ width: `${freePctBar}%` }}
                title="Disponible libre"
              />
            ) : null}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Gastos: {formatUsd(liveSummary.totalMonthlyExpenses)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Largo Plazo: {formatUsd(liveSummary.longTermMonthly)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              Ahorro: {formatUsd(liveSummary.liquidityMonthly)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Agresivo: {formatUsd(liveSummary.aggressiveMonthly)}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                liveSummary.isOverAllocated ? "text-rose-400" : "text-gray-300"
              }`}
            >
              Disponible: {formatUsd(liveSummary.unallocated)}
            </span>
          </div>
        </div>

        {liveSummary.isOverAllocated ? (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-200">
            Atención: tus gastos recurrentes más tus aportes planificados superan tu sueldo neto
            mensual.
          </div>
        ) : null}

        {salaryMsg ? (
          <div
            className={`rounded-xl p-3 text-xs border ${
              salaryMsg.type === "ok"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                : "bg-rose-500/10 border-rose-500/30 text-rose-200"
            }`}
          >
            {salaryMsg.text}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={disabled || isPending}
          className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-semibold text-xs sm:text-sm transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Guardando..." : "Guardar Plan de Sueldo"}
        </button>
      </form>

      {/* Gestor de Gastos Recurrentes */}
      <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Gastos Recurrentes</h2>
            <p className="text-xs text-gray-400">
              Su suma mensual alimenta automáticamente el Termómetro de Fondo de Emergencia.
            </p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={openNewExpense}
            className="inline-flex items-center gap-1.5 self-start px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-gray-950 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo gasto</span>
          </button>
        </div>

        {expenseFormOpen ? (
          <form
            onSubmit={handleSaveExpense}
            className="rounded-xl bg-[#0b0f14] border border-sky-500/30 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-sky-300">
                {editingExpenseId ? "Editar gasto recurrente" : "Nuevo gasto recurrente"}
              </p>
              <button
                type="button"
                onClick={() => setExpenseFormOpen(false)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] text-gray-400">Nombre</span>
                <input
                  type="text"
                  required
                  value={expName}
                  onChange={(e) => setExpName(e.target.value)}
                  placeholder="Ej: Alquiler, Internet..."
                  className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-gray-400">Categoría</span>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-gray-400">Monto (USD)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-gray-400">Frecuencia</span>
                <select
                  value={expFrequency}
                  onChange={(e) => setExpFrequency(e.target.value as ExpenseFrequency)}
                  className="w-full rounded-lg bg-[#141922] border border-[#232a36] px-3 py-2 text-xs text-white"
                >
                  <option value="monthly">Mensual</option>
                  <option value="annual">Anual (prorrateado)</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-300 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={expEssential}
                  onChange={(e) => setExpEssential(e.target.checked)}
                  className="rounded accent-emerald-500"
                />
                <span>Esencial</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={expActive}
                  onChange={(e) => setExpActive(e.target.checked)}
                  className="rounded accent-sky-500"
                />
                <span>Activo</span>
              </label>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={disabled || isPending}
                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-gray-950 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {isPending ? "Guardando..." : "Guardar gasto"}
              </button>
              <button
                type="button"
                onClick={() => setExpenseFormOpen(false)}
                className="px-3.5 py-2 rounded-lg bg-[#1b222e] text-gray-300 text-xs cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : null}

        {expenseMsg ? (
          <div
            className={`rounded-xl p-3 text-xs border ${
              expenseMsg.type === "ok"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                : "bg-rose-500/10 border-rose-500/30 text-rose-200"
            }`}
          >
            {expenseMsg.text}
          </div>
        ) : null}

        {initialExpenses.length === 0 ? (
          <p className="text-sm text-gray-400">
            Aún no hay gastos recurrentes registrados. Pulsa{" "}
            <strong className="text-white">Nuevo gasto</strong> para añadir tus gastos fijos.
          </p>
        ) : (
          <>
            {liveSummary.totalMonthlyExpenses - liveSummary.essentialMonthlyExpenses > 0 ? (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200">
                Tus gastos no esenciales (
                <strong>
                  {formatUsd(
                    liveSummary.totalMonthlyExpenses -
                      liveSummary.essentialMonthlyExpenses
                  )}
                  /mes
                </strong>
                ) exigen{" "}
                <strong>
                  {formatUsd(
                    ((liveSummary.totalMonthlyExpenses -
                      liveSummary.essentialMonthlyExpenses) *
                      12) /
                      (swr > 0 ? swr : 0.04),
                    0
                  )}
                </strong>{" "}
                extra en tu Meta FIRE.
              </div>
            ) : null}

            <div className="divide-y divide-[#232a36]">
              {initialExpenses.map((exp) => {
                const monthlyEq =
                  exp.frequency === "annual" ? exp.amount / 12 : exp.amount;
                const baseFireContribution = includeAggressiveInFire
                  ? liveSummary.longTermMonthly + liveSummary.aggressiveMonthly
                  : liveSummary.longTermMonthly;
                const fireImpact = exp.is_active
                  ? calculateExpenseFireCost({
                      monthlyAmount: monthlyEq,
                      swr,
                      currentFireBalance,
                      baseMonthlyContribution: baseFireContribution,
                      targetMonthlyExpenses: targetFireMonthlyExpenses,
                      expectedAnnualReturn,
                    })
                  : null;

                return (
                  <div
                    key={exp.id}
                    className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      exp.is_active ? "" : "opacity-55"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-white">{exp.name}</span>
                        <span className="px-2 py-0.5 rounded bg-[#0b0f14] border border-[#232a36] text-[11px] text-gray-300">
                          {exp.category}
                        </span>
                        {exp.is_essential ? (
                          <span className="text-[10px] text-emerald-400 font-medium">
                            Esencial
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-gray-400">
                        {exp.frequency === "annual"
                          ? `${formatUsd(exp.amount)}/año → ${formatUsd(monthlyEq)}/mes`
                          : `${formatUsd(monthlyEq)}/mes`}
                      </p>
                      {fireImpact && fireImpact.extraFireCapitalNeeded > 0 ? (
                        <p className="text-[11px] text-amber-300/90">
                          Costo FIRE: +{formatUsd(fireImpact.extraFireCapitalNeeded, 0)}
                          {fireImpact.monthsDelayed !== null &&
                          fireImpact.monthsDelayed >= 1
                            ? ` • +${
                                fireImpact.monthsDelayed >= 12
                                  ? `${(fireImpact.monthsDelayed / 12).toFixed(1)} años`
                                  : `${fireImpact.monthsDelayed} meses`
                              } hacia FIRE`
                            : ""}
                        </p>
                      ) : null}
                    </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center">
                    <button
                      type="button"
                      disabled={disabled || isPending}
                      onClick={() => handleToggleExpense(exp)}
                      title={exp.is_active ? "Pausar" : "Activar"}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border flex items-center gap-1 cursor-pointer ${
                        exp.is_active
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                          : "bg-[#0b0f14] border-[#232a36] text-gray-400"
                      }`}
                    >
                      <Power className="h-3 w-3" />
                      <span>{exp.is_active ? "Activo" : "Pausado"}</span>
                    </button>

                    <button
                      type="button"
                      disabled={disabled || isPending}
                      onClick={() => openEditExpense(exp)}
                      className="p-1.5 rounded-lg bg-[#0b0f14] border border-[#232a36] text-gray-300 hover:text-sky-300 cursor-pointer"
                      aria-label="Editar gasto"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    {confirmDeleteId === exp.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={disabled || isPending}
                          onClick={() => handleDeleteExpense(exp.id)}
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
                        onClick={() => setConfirmDeleteId(exp.id)}
                        className="p-1.5 rounded-lg bg-[#0b0f14] border border-[#232a36] text-gray-400 hover:text-rose-400 cursor-pointer"
                        aria-label="Eliminar gasto"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
