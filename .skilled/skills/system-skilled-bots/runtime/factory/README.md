---
title: "Software factory: profile, guard and publisher"
description: "TypeScript modules that read a repository's factory profile, check what a bot changed, push one commit and open, update or comment on a pull request."
trigger_phrases:
  - "software factory code folder"
  - "factory profile setup"
  - "factory publisher guard"
version: 1.0.0.0
---

# Software factory: profile, guard and publisher

---

## 1. OVERVIEW

`factory/` holds the part of the software factory that needs no model. It reads the settings of one repository, checks the exact tree a bot produced, commits and pushes it and talks to GitHub as your GitHub App. The front door is `../../scripts/factory.cjs`, which parses the arguments and holds no rule of its own.

- A bot can edit every file of a checkout, so no setting is read from one. The origin remote names the repository and the profile lies in the user's state folder.
- The commit is built through a temporary index. No hook runs, and HEAD, the real index and the branches stay as they were.
- The tree that the guard checked is the tree of the commit that is pushed.

---

## 2. FILES

| File | Responsibility |
|---|---|
| `profile.ts` | The profile type, its closed-key parser, the way from a checkout to the profile and the refusal of secrets stored in a file |
| `factory-state.ts` | The paths of the state folder, record reads and the lock that lets one process work on a repository |
| `records.ts` | Types and parsers for the work item, the bot job, the publish job and the result line, plus the plan digest |
| `github-client.ts` | One App token per purpose, checked against the asked rights, and the calls for pull requests and comments |
| `diff-guard.ts` | The rules on the exact tree that will be pushed |
| `commit-build.ts` | The clone baseline, the temporary index, the tree, the commit, its private ref and the push |
| `outgoing-text.ts` | Commit, pull request and comment text, with a secret scan over each |
| `publisher.ts` | The order of the publish steps, the written intents and the restart after a kill |

The folder may import `../lib/`. Nothing in `../lib/` imports it.

---

## 3. COMMANDS

Run from the root of a Skilled checkout that is not the factory clone. `--repo` takes any checkout of the target repository, because the profile says where the clone is.

```bash
node .skilled/skills/system-skilled-bots/scripts/factory.cjs check --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs publish <job-id> --repo <checkout>
```

| Verb | Does |
|---|---|
| `check` | Reads the profile and prints the state folder and every value, or refuses by name |
| `publish <job-id>` | Runs the publish job `jobs/<job-id>.json` to its end. It is safe to repeat after a kill |

Both take `--json`. `publish` refuses with `inside-bot-run` when `SKILLED_BOT_RUN_ID` is set or `AI_SESSION_CHILD` is `1`.

| Exit | Meaning |
|---|---|
| 0 | Success. For `publish`: `published`, `commented` or `nothing-to-publish` |
| 1 | Something failed and the job has no result, such as `push-failed`, `github-auth`, `github-unavailable` or `baseline-missing` |
| 2 | Wrong arguments |
| 4 | A refusal, such as a profile problem, `refused:<rule>`, `head-moved`, `not-approved` or `locked` |

---

## 4. FIRST-TIME SETUP

The state folder is `<state home>/system-skilled-bots/factory/<owner>/<name>/`, lower case. The state home is `XDG_STATE_HOME`, else `~/.local/state`. It is called `F` below.

1. Run `check`. With no profile it exits 4 with `profile-missing` and prints the full path.
2. Make the folder and keep it private.

```bash
F="${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots/factory/example-owner/example-repo"
mkdir -p "$F" && chmod 700 "$F"
```

3. Save the example profile below as `$F/profile.json`, edit it and run `chmod 600 "$F/profile.json"`. No program writes this file, because its commands run as code.
4. Make the factory clone. Its committed `bots/config.json`, if it has one, must set no `stateRoot`, and no installed job may run on it.

```bash
git clone https://github.com/example-owner/example-repo.git "$F/clone"
```

5. Create the GitHub App of section 6 and store its key as section 7 says.
6. Run `check` again. It exits 0 and prints the values.

---

## 5. PROFILE

### Example profile

```json
{
  "version": 1,
  "repository": { "host": "github.com", "owner": "example-owner", "name": "example-repo" },
  "base": "main",
  "commands": { "setup": "npm ci", "test": "npm test" },
  "trackers": [
    {
      "kind": "github",
      "scope": "example-owner/example-repo",
      "triggerState": "factory",
      "states": {
        "working": "factory:working",
        "waiting": "factory:waiting",
        "review": "factory:review",
        "failed": "factory:failed",
        "done": "factory:done"
      },
      "allowedAuthors": ["example-owner"]
    }
  ],
  "allowedPaths": ["src/", "test/", "README.md"],
  "bots": {
    "factory-ticket": { "rule": "ticket", "stops": ["plan"] },
    "factory-review": { "rule": "review" }
  },
  "identity": { "appId": 123456, "installationId": 12345678, "keySecret": "github-app-key" }
}
```

A key that is not listed here is refused as `unknown-key` with its dotted name.

