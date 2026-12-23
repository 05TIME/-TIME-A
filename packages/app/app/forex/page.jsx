const guardrails = [
  ["Risk per paper trade", "0.50%"],
  ["Daily loss stop", "2.00%"],
  ["Aggregate open risk", "2.00%"],
  ["Peak-to-trough halt", "8.00%"],
];

const engines = [
  ["01", "AI REASONING", "AWAITING QUANT SNAPSHOT", "Explains evidence and counter-scenarios; cannot set risk."],
  ["02", "QUANTITATIVE", "NOT CONNECTED", "Deterministic indicators, volatility, momentum and expectancy."],
  ["03", "TEMPORAL", "NOT CONNECTED", "Multi-timeframe context, session behavior and regime transitions."],
  ["04", "RISK CONTROL", "FOUNDATION READY", "Independent sizing and veto rules; paper-only approvals."],
  ["05", "VALIDATION", "AWAITING DATA", "Backtests, walk-forward checks, calibration and drift monitoring."],
];

const pairs = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD", "USD/CHF", "NZD/USD"];

export const metadata = {
  title: "TIMEŒ AI Forex",
  description: "Temporal FX analysis, quantitative research and risk-controlled paper trading.",
};

export default function ForexPage() {
  return (
    <main className="forex-shell">
      <nav className="forex-nav">
        <a href="/" className="forex-brand">TIMEŒ <span>AI / FOREX</span></a>
        <div className="forex-nav-links">
          <a href="#markets">MARKETS</a>
          <a href="#engines">FIVE ENGINES</a>
          <a href="#risk">RISK POLICY</a>
          <span className="forex-mode">PAPER MODE ONLY</span>
        </div>
      </nav>

      <section className="forex-hero">
        <div>
          <div className="forex-eyebrow">TEMPORAL MARKET INTELLIGENCE</div>
          <h1>THE MARKET<br /><span>IS A TIME SERIES.</span></h1>
          <p>AI + Quantitative Models + Temporal Analysis + Risk Controls + Continuous Validation.</p>
        </div>
        <div className="forex-feed-state">
          <span className="forex-pulse" />
          <b>DATA FEED NOT CONNECTED</b>
          <small>No live prices or trade signals are being presented.</small>
        </div>
      </section>

      <section className="forex-stats">
        <article><small>MARKET DATA</small><strong>OFFLINE</strong><span>Provider connection required</span></article>
        <article><small>VALIDATED SIGNALS</small><strong>—</strong><span>No validated signal set yet</span></article>
        <article><small>EXECUTION</small><strong>PAPER ONLY</strong><span>Live broker routing disabled</span></article>
        <article><small>MODEL STATUS</small><strong>FOUNDATION</strong><span>Risk primitives implemented</span></article>
      </section>

      <section className="forex-section" id="markets">
        <div className="forex-section-heading">
          <div><div className="forex-eyebrow">01 / MARKET UNIVERSE</div><h2>WATCHLIST</h2></div>
          <span>MAJOR FX PAIRS · FEED PENDING</span>
        </div>
        <div className="forex-watchlist">
          {pairs.map((pair) => (
            <div className="forex-pair" key={pair}>
              <b>{pair}</b><span>—</span><small>WAITING FOR PROVIDER</small>
            </div>
          ))}
        </div>
      </section>

      <section className="forex-section" id="engines">
        <div className="forex-section-heading">
          <div><div className="forex-eyebrow">02 / DECISION ARCHITECTURE</div><h2>THE FIVE ENGINES</h2></div>
          <span>NO SINGLE MODEL CAN BYPASS THE SYSTEM</span>
        </div>
        <div className="forex-engine-grid">
          {engines.map(([number, name, state, description]) => (
            <article className="forex-engine-card" key={number}>
              <div className="forex-engine-top"><span>{number}</span><small>{state}</small></div>
              <h3>{name}</h3><p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="forex-section forex-risk-layout" id="risk">
        <div>
          <div className="forex-eyebrow">03 / INDEPENDENT SAFETY LAYER</div>
          <h2>RISK IS A<br /><span>HARD BOUNDARY.</span></h2>
          <p className="forex-muted">These are initial paper-trading policy defaults. The risk engine—not the AI—evaluates every proposed position and can veto it.</p>
        </div>
        <div className="forex-guardrails">
          {guardrails.map(([label, value]) => (
            <div key={label}><span>{label}</span><b>{value}</b></div>
          ))}
          <div className="forex-halt"><b>VETO AUTHORITY: ENABLED</b><span>Live execution: DISABLED</span></div>
        </div>
      </section>

      <footer className="forex-footer">
        <b>TIMEŒ AI</b><span>RESEARCH FIRST · VALIDATE CONTINUOUSLY · PROTECT CAPITAL</span>
      </footer>
    </main>
  );
}
