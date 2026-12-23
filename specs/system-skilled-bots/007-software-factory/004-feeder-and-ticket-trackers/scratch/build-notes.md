# Build notes: phase 004

Written on 2026-12-22 on top of start commit `8d2317fcf784d98151b1e7e75560030eab787b5f`. Phase 003 is built and not committed.

## Router results (T001)

`sk-code`, surface SKILLED, language TypeScript (`ROUTER.md`, language map):

- `sk-code-skilled/references/typescript/style-guide/` (2 parts)
- `sk-code-skilled/references/typescript/quality-standards/` (3 parts)
- `sk-code-skilled/references/typescript/quick-reference/` (2 parts, not opened by the setup)
- For `factory.cjs` and the stubs: `sk-code-skilled/references/javascript/style-guide.md`, `quick-reference.md` and `quality-standards/` (2 parts)
- Restraint: `shared/references/universal/prevent-overengineering.md`

`sk-doc`, for the two READMEs:

- `ROUTER.md`, intent `README_CREATION`: `sk-create-readme/references/README.md` and `sk-create-readme/assets/readme-template.md`
- `sk-create-readme/SKILL.md` names `assets/readme-code-template.md` for a source-code folder. `runtime/factory/README.md` and `runtime/tests/README.md` are folder READMEs of code, so that template applies

## Modules of phase 003 (T002)

All six exist. Exports:

| Module | Exports |
|--------|---------|
| `profile.ts` | `TRACKER_KINDS`, `TICKET_STATES`, `BOT_RULES`, `BOT_STOPS`, `TrackerProfile`, `BotProfile`, `FactoryProfile`, `LoadedProfile`, `parseProfile`, `loadProfile`, `refuseFileSecrets`, `checkProfile`, `profileLines` |
| `factory-state.ts` | `FactoryPaths`, `FactoryLock`, `factoryPaths`, `itemFile`, `jobFile`, `readFactoryJson`, `acquireFactoryLock` |
| `records.ts` | `RESULT_WORDS`, `ResultWord`, `ResultLine`, `ItemState`, `PublishMode`, `PublishStep`, `PublishResult`, `LastEnding`, `WorkItem`, `BotJob`, `PublishJob`, `parseWorkItem`, `parseBotJob`, `parsePublishJob`, `parseResultLine`, `planDigest` |
| `github-client.ts` | `TokenPurpose`, `GithubFailure`, `GithubClientInput`, `PullRequest`, `NewPullRequest`, `GithubClient`, `createGithubClient` |
| `outgoing-text.ts` | `PacketText`, `commentMarker`, `buildCommitMessage`, `buildPullRequestText`, `buildComment` |
| `publisher.ts` | `PublishPoint`, `PublishVault`, `PublishInput`, `PublishSuccess`, `publishJob` |

Against `plan-check.md`: no name differs. What it says is missing is still missing (no `merged`, no `DELETE`, no issue reads, no `withReadToken`, no ticket comment). Beyond it:

- `BOT_RULES` holds `ticket`, `review`, `upkeep` and `fix` only
- `drainQueue` exists twice. The feeder needs the one of `lib/request-drain.ts`, not of `lib/channel-queue.ts`
- `factory/` now also holds files of later phases, such as `rules/review.ts` and `rules/standards.ts`

## Findings (T003)

From `../002-factory-live-probe/probe-results.md`:

- Web search (P04, section 7): it works in a Codex run without any flag. The launcher value `disabled` changes nothing. Whether `-c web_search="disabled"` removes the tool was not tried there
- Connectors, Codex (P08): `computer-use`, `figma` and `node_repl` are off. Only the three resource tools of Codex are listed
- Connectors, Claude (section 7): a review run had 119 MCP tools, 118 from the claude.ai account, some able to publish or delete. That `--strict-mcp-config` closes them comes from help text and documentation
- Ignored folders (section 7): a sandboxed bot can write `runtime/dist` and `node_modules` of the clone. No diff shows it and the host runs code from them. A planning run also changed one ignored file
- Vault (P10): a bot read the file backend. It could not read the keychain with the network off. With the network on an attribute read of the keychain succeeded
- Vault (section 7): the App key fits the keychain only as base64 of DER

Result of the paid runs on the locked starts:

- `../003-repo-profile-and-publisher/scratch/locked-launch.md` is missing. The rows `lock-review`, `lock-reach` and `lock-config` do not exist. The server part of `connector-configured` therefore gets built, which is the safe side

## Test baseline (T004)

UNKNOWN for the final state of phase 003. Not run, by order of the lead, who runs the whole suite once at the end. git shows uncommitted files under `runtime/` against the start commit: the changes of phase 003 and new files of this and later phases.

Earlier numbers of phase 003, for orientation only (`../003-repo-profile-and-publisher/scratch/baseline.txt`): 3,559 passed in `runtime/` at the start commit and 3,975 after the review of the locked start.

## `lastEnding` (T017)

`records.ts` has `LastEnding` with `word`, `reason`, `runId`, `at` and `tracker` and `parseWorkItem` checks all five. Nothing changed.
