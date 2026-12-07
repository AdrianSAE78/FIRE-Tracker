import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
      };
    }>;
  };
}

async function fetchYahooPrice(ticker: string): Promise<{
  price: number;
  previousClose: number | null;
}> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    ticker
  )}?interval=1d&range=5d`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; FIRETracker/1.0)",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} al consultar ${ticker}`);
  }

  const json = (await response.json()) as YahooChartResponse;
  const meta = json.chart?.result?.[0]?.meta;
  const price = meta?.regularMarketPrice;

  if (typeof price !== "number" || !Number.isFinite(price)) {
    throw new Error(`Precio no disponible para ${ticker}`);
  }

  const prev =
    typeof meta?.chartPreviousClose === "number"
      ? meta.chartPreviousClose
      : typeof meta?.previousClose === "number"
      ? meta.previousClose
      : null;

  return { price, previousClose: prev };
}

async function handlePriceSync(tickersInput: string[]) {
  const uniqueTickers = Array.from(
    new Set(
      tickersInput
        .map((t) => t.trim().toUpperCase())
        .filter((t) => t.length > 0 && /^[A-Z0-9.\-=^]+$/.test(t))
    )
  ).slice(0, 25);

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase no está configurado todavía." },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  let targetTickers = uniqueTickers;
  if (targetTickers.length === 0) {
    const { data: assets } = await supabase
      .from("assets")
      .select("ticker")
      .eq("user_id", user.id)
      .eq("tracking_type", "market_asset")
      .eq("is_active", true);

    targetTickers = Array.from(
      new Set(
        (assets ?? [])
          .map((a) => a.ticker?.trim().toUpperCase())
          .filter((t): t is string => Boolean(t))
      )
    );
  }

  const prices: Record<string, { price: number; previous_close: number | null; updated_at: string }> = {};
  const errors: Record<string, string> = {};

  await Promise.all(
    targetTickers.map(async (ticker) => {
      try {
        const quote = await fetchYahooPrice(ticker);
        const nowIso = new Date().toISOString();

        const { error: upsertError } = await supabase.from("price_cache").upsert(
          {
            ticker,
            price: quote.price,
            previous_close: quote.previousClose,
            updated_at: nowIso,
          },
          { onConflict: "ticker" }
        );

        if (upsertError) {
          errors[ticker] = upsertError.message;
          return;
        }

        prices[ticker] = {
          price: quote.price,
          previous_close: quote.previousClose,
          updated_at: nowIso,
        };
      } catch (err) {
        errors[ticker] = err instanceof Error ? err.message : "Error desconocido";
      }
    })
  );

  return NextResponse.json({ prices, errors });
}

export async function GET(request: NextRequest) {
  const param = request.nextUrl.searchParams.get("tickers") ?? "";
  const tickers = param ? param.split(",") : [];
  return handlePriceSync(tickers);
}

export async function POST(request: NextRequest) {
  let tickers: string[] = [];
  try {
    const body = (await request.json()) as { tickers?: unknown };
    if (Array.isArray(body?.tickers)) {
      tickers = body.tickers.filter((t): t is string => typeof t === "string");
    }
  } catch {
    // Cuerpo vacío -> usa los activos del usuario
  }
  return handlePriceSync(tickers);
}
