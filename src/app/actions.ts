"use server";

import { revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import {
  validateAccountMovementInput,
  validateAssetInput,
  validateDividendInput,
  validateExpenseInput,
  validateFundingTxInput,
  validatePortfolioTargetsInput,
  validateSalaryPlanInput,
  validateSettingsInput,
  type AccountMovementInput,
  type AssetInput,
  type DividendInput,
  type ExpenseInput,
  type FundingTxInput,
  type PortfolioTargetsInput,
  type SalaryPlanInput,
  type SettingsInput,
} from "@/lib/validation";

export type ActionResult = { ok: true } | { ok: false; error: string };

async function getAuthenticatedClient() {
  if (!isSupabaseConfigured()) {
    return {
      ok: false as const,
      error: "Supabase no está configurado todavía.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      error: "Debes iniciar sesión para guardar cambios.",
    };
  }

  return { ok: true as const, supabase, user };
}

function revalidateAll() {
  revalidatePath("/", "layout");
  revalidatePath("/");
  revalidatePath("/budget");
  revalidatePath("/portfolio");
  revalidatePath("/transactions");
  revalidatePath("/settings");
}

export async function toggleAggressiveInFireAction(
  include: boolean
): Promise<ActionResult> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase.from("user_settings").upsert(
    {
      user_id: auth.user.id,
      include_aggressive_in_fire: Boolean(include),
    },
    { onConflict: "user_id" }
  );

  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function updateSettingsAction(
  payload: SettingsInput
): Promise<ActionResult> {
  const parsed = validateSettingsInput(payload);
  if (!parsed.ok) return parsed;

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase.from("user_settings").upsert(
    {
      user_id: auth.user.id,
      ...parsed.data,
    },
    { onConflict: "user_id" }
  );

  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function updatePortfolioTargetsAction(
  payload: PortfolioTargetsInput
): Promise<ActionResult> {
  const parsed = validatePortfolioTargetsInput(payload);
  if (!parsed.ok) return parsed;

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase.from("user_settings").upsert(
    {
      user_id: auth.user.id,
      ...parsed.data,
    },
    { onConflict: "user_id" }
  );

  if (error) {
    if (error.code === "42703") {
      return {
        ok: false,
        error:
          "Falta ejecutar la migración supabase/migrations/20261206_portfolio_targets.sql en Supabase SQL Editor.",
      };
    }
    return { ok: false, error: error.message };
  }

  revalidateAll();
  return { ok: true };
}

export async function saveSalaryPlanAction(
  payload: SalaryPlanInput
): Promise<ActionResult> {
  const parsed = validateSalaryPlanInput(payload);
  if (!parsed.ok) return parsed;

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error: settingsError } = await auth.supabase
    .from("user_settings")
    .upsert(
      {
        user_id: auth.user.id,
        net_monthly_income: parsed.data.netMonthlyIncome,
      },
      { onConflict: "user_id" }
    );

  if (settingsError) return { ok: false, error: settingsError.message };

  const rows = parsed.data.allocations.map((a) => ({
    user_id: auth.user.id,
    bucket: a.bucket,
    mode: a.mode,
    value: a.value,
    notes: a.notes ?? "",
  }));

  const { error: allocError } = await auth.supabase
    .from("salary_allocations")
    .upsert(rows, { onConflict: "user_id,bucket" });

  if (allocError) return { ok: false, error: allocError.message };
  revalidateAll();
  return { ok: true };
}

export async function upsertRecurringExpenseAction(
  payload: ExpenseInput
): Promise<ActionResult> {
  const parsed = validateExpenseInput(payload);
  if (!parsed.ok) return parsed;

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { id, ...fields } = parsed.data;
  if (id) {
    const { error } = await auth.supabase
      .from("recurring_expenses")
      .update(fields)
      .eq("id", id)
      .eq("user_id", auth.user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await auth.supabase
      .from("recurring_expenses")
      .insert({ ...fields, user_id: auth.user.id });
    if (error) return { ok: false, error: error.message };
  }

  revalidateAll();
  return { ok: true };
}

export async function toggleRecurringExpenseAction(
  id: string,
  isActive: boolean
): Promise<ActionResult> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("recurring_expenses")
    .update({ is_active: Boolean(isActive) })
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function deleteRecurringExpenseAction(
  id: string
): Promise<ActionResult> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("recurring_expenses")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function upsertAssetAction(
  payload: AssetInput
): Promise<ActionResult> {
  const parsed = validateAssetInput(payload);
  if (!parsed.ok) return parsed;

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { id, ...fields } = parsed.data;
  if (id) {
    const { error } = await auth.supabase
      .from("assets")
      .update(fields)
      .eq("id", id)
      .eq("user_id", auth.user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await auth.supabase
      .from("assets")
      .insert({ ...fields, user_id: auth.user.id });
    if (error) return { ok: false, error: error.message };
  }

  revalidateAll();
  return { ok: true };
}

export async function toggleAssetActiveAction(
  id: string,
  isActive: boolean
): Promise<ActionResult> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("assets")
    .update({ is_active: Boolean(isActive) })
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function deleteAssetAction(id: string): Promise<ActionResult> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("assets")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) {
    if (error.code === "23503") {
      return {
        ok: false,
        error:
          "Este activo tiene transacciones de compra registradas. Archívalo en lugar de eliminarlo o borra primero sus transacciones.",
      };
    }
    return { ok: false, error: error.message };
  }

  revalidateAll();
  return { ok: true };
}

export async function upsertFundingTransactionAction(
  payload: FundingTxInput
): Promise<ActionResult> {
  const parsed = validateFundingTxInput(payload);
  if (!parsed.ok) return parsed;

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  // Nunca enviar friction_cost_usd ni friction_percentage (son columnas generadas en Postgres)
  const { id, ...fields } = parsed.data;
  if (id) {
    const { error } = await auth.supabase
      .from("funding_transactions")
      .update(fields)
      .eq("id", id)
      .eq("user_id", auth.user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await auth.supabase
      .from("funding_transactions")
      .insert({ ...fields, user_id: auth.user.id });
    if (error) return { ok: false, error: error.message };
  }

  revalidateAll();
  return { ok: true };
}

export async function deleteFundingTransactionAction(
  id: string
): Promise<ActionResult> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("funding_transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function upsertAccountMovementAction(
  payload: AccountMovementInput
): Promise<ActionResult> {
  const parsed = validateAccountMovementInput(payload);
  if (!parsed.ok) return parsed;

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { id, ...fields } = parsed.data;
  if (id) {
    const { error } = await auth.supabase
      .from("account_movements")
      .update(fields)
      .eq("id", id)
      .eq("user_id", auth.user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await auth.supabase
      .from("account_movements")
      .insert({ ...fields, user_id: auth.user.id });
    if (error) return { ok: false, error: error.message };
  }

  revalidateAll();
  return { ok: true };
}

export async function deleteAccountMovementAction(
  id: string
): Promise<ActionResult> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("account_movements")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function upsertDividendAction(
  payload: DividendInput
): Promise<ActionResult> {
  const parsed = validateDividendInput(payload);
  if (!parsed.ok) return parsed;

  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { id, ...fields } = parsed.data;
  if (id) {
    const { error } = await auth.supabase
      .from("dividends")
      .update(fields)
      .eq("id", id)
      .eq("user_id", auth.user.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await auth.supabase
      .from("dividends")
      .insert({ ...fields, user_id: auth.user.id });
    if (error) return { ok: false, error: error.message };
  }

  revalidateAll();
  return { ok: true };
}

export async function deleteDividendAction(id: string): Promise<ActionResult> {
  const auth = await getAuthenticatedClient();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("dividends")
    .delete()
    .eq("id", id)
    .eq("user_id", auth.user.id);

  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}
