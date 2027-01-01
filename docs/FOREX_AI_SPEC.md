# TIMEŒ AI Forex — Technical Specification

**Status:** Foundation / paper-trading first  
**Product equation:** AI + Quantitative Models + Temporal Analysis + Risk Controls + Continuous Validation  
**Canonical repository:** `05TIME/-TIME-A`  
**Implementation branch:** `forex-ai-foundation`

## 1. Product objective

Build a research and decision-support system for FX markets. TIMEŒ AI must measure market conditions, form testable hypotheses, quantify uncertainty, enforce independent risk limits, and continuously compare model expectations with realized outcomes.

It is not a promise of profitable predictions. It must be useful when the correct decision is **NO TRADE**.

## 2. Non-negotiable principles

1. Quantitative calculations—not an LLM—own numeric indicators, probabilities, sizing, and risk checks.
2. The LLM may explain approved structured results and propose hypotheses; it cannot alter prices, risk limits, position sizes, or validation outcomes.
3. Risk controls are deterministic, server-side, independently testable, and capable of vetoing every signal.
4. No look-ahead bias: features for a decision at time *t* may use only data available at or before *t*.
5. Candles are timestamped in UTC; source, instrument, timeframe, and data-quality status travel with every record.
6. Backtests include spread, commissions, slippage, swap/financing, and execution assumptions.
7. Every model, feature set, strategy configuration, and risk-policy version is recorded with each decision.
8. Live order execution is disabled in v1. Start with historical replay and paper trading.
9. Missing, stale, contradictory, or low-quality data means **NO TRADE**.
10. Never expose broker credentials or Supabase service credentials to the browser.

## 3. V1 scope

### Included
- FX watchlist and pair detail pages.
- OHLC candle ingestion through a provider adapter.
- Multi-timeframe features and market-regime classification.
- Deterministic strategy signals with entry/invalidity/exit hypotheses.
- Probability calibration and uncertainty reporting where enough validated data exists.
- Independent position sizing and risk veto.
- Historical backtesting, walk-forward evaluation, and paper trading.
- Trade journal, model/version audit trail, and performance dashboard.
- Alerts for validated setups and risk events.

### Excluded from v1
- Live broker orders or autonomous execution.
- Claims of guaranteed accuracy or profit.
- Copy trading, social trading, leverage promotion, or martingale/grid recovery.
- LLM-generated prices, synthetic historical candles, or unverified win-rate claims.

## 4. System architecture

```text
FX DATA PROVIDERS
  -> Provider adapters / normalizer
  -> Data quality + freshness gate
  -> Immutable OHLCV / quote store
  -> Feature calculation
  -> Quantitative strategy models
  -> Temporal / regime engine
  -> Signal candidate
  -> Independent risk engine (approve / veto)
  -> Paper execution simulator
  -> Trade + event ledger
  -> Validation / calibration / drift monitors
  -> Dashboard, explanations, alerts
                 ^
                 | versioned feedback (never auto-relax risk)
              AI explanation layer
```

### Application layers
- **Web:** Next.js app package; Forex workspace under a dedicated route/feature boundary.
- **Quant engine:** deterministic, provider-agnostic calculations and risk rules.
- **API/worker:** authenticated server endpoints and scheduled ingestion/evaluation jobs.
- **Persistence:** existing TIMEOE LIVE Supabase project, using separate `forex_*` tables and RLS policies. No changes to existing business tables.
- **Realtime:** publish only safe, user-authorized market/signal/paper-trade events.
- **Secrets:** provider keys and Supabase secret key remain server-side.

## 5. Five engines

### A. AI reasoning engine
Input: versioned market snapshot, quant features, regime label, signal candidate, risk decision, and validation metrics.  
Output: concise explanation, evidence references, counter-scenario, uncertainty, and explicit NO TRADE rationale when applicable.

The LLM must return schema-validated JSON. It cannot write to broker APIs, override the risk engine, or invent missing data.

### B. Quantitative engine
Initial feature families:
- Returns and log returns.
- EMA/SMA trend structure.
- RSI and MACD momentum.
- ATR and realized volatility.
- Bollinger bandwidth / range compression.
- Rolling highs/lows and breakout distance.
- Spread, session, and liquidity proxies when supplied by the provider.
- Cross-pair correlation only when synchronized observations are available.

Every feature has a definition, lookback, source timestamp, warm-up requirement, and version.

### C. Temporal engine
- Timeframes: 5m, 15m, 1h, 4h, 1d (configurable).
- Regimes: trend, range, volatility expansion, volatility contraction, transition, and unknown.
- Session context: Asia, London, New York, and overlap, computed with daylight-saving-aware IANA zones.
- Higher-timeframe context must use only completed candles.
- Regime transitions and feature stability are measured over rolling windows.
- Unknown regime or insufficient history blocks a trade candidate.

### D. Risk engine
V1 policy defaults are conservative starting configuration, not trading advice:
- Maximum planned risk per paper trade: 0.5% of equity.
- Maximum daily loss: 2% of start-of-day equity.
- Maximum aggregate open risk: 2% of equity.
- Maximum peak-to-trough drawdown: 8%; breach halts new paper entries pending review.
- No position without a defined stop/invalidity level.
- Reject stale quotes, invalid stop distance, unsupported instruments, oversized exposure, or breached limits.
- Limits are server-side, versioned, auditable, and cannot be changed by the AI layer.

