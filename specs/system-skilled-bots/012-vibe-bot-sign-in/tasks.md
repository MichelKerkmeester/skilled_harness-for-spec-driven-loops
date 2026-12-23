---
title: "Tasks: Vibe bots sign in on macOS without an exported Mistral key"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "vibe bot sign in tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Vibe bots sign in on macOS without an exported Mistral key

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Write the failing test (`runtime/tests/executor-login.vitest.ts`). Verify: `npx vitest run --no-coverage tests/executor-login.vitest.ts` prints 1 failed on the old code. [VERIFIED_AT:ee56adb775e]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Remove the key from the macOS Vibe child (`runtime/lib/dispatch.ts`). Verify: the same command prints 20 passed. [VERIFIED_AT:ee56adb775e]
- [x] T003 Describe the macOS case (`INSTALL-GUIDE.md`, `USER-GUIDE.md`, `assets/bot-template.txt`, `skilled-bot-creation/references/bot-definition.md`). Verify: `rg -n 'uses the Vibe sign-in|keychain sign-in' INSTALL-GUIDE.md USER-GUIDE.md assets/bot-template.txt` prints one line per file. [VERIFIED_AT:ee56adb775e]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Run one real Vibe bot in a shell that exports a rejected key (`runtime/lib/dispatch.ts`). Verify: `bots run r4` prints `completed` and exits 0. [VERIFIED_AT:ee56adb775e]
- [x] T005 Run the whole bots suite and the type check (`runtime/tests/`). Verify: the light, process and timing parts each exit 0. [VERIFIED_AT:ee56adb775e]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` [VERIFIED_AT:ee56adb775e]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:ee56adb775e]
- [x] Manual verification passed (one real Vibe run) [VERIFIED_AT:ee56adb775e]
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



