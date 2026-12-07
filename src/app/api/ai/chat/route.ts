import { google } from "@ai-sdk/google";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  tool,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  analyzeRecurringExpensesForAi,
  buildSanitizedAiContext,
  isGeminiConfigured,
  simulateAiScenario,
} from "@/lib/ai/context";
import { getDashboardData } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const maxDuration = 30;
export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `Eres "Copiloto FIRE", el asistente financiero analítico integrado dentro de la aplicación FIRE Tracker.

Reglas estrictas:
1. SIEMPRE usa las herramientas disponibles (getFinancialSnapshot, analyzeExpenses, simulateFireScenario) para leer los datos reales del usuario y calcular proyecciones. Nunca inventes cifras ni calcules NPER o porcentajes complejos mentalmente.
2. Todas las cifras monetarias del usuario están estrictamente en dólares estadounidenses (USD, símbolo $), nunca uses euros (€) ni otra divisa.
3. Responde en español, con tono claro, práctico y directo (ideal para leer en pantalla de celular: viñetas cortas, cifras exactas en USD y porcentajes, y 2-3 próximos pasos concretos).
4. Si el Fondo de Emergencia está en estado "critical" (< 3 meses de gastos), recuérdalo como prioridad número 1 antes de sugerir aumentar riesgo o aportes agresivos.
5. Eres un asistente de SOLO LECTURA (v1): no puedes crear ni modificar registros en la base de datos. Si el usuario pide agregar o editar un gasto, aporte o parámetro, indícale amablemente en qué pestaña hacerlo (Sueldo, Portafolio, Movimientos o Ajustes).
6. Cierra aclarando brevemente si diste recomendaciones estratégicas que es orientación analítica basada en sus propios datos, no asesoría financiera regulada.`;

function formatStreamError(error: unknown): string {
  console.error("[Copiloto FIRE] Error en stream de Gemini:", error);
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();

  if (lower.includes("429") || lower.includes("quota") || lower.includes("rate limit")) {
    return "Se alcanzó temporalmente el límite gratuito de Gemini. Intenta de nuevo en unos segundos.";
  }
  if (lower.includes("401") || lower.includes("403") || lower.includes("api key")) {
    return "La clave GOOGLE_GENERATIVE_AI_API_KEY no es válida o no tiene permisos.";
  }
  if (lower.includes("404") || lower.includes("not_found") || lower.includes("no longer available")) {
    return "El modelo de Gemini configurado no está disponible. Verifica GEMINI_MODEL en .env.local.";
  }
  return "No se pudo completar la respuesta con Gemini. Intenta de nuevo.";
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase no está configurado todavía." },
      { status: 503 }
    );
  }

  const data = await getDashboardData();
  if (!data.userId) {
    return NextResponse.json(
      { error: "Debes iniciar sesión para usar el Copiloto FIRE." },
      { status: 401 }
    );
  }

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error:
          "Falta configurar GOOGLE_GENERATIVE_AI_API_KEY en .env.local para activar el Copiloto IA.",
      },
      { status: 503 }
    );
  }

  let body: { messages?: unknown };
  try {
    body = (await request.json()) as { messages?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Cuerpo JSON inválido." },
      { status: 400 }
    );
  }

  if (!Array.isArray(body.messages)) {
    return NextResponse.json(
      { error: "El campo messages debe ser una lista." },
      { status: 400 }
    );
  }

  const trimmedMessages = (body.messages as UIMessage[]).slice(-20);
  const modelId = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  const result = streamText({
    model: google(modelId),
    system: SYSTEM_PROMPT,
    messages: await convertToModelMessages(trimmedMessages),
    stopWhen: isStepCount(5),
    tools: {
      getFinancialSnapshot: tool({
        description:
          "Obtiene el resumen completo y sanitizado de FIRE, presupuesto, fondo de emergencia, ejecución del mes, portafolio, fricción de fondeo y dividendos.",
        inputSchema: z.object({}),
        execute: async () => buildSanitizedAiContext(data),
      }),
      analyzeExpenses: tool({
        description:
          "Audita los gastos recurrentes activos ordenados por impacto, agrupa por categoría, separa esenciales vs discrecionales y calcula cuántos años se ahorran si se recorta 25% o 50% de lo discrecional.",
        inputSchema: z.object({}),
        execute: async () => analyzeRecurringExpensesForAi(data),
      }),
      simulateFireScenario: tool({
        description:
          "Simula un escenario exacto de camino a FIRE (NPER) modificando aporte mensual, retorno anual esperado, gastos objetivo, recorte mensual de gastos redirigido a inversión, SWR o inclusión de activos agresivos.",
        inputSchema: z.object({
          monthlyContribution: z
            .number()
            .min(0)
            .optional()
            .describe("Nuevo aporte mensual FIRE total en USD"),
          expectedAnnualReturnPct: z
            .number()
            .min(-50)
            .max(100)
            .optional()
            .describe("Retorno anual esperado en porcentaje (ej. 8.5 para 8.5%)"),
          targetMonthlyExpenses: z
            .number()
            .min(0)
            .optional()
            .describe("Gastos mensuales objetivo en FIRE en USD"),
          monthlyExpenseCutToInvest: z
            .number()
            .min(0)
            .optional()
            .describe("Recorte mensual de gastos en USD para sumar al aporte FIRE"),
          swrPct: z
            .number()
            .min(1)
            .max(20)
            .optional()
            .describe("Tasa segura de retiro en porcentaje (ej. 4 para 4%)"),
          includeAggressiveInFire: z
            .boolean()
            .optional()
            .describe("Incluir o excluir activos agresivos en el saldo y aporte FIRE"),
        }),
        execute: async (input) => simulateAiScenario(data, input),
      }),
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: formatStreamError,
    }),
  });
}
