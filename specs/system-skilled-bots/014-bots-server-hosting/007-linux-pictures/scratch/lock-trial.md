# Lock trial on Linux

This file holds the trial rows for the bubblewrap lock. Each row names the system and the setting that was in force. A row that says not tried was not tried.

## Rows

| System | Setting | Result |
| --- | --- | --- |
| Debian 12 in a plain container | Container with `SYS_ADMIN` added and no privilege. The proc paths of the container stay masked. The user is `node`. | The lock refused to start. bubblewrap said `pivot_root: Operation not permitted` and ended with exit 1. A fresh proc inside the lock needs a privileged container or an equivalent allowance. |
| Debian 12 in a privileged container | Container with `--privileged`. bubblewrap 0.12.0 and Chromium 156 stood in the image. The user is `node`. | The lock held. A page rendered in the browser with its own sandbox on inside the lock. A fetch to an outside address from inside failed with `Network is unreachable`. The home folder of the host was absent inside. A screenshot of a blank page ended with exit 0. |
| Ubuntu 24.04 in a privileged container | Container with `--privileged`. bubblewrap 0.9.0 stood in the image. The user is `ubuntu` with uid 1000. | The lock held in the container. The command `id` inside the lock printed uid 1000 and ended with exit 0. The sysctl file for the AppArmor restriction on user namespaces was absent in the container, so this row says nothing about a real Ubuntu machine. |
| Debian 12 in a hardened container | User `node` with `--cap-drop ALL` and `no-new-privileges` and the seccomp profile `docker/seccomp.json` of the bots skill in the operator checkout outside this copy. bubblewrap 0.12.0 stood in the image. Memory was 2 GB. | The lock did not start. It printed the mount refusal in the hardened trial section below. The inner command ended with exit 1. |
| Debian 12 in a hardened container with systempaths unconfined | The hardened setting of the row above with the Docker option `--security-opt systempaths=unconfined` added. | The lock did not start either. It got past the fresh proc and printed the hostname refusal in the hardened trial section below. The inner command ended with exit 1. |
| Ubuntu LTS on a real machine | Default Ubuntu settings. AppArmor there can forbid unprivileged user namespaces to normal users. | NOT TRIED. The ready script `ubuntu-apparmor-trial.sh` in this folder prints the sysctl values and runs the lock as a normal user. It still has to run on such a machine. |
| The capture image on Debian | Image from `node:22-bookworm` with the packages `bubblewrap` and `chromium` and `fonts-liberation` and `fonts-dejavu-core` and `git` and `procps` and `util-linux`. Container privileged with the init of Docker and 2 GB of memory and 2 GB of shared memory. The tests ran as the user `node`. | The capture suites passed there. The capture file passed with 23 tests. The host check file passed with 71 tests. No case skipped. The run through `linux-capture.sh` in this folder is the record of the same suites in a fresh container. |

## Hardened container trial

Both runs used the image `sw-pictures-locktrial:local` from the node image with bubblewrap 0.12.0. The user was `node`. The container had `--cap-drop ALL` and `no-new-privileges` and the seccomp profile named in the table. The command inside asked bubblewrap for the lock of the capture with its own pid space and ipc space and uts space and network space. A fresh proc stood in the arguments. The box was a folder in the temp folder of the container. The printed text of the first run was:

```text
uid=1000(node) gid=1000(node) groups=1000(node)
bwrap: Can't mount proc on /proc: Operation not permitted
lock-exit:1
```

The second run added `--security-opt systempaths=unconfined` and nothing else. Its printed text was:

```text
uid=1000(node) gid=1000(node) groups=1000(node)
bwrap: Can't set hostname to factory-capture: Operation not permitted
lock-exit:1
```

A diagnostic run of the second setting without the hostname argument of the lock printed `4242` and ended with exit 0. That run is a diagnostic only. The call filter allows `sethostname` only with the right `CAP_SYS_ADMIN`, which the container drops, so that step is refused. The lock of the capture keeps the hostname argument. The container /proc of the outer container was never bound into the lock in any run.

## Joining a network space from outside

One trial ruled out a design. A process of a normal user cannot enter the network space of a bubblewrap child. The tool `nsenter` failed with `Operation not permitted` for the bubblewrap process and for the process inside the lock and for a process of the same user in the network space of the container. The tool `unshare` failed in the same way. The preview and the browser therefore do not share a network space. Their wrappers inside the locks forward bytes over a unix socket. A probe of that path fetched a page from a server in the other lock over both loopback families. A second probe passed bytes over the debugging pipe descriptors through a wrapper to a child process.

## Fonts

The trial image held the fonts of the packages `fonts-liberation` and `fonts-dejavu-core`. The list of family names that `fc-list` printed was:

- DejaVu Sans
- DejaVu Sans Mono
- DejaVu Serif
- Liberation Mono
- Liberation Sans
- Liberation Sans Narrow
- Liberation Serif

The command `fc-match Helvetica` gave Liberation Sans. One picture taken inside the lock asked for Helvetica in its page. The platform font list of that picture held one entry. The entry named the family Liberation Sans with the postscript name LiberationSans. It said `isCustomFont` false and a glyph count of 5 for the word hello. The same request on macOS gave the family Helvetica. Fonts are therefore drawn from another family on Linux even for the same page.

A probe in the Debian container with Chromium asked the browser for the computed family and for the platform fonts of one element at a time. The rows were:

| Asked family | Computed family | Platform family |
| --- | --- | --- |
| Arial | Arial | Liberation Sans |
| Times New Roman | Times New Roman | Liberation Serif |
| sans-serif | sans-serif | Liberation Sans |
| serif | serif | Liberation Serif |
| Helvetica | Helvetica | Liberation Sans |
| Courier New | Courier New | Liberation Mono |
| monospace | monospace | DejaVu Sans Mono |
| Nowhere Sans | Nowhere Sans | Liberation Serif |

The capture accepts the Liberation stand-ins for Arial and for Helvetica and for Times New Roman and for Courier New. It still refuses a family that no installed font covers. The last row shows such a refusal case. A project therefore has to ship its fonts with the page or install them by family name on the capture host. A font loaded by a font face rule counts as loaded. The base fonts for designs that were made on a Mac stay an open question for the lead.

The capture suite holds one good case that asks for Arial and one good case that loads a shipped font file inside the lock. Both cases passed on macOS and in the Linux container run of this phase. The shipped file in the suite is a font file of the host copied into the page folder before the commit, so the case proves loading inside the lock and not a font of the project itself.
