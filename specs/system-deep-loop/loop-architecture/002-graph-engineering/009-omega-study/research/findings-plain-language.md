---
title: "Study #9 (omega): All Findings and Recommendations, in Plain Terms"
trigger_phrases: []
---
# Study #9 (omega): All Findings and Recommendations, in Plain Terms

> Plain-language companion to `research.md`, the source of truth. Two research lineages (Claude Opus at medium effort and DeepSeek Flash at max effort) each read the omega repository for 10 rounds. Their 71 findings were then checked line by line against omega and our own code and merged into 56 recommendations.

---

## The one-sentence takeaway

omega's best idea is simple: **the thing that decides whether work passed must not be the thing that did the work**. Our loops already refuse to take a worker's word for an exit code. A worker can still quietly move the bar it is judged against, and fixing that is the top priority.

---

## What omega is

omega is a large open-source framework for long-running agent teams that try to improve themselves. It has a self-improvement lab, a benchmark harness and a written policy for experiments. It is much bigger than our deep-loop hub and aims at a different job (a fleet of agents rather than one bounded loop per spec folder), so most of it does not transfer. What does transfer is how carefully it guards the line between "the agent says it is done" and "it is done".

---

## P0: fix first

**R1. Lock the grader files along with the plan.**
- *What is wrong today:* when a loop is approved, we fingerprint its two plan files (goal.md and loop.md). We do not fingerprint the scoring scripts the checks run. A self-improving loop could edit its own scorer and then pass.
- *What to change:* let loop.md list "protected" files and include their fingerprints in the approval. Any edit then stops the loop until a person re-approves, using the stop we already have.
- *Why it matters:* omega added exactly this rule after one of its agents deleted the official grader and wrote a fake verification plan. Our unattended mode has the same opening and nothing would show it.
- *How big:* small. One new field and a hash per file.

**R2. A worker may not rewrite its own check without approval.**
- *What is wrong today:* when an item fails, the worker can record a "repair" that swaps the item's check command for a new one. The runner only checks that a new command was given. Swapping in a command that always succeeds turns a failure into "verified".
- *What to change:* treat a check swap like a plan change. In unattended mode it needs a second reviewer (R5) or a person. The runner also refuses obviously empty commands.
- *Why it matters:* the runner already refuses a worker's claimed exit code because that proves nothing. A worker-chosen check command is the same hole one step removed.
- *How big:* small. One validation rule and one workflow branch.

---

## P1: important

**R3. Prove the check would have failed before the change.**
- *Today:* a check that already passed before the work started still produces "verified".
- *Change:* run each check once before the work and refuse "verified" if it already passed, unless the item opts out.
- *Why:* otherwise "verified" can mean "nothing was tested". omega rejects changes that make no real difference for the same reason.
- *Size:* small to medium. One extra check run per item that changes files.

**R4. Cap how often one item may fail.**
- *Today:* in a list or graph loop, a failing item can be retried forever. Only the worker's judgment ends it.
- *Change:* after a set number of failures (say 3) the loop stops with a clear "no progress" reason.
- *Why:* unattended runs should not burn time and money circling one broken item.
- *Size:* small.

**R5. Have a second model review the checks before an unattended run starts.**
- *Today:* in unattended mode the loop starts as soon as its plan is well formed. Nobody asks whether each check could actually fail.
- *Change:* before starting (and whenever a check is swapped) a different model scores each check on three questions: is it independent of the work, does it cover the whole goal and would it catch a plausible wrong answer.
- *Why:* the author of the work should not be the only judge of its test.
- *Size:* medium. One extra model call per plan or swap.

**R6. Let a different model double-check serious review findings.**
- *Today:* deep-review's final check on its own high-severity findings runs in the same session that wrote them. We already built a blind second-opinion service for this, but nothing calls it.
- *Change:* send each serious finding and only its cited files to that service on a second model and record who produced and who confirmed it.
- *Why:* a model checking its own work shares its own blind spots.
- *Size:* medium. Mostly wiring code that already exists.

**R7. Try to break a clean review before accepting it.**
- *Today:* if a review finds nothing serious, nothing challenges that result.
- *Change:* on a clean verdict, run one short extra round that actively hunts for a missed serious problem.
- *Why:* a false "all clear" usually costs more than a false alarm.
- *Size:* medium. One extra round per clean review.

**R8. Fingerprint what each citation says, not just where it points.**
- *Today:* research findings must cite a file and line, and we only check that the line exists. If the file changes, the citation can silently point at something else. This very study found many cited lines that had drifted.
- *Change:* store a short fingerprint of the cited text and flag any citation whose text no longer matches. Web pages get a cleaned snapshot kept out of git.
- *Why:* a research report is only as good as its citations.
- *Size:* medium.

**R9. Test whether the loops find true things, not just whether they behave.**
- *Today:* our benchmark scores process only (did it start right, delegate right and finish cleanly). Nothing measures whether a review found a real bug or a research run reached the right answer.
- *Change:* add test cases with planted bugs, research questions with known answers and an improvement task with a known reachable gain.
- *Why:* without this we cannot show that any other change on this list makes the loops better.
- *Size:* large. Building and maintaining good test cases takes real effort.

