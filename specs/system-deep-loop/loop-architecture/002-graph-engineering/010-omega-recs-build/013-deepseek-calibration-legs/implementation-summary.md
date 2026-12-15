---
title: "Implementation Summary"
description: "The behavior benchmark now runs three DeepSeek V4.1 Flash legs, every leg can start a command-kind scenario as labelled inline workflow text, and phase 010's binding and calibration tasks closed on those legs; the calibration findings from this packet's round are resolved by child 016's isolation-clean sequential rerun."
trigger_phrases:
  - "deepseek calibration legs implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs"
    last_updated_at: "2026-12-15T12:00:00Z"
    last_updated_by: "closeout"
    recent_action: "Closed the packet; nine criteria are Met and child 016 resolved the calibration findings"
    next_safe_action: "The packet hands off through its closed acceptance criteria and the 016 evidence index"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "evidence/README.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-013-deepseek-calibration-legs"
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
| **Spec Folder** | 013-deepseek-calibration-legs |
| **Status** | Complete |
| **Completed** | 2026-12-15 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The behavior benchmark measures the three DeepSeek V4.1 Flash routes. At HEAD `opencode-go-flash`, `vibe-flash` and `pi-opencode-go-flash` sit in `LEG_TABLE` with their exact argv, a per-leg launch descriptor carries the environment and working directory each route needs, and a command-kind scenario starts on every leg: `claude-cli` keeps its slash prompt and every other leg receives the command document with `$ARGUMENTS` substituted, labelled `inline-command-body` so a reader can tell inlined workflow text from host expansion. When this packet's calibration ran on 2026-12-15 it predated the OpenScale retirement, so the Pi leg was then `pi-openscale-flash` inside `openscale-slot.sh`; the merged-main OpenScale retirement renamed the leg to `pi-opencode-go-flash` on `opencode-go/deepseek-v4.1-flash`, removed the slot wrapper, and left the result files under `evidence/` with their recorded `pi-openscale-flash` leg name as history. Phase 010's live binding task and calibration task closed against those transcripts and result files under `evidence/`, and phase 010's remaining-task statements point at those evidence rows.

### Phase 13: deepseek-calibration-legs

`buildSpawnArgs` delegates to `buildLegLaunch`, which combines the leg argv with a descriptor's `env` and `cwd`. The Vibe leg runs from a disposable scratch cwd inside the checkout with `VIBE_HOME` outside it, seeds its home from `.vibe/config.toml` with the repository hooks rendered in, writes `trusted_folders.toml` for the scratch cwd and reads `ai.mistral.vibe` into the child environment only; a missing item refuses before spawn with exit 2. At HEAD the Pi leg is a direct `pi` spawn (`pi -p --offline --model opencode-go/deepseek-v4.1-flash --thinking max --mode json`), sets `PI_BLACKHOLE_PASSIVE=true`, `SYSTEM_SPEC_GATE_ENFORCE=0` and `AI_SESSION_CHILD=1` in its child environment, declares `budgetMultiplier: 2` for its slower event stream, and has no slot wrapper, no slot-wait variable and no slot-timeout class; a child that exits 75 is classified by its own cause (`crash`). The pre-retirement Pi route entered through `openscale-slot.sh` and recorded a wrapper exit 75 as `env_error` with `reason: "slot_timeout"`; the OpenScale retirement removed that wrapper, `OPENSCALE_SLOT_WAIT` and the slot-timeout class, and the calibration evidence below keeps that history. `resolveCommandStart` replaces the OpenCode throw: `claude-cli` returns `prompt-slash`, every other leg reads `.skilled/commands/<command>.md`, strips its frontmatter, substitutes `$ARGUMENTS` and returns `inline-command-body`; a missing command file exits 2 before spawn and names the path. Every result carries `commandStart` beside `provenance` and `outcome`.

This packet's live round, recorded before the OpenScale retirement on the then-current `pi-openscale-flash` leg, produced three T004 binding runs and nine calibration cells under `evidence/`, indexed in `evidence/README.md`. That round found three defects: all three `opencode-go-flash` cells voided on `key_exposure` because the sealed key tree sat inside the subject-visible checkout, all three `vibe-flash` cells were `ungraded` / `artifact_missing` because print-mode `accept-edits` denied bash at exit 0, and `pi-openscale-flash` `RVO-001` and `RSO-001` were killed by the watchdog because Pi printed no progress; the result timestamps also show five overlapping pairs across the nine cells. Child `016-calibration-isolation-rerun` resolves all of these. Its isolated, strictly sequential rerun is indexed at `../016-calibration-isolation-rerun/evidence/README.md`: `LPO-001` graded on all three legs (`baselinePass` 0, `finalPass` 2, `gainFraction` 1), `RSO-001` graded on all three (`recall` 0.6667, 0.6667, 1.0), `RVO-001` graded on `opencode-go-flash` (3 of 3, `recall` 1, on a 60-minute budget after a 30-minute run hit the hard timeout mid-iteration-2) and `vibe-flash` (3 of 3), and `RVO-001` on `pi-openscale-flash` recorded `ungraded` / `artifact_missing` after the run ended normally at 7 minutes without writing `review/deep-review-findings-registry.json`, a real outcome after its one agreed rerun. Every current cell is isolation-clean with fixtures and keys pristine.

