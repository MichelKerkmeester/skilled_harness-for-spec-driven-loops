---
title: "Feature Specification: Phase 1: quota-error-classes-and-reset-parse"
description: "A plain 429 Too Many Requests line is classed quota with retryable false, the same as a used-up allowance, so a fan-out lineage that hit a short rate limit is never retried. The reset time a provider prints is never read."
trigger_phrases:
  - "quota error classes and reset parse"
  - "phase 1 quota error classes and reset parse"
  - "rate_limit failure class"
  - "resetAt parse"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: quota-error-classes-and-reset-parse

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 4 |
| **Predecessor** | None |
| **Successor** | 002-recovery-decider-and-retry-ladder |
| **Handoff Criteria** | `classifyLineageFailure` returns `rate_limit` with `retryable: true` for a plain 429 and carries `reset_at` when the output names one |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Recover deep-loop fan-out workers from provider quota and rate-limit stops specification.

**Scope Boundary**: Classification and parsing in `cli-guards.cjs` only. No retry timing, no pool change and no routing.

**Dependencies**:
- `detectQuotaExhaustion` and `classifyLineageFailure` in `runtime/scripts/lib/cli-guards.cjs` (lines 273 and 296)
- The two call sites that set `quotaExhausted` in `runtime/scripts/fanout-run.cjs` (lines 6270 and 6309)

**Deliverables**:
- A `rate_limit` failure class that is retryable
- A `parseQuotaResetAt` helper and a `reset_at` field on the classification result
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`QUOTA_EXHAUSTION_PATTERNS` in `cli-guards.cjs` includes `/too\s+many\s+requests/i` (line 260), so a plain 429 is reported as allowance exhaustion. `classifyLineageFailure` retries only `timeout`, `salvage_miss` and `artifact_miss`, so the measured 429 below comes back `quota`, `retryable: false`, `retry_verdict: fatal`. A provider line such as "resets 12:50pm (Europe/Amsterdam)" is matched but its reset time is thrown away.

### Purpose
A short rate limit is classed as retryable and its reset time, when printed, travels with the failure, while real allowance exhaustion stays `quota`.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node -e "const g=require(\"./.skilled/skills/system-deep-loop/runtime/scripts/lib/cli-guards.cjs\");const q=g.detectQuotaExhaustion(\"Error: 429 Too Many Requests\",\"\");const c=g.classifyLineageFailure({exitCode:1,quotaExhausted:q!==null});console.log(JSON.stringify({quota:q,failure_class:c.failure_class,retryable:c.retryable,retry_verdict:c.retry_verdict}))"
{"quota":{"cause":"Error: 429 Too Many Requests"},"failure_class":"quota","retryable":false,"retry_verdict":"fatal"}
exit 0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `RATE_LIMIT: 'rate_limit'` entry to `LINEAGE_FAILURE_CLASSES` and make it retryable in `classifyLineageFailure`.
- Move `/too\s+many\s+requests/i` and bare `429` status lines into a separate rate-limit pattern list, so `detectQuotaExhaustion` returns `kind: 'rate_limit'` or `kind: 'quota'` beside `cause`.
- Add `parseQuotaResetAt(stderr, stdout, nowMs)` that reads structured or epoch values first, then "resets 12:50pm (TZ)" text, and returns epoch ms or null.
- Carry the parsed value as `reset_at` on the classification result.

### Out of Scope
- Retry timing and the delay ladder - phase 002 owns every timing decision.
- Rerouting to another pool - phase 003 owns the registry.
- Copying the structured-error reader from `.opencode/plugins/opencode-goal.js:1054-1090` - that code reads error objects, not stderr text, so only its unit handling is reused as logic.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/cli-guards.cjs` | Modify | New class, split pattern lists, reset parser, `reset_at` field |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Pass the detected kind and reset text into the failure at lines 6270 and 6309 |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/cli-guards-quota-classes.vitest.ts` | Create | Table tests for the split and the parser |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A lineage whose output holds only "429 Too Many Requests" classifies as `rate_limit` with `retryable: true`. |
| REQ-002 | A lineage whose output says the allowance is exhausted ("quota exceeded", "insufficient credits", "resource_exhausted") still classifies as `quota` with `retryable: false`. |
| REQ-003 | The measured command in this spec, rerun after the change, prints `"failure_class":"rate_limit"` and `"retryable":true`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `parseQuotaResetAt` returns epoch ms for a structured `retry-after` seconds value, an epoch value and "resets 12:50pm (Europe/Amsterdam)" text, and null for text with no reset. |
| REQ-005 | `classifyLineageFailure` returns `reset_at` as epoch ms or null on every result, and existing callers that ignore the field behave as before. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The measured node command prints `{"quota":{"cause":"Error: 429 Too Many Requests","kind":"rate_limit"},"failure_class":"rate_limit","retryable":true,"retry_verdict":"transient"}`.
- **SC-002**: `npx vitest run tests/unit/cli-guards-quota-classes.vitest.ts tests/unit/cli-guards-needs-input.vitest.ts tests/unit/fanout-run.vitest.ts` from the runtime folder exits 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Provider wording for resets differs per CLI | A missed format leaves `reset_at` null | Null is safe: phase 002 falls back to the fixed ladder |
| Risk | A hard quota line that also says "too many requests" turns retryable | Med | Quota patterns are checked first, so any exhaustion wording wins over the rate-limit match |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Parsing reads at most all stderr and the last 40 stdout lines, the same bound `detectQuotaExhaustion` uses today.
- **NFR-P02**: N/A for throughput: the parser runs once per failed lineage.

### Security
- **NFR-S01**: The `cause` text stays capped at 300 characters, as today.
- **NFR-S02**: The parser never evaluates provider text; it only applies fixed regexes and `Date.parse`.

### Reliability
- **NFR-R01**: A parse failure returns null and never throws.
- **NFR-R02**: A reset time in the past or more than 7 days out returns null.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: empty stderr and stdout return no quota match and `reset_at: null`.
- Maximum input: a 10 MB stdout is read only through its last 40 lines.
- Failure path: an unparseable time zone in "resets 12:50pm (Mars/Base)" returns `reset_at: null` and keeps the `rate_limit` class.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Two source files, one new test file, about 120 lines |
| Risk | 10/25 | Changes a shared failure class read by the pool and the ledgers |
| Research | 6/20 | Reset text formats per provider CLI |
| **Total** | **24/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which reset formats do the OpenCode Go and DeepSeek CLIs print? The build collects one real line from each before writing the parser rows.
- None else blocks the plan.
<!-- /ANCHOR:questions -->

---
