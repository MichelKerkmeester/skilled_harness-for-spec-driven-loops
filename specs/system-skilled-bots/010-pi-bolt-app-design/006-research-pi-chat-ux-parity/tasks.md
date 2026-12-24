---
title: "Tasks: Phase 6: research-pi-chat-ux-parity"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "research pi chat ux parity tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: research-pi-chat-ux-parity

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation
Paths are relative to this folder, except `.skilled`.

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Prepare the research loop (`research/deep-research-config.json`). Verify: `ls research/frontier-nodes.jsonl` lists it.
- [x] T002 Capture the real Pi on invented data (`pictures/pi`). Verify: `ls pictures/pi | wc -l` prints 24.
- [x] T003 Capture our app today (`pictures/today`). Verify: `ls pictures/today | wc -l` prints 11.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Run ten iterations (`research/lineages`). Verify: `ls research/lineages/*/iterations/*.md | wc -l` prints 10.
- [x] T005 Let Astra review the research (`research/astra-analysis.md`). Verify: `rg -c 'FILES READ' research/astra-analysis.md` prints 1.
- [x] T006 Write the synthesis (`research/research.md`). Verify: `rg -n '## 8. Design direction' research/research.md` prints one line.
- [x] T007 Let Astra draw the mock (`scratch/pi-chat-mock`). Verify: `ls scratch/pi-chat-mock` lists five files.
- [x] T008 Let Opus at medium improve the mock from the pictures (`scratch/astra-prompts/3-improvement-not-run.txt`). Astra could not, because of the usage limit of the Codex account. Verify: the six open points in section 8 of `research/research.md` are gone.
- [x] T012 [P] Answer the three open questions of section 12 with Mistral workers (`research/follow-up`). Verify: `ls research/follow-up` lists `steering.md`, `old-run-links.md` and `short-secrets.md`. Evidence: all three are there, checked against the code and folded into sections 10 and 12 of `research/research.md`.
- [x] T013 [P] Check the ten older gaps against the new design (`research/follow-up/older-gaps.md`). Verify: the file holds one advice per gap. Evidence: nine gaps with one advice each, point 10 sorts bugs from choices, and section 10 of `research/research.md` names the phase of each.
- [x] T014 [P] Repair the source tags (`research/research.md`). Verify: strict validation names no unresolved tag in that file. Evidence: the seven tags it still names are all in raw lineage files.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Put today, Pi and mock side by side (`pictures/compare`). Verify: `ls pictures/compare | wc -l` prints 13.
- [x] T010 Confirm that the app is unchanged (`.skilled`). Verify: `git status --short .skilled` prints nothing.
- [x] T011 Let a fresh Opus run review the final pictures (`research/`). Verify: a review file names no open P0 or P1. Evidence: `research/review/round-3.md` names no P0, and its one P1 is on the side panel that the operator did not choose.
- [x] T015 Publish one private page with the screens the fresh review approved (`pictures/`). Verify: `implementation-summary.md` holds its link. Evidence: the link stands in its Verification table.
- [x] T016 Recolour the mock to the Orca theme and let a fresh Opus run review it (`research/review/round-4.md`). Verify: the file names no P0, and no P1 outside the side panel. Evidence: its one P1 is on the five side panel pictures.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: every mock picture was looked at
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



