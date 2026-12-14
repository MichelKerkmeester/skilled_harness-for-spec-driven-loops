---
title: Deep Research Strategy Template
description: Runtime template copied to research/ during initialization to track research progress, focus decisions, and outcomes across iterations.
trigger_phrases:
  - "deep research strategy"
  - "research strategy template"
  - "research session tracking"
  - "exhausted research approaches"
  - "research stop conditions"
  - "ruled out research directions"
importance_tier: normal
contextType: planning
version: 1.14.3.0
---

# Deep Research Strategy - Session Tracking Template

Runtime template copied to `{spec_folder}/research/` during initialization. Tracks research progress across iterations.

## 1. OVERVIEW

### Purpose

Serves as the "persistent brain" for a deep research session. Records what to investigate, what worked, what failed, and where to focus next. Read by the orchestrator and agents at every iteration.

### Usage

- **Init:** Orchestrator copies this template to `{spec_folder}/research/deep-research-strategy.md` and populates Topic, Key Questions, Known Context, and Research Boundaries from config and memory context.
- **Per iteration:** Agent reads Next Focus, writes iteration evidence, and the reducer refreshes What Worked/Failed, answered questions, carried-forward questions, ruled-out directions, and Next Focus.
- **Mutability:** Mutable — analyst-owned sections remain stable, while machine-owned sections are rewritten by the reducer after each iteration. Section 3 is a generated projection from the reducer registry.
- **Protection:** Shared state with explicit ownership boundaries. Orchestrator validates consistency on resume.

### Question Injection Surface

Use `{spec_folder}/research/inbox.jsonl` to append external questions during an active run. Each line is one JSON object with:

- `id`: stable inbox record identifier
- `text`: question text to promote
- `source`: concrete source label, such as an angle bank entry, analyst strategy, or operator note
- `origin`: one of `angle-bank`, `analyst-strategy`, `frontier`, `operator`, or `legacy-import`
- `injectedAtIteration`: iteration number when the question was introduced
- `promotedQuestionId`: promoted registry question id, or `null` until promotion

The reducer reads the inbox on every reduce step and carries `origin` into the question registry and dashboard badges. Direct edits to Section 3 still work as a compatibility path, but they are attributed as `legacy-import`.

Question ownership is explicit:

- Inbox rows are immutable input.
- The reducer registry is canonical question state.
- Section 3 is rendered only from the registry view.

When an inbox row targets an existing registry question but carries different text, the reducer keeps the registry value, records `operatorDecision: needs_decision`, and appends a `question_conflict` event with both `inboxValue` and `registryValue`.

---

## 2. TOPIC
How to improve system-skilled-bots across every facet of its logic and its integration into Skilled: the bot definition format and checker, the runtime (runs, scheduling, cron and listeners, daemon, queue and drain), inbox, approvals and standing grants, memory and skill proposals, chat and channels plumbing, the terminal screen, the CLI, the /bots:* commands and doctor, advisor routing, hooks, spec-kit and goal integration, how other Skilled skills (sk-code, sk-git, deep-loop, cli-external-orchestration) can use bots and be used by them, reliability, security, observability and tests. Produce ranked, evidence-backed improvement recommendations with effort and risk.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Q1. What should improve in the bot definition format (BOT.md), its checker and /doctor:bots, and in the create flow, so bots are easier to author correctly and harder to misconfigure?
- [x] Q2. What should improve in the runtime core: runs, scheduling, cron and listeners, the daemon, the request queue and drain, inbox, approvals and standing grants, for reliability and safety?
- [x] Q3. What should improve in memory and skill proposals, chat and channels plumbing, the terminal screen and the CLI, for usability and correctness?
- [x] Q4. How should bots integrate better with Skilled: advisor routing, hooks, spec-kit and goals, and the skills sk-code, sk-git, deep-loop and cli-external-orchestration, both as a consumer and as a provider?
- [x] Q5. Where are the reliability, security, observability and test-coverage gaps, and which ideas from the reference repositories are worth adopting?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- Changing bots code or docs: this run only researches.
- Re-litigating defects phases 001 to 015 already fixed; cite them only to avoid duplicates.
- Building, installing or running anything from the reference repositories.

