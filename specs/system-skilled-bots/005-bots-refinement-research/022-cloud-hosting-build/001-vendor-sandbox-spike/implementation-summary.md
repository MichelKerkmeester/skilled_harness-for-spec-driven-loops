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
    last_updated_at: "2026-12-12T23:45:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the vendor sandbox spike harness, its fakes and its test"
    next_safe_action: "Review, then merge into the integration branch; OA6 runs the harness live"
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
    completion_pct: 95
    open_questions:
      - "Does a real `claude --cloud <task> --output-format json` print the documented JSON on start? OA6 records it."
    answered_questions:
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
| **Completed** | 2026-12-12, full-suite criterion open on host load |
| **Level** | 1 |
| **Base commit** | `54a8389784c` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`scripts/cloud-spike.cjs` takes `--vendor claude|codex|routine` and `--task`, starts one task and prints one JSON line with `vendor`, `id`, `url`, `state`, `finished`, `polls` and `completion`, plus `raw` (the last Codex status text) and `reason` when it did not finish. Exit codes: 0 done, 1 failed, 2 refused or bad usage, 3 unavailable, 4 unfinished.

- **claude** runs `claude --cloud <task> --output-format json` and reads `{ok, session_id, url}`, or the `Session ID:` and `View:` lines if the CLI prints text. The Claude CLI has no status call for a cloud session, so completion comes from the reply file a Stop hook writes, `<session_id>.txt` in `BOTS_SPIKE_REPLY_DIR`. Without that folder the run reports `started` and unfinished.
- **codex** runs `codex cloud exec --env <id> <task>`, takes the task id from the URL it prints and polls `codex cloud status <id>`. The status command exits 1 for every state but READY, so the label line decides: PENDING polls again, READY or APPLIED is done, ERROR is failed.
- **routine** POSTs `{"text": <task>}` to `BOTS_SPIKE_ROUTINE_URL` with `Authorization: Bearer $BOTS_SPIKE_ROUTINE_TOKEN` and the `experimental-cc-routine-2026-04-01` beta header, reads `claude_code_session_id` and `claude_code_session_url`, then waits on the same reply file.

Without `--live` the harness refuses any vendor binary whose real path is outside `scripts/cloud-spike-fakes/`, and any trigger URL whose host is not loopback, with exit 2 and one stderr line. Every printed line has the trigger token replaced with `[redacted]`. A missing binary, a nonzero exit or unreadable output gives `state: "unavailable"` with the reason and exit 3, and an unexpected error is caught into the same shape.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs` | Created | The spike harness |
| `.skilled/skills/system-skilled-bots/scripts/cloud-spike-fakes/claude` | Created | Fake `claude` printing the documented cloud JSON and standing in for the Stop hook |
| `.skilled/skills/system-skilled-bots/scripts/cloud-spike-fakes/codex` | Created | Fake `codex` with `cloud exec` and a PENDING-then-final `cloud status` |
| `.skilled/skills/system-skilled-bots/runtime/tests/cloud-spike.vitest.ts` | Created | 11 cases: each vendor, the unfinished and timeout paths, the failed mapping, token scrubbing, both refusals, a missing and a failing binary |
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
| Final `npx vitest run --no-coverage` | 2 failed, 2038 passed (2040), 108 files, exit 1. The 11 new tests pass. The two failures are the baseline's: the same `queue-property` test timing out at 120 s and the same `race` hook timing out at 10 s, at a load average near 11. Rerun alone once, both files failed again the same way (2 failed, 3 passed of 5, exit 1) at a load average near 10. Delta against the baseline: +1 file, +11 tests, +11 passed, failures unchanged at 2 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **`codex cloud` no longer exists upstream.** OpenAI removed `codex cloud` and `codex apply` on 2026-12-02 (openai/codex commit `21e643d32e5`), and current Codex rejects `cloud` as a retired command. The fake and the codex adapter follow the last source that shipped it. OA6 needs a Codex release from before that change, and phase 008 should target `codex exec --cloud [--env <id>]`, whose output this spike has not pinned.
2. **Claude completion needs a hook bots does not have yet.** On Anthropic-managed cloud VMs, the Stop hook would most likely have to come from the repository's `.claude/settings.json` and post to bots intake through the VM's egress allowlist; this is inferred from the docs, not checked. That wiring belongs to phase 008 and the intake ingress work. Until then the pull request seen by intake is the only signal.
3. **Cloud-session control does not work with `claude setup-token`.** The docs say the scope that controls cloud sessions is capped at 30 days, so the one-year setup-token planned for the VM (OA3) cannot start cloud sessions; delegation from the VM needs an interactive `claude auth login` renewed within 30 days. This affects phase 002 and OA3 as well as 008.
4. **The start output of `claude --cloud <task> --output-format json` is not documented.** The docs publish that JSON for a follow-up send and for `--environment` dispatch. The harness accepts JSON or the text lines; OA6 records what the real CLI prints.
5. **The full suite has not exited 0 on this host.** Two load timeouts in untouched files (`queue-property`, `race`) fail it, on the base commit and after this change alike, and they failed again when rerun alone under the same load. The goal criterion for the full suite and T009 stay open, so completion reads 95 percent here and in goal.md.

### Seams for the merge

- None in code: nothing imports the harness, and no runtime, dispatch or definition file changed.
- Phase 008 should read the field mapping in `plan.md` section 3 and limitations 1 to 3 above before building the delegated executor.
- Files likely to conflict with siblings: only `scripts/README.md` (its directory tree and key-files table), if another child adds a script.
<!-- /ANCHOR:limitations -->
