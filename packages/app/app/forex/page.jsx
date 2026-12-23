"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const PAIRS = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD", "USD/CHF", "NZD/USD"];
const INTERVALS = [
  ["5min", "5M"], ["15min", "15M"], ["1h", "1H"], ["4h", "4H"], ["1day", "1D"],
];

function fmt(value, symbol) {
  if (!Number.isFinite(value)) return "—";
  const digits = symbol?.endsWith("JPY") ? 3 : 5;
  return value.toFixed(digits);
}

function MiniChart({ candles }) {
  const points = useMemo(() => {
    if (!candles?.length) return "";
    const sample = candles.slice(-90);
    const values = sample.map((c) => c.close);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    return values.map((v, i) => {
      const x = (i / Math.max(values.length - 1, 1)) * 100;
      const y = 92 - ((v - min) / range) * 82;
      return `${x},${y}`;
    }).join(" ");
  }, [candles]);
  if (!points) return <div className="forex-chart-empty">Waiting for candle data…</div>;
  return (
    <svg className="forex-chart" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Recent closing prices">
      <defs><linearGradient id="forex-line-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#aab8c8" stopOpacity=".22"/><stop offset="100%" stopColor="#aab8c8" stopOpacity="0"/></linearGradient></defs>
      <polyline points={`0,100 ${points} 100,100`} fill="url(#forex-line-fill)" stroke="none"/>
      <polyline points={points} fill="none" stroke="#dce5ef" strokeWidth="1.25" vectorEffect="non-scaling-stroke"/>
    </svg>
  );
}

