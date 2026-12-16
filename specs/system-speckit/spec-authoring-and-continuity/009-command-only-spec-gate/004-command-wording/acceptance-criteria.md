---
title: "Acceptance Criteria: Phase 4: command-wording"
description: "Acceptance criteria for phase 4: every tracked command passage that hands its folder question or answer to Gate 3 is reworded so the command's own setup asks for and binds the folder, compiled deep contracts are regenerated and the closing grep gates pass."
trigger_phrases:
  - "command wording acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/004-command-wording"
    last_updated_at: "2026-12-16T07:57:46Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-command-wording"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: command-wording

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `009-command-only-spec-gate/004-command-wording`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the tracked command tree, When the exact inventory grep runs, Then all 23 files and 59 hits appear in the `spec.md` inventory with file, line(s), wording gist and one class, plus the supplementary `gate_3` identifier rows | `git ls-files -z .skilled/commands \| xargs -0 rg -n 'Gate 3\|Gate-3' \| wc -l` prints 59 and `-l` prints 23, and `spec.md` lists every hit path with one of the five class labels. Evidence: `.skilled/commands/deep/loop.md:24` | Met | - |
| AC-002 | REQ-002 | Given every row at class `reword`, When the passage is edited, Then it names the command's own setup as the asker or binder of the folder and no retired Gate 3 ownership phrase remains | `git ls-files -z .skilled/commands \| xargs -0 rg -n 'Gate 3 answer\|Gate 3 spec folder question\|spec folder question is Gate 3\|because Gate 3 is a required stop\|Re-evaluate Gate 3\|Resolve the owning spec folder through Gate 3\|Gate 3 carry-over\|Gate 3 was answered\|Gate 3 was never answered\|Gate 3 was skipped\|asking gate_3\.standard_question'` prints no line and exits 1. Evidence: `.skilled/commands/speckit/handoff.md:36` | Met | - |
| AC-003 | REQ-003 | Given the reworded deep sources, When both compiled contracts are rebuilt with the compiler, Then the compiler writes both tracked paths and the drift check exits 0 | `node .skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs --command deep/review --write` prints `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown`, the same with `--command deep/research` prints `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown`, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` exits 0 with `[CONTRACT DRIFT] OK commands=2`. Evidence: `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown:1` | Met | - |
| AC-004 | REQ-004 | Given the reworded commands and regenerated contracts, When the closing grep gate runs, Then only non-reword rows remain and the negative ownership phrase grep is empty | `git ls-files -z .skilled/commands \| xargs -0 rg -n 'Gate 3\|Gate-3' \| wc -l` prints 36 and `-l` prints 13 across the allowlisted files, and the AC-002 negative grep prints no line. Evidence: `.skilled/commands/speckit/save.md:15` | Met | - |
| AC-005 | REQ-005 | Given `/speckit:complete`, When the phase edits land, Then its existing `Q1. Spec Folder` presentation and auto binding stay intact and only the line 493 attribution changes | `rg -n 'Q1\. Spec Folder' .skilled/commands/speckit/assets/speckit-complete-presentation.txt` prints line 72, `git diff --quiet -- .skilled/commands/speckit/assets/speckit-complete-presentation.txt` exits 0 and `git diff -U0 -- .skilled/commands/speckit/assets/speckit-complete.yaml` shows only the line 493 wording pair. Evidence: `.skilled/commands/speckit/assets/speckit-complete-presentation.txt:72` | Met | - |
| AC-006 | REQ-006 | Given every row at class `keep`, When the phase completes, Then its Gate 3 mention is unchanged and its justification says why it holds with the flag off and on | `rg -n 'Gate 3 is already satisfied by that folder' .skilled/commands/deep/research.md .skilled/commands/deep/review.md` prints 2 lines, `rg -n 'Gate 3 is pre-resolved' .skilled/commands/speckit/assets/speckit-plan.yaml .skilled/commands/speckit/assets/speckit-complete.yaml .skilled/commands/speckit/assets/speckit-implement.yaml .skilled/commands/speckit/assets/speckit-ai-council.yaml` prints 5 lines, `git diff --quiet -- .skilled/commands/deep/assets/deep-research.yaml` exits 0 and `git diff --name-only -- .skilled/commands/doctor` prints only `agents-md-manifest.json`, which phase 003 regenerated and this phase does not touch. Evidence: `.skilled/commands/deep/research.md:66` | Met | - |
| AC-007 | REQ-007 | Given the phase scope, When the working tree is checked, Then no file under `.skilled/commands/doctor` changes and both phase 003 manifest checks stay green | `git diff --name-only -- .skilled/commands/doctor` prints only the phase 003 `agents-md-manifest.json` regeneration, `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` exits 0 with the PASS line and `node .skilled/commands/doctor/scripts/agents-md-check.cjs --source` exits 0 with `STATUS=OK rows=12 findings=0 unknown=0`. Evidence: `.skilled/commands/doctor/assets/agents-md-manifest.json:1` | Met | - |
| AC-008 | REQ-008 | Given the `sk-skill-convert` test fixture, When the phase completes, Then its line 415 stays unchanged because no doctor test asserts the old text | `git diff --quiet -- .skilled/commands/doctor/scripts/tests/fixtures/sk-skill-convert/source/sk-git/SKILL.md` exits 0 and `rg -n 'File modifications require the spec folder question' .skilled/commands/doctor/scripts/tests --glob '!**/fixtures/**'` prints no line. Evidence: `.skilled/commands/doctor/scripts/tests/fixtures/sk-skill-convert/source/sk-git/SKILL.md:415` | Met | - |
| AC-009 | REQ-009 | Given the supplementary snake_case inventory, When the ai-council asset is reworded, Then line 55 names the setup question the asset defines and the internal `gate_3` identifiers stay intact | `rg -n 'gate_3\.standard_question' .skilled/commands` prints no line and `rg -n '^gate_3' .skilled/commands/speckit/assets/speckit-ai-council.yaml .skilled/commands/speckit/assets/speckit-implement.yaml` prints lines 40 and 107. Evidence: `.skilled/commands/speckit/assets/speckit-ai-council.yaml:55` | Met | - |
| AC-010 | REQ-010 | Given the new prose in reworded passages, When the diff added lines are checked, Then they contain no em dash, semicolon or serial comma | `git diff --word-diff=porcelain -- .skilled/commands/deep .skilled/commands/speckit \| rg '^\+[^+]' \| rg ';\|—\|, (and\|or) '` prints no line. The scope leaves out `.skilled/commands/doctor`, whose only diff is the phase 003 manifest quoting the existing Gate 3 heading em dash. Evidence: `.skilled/commands/speckit/assets/speckit-plan.yaml:362` | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Yes. Every row is Met. The closing grep leaves 36 non-reword hits in 13 files, the negative grep is empty and the contract drift check passes.
<!-- /ANCHOR:closure -->
