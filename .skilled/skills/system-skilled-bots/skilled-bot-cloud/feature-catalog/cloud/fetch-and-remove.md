---
title: Fetch and remove
description: Fetches a job's commits under refs/cloud/<job> after a bundle check and removes a job copy only after naming work this Mac does not have.
trigger_phrases:
  - fetch and remove
  - bots cloud fetch
  - bots cloud remove
  - refs/cloud
version: 1.0.1.0
---

# Fetch and remove

## 1. OVERVIEW

Fetches a job's commits under refs/cloud/<job> after a bundle check and removes a job copy only after naming work this Mac does not have.

Fetch changes no branch and no file on this Mac. Remove names any loss first and deletes only after a typed yes or `--yes`. Fetched commits stay untrusted until a person reads them.

---

## 2. HOW IT WORKS

Fetch first reads job facts from the server. The facts hold the base commit and the tip commit and uncommitted files and other branches with commits outside the job head. When the tip matches the base or a commit is missing it prints `nothing to fetch for <job>.` and exits 0. Uncommitted files then print as `uncommitted files on the server: <paths>`. Each other branch prints `other branch <branch> in the server copy has commits that are not in this job.` With new commits the server packs base to head into one bundle. The bundle streams into a temp file on this Mac and the folder is deleted after the call. A bundle past the size limit exits 1 with `the package from <job> is <bytes> bytes and over the <limit> byte limit. Nothing was written.` The Mac runs a bundle verify and reads the bundle heads and requires the tip among them. It then unbundles into objects only and writes the one ref with an update-ref call. A failed check exits 1 with `the package from <job> did not check out. Nothing was written. Run bots cloud fetch <job> again.` and writes no ref so a second try can work. Success prints `fetched <job> to refs/cloud/<job> (<count> commits).` and `git diff --name-only <base>..refs/cloud/<job>` and `<n> changed files in all.`

Risky changed paths print one warning each. The line is `warning: <file> can act on this Mac. Read it before you land these commits.` Folder names match without case. Risky folders are `.claude` and `.codex` and `.opencode` and `.pi` and `.vibe` and `.githooks`. Risky folders also include `.github` and `hooks` and `.husky` and `.cursor` and `.vscode` and `.devcontainer`. Risky base names are `agents.md` and `claude.md` and `.mcp.json` and `package.json`. Risky base names also include `claude.local.md` and `agents.override.md` and `bot.md`. Any path under a risky folder counts as risky. Landing stays a separate human choice on this Mac through `sk-git`. The cloud mode never merges and never lands and never pushes fetched commits.

Remove reads facts from the server before it deletes. The facts hold every ref and stash and linked worktree and head and dirty file and ignored entry. Their canonical form hashes to one fingerprint with sha256. The Mac compares each ref tip and stash and worktree head with its local objects. Missing work prints on stderr under `removing <job> would lose work this Mac does not have:` as `lost <label>` lines. Labels name a branch or tag or ref at a short commit. Labels also name a detached commit and a stash and a linked worktree and an uncommitted file and an ignored file and an ignored folder with a file count. Past twenty items the last line is `lost and <n> more`. Files the copy setup made and files under a throwaway list the project tracks do not count as loss. With loss and without `--yes` it asks `Type yes to remove <job> anyway: ` only on a terminal. With no terminal or with an answer other than yes it exits 2 with `bots cloud: nothing was removed. Run bots cloud remove <job> --yes to remove it anyway.` and removes nothing. With a yes the server stops the session and proves it ended and recomputes the fingerprint. A changed job exits 2 with `bots cloud: the job changed on the server. Nothing was removed. Run bots cloud list and try again.` A matching fingerprint deletes the session entries and the job copy and its trust entry and its record and the bare refs for the job. Success prints `removed <job>.` and exits 0.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Library | The fetch check and ref write and the remove naming |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Script | Fetch facts and bundle pack and removal fingerprint and delete |
| `.skilled/bin/bots.cjs` | CLI | Parses `cloud fetch` and `cloud remove` and refuses them inside a bot run |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/fetched-commits.md` | Reference | The ref and the untrusted review and landing path |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Reference | The fetch and remove contract |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Vitest | Ref limits and cut packages and loss naming and fingerprint races |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/fetch-writes-only-its-ref.md` | Manual playbook | BOT-215 proves the ref limit and the empty fetch |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/remove-names-unfetched-work.md` | Manual playbook | BOT-216 proves naming first and the closed refusal |

---

## 4. SOURCE METADATA

- Group: Cloud
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `cloud/fetch-and-remove.md`

Related references:
- [cloud-agent-work.md](cloud-agent-work.md) - the full cloud surface in one entry
- [connection-setup.md](connection-setup.md) - the settings file and check before any fetch
- [claude-app-switch.md](claude-app-switch.md) - the reserved app job on the same verbs
- [../../references/fetched-commits.md](../../references/fetched-commits.md) - review and landing for fetched commits
