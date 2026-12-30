---
title: "Implementation Summary"
description: "The history lookup works in a live handover on all five runtimes, after six repairs."
trigger_phrases:
  - "live lookup on every runtime implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/004-operator-messages-and-lookup-reach/004-live-lookup-on-every-runtime"
    last_updated_at: "2026-12-30T16:26:35Z"
    last_updated_by: "generate-context"
    recent_action: "Fixed all alignment findings, final suite has no failure"
    next_safe_action: "None, the phase is complete"
    packet_purpose: "Purpose: On each of the five runtimes, a fresh session can look up what the earlier session's tools returned."
    blockers: []
    key_files:
      - ".skilled/hooks/session-handover/lib/relaunch-core.cjs"
      - ".skilled/skills/system-spec-kit/graph-metadata.json"
      - ".skilled/hooks/session-handover/tests/skilled-loop-wrapper-harness.cjs"
    session_dedup:
      fingerprint: "sha256:b8f33517f5c8f4e860962f7cbb717c29fdd0c6e91d4bfaa9790dc29058e997f2"
      session_id: "scaffold-004-live-lookup-on-every-runtime"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "250d94d5-8cf3-4668-a17e-556a26827fa1"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-30T15:50:05Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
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
| **Spec Folder** | 004-live-lookup-on-every-runtime |
| **Completed** | 2026-12-30 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A fresh session on Claude Code, Codex, OpenCode, Pi or Vibe can look up what the earlier session's tools returned. The live test found five defects and a check of the same pattern found a sixth. Each is repaired with a regression test.

1. **Pi opened endless Pi processes.** Pi is a compiled binary, so a hook that started a helper with `process.execPath` started Pi again. Four places now start Node.
2. **Vibe lost every tool result.** Its reader returned no tool call and no result. It now pairs them.
3. **A note without a `cwd` line hid the lookup.** The receiver's folder now stands in.
4. **Codex carried `AGENTS.md` as the operator's instruction.** The reader now leaves that injected text out.
5. **A Codex hand-over could wait for ever.** The sender ran `uuidgen` for its session id, as `handoff.md` told it to. The Stop hook then found a record for another session and did nothing. `prepare` and `keep` now read `CODEX_THREAD_ID` and refuse another id, naming the right one.
6. **The orphan sweep of OpenCode never ran.** OpenCode 2.7.0 answers a script path with a usage error, so `.opencode/plugins/session-cleanup.js` now starts Node. The sweep is off by default and only reports.

An alignment review then compared every document that names the handover with the code, and the code with the repository's style rules. The wrong or missing statements it found are corrected. In the code, constants moved to the constants section of `relaunch-core.cjs` and the unused `resolveOperatorInstruction` is gone. Its seven tests now call `resolveOperatorHistory`.

The review also found older faults, which are repaired too:
- Two questions about a handover reached no skill or the wrong one. New routing words lead both to the spec-kit skill.
- Two advisor plugin tests left about 100 milliseconds of margin and failed on a busy machine. They now have well over a second.
- 87 plugin tests failed inside a dispatched worker, because two test files did not clear `AI_SESSION_CHILD`. They now do.
- An unused import made the spec-kit package check fail on every run.

`spec.md` lists the changed files.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

`scratch/hop.sh` ran a real handover per run. The sender read a random word from a file, the file was removed and the receiver had to report the word. `scratch/score.mjs` read both session logs. The suites ran in a Linux container on the server, with this change and without it.

The first harness closed the screen 20 seconds after the note was done, which cut off three Codex answers. It now waits up to three minutes for the answer.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Refuse a wrong Codex id instead of replacing it | The note's name and `session_id` line carry the same wrong id, so the sender has to correct all three |
| Count a run only when the answer was seen | A lookup that worked does not prove that the operator was told |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

Live runs. Counted means the lookup returned the word, no other source held it and the receiver reported it.

| Runtime and model | Counted passes | Other runs |
|-------------------|----------------|------------|
| Claude Code, Sonnet low | 3 of 3 | None |
| OpenCode, Muse Ember 1.1 high | 3 of 3 | None |
| Pi, Muse Ember 1.1 high | 3 of 3 after the repair | The runs before it never relaunched |
| Vibe, Mistral 5 Flash low | 3 of 3 after the repair | The runs before it found no tool result |
| Codex, GPT-6 Luna high | 5: c3, c6, c10, c11, c12 | See below |

Codex runs that do not count:
- **c5 is a real miss.** The lookup was offered and used, but the model opened the wrong turn and gave up. A search for "staging region" finds the word.
- c2 and c4 showed defects 3 and 5, which are repaired. c10, c11 and c12 ran on the final code.
- c7, c8 and c9 got the word from the lookup, but the harness closed the screen before the answer.
- c1 had the word in its note, and r2 and r3 never had it in the sender's log.

| Suite, Linux container | With this change | Without it |
|------------------------|------------------|------------|
| Session readers | 106 passed | Not run |
| Goal on Pi | 29 passed | Not run |
| History engine, spec-kit Pi tests | Exit 0 | Not run |
| Handover, full suite, first run | 1140 of 1155 passed, 13 failed | Not run |
| Handover, full suite, final code | 1155 of 1157 passed, 0 failed, 2 skipped | Not run |
| Killer tests alone, three rounds | 0, 0 and 2 failed | 0, 0 and 3 failed |
| Wrapper launch and model tests alone | 146 passed, 1 failed | 146 passed, the same 1 failed |
| Dispatch preflight lint alone, three rounds | 298 passed each time | 298 passed each time |
| Advisor directive and Vibe tests | 6 and 1 failed | 3, 7 and 3 failed |
| Pi entry type check, `tsc -p tsconfig.pi.json` | Failed on GitHub after the first push, exit 0 after the type was added | Passed on GitHub |
| Handover CLI and adapters, before the alignment review | 306 passed, 0 failed | Not run |
| Advisor plugin tests, final code | 48 passed, also with `AI_SESSION_CHILD=1` | 30 failed with `AI_SESSION_CHILD=1` |
| Handover plugin tests, final code | 109 passed, also with `AI_SESSION_CHILD=1` | 57 failed with `AI_SESSION_CHILD=1` |
| Routing tests, 11 files | 181 passed, 0 failed | Not run |
| Spec-kit package check | Exit 0 | Exit 1 |

The 13 failures of the first full run were 2 killer tests and 11 wrapper tests that hit a 12 second limit while two other containers used the server's processors. One test starts six sessions in a row, which does not fit in 12 seconds on that server even when it runs alone. The limit only has to catch a hang, so the wrapper harness now allows 60 seconds, and the final run has no failure.

`node scratch/score.mjs <run folder>` prints `lookupReplyHasFact` and `answered` true for each counted run. `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A model can still miss.** One Codex receiver had the lookup and did not find the word.
2. **Only Codex and Claude Code give their commands a session id.** On OpenCode and Pi the nudge passes it, and a made-up id there is still accepted.
3. **Vibe's "new release" dialog can hold a relaunched session** until someone answers it. The operator asked to skip it for relaunched sessions only, and Vibe 3.2.8 has no supported way. `enable_update_checks = false`, in the config or as `VIBE_ENABLE_UPDATE_CHECKS`, still shows a release that Vibe already found. Only `dismissed_version` in Vibe's own cache hides it, and that hides it from the operator's own starts too. "Continue with current version" sets that value, so the dialog holds at most one start per release.
<!-- /ANCHOR:limitations -->

---


