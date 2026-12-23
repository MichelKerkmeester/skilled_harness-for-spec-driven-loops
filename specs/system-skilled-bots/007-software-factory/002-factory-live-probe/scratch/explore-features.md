# Plan explorer: reusable code

A native explorer agent's report from 2026-12-22, copied as returned and not yet verified line by line.

## Context Package: Software factory feeder and publisher, reuse candidates

Path key: `B/` = `/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/`, `L/` = `B/runtime/lib/`, `S/` = `/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/`. "exp" = exported, "int" = not exported.

### Memory Context
- Read `research.md` sections 5, 7, 8 and 9 (and the rest of the file). Nothing from it is repeated here. No other continuity or memory lookup was run (codebase-first).

### Codebase Findings

**1. ClickUp and API clients**
- `L/event-poll-clickup.ts`, all exp:
  - `:30` `CLICKUP_API_BASE`
  - `:127` `pollCursorFile(stateRoot, identity, teamId): string`
  - `:268` `fetchStatusEntries({token, teamId, since, fetch, sleep, now}): Promise<{entries, cursor}>`
  - `:358` `pollClickUp(options): Promise<Result<ClickUpPollPass>>`
  - `:464` `startPollSchedule(options): PollSchedule`
- Same file, int: `:215` `getJson(url, token, fetch, sleep, now, extraHeaders)` (GET only, 429 retry, 10 s timeout), `:189` `rateLimitResetWait(header, now)`, `:141`/`:171` cursor read and write.
- `L/event-intake.ts:779` exp `pollIntake(options)` reads the vault token (default `clickup-api`, `:547`). `:698` exp `reconcileStatusEntries(context, entries)`.
- `L/event-adapters.ts`, exp: `EVENT_ADAPTERS` `:87`, `verifySignature(adapter, rawBody, headers, secret)` `:180`.
- Queue entry: `L/request-record.ts:241` `buildRequest(input)`, `L/request-queue.ts:211` `enqueueRequest(stateRoot, request)`, `:251` `queueContext(checkoutRoot, env)`, all exp.
- Pacing and redaction: `L/channel.ts:561` `createChatPacer(descriptor, clock)`, `:929` `redactToken(text, token)`, exp.

**2. GitHub**
- `L/github-app.ts`, exp:
  - `:264` `signAppJwt(appId, key, now): string`
  - `:280` `mintInstallationToken({github, privateKey, repository, fetchImpl?, now?})`
  - `:342` `readRunToken(stateRoot, identity, runId)`
  - `:444` `ensureRunToken(input)`
  - `:526` `withRunToken<T>(input, work)`
- Permissions: `:123` `TOKEN_PERMISSIONS = {contents:'write', pull_requests:'write'}`, `:129` implicit `metadata:'read'`. `scopeProblem` `:232` (int) rejects anything beyond that.
- App block: `L/repo-config.ts:100-108` `GithubConfig {appId, installationId, keySecret, apiBase}`.
- `L/pull-request.ts`:
  - `:488` int `callApi(github, token, 'GET'|'POST', path, body?)`
  - `:518` int `pullOf(value): {number,url}|null`
  - `:526` int `apiFailure(answer)`
  - `:547` exp `deliverPullRequest(input)`
- Its only endpoints are `/pulls` list and create (`:607`, `:615`).
- No issues or comment call turned up in non-test `.ts/.cjs/.mjs` (grep for `/issues`, `/comments`). Separate `gh api` calls exist in `S/commands/doctor/scripts/ci-toggle.cjs:111` (grep only).

**3. Git plumbing** (`L/pull-request.ts`)
- exp: `:172` `transportEnv(env, stateRoot, identity)`, `:192` `transportArgs(runId, botsCli?)`, `:210` `gitPins(allowFileTransport=false)` (`core.hooksPath=/dev/null` at `:212`), `:237` `pushArgs(runId, url, branch, allowFileTransport?, botsCli?)`.
- exp: `:258` `protectedBranches(workDir, base, env)`, `:300` `configBaseline(workDir, env)`, `:441` `checkoutConfigProblem(workDir, identity, env, baseline?)`, `:474` `commitSubject(workDir, commit, env)`.
- int: `:177` `gitEnv`, `:247` `git(cwd, args, env, timeout, pinned)`.
- Credential helper verb: `S/bin/bots.cjs:4065` `gitCredentialVerb(parsed)` (grep only).
- Temporary index: `S/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts:741` int `diffAgainstHeldBytes` (`GIT_INDEX_FILE`, `update-index --cacheinfo`).
- `commit-tree`: no code use found, only a playbook step (`S/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-update-test-environment.md:23`).