**R10. Actually sandbox workers that write files.**
- *Today:* on some executors, a worker allowed to write files can run any shell command with full access. Our own docs admit it. We detect stray writes only afterwards.
- *Change:* run those workers inside an operating-system sandbox, a container or a list of allowed commands. Record which one was used.
- *Why:* a worker reading untrusted web pages can be tricked. Prevention beats cleanup.
- *Size:* large. omega's sandbox is Linux-only and this machine runs macOS, so the Mac path needs design work.

---

## P2: worth doing, lower urgency

Each line gives what is wrong today, then the change, why it matters and the size.

**Loop runner**

- **R11. Spot a repair that changed nothing.** Today the runner keeps each failure's output but never compares them. Flag when a "repaired" item fails again with the same error. It catches a useless repair early. Small.
- **R12. Record when an item starts, not just when it ends.** Today a crash halfway through an item leaves no trace that it started. Add a "started" record with who and when. A half-done change becomes visible on restart. Small to medium.
- **R13. Optional final whole-loop check.** Today a loop is "done" when every item passed its own check, even if the pieces do not work together. Allow one final check before "done". It catches parts that pass alone but fail together. Small.
- **R32. Record time taken, check author and code version on each result.** Today results do not say how long they took, who wrote the check or which code they ran against. Add those fields. Old results can then be marked stale when code changes. Small.
- **R33. Option to grade with a frozen copy of the scorer.** Today checks always run the live scorer. Copy the scorer files at approval time and run that copy. It goes beyond R1 for scorers spread across many files. Medium.
- **R34. Undo records that point at what they replace.** Today there is no formal "rollback" record. Add one that names the record it reverses. It makes changes reversible and auditable. Small to medium.
- **R35. Do risky edits in a throwaway copy of the code.** Today edits happen in the real working tree. Edit in a disposable copy and apply only after checks pass. Rollback becomes trivial. Medium to large.
- **R27. Repeat noisy scores before calling something an improvement.** Today one lucky run can count as better. When a scorer is noisy, require repeated runs and a statistical margin. Fewer fake improvements. Medium (more scorer runs).
- **R28. Keep a separate test set for self-improvement loops.** Today the same data diagnoses a problem and confirms the fix. Recommend a held-out set the diagnosis never sees. It prevents overfitting. Small.

**Review and research evidence**

- **R14. Count independent confirmations.** Today research counts how many sources agree, not how many independent checkers agreed. Record who verified what, report it, later require a minimum. Hard questions close on real agreement. Medium.
- **R15. Let serious review findings carry a reproduction.** Today serious findings are argued in prose. Allow a runnable command that shows the problem, and reuse it to check the fix. Fewer false blockers. Medium.
- **R16. Fingerprint iteration evidence.** Today evidence files could be edited after the fact without notice. Wire in the existing (unused) fingerprinting helpers. Later edits become visible. Small to medium.
- **R25. Label how strong each piece of evidence is.** Today a citation and an executed test look the same. Add an evidence type and trust level. Reports stop treating a quote like a test result. Medium.
- **R26. Say when a check could not decide.** Today a self-check that could not reach a conclusion is not recorded as such. Add "abstained" as an outcome and report it. Honest verdicts. Small.
- **R39. Flag citations to files the worker never opened.** Today nothing compares citations with what the worker actually read. Where tool logs exist, flag the gaps. It catches invented citations. Medium to large.
- **R48. Mark evidence that used answer keys or private data.** Today there is no such flag. Add one and warn in the report. Contaminated evidence becomes visible. Small.
- **R49. Learn which review areas miss most.** Today every review area gets equal attention. Track confirmed versus rejected findings per area and steer effort. Small to medium.
- **R50. Keep separate memories of what was read, found and searched.** Today research keeps a single list of exhausted approaches. Split it into clearer streams. Fewer repeated reads. Medium.
- **R51. Trim long prompts with a report of what was cut.** Today prompts have no size budget. Mark the parts that must stay and trim the rest visibly. Low value for now since each round starts fresh. Small to medium.
- **R31. Add "what this does and does not prove" to research reports.** Today reports have no such section. Add "supported claims" and "non-claims". Reports cannot overstate. Small.

**Money, state and retries**

- **R17. Optional dollar limit for single-model runs.** Today multi-model runs have cost-unit caps but single-model runs only have time and round limits. Dollars are only totaled at the end. Check a dollar limit each round using our existing (unused) budget library. Note that one model in this study reported no cost at all, so "unknown" must not count as zero. Medium.
- **R36. List uncertain writes when a run stops.** Today multi-model runs already track this but single-model runs and the loop runner do not. Add the list to stop records. No blind retries. Medium.
- **R37. Record retries for single-model research.** Today one automatic retry is allowed but not linked to the original. Record the link and a ceiling. Auditable retries. Small.
- **R38. Keep a fingerprint index of the run log.** Today a truncated or edited run log is hard to detect on resume. Keep an advisory index beside it. Small to medium.

