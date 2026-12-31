---
title: "Implementation Plan: Phase 12: design-check-review"
description: "How this phase is built: pictures in, report out."
trigger_phrases:
  - "design check review plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 12: design-check-review

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | TypeScript in `B/backend/`, CommonJS scripts and plain-text recipes |
| **Framework** | None. The bots runtime and its software factory |
| **Storage** | Files in the state folder of the bots |
| **Testing** | vitest and the gallery gate, with stub executors and no model |

`B` is `.skilled/skills/system-skilled-bots`. Test commands run from `B/backend`.

### Overview
Adds a report-only review of overall UI and UX to design-check, for a branch or for the live site.

The order of the work, the files and the checks stand in `tasks.md`. No paid run and no live loop starts in this phase without a yes from the operator.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The operator said yes to building this phase
- [ ] Every dependency in `spec.md` section 6 is met or its fallback is chosen
- [ ] The Setup tasks of `tasks.md` have their results in `scratch/`

### Definition of Done
- [ ] Every requirement in `spec.md` holds, with evidence
- [ ] From `B/backend`, `npm run typecheck` and `npm test` exit 0 once, with no fewer passed tests than the last green CI run apart from tests of removed recipes
- [ ] `node B/scripts/recipe-instantiate.cjs --check` prints no `FAIL`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pictures in, report out.

### Key Components
- **The host filter**: the lock reaches this machine only, and it cannot tell one outside host from another
- **`rules/design-review.ts`**: no parser takes a finding that points at a picture

Each line names the component and why it is needed.

### Data Flow
The program takes the pictures and values. The bot reads them with the visual references and answers with one JSON block. The program checks it and builds the page of the report.

### Interfaces

| Where | Today | Change |
|---|---|---|
| `parseDesign` in `profile.ts` | Reads `tokenSecret`, `fileKeys`, `preview` and `stories` | Reads the optional block `live` with `origin`, `hosts` and `paths` |
| `capture.ts` | The browser starts with `--no-proxy-server` and is driven over its debugging pipe. The lock opens one local port | In a live check the browser gets the local port of the filter as its proxy. The pipe refuses any method but GET and HEAD |
| Values the capture already gives | Focus order, and overflow at 320 and 1920 pixels | Handed to the bot as measured values |
| `rules/design-review.ts`, new | `parseReviewAnswer` asks for a changed file and a line, which a picture does not have | `parseDesignReview` with its limits |
| `askParity` and `factory.cjs` | `parity` checks a mapped page | `parity review --branch <name>` and `parity review --live` |
| `buildParityPage` | Pictures and differences | The findings beside their picture |

### The Block `design.live`
```json
{"origin": "https://www.example.com", "hosts": ["www.example.com", "cdn.example.com"], "paths": ["/", "/contact"]}
```
The origin must be https and its host must stand in `hosts`. A path starts with a slash and names no other host. At most 20 paths.

### The Answer of the Bot
One JSON block with the list `findings`. Each holds `page`, `picture`, `place`, `subject`, `basis`, `text` and, for a judgment, `reference`. The subject is `hierarchy`, `clarity`, `consistency` or `states`. The basis is `measured` or `judgment`. The order of the list is the order of importance.

### How a Live Page Is Loaded
1. The program starts the filter on a local port outside the lock. It connects only to a host of the list on port 443 and writes down each refusal.
2. The browser starts in the unchanged lock with that port as its only way out.
3. The debugging pipe stops each request that is not GET or HEAD.
4. The pictures and values are taken as for a branch. Then the filter ends.

### Words a Person Sees

| Word | Meaning |
|---|---|
| `live-not-set` | The profile has no `design.live`. The detail holds the lines to add |
| `finding-invalid` | A finding misses a field, names an unknown picture or is the eleventh |
| `report-only-edit` | The run changed a file |
| `live-host-refused` | No ending. A line in the report for each refused host |

### Kept Small
A new test must fail for one real reason that no current test catches. The builder and the reviewer both name what can be left out before the change lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup measures what the plan still assumes, Implementation makes the change file by file and Verification runs the suite once and closes the papers.

### Order of the Edits
1. The block in the profile, because the capture reads it.
2. The filter and the method rule, tested with local servers only.
3. The parser.
4. The part in the bot text.
5. The two commands and the report.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | The changed modules, one happy path and one edge case per public surface | The test files named in `tasks.md` |
| Recipe | Every recipe filled with its samples | `recipe-instantiate.cjs --check` |
| Whole suite | Once, after the last edit | `npm test` through `.skilled/bin/heavy-run run --` on the server, and the CI run on GitHub |

### Cases

| Test | Given | Expected |
|---|---|---|
| `factory-profile` | A path that names another host | The profile is refused with the field name |
| `factory-capture` | A script from an unlisted host | Refused and listed |
| `factory-capture` | A form that posts on load | Refused and listed |
| `factory-design-review` | A finding without a picture, and an eleventh finding | `finding-invalid` |
| `factory-design-review` | A page with one state | Two states listed as not checked |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 011 | Internal | Open | The review is one more part of the renamed bot |
| `sk-code-frontend` in the picked copy | Internal | Open | Without its visual references there is no shared yardstick |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a guard that held before no longer holds, or a recipe that worked cannot be made any more
- **Procedure**: `git revert` of the commits of this phase. A bot made in the meantime is a copy and keeps working
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:dependency-graph -->
## L3: DEPENDENCY GRAPH

```
phase 011 ──► design.live ──► filter + method rule ──┐
                     parser ──► bot text ────────────┴──► commands + report ──► verification
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|---|---|---|---|
| Block `design.live` | Phase 011 | The named hosts and paths | Filter |
| Filter and method rule | Block `design.live` | Pictures of live pages | Commands |
| Parser | None | Checked findings | Bot text, report |
| Bot text | Parser | A review | Commands |
| Commands and report | All above | What a person uses | Live proof |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **Measure the filter (T002)** - CRITICAL
2. **The block (T003)** - CRITICAL
3. **Filter and method rule (T004)** - CRITICAL
4. **Commands and report (T007)** - CRITICAL
5. **Verification (T008 to T011)** - CRITICAL

No time is given, because nothing of this kind was measured yet.

**Parallel Opportunities**:
- The parser and the bot text need no live address
- The review of a branch works without the filter
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|---|---|---|---|
| M1 | The filter holds | `scratch/live-hosts.md` holds one loaded and one refused host per system | First |
| M2 | A review of a branch | `npx vitest run tests/factory-design-review.vitest.ts` exits 0 | Middle |
| M3 | A review of the live site | `npx vitest run tests/factory-capture.vitest.ts` exits 0 | Last |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

The decisions stand in `decision-record.md`:
- ADR-001: A filter outside the lock
- ADR-002: At most ten findings, each marked
