---
title: "Decision Record: Phase 4: regeneration-changelog-and-sweep"
description: "Why the removal extends the unreleased v4.2.2.0 entry instead of a new v4.2.3.0, and why the independent review ran on DeepSeek through cli-pi instead of GPT-6 Luna through cli-codex."
trigger_phrases:
  - "regeneration changelog and sweep decision record"
  - "devin cursor dsh changelog version decision"
importance_tier: "normal"
contextType: "decision"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/004-regeneration-changelog-and-sweep"
    last_updated_at: "2026-12-14T11:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the two decisions that supersede AC-004 and AC-005"
    next_safe_action: "Run strict validation on the phase folder"
---
# Decision Record: Phase 4: regeneration-changelog-and-sweep

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Extend the unreleased v4.2.2.0 entry instead of writing v4.2.3.0

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-14 |
| **Deciders** | Orchestrator, within parent decision Q003 |

---

<!-- ANCHOR:adr-001-context -->
### Context

The plan named a new global `.skilled/changelog/skilled/v4.2.3.0.md` plus one entry for each of five skills. When the entries were written, `v4.2.2.0` existed but was not tagged: `git tag --list 'v4.2*'` lists only `v4.2.0.0` and `v4.2.1.0`. The removal also touched more skills than the five the plan named.

### Constraints
- Parent decision D3 and Q003 keep released changelog entries as written.
- One unreleased release should carry one global entry, not two.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**Summary**: Record the removal in the untagged `v4.2.2.0` global entry and write one entry for each skill the removal touched, 11 in all.

**Details**: `v4.2.2.0` is unreleased, so extending it changes no released entry. The skill entries are `mcp-tooling` v1.10.3.0, `sk-code` v3.12.11.0, `sk-doc` v3.0.1.0, `sk-git` v1.11.18.0, `sk-prompt` v4.0.6.0, `system-cli-orchestration` v2.1.4.0, `system-deep-loop` v2.3.1.0, `system-skilled-advisor` v2.1.4.0, `system-skilled-bots` v1.0.1.0, `system-skilled-doctor` v2.0.1.0 and `system-spec-kit` v2.18.1.0. This supersedes AC-004 and the `v4.2.3.0` file test in this phase's `goal.md`.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Extend untagged v4.2.2.0** | One global entry per release, no released text changes | Diverges from the planned file name | 9/10 |
| New v4.2.3.0 | Matches the plan | Two global entries for one unreleased release | 4/10 |

**Why Chosen**: It keeps D3 and leaves one global entry for the next tag.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**Positive**:
- Every new entry passes `validate_document.py` (12 runs, all exit 0, recorded in `../scratch/closeout-evidence.txt`).

**Negative**:
- The phase goal's `v4.2.3.0` file test cannot pass. Mitigation: this record supersedes it.
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation Notes

**Affected Systems**: `.skilled/changelog/skilled/v4.2.2.0.md` and the 11 skill changelog entries listed above.

**Rollback**: Move the removal section out of `v4.2.2.0.md` into a new `v4.2.3.0.md`.
<!-- /ANCHOR:adr-001-impl -->

<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Run the independent review on DeepSeek V4.1 Flash max through cli-pi

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-14 |
| **Deciders** | Operator, through parent decision Q010 |

---

<!-- ANCHOR:adr-002-context -->
### Context

AC-005 planned the whole-diff review on GPT-6 Luna xhigh through cli-codex. Parent decision Q010 later made every worker DeepSeek V4.1 Flash max, and the parent goal's D4 now says the same.

### Constraints
- D4 names DeepSeek V4.1 Flash max as the only worker model.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**Summary**: The review ran once on DeepSeek V4.1 Flash max through cli-pi and wrote `../scratch/review-round-1.md`.

**Details**: Round 1 reported four P1 findings, all stale counts: the root README mode count (twice), the hub README "eight modes" and the mistral-vibe catalog page "eighth" (its description and body). The orchestrator fixed all four, and a grep on 2026-12-14 shows "44 modes", "five modes" and "fifth" in those files. No second review round ran. The residue sweep, the catalog and playbook validators and all nine suite receipts were rerun on the final tree instead. This supersedes AC-005.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **DeepSeek through cli-pi** | Follows D4 and Q010 | A different reviewer than planned | 9/10 |
| GPT-6 Luna through cli-codex | Matches the plan | Breaks D4 | 2/10 |

