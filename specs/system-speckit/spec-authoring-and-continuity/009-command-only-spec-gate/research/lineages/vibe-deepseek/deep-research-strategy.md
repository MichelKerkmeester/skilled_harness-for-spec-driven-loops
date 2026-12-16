---
title: Deep Research Strategy - Command-Only Spec Gate
description: Research strategy packet for the command-only spec gate feature flag lineage.
trigger_phrases:
  - "command-only spec gate"
  - "gate 3 feature flag"
  - "research strategy"
importance_tier: normal
contextType: planning
version: 1.14.3.0
---

# Deep Research Strategy - Command-Only Spec Gate

## 1. OVERVIEW

### Purpose

Tracks the command-only spec gate research: how to make the Gate 3 spec-folder question appear only when a spec-integrated command is manually triggered, behind a feature flag that the Skilled source defaults OFF and Barter coder enables through its overlays.

### Usage

- Init populates Topic, Key Questions, Non-goals, Stop Conditions, Known Context, Research Boundaries.
- Per iteration the `@deep-research` leaf writes `iterations/iteration-NNN.md` and a delta, then the reducer refreshes sections 3, 6, 7-11A.

---

## 2. TOPIC

Command-only spec gate as a feature flag. The Gate 3 spec-folder question should appear only when a command with spec-kit integration is manually triggered (`/speckit:plan`, `/speckit:complete`, `/deep:research`, `/deep:review`, `/deep:loop`, `/create:*` and any other spec-integrated command), following that command's interactive setup flow. Without a command, agents assume no spec folder. The work covers the spec-gate hook surfaces (`system-spec-kit/shared/gate-3-classifier.ts`, `runtime/hooks`, `hook-flags.env`, `ENV-REFERENCE.md`, `/doctor:env`), the root-doc Gate 3 and section 6 wording (which must read the flag rather than hard-code either behavior), every runtime (Claude Code, OpenCode, Codex, Pi, Mistral Vibe, Hermes), the rollout from Skilled source (OFF by default) to sandboxes (ON) to Barter coder overlays, an audit of every current command for spec-kit integration and interactive setup correctness, and a ranked implementation plan with file-level changes, per-runtime tests and risks.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] How does the Gate 3 spec-folder question originate today, and which flag surface can carry a command-only mode through the spec-gate hook?
- [x] Which AGENTS.md and CLAUDE.md Gate 3 and section 6 passages must change to read the flag instead of hard-coding either behavior?
- [x] How does each runtime (Claude Code, OpenCode, Codex, Pi, Mistral Vibe, Hermes) reach the spec-gate hook, and how would each read the flag?
- [x] What rollout path takes the flag from OFF in the Skilled source to ON in sandboxes and then into Barter coder overlays, and how is it tested per runtime?
- [x] Which commands carry spec-kit integration, and does each one still bind a spec folder correctly when the flag is on?
- [x] What is the ranked implementation plan with file-level changes, per-runtime test approach and risks?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS

- Implementing the flag. This lineage researches and plans; it does not edit hooks, root docs or commands.
- Redesigning the Gate 3 question protocol beyond making its trigger command-scoped.
- Changing Barter coder's vendoring model, or editing the nested `barter/ai-speckit` tree (read-only evidence if present).
- Re-litigating the documentation scope of the change (pre-resolved: the plan covers source docs plus the runtime root docs the flag must be discoverable from).

---

## 5. STOP CONDITIONS

