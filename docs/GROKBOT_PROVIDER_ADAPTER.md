# Grokbot provider adapter

The engine exposes a provider-neutral Grokbot worker adapter at
`packages/engine/src/grokbot-adapter.js`.

## Integration contract

The adapter accepts an injected `invoke(request)` transport. This is intentional:
the repository does not yet contain a verified Grokbot API endpoint, authentication
scheme, or response contract, so the engine does not guess one.

The transport receives a request containing a stable SHA-256 request ID,
command/task identifiers, task input, and a structured-output contract. It must
return an object containing a `proposal` object, with optional `summary` and an `evidence` array.

```js
const { TimeoeEngine } = require('./index');
const { createGrokbotWorker } = require('./grokbot-adapter');

const grokbot = createGrokbotWorker({
  // Implement using the documented Grokbot endpoint and server-side credentials.
  invoke: async (request) => grokbotClient.generate(request),
  // Apply deterministic TIMEŒ policy checks before the proposal is accepted.
  validateProposal: async (proposal, context) => policy.validate(proposal, context),
});

const engine = new TimeoeEngine();
engine.registerWorker('grokbot', grokbot);
```

## Safety and determinism

- The adapter produces proposals only; it never executes proposed actions.
- The same command/task/input yields the same request ID.
- Provider output is structurally validated before TIMEŒ policy validation.
- Model output remains probabilistic; deterministic guarantees apply to request
  identity, validation rules, orchestration state transitions, and recorded inputs.
- Financial, legal, account, and other consequential actions require a separate
  authorization and verification boundary.
- Provider credentials and endpoint configuration belong in server-side secrets,
  never in browser bundles or committed files.

## Remaining live integration work

1. Confirm the actual Grokbot API/base URL and supported authentication method.
2. Implement the injected transport against that documented contract.
3. Add integration tests with a non-production Grokbot credential.
4. Register the worker in the deployed TIMEŒ COMMAND runtime.
