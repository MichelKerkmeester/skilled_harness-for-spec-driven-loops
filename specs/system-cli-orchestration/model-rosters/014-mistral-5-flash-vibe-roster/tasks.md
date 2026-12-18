---
title: "Tasks: Add Mistral 5 Flash to the cli-mistral-vibe roster at max thinking"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "mistral 5 flash vibe roster tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Add Mistral 5 Flash to the cli-mistral-vibe roster at max thinking

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. `V` is `.skilled/skills/system-cli-orchestration/cli-mistral-vibe`. `R` is `.skilled/skills/system-deep-loop/runtime`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Probe the Mistral API for the model's effort levels. Verify: `low`, `high` and `max` are accepted and `none`, `minimal`, `medium` and `xhigh` are refused with "not supported for this model".
- [x] T002 Provision worktree 778 through sk-git. Verify: `git -C /Users/michelkerkmeester/worktrees/public/778-mistral-5-flash-vibe-roster status` runs on the worktree branch.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the row and the `allowed_models` entry (`.vibe/config.toml`). Verify: `grep -c mistral-5-flash .vibe/config.toml` prints 3.
- [x] T004 Widen `VIBE_ROSTER_ALIASES`, `VIBE_SUPPORTED_MODELS` and `VIBE_ALLOWED_MODELS`, with tests. Verify: the suites in T008 pass.
- [x] T005 Move the docs and hard rule to two aliases (`$V`). Verify: `rg -n "Exactly one alias|single-alias" $V --glob '!changelog/**'` prints nothing.
- [x] T006 [P] Update the hub, sk-prompt and deep-loop command lines. Verify: `rg -n "closed at .deepseek-flash.," .skilled/skills/system-cli-orchestration/ROUTER.md .skilled/skills/sk-prompt/SKILL.md` prints nothing.
- [x] T007 [P] Add changelogs (`$V/changelog/v1.0.3.0.md`, `.skilled/skills/system-deep-loop/changelog/v2.3.5.0.md`). Verify: `validate_document.py` reports 0 issues for each.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the allowlist suites. Verify: `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` prints `pass 59` `fail 0`, and the three vitest files in `$R` print `367 passed`.
- [x] T009 Run one live turn on the alias. Verify: `scratch/evidence/export-mistral-5-flash-smoke.json` records `exit_code` 0, `outcome` `finished` and `active_model` `mistral-5-flash`.
- [x] T010 Run typecheck, comment hygiene and the derived-metadata checks. Verify: each exits 0, except the hub vocabulary check, which fails identically on `main`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed, recorded in `scratch/evidence/export-mistral-5-flash-smoke.json`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md
- [x] CHK-002 [P0] Technical approach defined in plan.md
- [x] CHK-003 [P1] Dependencies identified and available: the API probe and `vibe --version` printing `vibe 3.2.4`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` and `npm run typecheck:tests` in `$R` exit 0
- [x] CHK-011 [P0] `check-comment-hygiene.sh` on the changed code files exits 0 with no findings
- [x] CHK-012 [P1] Off-roster aliases throw `not in the enforced allowlist` and the hook refuses them
- [x] CHK-013 [P1] The new row follows the existing `deepseek-flash` row shape
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met
- [x] CHK-021 [P0] Manual testing complete: one live turn on `mistral-5-flash`
- [x] CHK-022 [P1] Edge cases tested: `mistral-5-0-flash` and `--thinking high` are refused
- [x] CHK-023 [P1] Error scenarios validated: the allowlist message names both aliases
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets: the key comes from `MISTRAL_API_KEY` or the keychain, and the evidence export holds only the env var name
- [x] CHK-031 [P0] Input validation implemented: the closed-roster rule refuses every other alias
- [x] CHK-032 [P1] Auth/authz: N/A, no auth path changed
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized
- [x] CHK-041 [P1] The config row carries a one-line comment on the served levels
- [x] CHK-042 [P2] cli-mistral-vibe README updated
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only
- [x] CHK-051 [P1] scratch/ holds only the kept evidence export
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 11 | 11/11 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-18
<!-- /ANCHOR:summary -->

---