- Convergence: `newInfoRatio` at or below 0.05 for the configured window, or 20 iterations.
- All six key questions answered with cited evidence and the ranked plan written.
- Blocked: the spec-gate hook, `hook-flags.env`, or the runtime hook wiring cannot be located, leaving the flag path unevidenced.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- How does the Gate 3 spec-folder question originate today, and which flag surface can carry a command-only mode through the spec-gate hook?
- Which AGENTS.md and CLAUDE.md Gate 3 and section 6 passages must change to read the flag instead of hard-coding either behavior?
- How does each runtime (Claude Code, OpenCode, Codex, Pi, Mistral Vibe, Hermes) reach the spec-gate hook, and how would each read the flag?
- What rollout path takes the flag from OFF in the Skilled source to ON in sandboxes and then into Barter coder overlays, and how is it tested per runtime?
- Which commands carry spec-kit integration, and does each one still bind a spec folder correctly when the flag is on?
- What is the ranked implementation plan with file-level changes, per-runtime test approach and risks?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- grepping the flag token `SYSTEM_SPEC_GATE` before reading any single file surfaced the canonical README in one step, and that README is the map of every adapter. Reading the type surface of the classifier rather than its 941-line body was enough to establish that no command signal exists. (iteration 1)
- reading the two Claude adapters verbatim settled both the classify and the enforce contracts in one pass, and grepping for `classificationOptions` proved reachability rather than assuming it from the type definition. (iteration 2)
- one grep loop over the six adapter files produced the whole comparison table, because each adapter funnels through the same two core functions. That is the cheapest possible cross-runtime evidence. (iteration 3)
- reading the doctor router rather than its YAML asset answered the integration question in one screen, because the router names its own data sources. The ENV-REFERENCE preamble then supplied both the type vocabulary and the security precedent. (iteration 4)
- reading the whole Gate 3 block plus the two post-execution rules found the three passages that would silently re-introduce the question. A narrower read of the Gate 3 block alone would have missed both hard blocks. (iteration 5)
- the per-file matrix produced four findings at once, because a zero spec-folder count next to a high `:auto` count is exactly the shape of a command that resolves other inputs but never a packet. Reading `speckit-plan.yaml`'s mode table then found the one line that attributes the question to the gate. (iteration 6)
- grepping `Gate 3` across the non-deep families returned almost nothing, which is itself the answer: those families do not participate. The manifest hit in that same grep then exposed the duplicated Gate 3 body, which no amount of command reading would have found. (iteration 7)
- reading Barter's overlay README explained the whole delivery model in one screen, and diffing its live switch file against the example produced a precise statement of today's state. The gitignore check then converted "use hook-flags.env" from a plan step into a named risk. (iteration 8)
- ordering by dependency fell out of one fact, that the core reads the resolver, so R1 and R2 are one unit. Everything else could then be ranked by what it unblocks rather than by size. (iteration 9)
- the two test files answered the test-approach question with their own idioms rather than a design opinion, and the README's configuration paragraph turned a flagged inference into a documented contract in one read. (iteration 10)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- the first survey assumed the skill lived at `system-spec-kit/` in the repo root, which does not exist; the real path is `.skilled/skills/system-spec-kit/`. One wasted call. (iteration 1)
- the first command-signal grep guessed at marker names (`SPECKIT_COMMAND`, `commandName`). The signal the repository actually uses is the `<command-name>` tag family, which only surfaced when searching for tag literals. (iteration 2)
- the assumption that each runtime has a gate test file was wrong; the find returned four test files for five runtimes plus the classifier, which changes the plan's test section rather than its design. (iteration 3)
- nothing failed this iteration; the earlier assumption that a static flag registry existed was already ruled out in iteration 1 and did not need re-testing. (iteration 4)
- the root-doc mirror check assumed a CLAUDE.md existed; the `ls` returned nothing and the finding had to be recorded as an absence. Better to check existence before designing around a file. (iteration 5)
- the matrix cannot distinguish a command that asks about an output path from one that asks about a packet, and `create/*` shows both shapes. That distinction is deferred rather than guessed. (iteration 6)
- the mention-count matrix alone would have called `/create:changelog` integrated on two hits, when one of them exists to say the integration was removed. (iteration 7)
- the overlay manifest query assumed an `entries` key and returned zero, so no entry-level claim could be made. The README's structure section carried the needed facts instead. (iteration 8)
- nothing failed, but the plan is only as good as the untested assumption that each runtime forwards its launching shell's environment to hook processes. That is stated as inference rather than folded into the plan as fact. (iteration 9)
- nothing failed. The risk register is judgment, so each risk carries its source or is marked as accepted rather than proven. (iteration 10)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### A separate test harness for the flag per runtime. The existing spawn harness already scrubs and overrides gate env, so extending it is cheaper and proves the real adapter path. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: A separate test harness for the flag per runtime. The existing spawn harness already scrubs and overrides gate env, so extending it is cheaper and proves the real adapter path.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A separate test harness for the flag per runtime. The existing spawn harness already scrubs and overrides gate env, so extending it is cheaper and proves the real adapter path.

