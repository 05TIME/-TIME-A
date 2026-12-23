import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INTERVALS = new Set(["1min", "5min", "15min", "30min", "45min", "1h", "2h", "4h", "8h", "1day", "1week", "1month"]);
const SYMBOL_RE = /^[A-Z]{3}\/[A-Z]{3}$/;
const MAX_OUTPUT = 500;
const BASE_URL = "https://api.twelvedata.com";

function providerError(payload, status) {
  const message = payload?.message || payload?.code || "Twelve Data request failed";
  const code = String(payload?.code || "");
  const httpStatus = code === "429" ? 429 : status >= 500 ? 502 : 400;
  return NextResponse.json({
    ok: false,
    provider: "twelvedata",
    error: message,
    providerCode: code || null,
  }, { status: httpStatus, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request) {
  const apiKey = process.env.TWELVE_DATA_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      ok: false,
      provider: "twelvedata",
      error: "Twelve Data is not configured. Add TWELVE_DATA_API_KEY to the server environment.",
      code: "PROVIDER_NOT_CONFIGURED",
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const { searchParams } = new URL(request.url);
  const symbol = (searchParams.get("symbol") || "EUR/USD").toUpperCase();
  const interval = searchParams.get("interval") || "15min";
  const outputsize = Math.min(Math.max(Number.parseInt(searchParams.get("outputsize") || "120", 10) || 120, 1), MAX_OUTPUT);

  if (!SYMBOL_RE.test(symbol)) {
    return NextResponse.json({ ok: false, error: "Use a currency pair in BASE/QUOTE format, e.g. EUR/USD." }, { status: 400 });
  }
  if (!INTERVALS.has(interval)) {
    return NextResponse.json({ ok: false, error: "Unsupported interval." }, { status: 400 });
  }

  const url = new URL(`${BASE_URL}/time_series`);
  url.search = new URLSearchParams({
    symbol,
    interval,
    outputsize: String(outputsize),
    order: "asc",
    timezone: "UTC",
    format: "JSON",
  }).toString();

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", Authorization: `apikey ${apiKey}` },
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
    const payload = await response.json();
    if (!response.ok || payload?.status === "error" || payload?.code || !Array.isArray(payload?.values)) {
      return providerError(payload, response.status);
    }

    const candles = payload.values.map((bar) => ({
      time: bar.datetime,
      open: Number(bar.open),
      high: Number(bar.high),
      low: Number(bar.low),
      close: Number(bar.close),
      volume: bar.volume == null ? null : Number(bar.volume),
    })).filter((bar) =>
      bar.time &&
      [bar.open, bar.high, bar.low, bar.close].every(Number.isFinite) &&
      bar.high >= Math.max(bar.open, bar.close, bar.low) &&
      bar.low <= Math.min(bar.open, bar.close, bar.high)
    );

    if (!candles.length) {
      return NextResponse.json({ ok: false, error: "Provider returned no valid candle data.", code: "EMPTY_SERIES" }, { status: 502 });
    }

    const latest = candles[candles.length - 1];
    const previous = candles.length > 1 ? candles[candles.length - 2] : null;
    const change = previous ? latest.close - previous.close : 0;

    return NextResponse.json({
      ok: true,
      provider: "Twelve Data",
      symbol,
      interval,
      currency: payload.meta?.currency || symbol.split("/")[1],
      exchangeTimezone: payload.meta?.exchange_timezone || "UTC",
      fetchedAt: new Date().toISOString(),
      count: candles.length,
      latest,
      previousClose: previous?.close ?? null,
      change,
      changePct: previous?.close ? (change / previous.close) * 100 : null,
      candles,
      attribution: "Market data provided by Twelve Data",
    }, {
      headers: {
        "Cache-Control": "private, max-age=15, stale-while-revalidate=30",
      },
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError";
    return NextResponse.json({
      ok: false,
      provider: "Twelve Data",
      error: timedOut ? "Twelve Data request timed out. Retry shortly." : "Unable to reach Twelve Data.",
      code: timedOut ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNAVAILABLE",
    }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
