'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRetraceAuditedWorker } = require('./retrace-audit');
test('records success using digests, not raw prompt text', async () => {
  let trace;
  const worker = createRetraceAuditedWorker({ worker: async () => ({ proposal: { category: 'security' } }), recordTrace: async value => { trace = value; }, provider: 'grokbot', model: 'grok-test' });
  const result = await worker({ id: 'task-1', commandId: 'cmd-1', worker: 'grokbot', input: { prompt: 'private' } });
  assert.deepEqual(result, { proposal: { category: 'security' } });
  assert.equal(trace.runId, 'cmd-1/task-1');
  assert.equal(trace.steps[1].name, 'worker-output');
  assert.equal(JSON.stringify(trace).includes('private'), false);
});
test('records worker failure and rethrows', async () => {
  let trace;
  const worker = createRetraceAuditedWorker({ worker: async () => { throw new Error('provider unavailable'); }, recordTrace: async value => { trace = value; } });
  await assert.rejects(() => worker({ id: 'task-2', commandId: 'cmd-1', worker: 'grokbot' }), /provider unavailable/);
  assert.equal(trace.steps[1].name, 'worker-failure');
});
test('fails closed when audit persistence fails', async () => {
  const worker = createRetraceAuditedWorker({ worker: async () => ({ ok: true }), recordTrace: async () => { throw new Error('audit sink unavailable'); } });
  await assert.rejects(() => worker({ id: 'task-3', commandId: 'cmd-1', worker: 'grokbot' }), /audit sink unavailable/);
});
