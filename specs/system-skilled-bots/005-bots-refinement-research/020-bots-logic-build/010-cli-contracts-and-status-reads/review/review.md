---
title: "Review: 010-cli-contracts-and-status-reads"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "010-cli-contracts-and-status-reads review"
importance_tier: "normal"
contextType: "general"
---
# Review: 010-cli-contracts-and-status-reads

First pass: `git diff 4507185e285..HEAD` (`de228a7996d`) in the build worktree `718-r020-010`. Lens: sk-code review mode (`sk-code-review/references/review-core.md` severity, reach and documentation-drift rules), judged against `spec.md` REQ-001 to REQ-006, NFR-S01 and NFR-R01, and `acceptance-criteria.md` AC-001 to AC-007. I read the whole diff and the parts of `bots.cjs` it touches (parser, `usageExit`, `main`, the five verbs, the crash handler).

## Findings

| ID | Severity | Status | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|--------|-----------|---------------|----------------|---------------|
| F-01 | P2 | Open | `.skilled/bin/bots.cjs:631`, `:634`, `:3728` (with `usageDetail` at `:482`) | The usage object filters only the `unknown ...:` and `unexpected argument:` echo forms. Two other usage messages echo an option value in full, whatever its shape. Probed: `bots inbox --json --with sk-live-abc` prints `"detail":"--with names status, activity or routines: sk-live-abc"`, and `bots status --unregister hunter-two-secret --json` prints `"detail":"--unregister takes owner/name: hunter-two-secret"`. `implementation-summary.md:139` marks NFR-S01 ("never echoes a secret value passed as an argument") as Pass. | The NFR claim is broader than the code. Reach is weak: `--with` takes view names and `--unregister` takes `owner/name`, and no caller puts a secret there. The prose form echoes the same value on stderr, and it did so before this change. That is why I rated it P2. | Route these two messages through the same filter (for example, `usageDetail` could also strip the text after the last `: ` when that text came from an option value). Or narrow the NFR-S01 row to the forms the test covers. |
| F-02 | P2 | Open, accepted risk | `.skilled/bin/bots.cjs:442-443` | Rated as asked: `PLAIN_WORD` echoes any token of lower-case letters in 1 to 4 dash-joined parts, each up to 32 letters. Probed: `bots run mybot hunter-two --json` gives `"detail":"unexpected argument: hunter-two"`. A diceware passphrase such as `correct-horse-battery-staple` matches. | Real API tokens (`ghp_`, `sk-`, `xoxb-`, `pk_`, hex, base64) carry a digit, an upper-case letter or an underscore, so they are never echoed. The path where a secret is most likely to be pasted, `bots secret set NAME <value> --json`, refuses `secret takes no --json` first and echoes nothing (probed). That leaves a passphrase-shaped secret pasted into an id slot of a `--json` call. Low reach, so P2. The builder states it as known limitation 2. | Keep, or tighten to one or two parts, which still covers every option and action name the CLI uses. Echoing only words the CLI knows (option names from `KNOWN_OPTIONS`, verbs from `VERB_SPECS`) would close it completely. |
| F-03 | P2 | Open | `.skilled/bin/bots.cjs:4652` vs `:1137`, `:1166`, `:1237`, `:3958`, `:4603` | Under `--json`, refusals of the five write verbs arrive in three shapes. `run` prints a refused run as its run document on stdout (`kind: refused`, exit 4). An identity mismatch before the run, and the refusals of `answer`, `enqueue`, `stop` and `schedule preview`, are a `{version, reason, class, detail}` object on stderr. A usage error is `{version, ok:false, refusal:'usage', detail}` on stdout. `enqueue` exits 2 in two of these shapes: a request-shape refusal goes to stderr, a usage error to stdout. The success documents carry no `ok` field, so a usage object and a document are told apart only by `refusal` or the exit code. | Each verb still prints one document, so REQ-005 is met. The spec names stdout for the usage object. A script, and the screen work that builds on these shapes, has to branch on the stream as well as the exit code. | Write the three shapes down in one place (the `help all` exit block or `run-queue-and-answer.md`), or give every success document `ok: true` so stdout alone tells them apart. |
| F-04 | P2 | Open | `.skilled/bin/bots.cjs:4775-4781` | Exit 70 covers only an error that rejects `main()`'s promise. An error thrown in a callback outside that chain (timer, stream or socket handler in `chat`, `channel listen` or `intake listen`), or an unhandled rejection, still takes Node's default exit 1. That is the run-failure code. | REQ-002 says an uncaught error exits with the internal-error code. Every reader I found treats 1 and 70 alike (both non-zero), so nothing misbehaves today. The gap only means "70 means crash" is not total. | Add `process.on('uncaughtException')` and `process.on('unhandledRejection')` handlers that write the same one line and exit 70. |
| F-05 | P2 | Open | `.skilled/skills/system-skilled-bots/feature-catalog/foundations/cli-short-help-and-aliases.md:25` | The doc still says "`bots <verb> --help` prints the full list too". It now prints only that verb's lines (REQ-004). The new `help <verb>` form is not named there, or in the BOT-202 playbook. | Descriptive drift. A reader who runs it sees less than the doc promises, but takes no wrong action. review-core's drift rule could allow P1 for user-visible behavior a reviewer checks by running it, but no playbook step checks this sentence, so I rated it P2. | Change the sentence to "`bots help <verb>` and `bots <verb> --help` print that verb's lines of the full help", and add the line to the catalog's feature list. |
| F-06 | P2 | Open | `specs/.../010-cli-contracts-and-status-reads/scratch/human-output.txt`, `implementation-summary.md` verification row | The builder's snapshot is 11 calls of the five touched verbs plus two usage errors. The script that made it is not committed, so the "diff prints nothing" claim cannot be rerun. It does not cover a failed run, a refused run, `enqueue --git-commit` rows, a live `stop` or the other verbs. | AC-002 and the operator's "keep own output" rule cover every existing verb. My own probe (below) closes the gap, so the outcome holds, but the evidence in the packet is narrower than its claim. | Commit the snapshot script under `scratch/`, or cite the wider probe. |
| F-07 | P2 | Open, documented | `bots-tui/src/cli/read.rs:96-101`, `cli/parse.rs:176-178` | Under `--json` a usage error leaves stderr empty, so the screen's read-error line drops from `bots: unknown option: --x` to `bots-ui: <call> exited 2`. The screen sends `--json` on every read. | Reach is only screen and CLI version skew (a newer screen sends a flag an older CLI lacks), and the builder records it as known limitation 3. | When phase 014 touches `read.rs`, read the usage object from stdout on exit 2. |

