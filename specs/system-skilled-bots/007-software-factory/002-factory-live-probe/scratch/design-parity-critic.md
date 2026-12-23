The design can work, but not as written. I found 7 problems that must be fixed before building, 10 that should be fixed in the plan, and 12 claims nobody has verified.

Marks: **[read]** has a source, **[inferred]** is my reasoning. `C` is `shared-contract.md`. `P4` and `P6` are the `plan.md` of phases 004 and 006. "Design" is the text under review. I ran no bot, build or capture.

## A. Must fix before building

**A1. Deleting a measured element counts as progress.**
- [read] Design 1.6 keeps a round when "fewer checks fail" and "no check that passed before now fails". Design 1.5 calls text that no longer pairs "not paired", not failed.
- [inferred] Suppose the bot removes, rewords or duplicates a text with three failing values. Three failures disappear and nothing "now fails". The round is kept and published, and the page can count the losses as fixes.
- **Fix:** a check measured before and not measured after counts as failed. Give `fixed` only when both sides were measured. Add this case to R11.

**A2. The bot can move the measuring points.**
- [read] R6 protects the map, fixtures and preview route. The map points at product markup such as `[data-part=icon]`, which is the code the bot edits.
- [inferred] Moving that attribute to another element, or adding a special case for `?fixture=design`, passes the measurement without fixing the product.
- **Fix:** refuse a round whose diff adds, removes or moves an attribute named in `root` or `parts`, or that adds the fixture switch to product code. Require each selector to match exactly one element. Tell the reader to check the diff for special cases, because the program cannot catch them all.

**A3. `aligned` can be told about a screen that is visibly wrong.**
- [read] Icons, photos, gradients and guessed containers never affect the score (design 1.4, 1.5). No row covers an element that is in the code but not in the design. The method the design cites fails a screen when "an element is missing or extra" (`figma-to-code.md:141`).
- [inferred] A page with the wrong icon and an extra banner can end `aligned`. The design also does not say whether an unmapped container is "not paired". If yes, almost every page is `incomplete`. If no, `aligned` is false.
- **Fix:** define it as "every visible design layer is paired or listed". Any unjudged image, unmatched container or extra visible text makes the result `incomplete`. Head the page "Measured values match (n of m layers)".

**A4. The second check of the same task breaks in two ways.**
- **It finds two pull requests.** [read] The branch template is `factory/{item}-{attempt}` (C:121) and the new item id is `parity-<task id>`. [inferred] The factory's own open parity branch therefore holds the task id, and the next check ends `branch-unclear`.
  - **Fix:** leave out pull requests that a parity item opened.
- **Its handover can be swallowed.** [read] `postComment` stops when it finds its marker `<item id>/<question or run id>` (P4:200). [inferred] A check with no bot run (`aligned`, `unmapped`, `branch-missing`) has no run id, so a second such ending can match the first and never be posted.
  - **Fix:** use `<item id>/<check>` as the marker, and name attachments the same way.

**A5. The confinement rule blocks Node on this Mac, and web fonts will fail.**
- **Node.** [read] The rule says "No `/Users` read except the export and its packages". `which node` gives `/Users/michelkerkmeester/.local/bin/node`. [inferred] The preview cannot start with it.
  - **Fix:** allow the resolved runtime read-only, or require one outside `/Users` and check for it.