### A single uniform command-signal source across runtimes. Findings 3 and 6 show the transports differ too much: OpenCode has a client history API, Codex has only prompt text, Vibe has three separate hook surfaces. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: A single uniform command-signal source across runtimes. Findings 3 and 6 show the transports differ too much: OpenCode has a client history API, Codex has only prompt text, Vibe has three separate hook surfaces.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A single uniform command-signal source across runtimes. Findings 3 and 6 show the transports differ too much: OpenCode has a client history API, Codex has only prompt text, Vibe has three separate hook surfaces.

### Adding a flag check inside the Gate 3 block alone. Findings 1 and 3 show four other passages would re-introduce the question. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Adding a flag check inside the Gate 3 block alone. Findings 1 and 3 show four other passages would re-introduce the question.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Adding a flag check inside the Gate 3 block alone. Findings 1 and 3 show four other passages would re-introduce the question.

### Adding the flag check to each adapter instead of the core. Five copies of one policy, and the core already owns the environment read. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Adding the flag check to each adapter instead of the core. Five copies of one policy, and the core already owns the environment read.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Adding the flag check to each adapter instead of the core. Five copies of one policy, and the core already owns the environment read.

### Adding the flag only to `.env.example`. The doctor adds `.env.example` settings the reference omits, but the reference is the documented contract and the hooks README's concern table is what a reader checks first. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Adding the flag only to `.env.example`. The doctor adds `.env.example` settings the reference omits, but the reference is the documented contract and the hooks README's concern table is what a reader checks first.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Adding the flag only to `.env.example`. The doctor adds `.env.example` settings the reference omits, but the reference is the documented contract and the hooks README's concern table is what a reader checks first.

### Assuming `/speckit:plan` needs new setup logic for the flag. It already has both an asking path and an auto-create path; only the Gate-3 attribution line needs to change. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Assuming `/speckit:plan` needs new setup logic for the flag. It already has both an asking path and an auto-create path; only the Gate-3 attribution line needs to change.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Assuming `/speckit:plan` needs new setup logic for the flag. It already has both an asking path and an auto-create path; only the Gate-3 attribution line needs to change.

### Automating the rollout through `/doctor:overlay`: it is INTERACTIVE-only and gates every write on a yes. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Automating the rollout through `/doctor:overlay`: it is INTERACTIVE-only and gates every write on a yes.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Automating the rollout through `/doctor:overlay`: it is INTERACTIVE-only and gates every write on a yes.

### Counting spec-folder mentions as a proxy for integration quality. `/speckit:complete` scores zero while clearly operating on a packet, so the count is a triage signal only and each command's binding path has to be read. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Counting spec-folder mentions as a proxy for integration quality. `/speckit:complete` scores zero while clearly operating on a packet, so the count is a triage signal only and each command's binding path has to be read.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Counting spec-folder mentions as a proxy for integration quality. `/speckit:complete` scores zero while clearly operating on a packet, so the count is a triage signal only and each command's binding path has to be read.

### Editing a `CLAUDE.md` in this repository. It does not exist, and the embed engine is what produces the Claude copy in a target repository. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Editing a `CLAUDE.md` in this repository. It does not exist, and the embed engine is what produces the Claude copy in a target repository.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Editing a `CLAUDE.md` in this repository. It does not exist, and the embed engine is what produces the Claude copy in a target repository.

### Editing only `AGENTS.md` for the wording change, because the manifest carries a second Gate 3 body. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Editing only `AGENTS.md` for the wording change, because the manifest carries a second Gate 3 body.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Editing only `AGENTS.md` for the wording change, because the manifest carries a second Gate 3 body.

### Enabling the flag by patching Barter's vendored `.skilled` tree: replaced wholesale on the next re-pin. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Enabling the flag by patching Barter's vendored `.skilled` tree: replaced wholesale on the next re-pin.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Enabling the flag by patching Barter's vendored `.skilled` tree: replaced wholesale on the next re-pin.

