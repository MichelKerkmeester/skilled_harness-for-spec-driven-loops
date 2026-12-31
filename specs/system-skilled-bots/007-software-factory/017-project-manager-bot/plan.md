---
title: "Implementation Plan: Phase 17: project-manager-bot"
description: "How this phase is built: program collects, bot sums up."
trigger_phrases:
  - "project manager bot plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 17: project-manager-bot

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
A morning bot that reads tickets, pull requests, failed builds, watched numbers and the other bots, and sends one short message with next steps and the decisions the operator must make.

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
Program collects, bot sums up.

### Key Components
- **`bots brief collect`**: no command gives tickets, builds, numbers, waiting facts and bots together
- **The comparison of two days**: a single look cannot tell stuck from new

Each line names the component and why it is needed.

### Data Flow
The precheck collects the facts on the host and writes the file. The bot reads only that file and answers with the message. The runner delivers it.

### Interfaces

| Where | Today | Change |
|---|---|---|
| `bots brief collect <bot-id> <file>`, new | No command gives these facts together | Writes the facts to the named file in the checkout |
| `CHILD_REFUSED_VERBS` in `bots.cjs` | Holds `run`, `answer`, `watch` and others | Holds `brief` too |
| Rows of `bots list --json` | `id`, `group`, `openItems`, `schedule`, `nextFireAt` and `lastRun` | Read as they are. They hold no question text |
| `listNeedsYouItems` | Gives the items that wait for the operator | Gives the decisions with their text, waiting facts included |
| `factory.cjs status --json` | `heartbeat`, `stale`, `hold`, `items`, `standards` and `unknownRequests`, and `factsWaiting` after phase 010 | Read when `B/scripts/factory.cjs` exists. `brief.ts` imports nothing of the factory, because the public copy leaves it out |
| `readWatchState` in `watch.ts` | Gives the last reading and whether it fired | Read for each watch state file |
| State file, new | None | One file per bot, made in `brief.ts` as `ticketStateFile` is made. It holds the last facts and a date `since` for each item |

### The File of Facts

| Part | Holds | Source |
|------|-------|--------|
| `sources` | name, read or not, and why not | the program |
| `bots` | id, last run, its ending, next start | `bots list` |
| `decisions` | id, text, state folder, command | the waiting items of both state folders |
| `work` | ticket, state, branch, `since` | `factory.cjs status` |
| `pullRequests` | number, title, failed checks, `since` | `gh` |
| `watches` | id, last reading, fired or not | the state of each watch |
| `stuck`, `double` | ids from the parts above | the comparison |

An item keeps its `since` as long as its state does not change. Stuck means that `since` is two days old or older. Two open items with one ticket or one branch are double. Each outside text is cut to 200 signs and searched for known secrets.

### Why the Folder Is Shared
The runner starts the precheck in the checkout, before it makes a work folder. A bot with a folder of its own would not see the file. So the recipe is `isolation: shared` with `sandbox: read-only`, and the file stands at `reports/brief.json`, which the set-up line adds to `.gitignore`.

### The Message
1. One line per next step, at most five: what, which bot, which command.
2. Stuck, waiting and double, one line each.
3. The decisions, all of them, each with its command.
4. The sources that could not be read. This part is left out only when there are none.

### Words a Person Sees

| Word | Meaning |
|---|---|
| `child-write-refused` | The bot called `bots brief` or another refused word. It exists today |
| `brief-all-sources-failed` | No source could be read. The precheck ends with an error, so the run ends as `precheck-failed` |

### Kept Small
A new test must fail for one real reason that no current test catches. The builder and the reviewer both name what can be left out before the change lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup measures what the plan still assumes, Implementation makes the change file by file and Verification runs the suite once and closes the papers.

### Order of the Edits
1. `brief.ts` with made-up sources.
2. The comparison of two days.
3. The command and its refusal.
4. The recipe.
5. The three old recipes go last.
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
| `brief` | No `gh` login | The source is named with its cause |
| `brief` | One item unchanged for two days | It is stuck |
| `brief` | Two items with one branch | They are double |
| `brief` | No factory in the tree | The collection ends well |
| `brief` | A source that does not answer | It ends in time and is named |
| `brief` | A call from a bot run | `child-write-refused` |
| `recipe-smoke` | Nine tickets and seven questions | Five steps and seven decisions |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phases 010 to 016 | Internal | Open | The message names the merged bots |
| A `gh` login on the host of the bot | Internal | Open | Without it pull requests and checks are missing |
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
phases 010 to 016 ──► brief.ts ──► comparison ──► command + refusal ──► recipe ──► old recipes removed ──► verification
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|---|---|---|---|
| `brief.ts` | Phases 010 to 016 | The facts of one morning | Comparison |
| Comparison | `brief.ts` | Stuck and double | Command |
| Command and refusal | Comparison | A file the bot can read | Recipe |
| Recipe | Command and refusal | The message | Removal |
| Removal | Recipe | One report in place of three | Phase 018 |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **Fields and sources (T001)** - CRITICAL
2. **Collection and comparison (T003)** - CRITICAL
3. **Command (T004)** - CRITICAL
4. **Recipe (T005)** - CRITICAL
5. **Removal (T006)** - CRITICAL
6. **Verification (T007 to T010)** - CRITICAL

No time is given, because nothing of this kind was measured yet.

**Parallel Opportunities**:
- The text of the recipe can be written against a made-up file of facts
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|---|---|---|---|
| M1 | The facts are complete | `npx vitest run tests/brief.vitest.ts` exits 0 | First |
| M2 | The bot writes the message | `recipe-instantiate.cjs --check` prints `PASS: project-manager` | Middle |
| M3 | Three recipes less | The three old folders are gone and the smoke tests exit 0 | Last |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

The decisions stand in `decision-record.md`:
- ADR-001: The program collects and the bot sums up
- ADR-002: It proposes and starts nothing
