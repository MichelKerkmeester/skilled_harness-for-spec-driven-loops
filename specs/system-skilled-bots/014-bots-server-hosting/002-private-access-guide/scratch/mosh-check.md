# Mosh trial record

A container trial for the optional Mosh part. Nothing was installed on the Mac. Every program named here ran inside one container or was read from the mounted checkout.

## Setup seen in the container

- Container name `sw-access-mosh` from image `rust:1.92-bookworm` with a 2 GB memory limit and 4 CPUs. The checkout was mounted read-only at `/repo`. A volume named `sw-access-data` held work files at `/work`.
- Package install inside the container added `mosh` with `openssh-server` and `tmux` and `locales` and `python3`. The version lines printed were `mosh 1.4.0 [build mosh 1.4.0]` and `mosh-server (mosh 1.4.0) [build mosh 1.4.0]`. The tmux version printed `tmux 3.3a`. Python printed version 3.11.2.
- The locale `en_US.UTF-8` was generated inside the container. The default container locale printed `LC_CTYPE="POSIX"` before that export. SSH to `root@127.0.0.1` with a container-local key printed `SSH_OK`.
- The terminal app was built inside the container from the mounted source. The build command was `cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` with `CARGO_BUILD_JOBS=2`. It finished in 53.93 seconds. The binary printed `bots-ui 0.1.0 contract 2` for `--version`.
- The bots CLI from the host mount failed on Linux at first with exit 70 and an empty reason. The host `node_modules` folders hold macOS native modules. A clean copy of the tree in `/work/tree` with `npm ci` run inside the container for both runtime roots fixed the list read. Node v22.22.1 was unpacked inside the container for the CLI child processes that the app starts.
- The trial repository at `/work/trial-repo` held two bots named `digest` and `notes` with identity `example/trial` in `bots/config.json`. The list read after the clean copy printed both bot rows and exited 0.

## Protocol probes through Mosh

A Python harness inside the container opened a pseudo-terminal and started `mosh-client` in it with `TERM=xterm-256color` and `COLORTERM=truecolor` and a UTF-8 locale. The server side ran small Python probes over loopback SSH.

### Colours and copying sequences

The colour probe printed 60 numbered lines followed by colour markers followed by a UTF-8 line followed by an OSC 52 sequence. The harness output held every marker `RED256` and `TRUEGREEN` and `BLUEBG` and `COLOUR-DONE`. The escape samples emitted by the Mosh client included the 256 palette foreground form with palette value 196 and the truecolour foreground form with components 0 and 200 and 0 and the 256 palette background form with palette value 20. The UTF-8 bytes for the word with an accented letter were present in the output.

The OSC 52 sequence for the text `copied-from-mosh` was present byte for byte in the Mosh client output at offset 235. The sequence in the output was the escape bracket form with the same base64 payload the probe wrote. This shows the sequence emerging from the Mosh client toward its terminal. It does not show a real terminal placing text on a clipboard. See the not tried list below.

The early numbered lines were absent from the harness output while the late lines were present. Line 001 and line 037 were missing in a 24-row pseudo-terminal while line 060 was present. Only the visible screen state reached the client in the probe.

### Mouse reports

The mouse probe enabled mouse modes 1000 and 1002 and 1003 and 1006 and printed `MOUSE-READY`. The harness then wrote SGR mouse reports into the Mosh client input. The reports were a left press at column 12 and row 4 and a left release at the same cell and a wheel report with code 64 at the same cell. A plain letter `x` and a quit letter `q` followed. The server probe wrote the bytes it read to a result file. The file held the three mouse reports byte for byte followed by `xq`. Mouse input therefore reached a server program through Mosh in the probe.

### Locale refusal

One run used `LANG=C` with `LC_ALL=C` in the client environment and `TERM=xterm-256color`. The output held the line `mosh-server needs a UTF-8 native locale to run.` It also held lines naming the client-supplied environment with `LC_CTYPE="C"`. The wrapper exited 10. A second run that prefixed only the server command with `LANG=C` still connected when the client environment held a UTF-8 locale. The refusal follows the locale the client supplies in the trial.

### UDP port seen

A tmux pane inside the container hosted a Mosh client connected to a server-side `sleep 25`. The socket list during that session showed `mosh-server` holding UDP `127.0.0.1:60001`. The loopback address appears because the client connected over loopback. The port number matches the first free port the Mosh documentation describes.

## The terminal app through Mosh

The program run through Mosh was the built `bots-ui` binary from the container build listed above. The `bots ui` wrapper verb itself was not run end to end in the container. The app ran in a tmux pane of 100 columns by 30 rows both directly and through Mosh over loopback. The direct run showed the `digest` conversation with the composer line `Message digest`. The Mosh run showed the same plain screen text line for line. The colour escape samples were the same set in both captures with grey palette values 238 and 247 and 255 plus bold and reset forms.

- Keys through Mosh: a Tab key sent through Mosh opened the bots list. The list rows in the 100 by 30 capture held `digest` at row 24 and `notes` at row 25.
- Mouse click through Mosh: a synthetic SGR press and release at column 8 and row 25 switched the shown bot from `digest` to `notes` and closed the list. The same synthetic click switched the bot in the direct baseline run. The button reports were byte sequences sent into the terminal input of the Mosh client by `tmux send-keys`. No physical mouse was involved.
- Footer button through Mosh: the `?` key opened the help panel. Its status bar at row 30 held the text `Esc Back` starting at column 23. A synthetic press and release at column 24 and row 30 through Mosh closed the help panel and returned to the conversation. One earlier click at column 42 on the same row did nothing because it missed the target text.
- Copying through Mosh: a synthetic drag from column 46 to column 55 on row 2 through Mosh selected the text `No run yet` in part. The release put the toast `Copied 9 characters, sent with OSC 52` on row 29 of the app screen.
- Dropped or stalled connection: the draft text `draft-text` was typed into the composer. The Mosh server process was stopped with SIGSTOP by its stored pid for 8 seconds in the container and then continued with SIGCONT. The screen after the resume still showed the same draft in the composer. No warning line was captured in the pane during the stop.

## Not tried

- A physical mouse click or a physical drag in a real terminal emulator. The trial sent SGR mouse byte sequences into the Mosh client input instead.
- Text landing on a real clipboard. The container had no terminal emulator with a clipboard and the tmux session had no attached client. The tmux buffer list after the copy held no buffers.
- Roaming to a new network or an address change on a real network.
- Real packet loss or a real connection drop. The stall test froze the server process inside the container for 8 seconds instead.
- A question card Send button click. That control needs a waiting question from a live run. The footer button in the help panel and the bots list row were clicked instead.
- Any Tailscale account step or tailnet connection or public firewall check. No account was created and no login was used.

## Words the guide limits come from

Version: `mosh 1.4.0 [build mosh 1.4.0]` in the Debian container.

Colours: 256 colour and truecolour sequences reached the Mosh client output. The app palette matched the direct run in tmux captures.

Mouse: SGR press and release and wheel reports reached a server probe. App clicks on a list row and on a footer button acted through Mosh.

Button: the footer `Esc Back` button in the help panel acted on a synthetic press and release through Mosh.

Copying: the app reported a copy sent with OSC 52 after a synthetic drag through Mosh. The OSC 52 sequence itself emerged from the Mosh client in the protocol probe. The final clipboard landing stays not tried.