No P0 or P1 findings.

## What I verified and how

### Acceptance criteria
- **AC-001, Met.** `inbox --json --bogus` prints one stdout line `{"version":1,"ok":false,"refusal":"usage","detail":"unknown option: --bogus"}`, stderr is empty and the exit is 2 (vitest case, plus manual probes under a throwaway `SKILLED_BOTS_STATE_ROOT`, `HOME` and `XDG_STATE_HOME`). `bots --json` with no verb gives the object too. Base already refused that call as `no verb given`, so no script that worked before breaks.
- **AC-002, Met (by my probe).** See "Keep own output" below.
- **AC-003, Met.** The crash case makes the state root a file, and `status --json` exits 70 with one stderr line. On the base this case would exit 1, so the test fails if the change is reverted. See F-04 for the process-level gap.
- **AC-004, Met.** See "Exit-code readers" below.
- **AC-005, Met.** For every key of `VERB_SPECS`, `help <verb>` and `<verb> --help` print the same non-empty line count, exit 0, and touch no state.
- **AC-006, Met.** `run`, `answer`, `enqueue`, `stop` and `schedule preview` with `--json` each print one stdout line that parses (cli-run cases). On the base each would be refused as an unknown option, so the cases fail on revert. `schedule install` and `uninstall` refuse `--json` as a usage error. Refusal shapes: see F-03.
- **AC-007, Met.** The allowlist holds the six reads, and the hub-routing test fails on revert. Write-freedom: see below.

### Keep own output (byte-identity, base vs head)
I copied base `bots.cjs` (`git show 4507185e285:...`) and head `bots.cjs` into the scratchpad. In both I made the same edit: `__dirname` became the worktree's `.skilled/bin`, so both load the same, unchanged runtime. `git diff --stat 4507185e285..HEAD` shows no change under `runtime/lib` or `scripts`. I ran 62 calls in sequence on two identical `botWorld` worlds, each with a cron bot and `gitHookTrigger` set. I normalized only temp paths, run ids, request ids, timestamps and hex. The calls:
- the short help, `--help`, bare `bots`, an unknown verb and several usage errors;
- `list`, `status`, `inbox`, `inbox --all`, `activity` and `routines`, before and after runs;
- `runs`, `grants list`, `channel list`, `remember --list`, `workflow check`, `secret list`, `setup --check` and `show <bot>` (two bots);
- `schedule preview` for a cron bot, a manual bot, a missing bot and `drain`;
- `run` completed, failed (exit 1), refused and parked;
- `enqueue` new, duplicate, missing key and unknown bot, and `enqueue --git-commit`;
- `answer` refused, enqueued and a grant refusal, and `grants revoke`;
- `stop` with no run and on an unknown bot;
- `disable`, `enable`, `pause` and `resume`;
- `remember`, then `remember --list`, `chat --list` and `drain`.

Result: 57 of 62 byte-identical. The 5 that differ are the intended changes: `enable x --json` and `schedule install weekday --json` (usage object instead of prose), and `help run`, `help nope` and `help all x` (per-verb help). The live-run `stop` prose and the `--git-commit` rows were not exercised. I checked them by reading: their prose lines sit unchanged inside `if (!json)`, and `refused` is now computed with `.some` over the same rows.

### Exit-code readers (exit 1 to 70)
I widened the survey past `scratch/exit-readers.md`. Searches:
- `rg --hidden` (and `-L` through the runtime mirror symlinks) for `bots.cjs` in every non-doc file outside `specs/`;
- the crate for `status.code()`, `Exited(` and numeric match arms;
- `runtime/lib` and `scripts` for `status === 1`.