**4. Secret scanning and path rules**
- `L/dispatch.ts`: `:505` `findSecretLiteral(text, known)`, `:487` `collectAllKnownSecrets(env, checkoutRoot, stateRoot, identity)`, `:443` `collectKnownSecrets`, all exp. `:116` `SECRET_PREFIXES` is int.
- `L/secret-matcher.ts`, exp: `createSecretMatcher` `:60`, `encodedSecretForms` `:279`.
- `L/runner.ts:1142` `redactText` and `:1178` `redactFile`, int.
- `S/skills/sk-code/sk-code-quality/scripts/lib/gate-check-plan.cjs:29` `SECRET_RULES` (exp `:190`): private key, AWS, GitHub, Slack.
- `S/skills/system-deep-loop/runtime/lib/deep-loop/secret-redaction.cjs:224` `redactSecrets(text)` (exp).
- `S/hooks/cli-dispatch/lib/dispatch-audit.mjs:1033` `SECRET_PATTERNS`, `:1069` `scrubSecrets(text)` (no `export` keyword).
- Diff checks: `S/scripts/git-hooks/pre-commit:235` skips gitlinks (`160000`). `lib/mass-deletion-guard.sh:56` counts staged deletions (grep only).
- No secret pattern list found in `sk-git/scripts`.

**5. Secret storage** (`L/secrets.ts`)
- Backends are the OS keychain (`security` or `secret-tool`, service `skilled-bots`, `:66`, `:746`, `:786`) or a `0600` file `<name>.value` (`:628`).
- exp: `:872` `setSecret(input)`, `:938` `listSecrets`, `:1005` `resolveSecret(stateRoot, identity, name, options)`, `:1037` `knownSecretValues`, `:1069` `knownOwnerSecretValues`.
- Modes: `L/state-root.ts:49` `0700`, `:52` `0600`. `writeStateFile(path, data)` at `:432`.
- Readers: any process of that OS user. `S/bin/bots.cjs:668-676` states a bot child runs as the operator's user and the marker is not authentication.
- A definition's `secrets` value is injected into the child env (`L/runner.ts:2364-2368`).
- Run tokens: `git-tokens/<runId>.json`; a group or world readable file is refused (`L/github-app.ts:355`).

**6. Config parsing** (`L/repo-config.ts`)
- exp: `:24` `Result<T>`, `:380` `parseRepoConfig(raw)`, `:519` `readRepoConfig(checkoutRoot)`.
- Closed keys: `TOP_LEVEL_KEYS` `:191`, `GITHUB_KEYS` `:220` (int).
- Refusals: `unknown-key` with a dotted detail, `<key>-invalid`, `config-invalid`, `config-unreadable`. A missing file gives defaults (`:526`).
- int helpers: `invalid` `:250`, `readPositiveIntegerBlock` `:254`, `isApiBase` `:272`, `readGithubBlock` `:352`.

**7. Recipes and setup**
- Format: `recipe.json` with exactly `name, version, summary, parameters, defaults, samples, commands`, plus `bot.txt` with `{{token}}` and an origin line on line 2 (`B/scripts/recipe-instantiate.cjs:45`, `:190-192`).
- Options (`:14-16`): `<recipe> <checkout> [--samples] [--param k=v]... [--recipes-dir p]`, or `--check`.
- exp (`:466`): `loadRecipe(dir, name)`, `fillRecipe(recipe, values)`, `checkRecipes(options)`. Value charset `:55`.
- Queue recipes: `B/assets/recipes/ci-queue-worker/bot.txt:4` (`shared`, `local-only`, `cli-codex`; `recipe.json:26` shows the enqueue command) and `artifact-hand-off/bot.txt:4`.
- `L/first-run-setup.ts`, exp: `readConfigObject` `:303`, `proposeConfig(options)` `:420`, `firstRunSteps` `:1312`, `setupFirstRun` `:1352`, `checkFirstRun` `:1380`, `planFirstRun` `:1409`, `removeFirstRun` `:1549`.

### Pattern Analysis
- Network calls take an injectable fetch (`event-poll-clickup.ts:64`, `github-app.ts:77`). `callApi` uses global `fetch` (`pull-request.ts:490`).
- Failures return `{ok:false, reason, detail}` (`repo-config.ts:24-26`).

### Nested Dispatch Status
- No delegation or mutation requested or performed.

### Gaps & Unknowns
- Not found: a ClickUp client for task reads, comments or status writes; GitHub issue or comment calls; a `commit-tree` implementation; a diff scanner for protected paths, deleted tests or symlinks. These are search results, not proof of absence.
- Not read: the body of `gitCredentialVerb`, `secret-matcher.ts` internals, `injection-scan.ts`, the sandbox export path.
- "int" and "exp" for grep-only items rest on the declaration line.

### Recommendation
- **Verdict**: proceed.
- **Rationale**: all seven lookups have cited results or a stated miss.
- **Suggested next**: the planner decides which int helpers (`callApi`, `pullOf`, `getJson`) to export or copy.
