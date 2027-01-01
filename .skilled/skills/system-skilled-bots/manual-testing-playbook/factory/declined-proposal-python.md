---
title: "BOT-204 -- A declined factory proposal in a Python checkout writes nothing"
description: "This scenario proves that `bots setup factory` proposes settings for a Python checkout, shows them whole and writes nothing when the operator answers no."
version: 1.0.4.0
---

# BOT-204 -- A declined factory proposal in a Python checkout writes nothing

This document is the execution contract for `BOT-204`. It gives one bash block an operator runs.

---

## 1. OVERVIEW

This scenario proves that `bots setup factory` proposes settings for a Python checkout, shows them whole and writes nothing when the operator answers no.

### Why This Matters

The first factory step writes a file that decides what a bot may change and which command tests it. A person has to see it whole and be able to say no.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the Python proposal and that a declined write leaves the checkout as it was.
- Real user request: `Set the software factory up for this Python project, but do not write anything yet.`
- Prompt: `Set the software factory up for this Python project, but do not write anything yet.`
- Expected execution process: build a Python checkout with a workflow and an origin remote, run `bots setup factory` in a pseudo-terminal, take each default, answer `no` to the write and check the checkout.
- Expected signals: the printed settings name `python3 -m pytest` as the test command and `src/` as the allowed path, the last line of the run is `bots: setup-waiting: profile: setup-waiting` with `exit=5`, and `settings absent exit=0`.
- Desired user-visible outcome: the operator reads the proposal, declines it and finds the checkout unchanged.
- Pass/fail: PASS if all expected signals hold. FAIL if another step or exit is named or a `bots` folder exists.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Set the software factory up for this Python project, but do not write anything yet.`

> **Pseudo-terminal.** `/usr/bin/expect` types the answers. No network, keychain or GitHub account is used before the declined write.

### Commands

Run from the repository root in bash.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)"
mkdir -p "$W/checkout/src" "$W/checkout/.github/workflows" "$W/acct"
printf '[project]\nname = "demo"\nversion = "0"\n\n[tool.pytest.ini_options]\n' > "$W/checkout/pyproject.toml"
printf 'def one():\n    return 1\n' > "$W/checkout/src/app.py"
printf 'on: push\njobs: {}\n' > "$W/checkout/.github/workflows/ci.yml"
git -C "$W/checkout" init -q -b main
git -C "$W/checkout" remote add origin https://github.com/local/bots-playbook.git
git -C "$W/checkout" add -A
git -C "$W/checkout" -c user.name=pb -c user.email=pb@example.invalid commit -qm start
cat > "$W/decline.exp" <<'EXP'
set timeout 120
spawn {*}$argv
expect {
  "Allowed authors, GitHub logins separated by commas: " { send "octocat\r"; exp_continue }
  "App id of the GitHub App: " { send "1\r"; exp_continue }
  "Installation id of the GitHub App: " { send "2\r"; exp_continue }
  "Type yes to run them: " { send "no\r"; exp_continue }
  -re {\]: $} { send "\r"; exp_continue }
  eof
}
catch wait result
puts "exit=[lindex $result 3]"
EXP
env -u XDG_STATE_HOME HOME="$W/acct" /usr/bin/expect "$W/decline.exp" "$NODE" "$REPO_ROOT/.skilled/bin/bots.cjs" setup factory --repo "$W/checkout" | tr -d '\r'
test ! -e "$W/checkout/bots"; echo "settings absent exit=$?"
rm -rf "$W"
```

### Expected

- The settings are printed under `bots: bots/factory.json will read:`.
- The test command is `python3 -m pytest` and the allowed path is `src/`.
- The run ends with `bots: setup-waiting: profile: setup-waiting` and `exit=5`.
- The last check prints `settings absent exit=0`.

### Evidence

Record the printed settings, the last result line, the exit and the absence check.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the run writes a file, ends another way or proposes another test command.
- **Skip**: only when `/usr/bin/expect`, Node or the installed runtime dependencies are missing.

### Failure Triage

1. `ci-missing`: the workflow file was not created.
2. A question the script does not answer makes it wait until its time limit: read the transcript for the question and compare it with `backend/factory/setup.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| [Software factory](../../references/feature-catalog/features--software-factory.md#software-factory) | Catalog behavior for the software factory |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | Parses `setup factory` and prints the result line |
| `.skilled/skills/system-skilled-bots/backend/factory/setup.ts` | The settings step and its questions |
| `.skilled/skills/system-skilled-bots/backend/factory/propose.ts` | The proposal from the manifest |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-setup.vitest.ts` | Automated cases of the setup steps |

---

## 5. SOURCE METADATA

- Group: Software Factory
- Playbook ID: BOT-204
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `factory/declined-proposal-python.md`
