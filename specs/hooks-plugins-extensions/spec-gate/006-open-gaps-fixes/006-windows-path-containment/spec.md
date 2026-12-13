---
title: "Feature Specification: Phase 6: windows-path-containment"
description: "The spec gate decides containment and exemptions with forward-slash string tests, so on Windows a path inside the project reads as outside it and exempt paths are misclassified. Containment should use path.relative and classification a separator-normalized path."
trigger_phrases:
  - "windows path containment"
  - "phase 6 windows path containment"
  - "isPathWithin windows separator"
  - "spec gate backslash paths"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: windows-path-containment

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/748-spec-gate-open-gaps-fixes` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 7 |
| **Predecessor** | 005-report-provenance-adapters |
| **Successor** | 007-stale-limitation-records |
| **Handoff Criteria** | `validate.sh --strict` passes on this child, and the core suite and the Stop suite exit 0 with the containment table tests |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the Fix the open spec-gate gaps from the 005 research ranking specification. It fixes gap 7, ranked sixth in research section 11.

**Scope Boundary**: The containment helper, `isExemptTargetPath`, the mutation line counter's absolute test, detection's root test and prompt-path normalization in `spec-gate-core.mjs`, plus the bound-path rule in `session-stop.ts`.

**Dependencies**:
- Research section 9 of `../../005-open-gaps-research/research/research.md`.

**Deliverables**:
- One containment helper built on `path.relative`, taking the path API as a parameter so tests can drive `path.win32` and `path.posix`.
- Separator-normalized relative classification and `path.isAbsolute` in place of `startsWith('/')`.
- Table tests for same path, child, sibling prefix, parent escape, drive letter, UNC and mixed separators.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`isPathWithin` checks `candidate.startsWith(parent + '/')` (`spec-gate-core.mjs:1909-1911`), `isExemptTargetPath` tests absoluteness with `startsWith('/')` and classifies with `'specs/'`, `'.git/'`, `'/dist/'` and `split('/')` (`spec-gate-core.mjs:1974-2013`), and the line counter repeats the `startsWith('/')` test (`spec-gate-core.mjs:2173`). On Windows, where paths use `\` and drive letters, a file inside the project reads as outside it, and an exempt folder reads as gated.

### Purpose
Containment and exemption decisions give the same answer for the same location whatever the platform's separator, with the realpath and symlink checks kept around them.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node -e 'const p=require("path").win32; const parent="C:\\repo", child="C:\\repo\\src\\a.ts"; console.log(child.startsWith(parent+"/"), !p.relative(parent,child).startsWith(".."))'
false true
```
The current string test calls a child of `C:\repo` outside it, and `path.relative` calls it inside. No Windows host runs this repository today, so the change has no present user impact.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Replace `isPathWithin` with a helper on `pathApi.relative(parent, candidate)` that rejects a result that is `..`, starts with `..` plus a separator, or is absolute, and accepts an empty result as the same path.
- Use `path.isAbsolute` in `isExemptTargetPath` and the line counter, and classify on the relative path with separators normalized to `/`.
- Normalize detection's changed paths and prompt paths to `/` before matching.
- Change the Stop hook's bound-path rule to accept either separator.
- Add table tests through `path.win32` and `path.posix`.

### Out of Scope
- Native Windows realpath behavior - no Windows host exists here, so only the lexical layer is tested.
- Cursor, Devin and DSH adapters.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | Containment helper, absolute tests and normalized classification |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts` | Modify | Bound-path rule accepts either separator |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | Containment table tests |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Through `path.win32`, the helper says inside for the same path, a child and a mixed-separator child, and outside for a sibling prefix (`C:\repo2`), a parent escape, another drive and a UNC path outside the parent. |
| REQ-002 | Through `path.posix`, the same table gives the same answers for the POSIX forms, and every existing core and Stop test passes unchanged. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | `rg -n "startsWith\('/'\)" spec-gate-core.mjs` prints nothing. |
| REQ-004 | The relative-path classification for `specs`, `.git`, `dist`, `node_modules` and runtime state uses a `/`-normalized relative path. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The win32 and posix table tests pass.
- **SC-002**: The core suite and the Stop suite report 0 failures.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Every mutation runs `isExemptTargetPath` | A containment bug gates or exempts the wrong files on every runtime | The existing exemption tests run unchanged on POSIX |
| Risk | A relative path starting `..foo` is a real child named `..foo` | Low | Reject only `..` alone or `..` followed by a separator |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: `path.relative` replaces a string test, with no added file access.

### Security
- **NFR-S01**: The realpath and symlink canonicalization stays before every containment decision.

### Reliability
- **NFR-R01**: Any helper error keeps the existing fail direction of its caller.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty path stays exempt as today.
- Maximum input: a deep child resolves inside.
- Failure path: a path on another drive resolves outside, because `path.win32.relative` returns an absolute path.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 9/25 | Several call sites in one core file plus one Stop line |
| Risk | 10/25 | Every mutation's exemption check |
| Research | 3/20 | Done in packet 005 |
| **Total** | **22/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Is Windows a supported target? Unknown. The fix is lexical and covered by table tests, and native realpath behavior stays unproven until a Windows run exists.
<!-- /ANCHOR:questions -->