### Looking for a runtime-specific AGENTS.md under `.opencode`, `.codex`, `.pi`, `.vibe` or `.hermes`: none exists, and the manifest plus the compose engine is the whole propagation mechanism. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Looking for a runtime-specific AGENTS.md under `.opencode`, `.codex`, `.pi`, `.vibe` or `.hermes`: none exists, and the manifest plus the compose engine is the whole propagation mechanism.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for a runtime-specific AGENTS.md under `.opencode`, `.codex`, `.pi`, `.vibe` or `.hermes`: none exists, and the manifest plus the compose engine is the whole propagation mechanism.

### Looking for a Vibe or OpenCode gate test to extend: none exists, so the plan has to add them rather than modify them. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Looking for a Vibe or OpenCode gate test to extend: none exists, so the plan has to add them rather than modify them.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for a Vibe or OpenCode gate test to extend: none exists, so the plan has to add them rather than modify them.

### Looking for an existing "command mode" precedent to copy in the hook layer: none exists beyond the unreachable `CommandContract` option, so this flag is new surface rather than a switch flip. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Looking for an existing "command mode" precedent to copy in the hook layer: none exists beyond the unreachable `CommandContract` option, so this flag is new surface rather than a switch flip.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Looking for an existing "command mode" precedent to copy in the hook layer: none exists beyond the unreachable `CommandContract` option, so this flag is new surface rather than a switch flip.

### Making the flag an exact-`1` process-environment-only switch like `SYSTEM_SPEC_GATE_ENFORCE`. Enforcement grants or removes write authority and must stay locked down; asking is a preference, and a team needs a durable way to set it. The trade-off is named in the risk register instead. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Making the flag an exact-`1` process-environment-only switch like `SYSTEM_SPEC_GATE_ENFORCE`. Enforcement grants or removes write authority and must stay locked down; asking is a preference, and a team needs a durable way to set it. The trade-off is named in the risk register instead.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Making the flag an exact-`1` process-environment-only switch like `SYSTEM_SPEC_GATE_ENFORCE`. Enforcement grants or removes write authority and must stay locked down; asking is a preference, and a team needs a durable way to set it. The trade-off is named in the risk register instead.

### Making the new switch a concern switch (`SYSTEM_SPEC_GATE_COMMAND_ONLY_DISABLED` style). The concern machinery exists to disable a whole hook, whereas this flag changes what the hook says, not whether it runs. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Making the new switch a concern switch (`SYSTEM_SPEC_GATE_COMMAND_ONLY_DISABLED` style). The concern machinery exists to disable a whole hook, whereas this flag changes what the hook says, not whether it runs.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Making the new switch a concern switch (`SYSTEM_SPEC_GATE_COMMAND_ONLY_DISABLED` style). The concern machinery exists to disable a whole hook, whereas this flag changes what the hook says, not whether it runs.

### Querying the overlay manifest for an existing hook-flags entry: there is none, so Barter has no precedent for overlaying a switch file and the plan must create the pattern or avoid it. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Querying the overlay manifest for an existing hook-flags entry: there is none, so Barter has no precedent for overlaying a switch file and the plan must create the pattern or avoid it.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Querying the overlay manifest for an existing hook-flags entry: there is none, so Barter has no precedent for overlaying a switch file and the plan must create the pattern or avoid it.

### Reading the classifier as the place to add the flag. It is a pure function over prompt text with an options object; the session/gate state and the environment live in the core, so a flag check there would be untestable in isolation and would not see the file-or-environment precedence. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Reading the classifier as the place to add the flag. It is a pure function over prompt text with an options object; the session/gate state and the environment live in the core, so a flag check there would be untestable in isolation and would not see the file-or-environment precedence.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reading the classifier as the place to add the flag. It is a pure function over prompt text with an options object; the session/gate state and the environment live in the core, so a flag check there would be untestable in isolation and would not see the file-or-environment precedence.

### Relying on `hook-flags.env` alone for a team-wide default, because the file is gitignored and per-developer. -- BLOCKED (iteration 8, 1 attempts)
- What was tried: Relying on `hook-flags.env` alone for a team-wide default, because the file is gitignored and per-developer.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Relying on `hook-flags.env` alone for a team-wide default, because the file is gitignored and per-developer.

