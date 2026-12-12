---
title: "Implementation Summary: Phase 7: cli-commands"
description: "The bots CLI shows a short help of the daily verbs, keeps every replaced name working with one stderr notice, opens the screen on bare bots, takes setup channel, speaks payload contract 2, and the /bots:status and /bots:run routes name the new verbs."
trigger_phrases:
  - "cli commands implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/007-cli-commands"
    last_updated_at: "2026-12-12T19:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the CLI surface and re-pointed the routes"
    next_safe_action: "Merge into the redesign branch after 005"
    blockers: []
    key_files:
      - ".skilled/bin/bots.cjs"
      - ".skilled/skills/system-skilled-bots/runtime/lib/contract.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/cli-verb-aliases.vitest.ts"
      - ".skilled/commands/bots/assets/bots-status-auto.yaml"
      - ".skilled/skills/system-skilled-bots/hub-router.json"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-019-007"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "AC-002: keep each old read's own output? The operator answered \"Keep own output\" on 2026-12-12, recorded as D011."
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
| **Spec Folder** | 007-cli-commands |
| **Status** | Complete |
| **Completed** | 2026-12-12 |
| **Level** | 2 |
| **Base** | `f5f7317da10` on `worktrees/686-bots-redesign-007-cli`, branched from the redesign branch |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

