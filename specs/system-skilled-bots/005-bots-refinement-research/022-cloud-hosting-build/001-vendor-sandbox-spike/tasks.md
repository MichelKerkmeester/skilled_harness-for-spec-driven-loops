---
title: "Tasks: Phase 1: vendor-sandbox-spike"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "vendor sandbox spike tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: vendor-sandbox-spike

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `T` is `$R/tests`. `S` is `.skilled/skills/system-skilled-bots`. `B` is `.skilled/bin/bots.cjs`, the CLI. `D` is `.skilled/skills/system-deep-loop/runtime`. Run every verify command from the worktree root with these set; a `npx vitest` command runs from `$R`, or from `$D` where the task names it. No task calls a real vendor account, a real GitHub App or a real VM: every external surface is a fake on loopback or a stub binary placed first on `PATH`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baselines before any edit (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and its passed count is written in `goal.md` section 4 as `Baseline`. Evidence: on base `54a8389784c` the suite printed 2 failed, 2027 passed (2029), 107 files, exit 1. Both failures are load timeouts in untouched files (`queue-property` at 120 s, a `race` hook at 10 s) at a load average near 15, so 0 failed did not hold on this host before any edit. Recorded in `goal.md` section 4.
- [x] T002 Copy the documented vendor shapes into the two fakes (`$S/scripts/cloud-spike-fakes/`). Verify: `$S/scripts/cloud-spike-fakes/claude -p x --cloud s1 --output-format json` prints a JSON object with `ok`, `session_id` and `url`. Evidence: printed `{"ok":true,"session_id":"session_01FAKECLOUDSPIKE0001","url":"https://claude.ai/code/session_01FAKECLOUDSPIKE0001"}`, exit 0. The fakes moved out of `scripts/fixtures/` because `bot-check.vitest.ts` requires that folder to hold only bot-check fixtures (see `goal.md` deviations).
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the harness with the claude adapter and the live switch (`$S/scripts/cloud-spike.cjs`). Verify: with the fakes first on PATH, `node $S/scripts/cloud-spike.cjs --vendor claude --task noop` exits 0 and prints `"finished":true`. Evidence: with `BOTS_SPIKE_REPLY_DIR` set, exit 0 and `"state":"done","finished":true,"completion":"reply-file"`. Without it, exit 4 and `"state":"started","finished":false`, because the Claude CLI has no status call (see `goal.md` deviations).
- [x] T004 Add the codex adapter (`$S/scripts/cloud-spike.cjs`). Verify: the same command with `--vendor codex` exits 0 and prints a non-empty `id`. Evidence: with `--codex-env env-fake`, exit 0, `"id":"task_e_fakecloudspike0001"`, `"polls":2`, `"state":"done"`.
- [x] T005 Add the routine adapter that reads its URL and token from the environment (`$S/scripts/cloud-spike.cjs`). Verify: against a loopback fake, `--vendor routine` exits 0 and its output holds no copy of the token. Evidence: the test `fires with the bearer and beta header and never prints the token` passes, and a 401 that echoes the token is scrubbed; with the scrub removed that second case fails.
- [x] T006 Add the test file with one case per vendor, the live refusal and the missing binary (`$T/cloud-spike.vitest.ts`). Verify: `(cd $R && npx vitest run tests/cloud-spike.vitest.ts)` prints 0 failed. Evidence: 11 passed (11), 1 file, exit 0.
- [x] T007 Document the harness and `--live` (`$S/scripts/README.md`). Verify: `rg -n -- "--live" $S/scripts/README.md` prints one line. Evidence: one line, `47:` the `cloud-spike.cjs` key-files row.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Check the live switch refuses a real binary (`$S/scripts/cloud-spike.cjs`). Verify: with an executable named `claude` outside the fixtures folder first on PATH, the harness without `--live` exits 2. Evidence: exit 2 with one stderr line `cloud-spike: refused: <tmp>/claude is not a spike fake; pass --live to call a real vendor CLI`, and the stand-in's marker file was never written.
- [x] T009 Run the whole gates (`$R`). Verify: `(cd $R && npx vitest run --no-coverage)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0. Earlier run: The suite printed 2 failed, 2038 passed (2040), 108 files, exit 1. The 11 new tests pass. The two failures are the baseline's: the same `queue-property` test timing out at 120 s and the same `race` hook timing out at 10 s, at a load average near 11. Rerun alone once, both files failed again the same way (2 failed, 3 passed of 5, exit 1) at a load average near 10. Delta against the baseline: +1 file, +11 tests, +11 passed, failures unchanged at 2.
- [x] T010 Check the whole diff for bypass flags and ephemeral labels (all changed files). Verify: `git diff -U0 | rg -n -i '^\+.*(dangerously|bypassPermissions|skip-permissions|yolo|022-|T0[0-9]{2})'` prints nothing. Evidence: run over the code diff under `.skilled/skills/system-skilled-bots` with the new files added as intent-to-add, rg exit 1, no line. The spec docs are left out because their own folder path holds `022-`.
- [x] T011 Refuse any trigger redirect and trust loopback by address (`$S/scripts/cloud-spike.cjs`). Verify: a loopback trigger answering 307 to `[::ffff:127.0.0.1]` exits 2 and the redirect target is never reached; a `localhost` trigger exits 2 unreached. Evidence: both cases pass; both fail against the previous harness.
- [x] T012 Report `started-unknown` (exit 5) once a vendor task may exist (`$S/scripts/cloud-spike.cjs`, `plan.md` section 3). Verify: `FAKE_CODEX_FINAL=BOGUS`, `FAKE_CODEX_BAD_URL=1`, `FAKE_CLOUD_BAD_ID=1` and a 2xx trigger answer without a session id each exit 5 with the id or URL kept. Evidence: four cases pass (`polls: 1` and the task id kept for BOGUS); all four fail against the previous harness. The plan mapping names the new state and its exit code.
- [x] T013 Scrub encoded token forms, keep the token from vendor CLIs, pass dash-led tasks safely, record the binary (`$S/scripts/cloud-spike.cjs`, both fakes). Verify: a token with `"`, `\`, `/` and `+` echoed raw, JSON-escaped, URL-encoded and base64 never prints; both fakes record an empty token and the dash-led task text; `--live` with the fakes first exits 2; the happy result names `binary`, `fake: true`, `live: false`. Evidence: the five cases pass and fail against the previous harness.
- [x] T014 Cite the exact source for the setup-token claim (`implementation-summary.md`, `goal.md`) and reword the Stop-hook comment as documented for self-hosted runners. Verify: `rg -n "Ephemeral CI runners" implementation-summary.md goal.md` prints a line in each. Evidence: one line in each.
- [x] T015 Report a start that went out and then failed as `started-unknown`, with a `sent` field (`$S/scripts/cloud-spike.cjs`, `plan.md` section 3). Verify: a fake `claude` that prints its session and hangs, a loopback trigger that receives the POST and never answers, and one that sends 2xx headers then drops each exit 5 with `sent: true`; a refused connection exits 3 with `sent: false`. Evidence: the four cases pass with `--call-seconds 0.5`; the plan mapping keys 008 on `sent` and `state`.
- [x] T016 Bind the Codex environment id to `--env=` and check it against the id pattern (`$S/scripts/cloud-spike.cjs`, fake `codex`). Verify: `--codex-env=-env-fake` reaches the fake as the env id, and `--codex-env 'env fake;x'` exits 2. Evidence: both cases pass.
- [x] T017 Keep a run `unavailable` after sending only on proof of rejection, and keep any printed id (`$S/scripts/cloud-spike.cjs`, both fakes, `plan.md` section 3). Verify: a session printed then exit 1, a session printed then SIGSEGV, a task URL printed then exit 1, and a 502 naming a session each exit 5 with the id kept; a 401, a Claude `ok: false` line and a Codex exit 2 each exit 3 with `sent: true`. Evidence: the seven cases pass; the four probes fail against the previous harness. The plan mapping is now an outcome table.
- [x] T018 Set the `sent` marker just before the spawn or the request, and read it in the catch-all (`$S/scripts/cloud-spike.cjs`). Verify: by reading `main`, since no known path throws after the start goes out. Evidence: the catch reports `started-unknown` with `sent: true` once the marker is set.
- [x] T019 Report failures before sending as `unavailable` with `sent: false` (`$S/scripts/cloud-spike.cjs`). Verify: a token with a control character, https to a plain loopback server and the blocked port 6000 each exit 3 with `sent: false`, and the loopback server gets no request. Evidence: the three cases pass and fail against the previous harness.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: T001 to T009 read `[x]`.
- [x] No `[B]` blocked tasks remaining
- [x] Every success criterion in `spec.md` holds, with its evidence in `goal.md` section 4
- [x] The harness field mapping is written in `plan.md` section 3
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Goal**: See `goal.md`
<!-- /ANCHOR:cross-refs -->

---
