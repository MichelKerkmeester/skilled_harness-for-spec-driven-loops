---
title: "Implementation Summary: Phase 10: cli-contracts-and-status-reads"
description: "Under --json a usage error is now one usage refusal object on stdout, a crash exits 70 instead of a run failure's 1, every verb answers its own help, run, answer, enqueue, stop and schedule preview print one JSON document, and /bots:status may run the six pure reads."
trigger_phrases:
  - "cli contracts and status reads summary"
  - "bots usage refusal object"
  - "bots internal error exit 70"
  - "bots status pure reads allowlist"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/010-cli-contracts-and-status-reads"
    last_updated_at: "2026-12-13T05:50:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the CLI contracts and the widened status allowlist and recorded the evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/bin/bots.cjs"
      - ".skilled/skills/system-skilled-bots/mode-registry.json"
      - ".skilled/commands/bots/status.md"
      - ".skilled/commands/bots/assets/bots-status-auto.yaml"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-010"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core + level2-verify | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 010-cli-contracts-and-status-reads |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base** | `4507185e285` (integration head with children 001 to 006) |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Under `--json`, a usage error now prints one `{"version":1,"ok":false,"refusal":"usage","detail":...}` object on stdout, nothing on stderr, and still exits 2. Without `--json` the prose line and the short help are unchanged. `bots --json` with no verb gets the object too, not the screen. The flag is read from the raw arguments before the parser runs, so a call the parser refuses still gets the machine form, and a bare `--` ends the scan. Every value a usage message echoes from what was typed, an unknown option or verb, a stray argument or an option's value such as `--with` or `--unregister` takes, reads `<value>` in the object unless it is a word the full help itself uses: a verb, an action, an option name or a listed value such as a channel name. `--token=<secret>` reads `unknown option: --token=<value>`, `bots inbox --json --bogus` reads `unknown option: <value>`, and `schedule install x --json` still reads `schedule install takes no --json`.

An error nothing caught now exits 70, the sysexits software-error code, and prints one stderr line, the first line of its message. A run failure keeps 1. That holds for an error that rejects main's promise and for one outside it: a throw in a timer, stream or socket callback, or a rejection nobody awaits, reaches an `uncaughtException` or `unhandledRejection` handler that writes the same line and exits 70. `bots help all` names 70 in its exit table and says where a usage refusal goes under `--json`.

`bots help <verb>` and `bots <verb> --help` print that verb's entries from the full help and exit 0, every form of a verb with several (`grants list` and `grants revoke`). `bots help <word>` for a word that is no verb exits 2 with `unknown verb`.

`run`, `answer`, `enqueue`, `stop` and `schedule preview` take `--json` and print one document on stdout. Their refusals under `--json` are the existing one object on stderr. `schedule install` and `uninstall` refuse `--json` as a usage error.

| Verb | Document |
|------|----------|
| `run` | `{version, botId, kind, exit, runId, reason, class, detail, itemId}` for every outcome, a refused run included |
| `answer` | `{version, itemId, status, requestId, kind, grant, installedSkill}`, the grant in the `grants list --json` row shape |
| `enqueue` | `{version, requests: [{botId, ok, status, requestId}]}`, one row per bot for `--git-commit`, a refused bot as `{botId, ok: false, reason, class, detail}` |
| `stop` | `{version, botId, leftovers: [{runId, pid, ended}], runs: [{runId, ended, reason}]}`, the reason read from the run record |
| `schedule preview` | `{version, botId, starts, expression, zone, slots: [{at, local}]}` |

The `/bots:status` allowlist in `mode-registry.json` gains `runs`, `grants list`, `channel list`, `remember --list`, `workflow check` and `help`. The status workflows name each read with its flags, and the router, the presentation, the status mode's SKILL.md and README name them. A test runs each added read, plain and with `--json`, on a world with a finished run in it and finds no file under the state root, the home or the checkout changed.

