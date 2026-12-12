# Iteration 8: Security, containment and secret handling

## Focus
Audited the containment claims of deep-loop's executor dispatch against omega's sandbox conformance, secret broker and redaction primitives. The main question was whether a reviewed or researched target can turn prompt injection into an out-of-scope write or a secret leak, and which guards are preventive versus after-the-fact.

## Actions Taken
1. Read deep-loop's executor sandbox capability table and its comment on preventive versus compensating controls (`executor-config.ts`).
2. Read the executor protocol note that documents how each CLI maps `workspace-write` and `read-only` (`deep-review/references/protocol/loop-protocol.md`).
3. Read deep-loop's post-dispatch write-containment guard (`write-containment.ts`).
4. Read omega's sandbox conformance cases (`sandbox-conformance/cases.ts`), secret broker header (`sandbox-secrets/broker.ts`) and secret redaction boundary (`secret-redaction.ts`).
5. Compared preventive versus post-hoc controls and recorded concrete gaps plus one parity finding.

## Findings

1. **P1 — Never silently widen a requested sandbox mode; fail closed or require an explicit widening flag.** Deep-loop's executor table states that a `sandboxMode` being accepted does not mean the kind can confine the process, and the deep-review protocol is explicit that devin and pi run a `workspace-write` request with the same unconfined command as `danger-full-access`, reported as `sandboxMode: danger-full-access`, `sandboxWidenedFrom: workspace-write` and `sandboxEnforcement: none` `[SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:280]` `[SOURCE: .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:288]`. A run that asked for a writable workspace can therefore receive full host access without the operator approving the change. Change `dispatch-iteration.cjs`/`buildLineageCommand` to refuse a widening request unless an explicit `--allow-sandbox-widening` was given, and record the refusal as an executor capability failure. Benefit: the requested permission boundary is the one that runs. Cost and risk: some executors become unusable for write iterations until they gain a confinement surface; that is the honest trade.

2. **P1 — Add an executed conformance suite per executor kind so a sandbox claim is proven, not documented.** Omega's sandbox conformance kit runs real workspaces and exec calls against a provider and asserts contract properties, including output truncation, a timeout kill, a `path_escape` rejection for a cwd outside the workspace root, and blocked outbound network `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts:183]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts:211]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts:238]`. Deep-loop's write containment runs after a dispatch, diffs the git tree for writes outside the artifact dir, quarantines a copy and reports a breach; that is detection and preservation, not prevention `[SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts:6]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts:21]`. Change the executor test surface to run a tiny read-only/write/escape probe per executor kind and fail a dispatch whose actual capability differs from its claimed mode. Benefit: the capability matrix stops being a documentation claim. Cost and risk: probe runs need the executor installed and are slow; the suite should be opt-in in CI, not per iteration.

3. **P1 — Add OS-level confinement (or a Bash allowlist) for the write modes that currently rely on prompt instructions.** The protocol note is candid: under `cli-opencode` workspace-write, the external-directory deny stops file tools but Bash keeps full OS-level write access, and the real containment is the prompt-level allowed-write contract plus post-dispatch validation `[SOURCE: .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:286]`. A reviewed codebase or fetched page is untrusted input, so a prompt injection can ask Bash to write outside the artifact directory. Omega ships a Landlock/seccomp helper that restricts filesystem, network and process syscalls and has a probe mode `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/landlock-exec.py:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/landlock-exec.py:12]`. Change the dispatch wrapper to run under a container, a Landlock profile, or a command allowlist for any write iteration whose target is not operator-authored, and mark the mode as preventive in the receipt. Benefit: prompt injection is contained by the OS, not by the model's obedience. Cost and risk: Linux-only Landlock, container startup cost and path mapping; the fallback must be an explicit, recorded reduction in capability.

