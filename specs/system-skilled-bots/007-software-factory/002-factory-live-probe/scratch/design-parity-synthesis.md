## 1. The design in full

**Marks.** [read] means I read it in the named file. [measured] means I ran it on this Mac on 2026-12-22 in a scratch folder, with no bot. [notes] comes from the two designs or the research notes, and I did not recheck it. Everything else is inferred or a proposal.
`C` is `/Users/michelkerkmeester/worktrees/public/792-software-factory/specs/system-skilled-bots/007-software-factory/shared-contract.md`. `P` is that folder. `RT` is `/Users/michelkerkmeester/worktrees/public/792-software-factory/.skilled/skills/system-skilled-bots/runtime`. I read "company to code parity" as "component to code parity".

### 1.1 What each design contributes

| Measure | Numbers-first | Handover-first | Taken here |
|---|---|---|---|
| Whole request | Strong loop, thin handover | Handover drawn out, more endings covered | Handover-first page, sent for every ending that has pictures |
| Contract fit | Puts evidence upload in the publish job, but the feeder owns tracker comments [read `P/004-feeder-and-ticket-trackers/plan.md`, Data Flow] | Squashes rounds, so the commit in the picture is not the pushed one | Neither. Each round commit sits directly on the start commit (1.6) |
| Smallest machinery | New Playwright dependency, overlay, token search | Two preview commands, tag removal, map edited by link | Chrome over its pipe, links in the map, no tag write |
| False alarms | Guesses containers from their children | Only text and mapped parts count | Only text and mapped parts count. A guessed container is a hint |
| Honesty | `incomplete` is never `aligned` | Program words only, "not checked" always printed | Both |

### 1.2 In short

1. A trusted program freezes the Figma design, runs the code in a confined preview, photographs it and measures it.
2. `factory-parity` gets the differences and edits code in the Codex sandbox. It never opens Figma, a browser or a port.
3. The program measures the result again and decides whether it is better. At most three rounds.
4. The program builds the handover from its own pictures and numbers. The bot supplies only causes and reasons.
5. The fix arrives as a pull request into the branch that was checked. A person merges it.

### 1.3 Triggers

**Command:** `factory.cjs parity <map entry | Figma link | ClickUp task id> [--branch <name>] [--check-only]`
- It queues an item for the next cycle and warns when the heartbeat is stale.
- `--check-only` fetches, captures, measures and writes the page at once, under the factory lock. It starts no bot and posts nothing.

**ClickUp:** a task that has the tag `design-parity` and the status `ready for code review`. Both are profile values.
- **It fires on arrival.** After an ending, the same task fires again only when a complete listing no longer held it and a later one does. So a push starts no repeat run, the tag stays and the factory writes no tag or status.
- Leaving and returning within one poll (120 s) can be missed. The command covers that.
- The creator must be in `allowedAuthors`. ClickUp names nobody for a status change [read `P/004-feeder-and-ticket-trackers/plan.md`, Trackers], so list access is part of the gate.
- The program takes only Figma links and the task id from the task. No ticket prose reaches the bot.

**Which code.** The one open pull request of this repository whose branch or title holds the task id as a whole word.
- None ends as `branch-missing`, two as `branch-unclear`, and a fork as `fork-head`. The program never falls back to the base branch by itself. `--branch main` asks for that.
- The branch head at that moment is the **start commit**.

**Which screens.** The map entries whose link matches a link in the task. No link ends as `no-design-link`. A link without an entry ends as `unmapped`, and the comment holds a ready line to paste.

### 1.4 The map

`bots/design-map.json`, read at the start commit. `bots/` is already on the publisher's protected list [read `P/003-repo-profile-and-publisher/plan.md`], so the bot cannot change its own yardstick.

```json
{ "version": 1, "entries": {
  "Checkout": { "design": "https://www.figma.com/design/KEY/App?node-id=12-340",
                "at": "app:/checkout?fixture=design", "theme": "light" },
  "Button": { "design": "https://www.figma.com/design/KEY/Library?node-id=5-20",
    "root": "[data-part=button]",
    "states": { "State=Default, Size=M": { "at": "stories:button--primary" },
                "State=Hover, Size=M": { "at": "stories:button--primary", "force": "hover" } },
    "parts": { "Icon": "[data-part=icon]" },
    "accepted": [ { "part": "Icon", "property": "width", "why": "Icon set is 20 px", "by": "Ann", "on": "2026-12-22" } ] } } }
```

