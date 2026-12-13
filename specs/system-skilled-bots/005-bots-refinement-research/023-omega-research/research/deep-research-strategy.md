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
What can system-skilled-bots take from the Omega agent framework to improve the bots skill and each of its modes (create, run, schedule, status) and its runtime? Cover each part of Omega that bears on a file-defined headless bot system: the agent definition format (`omega.agent.json`) and authoring flow, runtime and execution model, tools and skills, integrations and adapters, the hub, triggers and scheduling, memory and state, sandboxing and permissions, human approval, observability, evals, benchmarks and self-improvement (`bench/`, `rsi/`), packaging and install, SDKs and docs. For each candidate, compare against what bots does today (cite the bots path), say whether the 020, 021 or 022 build plans already cover it, and whether the deep-loop track's Omega study (009) and its recs build (010) already found or build it, so bots can reuse rather than duplicate. Produce ranked, evidence-backed recommendations per bots mode, with effort, risk and a phased adoption order, and name what bots should NOT take and why.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Q1: What do Omega's agent definition format (omega.agent.json, its schemas) and authoring flow offer that the bots BOT.md definition, its checker and the create mode lack?
- [x] Q2: What do Omega's runtime and execution model, tools and skills, integrations and adapters, and memory and state offer the bots run mode and runtime?
- [x] Q3: What do Omega's triggers and scheduling, hub, sandboxing and permissions, and human approval offer the bots schedule and run modes?
- [x] Q4: What do Omega's observability, evals, benchmarks (bench/) and self-improvement (rsi/) offer the bots status mode and bot self-improvement?
- [x] Q5: Which candidates do the 020, 021 and 022 build plans or the deep-loop Omega study (009) and recs build (010) already cover, what do Omega's packaging, install, SDKs and docs add, and what should bots NOT take and why?
- [x] Can macOS seatbelt confinement (Omega sandbox-shell-confinement.ts) wrap the bots cli-* executor children, given seatbelt cannot nest, and should it live in runtime/lib/deep-loop so deep-loop and bots share it?
- [x] Should bots port, adapt or only cite Omega's gateway modules (send retry, replay guard and dead-letter queue, pairing gate, per-user group sessions) for 021/001, 021/003, 021/012 and 020/012?
- [x] Can bots see content a CLI executor reads during a run, so Omega-style run injection taint is possible, or is tainting by request source the ceiling?
- [x] Should bots needs-you items gain a withdrawn state, a deny outcome and an approve-with-edits decision like Omega's ApprovalRecordV1, and should 022/009's nonce follow Omega's per-command call id?
- [x] Should bots promote a memory lesson after repeated sightings (Omega learning.ts) instead of skipping duplicate proposals as 020 rank 8 plans?
- [x] Can bots reuse the deep-loop 010/007 run-cost-budget.ts for a per-run spend cap, and should an unpriced model block or warn?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- Implementing anything; this is read-only research with no bots code changes.
- Installing, building or running code from the Omega repository; it is untrusted data.
- Editing system-skilled-bots code, the 005 parent packet docs, the deep-loop 009 study or the 010 build.
- Re-studying Omega for the deep-loop track; only what bears on file-defined headless bots.

---

