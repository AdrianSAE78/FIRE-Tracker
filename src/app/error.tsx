"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#0b0f14] text-gray-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-2xl bg-[#141922] border border-[#232a36] p-6 space-y-4 text-center">
        <div className="mx-auto h-11 w-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-white">Algo salió mal</h2>
          <p className="text-xs text-gray-400">
            No pudimos cargar esta vista. Verifica tu conexión e inténtalo de nuevo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-gray-950 font-semibold text-xs cursor-pointer transition-colors"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reintentar</span>
        </button>
      </div>
    </div>
  );
}
