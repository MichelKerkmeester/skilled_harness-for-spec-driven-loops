---
title: "Feature Specification: Phase 8: one-command-demo"
description: "One command starts an isolated demo of Skilled Bots on invented files with a temporary state root, an outbox file in place of every channel and the operator's own logged-in AI tool, shown in bots ui and removed when it ends."
trigger_phrases:
  - "one command demo"
  - "phase 8 one command demo"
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
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: one-command-demo

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 13 |
| **Predecessor** | 007-tickets-from-meeting-notes |
| **Successor** | 009-clickup-catch-up |
| **Handoff Criteria** | `bots demo` starts one isolated demo on invented files and opens `bots ui`, every missing program prints in one list with its official install page, the operator gives a typed yes before any plan use, the outbox file takes every channel send with its path in each delivery entry, the first installed AI tool that answers is chosen or `--executor <kind>` picks one and ending the demo removes only its own folder while a folder left by a kill is named by the next run and never deleted. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the Rupert upgrades for Skilled Bots specification. It builds the demo from Rank 5 of the research, adapted to use the operator's own AI tool instead of a pretend model.

**Scope Boundary**: One new `bots demo` command, one new demo module, one small sender seam in the existing delivery module and the matching tests and docs. No change to the real state root, the `bots ui` app, channels, schedules or the sandbox and approval rules.

**Dependencies**:
- The pinned state root read in `backend/lib/state-root.ts` (`PINNED_STATE_ROOT_ENV` at line 46 and `userStateRoot` at line 121).
- The login probe in `backend/lib/dispatch.ts` (`probeExecutorLogin` at line 2256).
- The executor kind order in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` (`EXECUTOR_KINDS` at lines 11 to 18).
- The run entry point in `backend/lib/runner.ts` (`runBot` at line 2162 with the existing `senders` field at line 385).
- The screen entry point in `.skilled/bin/bots.cjs` (the `ui` verb and the `BOTS_UI_BINARY` seam at lines 5852 to 5859).

**Deliverables**:
- `bots demo` creates its own temporary folder with a state root, a temp skilled tree, an invented repository and files, one invented bot and `outbox.jsonl`.
- One command check prints every missing program in one list with its official install page before any write.
- A stated plan use and a typed yes come before any executor call. The login check tries installed AI tools in the order the runtime lists them and stops at the first that answers, or `--executor <kind>` picks one. The login is proven with the existing model round trip.
- Every channel send is written to the outbox file. Its path is recorded in each delivery entry and that is enough for `bots ui` with no app change. Ending the demo removes only its own folder. A folder left by a kill has its path printed at start and the next `bots demo` names old demo folders and deletes none.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A person who wants to see Skilled Bots work must install the runtime, set up a repository, write a bot, choose an AI tool, configure a login and find a channel before the first run. That cost blocks a first look and keeps the public repository from showing a working bot in one step. There is no `demo` verb and no outbox delivery anywhere in the CLI or the backend (see Measured Behavior).

### Purpose
One command shows a real bot run on invented files, in the operator's own `bots ui`, with every channel send captured in one local outbox file and its state kept in a temporary folder that is removed when the demo ends. A folder left by a kill is named by the next run and never deleted.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Read on 2026-12-30 from the repository root. The first two searches print no line and exit 1, so no `demo` verb and no outbox exist. The third shows that first-run setup only prints the next commands and never runs a bot. The last two show where the state pin and the delivery sender table live today.

```text
$ rg -n "\bdemo\b" .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/backend/lib .skilled/skills/system-skilled-bots/assets/recipes
exit=1

$ rg -n "outbox" .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/backend/lib .skilled/skills/system-skilled-bots/app/src
exit=1

$ rg -n "setup done; next" -A 4 .skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts
1565:    options.io.out('bots: setup done; next:');
1566-    for (const id of listBotIds(options.checkoutRoot)) options.io.out(`  bots run ${id}`);
1567-    options.io.out('  bots status');
1568-  }
1569-  return outcome;

$ rg -n "DELIVERY_CHANNELS: |DEFAULT_SENDERS: " .skilled/skills/system-skilled-bots/backend/lib/delivery.ts
65:export const DELIVERY_CHANNELS: readonly DeliveryChannel[] = ['desktop', ...NETWORK_CHANNEL_NAMES];
486:export const DEFAULT_SENDERS: Readonly<DeliverySenders> = Object.freeze({ desktop: desktopSender });

