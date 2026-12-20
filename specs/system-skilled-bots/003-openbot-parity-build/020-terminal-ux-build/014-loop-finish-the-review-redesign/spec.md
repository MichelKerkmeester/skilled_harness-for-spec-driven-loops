---
title: "Feature Specification: Phase 14: loop-finish-the-review-redesign"
description: "The bots terminal screen review redesign from packet 013 still has a flaky pty smoke harness and frames that differ from the approved mockups. This phase finishes that redesign as one graph loop: the harness fix, the fidelity fixes, then the gate, the review, the difference list, the retake and the closeout."
trigger_phrases:
  - "loop finish the review redesign"
  - "phase 14 loop finish the review redesign"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 14: loop-finish-the-review-redesign

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-19 |
| **Branch** | `worktrees/785-bots-tui-review-redesign` |
| **Parent Spec** | ../spec.md |
| **Phase** | 14 of 14 |
| **Predecessor** | 013-review-redesign-build |
| **Successor** | None |
| **Handoff Criteria** | The loop status prints `"stop":"done"` and the crate gate script exits 0. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 14** of the finish the review redesign specification.

**Scope Boundary**: The bots-tui crate drawing code and its tests, the recorded golden frames, the frame document mirrors, and the published screenshots. The verify scripts under `scratch/verify/` and the loop contract files stay unchanged.

**Dependencies**:
- Packet `013-review-redesign-build`, which holds the redesign this loop finishes and the mockup frames that set the fidelity target.
- The recorded frames in `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt`.
- The CLI executors named in `goal.md` decision D3.

**Deliverables**:
- A pty smoke harness that passes 15 runs in a row.
- Frames that match the approved mockups, fixed in the drawing code.
- A green crate gate, a clean review round, the difference list, the retaken screenshots and a strict-validating closeout.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots terminal screen draws frames that differ from the approved mockups, and the pty smoke harness flakes between runs. Packet 013 built the review redesign and left these differences open.

### Purpose
Finish the review redesign as one graph loop so the frames match the approved mockups, the crate gate is green, and the loop reports stop done.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign
{"shape":"graph","cap":5,"round":3,"items_done":13,"items_total":15,"open_items":[{"id":"retake","area":null},{"id":"closeout","area":null}],"findings":{"p0":0,"p1":0,"fixed":0},"stop":"continue","reason":"work remains","stalls":[],"in_flight":[{"item":"retake","area":null,"owner":null,"started_at":"2026-12-20T01:28:29.552Z","lease_ms":600000,"lease_expired":false}],"stale":[]}
```

The status line above was captured while the loop ran. It shows 13 of 15 items verified and the retake and closeout items still open.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Close the pty harness flake so the whole pty_smoke binary passes 15 runs in a row.
- Fix the mockup fidelity items in the crate drawing code so the four frames match the approved mockups.
- Run the crate gate, the code review, the release pty smoke, the difference list, the screenshot retake and the closeout.

### Out of Scope
- Changes to the verify scripts under `scratch/verify/` - the loop contract pins them by sha256.
- Fixture data edits that hide a code behavior - decision D2 fixes frames in the drawing code only.
- New screen features beyond the review redesign - packet 013 owns the redesign itself.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/pty_smoke.rs` | Modify | Wait for drawn screen events so the harness stops flaking. |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/` | Modify | The drawing code the fidelity items fix: layout, components, screens, state, update and text. |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt` | Modify | The recorded frames the fidelity verify reads. |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/mockups.md` | Modify | The frame document copied into the packet mirrors with each drawing change. |
| `specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/implementation-summary.md` | Modify | The difference list lands here under one heading per mockup. |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/` | Modify | The published PNGs, contact sheet and index the retake refreshes. |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
No Watch Set is declared for this packet. The verify scripts are pinned by sha256 in the loop contract rows of `loop-state.jsonl`, so a separate watch list would duplicate the loop contract.
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The whole pty_smoke binary passes 15 runs in a row. | `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/pty-stress.sh` exits 0 and prints `all 15 runs passed`. |
| REQ-002 | Every fidelity item frame check passes with the crate green. | `node specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/fidelity.cjs bots-column` exits 0, and the same command with each other fidelity item name from `loop.md` exits 0. |
| REQ-003 | fmt, clippy and every test target pass with at least 1,199 tests. | `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh` exits 0. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | The newest review round reports no P0 and no open P1. | `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/review.sh` exits 0. |
| REQ-005 | The release build passes pty_smoke. | `cargo test --release --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test pty_smoke` exits 0. |
| REQ-006 | The 013 implementation summary lists every remaining difference under one heading per mockup. | `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/diff-list.sh` exits 0. |
| REQ-007 | Every published PNG, the contact sheet and the index are newer than the last crate commit. | `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/retake.sh` exits 0. |
| REQ-008 | 013 and 014 validate strict with RESULT: PASSED and 013 has no open task. | `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/closeout.sh` exits 0. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign` prints `"stop":"done"`.
- **SC-002**: `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh` exits 0.
- **SC-003**: `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/closeout.sh` exits 0, so 013 and 014 validate strict with RESULT: PASSED and 013 has no open task.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Packet `013-review-redesign-build` | The fidelity target and the difference list live there, so the loop cannot finish without it. | Stop and list every open item as a follow-up in the 013 `implementation-summary.md`, per decision D1. |
| Risk | A worker bends fixture data to make a frame pass. | Med | Decision D2 fixes frames in the drawing code only, and the fidelity verify reads the recorded frames in `tests/golden/mockups.txt`. |
| Risk | The review dispatch refuses self-invocation because the coordinator is a Claude Code session. | Med | Decision 8 in `scratch/decisions.md` ran the review on cli-opencode DeepSeek with a Mistral Vibe second lens. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None. Every decision the loop needed is recorded in `goal.md` and `scratch/decisions.md`.
<!-- /ANCHOR:questions -->

---
