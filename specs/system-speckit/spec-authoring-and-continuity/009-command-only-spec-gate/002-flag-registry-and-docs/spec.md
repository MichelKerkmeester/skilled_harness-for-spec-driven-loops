---
title: "Feature Specification: Phase 2: flag-registry-and-docs"
description: "Phase 1 taught the spec-gate core to honor SYSTEM_SPEC_GATE_COMMAND_ONLY, but no hooks doc, env example, ENV-REFERENCE row or resolver test names the switch yet. This phase documents and registers the switch so operators can find it, /doctor:env lists it and both resolver mirrors prove environment-over-file precedence."
trigger_phrases:
  - "flag registry and docs"
  - "phase 2 flag registry and docs"
  - "spec gate command only docs"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: flag-registry-and-docs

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
| **Phase** | 2 of 6 |
| **Predecessor** | 001-hook-core-flag |
| **Successor** | 003-agents-md-wording |
| **Handoff Criteria** | `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` lists the four expected files (hooks README, env example, resolver test and ENV-REFERENCE) and `node --test .skilled/hooks/shared/hook-flags.test.cjs` exits 0 with `fail 0` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Command-only spec gate flag specification.

**Scope Boundary**: Only four tracked files change: `.skilled/hooks/README.md`, `.skilled/hooks/hook-flags.env.example`, `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` and `.skilled/hooks/shared/hook-flags.test.cjs`. The resolver code and the local gitignored `.skilled/hooks/hook-flags.env` stay untouched. Root docs, command wording, runtime tests and Barter overlays belong to phases 003 to 006.

**Dependencies**:
- Phase 1 exports `COMMAND_ONLY_ENV` at `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:92` and resolves it through `commandOnlyMode()` at lines 135 to 147.
- The shared resolver already answers any named switch: `isFlagOn()` at `.skilled/hooks/shared/hook-flags.cjs:311` and `hook_flag_on()` at `.skilled/hooks/shared/hook-flags.sh:73`.
- `/doctor:env` reads `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` at invocation time (`.skilled/commands/doctor/env.md:54`) and parses the modern five-column table header (`.skilled/commands/doctor/assets/doctor-env.yaml:37`).

**Deliverables**:
- Prose for `SYSTEM_SPEC_GATE_COMMAND_ONLY` in the non-concern switch paragraph of the hooks README at line 213.
- One commented, default-off line in `hook-flags.env.example` near the spec-gate line at line 49.
- One Spec Gate table row in `ENV-REFERENCE.md` with name, unset default, type, description and the core as source.
- CJS and shell resolver tests for this named switch that prove environment-over-file precedence, plus recorded decisions on the local gitignored `hook-flags.env` and the corrected four-file handoff count.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
After Phase 1 the spec-gate core honors `SYSTEM_SPEC_GATE_COMMAND_ONLY`, but the name appears nowhere under `.skilled/hooks` or in `ENV-REFERENCE.md`. Operators cannot discover the switch from the hook docs, `/doctor:env` cannot list it because its inventory is parsed from the reference tables, and the shared resolver has no test for this named switch. The docs also disagree on truthy spellings: `.skilled/hooks/README.md:34` accepts `1`, `true`, `yes` or `on`, while `ENV-REFERENCE.md:255` says the spec-gate core reads only `1`.

### Purpose
Document the switch in the hooks README and env example, add its Spec Gate row to `ENV-REFERENCE.md` with the full truthy rule, and add resolver tests that prove environment-over-file precedence for the new named switch in the CJS and shell mirrors, with the Skilled source default left off.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md
exit=1
$ rg -n "SYSTEM_SPEC_GATE_COMMAND_ONLY" .skilled/hooks/README.md .skilled/hooks/hook-flags.env.example .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md | wc -l
       0
$ node --test .skilled/hooks/shared/hook-flags.test.cjs 2>&1 | rg "^ℹ (tests|pass|fail)"
ℹ tests 32
ℹ pass 32
ℹ fail 0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add prose for `SYSTEM_SPEC_GATE_COMMAND_ONLY` in `.skilled/hooks/README.md` at the non-concern switch paragraph on line 213, stating default off, the truthy values, environment-over-file resolution, the restart note for long-lived runtimes, the enforcement boundary and the agent-writable flag file.
- Add one commented `# SYSTEM_SPEC_GATE_COMMAND_ONLY=1` line in `.skilled/hooks/hook-flags.env.example` near the spec-gate line on line 49, so the source default stays off.
- Add one five-cell Spec Gate row for `SYSTEM_SPEC_GATE_COMMAND_ONLY` to `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` with name, `unset (off)` default, truthy opt-in type, description and `hooks/lib/spec-gate/spec-gate-core.mjs` as source, so `/doctor:env` lists it.
- Add CJS `isFlagOn` and shell `hook_flag_on` resolver tests in `.skilled/hooks/shared/hook-flags.test.cjs` that prove environment-over-file precedence for this named switch, including file-only activation, falsy and empty environment overrides and truthy spellings.
- Keep the `.mjs` facade and `.sh` shell mirror behavior-compatible with no resolver code change and record that no `.ts` mirror exists.
- Record the decision not to edit the local gitignored `.skilled/hooks/hook-flags.env` and correct the parent handoff count from three files to four.

