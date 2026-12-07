import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { getDashboardData } from "@/lib/data";
import { calculateFriction } from "@/lib/finance";
import { STRATEGY_LABELS } from "@/lib/format";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CURRENCY_FMT = "$#,##0.00";
const PCT_FMT = "0.00%";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase no está configurado todavía." },
      { status: 503 }
    );
  }

  const data = await getDashboardData();
  if (!data.userId) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "FIRE Tracker";
  workbook.created = new Date();

  const assetNameMap = new Map(data.assets.map((a) => [a.id, a.name]));

  // 1. Hoja: Flujo y Fricción
  const wsFlow = workbook.addWorksheet("Flujo y Fricción");
  wsFlow.columns = [
    { header: "Fecha", key: "date", width: 13 },
    { header: "Activo", key: "asset", width: 22 },
    { header: "Capital Salida (USD)", key: "start", width: 20 },
    { header: "Monto USDT/USDC", key: "crypto", width: 18 },
    { header: "Monto Recibido (Broker)", key: "broker", width: 22 },
    { header: "Comisión Broker ($)", key: "commission", width: 20 },
    { header: "Costo Total de Fricción ($)", key: "frictionUsd", width: 24 },
    { header: "Fricción %", key: "frictionPct", width: 14 },
    { header: "Títulos Comprados", key: "shares", width: 18 },
    { header: "Red Utilizada", key: "network", width: 16 },
    { header: "UID", key: "uid", width: 24 },
    { header: "Wallet Destino", key: "wallet", width: 18 },
    { header: "TXID / Hash", key: "hash", width: 34 },
    { header: "Notas", key: "notes", width: 26 },
  ];
  wsFlow.getRow(1).font = { bold: true };

  for (const tx of data.fundingTransactions) {
    const calc = calculateFriction(
      tx.starting_capital,
      tx.broker_amount_received,
      tx.broker_commission
    );
    const row = wsFlow.addRow({
      date: tx.date,
      asset: assetNameMap.get(tx.asset_id) ?? "",
      start: tx.starting_capital,
      crypto: tx.crypto_amount_received,
      broker: tx.broker_amount_received,
      commission: tx.broker_commission,
      frictionUsd: calc.frictionCostUsd,
      frictionPct: calc.frictionPercentage,
      shares: tx.shares_purchased,
      network: tx.network_used,
      uid: tx.exchange_uid,
      wallet: tx.destination_wallet,
      hash: tx.tx_hash,
      notes: tx.notes,
    });
    row.getCell("start").numFmt = CURRENCY_FMT;
    if (tx.crypto_amount_received !== null) {
      row.getCell("crypto").numFmt = CURRENCY_FMT;
    }
    row.getCell("broker").numFmt = CURRENCY_FMT;
    row.getCell("commission").numFmt = CURRENCY_FMT;
    row.getCell("frictionUsd").numFmt = CURRENCY_FMT;
    row.getCell("frictionPct").numFmt = PCT_FMT;
  }

  wsFlow.addRow([]);
  const flowSummaryRows = [
    ["Total USD Enviados", data.frictionSummary.totalSent, CURRENCY_FMT],
    ["Total USD Perdidos en Fricción", data.frictionSummary.totalFrictionUsd, CURRENCY_FMT],
    ["Neto Invertido", data.frictionSummary.netInvested, CURRENCY_FMT],
    ["Tasa Real de Entrada", data.frictionSummary.realEntryRate, PCT_FMT],
  ] as const;
  for (const [label, val, fmt] of flowSummaryRows) {
    const r = wsFlow.addRow([label, val]);
    r.getCell(1).font = { bold: true };
    r.getCell(2).numFmt = fmt;
  }

  // 2. Hoja: Patrimonio y Dividendos
  const wsPort = workbook.addWorksheet("Patrimonio y Dividendos");
  wsPort.columns = [
    { header: "Categoría", key: "strategy", width: 24 },
    { header: "Activo", key: "name", width: 24 },
    { header: "Ticker", key: "ticker", width: 12 },
    { header: "Plataforma", key: "platform", width: 20 },
    { header: "Propósito", key: "purpose", width: 24 },
    { header: "Títulos", key: "shares", width: 14 },
    { header: "Precio Promedio Compra", key: "avgPrice", width: 22 },
    { header: "Precio Actual", key: "marketPrice", width: 16 },
    { header: "Valor Mercado / Saldo ($)", key: "marketValue", width: 24 },
    { header: "P&L ($)", key: "pnl", width: 16 },
    { header: "% Patrimonio Total", key: "weight", width: 18 },
  ];
  wsPort.getRow(1).font = { bold: true };

  for (const pos of data.positions) {
    const row = wsPort.addRow({
      strategy: STRATEGY_LABELS[pos.asset.strategy],
      name: pos.asset.name,
      ticker: pos.asset.ticker ?? "N/A",
      platform: pos.asset.platform,
      purpose: pos.asset.purpose,
      shares: pos.shares ?? "N/A",
      avgPrice: pos.averagePurchasePrice ?? "N/A",
      marketPrice: pos.marketPrice ?? "N/A",
      marketValue: pos.marketValue,
      pnl: pos.unrealizedPnl,
      weight: pos.portfolioWeightPct,
    });
    if (pos.averagePurchasePrice !== null) {
      row.getCell("avgPrice").numFmt = CURRENCY_FMT;
    }
    if (pos.marketPrice !== null) {
      row.getCell("marketPrice").numFmt = CURRENCY_FMT;
    }
    row.getCell("marketValue").numFmt = CURRENCY_FMT;
    row.getCell("pnl").numFmt = CURRENCY_FMT;
    row.getCell("weight").numFmt = PCT_FMT;
  }

  const totalRow = wsPort.addRow({
    strategy: "TOTAL PATRIMONIO NETO",
    marketValue: data.portfolio.totalNetWorth,
  });
  totalRow.font = { bold: true };
  totalRow.getCell("marketValue").numFmt = CURRENCY_FMT;

  wsPort.addRow([]);
  const divHeader = wsPort.addRow([
    "Fecha de Dividendo",
    "Activo",
    "Monto Recibido ($)",
    "Acciones Compradas",
    "Notas",
  ]);
  divHeader.font = { bold: true };

  for (const div of data.dividends) {
    const r = wsPort.addRow([
      div.date,
      assetNameMap.get(div.asset_id) ?? "",
      div.amount_received,
      div.shares_purchased,
      div.notes,
    ]);
    r.getCell(3).numFmt = CURRENCY_FMT;
  }

  const divSummary = wsPort.addRow([
    "Total Dividendos / YOC Real",
    "",
    data.dividendAnalytics.totalDividends,
    data.dividendAnalytics.totalFreeShares,
    data.dividendAnalytics.yieldOnCost,
  ]);
  divSummary.font = { bold: true };
  divSummary.getCell(3).numFmt = CURRENCY_FMT;
  divSummary.getCell(5).numFmt = PCT_FMT;

  // 3. Hoja: FIRE
  const wsFire = workbook.addWorksheet("FIRE");
  wsFire.columns = [
    { header: "Métrica / Parámetro", key: "metric", width: 34 },
    { header: "Valor", key: "value", width: 22 },
  ];
  wsFire.getRow(1).font = { bold: true };

  const monthlyFireContribution = data.settings.include_aggressive_in_fire
    ? data.budget.longTermMonthly + data.budget.aggressiveMonthly
    : data.budget.longTermMonthly;

  const fireMetrics: Array<[string, number | string, string | null]> = [
    ["Ingreso Neto Mensual", data.settings.net_monthly_income, CURRENCY_FMT],
    ["Gastos Recurrentes Actuales", data.budget.totalMonthlyExpenses, CURRENCY_FMT],
    ["Gastos Objetivo FIRE", data.settings.target_fire_monthly_expenses, CURRENCY_FMT],
    ["Aporte Mensual FIRE", monthlyFireContribution, CURRENCY_FMT],
    ["Savings Rate Real", data.budget.realSavingsRate, PCT_FMT],
    ["Retorno Anual Esperado", data.settings.expected_annual_return, PCT_FMT],
    ["Tasa Segura de Retiro (SWR)", data.settings.safe_withdrawal_rate, PCT_FMT],
    [
      "Incluir Agresivas en FIRE",
      data.settings.include_aggressive_in_fire ? "Sí" : "No",
      null,
    ],
    ["Meta FIRE", data.fireProjection.fireNumber, CURRENCY_FMT],
    ["Saldo Actual FIRE", data.portfolio.fireBalance, CURRENCY_FMT],
    ["Progreso hacia FIRE", data.fireProjection.progressPct / 100, PCT_FMT],
    [
      "Años Estimados (NPER)",
      data.fireProjection.yearsToFire !== null
        ? Number(data.fireProjection.yearsToFire.toFixed(2))
        : "N/A",
      null,
    ],
    ["Fondo de Emergencia Actual", data.emergencyFund.balance, CURRENCY_FMT],
    ["Meses Cubiertos (Emergencia)", Number(data.emergencyFund.monthsCovered.toFixed(2)), null],
  ];

  for (const [metric, val, fmt] of fireMetrics) {
    const r = wsFire.addRow({ metric, value: val });
    if (fmt && typeof val === "number") {
      r.getCell("value").numFmt = fmt;
    }
  }

  // 4. Hoja: Sueldo y Gastos
  const wsBudget = workbook.addWorksheet("Sueldo y Gastos");
  wsBudget.columns = [
    { header: "Nombre", key: "name", width: 26 },
    { header: "Categoría", key: "category", width: 18 },
    { header: "Monto", key: "amount", width: 15 },
    { header: "Frecuencia", key: "frequency", width: 14 },
    { header: "Equivalente Mensual", key: "monthlyEq", width: 20 },
    { header: "Esencial", key: "essential", width: 12 },
    { header: "Activo", key: "active", width: 12 },
  ];
  wsBudget.getRow(1).font = { bold: true };

  for (const exp of data.recurringExpenses) {
    const monthlyEq = exp.frequency === "annual" ? exp.amount / 12 : exp.amount;
    const r = wsBudget.addRow({
      name: exp.name,
      category: exp.category,
      amount: exp.amount,
      frequency: exp.frequency === "annual" ? "Anual" : "Mensual",
      monthlyEq,
      essential: exp.is_essential ? "Sí" : "No",
      active: exp.is_active ? "Sí" : "No",
    });
    r.getCell("amount").numFmt = CURRENCY_FMT;
    r.getCell("monthlyEq").numFmt = CURRENCY_FMT;
  }

  wsBudget.addRow([]);
  const allocHeader = wsBudget.addRow([
    "Regla de Distribución",
    "Modo",
    "Valor",
    "Monto Mensual USD",
  ]);
  allocHeader.font = { bold: true };

  const allocRows: Array<[string, string, number, number]> = [
    [
      "Largo Plazo (ETFs)",
      data.allocations.find((a) => a.bucket === "long_term")?.mode ?? "percentage",
      data.allocations.find((a) => a.bucket === "long_term")?.value ?? 0,
      data.budget.longTermMonthly,
    ],
    [
      "Ahorro / Liquidez",
      data.allocations.find((a) => a.bucket === "liquidity")?.mode ?? "percentage",
      data.allocations.find((a) => a.bucket === "liquidity")?.value ?? 0,
      data.budget.liquidityMonthly,
    ],
    [
      "Inversiones Agresivas",
      data.allocations.find((a) => a.bucket === "aggressive")?.mode ?? "percentage",
      data.allocations.find((a) => a.bucket === "aggressive")?.value ?? 0,
      data.budget.aggressiveMonthly,
    ],
  ];

  for (const [label, mode, val, monthlyUsd] of allocRows) {
    const r = wsBudget.addRow([
      label,
      mode === "percentage" ? "Porcentaje (%)" : "Monto fijo ($)",
      val,
      monthlyUsd,
    ]);
    r.getCell(4).numFmt = CURRENCY_FMT;
  }

  // 5. Hoja: Movimientos Ahorro
  const wsMov = workbook.addWorksheet("Movimientos Ahorro");
  wsMov.columns = [
    { header: "Fecha", key: "date", width: 13 },
    { header: "Cuenta", key: "account", width: 24 },
    { header: "Tipo", key: "type", width: 20 },
    { header: "Monto (USD)", key: "amount", width: 16 },
    { header: "Notas", key: "notes", width: 30 },
  ];
  wsMov.getRow(1).font = { bold: true };

  for (const mov of data.accountMovements) {
    const r = wsMov.addRow({
      date: mov.date,
      account: assetNameMap.get(mov.asset_id) ?? "",
      type: mov.movement_type,
      amount: mov.amount,
      notes: mov.notes,
    });
    r.getCell("amount").numFmt = CURRENCY_FMT;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const today = new Date().toISOString().slice(0, 10);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="FIRE-Tracker-Respaldo-${today}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
