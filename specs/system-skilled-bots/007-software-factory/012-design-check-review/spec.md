---
title: "Feature Specification: Phase 12: design-check-review"
description: "Adds a report-only review of overall UI and UX to design-check, for a branch or for the live site."
trigger_phrases:
  - "design check review"
  - "phase 12 design check review"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 12: design-check-review

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-31 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 18 |
| **Predecessor** | 011-design-check-components |
| **Successor** | 013-code-review-bot |
| **Handoff Criteria** | One command gives a report for a branch and one gives it for the live site. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 12 of 18** of the software factory packet. It is one step toward eight bots with a clear job each, in place of 17 recipes.

**Scope Boundary**: One new, report-only kind of check of `design-check` and one opening in the capture lock for named live hosts.

**Dependencies**:
- Phase 011: The review is one more part of the renamed bot
- `sk-code-frontend` in the picked copy: Without its visual references there is no shared yardstick

**Deliverables**:
- One command gives a report for a branch and one gives it for the live site.
- The live check reaches no host outside its list.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The design check measures whether a page equals its Figma design. It does not say whether the page is clear, consistent and complete, and it opens only a preview of a commit on this machine. Nobody checks the live site, where the content is real and an earlier difference may have gone out.

### Purpose
Give the operator one short report on hierarchy, clarity, consistency and the empty and error states of a branch or the live site.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'network-outbound' .skilled/skills/system-skilled-bots/backend/factory/capture.ts; ls .skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md .skilled/skills/sk-code/sk-code-frontend/references/web-accessibility-patterns.md
225:    `(allow network-outbound (remote ip "localhost:${port}"))`,
227:    `(allow network-outbound (remote unix-socket (subpath ${JSON.stringify(box)})))`,
.skilled/skills/sk-code/sk-code-frontend/references/web-accessibility-patterns.md
.skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md
```

Run on 2026-12-31 at `21feade5258`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the check `review`, which hands the bot pictures and measured values of each page and asks for findings by the visual references of `sk-code-frontend`
- Cover four subjects: hierarchy, clarity, consistency between pages and the empty and error states
- Add the optional block `design.live` to the profile with one origin, the hosts it may load from and at most 20 paths
- Photograph live pages without a login, a form or a click
- Say for each finding on which picture and place it shows and mark it as measured or as a judgment

### Out of Scope
- Pages behind a login - it needs a stored session, and no page has been named that needs it
- Clicks and form steps - they can change live data
- A repair or pull request - the operator asked for a report
- Speed and search checks - other tools own them

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `B/assets/recipes/design-check/factory.txt` | Modify | The part for the review |
| `B/backend/factory/capture.ts, capture-lock-linux.ts` | Modify | Photograph a live address with only the named hosts open. Today the lock opens this machine alone |
| `B/backend/factory/profile.ts` | Modify | The block `design.live` |
| `B/backend/factory/rules/design-review.ts` | Create | Parser and limits of the findings. The pull request review parser asks for a changed file and line, which a picture does not have |
| `B/backend/factory/feeder.ts, person-verbs.ts, B/scripts/factory.cjs` | Modify | `parity review --branch <name>` and `parity review --live` |
| `B/backend/factory/parity-report.ts` | Modify | The findings beside their pictures |
| `B/backend/tests/factory-design-review.vitest.ts` | Create | Parser, limits and the host list |
| `B/backend/tests/factory-capture.vitest.ts, factory-profile.vitest.ts` | Modify | The live address and the new block |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/backend/factory/capture.ts
.skilled/skills/system-skilled-bots/backend/factory/profile.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A live check loads only from the hosts in `design.live`. Any other request fails and is listed in the report |
| REQ-002 | A live check sends no cookie, no token and no request other than GET and HEAD |
| REQ-003 | The review publishes nothing, and a run that edits a file ends as `report-only-edit` |
| REQ-004 | Each finding names its page, its picture, its subject and whether it is measured or a judgment |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | A report holds at most 10 findings, the most important first, and names each page it could not see |
| REQ-006 | Without an empty or error state in the map the report says it was not seen and never that it is fine |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: One command gives a report for a branch and one gives it for the live site.
- **SC-002**: The live check reaches no host outside its list.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 011 | The review is one more part of the renamed bot | Build after 011 |
| Dependency | `sk-code-frontend` in the picked copy | Without its visual references there is no shared yardstick | Use the Skilled copy and say so, as phase 010 does |
| Risk | The live opening weakens the lock of branch code | High. Branch code runs in the same lock | The opening exists only in a live check, which builds and starts no branch code |
| Risk | A taste reads like a fact | Med | Each finding says measured or judgment, and a judgment cites the reference it follows |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no `design.live` block ends `--live` as `live-not-set`, with the lines to add.
- Maximum input: 20 paths and two window widths per check.
- Failure path: a page that answers with an error is a finding of its own, with its status.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which live site is checked first? The operator decides, together with the repository of phase 011.
- Can macOS limit the browser to named hosts, or only the Linux lock? T002 measures it. If it cannot, the live check runs on Linux only.
<!-- /ANCHOR:questions -->
