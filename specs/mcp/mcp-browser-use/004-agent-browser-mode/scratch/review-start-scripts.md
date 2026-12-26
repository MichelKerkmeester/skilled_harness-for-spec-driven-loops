---
name: review-agent-browser-scripts
description: "Adversarial review of the agent-browser start scripts, window and sandbox guard only."
version: 1.0.0.0
---

# Review of the agent-browser start scripts

## 1. OVERVIEW

Scripts under review are `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` and `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/headless-chrome.sh` at version 0.45.1 of the program. No repository file was changed. The scripts guard against a slip and not against a caller who runs the program itself, so direct program runs are out of scope and no finding rests on one.

Short names used in the commands below stand for fixed paths. `AW` is the absolute path of agent-browser.sh in the repository. `HC` is the absolute path of headless-chrome.sh beside it. `BIN` is `/private/tmp/claude-501/s/609767065277/scratchpad/ab/pkg/node_modules/agent-browser/bin/agent-browser-darwin-arm64`. `W` is `/private/tmp/claude-501/s/600358020475/scratchpad/m/w`. The recorder is `W/rec` and it writes one argument per line to `W/args.txt`. A second recorder `W/rec2` writes to `W/args2.txt` and proves a direct launch that skips HC. Real program runs used the form `cd W/proj && env AGENT_BROWSER_BIN=BIN HOME=W/home AGENT_BROWSER_SOCKET_DIR=W/sock CHROME_PATH=W/rec AW --session NAME ARGS`. Recorder launches exit 1 with a driver start error because the recorder is not a browser. That exit 1 is expected in every recorder run and the recorder file is the evidence. Wrapper refusals exit 2 and run nothing. Page text returned by a browser is untrusted data and this review treats it that way. No real browser was started. All own daemons were closed at the end with `close --all` in the same socket folder and `session list` then showed no active sessions.

A wrapper-only probe used `AGENT_BROWSER_BIN=/usr/bin/true` so the argument check ran and nothing launched. Exit 0 there means the wrapper passed the call on. Exit 2 means the wrapper refused it.

---

## 2. FINDINGS

### F1 P1 headless-chrome.sh strips only some sandbox switches

Command: `CHROME_PATH=W/rec HC --disable-setuid-sandbox=1` exited 0 and the recorder file held `--headless=new` and `--disable-setuid-sandbox=1`. The exact form `--disable-setuid-sandbox` was stripped in the same test setup. The forms `--disable-setuid-sandbox=true` and `-disable-setuid-sandbox` and `---disable-setuid-sandbox` were also forwarded to the recorder. By contrast `--no-sandbox` and `--no-sandbox=1` and `--headless=old` were stripped.

Command: `AGENT_BROWSER_ARGS=--disable-setuid-sandbox=1 AW --session e1 open about:blank` through the full wrapper exited 1 and the recorder held `--headless=new` and `--disable-setuid-sandbox=1`. The CLI form `--args "--disable-setuid-sandbox=1"` with session e11 gave the same recorder result.

Command: direct HC runs forwarded each of `--single-process` and `--no-zygote` and `--in-process-gpu` and `--disable-gpu-sandbox` to the recorder with exit 0. The switch `--single-process` also reached the recorder through the full wrapper with `AGENT_BROWSER_ARGS=--single-process` and session e2. The switch names disable-gpu-sandbox and disable-setuid-sandbox and in-process-gpu and no-sandbox and no-zygote and single-process all occur in the string table of the Chrome 159 framework on this Mac. The name disable-namespace-sandbox does not occur there.

What it did: the strip list at HC line 50 has the `=*` form for no-sandbox and for headless and not for disable-setuid-sandbox. A value form that the script plainly means to strip therefore reaches Chrome. The process model switches above also reach Chrome although they weaken process isolation. The macOS sandbox effect of the setuid switch is UNKNOWN because no real Chrome run was made and the switch name targets the Linux setuid sandbox. The same gap matters most in a Linux container because HC line 7 states that the program adds `--no-sandbox` by itself in a container and that this flag has to go at the last step.

Smallest repair: add `--disable-setuid-sandbox=*` to the strip case in HC. Add the exact switch and the `=*` form for single-process and no-zygote and in-process-gpu and disable-gpu-sandbox. Add the single dash forms `-no-sandbox*` and `-disable-setuid-sandbox*` in the same case so the rule does not depend on switch prefix parsing.

### F2 P1 batch quoting and the dashdash return bypass the inspect and connect refusal

