# H5: was leaving out live thinking / tool calls / tool output deliberate?

B = specs/system-skilled-bots, P = B/003-openbot-parity-build, S = .skilled/skills/system-skilled-bots

## 1. Statements that restrict or defer showing agent text

A. CONFIRMED  S/runtime/lib/run-control.ts:8-11 (edfc0856d43, 2026-12-05, from 004/003/005-logic-recommendations)
  "The progress of a live run is read from the size, the time and the last JSON event type of its stdout log, never from the output's text, because that text may hold a value the post-run scan has not redacted yet."
  Builder. Reason: unredacted secrets.
B. CONFIRMED  S/runtime/lib/activity.ts:70 (same commit) "How far a live run has got, read from the tail of its stdout log without printing any of its text."
C. CONFIRMED  B/004-continuous-improvement/003-open-items-closeout/005-logic-recommendations/spec.md:194
  "NFR-S01: Progress never carries output text, only its size, time and the last JSON event type word." Also tasks.md:149 CHK-030 [P0]; commit body "live rows carry their progress without any output text". Builder.
D. CONFIRMED  B/004-continuous-improvement/004-chat-ux-redesign/002-chat-and-font-build/002-stop-and-progress/spec.md:91 (created 2026-12-07)
  "Showing the run's output text while it runs: the post-run scan has not redacted it yet (`run-control.ts:8-11`)"  (Out of Scope)
  Same spec :85 "built from the event type and never from output text"; :172 "NFR-S01: No progress line carries output text, only an event type that passes `EVENT_WORD` and a step from the fixed map."
  ../goal.md:49 "D3 | A progress text carries an event type mapped to a step, never a run's output text."
  Builder. The operator question (decision-record.md:69, Q188, 2026-12-07) was "What should the line show?" options "Seconds only for now (Recommended)" / "Add a progress feed"; operator chose "Add a progress feed". The options said nothing about content. So the operator chose MORE liveness than recommended and was not asked about text (per the recorded Q&A).
E. CONFIRMED  P/010-conversations/goal.md:48 (2026-11-25) "D4 | One message is one run, and the reply is appended when the run ends. No stream." (under "Frozen choices. Changing one is an amendment.")
  010/spec.md:91 "Streaming a reply as it arrives, ... Child 002's spec section 3 names each and why"
  010/002/spec.md:109 "Streaming a run's output into the conversation as it arrives - one message is one run, and the reply is appended when the run ends. A stream needs a second writer and a partial-message state"
  010/001/spec.md:107 same.
  Builder; reason is engineering cost, not safety. No Q row for it found (searched decision-record.md for D4/"No stream"). UNKNOWN whether operator saw the goal: a session log would settle it.
F. CONFIRMED  P/016-improvement-research/006-terminal-ux-research/research/research.md, Rejected table (2026-12-02):
  "Folded tool-call rows in the Activity detail | Claude Code, openhuman-tui | It needs a runtime steps record that no phase owns, and build goal D3 gives each shared record one owner, so it goes to a later runtime phase"
  and section 9 item 1 "Run steps in the activity payload. The row moved to Rejected for a later runtime phase".
  Research/builder. Deferral, not prohibition. P/decision-record.md:94 (Q058) builds "all 28 TX- rows ... and none of its Rejected table"; :1346 says the operator was asleep and these choices are coordinator AUTO-DECISIONs.
G. CONFIRMED  P/016-.../004-claude-code-ui-parity/design/interaction-spec.md:840, :870 (2026-11-30) UI-31: "Deferred: no owner of the steps field. The rule is built only once an 018 child owns the steps field of the Activity payload and has fixed its shape. Until then it is not built and not tested". Reason: ownership only.
  research.md:110 "We render no tool call, because the screen is given none."
H. Descriptive docs that repeat A-D: S/feature-catalog/activity/activity-report.md:48 "read from its log and never its text";
  S/manual-testing-playbook/terminal-screen/chat-send-progress.md:21 "the line says what the run is doing without showing anything the run wrote."
Adjacent, not about the screen: S/skilled-bot-execution/references/messaging-channels.md:394 notices carry "never the prompt, the question, its options or the run's text" (off-machine notices).
Thinking / reasoning display: no statement found either way (searched specs spec/decision/research syntheses, skill docs, design files, lib, crate). Absence-of-evidence, iteration files and scratch not read exhaustively.

