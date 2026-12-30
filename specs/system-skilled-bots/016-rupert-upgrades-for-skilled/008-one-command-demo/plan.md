---
title: "Implementation Plan: Phase 8: one-command-demo"
description: "Build a single demo module behind a new bots demo verb, reuse the existing login probe and runBot with a caller sender for every channel, and keep the whole world in one guarded temporary folder."
trigger_phrases:
  - "one command demo plan"
importance_tier: "normal"
contextType: "general"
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
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: one-command-demo

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript modules loaded through the backend dependency root and the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The existing bots CLI and backend runtime, no new package |
| **Storage** | Files under one temporary folder: `state/`, `repo/`, `skilled/` and `outbox.jsonl` |
| **Testing** | Vitest in `backend/tests/demo.vitest.ts` and `backend/tests/delivery.vitest.ts`, run on macOS and Linux |

### Overview
Add one module `backend/lib/demo.ts` that owns the whole temporary world and its cleanup, and wire it behind a new `bots demo` verb in `.skilled/bin/bots.cjs`. The module reuses `findOnPath`, `probeExecutorLogin` and `runBot` and passes one outbox sender for every channel so `delivery.ts` writes each notice to `outbox.jsonl` instead of a channel. The outbox sender returns the outbox path as its evidence so each delivery entry names it and `bots ui` needs no app change. The login check tries installed executor kinds in the order `EXECUTOR_KINDS` lists them and stops at the first that answers, or `--executor <kind>` picks one. The program table carries one official install page for each program. The proof is a fake-executor test suite that shows every missing program in one list, the plan question before any call, the login order and stop, the outbox lines, the screen argv, the guarded cleanup and the old folder naming on macOS and Linux.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck && npm test` exits 0 and every test file passes on macOS and Linux
- [ ] Docs updated (spec/plan/tasks, user guide, feature catalog, manual playbook, changelog)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single temporary world module plus one delivery sender seam.

### Key Components
- **`backend/lib/demo.ts`** (new): owns the temp folder layout, the program table with official install pages and one-list check, the plan consent question, installed executor selection in runtime order through `probeExecutorLogin` or `--executor <kind>`, the invented repository and files, the outbox sender map with the outbox path as evidence, the `bots ui` child launch, the printed start path, the old demo folder listing that deletes none and the marker-guarded cleanup. It owns the demo state because no other module should delete a folder or write invented files.
- **`.skilled/bin/bots.cjs`** (modify): the `demo` verb front door. It parses no id and the optional `--executor <kind>`, prints the help row, refuses a bot child with `child-write-refused` and loads the demo module before the rest of the runtime so no real state root is resolved first.
- **`backend/lib/delivery.ts`** (modify): in `deliverRecord`, when `input.senders` holds a sender for a chat channel, run the existing secret check and call it before the queue branch. With no supplied sender for that channel the existing queue path is unchanged.

### Data Flow
`bots demo` first runs the program check on `PATH` and prints every missing program with its official install page. It asks the plan question. On yes it makes one `mkdtemp` folder under the system temp directory and prints its path. It writes `demo-world.json`, `state/`, the invented `repo/` with `bots/config.json`, `bots/<id>/BOT.md` and invented notes and a temp `skilled/` git tree with `.gitignore` covering `.skilled/skills/.state/`. It tries installed executor CLIs in the order `EXECUTOR_KINDS` lists them, skipping `native`, and stops at the first `probeExecutorLogin` answer, or tries only the kind named by `--executor <kind>`. It writes the winning kind into `BOT.md` and runs one bot through `runBot` with `skilledTree` pointing at the temp `skilled/` tree, `SKILLED_BOTS_STATE_ROOT` pointing at `state/` and a sender map that appends to `outbox.jsonl` and returns that path as evidence. It then starts `bots ui` with `--repo` the temp `repo/`, `--skilled-tree` the temp `skilled/` tree, `BOTS_UI_BINARY` the real screen binary when one exists and `SKILLED_BOTS_STATE_ROOT` the temp `state/`. When the screen exits or a signal arrives, cleanup checks `demo-world.json` names the exact folder and removes only that folder. A folder left by a kill stays, and the next run names old demo folders and deletes none.

**Reused existing functions, read in code:**
- `findOnPath` at `backend/lib/host-tools.ts:75` for program lookup with no shell.
- `probeExecutorLogin` at `backend/lib/dispatch.ts:2256` for the one model round trip that proves a login.
- `runBot` at `backend/lib/runner.ts:2162` with its existing `senders` field at `runner.ts:385` and `deliverRecord` call at `runner.ts:1138` to `1146`.
- `HOST_TOOLS` at `backend/lib/host-tools.ts:36` for the existing `cargo` row's brew hint. The demo program table adds the official install page for every required program, including `git`, `cargo` and the five executor CLIs.
- `EXECUTOR_KINDS` in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:11` to `18` for the runtime login try order, and `EXECUTOR_ADAPTER_CAPABILITIES` at line 212 for each kind's binary name (`codex`, `claude`, `opencode`, `pi`, `vibe`) at lines 226, 236, 246, 256 and 266.
- `PINNED_STATE_ROOT_ENV` and `userStateRoot` at `backend/lib/state-root.ts:46` and `state-root.ts:121`, and `checkRunFolder` at `state-root.ts:2146` for the git-ignored temp run root.
- The `ui` verb's `BOTS_UI_BINARY` seam at `.skilled/bin/bots.cjs:5852` to `5859`, and `ui-window.ts:38` which already carries `SKILLED_BOTS_STATE_ROOT` into a new window.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `backend/lib/delivery.ts` | Decides queued entries, queues chat entries at lines 591 to 658 and calls callers' senders at lines 697 to 714 | update | New test in `delivery.vitest.ts` shows chat sender called only when passed and default queue unchanged |
| `backend/lib/demo.ts` | New producer of the temp world and outbox | create | `demo.vitest.ts` covers world layout, official install pages, checks, consent, login order, outbox, old folder naming and cleanup |
| `.skilled/bin/bots.cjs` | Front door for verbs and help | update | `node .skilled/bin/bots.cjs help all` prints the `demo` row and `--executor <kind>`, and the child refusal exits 2 |
| `backend/lib/runner.ts` | Passes `senders` from `RunBotInput` to `deliverRecord` at lines 1138 to 1146 | unchanged | `rg -n "input.senders" .skilled/skills/system-skilled-bots/backend/lib/runner.ts` prints the existing two lines |
| `backend/lib/state-root.ts` | Owns the state root pin and the run-folder check | unchanged | Demo sets `SKILLED_BOTS_STATE_ROOT` and a git-ignored temp skilled tree, then the existing checks pass |
| `app/src` | Draws run delivery entries from CLI JSON | unchanged. The outbox path in the delivery entry is enough for `bots ui` | `rg -n "delivery" app/src/state/health.rs app/src/model.rs` shows the existing read path |
| `backend/tests/delivery.vitest.ts` | Covers delivery and the queue handoff | update | `npm test -- tests/delivery.vitest.ts` exits 0 |

