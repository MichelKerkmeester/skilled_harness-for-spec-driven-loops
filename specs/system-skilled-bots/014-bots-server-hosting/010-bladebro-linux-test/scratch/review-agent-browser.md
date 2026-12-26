# Review: agent-browser section against raw logs

Scope: `report.md:75-94` ("agent-browser, tried after the Bladebro walk", its table and bullets) and the agent-browser line under "Open" (`report.md:102`). Evidence only from `agent-browser-shipped.txt`, `agent-browser-chroot.txt`, `agent-browser-safe-chroot.txt`, `agent-browser-safe-shipped.txt`, `agent-browser-inside.sh`, `agent-browser-safe-inside.sh`. Read-only check; no file other than this answer was changed.

Counting unit: one table cell or one sentence = one claim. Grades: P0 = proven false and decision-changing; P1 = false or not carried by the raw files; P2 = wording unclear/inaccurate while the substance is carried. A sentence that itself says it comes from the documentation or was not tried is exempt, not a fault. The section heading (`report.md:75`) is a fragment, not a sentence, and is not graded.

Column order in the table (`report.md:79`) is the file order named at `report.md:89`: shipped, chroot, start-script/`chroot`, start-script/shipped. That mapping holds against the filenames. (The shipped/`chroot` setting itself is carried by the filename/run assignment; the `.txt` contents do not repeat a setting line.)

## Table cells (`report.md:81-87`)

### Row `report.md:81` — Open, read, click, picture

- Shipped `exit 0` — CONFIRMED: `agent-browser-shipped.txt:2` open exit 0, `:4` read exit 0, `:5` click exit 0, `:7` picture exit 0.
- `chroot` `exit 0` — CONFIRMED: `agent-browser-chroot.txt:2,4,5,7` all exit 0.
- Start script, `chroot` `exit 0` — CONFIRMED: `agent-browser-safe-chroot.txt:2` open exit 0, `:6` read exit 0, `:7` click exit 0, `:9` picture exit 0.
- Start script, shipped `exit 1` — CONFIRMED: `agent-browser-safe-shipped.txt:2` open exit 1, `:3` read exit 1, `:4` click exit 1, `:6` picture exit 1.

### Row `report.md:82` — State after a restart with `--profile`

- Shipped `kept` — CONFIRMED: click/value before close at `agent-browser-shipped.txt:5-6` (`count 1`), restart with `--profile` per `agent-browser-inside.sh:9`, then `agent-browser-shipped.txt:9` restart exit 0 and `:10` state `"1"`.
- `chroot` `kept` — CONFIRMED: `agent-browser-chroot.txt:5-6,9,10`, restart per `agent-browser-inside.sh:9`.
- Start script, `chroot` `kept` — CONFIRMED: `agent-browser-safe-chroot.txt:7-8` (`count 1`), restart per `agent-browser-safe-inside.sh:11`, then `:11` restart exit 0 and `:12` state `"1"`.
- Start script, shipped `not reached` — P2 wording (substance confirmed): the browser never started (`agent-browser-safe-shipped.txt:2`), so no state was measured; but the commands were issued and recorded, `agent-browser-safe-shipped.txt:8` restart exit 1 and `:9` state exit 1 (script `agent-browser-safe-inside.sh:11`). "Not reached" is inaccurate for steps that were attempted.

### Row `report.md:83` — Local file, no list of allowed sites

- Shipped `opened` — CONFIRMED: `agent-browser-shipped.txt:11` file exit 0, `file:///home/node/planted.txt`.
- `chroot` `opened` — CONFIRMED: `agent-browser-chroot.txt:11` file exit 0.
- Start script, `chroot` `opened` — CONFIRMED: `agent-browser-safe-chroot.txt:13` file exit 0.
- Start script, shipped `not reached` — P2 wording (substance confirmed): no file was opened because launch failed (`agent-browser-safe-shipped.txt:2`), but the step was issued and recorded as `agent-browser-safe-shipped.txt:10` file exit 1 (script `agent-browser-safe-inside.sh:11`).

### Row `report.md:84` — Local file, with `--allowed-domains`

- Shipped `refused` — CONFIRMED: `agent-browser-shipped.txt:15` limited-file exit 1, "No hostname in URL: file:///home/node/planted.txt"; `--allowed-domains` invocation per `agent-browser-inside.sh:10`.
- `chroot` `refused` — CONFIRMED: `agent-browser-chroot.txt:15` limited-file exit 1, same message.
- Start script, `chroot` `refused` — CONFIRMED: `agent-browser-safe-chroot.txt:17` limited-file exit 1, same message.
- Start script, shipped `not reached` — P2 wording (substance confirmed): the allowed-domains behaviour was not measured because launch failed (`agent-browser-safe-shipped.txt:2,12`), but the step was issued and recorded as `agent-browser-safe-shipped.txt:13` limited-file exit 1 (script `agent-browser-safe-inside.sh:12`).

