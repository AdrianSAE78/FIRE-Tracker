"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Flame,
  LogOut,
  PieChart,
  Settings,
  Wallet,
  AlertTriangle,
} from "lucide-react";
import { AiCopilotDrawer } from "@/components/AiCopilotDrawer";
import { createClient } from "@/lib/supabase/client";

interface AppShellProps {
  children: React.ReactNode;
  configured: boolean;
  userEmail: string | null;
}

const NAV_ITEMS = [
  { href: "/", label: "Inicio", icon: Flame },
  { href: "/budget", label: "Sueldo", icon: Wallet },
  { href: "/portfolio", label: "Portafolio", icon: PieChart },
  { href: "/transactions", label: "Movimientos", icon: ArrowLeftRight },
  { href: "/settings", label: "Ajustes", icon: Settings },
];

export function AppShell({ children, configured, userEmail }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    if (!configured) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#0b0f14] text-gray-100 flex flex-col md:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#11161f] border-r border-[#232a36] p-4 justify-between">
        <div>
          <div className="flex items-center gap-2.5 px-2 py-3 mb-6">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight text-white">FIRE Tracker</p>
              <p className="text-[11px] text-gray-400">Finanzas &amp; Camino a FIRE</p>
            </div>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                      : "text-gray-400 hover:text-gray-100 hover:bg-[#1a212d]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#232a36] space-y-3">
          {userEmail ? (
            <div className="px-2">
              <p className="text-[11px] uppercase tracking-wider text-gray-500">Sesión</p>
              <p className="text-xs text-gray-300 truncate">{userEmail}</p>
            </div>
          ) : null}
          {configured && userEmail ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Cerrar sesión</span>
            </button>
          ) : null}
        </div>
      </aside>

      {/* Top Header Mobile */}
      <header className="md:hidden sticky top-0 z-30 bg-[#0b0f14]/90 backdrop-blur border-b border-[#232a36] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Flame className="h-4 w-4" />
          </div>
          <span className="font-bold text-sm tracking-tight">FIRE Tracker</span>
        </div>
        {configured && userEmail ? (
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Cerrar sesión"
            className="text-xs text-gray-400 hover:text-rose-300 flex items-center gap-1 px-2 py-1 rounded-lg bg-[#141922] border border-[#232a36]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Salir</span>
          </button>
        ) : (
          <Link
            href="/settings"
            className="text-[11px] px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30"
          >
            Setup
          </Link>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-10">
        <div className="max-w-5xl mx-auto px-4 py-5 md:px-8 md:py-8 space-y-6">
          {!configured ? (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-sm space-y-1">
                <p className="font-semibold text-amber-200">
                  Conecta tu Supabase en 5 minutos
                </p>
                <p className="text-amber-100/80 text-xs leading-relaxed">
                  Estás viendo la estructura de la app sin conexión a base de datos. Crea tu
                  proyecto gratuito en Supabase, ejecuta{" "}
                  <code className="px-1 py-0.5 rounded bg-black/30">supabase/schema.sql</code> y
                  agrega tus variables en{" "}
                  <code className="px-1 py-0.5 rounded bg-black/30">.env.local</code> siguiendo{" "}
                  <code className="px-1 py-0.5 rounded bg-black/30">
                    docs/SETUP_SUPABASE_VERCEL.md
                  </code>
                  .
                </p>
              </div>
            </div>
          ) : null}

          {children}
        </div>
      </main>

      {/* Copiloto IA Flotante */}
      <AiCopilotDrawer disabled={!configured || !userEmail} />

      {/* Bottom Navigation Mobile */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#11161f]/95 backdrop-blur border-t border-[#232a36] pb-safe">
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center py-2.5 gap-1 text-[11px] font-medium transition-colors ${
                  active ? "text-sky-400" : "text-gray-400 hover:text-gray-200"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
