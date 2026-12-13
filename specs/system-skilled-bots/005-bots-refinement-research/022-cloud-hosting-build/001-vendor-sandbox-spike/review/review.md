---
title: "Review: 001-vendor-sandbox-spike"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "001-vendor-sandbox-spike review"
importance_tier: "normal"
contextType: "general"
---
# Review: 001-vendor-sandbox-spike

Reviewed `git diff 54a8389784c..HEAD` (one commit, `045b1c25212`) in worktree `697-r022-001`, against `spec.md`, `plan.md`, `tasks.md`, `goal.md` and `implementation-summary.md`. Baseline: sk-code (`sk-code-review`). Surface evidence: SKILLED for all five code files (resolver `quality-gate.cjs --explain`, exit 2, default plus hub-surface checklists, no repository overrides, no hygiene rule disabled). Overall assessment: REQUESTED_CHANGES (two P1 findings, no P0).

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F1 | P1 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:286-303` | The loopback check runs on `BOTS_SPIKE_ROUTINE_URL` only, and `fetch` then follows redirects (default `redirect: 'follow'`). A loopback server that answers 307 sends the POST to a host the guard refuses. Probe: a direct run at `http://[::ffff:127.0.0.1]:<port>/fire` exits 2 with the refusal. A run at a `127.0.0.1` server that 307s to that same URL exits 4, and the refused host received the POST with no `--live`. Undici dropped `Authorization` on that cross-origin hop, so the token did not travel in the probe. | The `--live` contract says no non-loopback trigger runs without `--live`. A redirect defeats it, and no test covers it. Reach: any loopback endpoint that redirects, such as a local proxy or dev server set as the trigger URL. | Pass `redirect: 'manual'` (or `'error'`) and treat any 3xx as `unavailable` with its status. Add a case where a loopback 307 points at a refused host: the run must not reach that host, and it must exit 2 or 3. |
| F2 | P1 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:246, 259, 267` (mapping in `plan.md` section 3, Data Flow) | Three paths return `state: "unavailable"` (exit 3) after the vendor has already accepted the task. (a) `codex cloud status` gives an unreadable label or fails. Probe: `FAKE_CODEX_FINAL=BOGUS` gave exit 3 with `id` set and `polls: 1`. (b) `new URL(url)` throws on a malformed URL line, which lands in the internal-error branch with `id: null` after `cloud exec` exited 0. (c) `claude --cloud` exits 0 but prints an id that fails `SAFE_ID`. The written mapping that SC-002 delivers says `unavailable` "happens before any task exists and becomes a refused dispatch, not a run". | Phase 008 is told to build from this mapping. A transient status failure would then be recorded as a refused dispatch while a vendor task keeps running and spending plan usage, with nothing left to close it. Reach: any status call failing mid-poll (network, auth expiry), on a live run. | Give a failure after start its own state, for example `lost` with `id`, `url` and `reason` kept and its own exit code. Or amend the plan mapping so `unavailable` with a non-null `id` is an open run. Catch the URL parse in `runCodex` so the id survives. Add a test that pins the BOGUS-status case. |
| F3 | P2 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:343, 353-361` | `scrub` runs on the serialized JSON line, so it misses a token that `JSON.stringify` escaped. Probe: tokens `ab"cd-secret` and `ab\cd-secret`, echoed by a 401 body, printed in escaped form (`ab\"cd-secret`). | REQ-004 says the token string never appears. Real `sk-ant-oat01-` tokens use `[A-Za-z0-9_-]`, so reach is low. | Scrub `reason` and `raw` before serializing, or refuse a token outside `[A-Za-z0-9_-]` at startup. |
| F4 | P2 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:242, 256, 264` | `runCommand` passes the whole `process.env`, `BOTS_SPIKE_ROUTINE_TOKEN` included, to the `claude` and `codex` child processes, and neither needs it. | This is least privilege: a vendor CLI's crash report or debug log could capture its environment. | Copy `env` and delete `BOTS_SPIKE_ROUTINE_TOKEN` before spawning. |
| F5 | P2 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:58` | `localhost` is on the loopback allowlist as a name, and `/etc/hosts` or a resolver override decides where it points. | It weakens the guard in the same direction as F1, at lower reach. | Drop `localhost`, or resolve the host and check the address. |
| F6 | P2 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:242, 256` | The task text goes to the vendor CLI as a bare argv element, as the value after `--cloud` and as the `codex cloud exec` positional, so a task that starts with `-` is parsed as a flag. In the pre-removal Codex source (clap, `ExecCommand.query: Option<String>`), a flag-shaped task leaves `query` empty, and stdin is `ignore`, so it fails closed. That is inference from reading the source. What Claude's parser does with `--cloud --<flag>` is UNKNOWN. | Today only the operator types `--task`. Phase 008 will pass bot-derived text, and the brief rules that injected text never widens permissions. | Use `--cloud=<task>`, put `--` before the Codex positional, or refuse a task that starts with `-`. Carry the same rule into 008. |
| F7 | P2 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:332-342` | The result never records which binary ran or whether `--live` was set. Under `--live` the guard is skipped entirely, so with the fakes still first on PATH, an OA6 "live" run runs a fake. The output then matches a real success in shape, and only the `FAKE` inside the id gives it away. | OA6's record decides whether `delegate.enabled` is turned on. A fake result should not be able to pass as live evidence. | Add `binary` (the resolved path) and `live` to the result, or refuse a fake under `--live`. |
| F8 | P2 | `implementation-summary.md` Known Limitations 1-3; `goal.md` log; `cloud-spike.cjs:20-24` | Of the two upstream claims, the Codex one cites a commit (`21e643d32e5`) and checks out. The setup-token claim says only "the Claude Code docs". It holds, but the source is `https://code.claude.com/docs/en/self-hosted-environments-testing.md` ("Ephemeral CI runners": `user:sessions:claude_code` is capped server-side at 30 days, and `setup-token` mints a one-year inference-only token). That same page documents the Stop-hook reply file for a self-hosted runner on the same host. The code comment calls it "the one completion signal its docs publish" without that limit. Limitation 2 does say the managed-cloud case is inferred. | Later phases should be able to recheck the claim without hunting for the page, and the comment should not read as a fact that covers managed cloud sessions. | Add the URL and section to limitation 3 and the goal log. Reword the comment: "documented for self-hosted runners". |
| F9 | P2 | `../008-vendor-sandbox-delegate/spec.md:87, 121`; `../spec.md:184` and OA3 | Both upstream findings live only in this child. The 008 spec (scope, and REQ-002) still targets `codex cloud exec` and `codex cloud status`, which Codex removed. The parent's decision line still names `codex cloud exec`, and OA3 still plans `setup-token` as the VM's Claude login without saying it cannot drive cloud sessions. | A 008 builder working from its own spec would build against a CLI surface that no longer exists. This is outside the child's write scope, so it is a hand-off, not a defect in the child. | The coordinator should amend 008 (target `codex exec --cloud`, whose `CloudOptions` `cloud` and `cloud_env` are on current `codex-rs/exec/src/cli.rs`) and the parent's OA3 and OA6 notes before 008 starts. |

