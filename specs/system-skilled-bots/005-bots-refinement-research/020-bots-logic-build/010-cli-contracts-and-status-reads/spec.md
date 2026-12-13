---
title: "Feature Specification: Phase 10: cli-contracts-and-status-reads"
description: "Under --json a usage error still prints prose and the full usage, an uncaught error exits 1 like a failed run, write verbs print no JSON, there is no per-verb help, and the read-only /bots:status path cannot run runs, grants list or the other pure reads. This phase makes the CLI's machine contract whole and widens the read-only allowlist."
trigger_phrases:
  - "cli contracts and status reads"
  - "phase 10 cli contracts and status reads"
  - "bots usage refusal json"
  - "bots status read allowlist"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 10: cli-contracts-and-status-reads

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 10 of 14 |
| **Predecessor** | 009-author-loop |
| **Successor** | 011-schedule-and-queue-guards |
| **Handoff Criteria** | bots inbox --json --bogus prints one usage refusal object, an internal error has its own exit code, and /bots:status can run every pure read |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research ranks 15, 16, in build wave 3; effort S-M for each, risk low to medium (exit-code consumers).

**Scope Boundary**: The bots CLI's usage, exit codes, help and --json on five write verbs, plus the /bots:status allowlist and its docs. Old verbs keep their own human output.

**Dependencies**:
- Wave 3: builds after the wave 2 merges. Phase 014's screen work reads the JSON these verbs print.

**Deliverables**:
- A `usage` refusal object under `--json`
- An internal-error exit code apart from a run failure, in the exit code table
- Per-verb help: `bots help <verb>` and `bots <verb> --help`
- `--json` for `run`, `answer`, `enqueue`, `stop` and `schedule preview`
- The `/bots:status` allowlist widened to the pure reads
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`usageExit` (bots.cjs line 411) writes prose plus the usage even under `--json`: `bots inbox --json --bogus` prints the short help and exits 2, which breaks the stated contract that a refusal under `--json` is one object. An uncaught error exits 1, the code the table gives a run failure, so a script cannot tell a crash from a failed run. `bots help run` answers "help takes all, or nothing". The `/bots:status` allowlist holds six read verbs (list, show, status, inbox, activity, routines), so `runs`, `grants list`, `channel list`, `remember --list` and `workflow check` have no read-only path.

