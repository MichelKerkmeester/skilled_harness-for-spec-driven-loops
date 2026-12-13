# Iteration 2: Gap 2 (deferral runtimes skip detection) and Gap 5 (Cursor binds only from a typed reply)

## Focus

Two gaps about whether an answer can reach the gate at all: gap 2 is the recorded exclusion of DSH, OpenCode, Vibe and Pi-without-a-dialog from packet-detection auto-bind, and gap 5 is the Cursor case where no question tool has been observed returning an answer.

The dispatch grouped these because both are adapter-capability questions rather than policy questions, so one pass over the delivery marker and the answer readers should settle both.

## Actions Taken

1. Read the deferral delivery gate in the core, then traced which adapters call it and which call the marker writer. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:427]
2. Read the detection block inside the mutation evaluator, which is the only place packet detection runs. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2524]
3. Read the four adapter deferral-relay sites and compared the channel each one records. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:96] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js:253] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:62]
4. Enumerated the runtime answer readers in `question-tool-answers.mjs` and checked the Cursor adapter pair.
5. Checked whether a Vibe spec-gate adapter exists in this checkout.

## Findings

1. **Gap 2 root cause is one boolean doing two jobs: `undelivered` gates detection.** Detection runs only inside `if (tool !== 'bash' && undelivered)`, where `undelivered = !gate3DeliveryMarker(state) || gate3EmissionAlwaysOn(environment)`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2524] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2525] The delivery marker exists to stop a text notice repeating, not to describe whether detection is safe, so any runtime forced to relay text loses detection permanently.

2. **Exactly three adapters relay a deferral, and each must set the marker to avoid repeating it.** DSH records channel `classify-deferral`, OpenCode records `system-deferral`, and Pi records `classify-deferral` only when `!ctx.hasUI`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:96] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js:257] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:49] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:66] Pi's `!ctx.hasUI` condition is the code fact behind the limitation's "Pi with a dialog" exception.

3. **The exclusion is wider than the recorded limitation says: the core's own mutation-time advisory sets the same marker.** `runEnforceGate` returns an `observe()` that calls `recordGate3NoticeDelivered` with channel `mutation`, and every adapter calls it once its envelope is on the wire. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2648] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-enforce.mjs:45] So detection is also unavailable in Claude, Codex, Cursor, Devin and dialog-Pi after the first advisory, which the limitation does not state. [INFERENCE: the limitation describes the deferral path and missed the mutation path, which reaches the same flag by a different door]

4. **Detection is worktree-only, so the main checkout never auto-binds in any runtime.** The candidate is computed as `isLinkedWorktree(dir) ? detectCandidatePacket(dir) : null`, which means a session in the primary working tree has no detection path at all. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2526] That is a second, independent constraint on gap 2 and it is not mentioned in the recorded limitation.

5. **Detection already has its own freshness guard, which makes the delivery flag removable rather than load-bearing.** The candidate is accepted only when the packet's `spec.md` mtime is older than `state.askedAtMs`, and only after two containment checks plus `acceptPriorAnswerBinding`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2528] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2537] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2544] The proper fix is therefore to delete the `undelivered` conjunct from the detection condition, not to add a second flag beside it.

6. **Gap 5 root cause is a missing adapter, not a failing one: `question-tool-answers.mjs` ships seven runtime readers and none for Cursor.** The file carries readers for Claude `AskUserQuestion`, Codex `request_user_input`, Devin `ask_user_question`, OpenCode `question`, Pi `ask_user_question` and `question`, DSH `ask_user_question`, and Vibe `ask_user_question`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:74] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:205] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:218] There is no Cursor function in the file, so even a Cursor answer that reached a hook could not be turned into a question/answer pair.

7. **Cursor's two adapters between them expose no answer channel.** The classify hook deliberately emits no question and records no delivery, delegating delivery to the first mutation. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-classify.mjs:22] The enforce hook speaks only the permission envelope: `permission: deny` with `user_message` and `agent_message`, or `permission: allow` with `agent_message`. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-enforce.mjs:37] The prebind hook is the only confirmed state-establishment point and it reads `SYSTEM_SPEC_FOLDER` or `SYSTEM_SPEC_GATE_ENFORCE`, never an answer. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-prebind.mjs:76] A typed prompt is therefore the only answer surface Cursor has.