### Reusing `CommandContract` as-is to mean "no command invoked". It is a positive declaration from a command that already bound a folder, and it is unreachable because no adapter constructs it. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Reusing `CommandContract` as-is to mean "no command invoked". It is a positive declaration from a command that already bound a folder, and it is unreachable because no adapter constructs it.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Reusing `CommandContract` as-is to mean "no command invoked". It is a positive declaration from a command that already bound a folder, and it is unreachable because no adapter constructs it.

### Searching `.skilled/bin` and `.skilled/scripts` for an AGENTS.md generator returned nothing; the generator lives in the doctor command's scripts, which is why the first search missed it. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Searching `.skilled/bin` and `.skilled/scripts` for an AGENTS.md generator returned nothing; the generator lives in the doctor command's scripts, which is why the first search missed it.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching `.skilled/bin` and `.skilled/scripts` for an AGENTS.md generator returned nothing; the generator lives in the doctor command's scripts, which is why the first search missed it.

### Searching for a runtime-side env-forwarding test: none exists, and the documented configuration contract is the available evidence. Recorded rather than pursued. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: Searching for a runtime-side env-forwarding test: none exists, and the documented configuration contract is the available evidence. Recorded rather than pursued.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching for a runtime-side env-forwarding test: none exists, and the documented configuration contract is the available evidence. Recorded rather than pursued.

### Searching for an `active-command` or `command-context` marker file: none exists, so a marker-file transport would be new machinery, not reuse. Recorded rather than pursued further. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Searching for an `active-command` or `command-context` marker file: none exists, so a marker-file transport would be new machinery, not reuse. Recorded rather than pursued further.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching for an `active-command` or `command-context` marker file: none exists, so a marker-file transport would be new machinery, not reuse. Recorded rather than pursued further.

### Searching the doctor assets for a static flag list: the workflow reads the reference instead, so there is no list to edit. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: Searching the doctor assets for a static flag list: the workflow reads the reference instead, so there is no list to edit.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching the doctor assets for a static flag list: the workflow reads the reference instead, so there is no list to edit.

### Searching the repository root for a Hermes runtime tree (`ls -d .hermes*`) returned nothing. Hermes coverage must come from another location or from the runtime-mirrors registry; that is deferred to the runtime-parity iteration rather than re-probed here. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Searching the repository root for a Hermes runtime tree (`ls -d .hermes*`) returned nothing. Hermes coverage must come from another location or from the runtime-mirrors registry; that is deferred to the runtime-parity iteration rather than re-probed here.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Searching the repository root for a Hermes runtime tree (`ls -d .hermes*`) returned nothing. Hermes coverage must come from another location or from the runtime-mirrors registry; that is deferred to the runtime-parity iteration rather than re-probed here.

### Splitting the flag per runtime. Five adapters read the same core, so one flag covers all five; a per-runtime flag would add surfaces without adding capability. -- BLOCKED (iteration 9, 1 attempts)
- What was tried: Splitting the flag per runtime. Five adapters read the same core, so one flag covers all five; a per-runtime flag would add surfaces without adding capability.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Splitting the flag per runtime. Five adapters read the same core, so one flag covers all five; a per-runtime flag would add surfaces without adding capability.

### Treating `:auto` as "the gate stays silent" evidence. `speckit-plan.yaml` says the gate question is still put when no folder is bound, which is the opposite. -- BLOCKED (iteration 6, 1 attempts)
- What was tried: Treating `:auto` as "the gate stays silent" evidence. `speckit-plan.yaml` says the gate question is still put when no folder is bound, which is the opposite.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating `:auto` as "the gate stays silent" evidence. `speckit-plan.yaml` says the gate question is still put when no folder is bound, which is the opposite.

### Treating `CommandContract` as the existing implementation of command-only mode. It only suppresses the question when a command already bound a folder; it cannot say "this turn came from no command, so assume no folder". -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Treating `CommandContract` as the existing implementation of command-only mode. It only suppresses the question when a command already bound a folder; it cannot say "this turn came from no command, so assume no folder".
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating `CommandContract` as the existing implementation of command-only mode. It only suppresses the question when a command already bound a folder; it cannot say "this turn came from no command, so assume no folder".

