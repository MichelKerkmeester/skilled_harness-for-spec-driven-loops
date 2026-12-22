---
title: "Decision Record: Cloud hosting build for system-skilled-bots"
description: "The operator's binding answers for the cloud hosting build and the planning decisions that shaped its fifteen phases, recorded on 2026-12-12."
trigger_phrases:
  - "cloud hosting build operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the binding operator answers and the planning decisions"
    next_safe_action: "Run the loop from build-001, build-002, build-003 and build-006"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-parent"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Cloud hosting build for system-skilled-bots

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

D001 to D007 are the operator's binding answers, which reached this packet through the coordinator's planning brief on 2026-12-12. D008 to D013 are planning decisions made while turning the research into phases; each names why, so the coordinator can overturn one with a reason.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| D001 | The hosting target is one always-on Linux VM. | The operator's answer; it matches the research's rank 1 and its recommendation over the Mac. | The research's Mac-at-console fallback as an equal option; the fallback stays documented only | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/004-linux-host-move/spec.md |
| D002 | "Claude duet" means the hosted model is Claude Code cloud sessions plus scheduled tasks. | The operator's answer to the research's open question 1. | The reading of Claude Duet as the phone-first personal agent | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/001-vendor-sandbox-spike/spec.md, specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/008-vendor-sandbox-delegate/spec.md |
| D003 | GPT models run only on the GPT provider, never DevPass. | The operator's answer. | None | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/008-vendor-sandbox-delegate/spec.md, specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway/spec.md |
| D004 | No bypass or skip-permission mode for any executor. | The operator's answer; every code child carries a diff check for it (CHK-013). | None | Every child's tasks.md |
| D005 | Never photograph a real screen. | The operator's answer. No phase here takes a picture; it binds any doc picture a phase adds. | None | This record |
| D006 | The bots terminal screen is dark only, with no light theme. | The operator's answer. No phase here draws on the screen; it binds any screen change a phase adds. | None | This record |
| D007 | Old CLI verbs keep their own output plus a one-line notice. | The operator's answer. Phases 005, 006 and 014 add verbs (`host`, `git-credential`, `bridge`) and rename none, so no notice is needed yet. | None | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/005-host-deploy-routine/spec.md |
| D008 | One child per research wave, split where a wave mixes areas or exceeds about a day: rank 2 becomes tokens (006) and push-and-PR (007), rank 7 the spike (001) and delegation (008), rank 8 the gateway (010) and egress (011), rank 11 the shared lease (013) and the bridge (014). Wave order is kept, and each child's `after` edges follow the research's "Depends on" column. | The planning brief asks for one child per wave with day-sized splits. | None | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/loop.md |
| D009 | Cost capture (rank 6) is planned in wave 1, before the host move. | The research's wave 1 adds rank 6 "if any bot uses Vibe or an API key", and its rank 6 row says that moment is day one for Vibe on Linux. | The research's default placement of rank 6 in wave 2 | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/003-run-cost-capture/spec.md |
| D010 | Each child's level comes from `recommend-level.sh`: 001 is Level 1, 010, 013 and 015 are Level 3, the rest Level 2. The Level 1 child carries its criteria in spec.md success criteria, with no acceptance-criteria.md. | The spec authoring card forbids raising a level by hand. | None | Each child's spec.md metadata |
| D011 | Ranks 10, 11 and 12 (wave 4) are planned and built in full but ship switched off; the operator's named trigger (OA8, OA9) turns each on. | The brief asks for every rank to be planned. The research says each wave 4 stage "starts only on its named trigger". Building it switched off keeps both: the trigger now governs turning a stage on, not building it. This is a deviation from the research's wording, recorded so the coordinator can cut 012 to 015 from the loop instead. | The research's "starts only on its named trigger" for building | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/012-team-roles/spec.md, specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/013-shared-state-lease/spec.md, specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/014-executor-bridge/spec.md, specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/015-own-run-sandboxes/spec.md |
| D012 | Every live check (a VM soak, a real GitHub App, a vendor account, a real token, any spend) is an operator action, not a loop item; every child builds and tests against stubs and fakes on the laptop. | The brief rules operator-only actions out of the loop. | None | spec.md, Operator Actions |
| D013 | The loop is a graph with at most 3 rounds. Each child gets build, review and merge items; build and review write only the child's own worktree `*-r022-NNN`, the coordinator merges, and a final test-all item checks the whole result. | The brief's loop shape. | None | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/goal.md, specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/loop.md |
| D014 | The always-on Linux VM is an OVHcloud VPS, and the first live tests of the cloud capabilities run there. The plan and size are chosen with the coordinator once 004 and 005 are built, against OVHcloud's prices at that time. | The operator's answer on 2026-12-13. Nothing built here depends on the provider: every child still tests against stubs and fakes (D012). | The research's example host, a Hetzner CPX22 at about EUR 16.99 a month | spec.md, Operator Actions OA1 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:oa6-live-record -->
## Live Spike Record (OA6)

**Claude leg, run on 2026-12-21 with Claude Code 2.1.354: not passed.** `delegate.enabled` stays off for `claude-cloud`.

The harness ran once with `--live` from the primary checkout. The CLI refused, because the harness gives it no terminal, and no session was created:

```text
{"vendor":"claude","id":null,"url":null,"state":"started-unknown","finished":false,"sent":true,"fake":false,"live":true,"raw":"","reason":"claude --cloud exited 1: Error: --cloud requires an interactive terminal."}
exit=5
```

The same command under a pseudo-terminal started one session, printed plain text and exited 0:

```text
Created cloud session: Acknowledge request
View: https://claude.ai/code/session_01RCAMP8GheMAXE9LW8QuNro?from=cli&m=0
Resume with: claude --teleport session_01RCAMP8GheMAXE9LW8QuNro
```

What that settles for phase 008:

- `--cloud=<task>` is accepted, so binding the task text to its flag is right.
- A headless caller cannot use this start. `runtime/lib/delegate.ts` spawns the CLI the same way the harness does, so a delegated Claude run would end `started-unknown` every time.
- `--output-format json` changed nothing. There is no JSON line and no `Session ID:` line, so both parsers would find the URL and no id even with a terminal. The id is in the URL and in the `--teleport` line.
- A start that needs no terminal is still open. The routine leg, a scheduled task's `/fire` endpoint, is the candidate and has not been run live.

**Codex leg: not run.** The installed codex 0.177.4 has no `codex cloud`, and `codex exec --cloud` was not part of this run.
<!-- /ANCHOR:oa6-live-record -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Decision Wording As Received

The coordinator passed these answers in its planning brief. The wording below is the brief's, not a verbatim operator transcript, so it carries no source marker.

### D001

```text
hosting target is one always-on Linux VM
```

### D002

```text
"Claude duet" means the hosted model is Claude Code cloud sessions plus scheduled tasks
```

### D003

```text
GPT models only on the GPT provider, never DevPass
```

### D004

```text
no bypass or skip-permission modes for any executor
```

### D005

```text
never photograph a real screen
```

### D006

```text
the bots terminal screen is dark only (no light theme)
```

### D007

```text
old CLI verbs keep their own output plus a one-line notice
```
### D014

This entry is the operator's own wording, from two messages on 2026-12-13.

```text
i will want to test skilled bots cloud capabilities with ovhcloud vps, by the time thsts relevant help me
Choose correct vos server setup and subscription from
Ovh

And record that for skilled bots cloud capabilities we will trat with ovhcloud as i mentioned earlier
Test
```
<!-- /ANCHOR:operator-answers-verbatim -->
