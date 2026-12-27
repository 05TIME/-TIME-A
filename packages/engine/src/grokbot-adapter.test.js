'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createGrokbotWorker, makeRequestId } = require('./grokbot-adapter');

test('creates a structured proposal without authorizing execution', async () => {
  let received;
  const worker = createGrokbotWorker({
    model: 'grok-test',
    invoke: async (request) => {
      received = request;
      return { proposal: { action: 'classify', value: 'historical' }, summary: 'Classification proposal', evidence: [] };
    },
  });
  const result = await worker({ id: 'task-1', commandId: 'cmd-1', input: { eventId: 'event-1' } });
  assert.equal(received.provider, 'grokbot');
  assert.equal(result.status, 'PROPOSAL_VALIDATED');
  assert.equal(result.executionAuthorized, false);
  assert.equal(result.proposal.value, 'historical');
  assert.equal(result.model, 'grok-test');
});

test('uses a stable request id for the same task input', () => {
  const task = { id: 'task-1', commandId: 'cmd-1', input: { b: 2, a: 1 } };
  assert.equal(makeRequestId(task), makeRequestId({ ...task, input: { a: 1, b: 2 } }));
});

test('rejects malformed provider responses', async () => {
  const worker = createGrokbotWorker({ invoke: async () => ({ summary: 'missing proposal' }) });
  await assert.rejects(() => worker({ id: 'task-1' }), /structured proposal object/);
});

test('applies TIMEŒ validation before returning a proposal', async () => {
  const worker = createGrokbotWorker({
    invoke: async () => ({ proposal: { action: 'transfer_funds' } }),
    validateProposal: async () => { throw new Error('approval required'); },
  });
  await assert.rejects(() => worker({ id: 'task-1' }), /approval required/);
});