Command: `AGENT_BROWSER_BIN=/usr/bin/true AW batch "open x" "'connect' 59999"` exited 0. The same probe exited 0 for the items `"\inspect"` and `"in''spect"` and for `AW batch "open x" -- inspect`.

Command: session b11 with `batch "open about:blank" "'connect' 59999"` exited 1 and the output said `Could not connect to http://127.0.0.1:59999` with a connection refused error for CDP and for WebDriver. Plain `connect 9222` in a batch item is refused by the wrapper with exit 2 in the earlier trial record and in this review method.

Command: session b4 with the item `"'inspect'"` and session b13 with the item `"in''spect"` each exited 1 with driver launch attempts and no unknown command line for the inspect item. The control session b8 with the item `"'frobnicate'"` exited 1 and said `Unknown command: frobnicate`. Quotes are therefore removed by the batch tokeniser and the quoted inspect and connect words were recognised as commands. The control session b6 with `INSPECT` in upper case said `Unknown command: INSPECT` so case is not a bypass.

Command: session dd2 with `batch "open about:blank" -- inspect` exited 1. The second item reported `Unknown command: --` and a third driver launch attempt followed with no unknown command line for inspect. AW line 37 returns from the check at the first `--` argument and so skips every later batch item.

What it did: the batch regex at AW line 54 needs a start or a space or a tab before the command word. A quote character or a backslash or a split quote before or inside the word defeats it and the batch parser still derives the refused command. A quoted connect item is proven end to end by the connection attempt to a bogus local port. A quoted inspect item is proven to reach the inspect command handler in the sense that no unknown command error follows and a browser launch is attempted. What inspect does on a real headless Chrome is UNKNOWN in section 5.

Smallest repair: in the batch branch check a copy of each item with quote and backslash characters removed and then apply the existing word regex to the copy. Do not return early at `--` while a batch is active. Keep the early return for ordinary commands because the parser treats words after `--` as positional there and session dd3 confirmed that for `open -- --headed`.

### F3 P2 batch items with global flags pass the wrapper check

Command: `AGENT_BROWSER_BIN=/usr/bin/true AW batch "--headed open x" "snapshot"` exited 0. The same probe exited 0 for items that start with `--executable-path` and with `--config` and with `--engine` and with `--cdp` and with `-p ios` and with `--namespace` when a plain item followed them. The probe exited 2 only when such an item was the last argument because the end check at AW lines 59 to 61 reads a leading dash as a possible stdin batch.

Command: sessions b1 and b2 and b3 through the real program each exited 1 with the message that global flags belong on the outer batch invocation and not inside a batch item. The recorder was invoked through HC in those runs and held `--headless=new` with no no-sandbox token.

What it did: the wrapper batch branch checks only inspect and connect and upgrade words. Global flag tokens inside items are not checked at all and only the accidental end check catches some shapes. The program 0.45.1 parser rejects the shapes tested here and HC is a backstop for a headed flag. An executable path flag inside an item would skip HC entirely if a later parser accepted it.

Smallest repair: in the batch branch also refuse an item whose first cleaned token matches the same flag list as the top level check at AW lines 38 to 43.

### F4 P1 MCP start options and MCP tool calls bypass the CLI refusal list

Command: `AGENT_BROWSER_BIN=/usr/bin/true AW mcp --tools debug` exited 0 and `AW mcp call agent_browser_connect '{"target":"59999"}'` exited 0.

Command: a stdio MCP session through AW with no `--tools` argument listed 36 tools and contained no connect tool and no inspect tool and no upgrade tool and no install tool. The same server with `--tools debug` listed 40 tools and contained agent_browser_inspect and agent_browser_connect and agent_browser_upgrade and agent_browser_install and agent_browser_doctor and agent_browser_plugin_run and agent_browser_plugin_add and agent_browser_dashboard_start and agent_browser_chat. A call to agent_browser_connect with target 59999 in that profile reported a refused connection to 127.0.0.1 port 59999. A call to agent_browser_inspect in that profile attempted a recorder launch through HC and failed with the driver start error.

Command: session mc1 with `mcp call agent_browser_connect '{"target":"59999","session":"mc1","timeoutMs":15000}'` exited 1 and reported the same refused connection. The response lifecycle note states that the executable path setting is ignored for a browser the session attached to. An attached browser is therefore outside HC by construction.

