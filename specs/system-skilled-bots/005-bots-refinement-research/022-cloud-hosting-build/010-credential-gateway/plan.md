---
title: "Implementation Plan: Phase 10: credential-gateway"
description: "A loopback credential and cost gateway for the API-key path: per-run tokens, real keys kept out of the child, and a spend cap."
trigger_phrases:
  - "credential gateway plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 10: credential-gateway

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, `node:http` for the proxy |
| **Framework** | The dispatch env builder, the installer's job seams |
| **Storage** | Per-run spend under the state root; real keys in the vault |
| **Testing** | vitest with a fake upstream on loopback and a fake clock |

### Overview
The gateway is a kept-alive loopback service that loads the real keys from the vault. Dispatch asks it for a run token, sets the base URL and token on the child and removes the real key variables. Each forwarded response adds to the run's spend, and the next call past the cap is refused.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 002 and 003 are merged
- [ ] The baseline vitest count is recorded in `goal.md`

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0
- [ ] The ADR below is Accepted
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A loopback broker: the holder of the secret is a separate process, the run holds only a scoped, expiring capability.

### Key Components
- **`gateway.ts`**: Listener, token table, forwarder, spend ledger, cap
- **Dispatch hook**: Mint token, set base URL, drop keys
- **`gateway` job**: Kept alive by launchd or systemd

### Data Flow
Dispatch to gateway token mint to child env. Child call to gateway to token check to cap check to upstream with the real key to usage parse to spend ledger.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `executor-audit.ts` allowlist | Passes `ANTHROPIC_` and `OPENAI_` prefixes | unchanged; bots removes the key variables before dispatch | `(cd $D && npx vitest run --no-coverage)` prints 0 failed |
| 003 cost capture | Parses usage from output | gateway spend takes precedence when present | The run-cost suite prints 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and builds the fake upstream. Implementation adds the gateway, tokens, the cap, the dispatch hook and the job. Verification runs the key-leak grep, the timing case and both suites.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Tokens, cap arithmetic, bind refusal, subscription ignore | vitest |
| Integration | A fixture run through the gateway to a fake upstream | vitest |
| Golden | Gateway units | vitest and the CI systemd job |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 002 and 003 merged | Internal | Planned | No API-key decision, no price table |
| API keys chosen | External | Operator action OA11 | Only live use waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A run not routed through the gateway changes, or a key appears in a written file.
- **Switch**: the BOT.md key `gateway: true`, beside `metered: true`. Absent reads as false, so a bot without it runs exactly as before and never asks the gateway, and removing it from one bot takes that bot off the gateway.
- **Procedure**: Remove `gateway: true` and `budget.maxCostUsd` from the routed bots, or revert with `git revert <sha>`; with no routed bot the gateway is never asked.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 002 and 003 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 011-egress-allowlist |
<!-- /ANCHOR:phase-deps -->

---

<!-- ANCHOR:dependency-graph -->
## L3: DEPENDENCY GRAPH

```
fake upstream ──► gateway.ts ──► dispatch hook ──► gateway job
                     │
                     └──► spend ledger ──► budget cap
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|-----------|------------|----------|--------|
| gateway.ts | None | Forwarding and tokens | dispatch hook, cap |
| Spend ledger and cap | gateway.ts, 003 price table | cost-capped end | None |
| Dispatch hook | gateway.ts | Child env without keys | gateway job |
| gateway job | Dispatch hook | Kept-alive service | None |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **Forwarding and tokens** - 2 days - CRITICAL
2. **Spend and cap** - 2 days - CRITICAL
3. **Dispatch hook and job** - 2 days - CRITICAL

**Total Critical Path**: About 6 working days

**Parallel Opportunities**:
- The golden units and the install guide section can be written while the cap is built
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|-----------|-------------|------------------|--------|
| M1 | Forwarding works | A token call reaches the fake upstream | Forward and token cases pass | After the first two implementation tasks |
| M2 | Cap works | A run ends cost-capped | Cap case passes | After the cap task |
| M3 | Ready to merge | All criteria Met | Both suites 0 failed | Verification |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

### ADR-001: An in-runtime loopback proxy, not an external gateway product

**Status**: Accepted

**Context**: The gateway must hold keys, mint run tokens and enforce a cap, on one host, with no inbound port.

**Decision**: Build it in the bots runtime on `node:http`, bound to 127.0.0.1 and kept alive by the existing job seams.

**Consequences**:
- No new runtime dependency and no second config language
- The proxy covers only the two APIs bots executors use; a new provider is a code change

**Alternatives Rejected**:
- An external LLM gateway product: a second service with its own config and update path, for two API shapes

---

## L3: AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Confirm the build runs in this phase's own worktree, `*-r022-010`, never in the coordinator's checkout.
2. Read `spec.md`, this plan and `tasks.md`, and find the first open task.
3. Confirm every phase in the Setup row of L2: PHASE DEPENDENCIES has merged.
4. Confirm no task needs a real account, VM or spend; each external surface has its fake.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change; note anything else as a follow-up |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-SAFE | Never add a bypass or skip-permission flag to any executor command |

### Status Reporting Format
One line per task in `goal.md` section 4: the task id, Done or Blocked, and the verify command's observed output.

### Blocked Task Protocol
A task that needs an operator action is marked `[B]` with the action's id from the parent spec (for example OA10), its fake-backed part is finished, and the phase reports the block instead of working around it.

---