4. **P2 — Put a general secret-redaction boundary on stored iteration narratives, state logs and dispatch receipts.** Omega's redaction layer distinguishes a secret sent over the wire from a secret printed into a terminal, captured automation log or saved trace; it replaces the value with a placeholder or a truncated SHA-256 fingerprint and can mask known token shapes inside free text `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/secret-redaction.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/secret-redaction.ts:12]`. Deep-loop masks provider keys, URLs and bearer tokens in specific summary strings `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1673]`, but there is no general pass over iteration files, state-log fields and receipts. Change the write path for narratives, state records and receipts to run the same redaction rule set, and scan captured source snapshots (Finding 1 in iteration 7) on capture. Benefit: a token echoed by a tool cannot land in git history. Cost and risk: over-redaction can hide debugging detail; fingerprint mode preserves correlation without the value.

5. **P2 — Make secret injection default-deny, scoped and time-bounded per iteration.** Omega's secret broker injects a key only when a matching, unexpired, unrevoked grant exists, records every grant and denial in a crash-safe ledger, replays fail-closed on corruption, and never logs or persists the secret value itself `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-secrets/broker.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-secrets/broker.ts:9]`. Deep-loop forwards an allowlisted executor environment, but a iteration does not receive a scoped, expiring secret grant with an audit trail. Change the dispatch environment to derive from explicit per-run grants with TTL and revocation, and record only grant ids and fingerprints in the state log. Benefit: least privilege and a revocable blast radius. Cost and risk: more configuration and a broker to operate; the in-memory grant list is a safe first step.

6. **Parity — keep deep-loop's post-dispatch write containment and executor capability table; they are real guardrails even where they are not an OS boundary.** The write-containment guard preserves rather than destroys unattributable work, quarantines a copy, and reports a breach instead of claiming success `[SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts:6]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts:21]`, and the executor capability table explicitly refuses to infer preventive confinement from a sandbox flag alone `[SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:285]`. Keep both; Findings 1-3 add prevention, not a replacement.

## Ruled Out
- Assuming every CLI's `workspace-write` is an OS sandbox. The repository's own capability table and protocol note say otherwise; a claimed mode is not a measured boundary.
- Relying on post-dispatch containment as the primary control. It protects the repository after a breach but cannot undo a secret leaked or a file overwritten outside the tracked tree.

## Dead Ends
- Searching for a deep-loop sandbox conformance test found only the post-hoc containment guard; there is no per-executor probe that proves the claimed mode, so the gap is real.

## Edge Cases
- Ambiguous input: "containment" can mean the artifact-directory write boundary or OS-level process confinement; this iteration covers both and distinguishes detection from prevention.
- Contradictory evidence: the executor table accepts a `sandboxMode` field while the capability table says the field does not imply confinement. Both are true at different layers; the finding is that the gap is silent to the operator when the mode is widened.
- Missing dependencies: Landlock is Linux-only; the recommendation names container and allowlist fallbacks.
- Partial success: none.

## Questions Answered
- None newly answered; this iteration deepens the verification/evidence-trust question into safety and containment.

## Questions Remaining
- All five key questions are answered; remaining work is synthesis and cross-checking.

## Sources Consulted
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:280
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:285
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts:6
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts:21
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1673
- .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:286
- .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:288
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts:183
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts:211
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts:238
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-secrets/broker.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/secret-redaction.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/landlock-exec.py:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/landlock-exec.py:12

## Assessment
- New information ratio: 0.90 (three fully new preventive-security gaps, one partially new redaction gap, one secret-broker gap, one parity finding)
- Questions addressed: executor containment, sandbox trust and secret handling
- Questions answered: none newly; the verification question was answered in iteration 2

## Reflection
- What worked and why: the executor capability table and the loop-protocol note are unusually honest about what is and is not confined, which made the gap between a requested mode and an actual boundary precise.
- What did not work and why: an attempt to treat the write-containment guard as equivalent to a sandbox failed on inspection — it preserves bytes after a breach, so it cannot prevent or undo a leak outside the tracked tree.
- What I would do differently: read the capability table before the protocol note; it would have framed the finding as a silent widening rather than a general sandbox discussion.

## Recommended Next Focus
Declarative claims and documentation trust: omega's `verified-by` markers and evidence-linked documentation versus deep-loop's skill docs, to find a low-cost way to keep capability claims tied to executable checks.