## What I verified and how

- **Child tests**: `(cd runtime && npx vitest run --no-coverage tests/cloud-spike.vitest.ts)` gave 1 file passed, 11 tests passed (11), exit 0, at a load average near 8. The whole suite was not run (the machine is loaded, and the known `queue-property` and `race` failures are excluded by the task).
- **REQ-001 to REQ-005 and SC-001**: met by the code and the 11 cases. REQ-001 runs against the fake with the reply dir set (exit 0, `finished: true`). REQ-002 polls past a PENDING that exits 1 (`polls: 2`). REQ-003 gives exit 2 with one stderr line, and the stand-in never ran. REQ-004 passes for realistic tokens (see F3). REQ-005 gives exit 3 for a missing binary and for a nonzero exit. SC-002: the mapping is written but contradicts the code (F2).
- **`--live` binary guard**, by hand probes in the scratchpad:
  - A symlink outside the fakes folder that points at a non-fake was refused with exit 2, and its marker file was never written, because `realpathSync` resolves the link.
  - A symlink that points at the fake was accepted. That is fine, since it is the fake.
  - A relative PATH entry (`.`, run from inside the fakes folder) resolved to the fake and was accepted.
  - The harness spawns the resolved absolute path, so no PATH change between lookup and spawn can swap the binary.
  - An empty PATH entry is skipped, which fails closed.
  - `--live=false` and `--no-live` are rejected by strict `parseArgs` with exit 2.
  - No other runtime or CLI code puts `cloud-spike-fakes/` on PATH (searched `runtime/lib` and `.skilled/bin`).
