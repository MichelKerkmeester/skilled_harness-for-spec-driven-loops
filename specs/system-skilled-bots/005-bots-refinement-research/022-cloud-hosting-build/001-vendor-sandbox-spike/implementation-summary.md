---
title: "Implementation Summary: Phase 1: vendor-sandbox-spike"
description: "A spike harness now starts one Claude Code cloud session, Codex cloud task or scheduled-task fire and prints its id, URL and completion as one JSON line, against fake CLIs and a loopback trigger. The docs and source it was built from answer most of open question 5 before any account is used."
trigger_phrases:
  - "vendor sandbox spike implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/001-vendor-sandbox-spike"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs"
      - ".skilled/skills/system-skilled-bots/scripts/cloud-spike-fakes/claude"
      - ".skilled/skills/system-skilled-bots/scripts/cloud-spike-fakes/codex"
      - ".skilled/skills/system-skilled-bots/runtime/tests/cloud-spike.vitest.ts"
      - ".skilled/skills/system-skilled-bots/scripts/README.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "Does a real `claude --cloud <task> --output-format json` print the documented JSON on start? No. A headless start is refused because `--cloud` requires an interactive terminal, and under a pseudo-terminal it printed plain text with a `View:` link and no JSON."
      - "How does a Claude cloud session report completion? Not through the CLI: it has no status call. The published signal is a Stop hook writing `<session_id>.txt`."
      - "How does `codex cloud status` report completion? A `[PENDING|READY|APPLIED|ERROR] <title>` line, exit 1 for every state but READY."
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 001-vendor-sandbox-spike |
| **Completed** | 2026-12-12 for the build, 2026-12-21 for the whole-suite criterion |
| **Level** | 1 |
| **Base commit** | `54a8389784c` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`scripts/cloud-spike.cjs` takes `--vendor claude|codex|routine` and `--task`, starts one task and prints one JSON line with `vendor`, `id`, `url`, `state`, `finished`, `polls`, `completion`, `sent`, `binary`, `fake` and `live`, plus `raw` (the last vendor text) and `reason` when it did not finish. Exit codes: 0 done, 1 failed, 2 refused or bad usage, 3 unavailable (no vendor task exists), 4 unfinished, 5 started-unknown (the start went out and then something failed, so the vendor may hold the task). `--call-seconds` (default 60) bounds each CLI call and the trigger request.

- **claude** runs `claude --cloud=<task> --output-format json` and reads `{ok, session_id, url}`, or the `Session ID:` and `View:` lines if the CLI prints text. The Claude CLI has no status call for a cloud session, so completion comes from the reply file a Stop hook writes, `<session_id>.txt` in `BOTS_SPIKE_REPLY_DIR`. Without that folder the run reports `started` and unfinished.
- **codex** runs `codex cloud exec --env=<id> -- <task>`, with `<id>` checked against the id pattern, takes the task id from the URL it prints and polls `codex cloud status -- <id>`. The status command exits 1 for every state but READY, so the label line decides: PENDING polls again, READY or APPLIED is done, ERROR is failed.
- **routine** POSTs `{"text": <task>}` to `BOTS_SPIKE_ROUTINE_URL` with `Authorization: Bearer $BOTS_SPIKE_ROUTINE_TOKEN` and the `experimental-cc-routine-2026-04-01` beta header, reads `claude_code_session_id` and `claude_code_session_url`, then waits on the same reply file.

Without `--live` the harness refuses any vendor binary whose real path is outside `scripts/cloud-spike-fakes/`, and any trigger URL whose host is not a loopback address (127.0.0.0/8 or ::1; the name `localhost` is not trusted), with exit 2 and one stderr line. The trigger request never follows a redirect: any 3xx is refused with exit 2, because a redirect would carry the POST past the loopback check. With `--live` it refuses a fake first on PATH, so a fake answer cannot pass as live evidence. The trigger token is removed from the environment the vendor CLIs get, and every printed field is scrubbed of the token in its raw, JSON-escaped, URL-encoded and base64 forms before serializing. Task text is bound to its flag (`--cloud=<task>`) or follows `--`, so text that starts with `-` cannot be read as a vendor flag.

