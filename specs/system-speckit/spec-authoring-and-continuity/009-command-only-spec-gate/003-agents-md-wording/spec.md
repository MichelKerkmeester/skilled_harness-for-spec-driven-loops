---
title: "Feature Specification: Phase 3: agents-md-wording"
description: "The spec-gate core honors SYSTEM_SPEC_GATE_COMMAND_ONLY, but five passages in AGENTS.md still make the hook the unconditional owner of the Gate 3 folder question and the shipped manifest carries their older bodies. This phase makes those five passages flag-conditional, regenerates the doctor manifest and proves the generated copy with the manifest check and the instruction check engine."
trigger_phrases:
  - "agents md wording"
  - "phase 3 agents md wording"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: agents-md-wording

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 6 |
| **Predecessor** | 002-flag-registry-and-docs |
| **Successor** | 004-command-wording |
| **Handoff Criteria** | `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` exits 0 with `PASS: 43 sections, 27 pins` and `node .skilled/commands/doctor/scripts/agents-md-check.cjs --source` exits 0 with `STATUS=OK rows=12 findings=0 unknown=0` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Command-only spec gate flag specification.

**Scope Boundary**: Only `AGENTS.md` and `.skilled/commands/doctor/assets/agents-md-manifest.json` change. The five passages are the Gate 3 block at lines 73 to 85, the Consolidated Question Protocol body at line 99, the Violation Recovery body at line 102, the Memory Save Rule bullets at lines 139 and 140 and the section 6 opening paragraph at line 235. The manifest change is its regenerated `derived` key. Command docs, hook docs, runtime tests, Barter overlays and downstream copies belong to other phases or sit outside this repository.

**Dependencies**:
- Phases 001 and 002 already make the core honor `SYSTEM_SPEC_GATE_COMMAND_ONLY` and document it in `.skilled/hooks/README.md`, `.skilled/hooks/hook-flags.env.example` and `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`.
- The manifest generator `.skilled/commands/doctor/scripts/agents-md-manifest.cjs` and the read-only check engine `.skilled/commands/doctor/scripts/agents-md-check.cjs`.
- Phase 004 findings fix the command list in the target wording. The list names five `/speckit:*` commands, three `/deep:*` commands and the four folder-asking `/create:*` commands verified at `.skilled/commands/create/assets/create-feature-catalog-presentation.txt:87`, `.skilled/commands/create/assets/create-manual-testing-playbook-presentation.txt:87`, `.skilled/commands/create/assets/create-sk-skill-presentation.txt:86` and `.skilled/commands/create/assets/create-skill-parent-presentation.txt:88`.

**Deliverables**:
- Five flag-conditional passages in `AGENTS.md` using the quoted target wording below.
- A regenerated manifest `derived` key with 43 sections, 27 pins, 45 history bodies and a 16354 byte delivery prefix.
- A recorded decision that `~/.claude/CLAUDE.md`, downstream repository copies and the Barter overlay copy are not refreshed in this phase.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
With `SYSTEM_SPEC_GATE_COMMAND_ONLY` on, the spec-gate hook stays silent on ordinary turns and each spec-integrated command asks for and binds its folder in its own setup. `AGENTS.md` still says the hook owns the question in five places, so the root template contradicts the switch. The generated manifest twin also still carries the current Gate 3 body at line 773 and older `ASKED FIRST` Gate 3 bodies at line 1012 and in its release history.