### Out of Scope
- Changing `SYSTEM_SPEC_GATE_ENFORCE` or making it file-settable - it stays process-environment-only, and command-only mode never changes how it is read, though with the switch on the hook allows every write.
- Rewriting the existing `SYSTEM_SPEC_GATE_DISABLED` row at `ENV-REFERENCE.md:255` - this phase adds the new row with the full truthy rule and leaves the old row for a separate doc cleanup.
- Adding a `.ts` resolver mirror - `.skilled/hooks/shared/` holds `hook-flags.cjs`, `hook-flags.mjs` and `hook-flags.sh` plus their tests, and no `.ts` mirror exists.
- Editing `.skilled/hooks/shared/hook-flags.cjs`, `.mjs` or `.sh` - `isFlagOn` and `hook_flag_on` already resolve any named switch.
- Editing the local gitignored `.skilled/hooks/hook-flags.env` - it is per-developer state excluded at `.gitignore:391` and outside the tracked source.
- Root docs and manifest wording (phase 003), command wording (phase 004), runtime tests (phase 005) and Barter overlay copies (phase 006).

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/README.md` | Modify | Non-concern switch prose for the command-only switch beside line 213 |
| `.skilled/hooks/hook-flags.env.example` | Modify | One commented default-off example line near the spec-gate line at 49 |
| `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | Modify | One Spec Gate table row for `/doctor:env` at the table ending at line 258 |
| `.skilled/hooks/shared/hook-flags.test.cjs` | Modify | CJS and shell resolver precedence tests for the named switch |

No change: `.skilled/hooks/hook-flags.env` stays untouched because it is gitignored local state. No change: the resolver code in `.skilled/hooks/shared/hook-flags.cjs`, `.mjs` and `.sh` already answers named switches through `isFlagOn` and `hook_flag_on`.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `.skilled/hooks/README.md` names `SYSTEM_SPEC_GATE_COMMAND_ONLY` in the non-concern paragraph at line 213 with default off, truthy values `1`, `true`, `yes` or `on` in any case, environment-over-`.skilled/hooks/hook-flags.env` resolution and a restart note for long-lived runtimes that cache the file once per process. |
| REQ-002 | The same README paragraph states that the switch silences the asking side only and never implies `SYSTEM_SPEC_GATE_ENFORCE` is off, that enforcement stays process-environment-only and that `.skilled/hooks/hook-flags.env` is agent-writable. |
| REQ-003 | `.skilled/hooks/hook-flags.env.example` carries one commented `SYSTEM_SPEC_GATE_COMMAND_ONLY` line near the spec-gate line at 49 and no active assignment, so the source default stays off. |
| REQ-004 | `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` Spec Gate table has one five-cell row for `SYSTEM_SPEC_GATE_COMMAND_ONLY` with default `unset (off)`, truthy opt-in type, description naming the full truthy set, command-only behavior, enforcement boundary and agent-writable file, and source `hooks/lib/spec-gate/spec-gate-core.mjs`, so `/doctor:env` parses it. |
| REQ-005 | `.skilled/hooks/shared/hook-flags.test.cjs` proves CJS `isFlagOn` environment-over-file precedence for `SYSTEM_SPEC_GATE_COMMAND_ONLY`: file-only `1` is on, environment `0` or empty over file `1` is off, environment truthy is on and unset is off. |
| REQ-006 | `.skilled/hooks/shared/hook-flags.test.cjs` proves shell `hook_flag_on` environment-over-file precedence for `SYSTEM_SPEC_GATE_COMMAND_ONLY` with a temp `HOOK_FLAGS_CONFIG` file: file-only is on, environment `0` or empty over file `1` is off and a truthy environment value is on. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-007 | The `.mjs` facade and `.sh` shell mirror stay behavior-compatible with no resolver code change, no `.ts` mirror is created, and the local gitignored `.skilled/hooks/hook-flags.env` is untouched with the no-change decision recorded in `spec.md` and `plan.md`. |
| REQ-008 | The handoff command `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` lists four files: `README.md`, `hook-flags.env.example`, `hook-flags.test.cjs` and `ENV-REFERENCE.md`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints exactly four paths: `.skilled/hooks/README.md`, `.skilled/hooks/hook-flags.env.example`, `.skilled/hooks/shared/hook-flags.test.cjs` and `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`.
- **SC-002**: `node --test .skilled/hooks/shared/hook-flags.test.cjs` exits 0 with the baseline 32 passing tests plus the new cases and `ℹ fail 0`.
- **SC-003**: `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' .skilled/hooks/hook-flags.env.example` prints nothing while the commented line prints one match, so the tracked source default stays off.
- **SC-004**: `ENV-REFERENCE.md` has one five-cell row for `SYSTEM_SPEC_GATE_COMMAND_ONLY` under the modern `| Variable | Default | Type | Description | Source |` header that `/doctor:env` parses at invocation.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 1 core export and read at `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:92` and `:135-147` | Docs would describe a switch the core ignores if Phase 1 were missing | Confirm the constant and `commandOnlyMode()` exist before editing docs, as verified in Phase Context |
| Dependency | Generic named-switch resolver `isFlagOn()` at `.skilled/hooks/shared/hook-flags.cjs:311` and `hook_flag_on()` at `.skilled/hooks/shared/hook-flags.sh:73` | Without it the phase would need resolver code and REQ-007 would fail | Keep resolver files untouched and prove behavior through tests with temp config files |
| Dependency | `/doctor:env` reference parser contract in `.skilled/commands/doctor/env.md:54` and `.skilled/commands/doctor/assets/doctor-env.yaml:37` | A malformed row or duplicate variable with conflicting default or type stops `/doctor:env` with a parse error | Use the exact five-cell modern header shape and one unique row with clear default and type |
| Risk | Truthy-rule conflict between `README.md:34` (`1`, `true`, `yes` or `on`) and `ENV-REFERENCE.md:255` (`1` only) | Operators could think only `1` works for the new switch | State the full `1`, `true`, `yes` or `on` set in the new row and README prose, matching `isTruthy()` at `hook-flags.cjs:162-166`, and record the old row wording as a separate cleanup |
| Risk | Agent-writable flag file silences the asking gate | A file-settable switch is not an enforcement boundary | Document in README and the ENV-REFERENCE row that the switch allows every write even with `SYSTEM_SPEC_GATE_ENFORCE=1`, never changes how that variable is read, and that it stays process-environment-only |
| Risk | Parent handoff criterion claims three files while the resolver test also contains the switch name | Handoff check could be misread as failing or pass with a missing file | Record the expected count as four in the phase metadata and report the parent count discrepancy |
| Risk | Long-lived runtimes cache `hook-flags.env` once per process (`hook-flags.cjs:204-213`) | A file change may not take effect in a running service or interactive session | State the restart note in the README paragraph and the ENV-REFERENCE row |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: No runtime code changes, so resolution cost and the once-per-process file cache stay exactly as in `hook-flags.cjs:204-213`.