The operator's rule that an old verb keeps its own output is now a standing test. `cli-golden-output.vitest.ts` runs 57 plain calls of the main verbs and their common refusals, in order, on one throwaway world with its own `SKILLED_BOTS_STATE_ROOT`, `HOME` and `TZ=UTC`, and compares each call's stdout, stderr and exit with `tests/fixtures/golden/cli-plain-output.txt`. It normalises only temp paths, the OS user, run and request ids, hashes, timestamps, dates, durations, git's default branch name and a memory file's byte count, which holds the user's name. `BOTS_GOLDEN_UPDATE=1` rewrites the file for a change meant to alter an output.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/bin/bots.cjs` | Modified | Usage refusal object, exit 70, per-verb help, `--json` on five verbs, the usage text |
| `.skilled/skills/system-skilled-bots/mode-registry.json` | Modified | The status mode's allowlist |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/system-skilled-bots/manifest.json` and its authored copy under `specs/sk-doc/z_archive/.../013-live-activation/` | Modified | Refreshed to the registry's new policy hash, so the hub keeps serving compiled routing |
| `.skilled/commands/bots/status.md`, `assets/bots-status-auto.yaml`, `assets/bots-status-confirm.yaml`, `assets/bots-status-presentation.txt` | Modified | The pure reads as status views |
| `.skilled/commands/bots/assets/bots-run-auto.yaml`, `bots-run-confirm.yaml` | Modified | Exit 70 named and ending with STATUS=FAIL |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/run-queue-and-answer.md`, `USER-GUIDE.md` | Modified | One exit-table row for 70 |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/SKILL.md`, `README.md` | Modified | The pure reads the mode may run |
| `runtime/tests/cli-json-error.vitest.ts` | Modified | Usage object, no echoed token, internal-error exit, the exit table |
| `runtime/tests/cli-logic.vitest.ts` | Modified | Verb help |
| `runtime/tests/cli-run.vitest.ts` | Modified | One `--json` case per write verb; the `--with` refusal case now expects the usage object under `--json` |
| `runtime/tests/command-assets.vitest.ts` | Modified | `runs` owned by the status route, `help` calls checked, waivers for the new `--json` options |
| `runtime/tests/hub-routing.vitest.ts` | Modified | The allowlist holds the six reads, and each one writes nothing |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The exit-code readers were surveyed first (`scratch/exit-readers.md`), and the human output of the five write verbs was snapshotted on a throwaway state root (`scratch/human-output.txt`, made by a script that pins `SKILLED_BOTS_STATE_ROOT`, `HOME` and `XDG_STATE_HOME` to a temp folder). Each change then landed with its tests, the snapshot was taken again and compared, and the targeted test files and the typecheck ran from the final state.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| 70 for an uncaught error | The sysexits software-error code, far from the 0 to 6 the CLI already uses, and the code the spec proposes |
| The usage object on stdout | The spec names stdout. Every other `--json` refusal stays one object on stderr, so a script reads stdout for a usage refusal and stderr for the others |
| `version: 1` in the usage object | Every other document the CLI prints carries it |
| Echo only words the help uses | A pasted token lands where an option, an id or a value belongs, and a JSON refusal goes to logs, so a typed value is echoed only when the full help names it. A shape rule (lower-case words) still echoed a dash-joined passphrase, so the vocabulary replaced it. The prose keeps the full echo for the person who typed it |
| Process handlers for a crash outside main | A callback or an unawaited rejection never reaches main's promise, and Node's own exit for it is 1, the run-failure code |
| A golden file, not a list of asserted lines | One file holds every call's whole output, so a change anywhere in it fails, and a deliberate change is one regenerated file to review |
| Refusals of the five verbs use the existing stderr object | It keeps one refusal shape for every verb that already had `--json` |
| `runs` moves from CLI-only to the status route in the asset test | The status workflows now run it |
| Refresh the compiled-routing manifest | The resolver drops a hub to legacy routing when its manifest's policy hash no longer matches the hub's sources, and the allowlist is one of them |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Targeted runtime tests | The 33 files that load the CLI by name: 1040 passed at the base, 1048 passed and 0 failed after (+3 in cli-logic, +5 in cli-run). 15 more files that run the CLI through the test helpers: 240 passed, 0 failed after, cli-json-error 5 to 12 and hub-routing 2 to 4 and the other 13 unchanged in count. In all 48 files, 1288 passed, 0 failed |
| `npm run typecheck` | exit 0 before and after |
| Human output of run, answer, enqueue, stop, schedule preview and two usage errors | `diff` of the setup snapshot and the final run prints nothing |
| `cargo test --locked --no-fail-fast` | `cargo test --locked --no-fail-fast` 1311 passed, 0 failed, 1 ignored, as at the base |
| Compiled routing freshness | `compiled-route-manifest.cjs freshness` reads `fresh` after the refresh; `compiled-route-sync.cjs --check` lists the 2 out-of-sync files it listed at the base and no third |
| Comment hygiene | `git diff -U0 <base> -- .skilled \| rg '^\+.*(020-\|[Pp]hase [0-9]\|T0[0-9]{2}\|REQ-0)'` prints nothing |