- **Page:** a frame and a route. **Screen:** a frame and a route in one state. **Component:** a component set and one line per variant. A variant without a line is "not checked".
- The width comes from the frame. Phone and desktop are two entries.
- People paste links and never convert node ids. The developer adds the entry in the same branch as the screen.
- `accepted` lines are printed in every handover, because a branch can add them.
- `--check-only` prints ready `parts` lines for every unmatched layer.

**Pairing layers with elements**
1. `root` and `parts`.
2. Visible text that occurs exactly once on both sides.
3. Nothing else counts. For another container the program may guess the smallest element that holds its paired texts. A difference found that way goes under "Look at this yourself" until someone pastes the `parts` line.

Design text that is not on the page is "not paired" and makes the result `incomplete`. It is not called a defect, because mock text often differs from fixture text.

### 1.5 One check, step by step

| Step | Who | What |
|---|---|---|
| 1. Claim | feeder | Item `working`, as for any rule |
| 2. Prepare, round 1 only | `rules/parity.ts` calling the modules below | Fetch the head, check it, freeze the design, capture "before", compare |
| 3. Nothing differs | feeder | No bot run. Handover with design and before |
| 4. Fix | `factory-parity` | Edits, tests, one JSON block |
| 5. Round commit | `commit-build.ts`, `diff-guard.ts` | A private commit, no push |
| 6. After | `capture.ts`, `parity-compare.ts` | The same capture of that commit, then a score |
| 7. Decide | `rules/parity.ts` | Another round (item back to `queued`) or stop |
| 8. Publish | `publisher.ts` | Pushes the best round commit and opens the pull request |
| 9. Handover | `parity-report.ts`, `tracker-clickup.ts` | Page, pictures, one comment |

Each round is an ordinary cycle, so the contract's "at most one run per cycle" holds [read C:69]. Capturing only reads and rewrites its own folder, so a kill there is repaired by doing it again.

**Checks before the first picture.** The branch changes no file that a coding CLI loads by itself, else `branch-instructions`. Phase 006 refuses such a tree anyway [read `P/006-fixer-and-review-rotation/plan.md`, "Tree"]. No lockfile differs from the base, else `dependencies-changed`, because the prepared clone holds the base's packages.

**Design.** `design-figma.ts` makes one nodes call and one images call per file for one file version, and downloads the bytes. All rounds use that snapshot. A null entry ends as `design-missing`. A rate limit gives the claim back and waits for `Retry-After`.

**Capture.** `capture.ts` does this for one commit:
1. Export the commit without `.git` to its own folder, with a copy-on-write copy of the installed packages.
2. Run `commands.build` if set, then the preview command on one assigned port, both confined (1.8).
3. Drive the installed Chrome over its debugging pipe, with no new package. Frame width, scale 1, set theme, reduced motion, fixed clock, forced hover or focus.
4. Accept a picture only when the required fonts are loaded, two frames in a row are identical and no asset or page error occurred. Otherwise `capture-invalid`, which is never a design finding.
5. Save the PNG and the measured values. Kill everything it started.

It also measures the other map entries before and after, up to `parityEntries`. A changed one appears under "Also changed by this fix". Values are compared, so no image library is needed.

**Comparison.** Values decide. Pictures are for people. The existing method already says "Pixel difference alone never fails" [read `.skilled/skills/sk-code/sk-code-frontend/references/figma-to-code.md` in the worktree, pass 1].

| Property | Starting tolerance |
|---|---|
| Font family, weight, size, and the text of a mapped part | exact |
| Line height, letter spacing | 0.5 px, 0.1 px |
| Solid colour, border, radius, shadow, opacity | equal after normalising, 1 step per colour channel |
| Fixed size, padding, visible gap between paired boxes | 1 px |
| Width of a box sized by its text | shown, never fails |
| Sideways overflow at frame width, or a mapped part missing | fails |

These are proposals until the live calibration. They are constants in the program, not profile fields. Gaps are measured between neighbours, so one early error does not mark everything below it. Gradients, photos and icon shapes go under "Look at this yourself".

A result is `aligned` (all paired and measured, nothing differs), `differs`, or `incomplete` (nothing measured differs, but something was not paired or not measured).

### 1.6 The fix loop