---

## 5. STOP CONDITIONS
- Stop policy is max-iterations: run exactly 10 iterations; convergence is telemetry only.
- Stop early only on the 120-minute duration budget or three consecutive failed iterations.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- Q1. What should improve in the bot definition format (BOT.md), its checker and /doctor:bots, and in the create flow, so bots are easier to author correctly and harder to misconfigure?
- Q2. What should improve in the runtime core: runs, scheduling, cron and listeners, the daemon, the request queue and drain, inbox, approvals and standing grants, for reliability and safety?
- Q3. What should improve in memory and skill proposals, chat and channels plumbing, the terminal screen and the CLI, for usability and correctness?
- Q4. How should bots integrate better with Skilled: advisor routing, hooks, spec-kit and goals, and the skills sk-code, sk-git, deep-loop and cli-external-orchestration, both as a consumer and as a provider?
- Q5. Where are the reliability, security, observability and test-coverage gaps, and which ideas from the reference repositories are worth adopting?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- reading the shared predicate module first and then the checker's call sites showed where the two disagree (defaults against posture, pass-through against forwarding), because the checker imports and does not restate. (iteration 1)
- grepping the large runner for reliability vocabulary first (lease, heartbeat, kill, retry) went straight to the mechanisms and their doc comments, and those comments state the design intent that the gaps can be measured against. (iteration 2)
- reading each state-changing primitive, such as `writeOwner`, `claimRequest` or `writeStandingGrant`, alongside its reader showed the cross-function race and the missing audit trail, which a single-file read would miss. (iteration 3)
- comparing the checks made when a proposal is raised with the checks made when it is confirmed (`runner.ts` against `answer.ts`) exposed the missing room check. Each file looks complete when read alone. (iteration 4)
- mapping `VERB_SPECS` against the status allowlist and the screen's argv builder showed the coverage gaps mechanically. All three are closed lists in code, so a set difference stands as evidence rather than impression. (iteration 5)
- live advisor probes turned a vocabulary review into concrete misroutes, and reading the projection loop settled iteration 4's open question with one line of code. (iteration 6)
- measuring real SKILL.md sizes against the caps turned a design limit into a concrete blocker. Reading the hook alongside the CLI's refusal list showed the one sanctioned cross-skill trigger path. (iteration 7)
- reading the stated threat model in code comments first (`dispatch.ts`, the vault catalog) showed quickly where the design relies on detection instead of access control. (iteration 8)
- grepping the tests for each finding's own vocabulary (reason strings, function names) turned "is it tested" into a mechanical check, and it showed the runner-kill test asserting the very behaviour a fix would change. (iteration 9)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- Emdash's automation API is an RPC surface rather than an authored file format, so it gave no authoring comparison. (iteration 1)
- the reference-repo keyword sweep for misfire policies found nothing, because those repos schedule by alarm or session rather than cron. (iteration 2)
- a negative grep cannot prove that needs-you items are never pruned, because the pruning might live in the Rust screen. (iteration 3)
- the reference repos' channel code is Rust and centres on pairing, which bots already covers, so it gave only confirmation of existing behaviour. (iteration 4)
- the reference-repo grep for "did you mean" found nothing relevant, because the reference CLIs either use a framework or do not suggest. (iteration 5)
- the generic hooks folder held no bots wiring. The seam is a git hook, so a search for the CLI verb (`enqueue --git-commit`) found it faster. (iteration 6)
- the rebase question needs live git behaviour, which the documentation does not cover and the constraints forbid running. (iteration 7)
- the executor sandbox's read and network policy lives in the deep-loop executor tables, which were not reached within the budget. (iteration 8)
- matching file names between lib and tests misleads, because the suite is organised by behaviour, not by module. (iteration 9)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### `rg misfire|catch_up|overlap_policy` across four reference repos gave no cron misfire precedent. Do not repeat it for scheduling. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: `rg misfire|catch_up|overlap_policy` across four reference repos gave no cron misfire precedent. Do not repeat it for scheduling.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: `rg misfire|catch_up|overlap_policy` across four reference repos gave no cron misfire precedent. Do not repeat it for scheduling.