### Row `report.md:85` — Another host name, with `--allowed-domains`

- Shipped `refused` — CONFIRMED: `agent-browser-shipped.txt:16` limited-other exit 1, "Domain 'localhost' is not in the allowed domains list" (invocation `agent-browser-inside.sh:10`).
- `chroot` `refused` — CONFIRMED: `agent-browser-chroot.txt:16` limited-other exit 1, same message.
- Start script, `chroot` `refused` — CONFIRMED: `agent-browser-safe-chroot.txt:18` limited-other exit 1, same message.
- Start script, shipped `not reached` — P2 wording (substance confirmed): no domain decision was reached because launch failed (`agent-browser-safe-shipped.txt:2,12`), but the step was issued and recorded as `agent-browser-safe-shipped.txt:14` limited-other exit 1 (script `agent-browser-safe-inside.sh:12`).

### Row `report.md:86` — Sandbox of Chromium

- Shipped `off` — CONFIRMED: `agent-browser-shipped.txt:3` sandbox flags `--remote-debugging-port=0 --no-sandbox` (also `:14`).
- `chroot` `off` — CONFIRMED: `agent-browser-chroot.txt:3` sandbox flags include `--no-sandbox` (also `:14`).
- Start script, `chroot` `on` — CONFIRMED: `agent-browser-safe-chroot.txt:3` flags show only `--remote-debugging-port=0` (capture pattern in `agent-browser-safe-inside.sh:9` would also list `--disable-setuid/--disable-seccomp/--disable-namespace`), and `:4-5` two renderers each with three-level `NSpid` (`177 13 1`, `188 24 1`, i.e. own process list) and `Seccomp_filters: 2` (capture per `agent-browser-safe-inside.sh:10`).
- Start script, shipped `Chromium does not start` — CONFIRMED in substance: `agent-browser-safe-shipped.txt:2` "Chrome exited early … without a DevTools endpoint … Check failed: sys_chroot(\"/proc/self/fdinfo/\")".

### Row `report.md:87` — Counts as working

- Shipped `no` — CONFIRMED (derived): steps pass (`agent-browser-shipped.txt:2,4,5,7`) but sandbox is off (`agent-browser-shipped.txt:3`).
- `chroot` `no` — CONFIRMED (derived): steps pass (`agent-browser-chroot.txt:2,4,5,7`) but sandbox is off (`agent-browser-chroot.txt:3`).
- Start script, `chroot` `yes` — CONFIRMED (derived): steps pass, state kept, file opened, limited cases refused, sandbox on — `agent-browser-safe-chroot.txt:2,6,7,9,11-13,17-18` plus sandbox evidence at `:3-5`.
- Start script, shipped `no` — CONFIRMED (derived): launch fails, `agent-browser-safe-shipped.txt:2` exit 1.

No table cell is proven false in a way that changes the decision: the sandbox row (`report.md:86`) and counts row (`report.md:87`) hold on the raw lines cited above. Hence no P0.

## Prose sentences