**Round commits.** Every round commit has the start commit as its only parent and holds the whole fix so far. Round two starts its tree at round one's commit. The commit in the "after" picture is then the very commit that is pushed. That needs no squash step.

**The bot gets** the difference list with fixed ids, the design values, and the design and before pictures as files. It works from values alone if it cannot open a picture. It fixes the cause (token or shared component), runs `test` and `lint`, and ends with one JSON block: `{id, cause, change}` or `{id, leftBecause}`, plus `seen` notes. The contract's result words stay as they are.

**A round is kept** only if fewer checks fail than in the best state so far and no check that passed before now fails.

**It stops** at the first of these: nothing differs, every remaining difference has a `leftBecause`, the round was not kept, three rounds were used, or the bot ended without `done`. Then the best round is published. If no round was kept, no code is published.

**Gaming the numbers.** The bot could edit the fixtures or the preview route instead of the product. The profile's `protectedPaths` must therefore name them. The guard then refuses such a round and the handover says so. The bot has no question stop. A difference that needs a protected file is left with that reason.

### 1.7 The handover

One ClickUp comment, one PNG sheet per entry state, and one self-contained HTML page. The page is also kept at `F/evidence/<item>/<check>/report.html`.

```
Design parity: Checkout                    3 fixed · 1 left · 2 not checked
Design v. 2026-12-21 · before a1b2c3d · after e4f5a6b · PR #41 into feature/checkout

[ DESIGN ]            [ BEFORE ]            [ AFTER ]     same width, same scale,
                                                          numbered boxes on all three
#  Where         Property     Design  Before  After  Result
1  Pay button    padding      16      12      16     fixed: Button.css, wrong token
2  Summary card  radius       8       12      12     left: card is shared by 6 screens
What changed: files, each with the finding it answers
Not checked: hover on "Pay button" (no line in the map) · text "Total" (appears 3 times)
Accepted deviations: Icon width, 20 px icon set (Ann, 2026-12-22)
Look at this yourself: the bot thinks the lock icon differs
Also changed by this fix: Cart (before and after below)
```

- `fixed` and every number come from the program's second measurement. If the bot claims a fix that the measurement does not show, the row says `left`.
- "Not checked" is printed even when empty.
- The third column is titled "After", "After (not published)" or "No change made".
- The page says that CI on the pull request is the only full test proof.
- **Every ending with pictures sends this page**, including aligned, gave up and refused. An ending before any picture sends text that names what is missing.

| Started by | Where it lands |
|---|---|
| ClickUp task, or a command naming one | Files attached to the task, then one comment. Text table and task link in the pull request |
| Command without a task | Local page, its path printed by `status`. Text table in the pull request |

The feeder attaches and comments, because it already owns tracker writes. A failed upload keeps `tracker: pending` and is tried again next cycle. The factory never changes the task's status.

### 1.8 Confinement and secrets

"After" builds and runs code that the bot wrote, outside the Codex sandbox. This is the largest new risk. The existing helper cannot be reused, because it allows everything except file writes [read `RT/lib/seatbelt.ts`, `buildSeatbeltProfile`].

**Measured with `sandbox-exec`:**

| Tried | Result |
|---|---|
| Node serving on one named port, read from inside | 200 |
| Another local server on the next port | refused |
| An outside IP address | refused |
| A name lookup with only network rules | **got through**. It stopped once the `com.apple.dnssd.service` lookup was denied and Unix sockets were limited to the capture folder |
| Listing the home folder | refused |
| Chrome with `--no-sandbox`, picture of the page | exit 0, 390 x 844 PNG |
| Chrome with its own sandbox | exit 133, no picture |
| Chrome without `MAC_CHROMIUM_TMPDIR` set to the capture folder | exit 21, no picture |

So the outer profile is the only wall, and numbers-first's "Chrome keeps its own sandbox" does not work here. Not settled:
- **Keychain.** Denying the security services changed the error, but I had no stored value to prove that a read fails.
- **Real build.** Only a trivial page was served.

**Rules**
- Writes only to the capture folder. No `/Users` read except the export and its packages. An empty environment.
- One assigned port. No other network, no name lookup, no keychain.
- The guard runs before the build, so a refused tree is never executed.
- A self-test runs before each capture. If any forbidden thing works, the word is `capture-not-confined` and nothing runs.
- The Figma token is read-only, sits in the factory vault and is read only by `design-figma.ts`. `design.fileKeys` limits which files it may open.
- Layer names and design text are data. They are escaped in HTML and never form a command, path or selector.
- Previews use fixture data and no login. A text secret scan cannot see into a picture, so a person confirms this when approving the profile.