$ rg -n "PINNED_STATE_ROOT_ENV = |export function userStateRoot|export function runRoot" .skilled/skills/system-skilled-bots/backend/lib/state-root.ts
46:export const PINNED_STATE_ROOT_ENV = 'SKILLED_BOTS_STATE_ROOT';
121:export function userStateRoot(config: Pick<RepoConfig, 'stateRoot'>, env: NodeJS.ProcessEnv = process.env): string {
2077:export function runRoot(skilledTree: string): string {
```

**Read:** `delivery.ts` lines 591 to 658 send chat channel entries to the durable queue at line 633 before any caller-supplied sender is consulted. Only non-chat entries reach the sender lookup at lines 697 to 714. The UI draws a run's delivery entries from JSON at `app/src/state/health.rs` lines 664 to 669 and `app/src/model.rs` lines 942 and 943. No source file reads an outbox file. The lead decided on 2026-12-30 that the outbox path in the delivery entry is enough for `bots ui`, so the app is not changed.

**Read:** `state-root.ts` line 121 reads `SKILLED_BOTS_STATE_ROOT` first at line 122 and uses an absolute path from it at line 123. `runRoot` at line 2077 puts run evidence under a skilled tree's `.skilled/skills/.state`. `checkRunFolder` at line 2146 requires that path to be git-ignored. The manual playbook already builds a temp skilled tree with `.skilled/skills/.state` and a `.gitignore` line in its scenarios.

**Read:** `setup-steps.ts` line 677 says a login is proved only by a model round trip and never by a status command. `dispatch.ts` line 2256 implements that probe with one fixed prompt and one bounded call. `first-run-setup.ts` line 540 lists the executor kinds a checkout uses. `EXECUTOR_KINDS` at `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` lines 11 to 18 lists the runtime executor order. `EXECUTOR_ADAPTER_CAPABILITIES` at line 212 maps each kind to its binary name at lines 226, 236, 246, 256 and 266.

**Guessed:** None. Where each missing program can be downloaded is not in the repository for `git` or the five executor CLIs. `host-tools.ts` line 36 holds install pages only for `signal-cli`, `cloudflared` and `cargo`. The lead settled on 2026-12-30 that the builder takes each program's official install page and a test holds that every program in the list has one.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `bots demo` verb and optional `--executor <kind>` that creates one temporary folder holding its own state root, a temp skilled tree for run evidence, an invented repository with invented files and one invented `BOT.md` and one `outbox.jsonl`.
- Print every missing required program in one list with its official install page before any write, then state that the demo uses the operator's plan and wait for a typed yes.
- Try installed executor CLIs in the order the runtime lists them and stop at the first that answers. `--executor <kind>` picks one. Prove its login with the existing model round trip and stop with the documented login command for each installed kind that failed.
- Record every channel delivery of the demo bot as one line in `outbox.jsonl` through the normal delivery path, with no channel adapter, listener or port. Each delivery entry names the outbox path as its evidence, which is enough for `bots ui` with no app change.
- Open `bots ui` against the invented repository and the pinned demo state root, then remove only the demo folder when the demo ends. Print the folder path at start. A folder left by a kill is accepted, and the next `bots demo` names old demo folders and deletes none.
- Add tests on macOS and Linux plus the user guide, feature catalog, manual testing playbook and changelog entries.

### Out of Scope
- A pretend, scripted or stub model in the product path - the operator refused it, so the demo always uses the operator's logged-in AI CLI.
- Reading or changing the real state root, the real checkout, real channels, schedules, the gateway, intake or serve - the demo is isolated.
- A new `BOT.md` key or default behavior for bots of today - the new chat sender path runs only when a caller passes a sender.
- Any change to the `bots ui` app - the outbox path in the delivery entry is enough and the screen already draws a run's delivery entries from the existing JSON.
- Removing an old demo folder from an earlier run - the next `bots demo` names old demo folders and deletes none.
- An open port or a database service - state is files under the demo state root.
- Windows support - the runtime targets macOS and Linux.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/bin/bots.cjs` | Modify | Add the `demo` verb with `--executor <kind>`, its parse, help row, child refusal and dispatch before the runtime loads |
| `.skilled/skills/system-skilled-bots/backend/lib/demo.ts` | Create | Own the temporary folder, official install pages and program checks, consent, login selection in runtime order, outbox, screen launch, start path print, old folder naming and guarded cleanup |
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Modify | Let a caller-supplied sender stand in for a chat channel before the queue when one is passed |
| `.skilled/skills/system-skilled-bots/backend/tests/demo.vitest.ts` | Create | Unit and CLI tests for the demo world, official install pages, checks, consent, login order, outbox, screen argv, old folder naming and cleanup |
| `.skilled/skills/system-skilled-bots/backend/tests/delivery.vitest.ts` | Modify | Prove the chat sender seam fires only when a sender is passed and default delivery is unchanged |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Add the `bots demo` section with the plan use, the yes, `--executor`, the outbox, old folder naming and cleanup |
| `.skilled/skills/system-skilled-bots/feature-catalog/foundations/one-command-demo.md` | Create | Describe the shipped demo feature and its source files |
| `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` | Modify | Link the new feature catalog entry |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/one-command-demo.md` | Create | Add a manual scenario with the next free BOT number for the demo with and without a login |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Add the new scenario row and its precondition to the index |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | Add the `bots demo` entry to the changelog file of the next version |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `node .skilled/bin/bots.cjs help all` prints a `demo` row and `bots demo` is accepted as a verb with no id and the optional `--executor <kind>` option. |
| REQ-002 | Before creating any folder or file `bots demo` checks `git`, the screen binary or `cargo` to build it and the executor CLI to use: the kind named by `--executor` when given, else any one of the five. It prints every missing program in one list with its official install page and exits 4. Every program in the table has an official install page and a test holds that every program row has one. |
| REQ-003 | Before any executor call `bots demo` prints that the demo uses the operator's AI plan and asks for a typed `yes`. Any other answer, including an empty answer, exits 4, creates no folder and starts no child process. |
| REQ-004 | After the yes, `bots demo` tries the installed executor CLIs in the order `EXECUTOR_KINDS` in `backend/engine/executor-config.ts` lists them, skipping `native`, and stops at the first kind that answers `probeExecutorLogin`. `--executor <kind>` limits the check to one non-native kind from that list, and any other value exits 2 before any write. On success the kind is written into the invented bot's `runtime`. If no tried kind passes it prints the documented login command for each installed kind that failed, exits 4 and removes its folder. It never uses a scripted answer or the test stub executor in this path. |
| REQ-005 | The demo folder holds its own state root, its temp skilled tree, its invented repository with invented files and one `BOT.md` and `outbox.jsonl`. Every child call and the invented `bots/config.json` point the state root at the demo state root. The real state root is never read or changed. |
| REQ-006 | Every delivery target of the invented bot, one for `desktop` and one for each network channel, is written as one JSON line to `outbox.jsonl` and never calls a channel adapter, listener, gateway, intake or drain. Each run record delivery entry names the outbox path as its evidence, which is enough for `bots ui` with no app change. No port opens and no database service starts. |
| REQ-007 | The demo starts `bots ui` with `--repo` the invented repository and `SKILLED_BOTS_STATE_ROOT` the demo state root, so the screen lists the invented bot and its run. When the screen binary is missing the missing list names `cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` and `bots ui --download`. |
| REQ-008 | `bots demo` prints its demo folder path at the start. Ending the demo on screen exit, Ctrl+C, SIGINT or SIGTERM removes only the demo folder. Cleanup reads a marker file inside the folder that names that exact folder and refuses to remove a path without the matching marker. A sibling file and the real state root remain unchanged. A folder left behind by a kill is accepted, and the next `bots demo` names old demo folders and deletes none. |
| REQ-009 | Approvals and sandboxes stay. The invented bot is a normal `BOT.md` that passes the existing definition and posture checks and its run goes through `runBot` with no bypass. The demo adds no new `BOT.md` key and no default behavior for bots today. A caller-supplied chat sender is used only when a caller passes one, so normal `bots run`, drain and queue behavior is unchanged. |
| REQ-010 | No secret value is read or written by the demo. It creates no vault entry and writes nothing under the real state root. The outbox writes only a message that passed the existing secret check. No secret appears in the screen data or the model prompt. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-011 | `USER-GUIDE.md` documents `bots demo`: what it creates, the plan use and the yes, `--executor <kind>`, the outbox file, `bots ui`, cleanup and the old folder rule. The shared docs name no model or provider. |
| REQ-012 | Tests cover the demo, the official install page on every program row, the runtime login order, the delivery sender seam and the old folder rule on macOS and Linux. The backend typecheck and test suite pass on both. |
| REQ-013 | The feature catalog has a `one-command-demo` entry, the manual testing playbook has a scenario for the demo under the next free BOT number and the changelog file of the next version in `changelog/` names `bots demo`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: On a machine with `git`, the screen binary and one logged-in executor CLI, one `bots demo` command creates its temp world, tries installed AI tools in the runtime order or uses `--executor <kind>`, runs one invented bot from the operator's plan and opens `bots ui` on that bot.
- **SC-002**: With `git` and all executor CLIs missing, one run of `bots demo` lists every missing program with its official install page, exits 4 and creates no folder.
- **SC-003**: After a demo run, `outbox.jsonl` holds one line per delivery target and the run record delivery entries name that file, with no channel send and no open port.
- **SC-004**: After the demo ends, its folder is gone and the real state root and a sibling file are byte-identical to before the run. After a kill, the folder may stay, its path was printed at start and the next `bots demo` names it and deletes none.
- **SC-005**: A machine with no logged-in executor stops before any bot run, names the login command for each installed kind and leaves no folder.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | One installed executor CLI on `PATH` and a logged-in account | The demo cannot make its one model call without one | Check all programs first, ask for the yes, try installed kinds in runtime order and stop at the first answer, print each documented login command on failure |
| Dependency | `git` and the screen binary or `cargo` to build it | No temp repo or no screen | List all missing programs in one pass with official install pages before any write and name both the build command and `bots ui --download` |
| Risk | The probe or the demo run spends plan usage | Unexpected plan cost | Print the plan use and wait for a typed yes before any executor call, stop on any other answer and never fall back to a scripted model |
| Risk | Cleanup removes a wrong folder | Loss of unrelated files | Put the exact absolute folder path and schema in a marker file, require the marker before removal and test a sibling file and the real state root |
| Risk | A kill leaves a demo folder behind | Leftover folders use disk space | Print the folder path at start, let the next `bots demo` name old demo folders and delete none |
| Risk | The chat sender shortcut changes normal delivery | A bot of today skips its channel queue | Enter the shortcut only when the caller passes a sender for that channel, keep `DEFAULT_SENDERS` unchanged and pin it with a test |
| Risk | The runner recursion guard refuses a run started inside an AI session | The demo exits 3 or fails on a clean machine test | Document running from a plain terminal, name exit 3 as a blocker in the playbook and build no guard bypass |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The program checks and the typed question finish in under 2 seconds with no model call.
- **NFR-P02**: The demo starts no server and holds no background process after the screen exits.

### Security
- **NFR-S01**: The demo reads no value from the real vault and writes no secret file. The temp state folder is mode 0700 and its files are mode 0600.
- **NFR-S02**: Every child process gets `SKILLED_BOTS_STATE_ROOT` pointing inside the demo folder, and no child receives a channel credential.

### Reliability
- **NFR-R01**: The demo folder is removed on normal exit, failed login and SIGINT or SIGTERM. Declined consent creates no folder. A kill may leave the folder, and the next `bots demo` names it and deletes none.
- **NFR-R02**: With no caller-supplied sender passed, delivery behavior stays byte-identical to the current suite.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a user who types nothing or a word other than `yes` at the plan question exits 4 and nothing is created.
- Maximum input: a machine with all five executor CLIs installed tries them in runtime order and stops at the first that answers. A machine with none prints all five missing executor rows in one list with official install pages.
- Chosen executor: `--executor <kind>` tries only that non-native kind. A value outside the runtime list or `native` exits 2 before any write.
- Failure path: all installed executor logins fail, the demo prints each documented login command, removes its folder and exits 4.
- Missing screen: the screen binary is missing and no build is possible, the missing list names the cargo build command and `bots ui --download` and exits 4.
- Signal path: SIGINT or SIGTERM while the screen is open ends the screen child and removes only the demo folder.
- Inside a bot run: `AI_SESSION_CHILD=1` refuses `bots demo` with `child-write-refused` and exit 2 before any write.
- Hard kill: SIGKILL leaves the temp folder behind. Its path was printed at start. The next `bots demo` names it as an old demo folder and deletes none.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | One new module, one CLI verb, one small delivery seam, tests and four docs |
| Risk | 14/25 | Spend on the operator's plan, cleanup path safety and the shared delivery module |
| Research | 8/20 | Code paths read, official install pages and runtime executor order chosen by the builder |
| **Total** | **34/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None for the operator.

Settled by the lead on 2026-12-30:
- The outbox path in the delivery entry is enough for `bots ui`. The app is not changed.
- The builder takes the official install page of each program in the program list and a test holds that every program row has one. No operator question is needed.
- The login check goes through the installed AI tools in the order the runtime lists them and stops at the first that answers. `--executor <kind>` picks one non-native kind from that list and an unknown value or `native` exits 2.
- A folder left behind after a kill is accepted. Its path is printed at the start, and the next `bots demo` names old demo folders and deletes none.
- The current newest changelog file belongs to another change. It is left alone and the demo entry goes in the changelog file of the next version in `changelog/`.
<!-- /ANCHOR:questions -->

---