### Treating Hermes as a sixth test target. There is no adapter, so there is nothing to test; the honest scope is five runtimes. -- BLOCKED (iteration 10, 1 attempts)
- What was tried: Treating Hermes as a sixth test target. There is no adapter, so there is nothing to test; the honest scope is five runtimes.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating Hermes as a sixth test target. There is no adapter, so there is nothing to test; the honest scope is five runtimes.

### Treating the whole `create/*` family as spec-integrated. Nine of thirteen commands take an output path, so only the four with a folder question belong in the flag's audit. -- BLOCKED (iteration 7, 1 attempts)
- What was tried: Treating the whole `create/*` family as spec-integrated. Nine of thirteen commands take an output path, so only the four with a folder question belong in the flag's audit.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Treating the whole `create/*` family as spec-integrated. Nine of thirteen commands take an output path, so only the four with a folder question belong in the flag's audit.

### Using an env var exported by the command document as the command signal, for the process-isolation reason in finding 7. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Using an env var exported by the command document as the command signal, for the process-isolation reason in finding 7.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Using an env var exported by the command document as the command signal, for the process-isolation reason in finding 7.

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
- Reading the classifier as the place to add the flag. It is a pure function over prompt text with an options object; the session/gate state and the environment live in the core, so a flag check there would be untestable in isolation and would not see the file-or-environment precedence. (iteration 1)
- Searching the repository root for a Hermes runtime tree (`ls -d .hermes*`) returned nothing. Hermes coverage must come from another location or from the runtime-mirrors registry; that is deferred to the runtime-parity iteration rather than re-probed here. (iteration 1)
- Treating `CommandContract` as the existing implementation of command-only mode. It only suppresses the question when a command already bound a folder; it cannot say "this turn came from no command, so assume no folder". (iteration 1)
- Reusing `CommandContract` as-is to mean "no command invoked". It is a positive declaration from a command that already bound a folder, and it is unreachable because no adapter constructs it. (iteration 2)
- Searching for an `active-command` or `command-context` marker file: none exists, so a marker-file transport would be new machinery, not reuse. Recorded rather than pursued further. (iteration 2)
- Using an env var exported by the command document as the command signal, for the process-isolation reason in finding 7. (iteration 2)
- A single uniform command-signal source across runtimes. Findings 3 and 6 show the transports differ too much: OpenCode has a client history API, Codex has only prompt text, Vibe has three separate hook surfaces. (iteration 3)
- Adding the flag check to each adapter instead of the core. Five copies of one policy, and the core already owns the environment read. (iteration 3)
- Looking for a Vibe or OpenCode gate test to extend: none exists, so the plan has to add them rather than modify them. (iteration 3)
- Adding the flag only to `.env.example`. The doctor adds `.env.example` settings the reference omits, but the reference is the documented contract and the hooks README's concern table is what a reader checks first. (iteration 4)
- Making the new switch a concern switch (`SYSTEM_SPEC_GATE_COMMAND_ONLY_DISABLED` style). The concern machinery exists to disable a whole hook, whereas this flag changes what the hook says, not whether it runs. (iteration 4)
- Searching the doctor assets for a static flag list: the workflow reads the reference instead, so there is no list to edit. (iteration 4)
- Adding a flag check inside the Gate 3 block alone. Findings 1 and 3 show four other passages would re-introduce the question. (iteration 5)
- Editing a `CLAUDE.md` in this repository. It does not exist, and the embed engine is what produces the Claude copy in a target repository. (iteration 5)
- Searching `.skilled/bin` and `.skilled/scripts` for an AGENTS.md generator returned nothing; the generator lives in the doctor command's scripts, which is why the first search missed it. (iteration 5)
- Assuming `/speckit:plan` needs new setup logic for the flag. It already has both an asking path and an auto-create path; only the Gate-3 attribution line needs to change. (iteration 6)
- Counting spec-folder mentions as a proxy for integration quality. `/speckit:complete` scores zero while clearly operating on a packet, so the count is a triage signal only and each command's binding path has to be read. (iteration 6)
- Treating `:auto` as "the gate stays silent" evidence. `speckit-plan.yaml` says the gate question is still put when no folder is bound, which is the opposite. (iteration 6)
- Editing only `AGENTS.md` for the wording change, because the manifest carries a second Gate 3 body. (iteration 7)
- Looking for a runtime-specific AGENTS.md under `.opencode`, `.codex`, `.pi`, `.vibe` or `.hermes`: none exists, and the manifest plus the compose engine is the whole propagation mechanism. (iteration 7)
- Treating the whole `create/*` family as spec-integrated. Nine of thirteen commands take an output path, so only the four with a folder question belong in the flag's audit. (iteration 7)
- Automating the rollout through `/doctor:overlay`: it is INTERACTIVE-only and gates every write on a yes. (iteration 8)
- Enabling the flag by patching Barter's vendored `.skilled` tree: replaced wholesale on the next re-pin. (iteration 8)
- Querying the overlay manifest for an existing hook-flags entry: there is none, so Barter has no precedent for overlaying a switch file and the plan must create the pattern or avoid it. (iteration 8)
- Relying on `hook-flags.env` alone for a team-wide default, because the file is gitignored and per-developer. (iteration 8)
- Looking for an existing "command mode" precedent to copy in the hook layer: none exists beyond the unreachable `CommandContract` option, so this flag is new surface rather than a switch flip. (iteration 9)
- Making the flag an exact-`1` process-environment-only switch like `SYSTEM_SPEC_GATE_ENFORCE`. Enforcement grants or removes write authority and must stay locked down; asking is a preference, and a team needs a durable way to set it. The trade-off is named in the risk register instead. (iteration 9)
- Splitting the flag per runtime. Five adapters read the same core, so one flag covers all five; a per-runtime flag would add surfaces without adding capability. (iteration 9)
- A separate test harness for the flag per runtime. The existing spawn harness already scrubs and overrides gate env, so extending it is cheaper and proves the real adapter path. (iteration 10)
- Searching for a runtime-side env-forwarding test: none exists, and the documented configuration contract is the available evidence. Recorded rather than pursued. (iteration 10)
- Treating Hermes as a sixth test target. There is no adapter, so there is nothing to test; the honest scope is five runtimes. (iteration 10)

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