### `rg pairing|allowlist|dmPolicy` across tinychannels and OpenBot found only pairing lockouts, which bots already has. Do not repeat it for sender gating. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: `rg pairing|allowlist|dmPolicy` across tinychannels and OpenBot found only pairing lockouts, which bots already has. Do not repeat it for sender gating.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: `rg pairing|allowlist|dmPolicy` across tinychannels and OpenBot found only pairing lockouts, which bots already has. Do not repeat it for sender gating.

### A `cli-external-orchestration` skill folder: it does not exist under that name in this checkout. Use `system-cli-orchestration`. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: A `cli-external-orchestration` skill folder: it does not exist under that name in this checkout. Use `system-cli-orchestration`.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A `cli-external-orchestration` skill folder: it does not exist under that name in this checkout. Use `system-cli-orchestration`.

### Alias collisions are already covered: alias-equals-own-id, alias-equals-other-id and duplicate alias all fail [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:399-410]. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Alias collisions are already covered: alias-equals-own-id, alias-equals-other-id and duplicate alias all fail [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:399-410].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Alias collisions are already covered: alias-equals-own-id, alias-equals-other-id and duplicate alias all fail [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:399-410].

### An apparent contradiction in ARCHITECTURE.md (line 124 says "refused in every form", line 651 says list and revoke manage grants). Line 124 describes the bar inside a bot run [SOURCE: .skilled/bin/bots.cjs:2266-2278], so it is not a real conflict. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: An apparent contradiction in ARCHITECTURE.md (line 124 says "refused in every form", line 651 says list and revoke manage grants). Line 124 describes the bar inside a bot run [SOURCE: .skilled/bin/bots.cjs:2266-2278], so it is not a real conflict.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: An apparent contradiction in ARCHITECTURE.md (line 124 says "refused in every form", line 651 says list and revoke manage grants). Line 124 describes the bar inside a bot run [SOURCE: .skilled/bin/bots.cjs:2266-2278], so it is not a real conflict.

### At-least-once chat delivery: the queue is at most once by design, the same conclusion iteration 3 reached for request delivery. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: At-least-once chat delivery: the queue is at most once by design, the same conclusion iteration 3 reached for request delivery.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: At-least-once chat delivery: the queue is at most once by design, the same conclusion iteration 3 reached for request delivery.

### DST and time-zone slot errors: already covered by the slot-lister DST test suite (finding 7). -- BLOCKED (iteration 2, 1 attempts)
- What was tried: DST and time-zone slot errors: already covered by the slot-lister DST test suite (finding 7).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: DST and time-zone slot errors: already covered by the slot-lister DST test suite (finding 7).

### Emdash's `runtimes/automations/api/schemas.ts` holds no automation-definition schema worth comparing. Do not revisit it for Q1. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Emdash's `runtimes/automations/api/schemas.ts` holds no automation-definition schema worth comparing. Do not revisit it for Q1.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Emdash's `runtimes/automations/api/schemas.ts` holds no automation-definition schema worth comparing. Do not revisit it for Q1.

### Emdash's automation API schemas (zod) cover run and deploy API payloads, not an authored definition file, so they add nothing beyond the "schema-driven" idea already in finding 3. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Emdash's automation API schemas (zod) cover run and deploy API payloads, not an authored definition file, so they add nothing beyond the "schema-driven" idea already in finding 3.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Emdash's automation API schemas (zod) cover run and deploy API payloads, not an authored definition file, so they add nothing beyond the "schema-driven" idea already in finding 3.

