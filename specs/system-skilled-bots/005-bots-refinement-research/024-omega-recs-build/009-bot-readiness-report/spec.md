---
title: "Feature Specification: Phase 9: bot-readiness-report"
description: "Bots has every piece of a readiness check but no per-bot report that joins them, so an operator learns a bot was not ready only when a run is refused. This phase adds bots status --ready: one row per bot with typed gaps for a missing secret, an unapproved definition, an unproven executor login, a missing channel, an uninstalled schedule and the host leg, built only from checks that exist."
trigger_phrases:
  - "bot readiness report"
  - "phase 9 bot readiness report"
  - "bots status ready"
  - "per bot readiness typed gaps"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: bot-readiness-report

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 12 |
| **Predecessor** | 008-run-end-time-and-output-ceiling |
| **Successor** | 010-cross-run-spend-window |
| **Handoff Criteria** | With fakes only, `bots status --ready --json` lists every defined bot with its typed gaps, exits 1 while any gap is open and 0 once all close, and no secret value appears in any output |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the Omega recommendations build. It plans Omega research rank 11 (section 2.11): a per-bot readiness report with typed gaps, effort S to M, risk Low, status INFERRED gap.

**Scope Boundary**: One read-only report that joins checks bots already has. It adds no new probe, never spends an executor call, never reads a secret value and writes nothing.

**Dependencies**:
- `022-cloud-hosting-build/004-linux-host-move` merged into this branch. It adds the `host` check group to the setup walk, which this report reads as its host leg, and it changes `delivery.ts` for desktop targets off macOS.
- The executor login step is already in code at HEAD (`setup-steps.ts:590`, wired at `first-run-setup.ts:1247`). Its phase, 022/002, reads In Review.

**Deliverables**:
- `runtime/lib/readiness.ts`, one pure join over the existing checks with six typed gap kinds plus a parse-failure kind
- `bots status --ready [--bot <id>] [--json]`, read-only, exit 1 while any gap is open
- A fourth read-only leg in `/doctor:bots` that runs the report and shows each gap with its fix
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Each readiness fact has its own check, and no report joins them per bot. A channel's reply path has typed not-ready reasons (`channel-approval.ts:587`). A bot's declared secret is resolved only at dispatch, after the precheck, and a missing one refuses the run (`runner.ts:1914-1917`). The approval check runs only when an unattended run starts (`approval.ts:291`). The executor login proof is kept for the whole set of kinds in use, so one new kind reads every kind as unproven (`setup-steps.ts:605-607`). The install check lives in status rows (`status.ts:420-424`), and the setup walk is repository-wide (`first-run-setup.ts:1233`). So an operator learns that a bot cannot run from the refusal of its first unattended fire.

### Purpose
One command answers "can this bot run unattended now, and if not, what exactly is missing and which command fixes it", for every bot of the checkout.

