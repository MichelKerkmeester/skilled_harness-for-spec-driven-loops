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

COUNTS p0=0 p1=2
