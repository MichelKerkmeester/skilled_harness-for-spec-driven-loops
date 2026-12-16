---
title: "Implementation Summary: Spec-gate ask reduction"
description: "The spec-folder question now comes only from the spec-gate hook, a linked worktree remembers its packet, a single changed packet is bound and announced, and a one-file edit of 10 lines or fewer passes as a logged skip."
trigger_phrases:
  - "spec gate ask reduction implementation summary"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction"
    last_updated_at: "2026-12-12T11:57:40Z"
    last_updated_by: "generate-context"
    recent_action: "Restored the re-ask on new work in worktree 681, suites green"
    next_safe_action: "Commit and merge worktree 681 locally into main, then sync the private CLAUDE.md"
    packet_purpose: "Purpose: A developer is asked for a spec folder at most once per task, and not at all when the packet is already known or the edit is trivial, while every non-trivial change still lands in a documented packet or a recorded skip."
    blockers: []
    key_files:
      - "AGENTS.md"
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2026-12-12-spec-gate-ask-reduction"
      parent_session_id: null
    completion_pct: 98
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary: Spec-gate ask reduction

<!-- SPECKIT_LEVEL: 3 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-spec-gate-ask-reduction |
| **Completed** | 2026-12-12 |
| **Level** | 3 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A session now hears the spec-folder question only when the spec-gate hook raises it, and often not at all. AGENTS.md stops telling the model to run Gate 3 itself before every tool call, which was the source of the near-constant asking on the GPT provider.

### Four ways the question got rarer

The hook is the single asker: the model asks on a `SPEC FOLDER QUESTION` notice or a denied write, and asks once before the first write only where no hook is live. In a numbered worktree, the packet you chose once is remembered in a gitignored `worktree-binding.json`, so a new session or a hop announces it instead of asking. When exactly one packet changed on a numbered worktree's branch before the gate opened, the hook binds it and tells the model to say "Using `<path>`, say otherwise". An edit to one existing file of 10 changed lines or fewer passes as a `trivial-skip` log row, and a second file, a new file or a larger total brings the gate back.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `AGENTS.md` | Modified | Gate 3 says the hook asks, with the no-hook fallback; Self-Check and Violation Recovery follow |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modified | Derived section hashes regenerated with `agents-md-manifest.cjs --write` |
| `.skilled/skills/system-spec-kit/SKILL.md` | Modified | ALWAYS 4, NEVER 7 and the core workflow defer asking to the hook |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modified | Worktree binding, rebind, detection with the bound notice, edit sizing and the trivial skip |
| `.skilled/skills/system-spec-kit/runtime/hooks/{claude,codex,cursor,devin}/spec-gate-enforce.mjs` | Modified | Pass the raw tool input as `toolInput` |
| `.skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-enforce.mjs` | Modified | Pass `toolInput`, and add the bound notice to the result of the call that bound it through a post-execute hook |
| `.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-enforce.ts` | Modified | Pass `toolInput`, and send the bound notice to the model with `sendMessage` as a steer |
| `.opencode/plugins/system-spec-gate.js` | Modified | Pass `toolInput`, and append the bound notice to the output of the call that bound it in `tool.execute.after` |
| `.vibe/plugins/repo-guards/spec-gate.mjs` | Modified | Pass the raw `tool_input`, because the normalized call keeps only the path and an edit could never be sized |
| `.skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs`, `.opencode/plugins/tests/system-spec-gate.test.cjs`, `.vibe/plugins/repo-guards/tests/spec-gate.test.mjs`, `runtime/tests/spec-gate-pi-extension.vitest.ts` | Modified | One case each for the adapter fixes: the bound notice on DSH, OpenCode and Pi, and a sized Vibe edit |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modified | Cases for binding, rebind, detection, the bound notice and the trivial skip |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs` | Modified | The `apply_patch` deny fixture now changes 12 lines, so it still proves the deny above the trivial limit |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modified | "Asking less" subsection and the `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` row, then the detection limits added after the deep review |
| `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`, `references/config/environment-variables.md`, `.skilled/hooks/README.md` | Modified | Document `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` beside the other spec-gate switches |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md` | Modified | Name the three allow paths under enforce, add a trivial-skip step and refresh the suite counts |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Baselines ran first: 178 node hook tests, 31 OpenCode, Vibe and menu-parity tests and 160 vitest cases, all passing. The prose changes were written in the orchestrating session. Three Luna xhigh briefs built the code one behavior at a time: the first ran on cli-pi's openai route because Codex hung at macOS launch, and the second and third ran on cli-codex once it started again. The orchestrator reran every suite after each brief rather than trusting the child's count. Two read-only Luna xhigh review lanes, general and adversarial, ran in parallel on the diff, and four more single-lane rounds followed on cli-codex. Each round's P1s were fixed with a regression test that fails on the old code: edit counting that ignored line order, a `spec.md` marker symlinked outside the spec roots, a Vibe adapter passing normalized input, and three adapters that dropped the bound notice.