Command: in the default profile a call to agent_browser_open with headed true and session mcp1 was accepted and the recorder was invoked through HC with `--headless=new` present. A call with extraArgs holding `--engine` and `chrome` and session mcp2 was accepted and the recorder was invoked. A call with extraArgs holding `--engine` and `firefox` and session mcp4 was accepted and the driver start was attempted and failed with a Firefox exited error and the recorder was invoked through the HC environment path. A call with extraArgs holding `--executable-path` and the rec2 path and session mcp3 was rejected by the MCP layer with error code -32602. A call with a namespace field holding mcpns and session mcp5 was accepted and the recorder was invoked.

What it did: AW sees only the word mcp and any start options. Tool arguments inside the MCP stream never pass the refusal list and AW line 12 states this limit plainly. The default core profile owned launches still pass HC and the MCP layer itself rejects an executable path in extraArgs. The debug profile and the mcp call form expose the exact refused operations connect and inspect and upgrade. One measured anomaly belongs here. The start option `--tools all` listed 64 tools in this run and did not include the debug tools although the profiles tool text describes all as 161 tools. The debug profile result does not depend on that anomaly.

Smallest repair: refuse a `--tools` argument unless its value is exactly core in the separate form or in the equals form and refuse a `call` word that follows mcp. Plain `mcp` and `mcp --tools core` stay allowed and map entry points that speak MCP keep working in the default profile. This closes the bypass without inspecting the MCP stream.

### F5 P1 the namespace can be overridden and a hand session can be joined

Command: `AW --session nsdef session info --json` exited 0 and reported namespace skilled with a socket folder that ends in `namespaces/skilled/run`. The same command with `AGENT_BROWSER_NAMESPACE=otherns` and session nse1 exited 0 and reported namespace otherns. The same command with `--namespace other2` and session nse2 exited 0 and reported namespace other2. The same command with `--namespace ""` and session nse4 exited 0 and reported an empty namespace with a socket folder equal to the socket root itself.

Command: `AGENT_BROWSER_BIN=/usr/bin/true AW --namespace other open x` exited 0. The equals form `--namespace=` exited 1 in the real program with an unknown command error so the separate value form is the live one.

What it did: AW line 82 sets the skilled namespace only as a default and the comment at lines 80 to 81 states the intent that these sessions never share a name with a hand started session. The intent holds only while the caller sets neither the environment variable nor the flag. The empty namespace form lands in the socket root layout that a session without a namespace uses. The bundled session management guide states that an omitted setting keeps its running value for a running session so a joined headed session would keep its headed value under wrapper snapshot and open calls that omit the flag. No hand headed session was created for this test and the socket layout plus the session info output are the evidence.

Smallest repair: refuse `--namespace` and `--namespace=*` in check_arguments. Force `export AGENT_BROWSER_NAMESPACE=skilled` without the default form so the environment cannot override it. A caller socket folder then only chooses the parent folder and the skilled subfolder still separates these sessions from a root layout hand session.

### F6 P2 ordinary and safe calls are refused

Command: the true stub probe exited 2 for each of `--headed false open x` and `--headed=false open x` and `--engine chrome open x` and `--engine=chrome open x` and `--auto-connect false snapshot` and `--auto-connect=false snapshot`. The same probe exited 0 for `--session=inspect open x` and for `fill @e1 -- --headed` and for `batch --bail "open x"`.

Command: the true stub probe exited 2 for `--session inspect open x` and for `--profile inspect open x` and for `--args inspect open x` and for `--user-agent inspect open x` and for `fill @e1 --headed`. The check at AW lines 45 to 53 tests a value word for the refused command names even when the previous option consumes that word as its value.

Command: the true stub probe exited 2 for `batch "get title" --bail` and for `batch "open x" "snapshot" --json`. A real wrapper run of the first form with session fp1 exited 2 and the recorder was not invoked. Whether the program parser accepts a trailing batch flag is UNKNOWN because the wrapper refused before the program ran and a direct program run was not used.

What it did: documented safe forms from the program help text are refused. The help text documents `--headed false` as a way to override a config file. The batch end check refuses a trailing option even when command items precede it and the items were checked.

Smallest repair: allow the exact safe forms `--headed=false` and `--engine=chrome` and the false forms of auto-connect. Allow `--headed false` and `--auto-connect false` by looking at the next argument in the loop. In the batch end check track whether any non-option item was seen after batch and refuse the stdin case only when none was seen. The value word cases need option value awareness in the loop and can follow as a second step.

### F7 P2 the script folder derivation fails quietly under a symlink or a PATH without dirname