The 016 reruns also found and fixed, each in its own commit on `main`, seven harness defects: loop fixtures edited in place and never restored (snapshot, restore and pristine gate); runs writing outside the fixture (`void` with `isolation_violation` plus quarantine); over-eager secret redaction; git showing the staged key tree as deleted (skip-worktree while staged); inline command bodies read as documentation (run-it-now preface); a test file spelling real key paths (synthetic ids plus a code-wide drift rule); and the watchdog killing a silent review subagent (deep-loop state writes count as progress, OpenCode window doubled). One genuine `void` remains as history: a Pi loop attempt read the benchmark README and ran `git ls-files`, the guard voided it correctly, and its one rerun graded.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/behavior-bench-run.cjs` | Modified | Three Flash legs, launch descriptors, Vibe keychain and Pi launch preflights, and the command-start resolver with its `commandStart` result field (the later OpenScale retirement renamed the Pi leg to `pi-opencode-go-flash` and removed the slot wrapper, slot wait and slot-timeout classification) |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` | Modified | The three argv shapes, launch descriptors, both command starts, missing key, slot timeout and sentinel-secret cases |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/README.md`, `framework.md`, `tests/README.md` | Modified | The three legs, their preflights, the command-start modes, the effort rule, the Pi JSON progress rule and the evidence location |
| `.skilled/skills/system-deep-loop/shared/behavior-benchmark/outcome-fixtures/` | Not changed | Frozen outcome fixtures and sealed keys read unchanged by the round |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/evidence/` | Created | Binary versions, three T004 binding runs, nine calibration result JSONs with transcripts and the evidence index |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/010-outcome-quality-fixtures/tasks.md`, `spec.md`, `implementation-summary.md` | Modified | T004 and T032 amended to the three legs and closed with evidence; remaining-task statements corrected |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/013-deepseek-calibration-legs/{spec,plan,tasks,acceptance-criteria,implementation-summary}.md` | Modified | Packet docs, checklist evidence and closeout |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The phase landed in six work packages: the three legs and their argv, the launch descriptors and preflights, the command-start rule, the three benchmark docs, the live T004 binding and calibration round, and the phase 010 closure. Each work package was verified by its task command in `tasks.md`; the suite grew from the 222-assertion baseline to 275 assertion lines by this packet's close and to 502 with the 016 isolation and headless fixes, and it reports 545 assertion lines at HEAD after the OpenScale retirement.

Closeout re-ran the packet's verifies from the repository root on 2026-12-15. `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` printed `behavior-bench-run.test.cjs: all assertions passed` at exit 0 (502 assertion lines at closeout, 545 at HEAD). `node --check` passed for the runner and the test file. `validate_document.py` exited 0 on the benchmark README, framework and tests README. The evidence scan for credential assignments and long tokens printed nothing, and `git status --porcelain` named no result file under the benchmark package. `validate.sh --strict` printed `RESULT: PASSED` on this packet and on phase 010, and `check-completion.sh` printed `RESULT: READY FOR COMPLETION` with all 31 checklist items ticked and all nine criteria `Met`.

### Deviations From The Plan

