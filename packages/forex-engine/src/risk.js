const DEFAULT_RISK_LIMITS = Object.freeze({
  maxRiskPerTradePct: 0.5,
  maxDailyLossPct: 2,
  maxAggregateOpenRiskPct: 2,
  maxDrawdownPct: 8,
});

function finitePositive(value, name) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new TypeError(`${name} must be a finite number greater than zero`);
  }
}

function calculatePositionSize({
  equity,
  riskPercent,
  entryPrice,
  stopPrice,
  quoteToAccountRate = 1,
  unitsPerLot = 100000,
}) {
  finitePositive(equity, "equity");
  finitePositive(riskPercent, "riskPercent");
  finitePositive(entryPrice, "entryPrice");
  finitePositive(stopPrice, "stopPrice");
  finitePositive(quoteToAccountRate, "quoteToAccountRate");
  finitePositive(unitsPerLot, "unitsPerLot");

  if (entryPrice === stopPrice) {
    throw new RangeError("entryPrice and stopPrice must differ");
  }

  const stopDistance = Math.abs(entryPrice - stopPrice);
  const riskAmount = equity * (riskPercent / 100);
  const units = riskAmount / (stopDistance * quoteToAccountRate);

  return Object.freeze({
    riskAmount,
    stopDistance,
    units,
    lots: units / unitsPerLot,
  });
}

function evaluateRisk({
  equity,
  startOfDayEquity,
  peakEquity,
  proposedRiskAmount,
  aggregateOpenRiskAmount = 0,
  dailyRealizedPnl = 0,
  dailyUnrealizedPnl = 0,
  limits = DEFAULT_RISK_LIMITS,
}) {
  finitePositive(equity, "equity");
  finitePositive(startOfDayEquity, "startOfDayEquity");
  finitePositive(peakEquity, "peakEquity");
  finitePositive(proposedRiskAmount, "proposedRiskAmount");

  for (const [name, value] of Object.entries({
    aggregateOpenRiskAmount, dailyRealizedPnl, dailyUnrealizedPnl,
  })) {
    if (!Number.isFinite(value)) throw new TypeError(`${name} must be finite`);
  }

  const policy = { ...DEFAULT_RISK_LIMITS, ...limits };
  const reasons = [];
  const dailyLossPct = Math.max(
    0,
    -((dailyRealizedPnl + dailyUnrealizedPnl) / startOfDayEquity) * 100,
  );
  const drawdownPct = Math.max(0, ((peakEquity - equity) / peakEquity) * 100);
  const proposedRiskPct = (proposedRiskAmount / equity) * 100;
  const aggregateRiskPct =
    ((aggregateOpenRiskAmount + proposedRiskAmount) / equity) * 100;

  if (proposedRiskPct > policy.maxRiskPerTradePct) reasons.push("MAX_RISK_PER_TRADE_EXCEEDED");
  if (dailyLossPct >= policy.maxDailyLossPct) reasons.push("DAILY_LOSS_LIMIT_REACHED");
  if (aggregateRiskPct > policy.maxAggregateOpenRiskPct) reasons.push("MAX_AGGREGATE_OPEN_RISK_EXCEEDED");
  if (drawdownPct >= policy.maxDrawdownPct) reasons.push("MAX_DRAWDOWN_LIMIT_REACHED");

  return Object.freeze({
    approved: reasons.length === 0,
    decision: reasons.length === 0 ? "APPROVE_PAPER_ONLY" : "VETO",
    reasons,
    metrics: Object.freeze({
      proposedRiskPct,
      dailyLossPct,
      aggregateRiskPct,
      drawdownPct,
    }),
    policy: Object.freeze(policy),
  });
}

module.exports = {
  DEFAULT_RISK_LIMITS,
  calculatePositionSize,
  evaluateRisk,
};
