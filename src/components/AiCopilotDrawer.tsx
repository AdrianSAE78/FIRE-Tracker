"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import {
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

interface AiCopilotDrawerProps {
  disabled?: boolean;
}

const QUICK_PROMPTS = [
  "¿Cuál es mi próximo paso este mes?",
  "Audita y optimiza mis gastos recurrentes",
  "Analiza mi fricción de fondeo y portafolio",
  "Simula cómo recortar 5 años hacia FIRE",
];

const TOOL_LABELS: Record<string, { running: string; done: string }> = {
  "tool-getFinancialSnapshot": {
    running: "Leyendo tu resumen FIRE...",
    done: "Resumen FIRE consultado",
  },
  "tool-analyzeExpenses": {
    running: "Auditando gastos recurrentes...",
    done: "Gastos auditados",
  },
  "tool-simulateFireScenario": {
    running: "Calculando simulación FIRE...",
    done: "Simulación completada",
  },
};

function renderInlineBold(text: string) {
  const segments = text.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith("**") && seg.endsWith("**") && seg.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{seg}</span>;
  });
}

function FormattedAiText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5 text-xs sm:text-[13px] leading-relaxed text-gray-200">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={i} className="h-1" />;
        }
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="text-emerald-400 mt-0.5">•</span>
              <span className="flex-1">{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

function formatErrorMessage(err: Error | undefined): string | null {
  if (!err) return null;
  const raw = err.message?.trim();
  if (!raw) return "No se pudo conectar con el Copiloto IA.";
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) return parsed.error;
  } catch {
    // No es JSON, usar texto directo
  }
  return raw;
}

export function AiCopilotDrawer({ disabled = false }: AiCopilotDrawerProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/ai/chat" }),
    []
  );

  const {
    messages,
    sendMessage,
    status,
    stop,
    error,
    setMessages,
    clearError,
  } = useChat({ transport });

  const isBusy = status === "streaming" || status === "submitted";
  const friendlyError = formatErrorMessage(error);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open]);

  function handleSendText(text: string) {
    const clean = text.trim();
    if (!clean || isBusy || disabled) return;
    clearError();
    void sendMessage({ text: clean });
    setInput("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    handleSendText(input);
  }

  return (
    <>
      {/* Botón flotante */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        aria-label="Abrir Copiloto IA"
        className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-emerald-500 to-sky-400 text-gray-950 font-bold text-xs shadow-lg shadow-emerald-950/50 hover:brightness-110 transition-all disabled:opacity-45 cursor-pointer"
      >
        <Sparkles className="h-4 w-4" />
        <span className="sm:hidden">IA</span>
        <span className="hidden sm:inline">Copiloto IA</span>
      </button>

      {/* Drawer / Bottom-sheet */}
      {open ? (
        <div className="fixed inset-0 z-50 flex justify-end items-end md:items-stretch">
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            aria-hidden="true"
          />

          <section
            role="dialog"
            aria-label="Copiloto FIRE"
            className="relative z-10 w-full h-[84dvh] md:h-auto md:w-[430px] md:m-4 rounded-t-3xl md:rounded-2xl bg-[#11161f] border border-[#232a36] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Cabecera */}
            <header className="px-4 py-3.5 border-b border-[#232a36] flex items-center justify-between gap-2 bg-[#141922]">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white leading-tight">
                    Copiloto FIRE
                  </h2>
                  <p className="text-[11px] text-gray-400">
                    Gemini • Solo lectura
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {messages.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      stop();
                      clearError();
                      setMessages([]);
                    }}
                    title="Nueva charla"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0b0f14] border border-[#232a36] text-[11px] text-gray-300 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Nueva</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Cerrar Copiloto"
                  className="p-1.5 rounded-lg bg-[#0b0f14] border border-[#232a36] text-gray-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Zona de mensajes */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 ? (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#141922] border border-[#232a36] p-4 space-y-1.5">
                    <p className="text-xs font-semibold text-emerald-300">
                      ¿En qué te ayudo hoy?
                    </p>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      Leo tus datos reales de Supabase y uso tu motor matemático FIRE para
                      darte recomendaciones, auditar gastos y simular escenarios sin alterar
                      tus registros.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-medium text-gray-400 px-1">
                      Consultas rápidas
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {QUICK_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          disabled={disabled || isBusy}
                          onClick={() => handleSendText(prompt)}
                          className="text-left px-3.5 py-2.5 rounded-xl bg-[#141922] hover:bg-[#1b222e] border border-[#232a36] hover:border-sky-500/40 text-xs text-gray-200 transition-colors cursor-pointer"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                messages.map((message) => {
                  const isUser = message.role === "user";
                  return (
                    <div
                      key={message.id}
                      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 space-y-2 ${
                          isUser
                            ? "bg-sky-500/20 border border-sky-500/30 text-white text-xs sm:text-[13px]"
                            : "bg-[#141922] border border-[#232a36]"
                        }`}
                      >
                        {message.parts.map((part, idx) => {
                          if (part.type === "text") {
                            return isUser ? (
                              <p key={idx} className="whitespace-pre-wrap">
                                {part.text}
                              </p>
                            ) : (
                              <FormattedAiText key={idx} text={part.text} />
                            );
                          }

                          if (part.type.startsWith("tool-")) {
                            const meta = TOOL_LABELS[part.type] ?? {
                              running: "Consultando datos...",
                              done: "Datos consultados",
                            };
                            const done =
                              "state" in part && part.state === "output-available";
                            return (
                              <div
                                key={idx}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0b0f14] border border-[#232a36] text-[11px] text-gray-300"
                              >
                                {done ? (
                                  <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                                ) : (
                                  <Loader2 className="h-3 w-3 text-sky-400 animate-spin" />
                                )}
                                <span>{done ? meta.done : meta.running}</span>
                              </div>
                            );
                          }

                          return null;
                        })}
                      </div>
                    </div>
                  );
                })
              )}

              {isBusy ? (
                <div className="flex items-center gap-2 text-xs text-gray-400 px-1">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
                  <span>Analizando tus números...</span>
                </div>
              ) : null}

              {friendlyError ? (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-200">
                  {friendlyError}
                </div>
              ) : null}

              <div ref={scrollEndRef} />
            </div>

            {/* Formulario inferior */}
            <form
              onSubmit={handleSubmit}
              className="p-3 border-t border-[#232a36] bg-[#141922] space-y-2 pb-safe"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={disabled || isBusy}
                  placeholder="Pregunta sobre tus gastos, aportes o FIRE..."
                  className="flex-1 rounded-xl bg-[#0b0f14] border border-[#232a36] px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-sky-500"
                />

                {isBusy ? (
                  <button
                    type="button"
                    onClick={() => stop()}
                    aria-label="Detener respuesta"
                    className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                  >
                    <Square className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={disabled || !input.trim()}
                    aria-label="Enviar mensaje"
                    className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-gray-950 disabled:opacity-45 cursor-pointer transition-colors"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </div>

              <p className="text-[10px] text-gray-500 text-center">
                Orientación analítica basada en tus datos; no es asesoría financiera regulada.
              </p>
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}
