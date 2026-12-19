---
title: "Implementation Plan: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers"
description: "Add user-value openings to the listed hook, parent hub, mode and runtime READMEs, repair the listed broken references, clear the two voice-rule hard blockers and amend the hook README template. Prove each change with structure comparison, voice scanning, document validation and the strict packet validator."
trigger_phrases:
  - "readme user value pass plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
<!-- FILL: Fill the stack row and write three sentences: what changes, where, and how you will prove it. GOOD: Change one bash script. Add one `--keep <n>` option. Prove it with an archive count. WEAK: This plan describes the implementation. -->

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown documentation |
| **Framework** | sk-doc README standards, the Human Voice Rules and spec-kit validation |
| **Storage** | None |
| **Testing** | `structure-check.py`, `hvr_scan.py`, `validate_document.py` and `validate.sh` |

### Overview
Add a short user-value opening to the 27 hook READMEs, the hooks hub, the 8 parent hub READMEs and the 5 key mode and runtime READMEs, repair the live broken references, clear the voice hard blockers in `mcp-bladebro` and `deep-review` and amend the hook README template. Keep every existing heading, anchor and technical section so inbound links and internals stay intact. Prove the result with `structure-check.py`, `hvr_scan.py` and `validate_document.py` on every touched README and with `validate.sh --strict` on this packet.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
<!-- FILL: Turn each gate into a check a command can answer. Keep the boxes unticked until they pass. GOOD: `ls scripts/rotate-logs.sh` prints the path and `ls logs/archive | wc -l` prints 10 before the task starts. WEAK: The team agrees the plan is ready. -->

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `python3 .skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py <target>` prints `hard blockers: 0` and `structure-check.py` prints `headings same: True` and `anchors same: True` for every modified README
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
<!-- FILL: Name the pattern in three words, then list the one component that changes. Name what fails today without each component you add, or drop it. GOOD: Single script branch. The component is `scripts/rotate-logs.sh`. WEAK: Standard architecture. -->

### Pattern
Other: documentation pass with scripted verification.

### Key Components
- **Target README set**: the hook, parent hub, mode and runtime READMEs listed in `scratch/targets-and-approach.md`, which receive the user-value openings and link fixes
- **Hook README template**: `.skilled/skills/sk-doc/sk-create-readme/assets/hook-readme-template.md`, which defines the overview opening for new hook READMEs
- **Verification scripts**: `scratch/structure-check.py`, `hvr_scan.py`, `validate_document.py` and `audit_readmes.py`, which compare, scan and validate every touched README

### Data Flow
The scratch target list and score file feed the draft queue. Each original README is compared with its edited copy through `structure-check.py`, scanned with `hvr_scan.py`, validated with `validate_document.py` and recorded in the implementation summary.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES
<!-- FILL: Name each surface the change touches. Write `not a consumer` when it does not read the change. Write `N/A` or delete the whole addendum when no fix surface applies. GOOD: `scripts/rotate-logs.sh`: owns the deletion. Action: update. WEAK: Various files. -->

Use this section when `research_intent=fix_bug`, when planning from a deep-review FAIL/CONDITIONAL verdict, or when any finding touches security, path handling, env precedence, schema boundaries, persistence, public responses, or shared policy.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Hook READMEs (`.skilled/hooks/*/README.md` and `.skilled/hooks/README.md`) | Describe each hook and route readers to hook docs | update | `structure-check.py` and `hvr_scan.py` pass on all 28 files |
| Parent hub, mode and runtime READMEs (`.skilled/skills/*/README.md`, `.skilled/skills/system-deep-loop/deep-loop/README.md`, `.skilled/skills/system-spec-kit/README.md`, `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/README.md`, `.pi/README.md`, `.opencode/README.md`) | Explain skill families and runtime setup | update | `validate_document.py` prints `VALID` and `structure-check.py` keeps headings unchanged |
| Voice-blocked READMEs (`.skilled/skills/mcp-browser-use/mcp-bladebro/README.md`, `.skilled/skills/system-deep-loop/deep-review/README.md`) | Carry 4 and 2 voice-rule hard blockers | update | `hvr_scan.py` prints `hard blockers: 0` on both |
| Helper READMEs in the live broken-reference list | Link to implementation files and sibling docs | update | Every listed reference resolves from its README |
| Hook README template (`.skilled/skills/sk-doc/sk-create-readme/assets/hook-readme-template.md`) | Defines the overview shape for new hook READMEs | update | The hook README overview opens with user value before any file or switch name |

Required inventories:
- Same-class producers: `rg -n 'hook-readme-template' .skilled/skills/sk-doc` lists the template asset and its references.
- Consumers of changed symbols: no runtime symbols change. `rg -n 'README\.md' .skilled/hooks .skilled/skills/sk-doc` lists the README links checked by the link audit.
- Matrix axes: README group (hook, parent hub, mode and runtime, voice-blocked) by change type (opening, broken reference, voice fix, template). Every target has one row in `tasks.md`.
- Algorithm invariant: not applicable because no parser, path or redaction code changes.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
<!-- FILL: Point to `tasks.md` and name the three phases in one line. GOOD: Setup reads `scripts/rotate-logs.sh` and counts the archives. Implementation adds `--keep` to `scripts/rotate-logs.sh`. Verification runs `scripts/rotate-logs.sh --keep 3` and counts 3. WEAK: See tasks. -->

Setup reads the frozen target list, records the baseline scores and snapshots the original READMEs. Implementation adds the user-value openings, leads the deep-loop README with the on-demand loop builder, repairs the listed broken references, clears the two voice hard blockers and amends the hook README template. Verification reruns the structure comparison, voice scan, document validation and user-value rescan for every target.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
<!-- FILL: Name the one command you will run and the output it must print. GOOD: `ls logs/archive | wc -l` prints 3 after `--keep 3` and 10 after a plain run. WEAK: Test it manually. -->

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Structure equality, anchor equality, code token and number equality per README | `python3 specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/structure-check.py <original> <edited>` |
| Integration | Link targets, document validation and voice rule scan across every modified README | `validate_document.py`, `hvr_scan.py`, `audit_readmes.py` |
| Manual | Opening value and the deep-loop lead wording read against the root README | Read the changed sections |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
<!-- FILL: List each tool the change needs, or write `None`. GOOD: `bash` and `awk`. No new package. WEAK: Usual dependencies. -->

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Python 3 plus the sk-doc validation scripts | Internal | Green | Verification cannot run, fall back to source review and report the blocker |
| OpenCode Go quota for DeepSeek V4.1 Flash high drafts | External | Yellow | `quota-failover-run.cjs` retries another Go account, or author directly and run the same checks |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
<!-- FILL: Name the trigger and the one command that reverts the change. GOOD: Trigger: `--keep 3` removes an archive newer than the three kept. Revert the one commit. WEAK: Roll back if needed. -->

- **Trigger**: A README edit drops a heading, anchor or code token, adds a broken reference or states a claim that does not match the folder behavior.
- **Procedure**: Restore that README from the saved original in `scratch/originals/` before commit, or revert the single docs commit after.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES
<!-- FILL: Draw the phase order in the fence, then fill the table with depends-on and blocks. Write `N/A` with one reason, or delete the whole section. GOOD: Setup to Implementation to Verification. Verification blocks close. WEAK: Phases depend on each other. -->

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->

---
