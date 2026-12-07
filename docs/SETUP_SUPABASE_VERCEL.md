# Guía rápida: Conectar Supabase y desplegar en Vercel (Gratis)

Esta guía toma ~5 minutos y te deja **FIRE Tracker** funcionando en la nube y listo para instalar en tu celular como PWA.

---

## 1. Crear proyecto en Supabase
1. Entra a [supabase.com](https://supabase.com/) e inicia sesión (puedes usar tu cuenta de GitHub).
2. Haz clic en **New Project**.
   - **Name:** `fire-tracker`
   - **Database Password:** guarda una contraseña segura.
   - **Region:** elige la más cercana (por ejemplo, US East).
3. Espera ~1 minuto a que termine de aprovisionarse.

## 2. Crear tablas y reglas de seguridad (RLS)
1. En el menú izquierdo de Supabase, abre **SQL Editor** > **New query**.
2. Copia y pega todo el contenido de [`supabase/schema.sql`](../supabase/schema.sql) y presiona **Run**.
3. Debe terminar con éxito (`Success. No rows returned`).

## 3. Configurar tus variables locales (`.env.local`)
1. En Supabase ve a **Project Settings** (ícono de engranaje) > **API** (o **Data API** / **API Keys**).
2. Copia:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public key**
3. En la raíz del proyecto (`d:\Proyectos\FIRE-Tracker`), crea el archivo `.env.local` tomando como base `.env.example`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto-real.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key-real
   ```
   *(El archivo `.env.local` está en `.gitignore` y nunca se sube a GitHub).*

## 4. Crear tu cuenta e importar tus datos del Excel
1. Inicia la app en local:
   ```powershell
   npm run dev
   ```
2. Abre `http://localhost:3000`, ve a la pestaña **Crear cuenta** en `/login` y regístrate con tu correo y contraseña.
   - *Tip:* si Supabase te pide confirmar el correo y no quieres esperar el email, en Supabase > **Authentication** > **Providers** > **Email** puedes desactivar temporalmente *Confirm email* o confirmar tu usuario manualmente en **Authentication** > **Users**.
3. Ya creado tu usuario, abre nuevamente **SQL Editor** en Supabase, pega el contenido de tu archivo local `supabase/seed_personal.sql` (también está ignorado por Git para proteger tu privacidad) y presiona **Run**.
4. Recarga `http://localhost:3000`: ya verás tus 3 fondeos de `VOO`, tu saldo de ahorro, tus dividendos y tus métricas FIRE reales.

## 5. Desplegar en Vercel para abrir desde el celular
1. Sube tus cambios a tu repositorio en GitHub (`git push`).
2. Entra a [vercel.com](https://vercel.com/), inicia sesión con GitHub y haz clic en **Add New... > Project**.
3. Importa `FIRE-Tracker`.
4. En **Environment Variables**, agrega las variables de `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GOOGLE_GENERATIVE_AI_API_KEY`
5. Presiona **Deploy**. En ~1 minuto tendrás tu URL HTTPS (ej. `https://fire-tracker-xxx.vercel.app`).
6. **Instalar en tu celular como app (PWA):**
   - **Android (Chrome):** abre la URL > menú `⋮` > **Añadir a pantalla de inicio / Instalar aplicación**.
   - **iPhone (Safari):** abre la URL > botón **Compartir** > **Agregar a inicio**.

---

## 6. Activar Copiloto FIRE IA (Google Gemini - Gratis)
1. Entra a [Google AI Studio](https://aistudio.google.com/apikey) e inicia sesión con tu cuenta de Google.
2. Haz clic en **Create API key** y copia la clave generada.
3. Agrégala en tu archivo local `.env.local` (y en **Vercel > Settings > Environment Variables** cuando despliegues):
   ```env
   GOOGLE_GENERATIVE_AI_API_KEY=tu-clave-real
   ```
4. *(Opcional)* Si deseas cambiar el modelo por defecto (`gemini-3.5-flash-lite`), define `GEMINI_MODEL`.
5. Reinicia `npm run dev` y pulsa el botón flotante **Copiloto IA** en la esquina inferior derecha.
