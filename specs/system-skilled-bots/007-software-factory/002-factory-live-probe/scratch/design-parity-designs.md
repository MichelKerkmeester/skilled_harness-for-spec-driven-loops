## Design numbers-first
# Design parity bot: numbers decide, the model fixes and explains

**Marks:** [R] = I read it. [N] = from the research notes, not checked by me. Everything unmarked is my proposal or inference. `C` = `/Users/michelkerkmeester/worktrees/public/792-software-factory/specs/system-skilled-bots/007-software-factory/shared-contract.md`. `P/` = that same folder. I ran no capture, bot or sandbox test.

## 1. The design in short

1. A trusted program freezes the Figma design, builds and opens the code, and measures both. It writes a table of `node | property | design | code | verdict`.
2. The bot gets that table and edits code in its sandbox. It never opens Figma, a browser or a port.
3. The program measures the result again and decides whether it is better.
4. The program builds the handover from its own pictures and numbers. The bot supplies only causes and explanations.

**Main choice: one bot run per fix round.** The bot does not ask for new captures while it runs. A mid-run exchange folder would be a new two-way channel out of the sandbox, and nobody has measured that it works. Separate rounds reuse `workCommit`, which starts a bot tree at a given commit [R `P/006-fixer-and-review-rotation/plan.md`, "The runtime change"]. The cost is more runs against `runsPerDay: 6` [R C:126].

The bot needs no image input. My grep found no image flag in the bots or deep-loop runtime code [R].

## 2. Triggers