- **Trigger guard**: direct non-loopback hosts are refused with exit 2 (a test, plus my `[::ffff:7f00:1]` probe). The redirect path bypasses it (F1).
- **Token**: it comes from the environment only, never from argv. It is scrubbed on stdout and stderr, and the harness writes no file, log or run record. Gaps are F3 and F4.
- **Fakes**:
  - Both are POSIX sh.
  - Any call outside `--cloud` (claude) or `cloud exec`/`cloud status` (codex) exits nonzero with a message saying it is a fake.
  - The fake ids and URLs carry `FAKE`.
  - Their output shapes match the sources: the Codex status line `[{status}] {title}` and exit 1 unless READY (pre-removal `codex-rs/cloud-tasks/src/lib.rs`, `format_task_status_lines` and `run_status_command`); the exec URL on stdout; the routine `/fire` request headers, `text` body and `claude_code_session_id`/`_url` response (`code.claude.com/docs/en/routines.md`); and `{ok, session_id, url}` with `--output-format json` (`claude-code-on-the-web.md`, plus `self-hosted-environments-testing.md` for the `--environment` start).
- **Upstream claims**:
  - Codex: GitHub API `repos/openai/codex/commits/21e643d32e5`, author date 2026-12-02, "Remove the `codex cloud` and `codex apply` commands (#65173)". Confirmed.
  - setup-token: `self-hosted-environments-testing.md`, "Ephemeral CI runners". Confirmed.
  - Neither is baked into code as a fact. The adapter follows the last source that shipped `codex cloud`, and both findings are recorded in the child docs as limitations and log rows. Hand-off gaps are F8 and F9.
- **Bypass modes and comment hygiene**: grepped the added code lines for spec paths, phase or task ids, REQ/OA ids and bypass flags. The only hits are the dated beta-header and API-version constants, which are wire values, not labels.
- **Not reviewed in depth**: the `graph-metadata.json` regeneration, and the wording of the spec docs beyond the requirements and mapping.

## Removal/Iteration Plan

Nothing to remove. F1 and F2 are small, local changes, each with one new test case.

## Next Steps

1. Fix F1 (`redirect: 'manual'`) and F2 (a distinct state after start, or an amended mapping), each with a test.
2. Fold in F3, F4, F5 and F7 if cheap. F6 can move to 008 as a stated requirement.
3. Coordinator: propagate F9 into the 008 spec and the parent before 008 is built.

Not checked: real vendor CLIs (no live run, by design), and Claude's argv parsing of a flag-shaped `--cloud` value (UNKNOWN without running the real binary).

Review status: REQUESTED_CHANGES

First-pass counts: p0=0, p1=2.

## Re-check after the fix

Re-read `git diff 045b1c25212..dec07db2ff1` (the fix) and the merge `abcbdffe42b`. The merge touches no file of this child: its only changes under `scripts/` are a new bot-check fixture and `recipe-instantiate.cjs`. I ran only fakes, loopback servers and throwaway temp folders, with no real vendor CLI, real token or outside service. One probe used a throwaway stand-in that is not a fake, under `--live`. It is a temp shell script, not a vendor binary.

### Status of the first-pass findings

