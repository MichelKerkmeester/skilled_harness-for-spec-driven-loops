---
title: "Implementation Summary: Phase 8: vendor-sandbox-delegate"
description: "A bot that declares a delegate can hand its task to Claude Code cloud or Codex cloud through the 001 fakes: the run records the vendor id, URL and branch, polls to a bounded end, releases its lease, and an opened pull_request event maps back to the run by branch."
trigger_phrases:
  - "vendor sandbox delegate implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/008-vendor-sandbox-delegate"
    last_updated_at: "2026-12-16T09:45:00Z"
    last_updated_by: "opencode-worker"
    recent_action: "Built the delegated executor, its intake mapping, its tests and docs"
    next_safe_action: "Review and merge into the integration branch; the coordinator runs the whole bots suite"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/delegate.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/delegate.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-008"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 008-vendor-sandbox-delegate |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
| **Status** | Complete |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

A PR bot can now opt in to hand its task to a vendor cloud sandbox while bots keeps the schedule, chat, approvals, inbox and records. Delegation is default off: `bots/config.json` needs `delegate: { enabled: true }`, and a delegated bot without that switch is refused `delegate-disabled` before any vendor binary starts.

- **BOT.md field**: `delegate: claude-cloud | codex-cloud` is accepted on the top level, inside the `runtime` block, or as `executor: { delegate: ... }`. Any other value is refused `delegate-invalid` and a malformed `executor` is refused `executor-invalid`. A delegated definition without a runtime block derives its base executor kind (`cli-claude-code` for `claude-cloud`, `cli-codex` for `codex-cloud`), so the posture check does not demand a second executor declaration. A bot without the field parses to exactly the shape it did before.
- **Config switch**: `delegate` in `bots/config.json` takes only `{ enabled: boolean }`; a non-object is `delegate-invalid`, a bad value is `delegate.enabled-invalid`, and any other key is `unknown-key` with detail `delegate.<key>`. An absent block reads as off.
- **`delegate.ts`**: The vendor adapters moved from the 001 spike into the runtime as TypeScript. Claude runs `claude --cloud=<task> --output-format json` and parses `{ok, session_id, url}` or the text lines; the task is bound to `--cloud=` so dash-led text is not a flag. Codex runs `codex exec --cloud [--env=<id>] -- <task>`, reads the task URL from a URL line or JSON, and rejects the retired `cloud` subcommand. The Codex environment id comes from the delegate environment aliases, is validated against the id grammar, and is refused `delegate-unavailable` before any spawn when invalid. Both adapters poll on a 30 s default interval, never faster than 10 s, up to the bot's `maxDurationMinutes`; a Claude reply file under `BOTS_SPIKE_REPLY_DIR` (with a temp folder created when the caller names none) completes the session, and a Codex pending status waits to the bound. A timeout or the run's abort kills the child's process group and returns at once; a missing CLI returns `unavailable`; any vendor output naming a session or task makes a failed start `started-unknown` instead of "no task". `retryStatus` retries a status error with doubling backoff and fails with the last error after five tries, returning `status-failed`. The child environment is an allowlist (PATH, HOME, user, shell, temp, locale and terminal keys, the Claude login token for claude-cloud, and test fake keys), so no provider key, base URL, Codex home or host secret reaches a vendor command. codex-cloud refuses when the host Codex config names a provider other than openai.
- **Dispatch and runner**: `dispatchHeadless` routes a delegated bot to `runDelegate` before the local executor path. The runner checks the switch before the lease, passes the delegate kind, duration bound and local branch, records `vendorTaskId`, `vendorUrl`, `vendorBranch` and `vendorState` on the run record, turns a vendor `unavailable` into a `delegate-unavailable` refusal with no lease held, and leaves the existing lease release on every finished, failed, timeout and refusal path. A delegated run records `evidence.pullRequest` as `pending` (`pr: pending`) and skips the local push-and-PR step because the vendor's own GitHub connection owns the branch.
- **Posture**: `validatePosture` allows a delegated definition past the host sandbox capability gate (the vendor VM is outside the host sandbox), filters `delegate` out of the forwarded executor config keys, and reports the base kind in the honored posture. `run-context.ts` adds the two refusal causes `delegate-disabled` and `delegate-unavailable`.
- **Run record**: `EvidenceLocations` gains optional `vendorTaskId`, `vendorUrl`, `vendorBranch` and `vendorState`, validated as nullable strings; `PULL_REQUEST_STATES` gains `pending`, and `pullRequestLine` renders it as `pr: pending`. Existing records without the fields read as before.
- **Intake mapping**: On a GitHub `pull_request` event with `action: opened`, `handleIntakeEvent` finds delegated run records whose recorded `vendorBranch` (falling back to `branch` when needed) equals the event's `pull_request.head.ref`. For each match it writes `evidence.pullRequest` as `opened` with the PR URL, number, branch and base, adds or updates a `pull-request` delivery entry with state `delivered` and the URL as target, advances the generation stamp, and answers 200 with a `delegated` summary. A payload with `pull_request.html_url` uses that URL; otherwise the URL is built as `https://github.com/<repository full_name>/pull/<number>`. An event on another branch reads records but writes none.
- **Tests and fakes**: The copied 001 fakes live under `tests/fixtures/cloud-spike-fakes/`; the copied `codex` answers `exec --cloud` instead of the retired `cloud` subcommand and keeps probe, usage, bad-URL, stuck, final-state and no-reply switches. `tests/delegate.vitest.ts` has 13 cases over both vendors, the timeout paths with a fake clock, the disabled switch, missing CLI, invalid Codex env, lease contention, argv safety and credential stripping. `tests/event-intake.vitest.ts` adds the matching/unmatched pull-request cases.
- **Docs**: `USER-GUIDE.md` gains section 9.6 covering the switch, the `delegate` field, both vendors, polling and timeouts, the record evidence, `pr: pending`, the intake mapping and which PR-only bots suit delegation.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/delegate.ts` | Created | Vendor adapters, argv, child environment, polling, timeout and status retry |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | The `delegate` field on the three accepted forms and its refusals |
| `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts` | Modified | The `delegate.enabled` block, validation and `delegateEnabled` helper |
| `.skilled/skills/system-skilled-bots/runtime/lib/posture.ts` | Modified | Delegated posture path and filtering `delegate` from forwarded executor keys |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | Route a delegated input to `runDelegate` and carry the delegate result |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Switch check, delegate bound, evidence recording, `delegate-unavailable` refusal, `pr: pending`, skipped local PR step |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-context.ts` | Modified | `delegate-disabled` and `delegate-unavailable` refusal causes |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | Vendor evidence validation and `pending` pull-request state |
| `.skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts` | Modified | Opened `pull_request` mapping by branch to the delegated run and its delivery |
| `.skilled/skills/system-skilled-bots/runtime/tests/delegate.vitest.ts` | Created | Both vendors, timeout/fake clock, disabled, unavailable, argv/env, lease cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/event-intake.vitest.ts` | Modified | Matching and unmatched delegated pull-request cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/cloud-spike-fakes/claude` | Created | Copied 001 fake claude |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/cloud-spike-fakes/codex` | Created | Copied 001 fake codex updated to `exec --cloud` |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Section 9.6 and the delegate key/runtime wording |
| `specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/008-vendor-sandbox-delegate/` | Modified | Tasks, acceptance criteria, implementation summary and goal log |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The tests were written before the implementation. On the untouched code the two target files printed 14 failed and 46 passed (60): the 12 delegate cases failed on the missing field, missing config switch, refusals not firing and pure timeout, and the two intake cases failed because `pending` was not a valid pull-request state. Then the definition and config fields, posture path, record shape, delegate module, dispatch route, runner evidence/refusal handling and intake mapping were implemented until both files passed. No real vendor CLI, account, credential or network was used: every vendor run uses the copied 001 fakes first on PATH and a temp world; the argv/env probe wraps the fake, records its argv and selected environment keys, and exits through the fake.

<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The delegate field is accepted on the top level, under `runtime`, and as `executor.delegate` | The phase spec names `executor.delegate` while fixture phrasing names `delegate:`; one normalized `delegate` value keeps the parser and runner unambiguous without breaking existing BOT.md shapes |
| A delegated definition without a runtime block derives its base kind | The vendor CLI already chooses the executor, so a second runtime declaration would be ceremony; existing runtime validation still applies |
| Delegated runs skip the host sandbox capability gate in posture | The task runs inside the vendor's VM, not the host sandbox; only PR-only bots with no secrets should opt in |
| Claude task text is bound with `--cloud=` and Codex follows `--` | A task starting with `-` must never be read as a vendor flag; the 001 review carried the same rule into this phase |
| Claude completion polls the Stop-hook reply file, with a temp reply folder when none is named | The Claude CLI has no status call; the fake writes the reply file only when given a folder, and a named folder is still honored |
| Codex targets `exec --cloud`, not the retired `cloud` subcommand | OpenAI removed `codex cloud` on 2026-12-02; the copied fake and argv pin the current surface and validate `--env=<id>` |
| A missing vendor CLI is a refusal, not a failed run | The 001 field mapping calls `unavailable` with `sent: false` a refused dispatch; mapping it to `delegate-unavailable` leaves no lease and no vendor task |
| A started-unknown result stays on the record with its id and URL | A task may exist and spend plan usage, so the evidence keeps what came back rather than dropping it |
| A delegated run records `pr: pending` and skips the local pull request step | The vendor's own GitHub connection pushes the branch; the local step would need an App push of a branch that does not exist on the host |
| An intake PR event updates `evidence.pullRequest` and adds a delivered delivery entry | The record's PR line gains the URL and the run's delivery list marks the pull request URL delivered; matching only on the recorded vendor branch prevents unrelated runs changing |
| Status retry backoff is exponential and capped at five tries | NFR-R01 names five tries and the last error; doubling backoff keeps a transient status failure from spinning |
| The child environment is stripped by key | No GitHub token, git helper, bot secret variable, spike token or run marker should reach a vendor CLI even though bots holds them |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Pre-implementation fail-first | `npx vitest run --no-coverage tests/delegate.vitest.ts tests/event-intake.vitest.ts`: 14 failed, 46 passed (60), exit 1 |
| Phase tests | `npx vitest run --no-coverage tests/delegate.vitest.ts tests/event-intake.vitest.ts`: 2 files passed, 61 passed (61), exit 0 (delegate 13, intake 48) |
| Runner unchanged suite | `npx vitest run --no-coverage tests/runner.vitest.ts`: 98 passed (98), 0 failed, exit 0. The file is unmodified |
| Command assets and golden | `npx vitest run --no-coverage tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts`: 2 files passed, 11 passed (11), exit 0; no golden regeneration needed because no CLI verb changed |
| Typecheck | `npm run typecheck`: exit 0 |
| Diff checks | CHK-011 and CHK-013 print nothing over the changed code and guide and over the new untracked files scanned directly (rg exit 1); over the whole tracked diff CHK-011 matches only the phase docs' own paths, session id and REQ rows and CHK-013 matches only the CHK-013 checklist row quoting the pattern. CHK-030 prints nothing over the tracked diff and the runtime-built fake token values in the new test avoid a literal match |
| Direct runner note | Running `tests/runner.vitest.ts` directly inside this worker shell fails 8 CLI cases because the existing deep-loop ancestry guard matches the word codex in the worker prompt carried by the parent command line; running the same suite with a parent command line that does not carry the prompt passes 98/98. `tests/runner.vitest.ts` is unchanged |
| Whole bots suite | Not run by the builder, whose brief left it to the coordinator. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files. |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live vendor run.** Both adapters are proven only against the copied 001 fakes, as the phase brief requires. OA6 still confirms the real `claude --cloud --output-format json` start output, the real reply-hook path and the real `codex exec --cloud` output shape before `delegate.enabled` is turned on.
2. **Codex surface is inferred from the current flag shape.** The fake and the adapter follow `codex exec --cloud [--env=<id>]` because the retired `codex cloud` subcommand was removed; the output shape is pinned by the tests and must be checked by OA6.
3. **Claude completion depends on the Stop-hook reply file.** Without a hook writing `<session_id>.txt` into the reply folder, a real Claude cloud task reaches the bot's duration bound and ends `timeout`; the operator's hook wiring is outside this child.
4. **The vendor VM does not enforce the bot's local posture.** Delegation is per bot and opt-in, documented for PR-only bots with no secrets and no provider keys.
5. **NFR-R01 has no status read to apply to yet.** Claude has no status command and the current Codex exec surface runs the task synchronously, so no vendor status call exists to retry. `retryStatus` is kept and tested on its own (five tries, doubling backoff, last error named) for when a status surface appears.

### Seams for the merge

- The usual files likely to conflict with sibling phases: `runtime/lib/runner.ts` (delegate switch/evidence and the PR-pending branch), `runtime/lib/definition.ts` (frontmatter keys, runtime keys and the parser tail), `runtime/lib/repo-config.ts` (top-level keys and the delegate block), `runtime/lib/event-intake.ts` (the opened pull_request branch before the matched-bots early return), `runtime/lib/run-record.ts` (evidence fields and `pending` state) and `USER-GUIDE.md` (new section 9.6).
- `tests/fixtures/cloud-spike-fakes/` is self-contained; the fakes are copied from the 001 script folder and the codex copy carries the `exec --cloud` surface.

<!-- /ANCHOR:limitations -->
---
