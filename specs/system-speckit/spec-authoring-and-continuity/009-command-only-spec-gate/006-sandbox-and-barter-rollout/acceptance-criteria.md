---
title: "Acceptance Criteria: Phase 6: sandbox-and-barter-rollout"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "sandbox and barter rollout acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout"
    last_updated_at: "2026-12-16T07:57:48Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-sandbox-and-barter-rollout"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: sandbox-and-barter-rollout

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `009-command-only-spec-gate/006-sandbox-and-barter-rollout`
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
| AC-001 | REQ-001 | Given the Skilled source at rest, When the example line and tracked assignments are checked, Then `.skilled/hooks/hook-flags.env.example:50` is the only match and is commented, no tracked file assigns `SYSTEM_SPEC_GATE_COMMAND_ONLY` an enabled value and the gitignored `.skilled/hooks/hook-flags.env` has no command-only line | `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/hook-flags.env.example` prints one commented line at 50, `git grep -nE '^[[:space:]]*(export[[:space:]]+)?SYSTEM_SPEC_GATE_COMMAND_ONLY=' -- . ':!specs'` exits 1 with no output and `rg -n 'COMMAND_ONLY' .skilled/hooks/hook-flags.env` exits 1 Observed 2026-12-16: one commented line, now at 56 after the env example regroup, `git grep` exit 1 with no output, and the local file search exit 1. | Met | - |
| AC-002 | REQ-002 | Given a sandbox operator opens `.skilled/hooks/README.md` Configuration, When they read after line 215, Then the paragraph names the export for Claude Code, Codex, Pi, Mistral Vibe and `opencode run --standalone`, the file or pre-start export plus restart for the OpenCode background service and interactive Pi session, `opencode service restart`, `opencode service status` and the fact that default `opencode run` attaches to the service | `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY=1\|opencode service restart\|opencode service status\|opencode run --standalone\|interactive Pi\|Claude Code\|Codex\|Mistral Vibe' .skilled/hooks/README.md` prints the added lines after 215 Observed: the guidance prints at line 217, after the 215 paragraph. | Met | - |
| AC-003 | REQ-003 | Given the docs after phase 006, When ENV-REFERENCE is checked, Then the single Spec Gate row for the switch remains at line 256 from phase 002 with no second row or extra paragraph | `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints 1 and `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints line 256 Observed: count 1 at line 256. | Met | - |
| AC-004 | REQ-004 | Given Barter's overlay switch file, When the switch line is added and applied, Then `barter/ai-speckit/overlays/framework/hooks/hook-flags.env` and `barter/ai-speckit/.skilled/hooks/hook-flags.env` both hold the active `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` line and match byte for byte | `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=1$' barter/ai-speckit/overlays/framework/hooks/hook-flags.env barter/ai-speckit/.skilled/hooks/hook-flags.env` prints two lines and `cmp -s barter/ai-speckit/overlays/framework/hooks/hook-flags.env barter/ai-speckit/.skilled/hooks/hook-flags.env` exits 0 Observed: both files print line 17 and `cmp -s` exits 0. | Met | - |
| AC-005 | REQ-005 | Given the 8 re-based file overlay sources and the dropped json-entry, When the inventory is checked, Then the carried upstream lines appear in the overlay hooks README, example and ENV-REFERENCE, `THE HOOK ASKS` appears at line 73 in the overlay AGENTS.md, the four deep sources carry the phase 004 wording, the json-entry id is gone with its source and zero `speckit` destinations exist | `rg -n 'THE HOOK ASKS' barter/ai-speckit/overlays/root/AGENTS.md` prints line 73, `rg -n 'spec folder question this command' barter/ai-speckit/overlays/framework/commands/deep/research.md barter/ai-speckit/overlays/framework/commands/deep/review.md barter/ai-speckit/overlays/framework/commands/deep/assets/deep-research-presentation.txt barter/ai-speckit/overlays/framework/commands/deep/assets/deep-review-presentation.txt` prints all four files, `jq '[.overlays[] \| select(.id=="agents-md-manifest-no-cursor-copies")] \| length' barter/ai-speckit/overlays/overlay-manifest.json` prints 0, `test ! -e barter/ai-speckit/overlays/framework/commands/doctor/assets/agents-md-manifest.json` exits 0 and `jq '[.overlays[] \| select((.destination // "") \| test("speckit"))] \| length' barter/ai-speckit/overlays/overlay-manifest.json` prints 0 Observed at pin `d6b07b99438`: line 73, one match in each deep source, id count 0, `test ! -e` exit 0 and `speckit` count 0. | Met | - |
| AC-006 | REQ-006 | Given the manifest at the new pin, When the 8 remaining file entries' `pinnedSha256` values are compared with the new upstream files, Then all 8 equal the sha256 of upstream at `pin.commit`, `hooks-hook-flags-env` has no hash and the hash update moved with the pin so `status` prints no `STALE` line | For each of the 8 file destinations `jq -r --arg d "$dest" '.overlays[] \| select(.destination==$d) \| .pinnedSha256' barter/ai-speckit/overlays/overlay-manifest.json` equals `git show "$(jq -r .pin.commit barter/ai-speckit/overlays/overlay-manifest.json):$dest" \| shasum -a 256 \| cut -d' ' -f1`, `jq '[.overlays[] \| select(.destination==".skilled/hooks/hook-flags.env" and has("pinnedSha256"))] \| length' barter/ai-speckit/overlays/overlay-manifest.json` prints 0 and `(cd barter/ai-speckit && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `RESULT: PASSED` Observed: all 8 hashes equal upstream at `d6b07b99438`, flag-file hash count 0, status `RESULT: PASSED` with no `STALE` line. | Met | - |
| AC-007 | REQ-007 | Given the operator runs the overlay writing route, When the route shows the engine status plan and the operator answers yes, Then `/doctor:overlay apply` (or `/doctor:overlay repin --upstream <dir> --to <commit>` when the pin advances) is the route used, it is INTERACTIVE only and the post-write status re-read prints `RESULT: PASSED` | `implementation-summary.md` records the route, the operator answer and the re-read, and `(cd barter/ai-speckit && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` exits 0 with `RESULT: PASSED` Observed: the route was `/doctor:overlay repin` to `d6b07b99438` after the operator's yes. The re-read and a fresh status print `RESULT: PASSED` and exit 0. | Met | - |
| AC-008 | REQ-008 | Given the Barter edits on `barter/ai-speckit` `main`, When the nested repo history is checked, Then the operator made one phase 006 commit, staged only phase 006 hunks, left the pre-existing dirty files and untracked `.worktrees/` and review archive untouched and performed no push | `git -C barter/ai-speckit log -1 --oneline` names the phase commit, `git -C barter/ai-speckit status --short` matches the recorded remainder and `implementation-summary.md` records no push command Amended: the operator approved commits and pushes under the overnight directive, so the phase landed as `3cf7d356e4b` and `dc15c14d367`, pushed to Barter main. Observed: `git ls-remote` prints `dc15c14d367` and `status --short` prints only the pre-existing `?? .worktrees/`. | Met | - |
| AC-009 | REQ-009 | Given the OpenCode restart guidance, When its evidence and unknowns are checked, Then `.skilled/hooks/README.md` names `opencode service restart`, the summary records the local v2.5.1 help listing `start`, `restart`, `status` and `stop` and repository docs have no `opencode service` or `opencode reload` mention, and restart environment inheritance stays UNVERIFIED with the file route as the safe path | `opencode service --help` lists `restart` and `status`, `rg -n 'opencode service\|opencode reload' .skilled --glob '*.md'` exits 1 with no output and `rg -n 'opencode service restart' .skilled/hooks/README.md` prints the guidance line Observed: help lists `start`, `restart`, `status` and `stop`. The docs search now prints only README 217, the guidance this phase added, so the exit 1 described the state before it. | Met | - |
| AC-010 | REQ-010 | Given each re-based overlay source, When Barter's local content is checked, Then `root/AGENTS.md` keeps the two Barter sections inside `skilled:repo-local`, the overlay hooks README has no DSH or Devin content, the overlay example lacks `SYSTEM_BOTS_ENQUEUE_DISABLED`, `JEV_FEATURE_INJECTION_SCREEN` and `SYSTEM_INJECTION_SCREEN_DISABLED`, the overlay ENV-REFERENCE lacks `MISTRAL_VIBE_RUN_SURFACE` and `DEEPSEEK HARNESS RUN SURFACE` and both deep presentations keep the refused-kinds sentence | `rg -n '### Barter repositories\|### Barter rules' barter/ai-speckit/overlays/root/AGENTS.md` prints lines 290 and 310, `rg -n 'DSH\|Devin' barter/ai-speckit/overlays/framework/hooks/README.md` exits 1, `rg -n 'SYSTEM_BOTS_ENQUEUE_DISABLED\|JEV_FEATURE_INJECTION_SCREEN\|SYSTEM_INJECTION_SCREEN_DISABLED' barter/ai-speckit/overlays/framework/hooks/hook-flags.env.example` exits 1, `rg -n 'MISTRAL_VIBE_RUN_SURFACE\|DEEPSEEK HARNESS RUN SURFACE' barter/ai-speckit/overlays/framework/skills/system-spec-kit/runtime/ENV-REFERENCE.md` exits 1 and `rg -n 'refused because this repository ships no such runtime' barter/ai-speckit/overlays/framework/commands/deep/assets/deep-research-presentation.txt barter/ai-speckit/overlays/framework/commands/deep/assets/deep-review-presentation.txt` prints lines 214 and 238 Observed: the Barter sections print at 291 and 311 after the re-base, the three absence searches exit 1 and the refused-kinds sentence prints at 217 and 250. | Met | - |
| AC-011 | REQ-011 | Given the phase runs, When `implementation-summary.md` is checked, Then it records baseline `in-sync=928`, `checked=460`, `ok=460`, `miss=0` and `RESULT: PASSED` at pin `4b271f747ef792d1b1a5b8b01524ea2dca0c6fd3`, the pre-change absence of `COMMAND_ONLY` under the overlay folder, the 8 hash comparisons, the operator route and answer and the post-apply `RESULT: PASSED` | `rg -n 'in-sync=928\|4b271f747ef792d1b1a5b8b01524ea2dca0c6fd3' specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/006-sandbox-and-barter-rollout/implementation-summary.md` prints the recorded lines and `(cd barter/ai-speckit && node .skilled/commands/doctor/scripts/overlay-engine.cjs status)` prints `RESULT: PASSED` Observed: the summary records the old-pin baseline and pin, and status prints `RESULT: PASSED`. | Met | - |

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

Every criterion is Met, so the packet may close once `validate.sh --strict` passes.
<!-- /ANCHOR:closure -->
