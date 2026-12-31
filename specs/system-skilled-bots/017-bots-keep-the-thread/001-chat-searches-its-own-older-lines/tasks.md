---
title: "Tasks: A cut chat can search its own older lines"
description: "The ordered tasks of this phase, each with its check."
trigger_phrases:
  - "chat searches its own older lines tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: A cut chat can search its own older lines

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

- [x] T001 Measure for each AI tool whether a sandboxed bot can run `bots chat --transcript` in a run (`spec.md`). Verify: the five results stand in Measured Behavior.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add the optional conversation id to `searchConversations` (`.skilled/skills/system-skilled-bots/backend/lib/conversation.ts`). Verify: `npx vitest run tests/conversation.vitest.ts` exits 0.
- [x] T003 Allow `--search` with `--conversation` (`.skilled/bin/bots.cjs`). Verify: `npx vitest run tests/cli-chat.vitest.ts` exits 0.
- [x] T004 Name the command in the cut note where the bot can run it (`.skilled/skills/system-skilled-bots/backend/lib/conversation.ts`). Verify: the note test prints the id of its own chat.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T005 Run the whole backend suite on macOS and on Linux (`.skilled/skills/system-skilled-bots/backend`). Verify: `npx vitest run` exits 0 on both.
- [x] T006 Update the user guide, the feature catalog and the playbook (`.skilled/skills/system-skilled-bots/USER-GUIDE.md`). Verify: each names the new behavior.
- [x] T007 Write the changelog entry (`.skilled/skills/system-skilled-bots/changelog/`). Verify: the commit hook accepts it.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



