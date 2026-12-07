import type { AssetStrategy } from "@/types/database";

export function formatUsd(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatPct(decimalRatio: number, decimals = 2): string {
  const safe = Number.isFinite(decimalRatio) ? decimalRatio : 0;
  return `${(safe * 100).toFixed(decimals)}%`;
}

export function formatShares(shares: number): string {
  const safe = Number.isFinite(shares) ? shares : 0;
  return safe.toFixed(5).replace(/\.?0+$/, "");
}

export const STRATEGY_LABELS: Record<AssetStrategy, string> = {
  long_term: "Largo Plazo (FIRE)",
  aggressive: "Agresivo",
  liquidity: "Ahorro / Liquidez",
  backup: "Respaldo Base (No FIRE)",
};

export const STRATEGY_COLORS: Record<AssetStrategy, string> = {
  long_term: "#10B981",
  aggressive: "#F59E0B",
  liquidity: "#38BDF8",
  backup: "#6B7280",
};
