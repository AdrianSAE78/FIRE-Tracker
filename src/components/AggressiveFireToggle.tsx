"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleAggressiveInFireAction } from "@/app/actions";

interface AggressiveFireToggleProps {
  initialEnabled: boolean;
  disabled?: boolean;
}

export function AggressiveFireToggle({
  initialEnabled,
  disabled = false,
}: AggressiveFireToggleProps) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleToggle() {
    if (disabled || isPending) return;
    const next = !enabled;
    setEnabled(next);
    setErrorMsg(null);

    startTransition(async () => {
      const res = await toggleAggressiveInFireAction(next);
      if (!res.ok) {
        setEnabled(!next);
        setErrorMsg(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start sm:items-end gap-1">
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        disabled={disabled || isPending}
        onClick={handleToggle}
        className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
          enabled
            ? "bg-amber-500/15 text-amber-200 border-amber-500/40"
            : "bg-[#141922] text-gray-300 border-[#2a3342] hover:border-sky-500/40"
        }`}
      >
        <span
          className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
            enabled ? "bg-amber-400" : "bg-gray-600"
          }`}
        >
          <span
            className={`inline-block h-3 w-3 transform rounded-full bg-gray-950 transition-transform ${
              enabled ? "translate-x-3.5" : "translate-x-0.5"
            }`}
          />
        </span>
        <span>
          Agresivas en FIRE: <strong>{enabled ? "Incluidas" : "Excluidas"}</strong>
        </span>
      </button>
      {errorMsg ? <span className="text-[11px] text-rose-400">{errorMsg}</span> : null}
    </div>
  );
}
