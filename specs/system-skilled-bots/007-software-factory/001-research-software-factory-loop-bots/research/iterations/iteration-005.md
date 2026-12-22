# Iteration 5: The repository profile

## Focus
What one profile must hold for the four bots, where it lives, how it is read, filled and validated. Tracker protocol, gates, budgets as stop rules and input trust belong to other iterations.

## Actions Taken
- Read repo-config.ts, definition.ts, approval.ts, dispatch and runner read paths, the create workflow, the sk-code quality config detector and schema.
- Read the per-repository setup files and loaders of Symphony, Archon, Fabro, Machinist and Cyrus. Nothing was run or fetched.

## Findings
1. Symphony keeps repository setup in WORKFLOW.md (YAML front matter for tracker, states, hooks, limits, sandbox, then a prompt body). It reads the file, splits the front matter and refuses a non-map; validation requires tracker.kind and hands the tracker block to the adapter. [SOURCE: specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md:1-35] [SOURCE: specs/system-skilled-bots/context/repositories/symphony-main/elixir/lib/symphony_elixir/workflow.ex:53-75] [SOURCE: specs/system-skilled-bots/context/repositories/symphony-main/elixir/lib/symphony_elixir/config.ex:118-125]
2. Archon keeps .archon/config.yaml (worktree.baseBranch, copyFiles, docs path, model aliases). A missing file loads as {}; unreadable, invalid YAML, a non-mapping or a schema-refused value throws; some findings are only logged as warnings (which ones: UNKNOWN, validateConfigMapping not opened). [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/.archon/config.yaml:1-20] [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/packages/core/src/config/config-loader.ts:261-281]
3. Fabro keeps .fabro/project.toml with a required-format _version plus run and environment tables; the parser refuses an unknown top-level key with a rename hint. [SOURCE: specs/system-skilled-bots/context/repositories/fabro-main/.fabro/project.toml:1-6] [SOURCE: specs/system-skilled-bots/context/repositories/fabro-main/lib/foundation/fabro-config/src/parse.rs:95-112]
4. Machinist decodes its YAML strictly (unknown key named with its line). Its one per-repository override, .machinist/merge-policy.md, is read from origin/HEAD and not from the PR branch, so a pull request cannot weaken its own policy. [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/internal/config/config.go:515-535] [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/docs/configuration.md:159-162]
5. Cyrus keeps repository setup host side (~/.cyrus/config.json: repositoryPath, baseBranch, teamKeys, routingLabels) with a zod schema; the CLI load() shown only JSON.parses, logs a failure and continues with an empty repository list. The bots reader refuses instead and that should be kept. [SOURCE: specs/system-skilled-bots/context/repositories/cyrus-main/packages/core/src/config-schemas.ts:357-372] [SOURCE: specs/system-skilled-bots/context/repositories/cyrus-main/apps/cli/src/services/ConfigService.ts:18-45]
6. Skilled already has a strict per-repository policy file, bots/config.json: one reader, missing file yields defaults, malformed or unknown key is a named refusal. It holds runtime policy (executors, isolation, identity, seatbelt, egress, sandbox, GitHub App) and no test, build, tracker, base or spec keys. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:1-9] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:380-386] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:519-536]
7. Definition keys that overlap a profile: runtime (model), budget, deliver and base, precheck and postcheck, spec_folder and spec_validate, sandbox, isolation, secrets, apps, egress, skills. An unknown key is refused, so a BOT.md cannot carry a profile or gate key today. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:275-312] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:630-636] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:855-870]
8. Doctor overlap: /doctor:bots runs bot-check.cjs, which reads bots/config.json through the same reader. /doctor:sk-code quality shows, checks and creates repository/quality.json (schemaVersion 1), a file of lint-type checks that lives in the sk-code packet. [SOURCE: .skilled/commands/doctor/bots.md:10] [SOURCE: .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:281] [SOURCE: .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-schema.cjs:375]
9. No bots code substitutes a repository value into a definition at run time: the prompt is composed from AGENTS.md text and the body text. A bot can use a repository value only by the model opening a file in its worktree (prompt behaviour). Placeholders such as {{queue_name}} are replaced once, by /bots:create, from recipe.json defaults or the request. Basis: the cited composition lines plus rg for body/{{ replacement in runtime/lib, which found none. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:864-867] [SOURCE: .skilled/commands/bots/assets/bots-create-auto.yaml:42-44]
10. The existing detector suggests only typecheck, lint and format:check package scripts, ruff and mypy, cargo check and clippy, go vet, actionlint and make lint. A test-running or file-rewriting script is never suggested, so test, setup and build commands must be asked. [SOURCE: .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-discovery.cjs:42-43] [SOURCE: .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-discovery.cjs:225-300]
11. The remote default branch (refs/remotes/origin/HEAD) is already read by the push guard and the repository identity comes from env or origin, so base branch and the GitHub project can be proposed from the checkout and confirmed. A worktree is still cut from the checkout HEAD, not from base. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:259-264] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:148-164] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:506]
12. Approval pins the definition, bots/config.json, AGENTS.md and skill references by digest, so a profile block inside bots/config.json is pinned with no approval change; a separate profile file would be unpinned until added (inference from the digest fields). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:43-60] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:137-138] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:282]
13. Gap: approval digests bots/config.json in the checkout, but dispatch reads it from the run's cwd, which the runner sets to the work folder; no repoConfig is passed in that call. In a worktree run that is the committed HEAD copy, which can differ from the approved uncommitted copy (inference, not run). A factory block must be read once from the checkout and passed down. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:137-138] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2812] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1127]
14. postcheck is the one existing code consumer for a test command: it runs in the work folder after a completed run and a non-zero exit fails the run. Filling it at create time from the profile test command needs no new runtime key. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3169-3172] [SOURCE: .skilled/commands/bots/assets/bots-create-auto.yaml:44]
15. Protected paths are not a repository or definition setting today; the seatbelt builder accepts a protectedPaths input and emits write denies, but it applies only where the wrapper runs (macOS, seatbelt required). Callers of that input were not traced. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts:44] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts:147-158]

