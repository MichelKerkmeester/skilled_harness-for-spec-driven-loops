# Iteration 7: run injection taint (what bots can see of what a CLI executor reads)

## Focus

The inbox question "Can bots see content a CLI executor reads during a run, so Omega-style run injection taint is possible, or is tainting by request source the ceiling?" Read the bots scan (`injection-scan.ts`), where its warnings flow (`request-record.ts`, `runner.ts`), how dispatch captures the child's output (`dispatch.ts`) and which executor kinds print a structured event stream (`executor-config.ts`), against Omega `packages/core/src/run-injection-taint.ts` and `untrusted-tool-result-screen.ts`. `run-context.ts` was read and holds only exit codes, refusal causes and the bot context, so it carries no content-visibility seam.

## Actions Taken

1. Read `injection-scan.ts` in full and traced `scanInboundText` and `injectionWarnings` callers across `runtime/lib`.
2. Read `run-context.ts` and the dispatch capture path (`dispatch.ts:1036-1066`) and final-answer readers (`dispatch.ts:733-810`).
3. Read the runner's grant check that consumes the warning (`runner.ts:1705-1721`, `runner.ts:2345-2372`).
4. Read Omega `run-injection-taint.ts` (header, ledger, escalation, transcript and checkpoint record) and the `untrusted-tool-result-screen.ts` header.
5. Mapped executor log formats (`executor-config.ts`) and checked deep-loop fixtures for tool-result events in the stream formats; grepped 020/001, the 009 study and the 010 recs build for taint coverage.

## Findings

1. **Today bots taints by request source only, and it already has a grant-skip consequence.** `buildRequest` scans the request prompt at enqueue [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts:258], the runner re-scans the full text a queued run is given (a chat run gets earlier messages) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1714-1720], and a `high` warning sets `givenTextFlagged`, which makes a standing grant ask the operator instead [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1721] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2367-2372]. The scan refuses nothing by design [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts:7-10]. This is what 020/001 planned and built [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/001-drain-grants-and-review-items/spec.md:50] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/001-drain-grants-and-review-items/spec.md:93]. Warnings also carry across a resume from the parked run's record [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1705-1711], the same shape as Omega's value-free taint record carried across a suspension [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/run-injection-taint.ts:355-372].

2. **Omega's mechanism depends on owning the tool loop, which bots does not.** The screen works on tool results "on their way to the model" and rewrites spans in the model-bound value [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/untrusted-tool-result-screen.ts:1-7]; the taint is an in-process `WeakMap` keyed on the run's context and escalates each later tool call unless the tool's annotations prove it read-only and low-risk [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/run-injection-taint.ts:1-19] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/run-injection-taint.ts:192-198]. Bots spawns the CLI child and only receives its whole stdout and stderr text through `onStdout`/`onStderr` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1039-1066]; the child runs its own tool loop, and the only mid-run lever bots holds is the kind's own permission config passed in env [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1050-1052]. [INFERENCE: mid-run escalation of the child's tool calls, and rewriting what the child's model sees, are not possible in bots; this half of Omega's taint does not transfer.]

3. **Post-run, bots can see what the child read for two of eight kinds, with one UNKNOWN.** The executor table gives `claude-stream-json` to cli-claude-code, `opencode-json` to cli-opencode, `dsh-json` to cli-deepseek-harness and `text` to cli-codex, cli-cursor, cli-devin, cli-pi and cli-mistral-vibe [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:208-274]. The Claude stream carries `tool_result` blocks holding the text a tool returned [SOURCE: .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-claude-stream-json.vitest.ts:52-57] [SOURCE: .skilled/skills/system-deep-loop/runtime/tests/unit/executor-audit.vitest.ts:123-131], and the OpenCode stream carries `tool_use` parts with a `state` [SOURCE: .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-status.vitest.ts:81]. Whether OpenCode's `state` includes the tool output, and whether the DeepSeek Harness stream prints tool events, is UNKNOWN: the bots reader only reads `final` and `text` events [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:739-758] and no fixture shows either. The run keeps a redacted stdout log in its run folder [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1024-1030]. So the answer to the question: tainting by content the child read is possible, but only after the child exits, only for stream-json kinds, and only to gate actions bots itself takes after the run.

4. **The gate it can feed already exists.** The needs-you grant decision runs after dispatch, on the signal parsed from the run's answer [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2345-2372]. [INFERENCE: a `readTextFlagged` computed by running `scanInboundText` over the tool-result texts in the redacted stdout log can OR into `givenTextFlagged` at runner.ts:1721 with no new control flow; the same flag could later hold a PR push or a channel send for approval.] Record the hits as labels only (rule, severity, source kind, count), never the text, as Omega's record does [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/run-injection-taint.ts:359-371], in a field beside `injectionWarnings` on the run record [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts:150]. Effort small (one stream reader plus one OR), risk low (it only adds asks, like 020/001).

5. **Fail-closed policy needs a bots-specific choice.** Omega screens and taints when a tool's source cannot be determined [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/untrusted-tool-result-screen.ts:10-12]. [INFERENCE: applied literally, every text-format kind (five of eight) would lose standing grants. Recommend recording `contentScan: "unavailable"` for those kinds and showing it in status, with an opt-in definition flag to treat unavailable as flagged for bots that read the open web.]

6. **The bots rule set is two-tier; tool content needs Omega's third tier.** Bots has six rules (`override-instructions`, `prompt-exfiltration`, `fake-role-tag`, `remote-exec`, `role-hijack`, `conceal-from-operator`) in `medium`/`high` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts:44-69]. Omega separates tainting, weak and flag-only detectors and refines by phrasing, for example "should now" taints only when a URL or shell command follows within 160 characters [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/untrusted-tool-result-screen.ts:17-39]. [INFERENCE: tool results (a web page about prompt injection, a repo's own docs) trip rules far more often than a request does, so the content scan should map only `high` to the grant skip and keep `medium` audit-only, and its false-alarm rate should be measured before any rule tightens, as injection-scan.ts:8-10 already requires.]