- **Fonts.** [read] `next/font/google` downloads fonts at build time ([Next.js](https://nextjs.org/docs/app/api-reference/components/font)). [inferred] With no network that build fails, and a page using a font CDN or analytics script ends `capture-invalid` every time.
  - **Fix:** require local fonts for a preview. Ignore and list blocked outside requests, except fonts and visible images. Name the blocked address in the ending.
- **Font names.** [inferred] Build tools can rename a family, so the "exact" family check needs an alias list in the map.

**A6. ClickUp attachments are open to anyone with the link by default.**
- [read] ClickUp's "Private Attachment Links" setting is [off by default](https://help.clickup.com/hc/en-us/articles/29573846451991-Private-Attachment-Links). Without it, attachment links open without an account. I read this in search excerpts, not the full article.
- [inferred] Every handover would put unreleased designs and screens behind such links. Section 1.8 and decision 3 do not mention it.
- **Fix:** make the setting a precondition the operator confirms, and name the exposure in decision 3.

**A7. Arrival detection misses much more than "one poll (120 s)".**
- [read] The cycle stops at holds (step 9) and caps (step 10) before it asks any rule (step 11) (P4:107-109). A run may last 3,600 s and a question may stay open 7 days (C:126).
- [inferred] A task that leaves and returns during that time is never seen leaving, so no check starts and nobody is told.
- **Fix:** record the parity listing before step 9 in every cycle and during long runs. ClickUp's time-in-status call returns a [`since` value](https://developer.clickup.com/reference/gettaskstimeinstatus) for the current status. It would be more exact, but it needs a ClickApp switched on.

## B. Should fix in the plan

**B1. The reviewer sees nothing while a check waits.**
- [read] An open ticket question holds the whole clone (P4:107), `day-cap` starts nothing, and at the pull request cap only fix and review are asked (P4:109, 149). A task from a creator who is not allowed "queues nothing" (R2).
- [inferred] A person can merge believing the check passed or was not needed.
- **Fix:** post one comment on arrival with "queued", the reason for any wait, or "not started: creator not allowed". Say whether parity may run at the pull request cap.

**B2. A push during the check throws away finished work.**
- [read] A `baseBranch` head that is not `baseCommit` ends `head-moved`. The fix rule runs before parity.
- [inferred] A branch in code review often gets pushes, and on a factory branch the fixer may push between rounds. Up to three paid runs are then lost. A separate pull request does not need an unmoved head.
- **Fix:** publish while the start commit is still an ancestor of the head, and print "checked at X, branch is now at Y". Refuse only after a rewrite.

**B3. `dependencies-changed` will hit innocent branches.**
- [read] The check compares lockfiles with the base, and the clone holds the current base's packages.
- [inferred] Any package update on the base blocks every older branch, though that branch changed nothing.
- **Fix:** compare with the merge base. If only the base moved, install the merge base's packages into a cache keyed by lockfile.

**B4. Matching a branch to a task will miss real branches.**
- [read] ClickUp builds branch names from task id, task name and username, and accepts `CU-<id>` or a custom id ([GitHub integration](https://help.clickup.com/hc/en-us/articles/6305771568791-GitHub)). The parts are joined by underscores, per search excerpts.
- [inferred] A regex word boundary treats `_` as part of the word, so `CU-86abc_name` fails.
- **Fix:** ignore case, treat every non-alphanumeric character as a boundary, and accept both ids.

**B5. The first use of every screen dead-ends, and fixing it does not restart the check.**
- [read] A link with no map entry ends `unmapped`. The person must commit a line, and "a push starts no repeat run".
- **Fix:** the comment must say "then run `factory.cjs parity <task>` or move the task out of the status and back". Attach the design picture, since the link already resolves.

**B6. "Always" side by side is not met for a command without a task.**
- [read] The operator said "always in handover to human". That route gives a local page and a text table in the pull request.
- [inferred] A reviewer on GitHub sees no pictures. After "not published", the page lists files but the diff stays in a private ref on the factory Mac.
- **Fix:** require a task for any command that may publish, or choose option B in decision 3. Include the diff in the page when nothing was published.

**B7. "Purely UI/UX, mainly Figma" became Figma values only.**
- [read] Section 8 drops the accessibility review and other widths. The cited method includes a range and access pass (`figma-to-code.md:146`). Section 7 never asks the operator about this cut.
- **Fix:** ask. A small first set is contrast, visible focus and overflow at one narrower and one wider width, reported and not auto-fixed.

**B8. The handover claims a test proof that may not exist.**
- [read] The page says CI on the pull request is the only full test proof. Measurement 7 admits it is unknown whether CI runs there. Parity gets no `pr-` item, so no fixer reacts to red CI.
- **Fix:** print the real state: "CI pending", "CI does not run on this branch", or the result. Post one follow-up if it fails.

**B9. "Also changed by this fix" looks complete and is not.**
- [read] Only map entries up to 20 are measured. A shared token can change any screen. A worse result on another entry does not stop a round.
- **Fix:** print "n of m mapped entries checked, unmapped screens not checked". Count a new failure on another entry as a broken check.

**B10. CSS padding is the wrong thing to compare.**
- [read] The method says never to copy the layer tree, and code may use fewer elements (`figma-to-code.md:35, 57`).
- [inferred] Equal spacing made with a margin or gap fails the "padding" row, and the bot then rewrites correct code.
- **Fix:** compare the visible distance from the box edge to its content, never the CSS property.

**Smaller gaps**
- [read] P6:235 sweeps trees only for the fix and review bots. Add parity, or each round leaves a folder behind.
- [read] `--check-only` runs "at once, under the factory lock". [inferred] It will meet `locked` for up to an hour during a run. Say so.
- [read] The job id is the run id (C:164). [inferred] When a later run dies without a record and an earlier round is published, no id exists. Use `<item>-<check>`.
- [inferred] The branch author can edit the map in the same branch. Print every map change against the base, not only `accepted` lines.

## C. Claims nobody verified

1. The project builds and serves under the strict profile. Only a trivial page was served.
2. The confined process cannot read the keychain. The design admits this is open.
3. Chrome can be driven **over its debugging pipe** inside `sandbox-exec`, with forced states and a fixed clock. The table shows only a picture and an exit code.
4. Reads outside `/Users` are safe. `/private/tmp`, `/Volumes` and `/Library` are not in the measured table. Anything readable could be drawn into an uploaded picture.
5. Killing "everything it started" also catches a process that detached itself.
6. Two captures of one commit give equal values, and the 1 px and 0.5 px tolerances fit how Figma and Chrome measure text boxes.
7. Unique text pairs enough of a real page to be useful without `parts`.
8. The Figma quota is enough. [read] View and Collab seats get up to 20 of these calls a month, and the file's plan counts, not the user's ([Figma](https://developers.figma.com/docs/rest-api/rate-limits/)). One check costs at least two calls per file.
9. ClickUp shows an attached HTML page usefully, and a restart can find earlier uploads. R15 depends on this.
10. The GitHub App may push a branch whose history holds a person's workflow changes, since its token has no workflow right (P6:218).
11. Sandboxed Codex can open the pictures, and it can fix a layout from numbers without seeing its result.
12. Phases 003 to 006 will export what this needs. `runtime/factory/` does not exist yet.

## D. What held up

- [read] The existing Seatbelt helper cannot be reused: it starts from `(allow default)` and denies only writes (`seatbelt.ts:154`).
- [read] `bots/` is on the built-in protected list in the phase 003 plan, so the guard refuses a bot's edit to the map.
- [inferred] Giving every round commit the start commit as its only parent does make the pictured commit the pushed one.

**Order I would use:** settle C1, C2, C3 and A5 by hand on the real project first, because they can stop the design. Then fix A1 to A3 in the comparison rules before any bot run is paid for.