## Recommendation (inference)
Put a `factory` block in bots/config.json: no new file, the reader already refuses typos, approval already pins it. BOT.md keeps what differs per bot (trigger, model, budget, gates, delivery, posture). The profile keeps facts about the repository. A bot reads it two ways: code consumes it from the checkout copy, and /bots:create copies values into BOT.md; the body may also tell the bot to read the block, which is prompt behaviour only. First use: detect, ask the rest, write once, then /doctor:bots validates.

```json
{
  "seatbelt": "required",
  "factory": {
    "version": 1,
    "base": "main",
    "commands": {
      "setup": "npm ci",
      "test": "npm test",
      "lint": "npm run lint",
      "build": "npm run build"
    },
    "tracker": {
      "kind": "github",
      "project": "owner/name",
      "readyLabel": "bot-ready",
      "statuses": { "working": "In Progress", "review": "In Review", "blocked": "Blocked" }
    },
    "specTrack": "specs/app",
    "protectedPaths": [".skilled/**", "bots/**", ".github/workflows/**"]
  }
}
```

The `version` and `base` keys are new; `base` duplicates BOT.md `base`, so the doctor must report a mismatch.

Bots: T ticket to pull request, C CI and bug fixer, R review and fix rotation, U upkeep. "Code" is the proposed consumer; only rows marked "today" work without new code.

| Field | Type | Default | Required | Read by | Code or prompt | How filled |
|---|---|---|---|---|---|---|
| version | integer, 1 | none | yes | reader | code (new) | written by init |
| base | branch name | proposed from origin/HEAD | yes | T C R U | copied to BOT.md `base` at create (code reads that today); worktree start point is new code | detected, confirmed |
| commands.setup | string | absent: no setup step | no | T C R U | prompt; a runtime setup step is new code | asked |
| commands.test | string | none | yes for T C | T C R U | code: BOT.md `postcheck` filled at create (today); also prompt | asked |
| commands.lint | string | absent: sk-code quality gate only | no | T C R U | prompt | detected (package script, make) or asked |
| commands.build | string | absent: skipped | no | T C U | prompt | asked |
| tracker.kind | "github" or "clickup" | github when origin is GitHub | yes for T | T C R | code (tracker adapter, new), else prompt | proposed, confirmed |
| tracker.project | string: owner/name or ClickUp list id | origin identity for github | yes for T | T C R | code (new) | detected for github, asked for clickup |
| tracker.readyLabel | string | "bot-ready" | no | T | code (intake filter, new) | asked |
| tracker.statuses.working, .review, .blocked | strings | absent: comment only, no status change | no | T C R | code (new) or prompt | asked |
| specTrack | checkout-relative path under specs/ | none | yes for T | T | prompt; creating one packet per ticket is another iteration | asked (existing folders offered) |
| protectedPaths | glob list; entries only add to a built-in floor | the three shown | no | T C R U | code: diff check before delivery (new) | defaults, operator adds |

Left out on purpose: model and reasoningEffort, budget, timeouts, trigger and schedule, delivery targets and escalation, gate stops (all BOT.md, which approval pins per bot and the operator wants per bot); quality checks, excludes and hygiene rules (repository/quality.json); executors, identity, isolation, seatbelt, egress, sandbox, GitHub App, worktreeSharedPaths (the rest of bots/config.json); format and typecheck commands (quality gate); env variables, copy-files and services; branch naming, PR draft flag and reviewers; CI provider and check names; rework state and priority mapping; per-bot overrides.