### Grant expiry tampering: `readLiveGrant` rejects grants dated in the future, grants that last more than 24 hours and grants for the wrong bot or kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:441-465]. No gap. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Grant expiry tampering: `readLiveGrant` rejects grants dated in the future, grants that last more than 24 hours and grants for the wrong bot or kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:441-465]. No gap.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Grant expiry tampering: `readLiveGrant` rejects grants dated in the future, grants that last more than 24 hours and grants for the wrong bot or kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:441-465]. No gap.

### Grepping for test files named after each lib module overstates the gaps, because many modules (request-drain, the channel adapters) are tested through behaviour-named files. Use the behaviour grep instead. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Grepping for test files named after each lib module overstates the gaps, because many modules (request-drain, the channel adapters) are tested through behaviour-named files. Use the behaviour grep instead.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Grepping for test files named after each lib module overstates the gaps, because many modules (request-drain, the channel adapters) are tested through behaviour-named files. Use the behaviour grep instead.

### Memory search: with 60 entries and `remember --list` [SOURCE: .skilled/bin/bots.cjs:115], a search verb would add little. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Memory search: with 60 entries and `remember --list` [SOURCE: .skilled/bin/bots.cjs:115], a search verb would add little.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Memory search: with 60 entries and `remember --list` [SOURCE: .skilled/bin/bots.cjs:115], a search verb would add little.

### Metrics or OpenTelemetry exporters for bots: bots is a local CLI whose only correlation field is the run id in the result ledger [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/result-ledger.ts:214]. The reference hits for otel or langfuse are hosted-service examples. Low fit. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Metrics or OpenTelemetry exporters for bots: bots is a local CLI whose only correlation field is the run id in the result ledger [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/result-ledger.ts:214]. The reference hits for otel or langfuse are hosted-service examples. Low fit.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Metrics or OpenTelemetry exporters for bots: bots is a local CLI whose only correlation field is the run id in the result ledger [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/result-ledger.ts:214]. The reference hits for otel or langfuse are hosted-service examples. Low fit.

### No reference repository offered a crash-loop detector beyond backoff. Only turnstone's documented cooldown was relevant. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: No reference repository offered a crash-loop detector beyond backoff. Only turnstone's documented cooldown was relevant.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: No reference repository offered a crash-loop detector beyond backoff. Only turnstone's documented cooldown was relevant.

### None new. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: None new.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None new.

### None this iteration. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: None this iteration.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None this iteration.

### None. Every direction yielded evidence. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: None. Every direction yielded evidence.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None. Every direction yielded evidence.

### Overlapping runs of the same bot: prevented by the lease, and orphaned children hold the bot until they end. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Overlapping runs of the same bot: prevented by the lease, and orphaned children hold the bot until they end.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Overlapping runs of the same bot: prevented by the lease, and orphaned children hold the bot until they end.

### Pairing-code brute force: already bounded by per-chat lockouts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:236-240]. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Pairing-code brute force: already bounded by per-chat lockouts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:236-240].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Pairing-code brute force: already bounded by per-chat lockouts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:236-240].

### Re-checking delivery idempotency and needs-you retention in the runtime: iterations 3 and 4 covered them. This pass only checked the screen for pruning. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Re-checking delivery idempotency and needs-you retention in the runtime: iterations 3 and 4 covered them. This pass only checked the screen for pruning.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Re-checking delivery idempotency and needs-you retention in the runtime: iterations 3 and 4 covered them. This pass only checked the screen for pruning.

### Re-checking grant scope breadth, approval drift on a manual run, runner signal handling and retry budgets: iterations 2 and 3 cover them. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Re-checking grant scope breadth, approval drift on a manual run, runner signal handling and retry budgets: iterations 2 and 3 cover them.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Re-checking grant scope breadth, approval drift on a manual run, runner signal handling and retry budgets: iterations 2 and 3 cover them.