`state: "unavailable"` (exit 3) now means no vendor task exists: nothing went out (`sent: false`: a missing binary, a spawn failure, a header-unsafe token, a request fetch refused to build, a blocked port, a DNS failure, a refused or unreachable connection, a TLS handshake failure), or the answer proves no task was created (`sent: true`: an HTTP 4xx, a Claude `ok: false` line, a Codex usage error with exit 2). Once the start went out, every other failure gives `state: "started-unknown"` (exit 5, `sent: true`) with the id, URL and raw text that came back: any output naming a session id or task URL that did not lead to a clean start, an HTTP 5xx, a crash by a signal, any other nonzero exit, a start call killed at its bound, a trigger request that timed out or was reset after it went out, a 2xx answer that broke off mid-body or lacks a usable session id, a failed or unreadable `codex cloud status`, or a printed id or URL that does not parse. `plan.md` section 3 has the full outcome table. The `sent` marker is set just before the spawn or the request, so the catch-all for an unexpected error reports `started-unknown` once it is set.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs` | Created | The spike harness |
| `.skilled/skills/system-skilled-bots/scripts/cloud-spike-fakes/claude` | Created | Fake `claude` printing the documented cloud JSON and standing in for the Stop hook; reads a dash-led separate value as a flag, and has a bad-id switch and a probe file |
| `.skilled/skills/system-skilled-bots/scripts/cloud-spike-fakes/codex` | Created | Fake `codex` with `cloud exec` and a PENDING-then-final `cloud status`; reads a dash-led positional as a flag unless it follows `--`, and has a bad-URL switch and a probe file |
| `.skilled/skills/system-skilled-bots/runtime/tests/cloud-spike.vitest.ts` | Created | 21 cases: each vendor, the unfinished and timeout paths, the failed mapping, token scrubbing raw and encoded, the token kept from vendor CLIs, dash-led task text, four `started-unknown` paths, the redirect, `localhost` and fake-under-`--live` refusals, a missing and a failing binary |
| `.skilled/skills/system-skilled-bots/scripts/README.md` | Modified | Tree lines and key-files rows for the harness, its fakes and `--live` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline suite ran on the base tree before the first edit. The vendor shapes came from the current Claude Code docs (cloud sessions, scheduled tasks, the self-hosted test loop) and from the last Codex source that shipped `codex cloud`, read as text only. No vendor binary ran: every executable call in the work went to the fakes. The token-scrub test was run once with the scrub removed to confirm it fails for the leak, then against the harness.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Claude completion is the Stop-hook reply file, not a poll of the CLI | The CLI has no status call for a cloud session; `claude -p --cloud <id>` queues a message and exits. The docs' own test loop waits for a Stop hook to write `<session_id>.txt`. Faking a poll would pin a contract that does not exist |
| No reply folder means `started` and exit 4, not a wait | A live run without a hook would otherwise sit until `--max-seconds` and report a timeout that hides the real answer |
| The fakes live in `scripts/cloud-spike-fakes/`, not `scripts/fixtures/cloud-spike/` | `bot-check.vitest.ts` asserts the fixtures folder holds exactly the bot-check fixtures, so a new folder there fails the suite. Moving the fakes kept that guard intact instead of weakening it |
| The fakes are POSIX sh | `.skilled/package.json` sets `"type": "module"`, so how Node loads an extensionless JavaScript file there depends on the Node version. sh avoids that and needs no node on PATH |
| A non-loopback trigger URL is refused without `--live` | REQ-003 covers binaries only; the trigger is the same plan-usage risk, so it gets the same switch |
| A `sent` field beside `state` | 008 has to tell a refused dispatch from a task that may be running; the reason text is for people, so the distinction is a field. A fetch counts as unsent only for connection errors (refused, DNS, unreachable, connect timeout); every other failure fails toward "may exist" |
| After sending, only proof of rejection stays `unavailable` | Codex creates the task before it prints the URL, and a gateway 5xx can follow an accepted fire, so a nonzero exit, a crash or a 5xx may leave a task running. Only an HTTP 4xx, a Claude `ok: false` line and a Codex usage error prove nothing was created. Which Claude error messages also prove it is left to OA6. REQ-005 is amended to match: a missing binary is unavailable, and a nonzero exit is unavailable only with that proof |
| A fetch counts as unsent by how it failed | Only failures before a request byte is written count: building the request, a blocked port, DNS, connecting, the TLS handshake. Every other failure leans toward "may exist" |
| A failure after the vendor accepted the task is `started-unknown`, not `unavailable` | The plan mapping turns `unavailable` into a refused dispatch, so a task that kept running and spending plan usage would be left with nothing to close it. A distinct state with its own exit code keeps the id and URL for stopping it |
| Any trigger redirect is refused, not re-checked and followed | The spike has no need to follow one, and refusing keeps the loopback guard a single check on the one URL the operator set |
| Claude gets the task as `--cloud=<task>` rather than after `--` | `--cloud` takes the task as its own option value, so `--` would end option parsing before it; the `=` form binds the value in any parser that accepts it. That the real Claude CLI accepts `--cloud=<task>` is inferred from its option parser, not run, and OA6 confirms it |
| `--codex-env` is required for codex | `codex cloud exec` requires `--env <ENV_ID>`; the harness fails fast with a usage line instead of a vendor error |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline, base `54a8389784c`: `npx vitest run --no-coverage` | 2 failed, 2027 passed (2029), 107 files, exit 1. Both failures are load timeouts in untouched files: `queue-property` (120 s test timeout) and a `race` hook (10 s), at a load average near 15 |
| `npx vitest run --no-coverage tests/cloud-spike.vitest.ts` | 11 passed (11), exit 0 |
| Token-scrub case with the scrub removed | 1 failed (`keeps the token out of a refusal that echoes it back`), then restored |
| Live refusal by hand (T008) | exit 2, one stderr line, the stand-in `claude` never ran |
| `npm run typecheck` | exit 0 |
| sk-code quality gate on the five files | `NO_BLOCKER_FOUND`, 0 findings, exit 0 |
| `sh -n` and `shellcheck` on both fakes | clean |
| Bypass and label check on the code diff | no match, rg exit 1 |
| Review fixes, test file before the fix (base `045b1c25212`) | 11 passed (11), exit 0 |
| Review fixes: the new cases against the previous harness | 11 failed, 10 passed (21): the ten new cases and the extended happy case, each for its own defect |
| Review fixes: `npx vitest run --no-coverage tests/cloud-spike.vitest.ts` | 21 passed (21), exit 0; delta +10 tests, +10 passed, 0 failed |
| Review fixes: `npm run typecheck`, `shellcheck` on both fakes | exit 0, exit 0 |
| Second review fixes: `npx vitest run --no-coverage tests/cloud-spike.vitest.ts` | 27 passed (27), exit 0; delta +6 tests over the first fix round |
| Second review fixes: the file against the first-round harness | 9 failed, 18 passed (27). The mid-body case fails on the defect itself (exit 3); the hang and never-answers cases fail there on the missing `--call-seconds` flag, and the others on the missing `sent` field |
| Third review fixes: `npx vitest run --no-coverage tests/cloud-spike.vitest.ts` | 36 passed (36), exit 0; delta +9 tests over the second round |
| Third review fixes: the file against the second-round harness | 8 failed, 28 passed (36): the four probes, the three failures before sending, and the nonzero-exit case. The two new `unavailable` exception cases pass on both, since that behavior did not change |
| Full suite after the review fixes | The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0. No other file imports the harness or the fakes |
| Final `npx vitest run --no-coverage` (first build) | 2 failed, 2038 passed (2040), 108 files, exit 1. The 11 new tests pass. The two failures are the baseline's: the same `queue-property` test timing out at 120 s and the same `race` hook timing out at 10 s, at a load average near 11. Rerun alone once, both files failed again the same way (2 failed, 3 passed of 5, exit 1) at a load average near 10. Delta against the baseline: +1 file, +11 tests, +11 passed, failures unchanged at 2 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **`codex cloud` no longer exists upstream.** OpenAI removed `codex cloud` and `codex apply` on 2026-12-02 (openai/codex commit `21e643d32e5`), and current Codex rejects `cloud` as a retired command. The fake and the codex adapter follow the last source that shipped it. OA6 needs a Codex release from before that change, and phase 008 should target `codex exec --cloud [--env <id>]`, whose output this spike has not pinned.
2. **Claude completion needs a hook bots does not have yet.** On Anthropic-managed cloud VMs, the Stop hook would most likely have to come from the repository's `.claude/settings.json` and post to bots intake through the VM's egress allowlist; this is inferred from the docs, not checked. That wiring belongs to phase 008 and the intake ingress work. Until then the pull request seen by intake is the only signal.
3. **Cloud-session control does not work with `claude setup-token`.** Source: `https://code.claude.com/docs/en/self-hosted-environments-testing.md`, section "Ephemeral CI runners": the `user:sessions:claude_code` scope that controls cloud sessions is capped server-side at 30 days, and `setup-token` mints a one-year inference-only token. So the one-year setup-token planned for the VM (OA3) cannot start cloud sessions; delegation from the VM needs an interactive `claude auth login` renewed within 30 days. This affects phase 002 and OA3 as well as 008.
4. **The start output of `claude --cloud <task> --output-format json` is not documented.** The docs publish that JSON for a follow-up send and for `--environment` dispatch. The harness accepts JSON or the text lines; OA6 records what the real CLI prints.
5. **The catch-all has no test.** It reads the `sent` marker, but no known path throws after the start goes out, so it is checked by reading `main` only.
6. **The trigger guard is the spike's, not a general fetch policy.** It refuses every redirect, including one between two loopback ports. Phase 008 decides its own policy if a real trigger ever answers with one.
7. **The full suite did not exit 0 at build time.** Two load timeouts in untouched files (`queue-property`, `race`) failed it, on the base commit and after this change alike, and they failed again when rerun alone under the same load. The criterion and T009 closed on 2026-12-21, when the whole bots suite passed on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.

### Seams for the merge

- None in code: nothing imports the harness, and no runtime, dispatch or definition file changed.
- Phase 008 should read the field mapping in `plan.md` section 3 (now with `started-unknown`, exit 5, and the `sent`, `binary`, `fake` and `live` fields) and limitations 1 to 6 above before building the delegated executor, and carry the dash-safe task-text rule into its own dispatch.
- The 008 spec and the parent's OA3 and OA6 notes still name `codex cloud exec` and plan `setup-token` for the VM login; the review hands that amendment to the coordinator, outside this child's write scope.
- Files likely to conflict with siblings: only `scripts/README.md` (its directory tree and key-files table), if another child adds a script.
<!-- /ANCHOR:limitations -->
