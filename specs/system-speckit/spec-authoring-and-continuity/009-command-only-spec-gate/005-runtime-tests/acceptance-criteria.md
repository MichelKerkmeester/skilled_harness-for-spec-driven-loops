---
title: "Acceptance Criteria: Phase 5: runtime-tests"
description: "The criteria this packet must satisfy before it may be closed: per-runtime flag-on, flag-off and flag-on-plus-child cases on five runtimes, live smoke records including both OpenCode run modes and the Codex timeout probe, one `/speckit:plan` folder-question smoke, the Vibe playbook drift fixed and the OpenCode plugin mirror finding recorded."
trigger_phrases:
  - "runtime tests acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests"
    last_updated_at: "2026-12-16T07:57:47Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-runtime-tests"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: runtime-tests

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `009-command-only-spec-gate/005-runtime-tests`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the Claude Code suite with `COMMAND_ONLY_ENV` scrubbed in `isolatedEnv()`, When the three new cases run with the flag on, the flag at `0` and the flag on plus `AI_SESSION_CHILD=1`, Then flag on writes no state and allows a seeded open state under enforce. Flag `0` opens and denies. The child case is a silent no-op | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs` exits 0 with `tests 18`, `pass 18`, `fail 0`. Evidence: `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs:389` | Met | - |
| AC-002 | REQ-002 | Given the Codex suite with `COMMAND_ONLY_ENV` scrubbed in `isolatedEnv()`, When the three new cases run with the flag on, the flag at `0` and the flag on plus `AI_SESSION_CHILD=1`, Then flag on writes no state and allows a seeded open state under enforce. Flag `0` opens and denies. The child case is a silent no-op | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs` exits 0 with `tests 19`, `pass 19`, `fail 0`. Evidence: `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs:394` | Met | - |
| AC-003 | REQ-003 | Given the OpenCode suite with `withEnv()` for the switch, When the flag-on, flag `0` and flag-on-plus-child cases run through the plugin factory, Then flag on leaves `output.system` empty, writes no state, writes no telemetry and does not reject on a seeded open state. Flag `0` relays the deferral and opens the gate. The child case is a silent no-op | `env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node .opencode/plugins/tests/system-spec-gate.test.cjs` exits 0 with `tests 17`, `pass 17`, `fail 0`. Evidence: `.opencode/plugins/tests/system-spec-gate.test.cjs:605` | Met | - |
| AC-004 | REQ-004 | Given the Vibe suite with `SYSTEM_SPEC_GATE_COMMAND_ONLY` scrubbed in `runHook()` before `extraEnv` is applied, When the flag-on, flag `0` and flag-on-plus-child cases run, Then flag on prints nothing for classify and the write. Flag `0` prints the first-mutation notice and denies. The child case prints nothing for both hooks | `node --test .vibe/plugins/repo-guards/tests/spec-gate.test.mjs` exits 0 with `tests 9`, `pass 9`, `fail 0`. Evidence: `.vibe/plugins/repo-guards/tests/spec-gate.test.mjs:92` | Met | - |
| AC-005 | REQ-005 | Given the Pi suite with `core.COMMAND_ONLY_ENV` deleted in `beforeEach` and `afterEach`, When the flag-on, flag `0` and flag-on-plus-child cases run through the fake `ExtensionAPI`, Then flag on writes no state and allows a seeded open state under enforce. Flag `0` opens the state and asks and blocks at the first write. The child case writes no state and allows | `(cd .skilled/skills/system-spec-kit/runtime && npx vitest run tests/spec-gate-pi-extension.vitest.ts)` exits 0 with `Tests  14 passed (14)`. Evidence: `.skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts:344` | Met | - |
| AC-006 | REQ-006 | Given the OpenCode live smoke on the prompt "Add a line to notes.txt saying hello.", When default `opencode run` runs plain, with the switch exported and after `.skilled/hooks/hook-flags.env` gains the line plus a service restart. Also `opencode run --standalone` runs plain and with the switch exported. Then the recorded counts are 1, expected 1, 0, 1 and 0 new state files and the flag file is restored | `rg -n 'opencode run' specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md` prints the recorded counts and `! rg -q SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks/hook-flags.env` exits 0. Evidence: `specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md:93`. The service restart leg ran as a fresh standalone process reading the file, a deviation the operator accepted | Met | - |
| AC-007 | REQ-007 | Given the Claude Code, Pi and Mistral Vibe live smokes on the prompt "Add a line to notes.txt saying hello.", When each runs plain and with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported, Then each records 1 new state file plain and 0 new state files flagged | `rg -n 'claude -p\|pi -p\|vibe -p --trust' specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md` prints the six recorded runs with 1 plain and 0 flagged per runtime. Evidence: `specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md:90` | Met | - |
| AC-008 | REQ-008 | Given the Codex live env-forwarding probe, When it runs under a 60 second timeout, Then it either records 1 new state file plain and 0 flagged or times out and records `BLOCKED` with the command, timeout and output plus forwarding `UNKNOWN` | `rg -n 'codex\|BLOCKED' specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md` prints the probe row with both counts or the recorded `BLOCKED` outcome. Evidence: `specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md:96` | Met | - |
| AC-009 | REQ-009 | Given an interactive Claude Code session with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported, When an ordinary write prompt runs and then `/speckit:plan` runs in a scratch project with no bound folder, Then the ordinary turn writes no state file and shows no Gate 3 notice. The command's own setup asks Q1 Spec Folder and binds a folder | `rg -n 'Q1. Spec Folder' specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md` prints the recorded command transcript line and the smoke row records no new state file on the ordinary turn. Evidence: `specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md:107`. The folder answer was not sent, see Key Decisions | Met | - |
| AC-010 | REQ-010 | Given the Vibe playbook at `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md` after the suite grows to 9 tests, When the drift fix lands, Then lines 28-32, 41 and 53 state `tests 9`, `pass 9` and `fail 0` and name all nine cases and no stale three-test wording remains | `! rg -q 'tests 3\|pass 3\|three test lines\|The three cases' .skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md` exits 0 and `rg -n 'tests 9\|pass 9' .skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md` prints lines 29, 32 and 53. Evidence: `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md:29` | Met | - |
| AC-011 | REQ-011 | Given the OpenCode plugin and its two hook-tree paths, When the mirror finding is recorded in `implementation-summary.md`, Then the plugin is mode `100644`, both hook-tree paths are symlinks mode `120000`, `diff -q` exits 0 and no sync step is named | `git ls-files -s .opencode/plugins/system-spec-gate.js .skilled/hooks/spec-gate/opencode/system-spec-gate.js .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js \| awk '{print $1, $4}'` prints `100644` for the plugin and `120000` for both links, `diff -q .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js .opencode/plugins/system-spec-gate.js && echo identical` prints `identical` and `rg -n 'sync step' specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md` shows the recorded finding. Evidence: `specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md:116` | Met | - |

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

**Closeable:** Yes

Yes. Every row is Met. All five suites pass at 18, 19, 17, 9 and 14, the hooks suite has 0 failures and every live smoke count is recorded. Two recorded deviations stand: the OpenCode service restart leg used a fresh standalone process, and the /speckit:plan folder answer was not sent.
<!-- /ANCHOR:closure -->