| Trigger | Behaviour |
|---|---|
| `factory.cjs parity <task id, target id or Figma link> [--branch <name>] [--check-only]` | Writes a queued item for the next cycle. Warns if the heartbeat is stale. `--check-only` measures and reports without a bot run |
| ClickUp task with tag `design-parity` **and** status `ready for code review` | The feeder polls for both. The ClickUp list call filters on `tags[]` and `statuses[]` [R https://developer.clickup.com/reference/gettasks] |

- **Which code:** the one open pull request whose branch, title or body holds the task id.
  - None gives `branch-missing`, more than one gives `branch-ambiguous`. The program never guesses.
  - A task line `Parity branch: main` covers merged work.
- **Which targets:** Figma links in the task, looked up in the map. Without links, the targets whose `sources` the pull request changed. Otherwise `unmapped`.
- **Status stays put:** the bot comments and never moves the task, because that status belongs to human review.
- **No repeats:** the same task and head commit never run twice by themselves. A design change alone needs the command.
- **Who may trigger:** the existing `allowedAuthors` rule. ClickUp does not say who changed a status [R `P/004-feeder-and-ticket-trackers/spec.md:204`], so list access is part of the gate.
- **Prompt injection:** the program extracts only ids and links. No ticket text reaches this bot.

## 3. The map

One committed file, `design/parity.json`, maintained by people:

```json
{ "version": 1, "targets": [
  { "id": "checkout", "level": "page",
    "figma": { "file": "KEY", "node": "12:34" },
    "preview": "/checkout?fixture=design", "root": "main",
    "theme": "light", "sources": ["src/checkout/"],
    "parts": { "12:80": "[data-testid=total]" },
    "accept": [{ "node": "12:91", "property": "gap", "reason": "..." }] },
  { "id": "button", "level": "component",
    "figma": { "file": "KEY", "node": "40:2" },
    "preview": "/preview/button?size={Size}", "root": "button",
    "states": { "State=Hover": "hover" }, "sources": ["src/ui/button/"] } ] }
```

- **Page:** a route.
- **Screen:** a route in one state, such as an open dialog.
- **Component:** a story or preview route. One entry covers a whole Figma component set, because `{Size}` is filled from the variant's properties. A variant that cannot be rendered is listed as not checked.
- **Width** comes from the Figma frame and is never typed.

**Upkeep.** `--check-only` prints every unmatched node with a ready `parts` line to paste. `accept` records an intended deviation with its reason. The map is read at the person's head commit and never from the bot's tree. It is on the built-in protected list, so the bot cannot loosen it.

**Matching nodes to elements, in fixed order:**
1. A `parts` entry.
2. Exact visible text that occurs once on both sides.
3. A container is the lowest common ancestor of its matched children.
4. Anything else is `unmatched` and shown.

An instance of a mapped component is checked as one box on a page, and its inside is checked at component level.

## 4. Who captures what, and when

| Step | Actor | Output |
|---|---|---|
| 1. Freeze design | `design-figma.ts` | Node JSON and PNG at scale 1, for one file version |
| 2. Before | `capture.ts` at the person's head commit | PNG and measured values |
| 3. Fix round | `factory-parity` bot | Edits and an explanation |
| 4. Round commit | `commit-build.ts` and `diff-guard.ts` | Private ref, no push |
| 5. After | `capture.ts` at that exact commit | PNG, values and score |

- **Figma:** one nodes call and one images call per file. Both take several ids and a `version`, need `file_content:read` and can return null entries [R https://developers.figma.com/docs/rest-api/file-endpoints/]. A null entry ends as `design-unreadable`. The snapshot is reused for every round.
- **Browser:** `playwright-core` driving installed Google Chrome over a pipe, with an empty profile. The package exists only in another skill's `node_modules` today [R], so the bots runtime needs it as a new dependency.
- **Preview:** `commands.build`, then `commands.preview` on a given port, in an export without `.git`.
- **Valid capture:** required fonts loaded, two identical frames in a row, no failed asset, right width and theme. Animation is off and the clock is fixed. A bad capture is `capture-invalid` and never a design finding.

## 5. Comparison and tolerances

| Check | Tolerance |
|---|---|
| Font family, weight, size, line height | Exact |
| Letter spacing | 0.05 px |
| Solid colour, border, radius, shadow, opacity | Exact after both sides are normalised |
| Fixed size, padding, gap between matched boxes | 1 px |
| Text | Exact |
| Overflow or clipping at frame width | None allowed |

These are starting values, not evidence. Section 11 calibrates them.

- **Gaps, not absolute positions.** Otherwise one early error marks everything below it as wrong.
- **Hugging widths** are not checked. If text differs, that node's geometry is `not-comparable`.
- **Gradients, photos and icon shapes** go under "please look". A program cannot judge them from values.
- **Pixel difference never decides.** The existing method says the same: "Pixel difference alone never fails" [R `/Users/michelkerkmeester/worktrees/public/792-software-factory/.skilled/skills/sk-code/sk-code-frontend/references/figma-to-code.md`, pass 1].
- **Tokens:** the program lists the CSS custom properties that hold each expected value. An added literal is a finding when such a token exists. This avoids the variables API, which is Enterprise only [N].

**Verdict per target:**
- `aligned`: everything was matched and measured, and nothing differs.
- `differs`: at least one check fails.
- `incomplete`: nothing measured differs, but something was unmatched or unmeasured. It is never shown as aligned.

## 6. Fix loop and stop rule

The score has two parts: checks that passed before and now fail, then nodes that still fail or are unmatched. Lower wins, in that order. The before and after of other mapped targets that share changed `sources` count too.

1. If nothing fails before the first run, skip the bot and hand over.
2. Run a round from the best commit so far.
3. Measure. Keep the round only if its score is better.
4. Stop at the first of these:
   - nothing fails
   - a round is not better
   - three rounds are done
   - the bot ends `blocked` or `gave-up`
5. Publish the best commit, even if differences remain. If no round was better, publish no code.

The bot also runs the project's tests. After the loop, CI and the existing review rule apply as for any factory pull request.

**Where the fix goes:** a separate factory pull request that targets the person's branch. The factory never pushes to that branch. This keeps the spirit of "the factory only repairs what it opened" [R `P/006-fixer-and-review-rotation/spec.md`, Out of Scope].

## 7. Handover

The program writes a self-contained `report.html` and one PNG per target. For each target:

1. **Design, before and after**, side by side at one scale, with the commit under each picture. An overlay uses the browser's own difference blend, so no image library is needed.
2. **Findings:** `property | design | before | after | verdict`, with the bot's cause.
3. **What changed:** files, and which finding each change answers.
4. **What is left and why.**
5. **Not checked:** unmatched nodes, missing variants, accepted deviations and "please look" items.

The bot returns JSON keyed by finding id. The program drops unknown ids and prints its own numbers beside every claim.

**Delivery:**
- **ClickUp:** a comment plus attached PNGs and report. ClickUp documents `POST /v2/task/{task_id}/attachment` as multipart [R https://developer.clickup.com/reference/createtaskattachment].
- **Pull request:** the text table and a link to the task.
- **Command without a task:** the local report path, printed and named in the pull request.
- **Pictures inside GitHub** are left out. They would need an evidence branch, outside today's push permission [R C:279].

Every ending that has a capture sends this handover, including no change and gave up. With no code change, "after" says "unchanged". If the pull request head moves later, the pictures still name the commit they show, and `--check-only` makes new ones.

## 8. Contract changes

| Place | Change |
|---|---|
| Modules | `design-figma.ts`, `capture.ts`, `parity-compare.ts`, `parity-report.ts`, `rules/parity.ts` |
| Rule order | fix, review, **parity**, ticket, upkeep |
| Profile | `design: {tokenSecret, map}`, `commands.preview`, `trackers[].parity: {tag, state}`, `limits.parityRounds: 3`, `limits.parityTargets: 12`. Without `design`, the rule is off |
| Item ids | `parity-clickup-<task id>` and `parity-<target>-<date>` |
| State | `F/parity/<item>/`: `record.json` (head, design version, rounds, best), design, captures, report |
| Publish job | Optional `baseBranch`, evidence file list, step `evidence` after `linked` |
| Tracker | `postAttachment`. The file name holds the job id, so a restart finds an earlier upload first |
| Secrets | One read-only Figma token in the factory vault. Notes say it lasts 90 days at most [N], so `check` warns before it expires |
| Bot | `factory-parity`: `cli-codex`, `workspace-write`, `worktree`, stop `protected-path` |

The bot's result words stay as they are.

**Endings:**

| What happened | Item | Word |
|---|---|---|
| All aligned, code published | `review` | `aligned` |
| Better, differences remain | `review` | `differs-left` |
| Measured parts fine, gaps in the check | `review` | `incomplete` |
| Already aligned | `done` | `no-change` |
| No round was better | `failed` | `gave-up` |
| Missing branch or map entry | `waiting` | `branch-missing`, `branch-ambiguous`, `unmapped` |
| Figma refused or rate limited | `queued`, retried after the given wait | `design-unavailable` |
| Null node or bad capture, twice | `failed` | `design-unreadable`, `capture-invalid` |
| Preview does not start | `failed` | `preview-failed` |
| Dependencies differ from the prepared clone | `waiting` | `dependencies-changed` |
| Person pushed during the work | `failed` | `head-moved` |

A kill during measuring is harmless, because measuring only reads and can repeat.

## 9. Security

**The largest new risk is that the "after" capture runs bot-written code outside the Codex sandbox.** Phase 006 avoided that kind of check for this reason [R `P/006-fixer-and-review-rotation/plan.md`, "Every surface of the gap"]. The existing `seatbelt.ts` profile only denies file writes and allows the rest [R], so it is not enough.

- **Build and preview** run under a stricter profile:
  - writes only to the capture folder
  - no reads of the home folder except the listed dependencies
  - no keychain, and an emptied environment
  - network only to the one assigned port. All of localhost would be too wide, because other local tools listen there.
- **Chrome** keeps its own sandbox, and every request outside that port is refused.
- **Order:** the guard runs before the build, so a refused tree never executes.
- **Data:** previews use fixtures and no login, so pictures hold no personal data.
- **Untrusted text:** Figma layer names and text reach the bot as data in an input file.
- **Fail closed:** if the confinement self-test fails, `check` refuses with `capture-not-confined`.

## 10. Tests and first-version limits

**Tests**
- **Comparer:** stored Figma JSON against stored DOM values, with one seeded fault per property and a clean pair with no findings.
- **Matching:** duplicate text, hidden copies, missing nodes and variants.
- **Loop:** better, equal, worse and regressing rounds, each checking which commit wins.
- **Restart:** a kill around every step, giving one pull request, one comment and one set of attachments.
- **Confinement:** a hostile preview tries the vault, the network, another local port and a write outside its folder.
- **Report:** escaped Figma text and no external links.

**Left out:** signed-in pages, widths without a frame, motion, native apps, forks, Code Connect import, pictures in GitHub, changed dependencies, editing Figma, and full accessibility review.

## 11. Measure live before building

1. **Confinement:** can the target app build and preview under the strict profile while all hostile attempts fail? If not, stop here.
2. **Chrome:** does it run over a pipe with outside requests refused, including WebSockets?
3. **Noise:** on one screen a person calls correct, how many false findings appear? Then seed 20 known faults and count the hits. Set tolerances from this.
4. **Matching:** what share of nodes on three real screens matches without `parts`? If it is low, map upkeep costs too much.
5. **Figma:** which plan and seat owns the files? Notes say a View seat may get only 20 calls a month [N].
6. **ClickUp:** do PNG and HTML attachments open well for a reviewer?
7. **Fixing:** does the bot fix the seeded faults from numbers alone within three rounds?
8. **CI:** does it run on a pull request that targets a person's branch?

**Build order:** phases 003, 004 and 006 first. Then ship `--check-only` with the full report, and add the fix loop after items 1 to 4 pass.

## 12. Decisions for the operator

1. **Fix delivery:** may fixes arrive as a separate pull request onto the person's branch? I recommend yes.
2. **Picture location:** are pictures on the ClickUp task enough at first? I recommend yes. GitHub pictures need a wider push permission.
3. **Run budget:** one parity job can use three of the six daily runs. Keep six, or raise it?
4. **Target app:** which one goes first, and does it have fixture-based preview routes or Storybook? Without either, adding them is the first task.

## Design handover-first
# Design parity bot: end-to-end design, worked back from the handover

**Labels:** [read] = seen in the named file or URL. [measured] = I ran it on this Mac on 2026-12-22 in a scratch folder, since removed. No bot ran. Everything unlabelled is inferred or a proposal.
`P` = `/Users/michelkerkmeester/worktrees/public/792-software-factory/specs/system-skilled-bots/007-software-factory`. `C` = `P/shared-contract.md`.

## 0. The design in short

- A trusted program fetches the design, takes every picture and measures every value. The bot only edits code and explains itself. The program then photographs the result and builds the handover.
- **The loop is up to three ordinary bot runs with a program check between them.** There is no live channel into the sandbox.
- **The mapping is one committed file.** Each entry is a pasted Figma link plus the place it lives in code.
- **The handover goes on the ClickUp task as attached pictures.** GitHub documents no API for attaching images to a pull request (research note, not rechecked). ClickUp has a task attachment endpoint [read: https://developer.clickup.com/reference/createtaskattachment.md].
- One new bot, one new rule file, three new program modules, no new image library.

## 1. What the person sees

One ClickUp comment, one picture per screen or component state, and one self-contained HTML page with the same content at full size.

```
Design parity: Checkout                          3 fixed · 1 left · 2 not checked
Design v. 2026-12-21 · code before a1b2c3d · code after e4f5a6b · PR #41 into feature/checkout

[ DESIGN ]            [ BEFORE ]            [ AFTER ]        same width, same scale
1  numbered boxes mark each finding on all three pictures

#  Where           Property     Design   Before   After   Result
1  Pay button      padding      16       12       16      fixed: Button.css, wrong token
2  Title           font weight  600      700      600     fixed: heading used a raw value
3  Summary card    radius       8        12       12      left: card is shared by 6 screens
Not checked: hover on "Pay button" (no such state in the map); text "Total" (appears 3 times)
Look at this yourself: the bot thinks the lock icon differs from the design (not measurable)
Also changed by this fix: Cart (before and after shown below)
```

**Rules that keep it honest**
- "After" is always a picture of the exact commit offered in the pull request, taken by the program.
- The numbers and the word `fixed` come from the program's second measurement, never from the bot. The bot supplies only cause, change and reason left.
- "Not checked" is always printed, even when it is empty. An unmatched item never reads as a pass.
- Every ending with captures gets the same page: nothing to change, partly fixed, given up or publish refused. When no fix was published, the third column is titled "After (not published)" or "No change made".
- A run that fails before capture sends a text comment naming what is missing.

**Where it lands**

| Start | Handover |
|---|---|
| ClickUp task | Pictures and HTML attached to the task, one comment, and a text table in the pull request that links to the task |
| Command with a task | The same |
| Command without a task | HTML under `F/evidence/<item>/`, its path printed, and a text table in the pull request |

Images inside the pull request need a separate evidence branch or a user token. Both widen approved rights (`C:279`), so version one has neither.

## 2. The mapping, from the designer's side

The file is `bots/design-map.json`. `bots/` is already on the publisher's protected list [read: `P/003-repo-profile-and-publisher/plan.md`], so the bot cannot change its own yardstick.

```json
{
  "version": 1,
  "entries": {
    "Checkout": {
      "design": "https://www.figma.com/design/KEY/App?node-id=12-340",
      "at": "app:/checkout",
      "theme": "light"
    },
    "Button": {
      "design": "https://www.figma.com/design/KEY/Library?node-id=5-20",
      "root": "button",
      "states": {
        "State=Default, Size=M": { "at": "stories:button--primary" },
        "State=Hover, Size=M": { "at": "stories:button--primary", "force": "hover" }
      },
      "parts": { "Icon": "[data-part=icon]" },
      "accepted": [
        { "part": "Icon", "property": "width", "why": "Icon set is 20 px", "by": "Ann", "on": "2026-12-22" }
      ]
    }
  }
}
```

**Levels**
- **Page or screen:** a link to a frame, with `at` naming a route. Width comes from the frame. Phone and desktop are two entries, because they are two frames.
- **Component:** a link to a component or component set, with `at` naming a story or preview route. Each Figma variant is a line in `states`. A variant with no line is listed as "not checked".

**Upkeep**
- **Pasted links only.** Nobody copies node ids or converts `12-340` to `12:340`.
- **The developer who builds a screen adds its entry in the same branch.** The file is read from the branch under test, so a new screen needs no earlier merge. A designer changes a link or adds an `accepted` line on the GitHub website.
- **An unmapped Figma link** in the task ends as `unmapped`. The comment holds a ready line to paste, with the frame name filled in and `at` left blank. The program never guesses a route.
- **A deleted or moved frame** is reported by entry name as `design-missing`.
- **Text needs no mapping.** A Figma text layer pairs with the page element holding the same text when that text occurs once on both sides. `parts` is only for non-text elements someone cares about.
- **`factory.cjs parity <name> --dry-run`** fetches, captures and measures without a bot or a post. It is how a person tests an entry.

Code Connect files can seed the map later. They name components, not routes or states, so they cannot replace it.

## 3. The two triggers

**Command:** `factory.cjs parity <map name | figma link | clickup task id> [--branch <name>] [--dry-run]`
- It writes a queued item and the next cycle runs it. It refuses `inside-bot-run` like the other verbs.
- `--dry-run` runs directly under the factory lock.

**ClickUp:** a task starts the bot when it has the tag `design-parity` and the status `ready for code review`. The task list call filters by status [read: `P/004-feeder-and-ticket-trackers/plan.md:192`] and by tag [read: https://developer.clickup.com/reference/gettasks.md].
- The program takes only Figma links from the task. No ticket prose reaches the bot.
- **At the end it removes the tag** ([endpoint, read](https://developer.clickup.com/reference/removetagfromtask.md)) and leaves the status alone, because that column belongs to the team's own review. Adding the tag again asks for a new check, so pushes do not cause repeat runs.
- ClickUp names nobody for a status change [read: `004/plan.md:193`]. The gate is an allowed creator plus access to the list.

**Which code it checks**
1. The open pull request in this repository whose branch or title holds the task id.
2. Two matches end as `branch-unclear`.
3. No match uses the base branch, and the handover says so.

**Where the fix goes:** a new factory pull request that targets the person's branch. Nothing is pushed to a person's branch, and merging the fix updates their own pull request. This changes a rule. Phase 006 says "the factory only repairs what it opened" [read: `P/006-fixer-and-review-rotation/spec.md:109`]. The operator must approve it.

## 4. Who captures what, and when

| Step | Who | Output |
|---|---|---|
| 1. Design | `design-figma.ts`, trusted, Figma token | Node JSON and PNG per entry, saved as files and cached by file version |
| 2. Before | `capture.ts`, confined | PNG and measured values of the start commit |
| 3. Compare | `parity.ts` | List of differences with fixed ids |
| 4. Fix | `factory-parity` bot, sandboxed | Code edits and notes per difference id |
| 5. After | `capture.ts`, confined | The same capture of the bot's result |
| 6. Repeat 3 to 5 | Program decides | At most three bot runs |
| 7. Handover | `parity.ts` | HTML, one PNG sheet per entry, table text |

If step 3 finds nothing, no bot runs and the handover says "aligned as measured".

**Rendering**
- Profile commands start the previews: `previews.app` and, if the project has one, `previews.stories`. Each gets a port and must serve fixture data with no login and no secret.
- The program drives installed Chrome over its debugging pipe. This avoids a new dependency and `bdg`'s shared port 9222.
- Same width as the frame, scale 1, reduced motion, set theme, fixed clock. Hover and focus use the forced-state method already documented in `sk-code-frontend/references/figma-to-code.md` [read].
- The three-column sheet is an HTML page photographed by the same Chrome.

**Side effects:** the program also captures every other map entry before and after, up to `maxScreens`. Any entry that changed appears under "Also changed by this fix". This needs no Figma call. Entries that differ between two "before" captures are marked unstable and left out of that claim.

**Confinement was the largest risk, and it looks solvable.** "After" runs code the bot wrote, outside the Codex sandbox. Measured with `sandbox-exec`:
- Node served a page on 127.0.0.1 and headless Chrome photographed it, exit 0. An external TCP connection, a DNS lookup and a listing of the home folder were all refused.
- **A trap:** the obvious rule `(allow network* (local ip "localhost:*"))` left the internet open. Bind, inbound and outbound must be separate rules, and DNS needs its own deny.
- Chrome needed `--no-sandbox` inside the profile and permission for Unix sockets, so the outer profile is the only wall.
- Not measured: whether the keychain is reachable, and whether a real build works when `/Users` is readable only at the exported tree and its dependencies.

The existing helper cannot be reused as it is, because its profile starts with `(allow default)` and denies only writes [read: `runtime/lib/seatbelt.ts`].

Inside the Codex sandbox, headless Chrome exited 134 with no picture [measured]. The bot cannot look at its own work, so the program must.

## 5. Comparison and tolerances

Measured values decide. Pictures are for people. This matches the existing rule "Pixel difference alone never fails" [read: `figma-to-code.md`].

| Property | Starting tolerance |
|---|---|
| Text content, font family, weight, size | exact |
| Line height | 0.5 px |
| Letter spacing | 0.1 px |
| Colour, border, radius, shadow | equal after normalising, 1 step per colour channel |
| Padding, gap, box size, position in parent | 1 px |
| Width of a box sized by its text | reported, never fails |
| Horizontal overflow, or a mapped part missing | fails |

- These numbers are proposals. They are constants in the program, not profile fields, until a real run shows a need.
- Boxes are compared by visible distance, not by nesting.
- Capture fails as `capture-invalid` when a required font did not load, the page logs an error, or the picture never settles. A bad picture is never compared.
- A value matching the design but written as a literal where a token exists is reported if the project's `lint` covers it. Variable names over REST need Figma Enterprise (research note, not rechecked).
- The bot may report things it sees, such as a wrong icon. They go under "Look at this yourself" and never count as fixed.

## 6. The fix loop and its stop rule

1. The bot gets the difference list, the design JSON, and the design and before pictures.
2. It edits shared tokens or components at the cause, runs `test` and `lint`, and ends with one JSON block: `{id, cause, change}` or `{id, leftBecause}`, plus `seen` notes.
3. The program checks the tree with the publisher's guard, keeps it as a private commit, captures and compares.
4. **It starts another run only if** differences remain that the bot did not explain, the last run removed at least one, no aligned value broke, and fewer than `parityRounds` (3) runs were used.
5. It publishes the best round: fewest differences, with nothing broken that was aligned before. If no round beats "before", it publishes nothing.

**Why not live capture during one run:** that needs a two-way folder the bot can write, polling on both sides and a new crash path. Separate runs reuse `workCommit`, the private refs and the recovery table. The price is up to three of the six daily runs. If real tasks often need three rounds, reconsider.

When design and code disagree in a way that looks intended, the bot leaves the difference and says why. A person fixes the design or adds an `accepted` line. The bot never edits Figma.

## 7. Contract changes

**Modules**
- `rules/parity.ts`
- `design-figma.ts`
- `capture.ts`, including confinement
- `parity.ts`: map parser, compare and handover page

**Rule order:** fix, review, parity, ticket, upkeep.

**Bot:** `factory-parity`, rule `parity`, `cli-codex`, `workspace-write`, `worktree`, stop `protected-path`.

**Profile fields**

| Field | Meaning |
|---|---|
| `design` | `{tokenSecret, fileKeys}`. A link to a file not listed is refused |
| `previews` | `{app, stories}`, commands |
| `trackers[].parity` | `{tag, state}` |
| `limits.parityRounds` | 3 |
| `limits.maxScreens` | 20 |

**Records**
- Item id `parity-<task id or map-name slug>`, state words unchanged. Command items have no tracker, so `tracker` is `written` at once.
- Request key `<item id>:<start commit>:<attempt>`.
- Item gains `parity: {entries, designVersions, startCommit, rounds: [{runId, commit, left}]}`.
- `F/evidence/<item>-<attempt>/` holds pictures, values, HTML and a file list with digests.
- The publish job gains `baseBranch`. For parity the clone check accepts the last round's commit as HEAD while the parent stays `startCommit`, so all rounds become one commit.
- The tracker interface gains `attachFile` and `removeTag`. Attached names carry the item, attempt and digest, so a restart finds them.
- A parity pull request's `pr-` item is skipped by the review and fix rules in version one. Otherwise a later change would make the handover pictures untrue.

**Endings**

| What happened | Item | Handover |
|---|---|---|
| No difference | `done`, `aligned` | Design and before |
| All fixed, published | `review`, `published` | Full |
| Some fixed, published | `review`, `partial` | Full, with what is left and why |
| Nothing improved | `failed`, `gave-up` | Full, unpublished |
| Guard refused, or the person's branch moved | `failed`, that word | Full, unpublished |
| `unmapped`, `design-missing`, `branch-unclear` | `waiting`, that word | Text naming the line to add |
| Preview fails at the start commit | `failed`, `preview-failed` | Log tail |
| Preview breaks after the fix | Counts as a bad round | The best earlier round |
| `capture-invalid` | `failed`, that word | Which entry and why |
| Figma rate limit or outage | stays `queued` until `Retry-After` | None |

A ClickUp upload failure stays `pending` and is retried. The tag is removed last.

## 8. Security

- **Figma token:** read-only scopes `file_content:read` and `file_metadata:read`, held in the vault and used only by `design-figma.ts`. The bot gets files and never a connector.
- **Untrusted text:** layer names and design text are data. They sit in input files, are escaped in HTML and never form a command, path or selector.
- **Map and routes:** strict schema, paths on the local preview only, no external address.
- **Capture:** no vault, home folder or network, and an empty environment. It writes only to its own folder. Any preview process left over is killed.
- **Evidence goes only to the task that asked.** Pictures can show data that a text secret scan cannot catch, so previews must use fixture data. A person confirms this when approving the profile.
- Nothing merges without a person.

## 9. Tests

- Map parser: link forms, unknown keys, unlisted file keys, external addresses.
- Compare: recorded Figma JSON against a fixture page with one seeded defect per table row, plus an aligned page that must give none.
- Handover: a bot that claims "fixed" while the measurement disagrees must show "left". Unmatched items are always listed.
- Capture, on macOS only: the page renders, while external TCP, DNS, home and vault reads fail. The broad localhost rule above is a regression case.
- Loop: stops at three, on no progress and on a broken value, and picks the best round.
- Restart: a kill at every step gives one pull request, one comment and one set of attachments.
- Fake Figma and fake ClickUp for rate limits, null images and failed uploads.

## 10. Left out of version one

- Images inside the pull request
- Pages behind a login
- Checks of a deployed site: "live" here means the running code of the branch
- Widths with no frame, except the overflow check at the frame's own width
- Motion, Figma variables by name, Code Connect import, automatic matching of non-text layers
- Editing Figma, native mobile apps, and review or repair runs on the parity pull request

## 11. Measure live before building

In this order. The first three can end or reshape the design.

1. **The real project under confinement:** does its preview build and serve with fixture data, no network, and only its own files readable? Can that process reach the keychain?
2. **Figma access:** which plan and seat own the files? View and Collab seats get up to 20 of these calls a month, Dev and Full seats 10 to 20 a minute [read: https://developers.figma.com/docs/rest-api/rate-limits/]. One check needs about two such calls per file.
3. **False alarms:** run the dry run on five screens a designer calls aligned and five with known defects. This sets the tolerances and shows whether text pairing covers enough.
4. **Pictures in a bot run:** can sandboxed `cli-codex` open a PNG input? `view_image` is listed as stable and on [measured: `codex features list`], but no run used it. If it cannot, the bot works from values alone and the "Look at this yourself" list disappears.
5. **Steady captures:** does the same commit give the same picture twice? In my trial two captures of one trivial page under different profiles differed in file size. I did not compare their pixels.
6. **ClickUp:** do attached PNGs preview well, does the HTML open, and what is the size limit?
7. **CI:** do the project's checks run on a pull request that targets a non-base branch?

**Build order:** phases 003, 004 and 006 first. Then the dry run, which is useful alone and answers items 1 to 3. Then the handover page, and the bot last.

## 12. Decisions for the operator

1. May the factory open a pull request into a person's branch? Recommended: yes, and never push to that branch.
2. Is the handover on the ClickUp task, with text only in the pull request, enough? Recommended: yes for version one.
3. Does "live" mean the running branch or also the deployed site? This design assumes the branch.
4. Which repository and Figma file go first, and does that repository have stories or a preview with fixture data?