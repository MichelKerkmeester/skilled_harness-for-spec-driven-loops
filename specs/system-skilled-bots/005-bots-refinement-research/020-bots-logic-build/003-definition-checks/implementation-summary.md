---
title: "Implementation Summary: Phase 3: definition-checks"
description: "The checker now refuses a misspelt runtime key with a hint, a git-hook bot in a repository whose gitHookTrigger is off, and a spec_folder that holds no spec.md, and the parser refuses an unsafe spec_folder path."
trigger_phrases:
  - "definition checks implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/003-definition-checks"
    last_updated_at: "2026-12-12T22:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the three definition refusals and recorded the gate evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/definition.ts"
      - ".skilled/skills/system-skilled-bots/scripts/bot-check.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-definition-checks |
| **Completed** | 2026-12-12 |
| **Level** | 1 |
| **Status** | Complete |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

Three settings used to pass the checker and then run nothing, or run without what they asked for. Each one now fails by name.

- A runtime block takes only `kind`, `model`, `reasoningEffort` and `serviceTier`, the keys posture forwards. Any other key is refused `unknown-key` with detail `runtime.<key>`. When one allowed key is within edit distance 2, the detail adds `; did you mean <key>?`. For example, `reasoning_effort` gets the hint `reasoningEffort`.
- A git-hook bot fails `trigger.git-hook-disabled` while `bots/config.json` leaves `gitHookTrigger` absent or false. It passes once the flag is true. The rule reads the same `readRepoConfig` result and field the queue's `enqueueCommit` gate reads.
- The parser refuses a `spec_folder` that is absolute (POSIX or Windows), holds a `..` segment or holds a control character, as `spec_folder-invalid`. The checker fails `spec-folder-missing` when the value is not under the checkout's `specs/` or the folder holds no `spec.md`. That check is `checkSpecFolder` in the definition library, so the checker restates no rule.
- The template's runtime comment now names the three forwarded keys and the refusal. The `spec_folder` comment says the folder sits under `specs/` and holds `spec.md`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | `RUNTIME_KEYS` allowlist with the did-you-mean hint, the spec_folder parse refusal, `checkSpecFolder` |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Modified | `trigger.git-hook-disabled` and `spec-folder-missing` rules, three new hard invariant ids |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Modified | Runtime and spec_folder comments |
| `.skilled/skills/system-skilled-bots/runtime/tests/definition.vitest.ts` | Modified | unknown-key, forwarded keys, spec-folder parse cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/bot-check.vitest.ts` | Modified | Three defect fixtures in the matrix, plus pass-once-fixed cases for each rule |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/{runtime-unknown-key,git-hook-disabled,spec-folder-missing}/` | Created | One-line defect copies of `clean` |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/README.md` | Modified | Tree and fixture map rows for the three fixtures |
| `.skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts` | Modified | The commit-trigger step now runs before the checker step, so first-run setup can offer the key the checker asks for |
| `.skilled/skills/system-skilled-bots/runtime/lib/posture.ts` | Modified | The forwarded keys now come from `RUNTIME_KEYS`, so there is one list |
| `.skilled/skills/system-skilled-bots/runtime/tests/first-run-setup.vitest.ts`, `runtime/tests/cli-setup.vitest.ts` | Modified | A setup case with the real checker on a git-hook checkout, plus the new step order |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `feature-catalog/definition/definition-checker.md` | Modified | One line each naming the three refusals, and the guide's step order |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

I wrote the tests and fixtures first. Before the fix, the two test files printed 11 failed and 94 passed. Then I built the parser change, the checker rules and the template comment, and ran the gates below from the final state in worktree `692-r020-003`.

<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Keep the existing `unknown-key` reason, with the hint in the detail | Matches how the parser already refuses `trigger.<key>` and `delivery.<key>`. The checker prints it as `definition.unknown-key` |
| Show no hint when two allowed keys tie on distance | A guess between two keys would mislead the author |
| Reuse `spec_folder-invalid` for the unsafe-path refusal | The installer and the docs already name that reason for this key |
| `spec_folder` resolves relative to the checkout and must sit under `specs/` | The dispatch prompt gives the child the literal path, and the existing fixtures use `specs/...` |
| Fail a disabled git-hook bot even when the bot is `enabled: false` | The spec names the trigger and the flag only. The operator turns the repository flag on or drops the trigger |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Test Type | Status | Notes |
|-----------|--------|-------|
| Unit and checker | Pass | `npx vitest run --no-coverage tests/definition.vitest.ts tests/bot-check.vitest.ts`: 105 passed (105), 0 failed |
| Per criterion | Pass | `-t unknown-key` 2 passed, `-t git-hook-disabled` 2 passed, `-t spec-folder` 3 passed (checker) and 2 passed (parser), 0 failed each |
| Recipe gate | Pass | `tests/recipe-gate.vitest.ts`: 24 passed (24), 0 failed |
| Full runtime suite | Pass with load timeouts | Baseline 2 failed / 1998 passed (2000). Final 3 failed / 2009 passed (2012), a delta of +12 tests that all pass. The failures were `queue-property` and `race` (the same 120 s timeouts as the baseline) plus `ui-release` once. All three rerun alone: 21 passed (21), 0 failed |
| Typecheck | Pass | `npm run typecheck` exit 0, before and after |
| Review fixes | Pass | The setup case with the real checker fails under the old step order (`expected undefined to be 'done'`) and passes now. Definition, bot-check, posture, first-run-setup, cli-setup and recipe-gate: 262 passed (262), 0 failed |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Case-insensitive disks.** The under-`specs/` test compares paths case-sensitively. On a case-insensitive volume, a `spec_folder` written `Specs/x` names a folder that exists, but the checker still refuses it as not under `specs/`. Links are resolved, so a link inside `specs/` that leads out of the checkout is refused.
2. **A declined commit trigger blocks other installs.** The installer refuses every install while the checker prints any FAIL in the checkout. An operator who answers no to the commit-trigger offer leaves a `trigger.git-hook-disabled` FAIL, so no other bot in that checkout installs until the key is set or the git-hook bot is removed. Reordering setup does not change this: setup now stops at the commit-trigger question instead of at the checker.
3. **Bot definition contract page.** `feature-catalog/definition/bot-definition-contract.md` still describes `spec_folder` only as binding a spec folder. The guide and the checker catalog entry name the new refusals.

### Seams for the merge

- The parser and the checker are the seams that phases 009 and 013 build on. The new hard invariant ids are `definition.unknown-key`, `trigger.git-hook-disabled` and `spec-folder-missing`.
- Files likely to conflict with sibling phases: `scripts/bot-check.cjs` (the `HARD_INVARIANTS` tail and the per-bot loop), `runtime/tests/bot-check.vitest.ts` (the `DEFECTS` tail), `scripts/fixtures/README.md` and `runtime/lib/definition.ts`.

<!-- /ANCHOR:limitations -->
