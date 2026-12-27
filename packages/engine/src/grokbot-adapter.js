'use strict';

const { createHash } = require('node:crypto');

/**
 * Stable JSON serialization for idempotency keys. Object keys are sorted;
 * arrays retain their original order because array order is meaningful.
 */
function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
}

function makeRequestId(task) {
  const identity = {
    commandId: task.commandId || null,
    taskId: task.id || null,
    worker: task.worker || 'grokbot',
    input: task.input ?? task.payload ?? {},
  };
  return createHash('sha256').update(stableStringify(identity)).digest('hex');
}

function validateEnvelope(response) {
  if (!response || typeof response !== 'object' || Array.isArray(response)) {
    throw new TypeError('Grokbot adapter expected an object response');
  }
  if (!response.proposal || typeof response.proposal !== 'object' || Array.isArray(response.proposal)) {
    throw new TypeError('Grokbot response must contain a structured proposal object');
  }
  if (response.summary !== undefined && typeof response.summary !== 'string') {
    throw new TypeError('Grokbot response summary must be a string');
  }
  if (response.evidence !== undefined && !Array.isArray(response.evidence)) {
    throw new TypeError('Grokbot response evidence must be an array');
  }
  return response;
}

/**
 * Creates a TIMEŒ worker adapter for a Grokbot-compatible transport.
 *
 * The transport is injected deliberately: this module does not assume a
 * vendor endpoint, authentication scheme, or undocumented Grokbot API.
 * The worker returns a proposal only. TIMEŒ policy/verification layers decide
 * whether it is acceptable; this adapter never executes proposed actions.
 */
function createGrokbotWorker({ invoke, validateProposal = (proposal) => proposal, model = 'grokbot' } = {}) {
  if (typeof invoke !== 'function') {
    throw new TypeError('createGrokbotWorker requires an invoke(request) transport function');
  }
  if (typeof validateProposal !== 'function') {
    throw new TypeError('validateProposal must be a function');
  }

  return async function grokbotWorker(task) {
    if (!task || typeof task !== 'object') throw new TypeError('task must be an object');

    const input = task.input ?? task.payload ?? {};
    const request = Object.freeze({
      provider: 'grokbot',
      model,
      requestId: makeRequestId(task),
      commandId: task.commandId || null,
      taskId: task.id || null,
      input,
      instruction: 'Return a structured proposal. Do not execute actions or claim that external actions have been completed.',
      outputContract: {
        required: ['proposal'],
        optional: ['summary', 'evidence'],
        proposalType: 'object',
      },
    });

    const raw = await invoke(request);
    const response = validateEnvelope(raw);
    const acceptedProposal = await validateProposal(response.proposal, { task, request, response });

    if (!acceptedProposal || typeof acceptedProposal !== 'object' || Array.isArray(acceptedProposal)) {
      throw new TypeError('TIMEŒ proposal validator must return an accepted proposal object');
    }

    return Object.freeze({
      provider: 'grokbot',
      model,
      requestId: request.requestId,
      status: 'PROPOSAL_VALIDATED',
      proposal: acceptedProposal,
      summary: response.summary || '',
      evidence: Array.isArray(response.evidence) ? response.evidence : [],
      executionAuthorized: false,
    });
  };
}

module.exports = { createGrokbotWorker, makeRequestId, stableStringify, validateEnvelope };
