---
title: "Goal: Phase 1: vendor-sandbox-spike"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "vendor sandbox spike goal"
importance_tier: "important"
contextType: "planning"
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
      - ".skilled/skills/system-skilled-bots/runtime/tests/cloud-spike.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 1: vendor-sandbox-spike

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Pin how a bots run starts a vendor cloud sandbox task, gets its id back and learns when it finished, before any account is used.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The harness never calls a real vendor binary without `--live`; the live run is operator action OA6. |
| D2 | No invocation passes a bypass or skip-permission flag, and GPT models are reached only through Codex on the OpenAI provider, never DevPass. |
| D3 | The spike changes no runner, dispatch or definition code. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/cloud-spike.vitest.ts)` prints 0 failed.
- [x] `node .skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs --vendor claude --task noop`, with the fakes first on PATH and `BOTS_SPIKE_REPLY_DIR` set, exits 0 and prints `"finished":true`.
- [x] The same harness without `--live`, with a non-fixture `claude` first on PATH, exits 2.
- [x] The whole bots vitest suite reports 0 failed. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase planned | Done | Spec docs written 2026-12-12 |
| Baseline | Done | Base `54a8389784c`: 2 failed, 2027 passed (2029), 107 files, exit 1; both failures load timeouts in untouched files (`queue-property`, `race`) |
| Build | Done | Built in worktree `697-r022-001`: harness, two fakes, 11-case test file, README rows |
| Spike test file | Done | `npx vitest run --no-coverage tests/cloud-spike.vitest.ts`: 11 passed (11), exit 0 |
| Final suite | Done 2026-12-21 | The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0. The build-time run printed 2 failed, 2038 passed (2040), 108 files, exit 1. The 11 new tests pass. The two failures are the baseline's: the same `queue-property` test timing out at 120 s and the same `race` hook timing out at 10 s, at a load average near 11. Rerun alone once, both files failed again the same way (2 failed, 3 passed of 5, exit 1) at a load average near 10. Delta against the baseline: +1 file, +11 tests, +11 passed, failures unchanged at 2 |
| Live run | Claude leg run 2026-12-21, not passed | `--cloud requires an interactive terminal`; see the live spike record in the parent `decision-record.md`. The codex and routine legs were not run |

### Deviations and findings

| Item | Note |
|------|------|
| Claude completion signal | The plan's fake claude reported done on a second poll. The Claude CLI has no status call for a cloud session, so the harness waits for the Stop-hook reply file in `BOTS_SPIKE_REPLY_DIR` instead, and reports `started` with exit 4 without it. REQ-001 and the second completion criterion now name `BOTS_SPIKE_REPLY_DIR` |
| Fakes folder | The fakes live in `scripts/cloud-spike-fakes/`, not `scripts/fixtures/cloud-spike/`: `bot-check.vitest.ts` requires `scripts/fixtures/` to hold only bot-check fixtures. REQ-003 and the files table now name the new folder |
| Trigger refusal | Without `--live` the harness also refuses a non-loopback trigger URL, the same plan-usage risk REQ-003 covers for binaries |
| `codex cloud` removed upstream | OpenAI removed `codex cloud` on 2026-12-02 (openai/codex `21e643d32e5`). The fake follows the last source that shipped it; phase 008 should target `codex exec --cloud` |
| Cloud sessions need a 30-day login | Per `https://code.claude.com/docs/en/self-hosted-environments-testing.md`, section "Ephemeral CI runners", the `user:sessions:claude_code` scope is capped server-side at 30 days and `claude setup-token` mints a one-year inference-only token, so it cannot control cloud sessions; delegation from the VM needs `claude auth login` renewed within 30 days. Affects phase 002, OA3 and phase 008 |
| Review fixes | The review asked for two P1 and six P2 fixes. The trigger never follows a redirect, a failure after the vendor accepted the task reports `started-unknown` (exit 5) with the id or URL kept instead of `unavailable`, the token is scrubbed in its encoded forms and never reaches a vendor CLI, loopback is trusted by address, dash-led task text is bound to its flag or follows `--`, and the result names `binary`, `fake` and `live`, with `--live` refusing a fake. Test file: 21 passed (21), up from 11 |
| Second review fixes | The re-check found three more paths that read `unavailable` after the start went out: a start call killed at its bound, a trigger timeout after sending, and a 2xx that breaks off mid-body. Each is now `started-unknown`, and a `sent` field says whether the start went out, so 008 keys on a field rather than the reason text. The call bound is `--call-seconds` (default 60) so the tests reach it quickly. The Codex environment id is bound to `--env=` and checked against the id pattern. Test file: 27 passed (27) |
| Third review fixes | The second re-check ruled that after sending only proof of rejection keeps a run `unavailable`: an HTTP 4xx, a Claude `ok: false` line or a Codex exit 2. An HTTP 5xx, a crash by a signal, any other nonzero exit and any output naming a session id or task URL are now `started-unknown` with the id kept. The `sent` marker is set just before the spawn or request and read by the catch-all, and failures before sending (a header-unsafe token, a TLS handshake failure, a blocked port) report `sent: false`. Test file: 36 passed (36) |
<!-- /ANCHOR:log -->
