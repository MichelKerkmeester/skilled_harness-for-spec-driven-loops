---
title: "Feature Specification: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers"
description: "Many hook, parent hub, mode and runtime READMEs open with internals instead of what the reader gains or when to reach for them, the live audit finds broken references on the same surfaces, and two READMEs carry voice-rule hard blockers. This packet adds a user-value opening to each listed README, repairs the listed broken references, clears those hard blockers and amends the hook README template so its overview opens with user value."
trigger_phrases:
  - "readme user value pass"
  - "give the hook mode and parent hub readmes"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-19 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
Readers who open a hook, parent hub, mode or runtime README often meet internals before learning what the tool does for them or when to reach for it, and every one of the 27 hook README rows in the score file reports 0 value lines in the opening. The live link audit also finds broken references across those surfaces, and the score file records 4 voice-rule hard blockers in `mcp-bladebro` and 2 in `deep-review`. A reader can pick the wrong tool, hit a dead reference or read a page that never states its value.

### Purpose
Give every listed README a short opening that says what it does for the reader and when to use it, repair the listed broken references, clear the two voice-rule hard blockers and update the hook README template so new hook READMEs open the same way.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->
```text
$ grep -E '^score \||^[0-9.]+ \| \.skilled/hooks/' specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/readme-user-value-scores.txt
score | file | words | ticks/100w | value-lines-in-opening | you/1000w | hvr | hard
45.3 | .skilled/hooks/mcp-route-guard/README.md | 750 | 10.1 | 0 | 0.0 | 100 | 0
44.1 | .skilled/hooks/session-handover/README.md | 940 | 9.6 | 0 | 0.0 | 95 | 1
44.0 | .skilled/hooks/session-cleanup/README.md | 916 | 9.5 | 0 | 0.0 | 100 | 0
43.0 | .skilled/hooks/git-live-follow/README.md | 1043 | 9.0 | 0 | 1.0 | 100 | 0
42.7 | .skilled/hooks/cli-dispatch/README.md | 1481 | 8.8 | 0 | 0.0 | 99 | 0
42.2 | .skilled/hooks/subagent-dispatch-guard/README.md | 1010 | 8.6 | 0 | 0.0 | 100 | 0
42.2 | .skilled/hooks/post-edit-quality/README.md | 792 | 8.6 | 0 | 0.0 | 100 | 0
41.9 | .skilled/hooks/git-worktree-guard/README.md | 960 | 8.4 | 0 | 0.0 | 100 | 0
41.9 | .skilled/hooks/dist-freshness/README.md | 909 | 8.5 | 0 | 0.0 | 100 | 0
41.5 | .skilled/hooks/README.md | 3493 | 8.2 | 0 | 1.4 | 97 | 0
41.4 | .skilled/hooks/session-lifecycle/README.md | 913 | 8.2 | 0 | 0.0 | 100 | 0
41.3 | .skilled/hooks/completion-evidence/README.md | 884 | 8.1 | 0 | 0.0 | 100 | 0
40.8 | .skilled/hooks/overlay-guard/README.md | 886 | 7.9 | 0 | 0.0 | 100 | 0
40.3 | .skilled/hooks/git-preflight/README.md | 1112 | 7.6 | 0 | 0.0 | 100 | 0
40.3 | .skilled/hooks/git-message-gate/README.md | 1112 | 7.6 | 0 | 0.0 | 100 | 0
40.2 | .skilled/hooks/codex-global-hooks-check/README.md | 1169 | 7.6 | 0 | 0.0 | 100 | 0
39.6 | .skilled/hooks/goal/README.md | 768 | 7.3 | 0 | 0.0 | 100 | 0
39.5 | .skilled/hooks/retry-loop-stall/README.md | 1023 | 7.2 | 0 | 0.0 | 100 | 0
39.5 | .skilled/hooks/ask-surface-guard/README.md | 980 | 7.2 | 0 | 0.0 | 100 | 0
39.3 | .skilled/hooks/decision-capture/README.md | 979 | 7.2 | 0 | 0.0 | 100 | 0
39.2 | .skilled/hooks/git-hooks-check/README.md | 861 | 7.1 | 0 | 0.0 | 100 | 0
39.0 | .skilled/hooks/env-secret-guard/README.md | 2333 | 7.0 | 0 | 2.1 | 98 | 0
38.9 | .skilled/hooks/skill-advisor/README.md | 950 | 6.9 | 0 | 0.0 | 95 | 1
38.7 | .skilled/hooks/native-mcp-advisory/README.md | 879 | 6.8 | 0 | 0.0 | 100 | 0
38.3 | .skilled/hooks/spec-gate/README.md | 2196 | 6.6 | 0 | 0.0 | 99 | 0
38.3 | .skilled/hooks/git-primary-reconcile/README.md | 1082 | 6.7 | 0 | 0.9 | 100 | 0
35.0 | .skilled/hooks/directive-lifecycle/README.md | 896 | 5.0 | 0 | 0.0 | 100 | 0
$ grep -E 'mcp-bladebro/README\.md|deep-review/README\.md' specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/readme-user-value-scores.txt
29.4 | .skilled/skills/mcp-browser-use/mcp-bladebro/README.md | 472 | 7.2 | 1 | 2.1 | 80 | 4
10.5 | .skilled/skills/system-deep-loop/deep-review/README.md | 3710 | 5.0 | 3 | 4.0 | 89 | 2
```
All 27 hook README rows report 0 value lines in the opening, with scores from 35.0 to 45.3 and 5.0 to 10.1 ticks per 100 words. The two voice-rule rows report hard blockers of 4 for `mcp-bladebro` and 2 for `deep-review`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Add a short user-value opening to the 27 hook READMEs, the hooks hub, the 8 parent hub READMEs and the 5 key mode and runtime READMEs listed in `scratch/targets-and-approach.md`
- Lead `.skilled/skills/system-deep-loop/deep-loop/README.md` with the on-demand loop builder as the root README now does, naming debug loops, clean-up rotation, self-improvement graphs and child loops
- Repair every live broken reference listed in `scratch/targets-and-approach.md` at its owning README
- Clear the voice-rule hard blockers in `mcp-bladebro` (4) and `deep-review` (2)
- Amend `.skilled/skills/sk-doc/sk-create-readme/assets/hook-readme-template.md` so its hook README overview opens with the user value

