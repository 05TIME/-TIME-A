'use strict';

const { randomUUID } = require('node:crypto');

const ANALYSIS_MODES = Object.freeze({
  HISTORICAL: 'historical',
  FORECAST: 'forecast',
  CAUSAL: 'causal',
  COUNTERFACTUAL: 'counterfactual',
});

const EVIDENCE_STATUSES = Object.freeze([
  'Established',
  'Supported',
  'Inconclusive',
  'Refuted',
  'Theoretical',
  'Experimental target',
  'Speculative',
]);

function requireText(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function createChamber(input = {}) {
  const title = requireText(input.title, 'title');
  const ownerId = requireText(input.ownerId, 'ownerId');
  const now = new Date().toISOString();
  return Object.freeze({
    id: input.id || randomUUID(),
    title,
    description: typeof input.description === 'string' ? input.description : '',
    ownerId,
    createdAt: input.createdAt || now,
    updatedAt: now,
    version: 1,
    status: 'draft',
  });
}

function createScenario(input = {}) {
  const chamberId = requireText(input.chamberId, 'chamberId');
  const name = requireText(input.name, 'name');
  const mode = input.mode || ANALYSIS_MODES.HISTORICAL;
  if (!Object.values(ANALYSIS_MODES).includes(mode)) {
    throw new TypeError(`Unsupported analysis mode: ${mode}`);
  }
  const startAt = input.timeRange?.startAt;
  const endAt = input.timeRange?.endAt;
  if (startAt && Number.isNaN(Date.parse(startAt))) throw new TypeError('timeRange.startAt must be a valid date');
  if (endAt && Number.isNaN(Date.parse(endAt))) throw new TypeError('timeRange.endAt must be a valid date');
  if (startAt && endAt && Date.parse(startAt) > Date.parse(endAt)) {
    throw new RangeError('timeRange.startAt must be before or equal to timeRange.endAt');
  }
  return Object.freeze({
    id: input.id || randomUUID(),
    chamberId,
    name,
    mode,
    timeRange: { startAt: startAt || null, endAt: endAt || null },
    events: Array.isArray(input.events) ? input.events : [],
    variables: Array.isArray(input.variables) ? input.variables : [],
    assumptions: Array.isArray(input.assumptions) ? input.assumptions : [],
    evidence: Array.isArray(input.evidence) ? input.evidence : [],
    createdAt: input.createdAt || new Date().toISOString(),
    version: 1,
    status: 'draft',
  });
}

function createRunRecord(input = {}) {
  const scenarioId = requireText(input.scenarioId, 'scenarioId');
  const mode = input.mode;
  if (!Object.values(ANALYSIS_MODES).includes(mode)) {
    throw new TypeError(`Unsupported analysis mode: ${mode}`);
  }
  return {
    id: input.id || randomUUID(),
    scenarioId,
    mode,
    status: 'QUEUED',
    inputs: input.inputs || {},
    provenance: Array.isArray(input.provenance) ? input.provenance : [],
    assumptions: Array.isArray(input.assumptions) ? input.assumptions : [],
    modelVersion: input.modelVersion || 'unspecified',
    createdAt: new Date().toISOString(),
    startedAt: null,
    completedAt: null,
    result: null,
    uncertainty: null,
    limitations: Array.isArray(input.limitations) ? input.limitations : [],
    error: null,
  };
}

function validateEvidence(item = {}) {
  if (!EVIDENCE_STATUSES.includes(item.status)) {
    throw new TypeError(`Evidence status must be one of: ${EVIDENCE_STATUSES.join(', ')}`);
  }
  return { ...item, status: item.status };
}

module.exports = {
  ANALYSIS_MODES,
  EVIDENCE_STATUSES,
  createChamber,
  createScenario,
  createRunRecord,
  validateEvidence,
};
