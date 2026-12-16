---
title: "Goal: Phase 3: memory-proposal-sightings"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "memory proposal sightings goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings"
    last_updated_at: "2026-12-13T12:52:00Z"
    last_updated_by: "phase-3-verification"
    recent_action: "Closed the phase's verification against the gate, the typecheck and the acceptance rows"
    next_safe_action: "Conductor commits the phase and closes it"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: memory-proposal-sightings

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator see how often, and from which last run and source, bots keep proposing a fact that already waits in an open memory proposal, without ever writing that fact unconfirmed.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A sighting never promotes. Only an operator's `confirm` writes a fact to memory, after any number of sightings. |
| D2 | The count lives on the open item as `sightings`, `lastSightingRunId` and `lastSightingSource`, absent until the first repeat. Absent reads as one. |
| D3 | The count is written only under the item lock every answer takes, after a fresh read shows the item still open. A busy lock or a closed item skips the count and never raises a second item. |
| D4 | The source is the run's requesting source (`seed.source`), pattern-checked, not the definition's trigger kind. |
| D5 | The question, grant, options and expiry of the item never change, and a confirmed entry keeps naming the first run. |
| D6 | Builds use fakes only: the codex stub and a throwaway state root. No paid API, real credential, real message or real host. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/needs-you.vitest.ts tests/runner.vitest.ts tests/cli-run.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts)` prints 0 failed.
- [x] Three stub runs naming one fact leave one item with `sightings` 3, pinned by a test that failed on the start commit.
- [x] No memory file holds the fact until a confirm, pinned by a passing test.
- [x] `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0.
- [x] Every row of `acceptance-criteria.md` reads `Met`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-13 against HEAD `3dde91c9091` |
| Baseline | Done | T001 before any edit: `npx vitest run --no-coverage tests/needs-you.vitest.ts tests/runner.vitest.ts tests/cli-run.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts` printed `Test Files 5 passed (5)`, `Tests 248 passed (248)`, 0 failed, exit 0 |
| Setup (T001-T003) | Done | Seams re-read, 10 cases written across the four test files, and each file prints a failure for them on the unchanged code. No source file touched |
| Build | Done | The three fields and their validation, `recordProposalSighting`, the runner branch, the CLI read and the two docs passages. Ten new cases written first and seen failing on the unchanged code |
| Verification | Done | The gate command printed `Test Files 5 passed (5)`, `Tests 258 passed (258)`, 0 failed, exit 0 in 274.21s, and the same counts again from the final state in 262.13s, ten above the 248-case baseline. Typecheck exited 0. All eight acceptance rows are `Met` and all nineteen checklist items are checked |
| Closure | Done | `validate.sh --strict` printed `RESULT: PASSED`, Errors 0, Warnings 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Research line drift | Research rank 10 cites `runner.ts:584-588`, `:2531-2535` and `:2545-2551`. At HEAD the match is `:585-588`, the skip branch `:2531-2536` and the item `:2545-2571`. The spec cites HEAD |
| Three fields, not two | The research names two item fields plus a trigger kind. This plan stores three: the count, the last run id and the last run's source |
| Seam drift in this worktree | The repeat check reads `reason: 'fact-proposed'` at `runner.ts:593` and `acquireItemLock` at `needs-you.ts:763`, one line each, each as T002 expects. The spec's `:585-588` is the same block at the commit it measured |
| The other-bot case needs its own count | Written first as a two-run guard, it passed on unchanged code, because the behaviour it pins already held. It now runs the other bot twice and asserts a count of 2 on that bot's own item, so it fails at the start commit for the phase's own reason and still pins that the match keys on the bot |
| CHK-011 reads the packet's own diff | Its pattern reads the whole diff, so it also matches the task lines this phase ticks in `tasks.md`. The check can only pass when it names the source paths, which is the shape CHK-013 already uses. The verification step ran it over `git diff -U0 -- .skilled/` and it printed nothing |
| The shared sink dropped the sighting | The two failing runner cases were not the feature's fault: `sinkAllowlist` in `observability-events.cjs` keeps only the keys `SINK_ALLOWLIST_KEYS` names, and `itemId`, `sightings` and `sighting` were none of them. The verification step first widened that set, which reached into a file another skill owns, and the widening was reverted. The event now rides keys the sink already keeps: the count as `count`, the word that stopped it as `reason` and the item id as `detail`. Both cases pin those words |
| CHK-040 names files by shorthand | Both `plan.md` and `tasks.md` name every file through the packet's own `R`, `L`, `T` and `S` prefixes, so the full paths in `spec.md` never appear there. Read with those prefixes expanded, all nine resolve, and `$L/README.md` is the lib README |

### New cases at the start commit

T003 wrote every case of this phase before any source edit and ran each named file against the
unchanged code. Each case is listed with the failure it printed.

| File | Case | Failure on the unchanged code |
|------|------|-------------------------------|
| `tests/needs-you.vitest.ts` | carries the count only on a memory proposal, all three fields together and each one checked | AssertionError: expected false to be true. `validateNeedsYouItem` refuses the three fields as `unknown-key` |
| `tests/needs-you.vitest.ts` | counts a repeat on the open item once per run and moves nothing else | TypeError: `recordProposalSighting` is not a function |
| `tests/needs-you.vitest.ts` | skips the count while another answer holds the item lock | Error: `unknown-key`, raised where the counted item is written |
| `tests/needs-you.vitest.ts` | skips the count on an item answered before it, leaving the stored answer untouched | Error: `unknown-key`, raised where the counted item is written |
| `tests/needs-you.vitest.ts` | refuses a count on an item that is not a memory proposal | TypeError: `recordProposalSighting` is not a function |
| `tests/runner.vitest.ts` | memory proposal: a repeated fact raises the count on the open item and stores nothing | AssertionError: the item carries no `sightings`, `lastSightingRunId` or `lastSightingSource` |
| `tests/runner.vitest.ts` | memory proposal: a locked item skips the count and the run still completes | AssertionError: the observability stream does not contain `"sighting":"item-busy"`, the wording the case carried then; it reads `"reason":"item-busy"` since the event moved to the sink's own keys |
| `tests/runner.vitest.ts` | memory proposal: the same fact from another bot counts on that bot own item | AssertionError: the other bot's own item carries no `sightings` |
| `tests/cli-run.vitest.ts` | prints the count of a repeated proposal and none of its keys on an item that has no count | Error: `unknown-key`, raised where the counted item is written |
| `tests/answer.vitest.ts` | confirm on a counted proposal writes one entry naming the first run | Error: `unknown-key`, raised where the counted item is written |

Observed counts, each run against the unchanged code: `needs-you.vitest.ts` 5 failed | 20 passed (25), exit 1. `runner.vitest.ts` 3 failed | 93 passed (96), exit 1, its three failures being the new cases. `cli-run.vitest.ts` 1 failed | 69 skipped (70, filtered to the new case), exit 1. `answer.vitest.ts` 1 failed | 63 passed (64), exit 1.
<!-- /ANCHOR:log -->