Required inventories:
- Same-class producers: `rg -n "enqueueChannel\\(|senders\\[|DEFAULT_SENDERS" .skilled/skills/system-skilled-bots/backend/lib/delivery.ts`.
- Consumers of changed symbols: `rg -n "senders:|DeliverySenders|deliverRecord\\(" .skilled/skills/system-skilled-bots/backend/lib .skilled/skills/system-skilled-bots/backend/tests`.
- Matrix axes: platform (`darwin`, `linux`), installed executor count (`none`, `one passing`, `several with one passing`, `all failing`), consent answer (`yes`, `no`, empty), `--executor` choice (absent, passing kind, failing kind, unknown or `native`), screen binary (`present`, `missing`), old demo folder (`none`, one present), end path (`normal exit`, `SIGINT`, `SIGTERM`, refused before start, killed).
- Algorithm invariant: cleanup removes a folder only when the folder contains `demo-world.json` whose `folder` field equals that folder's real path and whose schema version is 1. Adversarial cases: sibling folder with the same prefix, old demo folder beside the new one, marker naming another folder, marker missing, real state root path and a symlink outside the temp parent.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup confirms the absent `demo` verb and outbox and the existing seams. Implementation adds `backend/lib/demo.ts`, the `delivery.ts` chat sender seam, the `bots demo` verb and the tests. Verification runs the suite on macOS and Linux, runs the manual demo scenario under the next free BOT number and updates the user guide, feature catalog, playbook and changelog file of the next version.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Temp world layout, marker guard, official install page on every program row, program list, consent text, login order, `--executor` choice, outbox sender lines, old folder naming | Vitest |
| Integration | The `demo` verb with a fake executor CLI on `PATH` and a stub screen through `BOTS_UI_BINARY`, real `runBot` and `deliverRecord`, sentinel real state root, an old demo folder left beside the new one | Vitest and Node child processes |
| Manual | The manual demo scenario under the next free BOT number with one real logged-in executor CLI and one run on the operator's plan, plus the no-login stop | Manual testing playbook |

One command proves the code: `cd .skilled/skills/system-skilled-bots/backend && npm run typecheck && npm test -- tests/demo.vitest.ts tests/delivery.vitest.ts` exits 0 and prints every test passed. The final gate is `cd .skilled/skills/system-skilled-bots/backend && npm test` with every suite passing on macOS and Linux.

No test calls a model or the operator's plan. Tests put fake executor binaries first on `PATH`, as `backend/tests/executor-login.vitest.ts` already does.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 22, 24 or 26 and the backend dependency root | Internal | Green | The verb and tests cannot run |
| `git` on `PATH` | External | Yellow | The demo lists it as missing and exits 4 |
| One executor CLI on `PATH` and its login | External | Yellow | The demo lists it as missing or stops with its login command |
| Screen binary or `cargo` to build it | External | Yellow | The demo lists the build command and `bots ui --download` |
| `vitest` and `tsc` in the backend dependency root | Internal | Green | No automated proof possible |

No new package is added.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Cleanup removes a path it should not, a normal `bots run` changes delivery behavior, or the demo leaks a write outside its temp folder.
- **Procedure**: Revert the single commit that adds `backend/lib/demo.ts` and the `demo` verb. Revert the `delivery.ts` hunk on its own if only the chat sender seam misbehaves. No stored state or data migration exists to undo, because every demo world is one temp folder and the real state root is never written. Leftover temp folders are safe to delete by hand after their `demo-world.json` confirms the path.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet closure |
<!-- /ANCHOR:phase-deps -->

---
