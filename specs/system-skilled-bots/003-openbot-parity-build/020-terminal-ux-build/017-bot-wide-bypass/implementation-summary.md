---
title: "Implementation Summary"
description: "One answer now lets a trusted bot act without asking for 1 to 24 hours, except send, merge, deploy and credentials, shown on the screen while it lasts and revocable like any grant."
trigger_phrases:
  - "bot wide bypass implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/017-bot-wide-bypass"
    last_updated_at: "2026-12-20T12:10:00Z"
    last_updated_by: "claude-code"
    recent_action: "Built and verified the bot-wide bypass, committed c8e2ce98cae"
    next_safe_action: "None, the packet is closed"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/runner.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/answer.ts"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/overlay.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "5cb52809-45d6-46b6-a8db-2f7c2276cfe8"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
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
| **Spec Folder** | 017-bot-wide-bypass |
| **Completed** | 2026-12-20 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

You can now answer one question from a bot you trust with a bypass, and the bot stops asking for 1 to 24 hours. Send, merge, deploy and credentials still ask each time with their argument-bound approval, so a bypass never spends money, ships code or touches secrets on its own.

### Phase 17: bot-wide-bypass

From the terminal, `bots answer <item> yes --scope bypass --expires 4` approves the item and gives its bot a bypass under the id `<bot>.bypass`. While it lasts, an option-free question whose kind, named kinds and declared kinds all have a later gate is answered for you, the fallback kind `other` included. A choice question still asks, and so does a run whose given text or tool results tripped a high injection rule. A kind grant answers first when one fits. `bots grants list` shows the bypass under the kind `bypass`, and `bots grants revoke <bot>.bypass` ends it.

On the terminal screen the question card offers `Approve all from <bot> for 1 h`. The confirm line names the end time and that the four kinds still ask, `Left` and `Right` step the length through 1, 4, 8 and 24 hours, and `Enter` sends it. While the bypass lasts the bot's panel row reads `BYPASS` in place of its age and its schedule line reads `BYPASS until <time>`. The revoke menu lists it as `<bot>: all but send, merge, deploy and credentials without asking until <time>`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/lib/state-root.ts` | Modified | Write, live read, list and revoke a bypass with history lines |
| `runtime/lib/action-kind.ts` | Modified | `bypassReaches`, the one reach check the runner and the answer path share |
| `runtime/lib/runner.ts` | Modified | A live bypass answers an eligible question after the kind grant and before the injection skip |
| `runtime/lib/answer.ts` | Modified | The `bypass` scope and its refusals |
| `runtime/lib/needs-you.ts` | Modified | Grant check type widened to carry a bypass record |
| `.skilled/bin/bots.cjs` | Modified | `--scope bypass`, usage text and refusal messages |
| `runtime/tests/*.vitest.ts`, `fixtures/golden/cli-plain-output.txt` | Modified | Store, runner, answer and CLI coverage and the usage golden |
| `runtime/bots-tui/src/state/overlay.rs`, `layout/overlay.rs`, `update/overlay.rs`, `update/answers.rs`, `state/messages.rs`, `cli/argv.rs` | Modified | Card row, length choice, confirm line, `Scope::Bypass` and its argv |
| `runtime/bots-tui/src/state/identity.rs`, `components/sidebar.rs`, `components/schedule_line.rs`, `style/*` | Modified | The `BYPASS` mark and its ink |
| `runtime/bots-tui/src/state/palette.rs` | Modified | Revoke menu label |
| `runtime/bots-tui/src/keys/*`, `state/context.rs`, `components/footer_keys.rs` | Modified | Arrow bindings while the bypass confirm line stands |
| `runtime/bots-tui/src/update/reads.rs`, `update/mod.rs` | Modified | Grants read throttle and the read after a bypass answer |
| `runtime/bots-tui/tests/*` | Modified | Gallery, golden, render-key and keys expectations |
| `USER-GUIDE.md` | Modified | The scope, reach, refusals, card row, mark and revoke |

All paths sit under `.skilled/skills/system-skilled-bots/` except `bots.cjs`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The runtime came first, with vitest coverage for the store, the runner, the answer path and the CLI, then the screen in the crate, then the guide. The runtime vitest and the crate gate ran from the final state. Three mutations then showed that each security guard has a test that fails without it. Everything landed in one commit, `c8e2ce98cae`.

Deviations from the frozen file list: `needs-you.ts` needed a type widening and `action-kind.ts` hosts the shared reach check. In the crate the spec named only the overlay, the bot page and the panel row. The mark, the revoke label, the arrow keys and the grants read also touched `state/identity.rs`, `components/sidebar.rs`, `components/schedule_line.rs`, `state/palette.rs`, `style/*`, `keys/*`, `state/context.rs`, `update/reads.rs` and `update/mod.rs`. The mark lives on the schedule line rather than in a separate `screens/bot_page.rs` change, because the schedule line is the bot page's top row.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A bot-wide bypass, not a list of kinds | Recorded operator answer "Bot-wide bypass (Recommended)": one answer covers the afternoon |
| All kinds but the four ungated ones | Recorded operator answer "All but the four risky kinds (Recommended)": the four keep their argument-bound, single-use approval |
| One reach check in `action-kind.ts` | The card offers a bypass only where the runner would honour it, because both read the same function |
| The screen reads grants at most every 30 seconds | A grants read on every refresh broke `pty_smoke` `a_quiet_minute_starts_few_cli_calls`. The throttle keeps a quiet minute cheap, and a landed bypass answer reads at once so the mark shows without waiting |
| Length steps 1, 4, 8 and 24 hours, starting at 1 | The shortest bypass is the safe default, and the arrows reach the cap in three presses |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Runtime vitest, final state | PASS: `Tests 1 failed / 3556 passed / 9 skipped`. The one failure is the pre-existing `channel-list-alignment.vitest.ts` docs gap. Baseline was 3533 passed with the same failure |
| Runner bypass tests after the added nonce test | PASS: 11 passed |
| `npm run typecheck` | PASS: exit 0 |
| Crate gate (fmt, clippy, `cargo test --locked`) | PASS: `passed 1251 failed 0 test_rc=0`, baseline 1247 plus 4 new |
| Mutation: reach check removed | 5 runner tests fail |
| Mutation: injection skip removed | 1 runner test fails |
| Mutation: chat refusal removed | 1 answer test fails |
| Goldens | `Approve all from` in panels.txt, `BYPASS` in chat.txt |
| `validate.sh --strict` | PASS: `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Two reference docs still quote the old scope messages.** `skilled-bot-execution/references/run-queue-and-answer.md` lines 47 and 48 and `feature-catalog/operator-loop/needs-you-answer.md` lines 28 to 30 still read `once, deny or always`. They sat outside the frozen file list, so they wait for a follow-up edit.
2. **The mark can lag a revoke made elsewhere by up to 30 seconds.** A revoke from another terminal shows on the screen at the next grants read. Press `r` to read at once.
<!-- /ANCHOR:limitations -->

---
