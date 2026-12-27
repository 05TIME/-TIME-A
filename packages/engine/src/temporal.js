'use strict';

const DAY_MS = 86_400_000;
const DEFAULT_HORIZON = 3;

function asTimestamp(value, field = 'timestamp') {
  const parsed = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(parsed)) throw new TypeError(field + ' must be a valid date or epoch-millisecond number');
  return parsed;
}

function normalizeTemporalEvents(events = []) {
  if (!Array.isArray(events)) throw new TypeError('events must be an array');
  const normalized = [];
  const undatedIndexes = [];
  events.forEach((event, index) => {
    if (!event || typeof event !== 'object' || Array.isArray(event)) {
      throw new TypeError('event at index ' + index + ' must be an object');
    }
    const raw = event.occurred_at ?? event.timestamp ?? event.at;
    if (raw === undefined || raw === null || raw === '') {
      undatedIndexes.push(index);
      return;
    }
    normalized.push({
      index,
      timestamp: asTimestamp(raw, 'event[' + index + '].timestamp'),
      occurredAt: new Date(asTimestamp(raw, 'event[' + index + '].timestamp')).toISOString(),
      type: typeof event.type === 'string' ? event.type : 'unspecified',
      payload: event.payload && typeof event.payload === 'object' ? event.payload : {},
    });
  });
  normalized.sort((a, b) => a.timestamp - b.timestamp || a.index - b.index);
  return { events: normalized, undatedIndexes };
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function analyzePast(events = []) {
  const normalized = normalizeTemporalEvents(events);
  const gaps = [];
  for (let i = 1; i < normalized.events.length; i += 1) {
    gaps.push((normalized.events[i].timestamp - normalized.events[i - 1].timestamp) / DAY_MS);
  }
  return {
    analysis_type: 'descriptive_historical',
    event_count: events.length,
    dated_event_count: normalized.events.length,
    undated_event_count: normalized.undatedIndexes.length,
    chronological_event_indexes: normalized.events.map(event => event.index),
    first_event_at: normalized.events[0]?.occurredAt ?? null,
    last_event_at: normalized.events.at(-1)?.occurredAt ?? null,
    interval_days: {
      count: gaps.length,
      minimum: gaps.length ? Math.min(...gaps) : null,
      median: median(gaps),
      maximum: gaps.length ? Math.max(...gaps) : null,
    },
    limitations: [
      'Chronological order and temporal association do not establish causation.',
      'Undated events are excluded from interval calculations.',
      'Source completeness and event accuracy have not been independently verified.',
    ],
  };
}

function predictFuture(points = [], options = {}) {
  if (!Array.isArray(points)) throw new TypeError('points must be an array');
  const horizon = options.horizon ?? DEFAULT_HORIZON;
  if (!Number.isInteger(horizon) || horizon < 1 || horizon > 30) {
    throw new RangeError('horizon must be an integer between 1 and 30');
  }
  if (points.length < 5) {
    return {
      analysis_type: 'baseline_forecast',
      status: 'insufficient_data',
      required_points: 5,
      observed_points: points.length,
      forecasts: [],
      limitations: ['At least five timestamped numeric observations are required.'],
    };
  }

  const sorted = points.map((point, index) => {
    if (!point || typeof point !== 'object') throw new TypeError('point at index ' + index + ' must be an object');
    return {
      index,
      time: asTimestamp(point.timestamp ?? point.occurred_at, 'point[' + index + '].timestamp'),
      value: point.value,
    };
  }).sort((a, b) => a.time - b.time || a.index - b.index);

  if (sorted.some(point => typeof point.value !== 'number' || !Number.isFinite(point.value))) {
    throw new TypeError('each point.value must be a finite number');
  }
  if (new Set(sorted.map(point => point.time)).size !== sorted.length) {
    throw new RangeError('duplicate timestamps are not supported');
  }

  const origin = sorted[0].time;
  const xs = sorted.map(point => (point.time - origin) / DAY_MS);
  const ys = sorted.map(point => point.value);
  const meanX = xs.reduce((sum, value) => sum + value, 0) / xs.length;
  const meanY = ys.reduce((sum, value) => sum + value, 0) / ys.length;
  const denominator = xs.reduce((sum, x) => sum + ((x - meanX) ** 2), 0);
  if (denominator === 0) throw new RangeError('timestamps must span more than one instant');
  const slope = xs.reduce((sum, x, i) => sum + ((x - meanX) * (ys[i] - meanY)), 0) / denominator;
  const intercept = meanY - slope * meanX;
  const residuals = xs.map((x, i) => ys[i] - (intercept + slope * x));
  const rmse = Math.sqrt(residuals.reduce((sum, value) => sum + value ** 2, 0) / residuals.length);
  const stepDays = median(xs.slice(1).map((x, i) => x - xs[i]));
  const lastTime = sorted[sorted.length - 1].time;
  const lastX = xs[xs.length - 1];

  const forecasts = Array.from({ length: horizon }, (_, index) => {
    const step = index + 1;
    const predicted = intercept + slope * (lastX + stepDays * step);
    const timestamp = lastTime + stepDays * step * DAY_MS;
    const spread = 2 * rmse * Math.sqrt(1 + (step / sorted.length));
    return {
      timestamp: new Date(timestamp).toISOString(),
      predicted_value: Number(predicted.toFixed(6)),
      descriptive_range: [
        Number((predicted - spread).toFixed(6)),
        Number((predicted + spread).toFixed(6)),
      ],
    };
  });

  return {
    analysis_type: 'baseline_forecast',
    status: 'generated_unvalidated_baseline',
    model: 'ordinary_least_squares_linear_trend',
    model_version: 'timeoe-temporal-baseline/0.1.0',
    observed_points: sorted.length,
    slope_per_day: Number(slope.toFixed(8)),
    in_sample_rmse: Number(rmse.toFixed(6)),
    forecasts,
    uncertainty: {
      type: 'descriptive_residual_range',
      multiplier: 2,
      calibrated: false,
      note: 'Ranges summarize in-sample residual scale; they are not calibrated prediction intervals or probabilities.',
    },
    limitations: [
      'This is a simple linear trend baseline, not a validated forecasting model.',
      'No seasonality, structural breaks, external drivers, or data quality issues are modeled.',
      'In-sample fit does not establish out-of-sample predictive performance.',
      'Forecasts should not independently trigger financial, legal, medical, or other consequential actions.',
    ],
  };
}

function assessCausalEvidence(input = {}) {
  const design = input.design || 'unknown';
  const supportedDesigns = new Set([
    'randomized_controlled_trial',
    'difference_in_differences',
    'instrumental_variable',
    'regression_discontinuity',
    'observational',
    'unknown',
  ]);
  if (!supportedDesigns.has(design)) throw new TypeError('unsupported causal design: ' + design);
  return {
    analysis_type: 'causal_evidence_assessment',
    status: 'review_required',
    design,
    effect_estimated: false,
    assumptions: Array.isArray(input.assumptions) ? input.assumptions : [],
    evidence: Array.isArray(input.evidence) ? input.evidence : [],
    required_checks: [
      'Define treatment, outcome, unit of analysis, and estimand.',
      'Document identification assumptions and plausible confounders.',
      'Check data provenance, missingness, measurement, and temporal ordering.',
      'Pre-specify diagnostics and sensitivity analyses.',
      'Evaluate on appropriate data before reporting an effect estimate.',
    ],
    limitations: [
      'Temporal precedence or correlation alone does not identify a causal effect.',
      'No causal estimate is produced by this assessment function.',
    ],
  };
}

function simulateCounterfactual(input = {}) {
  const intervention = input.intervention;
  if (!intervention || typeof intervention !== 'object' || Array.isArray(intervention)) {
    throw new TypeError('an explicit intervention object is required');
  }
  return {
    analysis_type: 'counterfactual_specification',
    status: 'specified_not_simulated',
    factual_history_modified: false,
    baseline: input.baseline ?? null,
    intervention,
    assumptions: Array.isArray(input.assumptions) ? input.assumptions : [],
    model_required: true,
    limitations: [
      'This records a hypothetical intervention; it does not alter actual history.',
      'No counterfactual outcome is computed without a validated structural or simulation model.',
    ],
  };
}

function runTemporalAnalysis(mode, input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('analysis input must be an object');
  }
  let result;
  let modelVersion;
  switch (mode) {
    case 'historical':
      result = analyzePast(input.events || []);
      modelVersion = 'timeoe-historical-descriptive/0.1.0';
      break;
    case 'forecast':
      result = predictFuture(input.points || [], { horizon: input.horizon ?? DEFAULT_HORIZON });
      modelVersion = result.model_version || 'timeoe-temporal-baseline/0.1.0';
      break;
    case 'causal':
      result = assessCausalEvidence({
        design: input.design,
        assumptions: input.assumptions,
        evidence: input.evidence,
      });
      modelVersion = 'timeoe-causal-assessment/0.1.0';
      break;
    case 'counterfactual':
      result = simulateCounterfactual({
        baseline: input.baseline,
        intervention: input.intervention,
        assumptions: input.assumptions,
      });
      modelVersion = 'timeoe-counterfactual-specification/0.1.0';
      break;
    default:
      throw new TypeError('unsupported analysis mode: ' + mode);
  }
  return {
    mode,
    model_version: modelVersion,
    result,
    uncertainty: result.uncertainty ?? null,
    limitations: Array.isArray(result.limitations) ? result.limitations : [],
  };
}

module.exports = {
  normalizeTemporalEvents,
  analyzePast,
  predictFuture,
  assessCausalEvidence,
  simulateCounterfactual,
  runTemporalAnalysis,
};
