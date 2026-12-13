---
title: "Goal: Phase 13: matrix-adapter"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "matrix adapter goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/013-matrix-adapter"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-013"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 13: matrix-adapter

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator can get prompts and answer them in an unencrypted Matrix room, and a retried send never duplicates.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Unencrypted rooms only; an encrypted room is refused, never sent plaintext. |
| D2 | No Matrix library is added without the operator's approval; the transport uses `fetch`. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run --no-coverage tests/channel-matrix.vitest.ts` exits 0 in `.skilled/skills/system-skilled-bots/runtime`, with the txnId, resume and encrypted cases.
- [ ] `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0 with Matrix in the table.
- [ ] `npx vitest run --no-coverage` and `npm run typecheck` both exit 0 in `.skilled/skills/system-skilled-bots/runtime`.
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
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | `BASE` is `8a897d1341d`, the integration head the worktree was fast-forwarded to. The builder brief forbids the whole suite in a build worktree, so the baseline is the 18 test files this change touches or that import what it changes: 773 passed of 773, exit 0, 2026-12-13 |
| Measured behavior re-run | Done | Re-run 2026-12-13 on `BASE`, with line drift: the capability-matrix hits moved to `lib/channel.ts` lines 234 and 238 (were 149 and 153), and `lib/delivery.ts` (35, 70) and `bots.cjs` (2010, 2062) now read `CAPABILITY_MATRIX` too. None is a Matrix transport, and `ls lib` still finds no matrix file (rg exit 1) |
| Build | Done | The transport, setup, the CLI row, the docs and the tests are in; the gates are in `implementation-summary.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Whole suite | `plan.md`, T011 and CHK-021 ask for the whole suite. The builder brief forbids it in a build worktree and the coordinator runs it once at merge, so the targeted affected files are the gate here |
| Installer | `spec.md` lists `installer.ts` to modify. It needed no change, because the listener label is derived from the one name list; a test pins the `listen:matrix` job instead |
| Wider docs | The install guide, two feature-catalog pages and `lib/README.md` changed beyond the spec's list, because a new name in the one list changes the output they show |
| Retries after five tries | An uncertain Matrix send is retried, and after the fifth try the queue fails it even though a part may have landed. Recorded as a known limitation; the queue's last-attempt rule is the queue's own |
<!-- /ANCHOR:log -->
