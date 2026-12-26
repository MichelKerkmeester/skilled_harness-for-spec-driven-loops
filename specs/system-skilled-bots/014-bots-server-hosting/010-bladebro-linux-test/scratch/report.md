# Bladebro and Chromium for bots on Linux

Status: measured on 2026-12-26. The answer of the second model stands in `review.md`.

## Recommendation

1. **Setting:** do not run Bladebro in the shipped container as it is. It seems to work there, but only because it switches the sandbox of Chromium off by itself. Allowing the call `chroot` was enough on arm64 to run Chromium with that sandbox on. The capture lock of the factory needs `chroot`, the open `/proc` and one change of its own: it was measured without its hostname step. Recommended: allow `chroot` when a browser for bots is built, and open `/proc` only when the operator wants factory pictures inside the container.
2. **Later browser for bots:** Bladebro with Chromium worked in Docker on arm64, so a browser for bots on Linux can be built with it. A build has to refuse to start when Chromium runs with `--no-sandbox`, it has to limit what the browser may open and it must keep other bots away from the control port, see "What the browser reaches".

## What each setting costs

- **`chroot` allowed:** the rule holds for every program in the container, not for Chromium alone. The shipped filter allows this call only with the right `CAP_SYS_CHROOT`, which the container does not have. The kernel still refuses `chroot` to a program without that right, but a normal program can get it inside a user namespace of its own, and the shipped filter already lets it make one. What it adds is one more kernel call that a hostile program can try.
- **Open `/proc`:** the setting `systempaths=unconfined` takes away the covers that Docker puts over parts of `/proc` and `/sys`, for the whole container. The files there keep their own rights and the bots run as a normal user, so most stay closed. It is the wider of the two settings.
- Neither setting uses `privileged`, adds a capability or switches the call filter off. These costs follow from how the settings work. No attack was tried.

## What was run

Docker Desktop on the Mac, kernel `7.0.14-linuxkit`, see `matrix-rows.txt`. Debian 12, Chromium 156.0.8078.159, Bladebro 4.11.0, checked against the digests of its release. Each container with a browser or the capture suite ran as a normal user with every capability dropped, `no-new-privileges`, a call filter and 2 GB of memory. amd64 ran under emulation.

## Chromium alone, no flag that switches its sandbox off

The exit codes are in `matrix-rows.txt`.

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
| Both | 22 | 1 | `capture-both.log`. The break out case failed through a fault in the test, explained below the table |

**The failed break out case.** The test starts a process that hides and later asks whether its number is still in use. It reads that number inside the lock, where the number is a different one than outside. `run-hidden.sh` ran that case three times and watched from outside, rows in `hidden.txt`. The hidden process had the outer numbers 263, 648 and 1034 and ended each time. The test asked about number 20 each time, the number inside the lock. So its answer says nothing about the hidden process, neither when it passes nor when it fails. In these three runs number 20 was free and the case passed. That another process held the number in the failed run is the likely reading, it was not recorded there. The test has to find the outer number itself, and that repair belongs to the pictures phase.

## Bladebro walk

| Step | arm64, `chroot` | amd64, `chroot` | arm64, in the lock | arm64, shipped |
|---|---|---|---|---|
| Open, read, click, fill, send | exit 0 | exit 0 | exit 0 | exit 0 |
| Picture | PNG | PNG | PNG | PNG |
| Empty page | exit 0 | exit 0 | exit 0 | exit 0 |
| State after a restart of the browser | kept | kept | kept | kept |
| Sandbox of Chromium | on | no flag switches it off, second call filter not seen | on | **off** |
| Counts as working | yes | not proven | yes | **no** |

The rows are `walk-<processor>-<setting>.txt`. Each `.log` file named here stays on this Mac, because git ignores that ending. The scripts beside this report make them again.

- In the shipped setting Bladebro adds `--no-sandbox` after the first start fails. It says so in one line of its output and still exits 0.
- With `chroot` allowed no flag turns the sandbox off, and on arm64 the two page processes in the log each have a process list of their own and a second call filter. On amd64 the own process list is there, but the second call filter does not show, see `amd64-processes.txt`. Emulation is a possible cause, not a proven one.
- The row in the lock used the walls of the capture lock by hand, with an open `/proc` and `chroot` allowed. The real lock code did not start it.
- "Restart" means the browser and its helper. The container was not recreated.
- Bladebro uses `xvfb` when it is there, a display that nobody sees. Without it Chromium starts without a window, and the page still opened with no sandbox switched off, see `extra-noxvfb.txt`.

