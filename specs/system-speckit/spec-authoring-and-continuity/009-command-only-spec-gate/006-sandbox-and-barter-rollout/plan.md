---
title: "Implementation Plan: Phase 6: sandbox-and-barter-rollout"
description: "Keep SYSTEM_SPEC_GATE_COMMAND_ONLY off in the Skilled source, document how a sandbox turns it on per runtime including the OpenCode service restart rule, then turn it on in the Barter coder through its overlay-owned hook-flags.env and re-base the 8 overlay sources that shadow phase 002 to 004 upstream files with updated pinned hashes. Prove the rollout with source-off checks, overlay manifest and hash checks, the operator-run /doctor:overlay route and its status verify step."
trigger_phrases:
  - "sandbox and barter rollout plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: sandbox-and-barter-rollout

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown docs, env config files and a JSON overlay manifest, with the vendored Node.js overlay engine and no code change |
| **Framework** | None |
| **Storage** | Barter overlay folder at `barter/ai-speckit/overlays/`, its `overlay-manifest.json` and `sync-state.json`, and the applied vendored tree at `barter/ai-speckit/.skilled/` |
| **Testing** | `rg`, `jq` and `shasum` checks, `overlay-engine.cjs status`, the `/doctor:overlay apply` or `repin` verify re-read and `validate.sh --strict` |