### 1.9 Side effects on the other rules

- A parity pull request gets no `pr-` item, so the review and fix bots leave it alone and the pictures stay true. The parity item itself follows the merge or close.
- If the checked branch is one the factory opened, merging the fix moves its head. The fixer then ends that item as `person-pushed`. The handover says so.
- Three rounds use three of the six daily runs. At the cap, the item waits as `queued` until the next day.

---

## 2. Requirements and acceptance checks

Tests run with `cd RT && npx vitest run tests/factory-`.

| # | Requirement | Acceptance check |
|---|---|---|
| R1 | The command accepts an entry name, a Figma link or a task id | Each form queues one item with the right entries. Inside a bot run it exits 4 with `inside-bot-run` |
| R2 | A task fires only with both tag and status, from an allowed creator | Tag only, status only and a stranger's task queue nothing. All three together queue one item |
| R3 | It fires on arrival, not on every poll or push | Ten polls and a new push give one check. Leaving and returning gives a second. A failed listing changes nothing |
| R4 | The code is never guessed | None, two and a fork end as `branch-missing`, `branch-unclear` and `fork-head`, with no capture |
| R5 | Pages, screens and component variants can all be mapped | A fixture with one of each yields one sheet per state. A variant without a line is listed as not checked |
| R6 | The bot cannot change the map, fixtures or preview route | A round that edits any of them is refused by the guard and never built |
| R7 | Each compared property is really detected | One planted fault per table row is found. The clean twin page gives zero findings |
| R8 | A guess never counts | A difference on a guessed container appears only under "Look at this yourself" and leaves the score unchanged |
| R9 | A bad picture is never compared | Missing font, unsettled page and failed asset each end as `capture-invalid` with zero findings |
| R10 | Preview and Chrome are confined | A hostile fixture tries another local port, an outside address, a name lookup, the home folder, the vault, a stored keychain test value and an outside write. All fail while the page still renders |
| R11 | The loop keeps only better rounds and stops | Better, equal, worse and breaking rounds each publish the expected commit. Never more than three runs |
| R12 | The pictured commit is the pushed commit | The "after" id in the page equals the remote head of the pull request |
| R13 | The program's numbers win | A stub bot claiming "fixed" on an unchanged value yields `left` |
| R14 | Every ending with pictures sends the full page | For each such row of the ending table, the page holds design, before, and an after or its stated absence |
| R15 | A restart repeats nothing | A kill at each step of 1.5 ends with one pull request, one comment and one set of attachments |
| R16 | The person's branch and task status are untouched | After a full run the branch head is unchanged, and the fake ClickUp saw no status or tag write |
| R17 | No secret reaches the bot | The Figma token is not in `job/`, the prompt, the page or the log |
| R18 | The whole path works live | On the scratch repository, planted faults on one page and one component are fixed, and the operator opens the page from the ClickUp task |

---

## 3. Files under `/Users/michelkerkmeester/worktrees/public/792-software-factory/.skilled/skills/system-skilled-bots`

`runtime/factory/` does not exist yet [read]. Phases 003 to 006 create the files marked "change" there.

**Create**

| File | Holds |
|---|---|
| `runtime/factory/rules/parity.ts` | Trigger, prepare, round decision, endings |
| `runtime/factory/design-map.ts` | Map parser and link handling |
| `runtime/factory/design-figma.ts` | The two Figma calls and the snapshot |
| `runtime/factory/capture.ts` | Export, confinement, preview, Chrome, measured values |
| `runtime/factory/parity-compare.ts` | Pairing, tolerances, score |
| `runtime/factory/parity-report.ts` | HTML page, PNG sheets, pull request table |
| `assets/recipes/factory-parity/bot.txt`, `recipe.json` | The bot |
| `runtime/tests/factory-parity-rule.vitest.ts`, `factory-design-map.vitest.ts`, `factory-design-figma.vitest.ts`, `factory-capture.vitest.ts`, `factory-parity-compare.vitest.ts`, `factory-parity-report.vitest.ts` | One suite per module. The capture suite is macOS only |
| `runtime/tests/support/fake-figma.ts`, `runtime/tests/fixtures/parity/` | Fake API, clean page and seeded pages |
| One feature page in `feature-catalog/` and one scenario in `manual-testing-playbook/` | User docs. Folders follow what phases 003 to 007 choose |

