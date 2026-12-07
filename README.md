# FIRE Tracker

Aplicación web responsive y PWA (*mobile-first*) para planificar y monitorear tu camino hacia la independencia financiera (**FIRE**): sueldo, gastos recurrentes, fondo de emergencia, portafolio multi-estrategia (ETFs a largo plazo, ahorros/liquidez, inversiones agresivas y respaldo base), fricción de fondeo y dividendos.

## Stack Tecnológico

- **Frontend / Backend:** Next.js 15 (App Router, TypeScript, Server Actions) + Tailwind CSS v4
- **Gráficos:** Recharts
- **Base de datos y Auth en la nube:** Supabase (PostgreSQL + Row Level Security)
- **Copiloto IA:** Vercel AI SDK + Google Gemini (`@ai-sdk/google`, `GOOGLE_GENERATIVE_AI_API_KEY`)
- **Exportación Excel:** ExcelJS (`/api/export`)
- **Precios de mercado:** Yahoo Finance Chart API con caché en Supabase (`/api/prices`)
- **Pruebas unitarias:** Vitest

## Funcionalidades principales

1. **Inicio FIRE (`/`):**
   - Switch en vivo para incluir o excluir inversiones agresivas del cálculo FIRE.
   - KPIs (`Meta FIRE`, `Saldo Actual FIRE`, `Tiempo Estimado NPER`, `Savings Rate Real`).
   - **Plan de Aporte del Mes:** avance vs meta mensual por estrategia y aviso de prioridad de emergencia.
   - **Simulador "¿Qué pasa si...?":** sliders en tiempo real con gráfico apilado de interés compuesto e hitos (*Escudo de Emergencia*, *Coast FIRE*, *Lean FIRE*, *FIRE*, *Fat FIRE*).
2. **Sueldo, Gastos y Emergencia (`/budget`):**
   - Planificador de sueldo neto (`%` o monto fijo `$`) con barra visual en vivo.
   - CRUD de gastos recurrentes (mensuales y anuales prorrateados) conectados al **Termómetro de Fondo de Emergencia**.
3. **Portafolio (`/portfolio`):**
   - Gestión de activos y cuentas genéricas (`market_asset` y `cash_account`), gráficos de asignación y *Costo Base vs Valor de Mercado*, más actualización de precios en vivo.
4. **Movimientos (`/transactions`):**
   - Registro completo de **Flujo y Fricción**, **Movimientos de Ahorro / Liquidez** y **Dividendos**.
   - **Optimizador de Fricción** (comparativa por red y benchmark de depósito a plazo fijo) y **Efecto Bola de Nieve** (*Yield on Cost* real y acumulado).
5. **Ajustes y Respaldo (`/settings`):**
   - Editor de parámetros FIRE y exportación completa a Excel (`.xlsx`).
6. **Copiloto FIRE IA (Botón flotante):**
   - Asistente de solo lectura con Google Gemini (`/api/ai/chat`) que lee tus datos sanitizados en Supabase y usa el motor `finance.ts` para recomendar próximos pasos, auditar gastos recurrentes y simular escenarios. Requiere `GOOGLE_GENERATIVE_AI_API_KEY`.

## Desarrollo local

1. Instala dependencias:
   ```bash
   npm install
   ```
2. Configura `.env.local` tomando como base `.env.example` y sigue [`docs/SETUP_SUPABASE_VERCEL.md`](docs/SETUP_SUPABASE_VERCEL.md) para inicializar Supabase.
3. Ejecuta en desarrollo:
   ```bash
   npm run dev
   ```
4. Pruebas unitarias y compilación de producción:
   ```bash
   npm test
   npm run build
   ```

## Prototipo anterior

El prototipo inicial en Streamlit/SQLite fue archivado en la rama `legacy-streamlit` y en la carpeta `legacy-streamlit/`.
