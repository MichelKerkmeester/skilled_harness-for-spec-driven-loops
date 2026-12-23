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

- A bot can edit every file of a checkout, so no setting is read from a working file. The origin remote names the repository, and the profile comes from the user's state folder or from the HEAD commit of the factory clone in it.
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

The table lists the modules of the profile, the guard and the publisher. The other files here belong to later parts of the factory.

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
| `publish <job-id>` | Runs the publish job `jobs/<job-id>.json` to its end. It is safe to repeat after a kill. A finished job answers with its stored result and calls nothing |

Both take `--json`, and `--repo` is the current folder when it is left out. `publish` refuses with `inside-bot-run` when `SKILLED_BOT_RUN_ID` is set or `AI_SESSION_CHILD` is `1`. A success goes to stdout and a refusal to stderr as `<reason>: <detail>`. With `--json` both are one document on stdout.

| Exit | Meaning |
|---|---|
| 0 | Success. For `publish`: `published`, `commented` or `nothing-to-publish` |
| 1 | Something failed and may go well later. A job stays open, with `result` null |
| 2 | Wrong arguments |
| 4 | A refusal |

| Exit | Words of `publish` | The job |
|---|---|---|
| 1 | `job-missing`, `job-unreadable`, `baseline-missing`, `tree-build-timeout`, `naming-failed`, `push-failed`, `github-auth`, `github-permission-missing`, `github-unavailable`, `secret-store-unreadable` | Stays open. Run `publish` again after the cause is gone |
| 4 | `inside-bot-run`, `locked`, `secret-in-file` and every profile refusal | Not read, so nothing is stored |
| 4 | `head-moved`, `not-approved` | Ends with this word as its result |
| 4 | `refused:<reason>`, where the reason is a guard word of section 9 or one of `job-invalid`, `item-missing`, `item-invalid`, `launch-unlocked`, `branch`, `pull-request-closed`, `pull-request-foreign`, `git-head`, `git-pointer`, `git-config`, `git-filter`, `tree-build-failed` | Ends with this as its result |

`check` refuses with `repository-unknown`, `state-path-unsafe`, `profile-missing`, `profile-unreadable`, `profile-mode-unsafe`, `profile-conflict`, `unknown-key`, `field-missing`, `field-invalid`, `repository-mismatch`, `secret-in-file` or `git-pointer`, all with exit 4, and with `baseline-missing` or `secret-store-unreadable`, both with exit 1.

---

## 4. FIRST-TIME SETUP

The state folder is `<state home>/system-skilled-bots/factory/<owner>/<name>/`, lower case. The state home is `XDG_STATE_HOME`, else `~/.local/state`. It is called `F` below.

1. Run `check`. With no profile it exits 4 with `profile-missing` and prints the full path.
2. Make the folder and keep it private.

```bash
F="${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots/factory/example-owner/example-repo"
mkdir -p "$F" && chmod 700 "$F"
```

3. Save the example profile below as `$F/profile.json`, edit it and run `chmod 600 "$F/profile.json"`. It must be a plain file and no link, and neither the file nor `F` may be writable by your group or by other users. No program writes this file, because its commands run as code.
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

### A committed profile

The same settings can be committed to the repository as `bots/factory.json`. The factory reads it from the HEAD commit of `F/clone`, never from the working files. It must not hold `clone`, and once it exists it is the profile that counts. A `profile.json` that is still there must say the same in every value but `clone`, else the answer is `profile-conflict` with the first field that differs.