### Purpose
Scripts can parse every bots refusal and tell a crash from a failed run, and an operator can ask what a bot did through the read-only command.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'function usageExit' .skilled/bin/bots.cjs
411:function usageExit(message, stream = process.stderr) {
$ node .skilled/bin/bots.cjs inbox --json --bogus; echo "exit $?"
bots: unknown option: --bogus
usage: bots [<verb>] [id] [--repo <path>] [--skilled-tree <path>]
       bots with no verb opens the screen on a terminal and prints bots list otherwise

verbs:
  list [--json] [--state <group>]      every bot once, in its most urgent group
  show <bot> [--json] [--answered]     one bot's timeline: schedule, messages, runs, questions
  run <bot>                            run one bot now
  stop <bot>                           end the bot's run in flight
  chat <bot> [--message <text>]        talk to a bot; each message is one run
  answer <item-id> <text> [--scope once|deny|always]
                                       answer a question a bot is waiting on
  schedule install|uninstall|preview <bot>
                                       a cron bot's schedule, or a drain, listener or intake job
  enable|disable|pause|resume <bot>    the switches: stop or hold a bot's runs, and lift them
  setup [channel <channel>] [--check]  set this repository, or one channel, up for bots
  ui                                   open the terminal screen

bots help all lists every verb with its options, and the exit codes.
status, activity, routines and inbox are now bots list; runs show and activity --explain are
now bots show; channel setup is now setup channel. The old names keep working.
exit 2
$ rg -o '"bashAllowlist": \[[^]]*\]' .skilled/skills/system-skilled-bots/mode-registry.json
"bashAllowlist": []
"bashAllowlist": ["node .skilled/bin/bots.cjs"]
"bashAllowlist": ["node .skilled/bin/bots.cjs"]
"bashAllowlist": ["node .skilled/bin/bots.cjs list", "node .skilled/bin/bots.cjs show", "node .skilled/bin/bots.cjs status", "node .skilled/bin/bots.cjs inbox", "node .skilled/bin/bots.cjs activity", "node .skilled/bin/bots.cjs routines"]
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The usage output is printed whole, ending in exit 2, though --json was passed; the allowlist is the fourth line.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Print one `{ ok: false, refusal: 'usage', detail }` object on stdout for a usage error under `--json`, keeping exit 2; without `--json` the output is unchanged.
- Give an uncaught error its own exit code (proposed 70), add it to the exit code table, and keep 1 for a run failure.
- Answer `bots help <verb>` and `bots <verb> --help` with that verb's lines from `help all`.
- Add `--json` to `run`, `answer`, `enqueue`, `stop` and `schedule preview`, each printing one document.
- Widen the `/bots:status` allowlist to `runs`, `grants list`, `channel list`, `remember --list`, `workflow check` and `help`, and update its docs and mirrors.

### Out of Scope
- Changing any verb's human output - the operator's answer: old verbs keep their own output plus a one-line notice
- New verbs - none is asked for

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$B` | Modify | Usage refusal object, internal-error code, per-verb help, --json on five verbs |
| `$K/mode-registry.json` | Modify | The /bots:status allowlist |
| `.skilled/commands/bots/status.md` and its runtime mirrors | Modify | Names the widened reads |
| `$R/tests/cli-json-error.vitest.ts`, `cli-logic.vitest.ts`, `cli-run.vitest.ts`, `hub-routing.vitest.ts`, `command-assets.vitest.ts` | Modify | Cases for each contract |
| `$C/src/` callers that read a bots exit code | Modify | Only if the exit-code survey finds one |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Under `--json`, a usage error prints exactly one JSON object with `refusal: 'usage'` on stdout and exits 2. |
| REQ-002 | An uncaught error exits with the internal-error code, not 1, and the exit table in help all names it. |
| REQ-003 | Before the exit code changes, every reader of exit 1 in command assets, hooks, the drain job and the crate is listed, and each one still behaves. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `bots help <verb>` and `bots <verb> --help` print that verb's help and exit 0. |
| REQ-005 | `run`, `answer`, `enqueue`, `stop` and `schedule preview` accept `--json` and print one document. |
| REQ-006 | The `/bots:status` allowlist holds the six added reads and the hub routing test passes. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node $B inbox --json --bogus` prints one JSON object and exits 2.
- **SC-002**: `npx vitest run --no-coverage` in `$R` and `cargo test --locked` in `$C` report 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The survey of exit-code readers | A reader that treats any nonzero as a run failure misreports a crash | Survey first (REQ-003); adjust or keep each reader before the code changes. |
| Risk | A verb's human output changes by accident | Med | Snapshot each touched verb's non-JSON output before and after; the binding answer forbids a change. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A usage refusal prints within the same time as today's usage error.

### Security
- **NFR-S01**: A JSON refusal never echoes a secret value passed as an argument.

### Reliability
- **NFR-R01**: Every refusal under --json is valid JSON, checked by parsing it in the tests.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: bots --json with no verb prints a usage object, not the screen.
- Maximum input: A verb with every option wrong reports the first unknown option in one object.
- Failure path: An error thrown while printing JSON exits with the internal-error code and a one-line stderr message.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | About 500 LOC over 10 files |
| Risk | 12/25 | The exit-code change has unknown readers |
| Research | 8/20 | The reader survey |
| **Total** | **34/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Who reads exit code 1 today? Settled by the survey task before any code change, as the research directs.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, ranks 15, 16