7. **No reuse is available from the deep-loop track; a shared reader is the reuse seam.** The 009 study research and the 010 recs build contain no taint or untrusted-result work (grep for `taint` over both returned nothing), and 020-022 plan only the request scan (020/001) [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/001-drain-grants-and-review-items/spec.md:98]. Deep-loop already parses stream events for tool use [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs:209-214]. [INFERENCE: a tool-result extractor per stream format belongs beside those readers in system-deep-loop runtime so bots and fan-out share it.] What NOT to take: Omega's in-process `WeakMap` ledger and its tool-annotation exemptions [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/run-injection-taint.ts:66] (bots has no tool annotations; its analogue is the action-kind classification), and span rewriting in the model-bound value (bots cannot alter what the child sees).

## Ruled Out

- `run-context.ts` as a content-visibility seam: it holds exit codes, refusal causes and the bot context only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-context.ts:38-110].
- Mid-run taint escalation of the child's tool calls: the child owns its tool loop (finding 2).

## Dead Ends

- Looking for taint reuse in the 009 study and 010 recs build: none exists.

## Edge Cases

- Ambiguous input: "stream file" read as the run's captured stdout log, not the observability event stream (`runner.ts:598-604`), which carries bots' own events.
- Contradictory evidence: none.
- Missing dependencies: no live OpenCode or DeepSeek Harness stream sample; tool-output presence in those streams is UNKNOWN.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts:1-98
- .skilled/skills/system-skilled-bots/runtime/lib/run-context.ts:1-148
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1705-1721, 2345-2372, 1005-1035
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:733-810, 1036-1066
- .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts:258
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:208-274
- .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-claude-stream-json.vitest.ts:40-57
- .skilled/skills/system-deep-loop/runtime/tests/unit/executor-audit.vitest.ts:123-131
- .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-status.vitest.ts:81
- specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/001-drain-grants-and-review-items/spec.md:50,93,98
- Omega packages/core/src/run-injection-taint.ts:1-80,186-215,300-372 (absolute path above)
- Omega packages/core/src/untrusted-tool-result-screen.ts:1-40

## Assessment

- New information ratio: 0.79
- Questions addressed: the run injection taint inbox question
- Questions answered: the run injection taint inbox question (answer: post-run content taint is possible for stream-json kinds and can feed the existing grant skip; mid-run taint is not)

## Questions Remaining

- Q1 and Q2 remain unticked in the strategy; the seatbelt confinement inbox question is open.

## Reflection

- What worked and why: tracing the existing `givenTextFlagged` consumer first showed the gate a content scan would feed, so the transfer reduced to "what text can reach it".
- What did not work and why: the bots stream readers only extract the final answer, so tool-event presence for OpenCode and DeepSeek Harness had to be inferred from deep-loop fixtures, and one stays UNKNOWN.
- What I would do differently: capture one real stdout log per stream kind before planning the extractor.

## Recommended Next Focus

The seatbelt question: can Omega `core/sandbox-shell-confinement.ts` wrap the bots cli-* executor children given seatbelt cannot nest (cli-claude-code and cli-codex sandbox themselves), and does it belong in system-deep-loop runtime so both share it. Then close Q1/Q2 gaps for the synthesis.
