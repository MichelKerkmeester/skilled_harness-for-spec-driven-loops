# Verdicts on the ranked amendments

Written on 2026-12-22 against `ranked.md`. I opened the named files. No bot, test suite or build ran.
I ran two read-only scripts: the quality gate on one file and the local advisor scorer on two prompts.
`F`, `L`, `C` and the phase numbers mean the same as in `ranked.md`. "Inferred" marks what no file shows.

| Verdict | Numbers |
|---------|---------|
| hold | 4, 10 (without its sk-doc line), 14 |
| change | 1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13, 15 |
| refuted whole | none |
| refuted parts | 3 (the ten-minute line), 5 (the fixer half), 9 (the disprove line), 10 (the sk-doc line), 12 (the validator in the publisher), 13 (its evidence), 15 (the `repo-config` seat) |

The five that matter most: 1, 6, 8, 3, 2.

## 1. Allowed paths: change
- Real. `F/diff-guard.ts:260`, `:264` and `:286` refuse. `F/records.ts:79-93` has no path field.
- The amendment misses half of it. `protectedPaths` of the profile is only the added list. The built-in list stands in `F/diff-guard.ts` (`PROTECTED_FROM_ROOT`, `PROTECTED_NAMES`) and is not exported. A bot would still not see `.skilled/bin/`, `.skilled/hooks/`, `.githooks/`, `.husky/` or `.gitattributes`.
- Better: the feeder writes `protectedPaths` as the built-in list plus the profile's list. `diff-guard.ts` exports the two constants.
- Add one sentence to the bodies, because the forms are not self-evident (`covers` in the same file): "An entry that ends in a slash is a folder. A name without a slash counts in every folder. Any other entry is one path."
- `BOT_JOB` in `factory-records.vitest.ts` needs both fields. Nothing else reads `BotJob` yet.

## 2. Quality gate exits: change
- Real. The gate on this packet's `spec.md` gave exit 2 today. `gate-core.cjs:49` holds the five codes.
- The proposed text leaves a second contradiction. Each body also says "Use done only when every command passed on the final files".
- Better, shorter: "For this gate exit 0, 2 and 4 count as passed. Exit 2 means it had no code to check. Exit 4 names what it could not prove, so prove that with a command or name it in your answer. Exit 1 and 3 are failures."
- Keep the sentence on the unknown surface. `workflow-verify.md`, Verification Loop step 1, does say to ask.
- Drop "Read each checklist the output lists". No failure is shown for it.

## 3. The fixer's orders: change
- Step 7 against the runtime line: real (`L/dispatch.ts:832`, `006/plan.md:304`). No REQ or task of 006 asks for the note. Deleting it is right.
- Step 6 and the gate's folder: real. `gate-context.cjs` `namedFiles` resolves against the working folder and throws `FILE_OUTSIDE_ROOT`. The new sentence solves it, in 008 step 7 too.
- Step 4: a smaller change does it. The checklist also asks for inventories and tables that no program reads. Better: "For a finding, look for the same mistake in the rest of this pull request and repair it there too."
- The ten-minute line is refuted. In `C` section 5 `gave-up` ends the item `failed` at once. A run without a result line, or one that timed out, stays in `review` and may use the next attempt. The line would take the second attempt away from the fixer. In the parity bot both endings lead to the same row, so nothing is gained.

## 4. Reason of a refused publish: hold
- Real. `end` in `F/publisher.ts` writes `result` only. A later call returns `answerOf(job.result)` without detail, so a restart loses it for good.
- The parser ignores unknown keys, so old jobs still read. Make `detail` optional, or existing job files end `job-invalid`.
- `printable` already keeps out secrets and control characters. The path comes from a bot, so the ticket comment of 004 must show it as quoted code.