- The 013 calibration round overlapped (five overlapping pairs), left one of nine cells graded, and ran before the OpenScale retirement on the then-current `pi-openscale-flash` leg. Child 016's isolated sequential rerun supersedes those nine cells as the calibration answer; the 013 cells stay in `evidence/` as history and `evidence/README.md` section 4 records the observed overlap. `tasks.md` T022 and T023 carry the corrected timestamps and the pointer to 016.
- `RVO-001` on `opencode-go-flash` needed a 60-minute budget (`effectiveBudgetMs` 3600000) after its 30-minute attempt hit the hard timeout mid-iteration-2; `RVO-001` on the pre-retirement `pi-openscale-flash` leg ended normally at 7 minutes without its findings registry and stays `ungraded` / `artifact_missing` as a real outcome after one agreed rerun.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One leg per route: `opencode-go-flash`, `vibe-flash`, `pi-opencode-go-flash` (ADR-001) | The model family is the same on all three routes; the provider and credential are what differ, so a model-only name would hide which route produced a result. The Pi leg was named `pi-openscale-flash` when this packet closed and was renamed by the OpenScale retirement. |
| `claude-cli` keeps its slash prompt and every other leg inlines the command document labelled `inline-command-body` (ADR-002) | A throw would leave T004 unanswerable on the only legs the operator allows, and an unlabelled inline would read like host expansion |
| The Vibe key is read from `ai.mistral.vibe` at spawn time into the child environment only (ADR-003) | The key must never sit in argv, a transcript, a result or a committed file, and a missing item refuses before spawn |
| Superseded by the OpenScale retirement: every Pi spawn went through `openscale-slot.sh` and a slot timeout was `env_error` / `slot_timeout` (ADR-004) | The machine-wide two-slot cap protected every other session while the route existed; the retirement removed the wrapper, `OPENSCALE_SLOT_WAIT` and the slot-timeout class, and the Pi leg is now a direct `pi` spawn on `opencode-go/deepseek-v4.1-flash` |
| Every leg starts at `max` and a provider refusal is rerun at `high` with the refusal recorded (ADR-005) | A silent downgrade would make two cells incomparable under one leg name |
| Live evidence lives under this packet's `evidence/`, never in the benchmark package (ADR-006) | The framework puts run proof in the executing packet, and phase 010 can cite the paths without copying a result into a skill package |
| One sequential round of three T004 runs and nine calibration cells (ADR-007) | Phase 010's cap allows three cells per starter round, and a contested cell is recorded rather than rerun in a loop |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node .skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs` | PASS — `behavior-bench-run.test.cjs: all assertions passed`, exit 0, 502 assertion lines against the 222 baseline at closeout (545 at HEAD) |
| `node --check` on `behavior-bench-run.cjs` and its test file | PASS — both exited 0 |
| `validate_document.py` on `behavior-benchmark/README.md`, `framework.md`, `tests/README.md` | PASS — exit 0 on all three |
| Evidence scan for credential assignments and long tokens | PASS — `EVIDENCE_SCAN_CLEAN`, bare `rg` printed nothing and exited 1 |
| `validate.sh --strict` on this packet and phase 010 | PASS — `RESULT: PASSED` on both |
| `check-completion.sh` on this packet | PASS — `RESULT: READY FOR COMPLETION`, 13/13 P0, 16/16 P1, 2/2 P2 items, 9/9 criteria `Met` |
| 016 resolution rerun evidence | PASS — `../016-calibration-isolation-rerun/evidence/README.md` section 2 lists nine current sequential cells recorded before the OpenScale retirement, eight `graded` and `RVO-001` on the recorded `pi-openscale-flash` leg `ungraded` / `artifact_missing`, every cell `isolation.clean: true` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Calibration evidence predates the OpenScale retirement.** The 013 round and the 016 rerun ran before the OpenScale retirement on the then-current `pi-openscale-flash` leg and keep that recorded leg name in their result files. At HEAD the Pi leg is `pi-opencode-go-flash` with a direct `pi` spawn on `opencode-go/deepseek-v4.1-flash`, and `buildLegLaunch('pi-openscale-flash', ...)` returns null.
2. **This packet's calibration cells are superseded.** The 013 round itself left one of nine cells graded (`opencode-go-flash` key exposure, `vibe-flash` approval refusal without an artifact, `pi-openscale-flash` watchdog kills) and overlapped in time. Child 016's isolation-clean sequential rerun is the authoritative calibration evidence, indexed at `../016-calibration-isolation-rerun/evidence/README.md`; the 013 files remain as history.
3. **`RVO-001` on the recorded `pi-openscale-flash` leg is ungraded.** In the 016 rerun the run ended normally after 7 minutes without writing `review/deep-review-findings-registry.json`, recorded as `ungraded` / `artifact_missing` after its one agreed rerun. The leg still has graded `LPO-001` and `RSO-001` cells, so the closure target holds; a later review run would need the registry written before exit.
4. **`RVO-001` on `opencode-go-flash` needs the doubled budget.** The graded cell ran on a 60-minute budget (`effectiveBudgetMs` 3600000); its 30-minute attempt hit the hard timeout mid-iteration-2.
5. **One genuine void stays in history.** In the 016 rerun a `LPO-001` `pi-openscale-flash` attempt read the benchmark README and ran `git ls-files`, so the guard voided it correctly; its rerun graded. It remains in the 016 index as history and is not a current cell.
<!-- /ANCHOR:limitations -->

---
