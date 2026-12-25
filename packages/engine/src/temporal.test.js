'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeTemporalEvents,
  analyzePast,
  predictFuture,
  assessCausalEvidence,
  simulateCounterfactual,
  runTemporalAnalysis,
} = require('./temporal');

test('normalizes events and preserves stable ordering for equal timestamps', () => {
  const result = normalizeTemporalEvents([
    { occurred_at: '2026-01-02T00:00:00Z', type: 'b' },
    { occurred_at: '2026-01-01T00:00:00Z', type: 'a' },
    { type: 'undated' },
    { occurred_at: '2026-01-02T00:00:00Z', type: 'c' },
  ]);
  assert.deepEqual(result.events.map(event => event.index), [1, 0, 3]);
  assert.deepEqual(result.undatedIndexes, [2]);
});

test('rejects malformed event timestamps', () => {
  assert.throws(() => normalizeTemporalEvents([{ occurred_at: 'not-a-date' }]), /valid date/);
});

test('historical analysis is descriptive and reports event intervals', () => {
  const result = analyzePast([
    { occurred_at: '2026-01-01T00:00:00Z' },
    { occurred_at: '2026-01-03T00:00:00Z' },
    { label: 'unknown date' },
    { occurred_at: '2026-01-06T00:00:00Z' },
  ]);
  assert.equal(result.event_count, 4);
  assert.equal(result.dated_event_count, 3);
  assert.equal(result.undated_event_count, 1);
  assert.equal(result.interval_days.median, 2.5);
  assert.ok(result.limitations.some(item => item.includes('do not establish causation')));
});

test('forecast requires sufficient data and reports uncalibrated ranges', () => {
  const insufficient = predictFuture([{ timestamp: '2026-01-01', value: 1 }]);
  assert.equal(insufficient.status, 'insufficient_data');
  const points = Array.from({ length: 6 }, (_, i) => ({
    timestamp: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
    value: 10 + i * 2,
  }));
  const forecast = predictFuture(points, { horizon: 2 });
  assert.equal(forecast.status, 'generated_unvalidated_baseline');
  assert.equal(forecast.forecasts.length, 2);
  assert.equal(forecast.forecasts[0].predicted_value, 22);
  assert.equal(forecast.uncertainty.calibrated, false);
});

test('forecast rejects duplicate timestamps and invalid horizon', () => {
  const points = Array.from({ length: 5 }, (_, i) => ({
    timestamp: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
    value: i,
  }));
  assert.throws(() => predictFuture([...points, points[0]]), /duplicate timestamps/);
  assert.throws(() => predictFuture(points, { horizon: 0 }), /horizon/);
});

test('causal assessment never invents an effect estimate', () => {
  const result = assessCausalEvidence({ design: 'observational', assumptions: ['no unmeasured confounding'] });
  assert.equal(result.status, 'review_required');
  assert.equal(result.effect_estimated, false);
});

test('counterfactual specification never mutates factual history', () => {
  const result = simulateCounterfactual({
    baseline: { revenue: 100 },
    intervention: { variable: 'price', change: -0.1 },
  });
  assert.equal(result.status, 'specified_not_simulated');
  assert.equal(result.factual_history_modified, false);
  assert.equal(result.model_required, true);
});


test('runTemporalAnalysis dispatches supported modes and versions results', () => {
  const historical = runTemporalAnalysis('historical', { events: [] });
  assert.equal(historical.mode, 'historical');
  assert.equal(historical.model_version, 'timeoe-historical-descriptive/0.1.0');
  const causal = runTemporalAnalysis('causal', { design: 'observational' });
  assert.equal(causal.result.effect_estimated, false);
  const counterfactual = runTemporalAnalysis('counterfactual', { intervention: { treatment: 'A' } });
  assert.equal(counterfactual.result.factual_history_modified, false);
  assert.throws(() => runTemporalAnalysis('unknown', {}), /unsupported analysis mode/);
});

test('forecast rejects missing and coerced non-numeric observations', () => {
  const dates = Array.from({ length: 5 }, (_, i) => new Date(Date.UTC(2026, 0, i + 1)).toISOString());
  for (const value of [null, false, '', '12']) {
    const points = dates.map((timestamp, index) => ({ timestamp, value: index === 2 ? value : index }));
    assert.throws(() => predictFuture(points), /finite number/);
  }
});
