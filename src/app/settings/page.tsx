import { AppShell } from "@/components/AppShell";
import { ExportBackupButton } from "@/components/ExportBackupButton";
import { SettingsForm } from "@/components/SettingsForm";
import { getDashboardData } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const data = await getDashboardData();
  const { settings, budget } = data;

  return (
    <AppShell configured={data.configured} userEmail={data.userEmail}>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Ajustes y Respaldo</h1>
        <p className="text-sm text-gray-400">
          Parámetros globales del motor FIRE y estado de conexión en la nube.
        </p>
      </div>

      <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Estado de la Nube (Supabase)</h2>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold border ${
              data.configured
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : "bg-amber-500/15 text-amber-300 border-amber-500/30"
            }`}
          >
            {data.configured ? "Conectado" : "Pendiente de configurar"}
          </span>
        </div>
        <p className="text-xs text-gray-400">
          Usuario actual:{" "}
          <strong className="text-gray-200">{data.userEmail ?? "Sin sesión"}</strong>
        </p>
      </section>

      <SettingsForm
        initialSettings={settings}
        currentMonthlyExpenses={budget.totalMonthlyExpenses}
        disabled={!data.configured || !data.userId}
      />

      <section className="rounded-2xl bg-[#141922] border border-[#232a36] p-5 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            Respaldo de Datos (Excel .xlsx)
          </h2>
          <p className="text-xs text-gray-400">
            Descarga un libro Excel completo con tus hojas de Flujo y Fricción, Patrimonio y
            Dividendos, FIRE, Sueldo/Gastos y Movimientos de Ahorro.
          </p>
        </div>
        <ExportBackupButton disabled={!data.configured || !data.userId} />
      </section>
    </AppShell>
  );
}