## 5. The attempt before: change
- Real for a ticket. The body says to end with `blocked` and to say what is missing. 004 REQ-020 leaves the factory's own comments out.
- It breaks a limit. REQ-020 allows 12,000 characters. Title 300, body 8,000 and five comments of 700 already take 11,800 before the labels and the clip line.
- Better: clip the reason at 400 and the comments at 600 each. State both beside the other clips in `004/plan.md`.
- The fixer half is refuted. `blocked`, `gave-up` and the like are final for a fix. Only a crash, a timeout or a bad result word leads to a second attempt, so the reason tells it little. On a `pr-` item `lastEnding` can also come from the reviewer.
- Keep the ticket rule and the ticket body sentence. Drop 006 T020 from it.

## 6. A paused or switched-off bot: change
- Real. `paused` is not in `TRANSIENT_CAUSES` (`L/request-drain.ts:201`), so it goes to quarantine at `:299` and the last row of the recovery table ends the item `failed`. Step 12 reads `disabled` only and stops.
- A resume is worse than the text says. `L/runner.ts:2030` refuses it too, so an approved plan is lost.
- `L/spend-window.ts:491` also sets `paused`, so no person has to touch it.
- Missing in the change: the stop word table gives `bot-disabled` exit 1 and T020 tests a stop. With a plain skip and exit 0 a dead bot goes unseen.
- Better, added: "When nothing else starts, the cycle ends with `bot-disabled` or `bot-paused`, exit 1, and prints the command that lifts it." Change the table row and the T020 case with it.
- For a resume the check stands in step 6, before the item becomes `working`. The item stays `waiting` and holds the clone.

## 7. A run from the terminal app: change
- Real. The app offers `run` (`palette.rs`, `Verb::Run`). A manual run approves a drifted definition (`L/runner.ts:1973-1987`). `prepareClone` knows no live run.
- "That no item owns" cannot be checked. `liveRunFiles` gives bot id and run id, but an item gets its run id only in step 16. It is not needed either, because no item is `working` at step 9.
- Better: "Step 9 stops with `run-outside-feeder`, exit 0, while `liveRunFiles` names any live run. `prepareClone` makes the same check, because step 5 can prepare a clone before step 9."
- The new risk row is right.

## 8. An outage over six hours: change
- Real. `004/spec.md` REQ-015 says the item stays `working`. `004/plan.md` ends `wait-bound` as `failed`. `WAIT_AGE_BOUND_MS` is six hours. The detail reads `provider-unavailable after n deferrals`.
- Both ways back exist. `forgetSeenMarker` has this very use in its comment. `answerItem` queues a resume again through `requestAwaitingRequeue`.
- Missing: the quarantined file stays beside the new copy (`quarantineByReason` says so). The recovery table must say "A copy in the inbox, claimed or done folder counts before the one in quarantine." Else the row fires again in each cycle.
- For a first run the row "Request in the inbox" already prepares the clone again. Name it.
- The sentence for `006/plan.md:212` holds. `RETRY_BOUND` no longer decides after the settle rule.

## 9. The review floor: change
- Real. Section 8 of `review-core.md` calls the named checklist sections floor. The body names sections 2, 3, 5 and 6 only. The line on changed behavior without a test is `test-quality-checklist.md:61`, in floor section 2.
- The contradiction on missing work is real and its sentence solves it.
- "If you are still unsure, make it a P2" is refuted. `review-core.md` section 2 says to rate toward the higher severity when the impact is high and to state the doubt. Section 2 is floor and the body tells the bot to follow it.
- Better: "Check each P0 and P1 against the code once more. A finding without a reach is a P2. Name any doubt in evidence."
- The line for short time holds. An answer without the json block is a failed review, and two of them end the reviews of that head.
- T030 pins "exactly those input names", so its cases change too.

## 10. Errands from AGENTS.md: hold, without the sk-doc line
- Real. `probe-results.md:152` shows an index rebuilt against the text and `:161` the advisor failing in each main session. The publisher now refuses such index files as `path-not-allowed`.
- `probe-results.md:153` and `:160` show cut files. The sentence on long files is cheap.
- That the locked start loads `AGENTS.md` is not measured. `006/plan.md:116` says that Codex reads it and that no flag of the lock names it.
- The `stale-docs` line on sk-doc is refuted. No failure is shown and it brings one more large skill into the run.