8. **Contradictory evidence: the Vibe clause of gap 2 cannot be confirmed in this checkout.** `runtime/hooks/vibe/` holds only `completion-evidence-post-agent.cjs`, and no Vibe spec-gate adapter registers the deferral marker, so the limitation's claim that Vibe records a deferral as the delivered notice has no code behind it here. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/vibe/completion-evidence-post-agent.cjs] [INFERENCE: either the Vibe gate hook lives outside this checkout or the limitation's Vibe clause is stale; the recorded sentence and the tree disagree, and this iteration cannot decide which]

9. **The binding path clears the marker, which is the exact asymmetry the limitation reports.** `bindGate3Answer` writes a fresh `{status: 'satisfied', ...}` object with no delivery marker, whereas the deferral writer merges one in. [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:525] [SOURCE: .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:452] A dialog-answered session therefore keeps detection available while a deferred session cannot get it back.

## Ruled Out

- **Setting `undelivered` to always true to restore detection.** That would re-emit the deferral text on every turn, which is the repeat the marker exists to prevent. The two concerns have to be separated, not the flag forced.
- **Assuming Cursor's classify hook runs under the CLI.** Its own comment states Cursor does not deliver the prompt-classification event under the CLI, and the prebind hook comment repeats it, so no typed-reply binding can be attributed to that path without a probe.
- **Treating gap 5 as a bug in `bindQuestionToolAnswer`.** The binder is generic over a question/answer pair and has no runtime knowledge, so the defect is upstream in the missing reader.

## Dead Ends

- Searching for a Vibe spec-gate adapter under `runtime/hooks/vibe/` and for a plugin tree under `.skilled/plugins` found neither. A repo-wide recursive grep for the deferral symbol that would have covered other locations hit the 120-second command ceiling twice and was abandoned in favour of the bounded directory checks.
- Reading `bindQuestionToolAnswer` in full for a Cursor branch was wasted: the function is runtime-agnostic, so a missing reader cannot be compensated there.

## Edge Cases

- Ambiguous input: none. Both gaps name a concrete behaviour.
- Contradictory evidence: yes. Finding 8 records a recorded-limitation claim with no code behind it (Vibe) and leaves it unresolved, because the missing half is a checkout question rather than a code question. It is not converted into a confirmation.
- Missing dependencies: no Vibe spec-gate adapter exists in this checkout, so the Vibe half of gap 2 is unverifiable here. The rest of gap 2 resolved from in-tree code, so the iteration reports `complete` with that one clause open.
- Partial success: none. Both gaps produced confirmed root causes for the runtimes present in the tree.

## Sources Consulted

- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:427-451
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:452-475
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:499-546
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:524-570
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2524-2571
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2641-2665
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/question-tool-answers.mjs:70-248
- .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-classify.mjs:91-96
- .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js:240-260
- .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts:49-67
- .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-enforce.ts:156-160
- .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-classify.mjs:19-24
- .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-enforce.mjs:30-52
- .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-prebind.mjs:70-96
- .skilled/skills/system-spec-kit/runtime/hooks/vibe/completion-evidence-post-agent.cjs
- specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md:139

## Questions Answered

- Gap 2: which runtimes are excluded from packet-detection auto-bind because their classify hook relays a deferral, and where is that branch decided?
- Gap 5: why does a Cursor session bind only from a typed reply, and what would let a Cursor question tool answer reach the gate?

## Questions Remaining

Four gaps are untouched: gap 3 (single real path binding), gap 4 (menu-shaped answer), gap 6 (report wrapper), gap 8 (stale registration counts).

## Assessment

- New information ratio: 0.94
- Questions addressed: gap 2, gap 5
- Questions answered: gap 2 (with the Vibe clause open), gap 5

## Reflection

- What worked and why: enumerating the marker writers rather than reading the detection block alone is what produced finding 3. The limitation framed the problem as a classify-hook behaviour, and following one symbol instead of one file showed a second writer reaching the same flag.
- What did not work and why: the instinct to look for a Vibe adapter across the repo produced two 120-second timeouts and no evidence, because a recursive grep over `.skilled` is too large to finish. Bounded directory reads answered the same question honestly, as "not present in this checkout".
- What I would do differently: check the readers file for the runtime name before reading that runtime's adapters, because the absence of a Cursor reader is a one-second check that reframes gap 5 from a behaviour question into a missing-adapter question.

## Recommended Next Focus

Gap 3 and gap 4, which are the two binding-heuristic gaps and share the same acceptance surface. `bindQuestionToolAnswer` already carries three regexes that decide whether a question is about the spec folder and whether an answer carries the menu's shape, so read those together with `extractSpecFolderCandidate` and `countFolderReferences` to see whether gap 3's single-real-path binding and gap 4's menu-shaped answer are one defect or two.
