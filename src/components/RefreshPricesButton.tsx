"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

interface RefreshPricesButtonProps {
  disabled?: boolean;
  lastUpdatedAt?: string | null;
}

export function RefreshPricesButton({
  disabled = false,
  lastUpdatedAt = null,
}: RefreshPricesButtonProps) {
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const router = useRouter();

  async function handleRefresh() {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/prices", { method: "POST" });
      const data = (await res.json()) as {
        prices?: Record<string, { price: number }>;
        errors?: Record<string, string>;
        error?: string;
      };

      if (!res.ok) {
        setFeedback(data.error ?? "No se pudieron actualizar los precios.");
      } else {
        const count = Object.keys(data.prices ?? {}).length;
        const errCount = Object.keys(data.errors ?? {}).length;
        setFeedback(
          errCount > 0
            ? `${count} actualizados, ${errCount} con error.`
            : `${count} precio(s) actualizado(s).`
        );
        router.refresh();
      }
    } catch {
      setFeedback("Error de red al consultar precios.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-start sm:items-end gap-1">
      <div className="flex items-center gap-2">
        {feedback ? <span className="text-xs text-gray-400">{feedback}</span> : null}
        <button
          type="button"
          disabled={disabled || loading}
          onClick={handleRefresh}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#1b222e] hover:bg-[#232c3b] border border-[#2d3646] text-sky-300 disabled:opacity-50 cursor-pointer transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{loading ? "Actualizando..." : "Actualizar precios"}</span>
        </button>
      </div>
      {lastUpdatedAt ? (
        <span className="text-[10px] text-gray-500">
          Última sync: {lastUpdatedAt.slice(0, 16).replace("T", " ")} UTC
        </span>
      ) : null}
    </div>
  );
}