<!-- ANCHOR:sources-already-read -->
## 10B. SOURCES ALREADY READ
- .gitignore (iterations 8, 9)
- .skilled/commands/bots/{create,run,schedule,status}.md (iterations 7)
- .skilled/commands/create/assets/create-skill-parent-presentation.txt (iterations 7)
- .skilled/commands/create/changelog.md (iterations 7)
- .skilled/commands/create/readme.md (iterations 7)
- .skilled/commands/create/{readme,changelog}.md (iterations 7)
- .skilled/commands/deep/assets/deep-research-presentation.txt (iterations 6)
- .skilled/commands/deep/research.md (iterations 6)
- .skilled/commands/deep/{research,review,loop}.md (iterations 6)
- .skilled/commands/design/{chart,diagram,extract}.md (iterations 7)
- .skilled/commands/doctor/assets/agents-md-manifest.json (iterations 7, 9, 10)
- .skilled/commands/doctor/env.md (iterations 4, 9)
- .skilled/commands/doctor/overlay.md (iterations 8)
- .skilled/commands/doctor/scripts/agents-md-check.cjs (iterations 5)
- .skilled/commands/doctor/scripts/agents-md-embed.cjs (iterations 5)
- .skilled/commands/doctor/scripts/agents-md-manifest.cjs (iterations 7)
- .skilled/commands/doctor/scripts/hook-wiring-check.cjs (iterations 8)
- .skilled/commands/doctor/update.md (iterations 7)
- .skilled/commands/local-alignment.md, local-doc-alignment.md, local-skilled-alignment.md (iterations 7)
- .skilled/commands/prompt/improve.md (iterations 7)
- .skilled/commands/speckit/assets/speckit-plan.yaml (iterations 6, 9)
- .skilled/commands/speckit/complete.md (iterations 6, 9)
- .skilled/commands/speckit/plan.md (iterations 6)
- .skilled/commands/speckit/save.md (iterations 6)
- .skilled/commands/speckit/search.md (iterations 6)
- .skilled/commands/speckit/{plan,complete,implement,ai-council,resume,save,search,handoff}.md (iterations 6)
- .skilled/hooks/README.md (iterations 1, 4, 10)
- .skilled/hooks/ask-surface-guard/claude/ask-surface-stop.test.mjs (iterations 2)
- .skilled/hooks/hook-flags.env (iterations 1)
- .skilled/hooks/session-handover/lib/context-usage.cjs (iterations 2)
- .skilled/hooks/shared/hook-flags.cjs (iterations 4, 8, 9)
- .skilled/hooks/spec-gate/ (iterations 1)
- .skilled/skills/system-deep-loop/deep-research/references/convergence/convergence.md (iterations 10)
- .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md (iterations 1, 4, 9)
- .skilled/skills/system-spec-kit/runtime/cli/lib/content-filter.ts (iterations 2)
- .skilled/skills/system-spec-kit/runtime/cli/spec-folder/folder-detector.ts (iterations 2)
- .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs (iterations 2)
- .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs (iterations 2)
- .skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-classify.mjs (iterations 3)
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md (iterations 1, 10)
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs (iterations 1, 2, 9)
- .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js (iterations 3)
- .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-classify.ts (iterations 3)
- .skilled/skills/system-spec-kit/runtime/hooks/{claude,codex,opencode,pi,vibe} (iterations 1)
- .skilled/skills/system-spec-kit/runtime/hooks/{claude,codex,opencode,pi}/{spec-gate-classify*,spec-gate-enforce*,system-spec-gate.js} (iterations 3)
- .skilled/skills/system-spec-kit/runtime/tests/hooks/ (iterations 3)
- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs (iterations 10)
- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs (iterations 10)
- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs (iterations 3, 9, 10)
- .skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts (iterations 3, 10)
- .skilled/skills/system-spec-kit/shared/gate-3-classifier.ts (iterations 1)
- .vibe/hooks.toml (iterations 3)
- .vibe/plugins/repo-guards/spec-gate-classify.mjs (iterations 3)
- .vibe/plugins/repo-guards/spec-gate.mjs (iterations 3)
- AGENTS.md (iterations 5, 9)
- barter/ai-speckit/.skilled/hooks/hook-flags.env (iterations 8)
- barter/ai-speckit/.skilled/hooks/hook-flags.env.example (iterations 8)
- barter/ai-speckit/overlays/README.md (iterations 8, 9)
- barter/ai-speckit/overlays/overlay-manifest.json (iterations 8)