**Why Chosen**: D4 outranks the phase plan.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**Positive**:
- The reviewer matches the model the rest of the work used.

**Negative**:
- The four fixes were not re-reviewed by a second round. Mitigation: each fix is a one-word count change, checked by reading the file.
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation Notes

**Affected Systems**: `README.md`, `.skilled/skills/system-cli-orchestration/README.md`, `.skilled/skills/system-cli-orchestration/feature-catalog/mistral-vibe-dispatch-mode/mistral-vibe-dispatch-mode.md`.

**Rollback**: None needed. The review is read-only and the fixes are count corrections.
<!-- /ANCHOR:adr-002-impl -->

<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Merge origin/main into the worktree branch, regenerate the trigger index on conflict and push the closeout to origin/main without rerunning the suite receipts. | Not stated. | None | 33f9e0f81eb |
| Q002 | Commit the closeout save and push it to origin/main, the primary checkout and worktree 747; worktree removal was asked separately. | Not stated. Evidence: numbered_list, option not_applicable, overlap 1, imperative false, shift false. | None | d8b00bd360f |
| Q003 | Leave the 85 ended sessions' 359 pending operator answers untouched; none is adopted into this packet. | Not stated. | None | decision-record.md |
| Q004 | Fix the stale suite lines in both changelogs and add the Pi fan-out default to v4.2.2.0, then push; the bots and sk-prompt entries are not listed because the changelog rules bar file inventories. | Not stated. | None | ADR-001 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:d1c38651-c0d9-4dbf-8928-a12b79578db4:toolu_017tsBDRF1HsAHuCG7ZSkGpW:0 -->

Question:
```text
The closeout commit 578032e9898 is on worktree branch 747. origin/main has one newer commit (1d1e82d8671, a trigger-index rebuild), so pushing means merging main in first, regenerating the trigger index if both sides changed it, then pushing to origin/main. Undo is a revert commit on main. Push it?
```

Options:
```text
Merge main, push (Recommended)
Rerun receipts, then push
Don't push yet
```

Answer:
```text
Merge main, push (Recommended)
```

### Q002
<!-- source: claude:d1c38651-c0d9-4dbf-8928-a12b79578db4:chat:f9c5711e-88ec-4883-be96-301d55aaebdd:443e2199-b439-4219-a3be-4e560072bc6b -->

Question:
```text
**Your calls:**
1. Should this save be committed and pushed to origin/main? I recommend committing it on worktree 747 and pushing like the closeout, so the packet's continuity matches main.
2. Should worktree 747 be removed? That also deletes its uncommitted `scratch/vibe` folder.
```

Options: none

Answer:
```text
Save to all
```

### Q003
<!-- source: claude:d1c38651-c0d9-4dbf-8928-a12b79578db4:toolu_01JGde8jKARrLfvTctgzyDzG:1 -->

Question:
```text
The orphan scan lists 85 other ended sessions holding 359 operator answers that never reached a decision record (largest: 306ce05f… 23, 31b4908f… 15, 4f6a06d2… 13). What should happen with them?
```

Options:
```text
Leave them (Recommended)
Triage list only
Adopt specific ones
```

Answer:
```text
Leave them (Recommended)
```

### Q004
<!-- source: claude:d1c38651-c0d9-4dbf-8928-a12b79578db4:toolu_01T4BXUV5gi3bQHaLMixSXXy:0 -->

Question:
```text
Both changelogs cover the removal, but three lines are stale and the global v4.2.2.0 entry is missing two closeout changes: the deep-loop Pi fan-out default moving to opencode-go/deepseek-v4.1-flash, and the new bots and sk-prompt entries. v4.2.2.0 is untagged, so editing it changes no released entry. Update them?
```

Options:
```text
Update both, push (Recommended)
Update both, don't push
Leave as is
```

Answer:
```text
Update both, push (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