| ID | Status | Evidence |
|----|--------|----------|
| F1 | fixed | The fix sets `redirect: 'manual'` and refuses any 3xx with exit 2. Probe: a loopback trigger answering 301, 302, 303, 307 and 308, each with a Location to another loopback port (`127.0.0.1:<other>`) and to `[::ffff:127.0.0.1]:<other>`. All ten runs exited 2 with one refusal line, and the redirect target received 0 requests. Test `never follows a redirect ...` covers it. |
| F2 | fixed for the paths it names | Each case exited 5 (`started-unknown`):<br>- codex status with an unreadable label (`FAKE_CODEX_FINAL=BOGUS`), `id` and `url` kept<br>- exec URL that does not parse (`FAKE_CODEX_BAD_URL`), `url` and `raw` kept<br>- claude unusable id (`FAKE_CLOUD_BAD_ID`), `url` kept<br>- trigger 2xx with a non-JSON body, with `{"x":1}`, with a bad id and with `null`<br><br>A 500 and a refused connection stay `unavailable` (exit 3), which is right. The `plan.md` mapping now matches the code for these paths. The paths that remain are F10. |
| F3 | fixed | Tokens tried: `ab"cd-secret`, `ab\cd-secret`, `ab/cd+e=secret` and `sk-ant-oat01-plain`. A 401 echoed each one raw, JSON-escaped, URL-encoded and as base64, and no form reached stdout or stderr (16 of 16 runs). A token with a control character fails before sending, and its reason holds no token. |
| F4 | fixed | The fakes' `FAKE_PROBE_FILE` recorded `token=` empty for claude and codex across 14 runs. A throwaway stand-in `claude` under `--live` dumped its environment: no `BOTS_SPIKE_ROUTINE_TOKEN`, and other variables were kept. |
| F5 | fixed | Refused with exit 2: `localhost`, `0.0.0.0`, `[::]`, `[::ffff:127.0.0.1]` (IPv4-mapped, normalized to `[::ffff:7f00:1]`) and `127.0.0.1.nip.io`. Accepted, all real loopback: `[::1]`, `[0:0:0:0:0:0:0:1]`, `127.1`, `2130706433` and `0x7f.1`. The URL parser normalizes each of those to `127.0.0.1` or `::1`. |
| F6 | fixed | Claude now gets `--cloud=<task>`, and Codex gets `exec --env <id> -- <task>` and `status -- <id>`. Tasks passed through `--task=<value>`: `-x`, `--dangerously-skip-permissions`, `a=b`, `--env=prod`, `--attempts=4 extra`, `-` and `--`. Both fakes recorded each one as the task text, unchanged. Whether the real Claude CLI accepts `--cloud=<task>` is still inferred, as the summary says. OA6 confirms it. |
| F7 | fixed | The result now carries `binary` (the resolved path), `fake` and `live`. With the fakes first on PATH, `--live` exits 2 for claude and for codex, and also through a symlink outside the folder that points at a fake. |
| F8 | fixed | `implementation-summary.md` limitation 3 and the `goal.md` log row cite `https://code.claude.com/docs/en/self-hosted-environments-testing.md`, section "Ephemeral CI runners". The code comment now says the Stop-hook signal is documented for self-hosted runners. |
| F9 | open, coordinator's | This is a hand-off outside the child's write scope, unchanged by design. The summary's merge seams name it. |