After the merge, a three-iteration Opus deep review returned FAIL with one P1 and seven P2 findings, all fixed in worktree 680. Two Luna xhigh briefs on cli-codex did the code: an edit with `replace_all` is never trivial, and patch lines are sized by position, then detection runs only in a linked worktree, never binds a packet whose `spec.md` changed after the gate opened, and a tool write to `worktree-binding.json` is gated. The orchestrator replaced the first brief's adjacent-pair header rule with hunk-count consumption, because a removed `-- x` line followed by an added `++ y` line reads as a header pair; its regression test fails on the adjacent-pair rule. The OpenCode and Pi detected-packet tests moved into linked worktrees with a backdated `spec.md`. The AGENTS.md Gate 3 section went from 17 lines and 2,794 bytes to 14 lines and 2,484 bytes, and acceptance rows now trace SC-001 to SC-003.

A last gap came from the operator's question about new work. The rewritten Gate 3 said never to ask on a quiet turn, and the hook is quiet once a session is bound, so new work started mid-session stayed on the first packet. A fresh Opus high read confirmed the old hook never re-opened either: the old prose had carried the re-ask. In worktree 681 the AGENTS.md and SKILL.md wording now asks once more when new work falls outside the bound packet, and the hook lets a full spec path rebind a session whatever bound it, rewriting a linked worktree's shared binding so the latest answer wins for new sessions. A scripted run with three concurrent sessions in one worktree confirmed running sessions keep their own packet.

