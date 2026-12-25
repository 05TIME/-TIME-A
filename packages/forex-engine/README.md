# TIMEŒ Forex Engine

Provider-agnostic deterministic primitives for the TIMEŒ AI Forex research and paper-trading system.

## Current foundation

- Position sizing from equity, risk budget, stop distance, and quote-to-account conversion.
- Independent risk gate for per-trade risk, daily loss, aggregate open risk, and peak-to-trough drawdown.
- Risk approvals are explicitly paper-only.

## Run tests

From this directory:

```sh
npm test
```

No broker execution, market-data network calls, or AI-generated numeric decisions are implemented here.
