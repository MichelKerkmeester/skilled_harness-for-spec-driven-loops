---
title: "Acceptance Criteria: Phase 8: one-command-demo"
description: "The criteria this packet must satisfy before it may be closed, one row per requirement, each proven by a command on the built code."
trigger_phrases:
  - "one command demo acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/008-one-command-demo"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-008-one-command-demo"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: one-command-demo

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/016-rupert-upgrades-for-skilled/008-one-command-demo
**Level:** 2
**Status:** Draft
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the built CLI, When `node .skilled/bin/bots.cjs help all` runs, Then it prints a `demo` row, `bots demo` is accepted and `--executor <kind>` is accepted. | `node .skilled/bin/bots.cjs help all` prints the demo row and the test suite passes its CLI case | Unmet | - | - |
| AC-002 | REQ-002 | Given a PATH with `git` and every executor CLI missing, When `bots demo` runs, Then every missing program prints in one list with its official install page, every program row has an official install page and it exits 4 with no folder made. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/demo.vitest.ts` passes its missing-programs and install-page cases | Unmet | - | - |
| AC-003 | REQ-003 | Given a full PATH, When `bots demo` runs and the answer is not `yes`, Then it prints the plan use first, exits 4 and creates no folder or child. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/demo.vitest.ts` passes its consent case | Unmet | - | - |
| AC-004 | REQ-004 | Given fake passing and failing executor CLIs on PATH, When the demo probes login, Then it tries installed kinds in the runtime order and stops at the first answer, `--executor <kind>` limits the probe to that kind, the passing kind is written into `BOT.md`, all failures print each documented login command and no scripted answer is used. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/demo.vitest.ts` passes its login order and `--executor` cases | Unmet | - | - |
| AC-005 | REQ-005 | Given a sentinel real state root, When the demo creates its world, Then `state/`, `repo/`, `skilled/` and `outbox.jsonl` sit in its one temp folder, the config and every child point there, and the sentinel is unchanged. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/demo.vitest.ts` passes its isolation case | Unmet | - | - |
| AC-006 | REQ-006 | Given the demo bot with one target for desktop and each network channel, When its run delivers, Then each notice is one JSON line in `outbox.jsonl`, each record entry names the outbox path as evidence, the app is unchanged, no channel sender or listener starts and no port opens. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/demo.vitest.ts` passes its outbox case | Unmet | - | - |
| AC-007 | REQ-007 | Given a stub screen through `BOTS_UI_BINARY`, When the demo starts `bots ui`, Then the argv names the temp repo and the env pins the temp state root, and a missing screen names the cargo build command and `bots ui --download`. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/demo.vitest.ts` passes its screen case | Unmet | - | - |
| AC-008 | REQ-008 | Given a demo folder with a sibling file, When the screen exits or SIGINT or SIGTERM arrives, Then only the folder with the matching marker is removed and the sibling and real state root are unchanged. Given a folder left by a kill, When the next `bots demo` runs, Then it names the old demo folder and deletes none. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/demo.vitest.ts` passes its cleanup and old-folder cases | Unmet | - | - |
| AC-009 | REQ-009 | Given a normal `bots run` with no sender passed, When delivery runs, Then it queues as before, and the invented demo bot passes the existing definition and posture checks with no bypass. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/delivery.vitest.ts tests/demo.vitest.ts` exits 0 | Unmet | - | - |
| AC-010 | REQ-010 | Given a stored secret in the real state root, When the demo runs, Then no vault entry or secret file is created, the outbox holds only the checked notice and no secret reaches the screen data or model prompt. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/demo.vitest.ts` passes its secret case | Unmet | - | - |
| AC-011 | REQ-011 | Given the built docs, When `USER-GUIDE.md` is read, Then it names `bots demo`, the plan use and yes, `--executor <kind>`, the outbox, `bots ui`, old folder naming, cleanup and no model or provider. | `rg -n "bots demo" .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints the guide lines | Unmet | - | - |
| AC-012 | REQ-012 | Given macOS and a Linux host, When the typecheck and the demo and delivery tests run, Then both pass and the tests cover the install pages, login order, sender seam and old folder rule. | `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck && npm test -- tests/demo.vitest.ts tests/delivery.vitest.ts` exits 0 on both systems | Unmet | - | - |
| AC-013 | REQ-013 | Given the built docs, When the catalog, playbook and changelog are read, Then they hold the `one-command-demo` entry, the demo scenario under the next free BOT number and the `bots demo` entry in the changelog file of the next version. | `rg -n "one-command-demo" .skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` prints the link and `rg -n "demo" .skilled/skills/system-skilled-bots/changelog` prints the entry | Unmet | - | - |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

AC-001 is unmet because nothing is built yet, and every criterion waits on the build.
<!-- /ANCHOR:closure -->