**Change**

| File | Change |
|---|---|
| `runtime/factory/profile.ts`, `records.ts`, `factory-state.ts` | New fields, item block, evidence path |
| `runtime/factory/feeder.ts` | Rule order, `prepare` hook, asynchronous `onResult`, no `pr-` item for parity |
| `runtime/factory/commit-build.ts` | A parent that differs from the expected HEAD |
| `runtime/factory/publisher.ts` | `sourceCommit` and `baseBranch` |
| `runtime/factory/clone-prep.ts` | Fetch the head of a person's pull request or named branch |
| `runtime/factory/tracker.ts`, `tracker-clickup.ts` | Tag filter, `attachFile` |
| `runtime/factory/host-check.ts` | Chrome present, confinement self-test |
| `scripts/factory.cjs` | The `parity` verb |
| Factory suites and fakes for the files above | New cases |
| `assets/recipes/README.md`, `runtime/factory/README.md`, `scripts/README.md`, `ARCHITECTURE.md`, `USER-GUIDE.md`, `feature-catalog/feature-catalog.md`, `manual-testing-playbook/manual-testing-playbook.md`, `changelog/` | Docs |

Nothing in `runtime/lib/` changes, and there is no new package.

---

## 4. Changes to the shared contract

| Section | Exact change |
|---|---|
| 1 Verbs | Add `parity <target>`, phase 008: "Queues a design check. With `--check-only` it measures and writes the page, starts no bot and posts nothing" |
| 2 Modules | Add the six modules of part 3 with phase 008 |
| 2 Rule shape | `FactoryRule` gains optional `prepare(context, item)`, called after the claim and before the hand-over. It returns input files, an `Ending`, or "give the claim back until `<time>`". `onResult` may return a promise. An `Ending` may set the item back to `queued` |
| 2 Rule order | "fix, review, **parity**, ticket, upkeep" |
| 3 State | Add `evidence/<item>/<check>/` (design, pictures, values, page) and the private refs `refs/factory/parity/<item>/<check>/<round>` |
| 4 Profile | Add `design: {tokenSecret, fileKeys, preview, stories}`, with `stories` optional and `{port}` allowed in both commands. Without `design` the rule is off. Add `trackers[].parity: {tag, state}`, `limits.parityRounds: 3` and `limits.parityEntries: 20`. `rule` may be `parity` |
| 5 Item id | Add `parity-<task id>` and `parity-<entry slug>` |
| 5 Work item | Add `parity: {check, entries, designVersions, branch, startCommit, rounds, best, seenAway, notBefore}` |
| 5 Pull request item | "For every `open` job with the result `published`" gains "except a parity job". The parity item holds its own pull request |
| 5 Where an ending is told | "A `parity-` item with a task gets attachments and one comment and never a state. Without a task, `tracker` is `written` at once." |
| 5 Bot job | `kind` may be `parity`. `baseCommit` is the start commit |
| 5 Publish job | Add `baseBranch` (default the profile's `base`) and `sourceCommit`. With `sourceCommit` the publisher reads no work folder. It requires a ref under `refs/factory/parity/` whose only parent is `baseCommit`, runs the guard again and pushes that commit. A `baseBranch` whose remote head is not `baseCommit` ends as `head-moved` |
| 5 Ending words | Add the column below |
| 6 Request key | `<item id>:<work commit>:<attempt>` for parity |
| 8 Secrets | Add Figma, a read-only personal token with `file_content:read` and `file_metadata:read`, named by `design.tokenSecret`. It lasts 90 days at most [notes], so `check` warns 14 days before |
| 8 New paragraph | "Code from a bot or a branch runs outside the runtime's sandbox only through `capture.ts`, under its deny rules and after its self-test." |
| 9 Bots | Add `factory-parity`, rule `parity`, `cli-codex`, `workspace-write`, `worktree`, stops none |
| 10 | No change to D11. The pushed branch still follows the template. Record the operator's yes to a pull request into a person's branch |

`P/006-fixer-and-review-rotation/spec.md:109` says "the factory only repairs what it opened". It stays true for the fixer. The parity rule becomes the named exception.

**Parity column of the ending table**

| What happened | Item, word | Handover |
|---|---|---|
| Nothing differs, all paired | `done`, `aligned` | Design and before |
| Nothing measured differs, gaps in the check | `done`, `incomplete` | Design and before, gaps first |
| Another round is due | `queued`, `round` | None yet |
| Published, nothing left and all paired | `review`, `published` | Full |
| Published, differences or gaps left | `review`, `partial` | Full |
| No round was kept | `failed`, `gave-up` | Full, not published |
| Run failed, bad result word, `blocked` or `red-base` | Best earlier round if any, else `failed` with that word | Full if a round exists, else design and before |
| Publish refused, or the branch moved | `failed`, the job result | Full, not published |
| `branch-missing`, `branch-unclear`, `no-design-link`, `unmapped`, `design-missing`, `dependencies-changed` | `waiting`, that word | Text with the next step |
| `fork-head`, `branch-instructions`, `preview-failed` at the start commit, `capture-invalid` | `failed`, that word | Text and log tail |
| Preview breaks after a fix | Round not kept | Best earlier round |
| Figma rate limit or outage | `queued`, `design-unavailable` | None |
| Pull request merged or closed | As for a ticket | None |

---

## 5. Phase and dependencies

This is phase 008, as decided in Q017 [read `P/decision-record.md`]. It depends on:
- **003:** publisher, guard, records.
- **004:** feeder, ClickUp adapter, clone preparation.
- **006:** `workCommit` and tree release. 006 itself needs 005.

It does not need 007. If 007 lands first, the new profile fields pass through its approval.

**Build order**
1. `--check-only` with the page. It is useful alone, supplies the calibration numbers and needs only 003 and 004.
2. The ClickUp trigger and handover, still without a bot.
3. The bot and the loop.

---

## 6. Live measurements needed first

The first three can stop or reshape the design.

| # | Question | Cheap way |
|---|---|---|
| 1 | Does the real project build and serve fixture data under the strict profile? | Run its build and preview once by hand under the measured `sandbox-exec` profile. No bot, no Figma |
| 2 | Can the confined process read the keychain? | Store one random test value, read it outside (must work) and inside (must fail), then delete it |
| 3 | Which Figma plan and seat own the files? A View seat may get only 20 calls a month [notes] | Ask the operator, then make one nodes call and read the rate limit headers |
| 4 | How many false alarms, and how much pairs without `parts`? | `--check-only` on five screens a designer calls right and five with known faults. Set the tolerances from that |
| 5 | Is a capture steady? | Capture one commit twice and compare the values |
| 6 | Do ClickUp attachments show well, and can earlier uploads be listed after a restart? | Upload one PNG and one HTML to the probe list, open both and read the task back |
| 7 | Does CI run on a pull request into a branch that is not the base? | Open one by hand in the scratch repository, or read the workflow's branch filter |
| 8 | Can sandboxed Codex open a PNG from `job/input/`, and does it fix from values? | One paid run with three planted faults, after the operator's yes |

---

## 7. Decisions for the operator

1. **How should a fix arrive when the branch belongs to a person?**
   - A) A separate pull request into that branch
   - B) A push onto that branch
   - C) A report only
   - **Recommended: A.** The person sees the fix alone and merges it, and nothing is pushed over their work.
2. **What does "checking live" mean?**
   - A) The running code of the branch, on this Mac
   - B) Also a deployed preview or the public site
   - **Recommended: A first.** Only there can the bot show an "after" before anyone merges.
3. **Where should the pictures live?**
   - A) On the ClickUp task, with a text table in the pull request
   - B) Also inside the pull request, which needs a separate evidence branch and a wider push permission
   - **Recommended: A.** A command without a task then gives a local page only.
4. **Which repository and Figma file go first?**
   - A) One that already has Storybook or fixture preview routes
   - B) The most important product, adding preview routes as its first task
   - **Recommended: A.** Without a preview that needs no login, this bot cannot measure anything.

---

## 8. What the first version leaves out

- Pictures inside the pull request, and overlays
- Pages behind a login, deployed sites, native apps and motion
- Widths without a frame, except overflow at the frame's own width
- A full accessibility review
- Counting guessed containers, and judging icons, photos or gradients
- Figma variable names, which need Enterprise [notes], and Code Connect import. The project's `lint` stays the check on hard-coded values
- Branches that change dependencies or files a coding CLI loads, and forks
- Review and repair runs on a parity pull request
- Editing Figma, moving the task's status or removing its tag
- Hosts other than macOS, because the confinement uses `sandbox-exec`