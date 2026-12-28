---
title: "Fetched Commits"
description: "How bots cloud fetch brings commits back under refs/cloud/<job>, why fetched commits are untrusted until read, and how landing and pushing go through sk-git on the Mac."
trigger_phrases:
  - "fetch the job from the server"
  - "fetched commits"
  - "refs/cloud"
importance_tier: normal
contextType: reference
version: 1.0.0.0
---

# Fetched Commits

`bots cloud fetch <job>` brings a job's commits to the Mac under `refs/cloud/<job>`. The server has no GitHub login. Landing and pushing happen on the Mac through `sk-git`.

---

## 1. OVERVIEW

### Purpose

Give the cloud mode the review and landing path for fetched commits so no commit runs or lands on the Mac before it has been read.

### When to Use

- After a job reaches the finished state.
- When a request asks to fetch a job from the server.
- Before anything lands on a branch of the Mac checkout.

---

## 2. WHAT FETCH WRITES

- `fetch` stores the job's commits under the git ref `refs/cloud/<job>`.
- `fetch` changes no branch and no file of the Mac checkout.
- `fetch` checks the package before it writes a ref. A broken transfer writes no ref, and a second try works.
- A job with no commits makes `fetch` say that there is nothing to fetch, name uncommitted files on the server and exit 0.

---

## 3. UNTRUSTED UNTIL READ

Treat fetched commits as untrusted until they have been read.

1. Look at `refs/cloud/<job>` and at the job's record and summary.
2. Read every instruction file, hook and setting that `fetch` names as changed. Those files can run or change behavior on the Mac once the commits land.
3. Read the changed code and tests as well.
4. Report what the fetched ref holds and which instruction files, hooks and settings changed before anything lands.
5. Escalate to the operator when a changed instruction file, hook or setting is unexpected.

---

## 4. LANDING AND PUSHING

Landing and pushing go through `sk-git` on the Mac. Hand the reviewed ref `refs/cloud/<job>` to `sk-git`, which owns the branch, commit and push decisions.

The cloud mode never merges, lands or pushes fetched commits itself. The server has no GitHub login and never pushes. Fetch only brings commits in under `refs/cloud/<job>`.

---

## 5. REMOVING A JOB

`bots cloud remove <job>` deletes the job's copy on the server. Add `--yes` only after the operator has said yes to the named loss when the job still has work the Mac does not have yet. Without `--yes` the command refuses and the copy stays.
