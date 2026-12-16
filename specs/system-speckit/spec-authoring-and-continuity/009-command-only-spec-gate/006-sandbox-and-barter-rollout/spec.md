---
title: "Feature Specification: Phase 6: sandbox-and-barter-rollout"
description: "Phases 001 to 005 changed the spec-gate core, docs, wording and tests, but the rollout is missing. This phase keeps the switch off in the Skilled source, documents how a sandbox turns it on per runtime, turns it on in the Barter coder through its overlay-owned switch file and re-bases the overlay sources that shadow upstream files this packet edited."
trigger_phrases:
  - "sandbox and barter rollout"
  - "phase 6 sandbox and barter rollout"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: sandbox-and-barter-rollout

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 6 |
| **Predecessor** | 005-runtime-tests |
| **Successor** | None |
| **Handoff Criteria** | `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/hook-flags.env.example` prints only the commented line 50, `git grep -nE '^[[:space:]]*(export[[:space:]]+)?SYSTEM_SPEC_GATE_COMMAND_ONLY=' -- . ':!specs'` exits 1, `.skilled/hooks/README.md` carries the per-runtime sandbox guidance, the Barter overlay switch file and its applied copy carry `SYSTEM_SPEC_GATE_COMMAND_ONLY=1`, the 8 shadowed file overlay sources are re-based with matching `pinnedSha256` values and `(cd barter/ai-speckit && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the Command-only spec gate flag specification.

**Scope Boundary**: This phase changes no runtime code. It adds per-runtime sandbox guidance to `.skilled/hooks/README.md` Configuration, keeps the Skilled source default off, turns the switch on in Barter's overlay-owned `overlays/framework/hooks/hook-flags.env`, re-bases the 8 file overlay sources that shadow phase 002 to 004 edits, drops the now redundant `agents-md-manifest-no-cursor-copies` entry and its source, and updates the 8 remaining `pinnedSha256` values. Core policy, resolver code, command wording and runtime tests belong to phases 001 to 005.

**Dependencies**:
- Phase 001 exports `COMMAND_ONLY_ENV = 'SYSTEM_SPEC_GATE_COMMAND_ONLY'` at `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:92`.
- Phase 002 lines are in place: `.skilled/hooks/README.md:215`, `.skilled/hooks/hook-flags.env.example:50` and `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:256`.
- Phase 003 regenerated `.skilled/commands/doctor/assets/agents-md-manifest.json`, whose `runtime_copies` lists 3 paths (`CLAUDE.md`, `.codex/AGENTS.md` and `~/.claude/CLAUDE.md`).
- Phase 004 reworded `.skilled/commands/deep/research.md`, `.skilled/commands/deep/review.md`, `.skilled/commands/deep/assets/deep-research-presentation.txt` and `.skilled/commands/deep/assets/deep-review-presentation.txt`.
- The shared resolver caches the parsed `hook-flags.env` once per process at `.skilled/hooks/shared/hook-flags.cjs:204-209`, and `isFlagOn()` at `:311` lets a present environment key decide over the file.
- Barter's `.skilled-overlays.json` names `{ "overlayDir": "overlays" }`. Its `overlays/overlay-manifest.json` pins upstream commit `4b271f747ef792d1b1a5b8b01524ea2dca0c6fd3` with checkout `../..`, holds 290 overlays and feeds `.skilled/commands/doctor/overlay.md` and the vendored `overlay-engine.cjs`.
- The local `opencode` binary is v2.5.1, whose `service --help` lists `start`, `restart`, `status` and `stop`, while the repository's OpenCode docs contain no `opencode service` or `opencode reload` mention.

**Deliverables**:
- A recorded source-off confirmation with no tracked assignment and the gitignored `.skilled/hooks/hook-flags.env` unchanged.
- Per-runtime sandbox enablement and restart guidance in `.skilled/hooks/README.md` Configuration, naming `opencode service restart` for the OpenCode background service and keeping the single `ENV-REFERENCE.md:256` row.
- The active `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` line in Barter's overlay `hook-flags.env`, applied to the vendored copy.
- The 8 shadowing file overlay sources re-based from the new upstream files with Barter's local content kept, the redundant manifest json-entry dropped with its source, and the 8 `pinnedSha256` values updated with the pin advance.
- The operator's `/doctor:overlay apply` or `/doctor:overlay repin` run with the status verify step printing `RESULT: PASSED`, followed by a nested repo commit on `barter/ai-speckit` `main` with push left as an operator decision.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The switch is built, documented and tested after phases 001 to 005, but nothing rolls it out. The Skilled source gives no per-runtime guidance for turning it on in a sandbox, and an operator who exports the variable for default `opencode run` is ignored because that run attaches to the long-lived background service, whose process fixes both its environment and its cached file read (`.skilled/hooks/shared/hook-flags.cjs:204-209`). Barter's coder never sets the switch at all, and its overlay copies still shadow the older upstream text: its overlay `AGENTS.md` carries the old `ASKED FIRST` Gate 3 heading at line 73 while upstream `AGENTS.md` carries `THE HOOK ASKS` at line 73, and no file under `barter/ai-speckit/overlays/framework` or `overlays/root` names `SYSTEM_SPEC_GATE_COMMAND_ONLY`.

### Purpose
Leave the Skilled source default off, document how each runtime turns the switch on in a sandbox, enable it in the Barter coder through `overlays/framework/hooks/hook-flags.env`, and re-base each overlay source that shadows a phase 002 to 004 edit onto the new upstream file with matching pinned hashes so `/doctor:overlay status` prints `RESULT: PASSED`.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/hook-flags.env.example
50:# SYSTEM_SPEC_GATE_COMMAND_ONLY=1         # command-only mode: ordinary turns never ask the Gate-3 question, each spec-kit command asks in its setup (never turns enforcement off)
$ git grep -nE '^[[:space:]]*(export[[:space:]]+)?SYSTEM_SPEC_GATE_COMMAND_ONLY=' -- . ':!specs'
(no output, exit 1)
$ opencode --version
opencode v2.5.1
$ opencode service --help
DESCRIPTION
  Manage the background server

USAGE
  opencode service <subcommand> [flags]

SUBCOMMANDS
  start      Start the background server
  restart    Restart the background server
  status     Show background server status
  stop       Stop the background server
  get        Get service configuration
  set        Set service configuration
  unset      Unset service configuration
$ rg -n 'opencode service|opencode reload' .skilled --glob '*.md'
(no output, exit 1)
$ jq -r '.overlays[] | (.destination // "") as $d | select($d | test("^(AGENTS\\.md|\\.skilled/hooks/(README\\.md|hook-flags\\.env(\\.example)?)|\\.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE\\.md|\\.skilled/commands/doctor/assets/agents-md-manifest\\.json|\\.skilled/commands/deep/(research\\.md|review\\.md|assets/deep-(research|review)-presentation\\.txt))$")) | [$d, .id, .scope, (if .pinnedSha256 then .pinnedSha256[0:12] else "none" end)] | @tsv' barter/ai-speckit/overlays/overlay-manifest.json
.skilled/hooks/hook-flags.env	hooks-hook-flags-env	file	none
AGENTS.md	upstream-agents-framework	file	98f8aa108160
.skilled/commands/doctor/assets/agents-md-manifest.json	agents-md-manifest-no-cursor-copies	json-entry	9d4154bca90c
.skilled/commands/deep/research.md	adopted-skilled-commands-deep-research-md	file	ca19cddd2394
.skilled/commands/deep/review.md	adopted-skilled-commands-deep-review-md	file	c96b70deb5e9
.skilled/commands/deep/assets/deep-research-presentation.txt	adopted-skilled-commands-deep-assets-deep-research-presentation-txt	file	55be87b055b9
.skilled/commands/deep/assets/deep-review-presentation.txt	adopted-skilled-commands-deep-assets-deep-review-presentation-txt	file	269aafe83d3f
.skilled/hooks/README.md	adopted-skilled-hooks-readme-md	file	28e1c8e99e6c
.skilled/hooks/hook-flags.env.example	adopted-skilled-hooks-hook-flags-env-example	file	63b8c4b6d8d9
.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md	adopted-skilled-skills-system-spec-kit-runtime-env-reference-md	file	80096e8a80db
$ jq '[.overlays[] | select((.destination // "") | test("speckit"))] | length' barter/ai-speckit/overlays/overlay-manifest.json
0
$ jq '.runtime_copies | map(.path)' .skilled/commands/doctor/assets/agents-md-manifest.json
[
  "CLAUDE.md",
  ".codex/AGENTS.md",
  "~/.claude/CLAUDE.md"
]
$ jq '.runtime_copies | map(.path)' barter/ai-speckit/.skilled/commands/doctor/assets/agents-md-manifest.json
[
  "CLAUDE.md",
  ".codex/AGENTS.md",
  ".cursorrules",
  "~/.claude/CLAUDE.md"
]
$ node barter/ai-speckit/.skilled/commands/doctor/scripts/overlay-engine.cjs status --root barter/ai-speckit | rg '^(in-sync|checked|RESULT)'
in-sync=928 overlay-edited=0 live-edited=0 both-changed=0 upstream-moved=0 cannot-apply=0
checked=460 ok=460 miss=0
RESULT: PASSED
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Confirm the Skilled source ships the switch off. `.skilled/hooks/hook-flags.env.example:50` stays the one commented line from phase 002, no tracked file assigns `SYSTEM_SPEC_GATE_COMMAND_ONLY` an enabled value and the gitignored `.skilled/hooks/hook-flags.env` (`.gitignore:391`) stays unchanged with no command-only line.
- Document the per-runtime sandbox enablement in `.skilled/hooks/README.md` Configuration, in a new short paragraph after the phase 002 paragraph at line 215. Export `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` in the launching shell for Claude Code, Codex, Pi, Mistral Vibe and `opencode run --standalone`. For the OpenCode background service (which default `opencode run` and the TUI attach to) and an interactive Pi session, set the line in `hook-flags.env` or export it before starting the runtime and restart it after any change because the resolver caches the file once per process. Restart the OpenCode background service with `opencode service restart` and check it with `opencode service status`, and state that default `opencode run` attaches to that service so a caller's export does not reach it.
- Keep `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:256` as the single Spec Gate row for the switch, unchanged from phase 002, so the new guidance names no second row and duplicates nothing.
- Add a short comment and the active line `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` to Barter's overlay-owned switch file `barter/ai-speckit/overlays/framework/hooks/hook-flags.env`, entry `hooks-hook-flags-env`, which has no `pinnedSha256`. Existing lines 11 to 14 stay.
- Re-base the 8 `file` overlay sources that shadow files phases 002 to 004 edit from the new upstream files while keeping Barter's repo-local content: `overlays/root/AGENTS.md`, `overlays/framework/hooks/README.md`, `overlays/framework/hooks/hook-flags.env.example`, `overlays/framework/skills/system-spec-kit/runtime/ENV-REFERENCE.md`, `overlays/framework/commands/deep/research.md`, `overlays/framework/commands/deep/review.md`, `overlays/framework/commands/deep/assets/deep-research-presentation.txt` and `overlays/framework/commands/deep/assets/deep-review-presentation.txt`.
- Drop the `json-entry` entry `agents-md-manifest-no-cursor-copies` and its source `overlays/framework/commands/doctor/assets/agents-md-manifest.json`. The new upstream manifest lists 3 `runtime_copies` paths and lacks both `.cursor/rules/skill-routing.md` and `.cursor/rules/repo-local.md`, so the removeItems entry now equals upstream. Record that zero `speckit` destinations exist in the manifest and that `deep/loop.md`, `deep-loop-presentation.txt`, the compiled deep contracts, the legacy deep bodies, `hook-flags.test.cjs` and the spec-gate core and test files are not overlaid.
- Update the 8 remaining `pinnedSha256` values in `barter/ai-speckit/overlays/overlay-manifest.json` to the sha256 of the new upstream files at `pin.commit`, keep `hooks-hook-flags-env` without a hash, and ship the hash update with the pin advance because `status` compares `pinnedSha256` against upstream at `pin.commit` (`overlay-engine.cjs:6696-6708`, stale fails status at `:5798-5799`).
- Write the Barter changes only through the overlay engine route `/doctor:overlay apply` (or the pin-moving write route `/doctor:overlay repin --upstream <dir> --to <commit>`), which is INTERACTIVE only and writes only after the operator's yes (`.skilled/commands/doctor/overlay.md:33` and `:102-105`), and verify with the post-write `overlay-engine.cjs status` re-read (`overlay.md:111`) printing `RESULT: PASSED`.
- Commit the Barter changes in the nested `barter/ai-speckit` repository on `main` as the operator, staging only the phase 006 hunks, leaving own push as an operator decision.

### Out of Scope
- Runtime code changes to the resolver, spec-gate core, adapters or command assets. Phases 001 to 005 own those and this phase only confirms and configures rollout.
- Changing `SYSTEM_SPEC_GATE_ENFORCE`. It stays process-environment-only, and command-only mode never changes how it is read, though with the switch on the hook allows every write.
- Command detection in the hook. Pure suppression ships first.
- A committed defaults file or any Skilled-wide ON default. The source stays off.
- Adding a second `SYSTEM_SPEC_GATE_COMMAND_ONLY` row or prose block to `ENV-REFERENCE.md`. The phase 002 row at line 256 is the single row.
- Hermes. The runtime was removed in commit `0eb2881ff65` and is out of scope entirely.
- Pushing `barter/ai-speckit` to `origin`. That push is an operator decision.
- Re-basing overlay sources that shadow no phase 002 to 004 edit, such as `overlays/framework/commands/deep/assets/deep-research.yaml` and `deep-review.yaml`. `hook-flags.env.example` is shadowed and is re-based for its inherited commented line.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/README.md` | Modify | Add the per-runtime sandbox enablement and OpenCode service restart guidance under Configuration after line 215 |
| `barter/ai-speckit/overlays/framework/hooks/hook-flags.env` | Modify | Add a short comment and the active `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` line |
| `barter/ai-speckit/overlays/root/AGENTS.md` | Modify | Re-base from the new upstream `AGENTS.md` keeping the two Barter sections inside the repo-local block |
| `barter/ai-speckit/overlays/framework/hooks/README.md` | Modify | Re-base from the new upstream hooks README keeping Barter's trimmed coverage columns and rows |
| `barter/ai-speckit/overlays/framework/hooks/hook-flags.env.example` | Modify | Re-base from the new upstream example keeping Barter's dropped switches |
| `barter/ai-speckit/overlays/framework/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | Modify | Re-base from the new upstream reference keeping Barter's dropped rows and recounting the total |
| `barter/ai-speckit/overlays/framework/commands/deep/research.md` | Modify | Re-base from the new upstream file keeping Barter's unsupported-executor trims |
| `barter/ai-speckit/overlays/framework/commands/deep/review.md` | Modify | Re-base from the new upstream file keeping Barter's unsupported-executor trims |
| `barter/ai-speckit/overlays/framework/commands/deep/assets/deep-research-presentation.txt` | Modify | Re-base from the new upstream file keeping Barter's unsupported-executor trims |
| `barter/ai-speckit/overlays/framework/commands/deep/assets/deep-review-presentation.txt` | Modify | Re-base from the new upstream file keeping Barter's unsupported-executor trims |
| `barter/ai-speckit/overlays/framework/commands/doctor/assets/agents-md-manifest.json` | Delete | Drop the unused json-entry source with its redundant manifest entry |
| `barter/ai-speckit/overlays/overlay-manifest.json` | Modify | Remove `agents-md-manifest-no-cursor-copies` and update `pinnedSha256` on the 8 remaining file entries |

`barter/ai-speckit/AGENTS.md`, `barter/ai-speckit/.skilled/**` and `barter/ai-speckit/overlays/sync-state.json` are written by the overlay engine when `/doctor:overlay apply` or `/doctor:overlay repin` runs and are never hand-edited.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The Skilled source stays off. `.skilled/hooks/hook-flags.env.example:50` keeps the single commented `# SYSTEM_SPEC_GATE_COMMAND_ONLY=1` line from phase 002, no tracked file assigns `SYSTEM_SPEC_GATE_COMMAND_ONLY` an enabled value and the gitignored `.skilled/hooks/hook-flags.env` (`.gitignore:391`) stays unchanged with no command-only line. |
| REQ-002 | `.skilled/hooks/README.md` Configuration, in a new short paragraph after the phase 002 paragraph at line 215, tells an operator how to turn command-only mode on in a sandbox per runtime. Export `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` in the launching shell for Claude Code, Codex, Pi, Mistral Vibe and `opencode run --standalone`. For the OpenCode background service (which default `opencode run` and the TUI attach to) and an interactive Pi session, set the line in `hook-flags.env` or export it before starting the runtime and restart it after any change because the resolver caches the file once per process. Restart the OpenCode background service with `opencode service restart` and check it with `opencode service status`, and state that default `opencode run` attaches to that service so a caller's export does not reach it. |
| REQ-003 | `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` keeps its single Spec Gate row for `SYSTEM_SPEC_GATE_COMMAND_ONLY` at line 256 unchanged from phase 002, with no second row or extra prose paragraph added. |
| REQ-004 | Barter turns command-only mode on through its overlay-owned switch file. `barter/ai-speckit/overlays/framework/hooks/hook-flags.env` (entry `hooks-hook-flags-env`, which has no `pinnedSha256`) gains a short comment and the active line `SYSTEM_SPEC_GATE_COMMAND_ONLY=1`, existing lines 11 to 14 stay, and the applied `barter/ai-speckit/.skilled/hooks/hook-flags.env` matches it after apply. |
| REQ-005 | Each of the 8 shadowing `file` entries whose upstream file phases 002 to 004 edit is re-based from the new upstream file while Barter's repo-local content stays: `upstream-agents-framework`, `adopted-skilled-hooks-readme-md`, `adopted-skilled-hooks-hook-flags-env-example`, `adopted-skilled-skills-system-spec-kit-runtime-env-reference-md`, `adopted-skilled-commands-deep-research-md`, `adopted-skilled-commands-deep-review-md`, `adopted-skilled-commands-deep-assets-deep-research-presentation-txt` and `adopted-skilled-commands-deep-assets-deep-review-presentation-txt`. The `json-entry` entry `agents-md-manifest-no-cursor-copies` is removed with its source `barter/ai-speckit/overlays/framework/commands/doctor/assets/agents-md-manifest.json` because the new upstream manifest lists 3 runtime copies (`CLAUDE.md`, `.codex/AGENTS.md` and `~/.claude/CLAUDE.md`) and neither `.cursor/rules/skill-routing.md` nor `.cursor/rules/repo-local.md`, so the entry equals upstream. The manifest has zero `speckit` destinations, and `deep/loop.md`, `deep-loop-presentation.txt`, the compiled deep contracts, the legacy deep bodies, `hook-flags.test.cjs` and the spec-gate core and test files are not overlaid. |
| REQ-006 | The 8 remaining file entries in `barter/ai-speckit/overlays/overlay-manifest.json` have `pinnedSha256` equal to the sha256 of the new upstream file at `pin.commit`, and `hooks-hook-flags-env` keeps no `pinnedSha256`. Because `status` compares `pinnedSha256` against upstream at `pin.commit` (`overlay-engine.cjs:6696-6708`, stale fails status at `:5798-5799`), the hash update ships with the pin advance, or a pre-pin update records that `status` prints `STALE root-file AGENTS.md` and `RESULT: FAILED` until `/doctor:overlay repin --upstream <dir> --to <commit>` moves the pin. |
| REQ-007 | The Barter overlay changes are written only through the overlay engine. `/doctor:overlay apply` is the exact writing target when the pin already carries the new upstream files, and `/doctor:overlay repin --upstream <dir> --to <commit>` is the writing target when the pin advances. `/doctor:overlay` is always INTERACTIVE with no `:auto` or `:confirm` suffix (`overlay.md:33`). Its plan is the engine status report, it asks once and any answer other than yes cancels (`overlay.md:102-105`), and its verify step is the post-write `overlay-engine.cjs status` re-read (`overlay.md:111`) that prints `RESULT: PASSED` with exit 0. |
| REQ-008 | All Barter commits happen in the nested `barter/ai-speckit` repository on `main` (remote `origin` at `https://github.com/Barter-BV/ai-speckit.git`). The operator stages only the phase 006 hunks, leaves the pre-existing uncommitted changes (`.skilled/hooks/hook-flags.env`, `overlays/framework/hooks/hook-flags.env`, `overlays/overlay-manifest.json`, `overlays/sync-state.json`, `CONTRIBUTING.md`, `README.md`, `overlays/README.md` and `overlays/framework/hooks/README.markdown`) and the untracked `.worktrees/` and review archive untouched, and pushing is an operator decision never performed by the agent. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-009 | The OpenCode restart guidance names `opencode service restart` and `opencode service status`, records that the local binary is `opencode v2.5.1` whose `service --help` lists `start`, `restart`, `status` and `stop`, records that repository docs contain no `opencode service` or `opencode reload` mention (`.skilled/skills/system-cli-orchestration/cli-opencode/references/cli-reference.md:73-90` maps 2.3.2 subcommands without them and `install-and-versions.md:234` leaves service start unknown), and marks whether a restart inherits the caller's exported environment UNVERIFIED, so the background service relies on the `hook-flags.env` line. |
| REQ-010 | Each re-based overlay source preserves Barter's local content. `root/AGENTS.md` keeps the `### Barter repositories` and `### Barter rules` sections (lines 290 and 310) inside the `skilled:repo-local` block. `framework/hooks/README.md` keeps its Barter-trimmed coverage columns and rows with no DSH or Devin content. `framework/hooks/hook-flags.env.example` keeps its dropped switches (`SYSTEM_BOTS_ENQUEUE_DISABLED`, `JEV_FEATURE_INJECTION_SCREEN` and `SYSTEM_INJECTION_SCREEN_DISABLED` absent). `framework/skills/system-spec-kit/runtime/ENV-REFERENCE.md` keeps its dropped rows and recounts its total by the file's stated method. The four deep sources keep their unsupported-executor trims and their `refused because this repository ships no such runtime` sentence in both deep presentations. |
| REQ-011 | The baseline and final evidence is recorded in `implementation-summary.md`: baseline overlay status `in-sync=928`, `checked=460`, `ok=460`, `miss=0` and `RESULT: PASSED` at pin `4b271f747ef792d1b1a5b8b01524ea2dca0c6fd3`, the pre-change absence of `COMMAND_ONLY` in the overlay folder, the 8 hash comparisons and the post-apply `RESULT: PASSED` with the operator's `/doctor:overlay` answer recorded. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/hook-flags.env.example` prints only the commented line 50 and `git grep -nE '^[[:space:]]*(export[[:space:]]+)?SYSTEM_SPEC_GATE_COMMAND_ONLY=' -- . ':!specs'` exits 1 with no output.
- **SC-002**: `.skilled/hooks/README.md` names Claude Code, Codex, Pi, Mistral Vibe, `opencode run --standalone`, the OpenCode background service, an interactive Pi session and `opencode service restart`, and `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints 1.
- **SC-003**: `barter/ai-speckit/overlays/framework/hooks/hook-flags.env` and `barter/ai-speckit/.skilled/hooks/hook-flags.env` both carry the active line `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` and `(cd barter/ai-speckit && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `RESULT: PASSED` with exit 0.
- **SC-004**: All 8 remaining `pinnedSha256` values equal the sha256 of the new upstream files at `pin.commit`, `jq '[.overlays[] | select(.id=="agents-md-manifest-no-cursor-copies")] | length' barter/ai-speckit/overlays/overlay-manifest.json` prints 0 and the `speckit` destination count prints 0.
- **SC-005**: The nested `barter/ai-speckit` repo holds one operator-made commit on `main` for the phase 006 hunks, leaves the pre-existing dirty files and untracked folders as they were, and records no push.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Barter's `pin.commit` is `4b271f747ef792d1b1a5b8b01524ea2dca0c6fd3` and `pinnedSha256` names upstream bytes at that pin (`.skilled/commands/doctor/scripts/overlay-engine.cjs:6696-6708`) | High | Ship the 8 hash updates with the pin advance through `/doctor:overlay repin --upstream <dir> --to <commit>` and require `RESULT: PASSED` after. A hash newer than `pin.commit` prints `STALE root-file AGENTS.md` and fails status until the pin moves |
| Risk | `/doctor:overlay apply` and `/doctor:overlay repin` are INTERACTIVE only and write nothing without the operator's yes (`.skilled/commands/doctor/overlay.md:33` and `:102-105`) | High | Show the engine status plan first, wait for the operator's answer, and show the post-write status re-read as the verify step |
| Risk | The OpenCode background service and an interactive Pi session cache `hook-flags.env` once per process (`hook-flags.cjs:204-209`) and a default `opencode run` attaches to the service | Med | State the restart rule and `opencode service restart` in the README guidance, and route the background service through the `hook-flags.env` line. Mark restart environment inheritance UNVERIFIED |
| Risk | Codex environment forwarding is unprobed because its binary hung at launch | Med | Keep Codex in the export list as the task states, mark forwarding UNKNOWN until phase 005's probe records a result, and keep the file route available for a long-lived session |
| Risk | The nested Barter repo already carries uncommitted changes in 8 files including `overlays/framework/hooks/hook-flags.env`, `.skilled/hooks/hook-flags.env`, `overlays/overlay-manifest.json` and `overlays/sync-state.json` | Med | Record `git -C barter/ai-speckit status --short` before edits, have the operator stage only phase 006 hunks when committing in the nested repo, leave `.worktrees/` and the untracked review archive alone and make no push |
| Risk | Editing an overlay destination by hand is refused by the edit guard and overwritten by the next apply | Med | Edit only files under `barter/ai-speckit/overlays/**`, let the engine write `AGENTS.md`, `.skilled/**` and `sync-state.json`, and verify with `status` |
| Risk | A re-base against a drifted upstream file drops a Barter-local passage or a phase 002 to 004 reword | Med | Re-base with `git merge-file -p <overlay> <old upstream> <new upstream>` per `barter/ai-speckit/overlays/README.md:296`, read each result, and keep the REQ-010 checks and the phase 004 wording in the verification pass |
| Risk | The new guidance could duplicate the phase 002 row or restate the truthy set wrongly | Low | Add the per-runtime paragraph only in `.skilled/hooks/README.md`, leave `ENV-REFERENCE.md:256` untouched, and check `rg -c` prints 1 there |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: No runtime code changes. The rollout adds documentation, one env line in an overlay file and manifest hash values, so runtime cost is unchanged.

### Security
- **NFR-S01**: With the switch on, the hook allows every write, even with `SYSTEM_SPEC_GATE_ENFORCE=1`. The switch never changes how `SYSTEM_SPEC_GATE_ENFORCE` is read, and that variable still comes only from the process environment.
- **NFR-S02**: No secret or credential is read or written. The phase touches docs, one overlay switch file and manifest hashes only.

### Reliability
- **NFR-R01**: Long-lived runtimes are told to set the switch before start and restart after a change, so the once-per-process file cache at `hook-flags.cjs:204-209` cannot leave a stale read.
- **NFR-R02**: The Barter overlay write is proved by the engine's own `status` re-read printing `RESULT: PASSED`, not by an edited destination's appearance.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a missing or empty `hook-flags.env` leaves the sandbox switch off and a present environment key still decides.
- Maximum input: a sandbox exports `0` while `hook-flags.env` holds `1`, and the environment wins over the file so command-only mode is off for that session.
- Failure path: a pinned hash updated ahead of `pin.commit` makes `status` print `STALE root-file AGENTS.md` and `RESULT: FAILED` until `/doctor:overlay repin` advances the pin.
- Conditional re-base: if a later upstream manifest again lists `.cursor/rules/skill-routing.md` or `.cursor/rules/repo-local.md` in `runtime_copies`, keep the `agents-md-manifest-no-cursor-copies` entry and update its `pinnedSha256` instead of dropping it.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | One upstream doc, Barter overlay sources and manifest, no code |
| Risk | 10/25 | Operator-only overlay writes, pin and hash coupling and a nested repo commit boundary |
| Research | 6/20 | Overlay shadow set and baseline verified, OpenCode service subcommand observed on the local binary only |
| **Total** | **24/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does Codex forward the launching environment to its hooks? Decision: keep the export guidance as specified, mark forwarding UNKNOWN and let phase 005's bounded probe settle it.
- Does `opencode service restart` make the background service inherit the calling shell's exported environment, and does it restart the service a default `opencode run` attaches to? The local v2.5.1 help calls it `Restart the background server` and `opencode service status` printed `http://127.0.0.1:49374`. Decision: mark inheritance UNVERIFIED and tell the background service to use the `hook-flags.env` line plus `opencode service restart`.
- Does `opencode reload` re-read `hook-flags.env`? Unknown. Decision: do not name it in the guidance and name `opencode service restart` instead.
- Does phase 006 move Barter's `pin.commit` in the same pass or leave the pin move to the next release re-pin? Decision: do not hand-edit `pin.commit`. Update the 8 hashes with `/doctor:overlay repin --upstream <dir> --to <commit>` when the packet's commit is ready to pin, and record a pre-pin `STALE root-file AGENTS.md` line as expected until then.
<!-- /ANCHOR:questions -->

---