### Overview
Three rollouts land in one phase. The Skilled source stays off, with the commented example line at `.skilled/hooks/hook-flags.env.example:50` and no tracked assignment, while `.skilled/hooks/README.md` Configuration gains the per-runtime sandbox guidance after line 215. Barter turns the switch on in `overlays/framework/hooks/hook-flags.env` and re-bases the 8 file overlay sources whose destinations phases 002 to 004 edited, dropping the now redundant `agents-md-manifest-no-cursor-copies` entry and updating the 8 `pinnedSha256` values with the pin advance. The operator runs `/doctor:overlay apply` (or `/doctor:overlay repin --upstream <dir> --to <commit>` when the pin advances) which is INTERACTIVE only, answers yes after the status plan, and verifies the post-write `status` re-read prints `RESULT: PASSED` before committing in the nested Barter repo.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phases 001 to 004 are present in the Skilled checkout: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/README.md .skilled/hooks/hook-flags.env.example .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints lines 215, 50 and 256.
- [ ] `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/hook-flags.env.example` prints one commented line and `git grep -nE '^[[:space:]]*(export[[:space:]]+)?SYSTEM_SPEC_GATE_COMMAND_ONLY=' -- . ':!specs'` exits 1.
- [ ] `(cd barter/ai-speckit && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `in-sync=928`, `checked=460` and `RESULT: PASSED`.
- [ ] `git -C barter/ai-speckit status --short` and `jq '.runtime_copies | map(.path)' .skilled/commands/doctor/assets/agents-md-manifest.json` baseline facts are recorded before any edit.

### Definition of Done
- [ ] Every row in `acceptance-criteria.md` is `Met`.
- [ ] The source-off checks, the README guidance checks and the single ENV-REFERENCE row check pass.
- [ ] The 8 shadowed file overlay sources are re-based, the redundant json-entry is gone, the 8 `pinnedSha256` values match the new upstream files at `pin.commit` and `(cd barter/ai-speckit && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `RESULT: PASSED`.
- [ ] The nested repo commit is made by the operator on `main` with only phase 006 hunks staged and no push.
- [ ] `spec.md`, `plan.md` and `tasks.md` agree on the 8 re-based sources, the dropped json-entry, the runtime paths and the verify commands.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Documented rollout over vendored overlays.

### Key Components
- **`.skilled/hooks/README.md` Configuration paragraph (`:202` to `:215`)**: the operator contract for hook flags. Without the per-runtime list an operator exports the variable for default `opencode run`, which ignores it, and misses the restart rule for long-lived processes.
- **Environment and file switch channels**: `.skilled/hooks/shared/hook-flags.cjs:311` resolves a present environment key first and otherwise reads `hook-flags.env`, which is cached once per process at `:204-209`. Short-lived hook processes read the launching environment per call. A long-lived OpenCode service or interactive Pi session needs the file or a pre-start export plus a restart after any change.
- **`barter/ai-speckit/overlays/framework/hooks/hook-flags.env`**: Barter's overlay-owned switch file, entry `hooks-hook-flags-env` at `overlay-manifest.json:935` with no `pinnedSha256`. Adding `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` here survives every re-pin and reaches every linked Barter project repository.
- **8 file overlay sources with `pinnedSha256`**: `upstream-agents-framework` at `:1162`, `adopted-skilled-commands-deep-research-md` at `:1859`, `adopted-skilled-commands-deep-review-md` at `:1867`, `adopted-skilled-commands-deep-assets-deep-research-presentation-txt` at `:1891`, `adopted-skilled-commands-deep-assets-deep-review-presentation-txt` at `:1899`, `adopted-skilled-hooks-readme-md` at `:2019`, `adopted-skilled-hooks-hook-flags-env-example` at `:2155` and `adopted-skilled-skills-system-spec-kit-runtime-env-reference-md` at `:2163`. Each shadows an upstream file phases 002 to 004 edited and records the upstream copy it was taken from in `pinnedSha256`.
- **`agents-md-manifest-no-cursor-copies` removal**: the `json-entry` entry at `:1843` removes `.cursor/rules/skill-routing.md` and `.cursor/rules/repo-local.md` from `runtime_copies`. The new upstream manifest lists 3 runtime copies (`CLAUDE.md`, `.codex/AGENTS.md` and `~/.claude/CLAUDE.md`) and neither path, so the entry equals upstream and goes with its source.
- **`/doctor:overlay` router and `overlay-engine.cjs`**: the router is INTERACTIVE only (`overlay.md:33`), its plan is the engine status report, it asks once and any answer other than yes cancels (`overlay.md:102-105`), and the post-write status re-read is the verify step (`overlay.md:111`). The `repin` target stages on a copy, lists blocked overlays to re-base and sets `pin.commit` after the operator's yes (`.skilled/skills/system-skilled-doctor/references/overlays.md:438` and `barter/ai-speckit/overlays/README.md:296-311`).

### Data Flow
A sandbox operator exports `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` in the shell or launcher for Claude Code, Codex, Mistral Vibe, Pi and `opencode run --standalone`, so each hook receives the key in its process environment. For the OpenCode background service and an interactive Pi session the operator edits `.skilled/hooks/hook-flags.env` or exports the key before start and restarts the runtime after any change, because the resolver caches the file once per process. The Barter path edits only `overlays/**`: the switch line lands in the overlay switch file, the 8 overlay sources take the new upstream bytes plus Barter's local content, `overlay-manifest.json` drops the redundant entry and updates the 8 `pinnedSha256` values, then the overlay engine classifies destinations, writes the applied files under `barter/ai-speckit/` and runs its regenerate and verify steps. The operator checks `status` prints `RESULT: PASSED` and commits the phase hunks in the nested `barter/ai-speckit` repo.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This change touches the shared env-versus-file switch contract across five runtimes and Barter's overlay pins, so the surfaces are listed.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/hooks/README.md` Configuration (`:202` to `:215`) | Hub operator contract with the phase 002 paragraph at `:215` | update: add per-runtime sandbox guidance after `:215` and keep the 002 paragraph | `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY=1|opencode service restart|interactive Pi' .skilled/hooks/README.md` prints the added lines |
| `.skilled/hooks/hook-flags.env.example:50` | Tracked example with the commented line from phase 002 | unchanged | `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/hook-flags.env.example` prints one commented line |
| `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md:256` | Single Spec Gate row from phase 002 | unchanged, no duplicate | `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints 1 |
| `barter/ai-speckit/overlays/framework/hooks/hook-flags.env` (entry `hooks-hook-flags-env` at `:935`) | Barter overlay-owned switch file with no `pinnedSha256` | update: add a comment and active `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` | `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=1$'` prints one line in the source and in the applied copy after apply |
| The 8 file overlay entries (`:1162`, `:1859`, `:1867`, `:1891`, `:1899`, `:2019`, `:2155` and `:2163`) | Shadow phase 002 to 004 upstream files, each with `pinnedSha256` equal to upstream at the pin | update: re-base source from the new upstream file and update `pinnedSha256` | Each entry's `jq` hash equals `git show "$pin:<dest>" | shasum -a 256` where `pin` is the manifest `.pin.commit`, and `status` prints `RESULT: PASSED` |
| `agents-md-manifest-no-cursor-copies` (json-entry at `:1843`) | Drops two `.cursor/rules/*` items from `runtime_copies`, source `overlays/framework/commands/doctor/assets/agents-md-manifest.json` | remove entry and source: the new upstream manifest has 3 runtime copies and neither path | `jq '[.overlays[] | select(.id=="agents-md-manifest-no-cursor-copies")] | length'` prints 0 and `jq '.runtime_copies | map(.path)'` on the applied manifest prints the 3 paths |
| Phase 004 `speckit` command assets | Not overlaid, zero destinations in the manifest | not a consumer | `jq '[.overlays[] | select((.destination // "") | test("speckit"))] | length' barter/ai-speckit/overlays/overlay-manifest.json` prints 0 |
| `overlay-engine.cjs` and `/doctor:overlay` (`status`, `apply`, `repin`) | Reads manifest hashes, classifies destinations, writes applied copies and runs regenerate and verify | not changed, called through the router | The `/doctor:overlay apply` or `/doctor:overlay repin` status re-read prints `RESULT: PASSED` |

Required inventories:
- Same-class producers: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/README.md .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md .skilled/hooks/hook-flags.env.example` lists `README.md:215`, `ENV-REFERENCE.md:256` and `hook-flags.env.example:50`. The phase adds one guidance paragraph after `README.md:215` and no second row.
- Consumers of changed symbols: the jq query in `spec.md` Measured Behavior lists 10 destinations today, 9 after the redundant json-entry drops, made of 8 file entries with `pinnedSha256` and `hooks-hook-flags-env` without one. `rg -l 'COMMAND_ONLY' barter/ai-speckit/overlays/framework barter/ai-speckit/overlays/root` returns no file before the change.
- Matrix axes: runtime (Claude Code, Codex, OpenCode background service, OpenCode `run --standalone`, Pi print mode, interactive Pi, Mistral Vibe), switch source (exported env, `hook-flags.env`), process lifetime (short-lived hook process, long-lived service or session) and repo (Skilled source, Barter). Required rows: exported env guidance for Claude Code, Codex, Mistral Vibe, `opencode run --standalone` and Pi, file or pre-start export plus restart for the OpenCode background service and interactive Pi, source-off row with no tracked assignment and Barter-on row via the overlay file line.
- Algorithm invariant: a present environment key decides even when empty, only an absent key falls through to `hook-flags.env`, and truthy means `1`, `true`, `yes` or `on` in any case (`hook-flags.cjs:162-166` and `:311-323`). The resolver parses the file once per process (`:204-209`), so a long-lived runtime restarts after a change. `pinnedSha256` equals the sha256 of upstream's file at `pin.commit`, and each overlay source equals the new upstream bytes plus only Barter's local edits.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state. Setup records the source-off baseline, the phase 002 anchors, the OpenCode service help, the Barter overlay status baseline, the shadow inventory and the 3-runtime-copy manifest fact. Implementation adds the README guidance, the Barter switch line, the 8 re-based overlay sources, the dropped json-entry and the 8 hash updates, then runs the operator's `/doctor:overlay apply` or `/doctor:overlay repin` route. Verification reruns the source checks, the shadow and hash checks, the engine status and the nested repo commit boundary, then updates `implementation-summary.md` and validates the packet.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | N/A: no code changes, so static `rg`, `jq` and `shasum` checks cover the docs and manifest | `rg`, `jq`, `shasum` |
| Integration | Barter overlay engine status, the `/doctor:overlay apply` or `repin` plan and verify re-read, and the applied copy comparison | `overlay-engine.cjs`, `/doctor:overlay status`, `/doctor:overlay apply` |
| Manual | Operator yes for `/doctor:overlay apply` or `/doctor:overlay repin`, the post-write status re-read and the nested repo commit on `main` | `/doctor:overlay`, `git -C barter/ai-speckit` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 001 to 004 files in the Skilled checkout | Internal | Green | Without them there is no new upstream content to re-base onto and no 3-runtime-copy manifest |
| `barter/ai-speckit/.skilled/commands/doctor/scripts/overlay-engine.cjs` | Internal | Green | Baseline status prints `RESULT: PASSED`. Without the engine no overlay write or verify runs |
| Operator yes for `/doctor:overlay apply` or `/doctor:overlay repin` | Process | Required | The route is INTERACTIVE only and any answer other than yes cancels, so no write lands |
| Barter `pin.commit` advance to the commit carrying phases 001 to 005 | External | Pending | Updating `pinnedSha256` before the pin moves leaves `STALE root-file AGENTS.md` and `RESULT: FAILED` on status |
| `opencode` CLI v2.5.1 `service` subcommand | External | Observed | The restart guidance cites `opencode service restart`, its environment inheritance stays UNVERIFIED and the background service uses the file route |
| Codex environment forwarding probe | External | UNKNOWN pending phase 005 | The export guidance still lists Codex and forwarding stays marked UNKNOWN until the probe records a result |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: after the overlay write, `status` fails for a reason other than the recorded pre-pin `STALE` line, a re-based source drops a phase 002 to 004 reword or a Barter-local passage, or a sandbox runtime misreads the guidance.
- **Procedure**: in Skilled, revert the phase commit with `git revert <sha>`. In the nested Barter repo, the operator reverts the commit with `git -C barter/ai-speckit revert <sha>`. If a live `/doctor:overlay repin` run fails after its backup, the operator runs the route's rollback line (`overlay-engine.cjs repin --rollback <run-id>` as `.skilled/commands/doctor/overlay.md:115` describes). To turn the Barter switch off immediately, remove `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` from the overlay `hook-flags.env`, run `/doctor:overlay apply` and restart long-lived runtimes. In a sandbox, unset the variable or remove the file line and restart long-lived runtimes.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation, because the source-off, overlay status and shadow baselines are needed for the delta |
| Implementation | Setup | Verification, because the operator overlay write needs the prepared overlay files |
| Verification | Implementation | Phase 006 close, because the status re-read and nested commit evidence must be recorded |
<!-- /ANCHOR:phase-deps -->

---