export default function ForexPage() {
  const [symbol, setSymbol] = useState("EUR/USD");
  const [interval, setInterval] = useState("15min");
  const [market, setMarket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadMarket = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ symbol, interval, outputsize: "120" });
      const response = await fetch(`/api/forex/market?${params.toString()}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Market data request failed.");
      setMarket(data);
      setLastUpdated(new Date(data.fetchedAt));
    } catch (err) {
      setError(err.message || "Could not load market data.");
      setMarket(null);
    } finally {
      setLoading(false);
    }
  }, [symbol, interval]);

  useEffect(() => {
    loadMarket();
    const timer = setInterval(loadMarket, 60000);
    return () => clearInterval(timer);
  }, [loadMarket]);

  const positive = (market?.change ?? 0) >= 0;
  const latest = market?.latest;

  return (
    <main className="forex-shell">
      <nav className="forex-nav">
        <a href="/" className="forex-brand">TIMEŒ <span>AI / FOREX</span></a>
        <div className="forex-nav-links">
          <a href="#markets">MARKETS</a><a href="#engines">FIVE ENGINES</a><a href="#risk">RISK POLICY</a>
          <span className="forex-mode">PAPER MODE ONLY</span>
        </div>
      </nav>

      <section className="forex-hero">
        <div>
          <div className="forex-eyebrow">TEMPORAL MARKET INTELLIGENCE</div>
          <h1>THE MARKET<br/><span>IS A TIME SERIES.</span></h1>
          <p>AI + Quantitative Models + Temporal Analysis + Risk Controls + Continuous Validation.</p>
        </div>
        <div className="forex-feed-state">
          <span className={`forex-pulse ${market ? "is-live" : ""}`} />
          <b>{market ? "TWELVE DATA CONNECTED" : loading ? "CONNECTING TO TWELVE DATA" : "DATA FEED STATUS"}</b>
          <small>{market ? `Provider response received · ${market.count} candles` : error || "Set TWELVE_DATA_API_KEY in the server environment."}</small>
          <button className="forex-refresh" onClick={loadMarket} disabled={loading}>{loading ? "REFRESHING…" : "REFRESH DATA ↻"}</button>
        </div>
      </section>

      <section className="forex-stats">
        <article><small>SELECTED MARKET</small><strong>{symbol}</strong><span>{market ? "Twelve Data · FX" : "Waiting for provider"}</span></article>
        <article><small>LATEST CLOSE</small><strong>{fmt(latest?.close, symbol)}</strong><span>{latest?.time || "—"}</span></article>
        <article><small>CHANGE VS PRIOR BAR</small><strong className={positive ? "forex-positive" : "forex-negative"}>{market?.change == null ? "—" : `${positive ? "+" : ""}${fmt(market.change, symbol)}`}</strong><span>{market?.changePct == null ? "Not available" : `${market.changePct.toFixed(3)}% · ${positive ? "UP" : "DOWN"}`}</span></article>
        <article><small>LAST PROVIDER UPDATE</small><strong>{lastUpdated ? lastUpdated.toLocaleTimeString() : "—"}</strong><span>Auto refresh every 60 seconds</span></article>
      </section>

      <section className="forex-section" id="markets">
        <div className="forex-section-heading">
          <div><div className="forex-eyebrow">01 / MARKET UNIVERSE</div><h2>LIVE MARKET DATA</h2></div>
          <span>OHLC CANDLES · UTC NORMALIZED</span>
        </div>
        <div className="forex-market-controls">
          <label>INSTRUMENT<select value={symbol} onChange={(e) => setSymbol(e.target.value)}>{PAIRS.map((pair) => <option key={pair}>{pair}</option>)}</select></label>
          <label>TIMEFRAME<select value={interval} onChange={(e) => setInterval(e.target.value)}>{INTERVALS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
          <span className="forex-attribution">{market?.attribution || "Market data provided by Twelve Data"}</span>
        </div>
        <div className="forex-chart-panel">
          <div className="forex-chart-head"><b>{symbol}</b><span>{interval} · {market?.count || 0} bars</span></div>
          <MiniChart candles={market?.candles}/>
          {error && <div className="forex-inline-error">{error}</div>}
        </div>
        <div className="forex-candle-table">
          <div className="forex-candle-row forex-candle-head"><span>TIME (UTC)</span><span>OPEN</span><span>HIGH</span><span>LOW</span><span>CLOSE</span></div>
          {(market?.candles || []).slice(-8).reverse().map((bar) => (
            <div className="forex-candle-row" key={bar.time}>
              <span>{bar.time}</span><span>{fmt(bar.open, symbol)}</span><span>{fmt(bar.high, symbol)}</span><span>{fmt(bar.low, symbol)}</span><span>{fmt(bar.close, symbol)}</span>
            </div>
          ))}
          {!market && <div className="forex-no-bars">No market data loaded. Configure the provider API key to begin.</div>}
        </div>
      </section>

      <section className="forex-section" id="engines">
        <div className="forex-section-heading"><div><div className="forex-eyebrow">02 / DECISION ARCHITECTURE</div><h2>THE FIVE ENGINES</h2></div><span>NO SINGLE MODEL CAN BYPASS THE SYSTEM</span></div>
        <div className="forex-engine-grid">
          {[
            ["01", "AI REASONING", "AWAITING QUANT SNAPSHOT", "Explains evidence and counter-scenarios; cannot set risk."],
            ["02", "QUANTITATIVE", market ? "DATA AVAILABLE" : "AWAITING DATA", "Deterministic indicators, volatility, momentum and expectancy."],
            ["03", "TEMPORAL", market ? "CANDLE HISTORY AVAILABLE" : "AWAITING DATA", "Multi-timeframe context, session behavior and regime transitions."],
            ["04", "RISK CONTROL", "FOUNDATION READY", "Independent sizing and veto rules; paper-only approvals."],
            ["05", "VALIDATION", "AWAITING TEST RUNS", "Backtests, walk-forward checks, calibration and drift monitoring."],
          ].map(([number, name, state, description]) => (
            <article className="forex-engine-card" key={number}><div className="forex-engine-top"><span>{number}</span><small>{state}</small></div><h3>{name}</h3><p>{description}</p></article>
          ))}
        </div>
      </section>

      <section className="forex-section forex-risk-layout" id="risk">
        <div><div className="forex-eyebrow">03 / INDEPENDENT SAFETY LAYER</div><h2>RISK IS A<br/><span>HARD BOUNDARY.</span></h2><p className="forex-muted">These are initial paper-trading policy defaults. The risk engine—not the AI—evaluates every proposed position and can veto it.</p></div>
        <div className="forex-guardrails">
          {[["Risk per paper trade", "0.50%"], ["Daily loss stop", "2.00%"], ["Aggregate open risk", "2.00%"], ["Peak-to-trough halt", "8.00%"]].map(([label, value]) => <div key={label}><span>{label}</span><b>{value}</b></div>)}
          <div className="forex-halt"><b>VETO AUTHORITY: ENABLED</b><span>LIVE EXECUTION: DISABLED</span></div>
        </div>
      </section>
      <footer className="forex-footer"><b>TIMEŒ AI</b><span>RESEARCH FIRST · VALIDATE CONTINUOUSLY · PROTECT CAPITAL</span></footer>
    </main>
  );
}