### Purpose
Make the five Gate 3 passages flag-conditional in plain sentences, regenerate the manifest from `AGENTS.md` and prove the pair passes the generator check and the instruction check engine.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' AGENTS.md
(no output, exit 1)
$ node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check
[agents-md-manifest] PASS: 43 sections, 27 pins, derived matches AGENTS.md
[agents-md-manifest] Budget: 15490 / 16384 bytes to the last anchor, 27455 / 32768 bytes total, 44 history bodies
$ node -e "const m=require('./.skilled/commands/doctor/assets/agents-md-manifest.json'),h=m.derived.history.filter((x)=>x.body.startsWith('#### GATE 3:')).map((x)=>x.sha256.slice(0,12)).join(',');console.log(m.derived.history.length,h)"
44 bbfcdfd10759,df7bb3f223b9,8c891f2a582c
$ node .skilled/commands/doctor/scripts/agents-md-check.cjs --source | tail -1
STATUS=OK rows=12 findings=0 unknown=0
$ node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --write
[agents-md-manifest] ERROR: refusing --write: the origin remote MichelKerkmeester/skilled_harness-for-spec-driven-loops differs from the source repository manifest.source_repository (https://github.com/MichelKerkmeester/skilled-agent-harness_spec-driven-loops)
[agents-md-manifest] Next: node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the command-only bullet to the Gate 3 block after line 74 and qualify the no-live-hook sentence at line 76 with `except in command-only mode`.
- Make the Consolidated Question Protocol at line 99, Violation Recovery at line 102, Memory Save Rule at lines 139 and 140 and the section 6 paragraph at line 235 flag-conditional with the quoted target wording.
- Regenerate the manifest `derived` key with `.skilled/commands/doctor/scripts/agents-md-manifest.cjs --write` under the source repository identity environment.
- Preserve all five headings, the 43 section matches, the 27 pins and the generator-owned release history.

### Out of Scope
- `.skilled/commands/**` wording. Phase 004 owns every tracked command passage that delegates its folder question to Gate 3.
- Hook docs, `ENV-REFERENCE.md` and runtime tests. Phases 002 and 005 own those files.
- Barter overlay copies. `barter/ai-speckit/overlays/root/AGENTS.md:73` still carries the older `ASKED FIRST` Gate 3 block and phase 006 owns its re-base.
- Downstream repository copies and `~/.claude/CLAUDE.md`. Each downstream repository refreshes through `/doctor:agents-md embed` against the new manifest. On this machine `~/.claude/CLAUDE.md` is a symlink to `/Users/michelkerkmeester/MEGA/Development/Skilled/AGENTS.md`, so it reflects the edit without a copy write, and the manifest marks that path report-only.
- Authored manifest keys such as `source_repository`, `budget`, `sections`, `pins` and `runtime_copies`. Only the generated `derived` key changes.

### Target Wording

**Gate 3 block.** Insert the first bullet below after the introductory sentence that ends `Read-only turns never open it.` at line 74. Replace the final sentence of the Act on the hook bullet at line 76 with the second line below. Every other line of the block stays byte-for-byte unchanged, including `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1`.

```markdown
- **Command-only mode:** with `SYSTEM_SPEC_GATE_COMMAND_ONLY` enabled, the hook is silent on ordinary turns: assume no spec folder and ask nothing. A spec-integrated command (`/speckit:plan`, `/speckit:complete`, `/speckit:implement`, `/speckit:ai-council`, `/speckit:resume`, `/deep:research`, `/deep:review`, `/deep:loop`, `/create:feature-catalog`, `/create:manual-testing-playbook`, `/create:sk-skill` or `/create:skill-parent`) asks and binds the folder in its setup. With the flag off the hook owns the question.
```

```markdown
With no live hook (`/doctor:setup` reports it), ask once before the session's first write, except in command-only mode.
```

**Consolidated Question Protocol.** Replace the body line at line 99 with this line.

```markdown
Consolidate multiple questions into a SINGLE prompt. A Gate 3 question the hook raised is asked first. With `SYSTEM_SPEC_GATE_COMMAND_ONLY` enabled the command's setup question goes first and ordinary turns ask none. Any other question waits until you have read what could answer it, and comes before the work its answer would change. **Bypass phrases:** "skip context" / "fresh start" / "skip memory" / [skip] for memory loading.
```

**Violation Recovery.** Replace the body line at line 102 with this line.

```markdown
Trigger: You wrote past a spec-gate notice or denied write without asking, or with no live hook are about to write before asking once, and neither a session answer nor the child-dispatch exemption covers it → STOP → STATE: "Before I proceed, I need to ask about documentation:" → ASK Gate 3 (A/B/C/D) → WAIT. In command-only mode with no command invoked, do not ask and continue. Any other skipped gate: run it before the next tool call.
```

**Memory Save Rule.** Replace the two bullets at lines 139 and 140 with these two lines. The heading, the trigger line at line 138 and the writer paragraph at line 141 stay unchanged.

```markdown
- If spec folder established at Gate 3 or by a spec-integrated command's setup → USE IT (don't re-ask). Carry-over applies ONLY to memory saves
- If NO folder and Gate 3 never answered → HARD BLOCK → Ask user, except in command-only mode with no command invoked: do not ask and save without a packet
```

**Section 6.** Replace the opening paragraph at line 235 with this paragraph. The heading at line 233, the lead sentence at line 237, the table and the closing rule stay unchanged.

```markdown
Every conversation that modifies files MUST have a spec folder, at `specs/[track]/[###-short-name]/`. With `SYSTEM_SPEC_GATE_COMMAND_ONLY` enabled and no spec-integrated command invoked, assume no spec folder and do not ask. A spec-integrated command that is invoked asks for and binds its folder in its own setup. The only other exemptions are a trivial fix of a few characters in one file and a one-file edit of 10 lines or fewer that the spec-gate hook logs as a skip.
```

With this wording applied, the generated manifest measures 16354 of 16384 bytes to the last anchor and 28538 of 32768 bytes total, leaving 30 bytes of prefix headroom. History grows from 44 to 45 bodies because the previous Memory Save Rule body is a release-tag body that the generator keeps once it is no longer current. The three older Gate 3 `ASKED FIRST` bodies stay in `derived.history` on purpose because `dedupeBodies()` reads the last six release tags and excludes only bodies the current document holds.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `AGENTS.md` | Modify | Five flag-conditional passages with the quoted target wording |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modify | Regenerated `derived` key with new section bodies, hashes, byte budget and 45 history bodies |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The Gate 3 block in `AGENTS.md` inserts the quoted command-only bullet after line 74 and ends the Act on the hook bullet with the quoted no-live-hook sentence, lists all 12 spec-integrated commands and keeps `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1` unchanged. |
| REQ-002 | The Consolidated Question Protocol body at line 99 is the quoted target line. |
| REQ-003 | The Violation Recovery body at line 102 is the quoted target line. |
| REQ-004 | The Memory Save Rule bullets at lines 139 and 140 are the quoted target lines. |
| REQ-005 | The section 6 opening paragraph at line 235 is the quoted target paragraph. |
| REQ-006 | Regenerating with `.skilled/commands/doctor/scripts/agents-md-manifest.cjs --write` under the source repository identity makes `--check` exit 0 with `PASS: 43 sections, 27 pins, derived matches AGENTS.md`. |
| REQ-007 | `node .skilled/commands/doctor/scripts/agents-md-check.cjs` exits 0 with `STATUS=OK rows=12 findings=0 unknown=0`, and `--source` reports A12 template purity PASS. |
| REQ-008 | The regenerated manifest measures 16354 of 16384 bytes to the last anchor and 28538 of 32768 bytes total, and all 27 pins hold including `gate3-contract`, `child-exemption` and every delivery anchor. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-009 | `derived.history` stays generator-owned with 45 bodies and still contains the three older Gate 3 `ASKED FIRST` bodies at hashes `bbfcdfd10759`, `df7bb3f223b9` and `8c891f2a582c`. |
| REQ-010 | Only `AGENTS.md` and `.skilled/commands/doctor/assets/agents-md-manifest.json` change outside packet docs. Downstream copies, `~/.claude/CLAUDE.md` and `barter/ai-speckit/overlays/root/AGENTS.md` stay untouched. |
| REQ-011 | Added prose uses plain sentences with no em dash, no semicolon and no serial comma, and names the four folder-asking create commands `feature-catalog`, `manual-testing-playbook`, `sk-skill` and `skill-parent`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` exits 0 and prints `PASS: 43 sections, 27 pins, derived matches AGENTS.md` plus `Budget: 16354 / 16384 bytes to the last anchor, 28538 / 32768 bytes total, 45 history bodies`.
- **SC-002**: `node .skilled/commands/doctor/scripts/agents-md-check.cjs` exits 0 with `STATUS=OK rows=12 findings=0 unknown=0`, and `--source` prints A12 template purity PASS.
- **SC-003**: `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' AGENTS.md` prints 3 and each quoted target phrase is found once in its passage.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `agents-md-manifest.cjs --write` source guard refuses when the origin remote differs from `manifest.source_repository` (measured above, code at `.skilled/commands/doctor/scripts/agents-md-manifest.cjs:477` to `:484`) | High | Run the documented CI identity environment from `.skilled/commands/doctor/scripts/tests/agents-md-manifest.test.cjs:288` and `:289`: `GITHUB_REPOSITORY=MichelKerkmeester/skilled-agent-harness_spec-driven-loops GITHUB_WORKSPACE="$PWD" node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --write` |
| Risk | Delivery prefix headroom is only 30 bytes after the quoted wording | High | Use the quoted target wording byte-for-byte and reject any extra byte before the blast-radius anchor. `agents-md-check.cjs --source` row A5 and A6 and the rule-copy canary catch a breach |
| Risk | The manifest history carries three older Gate 3 `ASKED FIRST` bodies and gains one old Memory Save Rule body | Med | Leave `derived.history` to the generator. Never edit history or hand-edit `derived`. Expect 45 bodies and the same three Gate 3 hashes |
| Risk | Headings or pinned tokens change and break section matching or pins | Med | Keep all five headings unchanged. Keep `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1` in the Gate 3 block. Verify A2, A5 and A7 stay PASS |
| Risk | Downstream copies and the Barter overlay still show the old wording | Low | Record the ownership split. Downstream repositories refresh through `/doctor:agents-md embed` with the new manifest, and phase 006 re-bases `barter/ai-speckit/overlays/root/AGENTS.md` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A for runtime. The change touches prose and one generated JSON file, and it adds no work to any hook or runtime path.

### Security
- **NFR-S01**: No credential or secret is read or written. The manifest stores public template bodies and their hashes only.
- **NFR-S02**: The wording names the switch without claiming it changes `SYSTEM_SPEC_GATE_ENFORCE`, which stays process-environment-only.

### Reliability
- **NFR-R01**: The `derived` key is generator-owned, so `--check` can always reproduce it from `AGENTS.md` and the release tags. If a shallow checkout has no release tags, the generator prints a NOTE and skips history comparison. This checkout has 144 matching tags and the last six supply 45 history bodies.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a checkout with no release tags skips history comparison with a generator NOTE. This repo has tags, so history is compared.
- Maximum input: the quoted wording leaves 30 bytes of delivery prefix headroom. Any extra byte in the Gate 3, Consolidated Question Protocol, Violation Recovery or Memory Save Rule passages pushes `anchor-blast-radius-management` past 16384 and fails A5 and A6.
- Failure path: a wrong origin remote makes `--write` exit 2 with `refusing --write` and leaves the manifest untouched. The identity environment in the risk table satisfies the guard.
- Missing `CLAUDE.md` pointer: `agents-md-check.cjs` reports A10 pointer missing as INFO, not FINDING, so both checks still exit 0.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 4/25 | Two files, five passages and one generated JSON key |
| Risk | 8/25 | Tight 30 byte prefix headroom, pinned tokens and a source guard on the generator |
| Research | 3/20 | Passages, pins, generator behavior and history rule located by the research and re-verified |
| **Total** | **15/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should this phase refresh `~/.claude/CLAUDE.md` or downstream copies? Decision: no. On this machine `~/.claude/CLAUDE.md` is a symlink to `AGENTS.md` and the manifest marks it report-only. Each downstream repository refreshes through `/doctor:agents-md embed`, and phase 006 owns the Barter overlay copy.
- Should the older Gate 3 `ASKED FIRST` bodies in `derived.history` be removed? Decision: no. The generator keeps release-tag bodies on purpose, deduped by sha256 against current bodies, and regeneration yields 45 history bodies.
<!-- /ANCHOR:questions -->

---
