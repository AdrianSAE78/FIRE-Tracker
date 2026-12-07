"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Flame, Lock, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function LoginPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!configured) {
      setErrorMsg(
        "Supabase aún no está configurado en .env.local. Revisa docs/SETUP_SUPABASE_VERCEL.md."
      );
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        router.push("/");
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        if (data.session) {
          router.push("/");
          router.refresh();
        } else {
          setInfoMsg(
            "Cuenta creada. Si activaste confirmación por correo en Supabase, revisa tu bandeja; si no, ya puedes iniciar sesión."
          );
          setMode("login");
        }
      }
    } catch {
      setErrorMsg("Error inesperado al conectar con Supabase.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0b0f14] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#141922] border border-[#232a36] p-6 space-y-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Flame className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">FIRE Tracker</h1>
            <p className="text-xs text-gray-400">
              {mode === "login"
                ? "Inicia sesión para ver tu portafolio en la nube"
                : "Crea tu cuenta personal"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0b0f14] border border-[#232a36]">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === "login" ? "bg-[#1b222e] text-white" : "text-gray-400"
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setErrorMsg(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              mode === "register" ? "bg-[#1b222e] text-white" : "text-gray-400"
            }`}
          >
            Crear cuenta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-gray-300">Correo electrónico</span>
            <div className="relative">
              <Mail className="h-4 w-4 text-gray-500 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="w-full rounded-xl bg-[#0b0f14] border border-[#232a36] pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-sky-500"
              />
            </div>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-gray-300">Contraseña</span>
            <div className="relative">
              <Lock className="h-4 w-4 text-gray-500 absolute left-3 top-3" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full rounded-xl bg-[#0b0f14] border border-[#232a36] pl-9 pr-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-sky-500"
              />
            </div>
          </label>

          {errorMsg ? (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-200">
              {errorMsg}
            </div>
          ) : null}

          {infoMsg ? (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs text-emerald-200">
              {infoMsg}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading
              ? "Procesando..."
              : mode === "login"
              ? "Entrar a FIRE Tracker"
              : "Registrar cuenta"}
          </button>
        </form>
      </div>
    </div>
  );
}
