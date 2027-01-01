const test = require("node:test");
const assert = require("node:assert/strict");
const { calculatePositionSize, evaluateRisk } = require("../src/risk");

test("calculates position size from stop distance and risk budget", () => {
  const result = calculatePositionSize({
    equity: 10000,
    riskPercent: 0.5,
    entryPrice: 1.1,
    stopPrice: 1.095,
  });
  assert.equal(result.riskAmount, 50);
  assert.ok(Math.abs(result.stopDistance - 0.005) < 1e-12);
  assert.ok(Math.abs(result.units - 10000) < 1e-8);
  assert.ok(Math.abs(result.lots - 0.1) < 1e-12);
});

test("rejects equal entry and stop prices", () => {
  assert.throws(() => calculatePositionSize({
    equity: 10000, riskPercent: 0.5, entryPrice: 1.1, stopPrice: 1.1,
  }), /must differ/);
});

test("approves a paper trade within the configured risk policy", () => {
  const result = evaluateRisk({
    equity: 10000,
    startOfDayEquity: 10000,
    peakEquity: 10200,
    proposedRiskAmount: 40,
    aggregateOpenRiskAmount: 50,
  });
  assert.equal(result.approved, true);
  assert.equal(result.decision, "APPROVE_PAPER_ONLY");
});

test("vetoes a trade that breaches per-trade and aggregate risk limits", () => {
  const result = evaluateRisk({
    equity: 10000,
    startOfDayEquity: 10000,
    peakEquity: 10000,
    proposedRiskAmount: 100,
    aggregateOpenRiskAmount: 150,
  });
  assert.equal(result.approved, false);
  assert.deepEqual(result.reasons, [
    "MAX_RISK_PER_TRADE_EXCEEDED",
    "MAX_AGGREGATE_OPEN_RISK_EXCEEDED",
  ]);
});

test("vetoes new trades after daily loss or drawdown limit is reached", () => {
  const result = evaluateRisk({
    equity: 9100,
    startOfDayEquity: 10000,
    peakEquity: 10000,
    proposedRiskAmount: 25,
    dailyRealizedPnl: -200,
  });
  assert.equal(result.approved, false);
  assert.ok(result.reasons.includes("DAILY_LOSS_LIMIT_REACHED"));
  assert.ok(result.reasons.includes("MAX_DRAWDOWN_LIMIT_REACHED"));
});