- **Short help.** `bots --help` and `bots help` print `SHORT_USAGE`: `list`, `show`, `run`, `stop`, `chat`, `answer`, `schedule`, the four switches on one line, `setup` and `ui`, 20 lines. `bots help all` prints the full `USAGE`, which still names every verb, and `bots <verb> --help` prints the full one too. Every usage refusal, including an unknown verb, now prints the short help.
- **Alias table.** `VERB_ALIASES` beside `VERB_SPECS` maps `status`, `activity`, `routines` and `inbox` to `bots list`, `activity --explain` and `runs show` to `bots show <bot>`, and `channel setup` to `setup channel`. `aliasNotice` prints one stderr line, `bots: '<old>' is now 'bots <new>'; the old name keeps working`. It prints nothing under `--json` or `--with`, when `SKILLED_BOTS_SCHEDULED_FIRE` is set, or inside a bot run. The job and hook forms are not in the table.
- **Bare `bots`.** With no verb and only `--repo` or `--skilled-tree`, the CLI runs `ui` when stdin and stdout are both a terminal and `list` otherwise (`bareVerb`). Any other option with no verb is still `no verb given`.
- **`setup channel <name>`.** `parseArgs` reads it with channel's option set and hands it to the channel parser, so it parses exactly as `channel setup <name>`, runs through `runChannelVerb` and meets the setup bar inside a bot run.
- **Contract 2.** `PAYLOAD_CONTRACT` is 2 in `lib/contract.ts`, the crate's `CONTRACT` is 2, and `bots ui` and `bots ui --download` refuse a binary or a manifest of contract 1. The ui fallback line now names `bots list` and `bots show <bot>`.
- **Routes.** /bots:status runs `bots list` by default and `bots show <bot-id>` for one bot, with the four old reads still accepted; its registry allowlist adds `list` and `show`. /bots:run runs `setup channel <channel>` and its `channel` verb keeps link, unlink, roster, list, send and drain. The command metadata, the generated command bridges and `.skilled/commands/README.txt` follow.
- **Routing.** `bots list`, `list my bots`, `bots show` and `bot timeline` join the status aliases in `mode-registry.json` and `hub-router.json`, none a bare verb. Four canary cases pin them.
- **Docs.** One catalog entry, `foundations/cli-short-help-and-aliases.md`, and two playbook scenarios, BOT-202 and BOT-203, with their root index rows.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/bin/bots.cjs` | Modified | Short help, alias table and notice, bare `bots`, `setup channel`, the help word, the ui fallback line, exports |
| `runtime/lib/contract.ts` | Modified | `PAYLOAD_CONTRACT` 2 and its comment |
| `runtime/bots-tui/src/lib.rs`, `src/cli/mod.rs` | Modified | `CONTRACT` 2 and the two tests that name the number |
| `runtime/tests/cli-verb-aliases.vitest.ts` | Created | Short help, help all, unknown verb, notice and silences, job forms, bare `bots`, `setup channel` |
| `runtime/tests/command-assets.vitest.ts` | Modified | `list` and `show` owned by status, `setup` by run, two placeholders, two waivers |
| `runtime/tests/ui-release.vitest.ts` | Modified | Stub and message follow the contract; a contract-1 manifest is refused |
| `runtime/tests/cli-run.vitest.ts`, `cli-ui.vitest.ts`, `answer.vitest.ts`, `import-closure.vitest.ts` | Modified | The `runs` and `routines` version, the fallback line and `help all` for the full usage |
| `runtime/tests/fixtures/payload-shapes.json` | Regenerated | `contract` 1 to 2 with `UPDATE_PAYLOAD_SHAPES=1`; no shape changed |
| `.skilled/commands/bots/{status,run}.md` and their six assets | Modified | The routes name `list`, `show` and `setup channel` |
| `.skilled/commands/README.txt` | Modified | The status and run rows |
| `system-skilled-bots/{mode-registry,hub-router,command-metadata}.json` | Modified | Allowlist, aliases, keywords, command hints |
| `system-skilled-bots/skilled-bot-status/SKILL.md` | Modified | The mode's read verbs |
| `system-skilled-advisor/.../command-bridges.generated.json` | Regenerated | One description line from the metadata |
| `compiled-routing/.../011-system-skilled-bots/fixtures/canary-cases.v1.json` | Modified | Four status cases |
| `feature-catalog/feature-catalog.md`, `foundations/cli-short-help-and-aliases.md` | Modified, Created | The catalog entry |
| `manual-testing-playbook/manual-testing-playbook.md`, `foundations/short-help-and-help-all.md`, `foundations/old-verb-names-notice.md` | Modified, Created | BOT-202 and BOT-203 |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The suite, advisor and canary baselines were taken on `f5f7317da10` before any edit. The CLI change was written in a scratch copy while the baselines ran, then applied with the contract bump, the crate change, the tests, the routes and the routing data. Every gate was rerun from the final state.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| An old read keeps its own output and adds one notice | The shipped screen and the in-tree screen until 005 lands call `status`, `activity`, `inbox` and `routines --json` and `inbox --with`, and the brief forbids changing those forms. The text forms carry rows `bots list` does not, listener lines, quarantine lines and streaks, so printing the board instead would remove a view, which the spec puts out of scope |
| The notice prints after the verb finishes, and never for a call that fails to parse | A refusal stays the first stderr line a script reads; `cli-json-error.vitest.ts` reads exactly that line |
| No notice inside a bot run | A child's stderr is a log like a scheduled fire's, and the child refusal tests read the first stderr line |
| `setup channel` is parsed into the channel verb | One code path, so its checks, refusals and bar cannot drift from `channel setup` |
| `--help` after a verb prints the full usage | `bots run --help` should show `run`'s options; the existing tests pin that |
| The trigger index is not rewritten in this commit | The CI job rebuilds it on push, and a 40,000-line generated file rewritten in three parallel worktrees would conflict on every merge |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Before | After |
|-------|--------|-------|
| `npx vitest run --no-coverage` (runtime) | 106 files, 1990 passed | 107 files, 2000 passed, 0 failed, exit 0 |
| `cargo test --locked --no-fail-fast` | 1354 passed, 0 failed, 1 ignored | Final whole run: 1353 passed, 1 failed, 1 ignored; the failure, `pty_smoke::interposer_passes_a_paste_with_escapes_whole`, passed rerun alone. The run before the last CLI edit: 1354 passed, 0 failed, exit 0 |
| `cargo fmt --check` | - | exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 |
| `npm run typecheck` (runtime) | - | exit 0 |
| `node $B --help \| wc -l` | 189 on `f5f7317da10` (181 when the spec was written) | 20 |
| Bots canaries (every case through `typedGold`) | 84 of 86; `schedule-and-status-names-no-bot-phrase` and `out-of-domain-in-word-drain-bottleneck` fail | 88 of 90; the same two fail |
| Advisor regression fixtures | 88/88, top-1 1.0, P0 24/24, bridge FP 0 | 88/88, top-1 1.0, P0 24/24, bridge FP 0 |
| Advisor bridge, binding and route-gate tests | - | 3 files, 49 passed |
| `derive-command-bridges.cjs --check` | - | `fresh`, exit 0 |
| `validate_document.py` on the eight changed markdown files | - | exit 0 each |
| BOT-202 and BOT-203 by hand | - | every expected line seen |
| `setup channel telegram --check --json` vs `channel setup ...` on a temp checkout | - | both exit 1, identical stdout |

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | An alias adds under 5 ms on `status --json` | `aliasNotice` costs 0.00025 ms per call, over 10,000 calls | Pass |
| NFR-S01 | Notices never reach stdout | `cli-verb-aliases.vitest.ts` compares stdout with and without the notice | Pass |
| NFR-R01 | Installed job forms print no notice, pinned by a test | the job-forms case runs all five | Pass |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **AC-002 was reworded.** It first asked an old name to print what the new form prints. The operator answered "Keep own output" on 2026-12-12, so AC-002 and REQ-002 now read: stdout and exit status equal the same call's without the notice. The answer is D011 in the parent decision record, amending D006.
2. **Advisor fixtures not extended.** The skill advisor finds no skill for `bots list` today, because its graph reads the hub's `graph-metadata.json`. Adding the phrase there needs a skill graph rebuild, which rewrites a shared generated file, so it is left for 008 or a merge step. The hub's own router does route both phrases.
3. **The status, activity and inbox documents still print `version: 1`.** Only `runs`, `runs show` and `routines` read `PAYLOAD_CONTRACT`; the screen accepts any version up to its own, so nothing breaks, but the number in those documents does not move with the contract.
4. **/bots:schedule reads `bots status`** for a channel's listener line, which `bots list` does not carry, so that route's output carries the old-name notice.
5. **A `setup channel` refusal names `channel setup`**, because both forms share the channel parser's messages.
<!-- /ANCHOR:limitations -->

---

6. **`interposer_passes_a_paste_with_escapes_whole` is load-sensitive.** It failed once in the final whole cargo run ("a report inside a paste re-themed the frame") and passed rerun alone. 001 recorded the same test failing once under load. This phase changed no screen code beyond the contract number. Read as load-sensitive, not confirmed: an idle-machine whole run would confirm it.

## Seams for the Merge

| Seam | Where | What the merge must do |
|------|-------|------------------------|
| Crate contract | `bots-tui/src/lib.rs` `CONTRACT`, `src/cli/mod.rs` `newer_version_is_a_failed_read` | Keep `CONTRACT = 2` whichever phase's `lib.rs` wins; no other crate change was made |
| Screen argv | `bots-tui/src/cli/argv.rs` | Untouched. The in-tree screen still calls the old reads with `--json`, which print no notice, so it works until 005 moves it to `list` and `show` |
| `--theme` and light | `bots.cjs` `UI_THEMES` and the `ui` usage lines | Untouched; 002 removes light there |
| Trigger index | `system-spec-kit/runtime/data/trigger-index.json` | Rebuilt by CI on push, or by `generate-trigger-index.mjs` once after the last merge |

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| An alias runs the new form (plan Data Flow) | An old read runs itself and prints a notice | Operator answer "Keep own output", 2026-12-12, D011 |
| Advisor fixtures gain `bots list` | Canaries gain four cases; advisor fixtures unchanged | Known Limitations 2 |
| T011 rebuilds the committed trigger index | Built into the scratch folder and looked up with `--index` | Key Decisions, last row |
| Files to Change | Also the crate's `lib.rs` and `cli/mod.rs`, `command-metadata.json`, the generated bridges, and five existing tests | The screen must speak the new contract, the advisor's bridge copy follows the command, and each test pinned the old number, text or ownership |
| Predecessor 005 lands first | Built in parallel from `f5f7317da10` | The coordinator's brief; the old reads stay silent under `--json`, so the current screen keeps working |
