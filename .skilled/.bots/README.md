---
title: "Bots Cloud Files: Setup and Throwaway List of This Repository"
description: "The setup script and the list of throwaway files that bots cloud uses for a job copy of this repository."
trigger_phrases:
  - "bots cloud setup file"
  - "cloud-throwaway list"
  - "job copy setup script"
version: 1.0.0.0
---

# Bots Cloud Files: Setup and Throwaway List of This Repository

---

## 1. OVERVIEW

`.skilled/.bots/` holds the two files that `bots cloud` reads when a job works on this repository. A job copy on the server holds only what git tracks. These files give it the tools a checkout on the Mac has and keep its removal quiet about files that hooks write again.

Current state:

- `bots cloud start` runs `cloud-setup.sh` in each new job copy, before the session begins and for 10 minutes at most.
- `bots cloud remove` reads `cloud-throwaway` from the commit the job started at.
- Both files count only when git tracks them. Commit a change before the job that needs it.
- The bots of this repository can stand here too, one folder with a `BOT.md` each. The user guide says when this place counts.

---

## 2. FILES

| File | Responsibility |
|---|---|
| `cloud-setup.sh` | Installs the packages, git hooks, plugins and extensions of this repository in a job copy |
| `cloud-throwaway` | Lists the ignored files a removal need not name, in the form of a `.gitignore` |

`cloud-setup.sh` runs five parts in this order:

1. bun, the Claude plugin and the trust of the folder in Codex and Pi
2. The git hooks
3. The packages
4. The Pi extensions
5. The Code Mode server

A part that fails is named and the other parts still run. The script then exits with 1. A failed setup does not stop the job.

---

## 3. BOUNDARIES

| Boundary | Rule |
|---|---|
| Ownership | Only what a job copy of this repository needs. The code that reads these files is in `system-skilled-bots` |
| Order of lookup | `.bots-cloud-setup.sh` and `.bots-cloud-throwaway` in the root of a repository win over the files here |
| Throwaway list | Never list a folder that can hold work. `remove` does not warn about what stands in it |
| Shared home | Jobs share one home folder on the server. A part that writes there runs under the lock in `home_tools` |

---

## 4. ENTRYPOINTS

| Entrypoint | Type | Purpose |
|---|---|---|
| `bots cloud start` | CLI | Makes the job copy and runs `cloud-setup.sh` in it |
| `bots cloud remove` | CLI | Deletes the job copy and applies `cloud-throwaway` to what it names |
| `bash .skilled/.bots/cloud-setup.sh` | Script | Runs the setup by hand in a job copy on the server |

---

## 5. VALIDATION

Run from the repository root.

```bash
bash -n .skilled/.bots/cloud-setup.sh
```

Expected result: no output and exit status 0.

The lookup, the time limit and the throwaway list are tested in `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts`.

---

## 6. RELATED

- [Cloud jobs reference](../skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md)
- [Skilled Bots user guide](../skills/system-skilled-bots/USER-GUIDE.md)