Never from the profile: secret values or tokens, sandbox mode, isolation, `secrets`, `apps`, egress hosts, seatbelt off, executor kind or binary, budget or spend ceilings, gate removal, auto-merge or push targets, anything that loosens protectedPaths, and prompt text or skill lists. A profile value taken from ticket text, a comment or a PR branch is never accepted.

## Must be added in code
- Add `factory` to TOP_LEVEL_KEYS in repo-config.ts with a strict block reader (unknown key refused, base matches BRANCH_NAME_PATTERN, specTrack relative, protectedPaths list).
- Read the profile once from the approved checkout copy and pass it to dispatch and the runner, never from the worktree copy.
- Profile init step: propose base, identity and lint-type commands with the sk-code detector, ask test, setup, build, tracker and spec track; write once after approval.
- /bots:create: take recipe parameter values (base, test command) from the profile; today its value check refuses characters outside a small set, so a command with &&, quotes or a colon is rejected.
- /doctor:bots: report missing required fields per installed factory bot, binary presence for each command without running it, and drift between profile base/test and BOT.md base/postcheck.
- Code consumers for protectedPaths, tracker and worktree base; a setup step if prompt setup is not enough.

## Ruled Out
- Profile inside repository/quality.json: it lives in the sk-code packet and holds quality checks. [SOURCE: .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-schema.cjs:375]
- Profile keys in BOT.md frontmatter: unknown keys are refused and four copies would drift. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:630-636]
- A separate bots/profile file: needs a second reader and a new approval digest (inference).

## Dead Ends
None definitive.

## Edge Cases
- Ambiguous input: "gates" is listed among profile contents, but the operator decision makes gates per bot; kept in BOT.md.
- Contradictory evidence: none.
- Missing dependencies: none. UNKNOWN: whether postcheck runs through a shell and how long it may take; whether anything stops a bot run from editing bots/config.json inside its worktree; Archon warning rules.
- Partial success: none.

## Sources Consulted
- .skilled/commands/bots/assets/bots-create-auto.yaml:42-44
- .skilled/commands/bots/assets/bots-create-auto.yaml:44
- .skilled/commands/doctor/bots.md:10
- .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-discovery.cjs:225-300
- .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-discovery.cjs:42-43
- .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-schema.cjs:375
- .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:137-138
- .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:282
- .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:43-60
- .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:275-312
- .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:630-636
- .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:855-870
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1127
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:864-867
- .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:506
- .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:259-264
- .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:1-9
- .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:148-164
- .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:380-386
- .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:519-536
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2812
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3169-3172
- .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts:147-158
- .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts:44
- .skilled/skills/system-skilled-bots/scripts/bot-check.cjs:281
- specs/system-skilled-bots/context/repositories/Archon-main/.archon/config.yaml:1-20
- specs/system-skilled-bots/context/repositories/Archon-main/packages/core/src/config/config-loader.ts:261-281
- specs/system-skilled-bots/context/repositories/cyrus-main/apps/cli/src/services/ConfigService.ts:18-45
- specs/system-skilled-bots/context/repositories/cyrus-main/packages/core/src/config-schemas.ts:357-372
- specs/system-skilled-bots/context/repositories/fabro-main/.fabro/project.toml:1-6
- specs/system-skilled-bots/context/repositories/fabro-main/lib/foundation/fabro-config/src/parse.rs:95-112
- specs/system-skilled-bots/context/repositories/machinist-main/docs/configuration.md:159-162
- specs/system-skilled-bots/context/repositories/machinist-main/internal/config/config.go:515-535
- specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md:1-35
- specs/system-skilled-bots/context/repositories/symphony-main/elixir/lib/symphony_elixir/config.ex:118-125
- specs/system-skilled-bots/context/repositories/symphony-main/elixir/lib/symphony_elixir/workflow.ex:53-75

## Questions Answered
- What should one repo profile hold (test commands, base branch, spec track, tracker, gates, model and budget), where should it live and how should a bot read it, compared with how the reference projects do repo setup? (design answer; the listed code does not exist yet)

## Questions Remaining
Tracker protocol, gates, untrusted input, reviewer independence, stuck limits, factory extension: other iterations. Unanswered here: the three UNKNOWN items above.

## Assessment
- New information ratio: 0.82
- Questions addressed: repo profile
- Questions answered: repo profile

## Reflection
- What worked and why: reading the approval digest beside the config reader settled where the file should live and exposed the checkout against worktree read gap.
- What did not work and why: grepping the earlier delta for QUESTION ids with a fixed key order returned nothing.
- What I would do differently: trace postcheck execution and the protectedPaths callers.

## Recommended Next Focus
Build slice for the profile: verify the checkout against worktree config read, the postcheck shell and time bound, and whether a run can edit bots/config.json.