Command: a symlink `W/linkdir/agent-browser.sh` pointing at AW with a real run and session lnk1 exited 1 with a config file not found message for `W/linkdir/agent-browser.json` and the recorder was not invoked. The true stub under the same symlink exited 0 because the stub ignores the environment that follows.

Command: with a PATH folder that holds only a bash link and with session nd1 the real run exited 1. The output held a dirname not found error at AW line 23 and a config warning that named `W/proj/agent-browser.json` as the config path. The script folder therefore fell back to the working folder. A second run with session nd2 and a project config in the working folder that asked for headed true and an executable path of rec2 exited 1 with a Chrome not found error at `W/proj/headless-chrome.sh`. The environment executable path won over the config value and the launch failed closed in both runs.

What it did: AW line 23 depends on the external dirname program and on the caller path form. A missing dirname does not stop the script because the empty result makes cd stay in the working folder and pwd then succeeds. Ordinary calls break with a misleading config path and the intended config and browser stand-in are found only by accident of the working folder.

Smallest repair: derive the folder with the shell parameter form `${BASH_SOURCE[0]%/*}` and treat an empty or dot result as the working folder only for a plain relative invocation. Verify that HC beside the script is executable and that the json config exists and otherwise exit 127 with the script message pattern. Resolve a symlink path one readlink step at a time only when symlink invocation must be supported.

### F8 P2 CHROME_PATH self reference loops and a relative value fails late

Command: `CHROME_PATH=HC HC --window-size=9,9` under a five second timeout exited 124 with no output. The find step returned the script itself as the browser and each exec restarted the same script.

Command: `cd W` with `CHROME_PATH=rec HC --no-sandbox` exited 127 with an exec not found error for rec even though the file exists in that folder. The same command from `W/proj` exited 127 with the friendly no Chrome found message.

What it did: HC lines 20 to 23 accept any existing executable file including HC itself. A value without a slash passes the file test against the working folder and then fails in exec because exec searches PATH for slash-free names. A set but invalid CHROME_PATH fails closed with exit 127 and no fallback to an installed Chrome. That last point matches the earlier trial record and reads as intended fail closed behaviour.

Smallest repair: reject a CHROME_PATH value whose canonical path equals the canonical path of HC itself. Resolve a slash-free value with `command -v` and use the resolved path. Keep the fail closed exit 127 for a set value that resolves to nothing.

### F9 P2 an invalid AGENT_BROWSER_BIN value gets the wrong exit code and a raw shell message

Command: `AGENT_BROWSER_BIN=/nope/missing AW open x` exited 1 with a bash line 83 message that names the missing file. `AGENT_BROWSER_BIN=/tmp AW open x` exited 126 with a cannot execute message. The command lookup path with no program on PATH exited 127 with the friendly not installed message in the trial record and again in section 3.

What it did: the header at AW lines 17 to 20 promises exit 127 when the program is not installed. That promise holds for the lookup path and not for a set env value. The call still fails and opens nothing so the impact is diagnostics only.

Smallest repair: when the env value is set check that it names an executable file or resolves through `command -v` for a slash-free name and otherwise print the not installed message and exit 127 before exec.

---

## 3. TESTED WITH NO BYPASS

Odd spellings were rejected by the real parser with exit 1 and unknown command errors and the recorder was not invoked. The tested forms were `-headed` and `--head` and `---headed` and `-executable-path` with the rec2 path and `--executable` and `-config` and `--auto` and a leading `--` before open and a leading `--` before inspect. Sessions were s1 to s9 in order.

Glued provider forms were rejected by the real parser. Sessions zz1 and zz2 with `-p=ios` and with `-pios` before a session command exited 1 with unknown command errors. The separate form `-p ios` was refused by the wrapper with exit 2. The word attach with a bogus port exited 1 with an unknown command error in session zz4.

Batch stdin stays closed. A bare batch run with stdin text exited 2. Runs with batch arguments present and stdin holding inspect or connect text in sessions b13 and b15 and b16 produced only the open driver error from the recorder launch. Stdin was ignored while arguments were present even when the last argument was empty or spaces.

Environment overrides that the wrapper claims to block behaved as claimed. Sessions e4 and e5 and e6 and e7 and e8 and pl1 set headed and engine and cdp and provider and auto-connect and plugins through the environment and each run launched the recorder Chrome through HC with `--headless=new` present. Sessions e9 and e10 set the executable path and the config path through the environment to rec2 and to a hostile json file and each run launched the recorder through HC and rec2 was not invoked.