**Running several models at once**

- **R22. Reject a bad parallelism setting loudly.** Today a typo in the number of parallel workers silently becomes 1. Refuse it with a clear error. Small.
- **R23. Group near-duplicate findings across models.** Today findings merge only on identical text, so this study's 124 findings showed zero overlap even where both models found the same thing. Cluster similar findings and rank by how many models found them. Medium.
- **R24. Show where models disagreed on severity.** Today the merge keeps the harshest rating silently. List the disagreements. Small.
- **R44. Record how many workers really ran at once.** Today only the configured number is stored. Record the observed peak. Small.
- **R45. Optional priority order for parallel workers.** Today workers run in plain order. Allow priorities with aging so nothing starves. Small to medium.
- **R46. Measure the overhead of running many workers.** Today there is no such benchmark. Add one at 2, 4 and more workers. Medium.
- **R47. Pause a worker safely to make room for another.** Today there is only a whole-run pause. Add safe-point pausing that keeps work. Medium.

**Security and secrets**

- **R19. Prove each executor's sandbox claim.** Today the sandbox table is honest but untested. Add opt-in probes that try forbidden actions. Medium.
- **R41. Optional strict mode against widened sandboxes.** Today a looser sandbox than requested is recorded but allowed. Offer a mode that refuses it. Small. (One lineage called this top priority, but omega has nothing on it and it is not silent, so it was lowered.)
- **R42. One redaction pass over everything we store.** Today secrets are scrubbed in a few places only. Apply one rule set to all stored text. Small to medium.
- **R43. Hand workers only the secrets they need, for a limited time.** Today workers inherit the environment. Issue scoped, expiring grants. Medium to large.

**Benchmarks and experiments**

- **R18. Label benchmark results honestly.** Today results do not say whether a script or a model graded them, or whether the run was live. Add those labels. Small.
- **R29. Compare old and new versions on the same tests before adopting a change.** Today a single good run can justify a change. Require a fair side-by-side with a margin. Medium (needs R9 first).
- **R30. Write down the experiment question and the decision.** Today there is no experiment policy. Add a short template and a required adopt, reject, iterate or inconclusive record. Small.

**Docs, scheduling and operator view**

- **R20. Fix a doc that says a safety gate does not run when it does.** Today the review convergence doc says the security-fix replay gate is "spec only" while the workflow runs it. Correct the doc and add a check that keeps them in sync. Small.
- **R21. List which internal libraries are actually used.** Today four libraries look like working safety features but nothing calls them. Add a report of each library and its real callers. Small.
- **R40. Technically block workers from asking questions.** Today a prompt tells unattended workers never to ask questions. Where a tool can be switched off, switch it off. Small.
- **R52. Allow scheduled runs.** Today runs start only by hand. Accept a schedule or event that starts a fresh run without duplicates. Medium.
- **R53. Keep an index of past runs.** Today there is no single place to see what ran last night. Add one row per run. Small.
- **R54. Mark documented commands with the test that proves them.** Today a documented command can break unnoticed. Add markers and a check. Small to medium.
- **R55. Generate doc examples from real files.** Today examples are copied by hand and can drift. Pull them from source with a checker. Small to medium.
- **R56. Keep countable facts in one registry.** Today numbers in docs can drift apart. Store them once and check the docs against it. Small.

---

## Already as good as or better than omega

- **Stop decisions** are computed from recorded state, while omega's equivalent only gives advice.
- **"Verified" can only come from the runner running the check itself**, never from a worker's claim.
- **A changed plan is refused until a person re-approves**, matching omega's operator-only rule.
- **Research cannot stop on too few kinds of sources.** omega only labels that case.
- **Deep-review has typed findings, nine stop gates and a locked verdict wording**, more structure than omega's single "flaw" line.
- **Each research round starts with a fresh context**, which beats omega's pruning of one long context.
- **Parallel runs have per-worker and total budgets, retry counts that survive crashes and a merge that never overwrites**, at least as good as omega.
- **Locks, safe replay of side effects and operator steering mid-run** are on par.
- **Environment failures are kept out of benchmark scores** and **the review stop logic has an offline replay test**, both on par.
- **Our sandbox table is honest about what it cannot confine.**

---

## What we chose not to copy

- **omega's whole runtime, process kernel or society runtime.** They run a fleet. We run one bounded loop per spec folder.
- **The population of competing self-modifying agents and its git matrix.** Too big for one loop per packet.
- **Cryptographically signed operator approvals.** Re-approval by a person already exists, so signing adds key management for little gain.
- **omega's benchmark catalogs.** They test general agents on coding and browsing, not research or review loops.
- **Treating a second model's opinion as strong evidence.** omega itself rates a model's judgment below an executed test.
- **A chat-style TUI or studio surface** and **a live debate between models.** Our runs are file based and mostly unattended.
- **Requiring a runnable reproduction for every finding.** Doc and design findings have no command to run.
- **omega's full public-docs gate.** We need only a few of its checks.
- **omega's pre-write verifier as a model.** It lets actions through when its model provider fails, which is weaker than our checks.
