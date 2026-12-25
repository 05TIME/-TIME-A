# Twelve Data Forex Integration

## Environment

Set `TWELVE_DATA_API_KEY` in the deployment environment for the Next.js app (Vercel Project Settings → Environment Variables). Keep it server-only: do not use a `NEXT_PUBLIC_` prefix and do not commit a real key.

For local development, add it to `packages/app/.env.local`.

## API route

`GET /api/forex/market?symbol=EUR/USD&interval=15min&outputsize=120`

- Calls Twelve Data `/time_series` from the server.
- Supports the provider's documented intervals: 1min, 5min, 15min, 30min, 45min, 1h, 2h, 4h, 8h, 1day, 1week, 1month.
- Caps requested history at 500 bars.
- Requests UTC timestamps and ascending order.
- Normalizes OHLC values to numbers and rejects malformed candles.
- Returns provider errors without exposing the API key.
- Uses a short private cache; the UI refreshes once per minute.

## Dashboard

Open `/forex`, select a major pair and timeframe, and refresh market data. The page shows the latest close, change from the prior bar, recent close-price trace, and recent OHLC candles.

## Plan and licensing notes

Twelve Data's Basic plan currently documents 8 API credits per minute and 800 per day. The time-series endpoint costs 1 credit per symbol. The dashboard's one-pair, 60-second refresh is designed to stay modest, but check usage and plan limits before adding many simultaneous pairs or tighter polling.

Basic is for evaluation/internal use and is not licensed for commercial display. Before showing Twelve Data prices to external customers or the public, confirm the correct commercial plan, territorial permissions, and redistribution terms with Twelve Data.

## Safety boundary

This integration is market data only. It does not create trading signals, connect to a broker, or execute orders. Live trading remains disabled.
