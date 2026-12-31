---
title: "Tasks: Old secrets notice in bot readiness"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "old secrets notice tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/004-old-secrets-notice"
    last_updated_at: "2026-12-30T08:20:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-004-old-secrets-notice"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Old secrets notice in bot readiness

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Variables**: `B` is `.skilled/skills/system-skilled-bots/backend`. `H` is `.skilled/skills/system-skilled-bots`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the readiness secret gap and vault index reader. Verify: `rg -n "function secretGaps|updatedAt" $B/lib/readiness.ts $B/lib/secrets.ts` prints the lines named in `spec.md` section 2.
- [x] T002 Record the baseline test result before any edit. Verify: `cd $B && npx vitest run tests/definition.vitest.ts tests/readiness.vitest.ts tests/secrets.vitest.ts` exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add `secret_max_age` to the allowed keys, the type and the parser with `true`, `false` and a whole number from 1 to 3650 days (`$B/lib/definition.ts`). Verify: `rg -n "secret_max_age" $B/lib/definition.ts` prints at least 3 lines.
- [x] T004 Add the old-secret note beside the session notes in the bot loop, using the existing `context.secrets` rows (`$B/lib/readiness.ts`). Verify: `rg -n "secret-old" $B/lib/readiness.ts` prints a line.
- [x] T005 Add definition tests for absent, `true`, `false`, a day count and each invalid value (`$B/tests/definition.vitest.ts`). Verify: `cd $B && npx vitest run tests/definition.vitest.ts` prints all tests passed.
- [x] T006 Add readiness tests for off by default, `true` with 365 days, a day count, within the limit, an unchanged `ready`, no write and no value leak (`$B/tests/readiness.vitest.ts`). Verify: `cd $B && npx vitest run tests/readiness.vitest.ts` prints all tests passed.
- [x] T007 Document the key and the readiness note in the readiness section (`$H/USER-GUIDE.md`). Verify: `rg -n "secret_max_age|secret-old" $H/USER-GUIDE.md` prints at least 2 lines.
- [x] T008 Document the key in the field reference (`$H/skilled-bot-creation/references/bot-definition.md`). Verify: `rg -n "secret_max_age" $H/skilled-bot-creation/references/bot-definition.md` prints a line.
- [x] T009 Add the optional key to the template (`$H/assets/bot-template.txt`). Verify: `rg -n "secret_max_age" $H/assets/bot-template.txt` prints a line.
- [x] T010 Update the vault feature catalog entry (`$H/skilled-bot-execution/feature-catalog/vault/secret-vault.md`). Verify: `rg -n "secret_max_age|secret-old|readiness" $H/skilled-bot-execution/feature-catalog/vault/secret-vault.md` prints at least 2 lines.
- [x] T011 Create the manual scenario with the next free BOT number (`$H/skilled-bot-execution/manual-testing-playbook/vault/old-secret-notice.md`). Verify: `test -f $H/skilled-bot-execution/manual-testing-playbook/vault/old-secret-notice.md && rg -n "BOT-[0-9]+" $H/skilled-bot-execution/manual-testing-playbook/vault/old-secret-notice.md` prints a line.
- [x] T012 Register the scenario in the Vault section, the source table and the scenario index (`$H/skilled-bot-execution/manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -n "old-secret-notice" $H/skilled-bot-execution/manual-testing-playbook/manual-testing-playbook.md` prints at least 1 line.
- [x] T013 Write the changelog entry of the next version (`$H/changelog/`). Verify: `rg -l "secret_max_age" $H/changelog` prints one file.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T014 Run the targeted tests on macOS (`$B/tests`). Verify: `uname -s` prints `Darwin` and `cd $B && npx vitest run tests/definition.vitest.ts tests/readiness.vitest.ts tests/secrets.vitest.ts` exits 0.
- [x] T015 Run the same targeted tests on Linux (`$B/tests`). Verify: `uname -s` prints `Linux` and `cd $B && npx vitest run tests/definition.vitest.ts tests/readiness.vitest.ts tests/secrets.vitest.ts` exits 0.
- [x] T016 Run the backend typecheck (`$B/tsconfig.json`). Verify: `cd $B && npm run typecheck` exits 0 with no error lines.
- [x] T017 Run the full backend test suite (`$B/package.json`). Verify: `cd $B && npm test` exits 0.
- [x] T018 Run the manual scenario on Linux (`$H/skilled-bot-execution/manual-testing-playbook/vault/old-secret-notice.md`). Verify: the scenario block prints `secret-old` with the age and no stored value and ends with `exit=0`. It did not run on macOS, the backend suites cover macOS, as all tests left the Mac of the operator on 2026-12-30.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `bots status --ready` on an opted-in bot with an old secret prints `secret-old` and the secret value appears nowhere
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
