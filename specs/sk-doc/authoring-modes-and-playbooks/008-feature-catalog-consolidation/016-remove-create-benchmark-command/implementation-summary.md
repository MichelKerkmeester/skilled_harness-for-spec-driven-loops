---
title: "Implementation Summary"
description: "The command /create:benchmark is gone. Its work stays as the benchmark operation of /create:manual-testing-playbook, and two hub modes share that one command."
trigger_phrases:
  - "remove create benchmark command implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/016-remove-create-benchmark-command"
    last_updated_at: "2027-01-02T10:03:09Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Authored the spec documents of the phase"
    next_safe_action: "None. The phase is complete and landed on main in commit 79950b71756"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-016-remove-create-benchmark-command"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 016-remove-create-benchmark-command |
| **Status** | Complete |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The command `/create:benchmark` and its four runtime copies are gone, and benchmark authoring now runs as the third operation `benchmark` of `/create:manual-testing-playbook` with the same options. One command owns playbook and benchmark authoring, so the operator no longer sees a second entry point next to the playbook command.

### Phase 16: remove-create-benchmark-command

The operator wrote on 2027-01-02 that create benchmark should have been deleted as part of the playbook. Phase 011 had merged the benchmark skill into the playbook skill but kept the command, and this phase finishes that merge. The hub mode `sk-create-manual-testing-playbook-benchmark` keeps its own phrases and now names the playbook command, so two hub modes share one command. Because of that sharing, the small-edit gate in `command-attach.ts` keys on the mode instead of the command.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/commands/create/benchmark.md` and the copies in `.claude/commands/create/`, `.codex/prompts/`, `.pi/prompts/` and `.vibe/prompts/` | Deleted | The old command and its four runtime copies |
| `.skilled/commands/create/manual-testing-playbook.md` | Modified | The benchmark operation with the same options |
| `.skilled/commands/create/assets/create-manual-testing-playbook-benchmark.yaml` and `create-manual-testing-playbook-benchmark-presentation.txt` | Modified | The renamed command assets |
| `.skilled/skills/sk-doc/mode-registry.json` and `hub-router.json` | Modified | The mode names the playbook command |
| `.skilled/skills/system-skilled-advisor/runtime/lib/command-attach.ts` | Modified | The small-edit gate keys on the mode |
| `.skilled/skills/system-skilled-advisor/runtime/tests/command-metadata-e2e.vitest.ts` | Modified | The pinned command count follows the removal, from 35 to 34 |
| `README.md`, `.skilled/commands/README.txt`, `.skilled/commands/create/README.txt`, `.skilled/agents/markdown.md` and its mirrors, the command bridges and the prompts | Modified | They name the owner |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Another worker made the code and catalog edits in this worktree, and this writing pass authored the spec documents of the phase. The edits landed on main through sk-git finish in commit `79950b71756`. This pass checked them with reads over the working tree: `ls` on the deleted command, `git status --short` for the five deletions, `git show HEAD:` for the old options, `grep` over the command READMEs and the agent file, a json read of `mode-registry.json` and `sed` over the gate in `command-attach.ts`. Every check and its output stands in `tasks.md`. The rebuild and the one test stage ran on 2027-01-02 on the final code state, and the tests found two faults that were repaired: the three-column table in `.skilled/commands/create/manual-testing-playbook.md` and the pinned count in `command-metadata-e2e.vitest.ts`, from 35 to 34. The 35 light gates were run again on the committed state and all 35 exit 0. CI on main passed all 25 runs on `c421955f251`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The command goes and its work stays as an operation of the playbook command | The operator said on 2027-01-02 that create benchmark should have been deleted as part of the playbook |
| Two hub modes share one command | The benchmark mode keeps its own phrases while the command surface has one entry point |
| The small-edit gate keys on the mode | A gate that keys on the command cannot tell two modes that share one command apart |
| The old names stay in fixtures and records | `create-benchmark-aliases` in `hub-router.json`, a made-up list in a test, the forbidden token in `emitted-name-contract.json`, old records, `z_benchmark/`, changelogs and captured question screens record the past and prove the old words still work |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `ls .skilled/commands/create/benchmark.md` | No such file or directory |
| `git status --short` | The five deletions listed: the command and its four runtime copies |
| `git show HEAD:.skilled/commands/create/benchmark.md` | The old argument hint with `--family=<family> [--date YYYY-MM-DD] [--path <dir>] [:auto|:confirm]` |
| `grep` over `.skilled/commands/create/manual-testing-playbook.md` | The new hint with `benchmark <spec-packet>` and the same options |
| `ls .skilled/commands/create/assets/ \| grep -i benchmark` | `create-manual-testing-playbook-benchmark-presentation.txt` and `create-manual-testing-playbook-benchmark.yaml` |
| json read of `.skilled/skills/sk-doc/mode-registry.json` | Both playbook modes with the command `/create:manual-testing-playbook`, 14 modes total |
| `sed` over `command-attach.ts` lines 970 to 1000 | `SMALL_EDIT_GATED_MODES` keys on modes, with the comment that two modes can share one command |
| `grep -rln "/create:benchmark" .skilled README.md` | Only changelog, fixture and z_benchmark paths |
| The rebuild of the generated routing files | Ran on 2027-01-02 on the final code state: the command bridges, the advisor build, the agent and prompt mirrors of five runtimes, the compiled route manifests of sk-doc, sk-design and system-deep-loop, the skill graph, the routing baseline, the parent metadata and the trigger index. The routing baseline lost no prompt |
| The one test stage | Green on 2027-01-02 on the final code state: 35 light gates exit 0, the advisor suites passed 3423 tests in 190 files, hooks passed 546, doctor passed 7 suites, the sk-doc script tests passed and the board tests passed 148. The tests found two faults, the three-column table in `manual-testing-playbook.md` and the pinned count in `command-metadata-e2e.vitest.ts` from 35 to 34, and both were repaired |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The commit split is not clean.** The commit gates wanted some rename files together with the removal, so `79950b71756` carries part of the rename.
2. **Old records keep the old name on purpose.** Changelogs, specs, `z_benchmark/`, fixtures and captured question screens are never edited.
<!-- /ANCHOR:limitations -->

---

