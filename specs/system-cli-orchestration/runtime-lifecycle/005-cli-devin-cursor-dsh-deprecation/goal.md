---
title: "Goal: Remove the cli-devin, cli-cursor and cli-deepseek-harness executors and the .devin, .cursor and .dsh runtimes from Skilled"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "e319f399-68c8-433c-aeb0-bf9c8b2568a4"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Remove the cli-devin, cli-cursor and cli-deepseek-harness executors and the .devin, .cursor and .dsh runtimes from Skilled

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE
<!-- FILL: Write one sentence: what the packet is for, not how. GOOD: Keep only the newest n archives on request. WEAK: Improve the script. -->

**Objective:** Skilled no longer routes to, mirrors, checks or advertises Devin, Cursor or DeepSeek Harness anywhere outside `specs/`, released changelogs and pinned fixtures.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Scope covers the executor modes `cli-devin`, `cli-cursor` and `cli-deepseek-harness` and the hosting runtimes `.devin/`, `.cursor/` and `.dsh/`, with every hook, sync script, reader, doctor check, CI job and document that serves them |
| D2 | Removal is a hard delete with git as the only backup: no archive folder and no deprecation stubs |
| D3 | `specs/` history, released changelog entries and pinned test fixtures stay as written. New changelog entries under `.skilled/changelog/` record the removal |
| D4 | Workers are DeepSeek V4.1 Flash max only, run in parallel on disjoint file sets: OpenScale through cli-pi for its two slots, OpenCode Go through cli-opencode for the rest of the width. No native Claude agents. The orchestrator reruns every worker's verify and reads its diff before recording it |
| D5 | Loop: graph. Cap: at most 3 rounds. No-progress exit: stop when an item reaches its failure cap of 3 and report the open residue as follow-ups |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING
<!-- FILL: List each child phase and its goal path. Name the precedence rule. GOOD: 001 and 002. Decisions here outrank child detail. WEAK: Children are bound. -->

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-executor-runtime-code | `001-executor-runtime-code/goal.md` |
| 002-runtime-hosting-support | `002-runtime-hosting-support/goal.md` |
| 003-packets-folders-and-docs | `003-packets-folders-and-docs/goal.md` |
| 004-regeneration-changelog-and-sweep | `004-regeneration-changelog-and-sweep/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA
<!-- FILL: Write one command-checkable criterion per line. GOOD: `--keep 3` leaves 3 archives in `logs/archive` and exits 0. WEAK: The work is done. -->

- [ ] `node specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/scripts/residue-check.cjs --all` prints `hits=0` and exits 0
- [ ] `.devin/`, `.cursor/`, `.dsh/` and the `cli-devin`, `cli-cursor` and `cli-deepseek-harness` folders under `.skilled/skills/system-cli-orchestration/` do not exist
- [ ] `.skilled/skills/system-cli-orchestration/mode-registry.json` lists exactly 5 modes
- [ ] `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation` prints `stop: done`
- [ ] `validate.sh specs/system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation --recursive --strict` prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG
<!-- FILL: Record each step with its command output. Keep this table current. GOOD: T001 Done. `ls logs/archive | wc -l` printed 3. WEAK: Progress is good. -->

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Packet scaffold | Done | `create.sh --phase --phases 4` created the parent and four children |
| Planning | Done | parent + 4 children validate --recursive --strict 5/5 PASSED; loop.md passes loop.cjs check; 4 decisions in decision-record.md |
| Removal committed and pushed | Done | `5cb83c7f013`, merged with origin/main as `8e007264dca` |
| Loop | Done | `loop.cjs status` printed `stop: done`, 10/10 items verified, p0 0, p1 0, fixed 65, on 2026-12-14 |
| Suite gates | Done | All nine `gate-receipt.cjs check` runs exit 0 on the final tree, new_failures=0 in each |
| Residue | Done | `residue-check.cjs --all` printed `hits=0` |
| Independent review | Done | DeepSeek V4.1 Flash max through cli-pi found 4 stale counts, all fixed. `scratch/review-round-1.md` |
| Closeout | In progress | loop stop done; bots and sk-prompt changelog entries added; acceptance closure and receipts remain |
| closeout | done | 9 fresh receipts new_failures=0, all AC closed, recursive strict PASSED x5, residue --all hits=0 exit 0, pushed 33f9e0f81eb |
| changelog refresh | done | v2.1.4.0 and v4.2.2.0 stale suite lines fixed, Pi default added, validate and shape pass, no new HVR blockers |

### Deviations and findings

| Item | Note |
|------|------|
| `/speckit:plan` step 5 parallel `@context` exploration | Skipped because the operator forbade native Claude agents. The workflow's inline fallback ran instead, using the read-only exploration done during planning |
| Six deep-loop failures from main | Fixed here (Q021). Two fixtures gained the claim headings main's synthesis check requires. The Pi fan-out default moved to `opencode-go/deepseek-v4.1-flash` (Q022) after main removed the llmgateway provider |
| Late baselines | Seven items carry a baseline skip (approved rebind), because the work shipped before the runner took their baseline |
| Follow-ups | The remaining llmgateway references in deep-loop and the cli-pi docs. The `cli-copilot` rule in cli-opencode, which predates this work. The hub README version field that lags SKILL.md |
<!-- /ANCHOR:log -->