### New findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F10 | P1 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:305, 321, 359-376` | Three paths still return `unavailable` (exit 3) after the vendor may have accepted the task:<br>(a) The start call is killed at the 60 s bound. Probe: a stand-in `claude` under `--live` recorded that it accepted the task, then hung. The result was exit 3, `reason: "claude --cloud: killed by SIGKILL after 60s"`.<br>(b) The trigger times out after sending. Probe: the loopback server received the POST and never answered, and the result was exit 3, "aborted due to timeout".<br>(c) The trigger sends 2xx headers, then the connection drops while the body is read. Probe: exit 3, "terminated". This third path is not among the builder's documented limitations.<br>`plan.md` says `unavailable` means no vendor task exists, and asks 008 to treat (a) and (b) as `started-unknown`. The result gives 008 no field to tell them apart from a real `unavailable` except the wording of `reason`. | This is the F2 defect class: a task that may be running is recorded as a refused dispatch, and nothing stops it. Reach: a live `claude --cloud` that bundles and uploads a large checkout can pass 60 s, and so can a slow or proxied trigger. The coordinator asked whether these must be `started-unknown`. Yes: once the request or the start command has been handed over, the honest state is "may exist". | Map a timed-out start call (claude or codex exec) to `startedUnknown`. In `runRoutine`, keep `unavailable` for failures before sending (connection refused, DNS, an invalid header value). Map a timeout or reset after the request went out, and any body-read failure after a 2xx, to `startedUnknown`. Case (c) can be tested instantly with a loopback server that resets mid-body. Cases (a) and (b) need a way to lower `CALL_TIMEOUT_MS` in tests, for example an env override read only by the harness. Then drop limitation 5 and the matching sentence in the plan mapping. |
| F11 | P2 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:320` | `--codex-env` is still passed as a separate argv element after `--env`. A value that starts with `-` reaches the real Codex parser as a flag or an error. This was inferred from the fake, which accepts it, so the real parser was not exercised. | The value is operator-supplied and the path fails closed in clap, so reach is low. The fix is the same one the task text already got. | Pass `--env=<id>`, or check `--codex-env` against `SAFE_ID` in `readOptions`. |

### Checks run

- `(cd runtime && npx vitest run --no-coverage tests/cloud-spike.vitest.ts tests/bot-check.vitest.ts)`: 2 files passed, 97 tests passed (97), exit 0. Of those, 21 cases are in `cloud-spike.vitest.ts`. Load average was near 16.
- `npm run typecheck` in the runtime: exit 0.
- Bypass and label grep over the added code lines of the fix (spec paths, phase, task and finding ids, bypass flags): no match.
- Probes from throwaway scratchpad scripts, removed after each run: all ten F1 redirect cases, eleven F5 hosts, sixteen F3 scrub cases plus the control character, fourteen F6 task texts, the F4 env dump, the F7 refusals and fields, nine F2 paths, and the two 60 s edges for F10.

Not checked: the whole bots suite (the machine is loaded, and the brief limits the run to these files), and whether real Claude and Codex binaries accept `--cloud=<task>` and `--` (no live run, by design).

Review status: REQUESTED_CHANGES

First re-check counts: p0=0, p1=1.

## Second re-check

Re-read `git diff abcbdffe42b..58adb55d31d` (the fix) and the merge `68ee4d8ed4a`. The merge changes no cloud-spike file. I used only fakes, loopback servers and throwaway temp folders. A few probes used throwaway stand-in scripts under `--live`: temp shell scripts that are not vendor binaries and reach nothing outside.

### Status

| ID | Status | Evidence |
|----|--------|----------|
| F10 | fixed for the three probed paths | All three report exit 5, `started-unknown`, `sent: true`:<br>(a) **Start killed at the bound.** The fake claude with `FAKE_CLOUD_HANG=1` and `--call-seconds 1` kept `id` `session_01FAKECLOUDSPIKE0001`, its `url` and `raw`. A codex stand-in that printed a task URL, then hung, kept `id` `task_e_HANG1` and its `url`.<br>(b) **Trigger never answers.** The server received the POST, and the run returned exit 5 after 1 s.<br>(c) **2xx, then the body breaks off.** Exit 5 when the connection was reset, and exit 5 when the body stalled past the bound.<br>`unavailable` with `sent: false` came only where nothing went out: `ECONNREFUSED` on a closed loopback port (IPv4 and `[::1]`), and a spawn failure (a bad interpreter under `--live`). The tests cover the hang, never-answers and mid-body cases. |
| F11 | fixed | The fix checks `--codex-env` against `SAFE_ID` and passes it as `--env=<id>`. `--attempts=4`, `a b`, `../x` and `e;rm` each exited 2 with one usage line, and the fake never ran. `env_ok-1` reached the fake as `env=env_ok-1`. |
| F9 | open, coordinator's | Unchanged by design. |

### Ruling on the builder's call

The builder's call is that a nonzero CLI exit, `ok: false` and any HTTP 4xx or 5xx all mean `unavailable` with `sent: true`. That is not safe for 008 as written.

Four probes report `unavailable` and drop an id the output itself proves exists:
- A claude stand-in printed `{"ok":true,"session_id":"session_EXIT1",...}`, then exited 1. The result was exit 3 with `id: null`.
- The same session printed as `Session ID: session_SEGV1`, followed by a SIGSEGV, also gave exit 3 with `id: null`. A crash by signal is not a vendor's answer at all.
- A codex stand-in printed `https://chatgpt.com/codex/tasks/task_e_EXIT1`, then exited 1. The result was exit 3 with `id: null`, and the URL survived only inside `reason`.
- An HTTP 500, 502, 503 or 504 whose body held `claude_code_session_id` gave exit 3 with `id: null`.

Why these are ambiguous: in the last Codex source that shipped `codex cloud`, `exec` creates the task and then prints its URL. An error between the two exits 1 with the task already created. A gateway 502 or 504 can come after the backend accepted the fire.

What stays `unavailable` with `sent: true`:
- **HTTP 4xx.** The documented 4xx answers are auth, validation and rate limits (400, 401, 403, 404, 429), and they reject before anything is created. I agree with your lean.
- **A claude `{"ok": false, ...}` line.** The docs name it as "Session creation failed".

What must become `started-unknown` (`sent: true`, keeping any id or URL found in the output or body):
- **HTTP 5xx.**
- **Any CLI exit after spawn that ended by a signal other than the harness's own timeout kill.**
- **Any nonzero CLI exit, unless the output proves rejection.** Proof means a claude `ok: false` line, or a Codex parser usage error (exit 2, which clap uses for usage errors before any network call).
- **Any exit whose output carries a usable session id or task URL**, whatever the exit code.

