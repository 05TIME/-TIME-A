'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRetraceAuditedWorker, digest, stableJson } = require('./retrace-audit');

test('records success using digests, not raw prompt text', async () => {
  let trace;
  const worker = createRetraceAuditedWorker({ worker: async () => ({ proposal: { category: 'security' } }), recordTrace: async value => { trace = value; }, provider: 'grokbot', model: 'grok-test' });
  const result = await worker({ id: 'task-1', commandId: 'cmd-1', worker: 'grokbot', input: { prompt: 'private' } });
  assert.deepEqual(result, { proposal: { category: 'security' } });
  assert.equal(trace.runId, 'cmd-1/task-1');
  assert.equal(trace.steps[1].name, 'worker-output');
  assert.equal(JSON.stringify(trace).includes('private'), false);
});

test('records worker failure without storing its raw error message', async () => {
  let trace;
  const worker = createRetraceAuditedWorker({ worker: async () => { throw new Error('secret provider response'); }, recordTrace: async value => { trace = value; } });
  await assert.rejects(() => worker({ id: 'task-2', commandId: 'cmd-1', worker: 'grokbot' }), /digest-only Retrace audit record/);
  assert.equal(trace.steps[1].name, 'worker-failure');
  assert.equal(JSON.stringify(trace).includes('secret provider response'), false);
  assert.match(trace.steps[1].output.failure.messageDigest, /^[a-f0-9]{64}$/);
});

test('fails closed when audit persistence fails', async () => {
  const worker = createRetraceAuditedWorker({ worker: async () => ({ ok: true }), recordTrace: async () => { throw new Error('audit sink unavailable'); } });
  await assert.rejects(() => worker({ id: 'task-3', commandId: 'cmd-1', worker: 'grokbot' }), /audit sink unavailable/);
});

test('canonical digest sorts keys and rejects unsupported values', () => {
  assert.equal(digest({ b: 2, a: 1 }), digest({ a: 1, b: 2 }));
  assert.equal(stableJson(-0), '0');
  assert.throws(() => digest(undefined), /Unsupported type/);
  assert.throws(() => digest({ value: Infinity }), /Non-finite number/);
});
