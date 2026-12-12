---
title: "Goal: Phase 7: cli-commands"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "cli commands goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/007-cli-commands"
    last_updated_at: "2026-12-12T19:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and logged the baselines and the final gates"
    next_safe_action: "Settle the AC-002 wording with the coordinator"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-007"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 7: cli-commands

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the CLI's daily surface about ten verbs while every old verb keeps working.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Old verbs stay as aliases with one stderr notice; none is removed in this packet. |
| D2 | Notices never print on stdout, under `--json`, under a scheduled fire, or for job forms. |
| D3 | Bare `bots` opens the screen on a terminal. |
| D4 | `PAYLOAD_CONTRACT` moves to 2 here. |
| D5 | The four /bots:* commands stay and point at the new verbs. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node $B --help | wc -l` prints at most 40.
- [x] The alias and silence vitest cases print 0 failed.
- [x] The canaries and advisor fixtures show no metric below baseline.
- [x] `npx vitest run --no-coverage` and `cargo test --locked --no-fail-fast` report 0 failed.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baselines on `f5f7317da10` | Done | vitest 106 files, 1990 passed; cargo 1354 passed, 0 failed, 1 ignored; advisor regression 88/88, top-1 1.0, P0 24/24; bots canaries 84 of 86, two failing before any edit |
| Short help, aliases, bare `bots`, `setup channel` | Done | `--help` 20 lines; `cli-verb-aliases.vitest.ts` 10 cases passed |
| Contract 2 | Done | `lib/contract.ts` and the crate's `CONTRACT`; a contract-1 manifest refused |
| Routes and routing | Done | /bots:status runs `list` and `show`, /bots:run runs `setup channel`; canaries 88 of 90, advisor 88/88 |
| Final gates | Done | vitest 107 files, 2000 passed, 0 failed (was 106 files, 1990); cargo test 1354 passed, 0 failed, 1 ignored (unchanged count), with pty_smoke and cli_client rerun after the last CLI edit, 38 and 19 passed; fmt and clippy exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| AC-002 open | An old read keeps its own output and prints one notice, rather than printing what `bots list` prints, so the screen's calls and the text views stay as they were; the coordinator settles the wording |
| Advisor fixtures | Not extended: the advisor graph needs a rebuild to know `bots list`; the hub router and the canaries carry it |
| Trigger index | Built and checked in scratch, not committed; CI rebuilds it on push |
| Built in parallel with 005 | The old reads stay silent under `--json`, so the in-tree screen keeps working until 005 moves it |
<!-- /ANCHOR:log -->
