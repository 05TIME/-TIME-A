# Retrace audit bridge for TIMEŒ COMMAND

`packages/engine/src/retrace-audit.js` wraps any TIMEŒ worker and sends a digest-only trace envelope to an injected `recordTrace` sink. It records worker input and worker output/failure stages. Input and output values are hashed locally; raw prompts and responses are not included in the trace envelope. Failure messages are also hashed and are never persisted as plaintext.

## Register a Grokbot worker

```js
const { createGrokbotWorker } = require('./grokbot-adapter');
const { createRetraceAuditedWorker } = require('./retrace-audit');
const grokbot = createGrokbotWorker({ invoke: grokbotTransport, validateProposal: validateWithTimeoePolicy });
const auditedGrokbot = createRetraceAuditedWorker({ worker: grokbot, provider: 'grokbot', model: process.env.GROKBOT_MODEL, recordTrace: retraceSink.record });
engine.registerWorker('grokbot', auditedGrokbot);
```

The sink receives `{ runId, provider, model, recordedAt, steps }`. Implement it by calling Retrace's `createAgentRunTrace` and persisting the trace in approved storage. Retrace currently provides a core library, not a verified hosted HTTP endpoint; this adapter does not invent one. Store digests rather than raw prompts, responses, credentials, or personal data.

Audit persistence is fail-closed: the caller cannot receive a successful worker result if its audit record was not persisted. A failed worker is rethrown with a safe generic message; its original failure message is represented only by a SHA-256 digest in the audit record.
