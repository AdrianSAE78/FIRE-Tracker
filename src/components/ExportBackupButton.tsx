"use client";

import { useState } from "react";
import { Download } from "lucide-react";

interface ExportBackupButtonProps {
  disabled?: boolean;
}

export function ExportBackupButton({ disabled = false }: ExportBackupButtonProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleExport() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/export", { method: "GET" });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(err.error ?? "No se pudo generar el respaldo Excel.");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const today = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `FIRE-Tracker-Respaldo-${today}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg("Error de red al descargar el archivo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={disabled || loading}
        onClick={handleExport}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-gray-950 font-semibold text-xs sm:text-sm transition-colors disabled:opacity-50 cursor-pointer"
      >
        <Download className="h-4 w-4" />
        <span>{loading ? "Generando Excel..." : "Descargar respaldo Excel (.xlsx)"}</span>
      </button>
      {errorMsg ? <p className="text-xs text-rose-400">{errorMsg}</p> : null}
    </div>
  );
}
