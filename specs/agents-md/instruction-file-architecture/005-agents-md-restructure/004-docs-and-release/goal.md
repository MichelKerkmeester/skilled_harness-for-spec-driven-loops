---
title: "Goal: Phase 4: docs-and-release"
description: "The durable directive this phase executes against and the criteria that decide when it is done."
trigger_phrases:
  - "docs and release goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/004-docs-and-release"
    last_updated_at: "2026-12-24T05:40:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Landed on main with green workflows"
    next_safe_action: "After tag v4.2.2.2, refresh the manifest and close"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-004-docs-and-release"
      parent_session_id: null
    completion_pct: 80
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: docs-and-release

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make every document agree with the shipped AGENTS.md and leave the manifest correct after the release.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | A note that is already tagged is never edited. |
| D2 | Counts are copied from printed output. |
| D3 | The phase stays open until the manifest was refreshed after the tag. |
| D4 | Landing and releasing need the operator's own yes. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The search for the old counts and the prefix rule finds no line about this file
- [x] The next patch note names every behavior change of the ledger
- [x] All suites and the three workflows pass on the final commit
- [ ] `agents-md-manifest.cjs --check` exits 0 after the release tag
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Approval | Given | Operator, 2026-12-24: build phase 004, then land on `main`. Publishing the release stays with the operator |
| Note to write | Chosen | The newest tag is `v4.2.2.1`, so the note is `v4.2.2.2` |
| Documents | Done | Commit `799925cf88f`: catalog, playbooks, patch note, seven skill entries and the release step |
| Local gates | Done | On `c358b03de5b`, with `main` merged in: doctor suites 1753 passed, 0 failed, 0 skipped. The manifest, the source check and the canary exit 0. The script tests and the gate-critical suites of the workflows have 0 failures |
| Landing | Done | `90ca8a180d0` on `main`: 23 workflow runs, all passed. The advisory log prints `PASS: 38 sections, 7 pins` |
| Release tag | Open | The manifest refresh follows `v4.2.2.2` |

### Deviations and findings

| Item | Note |
|---|---|
| Counts were already wrong | The catalog says 44 sections where the manifest holds 43. Three canary documents say 21 anchors where it prints 20 |
| The manifest goes stale at each tag | It keeps the bodies of the last six release tags |
| Lines the search leaves | 40 lines, none about this file: 16,384 bytes in the bots, history lookup and compaction documents, and "delivery prefix" in a retrieval fixture |
| `agents-md-integration.md` | Read against the new text and left as it is |
| The note covers this packet only | `main` holds other work since `v4.2.2.1` that the note does not name yet |
| CI never sees a stale history | The advisory job checks out without tags and prints `history was not compared`. Only a local `--check` finds it |
| One canary case fails at random | `check-rule-copies.test.sh` pipes output into `grep -q` under `pipefail`. Under load it once reported a missing text that was there, then passed 7 of 7 reruns. A copy of the pipe missed 10 of 12,000 matches and a here-string none. The helper is older than this packet and was not changed |
<!-- /ANCHOR:log -->