### Out of Scope
- Rewriting technical sections, headings or anchors in the target READMEs - readers and inbound links rely on them, and the pass only adds openings and fixes listed links
- Editing hook, plugin or skill code and runtime behavior - this is a documentation pass with no code changes
- READMEs outside the target and broken-reference lists, such as `.skilled/skills/local-webflow/README.md` - the scratch list is the frozen target set
- Running `create.sh`, git or `/speckit:save` during packet authoring - this pass only fills the spec packet

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/*/README.md` (27 files) | Modify | Add a user-value opening to each hook README and repair listed broken references |
| `.skilled/hooks/README.md` | Modify | Add a user-value opening to the hooks hub |
| `.skilled/skills/sk-code/README.md`, `.skilled/skills/sk-doc/README.md`, `.skilled/skills/sk-design/README.md`, `.skilled/skills/system-deep-loop/README.md`, `.skilled/skills/system-cli-orchestration/README.md`, `.skilled/skills/mcp-tooling/README.md`, `.skilled/skills/mcp-browser-use/README.md`, `.skilled/skills/system-skilled-bots/README.md` | Modify | Add a user-value opening to each of the 8 parent hub READMEs |
| `.skilled/skills/system-deep-loop/deep-loop/README.md` | Modify | Lead with the on-demand loop builder and add the user-value opening |
| `.skilled/skills/system-spec-kit/README.md`, `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/README.md`, `.pi/README.md`, `.opencode/README.md` | Modify | Add user-value openings to the other key mode and runtime READMEs |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/README.md` | Modify | Clear 4 voice-rule hard blockers and add the user-value opening |
| `.skilled/skills/system-deep-loop/deep-review/README.md` | Modify | Clear 2 voice-rule hard blockers and add the user-value opening |
| Helper READMEs named in the live broken-reference list in `scratch/targets-and-approach.md` | Modify | Repair the listed broken references at their owning README |
| `.skilled/skills/sk-doc/sk-create-readme/assets/hook-readme-template.md` | Modify | Make the hook README overview open with the user value |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | All 27 hook READMEs and the hooks hub open with a short paragraph on what the hook does for the reader and when to use it, keeping every existing heading, anchor and technical section |
| REQ-002 | The 8 parent hub READMEs and the 5 key mode and runtime READMEs open with the same user-value opening, and `.skilled/skills/system-deep-loop/deep-loop/README.md` leads with the on-demand loop builder covering debug loops, clean-up rotation, self-improvement graphs and child loops |
| REQ-003 | Every live broken reference listed in `scratch/targets-and-approach.md` resolves from its owning README, with `validate_document.py` printing `VALID` and no broken-link error |
| REQ-004 | Every modified README passes `structure-check.py` with `headings same: True`, `anchors same: True`, no new code tokens and no new numbers, and passes `validate_document.py` with `VALID` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | `python3 .skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py` on `.skilled/skills/mcp-browser-use/mcp-bladebro/README.md` and `.skilled/skills/system-deep-loop/deep-review/README.md` prints `hard blockers: 0` and a ceiling of at least 85 |
| REQ-006 | `.skilled/skills/sk-doc/sk-create-readme/assets/hook-readme-template.md` opens its hook README overview with the user value before any core file or switch name |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: All 27 hook README rows move to at least 1 value line in the opening and every listed hub, mode and runtime README opens with a user-value paragraph
- **SC-002**: `hvr_scan.py` prints `hard blockers: 0` for `mcp-bladebro` and `deep-review` and a ceiling of at least 85 for every target README
- **SC-003**: Every listed broken reference resolves from its owning README and `validate_document.py` prints `VALID` for each owning README
- **SC-004**: `structure-check.py` reports `headings same: True` and `anchors same: True` for every modified README and the hook template overview opens with user value
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Python 3 with `structure-check.py`, `hvr_scan.py`, `validate_document.py` and `audit_readmes.py` | Verification cannot run | Run the scripts from the paths in `scratch/targets-and-approach.md`, no install step is needed |
| Dependency | OpenCode Go quota for DeepSeek V4.1 Flash high drafts | Slower drafting | `quota-failover-run.cjs` retries another Go account, or author directly and run the same checks |
| Risk | An opening edit drops a heading, anchor or code token and breaks inbound links | High | Compare every modified README with its original through `structure-check.py` and reject any diff |
| Risk | A user-value claim drifts from hook or skill behavior | Med | Reuse the root README per-hook and per-skill text where it fits and check every claim against the folder |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- FILL: Name one measurable limit per line. Write `N/A` and one reason when the packet runs no service, or delete the whole section. GOOD: The option adds under 5 ms to a run. WEAK: Performance is good. -->
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A: documentation-only change, no runtime path is added or changed
- **NFR-P02**: N/A: no request or job throughput is touched

### Security
- **NFR-S01**: N/A: no credential, auth or secret handling changes
- **NFR-S02**: N/A: no data storage or transfer changes

### Reliability
- **NFR-R01**: Every modified README keeps every existing heading and anchor, proven by `structure-check.py` printing `headings same: True` and `anchors same: True`
- **NFR-R02**: Every modified README passes `validate_document.py` with no new error

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES
<!-- FILL: Name the empty input, the maximum input and the failure path. One line each. Write `N/A` with one reason, or delete the whole section. GOOD: Empty input: an empty `logs/archive/` deletes nothing and exits 0. Maximum: `--keep 3` over 10,000 archives keeps the newest 3. Failure path: a missing `--keep` value exits 2 with usage. WEAK: Handle edge cases. -->

- Empty input: A target README with no existing overview gets one new opening paragraph above the first technical section without adding or removing a heading.
- Maximum input: The longest targets, the hooks hub at 3493 words and `deep-review` at 3710 words, keep every technical section and get only the opening and listed link fixes.
- Failure path: A modified README whose `structure-check.py` output shows a dropped heading, anchor or code token is restored from its original and redrafted before the pass continues.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT
<!-- FILL: Score each row with the number the change earns. The total must match the level. Write `N/A` with one reason, or delete the whole section. GOOD: Scope 6/25: one option in `scripts/rotate-logs.sh`. Total 18/100. WEAK: Complexity is medium. -->

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 18/25 | Documentation edits across 43 opening-pass READMEs, helper READMEs and the hook template, with no production code |
| Risk | 12/25 | Dropped anchors and voice regressions are possible, but each change is local and reversible |
| Research | 8/20 | Targets, scores and broken references are already listed in scratch, and drafting needs only per-file reading |
| **Total** | **38/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

- None
<!-- /ANCHOR:questions -->

---
