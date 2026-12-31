---
title: "Implementation Plan: Old secrets notice in bot readiness"
description: "Adds one opt-in BOT.md key and one readiness note. The check reuses the vault index date the readiness report already reads and writes no state."
trigger_phrases:
  - "old secrets notice plan"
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
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Old secrets notice in bot readiness

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node ESM |
| **Framework** | None. Backend library and `bots` CLI |
| **Storage** | Read-only read of the vault index `index.json` under the identity secrets folder |
| **Testing** | Vitest backend suite and manual playbook |

### Overview
Add `secret_max_age` to the `BOT.md` parser in `backend/lib/definition.ts`. In `backend/lib/readiness.ts`, compare the `updatedAt` of the bot's `secrets` row with the limit and add a note beside the session notes at line 663. Prove it with Vitest cases and the manual playbook, with no new state and no write.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/definition.vitest.ts tests/readiness.vitest.ts tests/secrets.vitest.ts` exits 0 on macOS and Linux
- [x] Docs updated (spec/plan/tasks, user guide, feature catalog, playbook and changelog)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Additive read-only check.

### Key Components
- **`backend/lib/definition.ts`**: Owns the per-bot opt-in and the limit through the new `secret_max_age` key.
- **`backend/lib/readiness.ts`**: Owns the note. It reuses the `listSecrets` result already stored in `ReportContext.secrets` at line 608 and the `notes` list a bot report has at line 67.
- **`backend/lib/secrets.ts`**: Owns the date. It does not change.

### State Owner
The vault index file at `identityStatePaths(stateRoot, identity).secrets/index.json` owns the date through its `updatedAt` field. The readiness check owns no state and writes nothing.

### Data Flow
`BOT.md` frontmatter parses in `definition.ts` into the limit and the on/off value. `botReadiness` calls `listSecrets` once as today. The bot loop compares the row `updatedAt` with the current time and the limit and adds a note. `formatReadiness` and the JSON output print notes today. No value is read from either secret backend.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup reads the readiness and vault code. Implementation adds the key and the note. Verification runs the tests on macOS and Linux and updates the docs, playbook and changelog.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/definition.vitest.ts tests/readiness.vitest.ts tests/secrets.vitest.ts`. It must print every test passed and exit 0. The readiness tests cover no key and old secret with no note, `true` with a 400-day row, a row within the limit, `false` off, an unchanged `ready` and the fake value absent from plain and JSON output. The manual scenario proves the CLI form on macOS and Linux.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

Node 22 or newer and the existing backend packages (`yaml` and `vitest`). No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: the opt-in key causes a wrong note. Revert the one commit. Removing `secret_max_age` from a `BOT.md` turns the check off at once. No state file, migration or cleanup is needed.
<!-- /ANCHOR:rollback -->

---