A fresh Opus high review of that fix returned PASS WITH FIXES: any cited spec path rebound a session, and an answer given through a question tool never reached the hook at all, which also left first answers unrecorded. In worktree 683 a typed rebind now needs an answer-shaped turn naming one existing folder, and a new core function, `bindQuestionToolAnswer`, binds, rebinds or skips from a spec-folder question's answer. An Opus high worker wired it into Claude, Codex, Devin, OpenCode, Pi, DSH and Vibe through each runtime's question-tool result. Opus medium re-review rounds followed; round 1 found that short remarks such as "is specs/x done?" still rebound, that any question mentioning a packet counted as a spec question, and that auto-bound sessions rebound on any cited path. A typed rebind now accepts only a menu letter and a known lead-in, auto-bound sessions follow the same rule, and a skip needs a real skip answer to a spec-folder question. Round 2 found the tightening had gone too far: a typed reply naming a new folder, the menu's own B answer, no longer rebound, and menu echoes such as `A) Existing: <path>` were rejected. Both are accepted again, without letting a cited path through. Round 3 found that keyword matching on the question was the weak point: a Skip answer to "run validate.sh on the spec folder?" erased a binding, while "Gate 3: where should this be documented?" was ignored. An answer now has to carry the menu's own shape, and the question filter is broad. Round 4, the last, found three small gaps, a `(Recommended)` suffix, full menu-label echoes and questions about documentation, all accepted now.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The hook is the only asker | The hook log held 2 Codex events against 1,414 Claude advise events, so the extra questions came from the prose, not the hook |
| Bind per linked worktree only | A numbered worktree serves one task, while the primary checkout hosts unrelated work |
| Announce a worktree binding once | The operator sees which packet the session is recording to, which the spec first left silent |
| Trivial skip runs before detection | A tiny edit should not cost git calls, and it still leaves the gate open for real work |
| Fix the Codex deny fixture, not its assertion | The test exists to prove a deny, so it now uses a patch above the limit |
| Re-ask on new work by meaning, and rebind on a full spec path only | A keyword trigger would fire on nearly every follow-up, and a letter or the word skip in ordinary work must never move a bound session |
| Detect only in a linked worktree, and only a packet older than the gate | In the primary checkout a detected binding replaced an enforce deny with another session's packet, and a model could satisfy its own gate by creating a packet after a deny (ADR-003 amendment) |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Node hook suites (`spec-gate-*.test.mjs`, DSH) | PASS, 227 of 227, up from the 178 baseline, `scratch/final-suite.txt` |
| OpenCode, Vibe and menu-parity suites | PASS, 35 of 35, up from 31 |
| Pi extension and hook path-parity vitest | PASS, 170 of 170, up from 160 |
| Hook registration sync check | PASS, 37 hooks; `hook-registration-sync.vitest.ts` (count pin 119) and the advisor settings parity test (SessionStart length 9) already failed on main before this change |
| Linked-worktree second session through the real Claude hooks, enforce on | PASS, bound notice then silence, `scratch/sc003-linked-worktree.txt` |
| Deep review (Opus medium, 3 iterations) | FAIL before remediation: P1 F-001, P2 F-002 to F-008; every finding fixed, `review/review-report.md` |
| Detection git budget | PASS, a 3 s git stub cuts detection at 1,000 ms and it falls back to the question, `scratch/budget-probe.txt` |
| Full runtime `npm test` | FAIL in both checkouts, none in spec-gate code, `scratch/npm-test-summary.txt` |
| `node --check` on every changed `.mjs` and `.js` | PASS |
| `agents-md-check.cjs` | PASS, STATUS=OK findings=0 |
| `validate_document.py --type readme` on the spec-gate README | PASS, 0 issues |
| Comment hygiene scan of added code comments | PASS, no ephemeral ids |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The operator's private `~/.claude/CLAUDE.md` had the old Gate 3 text.** It lives outside the repository. With the operator's approval it was replaced by the new AGENTS.md on 2026-12-12, and the two files are now identical.
2. **A runtime whose hook is not live relies on the fallback line.** The model asks once before its first write there, and `/doctor:setup` is how an operator learns a hook is down.
3. **Typed answers still go through the shared validator's symlink handling.** The adversarial review showed that `gate-3-classifier.ts` accepts a packet reached through a symlinked spec root, and a `spec.md` symlink, without checking that the real path stays in the repository. This change adds real-path containment only on the new binding and detection paths. A typed answer behaves as it did before, and hardening the shared validator is a separate change.
4. **Pi has no fast service tier.** The one brief that ran on cli-pi used Luna xhigh at standard speed.
5. **Detection does not fire where the classify hook relays a deferral.** DSH, OpenCode, Vibe and Pi without a dialog record the deferral as the delivered notice, and REQ-003 runs detection only while the notice is undelivered. Claude, Codex, Cursor, Devin and Pi with a dialog get detection. Widening it is a requirement change, left as a follow-up. **Resolved** by `006-open-gaps-fixes/004-detection-attempt-flag` (`3dfd48e3a06`): detection now runs once per open gate whatever the delivery marker says, so a deferral runtime auto-binds the one changed packet on its first write. Still holds: detection runs only in a linked worktree.
6. **A slow git can hold one write for about 2 seconds.** The worktree check takes up to 1,000 ms before detection's own 1,500 ms budget, which NFR-P01 does not cover.
7. **The full runtime `npm test` fails outside spec-gate.** Load-dependent timeouts in the upgrade-legacy and relocate tests pass when run alone. The hook-registration count test fails on both checkouts with different counts and reads files this diff does not touch. That it predates this change is inferred, not confirmed by a run on the unmodified HEAD.
8. **The spec-gate core assumes POSIX path separators.** The last review found that `isPathWithin` appends `/`, so binding and detection containment fail on Windows paths. The helper and the core's existing exempt-path checks already compared against `/` before this change, so Windows support is a separate, wider fix. **Resolved** by `006-open-gaps-fixes/006-windows-path-containment` (`7dbacb5120c`): containment now reads `path.relative`, absolute tests use `path.isAbsolute`, and classification, detection and typed spec paths normalize separators to `/`. Still holds: native Windows realpath behavior is untested, because no Windows host runs this repository.
9. **A model can still write its own per-session gate state.** The deep review noted that the per-session `<hash>.json` files under the spec-gate state folder stay exempt for tool writes, as they were before this packet. Only the shared `worktree-binding.json`, which outlives the session, is now gated. Recording who wrote a state file is a separate change.
10. **Cursor answers through no question tool the hooks can see.** No probe has observed a Cursor question tool returning an answer, so a Cursor session binds only from a typed reply.
11. **The Codex answer payload comes from a local probe.** Codex runs a new hook only once the operator trusts it, which the operator did on 2026-12-12. Its payload shape comes from a local probe file rather than a tracked fixture.
12. **Two registration tests carried stale counts.** When this packet closed, `hook-registration-sync.vitest.ts` pinned 119 bindings and the advisor settings parity test expected 9 SessionStart entries, and both failed. **Resolved** by later registration changes, recorded by `006-open-gaps-fixes/007-stale-limitation-records`: the tests now pin 124 bindings and 10 SessionStart entries, and both pass on 2026-12-13 (12/12 and 41/41). Still holds: both counts are literals, so the next hook registration change must update them.
13. **A menu-shaped answer to a non-placement spec question still binds.** A question such as "Which spec folder should I validate?" answered with `A) specs/x` reads as a placement answer, because the hook cannot tell the question's intent from its words. **Resolved** by `006-open-gaps-fixes/003-question-destination-intent` (`8639470f30e`): an answer binds or skips only when its question asks where the work goes. Still holds: a few plausible placement wordings, such as "Spec folder for this change?", are rejected, so the gate stays open and asks again.
<!-- /ANCHOR:limitations -->

---
