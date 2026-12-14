---
title: "Feature Specification: Phase 4: regeneration-changelog-and-sweep"
description: "Rebuild every derived layer after the three integrations are removed, write the release and per-skill changelog entries, then prove the repository holds no live residue and the parent packet still validates."
trigger_phrases:
  - "regeneration changelog and sweep"
  - "phase 4 regeneration changelog and sweep"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: regeneration-changelog-and-sweep

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/747-deprecate-devin-cursor-dsh` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-packets-folders-and-docs |
| **Successor** | None |
| **Handoff Criteria** | Every derived layer is rebuilt by its own generator, the changelog entries exist, `residue area=all hits=0`, every suite from phases 001-003 matches its baseline, and the parent validates `RESULT: PASSED` recursively and strictly |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Remove the cli-devin, cli-cursor and cli-deepseek-harness executors and the .devin, .cursor and .dsh runtimes from Skilled specification.

**Scope Boundary**: The derived artifacts and the authored sources they come from, the new changelog entries, the repository-wide residue sweep and the independent whole-diff review.

**Dependencies**:
- Phases 001, 002 and 003 finished every source edit and deleted the three mode packets and three runtime folders
- The nine suite baselines were recorded before phase 001 began

**Deliverables**:
- Fresh compiled routing, deep command contracts, trigger index and advisor skill graph
- One global changelog entry and one entry per touched skill
- A residue sweep at zero and an independent review with no open P0 or P1 finding
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
After the source edits, the derived layers still describe the removed integrations. Two compiled-routing served copies differ from their authored files, the trigger index no longer matches the corpus, and the advisor skill graph still lists the deleted skills. No changelog entry records the removal yet, and the repository still holds 9,757 live reference lines outside the excluded history and pinned fixtures.

### Purpose
Regenerate every derived layer from its source, record the removal in the changelogs, and prove no live file still names Devin, Cursor or DeepSeek Harness.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area all
residue area=all hits=9757
exit 1

node .skilled/bin/compiled-route-sync.cjs --check
all 8 hubs resolve
SYNC FAILED: 2 served file(s) out of sync; rebuild with compiled-route-sync.cjs, or copy a re-minted activation manifest back to its authored path:
  009-parent-hub-rollout/004-system-cli-orchestration/harness/build-artifacts.cjs differs from its authored file
  009-parent-hub-rollout/011-system-skilled-bots/fixtures/canary-cases.v1.json differs from its authored file

node .skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs --check
stale     specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/004-regeneration-changelog-and-sweep/goal.md (added: regeneration changelog and sweep goal; removed: none)
regenerate: node generate-trigger-index.mjs

node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs
[CONTRACT DRIFT] OK commands=2
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Sync the authored compiled-routing closure under `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/` and rebuild the served copies and manifests under `.skilled/bin/lib/compiled-routing/`
- Regenerate the two deep command contracts under `.skilled/commands/deep/assets/compiled/`
- Regenerate `trigger-index.json` and its retrieval sidecars, and the advisor `skill-graph.json`
- Write one global changelog entry and one entry per touched skill
- Run the repository-wide residue sweep and the independent cli-codex review, fixing findings for at most 3 rounds

### Out of Scope
- Released changelog entries - they record past releases and stay as written
- The rest of `specs/` history - the authored routing closure is a live source, not history, and is the one exception
- Pinned fixtures whose counts or hashes freeze historical text - rewriting them would break their tests
- User-level installs and private configuration outside the repository

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/**` | Modify | Authored routing closure and activation manifests |
| `.skilled/bin/lib/compiled-routing/**` | Regenerate | Served routing mirror and manifests |
| `.skilled/commands/deep/assets/compiled/*.contract.markdown` | Regenerate | Deep research and deep review contracts |
| `.skilled/skills/system-spec-kit/runtime/data/trigger-index.json` | Regenerate | Trigger index |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/fixtures/{corpus-manifest,generation-diagnostics,phrase-variants}.json` | Regenerate | Trigger index sidecars |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill-graph.json` | Regenerate | Advisor skill graph export |
| `.skilled/changelog/skilled/v4.2.3.0.md` | Create | Framework changelog entry |
| `.skilled/skills/{system-cli-orchestration,system-deep-loop,system-spec-kit,system-skilled-advisor,system-skilled-bots}/changelog/<next>.md` | Create | Per-skill changelog entries |
| `.skilled/skills/<other-touched-skill>/changelog/<next>.md` | Create | Entry for any other skill phases 001-003 changed |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Every derived artifact is rebuilt by its own generator and its freshness check passes: compiled routing `--check` and `--verify`, contract drift `OK commands=2`, trigger index `--check`, and the advisor skill graph has no removed-skill entry |
| REQ-002 | `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --area all` prints `residue area=all hits=0` and exits 0 |
| REQ-003 | New changelog entries record the removal in `.skilled/changelog/skilled/` and every touched skill's changelog folder, and no released entry changes |
| REQ-004 | An independent GPT-6 Luna xhigh review of the whole diff through cli-codex leaves no open P0 or P1 finding after at most 3 rounds |
| REQ-005 | Every suite from phases 001-003 matches its baseline and the parent packet validates `RESULT: PASSED` with `--recursive --strict` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | Every new changelog entry passes `validate_document.py` and names its own version in a trigger phrase |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node .skilled/bin/compiled-route-sync.cjs --check` exits 0 and `--verify` prints `move-simulation OK: all 8 hubs resolve; 0 reads under .opencode/specs`
- **SC-002**: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2`, and `generate-trigger-index.mjs --check --quiet` exits 0
- **SC-003**: The six changelog entries exist and each passes `validate_document.py`
- **SC-004**: `residue area=all hits=0` and every one of the nine suite gates prints `new_failures=0`
- **SC-005**: The parent packet's first `RESULT:` line is `RESULT: PASSED`
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Authored routing closure under `specs/sk-doc/z_archive/` | Served copies drift and routing falls back | Copy served edits back, rebuild the mirror, then run `--check` and `--verify` |
| Risk | A hand-edited generated artifact hides a source defect | The next regeneration overwrites the fix | Regenerate with the owning generator and treat every generated diff as output |
| Risk | The review keeps finding the same issue | Rounds burn without progress | Cap the review at 3 rounds and record any remaining finding as a follow-up in `goal.md` |
| Risk | A suite baseline was recorded after a source edit | The gate hides a regression | Confirm all nine baseline files predate phase 001 before comparing |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

N/A: this phase regenerates documentation and generated artifacts and runs no service, so it sets no performance, security or uptime target.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a hub whose sources did not change keeps its existing manifest and still reports `compiled-serving`.
- Maximum input: the trigger index rebuilds over the whole documentation corpus, not a subset.
- Failure path: the index generator leaves the previous index in place and exits nonzero when the corpus is stale or malformed; the sync check keeps failing until the manifests are re-minted.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | Derived artifacts, changelog entries and a repository-wide sweep |
| Risk | 10/25 | Routing serving state and generated-file drift |
| Research | 8/20 | Tracing each generator back to its authored source |
| **Total** | **30/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator chose full removal with released changelogs kept on 2026-12-13.
<!-- /ANCHOR:questions -->

---