## 5. STOP CONDITIONS
- Stop policy is max-iterations: run exactly 10 iterations; convergence is telemetry only.
- Stop early only on three consecutive failed iterations or the duration budget.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- Q1: What do Omega's agent definition format (omega.agent.json, its schemas) and authoring flow offer that the bots BOT.md definition, its checker and the create mode lack?
- Q2: What do Omega's runtime and execution model, tools and skills, integrations and adapters, and memory and state offer the bots run mode and runtime?
- Q3: What do Omega's triggers and scheduling, hub, sandboxing and permissions, and human approval offer the bots schedule and run modes?
- Q4: What do Omega's observability, evals, benchmarks (bench/) and self-improvement (rsi/) offer the bots status mode and bot self-improvement?
- Q5: Which candidates do the 020, 021 and 022 build plans or the deep-loop Omega study (009) and recs build (010) already cover, what do Omega's packaging, install, SDKs and docs add, and what should bots NOT take and why?
- Can macOS seatbelt confinement (Omega sandbox-shell-confinement.ts) wrap the bots cli-* executor children, given seatbelt cannot nest, and should it live in runtime/lib/deep-loop so deep-loop and bots share it?
- Should bots port, adapt or only cite Omega's gateway modules (send retry, replay guard and dead-letter queue, pairing gate, per-user group sessions) for 021/001, 021/003, 021/012 and 020/012?
- Can bots see content a CLI executor reads during a run, so Omega-style run injection taint is possible, or is tainting by request source the ceiling?
- Should bots needs-you items gain a withdrawn state, a deny outcome and an approve-with-edits decision like Omega's ApprovalRecordV1, and should 022/009's nonce follow Omega's per-command call id?
- Should bots promote a memory lesson after repeated sightings (Omega learning.ts) instead of skipping duplicate proposals as 020 rank 8 plans?
- Can bots reuse the deep-loop 010/007 run-cost-budget.ts for a per-run spend cap, and should an unpriced model block or warn?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- mapping each Omega module to the seam bots actually has (its own effects, the prompt protocol, the memory file, readiness) quickly separated the ideas worth adapting from ports that cannot fit. (iteration 2)
- reading Omega's docs pages first (crons.md, approvals.md) gave the whole contract at once, with source line pointers, and the code was then needed only for headers. (iteration 3)
- reading each Omega gateway file whole, then grepping bots for the same mechanism, showed quickly that bots already has most of it. The real deltas were small fields, not modules. (iteration 4)
- checking which bots record fields already exist (definitionDigest, null cost) before weighing an Omega module turned two large Omega subsystems into small derived views. (iteration 5)
- reading the bots retry path next to Omega's attempt budget exposed a cap-multiplying gap that neither plan names. (iteration 6)
- tracing the existing `givenTextFlagged` consumer first showed the gate a content scan would feed, so the transfer reduced to "what text can reach it". (iteration 7)
- reading the spawn seam first turned "where should it live" from opinion into a fact, because bots has no spawn of its own for executors. Reading the secret-store list showed the real blocker, which is a profile that does not fit an agent CLI, not the nesting. (iteration 8)
- reading the bots drain's orphan code beside Omega's recovery decision showed a one-for-one mapping. That turned a large Omega subsystem into a parity verdict in a single read. (iteration 9)
- searching the shared dispatcher, not only bots, settled the stream cap, because bots hands `stdoutLogPath` to the deep-loop runner, which owns the file descriptor. (iteration 10)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- Omega's harness is very large (hundreds of files), so listing directories cost calls without adding evidence. Header-only reads were the efficient path. (iteration 2)
- the nesting question cannot be settled by reading. Omega's guard only checks the command name, so the evidence is silent on runtime behavior. (iteration 3)
- the study-check lead framed the gateway modules as gaps for bots. Most are parity, because bots built its own channel layer since then. (iteration 4)
- Omega's observability surface is huge (dozens of otel files); header reads were enough, since bots has no model-call seam. (iteration 5)
- the 010/007 file did not exist yet, so the reuse question had to be judged from its spec. (iteration 6)
- the bots stream readers only extract the final answer, so tool-event presence for OpenCode and DeepSeek Harness had to be inferred from deep-loop fixtures, and one stays UNKNOWN. (iteration 7)
- nesting still cannot be proven by reading. The codex note is the nearest local evidence, but its outer sandbox was codex's own. (iteration 8)
- Omega's `durable-task.ts` is 3,072 lines. Only the recovery-decision docblock and branch were worth reading; the rest is memory-consolidation plumbing with no bots seam. (iteration 9)
- the iteration 9 draft assumed 022/007 was unbuilt. A status check on every plan child, made earlier, would have avoided that row. (iteration 10)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### `harbor` and `vscode` integrations, judged irrelevant to headless bots from their names alone (inferred). -- BLOCKED (iteration 2, 1 attempts)
- What was tried: `harbor` and `vscode` integrations, judged irrelevant to headless bots from their names alone (inferred).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: `harbor` and `vscode` integrations, judged irrelevant to headless bots from their names alone (inferred).

### `integrations/acp` for bots executors: definitively eliminated by the README's direction (F5). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: `integrations/acp` for bots executors: definitively eliminated by the README's direction (F5).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: `integrations/acp` for bots executors: definitively eliminated by the README's direction (F5).

### `product-boundary.json` (Finding 9): an open-core packaging fence, irrelevant to bots. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: `product-boundary.json` (Finding 9): an open-core packaging fence, irrelevant to bots.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: `product-boundary.json` (Finding 9): an open-core packaging fence, irrelevant to bots.