### E. Continuous validation engine
- Unit and property tests for features, signals, sizing, and risk policies.
- Chronological train/validation/test splits.
- Rolling walk-forward evaluation and out-of-sample holdout.
- Paper trading before any live-trading discussion.
- Metrics: expectancy, profit factor, max drawdown, Sharpe/Sortino (with stated assumptions), win/loss distribution, turnover, costs, Brier score/log loss and calibration for probabilistic forecasts.
- Monitor feature drift, prediction drift, fill/slippage drift, and live-vs-backtest divergence.
- A model is not promoted because of one profitable window; promotion requires minimum sample size, stability, cost-aware performance, and human approval.

## 6. Data contracts

### Market bar
`instrument, timeframe, open_time, close_time, open, high, low, close, volume?, bid?, ask?, source, received_at, is_complete, quality_status`

Uniqueness: `(source, instrument, timeframe, open_time)`. Validate OHLC consistency, monotonic timestamps, duplicates, gaps, and freshness.

### Signal candidate
`instrument, direction, timeframe, created_at, valid_until, entry_zone, stop_level, target_levels, model_version, feature_version, regime, probability?, uncertainty, rationale_codes`

A probability is omitted until calibrated and sample-qualified. It is never a decorative confidence score.

### Risk decision
`candidate_id, policy_version, decision, reasons[], equity_snapshot, proposed_risk_amount, max_allowed_risk_amount, evaluated_at`

Only the risk engine may create an approval decision.

## 7. Supabase data model (separate namespace)

Proposed tables, all user/tenant scoped and RLS protected:
- `forex_watchlists`
- `forex_market_bars`
- `forex_quotes`
- `forex_feature_snapshots`
- `forex_model_versions`
- `forex_signal_candidates`
- `forex_risk_decisions`
- `forex_paper_accounts`
- `forex_paper_orders`
- `forex_paper_trades`
- `forex_validation_runs`
- `forex_audit_events`

Market data may be shared/cacheable, but user watchlists, account equity, paper orders, and trades must be isolated by authenticated owner/tenant. No migration is applied to production until reviewed and tested against a staging project.

## 8. API boundaries

- `GET /api/forex/watchlist`
- `GET /api/forex/market/:instrument`
- `GET /api/forex/signals`
- `POST /api/forex/backtests`
- `POST /api/forex/paper/orders`
- `GET /api/forex/paper/performance`
- `GET /api/forex/validation/:modelVersion`

Every write is authenticated, tenant-scoped, idempotent where appropriate, and audit logged. Paper order endpoints must reject any request that attempts to select a live account or broker.

## 9. Dashboard information architecture

1. **Overview:** market status, watchlist, data freshness, active regime, validated setups, risk status.
2. **Markets:** pair chart, multi-timeframe context, spreads, features, session.
3. **Signals:** candidate, evidence, invalidation, expiry, uncertainty, risk veto/approval.
4. **Risk cockpit:** equity, daily loss, open risk, drawdown, hard limits, halt state.
5. **Paper desk:** simulated orders, fills, open positions, trade journal.
6. **Research lab:** strategy versions, backtests, walk-forward and out-of-sample results.
7. **Validation:** calibration, drift, sample sizes, model promotion history.
8. **Audit:** immutable decision and configuration events.

## 10. Delivery phases and acceptance gates

### Phase 0 — Foundation (this branch)
- Specification and package boundary.
- Pure deterministic risk primitives with unit tests.
- No database mutation, provider connection, or broker execution.

### Phase 1 — Market data + dashboard
- Provider adapter contract, historical data import, quality/freshness checks.
- Read-only market overview and pair detail.
- Acceptance: reproducible candle data, UTC correctness, and stale-data blocking.

### Phase 2 — Quant + temporal
- Versioned feature pipeline and regime classifier.
- Acceptance: deterministic replay; no look-ahead tests pass.

### Phase 3 — Backtest + validation
- Cost-aware event-driven simulator, walk-forward and holdout reports.
- Acceptance: known-answer fixtures pass and all metrics disclose assumptions/sample size.

### Phase 4 — Risk + paper trading
- Independent risk service and simulated order lifecycle.
- Acceptance: veto tests pass; no live broker route or credentials exist in the product.

### Phase 5 — AI explanation + alerts
- Evidence-grounded explanations and alert rules.
- Acceptance: AI cannot alter structured outputs or risk decisions; unsupported claims are rejected.

### Phase 6 — Controlled live integration review
Only after sufficient paper evidence, security review, regulatory review, and explicit user approval. Live execution is a separate project gate, not an automatic consequence of v1.

## 11. Initial engineering decisions

- Keep Forex isolated inside `packages/forex-engine` and a dedicated Next.js feature route.
- Use the existing TIMEŒ monorepo and TIMEOE LIVE Supabase project, with new isolated `forex_*` tables only after migration review.
- Use a provider adapter so market-data vendors can be changed without rewriting quant logic.
- Keep all v1 trading activity simulated.
- Record timestamps in UTC and store all model/policy versions with decisions.
