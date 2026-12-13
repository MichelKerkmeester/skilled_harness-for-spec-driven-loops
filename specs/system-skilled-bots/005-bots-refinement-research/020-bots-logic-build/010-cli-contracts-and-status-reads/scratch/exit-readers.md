# Exit-code readers of the bots CLI

Surveyed 2026-12-13 on `4507185e285`, before the internal-error code changed. The change: an uncaught error now exits 70 instead of 1, and a usage error under `--json` prints one object on stdout and nothing on stderr. Every reader below was read at the line named.

| Reader | File and line | What it reads | Verdict |
|--------|---------------|---------------|---------|
| /bots:run workflow, auto | `.skilled/commands/bots/assets/bots-run-auto.yaml:71-72` | Maps 0 to 6 by name; "Exit 1, 2, 3 or 4 ends with STATUS=FAIL" | Updated: names 70 as an internal error that ends with STATUS=FAIL. Without it a crash fell outside every named code. |
| /bots:run workflow, confirm | `.skilled/commands/bots/assets/bots-run-confirm.yaml:82-83` | Same two lines | Updated the same way. |
| Run exit table the run workflows cite | `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/run-queue-and-answer.md` section 3 | The exit code table | Updated: one row for 70. |
| /bots:status workflows | `.skilled/commands/bots/assets/bots-status-auto.yaml:45`, `bots-status-confirm.yaml:56` | Zero vs non-zero | Unaffected: 70 is non-zero, so STATUS=FAIL as before. |
| /bots:schedule workflows | `.skilled/commands/bots/assets/bots-schedule-auto.yaml:49`, `bots-schedule-confirm.yaml:60` | Zero vs non-zero | Unaffected. |
| /doctor:bots setup leg | `.skilled/commands/doctor/assets/doctor-bots-auto.yaml:40`, `doctor-bots-confirm.yaml:51` | 0 complete, 1 step left, any other exit quoted and the leg marked not run | Unaffected: a crash was 1 ("a step is left", wrong); it is now "any other exit", which is right. |
| post-commit bots leg | `.skilled/scripts/git-hooks/post-commit:156-167` | `enqueue --git-commit`; any non-zero prints one warning with the code | Unaffected: prints `exit 70` instead of `exit 1` for a crash; the commit is never blocked. |
| Listener job (launchd) | `runtime/lib/plist-render.ts:495` | `KeepAlive: { SuccessfulExit: false }`, restart after any non-zero exit | Unaffected: 70 restarts it as 1 did. |
| Kept-alive jobs (launchd) | `runtime/lib/plist-render.ts:537, 574, 614` | `KeepAlive: true`, restart after any exit | Unaffected. |
| Jobs on systemd | `runtime/lib/systemd-render.ts:249` | `Restart=on-failure` or `Restart=always` | Unaffected: systemd treats 70 as a failure. |
| Status of installed jobs, the drain job included | `runtime/lib/status.ts:398, 645` | `lastExitCode !== 0` is a failed job | Unaffected: 70 is non-zero. |
| Screen reads | `bots-tui/src/cli/read.rs:86, 96, 201, 223, 258` | Exit 0 parses the document, any other code is a read error with the first stderr line | Unaffected for a crash. A usage error under `--json` now leaves stderr empty, so the error line falls back to `bots-ui: <call> exited 2`; the screen builds its argv itself, so it never sends a usage error. |
| Screen writes (answer, grants, switches) | `bots-tui/src/cli/write.rs:104-123` | 0 is ok, any other code is an error with the first stderr line | Unaffected. |
| Screen chat send | `bots-tui/src/cli/write.rs:461-486` | 2 or 4 refused, 0 or 6 sent, 5 parked, any other code an exit line | A crash was 1; it is now 70 and still lands in the "any other code" arm. |
| Screen chat end | `bots-tui/src/update/chat.rs:981-985` | 0 is Done, 1 is Failed, any other code announces nothing | A crash used to be announced as a failed run; it is now not announced as a run end, and the composed exit line still names the code. That is the point of the change, so the crate is left as it is. |

No reader treats exit 1 in a way that a crash exiting 70 would break. The two run workflows and the table they cite are the only readers that name codes one by one, and they now name 70.