### Security
- **NFR-S01**: With the switch on, the hook allows every write, even with `SYSTEM_SPEC_GATE_ENFORCE=1`. The switch never changes how `SYSTEM_SPEC_GATE_ENFORCE` is read, and that variable still comes only from the process environment. The docs name the agent-writable flag file caveat.

### Reliability
- **NFR-R01**: The existing 32 resolver tests keep passing unchanged and the new cases add only temp-file tests cleaned in `finally`, so the suite exits 0 with `ℹ fail 0`.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an unset switch reads off, and an environment key present with an empty value over a file value of `1` reads off because a present environment key decides (`hook-flags.cjs:311-323` and `hook-flags.sh:53-78`).
- Maximum input: all truthy spellings `1`, `true`, `yes` and `on`, case-insensitive and trimmed at the edges, resolve on in both the CJS resolver and the shell mirror.
- Failure path: a missing or unreadable config file yields no value and reads off, and a malformed ENV-REFERENCE row with the wrong cell count or a conflicting duplicate name and default triggers the `/doctor:env` parse error (`doctor-env.yaml:44`).
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 5/25 | Four tracked files, docs prose plus two resolver tests, no runtime code |
| Risk | 4/25 | Documentation and tests only, resolver semantics unchanged |
| Research | 3/20 | Resolver seams, table shape and parser contract already located |
| **Total** | **12/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- The parent spec handoff criterion says the `rg -l` command lists three files, while this phase adds a resolver test file that contains the switch name. Decision: the handoff criterion lists four files and the final report names the parent's three-file count as stale.
- Should the existing `SYSTEM_SPEC_GATE_DISABLED` row at `ENV-REFERENCE.md:255` be widened to the full truthy set? Decision: the new row states the full `1`, `true`, `yes` or `on` rule and the old row is left unchanged in this phase to hold the scope to one new row.
- Does the local gitignored `.skilled/hooks/hook-flags.env` get a commented block? Decision: no. The file is gitignored at `.gitignore:391` and holds the developer's active local switches, so an edit would neither travel nor belong in tracked source. The tracked template is `hook-flags.env.example`, and `/doctor:env` writes the local file only after an approved preview.
<!-- /ANCHOR:questions -->

---