## 11. A silent pull request: change
- Real. `C:168` allows a comment only for `failed` or `waiting`. The two words show in `status` alone.
- "The marker of `postComment` stops a second comment" is wrong. That marker belongs to a publish job (`commentMarker(job.id)`), and this ending has no job.
- Better: "The rule gives this `end` only while `lastEnding.word` is not already that word. After that it skips." A new head comes only from a published fix, and that sets `lastEnding` to `published`. The tracker write of step 7 has its own marker.

## 12. The packet check: change, the publisher part is refuted
- The publisher part does not carry its cost.
  - No case shows a bot that claimed a pass it did not have. The probe showed the opposite: the validator passed a packet that was not filled, and `isPacketFinished` was built for that.
  - `003/plan.md:194` says on purpose that the rule reads the tree only. The validator reads the work folder, not the tree that is pushed.
  - The validator ends with exit 3 when its own build is stale. That is a fault of the host, yet the job would end `refused:packet-unfinished` and the ticket `failed`.
  - The case "says in the pull request that the plan changed" in `factory-publisher.vitest.ts` publishes a packet of two one-line files and would break.
  - The runner already has the key `spec_validate` (`L/runner.ts:2678`). It checks the bound folder, here the whole ticket track. If a wrong claim is ever seen, start there.
- The body part holds. PLAN steps 3 and 5 name three files and level 2 has a fourth. `recommend-level.sh --help` calls `--loc` and `--files` required.
- Keep: "At level 2 or 3 also fill acceptance-criteria.md. recommend-level.sh needs --loc and --files." Also "mark each of its rows with evidence".

## 13. The parity guard: change
- The conflict is real, but not where the text puts it. A copy that carries `root` counts as the component, so it never becomes a `one-off` (`008/plan.md:165`). The attribute that matters is one from `parts`, on the copy that has to go (inferred).
- Allowing only the removal does not solve it. When the selector matched the copy, it matches nothing after the removal. The new component then needs the attribute, and REQ-007 refuses an added one as well.
- Better, REQ-007: "In a file that a `one-off` finding names, such an attribute may move from the copy to the approved component. The capture after the round then decides: each selector matches exactly one element."
- T024 refuses before a build, where no selector can be counted. The guard lets such a file through and the capture judges.
- The body line becomes: "except when you replace a copy a finding names. Then give the component the same attribute."

## 14. Routing words: hold
- Real. A search for `factory` in `SKILL.md`, `ROUTER.md`, `hub-router.json`, `mode-registry.json`, `graph-metadata.json` and `README.md` of the hub finds nothing. T027 is version only.
- The local scorer gave `sk-git` 0.56 for "set up a software factory in this repo" and `command-bots-create` 0.57 for "make me a factory bot". The scores of the daemon are unknown.
- The writer script exists and takes `--hub`.
- Say which mode gets which word: "factory bot" and "factory recipe" go to creation, the other two to execution.
- `SKILL.md` section 2 says every signal but one is anchored on bot or needs-you. That sentence has to change too.

## 15. Rules for the alignment bot elsewhere: change, the operator decides
- Real. The registry holds 18 rows: 16 of `sk-code-skilled`, one for workflows and one for frontend files.
- Smaller: take the `default` seat only. In another repository that gives `code-quality-standards.md`, because the spec folder row has `hubRepo: true`.
- The `repo-config` seat is refuted for now. The one repository config on disk, `sk-code-quality/repository/quality.json`, has an empty `checklists` list.
- `rule.json` names a mode, but this file lies in `sk-code/shared`. T005 has to say `sk-code-quality` there.
- It widens REQ-001. Q024 allows it: other repositories get code fixes and reports.
