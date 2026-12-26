# Bladebro and Chromium for bots on Linux

Status: draft of 2026-12-26. One failed case is not explained yet, so the recommendation is not final. No second model has reviewed it.

## Recommendation so far

1. **Setting:** do not run Bladebro in the shipped container as it is. It seems to work there, but only because it switches the sandbox of Chromium off by itself. Allowing the call `chroot` in the call filter is enough for Bladebro and Chromium to run with that sandbox on. The capture lock of the factory also needs the open `/proc`. Both are the operator's decision.
2. **Later browser for bots:** Bladebro with Chromium is usable on Linux. A build has to refuse to start when Chromium runs with `--no-sandbox`, and it has to limit what the browser may open, because Bladebro itself opens local files and local services without a question.

## What was run

Docker Desktop on the Mac, kernel `7.0.14-linuxkit`. Debian 12, Chromium 156.0.8078.159, Bladebro 4.11.0, checked against the digests of its release. Each container ran as a normal user with every capability dropped, `no-new-privileges`, a call filter and 2 GB of memory. amd64 ran under emulation.

## Chromium alone, its own sandbox on

| Setting | arm64 | amd64 | First block | Log |
|---|---|---|---|---|
| Shipped | exit 134 | exit 134 | `sys_chroot("/proc/self/fdinfo/")` | `matrix-<processor>-shipped.log` |
| Open `/proc` | exit 134 | exit 134 | `sys_chroot("/proc/self/fdinfo/")` | `matrix-<processor>-openproc.log` |
| `chroot` allowed | exit 0, page read | exit 0, page read | none | `matrix-<processor>-chroot.log` |
| Both | exit 0, page read | exit 0, page read | none | `matrix-<processor>-both.log` |

## Capture suite of the factory, arm64

The lock ran without its hostname step, which the shipped filter refuses for a normal user.

| Setting | Passed | Failed | Note |
|---|---|---|---|
| Shipped | 7 | 16 | Measured in the session before this phase. The lock cannot mount its own `/proc` |
| Open `/proc` | 11 | 12 | Measured in the session before this phase. Chromium ends on `chroot` |
| `chroot` allowed | 7 | 16 | `capture-chroot.log`. The same counts as the shipped setting |
| Both | 22 | 1 | `capture-both.log`. The break out case found the process number of its hidden process still in use. UNKNOWN whether that process survived or another process in the small container has the same number |

## Bladebro walk

| Step | arm64, `chroot` | amd64, `chroot` | arm64, in the lock | arm64, shipped |
|---|---|---|---|---|
| Open, read, click, fill, send | exit 0 | exit 0 | exit 0 | exit 0 |
| Picture | PNG | PNG | PNG | PNG |
| Empty page | exit 0 | exit 0 | exit 0 | exit 0 |
| State after a restart of the browser | kept | kept | kept | kept |
| Sandbox of Chromium | on | on | on | **off** |
| Counts as working | yes | yes | yes | **no** |

The rows are `walk-<processor>-<setting>.txt`. Each `.log` file named here stays on this Mac, because git ignores that ending. The scripts beside this report make them again.

- In the shipped setting Bladebro adds `--no-sandbox` after the first start fails. It says so in one line of its output and still exits 0.
- With `chroot` allowed no flag turns the sandbox off, and on arm64 each page process has a process list of its own and a second call filter. On amd64 the own process list is there, but the second call filter does not show, see `amd64-processes.txt`. Emulation is a possible cause, not a proven one.
- The row in the lock used the walls of the capture lock by hand, with an open `/proc` and `chroot` allowed. The real lock code did not start it.
- "Restart" means the browser and its helper. The container was not recreated.
- Bladebro needs `xvfb`, because it opens a window on a display that nobody sees.

## What the browser reaches

| Target | Opened by a Bladebro command | Asked for by a page |
|---|---|---|
| A file of the same user | reached | refused |
| A service on the same machine | reached | sent, but the page cannot read the answer |
| Another container on the same network | reached | not measured |

In the lock there is no network, so only the test site inside it was reached. The control port of Chromium listens on `127.0.0.1`, so every process on that machine can steer the browser. Bladebro has a mode without that port, `BLADE_TRANSPORT=pipe`, which was not tried.

## Open

- The cause of the one failed case.
- A plain Linux server without a container, and a real amd64 machine.
- Automatic updates, asked for by the operator on 2026-12-26: "we sdhould also keep bladeebro updaetd automatically on this mac and cloud".