New readers found beyond the builder's 15:
- `.skilled/commands/doctor/_routes.yaml:732`: `setup --check --json`, where 1 means a step is left. A crash used to read as "a step is left" and now falls outside that, which is better.
- `.github/workflows/bots-runtime.yml`: runs the suites only.
- `workflowVerb`: reads `bot-check.cjs`'s exit, not bots'.

No hook, deep-loop or doctor script, and no CI job, spawns `bots.cjs` and treats 1 specially. In the crate:
- `cli/write.rs:461-486` maps 2 and 4 to refused, 0 and 6 to sent and 5 to parked. Any other code is a sent message with an exit line, so 70 lands where a crash's 1 did.
- `update/chat.rs:981-985` no longer announces a crash as a failed run, which is the intent.
- `cli/read.rs` and `cli/parse.rs:206` treat any non-zero code alike.

The post-commit leg (`post-commit:157-167`), launchd `KeepAlive`, systemd `Restart=on-failure` and `status.ts` `lastExitCode !== 0` are all zero vs non-zero. Verdict: no reader breaks.

### /bots:status allowlist is write-free
Probe: a full snapshot of path, type, size, mtime and ctime for files and folders. Folders are included, so a lock file created and removed shows up as a parent mtime change. The roots were the pinned `SKILLED_BOTS_STATE_ROOT`, the XDG state home, `HOME`, the checkout (with `.git`) and the Skilled tree, taken before and after each call. The calls, plain and with `--json`: `runs`, `runs --all`, `runs show <id>`, `runs show <id> --all`, `grants list`, `channel list`, `remember --list`, `remember --list --bot manual-ok`, `workflow check`, `help runs` and `help`. Three world states: a finished run; a fresh world with no state root on disk; and a finished run with every `*index*` and `*.lock` file under the state root removed (none existed after a run, so this matched the first). Result: all 56 calls clean, exit 0, with no new, changed or removed entry. The only writes outside the roots are tsx's compile cache in the world's `TMPDIR`. Every runtime-loading verb makes those, `list` and `show` included, and they are not checkout or bot state. Prefix scope: `runs` accepts only `show <id>` as a sub-action. `remember --list` refuses `--forget`, a fact, `--type` and `--as`. `grants list`, `channel list` and `workflow check` refuse extra arguments. So no allowlisted prefix completes to a write.

### Compiled-routing manifest
- `compiled-route-manifest.cjs freshness --hub system-skilled-bots` in 718 prints `fresh: true`, with `currentPolicyHash` equal to the manifest's `99e973a9...`, exit 0. The bytes keep the canonical one-line serializer format of the base file.
- I could not reproduce `refresh` in a sandbox. A copied runtime root under `/tmp` returned `compile-error`, so the bytes alone cannot prove tool versus hand provenance. They are exactly what the tool's freshness check accepts.
- `refreshCanonicalManifestUnlocked` writes only the promoted path (`.skilled/bin/lib/compiled-routing/...`). So the copy under `specs/sk-doc/z_archive/.../015-router-unification-program/` is not the tool's output, but it is appropriate. That folder is `AUTHORED_PROGRAM_DIR` in `compiled-route-layout.cjs`, the authored source `compiled-route-sync.cjs --check` compares against. The sync tool's own failure text says "copy a re-minted activation manifest back to its authored path". `cmp` shows the two copies are identical.
- Pre-existing failure, confirmed on the integration branch at `ade17bc30d6` (679, read-only, `git status` unchanged before and after). `compiled-route-sync.cjs --check` exits 1 listing the same 2 files (`004-system-cli-orchestration/harness/build-artifacts.cjs`, `011-system-skilled-bots/fixtures/canary-cases.v1.json`). `node --test .skilled/bin/tests/compiled-route-manifest.test.cjs` gives 47 of 48 passed, with the one failure the sync round trip on those same 2 files. In 718, `--check` lists the same 2 and no third.

### Tests and typecheck (run in 718, read-only)
- From `runtime/`: `npx vitest run --no-coverage tests/cli-json-error.vitest.ts tests/cli-logic.vitest.ts tests/cli-run.vitest.ts tests/command-assets.vitest.ts tests/hub-routing.vitest.ts` printed `Test Files 5 passed (5)`, `Tests 103 passed (103)`, exit 0.
- `npm run typecheck` exited 0.
- I did not run the whole suite or `cargo test`. The crate is untouched.

### Other checks
- Comment hygiene: `rg` over the added lines under `.skilled` for spec paths, phase numbers and task, REQ, AC, NFR or ADR ids prints nothing.
- Security: the usage object is built from the parse message only. It never widens a permission. The status mode keeps `mutatesWorkspace: false` and forbids Write and Edit.
- Every probe ran under throwaway roots: the `botWorld` temp folders (cleaned) and `mktemp` folders for the manual `bots` calls (removed). None of them touched the operator's state.

COUNTS p0=0 p1=0
