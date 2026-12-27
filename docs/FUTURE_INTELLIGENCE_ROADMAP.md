# TIMEŒ Future Intelligence — Engineering Roadmap

## Decision
Build TIMEŒ ENGINE and TIMEŒ COMMAND as one integrated platform. The engine supplies temporal and causal reasoning services; Command coordinates agents and approved actions.

## Architecture boundaries
- **Temporal core:** event normalization, historical description, time-series baselines, explicit uncertainty and provenance.
- **Causal layer:** research-design assessment, identification assumptions, diagnostics, sensitivity analysis, and validated estimators added only with suitable data and tests.
- **Counterfactual layer:** immutable factual history; hypothetical interventions are stored separately and require an explicit model before outcomes are computed.
- **Command plane:** command intake, planning, dependency graph, agent/worker dispatch, approval gates, execution, verification, retry and audit.
- **Persistence:** Supabase stores chambers, scenarios, simulation runs, commands, tasks, events, evidence and provenance with owner-scoped RLS.
- **Interface:** Next.js Command Center shows scenario state, model/version, evidence, uncertainty, approvals, execution telemetry and audit history.

## Delivery phases

### Phase 0 — Foundation audit and safety
- Preserve the existing deterministic execution kernel and Supabase TIMEŒ CHAMBER project.
- Keep the inactive TIMEOE LIVE project isolated until its intended role and recovery are confirmed.
- Establish versioned contracts, tests, RLS review, secret boundaries and non-production deployment validation.

### Phase 1 — Temporal engine MVP
- Normalize timestamped events and preserve source indexes.
- Deliver descriptive historical analysis.
- Add an explicitly unvalidated linear trend baseline with minimum-data checks and non-probabilistic residual ranges.
- Return model version, assumptions, limitations and uncertainty with every result.

### Phase 2 — Causal and counterfactual research layer
- Capture treatment, outcome, estimand, design, assumptions and evidence.
- Add causal estimators only with a documented identification strategy, diagnostics, sensitivity checks and out-of-sample or replication evaluation where applicable.
- Keep hypothetical interventions separate from observed facts.

### Phase 3 — Command integration
- Add typed engine jobs to the execution graph.
- Dispatch temporal analysis workers through authenticated, owner-scoped APIs.
- Require explicit human approval for external, financial, legal or irreversible actions.
- Verify outputs and persist audit events.

### Phase 4 — Command Center
- Add chamber/scenario creation, run history, forecast visualization, evidence ledger, approvals and agent status.
- Display uncertainty and model limitations beside every forecast.
- Support realtime updates without exposing service-role credentials to browsers.

### Phase 5 — Reliability and release
- Automated unit, integration, RLS and worker tests.
- CI build and migration checks.
- Staging deployment, smoke tests, monitoring and rollback plan.
- Promote to production only after all checks pass.

## Initial release criteria
1. Historical analysis is deterministic and stable under event reordering.
2. Forecasts reject insufficient or malformed data and identify the baseline as unvalidated.
3. Causal assessment does not report effects without an implemented, tested estimator.
4. Counterfactual requests never mutate factual event records.
5. Every run records model version, provenance, assumptions, uncertainty and limitations.
6. All user data remains owner-scoped; no privileged key is sent to the browser.
7. External actions remain behind approval and verification boundaries.

## Current implementation scope
This branch adds the first standalone temporal intelligence module and unit tests. It does not alter production Supabase schema, worker deployments, secrets, or production traffic.