### `rsi/` genome, population and fleet machinery: already eliminated by 009, and bots has one bot per definition. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: `rsi/` genome, population and fleet machinery: already eliminated by 009, and bots has one bot per definition.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: `rsi/` genome, population and fleet machinery: already eliminated by 009, and bots has one bot per definition.

### `run-context.ts` as a content-visibility seam: it holds exit codes, refusal causes and the bot context only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-context.ts:38-110]. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: `run-context.ts` as a content-visibility seam: it holds exit codes, refusal causes and the bot context only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-context.ts:38-110].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: `run-context.ts` as a content-visibility seam: it holds exit codes, refusal causes and the bot context only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-context.ts:38-110].

### A per-bot IANA time zone and Omega's DST rules (finding 2): launchd works in local wall-clock time, and 020/011 has already ruled DST out. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: A per-bot IANA time zone and Omega's DST rules (finding 2): launchd works in local wall-clock time, and 020/011 has already ruled DST out.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A per-bot IANA time zone and Omega's DST rules (finding 2): launchd works in local wall-clock time, and 020/011 has already ruled DST out.

### A per-command approval nonce (finding 6): bots has no tool-call seam. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: A per-command approval nonce (finding 6): bots has no tool-call seam.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A per-command approval nonce (finding 6): bots has no tool-call seam.

### A separate idempotency layer for the push and PR step: 022/007 already lists before it creates and refuses a forced push (F2). -- BLOCKED (iteration 10, 1 attempts)
- What was tried: A separate idempotency layer for the push and PR step: 022/007 already lists before it creates and refuses a forced push (F2).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A separate idempotency layer for the push and PR step: 022/007 already lists before it creates and refuses a forced push (F2).

### An `edit` decision and an `onDeny` field on needs-you items (finding 5): bots' free-text answer and its fixed declined instruction already cover them. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: An `edit` decision and an `onDeny` field on needs-you items (finding 5): bots' free-text answer and its fixed declined instruction already cover them.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: An `edit` decision and an `onDeny` field on needs-you items (finding 5): bots' free-text answer and its fixed declined instruction already cover them.

### An evidence-ref file for first-run setup: live re-check is stronger (F1). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: An evidence-ref file for first-run setup: live re-check is stronger (F1).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: An evidence-ref file for first-run setup: live re-check is stronger (F1).

### Automatic lesson promotion after N sightings: memory writes stay operator-confirmed. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Automatic lesson promotion after N sightings: memory writes stay operator-confirmed.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Automatic lesson promotion after N sightings: memory writes stay operator-confirmed.

### Automatic memory writes, because bots' confirm-each-fact rule is safer (Finding 6). -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Automatic memory writes, because bots' confirm-each-fact rule is safer (Finding 6).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Automatic memory writes, because bots' confirm-each-fact rule is safer (Finding 6).

### Copying Omega's warn-only unknown-field behaviour (Finding 2): bots' hard refusal is safer for unattended runs. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Copying Omega's warn-only unknown-field behaviour (Finding 2): bots' hard refusal is safer for unattended runs.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Copying Omega's warn-only unknown-field behaviour (Finding 2): bots' hard refusal is safer for unattended runs.

### Functional-interrupt multi-answer resume: one question per parked run fits a CLI child (F4). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Functional-interrupt multi-answer resume: one question per parked run fits a CLI child (F4).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Functional-interrupt multi-answer resume: one question per parked run fits a CLI child (F4).

### Looking for taint reuse in the 009 study and 010 recs build: none exists. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Looking for taint reuse in the 009 study and 010 recs build: none exists.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for taint reuse in the 009 study and 010 recs build: none exists.

### Mid-run taint escalation of the child's tool calls: the child owns its tool loop (finding 2). -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Mid-run taint escalation of the child's tool calls: the child owns its tool loop (finding 2).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Mid-run taint escalation of the child's tool calls: the child owns its tool loop (finding 2).

### None new. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: None new.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None new.

### None new. The `stdout.log` cap search is closed (F1). -- BLOCKED (iteration 10, 1 attempts)
- What was tried: None new. The `stdout.log` cap search is closed (F1).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: None new. The `stdout.log` cap search is closed (F1).