| Field | Default | Meaning |
|---|---|---|
| `version` | required | `1` |
| `repository` | required | `host`, `owner` and `name`. The host is `github.com` and the name must match the origin remote |
| `base` | required | The branch pull requests target |
| `clone` | `F/clone` | Absolute path of the factory clone. It must not be `F` or a folder above it |
| `branchTemplate` | `factory/{item}-{attempt}` | Must hold `{item}` and one of `{attempt}` and `{number}` |
| `commands` | `test` required | `setup`, `test`, `lint` and `build` |
| `trackers` | required | Each has `kind` (`clickup` or `github`), `scope`, `triggerState`, `states` (`working`, `waiting`, `review`, `failed`, `done` and `queued`, which defaults to `triggerState`), `allowedAuthors` and `tokenSecret`. A `github` tracker may leave out `tokenSecret`. A `clickup` tracker may add `parity` (`tag`, `state`) |
| `specTrack` | `specs/factory/001-tickets` | A folder under `specs/` where a bot may write packets |
| `protectedPaths` | `[]` | Added to the built-in protected list and never replacing it |
| `allowedPaths` | required | What a bot may change outside `specTrack`. Not empty |
| `limits` | see below | `openPullRequests` 3, `fixAttempts` 2, `runsPerDay` 6, `questionDays` 7, `runSeconds` 3600, `maxDiffLines` 1500, `maxDiffFiles` 40. With `design` also `parityRounds` 3, `parityEntries` 20 |
| `pollSeconds` | `120` | Seconds between cycles |
| `bots` | required | Bot id to `rule` (`ticket`, `review`, `upkeep`, `fix`, `parity` or `standards`), `stops` (`plan`, `protected-path`) and `chores`. Only `upkeep` may have more than one bot. A `standards` bot has no `stops` or `chores` and may set `ruleChanges`, which needs `allowedPaths` to cover `.skilled/skills/sk-code/` |
| `design` | none | `tokenSecret`, `fileKeys`, `preview` and `stories`, for a design check |
| `identity` | required | `appId`, `installationId` and `keySecret`, the vault name of the App key |

A path entry is a folder ending in `/`, a file name for any depth or a path from the root. There are no wildcards.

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

The job's `mode` is `open` (new branch and pull request), `update` (one commit onto an existing pull request) or `comment`. For `open` and `update`, `publish` takes the lock, checks the clone against its baseline and the approval, builds the tree, runs the guard, commits under `refs/factory/jobs/<job-id>`, pushes that one commit, writes the pull request or comment and records the result in the job. Each step is written before it starts and first looks whether it is already done. The push never uses force, and a remote head that moved ends the job as `head-moved`. A `comment` job makes no commit and no push. It checks the head of the pull request and posts the text.

`publish` also refuses a branch outside the template or equal to the base, `main`, `master` or the remote default (`branch`), a closed pull request (`pull-request-closed`), an `update` of a pull request whose head is in another repository (`pull-request-foreign`) and a run that opted out of the locked start or whose run record cannot be read (`launch-unlocked`). Only a job with `runId` null, which a person makes by hand, needs no run record.

A bot with the stop `plan` publishes a change only after a person approved the job's question. The answer's first word has to be `approve`, in lower case, and an answer from a standing grant or with the scope `deny` does not count. Otherwise the job ends as `not-approved`. A `comment` job asks for no approval.

---

## 9. GUARD

The first rule that hits gives the word, in this order.

| Word | Refuses |
|---|---|
| `diff-size` | More changed files than `maxDiffFiles` or more added and removed lines than `maxDiffLines` |
| `file-size` | A file over 1 MiB |
| `submodule` | A submodule or nested repository |
| `symlink` | A link that is absolute, leaves the tree or can lead into `.git` |
| `secret-file` | `.env*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, `id_ed25519*`, `.npmrc`, `.netrc`, without regard to case |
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
- Files that git ignores are not part of the commit, and nothing says that they were left out.
- A config entry that was already there when the clone baseline was taken is not refused. A hook that such an entry names can still run, and a filter it names runs while the tree is built, before `git-filter` refuses the path.
- If someone resets the branch to an older commit while a push runs, the push still goes through and brings the removed commits back.
- Closing words such as `Fixes #7` in a title stay live. The pull request takes the title as written, apart from mentions, CI skip words, control characters and anything past 200 characters, and a squash merge can carry it into a commit message, where GitHub acts on such words.
- An answer that GitHub repeats on every try, such as a 422 when the pull request is opened, reads as `github-unavailable`. The job stays open until a person acts.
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
