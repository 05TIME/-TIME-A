'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ANALYSIS_MODES,
  createChamber,
  createScenario,
  createRunRecord,
  validateEvidence,
} = require('./chamber');

test('creates a draft chamber with version and timestamps', () => {
  const chamber = createChamber({ title: 'Temporal study', ownerId: 'user-1' });
  assert.equal(chamber.title, 'Temporal study');
  assert.equal(chamber.status, 'draft');
  assert.equal(chamber.version, 1);
  assert.ok(chamber.id);
  assert.ok(chamber.createdAt);
});

test('requires chamber title and owner', () => {
  assert.throws(() => createChamber({ ownerId: 'user-1' }), /title/);
  assert.throws(() => createChamber({ title: 'Study' }), /ownerId/);
});

test('creates a scenario with an explicit analysis mode', () => {
  const scenario = createScenario({
    chamberId: 'chamber-1',
    name: 'Baseline',
    mode: ANALYSIS_MODES.FORECAST,
    timeRange: { startAt: '2026-01-01', endAt: '2027-01-01' },
  });
  assert.equal(scenario.mode, 'forecast');
  assert.deepEqual(scenario.assumptions, []);
  assert.equal(scenario.status, 'draft');
});

test('rejects unsupported modes and invalid time ranges', () => {
  assert.throws(() => createScenario({ chamberId: 'c', name: 'x', mode: 'time-travel' }), /Unsupported/);
  assert.throws(() => createScenario({
    chamberId: 'c', name: 'x',
    timeRange: { startAt: '2027-01-01', endAt: '2026-01-01' },
  }), /before or equal/);
});

test('run record captures provenance, assumptions and limitations', () => {
  const run = createRunRecord({
    scenarioId: 'scenario-1',
    mode: ANALYSIS_MODES.COUNTERFACTUAL,
    provenance: [{ source: 'dataset-a' }],
    assumptions: ['assumption-a'],
    limitations: ['simulation is not causal proof'],
  });
  assert.equal(run.status, 'QUEUED');
  assert.equal(run.provenance.length, 1);
  assert.equal(run.limitations.length, 1);
  assert.equal(run.result, null);
});

test('evidence status must use the research evidence vocabulary', () => {
  assert.equal(validateEvidence({ status: 'Supported' }).status, 'Supported');
  assert.throws(() => validateEvidence({ status: 'Proven forever' }), /Evidence status/);
});