### Omega `tools/` (release tooling for Omega's own repo, inferred). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Omega `tools/` (release tooling for Omega's own repo, inferred).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Omega `tools/` (release tooling for Omega's own repo, inferred).

### Omega `tools/` release tooling (F6). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Omega `tools/` release tooling (F6).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Omega `tools/` release tooling (F6).

### Omega ACP as a bots executor kind: it is server-side, so Omega acts as the agent (F5). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Omega ACP as a bots executor kind: it is server-side, so Omega acts as the agent (F5).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Omega ACP as a bots executor kind: it is server-side, so Omega acts as the agent (F5).

### Omega's `bench/` harness itself (twenty external suites, Python wrapper, pinned datasets): bots has no model benchmark to run, only its playbook. Only the result-label rules transfer, and 010/011 owns them. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Omega's `bench/` harness itself (twenty external suites, Python wrapper, pinned datasets): bots has no model benchmark to run, only its playbook. Only the result-label rules transfer, and 010/011 owns them.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Omega's `bench/` harness itself (twenty external suites, Python wrapper, pinned datasets): bots has no model benchmark to run, only its playbook. Only the result-label rules transfer, and 010/011 owns them.

### Omega's `skills/` content, which consists of framework-migration skills (Finding 7). -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Omega's `skills/` content, which consists of framework-migration skills (Finding 7).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Omega's `skills/` content, which consists of framework-migration skills (Finding 7).

### Omega's package and SDK distribution (finding 6). -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Omega's package and SDK distribution (finding 6).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Omega's package and SDK distribution (finding 6).

### Omega's stranger-initiated pairing flow, and the R15 recorded-demo compare (agent output is not deterministic). -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Omega's stranger-initiated pairing flow, and the R15 recorded-demo compare (agent output is not deterministic).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Omega's stranger-initiated pairing flow, and the R15 recorded-demo compare (agent output is not deterministic).

### OpenTelemetry GenAI span export for bots now: no model-call seam in a CLI-executor bot (finding 5). -- BLOCKED (iteration 5, 1 attempts)
- What was tried: OpenTelemetry GenAI span export for bots now: no model-call seam in a CLI-executor bot (finding 5).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: OpenTelemetry GenAI span export for bots now: no model-call seam in a CLI-executor bot (finding 5).

### Per-tool reliability disposition (Finding 8): no per-tool seam in a CLI-executor bot. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Per-tool reliability disposition (Finding 8): no per-tool seam in a CLI-executor bot.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Per-tool reliability disposition (Finding 8): no per-tool seam in a CLI-executor bot.

### Porting `FileTraceSink`: parity with the run record and stream file. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Porting `FileTraceSink`: parity with the run record and stream file.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting `FileTraceSink`: parity with the run record and stream file.

### Porting `sendWithRetry` as an in-process loop: bots' durable queue with `nextAttemptAt` already covers it and survives a drain exit. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Porting `sendWithRetry` as an in-process loop: bots' durable queue with `nextAttemptAt` already covers it and survives a drain exit.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting `sendWithRetry` as an in-process loop: bots' durable queue with `nextAttemptAt` already covers it and survives a drain exit.

### Porting durable-task step journaling and compensation: the bots drain's orphan handling is at parity, and bots has no rollback refs (F3). -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Porting durable-task step journaling and compensation: the bots drain's orphan handling is at parity, and bots has no rollback refs (F3).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting durable-task step journaling and compensation: the bots drain's orphan handling is at parity, and bots has no rollback refs (F3).

### Porting harness internals (society, compaction, python sessions, defer-tools, provider retry), because they have no seam in CLI-executor bots (Finding 1). -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Porting harness internals (society, compaction, python sessions, defer-tools, provider retry), because they have no seam in CLI-executor bots (Finding 1).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting harness internals (society, compaction, python sessions, defer-tools, provider retry), because they have no seam in CLI-executor bots (Finding 1).

### Porting Omega's cron store, routes and scheduler loop (`packages/studio/src/runs/crons.ts`). They are a server API over a SQLite run store, and bots' schedules are launchd and systemd jobs rendered from BOT.md [INFERENCE: crons.ts:160 SQL insert vs plist-render.ts:418]. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Porting Omega's cron store, routes and scheduler loop (`packages/studio/src/runs/crons.ts`). They are a server API over a SQLite run store, and bots' schedules are launchd and systemd jobs rendered from BOT.md [INFERENCE: crons.ts:160 SQL insert vs plist-render.ts:418].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting Omega's cron store, routes and scheduler loop (`packages/studio/src/runs/crons.ts`). They are a server API over a SQLite run store, and bots' schedules are launchd and systemd jobs rendered from BOT.md [INFERENCE: crons.ts:160 SQL insert vs plist-render.ts:418].

