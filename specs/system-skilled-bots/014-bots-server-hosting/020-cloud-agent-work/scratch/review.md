# Review of phase 020

Status: closed with no open P0 and no open P1. Each part had its three rounds. The lead repaired the findings of the last round of each part, and no second model read those last repairs.

| Part | Round 2 | Round 3 | Open now |
|---|---|---|---|
| 1, container | 0 P0, 3 P1, 4 P2, `review-part1-round2.md` | 0 P0, 1 P1, 3 P2, `review-part1-round3.md` | None. The lead repaired all four, 70 cases passed and none failed |
| 2, module and verb | 2 P0, 7 P1, 2 P2, `review-part2-round2.md` and `part2-round2-by-the-lead.md` | 0 P0, 4 P1, 2 P2, `review-part2-round3.md` | None. The lead repaired all six in commit 180a49624ce, see below |
| 3, mode and routing | 0 P0, 1 P1, 5 P2, `review-part3-round2.md` | 0 P0, 1 P1, 2 P2, `review-part3-round3.md` | Its three findings say that the texts promise what the verb did not do yet. The verb now does all three, checked by the lead in the code and in `cloud-trial-second.txt` |

The six findings of the third round of part 2, each found real by the lead in the joined code:

1. Two waiters could both take over one dead lock. The repair goes further than the one the report proposes, because moving a wrongly taken lock back leaves a gap for a third waiter. A lock folder now holds one entry that names its holder and is never used twice, and a takeover renames exactly that entry.
2. A waiting row without a process now reads as stopped.
3. A start cut before its checkout can be removed, with a readable and with an unreadable repository.
4. A start that names no session id proves that no session is left, or stays as a failed job.
5. A folder inside an ignored folder that cannot be read now refuses the removal.
6. The case for four first starts now slows git and checks that no two calls overlap.

Counter-check: the new cases for 1 to 5 fail on the code before the repair, and the case of 6 fails when the lock around the bare repository is taken out.

The disk use of the bare repository, P2-2 of round 2 of part 2, stays as it is: a later package is about 0.6 MB, and the first one is what makes that possible.

Round 1:

| Part | Reviewer | P0 | P1 | P2 | Report |
|---|---|---|---|---|---|
| 1, container | Muse | 0 | 3 | 7 | `review-part1-round1.md` |
| 2, module and verb | the lead below, then DeepSeek | 4 | 9 | 6 | `review-part2-round1.md` |
| 3, mode and routing | Muse | 0 | 6 | 7 | `review-part3-round1.md` |

The counts of part 2 are those of DeepSeek. The two lists for part 2 overlap. The faults below stand in the module as the first worker wrote it. Its point 4 is wrong on the flags: the trial with the real Claude Code shows that a follow-up passes none.

## Part 2, module and verb, read by the lead on 2026-12-28

Read by eye against the documentation of Claude Code, not proven by a run. The 43 cases of the worker pass because the stand-in for `claude` prints what the module expects.

### P0

1. `cloud-server.cjs` `sessionIdFromOutput`: a start is expected to print JSON, a labelled id or a full UUID. The help says `claude --bg` prints the short id that `attach`, `logs`, `stop` and `rm` take. A start would then read as failed, the folder would be deleted under a running session and nothing would stop it. Repair: after a start or a resume ask `claude agents --json --all` for the background session whose `cwd` is the job folder, try again for some seconds, store both the short id and the full session id. When nothing is found, stop what runs in that folder before cleaning up.
2. `remove` can lose work without a word. `dirtyFiles` answers an empty list when git fails and stops at 200. `branchInfos` leaves out branches with a sign outside its pattern. Only the newest stash is seen. Tags, a detached HEAD left behind and a session worktree are not seen. Repair: fail closed when any git call fails, read every ref, every stash and every linked worktree, never filter without a count, and hash the content of changed files, not only their names.
3. `remove` compares the fingerprint while the session still runs and ignores a failed stop. Repair: stop the session, prove that it ended, compare after that, then delete. `claude rm` for the entry is missing.

### P1

4. `tell` passes neither `--permission-mode auto` nor the added system text. It needs the full session id, and a message above 100 KB does not fit in one argument.
5. `containerStartedAt` reads `/proc/uptime`, which is the uptime of the host. A restart of the container is never seen. Repair: start time of process 1 from `/proc/1/stat`.
6. `appProcessRunning` searches every command line for `remote-control`. The text of the program itself stands in its own command line, so the answer is always yes. Compare the single arguments.
7. The package to the server is built into a file, read into memory and sent whole. `git rev-list --disk-usage` on Skilled gives 2.6 GB for all of HEAD and 578 MB for the one commit. Repair: send a first start as one commit with a `shallow` line, as a streamed pack into `git index-pack`. Send later ones as a thin pack of what is new. When the last commit on the server is not an ancestor, send one new commit the same way. Stream both directions, and give clone and transfer limits that fit this size. The limit of 60 seconds for git on the server is too short.
8. `cloud-base` is one ref without a leading plus. A start from another branch is refused after the first one, and two starts at once from different commits break each other. Repair: test that the commit exists, and keep one ref per job.
9. A folder without a record is not shown by `list` and blocks its name.
10. The large task is written into the copy as `.cloud-task.txt`, so it counts as a changed file and can be committed. Put it beside the record and tell the session in a sentence to read that file completely.
11. The error of `claude agents` is dropped in `list`, so every job reads as stopped when that call fails.
12. `startedAt` of a session is a number of milliseconds, the module expects text.

### P2

13. Marker files that only tests need stand in the shipped program: `.container-running`, `.app-process-running`, `.container-started-at`, and the verbs `attach` and `hostcheck`. Move them into the test transport.
14. `core.sparseCheckout=true` in every git call on the server has no reason.
15. `~/.claude.json` is read and written while Claude Code may write it. Keep the window small, take a lock of our own, read it back and try the start once more on `Workspace not trusted`.
16. `open` looks up the full session id, `claude attach` takes the short one.
17. `rev-list --all` over 20,000 commits for each `list` is avoidable: ask only for the commits in question.

The stand-in for `claude` has to print the documented shapes: a short id as text on a start, and the full fields of `agents --json`, with `startedAt` as a number.