### Reference repos for "did you mean" CLI patterns: the grep hits in turnstone and cmux were unrelated (console and VM code). -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Reference repos for "did you mean" CLI patterns: the grep hits in turnstone and cmux were unrelated (console and VM code).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reference repos for "did you mean" CLI patterns: the grep hits in turnstone and cmux were unrelated (console and VM code).

### Rereading every iteration in full. `research.md` already summarises iterations 1 to 6, 8 and 9, so only iterations 3 and 7 were read in detail. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: Rereading every iteration in full. `research.md` already summarises iterations 1 to 6, 8 and 9, so only iterations 3 and 7 were read in detail.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Rereading every iteration in full. `research.md` already summarises iterations 1 to 6, 8 and 9, so only iterations 3 and 7 were read in detail.

### Running git to observe rebase hook behaviour: forbidden by the run constraints ("Do not touch git"). -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Running git to observe rebase hook behaviour: forbidden by the run constraints ("Do not touch git").
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Running git to observe rebase hook behaviour: forbidden by the run constraints ("Do not touch git").

### Searching hooks under `.skilled/hooks/` for bots wiring: only the README matches. The real bots hook seam is the git post-commit hook under `.skilled/scripts/git-hooks/`. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Searching hooks under `.skilled/hooks/` for bots wiring: only the README matches. The real bots hook seam is the git post-commit hook under `.skilled/scripts/git-hooks/`.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching hooks under `.skilled/hooks/` for bots wiring: only the README matches. The real bots hook seam is the git post-commit hook under `.skilled/scripts/git-hooks/`.

### Searching reference repos for misfire, overlap or coalesce policies: trueforge, ironclaw and hermes-muse had no scheduler misfire policy. Only background-agents had a relevant pattern. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Searching reference repos for misfire, overlap or coalesce policies: trueforge, ironclaw and hermes-muse had no scheduler misfire policy. Only background-agents had a relevant pattern.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching reference repos for misfire, overlap or coalesce policies: trueforge, ironclaw and hermes-muse had no scheduler misfire policy. Only background-agents had a relevant pattern.

### Searching the sk-code, sk-git, system-deep-loop and CLI hub SKILL.md files for any bots consumer contract: none exists. The only cross-references are infrastructure (the sk-git worktree provision list and the remote-branch allowlist, and deep-loop's authority-flip type list and graph metadata). -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Searching the sk-code, sk-git, system-deep-loop and CLI hub SKILL.md files for any bots consumer contract: none exists. The only cross-references are infrastructure (the sk-git worktree provision list and the remote-branch allowlist, and deep-loop's authority-flip type list and graph metadata).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching the sk-code, sk-git, system-deep-loop and CLI hub SKILL.md files for any bots consumer contract: none exists. The only cross-references are infrastructure (the sk-git worktree provision list and the remote-branch allowlist, and deep-loop's authority-flip type list and graph metadata).

### The checker importing runtime predicates instead of restating them is already done [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:317-330]. No drift risk to report there. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: The checker importing runtime predicates instead of restating them is already done [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:317-330]. No drift risk to report there.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The checker importing runtime predicates instead of restating them is already done [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:317-330]. No drift risk to report there.

### Treating finding 3 as a scorer defect: the evidence points at bridge vocabulary, not at lane weights. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Treating finding 3 as a scorer defect: the evidence points at bridge vocabulary, not at lane weights.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating finding 3 as a scorer defect: the evidence points at bridge vocabulary, not at lane weights.

