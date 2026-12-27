'use strict';
const { createHash } = require('node:crypto');
function stableJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
  return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + stableJson(value[key])).join(',') + '}';
}
function digest(value) { return createHash('sha256').update(stableJson(value)).digest('hex'); }
/** Wraps a worker with a Retrace-compatible, injected audit sink. */
function createRetraceAuditedWorker({ worker, recordTrace, provider = 'grokbot', model = 'configured-model' } = {}) {
  if (typeof worker !== 'function') throw new TypeError('worker must be a function');
  if (typeof recordTrace !== 'function') throw new TypeError('recordTrace sink is required');
  if (typeof provider !== 'string' || !provider.trim()) throw new TypeError('provider must be non-empty');
  if (typeof model !== 'string' || !model.trim()) throw new TypeError('model must be non-empty');
  return async function auditedWorker(task) {
    const runId = String(task.commandId || 'unassigned') + '/' + String(task.id || 'unassigned');
    const startedAt = new Date().toISOString();
    const input = task.input ?? task.payload ?? {};
    const inputDigest = digest({ worker: task.worker, input });
    let output, failure = null;
    try { output = await worker(task); }
    catch (error) { failure = { name: error?.name || 'Error', message: error?.message || String(error) }; }
    const steps = [
      { name: 'worker-input', input: { worker: task.worker, inputDigest }, output: { accepted: true, inputDigest }, policy: 'timeoe-worker-input-v1' },
      { name: failure ? 'worker-failure' : 'worker-output', input: { runId, provider, model }, output: failure ? { failure } : { outputDigest: digest(output) }, policy: 'timeoe-worker-result-v1' },
    ];
    await recordTrace({ runId, provider, model, recordedAt: startedAt, steps });
    if (failure) { const error = new Error(failure.message); error.name = failure.name; throw error; }
    return output;
  };
}
module.exports = { createRetraceAuditedWorker, digest, stableJson };