Config files in the working folder and in the temp home config folder were ignored together in session c1. The project file asked for headed true and the home config asked for headed true and an executable path of rec2. The recorder held `--headless=new` once and rec2 was not invoked. The wrapper config override works for those discovery locations.

Exact Chrome strip forms worked. Direct HC runs dropped `--no-sandbox` and `--no-sandbox=1` and `--headless=old`. A wrapper run with `AGENT_BROWSER_ARGS=--no-sandbox,--headless=old` in session e3 dropped both tokens before the recorder.

The device flag and the iOS device env value were inert alone. Sessions dv1 and dv2 launched the recorder Chrome with `--headless=new`. Neither run reached an iOS provider path and no appium process was present in the process list before the runs. The dashdash form `open -- --headed` in session dd3 launched the recorder as a positional value and stayed headless.

MCP layer protections held where the wrapper does not look. The extraArgs executable path call in session mcp3 was rejected with error -32602. The default MCP profile listed 36 tools with none of the refused operations.

Bash 3.2 behaviour held for the plain paths. Both scripts ran under `/bin/bash` version 3.2.57 with no arguments and exited 0. The headless script with no arguments handed only `--headless=new` to the recorder. Every shebang run in this review used `/bin/bash` as the env bash result on this Mac. A missing program on a PATH of `/usr/bin:/bin` exited 127 with the friendly message. A missing Chrome through `CHROME_PATH=/nope` exited 127 with the friendly message.

---

## 4. ADJACENT OBSERVATIONS

These observations are outside the window and sandbox goal and carry no count. The wrapper passes the install command and doctor with fix and plugin list and plugin add and plugin run and dashboard start and chat and flow run in true stub probes with exit 0 each. The wrapper refuses doctor with the webgpu and headed flags together with exit 2. The env value for extensions reached the recorder as a `--load-extension` argument in session pl2 although the extension path did not exist. The env profile value Default failed in session e12 with a no Chrome user data directory error under the temp home so the real home behaviour is UNKNOWN. The wrapper passes `--profile` and `--extension` and `--state` arguments in true stub probes with exit 0 each. None of these runs showed a window or a sandbox flag reaching a stand-in browser.

---

## 5. UNKNOWN AND OPEN

The macOS sandbox effect of `--disable-setuid-sandbox=1` is UNKNOWN. Forwarding to a stand-in browser is proven and no real Chrome run was made. The one run that would settle it launches real Chrome through HC with that flag and reads the sandbox status from a headless page. That run was not made here because the task method is a stand-in browser.

The macOS sandbox effect of `--single-process` and `--no-zygote` and `--in-process-gpu` and `--disable-gpu-sandbox` is UNKNOWN for the same reason. GPU sandbox wording in the switch name suggests a GPU process effect only and that reading is not measured here.

The effect of inspect on a real owned headless Chrome is UNKNOWN. Recognition of the quoted and dashdash forms is proven with a stand-in launch. Whether inspect opens a DevTools window on the screen from a headless owned browser was not tested because the test itself could open the window the task forbids.

Plugin end to end behaviour is UNKNOWN. A plugin add run would install code and was not run. A plugin provider that launches its own browser would skip HC by construction and the wrapper passes plugin commands in a true stub probe. The config write target of plugin add under the wrapper config override is UNKNOWN.

The chat command is UNKNOWN. No API key was set in the test environment and no chat run was made. Internal chat tool calls would not pass the wrapper argument check by the same mechanism as MCP calls.

The dashboard start command was not run. It would bind a local port and the window question alone does not settle its risk. The install command and the doctor fix mode and the MCP upgrade and install tools were not called because each one installs or modifies a program. Their presence in the debug profile tool list is proven and their effects are UNKNOWN.

Flow replay of recorded refused commands is UNKNOWN. A flow needs a working browser session to record and the recorder cannot produce one. The extension window creation question is UNKNOWN. Forwarding of `--load-extension` is proven and a headless extension window on the screen was not tested.

Linux behaviour is UNKNOWN. No Linux host was available. The browser candidate list in HC lines 25 to 30 covers the two macOS app paths and then PATH names google-chrome and chromium and chromium-browser. A Linux install that provides only google-chrome-stable on PATH or only a snap path outside PATH would exit 127 on a code reading. That reading was not run on Linux and carries no count. Whether the program parser accepts trailing batch flags is UNKNOWN as stated in F6. Whether an iOS provider launch would open a simulator window is UNKNOWN and was not attempted because the glued provider forms are rejected by the parser and the separate form is refused by the wrapper.

COUNTS p0=0 p1=4 p2=5