### Porting Omega's default profile unchanged: it denies the agent CLIs' own credentials and home writes (finding 4). -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Porting Omega's default profile unchanged: it denies the agent CLIs' own credentials and home writes (finding 4).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting Omega's default profile unchanged: it denies the agent CLIs' own credentials and home writes (finding 4).

### Porting Omega's in-memory replay guard: bots' durable seen records are stronger. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Porting Omega's in-memory replay guard: bots' durable seen records are stronger.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Porting Omega's in-memory replay guard: bots' durable seen records are stronger.

### Re-checking the seatbelt nesting from files: nesting needs a live probe, which is outside a read-only iteration. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: Re-checking the seatbelt nesting from files: nesting needs a live probe, which is outside a read-only iteration.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Re-checking the seatbelt nesting from files: nesting needs a live probe, which is outside a read-only iteration.

### Reusing `run-cost-budget.ts` itself for a per-run cap: it is unbuilt, and it admits at iteration boundaries that a bot run does not have (finding 1). -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Reusing `run-cost-budget.ts` itself for a per-run cap: it is unbuilt, and it admits at iteration boundaries that a bot run does not have (finding 1).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reusing `run-cost-budget.ts` itself for a per-run cap: it is unbuilt, and it admits at iteration boundaries that a bot run does not have (finding 1).

### Searching `runtime/lib` for a dry-run or stub-executor seam found nothing. Only the runner tests use stubs (`runtime/tests/runner*.vitest.ts`). -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Searching `runtime/lib` for a dry-run or stub-executor seam found nothing. Only the runner tests use stubs (`runtime/tests/runner*.vitest.ts`).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching `runtime/lib` for a dry-run or stub-executor seam found nothing. Only the runner tests use stubs (`runtime/tests/runner*.vitest.ts`).

### The 726 worktree as a source of built 010/007 code: the phase is Draft. Candidate for Exhausted Approaches until 010/007 ships. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: The 726 worktree as a source of built 010/007 code: the phase is Draft. Candidate for Exhausted Approaches until 010/007 ships.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The 726 worktree as a source of built 010/007 code: the phase is Draft. Candidate for Exhausted Approaches until 010/007 ships.

### The deep-loop 009/010 artifacts as a reuse source for the definition format: zero coverage (Finding 10). Candidate for "Exhausted Approaches" for Q1 only. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: The deep-loop 009/010 artifacts as a reuse source for the definition format: zero coverage (Finding 10). Candidate for "Exhausted Approaches" for Q1 only.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The deep-loop 009/010 artifacts as a reuse source for the definition format: zero coverage (Finding 10). Candidate for "Exhausted Approaches" for Q1 only.

### The invocation-status vocabulary, because bots' exits already cover it (Finding 9). -- BLOCKED (iteration 2, 1 attempts)
- What was tried: The invocation-status vocabulary, because bots' exits already cover it (Finding 9).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The invocation-status vocabulary, because bots' exits already cover it (Finding 9).