### Omega reference
Omega's `RuntimeAdapterReadiness` lists required, observed and missing capabilities, credential refs and secret refs, plus findings (`schemas/runtime-adapter.schema.json:464-495`, REPORTED in the research). This phase takes only the idea of typed missing lists per subject. It takes no Omega code or schema.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -i 'readiness' .skilled/skills/system-skilled-bots/runtime/lib .skilled/bin/bots.cjs
exit 1
$ rg -n "^const STATUS_OPTIONS" .skilled/bin/bots.cjs
319:const STATUS_OPTIONS = ['rebuild', 'json', 'all', 'unregister'];
$ rg -n "^function targetLinkedWhereRequired" .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts
82:function targetLinkedWhereRequired(stateRoot: string, identity: string, channel: ChatChannel, conversation: string): boolean {
```
No module or verb reports readiness. `bots status` takes no readiness option. The SMS link rule the report must reuse is private to `delivery.ts`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `lib/readiness.ts` with `botReadiness(input)`, which reads each bot under `bots/` and returns typed gaps from the existing checks only:
  - `secret`: the declared `secrets` name (`definition.ts:89`) has no vault index row (`listSecrets`, `secrets.ts:886`), or its row sits in the keychain on a host with no keychain program (`hostKeychainProgram`, `secrets.ts:239`). The value is never read.
  - `approval`: `checkApproval` (`approval.ts:291`) refuses the bot as `definition-unapproved` or `definition-drifted`. Every bot is checked, including a manual-trigger bot, because a queued request can target any bot id.
  - `executor-login`: the bot's `runtime.kind` is not among the kinds the recorded `executor-login` step proved (`provenDetail`, `setup-steps.ts:548`). No probe runs.
  - `channel`: a delivery or failure target names a chat channel with no channel config entry (`readChannelConfig`, `channel.ts:652`), an SMS target with no link (`targetLinkedWhereRequired`, `delivery.ts:82`), an empty chat conversation address, a links file that cannot be read, or a reply-path channel whose link exists and whose reply secret names (`<secret>-reply` and `<secret>-answer-key`) are not both present in the vault index. The reply-path check reads stored metadata only and never resolves or reads a secret value.
  - `schedule`: an enabled cron bot has no install record (`readInstallRecord`, `installer.ts:944`) or its row from `checkInstallsFor` (`installer.ts:2030`) reads `needs-reinstall`, with the installer's reasons, or its install record carries a `hold` (`installer.ts:380`), the state a fresh install keeps until `bots enable`. The install check runs only when an enabled cron bot needs it, and an unreadable installs or agents folder becomes a `schedule-check-unreadable` gap instead of throwing.
  - `host`: each row of the 022/004 `host` group that the setup check counts as unsettled, held once at report level and making every bot not ready.
  - `definition`: a BOT.md that does not parse, whose `id` disagrees with its folder, or whose `bots/` root or bot folder cannot be read. It names the checker and stops further checks for that bot.
- Export `targetLinkedWhereRequired` from `delivery.ts` unchanged, and add `provenKinds(detail)` to `setup-steps.ts` as the inverse of `provenDetail`.
- Add `--ready` and `--bot <id>` to `bots status`: plain lines by default, one JSON document with `--json`, exit 0 when every reported bot is ready and 1 when any gap is open.
- Add a read-only fourth leg to `/doctor:bots` that runs `bots status --ready --json --repo "{root}"` after the listener leg and shows each gap with its fix.

### Out of Scope
- A live executor login probe - it spends a model call. The report reads the proof `bots setup` recorded.
- Checking that a GitHub App token mints or that a `postcheck` command exists - the research names them, but the checker already owns `deliver-github-unconfigured` and a postcheck probe would run operator code. A later child may add them.
- Re-checking BOT.md invariants - `scripts/bot-check.cjs` owns them. The report names it for a definition that does not parse.
- Any change to the `bots status` and `bots status --json` payloads without `--ready` - the terminal screen parses that payload.
- Any repair - the report names the fix command and never runs it.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/readiness.ts | Create | The per-bot join, the gap types and the line formatter |
| .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts | Modify | Export `targetLinkedWhereRequired`, body unchanged |
| .skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts | Modify | `provenKinds`, the inverse of `provenDetail` |
| .skilled/bin/bots.cjs | Modify | `--ready` and `--bot` on `status`, the flag table and the usage line |
| .skilled/skills/system-skilled-bots/runtime/tests/readiness.vitest.ts | Create | One case per gap kind, the CLI form, the no-leak and no-write cases |
| .skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt | Modify | The `--help` usage line gains `--ready` and `--bot` |
| .skilled/commands/doctor/assets/doctor-bots-auto.yaml | Modify | The readiness leg |
| .skilled/commands/doctor/assets/doctor-bots-confirm.yaml | Modify | The readiness leg |
| .skilled/commands/doctor/assets/doctor-bots-presentation.txt | Modify | The readiness block and its wording |
| .skilled/commands/doctor/bots.md | Modify | The owned-assets row and the workflow summary line |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | `bots status --ready` with one example of each gap kind |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A bot declaring `secrets: deploy-key` with no vault index row reports one gap `{kind: "secret", reason: "secret-missing", fix: "bots secret set deploy-key"}`. With a file-backed row present, it reports no secret gap. A keychain-backed row on a host with no keychain program reports `secret-unreadable`. |
| REQ-002 | An enabled cron bot with no approval file reports `{kind: "approval", reason: "definition-unapproved"}`. After its BOT.md changes past a recorded approval, it reports `definition-drifted` with a detail naming `bots/<id>/BOT.md`. A `manual` bot reports `definition-unapproved` until approved and no approval gap once approved. |
| REQ-003 | With the setup record's `executor-login` entry `done` and detail `proven for cli-claude-code`, a `cli-codex` bot reports `{kind: "executor-login", reason: "login-unproven", fix: "bots setup"}` and a `cli-claude-code` bot reports none. A `native` bot reports none. A spy prober is called zero times. |
| REQ-004 | A bot delivering to `telegram:123` with no telegram config entry reports `{kind: "channel", reason: "telegram-not-set-up", fix: "bots setup channel telegram"}`. An unlinked SMS target reports `channel-not-linked`. A linked ntfy reply path with no answer key index row reports `ntfy-answer-key-unset`, decided from vault index names without reading a value. An empty chat address reports `channel-conversation-missing`, an unreadable links file reports `channel-links-invalid`, and a `local-only` bot reports no channel gap. |
| REQ-005 | An enabled cron bot with no install record reports `{kind: "schedule", reason: "schedule-not-installed", fix: "bots schedule install <id>"}`. One whose install row reads `needs-reinstall` reports `schedule-needs-reinstall` with the installer's reasons. One whose install record carries a `hold` reports `schedule-held` with fix `bots enable <id>`. An unreadable installs or agents folder reports `schedule-check-unreadable` without throwing. A `manual` or `queue` bot reports no schedule gap. |
| REQ-006 | With the 022/004 host check faked to return one unsettled row, the report carries one host gap naming that row's step id and fix line, and every bot reads `ready: false`. With every host row settled, the host list is empty. |
| REQ-007 | `bots status --ready` prints one line per bot, `ready` or each gap with its fix, and exits 0 when no gap is open and 1 when any is. `--json` prints one document `{version: 1, host: [...], bots: [{botId, ready, gaps: [{kind, reason, detail, fix}]}]}`. `--bot <id>` limits the bots; an unknown id is a usage refusal when `bots/` can be read, while an unreadable `bots/` root reports the requested id with the `bots-unreadable` definition gap and exits 1, and `--ready` beside `--rebuild` or `--unregister` is a usage refusal. When `bots/config.json` cannot be read, `--ready` still exits 1 instead of refusing with exit 4: it runs the per-bot report on the pinned `SKILLED_BOTS_STATE_ROOT` when that is set in the resolved environment and identity resolves, so each bot reports `approval-check-unreadable`, and otherwise runs no state-backed check and reports one host gap `{kind: "host", reason: "config-unreadable", detail, fix: "make bots/config.json readable"}`; an unknown `--bot` id is still a usage refusal when `bots/` can be read on that path. |
| REQ-008 | With a file-backed secret value stored in the fake vault, that value appears in none of stdout, stderr or the JSON document of any readiness case. The state root's file list and modification times are equal before and after a readiness read. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-009 | A BOT.md that does not parse, whose `id` disagrees with its folder, or whose `bots/` root or bot folder cannot be read reports one gap `{kind: "definition", reason: "definition-unreadable"}` whose fix names `/doctor:bots`, and no other gap for that bot. The other bots are still reported, and plain output never treats an unreadable `bots/` as an empty checkout. |
| REQ-010 | `/doctor:bots` auto and confirm workflows run `bots status --ready --json --repo "{root}"` once after the listener leg, show one line per gap with its fix, and never change STATUS, which the checker alone sets. |
| REQ-011 | `bots status` and `bots status --json` without `--ready` print what they print at the start commit: the existing status suite and the plain golden for `status` pass unchanged. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/readiness.vitest.ts)` prints 0 failed, with one case per gap kind.
- **SC-002**: An operator reads one command's output and knows every gap of every bot and the command that closes each, with no run refused first.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 022/004 merged with its `host` group | Without it the host leg has no check to read | The build waits for the merge. If 022/004 slips, REQ-006 is deferred by user approval and the rest ships |
| Dependency | The name and shape of the host check 022/004 exports | Unknown until it merges | The first setup task reads the merged `setup-steps.ts` and records the function name in `goal.md` before any edit |
| Risk | The report drifts from what a run actually refuses | Med | Each gap calls the same function the run or the installer calls. No rule is copied into `readiness.ts` |
| Risk | A secret value leaks into output | High if it happens | The secret leg reads the index only. REQ-008 greps every output for a stored fake value |
| Risk | `status --json` changes and breaks the terminal screen | Med | `--ready` prints its own document. REQ-011 pins the old payload |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A readiness read over 20 fake bots finishes in under 2 s with fakes, because it spawns no executor and calls no network.

### Security
- **NFR-S01**: No secret value is read, logged, printed or written. The secret leg reads the vault index and the keychain program path only, and every output names a secret by its name alone.
- **NFR-S02**: The report writes nothing: no state file, no setup record, no approval and no status index row.

### Reliability
- **NFR-R01**: One unreadable source, such as the vault index or the links file, gives a gap with a named reason for the bots it concerns and never stops the report for the others.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A checkout with no `bots/<id>/BOT.md` prints `bots: no bots defined` and exits 0.
- Maximum input: 50 bots with every gap kind open each get one line per gap, all listed, never only the first, and the exit is 1.
- Failure path: The vault index does not read. Each bot that declares a secret gets `{kind: "secret", reason: "secret-store-unreadable"}`, the others are unaffected, and the exit is 1.
- Desktop target off macOS: once 022/004 resolves a `desktop` target to the linked chat or to `local-only`, the report reuses that resolver. No linked chat gives a `channel` gap whose detail is 022/004's evidence `desktop unavailable on linux`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | About 550 LOC over 11 files, most of it the new module and its test |
| Risk | 10/25 | Read-only. It touches the secret store's index and a shared CLI verb |
| Research | 6/20 | The host check's exported name is known only after 022/004 merges |
| **Total** | **28/70** | **Level 2** |

`recommend-level.sh --loc 550 --files 11` scores 41/100 and recommends Level 1. The packet stays at Level 2 as scaffolded, because the change reads the vault and extends a CLI contract the screen and doctor both read.
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- What does 022/004 export for its host group, and does it run without the executor probes? UNKNOWN until it merges. T001 records it. The report must not run the executor probes, because they spend calls.
- Should a bot whose login set is recorded `skipped` (`operator said no to the login probe`) read as a gap? Decision for this plan: yes, `login-unproven`, because the run is still unproven. The builder may revisit only with a recorded reason.
- Should the terminal screen show readiness? Not in this phase. A later status child can read the `--ready --json` document.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Research**: `../../023-omega-research/research/research.md` section 2.11
