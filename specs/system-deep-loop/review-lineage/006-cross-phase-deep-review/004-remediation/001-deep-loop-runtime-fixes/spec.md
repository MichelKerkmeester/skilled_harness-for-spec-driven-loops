---
title: "Feature Specification: Phase 1: deep-loop-runtime-fixes"
description: "Fix the seven confirmed deep-loop runtime findings: a pooled Vibe lineage keeps its copied sign-in, a pooled single dispatch trusts exit 0 alone, and five smaller defects in the pool copy-back, reset parsing, ledger admission and specs-root check."
trigger_phrases:
  - "deep loop runtime fixes"
  - "phase 1 deep loop runtime fixes"
  - "pooled vibe sign-in cleanup"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: deep-loop-runtime-fixes

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-19 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 4 |
| **Predecessor** | None |
| **Successor** | 002-bots-runtime-fixes |
| **Handoff Criteria** | Every acceptance row is Met, the six deep-loop suites pass, and `validate.sh --strict` prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Remediate the confirmed cross-phase deep review findings specification.

**Scope Boundary**: The deep-loop runtime findings P1-1, P1-2 and P2-1 to P2-5 of `../../review-synthesis.md` §3, in `.skilled/skills/system-deep-loop/runtime/scripts/`.

**Dependencies**:
- The review synthesis, which cites each finding at file:line.
- The pooled Vibe route (`vibe-a-m5flash`, `vibe-b-m5flash`) for the implementation workers.

**Deliverables**:
- Code fixes in five runtime files, each with a test that fails before the fix.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A pooled Vibe fan-out lineage copies the pool's access and refresh token into `<lineage>/vibe-home/` and never removes it, so a live sign-in stays inside the cloud-synced checkout after the run. A pooled single dispatch through `quota-failover-run.cjs` reports success on exit 0 before it reads Vibe's `export.json`, so an unfinished run counts as finished. Five smaller defects sit beside these: an unlocked pool copy-back, an unguarded copy-back call, a reset parser that reads `500ms` as 500 minutes, a lane admission reader that skips the ledger hash chain, and a specs-root check that refuses `.opencode/specs/`.

### Purpose
Every confirmed deep-loop runtime finding is fixed and each fix is held by a test.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node -e 'const q=require("./.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-account-state.cjs");console.log(q.parseResetInMs("resets in 500ms",0))'
30000000

$ cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/{quota-failover-run,quota-pool-registry,quota-account-state,phased-folder,fanout-record-admission,fanout-run}.vitest.ts
Test Files  6 passed (6)
     Tests  318 passed (318)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Remove the copied sign-in files from a pooled lineage's Vibe home once its copy-back has run.
- Make a pooled Vibe single dispatch read `export.json` before it reports success.
- Serialize the pool copy-back under a lock and guard its call in the single-dispatch path.
- Read `ms` as milliseconds in the reset parser and check the ledger hash chain in lane admission.
- Accept `.opencode/specs/` beside `specs/` in the phased-folder candidate check.

### Out of Scope
- The non-iteration and scope-less frame admission notes of P2-4 - the synthesis files them as hardening with no broken claim, and the hash chain is the part a verified reader already enforces.
- Live provider capture of a quota refusal that exits 0 - it needs a spent account, which the run cannot produce on demand.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Clear the lineage sign-in after copy-back; verify the ledger hash chain in `readLineageLedgerEvents` |
| `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs` | Modify | Read the Vibe export before a success return; guard the copy-back call |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs` | Modify | Add the sign-in clear helper; take a lock around `copyBackIfNewer` |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-account-state.cjs` | Modify | Read `ms` in `parseResetInMs` |
| `.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs` | Modify | Accept both spec roots in `locateCandidate` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/*.vitest.ts` | Modify | One test per fix |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs
.skilled/skills/system-deep-loop/runtime/scripts/lib/vibe-account-home.cjs
.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-account-state.cjs
.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | After a pooled Vibe lineage attempt ends, whatever its outcome, the lineage's `vibe-home/` holds no `oidc_tokens.json` and no `auth_mechanism.json`, and the pool still receives a newer token through copy-back first. |
| REQ-002 | A pooled Vibe single dispatch that exits 0 returns 0 only when its `export.json` (written after the attempt started) has integer `exit_code` 0 and an `outcome` that is absent or `finished`; otherwise it runs the quota check on the export text and returns non-zero when no quota failover applies. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | `copyBackIfNewer` holds an exclusive lock on the pool home for its read, compare and write, so two concurrent callers cannot land an older token last. |
| REQ-004 | A throw from `copyBackIfNewer` in `quota-failover-run.cjs` is logged and the failover check still runs, as the fan-out call site already does. |
| REQ-005 | `parseResetInMs("resets in 500ms", 0)` returns 500, and `"resets in 2h 5m"` still returns 7,500,000. |
| REQ-006 | `readLineageLedgerEvents` returns `event: null` for a frame whose sequence is not contiguous, whose `prev_record_hash` does not match the previous frame's `record_hash` (genesis is 64 zeros), or whose `record_hash` is not the sha256 of the frame's canonical JSON without `record_hash`, and for every frame after it. |
| REQ-007 | `locateCandidate` accepts a candidate under `.opencode/specs/` as well as `specs/`, and still refuses one outside both. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each of REQ-001 to REQ-007 has a vitest case that fails with its fix reverted and passes with it applied.
- **SC-002**: The six deep-loop suites of the Measured Behavior block pass with at least 318 tests and no failure.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | DeepSeek route through the quota failover helper for the workers | No worker can run if every account is spent or a pool fails its check | Fall back to inline implementation and record the deviation |
| Risk | The hash-chain check rejects frames the real writer produces | High: every fan-out lane would lose its admission backing | The admission suite writes hand-built chained frames, so it cannot catch a disagreement with the real writer. A scan of all 765 non-quarantine lineage ledgers under `specs/` found the new reader accepts every frame the HEAD reader accepts |
| Risk | REQ-002 fails callers that pass no `--output-dir` | Med | With no `--output-dir` the export cannot be read, so the exit status stands and a warning is printed |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The copy-back lock waits at most the writer lock's default wait before it throws, and REQ-004 catches that throw.

### Security
- **NFR-S01**: No pooled lineage leaves a refresh token on disk after its attempt.

### Reliability
- **NFR-R01**: The six deep-loop suites stay green.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a lineage home with no token file clears nothing and does not throw.
- Maximum input: a ledger with hundreds of frames is verified in one pass over the sorted frame files.
- Failure path: a missing pool home makes copy-back throw, the single-dispatch path logs it and continues to the failover check.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | Five runtime files, about 150 lines with tests |
| Risk | 12/25 | Credential handling and ledger admission |
| Research | 5/20 | Every site is cited at file:line by the synthesis |
| **Total** | **27/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---