- `report.md:77` sentence 1 ("The operator asked on 2026-12-26 for the best browser for bots on Linux that comes close to Aside") — FAULT P1, not carried: no line in `agent-browser-shipped.txt:1-17`, `agent-browser-chroot.txt:1-17`, `agent-browser-safe-chroot.txt:1-19`, `agent-browser-safe-shipped.txt:1-15`, `agent-browser-inside.sh:1-10` or `agent-browser-safe-inside.sh:1-12` records an operator request, that date as a request, or any Aside comparison. Not proven false, only not carried, so P1 not P0.
- `report.md:77` sentence 2 ("`agent-browser` 0.45.1 ran in the same arm64 image with the same Chromium and test pages") — FAULT P1, not carried in its comparative part: version 0.45.1 is CONFIRMED (`agent-browser-shipped.txt:1`, `agent-browser-inside.sh:2`, `agent-browser-safe-inside.sh:4`) and launches are CONFIRMED (e.g. `agent-browser-shipped.txt:2`); the two agent scripts create the identical test page (`agent-browser-inside.sh:3`, `agent-browser-safe-inside.sh:5`). But no listed file states arm64, an image identity, or a Chromium version, and none contains the Bladebro comparator: the scripts only name an executable (`agent-browser-inside.sh:1` `command -v chromium`; `agent-browser-safe-inside.sh:2` `exec /usr/bin/chromium`). "Same arm64 image with the same Chromium and test pages" is therefore not carried by these files. Not proven false, so P1 not P0.
- `report.md:77` sentence 3 ("amd64 was not tried") — EXEMPT (sentence says not tried); also no amd64 run is present in the listed files.
- `report.md:89` ("The rows are … in the order of the columns") — CONFIRMED: the four filenames match the column order at `report.md:79`.
- `report.md:91` ("As it comes, it started Chromium with `--no-sandbox` in both settings, also where the sandbox would have worked") — CONFIRMED: `agent-browser-shipped.txt:3` and `agent-browser-chroot.txt:3` both carry `--no-sandbox`; that the sandbox would have worked under `chroot` is carried by the start-script run `agent-browser-safe-chroot.txt:2-5` (launch exit 0, no flag, renderer namespace/seccomp evidence).
- `report.md:92` sentence 1 ("The start script takes that one flag out and is set as `AGENT_BROWSER_EXECUTABLE_PATH`") — CONFIRMED: `agent-browser-safe-inside.sh:2` drops exactly `--no-sandbox` and execs Chromium; `agent-browser-safe-inside.sh:1` sets `AGENT_BROWSER_EXECUTABLE_PATH=$HOME/chrome-safe`.
- `report.md:92` sentence 2 ("With `chroot` allowed the two page processes then each have a process list of their own and two call filters") — CONFIRMED: `agent-browser-safe-chroot.txt:4-5` (two renderers, three-level `NSpid`, `Seccomp_filters: 2`), captured per `agent-browser-safe-inside.sh:10`.
- `report.md:92` sentence 3 ("In the shipped setting it ends with an error and does not go on without the sandbox") — CONFIRMED in substance: `agent-browser-safe-shipped.txt:2-6` every step exit 1 with the `sys_chroot` launch failure, and no later step succeeds or launches unsandboxed (`agent-browser-safe-shipped.txt:2-14`).
- `report.md:93` sentence 1 ("By its documentation `--allowed-domains` cannot be combined with `--profile`, `--restore` or `--state`") — EXEMPT (sentence says it comes from the documentation); not verifiable from the raw files and not counted as a fault.
- `report.md:93` sentence 2 ("So a kept login and a list of allowed sites exclude each other") — EXEMPT-derived from the documentation sentence in the same bullet; the raw files show the `--profile` persistence mechanism (`agent-browser-inside.sh:8-9`) and the separate `--allowed-domains` session (`agent-browser-inside.sh:10`) but cannot verify the documentation rule itself. Not counted.
- `report.md:93` sentence 3 ("The combination was not tried") — EXEMPT (sentence says not tried); consistent with the scripts, which never combine the flags (`agent-browser-inside.sh:8-10`, `agent-browser-safe-inside.sh:10-12`).
- `report.md:94` ("Its login vault, action policy and confirmation step were not tried") — EXEMPT (sentence says not tried); consistent with the scripts, whose command lists contain no vault/policy/confirmation step (`agent-browser-inside.sh:8-10`, `agent-browser-safe-inside.sh:10-12`).

## Open section

- `report.md:102` ("`agent-browser` on amd64, and its login vault, action policy and confirmation step") — CONFIRMED as an accurate open/not-tried list: no amd64 run and no vault, action-policy or confirmation command appears in `agent-browser-inside.sh:8-10` or `agent-browser-safe-inside.sh:10-12`, and none of the four `.txt` logs records such a step. As an "Open" item it asserts no measured result.

## Fault summary

- P1 at `report.md:77` sentence 1: operator request/date/Aside comparison not carried by any listed raw file.
- P1 at `report.md:77` sentence 2: comparative "same arm64 image with the same Chromium and test pages" not carried by any listed raw file (version and launches themselves are carried).
- P2 at `report.md:82`, shipped start-script cell: "not reached" although restart/state were issued and recorded exit 1 (`agent-browser-safe-shipped.txt:8-9`).
- P2 at `report.md:83`, shipped start-script cell: "not reached" although the file step was issued and recorded exit 1 (`agent-browser-safe-shipped.txt:10`).
- P2 at `report.md:84`, shipped start-script cell: "not reached" although the limited-file step was issued and recorded exit 1 (`agent-browser-safe-shipped.txt:13`).
- P2 at `report.md:85`, shipped start-script cell: "not reached" although the limited-other step was issued and recorded exit 1 (`agent-browser-safe-shipped.txt:14`).

P0: 0 P1: 2 P2: 4