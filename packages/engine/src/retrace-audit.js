'use strict';
const { createHash } = require('node:crypto');

function stableJson(value, seen = new Set()) {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'boolean': return value ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(value)) throw new TypeError('Non-finite number in audit JSON');
      return JSON.stringify(Object.is(value, -0) ? 0 : value);
    case 'string': return JSON.stringify(value);
    case 'object': {
      if (seen.has(value)) throw new TypeError('Circular value in audit JSON');
      seen.add(value);
      try {
        if (Array.isArray(value)) {
          return '[' + value.map((item) => {
            if (item === undefined) throw new TypeError('undefined in audit array');
            return stableJson(item, seen);
          }).join(',') + ']';
        }
        const keys = Object.keys(value).filter((key) => value[key] !== undefined).sort();
        return '{' + keys.map((key) => JSON.stringify(key) + ':' + stableJson(value[key], seen)).join(',') + '}';
      } finally {
        seen.delete(value);
      }
    }
    default: throw new TypeError('Unsupported type in audit JSON: ' + typeof value);
  }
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
    const input = task.input ?? task.payload ?? {};
    const inputDigest = digest({ worker: task.worker, input });
    let output;
    let failure = null;
    try {
      output = await worker(task);
    } catch (error) {
      const name = error && typeof error.name === 'string' ? error.name : 'Error';
      const message = error && typeof error.message === 'string' ? error.message : String(error);
      failure = { name, messageDigest: digest(message) };
    }
    const steps = [
      { name: 'worker-input', input: { worker: task.worker, inputDigest }, output: { accepted: true, inputDigest }, policy: 'timeoe-worker-input-v1' },
      { name: failure ? 'worker-failure' : 'worker-output', input: { runId, provider, model }, output: failure ? { failure } : { outputDigest: digest(output) }, policy: 'timeoe-worker-result-v1' },
    ];
    await recordTrace({ runId, provider, model, recordedAt: new Date().toISOString(), steps });
    if (failure) {
      const error = new Error('Worker failed; see the digest-only Retrace audit record.');
      error.name = failure.name;
      error.auditMessageDigest = failure.messageDigest;
      throw error;
    }
    return output;
  };
}
module.exports = { createRetraceAuditedWorker, digest, stableJson };