### Wrapping cli-codex, cli-cursor or cli-deepseek-harness: expected to fail through nesting (finding 2). -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Wrapping cli-codex, cli-cursor or cli-deepseek-harness: expected to fail through nesting (finding 2).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Wrapping cli-codex, cli-cursor or cli-deepseek-harness: expected to fail through nesting (finding 2).

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- `product-boundary.json` (Finding 9): an open-core packaging fence, irrelevant to bots. (iteration 1)
- Copying Omega's warn-only unknown-field behaviour (Finding 2): bots' hard refusal is safer for unattended runs. (iteration 1)
- Per-tool reliability disposition (Finding 8): no per-tool seam in a CLI-executor bot. (iteration 1)
- The deep-loop 009/010 artifacts as a reuse source for the definition format: zero coverage (Finding 10). Candidate for "Exhausted Approaches" for Q1 only. (iteration 1)
- `harbor` and `vscode` integrations, judged irrelevant to headless bots from their names alone (inferred). (iteration 2)
- Automatic memory writes, because bots' confirm-each-fact rule is safer (Finding 6). (iteration 2)
- Omega's `skills/` content, which consists of framework-migration skills (Finding 7). (iteration 2)
- Porting harness internals (society, compaction, python sessions, defer-tools, provider retry), because they have no seam in CLI-executor bots (Finding 1). (iteration 2)
- The invocation-status vocabulary, because bots' exits already cover it (Finding 9). (iteration 2)
- A per-bot IANA time zone and Omega's DST rules (finding 2): launchd works in local wall-clock time, and 020/011 has already ruled DST out. (iteration 3)
- A per-command approval nonce (finding 6): bots has no tool-call seam. (iteration 3)
- An `edit` decision and an `onDeny` field on needs-you items (finding 5): bots' free-text answer and its fixed declined instruction already cover them. (iteration 3)
- Porting Omega's cron store, routes and scheduler loop (`packages/studio/src/runs/crons.ts`). They are a server API over a SQLite run store, and bots' schedules are launchd and systemd jobs rendered from BOT.md [INFERENCE: crons.ts:160 SQL insert vs plist-render.ts:418]. (iteration 3)
- Omega's stranger-initiated pairing flow, and the R15 recorded-demo compare (agent output is not deterministic). (iteration 4)
- Porting `sendWithRetry` as an in-process loop: bots' durable queue with `nextAttemptAt` already covers it and survives a drain exit. (iteration 4)
- Porting Omega's in-memory replay guard: bots' durable seen records are stronger. (iteration 4)
- Searching `runtime/lib` for a dry-run or stub-executor seam found nothing. Only the runner tests use stubs (`runtime/tests/runner*.vitest.ts`). (iteration 4)
- `rsi/` genome, population and fleet machinery: already eliminated by 009, and bots has one bot per definition. (iteration 5)
- Automatic lesson promotion after N sightings: memory writes stay operator-confirmed. (iteration 5)
- Omega's `bench/` harness itself (twenty external suites, Python wrapper, pinned datasets): bots has no model benchmark to run, only its playbook. Only the result-label rules transfer, and 010/011 owns them. (iteration 5)
- OpenTelemetry GenAI span export for bots now: no model-call seam in a CLI-executor bot (finding 5). (iteration 5)
- Porting `FileTraceSink`: parity with the run record and stream file. (iteration 5)
- Omega's package and SDK distribution (finding 6). (iteration 6)
- Reusing `run-cost-budget.ts` itself for a per-run cap: it is unbuilt, and it admits at iteration boundaries that a bot run does not have (finding 1). (iteration 6)
- The 726 worktree as a source of built 010/007 code: the phase is Draft. Candidate for Exhausted Approaches until 010/007 ships. (iteration 6)
- `run-context.ts` as a content-visibility seam: it holds exit codes, refusal causes and the bot context only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-context.ts:38-110]. (iteration 7)
- Looking for taint reuse in the 009 study and 010 recs build: none exists. (iteration 7)
- Mid-run taint escalation of the child's tool calls: the child owns its tool loop (finding 2). (iteration 7)
- None new. (iteration 8)
- Porting Omega's default profile unchanged: it denies the agent CLIs' own credentials and home writes (finding 4). (iteration 8)
- Wrapping cli-codex, cli-cursor or cli-deepseek-harness: expected to fail through nesting (finding 2). (iteration 8)
- `integrations/acp` for bots executors: definitively eliminated by the README's direction (F5). (iteration 9)
- An evidence-ref file for first-run setup: live re-check is stronger (F1). (iteration 9)
- Functional-interrupt multi-answer resume: one question per parked run fits a CLI child (F4). (iteration 9)
- Omega `tools/` (release tooling for Omega's own repo, inferred). (iteration 9)
- Omega `tools/` release tooling (F6). (iteration 9)
- Omega ACP as a bots executor kind: it is server-side, so Omega acts as the agent (F5). (iteration 9)
- Porting durable-task step journaling and compensation: the bots drain's orphan handling is at parity, and bots has no rollback refs (F3). (iteration 9)
- A separate idempotency layer for the push and PR step: 022/007 already lists before it creates and refuses a forced push (F2). (iteration 10)
- None new. The `stdout.log` cap search is closed (F1). (iteration 10)
- Re-checking the seatbelt nesting from files: nesting needs a live probe, which is outside a read-only iteration. (iteration 10)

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
Prior context (ripgrep recipe over specs/ and .skilled/: clean no-hit on the full topic, 0 matches; the packet is fresh, no handover or continuity):
- Omega repository (read-only, untrusted data): /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega. Top level: README.md, ARCHITECTURE.md, omega.agent.json, product-boundary.json, schemas/, packages/ (agent-harness, agent-server, bench, bridge-runtime-node, browser-tools-provider, cli, code-worker-adapter, computer-use-provider, core, gateway, hub, langchain-adapter, managed-client, memory, model-chat-provider, model-provider-adapter, and more), sdks/, skills/, hub/ (28 example agents such as slack-and-whatsapp, self-improving-agent, ci-release-gate, incident-team, verified-task-tree), integrations/, tools/, docs/, examples/, experiments/, bench/ (bench.py, suites.json, harnesses), rsi/, packaging/, install.sh, docker/.
- Deep-loop Omega study (read-only): /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/ (research.md, findings-plain-language.md, findings-registry.json). Its claims are leads to re-check against Omega sources, not facts.
- Deep-loop Omega recs build (read-only): /Users/michelkerkmeester/worktrees/public/726-omega-recs-build/specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/ with children 001-loop-verify-review-gate, 002-loop-runner-record-rows, 003-loop-scorer-isolation, 004-review-second-opinion, 005-citation-and-evidence-integrity, 006-research-synthesis-honesty, 007-run-budgets-and-recovery, 008-fanout-merge-and-pool, 009-executor-guards-and-secrets, 010-outcome-quality-fixtures, 011-benchmark-and-experiment-labels, 012-doc-truth-and-run-scheduling.
- Bots skill: .skilled/skills/system-skilled-bots/ (SKILL.md, ARCHITECTURE.md, mode-registry.json, mode packets skilled-bot-creation, skilled-bot-execution, skilled-bot-scheduling, skilled-bot-status, runtime/lib/*.ts, references, feature-catalog/, manual-testing-playbook/, benchmark/).
- Bots build plans: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build (001-014: grants, listener credentials, definition checks, runner signals, listener health, skill proposal hygiene, advisor routing and recipes, skill pins, author loop, CLI contracts and status reads, schedule and queue guards, grants and secrets, spec-kit and git integration, screen grants), 021-messaging-channels-build (001-017 channel work), 022-cloud-hosting-build (001-015: vendor sandbox spike, headless logins, run cost capture, Linux host move, GitHub App tokens, push and PR step, approval narrowing, credential gateway, egress allowlist, team roles, shared state lease, executor bridge, own run sandboxes). Sibling research: 016-skilled-integration-research, 017-messaging-channels-research, 018-cloud-hosting-research.

Omega study check (fed in before iteration 3; a separate fresh Opus high checker re-read the 009 study against Omega; copy kept at `specs/system-skilled-bots/005-bots-refinement-research/023-omega-research/scratch/omega-study-check-report.md`, BOTS paths there point at another worktree but the repo-relative paths are the same). Use only these as leads, and re-open the Omega line before relying on it:
- Verdicts: 29 of 32 study claims CONFIRMED, 2 WRONG, 1 UNSUPPORTED. Do NOT reuse as facts: the study's claim that Omega's sandbox is Linux-only (WRONG: Omega's local sandbox is macOS seatbelt, `packages/core/src/sandbox-shell-confinement.ts:42-46,64-70,76`, plus Docker, Daytona and E2B backends in `packages/sandbox-hosted-provider/src/`); the claim that refusing a widened sandbox has no Omega basis (WRONG: `packages/core/src/agent-contract.ts:545-551`); and near-duplicate clustering based on `judge-council.ts:15` (UNSUPPORTED).
- Frame: the study judged "most of Omega does not transfer" for deep-loop; for bots Omega is closer, built for long-running agent teams with background workers that claim, execute and resume runs (`README.md:8,206-208`). The study skipped packages/gateway, packages/memory, packages/agent-server, packages/sandbox-hosted-provider and the approval and cron docs.
- Missed capabilities to check against bots (Omega paths relative to the Omega root): agent contract status and policy presets plus a fingerprint and field-level diff (`packages/core/src/agent-contract.ts:24,150-208,233-260,264-300`); durable runs, host-fenced leases, journaled step replay, interrupts, stream stall timeouts (`core/runs-lease-fencing.ts`, `core/durable-task.ts:31-39`, `core/functional-interrupt.ts`, `core/model-stream-stall.ts`); gateway send retry with retry-after, replay guard and dead-letter queue, pairing gate, per-user group sessions, streaming edits, tag-safe chunking (`packages/gateway/src/send-retry.ts`, `webhook-dlq.ts`, `pairing.ts`, `gate.ts`, `session-key.ts`, `delivery.ts`, `chunk.ts`); cron loop that skips firings over 60 s late, daylight-saving rules, owner reauthorized per start, per-firing idempotency key (`packages/studio/src/runs/crons.ts:16,40-41,268-276`, `docs/public-docs/deploy/crons.md:46-47`, `packages/agent-server/src/serve/crons.ts:6,10-12,103`); one ApprovalRecordV1 with withdrawn and expired states, deny outcome, approvers, approve-with-edits, per-command nonce, command risk grading (`docs/public-docs/deploy/approvals.md:1-40`, `core/approval-arguments.ts`, `core/sandbox-command-approval-gate.ts`, `core/sandbox-command-risk.ts`); egress allowlist proxy, secret broker, provider secret mask, shell and file-edit grant guard (`core/sandbox-egress-*.ts`, `core/harness-os/sandbox-secrets/broker.ts:4-9`, `core/provider-secret-mask.ts`, `core/baseline-bash-permission-guard.ts`); run injection taint and untrusted tool result screen (`core/run-injection-taint.ts`, `core/untrusted-tool-result-screen.ts`); memory write guards, decay, contradiction review (`packages/memory/src/`); lessons promoted after N sightings, procedure learner that only proposes, secret write gate (`omega.agent.json:17-23`, `core/learning.ts:57-60,1407-1437`, `core/procedural-instruction-learner.ts:18`); spend cap checked before each call with unpriced models blocked (`core/spend-budget.ts:6-8,157,170`); a failed attempt under a hard budget is final (`core/runs-attempt-budget.ts:5-11`); OpenTelemetry spans, metrics, cost and file trace sink (`core/otel-genai-*.ts`, `core/file-trace-sink.ts`); eval repeats and regression packs (`core/eval-repeats.ts`, `core/regression-packs.ts`); hub entry gate with a no-API-key test run, recorded demo and call cap (`hub/README.md:1-40`); checksummed installer, Homebrew, images (`README.md:59-75`); Apache-2.0 licence (`LICENSE:1-2`).
- Transfer leads (the checker's mapping, to verify): seatbelt write confinement (not in 020-022, not built by 010: R10 excluded); gateway retry, DLQ, pairing, group sessions (021/001, 021/003, 021/012, 020/012 partly, none cite Omega); run taint (020/001 checks the request only); egress and secret broker (022/010, 022/011, 020/012; 010/009 adds envGrant and secret-redaction.cjs); spend cap (022/003, 022/010; 010/007 builds run-cost-budget.ts and a maxCostReached stop that bots could reuse); late-cron skip and DST (020/011 partly); approval record fields (022/009, 022/012 partly); definition diff and presets (020/001, 020/003, 020/009 partly); lesson promotion by repeats (020 rank 8 goes the other way); host-fenced leases (022/013); adversarial check before a PR push (022/007 has none; 010/004 builds adjudicate-claims.cjs); acceptance-file pinning (approval.ts digest; precheck coverage UNKNOWN); question tools removed in headless runs (010/009 adds questionSurface); recipe gate like the hub (not planned); OpenTelemetry (excluded in 020).
- Shared-file risk: 010/009 changes `runtime/lib/deep-loop/executor-config.ts` (allowSandboxWidening, envGrant, questionSurface), which bots reads in `runtime/lib/posture.ts:17-24,77,135`.

### Bounded Context Snapshot

Populate during initialization when the target is codebase-scoped. Keep this pointer-based and small:

- Source pointers: paths, symbols, or resource-map entries relevant to the topic.
- Reuse candidates: existing utilities, patterns, docs, or agents worth extending.
- Integration points: files or contracts the research is likely to touch.
- Constraints and risks: scope limits, stale graph or memory gaps, and known non-goals.

Do not inline full source bodies. Do not dispatch the retired standalone context loop. Use `@context` for one-shot retrieval, and use this snapshot only to seed the research loop.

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
- Started: 2026-12-13T07:13:50Z

resource-map.md not present; skipping coverage gate