The `-t` filters the tasks name: `cli-json-error.vitest.ts -t usage` 5 passed, 0 failed; `-t internal` 2 passed, 0 failed; `cli-logic.vitest.ts -t 'verb help'` 3 passed, 0 failed; `cli-run.vitest.ts -t json` 6 passed, 0 failed (one case per write verb plus the existing inbox grant row); `hub-routing.vitest.ts` 4 passed, 0 failed; `command-assets.vitest.ts` 9 passed, 0 failed.
<!-- /ANCHOR:verification -->

---

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | A usage refusal as fast as today's usage error | The object is written by the same `usageExit` before the runtime loads, with no extra read | Pass |
| NFR-S01 | A JSON refusal never echoes a secret argument | For usage refusals: three stand-in secrets (with a digit, dash-joined, a four-word passphrase) are passed as `--token=<secret>`, as `--<secret>`, as a stray argument, as the verb, as the `--with` value, inside a `--with` list, as a channel sub-verb, as a help word and as the `--unregister` value, and no object contains one. A secret that is itself a word the help uses, such as `telegram`, would be echoed. The other `--json` refusals (`{reason, class, detail}` on stderr) carry the runtime's own detail and are not covered by this check | Pass |
| NFR-R01 | Every --json refusal parses | Every new case parses stdout or stderr with `JSON.parse` | Pass |

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The bars before the parser stay prose.** The setup, intake, workflow and grants bars and the `child-write-refused` lines print prose with exit 2 under `--json` too. They are refusals of a bot child's write, not usage errors, and they run before any argument is read.
2. **A typed value that is a help word is echoed.** The usage object echoes a value the full help names, such as `status` or `telegram`, so a secret that is one of those words would show. No real credential is one.
3. **The screen's read error loses its stderr line for a usage error.** Under `--json` a usage error leaves stderr empty, so the screen's read error falls back to `bots-ui: <call> exited 2`. The screen builds its argv itself, so it never sends one.
4. **A crash's partial document.** A crash while a document is being printed may leave part of it on stdout; the exit code and the stderr line say it crashed.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| `npx vitest run --no-coverage` on the whole runtime suite | The CLI-loading files and `hub-routing.vitest.ts` only | The build brief bars the whole suite in a builder worktree; the coordinator's merge run is that gate |
| `cargo test`, fmt and clippy for crate readers | `cargo test` run once before and once after; fmt and clippy not run | The survey found no crate reader to change, so the crate is untouched |
| Files to Change named no routing manifest, run reference or user guide | The compiled-routing manifest, `run-queue-and-answer.md` and `USER-GUIDE.md` changed | The allowlist is a source of the hub's routing policy hash, and the run workflows read their exit table from the reference |
| `/bots:status` docs only | The status workflows and presentation gained the pure reads too | The router says the workflow steps hold the route to its reads, so the reads had to be steps |

## Seams for the merge

- The compiled-routing manifest of `system-skilled-bots` carries the policy hash of this child's `mode-registry.json`. A sibling that also edits that registry, `hub-router.json` or the hub's `SKILL.md` must refresh the manifest again after the merge: `node .skilled/bin/compiled-route-manifest.cjs refresh --hub system-skilled-bots --skill-root .skilled/skills/system-skilled-bots`, then copy it to its authored path.
- `compiled-route-sync.cjs --check` already reports 2 out-of-sync files at the base (`004-system-cli-orchestration/harness/build-artifacts.cjs` and `011-system-skilled-bots/fixtures/canary-cases.v1.json`), so `compiled-route-manifest.test.cjs` fails its sync round trip on those 2 files after this change (47 of 48 passed). Both files differ from their authored copies at the base too, so the same failure is expected there; it was not run at the base.
- The screen work that reads these documents builds on the shapes in the table above.