| Field | Default | Meaning |
|---|---|---|
| `version` | required | `1` |
| `repository` | required | `host`, `owner` and `name`. The host is `github.com` and the name must match the origin remote |
| `base` | required | The branch pull requests target |
| `clone` | `F/clone` | Absolute path of the factory clone |
| `branchTemplate` | `factory/{item}-{attempt}` | Must hold `{item}` and one of `{attempt}` and `{number}` |
| `commands` | `test` required | `setup`, `test`, `lint` and `build` |
| `trackers` | required | Each has `kind` (`clickup` or `github`), `scope`, `triggerState`, `states`, `allowedAuthors` and `tokenSecret`. A `github` tracker may leave out `tokenSecret` |
| `specTrack` | `specs/factory/001-tickets` | A folder under `specs/` where a bot may write packets |
| `protectedPaths` | `[]` | Added to the built-in protected list and never replacing it |
| `allowedPaths` | required | What a bot may change outside `specTrack`. Not empty |
| `limits` | see below | `openPullRequests` 3, `fixAttempts` 2, `runsPerDay` 6, `questionDays` 7, `runSeconds` 3600, `maxDiffLines` 1500, `maxDiffFiles` 40 |
| `pollSeconds` | `120` | Seconds between cycles |
| `bots` | required | Bot id to `rule` (`ticket`, `review`, `upkeep` or `fix`), `stops` (`plan`, `protected-path`) and `chores`. Only `upkeep` may have more than one bot |
| `identity` | required | `appId`, `installationId` and `keySecret`, the vault name of the App key |

A path entry is a folder ending in `/`, a file name for any depth or a path from the root. There are no wildcards. The profile file and `F` must not be writable by other users.

---

## 6. GITHUB APP PERMISSIONS

Create the App with no webhook and install it only on the repositories the factory serves.

| Repository permission | Level |
|---|---|
| Contents | Read and write |
| Pull requests | Read and write |
| Issues | Read and write |
| Checks | Read-only |
| Commit statuses | Read-only |
| Actions | Read-only |
| Metadata | Read-only, added by GitHub |

Each token is asked for one repository and one purpose: publish (contents and pull requests write), read, or issues (issues write). A grant that differs from the request is refused as `github-auth`.

---

## 7. STORING THE APP KEY

The key lives in the login keychain as base64 of its DER form, which fits the keychain where the PEM text does not. A row in the vault index that says the key lies in a file is refused as `secret-in-file`, because a sandboxed bot can read files.

```bash
openssl rsa -in app.private-key.pem -outform DER | base64 | tr -d '\n' \
  | SKILLED_BOTS_STATE_ROOT="$F/bots-state" node .skilled/bin/bots.cjs secret set github-app-key --store keychain --repo "$F/clone"
```

Check it without showing the value, then delete the `.pem` file.

```bash
SKILLED_BOTS_STATE_ROOT="$F/bots-state" node .skilled/bin/bots.cjs secret list --repo "$F/clone"
```

The list shows `github-app-key keychain` and two times. Tracker tokens are stored the same way, under the name in `tokenSecret`.

---

## 8. PUBLISH FLOW

The job's `mode` is `open` (new branch and pull request), `update` (one commit onto an existing pull request) or `comment`. `publish` takes the lock, checks the clone against its baseline and the approval, builds the tree, runs the guard, commits under `refs/factory/jobs/<job-id>`, pushes that one commit, writes the pull request or comment and records the result in the job. Each step is written before it starts and first looks whether it is already done. The push never uses force, and a remote head that moved ends the job as `head-moved`.

`publish` also refuses a branch outside the template or equal to the base, `main`, `master` or the remote default (`branch`), a closed pull request (`pull-request-closed`), a head in another repository (`pull-request-foreign`) and a run that opted out of the locked start (`launch-unlocked`).

---

## 9. GUARD

The first rule that hits gives the word, in this order.

| Word | Refuses |
|---|---|
| `diff-size` | More changed files than `maxDiffFiles` or more added and removed lines than `maxDiffLines` |
| `file-size` | A file over 1 MiB |
| `submodule` | A submodule or nested repository |
| `symlink` | A link that is absolute or leaves the tree |
| `secret-file` | `.env*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, `id_ed25519*`, `.npmrc`, `.netrc` |
| `protected-path` | The built-in list or `protectedPaths`, compared without case |
| `path-not-allowed` | A change outside `allowedPaths` and `specTrack` |
| `test-deleted` | A deleted file on a test path |
| `test-skipped` | An added skip marker on a test path |
| `secret` | A known stored value or a token shape in added lines or paths |
| `packet-unfinished` | The item's packet is not `Complete` or still holds a template value |

The built-in protected list covers `.github/`, `bots/`, the runtime folders (`.agents/`, `.claude/`, `.codex/`, `.opencode/`, `.pi/`, `.vibe/`), `opencode.json`, `.skilled/bin/`, `.skilled/hooks/`, `.skilled/scripts/git-hooks/`, `.githooks/`, `.husky/`, `.mcp.json` and at any depth `AGENTS.md`, `AGENTS.override.md`, `CLAUDE.md`, `CLAUDE.local.md`, `.gitattributes` and `.gitmodules`.

For a bot with the stop `protected-path`, a person can approve a protected path by naming it exactly in the approved question. A file under `.github/workflows/` can never be approved.

### Known limits

- The guard reads the tree and runs no code. CI on the pull request is the only test proof.
- Test paths and skip markers are fixed lists. A test weakened in another way passes.
- The secret scan finds stored values and known token shapes in added lines and paths. Other secrets pass.
- The packet rule reads the status row and looks for template values. It reads no review verdict.
- Refusing `publish` inside a bot run is not a security boundary.
- The keychain does not separate the programs of one user.
- After a hard kill, a push token file can stay under `F/bots-state` for up to an hour, where a sandboxed Codex run can read it. The next `publish` removes it.

---

## 10. VALIDATION

```bash
cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck && npx vitest run tests/factory-
```

Expected result: the type check prints nothing and every `factory-*` suite passes.

---

## 11. RELATED

- [Runtime overview](../README.md)
- [Runtime tests](../tests/README.md)
- [Scripts](../../scripts/README.md)
