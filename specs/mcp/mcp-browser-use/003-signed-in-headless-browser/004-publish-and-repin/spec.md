---
title: "Feature Specification: Phase 4: publish-and-repin"
description: "The headless route and the Peekaboo manual exist only as uncommitted files in a scratch clone. This phase commits and pushes them to Skilled main and re-pins the two vendored packages in AI Systems."
trigger_phrases:
  - "publish and repin"
  - "phase 4 publish and repin"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: publish-and-repin

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `publish` (scratch clone of Skilled main) |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-peekaboo-code-mode |
| **Successor** | None |
| **Handoff Criteria** | Skilled main carries the commit, both Product Owner pins name it, and the Product Owner gates pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Signed-in headless browser for the browser-use hub and its three modes specification.

**Scope Boundary**: Git in the scratch clone, and in AI Systems the root `.utcp_config.json`, the `AI Systems/Product Owner/vendor.json` pins and the vendored `mcp-browser-use` and `mcp-code-mode` copies.

**Dependencies**:
- Phases 1 to 3 complete and validated.
- The operator's go-ahead for each push.

**Deliverables**:
- The feature commit on Skilled main plus the follow-up commits the pre-push gates ask for, two re-pinned vendor packages and passing Product Owner gates.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
Every change from phases 1 to 3 sits uncommitted in the scratch clone, so no Skilled user and no AI System can use it. Product Owner vendors `mcp-browser-use` at `9e09abb1e48` and `mcp-code-mode` at `2de4609dd31`, both from before this change, and the AI Systems config lacks `chrome_devtools_headless`.

### Purpose
Skilled main and the Product Owner vendor copies both carry the headless route and the Peekaboo manual.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->

```text
$ python3 -c "...print(p['name'],p['upstream_path'],p['base_commit'][:11])" (Product Owner vendor.json)
mcp-browser-use .skilled/skills/mcp-browser-use 9e09abb1e48
mcp-code-mode .skilled/skills/mcp-code-mode 2de4609dd31
$ python3 scripts/vendor-sync.py status --package mcp-browser-use --local
mcp-browser-use: local copy matches vendor.json, 349 files
$ jq -r '.manual_call_templates[].name' .utcp_config.json | rg 'peekaboo|chrome_devtools'   (AI Systems root)
chrome_devtools_1
chrome_devtools_live
chrome_devtools_2
peekaboo
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Commit the change in the scratch clone with a body and a `Spec:` trailer, then push `publish` to Skilled main after the operator says yes.
- Add `chrome_devtools_headless` to the AI Systems root `.utcp_config.json`.
- Re-pin `mcp-browser-use` and `mcp-code-mode` in Product Owner with `vendor-sync.py pull --remote`.
- Run the Product Owner gates, then commit and push the Product Owner repository and Barter after the operator says yes.

### Out of Scope
- The other four vendored packages - this change does not touch them.
- A Claude Project resync - the vendored skills feed the CLI system, and `SYNC.md` decides any Project change.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| Scratch clone, every file from phases 1 to 3 | Commit | The feature commit, plus any gate follow-up commits |
| `.utcp_config.json` (AI Systems root) | Modify | `chrome_devtools_headless` entry |
| `AI Systems/Product Owner/vendor.json` | Modify | Two new base commits and file hashes |
| `AI Systems/Product Owner/mcp-browser-use/`, `AI Systems/Product Owner/mcp-code-mode/` | Modify | Vendored copies at the new pin |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `git ls-remote` for Skilled main prints the commit hash made in the scratch clone. |
| REQ-002 | `vendor-sync.py status --local` reports both packages matching `vendor.json`, with base commits equal to the feature commit, which Skilled main holds. A later gate follow-up that touches no vendored file does not move the pin. |
| REQ-003 | `bash benchmark/gates/run_gates.sh` in Product Owner passes. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The AI Systems root `.utcp_config.json` lists `chrome_devtools_headless`. |
| REQ-005 | Every commit carries a body and a `Spec:` trailer, and no attribution line. |
| REQ-006 | Each push happens only after the operator's yes for it. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: The vendored `mcp-browser-use/SKILL.md` in Product Owner reads `version: 1.2.2.0`.
- **SC-002**: The vendored `mcp-code-mode/SKILL.md` reads `version: 1.0.21.0`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Push access to Skilled and Barter | The pins cannot name a pushed commit | Ask first, and keep the local commits until the push succeeds |
| Risk | Peer sessions hold uncommitted work in the AI Systems tree | High | Stage only the named paths and never reset |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- FILL: Name one measurable limit per line. Write `N/A` and one reason when the packet runs no service, or delete the whole section. GOOD: The option adds under 5 ms to a run. WEAK: Performance is good. -->
<!-- /ANCHOR:nfr -->

### Performance
N/A: the phase runs git and sync commands only.

### Security
- **NFR-S01**: No commit carries a cookie, a token or an environment value.

### Reliability
N/A: no running service.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES
<!-- FILL: Name the empty input, the maximum input and the failure path. One line each. Write `N/A` with one reason, or delete the whole section. GOOD: Empty input: an empty `logs/archive/` deletes nothing and exits 0. Maximum: `--keep 3` over 10,000 archives keeps the newest 3. Failure path: a missing `--keep` value exits 2 with usage. WEAK: Handle edge cases. -->

- Empty input: if Skilled main moved since `f2a150b6d4b`, the push is rejected and the scratch branch is rebased first.
- Maximum input: a re-pin that changes files outside the two packages stops the phase for review.
- Failure path: a failing gate blocks the Product Owner commit until it passes.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT
<!-- FILL: Score each row with the number the change earns. The total must match the level. Write `N/A` with one reason, or delete the whole section. GOOD: Scope 6/25: one option in `scripts/rotate-logs.sh`. Total 18/100. WEAK: Complexity is medium. -->

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Two repositories, two packages |
| Risk | 14/25 | Pushes to shared remotes |
| Research | 2/20 | Commands are known |
| **Total** | **24/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

- None. Each push waits on the operator's yes.
<!-- /ANCHOR:questions -->

---