### Vault storage format (hex encoding, index lock): read and confirmed sound, nothing to recommend. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Vault storage format (hex encoding, index lock): read and confirmed sound, nothing to recommend.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Vault storage format (hex encoding, index lock): read and confirmed sound, nothing to recommend.

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- Alias collisions are already covered: alias-equals-own-id, alias-equals-other-id and duplicate alias all fail [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:399-410]. (iteration 1)
- Emdash's `runtimes/automations/api/schemas.ts` holds no automation-definition schema worth comparing. Do not revisit it for Q1. (iteration 1)
- Emdash's automation API schemas (zod) cover run and deploy API payloads, not an authored definition file, so they add nothing beyond the "schema-driven" idea already in finding 3. (iteration 1)
- The checker importing runtime predicates instead of restating them is already done [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:317-330]. No drift risk to report there. (iteration 1)
- `rg misfire|catch_up|overlap_policy` across four reference repos gave no cron misfire precedent. Do not repeat it for scheduling. (iteration 2)
- DST and time-zone slot errors: already covered by the slot-lister DST test suite (finding 7). (iteration 2)
- Overlapping runs of the same bot: prevented by the lease, and orphaned children hold the bot until they end. (iteration 2)
- Searching reference repos for misfire, overlap or coalesce policies: trueforge, ironclaw and hermes-muse had no scheduler misfire policy. Only background-agents had a relevant pattern. (iteration 2)
- An apparent contradiction in ARCHITECTURE.md (line 124 says "refused in every form", line 651 says list and revoke manage grants). Line 124 describes the bar inside a bot run [SOURCE: .skilled/bin/bots.cjs:2266-2278], so it is not a real conflict. (iteration 3)
- Grant expiry tampering: `readLiveGrant` rejects grants dated in the future, grants that last more than 24 hours and grants for the wrong bot or kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:441-465]. No gap. (iteration 3)
- None. Every direction yielded evidence. (iteration 3)
- `rg pairing|allowlist|dmPolicy` across tinychannels and OpenBot found only pairing lockouts, which bots already has. Do not repeat it for sender gating. (iteration 4)
- At-least-once chat delivery: the queue is at most once by design, the same conclusion iteration 3 reached for request delivery. (iteration 4)
- Memory search: with 60 entries and `remember --list` [SOURCE: .skilled/bin/bots.cjs:115], a search verb would add little. (iteration 4)
- Pairing-code brute force: already bounded by per-chat lockouts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:236-240]. (iteration 4)
- None new. (iteration 5)
- Re-checking delivery idempotency and needs-you retention in the runtime: iterations 3 and 4 covered them. This pass only checked the screen for pruning. (iteration 5)
- Reference repos for "did you mean" CLI patterns: the grep hits in turnstone and cmux were unrelated (console and VM code). (iteration 5)
- None this iteration. (iteration 6)
- Searching hooks under `.skilled/hooks/` for bots wiring: only the README matches. The real bots hook seam is the git post-commit hook under `.skilled/scripts/git-hooks/`. (iteration 6)
- Treating finding 3 as a scorer defect: the evidence points at bridge vocabulary, not at lane weights. (iteration 6)
- A `cli-external-orchestration` skill folder: it does not exist under that name in this checkout. Use `system-cli-orchestration`. (iteration 7)
- Running git to observe rebase hook behaviour: forbidden by the run constraints ("Do not touch git"). (iteration 7)
- Searching the sk-code, sk-git, system-deep-loop and CLI hub SKILL.md files for any bots consumer contract: none exists. The only cross-references are infrastructure (the sk-git worktree provision list and the remote-branch allowlist, and deep-loop's authority-flip type list and graph metadata). (iteration 7)
- No reference repository offered a crash-loop detector beyond backoff. Only turnstone's documented cooldown was relevant. (iteration 8)
- Re-checking grant scope breadth, approval drift on a manual run, runner signal handling and retry budgets: iterations 2 and 3 cover them. (iteration 8)
- Vault storage format (hex encoding, index lock): read and confirmed sound, nothing to recommend. (iteration 8)
- Grepping for test files named after each lib module overstates the gaps, because many modules (request-drain, the channel adapters) are tested through behaviour-named files. Use the behaviour grep instead. (iteration 9)
- Metrics or OpenTelemetry exporters for bots: bots is a local CLI whose only correlation field is the run id in the result ledger [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/result-ledger.ts:214]. The reference hits for otel or langfuse are hosted-service examples. Low fit. (iteration 9)
- Rereading every iteration in full. `research.md` already summarises iterations 1 to 6, 8 and 9, so only iterations 3 and 7 were read in detail. (iteration 10)

<!-- /ANCHOR:ruled-out-directions -->

---

<!-- ANCHOR:divergence-frontier -->
## 10A. SATURATED DIRECTIONS AND DIVERGENCE FRONTIER
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergence-frontier -->

---

<!-- ANCHOR:carried-forward-open-questions -->
## 11A. CARRIED-FORWARD OPEN QUESTIONS
[None yet]

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT
Prior bots research and fixes exist in this parent packet (no ripgrep hit on the topic phrase itself; the continuity ladder found no handover):
- `specs/system-skilled-bots/005-bots-refinement-research/research/research.md`: a 30-iteration fan-out with ranked R1-R13 (duplicate resend, drain exit codes, success templates, answer scope flags, post-commit silence, Esc dropping typed answers, `done/` unbounded, router keywords, quarantine cause), verified in its section 18.
- Children 001-015 under the same parent: follow-up research (R14-R19), TUI UX, chat exit, notices retention, command-asset drift test, answer send safety, commit hook trace, docs and router, screen cues, terminal polish, open-work loop, TUI style trials, theme, alignment remediation and residuals. Treat what they fixed as done; look for what is still missing.

### Bounded Context Snapshot
- Source pointers: `.skilled/skills/system-skilled-bots/` (SKILL.md, ARCHITECTURE.md, USER-GUIDE.md, ROUTER.md, hub-router.json, mode-registry.json, four mode packets skilled-bot-creation|execution|scheduling|status), `runtime/lib/` (TypeScript core), `runtime/bots-tui/` (Rust screen), `runtime/tests/`, `scripts/` (bots.cjs CLI), `feature-catalog/`, `manual-testing-playbook/`, `.skilled/commands/bots/` and `/doctor:bots`.
- Integration points: `.skilled/skills/system-skilled-advisor/`, hooks under `.skilled/` and runtime dirs, `.skilled/skills/system-spec-kit/`, `.skilled/skills/sk-code/`, `.skilled/skills/sk-git/`, `.skilled/skills/system-deep-loop/`, `.skilled/skills/cli-external-orchestration/`.
- Reference repos (untrusted, read only): `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/` with index `REFERENCE-REPOS.md`.
- Constraints: read-only research; cite file:line; mark inferences and UNKNOWNs.


---

## 13. RESEARCH BOUNDARIES
- Max iterations: 10
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls, 10 minutes
- Progressive synthesis: true (default)
- research/research.md ownership: workflow-owned canonical synthesis output
- Lifecycle branches: `new`, `resume`, `restart`, `completed-continue` through `--extend=N` and `--extend-minutes=M` (live)
- Deferred lifecycle branch: `fork` (not runtime-wired)
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A, including Section 10A pivot lineage
- Question injection surface: `{spec_folder}/research/inbox.jsonl`
- Question conflict owner: reducer registry; `question_conflict` events surface inbox/registry disagreements for operator decision
- Canonical pause sentinel: `research/.deep-research-pause`
- Capability matrix: `.skilled/skills/system-deep-loop/deep-research/assets/runtime-capabilities.json`
- Capability matrix doc: `.skilled/skills/system-deep-loop/deep-research/references/guides/capability-matrix.md`
- Capability resolver: `.skilled/skills/system-deep-loop/deep-research/scripts/runtime-capabilities.cjs`
- Current generation: 1
- Started: 2026-12-12T16:00:03Z

- Resource map: resource-map.md not present; skipping coverage gate