<!-- /ANCHOR:sources-already-read -->

<!-- ANCHOR:confirmed-claims -->
## 10C. CONFIRMED CLAIMS
[None yet]

<!-- /ANCHOR:confirmed-claims -->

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

### Bounded Context Snapshot

- Source pointers: `system-spec-kit/shared/gate-3-classifier.ts`, `system-spec-kit/runtime/hooks/`, `.skilled/hooks/`, `hook-flags.env`, `ENV-REFERENCE.md`, `AGENTS.md`, `CLAUDE.md`, `.skilled/commands/`, `.skilled/commands/deep/assets/deep-research.yaml`, `/doctor:env` command surface.
- Reuse candidates: the existing hook flag mechanism (`hook-flags.env`) and any prior ad-hoc gate toggles; existing classifier tests under `system-spec-kit` test directories.
- Integration points: the append gateway and reducer are lineage machinery, not research targets. The research targets are read-only.
- Constraints and risks: the nested `barter/ai-speckit` repo may be absent from this checkout; Barter evidence then rests on inference from the Skilled overlay mechanism and must be marked as such.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 20
- Convergence threshold: 0.05
- Per-iteration budget: 24 tool calls, 10 minutes
- Progressive synthesis: true
- research/research.md ownership: workflow-owned canonical synthesis output
- Lifecycle branches: `new`, `resume`, `restart`, `completed-continue` through `--extend=N` and `--extend-minutes=M` (live)
- Deferred lifecycle branch: `fork` (not runtime-wired)
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A, including Section 10A pivot lineage
- Question injection surface: `{spec_folder}/research/inbox.jsonl`
- Question conflict owner: reducer registry
- Canonical pause sentinel: `research/.deep-research-pause`
- Capability matrix: `.skilled/skills/system-deep-loop/deep-research/assets/runtime-capabilities.json`
- Capability resolver: `.skilled/skills/system-deep-loop/deep-research/scripts/runtime-capabilities.cjs`
- Current generation: 1
- Started: 2026-12-16T05:25:52.000Z