A short list of documented Claude pre-flight messages, such as an organization policy that disables cloud sessions or a missing claude.ai sign-in, could also count as proof. That list is brittle. I would leave it to the operator's live run (OA6) to record the real outputs, and let 008 narrow from there. This is F12 below.

### Rating of Known Limitation 5

**Known Limitation 5:** an unexpected internal error reports `unavailable` with `sent: false`.

**Rating: P2 (F13).** I found no throwing path after the start goes out:
- `runCommand` never rejects.
- Each JSON and URL parse is wrapped.
- `awaitReply` uses `fs.existsSync`, which does not throw.

So reach is low today. But `plan.md` now tells 008 that `sent: false` is always safe to read as "nothing went out", and the catch-all breaks that contract if a later edit ever reaches it after a spawn or fetch.

**Fix:** set a `sent` marker on the run context just before `spawn` or `fetch`. In the catch, report `started-unknown` with `sent: true` when the marker is set, and keep `unavailable` with `sent: false` only when it is not.

### New findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F12 | P1 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:273-282` (`failedStart`), `:441` (HTTP non-2xx) | A nonzero CLI exit after spawn, a crash by signal, and an HTTP 5xx are all reported as `unavailable` (exit 3), even when the output proves a task exists. Any printed id or URL is then dropped. The four probes in the ruling above show it. | 008 is told to treat `unavailable` as a refused dispatch. A task the vendor created, shown by its own printed id, would then keep running and spending plan usage with nothing to find or stop it. This is the defect class of F2 and F10. Reach: a network drop or CLI error after the create call, or a gateway 5xx. | Apply the ruling above. Keep `unavailable` with `sent: true` for HTTP 4xx, a claude `ok: false` line and a Codex exit 2. Map 5xx, signal deaths and other nonzero exits to `started-unknown`, and run `claudeLearned` or `codexLearned` (or the fire body parse) on every post-send failure so a printed id survives. Add fakes or test cases: a session printed then exit 1, a URL printed then exit 1, and a 502 with a session id in its body. |
| F13 | P2 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:486-490` | Known Limitation 5: the catch-all reports `sent: false`. | It breaks the "`sent: false` is always safe" contract if it is ever reached after a spawn or fetch. | Add a sent marker on the run context and use it in the catch. |
| F14 | P2 | `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs:77, 284-289, 424-429` | Three fetch failures happen before anything goes out, yet report `started-unknown` with `sent: true`: a token with a control character ("invalid Authorization header", server received 0 requests), a TLS handshake failure (https to a plain server, server received 0 requests), and a fetch-spec blocked port ("bad port"). | This fails in the safe direction, so no task is orphaned. But each of these is a deterministic setup error, and every retry would open a run with no id that can never close. | Check the token against a header-safe pattern before fetching. Treat a `TypeError` that has no network cause, and TLS or certificate error codes, as failures before sending. |

### Checks run

- `(cd runtime && npx vitest run --no-coverage tests/cloud-spike.vitest.ts tests/bot-check.vitest.ts)`: 2 files passed, 113 tests passed (113), exit 0. Of those, 27 cases are in `cloud-spike.vitest.ts`. Load average was near 23.
- `npm run typecheck` in the runtime: exit 0.
- Bypass and label grep over the added lines of the three cloud-spike code files: no match.
- Probes, from scratchpad scripts with temp folders removed afterwards:
  - the three F10 paths, plus the stalled body;
  - a refused connection on IPv4 and `[::1]`;
  - HTTP 400, 401, 429, 500, 502, 503 and 504;
  - a spawn failure;
  - the nonzero, signal and `ok: false` exits;
  - the token with a control character, and the TLS failure;
  - five `--codex-env` values.

Not checked: the whole bots suite (the machine is loaded, and the brief limits the run to these files), real vendor CLIs and their real exit codes (no live run, by design), and DNS failure (it would need a lookup outside loopback).

Review status: REQUESTED_CHANGES

Second re-check counts: p0=0, p1=1.

## Third re-check

I re-read `git diff 68ee4d8ed4a..eb95e55fb55`. All probes used fakes, throwaway stand-in shell scripts under `--live` (temp scripts, not vendor binaries) and loopback servers. Temp folders lived only under my own scratchpad subfolder and were removed after the run.

### Status

| ID | Status | Evidence |
|----|--------|----------|
| F12 | fixed | **The four probes from the second re-check** now each give exit 5, `started-unknown`, `sent: true`, with the id kept:<br>- a claude session printed, then exit 1: `session_EXIT1` and its url<br>- a claude session printed, then SIGSEGV: `session_SEGV1` and its url<br>- a codex task URL printed, then exit 1: `task_e_EXIT1` and its url<br>- HTTP 500, 502, 503 and 504 naming a session: `session_GW1` and its url<br><br>**The three exceptions** stay exit 3, `unavailable`, `sent: true`:<br>- HTTP 400, 401, 403, 404 and 429 with no session<br>- a claude `ok: false` line, both with exit 1 and with exit 0<br>- a Codex exit 2 with only a usage error on stderr<br><br>**Edge cases:**<br>- A Codex exit 2 that printed a URL is exit 5, keeping `task_e_EXIT2`. A 4xx (409) whose body names a session is exit 5, keeping the id. Both match the rule that a printed id overrides any exit or status.<br>- A 5xx with no session and a SIGTERM death with no URL are exit 5.<br>- The fake's organization-policy refusal (exit 1, stderr only) is now exit 5. This is the noise the ruling accepted: the operator's live run (OA6) records the real Claude pre-flight outputs, and 008 can narrow from there. |
| F13 | fixed (read, no path to trigger) | `main` creates `progress = { sent: false }` (`cloud-spike.cjs:504`).<br>- The claude and codex adapters set `progress.sent = true` on the line just before `runCommand` (`:391`, `:406`).<br>- The routine adapter sets it just before `fetch` (`:446`), after the header check, so a refused token never sets it.<br>- The catch-all reads it (`:527-528`): `started-unknown` with `sent: true` once set, and `unavailable` with `sent: false` otherwise.<br><br>I found no throwing path to exercise it, the same as before. |
| F14 | fixed | Each of these is exit 3, `unavailable`, `sent: false`:<br>- **Token with a bad character** (control character, space, non-ASCII or newline): refused before fetch, with 0 connections and 0 requests at the server.<br>- **Unbuildable request** (credentials in the URL): fetch's own `TypeError`, with 0 connections and 0 requests.<br>- **Blocked ports 1 and 6000:** "bad port".<br>- **Connect refused** on a closed loopback port: `ECONNREFUSED`.<br>- **TLS handshake against a plain HTTP server:** the server saw 1 TCP connection and 0 HTTP requests.<br><br>DNS failure was read, not probed. `ENOTFOUND` and `EAI_AGAIN` are in `PRE_SEND_CODES` (`:79`), but triggering them would need a lookup outside loopback.<br><br>Still classed as sent, which is correct:<br>- A plain HTTP server that read the request and then closed the socket: 1 request seen, exit 5.<br>- A TLS peer that reset during the handshake: exit 5, `sent: true`. That is the safe direction. |
| F9 | closed | The integration branch's `f920120ea87` amends `008-vendor-sandbox-delegate/spec.md`. Its scope and REQ-002 target `codex exec --cloud` with a validated `--env=<id>`, and it adds a scope line that reads the harness by `sent` and `state`. The same commit amends the parent `spec.md`: OA3 now notes that `setup-token` cannot start cloud sessions and cites the docs section, and OA6 records which Codex surface was used and whether `--cloud=<task>` is accepted. Checked with `git show f920120ea87:<path>`. |

### Residual notes (not findings)

- `TLS_CODE` (`:81`) matches `ERR_SSL_*`, `ERR_TLS_*` and any code containing `CERT`. A verification code without `CERT`, such as `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, falls through to `started-unknown` with `sent: true`. That is the safe direction, only noisy.
- An `ERR_SSL_*` raised after the request was written would be classed as before-send. I have no realistic case for it, because certificate and handshake failures happen before the client writes the request, so this is not reported as a finding.

### Checks run

- `(cd runtime && npx vitest run --no-coverage tests/cloud-spike.vitest.ts tests/bot-check.vitest.ts)`: 2 files passed, 122 tests passed (122), exit 0. Of those, 36 cases are in `cloud-spike.vitest.ts`. Load average was near 12.
- `npm run typecheck` in the runtime: exit 0.
- Bypass and label grep over the added lines of the three cloud-spike code files: no match.
- About 35 probes, from a scratchpad script, covering everything in the table above.

Not checked: the whole bots suite (it is outside this brief and the machine is loaded), real vendor CLIs and their real exit codes (no live run, by design), and DNS failure (read only).

Review status: APPROVED

COUNTS p0=0 p1=0