## 2. Rows / mockups that already promised something like it
- UI-31 (interaction-spec.md:840): step lines `<n>. <step>` in Activity detail at >=120 cols; research.md:166 frames it against Claude Code folded tool calls. Promised, deferred. Note the screen has since lost the Activity tab (S/ARCHITECTURE.md:~763 "there are no Activity, Inbox, Routines or Chat pane tabs"), so its placement is stale.
- Working line `<spinner> <bot> · <step>… <t> · Esc to stop` (S/runtime/bots-tui/design/chat-mockups.md:56), BUILT: bots.cjs:2066-2083 SEND_STEPS maps event types to "starting/writing/using a tool/finishing/working".
- Activity working row `progress {outputBytes,lastOutputAt,lastEvent}`, BUILT.
- Run-detail "WHAT HAPPENED" steps (design/DESIGN.md:130; src/state/health.rs:532) are run lifecycle steps (start, delivery, outcome), NOT agent tool calls.
- Operator direction Q042 (P/decision-record.md:78): "The terminal app follows Claude Code's interaction model as closely as it can." Operator words at :1043 "Id prefer our terminal app to mimic claude code closely where possible". Supports the feature; says nothing explicit about tool calls.
- TX-16/TX-18 transcript search/viewer exist (conversation messages only).

## 3. Contracts a new read verb / field would touch
- P/contracts/README.md:19 "A phase that changes a shape edits the contract file in the same change. The contract file first, then its golden in `fixtures/`, then the phase's code and documents."
- contracts/cli-json.md (v1.2.0.0): section 1 rules (:19-23: one object, integer `version`, stdout only the document, non-zero exit prints nothing on stdout, unknown keys ignored); add row in section 2 and a field table 3.12 in section 3.
- contracts/versioning.md (v1.0.1.0) rule 5 (:~22): "Adding a key or an enum value is not a change. Removing, renaming or retyping one bumps `version`." Rule 3: new state file carries schemaVersion 1 (applies if a redacted live/steps file is persisted). Then records.md too.
- contracts/refusals.md (v1.1.2.0): only if the verb adds refusal names (table rows with layer, class, exit, REFUSAL_CAUSES, source). No separate versioning rule found beyond frontmatter version.
- contracts/prompt-sections.md (v1.1.0.0): governs the composed bot prompt only; a display feature needs no change (inference).
- Screen payload contract: P/003-terminal-screen/002-architecture-and-contracts/design/contracts.md section 5 (activity, :338) and section 8 (:680-689): "Adding a key, or adding a value to an enum, is not a version change. The producer adds it here and to the sample in the same change." Unknown enum drawn raw. `bots-ui --version` prints contract major; older runtime answers unknown verb exit 2. Sample payloads in design/payloads/.
- Also: answer-seam/runtime-architecture mention stdout.log (runtime-architecture.md:178).

## Technical constraints surfaced
- Secret redaction of stdout.log is post-run (runner.ts:1210-1260). A live reader sees unredacted bytes. A live view must redact on read (known-secret matcher) and handle values split across chunks (inference).
- USER-GUIDE.md:557: native, cli-pi, cli-mistral-vibe write nothing until they end.
- Delegated runs write no stdout.log (runner.ts:2706).
- Screen treats text as untrusted and replaces control chars (design/mockups.md:981; health.rs printable()).

## 4. Status and placement
- 010-conversations: spec Status Complete (parent and 001-003); parent graph-metadata says in_progress (stale derived).
- 020-terminal-ux-build: parent spec and children 001-019 all say Complete; graph-metadata says in_progress for the parent and 001,003,004,005,011,013,017 (002 unreadable by my grep).
- 003 packet next free child 021. 004-continuous-improvement: next 005, but Q row at its decision-record.md:792 "A later loop would get its own packet" and it is a closed loop packet. 004-chat-ux-redesign next child 006 (holds 002-stop-and-progress, the direct predecessor).
- Top level: 001-006 on main; 007-software-factory exists only on branch worktrees/792-software-factory (commit 11484739fc0). Next free = 008.
- phase-definitions.md section 2: phase split needs phase score >=25 AND level >=3; series parent = same artifact, same track, different change; "new or unrelated work may start a new top-level packet".
- Judgment: runner + CLI + contracts + Rust screen + secret handling likely passes both thresholds, so a new phased top-level packet B/008-<slug> (e.g. 008-live-run-view). Run recommend-level.sh to confirm. Alternative if operator wants continuity: child 006 of 004-chat-ux-redesign.

## 5. Verdict
Both.
- Reverses a deliberate, builder-made SAFETY rule for anything carrying output text live (A-D), including thinking text, tool arguments and tool output, since all come from the unredacted log. Reason: redaction runs only after the run. No operator decision recorded behind it.
- Reverses a builder-made frozen scope decision (010 D4 "No stream") only if live text goes into the conversation / reply streams. A separate ephemeral view that leaves the conversation file alone does not (inference).
- Tool-call rows/steps: deferred for lack of an owner, never prohibited (F, G). This fills that gap.
- Thinking: nobody decided (no statement found).
So the plan should amend run-control.ts:8-11 comment, NFR-S01s by stating how redaction happens before display, and ask the operator, who has never been asked about content.