## What the browser reaches

| Target | Opened by a Bladebro command | Asked for by a page |
|---|---|---|
| A file of the same user | reached | refused |
| A service on the same machine | reached | sent, but the page cannot read the answer |
| Another container on the same network | reached | not measured |

In the lock the neighbour and every other network were out of reach. A Bladebro command there still opened the planted file in the one folder it may write and the service inside the lock, and a page could still send a request to that service, see `walk-arm64-lock.txt`.

The control port of Chromium listens on `127.0.0.1`. Another program in the same container read the version of the browser through it and opened a tab with a local file, without any password, see `extra-port.txt`. A browser inside the lock has a network of its own, so a program outside the lock cannot reach its port. A program in the same lock shares that network, and steering from there was not tested. The program itself holds a text on a mode without a port, `BLADE_TRANSPORT=pipe`, see `pipe-text.txt`. With that variable set for `bladebro nav` Chromium still opened a port, see `extra-pipe.txt`, so the mode is not a protection as tried here.

## agent-browser, tried after the Bladebro walk

The operator asked on 2026-12-26 for the "best browser to use" for bots on Linux "that comes close to aside", in the chat of this work. `agent-browser` 0.45.1 ran in the throwaway image `sw-blade-arm64:local` of this phase, with a test page of its own. The two scripts `agent-browser-inside.sh` and `agent-browser-safe-inside.sh` ran inside the container. The call that started the container was typed by hand and no file holds it, so the image and the setting of each column rest on the notes of that session. amd64 was not tried.

| Step | As it comes, shipped | As it comes, `chroot` | Start script, `chroot` | Start script, shipped |
|---|---|---|---|---|
| Open, read, click, picture | exit 0 | exit 0 | exit 0 | exit 1 |
| State after a restart with `--profile` | kept | kept | kept | exit 1, no browser |
| Local file, no list of allowed sites | opened | opened | opened | exit 1, no browser |
| Local file, with `--allowed-domains` | refused | refused | refused | exit 1, no browser |
| Another host name, with `--allowed-domains` | refused | refused | refused | exit 1, no browser |
| Sandbox of Chromium | **off** | **off** | on | Chromium does not start |
| Counts as working | **no** | **no** | yes | **no** |

The rows are `agent-browser-shipped.txt`, `agent-browser-chroot.txt`, `agent-browser-safe-chroot.txt` and `agent-browser-safe-shipped.txt`, in the order of the columns.

- As it comes, it started Chromium with `--no-sandbox` in both settings, also where the sandbox would have worked.
- The start script takes that one flag out and is set as `AGENT_BROWSER_EXECUTABLE_PATH`, see `agent-browser-safe-inside.sh`. With `chroot` allowed the two page processes then each have a process list of their own and two call filters. In the shipped setting it ends with an error and does not go on without the sandbox.
- By its documentation `--allowed-domains` cannot be combined with `--profile`, `--restore` or `--state`. So a kept login and a list of allowed sites exclude each other. The combination was not tried.
- Its login vault, action policy and confirmation step were not tried.

### By eye and hand

The operator asked on 2026-12-26 for a browser "where the agent can use browser use skill like we have for aside", which also clicks by hand. `agent-browser-hands.sh` tried that on arm64 with the start script and `chroot` allowed, on a drawn page without a real button. The rows are in `agent-browser-hands.txt`.

- It took a picture of the page. The click at a position read from the page source hit the drawn button, and the page saw a trusted mouse press, release and click. No model read the position from the picture in this test.
- The mouse was pressed at one place, moved and released at another. The wheel scrolled the page and the Enter key arrived.
- `keyboard type hi` ended with exit 0, but the page saw no key press for the two letters. Text typed into a field that has the focus was not tried.
- The page process had two call filters, so the sandbox was on.
- The program ships guides of its own for agents and can stream the live page to a viewer. Neither was tried beyond their listing and status.

## Open

- The repair of the break out test, which belongs to phase 007.
- The capture lock with its hostname step under both settings. The shipped filter allows that step only with `CAP_SYS_ADMIN`.
- What a page can send to another container on the same network.
- A plain Linux server without a container, and a real amd64 machine, where the sandbox of the page processes has to be proven too.
- `agent-browser` on amd64, and its login vault, action policy and confirmation step.
- Automatic updates, asked for by the operator on 2026-12-26: "we sdhould also keep bladeebro updaetd automatically on this mac and cloud".
